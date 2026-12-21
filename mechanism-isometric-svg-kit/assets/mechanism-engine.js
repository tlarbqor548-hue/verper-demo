/* ============================================================================
   MECHANISM — Isometric Exploded View Engine · v1.0
   Pure vanilla JS. No dependencies. No network requests.
   ----------------------------------------------------------------------------
   • True 30° isometric (orthographic) projection of 3D polygon geometry
   • Explode factor 0–100 %, part hover / click inspector, callout leaders
   • Engineering dimension layer (overall height, ΔZ travel, datum diameter)
   • Themes: Drafting Vellum · Blueprint · Obsidian CAD
   • One-click standalone SVG export (fonts embedded on export)
   ========================================================================== */
(function (global) {
  'use strict';

  var COS30 = Math.cos(Math.PI / 6);   // 0.8660254 — horizontal foreshortening
  var SIN30 = 0.5;                     // vertical foreshortening
  var TAU = Math.PI * 2;
  // asset folder this script was loaded from (works for /, plates/ and file:// alike)
  var SCRIPT_SRC = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var ASSET_BASE = SCRIPT_SRC.replace(/[^/]*$/, '');

  /* ------------------------------------------------------------------ palette */
  var PALETTES = {
    vellum: {
      name: 'VELLUM',
      bg: '#F2EFE8', ink: '#141413', muted: '#6B6559', rule: '#C4BCAC', faint: '#DDD6C7',
      accent: '#E03A1E', accent2: '#1B4DFF',
      hi: '#FFFFFF', lo: '#3A362E', mix: 0.55,
      stroke: '#141413', strokeOp: 0.78,
      grid: '#B4AC9B', gridOp: 0.5,
      roles: {
        base: '#E1DACB', light: '#EAE4D8', metal: '#B9B1A1', dark: '#403C35',
        brass: '#D2A04B', copper: '#C47B4A', silicon: '#5A564E', pcb: '#33403A',
        glass: '#C9E0EF', accent: '#E03A1E', gold: '#D8B04C', steel: '#A7A9AA'
      }
    },
    blueprint: {
      name: 'BLUEPRINT',
      bg: '#0B224D', ink: '#E8F1FF', muted: '#93B2E6', rule: '#2E5499', faint: '#143469',
      accent: '#5CE1FF', accent2: '#FFD166',
      hi: '#CFE6FF', lo: '#03102B', mix: 0.5,
      stroke: '#BFD9FF', strokeOp: 0.82,
      grid: '#3B66B5', gridOp: 0.55,
      roles: {
        base: '#173C77', light: '#1E4889', metal: '#2C5EA9', dark: '#0A2148',
        brass: '#3E84D8', copper: '#2F6FC4', silicon: '#0D2C5E', pcb: '#123566',
        glass: '#63D2F2', accent: '#5CE1FF', gold: '#9AD9FF', steel: '#4C84D2'
      }
    },
    obsidian: {
      name: 'OBSIDIAN',
      bg: '#0D0F12', ink: '#ECEAE4', muted: '#8F8B82', rule: '#2E3238', faint: '#1A1D22',
      accent: '#FF6B2B', accent2: '#E8E2D4',
      hi: '#D6DAE2', lo: '#000000', mix: 0.42,
      stroke: '#D9D5CC', strokeOp: 0.72,
      grid: '#3B4049', gridOp: 0.55,
      roles: {
        base: '#22262D', light: '#2D333C', metal: '#454C58', dark: '#0B0D10',
        brass: '#8E6C35', copper: '#8C5330', silicon: '#333942', pcb: '#1B2822',
        glass: '#7FB6D8', accent: '#FF6B2B', gold: '#B08A3C', steel: '#5C6470'
      }
    }
  };

  /* ------------------------------------------------------------- color helpers */
  function hex2rgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgb2hex(r, g, b) {
    function f(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? '0' : '') + n.toString(16); }
    return '#' + f(r) + f(g) + f(b);
  }
  function mixHex(a, b, t) {
    var A = hex2rgb(a), B = hex2rgb(b);
    return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  function shadeHex(base, lit, pal) {
    if (lit >= 0) return mixHex(base, pal.hi, Math.min(1, lit * pal.mix));
    return mixHex(base, pal.lo, Math.min(1, -lit * pal.mix));
  }
  function fmt(n) { var v = Math.round(n * 100) / 100; return (v === 0 ? 0 : v).toString(); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ----------------------------------------------------------------- geometry */
  function normalOf(pts) {
    // Newell's method — robust for non-convex polygons
    var nx = 0, ny = 0, nz = 0, n = pts.length;
    for (var i = 0; i < n; i++) {
      var a = pts[i], b = pts[(i + 1) % n];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    var l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  }
  function faceLit(n) {
    // viewer sits at (+x, +y, +z): top brightest, +x mid, +y (left) darkest
    return 0.62 * n[2] + 0.26 * n[0] - 0.40 * n[1];
  }
  function centroid3(pts) {
    var x = 0, y = 0, z = 0;
    for (var i = 0; i < pts.length; i++) { x += pts[i][0]; y += pts[i][1]; z += pts[i][2]; }
    var n = pts.length || 1;
    return [x / n, y / n, z / n];
  }
  function tag(faces, role) {
    for (var i = 0; i < faces.length; i++) faces[i].role = role;
    return faces;
  }
  function merge() {
    var out = [];
    for (var i = 0; i < arguments.length; i++) out = out.concat(arguments[i]);
    return out;
  }

  var G = {
    merge: merge,
    circle: function (r, n, cx, cy, phase) {
      n = n || 40; cx = cx || 0; cy = cy || 0; phase = phase || 0;
      var out = [];
      for (var i = 0; i < n; i++) {
        var a = phase + (i / n) * TAU;
        out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      return out;
    },
    rect: function (x0, y0, x1, y1) {
      return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    },
    rectC: function (cx, cy, w, d) {
      return [[cx - w / 2, cy - d / 2], [cx + w / 2, cy - d / 2], [cx + w / 2, cy + d / 2], [cx - w / 2, cy + d / 2]];
    },
    rotRect: function (cx, cy, w, d, ang) {
      var c = Math.cos(ang), s = Math.sin(ang), base = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
      return base.map(function (p) { return [cx + p[0] * c - p[1] * s, cy + p[0] * s + p[1] * c]; });
    },
    rotPoly: function (poly, cx, cy, ang) {
      var c = Math.cos(ang), s = Math.sin(ang);
      return poly.map(function (p) {
        var x = p[0] - cx, y = p[1] - cy;
        return [cx + x * c - y * s, cy + x * s + y * c];
      });
    },
    sectorRing: function (cx, cy, rO, rI, a0, a1, n) {
      n = n || 24;
      var out = [];
      for (var i = 0; i <= n; i++) {
        var a = a0 + (a1 - a0) * (i / n);
        out.push([cx + Math.cos(a) * rO, cy + Math.sin(a) * rO]);
      }
      for (var j = n; j >= 0; j--) {
        var b = a0 + (a1 - a0) * (j / n);
        out.push([cx + Math.cos(b) * rI, cy + Math.sin(b) * rI]);
      }
      return out;
    },
    extrude: function (poly, z0, z1) {
      var faces = [];
      faces.push({ pts: poly.map(function (p) { return [p[0], p[1], z1]; }) });
      faces.push({ pts: poly.slice().reverse().map(function (p) { return [p[0], p[1], z0]; }) });
      for (var i = 0; i < poly.length; i++) {
        var a = poly[i], b = poly[(i + 1) % poly.length];
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-6) continue;
        faces.push({ pts: [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]] });
      }
      return faces;
    },
    box: function (x0, y0, z0, x1, y1, z1) {
      return G.extrude(G.rect(x0, y0, x1, y1), z0, z1);
    },
    boxC: function (cx, cy, w, d, z0, z1) {
      return G.extrude(G.rectC(cx, cy, w, d), z0, z1);
    },
    annulus: function (cx, cy, rO, rI, z0, z1, n) {
      n = n || 40;
      var faces = [];
      var o = G.circle(rO, n, cx, cy), inn = G.circle(rI, n, cx, cy);
      faces.push({ pts: o.map(function (p) { return [p[0], p[1], z1]; }), holes: [inn.map(function (p) { return [p[0], p[1], z1]; })] });
      faces.push({ pts: o.slice().reverse().map(function (p) { return [p[0], p[1], z0]; }), holes: [inn.slice().reverse().map(function (p) { return [p[0], p[1], z0]; })] });
      for (var i = 0; i < n; i++) {
        var j = (i + 1) % n;
        faces.push({ pts: [[o[i][0], o[i][1], z0], [o[j][0], o[j][1], z0], [o[j][0], o[j][1], z1], [o[i][0], o[i][1], z1]] });
        faces.push({ pts: [[inn[j][0], inn[j][1], z0], [inn[i][0], inn[i][1], z0], [inn[i][0], inn[i][1], z1], [inn[j][0], inn[j][1], z1]] });
      }
      return faces;
    },
    frustum: function (cx, cy, r0, r1, z0, z1, n, caps) {
      n = n || 40;
      var faces = [];
      var a = G.circle(r0, n, cx, cy), b = G.circle(r1, n, cx, cy);
      if (caps !== false) {
        faces.push({ pts: a.slice().reverse().map(function (p) { return [p[0], p[1], z0]; }) });
      }
      faces.push({ pts: b.map(function (p) { return [p[0], p[1], z1]; }) });
      for (var i = 0; i < n; i++) {
        var j = (i + 1) % n;
        faces.push({ pts: [[a[i][0], a[i][1], z0], [a[j][0], a[j][1], z0], [b[j][0], b[j][1], z1], [b[i][0], b[i][1], z1]] });
      }
      return faces;
    },
    lens: function (cx, cy, r, z0, z1, ratio, n) {
      ratio = ratio || 0.62; n = n || 36;
      var zm = (z0 + z1) / 2, rt = r * ratio;
      var faces = [];
      faces.push({ pts: G.circle(rt, n, cx, cy).reverse().map(function (p) { return [p[0], p[1], z0]; }) });
      faces = faces.concat(G.frustum(cx, cy, rt, r, z0, zm, n, false));
      faces = faces.concat(G.frustum(cx, cy, r, rt, zm, z1, n, false));
      faces.push({ pts: G.circle(rt, n, cx, cy).map(function (p) { return [p[0], p[1], z1]; }) });
      return faces;
    },
    dome: function (cx, cy, r, z0, h, rings, n) {
      rings = rings || 4; n = n || 36;
      var faces = [], prevR = r, prevZ = z0;
      for (var k = 1; k <= rings; k++) {
        var th = (k / rings) * (Math.PI / 2);
        var rr = r * Math.cos(th), zz = z0 + h * Math.sin(th);
        faces = faces.concat(G.frustum(cx, cy, prevR, rr, prevZ, zz, n, false));
        prevR = rr; prevZ = zz;
      }
      faces.push({ pts: G.circle(Math.max(prevR, r * 0.04), n, cx, cy).map(function (p) { return [p[0], p[1], prevZ]; }) });
      return faces;
    },
    gearPoly: function (cx, cy, rTip, rRoot, teeth, rot) {
      rot = rot || 0;
      var pts = [], step = TAU / teeth;
      for (var i = 0; i < teeth; i++) {
        var a = rot + i * step;
        pts.push([cx + Math.cos(a) * rRoot, cy + Math.sin(a) * rRoot]);
        pts.push([cx + Math.cos(a + step * 0.18) * rTip, cy + Math.sin(a + step * 0.18) * rTip]);
        pts.push([cx + Math.cos(a + step * 0.34) * rTip, cy + Math.sin(a + step * 0.34) * rTip]);
        pts.push([cx + Math.cos(a + step * 0.52) * rRoot, cy + Math.sin(a + step * 0.52) * rRoot]);
      }
      return pts;
    },
    gear: function (cx, cy, rTip, rRoot, teeth, z0, z1, rot) {
      return G.extrude(G.gearPoly(cx, cy, rTip, rRoot, teeth, rot), z0, z1);
    },
    frameBox: function (cx, cy, ow, od, iw, id, z0, z1) {
      var t = (ow - iw) / 2, u = (od - id) / 2;
      return merge(
        G.box(cx - ow / 2, cy + id / 2, z0, cx + ow / 2, cy + od / 2, z1),
        G.box(cx - ow / 2, cy - od / 2, z0, cx + ow / 2, cy - id / 2, z1),
        G.box(cx - ow / 2, cy - id / 2, z0, cx - iw / 2, cy + id / 2, z1),
        G.box(cx + iw / 2, cy - id / 2, z0, cx + ow / 2, cy + id / 2, z1),
        t, u
      );
    },
    loft: function (polyA, zA, polyB, zB) {
      var faces = [], n = polyA.length;
      faces.push({ pts: polyB.map(function (p) { return [p[0], p[1], zB]; }) });
      faces.push({ pts: polyA.slice().reverse().map(function (p) { return [p[0], p[1], zA]; }) });
      for (var i = 0; i < n; i++) {
        var j = (i + 1) % n;
        faces.push({ pts: [[polyA[i][0], polyA[i][1], zA], [polyA[j][0], polyA[j][1], zA], [polyB[j][0], polyB[j][1], zB], [polyB[i][0], polyB[i][1], zB]] });
      }
      return faces;
    },
    remap: function (faces, fn) {
      return faces.map(function (f) {
        var o = { pts: f.pts.map(fn) };
        if (f.holes) o.holes = f.holes.map(function (h) { return h.map(fn); });
        if (f.role) o.role = f.role;
        return o;
      });
    },
    rod: function (a, b, r, n, caps) {
      n = n || 20;
      var ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2];
      var L = Math.hypot(ax, ay, az) || 1;
      var d = [ax / L, ay / L, az / L];
      var ref = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      // u = normalize(cross(d, ref)); v = cross(d, u)
      var ux = d[1] * ref[2] - d[2] * ref[1], uy = d[2] * ref[0] - d[0] * ref[2], uz = d[0] * ref[1] - d[1] * ref[0];
      var ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      var vx = d[1] * uz - d[2] * uy, vy = d[2] * ux - d[0] * uz, vz = d[0] * uy - d[1] * ux;
      var A = [], B = [];
      for (var i = 0; i < n; i++) {
        var t = (i / n) * TAU, c = Math.cos(t) * r, s = Math.sin(t) * r;
        var ox = ux * c + vx * s, oy = uy * c + vy * s, oz = uz * c + vz * s;
        A.push([a[0] + ox, a[1] + oy, a[2] + oz]);
        B.push([b[0] + ox, b[1] + oy, b[2] + oz]);
      }
      var faces = [];
      if (caps !== false) {
        faces.push({ pts: A.slice().reverse() });
        faces.push({ pts: B.slice() });
      }
      for (var k = 0; k < n; k++) {
        var j = (k + 1) % n;
        faces.push({ pts: [A[k], A[j], B[j], B[k]] });
      }
      return faces;
    },
    helix: function (cx, cy, r, z0, z1, turns, nPerTurn, phase) {
      var pts = [], N = turns * nPerTurn; phase = phase || 0;
      for (var i = 0; i <= N; i++) {
        var t = i / N, a = phase + t * turns * TAU;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z0 + (z1 - z0) * t]);
      }
      return pts;
    },
    ringPath2D: function (cx, cy, r, n, z) {
      var pts = G.circle(r, n || 32, cx, cy).map(function (p) { return [p[0], p[1], z]; });
      pts.push(pts[0]);
      return pts;
    },
    crossPoly: function (w, s) {
      return [[-w, -s], [w, -s], [w, -w], [s, -w], [s, w], [w, w], [w, s], [-w, s], [-w, w], [-s, w], [-s, -w], [-w, -w]];
    }
  };

  /* ------------------------------------------------------- plate registration */
  var PLATES = {};
  function register(plate) {
    plate.__prep = null;
    PLATES[plate.id] = plate;
    return plate;
  }
  function get(id) { return PLATES[id]; }

  function prepPlate(plate) {
    if (plate.__prep) return plate.__prep;
    var parts = [];
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    function acc(pts, ox, oy, oz) {
      for (var i = 0; i < pts.length; i++) {
        var x = pts[i][0] + ox, y = pts[i][1] + oy, z = pts[i][2] + oz;
        var sx = (x - y) * COS30, sy = (x + y) * SIN30 - z;
        if (sx < minX) minX = sx; if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy; if (sy > maxY) maxY = sy;
      }
    }

    plate.parts.forEach(function (p, idx) {
      var role = p.role || 'base';
      var ex = p.explode || [0, 0, 0];
      var faces = [];
      var zLo = Infinity, zHi = -Infinity;

      p.faces.forEach(function (fc) {
        var raw = Array.isArray(fc) ? { pts: fc } : fc;
        if (!raw.pts || !raw.pts.length) return;
        var pts = raw.pts.map(function (q) { return [q[0], q[1], q[2]]; });
        var lit = faceLit(normalOf(pts));
        var fRole = raw.role || role;
        var fOp = raw.op != null ? raw.op : (p.opacity != null ? p.opacity : (fRole === 'glass' ? 0.42 : 1));
        faces.push({
          pts: pts,
          holes: raw.holes ? raw.holes.map(function (h) { return h.map(function (q) { return [q[0], q[1], q[2]]; }); }) : null,
          lit: lit,
          role: fRole,
          op: fOp,
          c: centroid3(pts)
        });
        acc(pts, 0, 0, 0); acc(pts, ex[0], ex[1], ex[2]);
        for (var i = 0; i < pts.length; i++) { if (pts[i][2] < zLo) zLo = pts[i][2]; if (pts[i][2] > zHi) zHi = pts[i][2]; }
      });

      var lines = (p.lines || []).map(function (ln) {
        var o = Array.isArray(ln) ? { pts: ln } : ln;
        acc(o.pts, 0, 0, 0); acc(o.pts, ex[0], ex[1], ex[2]);
        for (var i = 0; i < o.pts.length; i++) { if (o.pts[i][2] < zLo) zLo = o.pts[i][2]; if (o.pts[i][2] > zHi) zHi = o.pts[i][2]; }
        return { pts: o.pts, width: o.width || 1.4, role: o.role || role, c: centroid3(o.pts), closed: !!o.closed };
      });

      var anchor = p.anchor ? p.anchor.slice() : null;
      if (!anchor) {
        // default: centroid of the top-most face
        var top = faces[0];
        for (var f = 1; f < faces.length; f++) if (faces[f].c[2] > top.c[2]) top = faces[f];
        anchor = top.c.slice();
      }
      var asx = (anchor[0] - anchor[1]) * COS30;
      var side = p.side || (asx < 0 ? 'L' : 'R');

      parts.push({
        idx: idx, id: p.id, code: p.code || ('P' + (idx + 1)), name: p.name || p.id, lname: p.lname || p.name || p.id, sub: p.sub || '',
        material: p.material || '', tolerance: p.tolerance || '', mass: p.mass || '', note: p.note || '',
        role: role, opacity: p.opacity != null ? p.opacity : null, explode: ex,
        faces: faces, lines: lines, anchor: anchor, side: side, noLabel: !!p.noLabel,
        zLo: zLo, zHi: zHi
      });
    });

    var width = maxX - minX, height = maxY - minY;
    var maxDz = 0;
    parts.forEach(function (p) { if (p.explode[2] > maxDz) maxDz = p.explode[2]; });

    var prep = {
      parts: parts,
      bounds: { minX: minX, minY: minY, maxX: maxX, maxY: maxY, w: width, h: height },
      travel: plate.travel != null ? plate.travel : maxDz,
      count: parts.length
    };
    plate.__prep = prep;
    return prep;
  }

  /* ------------------------------------------------------------------ metrics */
  function computeMetrics(inst) {
    var prep = inst.prep, state = inst.state, plate = inst.plate, thumb = inst.thumb;
    var b = prep.bounds;
    var W = Math.max(1, b.w), H = Math.max(1, b.h);
    var stageEl = inst.els.stage || inst.els.svg.parentElement || inst.els.svg;
    var sw = Math.max(200, Math.round(stageEl.clientWidth || 800));
    var sh = Math.max(200, Math.round(stageEl.clientHeight || sw * 0.72));
    var compact = sw < 620;

    var hasLabels = !thumb && state.labels;
    var labelPx = compact ? 9.6 : 10.6;
    var subPx = compact ? 0 : 8.0;
    var maxLabelW = 0;
    if (!thumb) {
      prep.parts.forEach(function (p) {
        if (p.noLabel) return;
        var txt = compact ? p.code : (p.code + '  ' + p.lname);
        var l1 = txt.length * labelPx * 0.62;
        var l2 = (!compact && p.sub) ? p.sub.length * subPx * 0.60 : 0;
        if (l1 > maxLabelW) maxLabelW = l1;
        if (l2 > maxLabelW) maxLabelW = l2;
      });
    }
    var topPx = thumb ? 0 : 48;
    var botPx = thumb ? 0 : 76;
    var padConst = compact ? 26 : 26;
    var midX = (b.minX + b.maxX) / 2, midY = (b.minY + b.maxY) / 2;
    var vb, fs, k, padX;

    if (thumb) {
      var pad = Math.max(W, H) * 0.055;
      vb = { x: b.minX - pad, y: b.minY - pad, w: W + 2 * pad, h: H + 2 * pad };
      fs = vb.w / sw;
      padX = pad;
    } else {
      var Lpx = hasLabels ? (maxLabelW + padConst + (compact ? 12 : 14)) : 28;
      var availW = Math.max(60, sw - 2 * Lpx);
      var availH = Math.max(60, sh - topPx - botPx);
      k = Math.min(availW / W, availH / H);
      fs = 1 / k;
      var sheetW = sw * fs, sheetH = sh * fs;
      var shiftY = ((botPx - topPx) / 2) * fs;
      vb = { x: midX - sheetW / 2, y: midY - sheetH / 2 + shiftY, w: sheetW, h: sheetH };
      padX = Lpx * fs;
    }
    var inset = thumb ? 0 : 9 * fs;
    var frame = { x: vb.x + inset, y: vb.y + inset, w: vb.w - 2 * inset, h: vb.h - 2 * inset };
    var tbW = Math.min(frame.w * 0.60, 340 * fs), tbH = 46 * fs;
    var tb = { x: frame.x + frame.w - tbW, y: frame.y + frame.h - tbH, w: tbW, h: tbH };

    return {
      sw: sw, sh: sh, compact: compact, fs: fs, vb: vb, frame: frame, k: k || (1 / fs), tb: tb,
      labelPx: labelPx, subPx: subPx, hasLabels: hasLabels, maxLabelW: maxLabelW,
      full: b, padX: padX
    };
  }

  /* ------------------------------------------------------------ svg helpers */
  function fontFam(name) { return name + ', sans-serif'; }

  function pathFromPts(pts2, close) {
    var d = '';
    for (var i = 0; i < pts2.length; i++) {
      d += (i ? 'L' : 'M') + fmt(pts2[i][0]) + ' ' + fmt(pts2[i][1]);
    }
    return d + (close ? 'Z' : '');
  }

  /* ------------------------------------------------------------------- paint */
  function paint(inst) {
    var prep = inst.prep, state = inst.state, plate = inst.plate, m = inst.metrics, els = inst.els, thumb = inst.thumb;
    var pal = PALETTES[state.theme] || PALETTES.vellum;
    var f = state.factor;
    var fs = m.fs, vb = m.vb, fr = m.frame;
    var active = state.hovered || state.selected;
    var wire = !!state.wire;

    /* ---- collect drawable items ------------------------------------------ */
    var items = [];
    var seq = 0;
    for (var pi = 0; pi < prep.parts.length; pi++) {
      var part = prep.parts[pi];
      var ox = part.explode[0] * f, oy = part.explode[1] * f, oz = part.explode[2] * f;
      var dimmed = active && part.id !== active;
      var isAct = active && part.id === active;

      for (var fi = 0; fi < part.faces.length; fi++) {
        var face = part.faces[fi];
        var pop = face.op * (dimmed ? 0.13 : 1);
        var pts2 = new Array(face.pts.length);
        for (var q = 0; q < face.pts.length; q++) {
          var x = face.pts[q][0] + ox, y = face.pts[q][1] + oy, z = face.pts[q][2] + oz;
          pts2[q] = [(x - y) * COS30, (x + y) * SIN30 - z];
        }
        var holes2 = null;
        if (face.holes) {
          holes2 = face.holes.map(function (h) {
            return h.map(function (pt) {
              var hx = pt[0] + ox, hy = pt[1] + oy, hz = pt[2] + oz;
              return [(hx - hy) * COS30, (hx + hy) * SIN30 - hz];
            });
          });
        }
        var depth = face.c[0] + ox + face.c[1] + oy + face.c[2] + oz;
        items.push({ k: 0, part: part, d: depth, s: seq++, pts: pts2, holes: holes2, lit: face.lit, role: face.role, op: pop, partOp: part.opacity, act: isAct, dim: dimmed });
      }
      for (var li = 0; li < part.lines.length; li++) {
        var ln = part.lines[li];
        var lpts = new Array(ln.pts.length);
        for (var w = 0; w < ln.pts.length; w++) {
          var lx = ln.pts[w][0] + ox, ly = ln.pts[w][1] + oy, lz = ln.pts[w][2] + oz;
          lpts[w] = [(lx - ly) * COS30, (lx + ly) * SIN30 - lz];
        }
        var ldepth = ln.c[0] + ox + ln.c[1] + oy + ln.c[2] + oz;
        items.push({ k: 1, part: part, d: ldepth, s: seq++, pts: lpts, role: ln.role, width: ln.width, op: dimmed ? 0.16 : (part.opacity != null ? part.opacity : 1), act: isAct, dim: dimmed });
      }
    }

    /* ---- layered painter order: parts in array order, faces by depth ----- */
    var out = [];

    // background
    out.push('<rect x="' + fmt(vb.x) + '" y="' + fmt(vb.y) + '" width="' + fmt(vb.w) + '" height="' + fmt(vb.h) + '" fill="' + pal.bg + '"/>');

    // iso ground grid + world axes (behind everything)
    out.push(gridLayer(plate, pal, m, thumb));

    // frame + header + title block
    if (!thumb) out.push(chromeLayer(plate, pal, m, thumb));

    // parts — iterate part by part, faces sorted by depth inside a part
    var pointerDeg = -1;
    var zTopExploded = -Infinity;
    for (var pj = 0; pj < prep.parts.length; pj++) {
      var pt = prep.parts[pj];
      var arr = items.filter(function (it) { return it.part === pt; });
      arr.sort(function (a, b) { return (a.d - b.d) || (a.s - b.s); });
      var chunk = [];
      for (var ii = 0; ii < arr.length; ii++) {
        var it = arr[ii];
        if (it.k === 0) {
          var d = pathFromPts(it.pts, true);
          if (it.holes) for (var hh = 0; hh < it.holes.length; hh++) d += pathFromPts(it.holes[hh], true);
          var fill, stroke, sw, sop;
          if (wire) {
            fill = 'none';
            stroke = it.act ? pal.accent : pal.stroke;
            sw = it.act ? 1.8 : 1;
            sop = 1;
          } else {
            var base = pal.roles[it.role] || pal.roles.base;
            fill = shadeHex(base, it.lit, pal);
            stroke = pal.stroke;
            sw = 1;
            sop = pal.strokeOp;
            if (it.role === 'glass') { stroke = mixHex(pal.stroke, base, 0.55); sop = pal.strokeOp * 0.62; }
            else if (Math.abs(it.lit) < 0.5) { sop = pal.strokeOp * 0.66; }
            if (it.act) { stroke = pal.accent; sw = 1.6; sop = 1; }
          }
          chunk.push('<path d="' + d + '" fill="' + fill + '"' + (it.holes ? ' fill-rule="evenodd"' : '') +
            ' stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linejoin="round"' +
            ' stroke-opacity="' + fmt(sop) + '" opacity="' + fmt(it.op) +
            '" vector-effect="non-scaling-stroke" data-part="' + it.part.id + '"/>');
        } else {
          var col = wire ? (it.act ? pal.accent : pal.stroke) : (it.act ? pal.accent : shadeHex(pal.roles[it.role] || pal.roles.base, 0.2, pal));
          chunk.push('<path d="' + pathFromPts(it.pts, false) + '" fill="none" stroke="' + col + '" stroke-width="' + fmt(it.width * (wire ? 1 : 1.15)) +
            '" stroke-linecap="round" stroke-linejoin="round" opacity="' + fmt(it.op) +
            '" vector-effect="non-scaling-stroke" data-part="' + it.part.id + '"/>');
        }
      }
      out.push('<g data-part="' + pt.id + '">' + chunk.join('') + '</g>');
    }

    // centerline axis
    out.push(axisLayer(plate, prep, pal, m, f));

    // callout labels
    if (!thumb && state.labels) out.push(labelsLayer(plate, prep, pal, m, state, active, f));

    // dimensions
    if (!thumb && state.dims) out.push(dimsLayer(plate, prep, pal, m, state, f));

    // title block — always on top, opaque, like a real drafting sheet
    if (!thumb) out.push(titleLayer(plate, pal, m));

    els.svg.setAttribute('viewBox', fmt(vb.x) + ' ' + fmt(vb.y) + ' ' + fmt(vb.w) + ' ' + fmt(vb.h));
    els.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    els.svg.innerHTML = out.join('');
    els.svg.setAttribute('data-theme', state.theme);
    if (wire) els.svg.setAttribute('class', (els.svg.baseClass || (els.svg.baseClass = els.svg.getAttribute('class') || 'mech-svg')) + ' is-wire');
    else els.svg.setAttribute('class', (els.svg.baseClass || (els.svg.baseClass = els.svg.getAttribute('class') || 'mech-svg')));

    updateUI(inst, active);
  }

  /* --------------------------------------------------------------- svg layers */
  function chromeLayer(plate, pal, m, thumb) {
    var fs = m.fs, vb = m.vb, fr = m.frame;
    var s = [];
    var mono = 'Chivo Mono, monospace';
    var disp = 'Chakra Petch, sans-serif';

    // inner frame
    s.push('<rect x="' + fmt(fr.x) + '" y="' + fmt(fr.y) + '" width="' + fmt(fr.w) + '" height="' + fmt(fr.h) + '" fill="none" stroke="' + pal.rule + '" stroke-width="1" vector-effect="non-scaling-stroke"/>');

    // corner registration marks
    var cl = 12 * fs, off = 3 * fs;
    var corners = [[fr.x, fr.y, 1, 1], [fr.x + fr.w, fr.y, -1, 1], [fr.x, fr.y + fr.h, 1, -1], [fr.x + fr.w, fr.y + fr.h, -1, -1]];
    corners.forEach(function (c) {
      var x = c[0], y = c[1], dx = c[2], dy = c[3];
      s.push('<path d="M' + fmt(x + dx * off) + ' ' + fmt(y + dy * (off + cl)) + 'V' + fmt(y + dy * off) + 'H' + fmt(x + dx * (off + cl)) + '" fill="none" stroke="' + pal.ink + '" stroke-width="1" vector-effect="non-scaling-stroke"/>');
    });

    // ruler ticks along top & left edge of frame
    var tick = '', step = 22 * fs, i;
    for (i = 1; fr.x + i * step < fr.x + fr.w - 4 * fs; i++) {
      var tx = fr.x + i * step, th = (i % 5 === 0) ? 7 * fs : 4 * fs;
      tick += 'M' + fmt(tx) + ' ' + fmt(fr.y) + 'v' + fmt(th);
    }
    for (i = 1; fr.y + i * step < fr.y + fr.h - 4 * fs; i++) {
      var ty = fr.y + i * step, tw = (i % 5 === 0) ? 7 * fs : 4 * fs;
      tick += 'M' + fmt(fr.x) + ' ' + fmt(ty) + 'h' + fmt(tw);
    }
    s.push('<path d="' + tick + '" fill="none" stroke="' + pal.rule + '" stroke-width="1" opacity="0.8" vector-effect="non-scaling-stroke"/>');

    // header (top-left, inside frame)
    var hx = fr.x + 14 * fs, hy = fr.y + 26 * fs;
    var headFs = m.compact ? 11.5 : 13;
    s.push('<text x="' + fmt(hx) + '" y="' + fmt(hy) + '" font-family="' + disp + '" font-weight="600" font-size="' + fmt(headFs * fs) + '" letter-spacing="' + fmt(0.8 * fs) + '" fill="' + pal.ink + '">PLATE ' + plate.no + ' — ' + plate.title.toUpperCase() + '</text>');
    s.push('<text x="' + fmt(hx) + '" y="' + fmt(hy + 15 * fs) + '" font-family="' + mono + '" font-size="' + fmt((m.compact ? 7.4 : 8.4) * fs) + '" letter-spacing="' + fmt(0.4 * fs) + '" fill="' + pal.muted + '">' + (plate.subtitle || '').toUpperCase() + '</text>');
    // top-right sheet code (desktop only — compact sheets keep the header single-column)
    if (!m.compact) {
      s.push('<text x="' + fmt(fr.x + fr.w - 14 * fs) + '" y="' + fmt(hy) + '" text-anchor="end" font-family="' + mono + '" font-size="' + fmt(8.4 * fs) + '" letter-spacing="' + fmt(0.5 * fs) + '" fill="' + pal.muted + '">DWG ' + plate.sheet + ' · REV ' + (plate.rev || 'A') + '</text>');
      s.push('<text x="' + fmt(fr.x + fr.w - 14 * fs) + '" y="' + fmt(hy + 15 * fs) + '" text-anchor="end" font-family="' + mono + '" font-size="' + fmt(8.4 * fs) + '" letter-spacing="' + fmt(0.5 * fs) + '" fill="' + pal.muted + '">' + (plate.projLabel || 'ISOMETRIC 30° · ORTHOGRAPHIC') + '</text>');
    }
    return '<g class="chrome">' + s.join('') + '</g>';
  }

  function titleLayer(plate, pal, m) {
    var fs = m.fs, fr = m.frame;
    var s = [];
    var mono = 'Chivo Mono, monospace';
    var disp = 'Chakra Petch, sans-serif';
    var tbW = m.tb.w, tbH = m.tb.h;
    var tbX = m.tb.x, tbY = m.tb.y;
    var panels = [
      'M' + fmt(tbX) + ' ' + fmt(tbY + 18 * fs) + 'H' + fmt(tbX + tbW),
      'M' + fmt(tbX) + ' ' + fmt(tbY + 32 * fs) + 'H' + fmt(tbX + tbW),
      'M' + fmt(tbX + tbW * 0.36) + ' ' + fmt(tbY + 18 * fs) + 'V' + fmt(tbY + tbH),
      'M' + fmt(tbX + tbW * 0.62) + ' ' + fmt(tbY + 18 * fs) + 'V' + fmt(tbY + tbH),
      'M' + fmt(tbX + tbW * 0.82) + ' ' + fmt(tbY + 32 * fs) + 'V' + fmt(tbY + tbH)
    ];
    s.push('<rect x="' + fmt(tbX) + '" y="' + fmt(tbY) + '" width="' + fmt(tbW) + '" height="' + fmt(tbH) + '" fill="' + pal.bg + '"/>');
    s.push('<rect x="' + fmt(tbX) + '" y="' + fmt(tbY) + '" width="' + fmt(tbW) + '" height="' + fmt(tbH) + '" fill="none" stroke="' + pal.ink + '" stroke-width="1" vector-effect="non-scaling-stroke"/>');
    s.push('<path d="' + panels.join('') + '" fill="none" stroke="' + pal.ink + '" stroke-width="1" opacity="0.75" vector-effect="non-scaling-stroke"/>');

    var ty1 = tbY + 13 * fs, ty2 = tbY + 26.5 * fs, ty3 = tbY + 41 * fs;
    s.push('<text x="' + fmt(tbX + 8 * fs) + '" y="' + fmt(ty1) + '" font-family="' + disp + '" font-weight="700" font-size="' + fmt(11.5 * fs) + '" letter-spacing="' + fmt(1.3 * fs) + '" fill="' + pal.ink + '">MECHANISM</text>');
    s.push('<text x="' + fmt(tbX + tbW - 8 * fs) + '" y="' + fmt(ty1) + '" text-anchor="end" font-family="' + mono + '" font-size="' + fmt(8.2 * fs) + '" letter-spacing="' + fmt(0.5 * fs) + '" fill="' + pal.ink + '">PL. ' + plate.no + ' / 05</text>');
    var simpleFs = (m.compact ? 6.9 : 7.8) * fs;
    if (!m.compact) {
      var tTitle = (plate.title || '').toUpperCase();
      var availT = tbW * 0.36 - 18 * fs;
      var tfs = Math.min(7.8 * fs, availT / Math.max(1, tTitle.length * 0.62));
      s.push('<text x="' + fmt(tbX + 8 * fs) + '" y="' + fmt(ty2) + '" font-family="' + mono + '" font-size="' + fmt(tfs) + '" fill="' + pal.muted + '">' + tTitle + '</text>');
    }
    s.push('<text x="' + fmt(tbX + tbW * 0.36 + 8 * fs) + '" y="' + fmt(ty2) + '" font-family="' + mono + '" font-size="' + fmt(simpleFs) + '" fill="' + pal.muted + '">' + (plate.projShort || 'ISO 30°') + '</text>');
    s.push('<text x="' + fmt(tbX + 8 * fs) + '" y="' + fmt(ty3) + '" font-family="' + mono + '" font-size="' + fmt(simpleFs) + '" fill="' + pal.ink + '">DWG ' + plate.sheet + '</text>');
    s.push('<text x="' + fmt(tbX + tbW * 0.36 + 8 * fs) + '" y="' + fmt(ty3) + '" font-family="' + mono + '" font-size="' + fmt(simpleFs) + '" fill="' + pal.ink + '">' + (plate.scaleLabel || '1:1') + '</text>');
    s.push('<text x="' + fmt(tbX + tbW * 0.62 + 8 * fs) + '" y="' + fmt(ty3) + '" font-family="' + mono + '" font-size="' + fmt(simpleFs) + '" fill="' + pal.ink + '">' + String(m.partsCount || '') + (m.compact ? ' PCS' : ' PARTS') + '</text>');
    s.push('<text x="' + fmt(tbX + tbW * 0.84 + 6 * fs) + '" y="' + fmt(ty3) + '" font-family="' + mono + '" font-size="' + fmt(simpleFs) + '" fill="' + pal.ink + '">' + (plate.rev || 'A') + '</text>');
    return '<g class="titleblock">' + s.join('') + '</g>';
  }

  function gridLayer(plate, pal, m, thumb) {
    var fs = m.fs;
    var g = plate.grid;
    if (!g) return '';
    var step = g.step, n = g.n, z = g.z || 0, cx = g.cx || 0, cy = g.cy || 0;
    var R = step * n;
    function pr(x, y, zz) { return [fmt((x - y) * COS30), fmt((x + y) * SIN30 - zz)]; }
    var d = '', i;
    for (i = -n; i <= n; i++) {
      var a = pr(cx + i * step, cy - R, z), b = pr(cx + i * step, cy + R, z);
      d += 'M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1];
      var c = pr(cx - R, cy + i * step, z), e = pr(cx + R, cy + i * step, z);
      d += 'M' + c[0] + ' ' + c[1] + 'L' + e[0] + ' ' + e[1];
    }
    var s = '<g class="grid"><path d="' + d + '" fill="none" stroke="' + pal.grid + '" stroke-width="1" opacity="' + pal.gridOp + '" vector-effect="non-scaling-stroke"/>';
    // world axes
    var o = pr(cx, cy, z), ax = pr(cx + R, cy, z), ay = pr(cx, cy + R, z);
    s += '<path d="M' + o[0] + ' ' + o[1] + 'L' + ax[0] + ' ' + ax[1] + 'M' + o[0] + ' ' + o[1] + 'L' + ay[0] + ' ' + ay[1] +
      '" fill="none" stroke="' + pal.ink + '" stroke-width="1" opacity="0.7" vector-effect="non-scaling-stroke"/>';
    if (!thumb) {
      var fsz = 9 * fs;
      var tx1 = +ax[0] + 5 * fs, ty1 = +ax[1] + 12 * fs;
      var tx2 = +ay[0] - 14 * fs, ty2 = +ay[1] + 8 * fs;
      var tb = m.tb;
      function inTb(x, y) { return x > tb.x - 22 * fs && x < tb.x + tb.w + 4 * fs && y > tb.y - 6 * fs && y < tb.y + tb.h + 8 * fs; }
      if (!inTb(tx1, ty1)) s += '<text x="' + fmt(tx1) + '" y="' + fmt(ty1) + '" font-family="Chivo Mono, monospace" font-size="' + fmt(fsz) + '" fill="' + pal.muted + '">X</text>';
      if (!inTb(tx2, ty2)) s += '<text x="' + fmt(tx2) + '" y="' + fmt(ty2) + '" font-family="Chivo Mono, monospace" font-size="' + fmt(fsz) + '" fill="' + pal.muted + '">Y</text>';
    }
    s += '</g>';
    return s;
  }

  function axisLayer(plate, prep, pal, m, f) {
    var ax = plate.axis;
    if (!ax) return '';
    var fs = m.fs;
    var z0 = ax.z0, z1 = ax.z1;
    var a = [(0 - 0) * COS30, (0 + 0) * SIN30 - z0], b = [0, -z1];
    var s = '<g class="axis"><path d="M0 ' + fmt(a[1]) + 'V' + fmt(b[1]) + '" fill="none" stroke="' + pal.ink + '" stroke-width="1" opacity="0.45" stroke-dasharray="' + fmt(14 * fs) + ' ' + fmt(4 * fs) + ' ' + fmt(2 * fs) + ' ' + fmt(4 * fs) + '" vector-effect="non-scaling-stroke"/>';
    s += '</g>';
    return s;
  }

  /* ------------------------------------------------------------- label layer */
  function labelsLayer(plate, prep, pal, m, state, active, f) {
    var fs = m.fs, vb = m.vb, fr = m.frame;
    var compact = m.compact;
    var labelPx = m.labelPx, subPx = m.subPx;
    var mono = 'Chivo Mono, monospace', disp = 'Chakra Petch, sans-serif';
    var top = fr.y + 64 * fs;
    var bottom = fr.y + fr.h - 60 * fs;
    var gap = (compact ? 22 : 40) * fs;
    var out = [];
    var prepParts = prep.parts;

    ['L', 'R'].forEach(function (side) {
      var list = prepParts.filter(function (p) { return !p.noLabel && p.side === side; });
      if (!list.length) return;
      list.sort(function (a, b) { return (b.explode[2] - a.explode[2]) || (b.idx - a.idx); });
      list = list.map(function (p) {
        var x = p.anchor[0] + p.explode[0] * f, y = p.anchor[1] + p.explode[1] * f, z = p.anchor[2] + p.explode[2] * f;
        return { p: p, ax: (x - y) * COS30, ay: (x + y) * SIN30 - z };
      });
      var n = list.length;
      var g = gap;
      if ((bottom - top) < (n - 1) * gap) g = (bottom - top) / (n - 1);
      var ys = list.map(function (it) { return clamp(it.ay, top, bottom); });
      for (var i = 1; i < n; i++) ys[i] = Math.max(ys[i], ys[i - 1] + g);
      if (ys[n - 1] > bottom) {
        ys[n - 1] = bottom;
        for (var j = n - 2; j >= 0; j--) ys[j] = Math.min(ys[j], ys[j + 1] - g);
      }
      if (ys[0] < top) {
        ys[0] = top;
        for (var k = 1; k < n; k++) ys[k] = Math.max(ys[k], ys[k - 1] + g);
      }

      var elbowX = side === 'L' ? fr.x + (12 + m.maxLabelW + 14) * fs : fr.x + fr.w - (12 + m.maxLabelW + 14) * fs;
      var textX = side === 'L' ? fr.x + 12 * fs : fr.x + fr.w - 12 * fs;
      var anchorAlign = side === 'L' ? 'start' : 'end';

      for (var q = 0; q < n; q++) {
        var it = list[q], p = it.p, y = ys[q];
        var isAct = active && p.id === active;
        var dimmed = active && p.id !== active;
        var lineCol = isAct ? pal.accent : pal.ink;
        var txtCol = isAct ? pal.accent : pal.ink;
        var subCol = isAct ? pal.accent : pal.muted;
        var op = dimmed ? 0.32 : 1;

        var l1 = compact ? p.code : (p.code + '  ' + p.lname);
        var w1 = l1.length * labelPx * 0.62;
        var w2 = (!compact && p.sub) ? p.sub.length * subPx * 0.60 : 0;
        var tw = Math.max(w1, w2);
        var landEnd = side === 'L' ? textX + tw + 2 * fs : textX - tw - 2 * fs;

        // leader polyline: anchor → elbow → landing end
        var ld = 'M' + fmt(it.ax) + ' ' + fmt(it.ay) + 'L' + fmt(elbowX) + ' ' + fmt(y) + 'L' + fmt(landEnd) + ' ' + fmt(y);
        out.push('<path d="' + ld + '" fill="none" stroke="' + lineCol + '" stroke-width="' + (isAct ? 1.4 : 1) + '" opacity="' + fmt(op * (isAct ? 1 : 0.75)) + '" vector-effect="non-scaling-stroke"/>');
        // small 45° anchor tick (no dots)
        var t = 3.2 * fs;
        out.push('<path d="M' + fmt(it.ax - t) + ' ' + fmt(it.ay + t) + 'L' + fmt(it.ax + t) + ' ' + fmt(it.ay - t) + '" fill="none" stroke="' + lineCol + '" stroke-width="' + (isAct ? 1.6 : 1.1) + '" opacity="' + fmt(op) + '" vector-effect="non-scaling-stroke"/>');

        out.push('<text x="' + fmt(textX) + '" y="' + fmt(y - 4.5 * fs) + '" text-anchor="' + anchorAlign + '" font-family="' + disp + '" font-weight="600" font-size="' + fmt(labelPx * fs) + '" letter-spacing="' + fmt(0.55 * fs) + '" fill="' + txtCol + '" opacity="' + fmt(op) + '">' + l1 + '</text>');
        if (!compact && p.sub) {
          out.push('<text x="' + fmt(textX) + '" y="' + fmt(y + 12 * fs) + '" text-anchor="' + anchorAlign + '" font-family="' + mono + '" font-size="' + fmt(subPx * fs) + '" letter-spacing="' + fmt(0.35 * fs) + '" fill="' + subCol + '" opacity="' + fmt(op) + '">' + p.sub + '</text>');
        }
      }
    });
    return '<g class="labels">' + out.join('') + '</g>';
  }

  /* ---------------------------------------------------------------- dim layer */
  function dimsLayer(plate, prep, pal, m, state, f) {
    var fs = m.fs, fr = m.frame;
    var mono = 'Chivo Mono, monospace';
    var full = m.full;
    var out = [];
    var dimCfg = plate.dims || {};

    // current bounds over parts
    var minY = Infinity, maxY = -Infinity, zMin = Infinity, zMax = -Infinity;
    prep.parts.forEach(function (p) {
      var pts = [];
      p.faces.forEach(function (fc) { pts = pts.concat(fc.pts); });
      p.lines.forEach(function (ln) { pts = pts.concat(ln.pts); });
      for (var i = 0; i < pts.length; i++) {
        var x = pts[i][0] + p.explode[0] * f, y = pts[i][1] + p.explode[1] * f, z = pts[i][2] + p.explode[2] * f;
        var sy = (x + y) * SIN30 - z;
        if (sy < minY) minY = sy; if (sy > maxY) maxY = sy;
        if (z < zMin) zMin = z; if (z > zMax) zMax = z;
      }
    });

    // overall height dimension (right of drawing)
    var compactDims = m.compact;
    var dxR = full.maxX + (compactDims ? 3 : 15) * fs;
    var lineX0 = full.maxX + 1 * fs, lineX1 = dxR + (compactDims ? 2 : 7) * fs;
    var tickL = 5 * fs;
    out.push('<path d="M' + fmt(lineX0) + ' ' + fmt(minY) + 'H' + fmt(lineX1) + 'M' + fmt(lineX0) + ' ' + fmt(maxY) + 'H' + fmt(lineX1) + '" fill="none" stroke="' + pal.ink + '" stroke-width="1" opacity="0.55" vector-effect="non-scaling-stroke"/>');
    out.push('<path d="M' + fmt(dxR) + ' ' + fmt(minY) + 'V' + fmt(maxY) + '" fill="none" stroke="' + pal.ink + '" stroke-width="1" vector-effect="non-scaling-stroke"/>');
    out.push('<path d="M' + fmt(dxR - tickL) + ' ' + fmt(minY + tickL) + 'L' + fmt(dxR + tickL) + ' ' + fmt(minY - tickL) + 'M' + fmt(dxR - tickL) + ' ' + fmt(maxY + tickL) + 'L' + fmt(dxR + tickL) + ' ' + fmt(maxY - tickL) + '" fill="none" stroke="' + pal.ink + '" stroke-width="1.3" vector-effect="non-scaling-stroke"/>');
    var midY = (minY + maxY) / 2;
    var hLabel = 'H ' + (zMax - zMin).toFixed(1) + ' mm';
    out.push('<text transform="translate(' + fmt(dxR + (compactDims ? 5 : -7) * fs) + ' ' + fmt(midY) + ') rotate(-90)" text-anchor="middle" font-family="' + mono + '" font-size="' + fmt((compactDims ? 7.6 : 8.8) * fs) + '" letter-spacing="' + fmt(0.6 * fs) + '" fill="' + pal.ink + '">' + hLabel + '</text>');

    // ΔZ travel dimension (left of drawing)
    var travel = (plate.travel != null ? plate.travel : prep.travel) * f;
    var dxL = full.minX - (compactDims ? 3 : 15) * fs;
    var y0 = 0; // projected (0,0,0)
    var yT = -travel;
    if (travel > 0.05) {
      out.push('<path d="M' + fmt(full.minX - 1 * fs) + ' ' + fmt(y0) + 'H' + fmt(dxL - (compactDims ? 2 : 7) * fs) + 'M' + fmt(full.minX - 1 * fs) + ' ' + fmt(yT) + 'H' + fmt(dxL - (compactDims ? 2 : 7) * fs) + '" fill="none" stroke="' + pal.accent + '" stroke-width="1" opacity="0.7" vector-effect="non-scaling-stroke"/>');
      out.push('<path d="M' + fmt(dxL) + ' ' + fmt(y0) + 'V' + fmt(yT) + '" fill="none" stroke="' + pal.accent + '" stroke-width="1.2" vector-effect="non-scaling-stroke"/>');
      out.push('<path d="M' + fmt(dxL - tickL) + ' ' + fmt(y0 + tickL) + 'L' + fmt(dxL + tickL) + ' ' + fmt(y0 - tickL) + 'M' + fmt(dxL - tickL) + ' ' + fmt(yT + tickL) + 'L' + fmt(dxL + tickL) + ' ' + fmt(yT - tickL) + '" fill="none" stroke="' + pal.accent + '" stroke-width="1.4" vector-effect="non-scaling-stroke"/>');
      out.push('<text transform="translate(' + fmt(dxL - (compactDims ? 5 : 7) * fs) + ' ' + fmt((y0 + yT) / 2) + ') rotate(-90)" text-anchor="middle" font-family="' + mono + '" font-size="' + fmt((compactDims ? 7.6 : 8.8) * fs) + '" letter-spacing="' + fmt(0.6 * fs) + '" fill="' + pal.accent + '">ΔZ ' + travel.toFixed(1) + ' mm</text>');
    }

    // datum width dimension (below drawing)
    if (dimCfg.diam) {
      var basePart = null;
      for (var i = 0; i < prep.parts.length; i++) if (prep.parts[i].id === dimCfg.datum) basePart = prep.parts[i];
      var wPts = [];
      if (basePart) {
        basePart.faces.forEach(function (fc) { wPts = wPts.concat(fc.pts); });
      }
      var ext = wPts.length ? wPts : null;
      var xL, xR;
      if (ext) {
        xL = Infinity; xR = -Infinity;
        ext.forEach(function (q) {
          var sx = ((q[0] + (basePart.explode[0] || 0) * f) - (q[1] + (basePart.explode[1] || 0) * f)) * COS30;
          if (sx < xL) xL = sx; if (sx > xR) xR = sx;
        });
      } else {
        xL = full.minX; xR = full.maxX;
      }
      var dy = full.maxY + 20 * fs;
      out.push('<path d="M' + fmt(xL) + ' ' + fmt(full.maxY + 4 * fs) + 'V' + fmt(dy + 6 * fs) + 'M' + fmt(xR) + ' ' + fmt(full.maxY + 4 * fs) + 'V' + fmt(dy + 6 * fs) + '" fill="none" stroke="' + pal.ink + '" stroke-width="1" opacity="0.55" vector-effect="non-scaling-stroke"/>');
      out.push('<path d="M' + fmt(xL) + ' ' + fmt(dy) + 'H' + fmt(xR) + '" fill="none" stroke="' + pal.ink + '" stroke-width="1" vector-effect="non-scaling-stroke"/>');
      out.push('<path d="M' + fmt(xL - tickL) + ' ' + fmt(dy + tickL) + 'L' + fmt(xL + tickL) + ' ' + fmt(dy - tickL) + 'M' + fmt(xR - tickL) + ' ' + fmt(dy + tickL) + 'L' + fmt(xR + tickL) + ' ' + fmt(dy - tickL) + '" fill="none" stroke="' + pal.ink + '" stroke-width="1.3" vector-effect="non-scaling-stroke"/>');
      var dFs = (compactDims ? 7.6 : 8.8) * fs;
      var dTw = dimCfg.diam.length * (dFs * 0.64 + 0.6 * fs);
      var dCx = (xL + xR) / 2;
      var tbX = m.tb.x;
      var dTy = dy - 6 * fs;
      if (dCx + dTw / 2 > tbX - 6 * fs) {
        if (dTy > m.tb.y - 4 * fs) dTy = m.tb.y - 7 * fs;
        else dCx = Math.max(xL + dTw / 2, tbX - 8 * fs - dTw / 2);
      }
      if (dCx - dTw / 2 < m.frame.x + 6 * fs) dCx = m.frame.x + 6 * fs + dTw / 2;
      out.push('<text x="' + fmt(dCx) + '" y="' + fmt(dTy) + '" text-anchor="middle" font-family="' + mono + '" font-size="' + fmt(dFs) + '" letter-spacing="' + fmt(0.6 * fs) + '" fill="' + pal.ink + '">' + dimCfg.diam + '</text>');
    }

    return '<g class="dims">' + out.join('') + '</g>';
  }

  /* ------------------------------------------------------------ UI binding */
  function updateUI(inst, active) {
    if (inst.thumb) return;
    var els = inst.els, state = inst.state, plate = inst.plate, prep = inst.prep;
    var f = state.factor;
    var pct = Math.round(f * 100);
    var travel = (plate.travel != null ? plate.travel : prep.travel) * f;
    var txt = (pct < 10 ? '00' : pct < 100 ? '0' : '') + pct + '%';

    setAll(els.out, 'EXPLODE ' + txt + '  ·  ΔZ ' + travel.toFixed(1) + ' mm');
    setAll(els.pct, txt);
    setAll(els.dz, travel.toFixed(1) + ' mm');
    if (els.slider && document.activeElement !== els.slider) els.slider.value = Math.round(f * 1000);
    if (els.auto) {
      els.auto.classList.toggle('is-on', state.auto);
      els.auto.setAttribute('aria-pressed', state.auto ? 'true' : 'false');
      var lbl = els.auto.querySelector('[data-auto-label]');
      if (lbl) lbl.textContent = state.auto ? 'PAUSE' : 'AUTO DEMO';
    }

    // index list active state
    if (els.index) {
      var btns = els.index.querySelectorAll('[data-part-btn]');
      for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('is-active', btns[i].getAttribute('data-part-btn') === active);
    }

    // inspector (rewrite when active changes)
    if (inst._lastActive !== (active || '')) {
      inst._lastActive = active || '';
      if (els.spec) {
        var p = null;
        for (var j = 0; j < prep.parts.length; j++) if (prep.parts[j].id === active) p = prep.parts[j];
        if (p) {
          var stz = (p.zHi + p.explode[2] * f);
          els.spec.innerHTML =
            '<div class="spec__code"><i>' + p.code + '</i><span>PLATE ' + plate.no + '</span></div>' +
            '<div class="spec__name">' + p.name + '</div>' +
            (p.sub ? '<div class="spec__sub">' + p.sub + '</div>' : '') +
            '<dl class="spec__dl">' +
            '<div><dt>MATERIAL</dt><dd>' + (p.material || '—') + '</dd></div>' +
            '<div><dt>TOLERANCE</dt><dd>' + (p.tolerance || '—') + '</dd></div>' +
            '<div><dt>MASS</dt><dd>' + (p.mass || '—') + '</dd></div>' +
            '<div><dt>STACK Z</dt><dd>' + stz.toFixed(1) + ' mm</dd></div>' +
            '</dl>' +
            (p.note ? '<p class="spec__note">' + p.note + '</p>' : '');
        } else {
          els.spec.innerHTML =
            '<div class="spec__code"><i>— —</i><span>' + prep.count + ' PARTS</span></div>' +
            '<div class="spec__name">SELECT A COMPONENT</div>' +
            '<div class="spec__sub">CLICK ANY PART IN THE PLATE OR PICK FROM THE INDEX</div>' +
            '<dl class="spec__dl">' +
            '<div><dt>CALIBRE</dt><dd>' + plate.sheet + '</dd></div>' +
            '<div><dt>PARTS</dt><dd>' + prep.count + '</dd></div>' +
            '<div><dt>UNITS</dt><dd>MILLIMETRE</dd></div>' +
            '<div><dt>PROJECTION</dt><dd>ISO 30°</dd></div>' +
            '</dl>' +
            '<p class="spec__note">' + (plate.desc || '') + '</p>';
        }
      }
    }
  }

  function setAll(list, text) {
    if (!list) return;
    for (var i = 0; i < list.length; i++) list[i].textContent = text;
  }

  /* ---------------------------------------------------------------- export */
  function ensureFonts() {
    return new Promise(function (resolve) {
      if (global.MECH_FONTS_INLINE) return resolve(global.MECH_FONTS_INLINE);
      var src = (global.MECH_ASSET_BASE != null ? global.MECH_ASSET_BASE : ASSET_BASE) + 'fonts-inline.js';
      var sc = document.createElement('script');
      sc.src = src;
      sc.onload = function () { resolve(global.MECH_FONTS_INLINE || null); };
      sc.onerror = function () { resolve(null); };
      document.head.appendChild(sc);
    });
  }

  function fontCSSText(fonts) {
    if (!fonts) return '';
    var css = '';
    if (fonts.chakra600) css += "@font-face{font-family:'Chakra Petch';font-weight:600;font-style:normal;src:url(data:font/woff2;base64," + fonts.chakra600 + ") format('woff2');}";
    if (fonts.chakra700) css += "@font-face{font-family:'Chakra Petch';font-weight:700;font-style:normal;src:url(data:font/woff2;base64," + fonts.chakra700 + ") format('woff2');}";
    if (fonts.onest) css += "@font-face{font-family:'Onest';font-weight:400 700;font-style:normal;src:url(data:font/woff2;base64," + fonts.onest + ") format('woff2');}";
    if (fonts.chivo) css += "@font-face{font-family:'Chivo Mono';font-weight:400 500;font-style:normal;src:url(data:font/woff2;base64," + fonts.chivo + ") format('woff2');}";
    return css;
  }

  function buildExport(inst) {
    return ensureFonts().then(function (fonts) {
      var svg = inst.els.svg;
      var vb = inst.metrics.vb;
      var w = 1800;
      var h = Math.round(w * vb.h / vb.w);
      if (h > 2400) { h = 2400; w = Math.round(h * vb.w / vb.h); }
      var css = fontCSSText(fonts);
      // fonts are referenced by family name inside the markup; chart text already carries font-family attributes
      return '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + fmt(vb.x) + ' ' + fmt(vb.y) + ' ' + fmt(vb.w) + ' ' + fmt(vb.h) + '" width="' + w + '" height="' + h + '">' +
        (css ? '<style>' + css + '</style>' : '') +
        svg.innerHTML + '</svg>';
    });
  }

  function toast(inst, msg) {
    if (!inst.els.toast) return;
    inst.els.toast.textContent = msg;
    inst.els.toast.classList.add('is-on');
    clearTimeout(inst._toastT);
    inst._toastT = setTimeout(function () { inst.els.toast.classList.remove('is-on'); }, 2600);
  }

  /* ------------------------------------------------------------------ mount */
  function schedulePaint(inst) {
    if (inst._queued) return;
    inst._queued = true;
    requestAnimationFrame(function () { inst._queued = false; paint(inst); });
  }

  function mount(root, plateOrId, opts) {
    opts = opts || {};
    var plate = typeof plateOrId === 'string' ? get(plateOrId) : plateOrId;
    if (!plate) throw new Error('MECHANISM: plate not found');
    var prep = prepPlate(plate);

    var q = function (sel) { return root.querySelector(sel); };
    var qa = function (sel) { return root.querySelectorAll(sel); };

    var els = {
      svg: q('[data-m="svg"]'),
      stage: q('[data-m="stage"]'),
      slider: q('[data-m="slider"]'),
      out: qa('[data-m="out"]'),
      pct: qa('[data-m="ro-pct"]'),
      dz: qa('[data-m="ro-dz"]'),
      auto: q('[data-m="auto"]'),
      index: q('[data-m="index"]'),
      spec: q('[data-m="spec"]'),
      toast: q('[data-m="toast"]'),
      xyz: qa('[data-m="ro-xyz"]')
    };
    if (!els.svg) return null;

    // theme: explicit → stored → plate default
    var theme = opts.theme || plate.theme || 'vellum';
    if (!opts.theme) {
      try {
        var stored = global.localStorage && localStorage.getItem('mech-theme');
        if (stored && PALETTES[stored]) theme = stored;
      } catch (e) {}
    }

    var inst = {
      plate: plate, prep: prep, els: els, thumb: false,
      state: { factor: opts.factor != null ? opts.factor : 0, theme: theme, labels: opts.labels !== false, dims: opts.dims !== false, wire: false, selected: null, hovered: null, auto: false },
      metrics: null, _lastActive: null
    };

    // expose plate meta to plate-panel slots
    var meta = {
      title: plate.title, subtitle: plate.subtitle, desc: plate.desc, sheet: plate.sheet, no: plate.no,
      parts: prep.count
    };
    qa('[data-meta="title"]').forEach(function (e) { e.textContent = meta.title || ''; });
    qa('[data-meta="subtitle"]').forEach(function (e) { e.textContent = meta.subtitle || ''; });
    qa('[data-meta="desc"]').forEach(function (e) { e.textContent = meta.desc || ''; });
    qa('[data-meta="sheet"]').forEach(function (e) { e.textContent = (plate.no ? 'PLATE ' + plate.no + ' / 05' : '') + ' · DWG ' + plate.sheet; });
    qa('[data-meta="parts"]').forEach(function (e) { e.textContent = prep.count; });
    qa('[data-meta="h"]').forEach(function (e) { e.textContent = (plate.dims && plate.dims.totalH != null ? plate.dims.totalH.toFixed(1) : '—') + ' mm'; });
    qa('[data-meta="diam"]').forEach(function (e) { e.textContent = plate.dims ? plate.dims.diam : '—'; });

    // index
    if (els.index) {
      var h = '';
      prep.parts.forEach(function (p) {
        h += '<li><button type="button" class="idx" data-part-btn="' + p.id + '"><span class="idx__code">' + p.code + '</span><span class="idx__name">' + p.name + '</span><span class="idx__z">' + p.explode[2] + '</span></button></li>';
      });
      els.index.innerHTML = h;
      els.index.addEventListener('click', function (e) {
        var b = e.target.closest('[data-part-btn]');
        if (!b) return;
        var id = b.getAttribute('data-part-btn');
        inst.state.selected = inst.state.selected === id ? null : id;
        schedulePaint(inst);
      });
    }

    // measure + paint
    function remeasure() {
      inst.metrics = computeMetrics(inst);
      inst.metrics.partsCount = prep.count;
      paint(inst);
    }
    remeasure();

    // theme helpers
    function applyTheme(t) {
      inst.state.theme = t;
      try { if (global.localStorage) localStorage.setItem('mech-theme', t); } catch (e) {}
      document.documentElement.setAttribute('data-theme', t);
      qa('[data-m="theme"]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-val') === t); });
      paint(inst);
    }
    if (!opts.keepTheme) {
      document.documentElement.setAttribute('data-theme', theme);
      qa('[data-m="theme"]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-val') === theme); });
    }

    // bindings
    qa('[data-m="theme"]').forEach(function (b) {
      b.addEventListener('click', function () { applyTheme(b.getAttribute('data-val')); });
    });
    qa('[data-m="t-labels"]').forEach(function (b) {
      b.addEventListener('click', function () {
        inst.state.labels = !inst.state.labels;
        b.classList.toggle('is-on', inst.state.labels);
        b.setAttribute('aria-pressed', inst.state.labels ? 'true' : 'false');
        remeasure();
      });
    });
    qa('[data-m="t-dims"]').forEach(function (b) {
      b.addEventListener('click', function () {
        inst.state.dims = !inst.state.dims;
        b.classList.toggle('is-on', inst.state.dims);
        b.setAttribute('aria-pressed', inst.state.dims ? 'true' : 'false');
        schedulePaint(inst);
      });
    });
    qa('[data-m="t-wire"]').forEach(function (b) {
      b.addEventListener('click', function () {
        inst.state.wire = !inst.state.wire;
        b.classList.toggle('is-on', inst.state.wire);
        b.setAttribute('aria-pressed', inst.state.wire ? 'true' : 'false');
        schedulePaint(inst);
      });
    });

    if (els.slider) {
      els.slider.addEventListener('input', function () {
        stopAuto();
        inst.state.factor = clamp(+els.slider.value / 1000, 0, 1);
        schedulePaint(inst);
      });
    }

    // AUTO demo
    var rafId = 0, t0 = 0;
    var reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function ease(t) { return t * t * (3 - 2 * t); }
    function tick(ts) {
      if (!inst.state.auto) return;
      if (!t0) t0 = ts;
      var T = 9000, p = ((ts - t0) % T) / T, v;
      if (p < 0.42) v = ease(p / 0.42);
      else if (p < 0.50) v = 1;
      else if (p < 0.92) v = 1 - ease((p - 0.50) / 0.42);
      else v = 0;
      inst.state.factor = v;
      schedulePaint(inst);
      rafId = requestAnimationFrame(tick);
    }
    function startAuto() {
      if (inst.state.auto) return;
      inst.state.auto = true; t0 = 0;
      rafId = requestAnimationFrame(tick);
      updateUI(inst, inst.state.hovered || inst.state.selected);
    }
    function stopAuto() {
      if (!inst.state.auto) return;
      inst.state.auto = false;
      cancelAnimationFrame(rafId);
      updateUI(inst, inst.state.hovered || inst.state.selected);
    }
    if (els.auto) {
      els.auto.addEventListener('click', function () { if (inst.state.auto) stopAuto(); else startAuto(); });
    }

    // wheel explode (over stage)
    var stageEl = els.stage || els.svg.parentElement;
    if (stageEl) {
      stageEl.addEventListener('wheel', function (e) {
        if (opts.noWheel) return;
        e.preventDefault();
        stopAuto();
        inst.state.factor = clamp(inst.state.factor - e.deltaY * 0.0011, 0, 1);
        schedulePaint(inst);
      }, { passive: false });
    }

    // pointer: drag explode + hover + click select + cursor readout
    var drag = null;
    els.svg.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      var t0el = e.target && e.target.closest ? e.target.closest('[data-part]') : null;
      drag = { y: e.clientY, f: inst.state.factor, moved: false, id: e.pointerId, partId: t0el ? t0el.getAttribute('data-part') : null };
    });
    els.svg.addEventListener('pointermove', function (e) {
      if (drag) {
        var dy = drag.y - e.clientY;
        if (Math.abs(dy) > 5) drag.moved = true;
        if (drag.moved) {
          if (els.svg.setPointerCapture) { try { els.svg.setPointerCapture(e.pointerId); } catch (err) {} }
          stopAuto();
          inst.state.factor = clamp(drag.f + dy / 260, 0, 1);
          schedulePaint(inst);
          if (els.xyz) updateCursor(inst, e);
          return;
        }
      }
      var tgt = e.target && e.target.closest ? e.target.closest('[data-part]') : null;
      var id = tgt ? tgt.getAttribute('data-part') : null;
      if (id !== inst.state.hovered) {
        inst.state.hovered = id;
        schedulePaint(inst);
      }
      if (els.xyz) updateCursor(inst, e, id);
    });
    els.svg.addEventListener('pointerup', function (e) {
      var wasDrag = drag && drag.moved;
      var pid = drag ? drag.partId : null;
      drag = null;
      if (wasDrag) return;
      inst.state.selected = pid;
      schedulePaint(inst);
    });
    els.svg.addEventListener('pointercancel', function () { drag = null; });
    els.svg.addEventListener('pointerleave', function () {
      if (inst.state.hovered) { inst.state.hovered = null; schedulePaint(inst); }
      setAll(els.xyz, '— / — / —');
    });

    // download / copy
    qa('[data-m="dl"]').forEach(function (b) {
      b.addEventListener('click', function () {
        buildExport(inst).then(function (text) {
          var blob = new Blob([text], { type: 'image/svg+xml' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          var pct = Math.round(inst.state.factor * 100);
          a.href = url;
          a.download = 'mechanism-' + plate.slug + '-' + inst.state.theme + '-e' + pct + '.svg';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
          toast(inst, 'SVG SAVED — ' + a.download.toUpperCase());
        });
      });
    });
    qa('[data-m="copy"]').forEach(function (b) {
      b.addEventListener('click', function () {
        buildExport(inst).then(function (text) {
          function fallback() {
            var ta = document.createElement('textarea');
            ta.value = text; ta.setAttribute('readonly', '');
            ta.style.position = 'fixed'; ta.style.left = '-9999px';
            document.body.appendChild(ta); ta.select();
            var ok = false;
            try { ok = document.execCommand('copy'); } catch (e) {}
            ta.remove();
            toast(inst, ok ? 'SVG COPIED TO CLIPBOARD' : 'COPY BLOCKED — USE DOWNLOAD SVG');
          }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { toast(inst, 'SVG COPIED TO CLIPBOARD'); }, fallback);
          } else fallback();
        });
      });
    });

    // resize
    var rT = 0;
    function onResize() {
      clearTimeout(rT);
      rT = setTimeout(function () { remeasure(); }, 90);
    }
    if (global.ResizeObserver && stageEl) {
      var lastW = 0, lastH = 0;
      var ro = new ResizeObserver(function () {
        var w = stageEl.clientWidth, hh = stageEl.clientHeight;
        if (Math.abs(w - lastW) < 2 && Math.abs(hh - lastH) < 2) return;
        lastW = w; lastH = hh;
        onResize();
      });
      ro.observe(stageEl);
    } else {
      global.addEventListener('resize', onResize);
    }

    // autoplay (unless reduced motion)
    if (opts.autoplay && !reduce) {
      setTimeout(function () { if (!inst.state.auto) startAuto(); }, 400);
    }

    // public API for scripting / QA
    inst.api = {
      setFactor: function (v) { stopAuto(); inst.state.factor = clamp(v, 0, 1); paint(inst); },
      setTheme: function (t) { if (t && t !== inst.state.theme) applyTheme(t); },
      select: function (id) { inst.state.selected = id || null; paint(inst); },
      hover: function (id) { inst.state.hovered = id || null; paint(inst); },
      setWire: function (on) { inst.state.wire = !!on; paint(inst); },
      setLabels: function (on) { inst.state.labels = !!on; remeasure(); },
      setDims: function (on) { inst.state.dims = !!on; paint(inst); },
      startAuto: startAuto, stopAuto: stopAuto,
      exportSVG: function () { return buildExport(inst); },
      remeasure: remeasure,
      get state() { return inst.state; }
    };
    (opts.apiHost || root).__mech = inst.api;
    return inst;
  }

  function updateCursor(inst, e, activeId) {
    var svg = inst.els.svg;
    try {
      var ctm = svg.getScreenCTM();
      if (!ctm) return;
      var pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      var p = pt.matrixTransform(ctm.inverse());
      var ux = p.x, uy = p.y;
      var wx = 0.5 * (ux / COS30 + uy / SIN30);
      var wy = 0.5 * (uy / SIN30 - ux / COS30);
      var z = 0;
      if (activeId) {
        for (var i = 0; i < inst.prep.parts.length; i++) {
          var pp = inst.prep.parts[i];
          if (pp.id === activeId) { z = pp.zHi + pp.explode[2] * inst.state.factor; break; }
        }
      }
      setAll(inst.els.xyz, wx.toFixed(1) + ' / ' + wy.toFixed(1) + ' / ' + z.toFixed(1));
    } catch (err) {}
  }

  /* ------------------------------------------------------------------- thumb */
  function thumb(svgEl, plateOrId, opts) {
    opts = opts || {};
    var plate = typeof plateOrId === 'string' ? get(plateOrId) : plateOrId;
    var prep = prepPlate(plate);
    var inst = {
      plate: plate, prep: prep, thumb: true,
      els: { svg: svgEl, stage: svgEl.parentElement || svgEl },
      state: { factor: opts.factor != null ? opts.factor : 0.6, theme: opts.theme || plate.theme || 'vellum', labels: false, dims: false, wire: !!opts.wire, selected: null, hovered: null, auto: false }
    };
    function measure() {
      inst.metrics = computeMetrics(inst);
      inst.metrics.partsCount = prep.count;
    }
    measure();
    if (opts.chrome) {
      // optional mini frame for thumbs
    }
    paint(inst);
    if (global.ResizeObserver) {
      var last = 0;
      new ResizeObserver(function () {
        var w = inst.els.stage.clientWidth;
        if (Math.abs(w - last) < 4) return;
        last = w;
        measure(); paint(inst);
      }).observe(inst.els.stage);
    }
    return inst;
  }

  global.Mech = {
    PALETTES: PALETTES, G: G, tag: tag, merge: merge,
    register: register, get: get, prep: prepPlate,
    mount: mount, thumb: thumb, paint: paint,
    palette: function (n) { return PALETTES[n] || PALETTES.vellum; }
  };
})(window);
