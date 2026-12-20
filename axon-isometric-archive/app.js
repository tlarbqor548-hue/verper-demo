/* ==========================================================================
   AXON — app.js
   Scroll phases · view modes · archive index · drawing sheets ·
   hyper-metric SVG overlay · inquiry drawer · static fallback · QA hooks
   ========================================================================== */
(function () {
  'use strict';

  var AX = window.AXON;
  var SPEC = AX.SPEC;
  var NS = 'http://www.w3.org/2000/svg';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  var fmtM = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1); };
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var docEl = document.documentElement;
  var body = document.body;
  var isFallback = /[?&]fallback=1\b/.test(location.search);
  var engine = null;
  var fallbackProj = null;
  var W = window.innerWidth, H = window.innerHeight;
  var lastTime = performance.now();
  var frames = 0;

  /* ------------------------------------------------------------------ DOM refs */
  var hero = $('#hero'), strataSec = $('#strata'), archiveSec = $('#archive'), colophon = $('#colophon');
  var canvas = $('#stage-canvas');
  var hyper = $('#hyper');
  var wordmark = $('#wordmark'), wordmarkDims = $('#wordmark-dims');
  var strataList = $('#strata-list'), strataFill = $('#strata-fill'), strataPct = $('#strata-pct');
  var archiveList = $('#archive-list'), sheet = $('#sheet'), sheetBody = $('#sheet-body'), sheetCode = $('#sheet-code'), sheetNo = $('#sheet-no');
  var sheetClose = $('#sheet-close');
  var drawer = $('#drawer'), backdrop = $('#drawer-backdrop'), form = $('#inquiry-form'), toast = $('#toast'), toastText = $('#toast-text');
  var modeButtons = $$('.mode-btn');
  var topbar = $('.topbar');

  /* ------------------------------------------------------------------ state */
  var state = {
    phase: 'hero', mode: 'solid', p: 0, explode: 0, activeLayer: 0,
    selected: null, hovered: null, fallback: false,
    ptrX: W / 2, ptrY: H / 2, ptrInside: false, dragged: false
  };
  var MODES = {
    solid: { label: 'SOLID', desc: 'MATTE CONCRETE · GRAPHITE · COBALT' },
    wire: { label: 'WIRE', desc: 'PRECISION CAD WIREFRAME · COBALT HAIRLINE' },
    xray: { label: 'X-RAY', desc: 'CYANOTYPE STRUCTURE · TRANSLUCENT SHELLS' },
    explode: { label: 'EXPLODE', desc: 'VERTICAL STRATA · 8.8 M SEPARATION' }
  };

  /* ------------------------------------------------------------------ engine / fallback init */
  function webglAvailable() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  if (!isFallback && window.THREE && AX && webglAvailable()) {
    try {
      engine = new AX.AxonEngine(canvas);
    } catch (err) {
      engine = null;
      isFallback = true;
    }
  } else {
    isFallback = true;
  }
  state.fallback = !!isFallback;

  if (isFallback) {
    body.classList.add('is-fallback');
    modeButtons.forEach(function (b) { b.disabled = true; });
    // fallback projector fits the diorama into the viewport
    buildFallback();
  }

  function fallbackProjectorFor(w, h) {
    var aspect = w / h;
    var viewSize;
    var fx, fy;
    if (w <= 720) { viewSize = Math.max(21, 19.5 / aspect); fx = 0.5; fy = 0.42; }
    else { viewSize = Math.max(21.5, 19.5 / aspect); fx = 0.585; fy = 0.49; }
    return AX.makeProjector({ w: w, h: h, viewSize: viewSize, fx: fx, fy: fy, tx: 0.6, ty: 5.4, tz: 0.2, az: AX.ISO_AZ, el: AX.ISO_EL });
  }
  function buildFallback() {
    fallbackProj = fallbackProjectorFor(W, H);
    $('#fallback-svg').innerHTML = AX.buildFallbackSVG(fallbackProj);
  }

  /* ==================================================================
     HYPER-METRIC SVG OVERLAY
     ================================================================== */
  var hv = { hero: null, strata: null, archive: null, cursor: null, guides: null };
  var dims = [];
  var tags = [];
  var layerTags = [];
  var archiveUI = null;
  var cursorUI = null;
  var guideLines = [];

  function sv(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function sline(parent, cls, x1, y1, x2, y2) {
    return sv('line', { 'class': cls, x1: x1 || 0, y1: y1 || 0, x2: x2 || 0, y2: y2 || 0 }, parent);
  }
  function stext(parent, cls, str) {
    var t = sv('text', { 'class': cls || '' }, parent);
    t.textContent = str || '';
    return t;
  }

  function buildOverlay() {
    hyper.innerHTML = '';
    // --- hero group: dims, tags, section cut, scale bar
    var gHero = sv('g', { 'class': 'hm-group hm-hero' }, hyper);
    hv.hero = gHero;

    // dimensions
    dims = [
      makeDim(gHero, { a: [10.7, 0, -6.0], b: [10.7, 15.55, -6.0], off: 54, prefix: 'H ', suffix: ' M', hideSm: false, id: 'tower-h' }),
      makeDim(gHero, { a: [1.6, 4.25, 2.7], b: [10.0, 4.25, 2.7], off: -34, prefix: 'SPAN ', suffix: ' M', hideSm: true, id: 'hall-span' }),
      makeDim(gHero, { a: [13.5, 0, 11.5], b: [13.5, 0, -11.5], off: 46, prefix: 'SITE ', suffix: ' M', hideSm: true, id: 'site-depth' })
    ];

    // building tags with leader lines
    var gTags = sv('g', { 'class': 'hm-tags' }, gHero);
    var HERO_TAGS = { 0: { dir: [70, 10], tail: 190 }, 1: { dir: [-42, -56], tail: 78 }, 3: { dir: [-34, -52], tail: 78 }, 5: { dir: [-40, -40], tail: 78 } };
    tags = [];
    SPEC.monoliths.forEach(function (m, i) {
      var ht = HERO_TAGS[i];
      if (!ht) return;
      var g = sv('g', { 'class': 'hm-tag' + (i === 1 || i === 3 ? ' m-hide' : '') }, gTags);
      var poly = sv('polyline', { 'class': 'ln-acc', 'fill': 'none' }, g);
      var dot = sv('rect', { 'class': 'fill-acc', width: 4, height: 4 }, g);
      var t1 = sv('text', { 'class': 'hm-title' }, g);
      var tsId = sv('tspan', { 'class': 'hm-acc' }, t1); tsId.textContent = m.id + ' ';
      var tsName = sv('tspan', {}, t1); tsName.textContent = m.name;
      var t2 = sv('text', { 'class': 'hm-sub hm-num' }, g);
      t2.textContent = 'EL ' + m.el + ' M · ' + m.coords;
      tags.push({ m: m, g: g, poly: poly, dot: dot, t1: t1, t2: t2, dir: ht.dir, tail: ht.tail });
    });

    // section cut marker A—A'
    var gSec = sv('g', { 'class': 'hm-sec' }, gHero);
    var secLine = sline(gSec, 'ln-acc-dash');
    var secTop = sv('rect', { 'class': 'fill-acc', width: 18, height: 18 }, gSec);
    var secTopT = stext(gSec, 'hm-acc hm-title', 'A');
    var secBot = sv('rect', { 'class': 'fill-bg stroke-acc', width: 18, height: 18 }, gSec);
    secBot.setAttribute('stroke', 'var(--accent)'); secBot.setAttribute('stroke-width', '1');
    var secBotT = stext(gSec, 'hm-acc hm-title', "A′");
    var secLbl = stext(gSec, 'hm-sub', 'SECTION A—A′');
    hv.sec = { g: gSec, line: secLine, top: secTop, topT: secTopT, bot: secBot, botT: secBotT, lbl: secLbl };

    // scale bar
    var gScale = sv('g', { 'class': 'hm-scale' }, gHero);
    hv.scale = { g: gScale, bars: [], ticks: [], labels: [], title: stext(gScale, 'hm-sub', 'SCALE 1:250 — FIXED') };

    // --- strata layer tags
    var gStrata = sv('g', { 'class': 'hm-group hm-strata m-hide' }, hyper);
    hv.strata = gStrata;
    layerTags = SPEC.strata.map(function (s, i) {
      var g = sv('g', {}, gStrata);
      var line = sline(g, 'ln-acc', 0, 0, 0, 0);
      var dot = sv('rect', { 'class': 'fill-acc', width: 4, height: 4 }, g);
      var name = sv('text', { 'class': 'hm-layer-name' }, g); name.textContent = s.name;
      var badge = sv('rect', { width: 22, height: 16 }, g);
      var t1 = sv('text', { 'class': 'hm-badge-txt-off', 'text-anchor': 'middle' }, g); t1.textContent = s.id;
      return { s: s, g: g, line: line, dot: dot, badge: badge, t1: t1, name: name, i: i };
    });

    // --- archive focus brackets + leader
    var gArch = sv('g', { 'class': 'hm-group hm-archive' }, hyper);
    hv.archive = gArch;
    var br = [];
    for (var k = 0; k < 4; k++) br.push(sv('path', { 'class': 'ln-acc', 'fill': 'none', 'stroke-width': '1.4' }, gArch));
    var aPoly = sv('polyline', { 'class': 'ln-acc', 'fill': 'none' }, gArch);
    var aDot = sv('rect', { 'class': 'fill-acc', width: 4, height: 4 }, gArch);
    var aT1 = sv('text', { 'class': 'hm-title' }, gArch);
    var aT2 = sv('text', { 'class': 'hm-sub hm-num' }, gArch);
    archiveUI = { g: gArch, brackets: br, poly: aPoly, dot: aDot, t1: aT1, t2: aT2 };

    // --- explode guides
    var gGuides = sv('g', { 'class': 'hm-group' }, hyper);
    hv.guides = gGuides;
    guideLines = [[-13.5, -11.5], [13.5, -11.5], [13.5, 11.5], [-13.5, 11.5]].map(function (c) {
      return sline(gGuides, 'ln-acc-dash', 0, 0, 0, 0);
    });

    // --- cursor crosshair + ruler ticks
    var gCur = sv('g', { 'class': 'hm-group hm-cursor' }, hyper);
    var cV = sline(gCur, 'ln-acc', 0, 0, 0, 0); cV.setAttribute('stroke-opacity', '.45');
    var cH = sline(gCur, 'ln-acc', 0, 0, 0, 0); cH.setAttribute('stroke-opacity', '.45');
    var cDot = sv('rect', { 'class': 'fill-acc', width: 5, height: 5 }, gCur);
    var tickG = sv('g', {}, gCur);
    var vTicks = [], hTicks = [];
    for (var t = -26; t <= 26; t++) {
      if (t === 0) continue;
      vTicks.push(sline(tickG, 'ln-acc', 0, 0, 0, 0));
      hTicks.push(sline(tickG, 'ln-acc', 0, 0, 0, 0));
    }
    vTicks.forEach(function (l) { l.setAttribute('stroke-opacity', '.38'); });
    hTicks.forEach(function (l) { l.setAttribute('stroke-opacity', '.38'); });
    cursorUI = { g: gCur, v: cV, h: cH, dot: cDot, vTicks: vTicks, hTicks: hTicks };
    hv.cursor = gCur;

    resizeOverlay();
  }

  function makeDim(parent, cfg) {
    var g = sv('g', { 'class': 'hm-dim' + (cfg.hideSm ? ' m-hide' : '') }, parent);
    var main = sline(g, 'ln');
    var e1 = sline(g, 'ln-faint');
    var e2 = sline(g, 'ln-faint');
    var t1 = sline(g, 'ln', 0, 0, 0, 0);
    var t2 = sline(g, 'ln', 0, 0, 0, 0);
    var label = stext(g, 'hm-num', '');
    return { cfg: cfg, g: g, main: main, e1: e1, e2: e2, t1: t1, t2: t2, label: label };
  }

  function resizeOverlay() {
    W = window.innerWidth; H = window.innerHeight;
    hyper.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    buildWordmarkDims();
  }

  /* ----- shared projection access ----- */
  function currentProj() {
    if (engine && engine._proj) return engine._proj;
    return fallbackProj;
  }

  /* ----- overlay per-frame update ----- */
  function updateOverlay() {
    var proj = currentProj();
    if (!proj) return;
    var phase = state.phase;
    var showHero = phase === 'hero';
    hv.hero.style.display = showHero ? '' : 'none';
    hv.strata.style.display = phase === 'strata' ? '' : 'none';
    hv.archive.style.display = phase === 'archive' ? '' : 'none';
    // guides: when exploded (hero explode mode or strata)
    var e = engine ? engine.explode : 0;
    var showGuides = e > 0.03 && (phase === 'hero' || phase === 'strata');
    hv.guides.style.display = showGuides ? '' : 'none';
    if (showGuides) {
      var yTop = 4 * AX.LAYER_GAP * e;
      guideLines.forEach(function (l, i) {
        var c = [[-13.5, -11.5], [13.5, -11.5], [13.5, 11.5], [-13.5, 11.5]][i];
        var A = proj.project(c[0], 0.02, c[1]), B = proj.project(c[0], yTop, c[1]);
        l.setAttribute('x1', A.x.toFixed(1)); l.setAttribute('y1', A.y.toFixed(1));
        l.setAttribute('x2', B.x.toFixed(1)); l.setAttribute('y2', B.y.toFixed(1));
        l.setAttribute('stroke-opacity', (0.25 + 0.55 * e).toFixed(2));
      });
    }
    var ppu = proj.pxPerUnit;

    if (showHero) {
      // dimensions
      dims.forEach(function (d) { updateDim(d, proj); });
      // tags
      tags.forEach(function (tg) {
        var p = proj.project(tg.m.anchor[0], tg.m.anchor[1], tg.m.anchor[2]);
        var ex = p.x + tg.dir[0], ey = p.y + tg.dir[1];
        var hx = ex + (tg.dir[0] >= 0 ? tg.tail : -tg.tail);
        tg.poly.setAttribute('points', p.x.toFixed(1) + ',' + p.y.toFixed(1) + ' ' + ex.toFixed(1) + ',' + ey.toFixed(1) + ' ' + hx.toFixed(1) + ',' + ey.toFixed(1));
        tg.dot.setAttribute('x', (p.x - 2).toFixed(1)); tg.dot.setAttribute('y', (p.y - 2).toFixed(1));
        var tx = hx + (tg.dir[0] >= 0 ? 6 : -6);
        tg.t1.setAttribute('x', tx.toFixed(1)); tg.t1.setAttribute('y', (ey - 1).toFixed(1));
        tg.t1.setAttribute('text-anchor', tg.dir[0] >= 0 ? 'start' : 'end');
        tg.t2.setAttribute('x', tx.toFixed(1)); tg.t2.setAttribute('y', (ey + 9).toFixed(1));
        tg.t2.setAttribute('text-anchor', tg.dir[0] >= 0 ? 'start' : 'end');
      });
      // section marker
      var sp = proj.project(-1.8, 0, 0.5);
      var sx = sp.x;
      var yTop = 118, yBot = H - 118;
      hv.sec.line.setAttribute('x1', sx.toFixed(1)); hv.sec.line.setAttribute('y1', (yTop + 20).toFixed(1));
      hv.sec.line.setAttribute('x2', sx.toFixed(1)); hv.sec.line.setAttribute('y2', (yBot - 20).toFixed(1));
      hv.sec.top.setAttribute('x', (sx - 9).toFixed(1)); hv.sec.top.setAttribute('y', (yTop - 2).toFixed(1));
      hv.sec.topT.setAttribute('x', (sx).toFixed(1)); hv.sec.topT.setAttribute('y', (yTop + 12).toFixed(1));
      hv.sec.topT.setAttribute('text-anchor', 'middle');
      hv.sec.bot.setAttribute('x', (sx - 9).toFixed(1)); hv.sec.bot.setAttribute('y', (yBot - 16).toFixed(1));
      hv.sec.botT.setAttribute('x', (sx).toFixed(1)); hv.sec.botT.setAttribute('y', (yBot - 2).toFixed(1));
      hv.sec.botT.setAttribute('text-anchor', 'middle');
      hv.sec.lbl.setAttribute('x', (sx + 16).toFixed(1)); hv.sec.lbl.setAttribute('y', (yTop + 9).toFixed(1));
      hv.sec.lbl.setAttribute('text-anchor', 'start');
      // scale bar
      drawScaleBar(ppu);
    }

    if (phase === 'strata') {
      layerTags.forEach(function (lt) {
        var shift = lt.i * AX.LAYER_GAP * e;
        var p = proj.project(-13.5, 0.05 + shift, 11.5);
        var ly = p.y;
        lt.line.setAttribute('x1', (p.x).toFixed(1)); lt.line.setAttribute('y1', ly.toFixed(1));
        lt.line.setAttribute('x2', (p.x - 12).toFixed(1)); lt.line.setAttribute('y2', ly.toFixed(1));
        lt.dot.setAttribute('x', (p.x - 2).toFixed(1)); lt.dot.setAttribute('y', (ly - 2).toFixed(1));
        lt.badge.setAttribute('x', (p.x - 36).toFixed(1)); lt.badge.setAttribute('y', (ly - 8).toFixed(1));
        lt.t1.setAttribute('x', (p.x - 25).toFixed(1)); lt.t1.setAttribute('y', (ly + 3.6).toFixed(1));
        lt.name.setAttribute('x', (p.x - 42).toFixed(1)); lt.name.setAttribute('y', (ly + 3.2).toFixed(1));
        lt.name.setAttribute('text-anchor', 'end');
        var active = lt.i === state.activeLayer;
        lt.badge.setAttribute('class', active ? 'hm-badge-on' : 'hm-badge-off');
        lt.t1.setAttribute('class', active ? 'hm-badge-txt-on' : 'hm-badge-txt-off');
        lt.name.style.display = active ? '' : 'none';
        lt.g.style.opacity = (0.25 + 0.75 * Math.max(e, 0.0)) * (active ? 1 : 0.72);
      });
    }

    if (phase === 'archive') {
      var idx = state.hovered != null ? state.hovered : state.selected;
      if (idx == null) { hv.archive.style.display = 'none'; }
      else {
        hv.archive.style.display = '';
        updateArchiveOverlay(proj, idx, state.hovered != null && state.hovered !== state.selected);
      }
    }

    // cursor crosshair
    var showCursor = (phase === 'hero' || phase === 'strata') && state.ptrInside && !state.touch && !state.ptrOverUI;
    hv.cursor.style.display = showCursor ? '' : 'none';
    if (showCursor) {
      var x = state.ptrX, y = state.ptrY;
      cursorUI.v.setAttribute('x1', x.toFixed(1)); cursorUI.v.setAttribute('y1', 0);
      cursorUI.v.setAttribute('x2', x.toFixed(1)); cursorUI.v.setAttribute('y2', H);
      var hx0 = phase === 'strata' && W > 860 ? 436 : 0;
      cursorUI.h.setAttribute('x1', hx0); cursorUI.h.setAttribute('y1', y.toFixed(1));
      cursorUI.h.setAttribute('x2', W); cursorUI.h.setAttribute('y2', y.toFixed(1));
      cursorUI.dot.setAttribute('x', (x - 2.5).toFixed(1)); cursorUI.dot.setAttribute('y', (y - 2.5).toFixed(1));
      for (var i = 0; i < cursorUI.vTicks.length; i++) {
        var dy = (i < 26 ? -(i + 1) : (i - 25)) * 22;
        var l = cursorUI.vTicks[i], len = (i === 25 || i === 26) ? 6 : 3;
        l.setAttribute('x1', (x - len).toFixed(1)); l.setAttribute('y1', (y + dy).toFixed(1));
        l.setAttribute('x2', (x + len).toFixed(1)); l.setAttribute('y2', (y + dy).toFixed(1));
        var l2 = cursorUI.hTicks[i];
        var dx = (i < 26 ? -(i + 1) : (i - 25)) * 22;
        var off = (phase === 'strata' && W > 860 && (x + dx) < hx0) || (x + dx) < 0 || (x + dx) > W;
        l2.setAttribute('x1', (x + dx).toFixed(1)); l2.setAttribute('y1', (y - len).toFixed(1));
        l2.setAttribute('x2', (x + dx).toFixed(1)); l2.setAttribute('y2', (y + len).toFixed(1));
        l2.setAttribute('stroke-opacity', off ? '0' : '.38');
        var voff = (y + dy) < 0 || (y + dy) > H;
        cursorUI.vTicks[i].setAttribute('stroke-opacity', voff ? '0' : '.38');
      }
    }
  }

  function updateDim(d, proj) {
    var c = d.cfg;
    var A = proj.project(c.a[0], c.a[1], c.a[2]);
    var B = proj.project(c.b[0], c.b[1], c.b[2]);
    var dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1;
    var ux = dx / L, uy = dy / L;
    var nx = -uy, ny = ux; // unit perpendicular
    var off = c.off * (W < 1200 ? 0.62 : 1);
    var A2 = { x: A.x + nx * off, y: A.y + ny * off };
    var B2 = { x: B.x + nx * off, y: B.y + ny * off };
    d.main.setAttribute('x1', A2.x.toFixed(1)); d.main.setAttribute('y1', A2.y.toFixed(1));
    d.main.setAttribute('x2', B2.x.toFixed(1)); d.main.setAttribute('y2', B2.y.toFixed(1));
    var sgn = off >= 0 ? 1 : -1;
    d.e1.setAttribute('x1', A.x.toFixed(1)); d.e1.setAttribute('y1', A.y.toFixed(1));
    d.e1.setAttribute('x2', (A2.x + nx * sgn * 6).toFixed(1)); d.e1.setAttribute('y2', (A2.y + ny * sgn * 6).toFixed(1));
    d.e2.setAttribute('x1', B.x.toFixed(1)); d.e2.setAttribute('y1', B.y.toFixed(1));
    d.e2.setAttribute('x2', (B2.x + nx * sgn * 6).toFixed(1)); d.e2.setAttribute('y2', (B2.y + ny * sgn * 6).toFixed(1));
    // 45° architectural ticks
    var tx = (ux + nx) * 4.5, ty = (uy + ny) * 4.5;
    d.t1.setAttribute('x1', (A2.x - tx).toFixed(1)); d.t1.setAttribute('y1', (A2.y - ty).toFixed(1));
    d.t1.setAttribute('x2', (A2.x + tx).toFixed(1)); d.t1.setAttribute('y2', (A2.y + ty).toFixed(1));
    d.t2.setAttribute('x1', (B2.x - tx).toFixed(1)); d.t2.setAttribute('y1', (B2.y - ty).toFixed(1));
    d.t2.setAttribute('x2', (B2.x + tx).toFixed(1)); d.t2.setAttribute('y2', (B2.y + ty).toFixed(1));
    // world distance in metres
    var wx = c.b[0] - c.a[0], wy = c.b[1] - c.a[1], wz = c.b[2] - c.a[2];
    var meters = Math.sqrt(wx * wx + wy * wy + wz * wz) * AX.M_PER_UNIT;
    var label = d.label;
    if (label.textContent.length === 0) label.textContent = c.prefix + meters.toFixed(1) + c.suffix;
    var M = { x: (A2.x + B2.x) / 2, y: (A2.y + B2.y) / 2 };
    var vertical = Math.abs(uy) > Math.abs(ux);
    if (vertical) {
      label.setAttribute('x', (M.x + (nx >= 0 ? 9 : -9)).toFixed(1));
      label.setAttribute('y', (M.y).toFixed(1));
      label.setAttribute('text-anchor', nx >= 0 ? 'start' : 'end');
      label.setAttribute('dominant-baseline', 'middle');
    } else {
      label.setAttribute('x', M.x.toFixed(1));
      label.setAttribute('y', (M.y + (ny < 0 ? -8 : 13)).toFixed(1));
      label.setAttribute('text-anchor', 'middle');
      label.removeAttribute('dominant-baseline');
    }
  }

  function drawScaleBar(ppu) {
    var s = hv.scale;
    if (!s.built) {
      s.built = true;
      for (var i = 0; i < 4; i++) {
        var r = sv('rect', { height: 4, 'class': '' }, s.g);
        s.bars.push(r);
      }
      for (var j = 0; j < 5; j++) s.ticks.push(sline(s.g, 'ln', 0, 0, 0, 0));
      for (var k = 0; k < 5; k++) s.labels.push(stext(s.g, 'hm-sub hm-num', ['0', '10', '20', '30', '40 M'][k]));
    }
    var total = 10 * ppu; // 40 m = 10 units
    var x2 = W - 28, x1 = x2 - total, y = H - 124;
    s.title.setAttribute('x', x2.toFixed(1)); s.title.setAttribute('y', (y - 10).toFixed(1));
    s.title.setAttribute('text-anchor', 'end');
    s.title.textContent = 'SCALE 1:250 · 1 UNIT = 4.0 M';
    for (var i = 0; i < 4; i++) {
      s.bars[i].setAttribute('x', (x1 + i * total / 4).toFixed(1));
      s.bars[i].setAttribute('y', y);
      s.bars[i].setAttribute('width', (total / 4).toFixed(1));
      s.bars[i].setAttribute('class', i % 2 === 0 ? 'fill-acc' : 'nofill');
      if (i % 2 === 1) { s.bars[i].setAttribute('stroke', 'var(--fg)'); s.bars[i].setAttribute('stroke-width', '1'); }
      else s.bars[i].removeAttribute('stroke');
    }
    for (var j = 0; j < 5; j++) {
      var tx = x1 + j * total / 4;
      s.ticks[j].setAttribute('x1', tx.toFixed(1)); s.ticks[j].setAttribute('y1', (y - 4).toFixed(1));
      s.ticks[j].setAttribute('x2', tx.toFixed(1)); s.ticks[j].setAttribute('y2', (y + 4).toFixed(1));
      s.labels[j].setAttribute('x', tx.toFixed(1)); s.labels[j].setAttribute('y', (y + 16).toFixed(1));
      s.labels[j].setAttribute('text-anchor', j === 0 ? 'start' : (j === 4 ? 'end' : 'middle'));
    }
  }

  function updateArchiveOverlay(proj, idx, isHover) {
    var m = SPEC.monoliths[idx], bb = m.bbox;
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (var i = 0; i < 8; i++) {
      var p = proj.project(i & 1 ? bb[1] : bb[0], i & 2 ? bb[3] : bb[2], i & 4 ? bb[5] : bb[4]);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    var pad = 10, L = 16;
    var cx0 = x0 - pad, cy0 = y0 - pad, cx1 = x1 + pad, cy1 = y1 + pad;
    var paths = [
      'M' + cx0 + ' ' + (cy0 + L) + 'V' + cy0 + 'H' + (cx0 + L),
      'M' + (cx1 - L) + ' ' + cy0 + 'H' + cx1 + 'V' + (cy0 + L),
      'M' + cx1 + ' ' + (cy1 - L) + 'V' + cy1 + 'H' + (cx1 - L),
      'M' + (cx0 + L) + ' ' + cy1 + 'H' + cx0 + 'V' + (cy1 - L)
    ];
    archiveUI.brackets.forEach(function (b, i) { b.setAttribute('d', paths[i]); b.setAttribute('stroke-opacity', isHover ? '0.65' : '1'); });
    var a = proj.project(m.anchor[0], m.anchor[1], m.anchor[2]);
    var poly = archiveUI.poly, t1 = archiveUI.t1, t2 = archiveUI.t2;
    archiveUI.dot.setAttribute('x', (a.x - 2).toFixed(1)); archiveUI.dot.setAttribute('y', (a.y - 2).toFixed(1));
    t1.textContent = m.id + ' / ' + m.name;
    t2.textContent = 'EL ' + m.el + ' M · ' + m.type;

    /* --- callout placement -------------------------------------------------
       The leader + label must never slip behind the archive index panel (left)
       or the drawing sheet (right). Measure the ink, build the safe horizontal
       corridor between those panels (+24px clearance) and place the callout:
         1. left leader (default) clamped to the corridor
         2. right leader (mirrored) when the left side has no room
         3. narrow corridor (tablet hover): shelf rule above the survey bracket
       ------------------------------------------------------------------------ */
    var vw = window.innerWidth, vh = window.innerHeight;
    var mob = vw <= 860;
    var EDGE = mob ? 12 : 16;   // viewport edge margin
    var GAP = 24;               // clearance to the side panels (>= 20px)
    var tw = Math.max(t1.getComputedTextLength(), t2.getComputedTextLength(), 40) + 6; // ink + text halo
    var leftB = EDGE, rightB = vw - EDGE;
    var lcs = getComputedStyle(archiveList), lr = archiveList.getBoundingClientRect();
    if (lr.width > 0 && lr.right > 0 && lr.bottom > 0 && lr.top < vh && lcs.visibility !== 'hidden' && parseFloat(lcs.opacity) > 0.05) {
      leftB = Math.max(leftB, lr.right + GAP);
    }
    var scs = getComputedStyle(sheet), sr = sheet.getBoundingClientRect();
    if (!mob && sr.width > 0 && sr.left < vw && sr.bottom > 0 && sr.top < vh && scs.visibility !== 'hidden' && parseFloat(scs.opacity) > 0.05) {
      rightB = Math.min(rightB, sr.left - GAP);
    }
    var dirX = mob ? 16 : 34, dirY = mob ? 32 : 46;
    var tailMax = 60, tailMin = 14;
    var ey = a.y - dirY;
    var ex, hx, lx;

    function setLeader(px, ex2, hx2, lx2, anc) {
      poly.setAttribute('points', px.toFixed(1) + ',' + a.y.toFixed(1) + ' ' + ex2.toFixed(1) + ',' + ey.toFixed(1) + ' ' + hx2.toFixed(1) + ',' + ey.toFixed(1));
      t1.setAttribute('x', lx2.toFixed(1)); t1.setAttribute('y', (ey - 1).toFixed(1)); t1.setAttribute('text-anchor', anc);
      t2.setAttribute('x', lx2.toFixed(1)); t2.setAttribute('y', (ey + 9).toFixed(1)); t2.setAttribute('text-anchor', anc);
    }

    if (mob) {
      // touch: the index list is faded out in focus — keep the label inside the viewport
      ex = a.x - dirX; hx = ex; lx = hx - 6;
      var minLm = leftB + tw;
      if (lx < minLm) { lx = minLm; hx = lx + 6; }
      if (hx > ex) ex = hx;
      setLeader(a.x, ex, hx, lx, 'end');
      return;
    }

    // 1) left leader
    ex = a.x - dirX; hx = ex - tailMax; lx = hx - 6;
    var minL = leftB + tw;
    if (lx < minL) { lx = minL; hx = lx + 6; }
    if (hx + tailMin > ex) ex = Math.min(a.x - 8, hx + tailMin);
    var fitL = (lx - tw >= leftB - 0.5) && (lx <= rightB - 2) && (lx <= a.x - 4) && (ex <= a.x - 6) && (hx <= ex + 0.5);
    if (fitL) { setLeader(a.x, ex, hx, lx, 'end'); return; }

    // 2) right leader
    ex = a.x + dirX; hx = ex + tailMax; lx = hx + 6;
    var maxL = rightB - tw;
    if (lx > maxL) { lx = maxL; hx = lx - 6; }
    if (hx - tailMin < ex) ex = Math.max(a.x + 8, hx - tailMin);
    var fitR = (lx >= leftB + 4) && (lx + tw <= rightB + 0.5) && (lx >= a.x + 4) && (ex >= a.x + 6) && (hx >= ex - 0.5);
    if (fitR) { setLeader(a.x, ex, hx, lx, 'start'); return; }

    // 3) narrow corridor — shelf rule above the survey bracket (or below when the top is crowded)
    var sy = cy0 - 24;
    if (sy - 16 < 66) sy = Math.min(vh - 28, cy1 + 32);
    var sx = Math.min(Math.max(a.x - 22, leftB), Math.max(leftB, rightB - tw));
    poly.setAttribute('points', a.x.toFixed(1) + ',' + a.y.toFixed(1) + ' ' + (sx - 6).toFixed(1) + ',' + sy.toFixed(1) + ' ' + (sx + tw + 2).toFixed(1) + ',' + sy.toFixed(1));
    t1.setAttribute('x', sx.toFixed(1)); t1.setAttribute('y', (sy - 5).toFixed(1)); t1.setAttribute('text-anchor', 'start');
    t2.setAttribute('x', sx.toFixed(1)); t2.setAttribute('y', (sy + 11).toFixed(1)); t2.setAttribute('text-anchor', 'start');
  }

  /* ----- wordmark dimension graphic ----- */
  function buildWordmarkDims() {
    if (!wordmark) return;
    var letterEls = $$('.wm-letter', wordmark);
    var wr = wordmark.getBoundingClientRect();
    if (!wr.width) return;
    var rects = letterEls.map(function (s) { return s.getBoundingClientRect(); });
    var first = rects[0], last = rects[rects.length - 1];
    var left = first.left - wr.left, right = last.right - wr.left;
    var boxTop = Math.min.apply(null, rects.map(function (r) { return r.top - wr.top; }));
    // true ink bounds via canvas text metrics (display font overflows its line box)
    var cs = getComputedStyle(wordmark);
    var fs = parseFloat(cs.fontSize) || 100;
    var lh = parseFloat(cs.lineHeight) || fs * 0.78;
    var m = { fontBoundingBoxAscent: fs * 0.85, fontBoundingBoxDescent: fs * 0.2, actualBoundingBoxAscent: fs * 0.72, actualBoundingBoxDescent: 0 };
    try {
      var cvs = document.createElement('canvas'); var cx = cvs.getContext('2d');
      cx.font = (cs.fontWeight || '900') + ' ' + fs + 'px Unbounded, sans-serif';
      var mm = cx.measureText('AXON');
      if (mm.fontBoundingBoxAscent) m = mm;
    } catch (e) { /* keep fallback metrics */ }
    var baseline = boxTop + (lh - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
    var visTop = baseline - (m.actualBoundingBoxAscent || fs * 0.72);
    var visBottom = baseline + Math.max(m.actualBoundingBoxDescent || 0, 0);
    var capH = visBottom - visTop;
    var yD = visTop - 26;
    var parts = [];
    // top dimension line spanning the wordmark ink
    parts.push('<line x1="' + left + '" y1="' + yD + '" x2="' + right + '" y2="' + yD + '"/>');
    parts.push('<line x1="' + left + '" y1="' + (visTop - 6) + '" x2="' + left + '" y2="' + (yD - 8) + '"/>');
    parts.push('<line x1="' + right + '" y1="' + (visTop - 6) + '" x2="' + right + '" y2="' + (yD - 8) + '"/>');
    rects.forEach(function (r) {
      var gx = r.left - wr.left;
      parts.push('<line x1="' + gx + '" y1="' + (yD - 4) + '" x2="' + gx + '" y2="' + (yD + 4) + '"/>');
    });
    parts.push('<line x1="' + right + '" y1="' + (yD - 4) + '" x2="' + right + '" y2="' + (yD + 4) + '"/>');
    parts.push('<rect x="' + left + '" y="' + (yD - 2) + '" width="4" height="4" class="acc-fill"/>');
    parts.push('<text x="' + left + '" y="' + (yD - 9) + '">AXON — 4 GLYPHS · ' + (right - left).toFixed(0) + ' PX WIDE · TRACK −0.05 EM · BASELINE ±0</text>');
    // right vertical dimension — true cap height
    var xR = right + 18;
    parts.push('<line x1="' + xR + '" y1="' + visTop + '" x2="' + xR + '" y2="' + visBottom + '"/>');
    parts.push('<line x1="' + (right + 4) + '" y1="' + visTop + '" x2="' + (xR + 4) + '" y2="' + visTop + '"/>');
    parts.push('<line x1="' + (right + 4) + '" y1="' + visBottom + '" x2="' + (xR + 4) + '" y2="' + visBottom + '"/>');
    parts.push('<text x="' + (xR + 8) + '" y="' + ((visTop + visBottom) / 2 - 4) + '">CAP</text>');
    parts.push('<text x="' + (xR + 8) + '" y="' + ((visTop + visBottom) / 2 + 8) + '" class="acc">' + capH.toFixed(0) + ' PX</text>');
    wordmarkDims.innerHTML = parts.join('');
    wordmarkDims.setAttribute('width', (right - left + 160).toFixed(0));
    wordmarkDims.setAttribute('height', (visBottom + 30).toFixed(0));
  }

  /* ==================================================================
     ARCHIVE — rows + drawing sheets
     ================================================================== */
  function buildArchiveRows() {
    archiveList.innerHTML = '';
    SPEC.monoliths.forEach(function (m, i) {
      var li = document.createElement('li');
      li.className = 'archive-row';
      li.innerHTML = '<button type="button" data-index="' + i + '" aria-label="Inspect ' + m.name + '">' +
        '<i>' + m.id + '</i><span class="a-name">' + m.name + '</span>' +
        '<span class="a-meta">' + m.type + '<br>' + m.coords + ' · EL ' + m.el + ' M</span>' +
        '<span class="a-arrow" aria-hidden="true">→</span></button>';
      archiveList.appendChild(li);
    });
    $$('button', archiveList).forEach(function (btn) {
      var i = parseInt(btn.getAttribute('data-index'), 10);
      btn.addEventListener('mouseenter', function () { setHover(i); });
      btn.addEventListener('mouseleave', function () { setHover(null); });
      btn.addEventListener('focus', function () { setHover(i); });
      btn.addEventListener('blur', function () { setHover(null); });
      btn.addEventListener('click', function () { selectMonolith(i); });
    });
  }

  function setHover(i) {
    if (state.phase !== 'archive') return;
    state.hovered = i;
    if (engine) engine.setHighlight(i != null ? i : state.selected);
  }

  function selectMonolith(i) {
    state.selected = i;
    state.hovered = i;
    if (engine) { engine.setFocusOwner(i); engine.setHighlight(i); }
    $$('button', archiveList).forEach(function (b) { b.classList.toggle('is-selected', parseInt(b.getAttribute('data-index'), 10) === i); });
    sheet.classList.add('has-selection');
    sheet.classList.add('is-open');
    archiveSec.classList.add('is-focus');
    renderSheet(i);
    if (engine && state.phase === 'archive') engine.setCameraTarget(focusCamera(i), 3.1);
  }

  function clearSelection() {
    state.selected = null; state.hovered = null;
    if (engine) { engine.setFocusOwner(null); engine.setHighlight(null); }
    $$('button', archiveList).forEach(function (b) { b.classList.remove('is-selected'); });
    sheet.classList.remove('has-selection');
    sheet.classList.remove('is-open');
    archiveSec.classList.remove('is-focus');
    renderSheet(null);
  }

  function archiveZone() {
    var wW = window.innerWidth, wH = window.innerHeight;
    var lr = archiveList.getBoundingClientRect(), sr = sheet.getBoundingClientRect();
    var head = $('#archive .archive-head');
    var hr = head.getBoundingClientRect();
    var top = 56 + 64, bottom = wH - 24, left = 16, right = wW - 16;
    var listFaded = wW <= 1180 && state.selected != null; // focus mode fades the index out at <=1180px (styles.css)
    if (wW > 860) {
      left = listFaded ? 16 : lr.right + 14;
      right = sr.left - 14;
      bottom = wH - 24;
    } else if (state.selected != null && sheet.classList.contains('is-open')) {
      top = 58;
      bottom = Math.max(top + 120, sr.top - 8);
    } else {
      top = Math.max(64, hr.bottom + 4);
      bottom = Math.max(top + 140, lr.top - 8);
    }
    if (right - left < 120) right = left + 120;
    if (bottom - top < 120) bottom = top + 120;
    return { left: left, right: right, top: top, bottom: bottom, w: right - left, h: bottom - top, fx: ((left + right) / 2) / wW, fy: 1 - ((top + bottom) / 2) / wH };
  }

  function archiveOverviewCamera() {
    var z = archiveZone();
    var wU = 36.5, hU = 24.0;
    var ppu = Math.min(z.w / wU, z.h / hU);
    var viewSize = window.innerHeight / (2 * ppu);
    return { tx: 0.4, ty: 5.1, tz: 0.2, viewSize: viewSize, az: AX.ISO_AZ, el: AX.ISO_EL, fx: z.fx, fy: z.fy };
  }
  function focusCamera(i) {
    var z = archiveZone();
    var m = SPEC.monoliths[i], bb = m.bbox;
    var bw = bb[1] - bb[0], bh = bb[3] - bb[2], bd = bb[5] - bb[4];
    var wScreenU = (bw + bd) * 0.7071;
    var hScreenU = 0.8165 * bh + 0.4082 * (bw + bd);
    var mob = window.innerWidth <= 860;
    var ppu = Math.min((z.w * (mob ? 0.96 : 0.92)) / wScreenU, (z.h * (mob ? 0.78 : 0.86)) / hScreenU);
    var viewSize = window.innerHeight / (2 * ppu);
    return { tx: (bb[0] + bb[1]) / 2, ty: (bb[2] + bb[3]) / 2 - (mob ? bh * 0.04 : 0), tz: (bb[4] + bb[5]) / 2, viewSize: viewSize, az: AX.ISO_AZ, el: AX.ISO_EL, fx: z.fx, fy: z.fy };
  }

  /* ---------- drawing generators ---------- */
  function sitePlanMini() {
    return '' +
      '<svg class="dwg" viewBox="0 0 340 200" role="img" aria-label="Site plan index">' +
      '<rect x="14" y="14" width="312" height="172" class="lf"/>' +
      '<g class="lf" stroke-opacity=".25">' +
      '<line x1="66" y1="14" x2="66" y2="186"/><line x1="118" y1="14" x2="118" y2="186"/><line x1="170" y1="14" x2="170" y2="186"/><line x1="222" y1="14" x2="222" y2="186"/><line x1="274" y1="14" x2="274" y2="186"/>' +
      '<line x1="14" y1="52" x2="326" y2="52"/><line x1="14" y1="90" x2="326" y2="90"/><line x1="14" y1="128" x2="326" y2="128"/><line x1="14" y1="166" x2="326" y2="166"/></g>' +
      '<rect x="46" y="30" width="86" height="48" class="l"/><rect x="232" y="26" width="68" height="56" class="l"/>' +
      '<rect x="128" y="58" width="84" height="86" class="l"/>' +
      '<rect x="56" y="106" width="96" height="58" class="l"/><rect x="196" y="114" width="96" height="52" class="l"/>' +
      '<rect x="150" y="70" width="40" height="52" class="lcb" stroke-dasharray="4 3"/>' +
      '<text x="89" y="58" text-anchor="middle" class="txt">04</text><text x="266" y="58" text-anchor="middle" class="txt">02</text>' +
      '<text x="170" y="104" text-anchor="middle" class="txtc">03</text><text x="104" y="138" text-anchor="middle" class="txt">06</text><text x="244" y="144" text-anchor="middle" class="txt">05</text>' +
      '<text x="170" y="98" text-anchor="middle" class="txt">01</text>' +
      '<path d="M14 186h312M14 180v12M326 180v12" class="lf"/><text x="170" y="197" text-anchor="middle" class="txt">SITE 108.0 × 92.0 M — 4.0 M SURVEY GRID</text>' +
      '<path d="M20 30l8-8M28 30l-8-8" class="lcb"/><text x="34" y="30" class="txtc">N</text>' +
      '</svg>';
  }

  var SHEETS = [
    // 01 CANTILEVER HALL
    function (m) {
      return '' +
        '<div class="dwg-cap"><span>PLAN — ROOF / CANTILEVER</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 190" role="img" aria-label="Cantilever Hall plan">' +
        '<rect x="58" y="30" width="270" height="128" class="cbs"/>' +
        '<rect x="150" y="48" width="160" height="92" class="l"/>' +
        '<g class="lf"><line x1="164" y1="48" x2="164" y2="140"/><line x1="178" y1="48" x2="178" y2="140"/><line x1="192" y1="48" x2="192" y2="140"/><line x1="206" y1="48" x2="206" y2="140"/><line x1="220" y1="48" x2="220" y2="140"/><line x1="234" y1="48" x2="234" y2="140"/><line x1="248" y1="48" x2="248" y2="140"/><line x1="262" y1="48" x2="262" y2="140"/><line x1="276" y1="48" x2="276" y2="140"/><line x1="290" y1="48" x2="290" y2="140"/></g>' +
        '<g class="hb"><rect x="84" y="64" width="6" height="6"/><rect x="84" y="118" width="6" height="6"/><rect x="128" y="64" width="6" height="6"/><rect x="128" y="118" width="6" height="6"/></g>' +
        '<rect x="150" y="86" width="72" height="14" class="cb"/>' +
        '<g class="lf"><path d="M58 166h270M58 160v12M328 160v12"/><path d="M40 30v128M34 30h12M34 158h12"/></g>' +
        '<text x="193" y="179" text-anchor="middle" class="txt">33.6 M</text>' +
        '<text x="30" y="94" text-anchor="middle" class="txt" transform="rotate(-90 30 94)">20.0 M</text>' +
        '<text x="66" y="24" class="txtc">OVERHANG 14.4 M — CANTILEVER PLATE</text>' +
        '<text x="250" y="76" class="txt">LANTERN</text>' +
        '<line x1="12" y1="12" x2="12" y2="24" class="l"/><line x1="6" y1="12" x2="18" y2="12" class="l"/>' +
        '</svg>' +
        '<div class="dwg-cap"><span>ELEVATION — SOUTH</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 170" role="img" aria-label="Cantilever Hall elevation">' +
        '<line x1="20" y1="150" x2="340" y2="150" class="l"/>' +
        '<rect x="150" y="64" width="160" height="86" class="l"/>' +
        '<g class="lf"><line x1="168" y1="64" x2="168" y2="150"/><line x1="186" y1="64" x2="186" y2="150"/><line x1="204" y1="64" x2="204" y2="150"/><line x1="222" y1="64" x2="222" y2="150"/><line x1="240" y1="64" x2="240" y2="150"/><line x1="258" y1="64" x2="258" y2="150"/><line x1="276" y1="64" x2="276" y2="150"/><line x1="294" y1="64" x2="294" y2="150"/></g>' +
        '<rect x="58" y="52" width="270" height="10" class="cb"/>' +
        '<rect x="106" y="34" width="196" height="8" class="l"/>' +
        '<rect x="196" y="18" width="76" height="16" class="cbs"/>' +
        '<line x1="172" y1="62" x2="172" y2="150" class="l"/><line x1="136" y1="62" x2="136" y2="150" class="l"/><line x1="84" y1="62" x2="84" y2="150" class="l"/>' +
        '<path d="M58 162h92M58 156v12M150 156v12" class="lf"/><text x="104" y="174" text-anchor="middle" class="txt">OVERHANG 14.4 M</text>' +
        '<path d="M330 24v126M324 24h12M324 150h12" class="lf"/><text x="344" y="90" class="txt" transform="rotate(90 344 90)" text-anchor="middle">H 24.3 M</text>' +
        '</svg>';
    },
    // 02 DATUM TOWER
    function (m) {
      var led = '';
      for (var y = 62; y < 146; y += 7) led += '<line x1="150" y1="' + y + '" x2="230" y2="' + y + '" class="lf"/>';
      return '' +
        '<div class="dwg-cap"><span>PLAN — SHAFT / CROWN</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 190" role="img" aria-label="Datum Tower plan">' +
        '<rect x="104" y="66" width="152" height="112" class="lf"/>' +
        '<rect x="132" y="82" width="96" height="82" class="cbs"/>' +
        '<rect x="132" y="82" width="96" height="82" class="l"/>' +
        '<rect x="146" y="74" width="108" height="96" class="lcb" stroke-dasharray="5 3"/>' +
        '<rect x="228" y="98" width="12" height="38" class="cb"/>' +
        '<rect x="164" y="108" width="18" height="40" class="hb"/>' +
        '<g class="lf"><path d="M132 66v112M228 66v112M104 123h152"/></g>' +
        '<g class="lf"><path d="M104 184h152M104 178v12M256 178v12"/><path d="M280 66v112M274 66h12M274 178h12"/></g>' +
        '<text x="180" y="198" text-anchor="middle" class="txt">20.0 M</text>' +
        '<text x="296" y="92" class="txt">20.8 M</text>' +
        '<text x="136" y="50" class="txtc">CROWN CANTILEVER +2.4 M</text>' +
        '<path d="M30 34h34M30 28v12M64 28v12" class="lf"/><text x="47" y="26" text-anchor="middle" class="txt">+1.4 M</text>' +
        '</svg>' +
        '<div class="dwg-cap"><span>ELEVATION — WEST</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 170" role="img" aria-label="Datum Tower elevation">' +
        '<line x1="30" y1="158" x2="330" y2="158" class="l"/>' +
        '<rect x="128" y="142" width="104" height="16" class="l"/>' +
        '<rect x="144" y="34" width="72" height="108" class="l"/>' + led +
        '<rect x="204" y="40" width="7" height="96" class="cb"/>' +
        '<rect x="152" y="12" width="86" height="22" class="cbs"/>' +
        '<line x1="186" y1="0" x2="186" y2="12" class="lcb"/><rect x="183" y="-1" width="6" height="5" class="cb"/>' +
        '<path d="M310 12v146M304 12h12M304 158h12" class="lf"/><text x="322" y="86" class="txt" transform="rotate(90 322 86)" text-anchor="middle">H 62.2 M</text>' +
        '<g class="lf"><line x1="144" y1="100" x2="216" y2="100" stroke-dasharray="2 3"/></g><text x="118" y="102" text-anchor="end" class="txt">+46.4</text>' +
        '<text x="44" y="60" class="txt">12 LEDGE BANDS</text><line x1="118" y1="57" x2="144" y2="57" class="lf"/>' +
        '</svg>';
    },
    // 03 SUNKEN PLAZA
    function (m) {
      return '' +
        '<div class="dwg-cap"><span>PLAN — COURT / POOL</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 190" role="img" aria-label="Sunken Plaza plan">' +
        '<rect x="66" y="24" width="228" height="136" class="l"/>' +
        '<rect x="66" y="24" width="40" height="136" class="cbs"/>' +
        '<rect x="112" y="78" width="82" height="58" class="cb"/>' +
        '<rect x="148" y="100" width="8" height="8" class="hb"/>' +
        '<g class="lf"><line x1="112" y1="24" x2="112" y2="160"/><line x1="84" y1="24" x2="84" y2="160"/><line x1="98" y1="24" x2="98" y2="160"/>' +
        '<line x1="262" y1="24" x2="262" y2="160"/><line x1="272" y1="24" x2="272" y2="160"/><line x1="282" y1="24" x2="282" y2="160"/></g>' +
        '<rect x="66" y="144" width="228" height="16" class="cbs" fill-opacity=".5" stroke-dasharray="4 3"/>' +
        '<g class="hb"><rect x="70" y="29" width="4" height="4"/><rect x="140" y="29" width="4" height="4"/><rect x="206" y="29" width="4" height="4"/><rect x="70" y="152" width="4" height="4"/><rect x="140" y="152" width="4" height="4"/><rect x="206" y="152" width="4" height="4"/></g>' +
        '<line x1="46" y1="96" x2="314" y2="96" class="lcb" stroke-dasharray="10 4 2 4"/>' +
        '<rect x="40" y="88" width="14" height="14" class="cbs"/><text x="47" y="98" text-anchor="middle" class="txtc">A</text>' +
        '<rect x="306" y="88" width="14" height="14" class="cbs"/><text x="313" y="98" text-anchor="middle" class="txtc">A′</text>' +
        '<path d="M66 174h228M66 168v12M294 168v12" class="lf"/><text x="180" y="186" text-anchor="middle" class="txt">30.4 M</text>' +
        '<text x="38" y="40" class="txt">TERRACE</text><text x="146" y="70" class="txt">POOL 7.2 × 8.8 M</text><text x="300" y="70" text-anchor="end" class="txt">6 TREADS</text>' +
        '</svg>' +
        '<div class="dwg-cap"><span>SECTION A—A′</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 170" role="img" aria-label="Sunken Plaza section">' +
        '<path d="M20 52h330" class="l"/>' +
        '<path d="M60 52v76h230v-76" class="l"/>' +
        '<rect x="60" y="52" width="18" height="76" class="cbs"/><rect x="78" y="84" width="14" height="44" class="cbs"/>' +
        '<rect x="128" y="106" width="72" height="22" class="cb"/>' +
        '<rect x="160" y="70" width="7" height="36" class="hb"/>' +
        '<path d="M290 128v-14h-12v-14h-10v-14h-10v-14h-10v-14h-10v-14h-10V52" class="l"/>' +
        '<rect x="186" y="34" width="140" height="5" class="cb"/>' +
        '<line x1="192" y1="39" x2="192" y2="52" class="l"/><line x1="320" y1="39" x2="320" y2="52" class="l"/>' +
        '<line x1="20" y1="128" x2="340" y2="128" class="l"/>' +
        '<path d="M40 52v76M34 52h12M34 128h12" class="lf"/><text x="30" y="92" text-anchor="end" class="txt">−7.4 M</text>' +
        '<text x="286" y="24" text-anchor="end" class="txtc">CANOPY +10.8 M</text>' +
        '</svg>';
    },
    // 04 VOID BRIDGE
    function (m) {
      return '' +
        '<div class="dwg-cap"><span>PLAN — DECK / VOID</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 190" role="img" aria-label="Void Bridge plan">' +
        '<rect x="52" y="44" width="66" height="100" class="cbs"/><rect x="52" y="44" width="66" height="100" class="l"/>' +
        '<rect x="242" y="44" width="66" height="100" class="cbs"/><rect x="242" y="44" width="66" height="100" class="l"/>' +
        '<rect x="100" y="66" width="160" height="56" class="l"/>' +
        '<rect x="152" y="80" width="56" height="28" class="cb" fill-opacity=".1" stroke="#0038FF"/>' +
        '<g class="lf"><line x1="100" y1="62" x2="260" y2="62"/><line x1="100" y1="126" x2="260" y2="126"/>' +
        '<line x1="114" y1="66" x2="114" y2="122"/><line x1="128" y1="66" x2="128" y2="122"/><line x1="142" y1="66" x2="142" y2="122"/><line x1="218" y1="66" x2="218" y2="122"/><line x1="232" y1="66" x2="232" y2="122"/><line x1="246" y1="66" x2="246" y2="122"/></g>' +
        '<line x1="152" y1="94" x2="208" y2="94" class="lcb" stroke-dasharray="2 3"/>' +
        '<rect x="66" y="54" width="8" height="30" class="cb"/><rect x="286" y="54" width="8" height="30" class="cb"/>' +
        '<path d="M52 162h256M52 156v12M308 156v12" class="lf"/><text x="180" y="175" text-anchor="middle" class="txt">33.6 M · SPAN 12.0 M</text>' +
        '<text x="180" y="54" text-anchor="middle" class="txtc">VOID 6.4 × 4.0 M</text>' +
        '<text x="180" y="146" text-anchor="middle" class="txt">RAILING — 13 POSTS</text>' +
        '</svg>' +
        '<div class="dwg-cap"><span>ELEVATION — SOUTH</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 170" role="img" aria-label="Void Bridge elevation">' +
        '<line x1="20" y1="148" x2="340" y2="148" class="l"/>' +
        '<rect x="58" y="50" width="52" height="98" class="l"/><rect x="250" y="50" width="52" height="98" class="l"/>' +
        '<rect x="66" y="80" width="7" height="42" class="cb"/><rect x="286" y="80" width="7" height="42" class="cb"/>' +
        '<path d="M96 38h168v22H96z" class="l" fill="#F6F7F9"/>' +
        '<rect x="144" y="44" width="72" height="10" class="cb" fill-opacity=".15" stroke="#0038FF"/>' +
        '<g class="lf"><line x1="100" y1="116" x2="260" y2="116"/><line x1="60" y1="30" x2="300" y2="30"/></g>' +
        '<g class="l"><line x1="70" y1="30" x2="70" y2="38"/><line x1="84" y1="30" x2="84" y2="38"/><line x1="98" y1="30" x2="98" y2="38"/><line x1="112" y1="30" x2="112" y2="38"/><line x1="126" y1="30" x2="126" y2="38"/><line x1="140" y1="30" x2="140" y2="38"/><line x1="154" y1="30" x2="154" y2="38"/><line x1="168" y1="30" x2="168" y2="38"/><line x1="182" y1="30" x2="182" y2="38"/><line x1="196" y1="30" x2="196" y2="38"/><line x1="210" y1="30" x2="210" y2="38"/><line x1="224" y1="30" x2="224" y2="38"/><line x1="238" y1="30" x2="238" y2="38"/><line x1="252" y1="30" x2="252" y2="38"/><line x1="266" y1="30" x2="266" y2="38"/><line x1="280" y1="30" x2="280" y2="38"/><line x1="294" y1="30" x2="294" y2="38"/></g>' +
        '<path d="M314 30v118M308 30h12M308 148h12" class="lf"/><text x="330" y="86" class="txt" transform="rotate(90 330 86)" text-anchor="middle">H 24.0 M</text>' +
        '<text x="180" y="16" text-anchor="middle" class="txtc">36 POSTS · 12 DECK RIBS</text>' +
        '</svg>';
    },
    // 05 HELIOSTAT ROOF
    function (m) {
      var mul = ''; for (var x = 92; x < 280; x += 19) mul += '<line x1="' + x + '" y1="58" x2="' + x + '" y2="128" class="lf"/>';
      var hel = ''; for (var i = 0; i < 6; i++) { var hx = 112 + i * 29; hel += '<rect x="' + (hx - 10) + '" y="72" width="20" height="14" class="cbs"/><line x1="' + hx + '" y1="86" x2="' + hx + '" y2="96" class="l"/>'; }
      var mulE = ''; for (var x2 = 96; x2 < 280; x2 += 19) mulE += '<line x1="' + x2 + '" y1="84" x2="' + x2 + '" y2="150" class="lf"/>';
      var helE = ''; for (var i2 = 0; i2 < 6; i2++) { var hx2 = 112 + i2 * 29; helE += '<line x1="' + hx2 + '" y1="74" x2="' + hx2 + '" y2="50" class="l"/><line x1="' + (hx2 - 11) + '" y1="52" x2="' + (hx2 + 11) + '" y2="42" class="lcb"/>'; }
      return '' +
        '<div class="dwg-cap"><span>PLAN — ROOF / HELIOSTATS</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 190" role="img" aria-label="Heliostat Roof plan">' +
        '<rect x="52" y="34" width="256" height="122" class="lf"/>' +
        '<rect x="80" y="52" width="200" height="82" class="cbs"/>' +
        '<rect x="80" y="52" width="200" height="82" class="l"/>' + mul +
        '<rect x="108" y="90" width="154" height="34" class="lcb" stroke-dasharray="4 3"/>' + hel +
        '<rect x="292" y="92" width="14" height="26" class="hb"/>' +
        '<path d="M52 170h256M52 164v12M308 164v12" class="lf"/><text x="180" y="183" text-anchor="middle" class="txt">32.8 M</text>' +
        '<text x="40" y="26" class="txtc">45° SKYLIGHT · 6× HELIOSTAT ARRAY</text>' +
        '<text x="186" y="112" text-anchor="middle" class="txt">GLASSHOUSE 26.8 × 11.2 M</text>' +
        '</svg>' +
        '<div class="dwg-cap"><span>ELEVATION — SOUTH</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 170" role="img" aria-label="Heliostat Roof elevation">' +
        '<line x1="30" y1="150" x2="330" y2="150" class="l"/>' +
        '<rect x="72" y="140" width="216" height="10" class="lf"/>' +
        '<rect x="86" y="84" width="188" height="56" class="cbs"/>' +
        '<rect x="86" y="84" width="188" height="56" class="l"/>' + mulE +
        '<rect x="76" y="76" width="208" height="8" class="cb"/>' +
        '<path d="M120 76l150-22" class="lcb"/><path d="M120 76v-22h150" class="lf"/>' + helE +
        '<path d="M312 42v108M306 42h12M306 150h12" class="lf"/><text x="330" y="96" class="txt" transform="rotate(90 330 96)" text-anchor="middle">H 17.2 M</text>' +
        '<text x="60" y="36" class="txtc">HELIOSTATS TILT 35°</text>' +
        '</svg>';
    },
    // 06 ARCHIVE VAULT
    function (m) {
      var fins = ''; for (var i = 0; i < 11; i++) { var fx = 88 + i * 13; fins += '<line x1="' + fx + '" y1="52" x2="' + fx + '" y2="150" class="lf"/>'; }
      return '' +
        '<div class="dwg-cap"><span>PLAN — VAULT / ROTUNDA</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 190" role="img" aria-label="Archive Vault plan">' +
        '<rect x="52" y="36" width="256" height="118" class="lf"/>' +
        '<rect x="74" y="48" width="152" height="94" class="cbs"/>' +
        '<rect x="74" y="48" width="152" height="94" class="l"/>' +
        '<g class="lf"><line x1="74" y1="66" x2="226" y2="66"/><line x1="74" y1="92" x2="226" y2="92"/><line x1="74" y1="118" x2="226" y2="118"/></g>' +
        '<circle cx="240" cy="95" r="32" class="l"/><circle cx="240" cy="95" r="22" class="lf" stroke-dasharray="3 3"/>' +
        '<rect x="112" y="72" width="72" height="12" class="cb"/>' +
        '<rect x="226" y="44" width="30" height="10" class="cbs"/>' +
        '<path d="M74 160h152M74 154v12M226 154v12" class="lf"/><text x="150" y="173" text-anchor="middle" class="txt">29.6 M</text>' +
        '<path d="M46 48v94M40 48h12M40 142h12" class="lf"/><text x="34" y="98" text-anchor="middle" class="txt" transform="rotate(-90 34 98)">23.2 M</text>' +
        '<text x="150" y="36" text-anchor="middle" class="txtc">11 SHELF FINS · 3 LEDGES</text>' +
        '<text x="240" y="140" text-anchor="middle" class="txt">ROTUNDA Ø 12.0 M</text>' +
        '</svg>' +
        '<div class="dwg-cap"><span>ELEVATION — SOUTH</span><span>1:500</span></div>' +
        '<svg class="dwg" viewBox="0 0 360 170" role="img" aria-label="Archive Vault elevation">' +
        '<line x1="24" y1="150" x2="336" y2="150" class="l"/>' +
        '<rect x="70" y="58" width="148" height="92" class="l"/>' + fins +
        '<g class="lf"><line x1="70" y1="92" x2="218" y2="92"/><line x1="70" y1="116" x2="218" y2="116"/></g>' +
        '<path d="M218 150V96a38 38 0 0 1 76 0v54z" class="l"/>' +
        '<line x1="218" y1="98" x2="294" y2="98" class="cb" stroke-width="4"/>' +
        '<rect x="60" y="48" width="250" height="7" class="cb"/>' +
        '<rect x="146" y="20" width="26" height="28" class="l"/><rect x="146" y="34" width="26" height="5" class="cb"/>' +
        '<rect x="84" y="50" width="60" height="4" class="cbs"/>' +
        '<path d="M328 20v130M322 20h12M322 150h12" class="lf"/><text x="344" y="86" class="txt" transform="rotate(90 344 86)" text-anchor="middle">H 25.4 M</text>' +
        '<text x="262" y="18" text-anchor="middle" class="txtc">ROTUNDA DRUM</text>' +
        '</svg>';
    }
  ];

  function renderSheet(i) {
    if (i == null) {
      sheetCode.textContent = 'AXN / INDEX';
      sheetNo.textContent = '00';
      sheetBody.innerHTML = '<div class="sh-empty">' +
        '<div class="sh-head"><b>06</b><span>SITE PLAN<br>MONOLITHS 01—06</span></div>' +
        '<p class="sh-name">INDEX — SELECT A MONOLITH</p>' +
        '<p>Hover a row to trace its survey box in the live orthographic model. Select a row and the camera flies to the monolith; its plan, elevation and structural record open on this sheet.</p>' +
        sitePlanMini() +
        '<ul class="sh-idx">' + SPEC.monoliths.map(function (m) {
          return '<li><b>' + m.id + '</b><span>' + m.name + '</span><span>EL ' + m.el + ' M</span></li>';
        }).join('') + '</ul></div>';
      return;
    }
    var m = SPEC.monoliths[i];
    sheetCode.textContent = 'AXN-2026-' + m.id;
    sheetNo.textContent = m.id;
    sheetBody.innerHTML = '' +
      '<div class="sh-head"><b>' + m.id + '</b><span>' + m.type + ' — ' + m.year + '<br>' + m.coords + '</span></div>' +
      '<p class="sh-name">' + m.name + '</p>' +
      SHEETS[i](m) +
      '<dl class="sh-specs">' +
      '<div><dt>HEIGHT</dt><dd>' + m.h + '</dd></div>' +
      '<div><dt>FOOTPRINT</dt><dd>' + m.foot + '</dd></div>' +
      '<div><dt>DATUM</dt><dd>EL ' + m.el + ' M</dd></div>' +
      '<div><dt>LOAD PATH</dt><dd>' + m.load + '</dd></div>' +
      '<div><dt>STRUCTURE</dt><dd>' + m.struct + '</dd></div>' +
      '<div><dt>MATERIAL</dt><dd>' + m.mats + '</dd></div>' +
      '</dl>' +
      '<p class="sh-note">' + m.note + '</p>';
    sheetBody.scrollTop = 0;
  }
  sheetClose.addEventListener('click', function () { clearSelection(); });

  /* ==================================================================
     VIEW MODES · ZOOM · ORBIT · PARALLAX
     ================================================================== */
  function setMode(mode, silent) {
    if (!MODES[mode]) return;
    if (isFallback && !silent) return;
    state.mode = mode;
    body.setAttribute('data-mode', mode);
    modeButtons.forEach(function (b) {
      var on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('#mode-desc').textContent = MODES[mode].desc;
    var hm = $('#hud-mode'); if (hm) hm.textContent = 'MODE ' + MODES[mode].label;
    if (engine) engine.setMode(mode === 'explode' ? 'solid' : mode);
    if (mode !== 'explode' && engine) engine.setExplode(0);
  }
  modeButtons.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); if (b.blur) b.blur(); });
  });

  var zoomRead = $('#zoom-read');
  function applyZoom() {
    if (!engine) return;
    zoomRead.textContent = engine.user.zoom.toFixed(2) + '×';
  }
  $('#zoom-in').addEventListener('click', function () { if (engine) { engine.user.zoom = clamp(engine.user.zoom * 1.12, 0.72, 1.5); applyZoom(); } });
  $('#zoom-out').addEventListener('click', function () { if (engine) { engine.user.zoom = clamp(engine.user.zoom / 1.12, 0.72, 1.5); applyZoom(); } });
  $('#zoom-reset').addEventListener('click', function () {
    if (!engine) return;
    engine.user.zoom = 1; engine.user.az = 0; engine.user.el = 0; dragAz = 0; dragEl = 0; applyZoom();
  });

  // pointer
  var dragging = false, dragStartX = 0, dragStartY = 0, dragAz = 0, dragEl = 0, parTX = 0, parTY = 0;
  var hudX = $('#hud-x'), hudY = $('#hud-y'), hudZ = $('#hud-z'), azRead = $('#az-read'), elRead = $('#el-read');
  var coarsePtr = !!(window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches));
  state.touch = coarsePtr;

  window.addEventListener('pointermove', function (e) {
    state.ptrX = e.clientX; state.ptrY = e.clientY;
    state.ptrInside = true; state.touch = e.pointerType === 'touch' || coarsePtr;
    state.ptrOverUI = !!(e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, label, .sheet, .drawer, .topbar, .hero-right, .hero-foot, .strata-left, .archive-list, .toast, .fallback-note'));
    if (dragging && engine) {
      var dx = e.clientX - dragStartX, dy = e.clientY - dragStartY;
      dragStartX = e.clientX; dragStartY = e.clientY;
      dragAz = clamp(dragAz + dx * 0.14, -14, 14);
      dragEl = clamp(dragEl + dy * 0.07, -8, 12);
      engine.user.az = dragAz; engine.user.el = dragEl;
    }
    if (!reduced && !state.touch && engine) {
      var nx = (e.clientX / W - 0.5) * 2, ny = (e.clientY / H - 0.5) * 2;
      parTX = -nx * 1.6; parTY = ny * -0.8; // gentle mouse parallax in degrees
    }
  }, { passive: true });

  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || e.button !== 0 || !engine) return;
    if (e.target.closest && e.target.closest('button, a, input, select, textarea, .sheet, .drawer, .strata-left, .archive-list, .topbar, .drawer-backdrop')) return;
    if (state.phase === 'colophon') return;
    dragging = true; dragStartX = e.clientX; dragStartY = e.clientY;
    docEl.style.cursor = 'grabbing';
  });
  window.addEventListener('pointerup', function () { dragging = false; docEl.style.cursor = ''; });
  window.addEventListener('pointercancel', function () { dragging = false; docEl.style.cursor = ''; });
  window.addEventListener('pointerleave', function () { state.ptrInside = false; });
  window.addEventListener('blur', function () { state.ptrInside = false; dragging = false; });

  window.addEventListener('wheel', function (e) {
    if (!engine) return;
    if ((e.altKey || e.ctrlKey || e.metaKey) && state.phase !== 'colophon') {
      e.preventDefault();
      engine.user.zoom = clamp(engine.user.zoom * Math.exp(-e.deltaY * 0.0012), 0.72, 1.5);
      applyZoom();
    }
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key === 'Escape') { if (drawer.classList.contains('is-open')) closeDrawer(); else if (state.selected != null) clearSelection(); return; }
    var map = { '1': 'solid', '2': 'wire', '3': 'xray', '4': 'explode' };
    if (map[e.key] && drawer && !drawer.classList.contains('is-open')) setMode(map[e.key]);
  });

  /* ==================================================================
     SCROLL PHASES / STRATA / CAMERA
     ================================================================== */
  var metrics = { strataTop: 0, strataH: 0, archiveTop: 0, colTop: 0, vh: 0 };
  function measure() {
    W = window.innerWidth; H = window.innerHeight;
    if (!engine && !isFallback) return;
    metrics.strataTop = strataSec.offsetTop;
    metrics.strataH = strataSec.offsetHeight;
    metrics.archiveTop = archiveSec.offsetTop;
    metrics.colTop = colophon.offsetTop;
    metrics.vh = H;
  }

  function onScrollOrResize() {
    W = window.innerWidth; H = window.innerHeight;
    if (engine) engine.resize(W, H);
    measure();
    resizeOverlay();
    if (isFallback) buildFallback();
    // snap? no — camera eases
  }

  var strataItems = $$('#strata-list > li');
  function setActiveLayer(i) {
    if (i === state.activeLayer) return;
    state.activeLayer = i;
    strataItems.forEach(function (li, k) { li.classList.toggle('is-active', k === i); });
  }
  strataItems.forEach(function (li, i) {
    var btn = $('.strata-row', li);
    btn.addEventListener('click', function () {
      var p = (i + 0.42) / 5;
      var y = metrics.strataTop + p * (metrics.strataH - H);
      window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    });
  });

  function phaseFromScroll(y) {
    if (y >= metrics.colTop - H * 0.42) return 'colophon';
    if (y >= metrics.archiveTop - H * 0.36) return 'archive';
    if (y >= metrics.strataTop - H * 0.12) return 'strata';
    return 'hero';
  }

  function updateScrollState() {
    var y = window.scrollY || window.pageYOffset || 0;
    var ph = phaseFromScroll(y);
    if (ph !== state.phase) {
      var prev = state.phase;
      state.phase = ph;
      body.setAttribute('data-phase', ph);
      if (ph === 'strata' && state.mode === 'explode') setMode('solid', true);
      if (prev === 'archive' && ph !== 'archive' && state.selected != null) clearSelection();
    }
    // strata progress
    var p = clamp((y - metrics.strataTop) / Math.max(1, (metrics.strataH - H)), 0, 1);
    state.p = p;
    if (state.phase === 'strata') {
      var idx = clamp(Math.floor(p * 5 - 0.0001), 0, 4);
      setActiveLayer(idx);
      strataFill.style.width = (p * 100).toFixed(1) + '%';
      strataPct.textContent = String(Math.round(p * 100)).padStart(3, '0') + '%';
    }
    topbar.classList.toggle('is-docked', y > 24);
  }

  function applyCamera() {
    if (!engine) return;
    var ph = state.phase, p = state.p, e = smooth(p);
    var mobile = W <= 720;
    if (ph === 'hero') {
      var compact = W < 1200 && !mobile;
      var cfg = { tx: 0.6, ty: 5.4, tz: 0.2, viewSize: 20.5, az: AX.ISO_AZ, el: AX.ISO_EL, fx: mobile ? 0.5 : (compact ? 0.535 : 0.585), fy: mobile ? 0.47 : 0.49 };
      if (mobile) cfg.viewSize = Math.max(20.5, 19.5 / (W / H));
      else if (compact) cfg.viewSize = Math.max(22.5, (H / W) * 36.5 / (2 * 0.46));
      if (state.mode === 'explode') { cfg.ty += 2.6; cfg.viewSize += 4.4; }
      engine.setCameraTarget(cfg, 3.4);
      engine.setExplode(state.mode === 'explode' ? 1 : 0);
    } else if (ph === 'strata') {
      engine.setExplode(e);
      if (mobile) {
        engine.setCameraTarget({ tx: 0.6, ty: 5.5 + 3.6 * e, tz: 0.2, viewSize: 40 + 8 * e, az: AX.ISO_AZ, el: AX.ISO_EL, fx: 0.5, fy: 0.17 }, 4.0);
      } else {
        engine.setCameraTarget({ tx: 0.6, ty: 5.4 + 3.3 * e, tz: 0.2, viewSize: 20.5 + 5.4 * e, az: AX.ISO_AZ, el: AX.ISO_EL, fx: 0.66, fy: 0.5 }, 4.0);
      }
    } else if (ph === 'archive') {
      engine.setExplode(0);
      var ac = state.selected != null ? focusCamera(state.selected) : archiveOverviewCamera();
      engine.setCameraTarget(ac, 3.0);
    } else {
      engine.setExplode(0);
    }
  }

  /* ==================================================================
     CLOCKS
     ================================================================== */
  var clockTop = $('#clock-top'), clockSeoul = $('#clock-seoul'), clockZurich = $('#clock-zurich');
  var fmtSeoul = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  var fmtZurich = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function tickClocks() {
    var now = new Date();
    var s = fmtSeoul.format(now), z = fmtZurich.format(now);
    if (clockTop) clockTop.textContent = s;
    if (clockSeoul) clockSeoul.textContent = s;
    if (clockZurich) clockZurich.textContent = z;
  }
  tickClocks();

  /* ==================================================================
     INQUIRY DRAWER
     ================================================================== */
  var lastFocus = null;
  function openDrawer() {
    lastFocus = document.activeElement;
    backdrop.hidden = false;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    setTimeout(function () { var f = $('#f-name'); if (f) f.focus(); }, 260);
  }
  function closeDrawer() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    setTimeout(function () { if (!drawer.classList.contains('is-open')) backdrop.hidden = true; }, 480);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $('#open-inquiry').addEventListener('click', openDrawer);
  $('#drawer-close').addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);

  var validators = {
    name: function (v) { return v.trim().length >= 2 ? '' : 'REQUIRED — MIN. 2 CHARACTERS'; },
    org: function (v) { return ''; },
    email: function (v) { if (!v.trim()) return 'REQUIRED FIELD'; return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'INVALID EMAIL FORMAT'; },
    type: function (v) { return v ? '' : 'SELECT A PROJECT TYPE'; },
    message: function (v) { return v.trim().length >= 10 ? '' : 'REQUIRED — MIN. 10 CHARACTERS'; }
  };
  var fields = form.querySelectorAll('.field');
  fields.forEach(function (f) {
    var key = f.getAttribute('data-field');
    var input = f.querySelector('input, select, textarea');
    if (!input) return;
    input.addEventListener('input', function () {
      if (f.classList.contains('is-invalid')) {
        var msg = validators[key](input.value);
        f.classList.toggle('is-invalid', !!msg);
        f.querySelector('.field-err').textContent = msg;
      }
    });
    input.addEventListener('change', function () {
      if (f.classList.contains('is-invalid')) {
        var msg = validators[key](input.value);
        f.classList.toggle('is-invalid', !!msg);
        f.querySelector('.field-err').textContent = msg;
      }
    });
  });

  var toastTimer = null;
  function showToast(msg) {
    toastText.textContent = msg;
    toast.hidden = false;
    toast.classList.remove('is-in');
    void toast.offsetWidth;
    toast.classList.add('is-in');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 4600);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = true, firstBad = null;
    fields.forEach(function (f) {
      var key = f.getAttribute('data-field');
      var input = f.querySelector('input, select, textarea');
      if (!input) return;
      var msg = validators[key](input.value);
      f.classList.toggle('is-invalid', !!msg);
      f.querySelector('.field-err').textContent = msg;
      if (msg) { ok = false; if (!firstBad) firstBad = input; }
    });
    if (!ok) { if (firstBad) firstBad.focus(); return; }
    // local-only confirmation (no network request)
    var ref = String(1000 + (Date.now() % 9000));
    form.reset();
    fields.forEach(function (f) { f.classList.remove('is-invalid'); f.querySelector('.field-err').textContent = ''; });
    closeDrawer();
    showToast('INQUIRY LOGGED — REF AXN-2026-' + ref + ' · STORED LOCALLY');
  });

  /* ==================================================================
     NAV
     ================================================================== */
  $$('[data-nav]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var k = a.getAttribute('data-nav');
      var y = k === 'hero' ? 0 : k === 'strata' ? metrics.strataTop : k === 'archive' ? metrics.archiveTop : metrics.colTop;
      e.preventDefault();
      window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    });
  });

  /* ==================================================================
     FALLBACK ?fallback=1 — overlay uses static projector
     ================================================================== */
  function updateFallbackOverlay() {
    if (!isFallback) return;
    // overlay for fallback: hero dims and tags use fallbackProj (phase locked to hero unless scrolled)
    if (state.phase === 'hero' || state.phase === 'strata' || state.phase === 'archive') { /* handled in updateOverlay via currentProj */ }
  }
  $('#fallback-retry').addEventListener('click', function (e) {
    e.preventDefault();
    var url = location.pathname + location.hash;
    location.href = url;
  });

  /* ==================================================================
     MAIN LOOP
     ================================================================== */
  function frame(now) {
    var dt = (now - lastTime) / 1000; lastTime = now;
    frames++;
    updateScrollState();
    if (engine) {
      // parallax smoothing
      engine.user.parX = lerp(engine.user.parX, reduced ? 0 : parTX, 1 - Math.exp(-2.4 * dt));
      engine.user.parY = lerp(engine.user.parY, reduced ? 0 : parTY, 1 - Math.exp(-2.4 * dt));
      applyCamera();
      engine.tick(dt);
      // HUD
      azRead.textContent = (engine._az || 45).toFixed(2) + '°';
      elRead.textContent = (engine._el || 35.264).toFixed(3) + '°';
      var needle = $('#compass-needle');
      if (needle) {
        var azR = (engine._az || 45) * Math.PI / 180, elR = (engine._el || 35.264) * Math.PI / 180;
        var ang = Math.atan2(Math.sin(azR), Math.sin(elR) * Math.cos(azR)) * 180 / Math.PI;
        needle.setAttribute('transform', 'rotate(' + ang.toFixed(1) + ' 32 32)');
      }
      // cursor coords
      if (state.ptrInside && state.phase !== 'colophon') {
        var pt = engine.unprojectPlane(state.ptrX, state.ptrY, 0);
        if (pt) {
          var mx = pt[0] * AX.M_PER_UNIT, mz = pt[2] * AX.M_PER_UNIT;
          var inB = Math.abs(mx) <= 54 && Math.abs(mz) <= 46;
          hudX.textContent = fmtM(mx); hudY.textContent = fmtM(0); hudZ.textContent = fmtM(mz);
          if (!inB) { hudY.textContent = '—'; }
        }
      }
    } else if (isFallback) {
      // build fallback overlay once per phase change
      fallbackProj = fallbackProj || fallbackProjectorFor(W, H);
    }
    updateOverlay();
    requestAnimationFrame(frame);
  }

  /* ==================================================================
     BOOT
     ================================================================== */
  buildOverlay();
  buildArchiveRows();
  renderSheet(null);
  measure();
  setMode('solid', true);
  if (engine) { engine.snapCamera({ tx: 0.6, ty: 5.4, tz: 0.2, viewSize: W <= 720 ? Math.max(20.5, 19.5 / (W / H)) : (W < 1200 ? (H / W) * 36.5 / (2 * 0.46) : 20.5), az: AX.ISO_AZ, el: AX.ISO_EL, fx: W <= 720 ? 0.5 : (W < 1200 ? 0.535 : 0.585), fy: W <= 720 ? 0.47 : 0.49 }); }
  window.addEventListener('scroll', function () { topbar.classList.toggle('is-docked', (window.scrollY || 0) > 24); }, { passive: true });
  var rsT = null;
  window.addEventListener('resize', function () {
    clearTimeout(rsT);
    rsT = setTimeout(onScrollOrResize, 100);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { buildWordmarkDims(); });
  window.addEventListener('load', function () { buildWordmarkDims(); onScrollOrResize(); });

  // first overlay render before rAF to avoid empty flash
  updateScrollState();
  updateOverlay();
  requestAnimationFrame(frame);

  /* ---------- QA / debug hook ---------- */
  window.__AXON__ = {
    get ready() { return engine ? engine.ready : state.fallback; },
    get frames() { return frames; },
    get state() {
      return { phase: state.phase, mode: state.mode, p: state.p, activeLayer: state.activeLayer, selected: state.selected, hovered: state.hovered,
        fallback: state.fallback, explode: engine ? engine.explode : 0, az: engine ? engine._az : AX.ISO_AZ, el: engine ? engine._el : AX.ISO_EL,
        viewSize: engine ? engine._viewSize : null, zoom: engine ? engine.user.zoom : 1, highlight: engine ? engine.highlight : null,
        focusOwner: engine ? engine.focusOwner : null };
    },
    get info() { return engine ? engine.info() : { fallback: true }; },
    get overlay() { return { dims: dims.length, tags: tags.length, layerTags: layerTags.length, heroVisible: hv.hero.style.display !== 'none' }; },
    setMode: setMode, select: selectMonolith, clear: clearSelection
  };
})();
