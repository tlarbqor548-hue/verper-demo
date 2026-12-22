/* MOCKSTAGE — engine.js
   Orthographic isometric mockup renderer on 2D Canvas.
   - Horizontal floating slabs (face in XZ plane) extruded with real thickness and shaded walls
   - 4 frame builders, 4 cameras, 3 art directions, Hyper-Metric drafting overlay
   - Renders identically at live preview and at 4K/6K export (vector re-render, resolution independent) */
(function (global) {
  'use strict';

  const FONT = {
    display: '"Bricolage Grotesque", "Arial Narrow", Arial, sans-serif',
    text: '"Schibsted Grotesk", "Helvetica Neue", Arial, sans-serif',
    mono: '"Spline Sans Mono", "SFMono-Regular", Menlo, monospace'
  };

  const RATIOS = { '16:9': [1600, 900], '4:3': [1600, 1200], '1:1': [1600, 1600], '9:16': [900, 1600] };
  const QUALITY = { hd: { long: 1920, name: 'HD' }, '4k': { long: 3840, name: '4K' }, '6k': { long: 5760, name: '6K' } };

  const CAMERAS = {
    isoL: { name: 'Isometric Left', tag: 'ISO—L', yaw: 45, pitch: 35.264 },
    isoR: { name: 'Isometric Right', tag: 'ISO—R', yaw: -45, pitch: 35.264 },
    hero: { name: 'Hero 3/4 Tilt', tag: '3/4 HERO', yaw: 25, pitch: 27 },
    top: { name: 'Top-Down Flat', tag: 'TOP—FLAT', yaw: -9, pitch: 84 }
  };

  const DEG = Math.PI / 180;
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ------------------------------------------------------------------ utils */
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  function hexRgb(hex) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(function (x) { return x + x; }).join('') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mixRgb(a, b, t) {
    t = clamp(t, 0, 1);
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }
  function rrPath(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
    g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
    g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
    g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r);
    g.closePath();
  }
  function ctext(g, s, x, y, o) {
    o = o || {};
    const size = o.size || 14, weight = o.weight || 500;
    g.font = weight + ' ' + size + 'px ' + FONT[o.family || 'mono'];
    g.fillStyle = o.color || '#000';
    g.textAlign = o.align || 'left';
    g.textBaseline = o.baseline || 'alphabetic';
    const ls = o.ls == null ? 0 : o.ls;
    const hasLs = 'letterSpacing' in g;
    if (hasLs) g.letterSpacing = ls ? ls + 'px' : '0px';
    g.fillText(s, x, y);
    const w = g.measureText(s).width;
    if (hasLs) g.letterSpacing = '0px';
    return w;
  }

  /* ----------------------------------------------------------------- themes */
  const THEMES = {
    blueprint: {
      id: 'blueprint', code: 'A', name: 'Architectural Blueprint',
      bottomBand: 56,
      face: { body: '#0F223C', chrome: '#16335A', rule: 'rgba(140,200,255,0.45)', icon: '#9FD4FF', ink: '#D7EAFF', sub: '#8FB4DA' },
      edge: { dark: [16, 40, 72], light: [74, 128, 190], highlight: 'rgba(150,222,255,0.82)', hw: 1.5 },
      glass: { rgb: [150, 214, 255], a0: 0.10, a1: 0.46, highlight: 'rgba(190,236,255,0.92)', hw: 2.2, contour: null },
      shadow: { rgb: [2, 8, 18], alpha: 0.74, blur: 18, dx: 40, dy: 46 },
      overlay: { ink: 'rgba(196,228,255,0.92)', accent: '#7FE0FF', dim: 'rgba(170,210,245,0.55)' },
      stack: { back: '#1B4A80', backLine: 'rgba(170,222,255,0.5)', midTint: 'rgba(8,26,52,0.40)' }
    },
    titanium: {
      id: 'titanium', code: 'B', name: 'Anodized Titanium',
      bottomBand: 28,
      face: { body: '#D5D9DC', chrome: '#C8CDD1', rule: 'rgba(22,28,34,0.30)', icon: '#2A3238', ink: '#1C2226', sub: '#5B656D' },
      edge: { dark: [104, 111, 118], light: [240, 243, 246], highlight: 'rgba(255,255,255,0.95)', hw: 1.4 },
      glass: { rgb: [150, 180, 204], a0: 0.16, a1: 0.56, highlight: 'rgba(255,255,255,0.98)', hw: 2.2, contour: 'rgba(26,40,52,0.34)' },
      shadow: { rgb: [34, 42, 50], alpha: 0.34, blur: 30, dx: 30, dy: 34 },
      overlay: { ink: 'rgba(28,36,42,0.90)', accent: '#2E6E8E', dim: 'rgba(28,36,42,0.45)' },
      stack: { back: '#AEB5BB', backLine: 'rgba(255,255,255,0.75)', midTint: 'rgba(120,128,136,0.32)' }
    },
    ceramic: {
      id: 'ceramic', code: 'C', name: 'Warm Ceramic / Editorial',
      bottomBand: 50,
      face: { body: '#F6F0E5', chrome: '#EEE6D7', rule: 'rgba(32,29,24,0.30)', icon: '#2A251E', ink: '#211D17', sub: '#7D7263' },
      edge: { dark: [172, 154, 130], light: [252, 247, 238], highlight: 'rgba(255,253,248,0.95)', hw: 1.4 },
      glass: { rgb: [255, 244, 226], a0: 0.20, a1: 0.52, highlight: 'rgba(255,255,252,0.95)', hw: 2.2, contour: 'rgba(110,86,58,0.34)' },
      shadow: { rgb: [46, 34, 22], alpha: 0.46, blur: 14, dx: 44, dy: 52 },
      overlay: { ink: 'rgba(32,29,24,0.90)', accent: '#D8432A', dim: 'rgba(32,29,24,0.42)' },
      stack: { back: '#D8432A', backLine: 'rgba(255,240,228,0.55)', midTint: 'rgba(60,44,26,0.30)' }
    }
  };

  const LIGHT = (function () {
    const v = [-0.42, 0.70, 0.58];
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  })();

  /* ------------------------------------------------------------- projection */
  function makeCam(yawDeg, pitchDeg) {
    const y = yawDeg * DEG, p = pitchDeg * DEG;
    const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p);
    return {
      yaw: yawDeg, pitch: pitchDeg, cy: cy, sy: sy, cp: cp, sp: sp,
      proj: function (x, yy, z) {
        const x1 = x * cy + z * sy;
        const z1 = -x * sy + z * cy;
        const y2 = yy * cp - z1 * sp;
        const z2 = yy * sp + z1 * cp;
        return { x: x1, y: -y2, z: z2 };
      },
      vec: function (x, yy, z) {
        const x1 = x * cy + z * sy;
        const z1 = -x * sy + z * cy;
        const y2 = yy * cp - z1 * sp;
        const z2 = yy * sp + z1 * cp;
        return [x1, y2, z2];
      }
    };
  }
  function resolveCamera(state) {
    const base = CAMERAS[state.camera] || CAMERAS.isoL;
    const orbit = state.orbit || { dx: 0, dy: 0 };
    const yaw = base.yaw + (state.rotation || 0) + (orbit.dx || 0);
    const pitch = clamp(base.pitch + (orbit.dy || 0), 4, 90);
    return { base: base, yaw: yaw, pitch: pitch };
  }

  /* ------------------------------------------------------- rounded outline */
  /* Returns closed outline in (x, z) plane, ordered right → far → left → near.
     Outward normal of an edge = (-dz, dx) normalised. */
  function slabOutline(w, h, r, seg) {
    seg = seg || 7;
    const hw = w / 2, hh = h / 2;
    r = Math.max(0, Math.min(r, hw, hh));
    const pts = [];
    const corners = [
      [hw - r, -hh + r, 0], [-hw + r, -hh + r, 90], [-hw + r, hh - r, 180], [hw - r, hh - r, 270]
    ];
    for (let c = 0; c < 4; c++) {
      const cc = corners[c];
      for (let i = 0; i <= seg; i++) {
        const a = (cc[2] + (90 * i) / seg) * DEG;
        pts.push([cc[0] + Math.cos(a) * r, cc[1] - Math.sin(a) * r]);
      }
    }
    return pts;
  }

  /* -------------------------------------------------------------- textures */
  const texCache = new Map();
  function cacheGet(key, build) {
    if (texCache.has(key)) { const v = texCache.get(key); texCache.delete(key); texCache.set(key, v); return v; }
    const v = build();
    texCache.set(key, v);
    if (texCache.size > 28) { const k = texCache.keys().next().value; texCache.delete(k); }
    return v;
  }

  function drawCover(g, src, x, y, w, h) {
    const sw = src.width, sh = src.height;
    const r = Math.max(w / sw, h / sh);
    const cw = w / r, ch = h / r;
    g.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, x, y, w, h);
  }

  function hairlineFrame(g, W, H, r, T, lw) {
    g.strokeStyle = T.face.rule; g.lineWidth = lw || 1.6;
    rrPath(g, 1, 1, W - 2, H - 2, r - 1); g.stroke();
  }

  const FACE = {
    browser: { w: 1600, h: 1060, r: 22 },
    mobile: { w: 700, h: 1440, r: 96 },
    glass: { w: 1600, h: 1000, r: 30 },
    stack: { w: 1560, h: 1000, r: 28 }
  };

  function composeFace(frame, sourceCanvas, T, ts, variant) {
    const D = FACE[frame];
    const W = D.w, H = D.h, R = D.r;
    const c = makeCanvas(W * ts, H * ts);
    const g = c.getContext('2d');
    g.scale(ts, ts);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';

    if (frame === 'browser') {
      g.fillStyle = T.face.body; g.fillRect(0, 0, W, H);
      const barH = 64;
      g.fillStyle = T.face.chrome; g.fillRect(0, 0, W, barH);
      g.fillStyle = T.face.rule; g.fillRect(0, barH - 1.5, W, 1.5);
      /* minimal chrome: hairline window controls, address pill, hairline toolbar glyphs */
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.arc(40 + i * 30, barH / 2, 8, 0, Math.PI * 2);
        g.strokeStyle = T.face.icon; g.lineWidth = 1.8; g.stroke();
      }
      rrPath(g, 150, 15, 640, 34, 17); g.strokeStyle = T.face.rule; g.lineWidth = 1.6; g.stroke();
      ctext(g, 'mockstage.studio / preview', 174, 37, { family: 'mono', size: 15, weight: 500, color: T.face.sub, ls: 0.4 });
      /* right-side glyphs */
      g.strokeStyle = T.face.icon; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(W - 176, 24); g.lineTo(W - 152, 24); g.lineTo(W - 152, 40); g.lineTo(W - 176, 40); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(W - 126, 32); g.lineTo(W - 98, 32); g.moveTo(W - 112, 18); g.lineTo(W - 112, 46); g.stroke();
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(W - 62, 22 + i * 10, 1.6, 0, Math.PI * 2); g.fillStyle = T.face.icon; g.fill(); }
      /* screen */
      g.save(); g.beginPath(); g.rect(0, barH, W, H - barH); g.clip();
      drawCover(g, sourceCanvas, 0, barH, W, H - barH);
      g.restore();
      hairlineFrame(g, W, H, R, T, 1.6);
      return c;
    }

    if (frame === 'mobile') {
      g.fillStyle = T.face.body; g.fillRect(0, 0, W, H);
      /* subtle body edge shade */
      const bg = g.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, 'rgba(255,255,255,0.22)'); bg.addColorStop(0.5, 'rgba(255,255,255,0)'); bg.addColorStop(1, 'rgba(0,0,0,0.08)');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.save(); rrPath(g, 14, 14, W - 28, H - 28, 84); g.clip();
      drawCover(g, sourceCanvas, 14, 14, W - 28, H - 28);
      g.restore();
      g.strokeStyle = T.face.rule; g.lineWidth = 2;
      rrPath(g, 14, 14, W - 28, H - 28, 84); g.stroke();
      /* dynamic island */
      g.fillStyle = '#090A0C';
      rrPath(g, W / 2 - 88, 42, 176, 38, 19); g.fill();
      g.beginPath(); g.arc(W / 2 + 56, 61, 8, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,255,255,0.20)'; g.lineWidth = 1.6; g.stroke();
      hairlineFrame(g, W, H, R, T, 2.2);
      return c;
    }

    if (frame === 'glass') {
      g.save(); rrPath(g, 0, 0, W, H, R); g.clip();
      drawCover(g, sourceCanvas, 0, 0, W, H);
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,0.42)'; g.lineWidth = 3;
      rrPath(g, 7, 7, W - 14, H - 14, R - 6); g.stroke();
      hairlineFrame(g, W, H, R, T, 1.8);
      return c;
    }

    /* stack */
    if (variant === 'front') {
      g.fillStyle = T.face.body; g.fillRect(0, 0, W, H);
      g.save(); rrPath(g, 14, 14, W - 28, H - 28, 18); g.clip();
      drawCover(g, sourceCanvas, 14, 14, W - 28, H - 28);
      g.restore();
      g.strokeStyle = T.face.rule; g.lineWidth = 1.6;
      rrPath(g, 14, 14, W - 28, H - 28, 18); g.stroke();
      hairlineFrame(g, W, H, R, T, 1.8);
      return c;
    }
    if (variant === 'mid') {
      g.fillStyle = T.face.body; g.fillRect(0, 0, W, H);
      g.save();
      const okFilter = 'filter' in g;
      if (okFilter) g.filter = 'saturate(0.45) brightness(0.86)';
      rrPath(g, 12, 12, W - 24, H - 24, 18); g.clip();
      drawCover(g, sourceCanvas, 12, 12, W - 24, H - 24);
      if (okFilter) g.filter = 'none';
      g.restore();
      g.fillStyle = T.stack.midTint; rrPath(g, 0, 0, W, H, R); g.fill();
      g.strokeStyle = T.stack.backLine; g.lineWidth = 1.4;
      rrPath(g, 12, 12, W - 24, H - 24, 18); g.stroke();
      hairlineFrame(g, W, H, R, T, 1.6);
      return c;
    }
    /* back panel */
    g.fillStyle = T.stack.back; g.fillRect(0, 0, W, H);
    g.strokeStyle = T.stack.backLine; g.lineWidth = 1.2;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo((W / 6) * i, 0); g.lineTo((W / 6) * i, H); g.stroke(); }
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, (H / 4) * i); g.lineTo(W, (H / 4) * i); g.stroke(); }
    g.strokeStyle = T.stack.backLine; g.lineWidth = 2;
    rrPath(g, 20, 20, W - 40, H - 40, 14); g.stroke();
    ctext(g, 'LAYER — 03', 48, 72, { family: 'mono', size: 22, weight: 600, color: T.stack.backLine, ls: 3 });
    hairlineFrame(g, W, H, R, T, 1.4);
    return c;
  }

  /* glass glaze texture (pane floating above the image) */
  function composeGlassGlaze(ts) {
    const W = 1600, H = 1000;
    const c = makeCanvas(W * ts, H * ts);
    const g = c.getContext('2d');
    g.scale(ts, ts);
    const grad = g.createLinearGradient(0, 0, W * 0.7, H);
    grad.addColorStop(0, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.32, 'rgba(255,255,255,0.03)');
    grad.addColorStop(0.58, 'rgba(255,255,255,0.10)');
    grad.addColorStop(1, 'rgba(255,255,255,0.02)');
    rrPath(g, 0, 0, W, H, 30); g.fillStyle = grad; g.fill();
    /* diagonal specular streak */
    g.save(); g.beginPath(); rrPath(g, 0, 0, W, H, 30); g.clip();
    g.translate(760, 480); g.rotate(-0.46);
    const sg = g.createLinearGradient(0, -420, 0, 420);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.42, 'rgba(255,255,255,0.02)');
    sg.addColorStop(0.55, 'rgba(255,255,255,0.24)');
    sg.addColorStop(0.68, 'rgba(255,255,255,0.03)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg; g.fillRect(-1500, -420, 3000, 840);
    g.restore();
    /* crisp inner rim highlight */
    g.strokeStyle = 'rgba(255,255,255,0.62)'; g.lineWidth = 4;
    rrPath(g, 8, 8, W - 16, H - 16, 24); g.stroke();
    return c;
  }

  /* --------------------------------------------------------------- scene build */
  function buildScene(state, texScale) {
    const T = THEMES[state.direction] || THEMES.blueprint;
    const frame = state.frame;
    const ts = Math.round(texScale * 20) / 20;
    const srcKey = state.source + (state.source === 'upload' && state.upload ? ':' + state.upload.id : '');
    const slabs = [];
    const guides = [];

    function getSrc(pxW) {
      if (state.source === 'upload' && state.upload) return state.upload.canvas;
      return global.MSSamples.get(state.source, pxW);
    }

    if (frame === 'browser') {
      const D = FACE.browser;
      const tex = cacheGet(['browser', srcKey, T.id, ts].join('|'), function () {
        return composeFace('browser', getSrc(Math.round(1600 * ts)), T, ts);
      });
      slabs.push({ cx: 0, cy: 0, cz: 0, w: D.w, h: D.h, d: 68, r: D.r, tex: tex, texW: D.w, texH: D.h, solid: true });
    } else if (frame === 'mobile') {
      const D = FACE.mobile;
      const tex = cacheGet(['mobile', srcKey, T.id, ts].join('|'), function () {
        return composeFace('mobile', getSrc(Math.round(672 * ts)), T, ts);
      });
      slabs.push({ cx: 0, cy: 0, cz: 0, w: D.w, h: D.h, d: 58, r: D.r, tex: tex, texW: D.w, texH: D.h, solid: true });
    } else if (frame === 'glass') {
      const D = FACE.glass;
      const tex = cacheGet(['glass', srcKey, T.id, ts].join('|'), function () {
        return composeFace('glass', getSrc(Math.round(1600 * ts)), T, ts);
      });
      const glaze = cacheGet(['glaze', ts].join('|'), function () { return composeGlassGlaze(ts); });
      slabs.push({ cx: 0, cy: 0, cz: 0, w: D.w, h: D.h, d: 128, r: D.r, tex: tex, texW: D.w, texH: D.h, glass: true });
      slabs.push({ cx: 0, cy: 52, cz: 0, w: D.w, h: D.h, d: 8, r: D.r, tex: glaze, texW: D.w, texH: D.h, glass: true, pane: true });
    } else if (frame === 'stack') {
      const D = FACE.stack;
      const front = cacheGet(['stack-f', srcKey, T.id, ts].join('|'), function () {
        return composeFace('stack', getSrc(Math.round(1500 * ts)), T, ts, 'front');
      });
      const mid = cacheGet(['stack-m', srcKey, T.id, ts].join('|'), function () {
        return composeFace('stack', getSrc(Math.round(1500 * ts)), T, ts, 'mid');
      });
      const back = cacheGet(['stack-b', srcKey, T.id, ts].join('|'), function () {
        return composeFace('stack', getSrc(Math.round(1500 * ts)), T, ts, 'back');
      });
      slabs.push({ cx: 340, cy: 0, cz: -600, w: D.w, h: D.h, d: 34, r: D.r, tex: back, texW: D.w, texH: D.h, solid: true, layer: 2 });
      slabs.push({ cx: 170, cy: 0, cz: -300, w: D.w, h: D.h, d: 34, r: D.r, tex: mid, texW: D.w, texH: D.h, solid: true, layer: 1 });
      slabs.push({ cx: 0, cy: 0, cz: 0, w: D.w, h: D.h, d: 46, r: D.r, tex: front, texW: D.w, texH: D.h, solid: true, layer: 0 });
      /* dashed layer guides at two corners */
      const inset = 46;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) {
        guides.push([
          [s[0] * (D.w / 2 - inset), 10, s[1] * (D.h / 2 - inset)],
          [170 + s[0] * (D.w / 2 - inset), 10, -300 + s[1] * (D.h / 2 - inset)],
          [340 + s[0] * (D.w / 2 - inset), 10, -600 + s[1] * (D.h / 2 - inset)]
        ]);
      });
    }

    slabs.forEach(function (s) {
      s.outline = slabOutline(s.w, s.h, s.r, s.w > 1200 ? 8 : 7);
      s.depth = 0;
    });
    return { T: T, slabs: slabs, guides: guides, frame: frame };
  }

  /* ------------------------------------------------------------------- fit */
  function computeFit(scene, cam, W, H, pad, userScale) {
    let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    scene.slabs.forEach(function (s) {
      for (let i = 0; i < s.outline.length; i++) {
        const p = s.outline[i];
        for (let k = 0; k < 2; k++) {
          const q = cam.proj(s.cx + p[0], s.cy - (k ? s.d : 0), s.cz + p[1]);
          if (q.x < minx) minx = q.x; if (q.x > maxx) maxx = q.x;
          if (q.y < miny) miny = q.y; if (q.y > maxy) maxy = q.y;
        }
      }
    });
    const band = scene.T.bottomBand;
    const topBand = 84;
    const areaH = H - band - topBand;
    const fitW = W * (1 - 2 * pad), fitH = areaH * (1 - 2 * pad);
    const bw = maxx - minx, bh = maxy - miny;
    const scale = Math.min(fitW / bw, fitH / bh) * userScale;
    const tx = W / 2 - ((minx + maxx) / 2) * scale;
    const ty = topBand + areaH / 2 - ((miny + maxy) / 2) * scale;
    return {
      scale: scale, tx: tx, ty: ty,
      bbox: { left: minx * scale + tx, right: maxx * scale + tx, top: miny * scale + ty, bottom: maxy * scale + ty }
    };
  }

  /* -------------------------------------------------------------- background */
  function paintBlueprint(g, T, W, H, out) {
    const u = clamp(W / 1600, 0.7, 1);
    const bg = g.createLinearGradient(0, 0, W * 0.35, H);
    bg.addColorStop(0, '#0B1E3A'); bg.addColorStop(0.55, '#0D2546'); bg.addColorStop(1, '#091729');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const rg = g.createRadialGradient(W * 0.5, (H - T.bottomBand) * 0.46, 30, W * 0.5, (H - T.bottomBand) * 0.46, W * 0.56);
    rg.addColorStop(0, 'rgba(84,156,255,0.20)'); rg.addColorStop(1, 'rgba(84,156,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);

    /* drafting grid inside sheet */
    g.save();
    g.beginPath(); g.rect(22, 22, W - 44, H - 44); g.clip();
    g.lineWidth = 1;
    for (let x = 22; x < W; x += 40) {
      const major = (Math.round(x - 22) % 200) === 0;
      g.strokeStyle = major ? 'rgba(130,188,255,0.12)' : 'rgba(130,188,255,0.052)';
      g.beginPath(); g.moveTo(x + 0.5, 22); g.lineTo(x + 0.5, H - 22); g.stroke();
    }
    for (let y = 22; y < H; y += 40) {
      const major = (Math.round(y - 22) % 200) === 0;
      g.strokeStyle = major ? 'rgba(130,188,255,0.12)' : 'rgba(130,188,255,0.052)';
      g.beginPath(); g.moveTo(22, y + 0.5); g.lineTo(W - 22, y + 0.5); g.stroke();
    }
    g.restore();

    /* sheet border + inner rule */
    g.strokeStyle = 'rgba(160,212,255,0.50)'; g.lineWidth = 1.5; g.strokeRect(22.75, 22.75, W - 45.5, H - 45.5);
    g.strokeStyle = 'rgba(160,212,255,0.16)'; g.lineWidth = 1; g.strokeRect(30.75, 30.75, W - 61.5, H - 61.5);

    /* corner registration ticks */
    g.strokeStyle = 'rgba(160,212,255,0.7)'; g.lineWidth = 1.4;
    [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22]].forEach(function (c) {
      g.beginPath(); g.moveTo(c[0] - 12, c[1]); g.lineTo(c[0] + 12, c[1]); g.moveTo(c[0], c[1] - 12); g.lineTo(c[0], c[1] + 12); g.stroke();
    });

    /* rulers */
    g.fillStyle = 'rgba(170,212,250,0.50)';
    for (let x = 62, i = 0; x < W - 42; x += 100, i++) {
      g.fillRect(x, 30, 1, i % 2 === 0 ? 9 : 5);
    }
    for (let y = 62, i = 0; y < H - 42; y += 100, i++) {
      g.fillRect(30, y, i % 2 === 0 ? 9 : 5, 1);
    }

    /* ghost sheet code */
    ctext(g, 'A·01', W - 42, H * 0.45, { family: 'display', size: 270 * clamp(W / 1600, 0.55, 1), weight: 700, color: 'rgba(150,205,255,0.045)', align: 'right', ls: -6 });

    /* header */
    ctext(g, 'MOCKSTAGE® — STRUCTURAL MOCKUP SERIES', 56, 70, { family: 'mono', size: 16 * u, weight: 600, color: 'rgba(208,233,255,0.94)', ls: 2.4 });
    ctext(g, 'SHEET A-01 · ORTHOGRAPHIC PROJECTION · 30° ISO', 56, 94, { family: 'mono', size: 13 * u, weight: 500, color: 'rgba(160,205,245,0.66)', ls: 1.6 });
    ctext(g, 'SCALE 1 : 1 · UNIT PX', W - 56, 70, { family: 'mono', size: 15 * u, weight: 600, color: 'rgba(208,233,255,0.94)', ls: 2, align: 'right' });
    ctext(g, 'REV 1.0 · 2026.12', W - 56, 94, { family: 'mono', size: 13 * u, weight: 500, color: 'rgba(160,205,245,0.66)', ls: 1.6, align: 'right' });

    /* footer title block */
    const fh = T.bottomBand, fy = H - 22 - fh, fx0 = 22, fx1 = W - 22, fw = fx1 - fx0;
    g.fillStyle = 'rgba(5,15,30,0.80)'; g.fillRect(fx0, fy, fw, fh);
    g.fillStyle = 'rgba(150,214,255,0.55)'; g.fillRect(fx0, fy, fw, 1.5);
    const c1 = fx0 + fw * 0.36, c2 = fx0 + fw * 0.72;
    g.fillStyle = 'rgba(150,214,255,0.35)'; g.fillRect(c1, fy, 1, fh); g.fillRect(c2, fy, 1, fh);
    const narrow = W < 1100;
    const fs = narrow ? 11.5 : 14, ls = narrow ? 1.0 : 1.5, ty = fy + fh / 2 + fs * 0.36;
    ctext(g, 'PROJECT — MOCKSTAGE', fx0 + 18, ty, { family: 'mono', size: fs, weight: 500, color: 'rgba(206,231,255,0.88)', ls: ls });
    ctext(g, narrow ? 'SHEET A-01 — BLUEPRINT' : 'SHEET A-01 — ARCHITECTURAL BLUEPRINT', c1 + 18, ty, { family: 'mono', size: fs, weight: 500, color: 'rgba(206,231,255,0.88)', ls: ls });
    ctext(g, (out.w + ' × ' + out.h + ' PX · PNG RGBA').replace(/(\d)(?=(\d{3})+)/g, '$1,'), fx1 - 18, ty, { family: 'mono', size: fs, weight: 600, color: 'rgba(150,222,255,0.95)', ls: ls, align: 'right' });
  }

  function paintTitanium(g, T, W, H, out) {
    const u = clamp(W / 1600, 0.7, 1);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#E7E9EB'); bg.addColorStop(0.52, '#D4D7DA'); bg.addColorStop(1, '#BCC1C5');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    /* studio sweep highlight */
    const rg = g.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.42, W * 0.62);
    rg.addColorStop(0, 'rgba(255,255,255,0.72)'); rg.addColorStop(0.55, 'rgba(255,255,255,0.16)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);

    /* faint brushed streaks (procedural pattern, cheap) */
    if (!paintTitanium._tile) {
      const t = makeCanvas(4, 6); const tg = t.getContext('2d');
      tg.fillStyle = 'rgba(255,255,255,0.055)'; tg.fillRect(0, 0, 4, 1);
      tg.fillStyle = 'rgba(20,26,32,0.035)'; tg.fillRect(0, 3, 4, 1);
      paintTitanium._tile = t;
    }
    const pat = g.createPattern(paintTitanium._tile, 'repeat');
    g.fillStyle = pat; g.fillRect(0, 0, W, H);

    /* bottom sweep shading */
    const sg = g.createLinearGradient(0, H * 0.72, 0, H);
    sg.addColorStop(0, 'rgba(30,38,46,0)'); sg.addColorStop(1, 'rgba(30,38,46,0.16)');
    g.fillStyle = sg; g.fillRect(0, H * 0.72, W, H * 0.28);

    /* precision bezel frame */
    g.strokeStyle = 'rgba(24,30,36,0.22)'; g.lineWidth = 1.2; g.strokeRect(22.75, 22.75, W - 45.5, H - 45.5);

    /* left calibration rail */
    const rx = 52;
    g.strokeStyle = 'rgba(24,30,36,0.28)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(rx, 96); g.lineTo(rx, H - 96); g.stroke();
    for (let y = 96, i = 0; y <= H - 96; y += 40, i++) {
      const l = i % 4 === 0 ? 14 : 7;
      g.beginPath(); g.moveTo(rx, y + 0.5); g.lineTo(rx + l, y + 0.5); g.stroke();
    }

    /* headings */
    ctext(g, 'MS—01 / ANODIZED TITANIUM', 92, 68, { family: 'mono', size: 15 * u, weight: 600, color: 'rgba(24,30,36,0.88)', ls: 2.4 });
    ctext(g, 'STUDIO SERIES · CNC 6061 · SPECIMEN', 92, 91, { family: 'mono', size: 12.5 * u, weight: 500, color: 'rgba(24,30,36,0.52)', ls: 1.7 });
    ctext(g, 'MOCKSTAGE°', W - 56, 72, { family: 'display', size: 26 * u, weight: 700, color: 'rgba(20,26,32,0.92)', ls: 0.6, align: 'right' });
    ctext(g, 'SER. 0041 — SHEET 02', W - 56, 96, { family: 'mono', size: 12.5 * u, weight: 500, color: 'rgba(24,30,36,0.52)', ls: 1.7, align: 'right' });
    ctext(g, 'PRECISION OBJECT PLATE · ORTHOGRAPHIC', 92, H - 42, { family: 'mono', size: 12.5 * u, weight: 500, color: 'rgba(24,30,36,0.55)', ls: 1.7 });
    ctext(g, (out.w + ' × ' + out.h + ' PX').replace(/(\d)(?=(\d{3})+)/g, '$1,'), W - 56, H - 42, { family: 'mono', size: 12.5 * u, weight: 600, color: 'rgba(24,30,36,0.7)', ls: 1.7, align: 'right' });
  }

  function paintCeramic(g, T, W, H, out) {
    const u = clamp(W / 1600, 0.7, 1);
    const bg = g.createRadialGradient(W * 0.36, H * 0.34, 30, W * 0.5, H * 0.5, W * 0.85);
    bg.addColorStop(0, '#F8F2E8'); bg.addColorStop(0.5, '#EFE6D6'); bg.addColorStop(1, '#E1D3BE');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    /* paper grain tile */
    if (!paintCeramic._tile) {
      const t = makeCanvas(180, 180), tg = t.getContext('2d');
      let seed = 20261222;
      const rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      for (let i = 0; i < 1600; i++) {
        const x = Math.floor(rnd() * 60) * 3, y = Math.floor(rnd() * 60) * 3;
        tg.fillStyle = rnd() > 0.5 ? 'rgba(60,42,22,0.055)' : 'rgba(255,250,240,0.07)';
        tg.fillRect(x, y, 3, 3);
      }
      paintCeramic._tile = t;
    }
    g.fillStyle = g.createPattern(paintCeramic._tile, 'repeat'); g.fillRect(0, 0, W, H);

    /* warm corner vignette */
    const vg = g.createRadialGradient(W * 0.5, H * 0.48, W * 0.32, W * 0.5, H * 0.5, W * 0.82);
    vg.addColorStop(0, 'rgba(80,56,30,0)'); vg.addColorStop(1, 'rgba(80,56,30,0.16)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);

    /* ghost letterform */
    ctext(g, 'No.3', W - 30, H * 0.44, { family: 'display', size: 300 * clamp(W / 1600, 0.5, 1), weight: 800, color: 'rgba(32,29,24,0.055)', align: 'right', ls: -10 });

    /* editorial header */
    g.fillStyle = '#D8432A'; g.fillRect(56, 46, 60, 6);
    ctext(g, 'MOCKSTAGE — OBJECT STUDY No. 03', 56, 90, { family: 'mono', size: 15 * u, weight: 600, color: 'rgba(32,29,24,0.9)', ls: 2.4 });
    ctext(g, 'Warm ceramic & editorial paper · isometric series', 56, 114, { family: 'text', size: 15 * u, weight: 500, color: 'rgba(32,29,24,0.62)', ls: 0.2 });
    ctext(g, 'DIRECTION C', W - 56, 90, { family: 'mono', size: 14 * u, weight: 600, color: 'rgba(32,29,24,0.86)', ls: 2.2, align: 'right' });
    ctext(g, '2026.12 — SHEET 03 / 04', W - 56, 114, { family: 'mono', size: 13 * u, weight: 500, color: 'rgba(32,29,24,0.55)', ls: 1.8, align: 'right' });

    /* footer band */
    const fy = H - 22 - T.bottomBand;
    g.fillStyle = 'rgba(32,29,24,0.9)'; g.fillRect(56, fy, W - 112, 1.4);
    const ty = fy + 34;
    ctext(g, 'ISOMETRIC OBJECT STUDY — 30°', 56, ty, { family: 'mono', size: 13 * u, weight: 600, color: 'rgba(32,29,24,0.86)', ls: 2 });
    ctext(g, (out.w + ' × ' + out.h + ' PX').replace(/(\d)(?=(\d{3})+)/g, '$1,'), W - 56, ty, { family: 'mono', size: 13 * u, weight: 600, color: 'rgba(32,29,24,0.86)', ls: 2, align: 'right' });
  }

  const PAINTERS = { blueprint: paintBlueprint, titanium: paintTitanium, ceramic: paintCeramic };

  /* --------------------------------------------------------------- drawing */
  function drawShadow(g, scene, cam, fit, T, strength, k) {
    if (strength <= 0.01) return;
    const sh = T.shadow;
    const dx = sh.dx * (0.55 + 0.45 * strength);
    const dy = sh.dy * (0.55 + 0.45 * strength);
    const blur = sh.blur * k;
    const canBlur = ('filter' in g);
    g.save();
    if (canBlur) g.filter = 'blur(' + blur.toFixed(1) + 'px)';
    g.fillStyle = 'rgba(' + sh.rgb[0] + ',' + sh.rgb[1] + ',' + sh.rgb[2] + ',' + (sh.alpha * strength * (canBlur ? 1 : 0.6)).toFixed(3) + ')';
    scene.slabs.forEach(function (s) {
      if (s.pane) return;
      const layerShift = s.layer != null ? (2 - s.layer) * 0 : 0;
      g.beginPath();
      for (let i = 0; i < s.outline.length; i++) {
        const p = s.outline[i];
        const q = cam.proj(s.cx + p[0], s.cy - s.d, s.cz + p[1]);
        const X = fit.tx + q.x * fit.scale + dx + layerShift;
        const Y = fit.ty + q.y * fit.scale + dy + layerShift;
        if (i === 0) g.moveTo(X, Y); else g.lineTo(X, Y);
      }
      g.closePath();
      g.fill();
    });
    g.restore();
  }

  function drawGuides(g, scene, cam, fit, T) {
    if (!scene.guides.length) return;
    g.save();
    g.strokeStyle = T.overlay.accent; g.globalAlpha = 0.6; g.lineWidth = 1.3; g.setLineDash([6, 6]);
    scene.guides.forEach(function (line) {
      g.beginPath();
      line.forEach(function (pt, i) {
        const q = cam.proj(pt[0], pt[1], pt[2]);
        const X = fit.tx + q.x * fit.scale, Y = fit.ty + q.y * fit.scale;
        if (i === 0) g.moveTo(X, Y); else g.lineTo(X, Y);
      });
      g.stroke();
    });
    g.restore();
  }

  function drawSlab(g, s, cam, fit, T, k) {
    const out = s.outline, n = out.length;
    const pt = function (i, bottom) {
      const q = cam.proj(s.cx + out[i][0], s.cy - (bottom ? s.d : 0), s.cz + out[i][1]);
      return [fit.tx + q.x * fit.scale, fit.ty + q.y * fit.scale];
    };
    const top = [], bot = [];
    for (let i = 0; i < n; i++) { top.push(pt(i, false)); bot.push(pt(i, true)); }

    /* bottom face (backstop) */
    g.beginPath();
    bot.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
    g.closePath();
    if (s.glass || s.pane) g.fillStyle = 'rgba(' + T.glass.rgb[0] + ',' + T.glass.rgb[1] + ',' + T.glass.rgb[2] + ',' + (T.glass.a0 * 0.6).toFixed(3) + ')';
    else g.fillStyle = mixRgb(T.edge.dark, T.edge.light, 0.05);
    g.fill();

    /* walls */
    const dark = T.edge.dark, light = T.edge.light;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const dx = out[j][0] - out[i][0], dz = out[j][1] - out[i][1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len; /* outward normal in XZ */
      const nv = cam.vec(nx, 0, nz);
      const ndl = Math.max(0, nv[0] * LIGHT[0] + nv[1] * LIGHT[1] + nv[2] * LIGHT[2]);
      if (s.glass || s.pane) {
        const a0 = T.glass.a0 + T.glass.a1 * ndl;
        const grad = g.createLinearGradient(top[i][0], top[i][1], bot[i][0], bot[i][1]);
        grad.addColorStop(0, 'rgba(' + T.glass.rgb[0] + ',' + T.glass.rgb[1] + ',' + T.glass.rgb[2] + ',' + clamp(a0, 0, 1).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(' + T.glass.rgb[0] + ',' + T.glass.rgb[1] + ',' + T.glass.rgb[2] + ',' + clamp(a0 * 0.32, 0, 1).toFixed(3) + ')');
        g.fillStyle = grad; g.strokeStyle = grad;
      } else {
        const col = mixRgb(dark, light, Math.pow(ndl, 0.85));
        g.fillStyle = col; g.strokeStyle = col;
      }
      g.beginPath();
      g.moveTo(top[i][0], top[i][1]); g.lineTo(top[j][0], top[j][1]);
      g.lineTo(bot[j][0], bot[j][1]); g.lineTo(bot[i][0], bot[i][1]);
      g.closePath();
      g.fill();
      g.lineWidth = 0.9; g.stroke();
    }

    if (s.glass || s.pane) {
      /* refraction line along the bottom edge of the glass + silhouette contour on light themes */
      g.beginPath();
      bot.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
      g.closePath();
      if (T.glass.contour) { g.strokeStyle = T.glass.contour; g.lineWidth = 1.5; g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,0.34)'; g.lineWidth = 1.6; g.stroke();
    }

    /* top face */
    g.save();
    g.beginPath();
    top.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
    g.closePath();
    g.clip();
    const TL = cam.proj(s.cx - s.w / 2, s.cy, s.cz - s.h / 2);
    const TR = cam.proj(s.cx + s.w / 2, s.cy, s.cz - s.h / 2);
    const BL = cam.proj(s.cx - s.w / 2, s.cy, s.cz + s.h / 2);
    const tlx = fit.tx + TL.x * fit.scale, tly = fit.ty + TL.y * fit.scale;
    const a = ((TR.x - TL.x) * fit.scale) / s.texW, b = ((TR.y - TL.y) * fit.scale) / s.texW;
    const c = ((BL.x - TL.x) * fit.scale) / s.texH, d = ((BL.y - TL.y) * fit.scale) / s.texH;
    g.transform(a, b, c, d, tlx, tly);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(s.tex, 0, 0, s.texW, s.texH);
    g.restore();

    /* rim highlight */
    g.beginPath();
    top.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
    g.closePath();
    g.strokeStyle = s.glass || s.pane ? T.glass.highlight : T.edge.highlight;
    g.lineWidth = s.glass || s.pane ? T.glass.hw : T.edge.hw;
    g.lineJoin = 'round';
    g.stroke();

    if (s.pane) {
      /* thin inner contour on the floating pane */
      g.strokeStyle = 'rgba(255,255,255,0.30)'; g.lineWidth = 1.1;
      const so = slabOutline(s.w - 30, s.h - 30, Math.max(4, s.r - 12), 6);
      g.beginPath();
      for (let i = 0; i < so.length; i++) {
        const q = cam.proj(s.cx + so[i][0], s.cy, s.cz + so[i][1]);
        const X = fit.tx + q.x * fit.scale, Y = fit.ty + q.y * fit.scale;
        if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
      }
      g.closePath(); g.stroke();
    }
  }

  /* ----------------------------------------------------------- metric overlay */
  function drawOverlay(g, T, W, H, bbox, camInfo, state, out) {
    const ink = T.overlay.ink, acc = T.overlay.accent, dim = T.overlay.dim;
    const band = T.bottomBand;
    const fmt = function (n) { return String(n).replace(/(\d)(?=(\d{3})+)/g, '$1,'); };
    const toPxX = function (x) { return Math.round((x / W) * out.w); };
    const toPxY = function (y) { return Math.round((y / H) * out.h); };
    const F = function (size, weight) { g.font = (weight || 500) + ' ' + size + 'px ' + FONT.mono; };
    const ot = function (s, x, y, o) { return ctext(g, s, x, y, Object.assign({ family: 'mono', color: ink, ls: 1.1 }, o || {})); };
    g.save();
    g.lineCap = 'butt';

    /* plate registration crosses removed to keep the drafting field clean */

    /* bbox corner crosshairs + coordinates */
    const corners = [[bbox.left, bbox.top], [bbox.right, bbox.top], [bbox.left, bbox.bottom], [bbox.right, bbox.bottom]];
    g.strokeStyle = acc; g.lineWidth = 1.5;
    corners.forEach(function (c) {
      g.beginPath();
      g.moveTo(c[0] - 13, c[1]); g.lineTo(c[0] + 13, c[1]);
      g.moveTo(c[0], c[1] - 13); g.lineTo(c[0], c[1] + 13);
      g.stroke();
    });
    g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 1.2;
    corners.forEach(function (c) {
      g.beginPath(); g.arc(c[0], c[1], 4, 0, Math.PI * 2); g.stroke();
    });
    const fs = clamp(W / 1600 * 17, 12, 17);
    const lab = function (s, x, y, align) { ot(s, x, y, { size: fs, weight: 500, align: align || 'left' }); };
    lab('X ' + toPxX(bbox.left) + ' · Y ' + toPxY(bbox.top), bbox.left + 18, bbox.top - 10, 'left');
    lab('X ' + toPxX(bbox.right) + ' · Y ' + toPxY(bbox.top), bbox.right - 18, bbox.top - 10, 'right');
    lab('X ' + toPxX(bbox.left) + ' · Y ' + toPxY(bbox.bottom), bbox.left + 18, bbox.bottom + 26, 'left');
    lab('X ' + toPxX(bbox.right) + ' · Y ' + toPxY(bbox.bottom), bbox.right - 18, bbox.bottom + 26, 'right');

    /* horizontal dimension (width) */
    const limitY = H - 22 - band - 16;
    const yD = Math.min(bbox.bottom + 54, limitY);
    g.strokeStyle = ink; g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(bbox.left, bbox.bottom + 12); g.lineTo(bbox.left, yD + 10);
    g.moveTo(bbox.right, bbox.bottom + 12); g.lineTo(bbox.right, yD + 10);
    g.stroke();
    const wLabel = 'W ' + fmt(out.w) + ' PX · ' + state.ratio;
    F(fs + 1.5, 600);
    const hasLs = 'letterSpacing' in g; if (hasLs) g.letterSpacing = '1.4px';
    const tw = g.measureText(wLabel).width; if (hasLs) g.letterSpacing = '0px';
    const cx = (bbox.left + bbox.right) / 2;
    const gap = tw / 2 + 20;
    g.lineWidth = 1.6; g.strokeStyle = ink;
    g.beginPath();
    g.moveTo(bbox.left, yD); g.lineTo(cx - gap, yD);
    g.moveTo(cx + gap, yD); g.lineTo(bbox.right, yD);
    g.moveTo(bbox.left, yD - 8); g.lineTo(bbox.left, yD + 8);
    g.moveTo(bbox.right, yD - 8); g.lineTo(bbox.right, yD + 8);
    g.stroke();
    /* arrowheads */
    g.fillStyle = ink;
    g.beginPath(); g.moveTo(bbox.left, yD); g.lineTo(bbox.left + 12, yD - 4.5); g.lineTo(bbox.left + 12, yD + 4.5); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(bbox.right, yD); g.lineTo(bbox.right - 12, yD - 4.5); g.lineTo(bbox.right - 12, yD + 4.5); g.closePath(); g.fill();
    ctext(g, wLabel, cx, yD + (fs + 1.5) * 0.36, { family: 'mono', size: fs + 1.5, weight: 600, color: ink, ls: 1.4, align: 'center' });

    /* vertical dimension (height) — label centred on a broken line */
    const hLabel = 'H ' + fmt(out.h) + ' PX';
    F(fs + 1.5, 600); if (hasLs) g.letterSpacing = '1.4px';
    const th = g.measureText(hLabel).width; if (hasLs) g.letterSpacing = '0px';
    const xD = Math.min(bbox.right + Math.max(46, th / 2 + 20), W - 26 - th / 2);
    g.strokeStyle = ink; g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(bbox.right + 12, bbox.top); g.lineTo(xD + 10, bbox.top);
    g.moveTo(bbox.right + 12, bbox.bottom); g.lineTo(xD + 10, bbox.bottom);
    g.stroke();
    const cyM = (bbox.top + bbox.bottom) / 2;
    const hgap = (fs + 1.5) * 0.95;
    g.lineWidth = 1.6; g.strokeStyle = ink;
    g.beginPath();
    g.moveTo(xD, bbox.top); g.lineTo(xD, cyM - hgap);
    g.moveTo(xD, cyM + hgap); g.lineTo(xD, bbox.bottom);
    g.moveTo(xD - 8, bbox.top); g.lineTo(xD + 8, bbox.top);
    g.moveTo(xD - 8, bbox.bottom); g.lineTo(xD + 8, bbox.bottom);
    g.stroke();
    g.fillStyle = ink;
    g.beginPath(); g.moveTo(xD, bbox.top); g.lineTo(xD - 4.5, bbox.top + 12); g.lineTo(xD + 4.5, bbox.top + 12); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(xD, bbox.bottom); g.lineTo(xD - 4.5, bbox.bottom - 12); g.lineTo(xD + 4.5, bbox.bottom - 12); g.closePath(); g.fill();
    ctext(g, hLabel, xD, cyM + (fs + 1.5) * 0.36, { family: 'mono', size: fs + 1.5, weight: 600, color: ink, ls: 1.4, align: 'center' });

    /* angle callout anchored inside the top-left of the bounding box (always clear sky) */
    const av = camInfo.axis; /* {dx, dy} screen unit direction of world +X */
    const ang = Math.atan2(av.dy, av.dx); /* screen radians, y down */
    const ox = bbox.left, oy = bbox.top + 20;
    const L1 = 40;
    const rArc = 22;
    g.strokeStyle = acc; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + L1, oy); g.stroke();
    g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.cos(ang) * L1, oy + Math.sin(ang) * L1); g.stroke();
    g.beginPath(); g.arc(ox, oy, rArc, Math.min(0, ang), Math.max(0, ang)); g.stroke();
    ctext(g, camInfo.note, ox + L1 + 14, oy + 5, { family: 'mono', size: fs + 1.5, weight: 600, color: acc, ls: 1.2, align: 'left' });

    g.restore();
  }

  /* ------------------------------------------------------------------ render */
  function renderToCanvas(canvas, state, k, opts) {
    opts = opts || {};
    const ratio = RATIOS[state.ratio] || RATIOS['16:9'];
    const W = ratio[0], H = ratio[1];
    const outW = Math.round((QUALITY[state.quality] || QUALITY['4k']).long * W / 1600);
    const outH = Math.round((QUALITY[state.quality] || QUALITY['4k']).long * H / 1600);
    const out = { w: outW, h: outH };

    const pxW = Math.max(1, Math.round(W * k)), pxH = Math.max(1, Math.round(H * k));
    if (canvas.width !== pxW || canvas.height !== pxH) { canvas.width = pxW; canvas.height = pxH; }
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, pxW, pxH);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';

    const texScale = opts.texScale || clamp(k * 1.15, 1, 2.6);
    const scene = buildScene(state, texScale);
    const T = scene.T;
    const camInfo = resolveCamera(state);
    const cam = makeCam(camInfo.yaw, camInfo.pitch);

    /* fit */
    const pad = clamp(state.padding == null ? 0.1 : state.padding, 0, 0.3);
    const fit = computeFit(scene, cam, W, H, pad, state.scale || 1);

    /* sort slabs far → near */
    scene.slabs.forEach(function (s) {
      const q = cam.proj(s.cx, s.cy, s.cz);
      s.depth = q.z;
    });
    scene.slabs.sort(function (a, b) { return a.depth - b.depth; });

    if (!state.transparent) {
      const painter = PAINTERS[T.id] || paintBlueprint;
      painter(g, T, W, H, out);
    }

    drawShadow(g, scene, cam, fit, T, state.shadow == null ? 0.8 : state.shadow, k);
    drawGuides(g, scene, cam, fit, T);

    scene.slabs.forEach(function (s) { drawSlab(g, s, cam, fit, T, k); });

    if (state.metric) {
      /* camera axis note */
      const ax = cam.vec(1, 0, 0);
      const axis = { dx: ax[0], dy: -ax[1] };
      let note;
      if (camInfo.base === CAMERAS.isoL || camInfo.base === CAMERAS.isoR) {
        if (Math.abs((state.rotation || 0) + (state.orbit ? state.orbit.dx : 0)) < 0.5 && Math.abs((state.orbit ? state.orbit.dy : 0)) < 0.5) {
          note = Math.abs(Math.round(Math.atan2(axis.dy, axis.dx) / DEG)) + '° ISO';
        } else {
          note = 'YAW ' + Math.round(camInfo.yaw) + '° · PITCH ' + Math.round(camInfo.pitch) + '°';
        }
      } else if (camInfo.base === CAMERAS.top) {
        note = 'TOP ' + Math.round(camInfo.pitch) + '°';
      } else {
        note = 'YAW ' + Math.round(camInfo.yaw) + '° · PITCH ' + Math.round(camInfo.pitch) + '°';
      }
      drawOverlay(g, T, W, H, fit.bbox, { axis: axis, note: note }, state, out);
    }

    g.setTransform(1, 0, 0, 1, 0, 0);
    return { W: W, H: H, out: out, bbox: fit.bbox };
  }

  global.MSEngine = {
    THEMES: THEMES, CAMERAS: CAMERAS, RATIOS: RATIOS, QUALITY: QUALITY,
    resolveCamera: resolveCamera, renderToCanvas: renderToCanvas
  };
})(typeof window !== 'undefined' ? window : this);
