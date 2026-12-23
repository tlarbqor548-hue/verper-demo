/* ══════════════════════════════════════════════════════════════════════
   STIPPLE — Dot & Particle 3D Studio · v1.3
   app.js — state, art directions, presets, UI wiring, file input, export,
   Flow Motion controls (gravity wells · organic clumping), Local Relief ↔ AI 3D (API) source modes,
   v1.3 smart auto-UX on image upload + lazy Depth Anything V2 AI depth + volume shell
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const $ = function (s, root) { return (root || document).querySelector(s); };
  const $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };
  const CLONE = function (o) { return JSON.parse(JSON.stringify(o)); };
  const clamp01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };

  /* ── palette swatch data (discrete 3-stop blocks, no gradient fills) ── */
  const PALETTE_VIEW = [
    ['obsidian',  'Obsidian',  ['#050608', '#151A21', '#59626F']],
    ['phosphor',  'Phosphor',  ['#3E5BFF', '#FF9E2C', '#FFE7B0']],
    ['amber',     'Amber',     ['#9A4200', '#FF9D00', '#FFE9B8']],
    ['electric',  'Electric',  ['#1D3DFF', '#4D8DFF', '#D9E9FF']],
    ['graphite',  'Carbon',    ['#0E0F11', '#2B2D32', '#7C8189']],
    ['cyanotype', 'Cyanotype', ['#0057FF', '#00C2FF', '#B8FFF6']],
    ['twilight',  'Twilight',  ['#22D3EE', '#7C5CFF', '#F472D0']],
    ['ember',     'Ember',     ['#FF3B1F', '#FF8A00', '#FFE066']],
    ['botanic',   'Botanic',   ['#147A5C', '#58C98B', '#E2FFD2']]
  ];
  const THUMB_STOPS = { obsidian: ['#3A404C', '#7E8898', '#E8EEF8'] };

  const SHAPE_META = { sphere: 'SPHERE', cube: 'CUBE', disk: 'DISK', point: 'POINT', shard: 'SHARD', dust: 'DUST' };
  const MAT_META = { matte: 'MATTE', brushed: 'BRUSHED', chrome: 'CHROME', glass: 'GLASS', obsidian: 'OBSIDIAN', emissive: 'EMISSIVE' };
  const LIGHT_META = { studio: 'STUDIO', rim: 'RIM', soft: 'SOFT', night: 'NIGHT' };
  const COLOR_META = { original: 'ORIGINAL', ramp: 'RAMP', solid: 'SOLID' };
  const GLB_NOUN = { shard: 'shards', dust: 'points', point: 'dots', sphere: 'dots', cube: 'voxels', disk: 'disks' };

  /* ── art directions ─────────────────────────────────────────────────── */
  const DIRECTIONS = {
    obsidian: {
      no: 'A', name: 'Obsidian Dust', eyebrow: 'DIRECTION A — OBSIDIAN · MICRO-DUST',
      defaults: {
        sample: 'cloud', shape: 'dust', mode: 'surface', density: 92, size: 0.55, drift: 0.42, scatter: 0.02,
        material: 'obsidian', colorMode: 'ramp', palette: 'obsidian', light: 'rim',
        key: 1, rim: 1.7, ambient: 0.75, bg: '#070709', transparent: false,
        backdrop: true, focal: true,
        bloom: { on: true, strength: 0.34, threshold: 0.80, radius: 0.52 },
        autoRotate: true, imgDepth: 0.8, imgCutout: 'off', imgVolume: true, imgAiDepth: true,
        flow: true, flowSpeed: 0.28, flowAmp: 0.26, flowFreq: 0.42, flowBreath: true, cursorField: 'swirl',
        wellAmt: 0.78, clump: 0.66
      },
      presets: [
        { id: 'powder-storm', name: 'Micro Dust', sub: 'Ultra-fine dust · glowing focal', patch: {
          sample: 'cloud', shape: 'dust', mode: 'surface', density: 92, size: 0.55, drift: 0.42, scatter: 0.02,
          material: 'obsidian', colorMode: 'ramp', palette: 'obsidian', light: 'rim', key: 1, rim: 1.7, ambient: 0.75, backdrop: true, focal: true,
          bloom: { on: true, strength: 0.34, threshold: 0.80, radius: 0.52 } } },
        { id: 'obsidian-dust', name: 'Obsidian Shards', sub: 'Micro-shards · drift · focal orb', patch: {
          sample: 'cloud', shape: 'shard', mode: 'surface', density: 88, size: 1.50, drift: 0.34, scatter: 0.03,
          material: 'obsidian', colorMode: 'ramp', palette: 'obsidian', light: 'rim', key: 1, rim: 1.7, ambient: 0.75, backdrop: true, focal: true,
          bloom: { on: true, strength: 0.23, threshold: 0.87, radius: 0.42 } } },
        { id: 'shatter-monolith', name: 'Shatter Monolith', sub: 'Shard surface · obsidian glints', patch: {
          sample: 'monolith', shape: 'shard', mode: 'surface', density: 84, size: 1.05, drift: 0.14, scatter: 0,
          material: 'obsidian', colorMode: 'ramp', palette: 'obsidian', light: 'rim', key: 1, rim: 1.7, ambient: 0.75, backdrop: true, focal: false,
          bloom: { on: true, strength: 0.22, threshold: 0.88, radius: 0.40 } } },
        { id: 'obsidian-knot', name: 'Obsidian Knot', sub: 'Crystal-shard torus · drift', patch: {
          sample: 'knot', shape: 'shard', mode: 'surface', density: 86, size: 1.15, drift: 0.26, scatter: 0.02,
          material: 'obsidian', colorMode: 'ramp', palette: 'obsidian', light: 'rim', key: 1, rim: 1.7, ambient: 0.75, backdrop: true, focal: true,
          bloom: { on: true, strength: 0.23, threshold: 0.87, radius: 0.42 } } }
      ]
    },
    alabaster: {
      no: 'B', name: 'Laboratory Alabaster', eyebrow: 'DIRECTION B — PAPER · CARBON',
      defaults: {
        sample: 'ribbon', shape: 'dust', mode: 'surface', density: 84, size: 0.55, drift: 0.12, scatter: 0.02,
        material: 'matte', colorMode: 'ramp', palette: 'graphite', light: 'soft',
        key: 1, rim: 1, ambient: 1, bg: '#f3f1ec', transparent: false,
        backdrop: false, focal: false,
        bloom: { on: false, strength: 0.25, threshold: 0.7, radius: 0.5 },
        autoRotate: false, imgDepth: 0.8, imgCutout: 'off', imgVolume: true, imgAiDepth: true,
        flow: true, flowSpeed: 0.30, flowAmp: 0.22, flowFreq: 0.52, flowBreath: true, cursorField: 'swirl',
        wellAmt: 0.64, clump: 0.52
      },
      presets: [
        { id: 'paper-ribbon', name: 'Paper Ribbon', sub: 'Fine carbon dust · soft light', patch: {
          sample: 'ribbon', shape: 'dust', mode: 'surface', density: 84, size: 0.55, drift: 0.12, scatter: 0.02,
          material: 'matte', colorMode: 'ramp', palette: 'graphite', light: 'soft',
          bloom: { on: false, strength: 0.25, threshold: 0.7, radius: 0.5 } } },
        { id: 'drafting-monolith', name: 'Drafting Monolith', sub: 'Carbon ink voxels · soft light', patch: {
          sample: 'monolith', shape: 'cube', mode: 'voxel', density: 50, size: 1.0, drift: 0, scatter: 0,
          material: 'matte', colorMode: 'ramp', palette: 'graphite', light: 'soft',
          bloom: { on: false, strength: 0.25, threshold: 0.7, radius: 0.5 } } },
        { id: 'carbon-knot', name: 'Carbon Knot', sub: 'Fine ink dust · studio light', patch: {
          sample: 'knot', shape: 'dust', mode: 'surface', density: 82, size: 0.58, drift: 0.08, scatter: 0.015,
          material: 'matte', colorMode: 'ramp', palette: 'graphite', light: 'studio',
          bloom: { on: false, strength: 0.25, threshold: 0.7, radius: 0.5 } } },
        { id: 'ink-core', name: 'Ink Core', sub: 'Matte plates · orbital study', patch: {
          sample: 'core', shape: 'disk', mode: 'surface', density: 70, size: 1.0, drift: 0, scatter: 0,
          material: 'matte', colorMode: 'ramp', palette: 'graphite', light: 'studio',
          bloom: { on: false, strength: 0.25, threshold: 0.7, radius: 0.5 } } }
      ]
    },
    twilight: {
      no: 'C', name: 'Twilight Signal', eyebrow: 'DIRECTION C — INDIGO · LUMEN',
      defaults: {
        sample: 'cloud', shape: 'dust', mode: 'surface', density: 88, size: 0.62, drift: 0.34, scatter: 0.04,
        material: 'emissive', colorMode: 'ramp', palette: 'twilight', light: 'night',
        key: 1, rim: 1, ambient: 1, bg: '#080d18', transparent: false,
        backdrop: false, focal: false,
        bloom: { on: true, strength: 0.60, threshold: 0.34, radius: 0.62 },
        autoRotate: true, imgDepth: 0.8, imgCutout: 'off', imgVolume: true, imgAiDepth: true,
        flow: true, flowSpeed: 0.34, flowAmp: 0.30, flowFreq: 0.46, flowBreath: true, cursorField: 'swirl',
        wellAmt: 0.72, clump: 0.60
      },
      presets: [
        { id: 'signal-core', name: 'Signal Core', sub: 'Micro-dust glow · cyan → violet', patch: {
          sample: 'core', shape: 'dust', mode: 'surface', density: 88, size: 0.55, drift: 0.30, scatter: 0.05,
          material: 'emissive', colorMode: 'ramp', palette: 'twilight', light: 'night',
          bloom: { on: true, strength: 0.60, threshold: 0.34, radius: 0.62 } } },
        { id: 'ion-ribbon', name: 'Ion Ribbon', sub: 'Emissive disks · cyanotype', patch: {
          sample: 'ribbon', shape: 'disk', mode: 'surface', density: 72, size: 1.0, drift: 0.05, scatter: 0.03,
          material: 'emissive', colorMode: 'ramp', palette: 'cyanotype', light: 'rim',
          bloom: { on: true, strength: 0.46, threshold: 0.42, radius: 0.55 } } },
        { id: 'violet-monolith', name: 'Violet Monolith', sub: 'Glass voxels · studio light', patch: {
          sample: 'monolith', shape: 'cube', mode: 'voxel', density: 48, size: 1.0, drift: 0, scatter: 0,
          material: 'glass', colorMode: 'ramp', palette: 'twilight', light: 'studio',
          bloom: { on: true, strength: 0.42, threshold: 0.50, radius: 0.55 } } },
        { id: 'cyan-knot', name: 'Cyan Knot', sub: 'Chrome grains · cyanotype rim', patch: {
          sample: 'knot', shape: 'dust', mode: 'surface', density: 84, size: 0.60, drift: 0.16, scatter: 0.03,
          material: 'chrome', colorMode: 'ramp', palette: 'cyanotype', light: 'rim',
          bloom: { on: true, strength: 0.42, threshold: 0.46, radius: 0.56 } } }
      ]
    }
  };

  /* ── live state ─────────────────────────────────────────────────────── */
  const state = Object.assign({
    direction: 'obsidian', pngScale: 2
  }, CLONE(DIRECTIONS.obsidian.defaults));

  let customSource = null;   // { kind:'3d'|'image', name } when user uploaded
  let activePreset = 'powder-storm';
  let currentImage = null;   // v1.2 — last uploaded image { img, file, name } for Local relief / AI 3D
  let imageMode = 'relief';  // v1.2 — 'relief' (Local 2.5D) | 'ai3d' (Tripo / Meshy API)

  /* ── engine ─────────────────────────────────────────────────────────── */
  const engine = new StippleEngine($('#gl'), {
    onStats: function (st) { onStats(st); },
    onFrame: function (f) { onFrame(f); },
    onContextLost: function () {
      setStatus('CONTEXT LOST');
      toast('Graphics context was reset — restoring…', true);
    },
    onContextRestored: function () {
      setStatus('READY');
      toast('Graphics context restored');
    }
  });
  window.__stipple = { state: state, engine: engine, loadModelBuffer: loadModelBuffer, setImageMode: setImageMode };

  /* ═══════════════════════════ helpers ════════════════════════════════ */
  let toastTimer = 0;
  function toast(msg, isErr) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.toggle('is-err', !!isErr);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }
  function setStatus(s) { $('#stState').textContent = s; }
  function showDropErr(msg) { const el = $('#dropErr'); el.textContent = msg; el.hidden = false; }
  function hideDropErr() { $('#dropErr').hidden = true; }
  function fmtBytes(b) {
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1024 / 1024).toFixed(2) + ' MB';
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function rampCss(stops, t) {
    let a, b, k;
    if (t < 0.5) { a = stops[0]; b = stops[1]; k = t * 2; }
    else { a = stops[1]; b = stops[2]; k = (t - 0.5) * 2; }
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * k) + ',' + Math.round(a[1] + (b[1] - a[1]) * k) + ',' + Math.round(a[2] + (b[2] - a[2]) * k) + ')';
  }

  /* ═══════════════════════════ apply / sync ═══════════════════════════ */
  let rafPending = 0;
  let debTimer = 0;
  function applyNow() {
    clearTimeout(debTimer); debTimer = 0;
    if (rafPending) { cancelAnimationFrame(rafPending); rafPending = 0; }
    setStatus('SAMPLING');
    engine.apply(state);
    updateLabels();
    setStatus('READY');
  }
  function scheduleApply() {
    if (rafPending) return;
    rafPending = requestAnimationFrame(function () { rafPending = 0; applyNow(); });
  }
  function debounceApply(ms) {
    clearTimeout(debTimer);
    debTimer = setTimeout(applyNow, ms || 90);
  }

  function setSeg(segId, dataKey, value) {
    $$(segId + ' [data-' + dataKey + ']').forEach(function (b) {
      const on = b.getAttribute('data-' + dataKey) === String(value);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function syncControls() {
    document.documentElement.setAttribute('data-dir', state.direction);
    $$('.dir').forEach(function (b) {
      const on = b.getAttribute('data-dir-btn') === state.direction;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('.sample').forEach(function (b) {
      const on = !customSource && b.getAttribute('data-sample') === state.sample;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    setSeg('#shapeSeg', 'shape', state.shape);
    setSeg('#modeSeg', 'mode', state.mode);
    setSeg('#colorSeg', 'color', state.colorMode);
    setSeg('#lightSeg', 'light', state.light);
    setSeg('#cutSeg', 'cut', state.imgCutout);
    setSeg('#pngScaleSeg', 'scale', state.pngScale);
    $$('#matChips button').forEach(function (b) {
      const on = b.getAttribute('data-mat') === state.material;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('.pal').forEach(function (b) {
      const on = b.getAttribute('data-pal') === state.palette;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    $('#density').value = state.density;
    $('#densityVal').textContent = state.density;
    $('#size').value = Math.round(state.size * 100);
    $('#sizeVal').textContent = state.size.toFixed(2) + '×';
    $('#drift').value = Math.round(state.drift * 100);
    $('#driftVal').textContent = state.drift.toFixed(2);
    $('#scatter').value = Math.round(state.scatter * 100);
    $('#scatterVal').textContent = state.scatter.toFixed(2);
    $('#imgDepth').value = Math.round(state.imgDepth * 100);
    $('#imgDepthVal').textContent = state.imgDepth.toFixed(2);
    // v1.3 — AI depth + volume shell toggles
    $('#aiDepthTgl').checked = state.imgAiDepth !== false;
    $('#volShellTgl').checked = state.imgVolume !== false;

    /* v1.2 — Flow Motion */
    $('#flowTgl').checked = state.flow !== false;
    $('#breathTgl').checked = !!state.flowBreath;
    $('#flowSpeed').value = Math.round((state.flowSpeed != null ? state.flowSpeed : 0.35) * 100);
    $('#flowSpeedVal').textContent = (state.flowSpeed != null ? state.flowSpeed : 0.35).toFixed(2);
    $('#flowAmp').value = Math.round((state.flowAmp != null ? state.flowAmp : 0.28) * 100);
    $('#flowAmpVal').textContent = (state.flowAmp != null ? state.flowAmp : 0.28).toFixed(2);
    $('#flowFreq').value = Math.round((state.flowFreq != null ? state.flowFreq : 0.42) * 100);
    $('#flowFreqVal').textContent = (state.flowFreq != null ? state.flowFreq : 0.42).toFixed(2);
    // v1.2.1 — gravity wells + organic clumping
    const wellAmt = state.wellAmt != null ? state.wellAmt : 0.74;
    $('#wellAmt').value = Math.round(wellAmt * 100);
    $('#wellAmtVal').textContent = wellAmt.toFixed(2);
    const clump = state.clump != null ? state.clump : 0.62;
    $('#clumpAmt').value = Math.round(clump * 100);
    $('#clumpVal').textContent = clump.toFixed(2);
    setSeg('#cursorSeg', 'cursor', state.cursorField || 'off');
    $('#flowMeta').textContent = (state.flow ? 'ON' : 'OFF') + ' · ' + (state.flowSpeed != null ? state.flowSpeed : 0.35).toFixed(2);
    $('#hudFlow').textContent = state.flow ? (state.flowSpeed != null ? state.flowSpeed : 0.35).toFixed(2) : 'OFF';
    $('#flowBtn').classList.toggle('is-on', !!state.flow);
    $('#flowBtn').setAttribute('aria-pressed', state.flow ? 'true' : 'false');
    $('#flowBtnM').classList.toggle('is-on', !!state.flow);
    $('#flowBtnM').setAttribute('aria-pressed', state.flow ? 'true' : 'false');

    $('#keyL').value = Math.round(state.key * 100);
    $('#keyVal').textContent = state.key.toFixed(2) + '×';
    $('#rimL').value = Math.round(state.rim * 100);
    $('#rimVal').textContent = state.rim.toFixed(2) + '×';
    $('#ambL').value = Math.round(state.ambient * 100);
    $('#ambVal').textContent = state.ambient.toFixed(2) + '×';

    $('#bgColor').value = state.bg;
    $('#bgHex').textContent = state.bg.toUpperCase();
    $('#transTgl').checked = state.transparent;
    $('#backdropTgl').checked = !!state.backdrop;
    $('#focalTgl').checked = !!state.focal;

    $('#bloomTgl').checked = state.bloom.on;
    $('#bloomStrength').value = Math.round(state.bloom.strength * 100);
    $('#bStrengthVal').textContent = state.bloom.strength.toFixed(2);
    $('#bloomThreshold').value = Math.round(state.bloom.threshold * 100);
    $('#bThresholdVal').textContent = state.bloom.threshold.toFixed(2);
    $('#bloomRadius').value = Math.round(state.bloom.radius * 100);
    $('#bRadiusVal').textContent = state.bloom.radius.toFixed(2);

    $('#autoBtn').classList.toggle('is-on', !!state.autoRotate);
    $('#autoBtn').setAttribute('aria-pressed', state.autoRotate ? 'true' : 'false');
    $('#autoBtnM').classList.toggle('is-on', !!state.autoRotate);
    $('#autoBtnM').setAttribute('aria-pressed', state.autoRotate ? 'true' : 'false');

    const d = DIRECTIONS[state.direction];
    $('#stageNo').textContent = d.no;
    $('#stageName').textContent = d.name;
    $('#stageEyebrow').textContent = d.eyebrow;
    updateLabels();
  }

  function updateLabels() {
    const kind = engine.source ? engine.source.kind : 'sample';
    const isImg = kind === 'image';
    $('#formMeta').textContent = SHAPE_META[state.shape] + ' · ' + (state.mode === 'voxel' ? 'VOXEL' : (isImg ? 'RELIEF' : 'SURFACE'));
    $('#matMeta').textContent = MAT_META[state.material];
    $('#colorMeta').textContent = COLOR_META[state.colorMode];
    const palView = PALETTE_VIEW.find(function (p) { return p[0] === state.palette; });
    $('#paletteMeta').textContent = palView ? palView[1].toUpperCase() : '';
    $('#lightMeta').textContent = LIGHT_META[state.light];
    $('#bloomMeta').textContent = (state.bloom.on ? 'ON' : 'OFF') + ' · ' + state.bloom.strength.toFixed(2);
    // v1.2 — relief controls belong to the Local 2.5D Relief tab only
    $('#imgOpts').hidden = imageMode !== 'relief';
    $('#modeSurfaceBtn').textContent = isImg ? 'Relief' : 'Surface';
    $('#srcMeta').textContent = kind === 'sample' ? 'SAMPLE' : (kind === '3d' ? '3D FILE' : 'IMAGE');
    $('#pngDims').textContent = Math.round(engine.width * state.pngScale) + ' × ' + Math.round(engine.height * state.pngScale) + ' · ' + state.pngScale + '×';
    const capMap = StippleEngine.GLB_CAP_BY_SHAPE || {};
    const cap = capMap[state.shape] || 7000;
    const noun = GLB_NOUN[state.shape] || 'dots';
    const live = engine.cloud ? engine.cloud.count : 0;
    $('#glbNote').textContent = 'GLB caps ' + (cap >= 1000 ? (cap / 1000) + 'k' : cap) + ' ' + noun + ' · PLY/PNG full ' + (live ? live.toLocaleString('en-US') : 'density');
  }

  function onStats(st) {
    $('#roDots').textContent = st.dots ? st.dots.toLocaleString('en-US') : '—';
    $('#roSource').textContent = st.source || '—';
    let mode = 'SURFACE';
    if (st.mode === 'voxel') mode = st.grid ? 'VOXEL ' + st.grid.join('×') : 'VOXEL GRID';
    else if (st.sourceKind === 'image') {
      const im = st.meta && st.meta.kind === 'image' ? st.meta : null;
      mode = 'RELIEF' + (im ? (im.depthSource === 'ai' ? ' · AI DEPTH' : ' · LUMA') + (im.volume ? ' + VOL' : '') : '');
    }
    $('#roMode').textContent = mode;
    $('#srcMeta').textContent = st.sourceKind === 'sample' ? 'SAMPLE' : (st.sourceKind === '3d' ? '3D FILE' : 'IMAGE');

    let fig;
    if (customSource) {
      fig = 'FIG. UPLOAD — ' + (st.source || 'model').toUpperCase();
    } else {
      const idx = ['cloud', 'knot', 'monolith', 'core', 'ribbon'].indexOf(state.sample);
      const def = STIPPLE_SAMPLES.find(function (s) { return s.id === state.sample; });
      fig = 'FIG. 0' + Math.max(0, idx) + ' — ' + (def ? def.name : 'SAMPLE').toUpperCase();
    }
    $('#stageFig').textContent = fig + ' · ' + (st.dots ? st.dots.toLocaleString('en-US') : '0') + ' ' + (GLB_NOUN[state.shape] || 'dots').toUpperCase();
  }

  let lastPngDims = '';
  function onFrame(f) {
    const az = f.az < 100 ? '0' + f.az.toFixed(1) : f.az.toFixed(1);
    $('#hudAz').textContent = az;
    $('#hudEl').textContent = (f.el >= 0 ? '+' : '') + f.el.toFixed(1);
    $('#hudDist').textContent = f.dist.toFixed(2);
    $('#hudFps').textContent = Math.round(Math.min(120, f.fps));
    const txt = Math.round(engine.width * state.pngScale) + ' × ' + Math.round(engine.height * state.pngScale) + ' · ' + state.pngScale + '×';
    if (txt !== lastPngDims) { lastPngDims = txt; $('#pngDims').textContent = txt; }
  }

  /* ═══════════════════════════ direction / preset ═════════════════════ */
  function applyDirection(id) {
    const d = DIRECTIONS[id];
    if (!d) return;
    const wasCustom = !!customSource;
    state.direction = id;
    const next = CLONE(d.defaults);
    if (wasCustom) { next.sample = state.sample; if (customSource.kind === 'image') next.mode = 'surface'; }
    Object.keys(next).forEach(function (k) { state[k] = next[k]; });
    if (!wasCustom) {
      state.sample = d.defaults.sample;
      engine.setSourceSample(state.sample);
      activePreset = d.presets[0].id;
    } else {
      activePreset = null;
    }
    applyNow();
    syncControls();
    drawPresets();
    drawThumbs();
  }

  function applyPreset(pid) {
    const d = DIRECTIONS[state.direction];
    const p = d.presets.find(function (x) { return x.id === pid; });
    if (!p) return;
    const next = Object.assign(CLONE(d.defaults), CLONE(p.patch));
    Object.keys(next).forEach(function (k) { state[k] = next[k]; });
    customSource = null;
    activePreset = pid;
    engine.setSourceSample(state.sample);
    applyNow();
    syncControls();
    markActivePreset();
    drawThumbs();
  }

  function markActivePreset() {
    $$('.preset').forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-preset') === activePreset);
    });
  }
  function clearActivePreset() {
    if (activePreset) { activePreset = null; markActivePreset(); }
  }

  function drawPresets() {
    const wrap = $('#presets');
    wrap.innerHTML = '';
    const d = DIRECTIONS[state.direction];
    d.presets.forEach(function (p, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'preset';
      b.setAttribute('data-preset', p.id);
      b.innerHTML = '<span class="p-i">' + String(i + 1).padStart(2, '0') + '</span><b></b><i></i>';
      b.querySelector('b').textContent = p.name;
      b.querySelector('i').textContent = p.sub;
      b.addEventListener('click', function () { applyPreset(p.id); });
      wrap.appendChild(b);
    });
    $('#presetMeta').textContent = d.presets.length + ' LOOKS';
    markActivePreset();
  }

  function drawPalettes() {
    const wrap = $('#palettes');
    wrap.innerHTML = '';
    PALETTE_VIEW.forEach(function (p) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pal';
      b.setAttribute('data-pal', p[0]);
      b.title = p[1] + ' — ' + p[2].join(' / ');
      const sw = p[2].map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('');
      b.innerHTML = '<span class="sw">' + sw + '</span><span>' + p[1] + '</span>';
      b.addEventListener('click', function () {
        state.palette = p[0];
        clearActivePreset();
        syncControls();
        scheduleApply();
      });
      wrap.appendChild(b);
    });
  }

  function drawThumbs() {
    const d = DIRECTIONS[state.direction];
    const pvPal = PALETTE_VIEW.find(function (p) { return p[0] === d.defaults.palette; });
    const stops = (THUMB_STOPS[d.defaults.palette] || pvPal[2]).map(hexToRgb);
    const c = document.createElement('canvas');
    c.width = 220; c.height = 150;
    const ctx = c.getContext('2d');
    $$('.sample').forEach(function (btn) {
      const id = btn.getAttribute('data-sample');
      const pv = engine.getSamplePreview(id, 1100);
      const W = c.width, H = c.height;
      ctx.clearRect(0, 0, W, H);
      if (!pv) return;
      for (let i = 0; i < pv.count; i++) {
        const x = pv.points[i * 3], y = pv.points[i * 3 + 1], z = pv.points[i * 3 + 2];
        const px = W / 2 + x * W * 0.33;
        const py = H / 2 - y * H * 0.40 + z * H * 0.055;
        const t = clamp01((pv.weights[i] - 0.1) / 0.8);
        const depth = clamp01((z + 1.3) / 2.6);
        ctx.globalAlpha = 0.32 + 0.62 * depth;
        ctx.fillStyle = rampCss(stops, t);
        const r = 0.85 + depth * 1.05;
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const thumb = btn.querySelector('.thumb');
      if (thumb) thumb.style.backgroundImage = 'url(' + c.toDataURL('image/png') + ')';
    });
  }

  /* ═══════════════════════════ image → 3D modes (v1.2) ══════════════ */
  function setImageMode(mode) {
    if (mode !== 'relief' && mode !== 'ai3d') return;
    imageMode = mode;
    $$('#imgModeSeg button').forEach(function (b) {
      const on = b.getAttribute('data-imgmode') === mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('#imgOpts').hidden = mode !== 'relief';
    $('#aiOpts').hidden = mode !== 'ai3d';
    $('#reliefNote').hidden = mode !== 'relief';
    $('#aiNote').hidden = mode !== 'ai3d';
    $('#imgModeMeta').textContent = mode === 'relief' ? 'LOCAL · AI DEPTH' : 'API · 360°';
    $('#imgModeMeta').classList.toggle('is-api', mode === 'ai3d');
    // returning from an AI-generated model to the local relief of the same image
    if (mode === 'relief' && currentImage && engine.source && engine.source.kind !== 'image') {
      engine.setSourceImage(currentImage.img, currentImage.name);
      if (currentImage.depth) engine.setSourceDepth(currentImage.depth);
      customSource = { kind: 'image', name: currentImage.name };
      state.mode = 'surface';
      state.colorMode = 'original';
      state.palette = state.direction === 'alabaster' ? 'graphite' : (state.direction === 'twilight' ? 'twilight' : 'obsidian');
      clearActivePreset();
      applyNow(); syncControls();
      if (!currentImage.depth) requestAiDepth(currentImage);
    }
    if (window.StippleAI3D) window.StippleAI3D.onModeChange(mode);
  }

  /* ═══════════════════════ v1.3 — smart auto-UX on image upload ══════════
     · border colour → automatic BLACK BG / WHITE BG cutout
     · focal glowing orbs off (never cover the subject's face)
     · clean dense POINT form, crisp dots, natural colour, calm flow
     · volume shell + lazy AI depth ON                                          */
  function detectBorderTone(img) {
    const W = img.width, H = img.height, data = img.data;
    const b = Math.max(2, Math.round(Math.min(W, H) * 0.02));
    let sum = 0, sat = 0, alpha = 0, n = 0;
    function add(x, y) {
      const o = (y * W + x) * 4;
      const r = data[o] / 255, g = data[o + 1] / 255, bl = data[o + 2] / 255;
      sum += 0.2126 * r + 0.7152 * g + 0.0722 * bl;
      sat += Math.max(r, g, bl) - Math.min(r, g, bl);
      alpha += data[o + 3] / 255;
      n++;
    }
    for (let y = 0; y < b; y++) for (let x = 0; x < W; x++) { add(x, y); add(x, H - 1 - y); }
    for (let x = 0; x < b; x++) for (let y = b; y < H - b; y++) { add(x, y); add(W - 1 - x, y); }
    const luma = sum / Math.max(1, n), saturation = sat / Math.max(1, n), meanAlpha = alpha / Math.max(1, n);
    if (meanAlpha < 0.5) return { cutout: 'off', luma: luma, saturation: saturation };  // transparent PNG — alpha cuts it out
    if (luma < 0.22) return { cutout: 'black', luma: luma, saturation: saturation };
    if (luma > 0.78 && saturation < 0.14) return { cutout: 'white', luma: luma, saturation: saturation };
    return { cutout: 'off', luma: luma, saturation: saturation };
  }

  function applyImageAutoUX(img) {
    const bd = detectBorderTone(img);
    state.imgCutout = bd.cutout;          // dark studio BG → Black BG · light paper BG → White BG
    state.focal = false;                  // no glowing orb over the subject
    state.shape = 'point';                // crisp dense dots
    state.mode = 'surface';
    state.density = 100;
    state.size = 1.5;
    state.drift = 0;
    state.scatter = 0;
    state.colorMode = 'original';
    state.palette = state.direction === 'alabaster' ? 'graphite' : (state.direction === 'twilight' ? 'twilight' : 'obsidian');
    state.imgDepth = 0.8;
    state.imgVolume = true;               // rounded back shell ON for uploads
    state.imgAiDepth = true;              // lazy Depth Anything V2 ON (online)
    state.flow = true;                    // keep the form readable while it still breathes
    state.flowAmp = 0.14;
    state.wellAmt = 0.38;
    const cm = $('#cutMeta');
    if (cm) cm.textContent = 'AUTO · ' + bd.cutout.toUpperCase();
    return bd;
  }

  /* ═══════════════════════ v1.3 — lazy AI depth orchestration ════════════ */
  function setDepthStatus(phase, txt, pct) {
    const box = $('#depthStatus');
    if (box) box.setAttribute('data-state', phase);
    const t = $('#depthStatusTxt');
    if (t && txt) t.textContent = txt;
    const bar = $('#depthBar');
    if (bar) bar.hidden = (pct == null);
    const fill = $('#depthBarFill');
    if (fill && pct != null) fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
    const meta = $('#depthModeMeta');
    if (meta) meta.textContent = ({ idle: 'LAZY', loading: 'LOADING', running: 'RUNNING', ready: 'AI · READY', fallback: 'FALLBACK', off: 'LUMINANCE' }[phase]) || '';
  }

  function aiDepthAvailable() { return !!(window.StippleDepth && typeof window.StippleDepth.estimate === 'function'); }

  function requestAiDepth(entry) {
    if (!entry || !aiDepthAvailable()) return;
    if (state.imgAiDepth === false) {
      setDepthStatus('off', 'Fast offline depth · luminance + SDF dome + back shell', null);
      return;
    }
    if (entry.depth) {
      engine.setSourceDepth(entry.depth);
      applyNow();
      setDepthStatus('ready', 'AI depth ready · Depth Anything V2 · ' + entry.depth.ms + ' ms', null);
      return;
    }
    setDepthStatus('loading', 'Loading Depth Anything V2 · q8 ONNX (' + ((window.StippleDepth && window.StippleDepth.DTYPE) || 'q8') + ')…', 0);
    window.StippleDepth.estimate(entry.img, function (p) {
      if (currentImage !== entry) return;
      if (p.phase === 'loading') setDepthStatus('loading', 'Loading Depth Anything V2 weights · ' + p.pct + '%', p.pct);
      else if (p.phase === 'running') setDepthStatus('running', 'Running AI depth in-browser (WASM · CPU)…', null);
    }).then(function (res) {
      if (currentImage !== entry) return;   // a newer upload superseded this one
      entry.depth = res;
      entry.depthFailed = false;
      engine.setSourceDepth(res);
      applyNow();
      setDepthStatus('ready', 'AI depth ready · Depth Anything V2 · ' + res.ms + ' ms · depth ' + res.min.toFixed(2) + '–' + res.max.toFixed(2), null);
      toast('AI depth applied — Depth Anything V2 (' + res.ms + ' ms)');
    }).catch(function (err) {
      if (currentImage !== entry) return;
      entry.depthFailed = true;
      entry.depthError = String((err && err.message) || err);
      // the luminance + SDF dome + back-shell volume is already on screen — keep it
      setDepthStatus('fallback', 'AI depth unavailable — offline fallback: luminance + dome + back shell', null);
      console.warn('[STIPPLE] AI depth fallback:', entry.depthError);
      toast('AI depth unavailable — using luminance + dome + back shell', true);
    });
  }

  /* parse a generated / downloaded .glb buffer straight into the dot engine */
  async function loadModelBuffer(buffer, name) {
    const gltf = await new Promise(function (res, rej) {
      new THREE.GLTFLoader().parse(buffer, '', res, function () { rej(new Error('Could not parse that .glb mesh.')); });
    });
    const geoms = geomsFromObject(gltf.scene);
    if (!geoms.length) throw new Error('No mesh geometry found inside that model.');
    engine.setSourceRaw(geoms, name || 'ai-360.glb', {});
    customSource = { kind: '3d', name: name || 'ai-360.glb', ai3d: true };
    state.mode = 'surface';
    state.scatter = 0;
    state.colorMode = engine.source.raw.hasColor && state.direction !== 'alabaster' ? 'original' : 'ramp';
    clearActivePreset();
    applyNow(); syncControls();
    return { tris: engine.source.tris, name: engine.source.name };
  }

  function toggleFlow() {
    state.flow = !state.flow;
    syncControls(); scheduleApply();
  }

  /* ═══════════════════════════ file loading ═══════════════════════════ */
  function loadImageFile(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        const maxDim = 480;
        const k = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * k));
        const h = Math.max(1, Math.round(img.height * k));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        let id;
        try { id = ctx.getImageData(0, 0, w, h); } catch (e) { URL.revokeObjectURL(url); reject(new Error('Could not read image pixels.')); return; }
        URL.revokeObjectURL(url);
        resolve({ width: w, height: h, data: id.data, aspect: w / h });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Could not decode that image.')); };
      img.src = url;
    });
  }
  function geomsFromObject(root) {
    root.updateMatrixWorld(true);
    const geoms = [];
    root.traverse(function (o) {
      if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) {
        let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        geoms.push(g);
      }
    });
    return geoms;
  }

  async function handleFiles(files) {
    const file = files && files[0];
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    hideDropErr();
    setStatus('LOADING');
    try {
      if (['png', 'jpg', 'jpeg', 'webp'].indexOf(ext) !== -1) {
        const img = await loadImageFile(file);
        const entry = { img: img, file: file, name: file.name, depth: null, depthFailed: false };
        currentImage = entry;
        const bd = applyImageAutoUX(img);           // v1.3 smart auto-UX (cutout · POINT · no focal orb · volume ON)
        engine.setSourceImage(img, file.name);
        customSource = { kind: 'image', name: file.name };
        clearActivePreset();
        if (window.StippleAI3D) window.StippleAI3D.setImage(currentImage);
        if (imageMode !== 'ai3d') setImageMode('relief');
        applyNow(); syncControls();
        toast('Image loaded — auto ' + (bd.cutout === 'off' ? 'relief' : bd.cutout.toUpperCase() + ' BG cutout') + ' · POINT · back shell ON · AI depth loading…');
        if (imageMode !== 'ai3d') requestAiDepth(entry);
        else setDepthStatus('idle', 'AI depth loads when you open Local Relief', null);
      } else if (ext === 'glb' || ext === 'gltf' || ext === 'obj') {
        let geoms = [];
        if (ext === 'obj') {
          const text = await file.text();
          geoms = geomsFromObject(new THREE.OBJLoader().parse(text));
        } else {
          const data = ext === 'gltf' ? await file.text() : await file.arrayBuffer();
          const gltf = await new Promise(function (res, rej) {
            new THREE.GLTFLoader().parse(data, '', res, function (err) { rej(new Error('GLTF parse failed — try a .glb or embedded .gltf.')); });
          });
          geoms = geomsFromObject(gltf.scene);
        }
        if (!geoms.length) throw new Error('No mesh geometry found inside that file.');
        engine.setSourceRaw(geoms, file.name, {});
        customSource = { kind: '3d', name: file.name };
        state.mode = 'surface';
        state.scatter = 0;
        state.colorMode = engine.source.raw.hasColor && state.direction !== 'alabaster' ? 'original' : 'ramp';
        clearActivePreset();
        applyNow(); syncControls();
        toast('3D model loaded — ' + engine.source.tris.toLocaleString('en-US') + ' triangles sampled');
      } else {
        throw new Error('Unsupported file — use .glb .gltf .obj or .png .jpg .webp');
      }
    } catch (err) {
      console.warn('[STIPPLE] load error', err);
      showDropErr(err && err.message ? err.message : String(err));
      toast('Could not load that file', true);
      setStatus('READY');
    }
  }

  /* ═══════════════════════════ export ═════════════════════════════════ */
  function sourceSlug() {
    if (customSource) {
      const base = customSource.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
      return base || (customSource.kind === 'image' ? 'image' : 'model');
    }
    return state.sample || 'stipple';
  }
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    window.__stippleLastExport = { filename: filename, bytes: blob.size, at: Date.now() };
  }

  async function doExport(kind) {
    closeExportMenu();
    if (!engine.cloud || !engine.cloud.count) { toast('Nothing to export yet', true); return; }
    const slug = sourceSlug();
    try {
      setStatus('EXPORTING');
      if (kind === 'png') {
        const r = engine.exportPNG(state.pngScale, state.transparent);
        const fn = 'stipple-' + slug + '-' + r.width + 'x' + r.height + '.png';
        triggerDownload(r.blob, fn);
        $('#roLast').textContent = 'PNG ' + r.width + '×' + r.height + ' · ' + fmtBytes(r.bytes);
        toast('PNG saved — ' + fn + ' (' + fmtBytes(r.bytes) + ')');
      } else if (kind === 'ply') {
        const r = engine.exportPLY();
        const fn = 'stipple-' + slug + '-' + r.count + 'pts.ply';
        triggerDownload(r.blob, fn);
        $('#roLast').textContent = 'PLY ' + r.count.toLocaleString('en-US') + ' pts · ' + fmtBytes(r.bytes);
        toast('PLY point cloud saved — ' + fn + ' (' + fmtBytes(r.bytes) + ')');
      } else if (kind === 'glb') {
        $('#exportMeta').textContent = 'BUILDING…';
        const r = await engine.exportGLB();
        const glbNoun = GLB_NOUN[state.shape] || 'dots';
        const fn = 'stipple-' + slug + '-' + r.count + (state.shape === 'shard' ? 'shards' : 'dots') + '.glb';
        triggerDownload(r.blob, fn);
        if (r.capped) {
          $('#roLast').textContent = 'GLB ' + r.count.toLocaleString('en-US') + ' of ' + r.dots.toLocaleString('en-US') + ' ' + glbNoun + ' · capped';
          toast('GLB saved — ' + r.count.toLocaleString('en-US') + ' of ' + r.dots.toLocaleString('en-US') + ' ' + glbNoun + ' (auto-capped to ' + r.cap.toLocaleString('en-US') + ') · ' + fmtBytes(r.bytes));
        } else {
          $('#roLast').textContent = 'GLB ' + r.count.toLocaleString('en-US') + ' ' + glbNoun + ' · ' + fmtBytes(r.bytes);
          toast('GLB mesh saved — ' + fn + ' (' + fmtBytes(r.bytes) + ')');
        }
        $('#exportMeta').textContent = 'LOCAL';
      }
    } catch (err) {
      console.error('[STIPPLE] export failed', err);
      $('#exportMeta').textContent = 'LOCAL';
      toast('Export failed — ' + (err && err.message ? err.message : err), true);
    }
    setStatus('READY');
  }

  function closeExportMenu() {
    $('#exportMenu').hidden = true;
    $('#exportBtn').setAttribute('aria-expanded', 'false');
  }

  /* ═══════════════════════════ event wiring ═══════════════════════════ */
  function wire() {
    /* direction tabs */
    $$('.dir').forEach(function (b) {
      b.addEventListener('click', function () { applyDirection(b.getAttribute('data-dir-btn')); });
    });

    /* samples */
    $$('.sample').forEach(function (b) {
      b.addEventListener('click', function () {
        const id = b.getAttribute('data-sample');
        customSource = null;
        state.sample = id;
        engine.setSourceSample(id);
        clearActivePreset();
        applyNow(); syncControls(); drawThumbs();
      });
    });

    /* shape / mode / color / light / cut / scale segments */
    $('#shapeSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.shape = b.getAttribute('data-shape');
      clearActivePreset(); syncControls(); scheduleApply();
    });
    $('#modeSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      const m = b.getAttribute('data-mode');
      if (m === state.mode) return;
      state.mode = m;
      clearActivePreset(); syncControls(); applyNow();
    });
    $('#colorSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.colorMode = b.getAttribute('data-color');
      clearActivePreset(); syncControls(); scheduleApply();
    });
    $('#lightSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.light = b.getAttribute('data-light');
      clearActivePreset(); syncControls(); scheduleApply();
    });
    $('#cutSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.imgCutout = b.getAttribute('data-cut');
      clearActivePreset(); syncControls(); applyNow();
    });

    /* v1.2 — image → 3D mode tabs (Local 2.5D Relief ↔ AI 3D 360° API) */
    $('#imgModeSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      const m = b.getAttribute('data-imgmode');
      if (m !== imageMode) setImageMode(m);
    });

    /* v1.3 — AI depth + volume shell toggles */
    $('#aiDepthTgl').addEventListener('change', function (e) {
      state.imgAiDepth = e.target.checked;
      clearActivePreset();
      if (state.imgAiDepth) {
        if (currentImage) requestAiDepth(currentImage);
        else setDepthStatus('idle', 'AI depth loads on image upload · 0 network until then', null);
      } else {
        engine.setSourceDepth(null);   // cached depth map stays on currentImage
        applyNow();
        setDepthStatus('off', 'Fast offline depth · luminance + SDF dome + back shell', null);
      }
    });
    $('#volShellTgl').addEventListener('change', function (e) {
      state.imgVolume = e.target.checked;
      clearActivePreset();
      syncControls();
      applyNow();
    });

    /* v1.2 — Flow Motion controls */
    $('#flowTgl').addEventListener('change', function (e) {
      state.flow = e.target.checked;
      syncControls(); scheduleApply();
    });
    $('#breathTgl').addEventListener('change', function (e) {
      state.flowBreath = e.target.checked;
      scheduleApply();
    });
    $('#flowSpeed').addEventListener('input', function (e) {
      state.flowSpeed = parseInt(e.target.value, 10) / 100;
      $('#flowSpeedVal').textContent = state.flowSpeed.toFixed(2);
      $('#flowMeta').textContent = (state.flow ? 'ON' : 'OFF') + ' · ' + state.flowSpeed.toFixed(2);
      $('#hudFlow').textContent = state.flow ? state.flowSpeed.toFixed(2) : 'OFF';
      scheduleApply();
    });
    $('#flowAmp').addEventListener('input', function (e) {
      state.flowAmp = parseInt(e.target.value, 10) / 100;
      $('#flowAmpVal').textContent = state.flowAmp.toFixed(2);
      scheduleApply();
    });
    $('#flowFreq').addEventListener('input', function (e) {
      state.flowFreq = parseInt(e.target.value, 10) / 100;
      $('#flowFreqVal').textContent = state.flowFreq.toFixed(2);
      scheduleApply();
    });
    /* v1.2.1 — gravity wells (uniform only) + organic clumping (re-samples the form) */
    $('#wellAmt').addEventListener('input', function (e) {
      state.wellAmt = parseInt(e.target.value, 10) / 100;
      $('#wellAmtVal').textContent = state.wellAmt.toFixed(2);
      scheduleApply();
    });
    $('#clumpAmt').addEventListener('input', function (e) {
      state.clump = parseInt(e.target.value, 10) / 100;
      $('#clumpVal').textContent = state.clump.toFixed(2);
      clearActivePreset();
      debounceApply(120);
    });
    $('#cursorSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.cursorField = b.getAttribute('data-cursor');
      setSeg('#cursorSeg', 'cursor', state.cursorField);
      scheduleApply();
    });
    $('#flowBtn').addEventListener('click', toggleFlow);
    $('#flowBtnM').addEventListener('click', toggleFlow);
    $('#pngScaleSeg').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.pngScale = parseInt(b.getAttribute('data-scale'), 10) || 2;
      syncControls();
    });

    /* material chips */
    $('#matChips').addEventListener('click', function (e) {
      const b = e.target.closest('button'); if (!b) return;
      state.material = b.getAttribute('data-mat');
      clearActivePreset(); syncControls(); scheduleApply();
    });

    /* sliders */
    $('#density').addEventListener('input', function (e) {
      state.density = parseInt(e.target.value, 10);
      $('#densityVal').textContent = state.density;
      clearActivePreset();
      debounceApply(80);
    });
    $('#size').addEventListener('input', function (e) {
      state.size = parseInt(e.target.value, 10) / 100;
      $('#sizeVal').textContent = state.size.toFixed(2) + '×';
      clearActivePreset(); scheduleApply();
    });
    $('#scatter').addEventListener('input', function (e) {
      state.scatter = parseInt(e.target.value, 10) / 100;
      $('#scatterVal').textContent = state.scatter.toFixed(2);
      clearActivePreset(); scheduleApply();
    });
    $('#drift').addEventListener('input', function (e) {
      state.drift = parseInt(e.target.value, 10) / 100;
      $('#driftVal').textContent = state.drift.toFixed(2);
      clearActivePreset(); scheduleApply();
    });
    $('#imgDepth').addEventListener('input', function (e) {
      state.imgDepth = parseInt(e.target.value, 10) / 100;
      $('#imgDepthVal').textContent = state.imgDepth.toFixed(2);
      clearActivePreset(); debounceApply(70);
    });
    $('#keyL').addEventListener('input', function (e) {
      state.key = parseInt(e.target.value, 10) / 100;
      $('#keyVal').textContent = state.key.toFixed(2) + '×';
      clearActivePreset(); scheduleApply();
    });
    $('#rimL').addEventListener('input', function (e) {
      state.rim = parseInt(e.target.value, 10) / 100;
      $('#rimVal').textContent = state.rim.toFixed(2) + '×';
      clearActivePreset(); scheduleApply();
    });
    $('#ambL').addEventListener('input', function (e) {
      state.ambient = parseInt(e.target.value, 10) / 100;
      $('#ambVal').textContent = state.ambient.toFixed(2) + '×';
      clearActivePreset(); scheduleApply();
    });
    $('#bgColor').addEventListener('input', function (e) {
      state.bg = e.target.value;
      $('#bgHex').textContent = state.bg.toUpperCase();
      clearActivePreset(); syncControlsLightOnly(); scheduleApply();
    });
    function syncControlsLightOnly() {
      $('#bgColor').value = state.bg;
      $('#bgHex').textContent = state.bg.toUpperCase();
    }
    $('#transTgl').addEventListener('change', function (e) {
      state.transparent = e.target.checked;
      clearActivePreset(); scheduleApply();
    });
    $('#backdropTgl').addEventListener('change', function (e) {
      state.backdrop = e.target.checked;
      clearActivePreset(); scheduleApply();
    });
    $('#focalTgl').addEventListener('change', function (e) {
      state.focal = e.target.checked;
      clearActivePreset(); scheduleApply();
    });
    $('#bloomTgl').addEventListener('change', function (e) {
      state.bloom.on = e.target.checked;
      clearActivePreset(); syncControls(); scheduleApply();
    });
    $('#bloomStrength').addEventListener('input', function (e) {
      state.bloom.strength = parseInt(e.target.value, 10) / 100;
      $('#bStrengthVal').textContent = state.bloom.strength.toFixed(2);
      $('#bloomMeta').textContent = (state.bloom.on ? 'ON' : 'OFF') + ' · ' + state.bloom.strength.toFixed(2);
      clearActivePreset(); scheduleApply();
    });
    $('#bloomThreshold').addEventListener('input', function (e) {
      state.bloom.threshold = parseInt(e.target.value, 10) / 100;
      $('#bThresholdVal').textContent = state.bloom.threshold.toFixed(2);
      clearActivePreset(); scheduleApply();
    });
    $('#bloomRadius').addEventListener('input', function (e) {
      state.bloom.radius = parseInt(e.target.value, 10) / 100;
      $('#bRadiusVal').textContent = state.bloom.radius.toFixed(2);
      clearActivePreset(); scheduleApply();
    });

    /* view buttons */
    $('#resetBtn').addEventListener('click', function () { engine.resetView(); toast('Camera reset'); });
    $('#autoBtn').addEventListener('click', function () {
      state.autoRotate = !state.autoRotate;
      syncControls(); scheduleApply();
    });
    $('#resetBtnM').addEventListener('click', function () { engine.resetView(); toast('Camera reset'); });
    $('#autoBtnM').addEventListener('click', function () {
      state.autoRotate = !state.autoRotate;
      syncControls(); scheduleApply();
    });
    $('#gl').addEventListener('dblclick', function () { engine.resetView(); });

    /* export menu + export buttons */
    $('#exportBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      const menu = $('#exportMenu');
      const open = menu.hidden;
      menu.hidden = !open;
      $('#exportBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.export-wrap')) closeExportMenu();
    });
    $$('[data-export]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        doExport(b.getAttribute('data-export'));
      });
    });

    /* file input + drag & drop */
    $('#fileInput').addEventListener('change', function (e) {
      handleFiles(e.target.files);
      e.target.value = '';
    });
    function hasFiles(e) {
      return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') !== -1;
    }
    let dragDepth = 0;
    window.addEventListener('dragenter', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth++;
      $('#dropOverlay').hidden = false;
      $('#drop').classList.add('is-drag');
    });
    window.addEventListener('dragover', function (e) { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('dragleave', function (e) {
      if (!hasFiles(e)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) { $('#dropOverlay').hidden = true; $('#drop').classList.remove('is-drag'); }
    });
    window.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = 0;
      $('#dropOverlay').hidden = true;
      $('#drop').classList.remove('is-drag');
      handleFiles(e.dataTransfer.files);
    });

    /* keyboard */
    window.addEventListener('keydown', function (e) {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') { closeExportMenu(); return; }
      if (e.key === 'r' || e.key === 'R') { engine.resetView(); return; }
      if (e.key === 'm' || e.key === 'M') { toggleFlow(); return; }
      if (e.key === ' ') { e.preventDefault(); state.autoRotate = !state.autoRotate; syncControls(); scheduleApply(); return; }
      if (e.key === '1') applyDirection('obsidian');
      if (e.key === '2') applyDirection('alabaster');
      if (e.key === '3') applyDirection('twilight');
    });
  }

  /* ═══════════════════════════ boot ═══════════════════════════════════ */
  function boot() {
    drawPalettes();
    drawPresets();
    wire();
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { state.autoRotate = false; state.flow = false; }
    engine.setSourceSample(state.sample);
    applyNow();
    syncControls();
    markActivePreset();
    drawThumbs();
    setImageMode('relief');
    if (window.StippleAI3D) {
      window.StippleAI3D.init({
        onModel: async function (buffer, name) {
          const r = await loadModelBuffer(buffer, name);
          toast('360° model loaded — ' + r.tris.toLocaleString('en-US') + ' triangles sampled');
          return r;
        },
        toast: toast,
        setStatus: setStatus
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
