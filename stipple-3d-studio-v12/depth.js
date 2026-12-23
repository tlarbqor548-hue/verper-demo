/* ══════════════════════════════════════════════════════════════════════
   STIPPLE — Dot & Particle 3D Studio · v1.3
   depth.js — lazy in-browser AI depth (Depth Anything V2 Small, ONNX q8 / WASM)
   via Transformers.js.

   NOTHING is fetched on page load: the library and the ~27 MB quantized ONNX
   weights are only requested the first time an image is uploaded with
   `AI DEPTH` enabled. If the network, WASM or the model fails, estimate()
   rejects and the studio keeps its offline luminance + SDF-dome + back-shell
   fallback — `file://` stays 100% usable with zero network.
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  var LIB_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
  var MODEL_ID = 'onnx-community/depth-anything-v2-small';
  var DTYPE = 'q8';          // onnx/model_quantized.onnx (~27.3 MB)
  var DEVICE = 'wasm';       // CPU WASM (SIMD) — universal, no WebGPU needed
  var LOAD_TIMEOUT_MS = 45000;

  /* live diagnostics (exposed for tests + the debug panel) */
  var state = {
    status: 'idle',          // idle | loading | running | ready | error
    model: MODEL_ID,
    dtype: DTYPE,
    device: DEVICE,
    lib: LIB_URL,
    progress: 0,
    loadedBytes: 0,
    totalBytes: 0,
    loadMs: 0,
    inferMs: 0,
    width: 0,
    height: 0,
    min: 0,
    max: 0,
    runs: 0,
    error: null
  };
  global.__stippleDepth = state;

  var libPromise = null;
  var pipePromise = null;
  var pipe = null;

  function withTimeout(promise, ms, label) {
    var timer;
    var timeout = new Promise(function (_, reject) {
      timer = setTimeout(function () { reject(new Error(label + ' timed out after ' + Math.round(ms / 1000) + ' s')); }, ms);
    });
    return Promise.race([promise, timeout]).then(
      function (v) { clearTimeout(timer); return v; },
      function (e) { clearTimeout(timer); throw e; }
    );
  }

  function loadLibrary() {
    if (libPromise) return libPromise;
    libPromise = import(/* webpackIgnore: true */ LIB_URL).then(function (T) {
      // always resolve the model + runtime from the Hub / CDN, never from a local path
      try { T.env.allowLocalModels = false; } catch (e) { /* noop */ }
      return T;
    });
    return libPromise;
  }

  function loadPipeline(onProgress) {
    if (pipe) return Promise.resolve(pipe);
    if (pipePromise) return pipePromise;
    state.status = 'loading';
    state.progress = 0;
    state.error = null;
    state.loadedBytes = 0;
    state.totalBytes = 0;

    var t0 = performance.now();
    pipePromise = loadLibrary().then(function (T) {
      var files = {};
      var lastPct = -1;
      return T.pipeline('depth-estimation', MODEL_ID, {
        dtype: DTYPE,
        device: DEVICE,
        progress_callback: function (p) {
          if (!p) return;
          if (p.status === 'progress' && p.file) {
            files[p.file] = { loaded: p.loaded || 0, total: p.total || 0, pct: p.progress || 0 };
            var tot = 0, done = 0, weightsPct = 0;
            for (var k in files) {
              var f = files[k];
              if (f.total > 0) { tot += f.total; done += Math.min(f.loaded, f.total); }
              if (/onnx/i.test(k)) weightsPct = Math.max(weightsPct, Math.min(100, f.pct));
            }
            var pct = (tot > 0 && weightsPct > 0) ? Math.round(done / tot * 100) : Math.round(weightsPct);
            state.progress = Math.max(state.progress, Math.min(100, pct));
            state.loadedBytes = done;
            state.totalBytes = tot;
            if (state.progress !== lastPct) {
              lastPct = state.progress;
              if (onProgress) onProgress({ phase: 'loading', pct: state.progress, file: p.file });
            }
          } else if (p.status === 'ready' && p.file) {
            if (onProgress) onProgress({ phase: 'loading', pct: Math.max(state.progress, 99), file: p.file });
          }
        }
      });
    }).then(function (built) {
      pipe = built;
      state.loadMs = Math.round(performance.now() - t0);
      state.progress = 100;
      pipePromise = null;
      return pipe;
    }).catch(function (err) {
      pipePromise = null;
      pipe = null;
      state.status = 'error';
      state.error = String((err && err.message) || err);
      throw err;
    });
    return withTimeout(pipePromise, LOAD_TIMEOUT_MS, 'Depth Anything V2 model load');
  }

  /* {width,height,data(RGBA)} → PNG data URL (what the pipeline's image processor takes) */
  function toDataURL(img) {
    var c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    var ctx = c.getContext('2d');
    var im = ctx.createImageData(img.width, img.height);
    im.data.set(img.data);
    ctx.putImageData(im, 0, 0);
    return c.toDataURL('image/png');
  }

  function estimate(img, onProgress) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      state.status = 'error';
      state.error = 'offline';
      return Promise.reject(new Error('Offline — AI depth skipped'));
    }
    var t1 = 0;
    return loadPipeline(onProgress).then(function (p) {
      state.status = 'running';
      if (onProgress) onProgress({ phase: 'running', pct: 100 });
      // yield one frame so the "running" status can paint before the blocking WASM inference
      return new Promise(function (res) { requestAnimationFrame(function () { setTimeout(res, 30); }); }).then(function () {
        var url = toDataURL(img);
        t1 = performance.now();
        return p(url);
      }).then(function (out) {
        var d = out.predicted_depth;
        if (!d || !d.data) throw new Error('Depth model returned no predicted_depth tensor');
        var dims = d.dims || [];
        var H, W;
        if (dims.length === 3) { H = dims[1]; W = dims[2]; }
        else if (dims.length === 2) { H = dims[0]; W = dims[1]; }
        else { H = img.height; W = img.width; }
        var data = d.data;
        var mn = Infinity, mx = -Infinity;
        for (var i = 0; i < data.length; i++) {
          var v = data[i];
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
        var inferMs = Math.round(performance.now() - t1);
        state.status = 'ready';
        state.inferMs = inferMs;
        state.width = W; state.height = H;
        state.min = mn; state.max = mx;
        state.runs++;
        state.lastAt = Date.now();
        return {
          data: data, width: W, height: H,
          ms: inferMs, loadMs: state.loadMs,
          model: MODEL_ID, dtype: DTYPE, device: DEVICE,
          min: mn, max: mx,
          // Depth Anything V2 predicts relative inverse depth: larger = closer to camera
          higherIsCloser: true,
          source: 'ai'
        };
      });
    }).catch(function (err) {
      state.status = 'error';
      state.error = String((err && err.message) || err);
      throw err;
    });
  }

  function isReady() { return !!pipe; }

  global.StippleDepth = {
    MODEL_ID: MODEL_ID,
    DTYPE: DTYPE,
    DEVICE: DEVICE,
    LIB_URL: LIB_URL,
    estimate: estimate,
    isReady: isReady,
    getState: function () { return state; }
  };
})(window);
