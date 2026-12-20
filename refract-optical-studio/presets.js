/* ══════════════════════════════════════════════════════════════════════════
   REFRACT — Presets, layers & control schema (presets.js)
   ══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  var PLATES = [
    { id: 'fluted',   file: 'assets/plates/02-fluted-block.webp',    name: 'Fluted Block',    meta: '2560 × 1440' },
    { id: 'prism',    file: 'assets/plates/01-prism-block.webp',     name: 'Prism Block',     meta: '2560 × 1440' },
    { id: 'wave',     file: 'assets/plates/03-violet-wave.webp',     name: 'Violet Wave',     meta: '2560 × 1440' },
    { id: 'obsidian', file: 'assets/plates/04-obsidian-sphere.webp', name: 'Obsidian Sphere', meta: '2560 × 1440' }
  ];

  var DEFAULT_PARAMS = {
    fluteOn: 0, fluteRibs: 24, fluteAngle: 0, fluteDepth: 50, fluteEdge: 40,
    liquidOn: 0, liquidAmp: 45, liquidScale: 6.0, liquidChroma: 30, liquidDrift: 55,
    prismOn: 0, prismDisp: 50, prismLens: 20, prismGloss: 45,
    frostOn: 0, frostBlur: 18, frostGrain: 20, frostVignette: 25,
    temp: 0, contrast: 100, sat: 100
  };

  var LAYERS = [
    {
      id: 'flute', index: '01', name: 'Fluted Glass', sub: 'Ribbed sine-lens array', toggle: 'fluteOn',
      params: [
        { key: 'fluteRibs',  label: 'Ribs',       min: 4,  max: 64,  step: 1 },
        { key: 'fluteAngle', label: 'Angle',      min: 0,  max: 180, step: 1, unit: '°' },
        { key: 'fluteDepth', label: 'Depth',      min: 0,  max: 100, step: 1 },
        { key: 'fluteEdge',  label: 'Edge light', min: 0,  max: 100, step: 1 }
      ]
    },
    {
      id: 'liquid', index: '02', name: 'Liquid Distortion', sub: 'Pointer ripples · chroma', toggle: 'liquidOn',
      params: [
        { key: 'liquidAmp',    label: 'Amplitude', min: 0, max: 100, step: 1 },
        { key: 'liquidScale',  label: 'Ripple scale', min: 1, max: 12, step: 0.1 },
        { key: 'liquidChroma', label: 'Chroma',    min: 0,  max: 100, step: 1 },
        { key: 'liquidDrift',  label: 'Idle drift', min: 0, max: 100, step: 1 }
      ]
    },
    {
      id: 'prism', index: '03', name: 'Prism / Dispersion', sub: 'Spectral split · lens · gloss', toggle: 'prismOn',
      params: [
        { key: 'prismDisp',  label: 'Dispersion', min: 0, max: 100, step: 1 },
        { key: 'prismLens',  label: 'Lens',       min: 0, max: 100, step: 1 },
        { key: 'prismGloss', label: 'Gloss',      min: 0, max: 100, step: 1 }
      ]
    },
    {
      id: 'frost', index: '04', name: 'Frost & Grain', sub: 'Blur · film grain · vignette', toggle: 'frostOn',
      params: [
        { key: 'frostBlur',     label: 'Frost blur', min: 0, max: 100, step: 1 },
        { key: 'frostGrain',    label: 'Film grain', min: 0, max: 100, step: 1 },
        { key: 'frostVignette', label: 'Vignette',   min: 0, max: 100, step: 1 }
      ]
    }
  ];

  var GRADE = [
    { key: 'temp',     label: 'Temperature', min: -100, max: 100, step: 1 },
    { key: 'contrast', label: 'Contrast',    min: 60,   max: 160, step: 1 },
    { key: 'sat',      label: 'Saturation',  min: 0,    max: 180, step: 1 }
  ];

  var DEFAULT_TYPE = {
    text: 'GLASS\nIN MOTION',
    caption: 'OPTICAL TYPE STUDY — 01',
    font: 'sans',        /* 'sans' | 'mono' */
    weight: 300,         /* 300 | 400 | 500 (sans only) */
    size: 150,           /* px at 1280×720 design space */
    tracking: -2,        /* 1/100 em */
    leading: 94,         /* % of size */
    align: 'left',
    bg: '#0B0B0C',       /* or 'transparent' */
    color: '#EDEDEB',
    marks: true
  };

  function p(o) {
    var out = {};
    for (var k in DEFAULT_PARAMS) out[k] = DEFAULT_PARAMS[k];
    for (var j in o) out[j] = o[j];
    return out;
  }

  var PRESETS = [
    {
      id: 'reed-monograph', name: 'Reed Monograph', note: 'Tall vertical reeds over a warm studio plate',
      source: { mode: 'plate', plate: 'fluted' },
      params: p({ fluteOn: 1, fluteRibs: 22, fluteAngle: 0, fluteDepth: 50, fluteEdge: 28,
                  frostOn: 1, frostBlur: 8, frostGrain: 18, frostVignette: 24,
                  temp: 6, contrast: 103, sat: 102 })
    },
    {
      id: 'obsidian-liquid', name: 'Obsidian Liquid', note: 'Dark liquid swell with chromatic ripples',
      source: { mode: 'plate', plate: 'obsidian' },
      params: p({ liquidOn: 1, liquidAmp: 62, liquidScale: 5.4, liquidChroma: 38, liquidDrift: 62,
                  prismOn: 1, prismDisp: 16, prismLens: 0, prismGloss: 34,
                  frostOn: 1, frostBlur: 0, frostGrain: 26, frostVignette: 46,
                  temp: 4, contrast: 110, sat: 104 })
    },
    {
      id: 'prism-studio', name: 'Prism Studio', note: 'Spectral dispersion + spherical lens sheet',
      source: { mode: 'plate', plate: 'prism' },
      params: p({ prismOn: 1, prismDisp: 62, prismLens: 24, prismGloss: 52,
                  liquidOn: 1, liquidAmp: 16, liquidScale: 4.2, liquidChroma: 20, liquidDrift: 35,
                  frostOn: 1, frostBlur: 0, frostGrain: 10, frostVignette: 12,
                  temp: 0, contrast: 104, sat: 108 })
    },
    {
      id: 'warm-amber', name: 'Warm Amber', note: 'Amber grade, fine reeds and a slow surface drift',
      source: { mode: 'plate', plate: 'fluted' },
      params: p({ fluteOn: 1, fluteRibs: 30, fluteAngle: 0, fluteDepth: 38, fluteEdge: 28,
                  liquidOn: 1, liquidAmp: 18, liquidScale: 5.0, liquidChroma: 12, liquidDrift: 30,
                  frostOn: 1, frostBlur: 10, frostGrain: 26, frostVignette: 30,
                  temp: 55, contrast: 106, sat: 112 })
    },
    {
      id: 'acid-editorial', name: 'Acid Editorial', note: 'Liquid + prism + diagonal reeds, saturated',
      source: { mode: 'plate', plate: 'wave' },
      params: p({ fluteOn: 1, fluteRibs: 16, fluteAngle: 62, fluteDepth: 26, fluteEdge: 16,
                  liquidOn: 1, liquidAmp: 42, liquidScale: 7.0, liquidChroma: 58, liquidDrift: 58,
                  prismOn: 1, prismDisp: 80, prismLens: 20, prismGloss: 42,
                  frostOn: 1, frostBlur: 0, frostGrain: 14, frostVignette: 22,
                  temp: -12, contrast: 120, sat: 150 })
    },
    {
      id: 'frosted-cover', name: 'Frosted Cover', note: 'Soft frosted glass cover with quiet grain',
      source: { mode: 'plate', plate: 'fluted' },
      params: p({ frostOn: 1, frostBlur: 74, frostGrain: 12, frostVignette: 20,
                  liquidOn: 1, liquidAmp: 10, liquidScale: 4.0, liquidChroma: 0, liquidDrift: 30,
                  prismOn: 1, prismDisp: 10, prismLens: 0, prismGloss: 22,
                  temp: 6, contrast: 102, sat: 98 })
    },
    {
      id: 'cobalt-lens', name: 'Cobalt Lens', note: 'Deep cobalt barrel lens with rim gloss',
      source: { mode: 'plate', plate: 'obsidian' },
      params: p({ prismOn: 1, prismDisp: 46, prismLens: 56, prismGloss: 58,
                  liquidOn: 1, liquidAmp: 12, liquidScale: 5.0, liquidChroma: 14, liquidDrift: 28,
                  frostOn: 1, frostBlur: 0, frostGrain: 14, frostVignette: 26,
                  temp: -50, contrast: 114, sat: 116 })
    },
    {
      id: 'kinetic-type', name: 'Kinetic Type', note: 'Type plate bent through liquid, reeds and prism',
      source: { mode: 'type', type: {
        text: 'FORM\nIN MOTION', caption: 'KINETIC TYPE — SERIES 01',
        font: 'sans', weight: 300, size: 150, tracking: -3, leading: 92, align: 'left',
        bg: '#E9E4D9', color: '#0E0E0D', marks: true
      } },
      params: p({ fluteOn: 1, fluteRibs: 12, fluteAngle: 118, fluteDepth: 26, fluteEdge: 15,
                  liquidOn: 1, liquidAmp: 36, liquidScale: 6.0, liquidChroma: 30, liquidDrift: 55,
                  prismOn: 1, prismDisp: 24, prismLens: 10, prismGloss: 26,
                  frostOn: 1, frostBlur: 0, frostGrain: 16, frostVignette: 18,
                  temp: -4, contrast: 106, sat: 106 })
    },
    {
      id: 'cinema-grain', name: 'Cinema Grain', note: 'Heavy 35 mm grain, vignette and deep contrast',
      source: { mode: 'plate', plate: 'obsidian' },
      params: p({ frostOn: 1, frostBlur: 6, frostGrain: 86, frostVignette: 58,
                  liquidOn: 1, liquidAmp: 14, liquidScale: 4.4, liquidChroma: 10, liquidDrift: 30,
                  prismOn: 1, prismDisp: 14, prismLens: 10, prismGloss: 18,
                  temp: 22, contrast: 118, sat: 88 })
    },
    {
      id: 'archival-glass', name: 'Archival Glass', note: 'Broad archival reeds, faded tone, soft frost',
      source: { mode: 'plate', plate: 'fluted' },
      params: p({ fluteOn: 1, fluteRibs: 12, fluteAngle: 0, fluteDepth: 32, fluteEdge: 16,
                  liquidOn: 1, liquidAmp: 10, liquidScale: 3.6, liquidChroma: 8, liquidDrift: 26,
                  frostOn: 1, frostBlur: 26, frostGrain: 44, frostVignette: 38,
                  temp: 34, contrast: 100, sat: 78 })
    },
    {
      id: 'horizon-wave', name: 'Horizon Wave', note: 'Broad horizontal swells with fine water lines',
      source: { mode: 'plate', plate: 'wave' },
      params: p({ liquidOn: 1, liquidAmp: 56, liquidScale: 3.6, liquidChroma: 18, liquidDrift: 82,
                  fluteOn: 1, fluteRibs: 30, fluteAngle: 90, fluteDepth: 20, fluteEdge: 12,
                  frostOn: 1, frostBlur: 0, frostGrain: 10, frostVignette: 16,
                  temp: 0, contrast: 108, sat: 112 })
    },
    {
      id: 'clean-raw', name: 'Clean Raw', note: 'Almost untouched plate — your blank slate',
      source: { mode: 'plate', plate: 'prism' },
      params: p({ frostOn: 1, frostBlur: 4, frostGrain: 8, frostVignette: 6 })
    }
  ];

  global.REFRACT_DATA = {
    VERSION: 1,
    PLATES: PLATES,
    DEFAULT_PARAMS: DEFAULT_PARAMS,
    LAYERS: LAYERS,
    GRADE: GRADE,
    DEFAULT_TYPE: DEFAULT_TYPE,
    PRESETS: PRESETS,
    paramKeys: Object.keys(DEFAULT_PARAMS)
  };
})(window);
