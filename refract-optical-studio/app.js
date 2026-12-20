/* ══════════════════════════════════════════════════════════════════════════
   REFRACT — Optical Glass & Shader Studio · app.js
   State, UI wiring, typography canvas, exports (PNG / WebM / Embed), presets
   100% client-side — no network requests, no uploads.
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var D = window.REFRACT_DATA;
  var SH = window.REFRACT_SHADERS;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var Q = new URLSearchParams(location.search);
  var EMBED = Q.get('embed') === '1';
  var FORCE_FALLBACK = Q.get('fallback') === '1';

  /* ── state ─────────────────────────────────────────────────────────── */
  var state = {
    mode: 'boot',          // 'webgl' | 'fallback'
    webgl: false,
    ready: false,
    reduced: false,
    frames: 0,
    fps: 0,
    time: 1.15,
    sourceMode: 'plate',   // 'plate' | 'type'
    plate: 'fluted',       // plate id or 'upload'
    upload: null,          // { name, width, height, dataUrl, img }
    type: Object.assign({}, D.DEFAULT_TYPE),
    params: Object.assign({}, D.DEFAULT_PARAMS),
    presetId: 'reed-monograph',
    preset: null,
    modified: false,
    splitOn: false,
    split: 0.5,
    backdrop: 'checker',
    motion: true,
    exporting: false,
    contextLost: false,
    contextLostCount: 0,
    contextRestoredCount: 0,
    recording: false,
    recordingDur: 0,
    recordingStart: 0,
    lastExport: null,
    webm: { supported: false, mime: null, reason: '' },
    ui: {
      modalOpen: false, modalTab: 'png',
      png: { size: '2', bg: 'canvas', solid: '#0B0B0C' },
      webm: { dur: '5' },
      embed: { fmt: 'html' }
    }
  };
  window.__REFRACT__ = state;

  var engine = null;
  var typeCanvas = document.createElement('canvas');
  typeCanvas.width = 1600; typeCanvas.height = 900;
  var plateImgs = {};
  var timeSec = 1.15;
  var lastFrame = 0;
  var fpsWindowStart = 0, fpsCount = 0;
  var pointer = { x: 0.66, y: 0.55, vel: 0, press: 0, lastX: 0, lastY: 0, lastT: 0 };
  var pressTarget = 0, pressCur = 0;
  var splitDragging = false;
  var currentEmbed = null;
  var toastTimer = 0;
  var lastPresetLoad = null;

  var app = $('#app');
  var canvasEl = $('#gl');
  var canvasWrap = $('#canvasWrap');
  var frame = $('#frame');
  var fallback = $('#fallback');
  var fallbackArt = $('#fallbackArt');
  var splitOverlay = $('#splitOverlay');
  var splitLine = $('#splitLine');
  var inspector = $('#inspector');
  var exportModal = $('#exportModal');

  /* ── small utils ───────────────────────────────────────────────────── */
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function hexToRgb01(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return [0.043, 0.043, 0.047];
    var n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  function isHex(v) { return /^#[0-9a-fA-F]{6}$/.test(String(v || '')); }
  function slugify(s) { return String(s || 'look').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'look'; }
  function fmtBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 30000);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2600);
  }
  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image failed: ' + src)); };
      img.src = src;
    });
  }

  /* ── control schema helpers ────────────────────────────────────────── */
  var RANGE = {};
  D.LAYERS.forEach(function (L) { L.params.forEach(function (c) { RANGE[c.key] = c; }); });
  D.GRADE.forEach(function (c) { RANGE[c.key] = c; });

  var TYPE_SLIDERS = [
    { key: 'size', label: 'Size', min: 60, max: 220, step: 1 },
    { key: 'tracking', label: 'Tracking', min: -6, max: 24, step: 1 },
    { key: 'leading', label: 'Leading', min: 80, max: 120, step: 1 }
  ];
  TYPE_SLIDERS.forEach(function (c) { RANGE[c.key] = c; });

  function fmtVal(key, v) {
    if (key === 'liquidScale') return (+v).toFixed(1);
    if (key === 'fluteAngle') return Math.round(v) + '°';
    if (key === 'temp') return (v > 0 ? '+' : '') + Math.round(v);
    if (key === 'size') return Math.round(v) + ' px';
    if (key === 'tracking') return (v / 100).toFixed(2) + ' em';
    if (key === 'leading') return Math.round(v) + '%';
    return String(Math.round(v));
  }

  function sanitizeParams(src, base) {
    var out = Object.assign({}, base || D.DEFAULT_PARAMS);
    if (!src || typeof src !== 'object') return out;
    D.paramKeys.forEach(function (k) {
      if (typeof src[k] === 'number' && isFinite(src[k])) {
        if (/On$/.test(k)) out[k] = src[k] ? 1 : 0;
        else {
          var r = RANGE[k];
          out[k] = r ? clamp(src[k], r.min, r.max) : src[k];
        }
      }
    });
    return out;
  }
  function sanitizeType(src) {
    var base = Object.assign({}, D.DEFAULT_TYPE);
    if (!src || typeof src !== 'object') return base;
    if (typeof src.text === 'string') base.text = src.text.slice(0, 120);
    if (typeof src.caption === 'string') base.caption = src.caption.slice(0, 80);
    if (src.font === 'sans' || src.font === 'mono') base.font = src.font;
    if (src.weight === 300 || src.weight === 400 || src.weight === 500 || src.weight === '300' || src.weight === '400' || src.weight === '500') base.weight = +src.weight;
    if (typeof src.size === 'number') base.size = clamp(src.size, 60, 220);
    if (typeof src.tracking === 'number') base.tracking = clamp(src.tracking, -6, 24);
    if (typeof src.leading === 'number') base.leading = clamp(src.leading, 80, 120);
    if (src.align === 'left' || src.align === 'center' || src.align === 'right') base.align = src.align;
    if (src.bg === 'transparent' || isHex(src.bg)) base.bg = src.bg;
    if (isHex(src.color)) base.color = src.color;
    if (typeof src.marks === 'boolean') base.marks = src.marks;
    return base;
  }

  /* ── typography canvas ─────────────────────────────────────────────── */
  function drawType(W, H) {
    var c = typeCanvas;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    var ctx = c.getContext('2d');
    var k = W / 1280;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, 1280, 720);
    var t = state.type;

    if (t.bg !== 'transparent') { ctx.fillStyle = t.bg; ctx.fillRect(0, 0, 1280, 720); }

    var fam = t.font === 'mono' ? '"DM Mono", monospace' : '"DM Sans", sans-serif';
    var weight = t.font === 'mono' ? 500 : (+t.weight || 300);
    var pad = 56;

    if (t.marks) {
      ctx.save();
      ctx.font = '500 10px "DM Mono", monospace';
      ctx.fillStyle = t.color;
      ctx.globalAlpha = 0.55;
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '1.8px';
      ctx.textAlign = 'left'; ctx.fillText('REFRACT — OPTICAL TYPE', pad, 44);
      ctx.textAlign = 'right'; ctx.fillText('PLATE 01 / 2026', 1280 - pad, 44);
      ctx.restore();
    }

    var lines = String(t.text || '').split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s.length; }).slice(0, 4);
    if (!lines.length) lines.push(' ');
    var size = +t.size;
    var maxW = 1280 - pad * 2;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    if ('letterSpacing' in ctx) ctx.letterSpacing = (t.tracking * size / 100) + 'px';
    ctx.font = weight + ' ' + size + 'px ' + fam;
    var fit = 1;
    lines.forEach(function (l) { var w = ctx.measureText(l).width; if (w > maxW) fit = Math.min(fit, maxW / w); });
    var eff = Math.max(12, Math.floor(size * fit));
    ctx.font = weight + ' ' + eff + 'px ' + fam;
    if ('letterSpacing' in ctx) ctx.letterSpacing = (t.tracking * eff / 100) + 'px';
    ctx.fillStyle = t.color;
    ctx.textAlign = t.align;
    var x = t.align === 'center' ? 640 : t.align === 'right' ? 1280 - pad : pad;
    var lh = eff * (t.leading / 100);
    var blockH = lines.length * lh;
    var blockTop = 360 - blockH / 2;
    var capH = eff * 0.70;
    var baseY = blockTop + (lh - capH) / 2 + capH;
    lines.forEach(function (l, i) { ctx.fillText(l, x, baseY + i * lh); });

    if (t.caption) {
      ctx.font = '500 11.5px "DM Mono", monospace';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '2.6px';
      ctx.fillStyle = t.color;
      ctx.globalAlpha = 0.68;
      ctx.textAlign = t.align;
      var cy = Math.min(blockTop + blockH + 42, 720 - 46);
      ctx.fillText(String(t.caption).toUpperCase(), x, cy);
    }
    ctx.restore();
    return c;
  }

  /* ── engine source / params ────────────────────────────────────────── */
  function currentSourceElement() {
    if (state.sourceMode === 'type') {
      drawType(1600, 900);
      return typeCanvas;
    }
    if (state.plate === 'upload' && state.upload && state.upload.img) return state.upload.img;
    var p = plateById(state.plate) || D.PLATES[0];
    return plateImgs[p.id] || null;
  }
  function plateById(id) {
    for (var i = 0; i < D.PLATES.length; i++) if (D.PLATES[i].id === id) return D.PLATES[i];
    return null;
  }
  function applySource() {
    updateSrcMeta();
    if (!engine) { updateFallbackArt(); return; }
    var src = currentSourceElement();
    if (src) state.sourceOk = engine.setSource(src);
    updateFallbackArt();
  }
  function applyParams() {
    if (engine) engine.setParams(state.params);
  }
  function updateSrcMeta() {
    var el = $('#srcMeta');
    if (state.sourceMode === 'type') { el.textContent = 'TYPE CANVAS · 16:9'; return; }
    if (state.plate === 'upload' && state.upload) { el.textContent = state.upload.width + ' × ' + state.upload.height + ' · UPLOAD'; return; }
    var p = plateById(state.plate) || D.PLATES[0];
    el.textContent = p.meta;
  }
  function updateFallbackArt() {
    if (!fallbackArt) return;
    var url = '';
    if (state.sourceMode === 'type') {
      drawType(1600, 900);
      url = typeCanvas.toDataURL('image/png');
    } else if (state.plate === 'upload' && state.upload) url = state.upload.dataUrl;
    else {
      var p = plateById(state.plate) || D.PLATES[0];
      url = p.file;
    }
    fallbackArt.style.backgroundImage = 'url("' + url + '")';
  }
  function renderOnce() {
    if (!engine || state.mode !== 'webgl' || state.exporting) return;
    engine.setTime(timeSec);
    engine.setPointer(pointer.x, pointer.y, pointer.vel, pressCur);
    engine.render();
  }

  /* ── UI builders ───────────────────────────────────────────────────── */
  function buildLayers() {
    var host = $('#layers');
    var html = '';
    D.LAYERS.forEach(function (L) {
      html += '<section class="layer" data-layer="' + L.id + '">' +
        '<header class="layer__head">' +
          '<div class="layer__title"><span class="micro layer__idx">' + L.index + '</span><h2>' + L.name + '</h2></div>' +
          '<div class="layer__tools">' +
            '<button class="layer__reset micro" data-reset="' + L.id + '" type="button" title="Reset ' + L.name + '">Reset</button>' +
            '<input class="cb" type="checkbox" id="tg-' + L.id + '" data-toggle="' + L.toggle + '" aria-label="Enable ' + L.name + '">' +
          '</div>' +
        '</header>' +
        '<div class="layer__body">';
      L.params.forEach(function (c) {
        html += ctrlHTML(c, 'p');
      });
      html += '</div></section>';
    });
    host.innerHTML = html;
  }
  function ctrlHTML(c, scope) {
    var id = 'r-' + scope + '-' + c.key;
    return '<div class="ctrl">' +
      '<div class="ctrl__top">' +
        '<label class="ctrl__label" for="' + id + '">' + c.label + '</label>' +
        '<output class="ctrl__val" id="v-' + scope + '-' + c.key + '"></output>' +
      '</div>' +
      '<input class="r" type="range" id="' + id + '" data-key="' + c.key + '" data-scope="' + scope + '" min="' + c.min + '" max="' + c.max + '" step="' + c.step + '" aria-label="' + c.label + '">' +
    '</div>';
  }
  function buildGrade() {
    var html = '';
    D.GRADE.forEach(function (c) { html += ctrlHTML(c, 'g'); });
    $('#gradeBody').innerHTML = html;
  }
  function buildTypeSliders() {
    var html = '';
    TYPE_SLIDERS.forEach(function (c) { html += ctrlHTML(c, 't'); });
    $('#typeSliders').innerHTML = html;
  }
  function buildPresets() {
    var host = $('#presetList');
    host.innerHTML = D.PRESETS.map(function (pr, i) {
      return '<li><button class="preset" type="button" data-preset="' + pr.id + '" title="' + pr.note + '">' +
        '<span class="preset__idx">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="preset__name">' + pr.name + '</span>' +
        '</button></li>';
    }).join('');
  }
  function buildPlateGrid() {
    var host = $('#plateGrid');
    var html = '';
    if (state.upload) {
      html += '<button class="plate' + (state.plate === 'upload' ? ' is-active' : '') + '" type="button" data-plate="upload" title="Your uploaded image — stays on this device">' +
        '<span class="plate__idx">U</span>' +
        '<img src="' + state.upload.dataUrl + '" alt="Uploaded image">' +
        '<span class="plate__name">' + escapeHTML(state.upload.name.replace(/\.[^.]+$/, '')) + '</span>' +
        '</button>';
    }
    D.PLATES.forEach(function (p, i) {
      html += '<button class="plate' + (state.plate === p.id ? ' is-active' : '') + '" type="button" data-plate="' + p.id + '" title="' + p.name + '">' +
        '<span class="plate__idx">0' + (i + 1) + '</span>' +
        '<img src="' + p.file + '" alt="' + p.name + ' demo plate" loading="lazy">' +
        '<span class="plate__name">' + p.name + '</span>' +
        '</button>';
    });
    host.innerHTML = html;
  }
  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }

  var BG_SWATCHES = ['#0B0B0C', '#E9E4D9', '#D4A373', 'transparent'];
  var COLOR_SWATCHES = ['#EDEDEB', '#0E0E0D', '#D4A373'];
  function buildSwatches() {
    var host = $('#typeBgSwatches');
    host.innerHTML = BG_SWATCHES.map(function (c) {
      return '<button class="swatch' + (c === 'transparent' ? ' swatch--transparent' : '') + '" type="button" data-swatch="bg" data-value="' + c + '" style="' + (c !== 'transparent' ? 'background:' + c : '') + '" aria-label="Background ' + c + '" title="' + c + '"></button>';
    }).join('') + '<input class="pick" type="color" id="typeBgPick" aria-label="Custom background colour" value="#0B0B0C">';

    var host2 = $('#typeColorSwatches');
    host2.innerHTML = COLOR_SWATCHES.map(function (c) {
      return '<button class="swatch" type="button" data-swatch="color" data-value="' + c + '" style="background:' + c + '" aria-label="Text colour ' + c + '" title="' + c + '"></button>';
    }).join('') + '<input class="pick" type="color" id="typeColorPick" aria-label="Custom text colour" value="#EDEDEB">';
  }
  function syncSwatches() {
    $$('.swatch[data-swatch="bg"]').forEach(function (b) { b.classList.toggle('is-active', b.dataset.value === state.type.bg); });
    $$('.swatch[data-swatch="color"]').forEach(function (b) { b.classList.toggle('is-active', b.dataset.value === state.type.color); });
    var bp = $('#typeBgPick'), cp = $('#typeColorPick');
    if (bp && isHex(state.type.bg)) bp.value = state.type.bg;
    if (cp && isHex(state.type.color)) cp.value = state.type.color;
  }

  /* ── UI sync ───────────────────────────────────────────────────────── */
  function syncParamsUI() {
    var p = state.params;
    $$('#layers input[type="range"], #gradeBody input[type="range"]').forEach(function (inp) {
      var k = inp.dataset.key;
      var sc = inp.dataset.scope;
      var v = p[k];
      inp.value = v;
      var pct = ((v - inp.min) / (inp.max - inp.min)) * 100;
      inp.style.setProperty('--p', pct.toFixed(2) + '%');
      var out = $('#v-' + sc + '-' + k);
      if (out) out.textContent = fmtVal(k, v);
    });
    D.LAYERS.forEach(function (L) {
      var on = !!p[L.toggle];
      var cb = $('#tg-' + L.id);
      if (cb) cb.checked = on;
      var sec = $('.layer[data-layer="' + L.id + '"]');
      if (sec) sec.classList.toggle('is-off', !on);
    });
  }
  function syncTypeUI() {
    $$('#typeSliders input[type="range"]').forEach(function (inp) {
      var k = inp.dataset.key;
      var v = state.type[k];
      inp.value = v;
      inp.style.setProperty('--p', (((v - inp.min) / (inp.max - inp.min)) * 100).toFixed(2) + '%');
      var out = $('#v-t-' + k);
      if (out) out.textContent = fmtVal(k, v);
    });
    var t = state.type;
    if ($('#typeText').value !== t.text) $('#typeText').value = t.text;
    if ($('#typeCaption').value !== t.caption) $('#typeCaption').value = t.caption;
    $('#typeFont').value = t.font;
    $('#typeWeight').value = String(t.weight);
    $('#typeWeight').disabled = t.font === 'mono';
    $$('#typeAlign .seg__btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.align === t.align); });
    $('#typeMarks').checked = !!t.marks;
    syncSwatches();
  }
  function syncModeUI() {
    $$('#modeSeg .seg__btn').forEach(function (b) {
      var on = b.dataset.mode === state.sourceMode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#platePanel').hidden = state.sourceMode !== 'plate';
    $('#typePanel').hidden = state.sourceMode !== 'type';
  }
  function syncPlateUI() {
    buildPlateGrid();
  }
  function syncBackdropUI() {
    frame.classList.remove('backdrop-checker', 'backdrop-dark', 'backdrop-light');
    frame.classList.add('backdrop-' + state.backdrop);
    $$('#bgSeg .seg__btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.bg === state.backdrop); });
  }
  function syncSplitUI() {
    splitOverlay.hidden = !state.splitOn;
    canvasWrap.classList.toggle('is-split', state.splitOn);
    splitLine.style.left = (state.split * 100).toFixed(2) + '%';
    $('#btnSplit').setAttribute('aria-pressed', state.splitOn ? 'true' : 'false');
    if (engine) engine.setSplit(state.splitOn, state.split);
  }
  function syncMotionUI() {
    var b = $('#btnMotion');
    b.setAttribute('aria-pressed', state.motion ? 'true' : 'false');
    $('#btnMotionLabel').textContent = state.motion ? 'Motion on' : 'Motion paused';
  }
  function updateStageHeader() {
    var pr = state.preset;
    var name, idx;
    if (pr) {
      idx = 'PRESET ' + String(D.PRESETS.indexOf(pr) + 1).padStart(2, '0');
      name = pr.name;
    } else {
      idx = state.modified ? 'CUSTOM LOOK' : 'CUSTOM';
      name = 'Untitled Look';
    }
    $('#stageIdx').textContent = idx;
    $('#stageName').textContent = name;
    $('#hudPreset').textContent = name;
    $('#tbPreset').textContent = name;
    $('#stageMod').hidden = !state.modified;
    $('#tbMod').hidden = !state.modified;
  }
  function computeModified() {
    var pr = state.preset;
    if (!pr) return true;
    if (state.sourceMode !== pr.source.mode) return true;
    if (pr.source.mode === 'plate' && state.plate !== pr.source.plate) return true;
    for (var i = 0; i < D.paramKeys.length; i++) {
      var k = D.paramKeys[i];
      if (Math.abs(state.params[k] - pr.params[k]) > 0.0001) return true;
    }
    if (pr.source.mode === 'type' && state.sourceMode === 'type') {
      var pt = Object.assign({}, D.DEFAULT_TYPE, pr.source.type);
      for (var j in pt) if (String(state.type[j]) !== String(pt[j])) return true;
    }
    return false;
  }
  function refreshModified() {
    state.modified = computeModified();
    updateStageHeader();
  }
  function markPresetUI() {
    $$('#presetList .preset').forEach(function (b) {
      b.classList.toggle('is-active', !!state.preset && b.dataset.preset === state.preset.id);
    });
  }
  function syncAll() {
    syncModeUI();
    syncPlateUI();
    syncTypeUI();
    syncParamsUI();
    syncBackdropUI();
    syncSplitUI();
    syncMotionUI();
    applySource();
    applyParams();
    markPresetUI();
    refreshModified();
    renderOnce();
  }

  /* ── presets / scene actions ───────────────────────────────────────── */
  function findPreset(id) {
    for (var i = 0; i < D.PRESETS.length; i++) if (D.PRESETS[i].id === id) return D.PRESETS[i];
    return null;
  }
  function applyPreset(idOrObj, opts) {
    opts = opts || {};
    var pr = typeof idOrObj === 'string' ? findPreset(idOrObj) : idOrObj;
    if (!pr) return false;
    state.preset = pr;
    state.presetId = pr.id;
    state.params = sanitizeParams(pr.params);

    if (pr.source.mode === 'type') {
      state.sourceMode = 'type';
      state.type = sanitizeType(Object.assign({}, D.DEFAULT_TYPE, pr.source.type));
    } else {
      state.sourceMode = 'plate';
      if (state.plate !== 'upload') state.plate = pr.source.plate;
    }
    if (state.plate !== 'upload' && state.sourceMode === 'plate' && !plateById(state.plate)) state.plate = pr.source.plate || 'fluted';

    syncAll();
    if (!opts.silent) lastPresetLoad = { preset: pr.id, at: Date.now() };
    return true;
  }

  function setParam(key, value, opts) {
    if (!(key in state.params)) return;
    var r = RANGE[key];
    if (r) value = clamp(value, r.min, r.max);
    state.params[key] = value;
    if (engine) engine.setParams(state.params);
    // update this control's output & fill
    var sc = /On$/.test(key) ? null : ($('#r-p-' + key) ? 'p' : ($('#r-g-' + key) ? 'g' : null));
    if (sc) {
      var inp = $('#r-' + sc + '-' + key);
      if (inp) {
        inp.value = value;
        inp.style.setProperty('--p', (((value - inp.min) / (inp.max - inp.min)) * 100).toFixed(2) + '%');
      }
      var out = $('#v-' + sc + '-' + key);
      if (out) out.textContent = fmtVal(key, value);
    }
    refreshModified();
    renderOnce();
    if (!opts || !opts.silent) lastPresetLoad = null;
  }
  function toggleLayer(key, on) {
    state.params[key] = on ? 1 : 0;
    if (engine) engine.setParams(state.params);
    syncParamsUI();
    refreshModified();
    renderOnce();
  }
  function setTypeField(key, value) {
    state.type[key] = value;
    if (state.sourceMode !== 'type') { state.sourceMode = 'type'; syncModeUI(); }
    syncTypeUI();
    applySource();
    refreshModified();
    renderOnce();
  }
  function resetLayer(id) {
    if (id === 'grade') {
      D.GRADE.forEach(function (c) { state.params[c.key] = D.DEFAULT_PARAMS[c.key]; });
    } else {
      var L = null;
      D.LAYERS.forEach(function (x) { if (x.id === id) L = x; });
      if (!L) return;
      L.params.forEach(function (c) { state.params[c.key] = D.DEFAULT_PARAMS[c.key]; });
      state.params[L.toggle] = D.DEFAULT_PARAMS[L.toggle];
    }
    if (engine) engine.setParams(state.params);
    syncParamsUI();
    refreshModified();
    renderOnce();
    toast('Reset ' + (id === 'grade' ? 'Grade' : id));
  }
  function resetAll() {
    state.params = Object.assign({}, D.DEFAULT_PARAMS);
    state.preset = null; state.presetId = null; state.modified = true;
    if (engine) engine.setParams(state.params);
    syncParamsUI();
    markPresetUI();
    refreshModified();
    renderOnce();
    toast('All effect parameters reset');
  }
  function randomize() {
    if (state.mode === 'fallback') { toast('Randomize needs WebGL'); return; }
    var r = Math.random;
    function pick(a) { return a[Math.floor(r() * a.length)]; }
    function rng(a, b) { return Math.round(a + r() * (b - a)); }
    function rng1(a, b) { return Math.round((a + r() * (b - a)) * 10) / 10; }
    var p = Object.assign({}, D.DEFAULT_PARAMS);
    var prim = pick(['flute', 'liquid', 'prism']);
    var rest = ['flute', 'liquid', 'prism'].filter(function (x) { return x !== prim; });
    var second = r() < 0.55 ? pick(rest) : null;
    p.fluteOn = (prim === 'flute' || second === 'flute') ? 1 : 0;
    p.liquidOn = (prim === 'liquid' || second === 'liquid') ? 1 : 0;
    p.prismOn = (prim === 'prism' || second === 'prism') ? 1 : 0;
    p.frostOn = r() < 0.85 ? 1 : 0;
    if (p.fluteOn) { p.fluteRibs = rng(10, 48); p.fluteAngle = pick([0, 0, 0, 90, rng(24, 156)]); p.fluteDepth = rng(30, 66); p.fluteEdge = rng(18, 56); }
    if (p.liquidOn) { p.liquidAmp = rng(28, 64); p.liquidScale = rng1(3.2, 7.5); p.liquidChroma = rng(10, 65); p.liquidDrift = rng(35, 80); }
    if (p.prismOn) { p.prismDisp = rng(22, 72); p.prismLens = pick([0, rng(8, 36)]); p.prismGloss = rng(20, 60); }
    if (p.frostOn) { p.frostBlur = pick([0, rng(4, 48)]); p.frostGrain = rng(8, 45); p.frostVignette = rng(10, 46); }
    p.temp = rng(-30, 30); p.contrast = rng(98, 116); p.sat = rng(90, 120);
    state.params = p;
    state.preset = null; state.presetId = null;
    if (state.sourceMode !== 'type' && state.plate !== 'upload') state.plate = pick(['fluted', 'prism', 'wave', 'obsidian']);
    if (engine) engine.setParams(state.params);
    syncAll();
    toast('Randomized — this look now reads Custom');
  }

  /* ── source switching ──────────────────────────────────────────────── */
  function setSourceMode(mode) {
    if (mode === state.sourceMode) return;
    state.sourceMode = mode === 'type' ? 'type' : 'plate';
    syncModeUI();
    syncTypeUI();
    applySource();
    refreshModified();
    renderOnce();
  }
  function selectPlate(id) {
    state.plate = id;
    if (state.sourceMode !== 'plate') { state.sourceMode = 'plate'; syncModeUI(); syncTypeUI(); }
    buildPlateGrid();
    applySource();
    refreshModified();
    renderOnce();
  }
  function handleImageFile(file) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) { toast('Use a PNG, JPG or WEBP image'); return; }
    if (file.size > 25 * 1024 * 1024) { toast('Image is larger than 25 MB'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        state.upload = { name: file.name || 'image', width: img.naturalWidth, height: img.naturalHeight, dataUrl: reader.result, img: img };
        state.plate = 'upload';
        if (state.sourceMode !== 'plate') { state.sourceMode = 'plate'; syncModeUI(); syncTypeUI(); }
        buildPlateGrid();
        applySource();
        refreshModified();
        renderOnce();
        toast('Loaded ' + state.upload.name + ' — processed locally, never uploaded');
      };
      img.onerror = function () { toast('Could not decode that image'); };
      img.src = reader.result;
    };
    reader.onerror = function () { toast('Could not read that file'); };
    reader.readAsDataURL(file);
  }

  /* ── pointer + split ───────────────────────────────────────────────── */
  function onPointerMove(e) {
    var r = canvasWrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var x = clamp((e.clientX - r.left) / r.width, 0, 1);
    var y = 1 - clamp((e.clientY - r.top) / r.height, 0, 1);
    var now = performance.now();
    if (pointer.lastT) {
      var dt = Math.max(now - pointer.lastT, 1);
      var dx = (x - pointer.lastX) * r.width;
      var dy = (y - pointer.lastY) * r.height;
      var speed = Math.sqrt(dx * dx + dy * dy) / dt;   // px per ms
      pointer.vel = Math.min(1, pointer.vel * 0.55 + Math.min(speed / 1.5, 1) * 0.8);
    }
    pointer.x = x; pointer.y = y; pointer.lastX = x; pointer.lastY = y; pointer.lastT = now;
  }
  function toggleSplit() {
    if (!state.splitOn && state.mode !== 'webgl') { toast('Split view needs WebGL'); return; }
    state.splitOn = !state.splitOn;
    syncSplitUI();
    renderOnce();
  }
  function moveSplitFromEvent(e) {
    var r = canvasWrap.getBoundingClientRect();
    if (!r.width) return;
    state.split = clamp((e.clientX - r.left) / r.width, 0.03, 0.97);
    splitLine.style.left = (state.split * 100).toFixed(2) + '%';
    if (engine) engine.setSplit(true, state.split);
    renderOnce();
  }
  function toggleMotion() {
    state.motion = !state.motion;
    syncMotionUI();
    renderOnce();
  }

  /* ── export: PNG ───────────────────────────────────────────────────── */
  function pngSizeInfo(sizeKey) {
    if (sizeKey === '1') return { w: 1280, h: 720, label: '1×' };
    if (sizeKey === '4k') return { w: 3840, h: 2160, label: '4K' };
    return { w: 2560, h: 1440, label: '2×' };
  }
  function refreshPngUI() {
    var o = state.ui.png;
    var s = pngSizeInfo(o.size);
    $('#pngDims').textContent = s.w + ' × ' + s.h + ' px';
    $$('#pngSize .seg__btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.size === o.size); });
    $$('#pngBg .seg__btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.bgpng === o.bg); });
    $('#pngSolidRow').hidden = o.bg !== 'solid';
    $('#pngBgHex').textContent = o.solid.toUpperCase();
    var isType = state.sourceMode === 'type';
    var typeAlpha = isType && state.type.bg === 'transparent';
    var bgLabel = o.bg === 'canvas' ? 'Studio canvas' : o.bg === 'solid' ? 'Solid ' + o.solid.toUpperCase() : 'Transparent (alpha)';
    $('#pngBgVal').textContent = bgLabel;
    var hint = $('#pngHint');
    if (o.bg === 'alpha' && !typeAlpha) {
      hint.textContent = 'Heads-up: the current source is opaque (demo plate or solid type background), so pixels stay fully opaque. Switch the Type background to transparent for cut-out PNGs. Split view is ignored on export.';
    } else if (typeAlpha) {
      hint.textContent = 'Transparent type source — "Canvas" keeps alpha, "Solid" composites the lettering over your colour, "Transparent" always keeps alpha. Split view is ignored on export.';
    } else {
      hint.textContent = 'Lossless PNG · sRGB · the current frame is rendered at the chosen size straight from the WebGL buffer. Split view is ignored on export.';
    }
  }
  /* confirms the WebGL buffer actually drew something (cheap 96×54 snapshot) */
  var scratch2d = document.createElement('canvas');
  scratch2d.width = 96; scratch2d.height = 54;
  function frameHasContent(w, h) {
    try {
      var gl = engine.gl;
      if (!gl || gl.isContextLost()) return false;
      var c2 = scratch2d.getContext('2d', { willReadFrequently: true });
      c2.clearRect(0, 0, 96, 54);
      c2.drawImage(canvasEl, 0, 0, 96, 54);
      var d = c2.getImageData(0, 0, 96, 54).data;
      for (var i = 0; i < d.length; i += 4) if (d[i] || d[i + 1] || d[i + 2] || d[i + 3]) return true;
      return false;
    } catch (e) { return true; }
  }

  function waitForContextRestore(timeoutMs) {
    return new Promise(function (resolve) {
      if (!engine || !engine.gl.isContextLost()) { resolve(true); return; }
      var done = false;
      var timer = setTimeout(function () {
        if (done) return; done = true;
        canvasEl.removeEventListener('webglcontextrestored', onRestored);
        resolve(false);
      }, timeoutMs);
      function onRestored() {
        if (done) return; done = true;
        clearTimeout(timer);
        canvasEl.removeEventListener('webglcontextrestored', onRestored);
        resolve(true);
      }
      canvasEl.addEventListener('webglcontextrestored', onRestored);
    });
  }

  async function exportPNG(opts) {
    opts = Object.assign({ size: state.ui.png.size, bg: state.ui.png.bg, solid: state.ui.png.solid }, opts || {});
    if (!engine || state.mode !== 'webgl') throw new Error('WebGL is not available');
    var si = pngSizeInfo(opts.size);
    var w = si.w, h = si.h;
    var prev = engine.bufferSize();
    var prevTime = timeSec;
    state.exporting = true;
    try {
      if (state.sourceMode === 'type') { drawType(w, h); engine.setSource(typeCanvas); }
      engine.setBuffer(w, h);
      engine.setSplit(false, 0.5);
      var typeAlpha = state.sourceMode === 'type' && state.type.bg === 'transparent';
      var forceOpaque = 1;
      var bg = [0.043, 0.043, 0.047];
      if (opts.bg === 'canvas') forceOpaque = typeAlpha ? 0 : 1;
      else if (opts.bg === 'solid') { forceOpaque = 1; bg = hexToRgb01(opts.solid); }
      else if (opts.bg === 'alpha') forceOpaque = 0;
      engine.setTime(prevTime);
      engine.setPointer(pointer.x, pointer.y, 0, 0);
      var expectContent = !(state.sourceMode === 'type' && !String(state.type.text || '').trim() && state.type.bg === 'transparent');
      var drawn = false;
      for (var attempt = 0; attempt < 5 && !drawn; attempt++) {
        // if a low-end GPU reset the context (e.g. after a huge 4K buffer), wait for it to come back and re-arm
        if (engine.gl.isContextLost()) {
          var restored = await waitForContextRestore(5000);
          if (restored) {
            engine.setParams(state.params);
            if (state.sourceMode === 'type') { drawType(w, h); engine.setSource(typeCanvas); }
            else { var srcEl = currentSourceElement(); if (srcEl) engine.setSource(srcEl); }
            engine.setBuffer(w, h);
            engine.setSplit(false, 0.5);
          }
        }
        engine.setOutput(forceOpaque, bg);
        engine.setTime(prevTime);
        engine.setPointer(pointer.x, pointer.y, 0, 0);
        engine.render();
        // let the browser commit the freshly drawn buffer before reading it back
        await new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(function () { r(); }); }); });
        if (frameHasContent(w, h) || !expectContent) { drawn = true; break; }
        if (state.sourceMode === 'type') { drawType(w, h); engine.setSource(typeCanvas); }
        engine.setParams(state.params);
        await new Promise(function (r) { setTimeout(r, 400); });
      }
      if (!drawn) throw new Error('The graphics context was reset — please try the export again');
      engine.gl.finish();
      var blob = await new Promise(function (resolve, reject) {
        canvasEl.toBlob(function (b) { b ? resolve(b) : reject(new Error('PNG encode failed')); }, 'image/png');
      });
      var name = 'refract-' + slugify(currentSlug()) + '-' + w + 'x' + h + '.png';
      downloadBlob(blob, name);
      state.lastExport = { type: 'png', name: name, bytes: blob.size, width: w, height: h, bg: opts.bg, size: si.label };
      return state.lastExport;
    } finally {
      engine.setOutput(0, null);
      if (state.sourceMode === 'type') { drawType(1600, 900); engine.setSource(typeCanvas); }
      engine.setBuffer(prev.w, prev.h);
      engine.setSplit(state.splitOn, state.split);
      engine.setTime(timeSec);
      state.exporting = false;
      renderOnce();
    }
  }
  function currentSlug() {
    if (state.preset && !state.modified) return state.preset.id;
    return state.sourceMode === 'type' ? 'type' : 'custom';
  }
  async function onPngExportClick() {
    var btn = $('#btnPngExport');
    var res = $('#pngResult');
    if (!engine) { res.textContent = 'PNG export needs WebGL.'; res.className = 'modal__result is-err'; return; }
    btn.disabled = true; btn.textContent = 'Rendering…';
    res.textContent = ''; res.className = 'modal__result';
    try {
      // let the button label paint first
      await new Promise(function (r) { setTimeout(r, 30); });
      var info = await exportPNG();
      res.textContent = 'Saved ' + info.name + ' · ' + info.width + ' × ' + info.height + ' · ' + fmtBytes(info.bytes);
      res.className = 'modal__result is-ok';
      toast('PNG exported · ' + info.width + ' × ' + info.height);
    } catch (err) {
      res.textContent = 'Export failed: ' + (err && err.message ? err.message : err);
      res.className = 'modal__result is-err';
    } finally {
      btn.disabled = false; btn.textContent = 'Export PNG';
    }
  }

  /* ── export: WebM loop ─────────────────────────────────────────────── */
  function detectWebm() {
    var MR = window.MediaRecorder;
    if (!MR || !HTMLCanvasElement.prototype.captureStream) {
      state.webm = { supported: false, mime: null, reason: 'This browser does not expose MediaRecorder or canvas.captureStream.' };
      return;
    }
    var cands = ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm'];
    var mime = null;
    for (var i = 0; i < cands.length; i++) {
      try { if (MR.isTypeSupported(cands[i])) { mime = cands[i]; break; } } catch (e) { /* ignore */ }
    }
    if (!mime) state.webm = { supported: false, mime: null, reason: 'No WebM video encoder is available in this browser.' };
    else state.webm = { supported: true, mime: mime, reason: '' };
  }
  function recDims() {
    return state.softwareGL ? { w: 1280, h: 720 } : { w: 1920, h: 1080 };
  }
  function refreshWebmUI() {
    var o = state.ui.webm;
    var rd = recDims();
    var meta = $('#webmMeta');
    if (meta) meta.textContent = rd.w + ' × ' + rd.h + ' · 30 fps · WebM' + (state.softwareGL ? ' · software GL' : '');
    $$('#webmDur .seg__btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.dur === o.dur); });
    var notice = $('#webmNotice');
    var btn = $('#btnWebmExport');
    if (!state.webm.supported) {
      notice.hidden = false;
      notice.className = 'notice';
      notice.textContent = 'WebM recording is not available in this browser (' + state.webm.reason + ') Use a current Chrome, Edge or Firefox, or export a PNG frame / embed code instead.';
      btn.disabled = true;
      btn.textContent = 'WebM unavailable';
    } else {
      notice.hidden = true;
      if (!state.recording) { btn.disabled = false; btn.textContent = 'Record WebM'; }
    }
    $('#webmLoopHint').textContent = o.dur === 'loop'
      ? 'Loop records exactly one 6-second breathing cycle — first and last frames meet, so any player can repeat it forever (set your player to loop).'
      : 'Records ' + o.dur + ' seconds of live motion at ' + rd.w + ' × ' + rd.h + ' · 30 fps using the browser’s own MediaRecorder — no server, no upload. Choose 6 sec loop for a seamless cycle.';
  }
  function recordWebM(durKey) {
    durKey = durKey || state.ui.webm.dur;
    if (!engine || !state.webm.supported) return Promise.reject(new Error('WebM recording is unavailable'));
    if (state.recording) return Promise.reject(new Error('Already recording'));
    var loop = durKey === 'loop';
    var dur = loop ? 6 : (durKey === '3' ? 3 : 5);
    var mime = state.webm.mime;
    var prev = engine.bufferSize();
    var prevMotion = state.motion;
    var prevTime = timeSec;
    var prevSrcWasType = state.sourceMode === 'type';
    var rd = recDims();
    var W = rd.w, H = rd.h;

    state.recording = true; state.recordingDur = dur; state.recordingStart = performance.now();
    // switch to 16:9 recording buffer
    if (prevSrcWasType) { drawType(W, H); engine.setSource(typeCanvas); }
    engine.setBuffer(W, H);
    engine.setSplit(false, 0.5);
    engine.setOutput(0, null);
    if (loop) timeSec = 0;
    state.motion = true;
    engine.setTime(timeSec);
    engine.render();
    engine.gl.finish();

    var stream, rec, chunks = [];
    try { stream = canvasEl.captureStream(30); } catch (e) { restore(); return Promise.reject(e); }
    try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 9000000 }); }
    catch (e) { rec = new MediaRecorder(stream); }

    var recError = null;
    var stopped = new Promise(function (resolve) { rec.onstop = resolve; });
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onerror = function (e) { recError = (e && e.error) || new Error('MediaRecorder error'); };
    rec.start(100);

    function restore() {
      state.recording = false;
      state.motion = prevMotion;
      try { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* ignore */ }
      if (prevSrcWasType) { drawType(1600, 900); engine.setSource(typeCanvas); }
      engine.setBuffer(prev.w, prev.h);
      engine.setSplit(state.splitOn, state.split);
      timeSec = loop ? prevTime : timeSec;
      engine.setTime(timeSec);
      syncMotionUI();
      refreshWebmUI();
      var hud = $('#hudInfo');
      hud.classList.remove('is-rec');
      hud.textContent = 'WEBGL · LIVE';
      state.exporting = false;
      renderOnce();
    }

    return new Promise(function (resolve, reject) {
      setTimeout(function () {
        try { rec.stop(); } catch (e) { /* ignore */ }
        stopped.then(function () {
          try {
            if (recError && !chunks.length) { restore(); reject(recError); return; }
            var blob = new Blob(chunks, { type: mime.split(';')[0] });
            var name = 'refract-' + slugify(currentSlug()) + '-' + (loop ? 'loop-6s' : dur + 's') + '-' + H + 'p.webm';
            var info = { type: 'webm', name: name, bytes: blob.size, mime: mime, duration: dur, width: W, height: H, loop: loop };
            state.lastExport = info;
            if (blob.size > 0) downloadBlob(blob, name);
            restore();
            resolve(info);
          } catch (err) { restore(); reject(err); }
        });
      }, dur * 1000 + 120);
    });
  }
  async function onWebmExportClick() {
    var btn = $('#btnWebmExport');
    var res = $('#webmResult');
    if (!state.webm.supported || !engine) return;
    res.textContent = ''; res.className = 'modal__result';
    btn.disabled = true; btn.textContent = 'Recording…';
    try {
      var info = await recordWebM(state.ui.webm.dur);
      res.textContent = 'Saved ' + info.name + ' · ' + info.width + ' × ' + info.height + ' · ' + info.duration + ' s · ' + fmtBytes(info.bytes);
      res.className = 'modal__result is-ok';
      toast('WebM saved · ' + info.duration + ' s');
    } catch (err) {
      res.textContent = 'Recording failed: ' + (err && err.message ? err.message : err);
      res.className = 'modal__result is-err';
    } finally {
      btn.disabled = !state.webm.supported; btn.textContent = state.webm.supported ? 'Record WebM' : 'WebM unavailable';
    }
  }

  /* ── export: embed code ────────────────────────────────────────────── */
  function encodeStatePayload() {
    var payload = {
      v: D.VERSION,
      p: state.params,
      src: state.sourceMode === 'type'
        ? { mode: 'type', type: state.type }
        : { mode: 'plate', plate: state.plate === 'upload' ? 'fluted' : state.plate }
    };
    var json = JSON.stringify(payload);
    return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeStatePayload(str) {
    try {
      var b = String(str).replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      var json = decodeURIComponent(escape(atob(b)));
      return JSON.parse(json);
    } catch (e) { return null; }
  }
  function applyPayload(payload) {
    if (!payload || typeof payload !== 'object') return false;
    if (payload.p) state.params = sanitizeParams(payload.p);
    var src = payload.src || {};
    if (src.mode === 'type') {
      state.sourceMode = 'type';
      state.type = sanitizeType(src.type);
    } else {
      state.sourceMode = 'plate';
      state.plate = plateById(src.plate) ? src.plate : 'fluted';
    }
    state.preset = null; state.presetId = null;
    syncAll();
    return true;
  }
  function defaultHost() {
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      if (!/^(localhost|127\.|\[::1\])/.test(location.hostname)) {
        return location.origin + location.pathname.replace(/index\.html$/, '');
      }
    }
    return 'https://your-domain.com/refract-studio/';
  }
  function embedUrl() {
    var host = ($('#embedHost').value || '').trim() || defaultHost();
    if (host.charAt(host.length - 1) === '/') host += 'index.html';
    else if (!/\.html?$/i.test(host)) host += '/index.html';
    return host + '?embed=1&state=' + encodeStatePayload();
  }
  function standaloneUniforms() {
    var p = state.params;
    var typeAlpha = state.sourceMode === 'type' && state.type.bg === 'transparent';
    return {
      uFluteOn: p.fluteOn ? 1 : 0, uFluteRibs: +p.fluteRibs, uFluteAngle: (+p.fluteAngle) * Math.PI / 180, uFluteDepth: +p.fluteDepth / 100, uFluteEdge: +p.fluteEdge / 100,
      uLiquidOn: p.liquidOn ? 1 : 0, uLiquidAmp: +p.liquidAmp / 100, uLiquidScale: +p.liquidScale, uLiquidChroma: +p.liquidChroma / 100, uLiquidDrift: +p.liquidDrift / 100,
      uPrismOn: p.prismOn ? 1 : 0, uPrismDisp: +p.prismDisp / 100, uPrismLens: +p.prismLens / 100, uPrismGloss: +p.prismGloss / 100,
      uFrostOn: p.frostOn ? 1 : 0, uFrostBlur: +p.frostBlur / 100, uFrostGrain: +p.frostGrain / 100, uFrostVignette: +p.frostVignette / 100,
      uTemp: +p.temp / 100, uContrast: +p.contrast / 100, uSat: +p.sat / 100,
      uForceOpaque: typeAlpha ? 0 : 1,
      uBgColor: [0.043, 0.043, 0.047],
      uSeed: 0
    };
  }
  function buildStandalone() {
    var P = standaloneUniforms();
    var dataUrl;
    if (state.sourceMode === 'type') {
      drawType(1600, 900);
      dataUrl = typeCanvas.toDataURL('image/png');
    } else if (state.plate === 'upload' && state.upload) dataUrl = state.upload.dataUrl;
    else {
      var plate = plateById(state.plate) || D.PLATES[0];
      var img = plateImgs[plate.id];
      if (img) {
        var cv = document.createElement('canvas');
        var sc = Math.min(1, 1920 / img.naturalWidth);
        cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        try { dataUrl = cv.toDataURL('image/webp', 0.86); } catch (e) { dataUrl = plate.file; }
        if (dataUrl.indexOf('data:') !== 0) dataUrl = plate.file;
      } else dataUrl = plate.file;
    }
    var fname = 'refract-embed-' + slugify(currentSlug()) + '.html';
    var bgCss = 'background:#0b0b0c';
    if (state.sourceMode === 'type' && state.type.bg === 'transparent') {
      if (state.backdrop === 'light') bgCss = 'background:#E9E7E1';
      else if (state.backdrop === 'checker') bgCss = 'background-color:#16161a;background-image:conic-gradient(#232327 25%,transparent 0 50%,#232327 0 75%,transparent 0);background-size:24px 24px';
    }
    var lines = [];
    lines.push('<!doctype html>');
    lines.push('<html lang="en">');
    lines.push('<head>');
    lines.push('<meta charset="utf-8">');
    lines.push('<meta name="viewport" content="width=device-width,initial-scale=1">');
    lines.push('<title>REFRACT — Embedded Optical Glass</title>');
    lines.push('<style>html,body{margin:0;height:100%;' + bgCss + ';overflow:hidden}#c{display:block;width:100%;height:100%;touch-action:none}#msg{position:fixed;inset:0;display:none;align-items:center;justify-content:center;color:#EDEDEB;font:14px/1.6 system-ui,sans-serif;text-align:center;padding:24px}</style>');
    lines.push('</head>');
    lines.push('<body>');
    lines.push('<canvas id="c"></canvas>');
    lines.push('<div id="msg">WebGL is not available in this browser.</div>');
    lines.push('<script>');
    lines.push('/* REFRACT — standalone embed · zero dependencies · GLSL baked with your look */');
    lines.push('(function(){');
    lines.push('var VERT = "attribute vec2 p;varying vec2 vUv;void main(){vUv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}";');
    lines.push('var FRAG = ' + JSON.stringify(SH.FRAG) + ';');
    lines.push('var IMG_SRC = ' + JSON.stringify(dataUrl) + ';');
    lines.push('var P = ' + JSON.stringify(P) + ';');
    lines.push('var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;');
    lines.push('var c = document.getElementById("c");');
    lines.push('var gl = c.getContext("webgl", {alpha:true, premultipliedAlpha:false, antialias:true}) || c.getContext("experimental-webgl");');
    lines.push('if (!gl) { document.getElementById("msg").style.display = "flex"; return; }');
    lines.push('function sh(t, s){ var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }');
    lines.push('var prog = gl.createProgram();');
    lines.push('gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));');
    lines.push('gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));');
    lines.push('gl.linkProgram(prog);');
    lines.push('gl.useProgram(prog);');
    lines.push('var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);');
    lines.push('gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);');
    lines.push('var loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);');
    lines.push('var L = {}; function u(n){ if (!(n in L)) L[n] = gl.getUniformLocation(prog, n); return L[n]; }');
    lines.push('for (var k in P) { if (k === "uBgColor") gl.uniform3fv(u(k), P[k]); else if (k === "uSeed") gl.uniform1f(u(k), P[k]); else gl.uniform1f(u(k), P[k]); }');
    lines.push('gl.uniform1f(u("uSplitOn"), 0); gl.uniform1f(u("uSplit"), 0.5); gl.uniform2f(u("uPointer"), 0.66, 0.55); gl.uniform1f(u("uVel"), 0); gl.uniform1f(u("uPress"), 0); gl.uniform1f(u("uTime"), 1.15);');
    lines.push('var tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);');
    lines.push('gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);');
    lines.push('gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);');
    lines.push('gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.uniform1i(u("tImg"), 0);');
    lines.push('var px = 0.66, py = 0.55, vel = 0, lx = 0, ly = 0, lt = 0;');
    lines.push('c.addEventListener("pointermove", function(e){ var r = c.getBoundingClientRect(); var x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height; var now = performance.now(); if (lt) { var dt = Math.max(now - lt, 1); var sp = Math.sqrt(Math.pow((x-lx)*r.width,2) + Math.pow((y-ly)*r.height,2)) / dt; vel = Math.min(1, vel * 0.55 + Math.min(sp/1.5,1)*0.8); } px = x; py = y; lx = x; ly = y; lt = now; });');
    lines.push('function fit(){ var d = Math.min(window.devicePixelRatio || 1, 2); var w = Math.max(2, Math.round(innerWidth * d)), h = Math.max(2, Math.round(innerHeight * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; gl.viewport(0, 0, w, h); gl.uniform2f(u("uRes"), w, h); gl.uniform1f(u("uAspect"), w / h); } }');
    lines.push('addEventListener("resize", fit);');
    lines.push('var img = new Image();');
    lines.push('img.onload = function(){');
    lines.push('  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);');
    lines.push('  gl.uniform1f(u("uImgAspect"), img.naturalWidth / img.naturalHeight);');
    lines.push('  fit(); var t0 = performance.now(), t = 1.15;');
    lines.push('  (function frame(now){ requestAnimationFrame(frame); var dt = Math.min(now - t0, 100); t0 = now; if (!REDUCED) t += dt / 1000; vel *= Math.exp(-dt * 0.0045);');
    lines.push('    gl.uniform1f(u("uTime"), t); gl.uniform2f(u("uPointer"), px, py); gl.uniform1f(u("uVel"), vel); gl.drawArrays(gl.TRIANGLES, 0, 3); })(performance.now());');
    lines.push('};');
    lines.push('img.onerror = function(){ document.getElementById("msg").textContent = "Image failed to load — serve this file next to its image."; document.getElementById("msg").style.display = "flex"; };');
    lines.push('img.src = IMG_SRC;');
    lines.push('})();');
    lines.push('<\/script>');
    lines.push('</body>');
    lines.push('</html>');
    var full = lines.join('\n');
    // compact preview: collapse the long embedded image payload for display
    var preview = full;
    if (dataUrl && dataUrl.length > 200) {
      preview = full.replace(JSON.stringify(dataUrl), '"' + dataUrl.slice(0, 44) + '…' + dataUrl.slice(-12) + '" /* +' + fmtBytes(Math.round(dataUrl.length * 0.75)) + ' embedded image */');
    }
    return { full: full, preview: preview, name: fname, mime: 'text/html' };
  }
  function buildEmbed() {
    var fmt = state.ui.embed.fmt;
    if (fmt === 'html') {
      var url = embedUrl();
      var text = [
        '<!-- REFRACT · Optical Glass & Shader Studio — embed -->',
        '<div style="position:relative;width:100%;aspect-ratio:16/9;background:#0b0b0c;overflow:hidden">',
        '  <iframe',
        '    src="' + url + '"',
        '    title="REFRACT — Optical Glass Studio"',
        '    loading="lazy"',
        '    allowfullscreen',
        '    style="position:absolute;inset:0;width:100%;height:100%;border:0">',
        '  </iframe>',
        '</div>'
      ].join('\n');
      return { full: text, preview: text, name: 'refract-embed.html', mime: 'text/html', lang: 'HTML · iframe' };
    }
    if (fmt === 'react') {
      var url2 = embedUrl();
      var jsx = [
        '// REFRACT · Optical Glass & Shader Studio — React embed',
        '// Drop into any React / Next.js component. No dependencies.',
        'export default function RefractEmbed({ className, style }) {',
        '  return (',
        '    <div',
        '      className={className}',
        '      style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#0b0b0c", overflow: "hidden", ...style }}',
        '    >',
        '      <iframe',
        '        src="' + url2 + '"',
        '        title="REFRACT — Optical Glass Studio"',
        '        loading="lazy"',
        '        allowFullScreen',
        '        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}',
        '      />',
        '    </div>',
        '  );',
        '}'
      ].join('\n');
      return { full: jsx, preview: jsx, name: 'RefractEmbed.jsx', mime: 'text/plain', lang: 'React · JSX' };
    }
    var st = buildStandalone();
    return { full: st.full, preview: st.preview, name: st.name, mime: st.mime, lang: 'Standalone HTML + GLSL' };
  }
  function refreshEmbed() {
    if (!state.ui.modalOpen) return;
    var fmt = state.ui.embed.fmt;
    $$('#embedFmt .seg__btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.fmt === fmt); });
    $('#embedHostRow').hidden = fmt === 'standalone';
    currentEmbed = buildEmbed();
    var full = currentEmbed.full;
    $('#codeLang').textContent = currentEmbed.lang + ' · ' + fmtBytes(full.length);
    $('#codeBox').textContent = currentEmbed.preview;
    $('#codePre').scrollTop = 0;
    $('#embedMeta').textContent = fmt === 'standalone' ? 'HTML + GLSL · ' + fmtBytes(full.length) : (fmt === 'react' ? 'JSX · ' + fmtBytes(full.length) : 'iframe · ' + fmtBytes(full.length));
    var note = '';
    if (fmt === 'standalone') {
      note = 'Self-contained single file: the current image is embedded as a data URL and the GLSL shader is baked with your parameters. Save it anywhere and open it — no server, no libraries, no requests.';
    } else {
      note = 'Upload the studio folder to your host once; this URL carries the exact look (parameters + source), so the iframe renders identically. Paste into Framer, Webflow, Notion or plain HTML.';
    }
    if (fmt !== 'standalone' && state.plate === 'upload' && state.sourceMode === 'plate') {
      note += ' Your uploaded image stays on this device, so embeds use the selected demo plate instead — switch to Type or a demo plate for an exact match.';
    }
    $('#embedNote').textContent = note;
    $('#embedResult').textContent = '';
    $('#embedResult').className = 'modal__result';
  }
  function onCopyEmbed() {
    if (!currentEmbed) return;
    var full = currentEmbed.full;
    var res = $('#embedResult');
    copyText(full).then(function (ok) {
      res.textContent = (ok === false ? 'Copy blocked — select the code and press Ctrl/⌘+C. ' : 'Copied ') + currentEmbed.lang + ' · ' + fmtBytes(full.length);
      res.className = 'modal__result is-ok';
      toast('Embed code copied to clipboard');
    });
  }
  function onDownloadEmbed() {
    if (!currentEmbed) return;
    var blob = new Blob([currentEmbed.full], { type: currentEmbed.mime + ';charset=utf-8' });
    downloadBlob(blob, currentEmbed.name);
    var res = $('#embedResult');
    res.textContent = 'Saved ' + currentEmbed.name + ' · ' + fmtBytes(blob.size);
    res.className = 'modal__result is-ok';
    toast('Saved ' + currentEmbed.name);
  }

  /* ── modal ─────────────────────────────────────────────────────────── */
  function setModalTab(tab) {
    state.ui.modalTab = tab;
    $$('.mtab').forEach(function (b) {
      var on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.tab-pane').forEach(function (p) { p.hidden = p.dataset.pane !== tab; });
    if (tab === 'png') refreshPngUI();
    if (tab === 'webm') refreshWebmUI();
    if (tab === 'embed') refreshEmbed();
  }
  function openModal(tab) {
    if (state.mode === 'fallback' && tab !== 'embed') { toast('Exports need WebGL — enable it to export'); }
    state.ui.modalOpen = true;
    exportModal.hidden = false;
    // default host value once
    var host = $('#embedHost');
    if (!host.value) { try { host.value = localStorage.getItem('refract-host') || defaultHost(); } catch (e) { host.value = defaultHost(); } }
    setModalTab(tab || state.ui.modalTab || 'png');
    setTimeout(function () { $('#modalClose').focus(); }, 30);
  }
  function closeModal() {
    if (!state.ui.modalOpen) return;
    if (state.recording) { toast('Stop recording first'); return; }
    state.ui.modalOpen = false;
    exportModal.hidden = true;
    $('#btnExport').focus();
  }

  /* ── presets JSON ──────────────────────────────────────────────────── */
  function savePresetJSON() {
    var data = {
      app: 'refract-studio', version: D.VERSION,
      name: state.preset && !state.modified ? state.preset.name : 'Custom Look',
      exportedAt: new Date().toISOString(),
      params: state.params,
      source: state.sourceMode === 'type' ? { mode: 'type', type: state.type } : { mode: 'plate', plate: state.plate === 'upload' ? 'fluted' : state.plate }
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var name = 'refract-preset-' + slugify(data.name) + '.json';
    downloadBlob(blob, name);
    state.lastExport = { type: 'preset-json', name: name, bytes: blob.size };
    toast('Preset saved · ' + name);
  }
  function loadPresetJSON(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(reader.result);
        if (!obj || typeof obj !== 'object' || !obj.params) throw new Error('Not a REFRACT preset file');
        state.params = sanitizeParams(obj.params);
        var src = obj.source || {};
        if (src.mode === 'type') { state.sourceMode = 'type'; state.type = sanitizeType(src.type); }
        else if (src.mode === 'plate') { state.sourceMode = 'plate'; if (state.plate !== 'upload' && plateById(src.plate)) state.plate = src.plate; }
        state.preset = null; state.presetId = null; state.modified = true;
        syncAll();
        lastPresetLoad = { name: obj.name || file.name, keys: Object.keys(obj.params).length, at: Date.now() };
        toast('Preset loaded · ' + (obj.name || file.name));
      } catch (err) {
        toast('Could not load preset: ' + (err && err.message ? err.message : 'invalid JSON'));
      }
    };
    reader.onerror = function () { toast('Could not read that file'); };
    reader.readAsText(file);
  }

  /* ── canvas sizing / loop ──────────────────────────────────────────── */
  function resizeCanvas() {
    if (!engine || state.mode !== 'webgl' || state.exporting || state.recording) return;
    var r = canvasWrap.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    var prev = engine.bufferSize();
    if (w === prev.w && h === prev.h) return;
    engine.setBuffer(w, h);
    renderOnce();
  }

  function tick(now) {
    requestAnimationFrame(tick);
    var dt = Math.min(Math.max(now - lastFrame, 0), 100);
    lastFrame = now;
    if (state.mode !== 'webgl' || !engine) return;
    pointer.vel *= Math.exp(-dt * 0.0045);
    pressCur += (pressTarget - pressCur) * Math.min(1, dt * 0.014);
    if (state.exporting) return;
    var moving = state.motion || state.recording;
    if (moving) timeSec += dt / 1000;
    engine.setTime(timeSec);
    engine.setPointer(pointer.x, pointer.y, pointer.vel, pressCur);
    engine.render();
    state.frames++;
    state.time = timeSec;
    fpsCount++;
    if (!fpsWindowStart) fpsWindowStart = now;
    if (now - fpsWindowStart >= 500) {
      state.fps = Math.round(fpsCount * 1000 / (now - fpsWindowStart));
      fpsCount = 0; fpsWindowStart = now;
    }
    if (state.frames === 1) state.ready = true;
    if (state.recording) {
      var el = (now - state.recordingStart) / 1000;
      var hud = $('#hudInfo');
      hud.classList.add('is-rec');
      var txt = 'REC 0:0' + Math.min(9, Math.floor(el)) + ' / 0:0' + state.recordingDur;
      if (hud.textContent !== txt) hud.textContent = txt;
      var btn = $('#btnWebmExport');
      var rem = Math.max(0, state.recordingDur - el).toFixed(1);
      btn.textContent = 'Recording… ' + rem + 's left';
    }
  }

  /* file:// pages: browsers refuse to upload local image files as textures (canvas taint).
     Probe once before creating the renderer so the user gets clear instructions instead
     of a silent error; data-URL / canvas sources (Type mode) are unaffected. */
  function canTextureLocalFile(img) {
    try {
      var c = document.createElement('canvas'); c.width = 4; c.height = 4;
      var g = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!g) return false;
      var t = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, t);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
      return true;
    } catch (e) { return false; }
  }

  /* ── fallback ──────────────────────────────────────────────────────── */
  function initFallback(reason) {
    state.mode = 'fallback'; state.webgl = false; state.ready = true; state.frames = 1;
    app.classList.add('is-fallback');
    fallback.hidden = false;
    canvasEl.style.display = 'none';
    var msg = reason === 'forced'
      ? 'Static CSS preview (WebGL disabled with ?fallback=1). In a WebGL-capable browser REFRACT runs the live glass shader and unlocks all exports.'
      : reason === 'file'
        ? 'Your browser blocks local textures on file:// pages. Open a terminal in this folder, run  python3 -m http.server 8080  and visit  http://localhost:8080  to unlock the live studio and exports (see README).'
        : 'REFRACT is showing a static CSS preview. Enable hardware acceleration or open this file in a current Chrome, Edge, Firefox or Safari to unlock the live shader and exports.';
    $('#fallbackMsg').textContent = msg;
    // disable live-only controls but keep source/preset browsing + embed
    inspector.classList.add('is-disabled');
    ['#btnRandom', '#btnSplit', '#btnMotion'].forEach(function (s) { var el = $(s); if (el) el.disabled = true; });
    $('#hudInfo').textContent = 'CSS FALLBACK';
    $('#btnExport').disabled = true;
    $('#btnExport').title = 'Exports need WebGL';
    updateFallbackArt();
  }

  /* ── events ────────────────────────────────────────────────────────── */
  function wireEvents() {
    // topbar
    $('#btnExport').addEventListener('click', function () { openModal(state.ui.modalTab || 'png'); });
    $('#btnRandom').addEventListener('click', randomize);

    // mode seg
    $$('#modeSeg .seg__btn').forEach(function (b) {
      b.addEventListener('click', function () { setSourceMode(b.dataset.mode); });
    });

    // plates + upload
    $('#plateGrid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-plate]');
      if (b) selectPlate(b.dataset.plate);
    });
    $('#fileInput').addEventListener('change', function (e) {
      handleImageFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    });
    var drop = $('#dropZone');
    ['dragenter', 'dragover'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-drag'); });
      canvasWrap.addEventListener(ev, function (e) { e.preventDefault(); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-drag'); });
    });
    drop.addEventListener('drop', function (e) {
      e.preventDefault();
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleImageFile(f);
    });
    canvasWrap.addEventListener('drop', function (e) {
      e.preventDefault();
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleImageFile(f);
    });
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) { e.preventDefault(); });

    // type panel
    $('#typeText').addEventListener('input', function (e) { setTypeField('text', e.target.value); });
    $('#typeCaption').addEventListener('input', function (e) { setTypeField('caption', e.target.value); });
    $('#typeFont').addEventListener('change', function (e) { setTypeField('font', e.target.value); });
    $('#typeWeight').addEventListener('change', function (e) { setTypeField('weight', +e.target.value); });
    $('#typeMarks').addEventListener('change', function (e) { setTypeField('marks', e.target.checked); });
    $$('#typeAlign .seg__btn').forEach(function (b) {
      b.addEventListener('click', function () { setTypeField('align', b.dataset.align); });
    });
    $('#typeSliders').addEventListener('input', function (e) {
      var inp = e.target.closest('input[type="range"]');
      if (!inp) return;
      var k = inp.dataset.key;
      var v = +inp.value;
      inp.style.setProperty('--p', (((v - inp.min) / (inp.max - inp.min)) * 100).toFixed(2) + '%');
      var out = $('#v-t-' + k);
      if (out) out.textContent = fmtVal(k, v);
      setTypeField(k, v);
    });
    $('#typeBgSwatches').addEventListener('click', function (e) {
      var b = e.target.closest('[data-swatch]');
      if (b) setTypeField('bg', b.dataset.value);
    });
    $('#typeColorSwatches').addEventListener('click', function (e) {
      var b = e.target.closest('[data-swatch]');
      if (b) setTypeField('color', b.dataset.value);
    });
    $('#typeBgPick').addEventListener('input', function (e) { setTypeField('bg', e.target.value); });
    $('#typeColorPick').addEventListener('input', function (e) { setTypeField('color', e.target.value); });

    // presets
    $('#presetList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-preset]');
      if (b) applyPreset(b.dataset.preset);
    });
    $('#btnSavePreset').addEventListener('click', savePresetJSON);
    $('#btnLoadPreset').addEventListener('click', function () { $('#presetFile').click(); });
    $('#presetFile').addEventListener('change', function (e) {
      loadPresetJSON(e.target.files && e.target.files[0]);
      e.target.value = '';
    });

    // inspector
    $('#layers').addEventListener('input', function (e) {
      var inp = e.target.closest('input[type="range"]');
      if (inp) setParam(inp.dataset.key, +inp.value);
    });
    $('#gradeBody').addEventListener('input', function (e) {
      var inp = e.target.closest('input[type="range"]');
      if (inp) setParam(inp.dataset.key, +inp.value);
    });
    $('#layers').addEventListener('change', function (e) {
      var cb = e.target.closest('input[data-toggle]');
      if (cb) toggleLayer(cb.dataset.toggle, cb.checked);
    });
    inspector.addEventListener('click', function (e) {
      var r = e.target.closest('[data-reset]');
      if (r) resetLayer(r.dataset.reset);
      var o = e.target.closest('[data-open-export]');
      if (o) openModal(o.dataset.openExport);
    });
    $('#btnResetAll').addEventListener('click', resetAll);

    // stage toolbar
    $('#bgSeg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-bg]');
      if (!b) return;
      state.backdrop = b.dataset.bg;
      syncBackdropUI();
    });
    $('#btnSplit').addEventListener('click', toggleSplit);
    $('#btnMotion').addEventListener('click', toggleMotion);

    // pointer (liquid)
    canvasWrap.addEventListener('pointermove', onPointerMove);
    canvasWrap.addEventListener('pointerdown', function (e) { pressTarget = 1; onPointerMove(e); });
    window.addEventListener('pointerup', function () { pressTarget = 0; });
    canvasWrap.addEventListener('pointerleave', function () { pointer.lastT = 0; });

    // split drag
    splitOverlay.addEventListener('pointerdown', function (e) {
      if (!state.splitOn) return;
      splitDragging = true;
      try { splitOverlay.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      moveSplitFromEvent(e);
    });
    splitOverlay.addEventListener('pointermove', function (e) { if (splitDragging) moveSplitFromEvent(e); });
    splitOverlay.addEventListener('pointerup', function () { splitDragging = false; });
    splitOverlay.addEventListener('pointercancel', function () { splitDragging = false; });
    window.addEventListener('pointerup', function () { splitDragging = false; });

    // mobile tabs
    $$('.mtabs__btn').forEach(function (b) {
      b.addEventListener('click', function () {
        app.dataset.mtab = b.dataset.mtab;
        $$('.mtabs__btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
    });

    // modal tabs & controls
    $$('.mtab').forEach(function (b) { b.addEventListener('click', function () { setModalTab(b.dataset.tab); }); });
    $('#modalClose').addEventListener('click', closeModal);
    $$('[data-close-modal]').forEach(function (el) { el.addEventListener('click', closeModal); });

    $('#pngSize').addEventListener('click', function (e) {
      var b = e.target.closest('[data-size]');
      if (b) { state.ui.png.size = b.dataset.size; refreshPngUI(); }
    });
    $('#pngBg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-bgpng]');
      if (b) { state.ui.png.bg = b.dataset.bgpng; refreshPngUI(); }
    });
    $('#pngBgColor').addEventListener('input', function (e) { state.ui.png.solid = e.target.value.toUpperCase(); refreshPngUI(); });
    $('#btnPngExport').addEventListener('click', onPngExportClick);

    $('#webmDur').addEventListener('click', function (e) {
      var b = e.target.closest('[data-dur]');
      if (b) { state.ui.webm.dur = b.dataset.dur; refreshWebmUI(); }
    });
    $('#btnWebmExport').addEventListener('click', onWebmExportClick);

    $('#embedFmt').addEventListener('click', function (e) {
      var b = e.target.closest('[data-fmt]');
      if (b) { state.ui.embed.fmt = b.dataset.fmt; refreshEmbed(); }
    });
    $('#embedHost').addEventListener('input', function (e) {
      try { localStorage.setItem('refract-host', e.target.value); } catch (err) { /* ignore */ }
      refreshEmbed();
    });
    $('#btnCopyCode').addEventListener('click', onCopyEmbed);
    $('#btnCopyCodeTop').addEventListener('click', onCopyEmbed);
    $('#btnDownloadEmbed').addEventListener('click', onDownloadEmbed);

    // keyboard
    window.addEventListener('keydown', function (e) {
      var t = e.target;
      var typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (e.key === 'Escape') { if (state.ui.modalOpen) closeModal(); return; }
      if (typing) return;
      if (state.ui.modalOpen) return;
      var onBtn = t && t.closest && t.closest('button, a');
      if (e.code === 'Space' && !onBtn && !e.repeat) { e.preventDefault(); toggleMotion(); }
      else if ((e.key === 'b' || e.key === 'B') && !e.metaKey && !e.ctrlKey) toggleSplit();
      else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey) randomize();
      else if ((e.key === 'e' || e.key === 'E') && !e.metaKey && !e.ctrlKey) openModal(state.ui.modalTab || 'png');
    });

    // context loss guard
    canvasEl.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      state.contextLost = true; state.contextLostCount = (state.contextLostCount || 0) + 1;
    });
    canvasEl.addEventListener('webglcontextrestored', function () {
      state.contextLost = false; state.contextRestoredCount = (state.contextRestoredCount || 0) + 1;
      if (state.exporting) return;      // an active export re-applies its own buffer + source
      if (engine) { engine.setParams(state.params); applySource(); }
      renderOnce();
      toast('Graphics context was reset — preview restored');
    });
  }

  /* ── boot ──────────────────────────────────────────────────────────── */
  async function boot() {
    buildLayers();
    buildGrade();
    buildTypeSliders();
    buildPresets();
    buildSwatches();
    wireEvents();

    // fonts (local woff2) — wait until text metrics are final
    try {
      await Promise.all([
        document.fonts.load('300 120px "DM Sans"'),
        document.fonts.load('400 14px "DM Sans"'),
        document.fonts.load('500 14px "DM Sans"'),
        document.fonts.load('600 14px "DM Sans"'),
        document.fonts.load('400 12px "DM Mono"'),
        document.fonts.load('500 12px "DM Mono"')
      ]);
      await document.fonts.ready;
    } catch (e) { /* fonts fall back to system stack */ }

    // demo plates
    await Promise.all(D.PLATES.map(function (p) {
      return loadImage(p.file).then(function (img) { plateImgs[p.id] = img; }).catch(function () { return null; });
    }));

    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    state.reduced = reduced;
    state.motion = !reduced;
    if (reduced) timeSec = 1.15;

    // initial scene
    var qPreset = Q.get('preset') && findPreset(Q.get('preset'));
    applyPreset(qPreset || findPreset('reed-monograph') || D.PRESETS[0], { silent: true });
    if (Q.get('state')) {
      var payload = decodeStatePayload(Q.get('state'));
      if (payload) applyPayload(payload);
    }
    syncAll();

    detectWebm();

    if (EMBED) {
      document.body.classList.add('is-embed');
      app.classList.add('is-embed');
    }

    if (FORCE_FALLBACK || !window.RefractEngine || !window.RefractEngine.isSupported()) {
      initFallback(FORCE_FALLBACK ? 'forced' : 'unsupported');
      return;
    }

    if (location.protocol === 'file:' && state.sourceMode === 'plate' && state.plate !== 'upload') {
      var probeImg = plateImgs[state.plate] || plateImgs[D.PLATES[0].id];
      if (probeImg && !canTextureLocalFile(probeImg)) {
        initFallback('file');
        return;
      }
    }

    try {
      engine = window.RefractEngine.create(canvasEl);
    } catch (err) {
      initFallback('unsupported');
      return;
    }
    if (!engine) { initFallback('unsupported'); return; }

    state.mode = 'webgl';
    state.webgl = true;
    try {
      var gx = engine.gl.getExtension('WEBGL_debug_renderer_info');
      var rs = gx ? engine.gl.getParameter(gx.UNMASKED_RENDERER_WEBGL) : engine.gl.getParameter(engine.gl.RENDERER);
      state.renderer = String(rs || '');
      state.softwareGL = /swiftshader|llvmpipe|software|basic render/i.test(state.renderer);
    } catch (e) { state.softwareGL = false; }

    // texture + params
    engine.setParams(state.params);
    applySource();
    engine.setSplit(state.splitOn, state.split);
    engine.setOutput(0, null);
    engine.setSeed(7.0);
    engine.setPointer(pointer.x, pointer.y, 0, 0);

    // size
    var r = canvasWrap.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var cw = Math.max(2, Math.round((r.width || 960) * dpr));
    var ch = Math.max(2, Math.round((r.height || 540) * dpr));
    engine.setBuffer(cw, ch);
    state.previewBuffer = engine.bufferSize();

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { resizeCanvas(); });
      ro.observe(canvasWrap);
    }
    window.addEventListener('resize', resizeCanvas);

    $('#hudInfo').textContent = 'WEBGL · LIVE';

    lastFrame = performance.now();
    requestAnimationFrame(tick);

    // wait a beat so the first frames land before the splash-free ready flag
    setTimeout(function () { if (state.mode === 'webgl') state.ready = true; }, 60);
  }

  /* ── public API (QA + power users) ─────────────────────────────────── */
  window.REFRACT = {
    state: state,
    get engine() { return engine; },
    inspect: function () {
      return {
        mode: state.mode, webgl: state.webgl, ready: state.ready, reduced: state.reduced,
        frames: state.frames, fps: state.fps, time: +state.time.toFixed(2),
        sourceMode: state.sourceMode, plate: state.plate,
        presetId: state.presetId, modified: state.modified,
        splitOn: state.splitOn, split: state.split, backdrop: state.backdrop, motion: state.motion,
        params: Object.assign({}, state.params), type: Object.assign({}, state.type),
        buffer: engine ? engine.bufferSize() : null,
        webm: Object.assign({}, state.webm), renderer: state.renderer || '', softwareGL: !!state.softwareGL,
        contextLost: !!state.contextLost, contextLostCount: state.contextLostCount || 0, contextRestoredCount: state.contextRestoredCount || 0,
        lastExport: state.lastExport, lastPresetLoad: lastPresetLoad
      };
    },
    applyPreset: function (id) { return applyPreset(id); },
    setParam: function (k, v) { setParam(k, v); },
    setSourceMode: setSourceMode, selectPlate: selectPlate,
    applyPayload: applyPayload, encodeStatePayload: encodeStatePayload,
    toggleSplit: toggleSplit, toggleMotion: toggleMotion, randomize: randomize,
    resetAll: resetAll, resetLayer: resetLayer,
    openModal: openModal, closeModal: closeModal, setModalTab: setModalTab,
    exportPNG: exportPNG, recordWebM: recordWebM,
    getEmbedCode: function (fmt) { if (fmt) state.ui.embed.fmt = fmt; return buildEmbed(); },
    refreshEmbed: refreshEmbed
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
