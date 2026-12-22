/* MOCKSTAGE — app.js : studio state, inspector bindings, live stage, PNG export */
(function () {
  'use strict';

  const ENGINE = window.MSEngine;
  const SAMPLES = window.MSSamples;
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  const state = {
    direction: 'titanium',
    source: 'dashboard',
    upload: null,
    frame: 'browser',
    camera: 'isoL',
    ratio: '16:9',
    quality: '4k',
    rotation: 0,
    scale: 1,
    shadow: 0.8,
    padding: 0.1,
    metric: true,
    transparent: false,
    orbit: { dx: 0, dy: 0 }
  };

  const el = {};
  const ids = ['app', 'ratioSeg', 'qualitySeg', 'dirTabs', 'samples', 'frameOpts', 'cameraOpts', 'drop', 'dropErr', 'fileInput',
    'resetOrbit', 'stage', 'stageMeta', 'stageFootMeta', 'viewport', 'shell', 'live', 'exportBtn', 'exportDims', 'srcMeta',
    'camMeta', 'yawMeta', 'outMeta', 'roDims', 'roRatio', 'roBg', 'roLast', 'rotInput', 'scaleInput', 'shadowInput', 'padInput',
    'rotVal', 'scaleVal', 'shadowVal', 'padVal', 'metricTgl', 'transTgl', 'stState'];
  ids.forEach(function (id) { el[id] = document.getElementById(id); });

  let liveK = 1;
  let lastExport = null;
  let busy = false;
  let rafId = 0;
  let statusTimer = 0;

  const fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  function outDims() {
    const q = ENGINE.QUALITY[state.quality];
    const r = ENGINE.RATIOS[state.ratio];
    return { w: Math.round(q.long * r[0] / 1600), h: Math.round(q.long * r[1] / 1600) };
  }

  /* ------------------------------------------------------------- rendering */
  function scheduleRender() {
    if (rafId) return;
    rafId = requestAnimationFrame(function () { rafId = 0; renderLive(); });
  }

  function renderLive() {
    if (!el.live) return;
    const ss = Math.min(2.5, Math.max(window.devicePixelRatio || 1, 2));
    const cw = parseFloat(el.live.style.width) || 800;
    liveK = (cw * ss) / 1600;
    const res = ENGINE.renderToCanvas(el.live, state, liveK, { texScale: clamp(liveK * 1.18, 1, 2.6) });
    // surface projected bounding box on the stage foot for the drafting feel
    if (el.stageFootMeta && res && res.bbox) {
      el.stageFootMeta.textContent = 'ORTHOGRAPHIC · ' + res.out.w + '×' + res.out.h + ' PX · 2D CANVAS';
    }
  }

  function layout() {
    const mobile = window.matchMedia('(max-width: 900px)').matches;
    const r = ENGINE.RATIOS[state.ratio];
    const aspect = r[0] / r[1];
    let cw, ch;
    if (mobile) {
      cw = Math.min(Math.max(240, el.viewport.clientWidth - 24), 520);
      ch = cw / aspect;
      const maxH = Math.max(210, Math.min(window.innerHeight * 0.56, 470));
      if (ch > maxH) { ch = maxH; cw = ch * aspect; }
    } else {
      const availW = Math.max(200, el.viewport.clientWidth - 48);
      const availH = Math.max(160, el.viewport.clientHeight - 26);
      cw = availW; ch = cw / aspect;
      if (ch > availH) { ch = availH; cw = ch * aspect; }
    }
    cw = Math.round(cw); ch = Math.round(ch);
    el.live.style.width = cw + 'px';
    el.live.style.height = ch + 'px';
    renderLive();
  }

  /* ------------------------------------------------------------------- UI */
  function setPressed(buttons, isOn) {
    buttons.forEach(function (b) {
      const on = isOn(b);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setSliderFill(input) {
    const min = parseFloat(input.min), max = parseFloat(input.max), v = parseFloat(input.value);
    input.style.setProperty('--p', (((v - min) / (max - min)) * 100).toFixed(1) + '%');
  }

  function signedDeg(v) {
    if (v > 0) return '+' + v + '°';
    if (v < 0) return '−' + Math.abs(v) + '°';
    return '0°';
  }

  function reflect() {
    const out = outDims();
    const q = ENGINE.QUALITY[state.quality];

    setPressed($$('[data-dir-btn]'), function (b) { return b.dataset.dirBtn === state.direction; });
    setPressed($$('#ratioSeg [data-ratio]'), function (b) { return b.dataset.ratio === state.ratio; });
    setPressed($$('#qualitySeg [data-quality]'), function (b) { return b.dataset.quality === state.quality; });
    setPressed($$('#frameOpts [data-frame]'), function (b) { return b.dataset.frame === state.frame; });
    setPressed($$('#cameraOpts [data-camera]'), function (b) { return b.dataset.camera === state.camera; });
    setPressed($$('#samples [data-sample]'), function (b) { return state.source !== 'upload' && b.dataset.sample === state.source; });

    document.documentElement.setAttribute('data-dir', state.direction);

    const cam = ENGINE.resolveCamera(state);
    const base = ENGINE.CAMERAS[state.camera];
    el.camMeta.textContent = base.tag;
    const sy = (cam.yaw >= 0 ? '+' : '−') + Math.abs(cam.yaw).toFixed(1) + '°';
    el.yawMeta.textContent = 'YAW ' + sy + ' · P ' + cam.pitch.toFixed(1) + '°';
    el.srcMeta.textContent = state.source === 'upload' ? 'UPLOAD' : 'SAMPLE';
    el.stageMeta.textContent = state.ratio + ' · ' + fmt(out.w) + ' × ' + fmt(out.h) + ' · ' + q.name;
    el.outMeta.textContent = 'PNG · ' + q.name;
    el.exportDims.textContent = out.w + '×' + out.h;
    el.roDims.textContent = fmt(out.w) + ' × ' + fmt(out.h) + ' px';
    el.roRatio.textContent = state.ratio.replace(':', ' : ');
    el.roBg.textContent = state.transparent ? 'Transparent RGBA' : 'Opaque / ' + ENGINE.THEMES[state.direction].code;

    el.rotVal.textContent = signedDeg(state.rotation);
    el.scaleVal.textContent = state.scale.toFixed(2) + '×';
    el.shadowVal.textContent = state.shadow.toFixed(2);
    el.padVal.textContent = state.padding.toFixed(2);
    el.rotInput.value = state.rotation;
    el.scaleInput.value = Math.round(state.scale * 100);
    el.shadowInput.value = Math.round(state.shadow * 100);
    el.padInput.value = Math.round(state.padding * 100);
    [el.rotInput, el.scaleInput, el.shadowInput, el.padInput].forEach(setSliderFill);
    el.metricTgl.checked = !!state.metric;
    el.transTgl.checked = !!state.transparent;
  }

  function setState(patch, opts) {
    opts = opts || {};
    if (patch.source != null) {
      if (patch.source === 'mobile' && patch.frame == null && state.frame !== 'mobile') patch.frame = 'mobile';
      if (patch.source !== 'mobile' && patch.source !== 'upload' && patch.frame == null && state.frame === 'mobile') patch.frame = 'browser';
    }
    if (patch.frame != null && patch.source == null) {
      if (patch.frame === 'mobile' && state.source !== 'upload' && state.source !== 'mobile') patch.source = 'mobile';
      if (patch.frame !== 'mobile' && state.source === 'mobile') patch.source = 'dashboard';
    }
    Object.assign(state, patch);
    if (patch.orbit) state.orbit = { dx: patch.orbit.dx || 0, dy: patch.orbit.dy || 0 };
    reflect();
    if (opts.layout) layout(); else scheduleRender();
  }

  function flashStatus(msg) {
    el.stState.textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () { if (!busy) el.stState.textContent = 'READY'; }, 3200);
  }

  /* --------------------------------------------------------------- sampling */
  function drawThumbs() {
    $$('canvas[data-thumb]').forEach(function (cv) {
      const id = cv.dataset.thumb;
      const g = cv.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      if (id === 'mobile') { g.fillStyle = '#EFE7D9'; g.fillRect(0, 0, cv.width, cv.height); }
      SAMPLES.drawInto(g, id, 0, 0, cv.width, cv.height, id === 'mobile' ? 'contain' : 'cover');
    });
  }

  function handleFile(file) {
    el.dropErr.hidden = true;
    if (!file) return;
    const okType = /^image\/(png|jpeg|webp)$/i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
    if (!okType) { el.dropErr.hidden = false; el.dropErr.textContent = 'UNSUPPORTED FILE — USE PNG, JPG OR WEBP'; return; }
    if (file.size > 30 * 1024 * 1024) { el.dropErr.hidden = false; el.dropErr.textContent = 'FILE TOO LARGE — MAX 30 MB'; return; }
    const reader = new FileReader();
    reader.onerror = function () { el.dropErr.hidden = false; el.dropErr.textContent = 'COULD NOT READ FILE'; };
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        const MAXD = 4096;
        const r = Math.min(1, MAXD / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * r));
        c.height = Math.max(1, Math.round(img.naturalHeight * r));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        state.upload = { id: Date.now(), name: file.name, w: c.width, h: c.height, canvas: c };
        state.source = 'upload';
        reflect();
        scheduleRender();
        flashStatus('IMAGE LOADED');
      };
      img.onerror = function () { el.dropErr.hidden = false; el.dropErr.textContent = 'NOT A VALID IMAGE FILE'; };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ----------------------------------------------------------------- export */
  async function exportPNG(opts) {
    opts = opts || {};
    if (busy) return null;
    busy = true;
    if (el.exportBtn) el.exportBtn.disabled = true;
    if (el.stState) el.stState.textContent = 'RENDERING';
    await new Promise(function (r) { requestAnimationFrame(function () { setTimeout(r, 0); }); });
    try {
      const q = ENGINE.QUALITY[state.quality];
      const k = q.long / 1600;
      const c = document.createElement('canvas');
      const info = ENGINE.renderToCanvas(c, state, k, { texScale: Math.min(3.2, k * 1.08) });
      const blob = await new Promise(function (res, rej) {
        c.toBlob(function (b) { if (b) res(b); else rej(new Error('PNG encode failed')); }, 'image/png');
      });
      const name = 'mockstage_' + state.direction + '_' + state.ratio.replace(':', 'x') + '_' + state.quality + (state.transparent ? '_transparent' : '') + '.png';
      if (opts.download !== false) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      }
      const mb = blob.size / 1048576;
      const stamp = new Date().toTimeString().slice(0, 5);
      lastExport = { name: name, width: c.width, height: c.height, bytes: blob.size, mb: Number(mb.toFixed(2)), blob: opts.keepBlob ? blob : null };
      if (el.roLast) el.roLast.textContent = q.name + ' · ' + c.width + '×' + c.height + ' · ' + mb.toFixed(1) + ' MB · ' + stamp;
      if (el.stState) el.stState.textContent = 'EXPORTED';
      flashStatus('EXPORTED — ' + c.width + '×' + c.height + ' · ' + mb.toFixed(1) + ' MB');
      return lastExport;
    } catch (err) {
      if (el.stState) el.stState.textContent = 'EXPORT FAILED';
      throw err;
    } finally {
      busy = false;
      if (el.exportBtn) el.exportBtn.disabled = false;
    }
  }

  /* --------------------------------------------------------------- orbit drag */
  function bindOrbit() {
    const cv = el.live;
    let dragging = false, lx = 0, ly = 0, pid = null;
    cv.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragging = true; pid = e.pointerId; lx = e.clientX; ly = e.clientY;
      try { cv.setPointerCapture(pid); } catch (err) { /* noop */ }
      el.shell.classList.add('is-dragging');
    });
    cv.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      const base = ENGINE.CAMERAS[state.camera];
      state.orbit.dx = clamp(state.orbit.dx + dx * 0.28, -70, 70);
      state.orbit.dy = clamp(state.orbit.dy + dy * 0.2, 4 - base.pitch, 90 - base.pitch);
      scheduleRender();
    });
    const end = function () {
      if (!dragging) return;
      dragging = false; el.shell.classList.remove('is-dragging');
      reflect();
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('dblclick', function () { resetView(); });
  }

  function resetView() {
    state.orbit.dx = 0; state.orbit.dy = 0; state.rotation = 0;
    reflect(); scheduleRender();
  }

  /* ------------------------------------------------------------------ events */
  function bind() {
    el.dirTabs.addEventListener('click', function (e) {
      const b = e.target.closest('[data-dir-btn]');
      if (!b) return;
      state.direction = b.dataset.dirBtn;
      reflect(); scheduleRender();
    });
    el.ratioSeg.addEventListener('click', function (e) {
      const b = e.target.closest('[data-ratio]');
      if (!b) return;
      state.ratio = b.dataset.ratio;
      reflect(); layout();
    });
    el.qualitySeg.addEventListener('click', function (e) {
      const b = e.target.closest('[data-quality]');
      if (!b) return;
      state.quality = b.dataset.quality;
      reflect();
    });
    el.samples.addEventListener('click', function (e) {
      const b = e.target.closest('[data-sample]');
      if (!b) return;
      setState({ source: b.dataset.sample });
    });
    el.frameOpts.addEventListener('click', function (e) {
      const b = e.target.closest('[data-frame]');
      if (!b) return;
      setState({ frame: b.dataset.frame });
    });
    el.cameraOpts.addEventListener('click', function (e) {
      const b = e.target.closest('[data-camera]');
      if (!b) return;
      setState({ camera: b.dataset.camera, orbit: { dx: 0, dy: 0 } });
    });
    el.resetOrbit.addEventListener('click', resetView);

    el.rotInput.addEventListener('input', function () { state.rotation = +this.value; reflect(); scheduleRender(); });
    el.scaleInput.addEventListener('input', function () { state.scale = +this.value / 100; reflect(); scheduleRender(); });
    el.shadowInput.addEventListener('input', function () { state.shadow = +this.value / 100; reflect(); scheduleRender(); });
    el.padInput.addEventListener('input', function () { state.padding = +this.value / 100; reflect(); scheduleRender(); });

    el.metricTgl.addEventListener('change', function () { state.metric = this.checked; reflect(); scheduleRender(); });
    el.transTgl.addEventListener('change', function () { state.transparent = this.checked; reflect(); scheduleRender(); });

    el.exportBtn.addEventListener('click', function () { exportPNG({ download: true }).catch(function () { }); });

    el.fileInput.addEventListener('change', function () { handleFile(this.files && this.files[0]); this.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) {
      el.drop.addEventListener(ev, function (e) { e.preventDefault(); el.drop.classList.add('is-drag'); });
    });
    ['dragleave', 'dragend'].forEach(function (ev) {
      el.drop.addEventListener(ev, function () { el.drop.classList.remove('is-drag'); });
    });
    el.drop.addEventListener('drop', function (e) {
      e.preventDefault(); e.stopPropagation();
      el.drop.classList.remove('is-drag');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) { e.preventDefault(); });

    window.addEventListener('keydown', function (e) {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const cams = ['isoL', 'isoR', 'hero', 'top'];
      if (['1', '2', '3', '4'].indexOf(k) >= 0) { setState({ camera: cams[+k - 1], orbit: { dx: 0, dy: 0 } }); }
      else if (k === 'r') {
        const order = ['16:9', '4:3', '1:1', '9:16'];
        setState({ ratio: order[(order.indexOf(state.ratio) + 1) % order.length] }, { layout: true });
      }
      else if (k === 'h') { setState({ metric: !state.metric }); }
      else if (k === 't') { setState({ transparent: !state.transparent }); }
      else if (k === 'escape') { resetView(); }
    });

    let rz = 0;
    window.addEventListener('resize', function () {
      cancelAnimationFrame(rz);
      rz = requestAnimationFrame(function () { layout(); });
    });
    if (window.ResizeObserver) {
      let last = 0;
      new ResizeObserver(function () {
        const w = el.viewport.clientWidth, h = el.viewport.clientHeight, now = Date.now();
        if (now - last < 120) return;
        last = now;
        if (!window.matchMedia('(max-width: 900px)').matches) layout();
      }).observe(el.viewport);
    }
  }

  /* -------------------------------------------------------------------- boot */
  const ready = (async function boot() {
    try {
      await Promise.all([
        document.fonts.load('700 16px "Bricolage Grotesque"'),
        document.fonts.load('500 13px "Schibsted Grotesk"'),
        document.fonts.load('500 12px "Spline Sans Mono"')
      ]);
      await document.fonts.ready;
    } catch (e) { /* fonts resolve locally regardless */ }
    SAMPLES.clearCache();
    drawThumbs();
    bind();
    bindOrbit();
    reflect();
    layout();
  })();

  window.MOCKSTAGE = {
    state: state,
    set: function (patch) { setState(patch || {}, { layout: !!patch && patch.ratio != null }); return state; },
    render: function () { layout(); },
    exportPNG: exportPNG,
    lastExport: function () { return lastExport; },
    ready: ready
  };
})();
