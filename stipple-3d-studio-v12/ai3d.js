/* ══════════════════════════════════════════════════════════════════════
   STIPPLE — Dot & Particle 3D Studio · v1.2.2
   ai3d.js — honest "AI 3D · 360° (API)" bridge (bring your own API key)

   Providers (REST flows verified against the Dec-2026 docs):
     · Tripo 3D v3  https://openapi.tripo3d.ai/v3
         POST /files                        (multipart image → file_token)
         POST /generation/image-to-model    { input, model, texture:false, pbr:false }
         GET  /tasks/{task_id}              → output.model_url
     · Tripo 3D v2  https://api.tripo3d.ai/v2/openapi   (legacy, still served)
         POST /upload                       (multipart image → image_token)
         POST /task                         { type:"image_to_model", file:{ type, file_token } }
         GET  /task/{task_id}               → output.pbr_model | model
     · Meshy v2     https://api.meshy.ai/openapi/v2
         POST /image-to-3d                  { image_url: dataURI, should_texture:false, target_formats:["glb"] }
         GET  /tasks/{id}                   → output.model_urls.glb
     · Meshy v1     https://api.meshy.ai/openapi/v1   (legacy)
         POST /image-to-3d                  { image_url: dataURI, should_texture:false }
         GET  /image-to-3d/{id}             → model_urls.glb

   Reality check: Tripo and Meshy both refuse direct browser cross-origin
   calls (CORS) — that is documented by both vendors. So every request can
   be routed through an optional local proxy URL (tools/cors-proxy.py),
   or the buyer downloads the .glb from the provider and drops it on page.

   Zero network by default: nothing here calls fetch() until the user has
   loaded an image, typed their own key and pressed "Generate 360° 3D Model".
   Keys live in memory only unless "Save key in this browser" is ticked.
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  const $ = function (s, root) { return (root || document).querySelector(s); };
  const $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };

  /* Tripo v3 requires an explicit model id (no fallback default). */
  const TRIPO_V3_MODEL = 'v3.5-20261108';
  const LS_KEYS = 'stipple.ai3d.keys.v1';

  const PROVIDERS = {
    tripo: {
      id: 'tripo', name: 'Tripo 3D', short: 'TRIPO',
      versions: [{ id: 'v3', label: 'v3 · current' }, { id: 'v2', label: 'v2 · legacy' }],
      keyPlaceholder: 'tsk_…', keyUrl: 'https://platform.tripo3d.ai/api-keys'
    },
    meshy: {
      id: 'meshy', name: 'Meshy', short: 'MESHY',
      versions: [{ id: 'v2', label: 'v2 · current' }, { id: 'v1', label: 'v1 · legacy' }],
      keyPlaceholder: 'msy_…', keyUrl: 'https://www.meshy.ai/developers/keys'
    }
  };

  /* Tiny 80-triangle icosphere GLB used ONLY by the labelled mock path
     (?mock=ai3d or window.__STIPPLE_AI3D_MOCK__ = true) — no network. */
  const MOCK_GLB_B64 = 'Z2xURgIAAAAMHAAAkAMAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAiLCJnZW5lcmF0b3IiOiJTVElQUExFIHYxLjIgbW9jayAzNjAgZGVtbyJ9LCJzY2VuZSI6MCwic2NlbmVzIjpbeyJub2RlcyI6WzBdfV0sIm5vZGVzIjpbeyJtZXNoIjowLCJuYW1lIjoibW9ja18zNjBfc2N1bHB0dXJlIn1dLCJtZXNoZXMiOlt7Im5hbWUiOiJtb2NrXzM2MF9zY3VscHR1cmUiLCJwcmltaXRpdmVzIjpbeyJhdHRyaWJ1dGVzIjp7IlBPU0lUSU9OIjowLCJOT1JNQUwiOjF9LCJpbmRpY2VzIjoyLCJtYXRlcmlhbCI6MH1dfV0sIm1hdGVyaWFscyI6W3sibmFtZSI6Im1vY2tfbWF0dGUiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJiYXNlQ29sb3JGYWN0b3IiOlswLjgyLDAuOCwwLjc2LDEuMF0sIm1ldGFsbGljRmFjdG9yIjowLjAsInJvdWdobmVzc0ZhY3RvciI6MC42NX19XSwiYnVmZmVycyI6W3siYnl0ZUxlbmd0aCI6NjI0MH1dLCJidWZmZXJWaWV3cyI6W3siYnVmZmVyIjowLCJieXRlT2Zmc2V0IjowLCJieXRlTGVuZ3RoIjoyODgwLCJ0YXJnZXQiOjM0OTYyfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6Mjg4MCwiYnl0ZUxlbmd0aCI6Mjg4MCwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjU3NjAsImJ5dGVMZW5ndGgiOjQ4MCwidGFyZ2V0IjozNDk2M31dLCJhY2Nlc3NvcnMiOlt7ImJ1ZmZlclZpZXciOjAsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50IjoyNDAsInR5cGUiOiJWRUMzIiwibWluIjpbLTAuOTIsLTEuMDgsLTAuODZdLCJtYXgiOlswLjkyLDEuMDgsMC44Nl19LHsiYnVmZmVyVmlldyI6MSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjI0MCwidHlwZSI6IlZFQzMifSx7ImJ1ZmZlclZpZXciOjIsImNvbXBvbmVudFR5cGUiOjUxMjMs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';

  const S = {
    provider: 'tripo',
    version: { tripo: 'v3', meshy: 'v2' },
    keys: { tripo: '', meshy: '' },
    saved: { tripo: false, meshy: false },
    proxy: '',
    mock: false,
    busy: false,
    abort: null,
    image: null,       // { img, file, name } set by app.js after an image drop
    prepared: null,    // { file, name, blob, dataUrl, filename }
    inited: false
  };
  let hooks = { onModel: function () { return Promise.resolve(); }, toast: function () {}, setStatus: function () {} };

  /* ───────────────────────────── storage ───────────────────────────── */
  function loadSavedKeys() {
    try {
      const raw = global.localStorage.getItem(LS_KEYS);
      if (!raw) return {};
      const obj = JSON.parse(raw);
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  function persistKey(provider, key, on) {
    const saved = loadSavedKeys();
    if (on && key) saved[provider] = key; else delete saved[provider];
    try {
      if (Object.keys(saved).length) global.localStorage.setItem(LS_KEYS, JSON.stringify(saved));
      else global.localStorage.removeItem(LS_KEYS);
    } catch (e) { /* storage may be blocked (private mode / file://) — stay in memory */ }
  }

  /* ───────────────────────────── helpers ───────────────────────────── */
  function sleep(ms, signal) {
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) { reject(abortError()); return; }
      let onAbort = null;
      const t = setTimeout(function () {
        if (signal && onAbort) signal.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      onAbort = function () { clearTimeout(t); reject(abortError()); };
      if (signal) signal.addEventListener('abort', onAbort, { once: true });
    });
  }
  function abortError() { const e = new Error('Aborted'); e.name = 'AbortError'; return e; }

  function base64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function fileBase(name) {
    return String(name || 'image').replace(/\.[^.]+$/, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20) || 'image';
  }

  /* route an absolute upstream URL through the optional local proxy:
     <proxy>/?url=<encodeURIComponent(target)>   (see tools/cors-proxy.py) */
  function proxied(url) {
    const base = (S.proxy || '').trim().replace(/\/+$/, '');
    if (!base) return url;
    return base + '/?url=' + encodeURIComponent(url);
  }

  async function apiFetch(url, init) {
    let res;
    try {
      res = await fetch(proxied(url), init);
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      const e = new Error('Network / CORS failure');
      e.code = 'CORS';
      e.cause = err;
      throw e;
    }
    return res;
  }

  /* ───────────────────────────── UI helpers ────────────────────────── */
  function showProg(stage, pct) {
    const wrap = $('#aiProg');
    wrap.hidden = false;
    $('#aiStage').textContent = stage;
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    $('#aiPct').textContent = p + '%';
    $('#aiBarFill').style.width = p + '%';
  }
  function hideProg() { $('#aiProg').hidden = true; }
  function clearError() {
    const el = $('#aiErr');
    el.hidden = true;
    el.textContent = '';
  }
  function showError(msg, linkUrl) {
    const el = $('#aiErr');
    el.textContent = msg;
    if (linkUrl) {
      el.appendChild(document.createTextNode(' '));
      const a = document.createElement('a');
      a.href = linkUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = 'Open the .glb URL ↗';
      el.appendChild(a);
    }
    el.hidden = false;
  }

  function updateGenLabel() {
    const title = $('#aiGenTitle');
    const sub = $('#aiGenSub');
    if (S.busy) {
      title.textContent = 'Cancel generation';
      sub.textContent = 'cancel here · the provider task keeps running';
      return;
    }
    title.textContent = 'Generate 360° 3D Model';
    if (S.mock) { sub.textContent = 'Mock pipeline · no network · no key needed'; return; }
    sub.textContent = PROVIDERS[S.provider].name + ' · ' + S.version[S.provider] + ' · ~1–2 min · uses your credits';
  }

  function updateKeyHint() {
    const p = S.provider;
    $('#aiKeyHint').textContent = S.saved[p]
      ? 'On · stored only in this browser (localStorage). Clear removes it.'
      : 'Off · kept in memory for this tab only. Never sent anywhere except the provider you pick.';
  }

  function buildVersionSeg() {
    const seg = $('#aiVersionSeg');
    seg.innerHTML = '';
    PROVIDERS[S.provider].versions.forEach(function (v) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-version', v.id);
      b.textContent = v.label;
      seg.appendChild(b);
    });
  }

  function renderProvider() {
    const p = PROVIDERS[S.provider];
    $$('#aiProviderSeg button').forEach(function (b) {
      const on = b.getAttribute('data-provider') === S.provider;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    buildVersionSeg();
    $$('#aiVersionSeg button').forEach(function (b) {
      const on = b.getAttribute('data-version') === S.version[S.provider];
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('#aiProviderMeta').textContent = S.mock
      ? 'MOCK · NO API CALL'
      : (p.short + ' · ' + S.version[S.provider].toUpperCase());
    const keyInput = $('#aiKey');
    keyInput.placeholder = p.keyPlaceholder;
    keyInput.value = S.keys[S.provider];
    $('#aiKeyLink').href = p.keyUrl;
    $('#aiSaveKey').checked = !!S.saved[S.provider];
    updateKeyHint();
    updateGenLabel();
  }

  /* ───────────────────────────── image prep ────────────────────────── */
  function setImage(image) {
    S.image = image || null;
    S.prepared = null;
    clearError();
    const line = $('#aiImgLine');
    if (line) {
      line.textContent = image
        ? 'Source image · ' + image.name + ' · ' + image.img.width + ' × ' + image.img.height + ' px — ready to upload'
        : 'No image yet — drop a PNG / JPG / WebP in the drop zone above.';
    }
    if (S.mock && image) showProg('MOCK READY · NO API CALL', 0);
  }

  /* normalise any dropped image to a ≤1280px PNG blob + data URI */
  function prepareImage(image) {
    if (S.prepared && S.prepared.file === image.file && S.prepared.name === image.name) {
      return Promise.resolve(S.prepared);
    }
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(image.file);
      const img = new Image();
      img.onload = function () {
        try {
          const maxSide = 1280;
          const k = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * k));
          const h = Math.max(1, Math.round(img.height * k));
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          c.toBlob(function (blob) {
            URL.revokeObjectURL(url);
            if (!blob) { reject(new Error('Could not encode the image for upload.')); return; }
            const fr = new FileReader();
            fr.onload = function () {
              S.prepared = {
                file: image.file, name: image.name, blob: blob,
                dataUrl: fr.result, filename: 'stipple-input.png'
              };
              resolve(S.prepared);
            };
            fr.onerror = function () { reject(new Error('Could not read the image data.')); };
            fr.readAsDataURL(blob);
          }, 'image/png');
        } catch (err) { URL.revokeObjectURL(url); reject(err); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Could not decode the image.')); };
      img.src = url;
    });
  }

  /* ───────────────────────── provider: Tripo 3D ────────────────────── */
  async function tripoJson(res, stage) {
    const raw = await res.text();
    let body = null;
    try { body = raw ? JSON.parse(raw) : null; } catch (e) { /* non-JSON (proxy page etc.) */ }
    if (!res.ok || (body && typeof body.code === 'number' && body.code !== 0)) {
      const msg = (body && (body.message || body.msg || body.suggestion)) ||
        (raw && raw.length < 300 ? raw : '') || ('HTTP ' + res.status);
      const err = new Error('Tripo ' + stage + ' failed: ' + msg + ' (HTTP ' + res.status + ')');
      err.httpStatus = res.status;
      if (body && body.code != null) err.providerCode = body.code;
      throw err;
    }
    if (!body) {
      const err = new Error('Unexpected non-JSON reply from Tripo (' + stage + ', HTTP ' + res.status + ')');
      err.httpStatus = res.status;
      throw err;
    }
    return body.data || body;
  }

  async function pollTripo(version, key, taskId, onProgress, signal) {
    const url = version === 'v3'
      ? 'https://openapi.tripo3d.ai/v3/tasks/' + encodeURIComponent(taskId)
      : 'https://api.tripo3d.ai/v2/openapi/task/' + encodeURIComponent(taskId);
    const t0 = Date.now();
    let tries = 0;
    while (true) {
      await sleep(tries < 3 ? 1100 : 2300, signal);
      const data = await tripoJson(await apiFetch(url, { headers: { Authorization: 'Bearer ' + key }, signal: signal }), 'task poll');
      const status = String(data.status || '').toLowerCase();
      const pct = typeof data.progress === 'number' ? data.progress : null;
      if (status === 'success' || status === 'succeeded') { onProgress('MODEL READY', 95); return data.output || {}; }
      if (status === 'failed' || status === 'banned' || status === 'expired' || status === 'cancelled' || status === 'canceled') {
        throw new Error('Tripo task ' + status + (data.error_message ? ': ' + data.error_message : ''));
      }
      const mapped = pct != null ? Math.min(93, 16 + Math.round(pct * 0.77)) : Math.min(85, 18 + tries * 4);
      onProgress((status === 'queued' ? 'QUEUED' : 'RECONSTRUCTING 360°') + ' · ' + taskId.slice(0, 8) + '…', mapped);
      tries++;
      if (Date.now() - t0 > 8 * 60 * 1000) throw new Error('Timed out after 8 min waiting for Tripo task ' + taskId + '. It may still finish in your Tripo console.');
    }
  }

  async function runTripo(version, key, prep, onProgress, signal) {
    const auth = { Authorization: 'Bearer ' + key };
    if (version === 'v3') {
      const base = 'https://openapi.tripo3d.ai/v3';
      onProgress('UPLOADING IMAGE', 4);
      const fd = new FormData();
      fd.append('file', prep.blob, prep.filename);
      const up = await tripoJson(await apiFetch(base + '/files', { method: 'POST', headers: auth, body: fd, signal: signal }), 'upload');
      const token = up.file_token || up.image_token;
      if (!token) throw new Error('Tripo v3 upload returned no file_token.');
      onProgress('SUBMITTING TASK', 14);
      const created = await tripoJson(await apiFetch(base + '/generation/image-to-model', {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, auth),
        /* STIPPLE samples geometry + vertex colour only → bare mesh (cheaper, faster) */
        body: JSON.stringify({ input: token, model: TRIPO_V3_MODEL, texture: false, pbr: false }),
        signal: signal
      }), 'task create');
      const taskId = created.task_id || created.id;
      if (!taskId) throw new Error('Tripo v3 did not return a task_id.');
      const out = await pollTripo(version, key, taskId, onProgress, signal);
      const url = out.model_url || out.pbr_model || out.model || out.base_model;
      if (!url) throw new Error('Tripo task finished but returned no model URL.');
      return { url: url, providerLabel: 'Tripo 3D', version: 'v3' };
    }
    /* v2 legacy (still served in parallel by Tripo) */
    const base = 'https://api.tripo3d.ai/v2/openapi';
    onProgress('UPLOADING IMAGE', 4);
    const fd = new FormData();
    fd.append('file', prep.blob, prep.filename);
    const up = await tripoJson(await apiFetch(base + '/upload', { method: 'POST', headers: auth, body: fd, signal: signal }), 'upload');
    const token = up.image_token || up.file_token;
    if (!token) throw new Error('Tripo v2 upload returned no image_token.');
    onProgress('SUBMITTING TASK', 14);
    const created = await tripoJson(await apiFetch(base + '/task', {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, auth),
      body: JSON.stringify({ type: 'image_to_model', file: { type: 'png', file_token: token } }),
      signal: signal
    }), 'task create');
    const taskId = created.task_id;
    if (!taskId) throw new Error('Tripo v2 did not return a task_id.');
    const out = await pollTripo(version, key, taskId, onProgress, signal);
    const url = out.pbr_model || out.model || out.base_model;
    if (!url) throw new Error('Tripo task finished but returned no model URL.');
    return { url: url, providerLabel: 'Tripo 3D', version: 'v2' };
  }

  /* ───────────────────────────── provider: Meshy ───────────────────── */
  async function meshyJson(res) {
    const raw = await res.text();
    let body = null;
    try { body = raw ? JSON.parse(raw) : null; } catch (e) { /* non-JSON */ }
    if (!res.ok) {
      const msg = (body && (body.message || (body.task_error && body.task_error.message) || body.error)) ||
        (raw && raw.length < 300 ? raw : '') || ('HTTP ' + res.status);
      const err = new Error('Meshy API error: ' + msg + ' (HTTP ' + res.status + ')');
      err.httpStatus = res.status;
      throw err;
    }
    if (!body) {
      const err = new Error('Unexpected non-JSON reply from Meshy (HTTP ' + res.status + ')');
      err.httpStatus = res.status;
      throw err;
    }
    return body;
  }

  async function runMeshy(version, key, prep, onProgress, signal) {
    const headers = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
    onProgress('SUBMITTING TASK', 8);
    let taskId, pollUrl;
    if (version === 'v2') {
      const res = await apiFetch('https://api.meshy.ai/openapi/v2/image-to-3d', {
        method: 'POST', headers: headers,
        /* should_texture:false — STIPPLE restyles geometry itself; ignores textures */
        body: JSON.stringify({ image_url: prep.dataUrl, should_texture: false, target_formats: ['glb'] }),
        signal: signal
      });
      const task = await meshyJson(res);
      taskId = task.id || task.result;
      if (!taskId) throw new Error('Meshy v2 did not return a task id.');
      pollUrl = 'https://api.meshy.ai/openapi/v2/tasks/' + encodeURIComponent(taskId);
    } else {
      const res = await apiFetch('https://api.meshy.ai/openapi/v1/image-to-3d', {
        method: 'POST', headers: headers,
        body: JSON.stringify({ image_url: prep.dataUrl, should_texture: false }),
        signal: signal
      });
      const task = await meshyJson(res);
      taskId = task.result || task.id;
      if (!taskId) throw new Error('Meshy v1 did not return a task id.');
      pollUrl = 'https://api.meshy.ai/openapi/v1/image-to-3d/' + encodeURIComponent(taskId);
    }
    const t0 = Date.now();
    let tries = 0;
    while (true) {
      await sleep(tries < 3 ? 1100 : 2400, signal);
      const res = await apiFetch(pollUrl, { headers: { Authorization: 'Bearer ' + key }, signal: signal });
      const data = await meshyJson(res);
      const status = String(data.status || '').toUpperCase();
      const pct = typeof data.progress === 'number' ? data.progress : null;
      if (status === 'SUCCEEDED') {
        const glb = (data.output && data.output.model_urls && data.output.model_urls.glb) ||
          (data.model_urls && data.model_urls.glb);
        if (!glb) throw new Error('Meshy task succeeded but returned no GLB URL.');
        onProgress('MODEL READY', 95);
        return { url: glb, providerLabel: 'Meshy', version: version };
      }
      if (status === 'FAILED' || status === 'CANCELED') {
        const msg = data.task_error && data.task_error.message;
        throw new Error('Meshy task ' + status.toLowerCase() + (msg ? ': ' + msg : ''));
      }
      const mapped = pct != null ? Math.min(93, 15 + Math.round(pct * 0.78)) : Math.min(85, 18 + tries * 4);
      onProgress((status === 'PENDING' ? 'QUEUED' : 'RECONSTRUCTING 360°') + ' · ' + taskId.slice(0, 8) + '…', mapped);
      tries++;
      if (Date.now() - t0 > 8 * 60 * 1000) throw new Error('Timed out after 8 min waiting for Meshy task ' + taskId + '.');
    }
  }

  async function fetchModelBuffer(url, signal) {
    let res;
    try {
      res = await fetch(proxied(url), { signal: signal });
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      const e = new Error('Model download blocked (CORS)');
      e.code = 'DOWNLOAD_CORS';
      e.url = url;
      throw e;
    }
    if (!res.ok) {
      const e = new Error('Model download failed (HTTP ' + res.status + ')');
      e.httpStatus = res.status;
      e.url = url;
      throw e;
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 20) throw new Error('Downloaded .glb is empty.');
    return buf;
  }

  /* ───────────────────────────── error map ─────────────────────────── */
  function handleError(err) {
    const e = err || {};
    const proxy = (S.proxy || '').trim();
    const providerName = PROVIDERS[S.provider].name;
    hideProg();
    if (e.name === 'AbortError') {
      showError('Generation cancelled in STIPPLE. Heads-up: the provider task keeps running on your account.');
      return;
    }
    if (e.code === 'CORS') {
      if (proxy) {
        showError('Could not reach the proxy at ' + proxy + '. Is tools/cors-proxy.py running? Start it with: python3 tools/cors-proxy.py');
      } else {
        showError('Blocked by CORS — ' + providerName + ' refuses direct browser calls (expected, not a bug in STIPPLE). Fix it one of two ways: (1) run the bundled proxy — python3 tools/cors-proxy.py — and put http://localhost:8787 in "Local proxy URL"; or (2) download the .glb from ' + providerName + '\'s site and drop it onto this page.');
      }
      return;
    }
    if (e.code === 'DOWNLOAD_CORS' || (e.url && e.code !== 'CORS')) {
      if (e.code === 'DOWNLOAD_CORS') {
        showError('The 360° model is finished, but the download was blocked by CORS. Open the .glb URL below in a new tab to save it, then drop it here — or use the local proxy.', e.url);
        return;
      }
    }
    if (e.httpStatus === 401 || e.httpStatus === 403 || e.providerCode === 401 || e.providerCode === 1001) {
      showError('API key rejected (HTTP ' + e.httpStatus + '). Check that the key is active for ' + providerName + ', has credits, and matches the selected provider.');
      return;
    }
    if (e.httpStatus === 402) {
      showError('Out of credits on ' + providerName + ' (HTTP 402). Top up in the provider console and try again.');
      return;
    }
    showError(e.message || String(err));
  }

  function baseNameOfImage() {
    return S.image ? fileBase(S.image.name) : 'image';
  }

  /* ───────────────────────────── main flows ────────────────────────── */
  async function generate() {
    clearError();
    if (S.mock) return runMock();
    const p = PROVIDERS[S.provider];
    const key = (S.keys[S.provider] || '').trim();
    if (!S.image) {
      showError('No image loaded yet. Drop a PNG / JPG / WebP in 01 SOURCE first — the Local 2.5D Relief below the tabs is instant and offline too.');
      return;
    }
    if (!key) {
      showError('Enter your ' + p.name + ' API key first — it stays on this device and is only sent to ' + p.name + '.');
      $('#aiKey').focus();
      return;
    }
    S.busy = true;
    S.abort = new AbortController();
    const signal = S.abort.signal;
    $('#aiGenBtn').classList.add('is-busy');
    updateGenLabel();
    showProg('PREPARING IMAGE', 2);
    hooks.setStatus('GENERATING 360°');
    try {
      const prep = await prepareImage(S.image);
      const runner = S.provider === 'tripo' ? runTripo : runMeshy;
      const version = S.version[S.provider];
      const result = await runner(version, key, prep, function (stage, pct) { showProg(stage, pct); }, signal);
      showProg('DOWNLOADING .GLB', 97);
      const buffer = await fetchModelBuffer(result.url, signal);
      showProg('BUILDING DOT SCULPTURE', 99);
      const name = (S.provider === 'tripo' ? 'tripo' : 'meshy') + '-360-' + baseNameOfImage() + '.glb';
      await hooks.onModel(buffer, name);
      showProg('LOADED · ' + result.providerLabel + ' ' + result.version + ' · ' + (buffer.byteLength / 1048576).toFixed(2) + ' MB .GLB', 100);
      hooks.toast('360° AI model loaded — restyle it with Flow Motion, density & palettes');
    } catch (err) {
      handleError(err);
    } finally {
      S.busy = false;
      S.abort = null;
      $('#aiGenBtn').classList.remove('is-busy');
      updateGenLabel();
      hooks.setStatus('READY');
    }
  }

  /* clearly-labelled zero-network mock path for QA / demos (?mock=ai3d) */
  function runMock() {
    if (!S.image) { showError('The mock run needs an image — drop any PNG / JPG in 01 SOURCE first.'); return; }
    S.busy = true;
    S.abort = new AbortController();
    const signal = S.abort.signal;
    $('#aiGenBtn').classList.add('is-busy');
    updateGenLabel();
    hooks.setStatus('MOCK RUN');
    (async function () {
      try {
        showProg('MOCK · NO API CALL · PREPARING IMAGE', 5);
        await sleep(550, signal);
        showProg('MOCK · UPLOADING IMAGE', 16);
        await sleep(650, signal);
        showProg('MOCK · SUBMITTING TASK · mock-task-360', 30);
        await sleep(750, signal);
        showProg('MOCK · RECONSTRUCTING 360° · 28%', 44);
        await sleep(750, signal);
        showProg('MOCK · RECONSTRUCTING 360° · 64%', 70);
        await sleep(750, signal);
        showProg('MOCK · DOWNLOADING .GLB', 94);
        await sleep(400, signal);
        const buf = base64ToArrayBuffer(MOCK_GLB_B64);
        await hooks.onModel(buf, 'mock-360-' + baseNameOfImage() + '.glb');
        showProg('MOCK · LOADED INTO STUDIO · NO API CALL', 100);
      } catch (err) {
        handleError(err);
      } finally {
        S.busy = false;
        S.abort = null;
        $('#aiGenBtn').classList.remove('is-busy');
        updateGenLabel();
        hooks.setStatus('READY');
      }
    })();
  }

  /* ───────────────────────────── wiring ────────────────────────────── */
  function wireAI() {
    $('#aiProviderSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b || S.busy) return;
      const next = b.getAttribute('data-provider');
      if (next === S.provider) return;
      S.provider = next;
      clearError(); hideProg();
      renderProvider();
    });
    $('#aiVersionSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b || S.busy) return;
      S.version[S.provider] = b.getAttribute('data-version');
      renderProvider();
    });
    $('#aiKey').addEventListener('input', function (e) {
      const v = e.target.value;
      S.keys[S.provider] = v;
      if (S.saved[S.provider]) persistKey(S.provider, v.trim(), true);
    });
    $('#aiSaveKey').addEventListener('change', function (e) {
      S.saved[S.provider] = !!e.target.checked;
      persistKey(S.provider, (S.keys[S.provider] || '').trim(), S.saved[S.provider]);
      updateKeyHint();
    });
    $('#aiClearKey').addEventListener('click', function () {
      const p = S.provider;
      S.keys[p] = '';
      S.saved[p] = false;
      persistKey(p, '', false);
      $('#aiKey').value = '';
      $('#aiSaveKey').checked = false;
      updateKeyHint();
      clearError();
      hooks.toast('API key cleared — memory and browser storage');
    });
    $('#aiProxy').addEventListener('input', function (e) {
      S.proxy = e.target.value.trim();
    });
    $('#aiGenBtn').addEventListener('click', function () {
      if (S.busy) { if (S.abort) S.abort.abort(); return; }
      generate();
    });
  }

  /* ───────────────────────────── public API ────────────────────────── */
  function init(opts) {
    if (S.inited) return;
    hooks = Object.assign(hooks, opts || {});
    S.mock = /(\?|&)mock=ai3d\b/.test(global.location.search) || global.__STIPPLE_AI3D_MOCK__ === true;
    const saved = loadSavedKeys();
    Object.keys(S.keys).forEach(function (p) {
      if (typeof saved[p] === 'string' && saved[p]) { S.keys[p] = saved[p]; S.saved[p] = true; }
    });
    wireAI();
    renderProvider();
    if (S.mock) {
      $('#aiOpts') && $('#aiOpts').classList.add('is-mock');
      $('#aiProviderMeta').textContent = 'MOCK · NO API CALL';
    }
    S.inited = true;
  }

  function onModeChange(mode) {
    if (mode === 'ai3d') clearError();
  }

  global.StippleAI3D = { init: init, setImage: setImage, onModeChange: onModeChange };
  global.__stippleAI3D = {
    state: S, providers: PROVIDERS, generate: generate,
    runTripo: runTripo, runMeshy: runMeshy, proxied: proxied,
    prepareImage: prepareImage, loadSavedKeys: loadSavedKeys
  };
})(window);
