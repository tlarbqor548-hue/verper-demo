/* ══════════════════════════════════════════════════════════════════════
   STIPPLE — Dot & Particle 3D Studio · v1.3
   engine.js — sampling, obsidian micro-shards & dust, PBR studio lighting,
   procedural PMREM environment, drift dispersion, focal orb, exports,
   v1.2 GPU Flow Motion (curl field · breathing · cursor field)
   v1.2.2 continuous Gaussian + domain-warped gravity wells (v1.2.1 clumping kept)
   v1.2.3 rounded ObsidianCloud vortex eye (smooth ellipsoidal aperture + feathered spiral veil, samples.js)
   v1.3 image → 3D: AI depth (Depth Anything V2, lazy) + SDF silhouette inflation + rounded back-shell volume
   100% local · no network · works from file:// or any static server
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  const T = global.THREE;

  /* ─────────────────────────── math helpers ─────────────────────────── */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rnd) {
    let u = 0, v = 0;
    while (u === 0) u = rnd();
    while (v === 0) v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clamp01(v) { return v > 0 ? (v < 1 ? v : 1) : 0; }
  function srgbToLinear(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function linearToSrgb(c) { return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function hexToLinear(hex) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substr(0, 2), 16) / 255;
    const g = parseInt(h.substr(2, 2), 16) / 255;
    const b = parseInt(h.substr(4, 2), 16) / 255;
    return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
  }
  function hexLuma(hex) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substr(0, 2), 16) / 255;
    const g = parseInt(h.substr(2, 2), 16) / 255;
    const b = parseInt(h.substr(4, 2), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  /* value noise used by the Drift / Dispersion field (deterministic) */
  function hash3i(ix, iy, iz) {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
    h = h ^ (h >>> 13);
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function sm3(t) { return t * t * (3 - 2 * t); }
  function vnoise3(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = sm3(x - ix), fy = sm3(y - iy), fz = sm3(z - iz);
    function L(a, b, t) { return a + (b - a) * t; }
    const c000 = hash3i(ix, iy, iz), c100 = hash3i(ix + 1, iy, iz);
    const c010 = hash3i(ix, iy + 1, iz), c110 = hash3i(ix + 1, iy + 1, iz);
    const c001 = hash3i(ix, iy, iz + 1), c101 = hash3i(ix + 1, iy, iz + 1);
    const c011 = hash3i(ix, iy + 1, iz + 1), c111 = hash3i(ix + 1, iy + 1, iz + 1);
    const x00 = L(c000, c100, fx), x10 = L(c010, c110, fx);
    const x01 = L(c001, c101, fx), x11 = L(c011, c111, fx);
    return L(L(x00, x10, fy), L(x01, x11, fy), fz);
  }

  /* v1.2.1 — multi-scale organic density field (0 = airy void, 1 = dense pocket).
     Large pockets + a mid-scale ridge read as drifting clusters & filaments,
     while a fine octave breaks the edges into grains instead of TV static. */
  function organicField(x, y, z) {
    const a = vnoise3(x * 1.12 + 4.1, y * 1.12 + 8.3, z * 1.12 + 2.7);
    const b = vnoise3(x * 2.55 + 9.7, y * 2.55 + 1.9, z * 2.55 + 6.3);
    const c = vnoise3(x * 5.40 + 2.3, y * 5.40 + 7.1, z * 5.40 + 3.9);
    const f = 0.56 * a + 0.30 * b + 0.14 * c;
    const pocket = sm3(clamp01((f - 0.31) / 0.38));
    const ridge = 1 - Math.min(1, Math.abs(b - 0.5) * 3.8);
    return clamp01(pocket * 0.80 + ridge * (0.24 + 0.38 * pocket));
  }

  /* ─────────────────────────── palettes ─────────────────────────────── */
  const PALETTES = {
    obsidian:  { name: 'Obsidian',  stops: ['#040506', '#0B0D11', '#2A3038'] },
    phosphor:  { name: 'Phosphor',  stops: ['#3E5BFF', '#FF9E2C', '#FFE7B0'] },
    amber:     { name: 'Amber',     stops: ['#9A4200', '#FF9D00', '#FFE9B8'] },
    electric:  { name: 'Electric',  stops: ['#1D3DFF', '#4D8DFF', '#D9E9FF'] },
    graphite:  { name: 'Carbon',    stops: ['#17191C', '#40454B', '#8A8F96'] },
    cyanotype: { name: 'Cyanotype', stops: ['#0057FF', '#00C2FF', '#B8FFF6'] },
    twilight:  { name: 'Twilight',  stops: ['#22D3EE', '#7C5CFF', '#F472D0'] },
    ember:     { name: 'Ember',     stops: ['#FF3B1F', '#FF8A00', '#FFE066'] },
    botanic:   { name: 'Botanic',   stops: ['#147A5C', '#58C98B', '#E2FFD2'] }
  };
  const PALETTES_LIN = {};
  Object.keys(PALETTES).forEach(function (k) {
    PALETTES_LIN[k] = { name: PALETTES[k].name, stops: PALETTES[k].stops.map(hexToLinear) };
  });

  const DIR_CTX = {
    obsidian:  { env: 'obsidian',  exposure: 1.14, pointAdd: true },
    graphite:  { env: 'graphite',  exposure: 1.06, pointAdd: true },
    alabaster: { env: 'alabaster', exposure: 0.96, pointAdd: false },
    twilight:  { env: 'twilight',  exposure: 1.12, pointAdd: true }
  };

  const LIGHTS = {
    studio: { key: 1.55, rim: 0.85, fill: 0.55, hemi: 0.50 },
    rim:    { key: 0.65, rim: 2.25, fill: 0.25, hemi: 0.28 },
    soft:   { key: 1.30, rim: 0.50, fill: 0.55, hemi: 0.58 },
    night:  { key: 0.45, rim: 1.40, fill: 0.18, hemi: 0.20 }
  };

  const POINT_MAT = {
    matte:    { sizeMul: 1.85, opacity: 0.96, additive: false },
    brushed:  { sizeMul: 1.95, opacity: 1.00, additive: false },
    chrome:   { sizeMul: 2.15, opacity: 1.00, additive: true  },
    glass:    { sizeMul: 2.35, opacity: 0.82, additive: true  },
    obsidian: { sizeMul: 2.25, opacity: 1.00, additive: true  },
    emissive: { sizeMul: 2.55, opacity: 1.00, additive: true  }
  };

  /* DUST — ultra-fine crisp micro-grain points (sharp core, rapid falloff) */
  const DUST_MAT = {
    matte:    { sizeMul: 1.55, opacity: 0.92, additive: false },
    brushed:  { sizeMul: 1.75, opacity: 0.96, additive: false },
    chrome:   { sizeMul: 2.05, opacity: 1.00, additive: true  },
    glass:    { sizeMul: 2.15, opacity: 0.86, additive: true  },
    obsidian: { sizeMul: 2.20, opacity: 1.00, additive: true  },
    emissive: { sizeMul: 2.35, opacity: 1.00, additive: true  }
  };

  /* live particle ceiling per form (surface sampling) */
  const MAX_BY_SHAPE = { dust: 120000, point: 120000, shard: 90000, sphere: 60000, cube: 48000, disk: 48000 };
  const GLB_CAP_BY_SHAPE = { shard: 18000, dust: 16000, point: 16000, cube: 5000, disk: 9000, sphere: 7000 };

  /* ─────────────────────────── geometry prep ────────────────────────── */
  const MAX_TRIS = 360000;

  function rawFromGeoms(geoms) {
    const parts = [];
    let triTotal = 0;
    geoms.forEach(function (g) {
      if (!g || !g.attributes || !g.attributes.position) return;
      let n = g;
      if (n.index) n = n.toNonIndexed();
      if (!n.attributes.normal) { n = n.clone(); n.computeVertexNormals(); }
      const vc = Math.floor(n.attributes.position.count / 3) * 3;
      if (vc < 3) return;
      parts.push({ g: n, vc: vc });
      triTotal += vc / 3;
    });
    if (!triTotal) return null;

    const hasColor = parts.some(function (p) { return !!p.g.attributes.color; });

    // If the model is huge, keep an evenly-strided subset of triangles for sampling.
    const stride = Math.max(1, Math.ceil(triTotal / MAX_TRIS));
    const keptTris = parts.reduce(function (acc, p) {
      const t = Math.floor(p.vc / 3);
      return acc + Math.ceil(t / stride);
    }, 0);

    const positions = new Float32Array(keptTris * 9);
    const normals = new Float32Array(keptTris * 9);
    const colors = hasColor ? new Float32Array(keptTris * 9) : null;
    let bo = 0;
    parts.forEach(function (p) {
      const pos = p.g.attributes.position.array;
      const nrm = p.g.attributes.normal.array;
      const col = p.g.attributes.color ? p.g.attributes.color : null;
      const cItem = col ? col.itemSize : 3;
      const tris = Math.floor(p.vc / 3);
      for (let t = 0; t < tris; t += stride) {
        const base = t * 9;
        for (let k = 0; k < 9; k++) {
          positions[bo + k] = pos[base + k];
          normals[bo + k] = nrm[base + k];
        }
        if (hasColor) {
          if (col) {
            for (let v = 0; v < 3; v++) {
              const si = (t * 3 + v) * cItem;
              colors[bo + v * 3] = col.array[si];
              colors[bo + v * 3 + 1] = col.array[si + 1];
              colors[bo + v * 3 + 2] = col.array[si + 2];
            }
          } else {
            for (let k = 0; k < 9; k++) colors[bo + k] = 1;
          }
        }
        bo += 9;
      }
    });

    // normalize — center at origin, longest bounding axis = 2.0
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
    const ext = Math.max(maxX - minX, maxY - minY, maxZ - minZ) || 1;
    const sc = 2 / ext;
    let rad = 0;
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = (positions[i] - cx) * sc;
      positions[i + 1] = (positions[i + 1] - cy) * sc;
      positions[i + 2] = (positions[i + 2] - cz) * sc;
      const r2 = positions[i] * positions[i] + positions[i + 1] * positions[i + 1] + positions[i + 2] * positions[i + 2];
      if (r2 > rad) rad = r2;
    }

    return {
      positions: positions, normals: normals, colors: colors,
      triCount: keptTris, hasColor: hasColor, radius: Math.sqrt(rad),
      vweights: null, _cum: null
    };
  }

  /* per-vertex weight gradient driving ramp colours */
  function computeVertexWeights(raw, mode) {
    const p = raw.positions, n = raw.normals;
    const w = new Float32Array(p.length / 3);
    for (let i = 0, v = 0; i < p.length; i += 9, v += 3) {
      for (let k = 0; k < 3; k++) {
        const o = i + k * 3;
        const x = p[o], y = p[o + 1], z = p[o + 2];
        const nx = n[o], ny = n[o + 1], nz = n[o + 2];
        let t;
        if (mode === 'radial') {
          const r = Math.sqrt(x * x + y * y + z * z);
          t = 0.10 + 0.66 * Math.min(1, r / 1.05) + 0.24 * (0.5 + 0.5 * ny);
        } else if (mode === 'wave') {
          t = 0.50 + 0.36 * Math.sin(x * 2.0 + 0.55) + 0.12 * (y * 0.85 + 0.5 * ny);
        } else {
          t = 0.50 + 0.31 * y + 0.14 * ny;
        }
        w[v + k] = clamp01(t);
      }
    }
    raw.vweights = w;
    return w;
  }

  function triangleAreas(raw) {
    if (raw._cum) return raw._cum;
    const p = raw.positions, tris = raw.triCount;
    const cum = new Float32Array(tris);
    let total = 0;
    for (let i = 0; i < tris; i++) {
      const o = i * 9;
      const ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2];
      const bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      total += 0.5 * Math.sqrt(cx * cx + cy * cy + cz * cz);
      cum[i] = total;
    }
    raw._cum = cum;
    raw._area = total;
    return cum;
  }

  /* surface sampling → dot cloud.
     v1.2.1: `organic` (0..1) rejection-samples against organicField() so
     pockets fill densely while neighbouring areas open into airy voids;
     0 reproduces the old uniform-by-area distribution exactly. */
  function sampleSurface(raw, count, seed, organic) {
    const p = raw.positions, n = raw.normals;
    const cum = triangleAreas(raw);
    const total = cum[raw.triCount - 1] || 1;
    const wts = raw.vweights || computeVertexWeights(raw, 'form');
    const cols = raw.colors;
    const rnd = mulberry32(seed || 1);
    const clump = clamp01(organic || 0);
    const pos = new Float32Array(count * 3);
    const nrm = new Float32Array(count * 3);
    const w = new Float32Array(count);
    const srcCol = cols ? new Float32Array(count * 3) : null;
    const dens = clump > 0.001 ? new Float32Array(count) : null;
    const maxTries = clump > 0.001 ? Math.ceil(count * (1 + 4.4 * clump)) : count;
    let i = 0, tries = 0;
    while (i < count && tries < maxTries) {
      tries++;
      const r = rnd() * total;
      let lo = 0, hi = raw.triCount - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] < r) lo = mid + 1; else hi = mid;
      }
      let u = rnd(), v = rnd();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const a = 1 - u - v, b = u, c = v;
      const o = lo * 9;
      const ax = p[o], ay = p[o + 1], az = p[o + 2];
      const bx = p[o + 3], by = p[o + 4], bz = p[o + 5];
      const cx = p[o + 6], cy = p[o + 7], cz = p[o + 8];
      const px = ax * a + bx * b + cx * c;
      const py = ay * a + by * b + cy * c;
      const pz = az * a + bz * b + cz * c;
      let d = 0.5;
      if (dens) {
        // acceptance = 1 in the densest pocket, (1 - clump) in the emptiest void
        d = organicField(px, py, pz);
        const keep = 1 - clump * (1 - d * d * (3 - 2 * d));
        if (rnd() > keep) continue;
      }
      let nx = n[o] * a + n[o + 3] * b + n[o + 6] * c;
      let ny = n[o + 1] * a + n[o + 4] * b + n[o + 7] * c;
      let nz = n[o + 2] * a + n[o + 5] * b + n[o + 8] * c;
      const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz;
      nrm[i * 3] = nx; nrm[i * 3 + 1] = ny; nrm[i * 3 + 2] = nz;
      w[i] = wts[lo * 3 + 0] * a + wts[lo * 3 + 1] * b + wts[lo * 3 + 2] * c;
      if (srcCol) {
        srcCol[i * 3] = cols[o] * a + cols[o + 3] * b + cols[o + 6] * c;
        srcCol[i * 3 + 1] = cols[o + 1] * a + cols[o + 4] * b + cols[o + 7] * c;
        srcCol[i * 3 + 2] = cols[o + 2] * a + cols[o + 5] * b + cols[o + 8] * c;
      }
      if (dens) dens[i] = d;
      i++;
    }
    // if the model had vertex colours, drive the ramp by their luminance as well
    if (srcCol) {
      for (let k = 0; k < i; k++) {
        const lu = 0.2126 * srcCol[k * 3] + 0.7152 * srcCol[k * 3 + 1] + 0.0722 * srcCol[k * 3 + 2];
        w[k] = clamp01(w[k] * 0.45 + lu * 0.62);
      }
    }
    const fit = i === count;
    return {
      count: i,
      positions: fit ? pos : pos.subarray(0, i * 3),
      normals: fit ? nrm : nrm.subarray(0, i * 3),
      weights: fit ? w : w.subarray(0, i),
      srcColors: srcCol ? (fit ? srcCol : srcCol.subarray(0, i * 3)) : null,
      density: dens ? (fit ? dens : dens.subarray(0, i)) : null,
      meta: { mode: 'surface', organic: clump, attempts: tries }
    };
  }

  /* voxel grid — surface shell + even-odd solid fill along Z */
  function voxelizeRaw(raw, gridLong, seed) {
    const p = raw.positions;
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const ex = maxX - minX, ey = maxY - minY, ez = maxZ - minZ;
    const maxExt = Math.max(ex, ey, ez) || 1;
    const cell = maxExt / gridLong;
    const gx = Math.max(1, Math.ceil(ex / cell - 1e-6));
    const gy = Math.max(1, Math.ceil(ey / cell - 1e-6));
    const gz = Math.max(1, Math.ceil(ez / cell - 1e-6));
    const plane = gx * gy;

    const M = clamp(Math.round(gx * gy * gz * 7), 36000, 320000);
    const s = sampleSurface(raw, M, (seed || 1) + 7, 0);   // uniform coverage; clumping is a surface-cloud effect
    const cells = new Map(); // key -> [count, wSum, nx, ny, nz, r, g, b]
    const hasSrc = !!s.srcColors;
    for (let i = 0; i < M; i++) {
      const x = s.positions[i * 3], y = s.positions[i * 3 + 1], z = s.positions[i * 3 + 2];
      const ix = clamp(Math.floor((x - minX) / cell), 0, gx - 1);
      const iy = clamp(Math.floor((y - minY) / cell), 0, gy - 1);
      const iz = clamp(Math.floor((z - minZ) / cell), 0, gz - 1);
      const k = ix + gx * iy + plane * iz;
      let c = cells.get(k);
      if (!c) { c = [0, 0, 0, 0, 0, 0, 0, 0]; cells.set(k, c); }
      c[0]++;
      c[1] += s.weights[i];
      c[2] += s.normals[i * 3]; c[3] += s.normals[i * 3 + 1]; c[4] += s.normals[i * 3 + 2];
      if (hasSrc) { c[5] += s.srcColors[i * 3]; c[6] += s.srcColors[i * 3 + 1]; c[7] += s.srcColors[i * 3 + 2]; }
    }

    // columns for solid fill (even-odd along Z)
    const cols = new Map();
    cells.forEach(function (c, k) {
      const iz = Math.floor(k / plane);
      const rem = k - iz * plane;
      const ix = rem % gx;
      const iy = (rem - ix) / gx;
      const ck = ix + gx * iy;
      let arr = cols.get(ck);
      if (!arr) { arr = []; cols.set(ck, arr); }
      arr.push(iz);
    });
    const interior = [];
    cols.forEach(function (arr, ck) {
      if (arr.length < 2) return;
      arr.sort(function (a, b) { return a - b; });
      const ix = ck % gx;
      const iy = (ck - ix) / gx;
      for (let q = 0; q + 1 < arr.length; q += 2) {
        const z0 = arr[q], z1 = arr[q + 1];
        if (z1 - z0 < 2) continue;
        const srcKey = ix + gx * iy + plane * z0;
        const sc = cells.get(srcKey);
        for (let zz = z0 + 1; zz < z1; zz++) {
          const k = ix + gx * iy + plane * zz;
          if (cells.has(k)) continue;
          interior.push(k, sc[0], sc[1], sc[2], sc[3], sc[4], sc[5], sc[6], sc[7]);
        }
      }
    });
    const interiorCount = interior.length / 9;
    const count = cells.size + interiorCount;
    const pos = new Float32Array(count * 3);
    const nrm = new Float32Array(count * 3);
    const w = new Float32Array(count);
    const srcCol = hasSrc ? new Float32Array(count * 3) : null;
    let o = 0;
    function emit(k, cnt, wSum, nx, ny, nz, r, g, b) {
      const iz = Math.floor(k / plane);
      const rem = k - iz * plane;
      const ix = rem % gx;
      const iy = (rem - ix) / gx;
      pos[o * 3] = minX + (ix + 0.5) * cell;
      pos[o * 3 + 1] = minY + (iy + 0.5) * cell;
      pos[o * 3 + 2] = minZ + (iz + 0.5) * cell;
      const nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (nl > 1e-5) { nrm[o * 3] = nx / nl; nrm[o * 3 + 1] = ny / nl; nrm[o * 3 + 2] = nz / nl; }
      else { nrm[o * 3] = 0; nrm[o * 3 + 1] = 1; nrm[o * 3 + 2] = 0; }
      w[o] = wSum / cnt;
      if (srcCol) { srcCol[o * 3] = r / cnt; srcCol[o * 3 + 1] = g / cnt; srcCol[o * 3 + 2] = b / cnt; }
      o++;
    }
    cells.forEach(function (c, k) { emit(k, c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7]); });
    for (let i = 0; i < interior.length; i += 9) {
      emit(interior[i], interior[i + 1], interior[i + 2], interior[i + 3], interior[i + 4], interior[i + 5], interior[i + 6], interior[i + 7], interior[i + 8]);
    }
    return {
      count: o, positions: pos, normals: nrm, weights: w, srcColors: srcCol,
      meta: { mode: 'voxel', cellSize: cell, grid: [gx, gy, gz], shell: cells.size, interior: interiorCount }
    };
  }

  /* ═══════════════════════ v1.3 · offline image → volumetric dots ═══════════════════
     · foreground mask : border-connected colour cutout (flood fill) + alpha
     · SDF inflation   : 2D Euclidean distance transform → dn (0 at contour → 1 deep inside)
                         dome = sqrt(1 - (1 - dn)^2)   rounded, vertical-tangent rim
     · height source   : AI depth (Depth Anything V2, lazy in-browser) or luminance fallback,
                         normalized (p2–p98) inside the mask, mask-aware Gaussian blurred
     · front surface   : zF = K·depth·(0.68·src·rim + 0.32·dome), rim = smoothstep(dn / 0.16)
     · volume shell    : zB = −K·depth·0.58·dome^1.15 — rounded, slightly compressed back,
                         darker & cooler; same xy grid, inset 1 cell from the contour
     · z is shifted so the whole bust volume is centred on z = 0
     ═══════════════════════════════════════════════════════════════════════════════════ */
  const IMG_DEPTH_MIX = 0.68;
  const IMG_DOME_MIX = 0.32;
  const IMG_BACK_FACTOR = 0.58;
  const IMG_BACK_TAPER = 1.15;
  const IMG_Z_K = 0.90;
  const IMG_RIM_FALLOFF = 0.16;
  const IMG_LIGHT = (function () { const v = [-0.30, 0.42, 0.86]; const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();

  /* 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher) */
  function edt1d(f, n, d, v, z) {
    let k = 0;
    v[0] = 0; z[0] = -1e30; z[1] = 1e30;
    for (let q = 1; q < n; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k] && k > 0) {
        k--;
        s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q; z[k] = s; z[k + 1] = 1e30;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      const dq = q - v[k];
      d[q] = dq * dq + f[v[k]];
    }
  }
  /* in-place 2D squared EDT over a cols×rows grid (0 = background, INF = foreground) */
  function edt2d(grid, cols, rows) {
    const maxN = Math.max(cols, rows);
    const f = new Float64Array(maxN), d = new Float64Array(maxN), v = new Int32Array(maxN), z = new Float64Array(maxN + 1);
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) f[y] = grid[y * cols + x];
      edt1d(f, rows, d, v, z);
      for (let y = 0; y < rows; y++) grid[y * cols + x] = d[y];
    }
    for (let y = 0; y < rows; y++) {
      const o = y * cols;
      for (let x = 0; x < cols; x++) f[x] = grid[o + x];
      edt1d(f, cols, d, v, z);
      for (let x = 0; x < cols; x++) grid[o + x] = d[x];
    }
  }
  /* mask-aware separable Gaussian blur (normalized by mask weight → no background bleed) */
  function blurMasked(src, mask, cols, rows, sigma, passes) {
    const r = Math.max(1, Math.ceil(sigma * 2.2));
    const k = new Float32Array(r * 2 + 1);
    let ks = 0;
    for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); ks += k[i + r]; }
    for (let i = 0; i < k.length; i++) k[i] /= ks;
    let a = Float32Array.from(src);
    const b = new Float32Array(src.length);
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < rows; y++) {
        const o = y * cols;
        for (let x = 0; x < cols; x++) {
          let s = 0, sw = 0;
          for (let i = -r; i <= r; i++) {
            const xx = x + i; if (xx < 0 || xx >= cols) continue;
            const j = o + xx; if (!mask[j]) continue;
            const ww = k[i + r]; s += a[j] * ww; sw += ww;
          }
          b[o + x] = sw > 1e-6 ? s / sw : a[o + x];
        }
      }
      for (let y = 0; y < rows; y++) {
        const o = y * cols;
        for (let x = 0; x < cols; x++) {
          let s = 0, sw = 0;
          for (let i = -r; i <= r; i++) {
            const yy = y + i; if (yy < 0 || yy >= rows) continue;
            const j = yy * cols + x; if (!mask[j]) continue;
            const ww = k[i + r]; s += b[j] * ww; sw += ww;
          }
          a[o + x] = sw > 1e-6 ? s / sw : b[o + x];
        }
      }
    }
    return a;
  }

  /* 2D image → image relief (surface dots or voxel blocks) + v1.3 volume shell */
  function sampleImage(img, opts) {
    const W0 = img.width, H0 = img.height, data = img.data;
    const aspect = W0 / H0;
    const density = opts.density;
    const voxel = opts.mode === 'voxel';
    const colsLong = voxel
      ? Math.round(36 + 92 * (density / 100))
      : Math.round(56 + 244 * (density / 100));   // v1.3 — finer image grid (300 cols at 100)
    let colsX, colsY;
    if (aspect >= 1) { colsX = colsLong; colsY = Math.max(8, Math.round(colsLong / aspect)); }
    else { colsY = colsLong; colsX = Math.max(8, Math.round(colsLong * aspect)); }
    let WW, HH, cell;
    if (aspect >= 1) { WW = 2.0; HH = 2.0 / aspect; cell = WW / colsX; }
    else { HH = 2.0; WW = 2.0 * aspect; cell = HH / colsY; }

    const depth = opts.depth;
    const cutout = opts.cutout || 'off';
    const volume = !voxel && opts.volume !== false;
    const ai = (opts.aiDepth && opts.aiDepth.data && opts.aiDepth.width) ? opts.aiDepth : null;
    const rnd = mulberry32(99);
    const cap = colsX * colsY;

    function px(ix, iy) {
      ix = clamp(ix, 0, W0 - 1); iy = clamp(iy, 0, H0 - 1);
      return (iy * W0 + ix) * 4;
    }
    function lumaAt(ix, iy) {
      const o = px(ix, iy);
      const a = data[o + 3] / 255;
      if (a < 0.04) return 0;
      return (0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) / 255;
    }

    /* 1 · rasterise the image into the sampling grid */
    const cr = new Float32Array(cap), cg = new Float32Array(cap), cb = new Float32Array(cap);
    const ca = new Float32Array(cap), cl = new Float32Array(cap);
    for (let cy = 0; cy < colsY; cy++) {
      for (let cx = 0; cx < colsX; cx++) {
        const x0 = Math.floor(cx / colsX * W0);
        const x1 = Math.max(x0 + 1, Math.floor((cx + 1) / colsX * W0));
        const y0 = Math.floor(cy / colsY * H0);
        const y1 = Math.max(y0 + 1, Math.floor((cy + 1) / colsY * H0));
        let sr = 0, sg = 0, sb = 0, sa = 0, cnt = 0;
        const stepX = Math.max(1, Math.floor((x1 - x0) / 4));
        const stepY = Math.max(1, Math.floor((y1 - y0) / 4));
        for (let yy = y0; yy < y1; yy += stepY) {
          for (let xx = x0; xx < x1; xx += stepX) {
            const o = px(xx, yy);
            sr += data[o]; sg += data[o + 1]; sb += data[o + 2]; sa += data[o + 3]; cnt++;
          }
        }
        const i = cy * colsX + cx;
        if (!cnt) continue;
        cr[i] = sr / cnt / 255; cg[i] = sg / cnt / 255; cb[i] = sb / cnt / 255; ca[i] = sa / cnt / 255;
        cl[i] = 0.2126 * cr[i] + 0.7152 * cg[i] + 0.0722 * cb[i];
      }
    }

    /* 2 · foreground mask: border-connected colour key (flood fill keeps interior shadows) */
    const isBg = new Uint8Array(cap);
    for (let i = 0; i < cap; i++) {
      if (ca[i] < 0.12) { isBg[i] = 1; continue; }
      if (cutout === 'black') {
        if (cl[i] < 0.10) isBg[i] = 1;
      } else if (cutout === 'white') {
        const mn = Math.min(cr[i], cg[i], cb[i]), mx = Math.max(cr[i], cg[i], cb[i]);
        if (cl[i] > 0.88 && (mx - mn) < 0.16) isBg[i] = 1;
      }
    }
    const blocked = new Uint8Array(cap);
    const stack = new Int32Array(cap);
    let sp = 0;
    function pushBg(i) { if (!blocked[i] && isBg[i]) { blocked[i] = 1; stack[sp++] = i; } }
    for (let x = 0; x < colsX; x++) { pushBg(x); pushBg((colsY - 1) * colsX + x); }
    for (let y = 0; y < colsY; y++) { pushBg(y * colsX); pushBg(y * colsX + colsX - 1); }
    while (sp > 0) {
      const i = stack[--sp];
      const x = i % colsX, y = (i - x) / colsX;
      if (x > 0) pushBg(i - 1);
      if (x < colsX - 1) pushBg(i + 1);
      if (y > 0) pushBg(i - colsX);
      if (y < colsY - 1) pushBg(i + colsX);
    }
    const fg = new Uint8Array(cap);
    let fgCount = 0;
    for (let i = 0; i < cap; i++) {
      if (!blocked[i] && ca[i] >= 0.12) { fg[i] = 1; fgCount++; }
    }
    if (fgCount < 16) {
      // the colour key ate everything (e.g. white subject on white BG) → keep all opaque cells
      for (let i = 0; i < cap; i++) { fg[i] = ca[i] >= 0.12 ? 1 : 0; if (fg[i]) fgCount++; }
      if (fgCount < 16) { for (let i = 0; i < cap; i++) { fg[i] = 1; } fgCount = cap; }
    }

    /* 3 · 2D Euclidean distance transform → silhouette inflation (SDF dome) */
    const dist = new Float32Array(cap);
    for (let i = 0; i < cap; i++) dist[i] = fg[i] ? 1e20 : 0;
    edt2d(dist, colsX, colsY);
    let maxDe = 0.5;
    for (let i = 0; i < cap; i++) {
      if (!fg[i]) { dist[i] = 0; continue; }
      dist[i] = Math.sqrt(dist[i]);
      const de = Math.max(0, dist[i] - 0.5);
      if (de > maxDe) maxDe = de;
    }
    const dn = new Float32Array(cap), dome = new Float32Array(cap), rim = new Float32Array(cap);
    for (let i = 0; i < cap; i++) {
      if (!fg[i]) continue;
      const de = Math.max(0, dist[i] - 0.5);
      const x = Math.min(1, de / maxDe);
      dn[i] = x;
      dome[i] = Math.sqrt(Math.max(0, 1 - (1 - x) * (1 - x)));
      const t = x >= IMG_RIM_FALLOFF ? 1 : x / IMG_RIM_FALLOFF;
      rim[i] = t * t * (3 - 2 * t);
    }

    /* 4 · height source: AI depth map (preferred) or luminance fallback, normalized in-mask */
    const srcN = new Float32Array(cap);
    let depthSource = 'luma';
    const raw = new Float32Array(fgCount);
    let k = 0;
    if (ai) {
      const aw = ai.width | 0, ah = ai.height | 0;
      for (let cy = 0; cy < colsY; cy++) {
        for (let cx = 0; cx < colsX; cx++) {
          const i = cy * colsX + cx;
          if (!fg[i]) continue;
          const u = (cx + 0.5) / colsX, v = (cy + 0.5) / colsY;
          const fx = Math.min(aw - 1.001, Math.max(0, u * aw - 0.5));
          const fy = Math.min(ah - 1.001, Math.max(0, v * ah - 0.5));
          const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
          const o00 = y0 * aw + x0, o10 = o00 + 1, o01 = o00 + aw, o11 = o01 + 1;
          const a = ai.data[o00] + (ai.data[o10] - ai.data[o00]) * tx;
          const b = ai.data[o01] + (ai.data[o11] - ai.data[o01]) * tx;
          const val = a + (b - a) * ty;
          srcN[i] = val;
          raw[k++] = val;
        }
      }
      depthSource = 'ai';
    } else {
      for (let i = 0; i < cap; i++) {
        if (!fg[i]) continue;
        srcN[i] = cl[i];
        raw[k++] = cl[i];
      }
    }
    raw.sort();
    const lo = raw[Math.max(0, Math.floor(raw.length * 0.02))];
    const hi = raw[Math.min(raw.length - 1, Math.floor(raw.length * 0.98))];
    const span = Math.max(1e-6, hi - lo);
    for (let i = 0; i < cap; i++) if (fg[i]) srcN[i] = clamp01((srcN[i] - lo) / span);
    const smooth = blurMasked(srcN, fg, colsX, colsY, ai ? 1.15 : 2.0, 2);   // AI depth is clean; luminance gets extra smoothing

    /* 5 · front height field + rounded back shell field */
    const depthK = depth * IMG_Z_K;
    const zF = new Float32Array(cap), zB = new Float32Array(cap), hN = new Float32Array(cap);
    for (let i = 0; i < cap; i++) {
      if (!fg[i]) continue;
      const h = clamp01(IMG_DEPTH_MIX * smooth[i] * rim[i] + IMG_DOME_MIX * dome[i]);
      hN[i] = h;
      zF[i] = depthK * h;
      zB[i] = -depthK * IMG_BACK_FACTOR * Math.pow(dome[i], IMG_BACK_TAPER);
    }
    const zShift = depthK * (1 - IMG_BACK_FACTOR) * 0.5;

    function zfAt(cx, cy) {
      if (cx < 0 || cy < 0 || cx >= colsX || cy >= colsY) return 0;
      const i = cy * colsX + cx;
      return fg[i] ? zF[i] : 0;
    }
    function zbAt(cx, cy) {
      if (cx < 0 || cy < 0 || cx >= colsX || cy >= colsY) return 0;
      const i = cy * colsX + cx;
      return fg[i] ? zB[i] : 0;
    }

    /* 6 · emit front dots (+ rounded back-shell dots) */
    const maxN = cap * (volume ? 2 : 1);
    const pos = new Float32Array(maxN * 3);
    const nrm = new Float32Array(maxN * 3);
    const w = new Float32Array(maxN);
    const srcCol = new Float32Array(maxN * 3);
    const tone = new Float32Array(maxN);
    let n = 0, frontCount = 0, backCount = 0;
    let zMin = Infinity, zMax = -Infinity;

    for (let cy = 0; cy < colsY; cy++) {
      for (let cx = 0; cx < colsX; cx++) {
        const i = cy * colsX + cx;
        if (!fg[i]) continue;
        const r = cr[i], g = cg[i], b = cb[i], luma = cl[i];
        const jx = voxel ? 0 : (rnd() - 0.5) * cell * 0.82;
        const jy = voxel ? 0 : (rnd() - 0.5) * cell * 0.82;
        const x = -WW / 2 + (cx + 0.5) / colsX * WW + jx;
        const y = HH / 2 - (cy + 0.5) / colsY * HH + jy;

        // ── front surface ──
        let z = zF[i] - zShift;
        if (voxel) z = Math.round(z / (cell * 0.55)) * cell * 0.55;
        let nx = -(zfAt(cx + 2, cy) - zfAt(cx - 2, cy)) / (4 * cell);
        let ny = -(zfAt(cx, cy - 2) - zfAt(cx, cy + 2)) / (4 * cell);
        let nz = 1;
        const nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx /= nl; ny /= nl; nz /= nl;
        const o = n * 3;
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
        nrm[o] = nx; nrm[o + 1] = ny; nrm[o + 2] = nz;
        w[n] = clamp01(luma);
        srcCol[o] = srgbToLinear(r); srcCol[o + 1] = srgbToLinear(g); srcCol[o + 2] = srgbToLinear(b);
        // v1.3 — sculpted lambert tone from the true height-field normal (key from upper-left-front)
        tone[n] = 0.26 + 1.80 * Math.pow(clamp01(nx * IMG_LIGHT[0] + ny * IMG_LIGHT[1] + nz * IMG_LIGHT[2]), 1.45);
        if (z < zMin) zMin = z;
        if (z > zMax) zMax = z;
        n++; frontCount++;

        // ── rounded back shell (volume) ──
        if (volume && dist[i] >= 1.0 && dome[i] > 0.02) {
          const bjx = (rnd() - 0.5) * cell * 0.9, bjy = (rnd() - 0.5) * cell * 0.9;
          const bx = -WW / 2 + (cx + 0.5) / colsX * WW + bjx;
          const by = HH / 2 - (cy + 0.5) / colsY * HH + bjy;
          const bz = zB[i] - zShift;
          let bnx = (zbAt(cx + 1, cy) - zbAt(cx - 1, cy)) / (2 * cell);
          let bny = (zbAt(cx, cy - 1) - zbAt(cx, cy + 1)) / (2 * cell);
          let bnz = -1;
          const bnl = Math.sqrt(bnx * bnx + bny * bny + bnz * bnz);
          bnx /= bnl; bny /= bnl; bnz /= bnl;
          const bo = n * 3;
          pos[bo] = bx; pos[bo + 1] = by; pos[bo + 2] = bz;
          nrm[bo] = bnx; nrm[bo + 1] = bny; nrm[bo + 2] = bnz;
          w[n] = clamp01(luma) * 0.30;
          srcCol[bo] = srgbToLinear(r) * 0.34; srcCol[bo + 1] = srgbToLinear(g) * 0.38; srcCol[bo + 2] = srgbToLinear(b) * 0.46;
          tone[n] = 0.16 + 0.34 * Math.pow(clamp01(-(bnx * IMG_LIGHT[0] + bny * IMG_LIGHT[1]) * 0.5 + bnz * -0.45), 1.0);
          if (bz < zMin) zMin = bz;
          if (bz > zMax) zMax = bz;
          n++; backCount++;
        }
      }
    }

    return {
      count: n, positions: pos.subarray(0, n * 3), normals: nrm.subarray(0, n * 3),
      weights: w.subarray(0, n), srcColors: srcCol.subarray(0, n * 3), tone: tone.subarray(0, n),
      meta: {
        mode: voxel ? 'voxel' : 'image', kind: 'image', cellSize: cell, cols: [colsX, colsY], world: [WW, HH],
        depthSource: depthSource, volume: volume, frontCount: frontCount, backCount: backCount,
        dMax: +maxDe.toFixed(2), zRange: [+zMin.toFixed(3), +zMax.toFixed(3)],
        aiDims: ai ? [ai.width, ai.height] : null
      }
    };
  }

  /* ─────────────────────────── export templates ─────────────────────── */
  function buildTemplate(shape) {
    if (shape === 'shard') {
      // irregular triangular bipyramid crystal shard — flat face normals
      const top = [0.07, 0.64, 0.02], bot = [-0.04, -0.56, -0.03];
      const ring = [
        [0.36, 0.04, 0.02],
        [-0.15, -0.05, 0.31],
        [-0.18, 0.03, -0.29]
      ];
      const faces = [];
      for (let i = 0; i < 3; i++) {
        faces.push([top, ring[i], ring[(i + 1) % 3]]);
        faces.push([bot, ring[(i + 1) % 3], ring[i]]);
      }
      const pos = new Float32Array(faces.length * 9), nrm = new Float32Array(faces.length * 9);
      const idx = new Uint16Array(faces.length * 3);
      faces.forEach(function (f, fi) {
        const a = f[0], b = f[1], c = f[2];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        for (let k = 0; k < 3; k++) {
          const o = fi * 3 + k;
          pos[o * 3] = f[k][0]; pos[o * 3 + 1] = f[k][1]; pos[o * 3 + 2] = f[k][2];
          nrm[o * 3] = nx; nrm[o * 3 + 1] = ny; nrm[o * 3 + 2] = nz;
          idx[o] = o;
        }
      });
      return { pos: pos, nrm: nrm, idx: idx, vc: faces.length * 3, tris: faces.length };
    }
    if (shape === 'cube') {
      // 24 verts, 36 indices, flat face normals
      const faces = [
        { n: [1, 0, 0], v: [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]] },
        { n: [-1, 0, 0], v: [[-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5], [-0.5, -0.5, -0.5]] },
        { n: [0, 1, 0], v: [[-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5]] },
        { n: [0, -1, 0], v: [[-0.5, -0.5, 0.5], [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5]] },
        { n: [0, 0, 1], v: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
        { n: [0, 0, -1], v: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] }
      ];
      const pos = new Float32Array(72), nrm = new Float32Array(72), idx = new Uint16Array(36);
      let vo = 0, io = 0;
      faces.forEach(function (f) {
        f.v.forEach(function (v) { pos[vo * 3] = v[0]; pos[vo * 3 + 1] = v[1]; pos[vo * 3 + 2] = v[2]; nrm[vo * 3] = f.n[0]; nrm[vo * 3 + 1] = f.n[1]; nrm[vo * 3 + 2] = f.n[2]; vo++; });
        const b = vo - 4;
        idx[io++] = b; idx[io++] = b + 1; idx[io++] = b + 2;
        idx[io++] = b; idx[io++] = b + 2; idx[io++] = b + 3;
      });
      return { pos: pos, nrm: nrm, idx: idx, vc: 24, tris: 12 };
    }
    if (shape === 'disk') {
      const SEG = 12;
      const pos = new Float32Array((SEG + 2) * 3), nrm = new Float32Array((SEG + 2) * 3), idx = new Uint16Array(SEG * 3);
      pos[0] = 0; pos[1] = 0; pos[2] = 0;
      nrm[0] = 0; nrm[1] = 0; nrm[2] = 1;
      for (let i = 0; i <= SEG; i++) {
        const a = i / SEG * Math.PI * 2;
        pos[(i + 1) * 3] = Math.cos(a) * 0.5;
        pos[(i + 1) * 3 + 1] = Math.sin(a) * 0.5;
        pos[(i + 1) * 3 + 2] = 0;
        nrm[(i + 1) * 3] = 0; nrm[(i + 1) * 3 + 1] = 0; nrm[(i + 1) * 3 + 2] = 1;
      }
      for (let i = 0; i < SEG; i++) {
        idx[i * 3] = 0; idx[i * 3 + 1] = i + 1; idx[i * 3 + 2] = i + 2;
      }
      return { pos: pos, nrm: nrm, idx: idx, vc: SEG + 2, tris: SEG };
    }
    // sphere — smooth-shaded indexed icosahedron (12 verts / 20 tris)
    const t = (1 + Math.sqrt(5)) / 2;
    const V = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
      [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
    ];
    const F = [
      0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
      1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
      3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
      4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1
    ];
    const pos = new Float32Array(36), nrm = new Float32Array(36), idx = new Uint16Array(F);
    for (let i = 0; i < 12; i++) {
      const l = Math.sqrt(V[i][0] * V[i][0] + V[i][1] * V[i][1] + V[i][2] * V[i][2]);
      pos[i * 3] = nrm[i * 3] = (V[i][0] / l) * 0.5;
      pos[i * 3 + 1] = nrm[i * 3 + 1] = (V[i][1] / l) * 0.5;
      pos[i * 3 + 2] = nrm[i * 3 + 2] = (V[i][2] / l) * 0.5;
    }
    return { pos: pos, nrm: nrm, idx: idx, vc: 12, tris: 20 };
  }

  /* ─────────────────────────── environment ──────────────────────────── */
  function makeEnvTexture(renderer, kind) {
    const c = document.createElement('canvas');
    if (kind === 'obsidian') {
      /* Obsidian studio: deep charcoal cyclorama + sharp white softbox strips.
         Fed through PMREMGenerator so CRYSTAL / OBSIDIAN / CHROME facets pick up
         crisp white strip reflections without any HDR download. */
      c.width = 1024; c.height = 512;
      const x = c.getContext('2d');
      const bg = x.createLinearGradient(0, 0, 0, 512);
      bg.addColorStop(0, '#0a0b0d');
      bg.addColorStop(0.42, '#14161a');
      bg.addColorStop(0.50, '#1d2025');
      bg.addColorStop(0.58, '#0b0c0f');
      bg.addColorStop(1, '#020203');
      x.fillStyle = bg; x.fillRect(0, 0, 1024, 512);
      function blob(cx, cy, rx, ry, a, col) {
        x.save(); x.translate(cx, cy); x.scale(rx / ry, 1);
        const gr = x.createRadialGradient(0, 0, 0, 0, 0, ry);
        gr.addColorStop(0, 'rgba(' + col + ',' + a + ')');
        gr.addColorStop(0.5, 'rgba(' + col + ',' + (a * 0.4) + ')');
        gr.addColorStop(1, 'rgba(' + col + ',0)');
        x.fillStyle = gr; x.beginPath(); x.arc(0, 0, ry, 0, Math.PI * 2); x.fill(); x.restore();
      }
      function strip(x0, y0, w, h, blur) {
        x.save();
        x.shadowColor = 'rgba(255,255,255,0.95)'; x.shadowBlur = blur || 8;
        x.fillStyle = '#ffffff'; x.fillRect(x0, y0, w, h);
        x.restore();
      }
      blob(512, 150, 340, 130, 0.14, '235,240,250');
      strip(160, 66, 320, 24, 12);    // long overhead softbox
      strip(560, 48, 40, 236, 8);     // tall key strip
      strip(824, 88, 18, 204, 6);     // thin kicker
      strip(238, 232, 168, 12, 8);    // side bar
      strip(664, 252, 124, 10, 8);    // low bar
      strip(56, 298, 30, 124, 8);     // near-side strip
      strip(944, 206, 34, 134, 8);    // back strip
      blob(470, 176, 30, 26, 0.9, '255,255,255');
      blob(720, 118, 22, 20, 0.85, '255,255,255');
      const fl = x.createLinearGradient(0, 420, 0, 512);
      fl.addColorStop(0, 'rgba(165,175,190,0)');
      fl.addColorStop(0.5, 'rgba(165,175,190,0.24)');
      fl.addColorStop(1, 'rgba(60,64,72,0.08)');
      x.fillStyle = fl; x.fillRect(0, 420, 1024, 92);
      const tex = new T.CanvasTexture(c);
      tex.mapping = T.EquirectangularReflectionMapping;
      tex.encoding = T.sRGBEncoding;
      const pm = new T.PMREMGenerator(renderer);
      pm.compileEquirectangularShader();
      const out = pm.fromEquirectangular(tex).texture;
      pm.dispose(); tex.dispose();
      return out;
    }
    c.width = 512; c.height = 256;
    const x = c.getContext('2d');
    let top, mid, bot, glowCol;
    if (kind === 'alabaster') { top = '#d9dadc'; mid = '#f4f2ed'; bot = '#b9b3a8'; glowCol = '255,252,244'; }
    else if (kind === 'twilight') { top = '#0d1730'; mid = '#2c3a78'; bot = '#04060c'; glowCol = '196,224,255'; }
    else { top = '#1f2329'; mid = '#59616d'; bot = '#07080a'; glowCol = '255,240,214'; }
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(0.44, mid);
    g.addColorStop(0.50, kind === 'alabaster' ? '#ffffff' : '#c9d2dc');
    g.addColorStop(0.56, mid);
    g.addColorStop(1, bot);
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);

    function soft(cx, cy, rx, ry, a) {
      x.save();
      x.translate(cx, cy); x.scale(rx / ry, 1);
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, ry);
      gr.addColorStop(0, 'rgba(' + glowCol + ',' + a + ')');
      gr.addColorStop(0.55, 'rgba(' + glowCol + ',' + (a * 0.45) + ')');
      gr.addColorStop(1, 'rgba(' + glowCol + ',0)');
      x.fillStyle = gr;
      x.beginPath(); x.arc(0, 0, ry, 0, Math.PI * 2); x.fill();
      x.restore();
    }
    soft(110, 78, 70, 46, 0.95);
    soft(352, 64, 96, 54, 0.80);
    soft(262, 150, 130, 34, 0.55);
    soft(450, 120, 52, 30, 0.55);

    const tex = new T.CanvasTexture(c);
    tex.mapping = T.EquirectangularReflectionMapping;
    tex.encoding = T.sRGBEncoding;
    const pm = new T.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    const out = pm.fromEquirectangular(tex).texture;
    pm.dispose(); tex.dispose();
    return out;
  }

  function makeGlowTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.30, 'rgba(255,255,255,1)');
    g.addColorStop(0.50, 'rgba(255,255,255,0.50)');
    g.addColorStop(0.78, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new T.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }

  /* crisp micro-spark sprite for DUST form — hard core + rapid falloff */
  function makeSparkTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,1)');
    g.addColorStop(0.34, 'rgba(255,255,255,0.62)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    // faint 4-point star glint
    x.globalAlpha = 0.35;
    x.fillStyle = '#ffffff';
    x.fillRect(31, 5, 2, 54);
    x.fillRect(5, 31, 54, 2);
    const t = new T.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }

  /* rotational shard geometry (flat-shaded triangular bipyramid) */
  function makeShardGeometry() {
    const tpl = buildTemplate('shard');
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(tpl.pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(tpl.nrm, 3));
    g.setIndex(new T.BufferAttribute(tpl.idx, 1));
    return g;
  }

  /* per-instance drift / dispersion vectors derived from the base cloud:
     outward normal push + curl-ish multi-frequency noise, with a long tail
     of far-flung fragments so edges feather into floating dust. */
  function computeDrift(cloud, seed) {
    const n = cloud.count;
    const p = cloud.positions, nr = cloud.normals;
    const drift = new Float32Array(n * 3);
    const rnd = mulberry32((seed || 1) ^ 0x5bd1e995);
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const x = p[o], y = p[o + 1], z = p[o + 2];
      const nx = nr[o], ny = nr[o + 1], nz = nr[o + 2];
      const f = 1.25;
      let vx = vnoise3(x * f + 11.3, y * f + 2.1, z * f + 5.7) - 0.5;
      let vy = vnoise3(x * f + 3.7, y * f + 7.9, z * f + 1.3) - 0.5;
      let vz = vnoise3(x * f + 9.1, y * f + 4.3, z * f + 8.2) - 0.5;
      vx += 0.62 * (vnoise3(x * 2.8 + 21.1, y * 2.8 + 13.3, z * 2.8 + 6.4) - 0.5);
      vy += 0.62 * (vnoise3(x * 2.8 + 17.4, y * 2.8 + 9.8, z * 2.8 + 14.6) - 0.5);
      vz += 0.62 * (vnoise3(x * 2.8 + 8.2, y * 2.8 + 24.5, z * 2.8 + 19.7) - 0.5);
      // low-frequency shell bulge so whole clusters lift off together
      const bulge = vnoise3(x * 0.9 + 4.4, y * 0.9 + 9.2, z * 0.9 + 2.6);
      const rl = Math.sqrt(x * x + y * y + z * z) || 1;
      const rx = x / rl, ry = y / rl, rz = z / rl;
      const shell = 0.30 + 1.65 * Math.pow(rnd(), 2.3);
      // radial outward push keeps the cavity open and feathers the silhouette
      vx = rx * (0.38 + bulge * 0.95) + nx * 0.14 + vx * 1.85;
      vy = ry * (0.38 + bulge * 0.95) + ny * 0.14 + vy * 1.85;
      vz = rz * (0.38 + bulge * 0.95) + nz * 0.14 + vz * 1.85;
      const vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
      drift[o] = (vx / vl) * shell;
      drift[o + 1] = (vy / vl) * shell;
      drift[o + 2] = (vz / vl) * shell;
    }
    cloud.drift = drift;
    // per-instance shard orientation + elongated aspect ratios (long tail of chunks)
    const rot = new Float32Array(n * 3);
    const scl = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      rot[o] = rnd() * Math.PI * 2; rot[o + 1] = rnd() * Math.PI * 2; rot[o + 2] = rnd() * Math.PI * 2;
      const aspect = 0.72 + 1.45 * Math.pow(rnd(), 1.7);
      scl[o] = 0.40 + 0.85 * Math.pow(rnd(), 1.3);       // X width
      scl[o + 1] = aspect * (1.0 + 0.5 * rnd());          // Y length (long axis)
      scl[o + 2] = 0.28 + 0.62 * rnd();                   // Z depth
    }
    cloud.shardRot = rot;
    cloud.shardScale = scl;
    return drift;
  }

  /* ═══════════════════════ FLOW MOTION SHADER (v1.2 · wells v1.2.2) ══
     GPU vertex-field displacement shared by DUST / POINT and every
     instanced form (SHARD · SPHERE · CUBE · DISK).
       · curl of a 3-wave harmonic potential → divergence-free silky swirl
       · v1.2.2 slow low-frequency domain warp BEFORE wells & drift, so every
         gravity region is an organic curved ribbon — never a rigid circle
       · slow breathing radial ripple
       · v1.2.1 heavy-tailed per-particle speed / phase / amplitude (calm core,
         lively mid-field filaments, a few wandering halo grains)
       · v1.2.2 continuous Gaussian gravity wells (zero hard cutoff, zero inner
         donut ring): soft dipole pull/push + gentle vortex, asymptotic decay
       · v1.2.2 smooth tanh displacement saturation (no invisible wall / crease)
       · transient pointer field (repel / swirl) that springs back on leave
     Displacement orbits the particle's own home position. uFlowAmp = 0 ⇒
     exact rest shape.                                                    */
  const STIPPLE_FLOW_GLSL = [
    'uniform float uFlowTime;',
    'uniform float uFlowAmp;',
    'uniform float uFlowFreq;',
    'uniform float uFlowBreath;',
    'uniform vec3  uCursor;',
    'uniform float uCursorStr;',
    'uniform float uCursorMode;',
    'uniform float uCursorR;',
    'uniform float uWellAmt;',
    'uniform vec4  uWellA[4];',
    'uniform vec4  uWellB[4];',
    'float stippleHash3(vec3 p, float s) {',
    '  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)) + s * 17.137) * 43758.5453);',
    '}',
    'vec3 stippleCurl(vec3 q, float t) {',
    '  vec3 a1 = vec3( 1.00,  0.83,  0.61);',
    '  vec3 b1 = vec3(-0.72,  1.11,  0.94);',
    '  vec3 c1 = vec3( 0.86, -0.58,  1.19);',
    '  float p1 = dot(a1, q) * 1.37 + t * 0.71;',
    '  float p2 = dot(b1, q) * 1.71 - t * 0.63;',
    '  float p3 = dot(c1, q) * 1.23 + t * 0.57;',
    '  vec3 g1 = a1 * (0.62 * 1.37 * cos(p1));',
    '  vec3 g2 = b1 * (0.58 * 1.71 * cos(p2));',
    '  vec3 g3 = c1 * (0.54 * 1.23 * cos(p3));',
    '  vec3 curl = vec3(g3.y - g2.z, g1.z - g3.x, g2.x - g1.y);',
    '  vec3 a2 = vec3(-0.55,  1.31,  0.77);',
    '  vec3 b2 = vec3( 1.17, -0.46,  0.91);',
    '  vec3 c2 = vec3( 0.63,  0.88, -1.27);',
    '  float p4 = dot(a2, q) * 3.10 - t * 1.51 + 1.7;',
    '  float p5 = dot(b2, q) * 2.70 + t * 1.33 + 4.2;',
    '  float p6 = dot(c2, q) * 3.40 - t * 1.17 + 2.6;',
    '  vec3 g4 = a2 * (0.40 * 3.10 * cos(p4));',
    '  vec3 g5 = b2 * (0.36 * 2.70 * cos(p5));',
    '  vec3 g6 = c2 * (0.34 * 3.40 * cos(p6));',
    '  vec3 curl2 = vec3(g6.y - g5.z, g4.z - g6.x, g5.x - g4.y);',
    '  return curl * 0.62 + curl2 * 0.30;',
    '}',
    '/* v1.2.2 — slow low-frequency domain warp, evaluated BEFORE wells & drift. A circular Gaussian in warped space lands as a curved asymmetric organic ribbon. */',
    'vec3 stippleWarp(vec3 p, float t) {',
    '  float a1 = sin(p.y * 1.15 + p.z * 0.62 + t * 0.191);',
    '  float b1 = cos(p.z * 1.07 - p.x * 0.71 - t * 0.157);',
    '  float a2 = sin(p.x * 1.23 - p.y * 0.83 + t * 0.223);',
    '  float b2 = cos(p.y * 0.97 + p.z * 1.11 + t * 0.139);',
    '  float a3 = sin(p.z * 1.31 + p.x * 0.69 - t * 0.173);',
    '  float b3 = cos(p.x * 0.94 - p.z * 0.88 + t * 0.203);',
    '  vec3 w = vec3(',
    '    a1 * b1 + 0.42 * sin(p.x * 2.37 + p.y * 0.71 + t * 0.117),',
    '    a2 * b2 + 0.42 * sin(p.y * 2.21 + p.z * 0.64 - t * 0.131),',
    '    a3 * b3 + 0.42 * sin(p.z * 2.53 + p.x * 0.58 + t * 0.149));',
    '  return p + w * 0.34;',
    '}',
    '/* uWellA[i] = (centre xyz, sigma).  uWellB[i] = (strength, swirl, fade 0..1, polarity +1 pull / -1 push).',
    '   v1.2.2 — pure continuous Gaussian influence: NO radius cutoff and NO inner donut ring.',
    '     radial  = d * exp(-r²/2σ²)            → smooth dipole, linear at centre, zero at infinity',
    '     swirl   = cross(axis, d)/sqrt(r²+ε²) * exp(-r²/2σ²) → gentle vortex vanishing at centre */',
    'vec3 stippleWells(vec3 q) {',
    '  if (uWellAmt <= 0.0001) return vec3(0.0);',
    '  vec3 disp = vec3(0.0);',
    '  for (int i = 0; i < 4; i++) {',
    '    vec4 A = uWellA[i];',
    '    vec4 B = uWellB[i];',
    '    float fade = B.z;',
    '    if (fade < 0.002) continue;',
    '    float sig = max(A.w, 0.10);',
    '    vec3 d = A.xyz - q;',
    '    float r2 = dot(d, d);',
    '    float g = exp(-r2 / (2.0 * sig * sig));',
    '    float fi = float(i);',
    '    vec3 axis = normalize(vec3(sin(fi * 2.13 + 0.7), 0.55 + 0.35 * cos(fi * 1.71), cos(fi * 3.31 + 1.9)));',
    '    vec3 tang = cross(axis, d) * inversesqrt(r2 + 0.02);',
    '    vec3 wd = d * (g * B.x * 0.86 * B.w);',
    '    wd += tang * (g * B.y * sig * 0.68);',
    '    disp += wd * (fade * uWellAmt);',
    '  }',
    '  return disp;',
    '}',
    '/* v1.2.2 — signed wake strength of the warped Gaussian field (subtle per-grain shimmer) */',
    'float stippleWake(vec3 q) {',
    '  if (uWellAmt <= 0.0001) return 0.0;',
    '  float s = 0.0;',
    '  for (int i = 0; i < 4; i++) {',
    '    vec4 A = uWellA[i];',
    '    vec4 B = uWellB[i];',
    '    float fade = B.z;',
    '    if (fade < 0.002) continue;',
    '    float sig = max(A.w, 0.10);',
    '    vec3 d = A.xyz - q;',
    '    float g = exp(-dot(d, d) / (2.0 * sig * sig));',
    '    s += g * fade * B.w * B.x;',
    '  }',
    '  return clamp(s * 0.85, -1.0, 1.0);',
    '}',
    'vec3 stippleFlow(vec3 home) {',
    '  if (uFlowAmp <= 0.00001) return vec3(0.0);',
    '  float h1 = stippleHash3(home, 1.0);',
    '  float h2 = stippleHash3(home, 2.0);',
    '  float h3 = stippleHash3(home, 3.0);',
    '  float tail = pow(h2, 4.0);',
    '  float rl = length(home);',
    '  float live = mix(0.55, 1.16, smoothstep(0.18, 0.85, rl));',
    '  float ampVar = (mix(0.26, 1.04, h1) + tail * 1.55) * live;',
    '  vec3 q = stippleWarp(home, uFlowTime);',
    '  vec3 disp = stippleCurl(q * uFlowFreq, uFlowTime) * uFlowAmp * ampVar;',
    '  float ql = length(q);',
    '  vec3 rdir = ql > 0.0001 ? q / ql : vec3(0.0, 1.0, 0.0);',
    '  float br = sin(uFlowTime * 0.82 + dot(q, vec3(0.9, 1.3, 0.7)) + h1 * 1.7);',
    '  disp += rdir * (uFlowAmp * uFlowBreath * (0.30 + 0.34 * br) * (0.55 + 0.45 * ampVar));',
    '  vec3 wob = vec3(',
    '    sin(uFlowTime * (0.85 + h3 * 1.20) + h1 * 41.0),',
    '    sin(uFlowTime * (0.72 + h2 * 1.25) + h2 * 57.0 + 1.7),',
    '    sin(uFlowTime * (0.95 + h1 * 1.15) + h3 * 23.0 + 4.1));',
    '  disp += wob * (uFlowAmp * (0.045 + 0.16 * tail));',
    '  disp += stippleWells(q) * mix(0.55, 1.30, h1);',
    '  if (uCursorStr > 0.001) {',
    '    vec3 d = home - uCursor;',
    '    float dl = length(d);',
    '    float f = 1.0 - smoothstep(0.0, uCursorR, dl);',
    '    f = f * f;',
    '    if (uCursorMode > 1.5) {',
    '      vec3 ax = normalize(vec3(0.18, 1.0, 0.32));',
    '      disp += cross(ax, d) * (f * uCursorStr * 0.62 / (dl + 0.24));',
    '    } else {',
    '      disp += (d / (dl + 0.001)) * (f * uCursorStr * 0.20);',
    '    }',
    '  }',
    '  // v1.2.2 — smooth tanh tether: asymptotic saturation, never a hard wall or fold crease',
    '  float dl = length(disp);',
    '  float dmax = 0.46 + 0.36 * uWellAmt;',
    '  disp *= dmax * tanh(dl / max(dmax, 1e-4)) / max(dl, 1e-4);',
    '  return disp;',
    '}'
  ].join('\n');

  /* instanced replacement: displace the instance's home in object space
     (rigid-body field — each shard / dot keeps its own shape) */
  const STIPPLE_FLOW_PROJECT_INST = [
    'vec4 mvPosition = vec4( transformed, 1.0 );',
    '#ifdef USE_INSTANCING',
    '\tmvPosition = instanceMatrix * mvPosition;',
    '\tmvPosition.xyz += stippleFlow( instanceMatrix[3].xyz );',
    '#endif',
    'mvPosition = modelViewMatrix * mvPosition;',
    'gl_Position = projectionMatrix * mvPosition;'
  ].join('\n');

  /* state keys that actually require a geometry / colour re-upload */
  const UPLOAD_KEYS = ['shape', 'material', 'colorMode', 'palette', 'bg', 'transparent', 'direction', 'size', 'drift', 'scatter', 'clump'];

  /* v1.2.2 — four slow, non-commensurate Gaussian gravity wells (period in seconds at the
     default flow speed: 9.3 · 11.7 · 14.1 · 16.9).  Each breathes in and out on a raised-
     cosine envelope over `active` of its cycle, then lies dormant — never pops or snaps.
     mix:true wells occasionally flip polarity to a soft outward push that parts the dust. */
  const WELL_DEFS = [
    { T: 9.30,  off: 0.00,  swirl: 1.15, mix: false, repelP: 0.00, active: 0.64 },
    { T: 11.70, off: 4.20,  swirl: 1.30, mix: false, repelP: 0.00, active: 0.60 },
    { T: 14.10, off: 8.10,  swirl: 0.95, mix: true,  repelP: 0.40, active: 0.62 },
    { T: 16.90, off: 12.60, swirl: 0.85, mix: true,  repelP: 0.30, active: 0.58 }
  ];
  function wellRand(i, cyc, k) {
    let h = Math.imul(i + 17, 374761393) ^ Math.imul(cyc + 31, 668265263) ^ Math.imul(k + 7, 0x7fffffff);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /* ═══════════════════════════════ ENGINE ═════════════════════════════ */
  class StippleEngine {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.opts = opts || {};
      this.state = null;
      this.source = null;
      this.cloud = null;
      this.dots = null;
      this.width = 1; this.height = 1;
      this._envKind = null;
      this._envCache = {};
      this._camTween = null;
      this._lastFrameT = performance.now();
      this._fps = 60;
      this._hudAcc = 0;
      this._ctxLost = false;
      this._bgRaw = new T.Color('#0A0B0D');
      this._bgLin = new T.Color('#0A0B0D');
      /* v1.2 — Flow Motion uniforms (shared object refs across all dot materials) */
      this._flowTime = 0;
      this._wellTime = 0;
      this._flowSpeed = 0.35;
      this._cursorMode = 0;
      this._cursor = new T.Vector3(0, 0, 0);
      this._cursorTarget = new T.Vector3(0, 0, 0);
      this._cursorStrength = 0;
      this._cursorInside = false;
      this._flowUniforms = {
        uFlowTime: { value: 0 },
        uFlowAmp: { value: 0 },
        uFlowFreq: { value: 1.2 },
        uFlowBreath: { value: 1 },
        uCursor: { value: new T.Vector3(0, 0, 0) },
        uCursorStr: { value: 0 },
        uCursorMode: { value: 0 },
        uCursorR: { value: 0.62 },
        /* v1.2.1 — ephemeral gravity wells (A = centre xyz + radius, B = strength, swirl, fade, polarity) */
        uWellAmt: { value: 0 },
        uWellA: { value: [new T.Vector4(0, 0, 0, 0.8), new T.Vector4(0, 0, 0, 0.8), new T.Vector4(0, 0, 0, 0.8), new T.Vector4(0, 0, 0, 0.8)] },
        uWellB: { value: [new T.Vector4(1, 1, 0, 1), new T.Vector4(1, 1, 0, 1), new T.Vector4(1, 1, 0, 1), new T.Vector4(1, 1, 0, 1)] }
      };
      this._initScene();
      this._bindResize();
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    /* ── scene bootstrap ── */
    _initScene() {
      const renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.autoClear = true;
      renderer.outputEncoding = T.sRGBEncoding;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.physicallyCorrectLights = false;
      this.renderer = renderer;

      const scene = new T.Scene();
      this.scene = scene;

      const camera = new T.PerspectiveCamera(32, 1, 0.05, 100);
      camera.position.set(0.0, 0.55, 4.15);
      this.camera = camera;
      this.defaultCam = { pos: new T.Vector3(0.0, 0.55, 4.15), target: new T.Vector3(0, 0, 0) };

      const controls = new T.OrbitControls(camera, this.canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.075;
      controls.enablePan = false;
      controls.minDistance = 1.55;
      controls.maxDistance = 9.5;
      controls.rotateSpeed = 0.82;
      controls.zoomSpeed = 0.75;
      controls.autoRotateSpeed = 1.15;
      controls.target.set(0, 0, 0);
      this.controls = controls;
      this._autoFit = true;
      controls.addEventListener('start', () => { this._autoFit = false; this._camTween = null; });

      // v1.2 — pointer / cursor field (mouse only; transient, springs back on leave)
      this._raycaster = new T.Raycaster();
      this._pointerNdc = new T.Vector2();
      this._camDirTmp = new T.Vector3();
      const onPointerMove = (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        this._updateCursorFromPointer(e);
      };
      this.canvas.addEventListener('pointermove', onPointerMove, { passive: true });
      this.canvas.addEventListener('pointerdown', onPointerMove, { passive: true });
      this.canvas.addEventListener('pointerleave', () => { this._cursorInside = false; });
      window.addEventListener('blur', () => { this._cursorInside = false; });

      // lights
      this.hemi = new T.HemisphereLight(0xffffff, 0x1a1c20, 0.5);
      scene.add(this.hemi);
      this.keyLight = new T.DirectionalLight(0xffffff, 1.5);
      this.keyLight.position.set(2.4, 3.2, 2.6);
      scene.add(this.keyLight);
      this.rimLight = new T.DirectionalLight(0xdfe8ff, 1.0);
      this.rimLight.position.set(-2.8, 1.4, -2.4);
      scene.add(this.rimLight);
      this.fillLight = new T.DirectionalLight(0xbfd4ff, 0.5);
      this.fillLight.position.set(-1.6, -1.4, 2.2);
      scene.add(this.fillLight);

      this.glowTex = makeGlowTexture();
      this.sparkTex = makeSparkTexture();

      // ── Obsidian studio cyclorama backdrop (clip-space fullscreen quad) ──
      const bgGeo = new T.PlaneGeometry(2, 2);
      const bgMat = new T.ShaderMaterial({
        depthTest: false, depthWrite: false, toneMapped: false,
        uniforms: { uAspect: { value: 1.0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
        fragmentShader: [
          'varying vec2 vUv;',
          'uniform float uAspect;',
          'void main(){',
          '  vec2 uv = vUv;',
          '  vec2 p = vec2((uv.x - 0.5) * uAspect, uv.y - 0.56);',
          '  float d = length(p);',
          '  vec3 col = mix(vec3(0.0014,0.0015,0.0018), vec3(0.0175,0.0180,0.0195), pow(smoothstep(1.00, 0.04, d), 2.1));',
          // soft top key bloom on the backdrop
          '  vec2 gp = vec2((uv.x - 0.44) * uAspect, uv.y - 0.74);',
          '  col += vec3(0.0105,0.0110,0.0120) * exp(-dot(gp, gp) * 7.0);',
          // soft floor sheen + horizon
          '  float fm = smoothstep(0.20, 0.03, uv.y);',
          '  vec2 fp = vec2((uv.x - 0.5) * uAspect, (uv.y - 0.115) * 3.8);',
          '  col += vec3(0.0135,0.0140,0.0155) * fm * exp(-dot(fp, fp) * 2.6);',
          '  col += vec3(0.0040,0.0042,0.0046) * smoothstep(0.09, 0.012, abs(uv.y - 0.115));',
          // strong studio vignette to near-black corners
          '  float vig = 1.0 - 0.55 * smoothstep(0.30, 1.05, length(vec2((uv.x - 0.5) * uAspect, (uv.y - 0.52))));',
          '  col *= vig;',
          // fine grain dither prevents 8-bit banding in the dark gradient
          '  float dn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);',
          '  col += (dn - 0.5) * 0.0011;',
          '  gl_FragColor = vec4(col, 1.0);',
          '  #include <encodings_fragment>',
          '}'
        ].join('\n')
      });
      this.backdropMesh = new T.Mesh(bgGeo, bgMat);
      this.backdropMesh.frustumCulled = false;
      this.backdropMesh.renderOrder = -1000;
      this.backdropMesh.visible = false;
      scene.add(this.backdropMesh);

      // ── Focus orb / accent light (obsidian dust reference) ──
      this.focalGroup = new T.Group();
      const orbMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      this.focalCore = new T.Mesh(new T.IcosahedronGeometry(0.030, 2), orbMat);
      this.focalCore.position.set(0.20, -0.12, 0.46);
      this.focalGroup.add(this.focalCore);
      const sparkMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      this.focalSpark = new T.Mesh(new T.IcosahedronGeometry(0.011, 1), sparkMat);
      this.focalSpark.position.set(-0.12, 0.14, 0.56);
      this.focalGroup.add(this.focalSpark);
      const glowMat = new T.SpriteMaterial({
        map: this.glowTex, color: 0xffffff, transparent: true, depthWrite: false,
        blending: T.AdditiveBlending, toneMapped: false, opacity: 0.72
      });
      this.focalGlow = new T.Sprite(glowMat);
      this.focalGlow.position.set(0.20, -0.12, 0.46);
      this.focalGlow.scale.set(0.26, 0.26, 1);
      this.focalGlow.renderOrder = 6;
      this.focalGroup.add(this.focalGlow);
      const sparkGlowMat = glowMat.clone();
      sparkGlowMat.opacity = 0.5;
      this.focalSparkGlow = new T.Sprite(sparkGlowMat);
      this.focalSparkGlow.position.set(-0.12, 0.14, 0.56);
      this.focalSparkGlow.scale.set(0.085, 0.085, 1);
      this.focalSparkGlow.renderOrder = 6;
      this.focalGroup.add(this.focalSparkGlow);
      this.focalLight = new T.PointLight(0xdbe6ff, 0.0, 3.4, 1.6);
      this.focalLight.position.set(0.20, -0.12, 0.46);
      this.focalGroup.add(this.focalLight);
      this.focalGroup.visible = false;
      scene.add(this.focalGroup);

      // graceful context-loss handling (GPU reset / software GL pressure):
      // pause rendering until the context is restored, then rebuild env + dots
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this._ctxLost = true;
        if (this.opts.onContextLost) this.opts.onContextLost();
      }, false);
      this.canvas.addEventListener('webglcontextrestored', () => {
        this._ctxLost = false;
        this._envKind = null;
        this._envCache = {};
        this._prev = null;
        this._lastFrameT = performance.now();
        try { if (this.state) this.apply(this.state); } catch (err) { console.warn('[STIPPLE] restore failed', err); }
        if (this.opts.onContextRestored) this.opts.onContextRestored();
      }, false);

      // post-processing
      this.composer = new T.EffectComposer(renderer);
      this.renderPass = new T.RenderPass(scene, camera);
      this.bloomPass = new T.UnrealBloomPass(new T.Vector2(256, 256), 0.45, 0.55, 0.72);
      this.gammaPass = new T.ShaderPass(T.GammaCorrectionShader);
      this.composer.addPass(this.renderPass);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(this.gammaPass);
    }

    _fitDistance() {
      const tan = Math.tan(this.camera.fov * Math.PI / 360);
      const distV = 1.42 / tan;
      const distH = 1.30 / (tan * Math.max(0.35, this.camera.aspect));
      return Math.max(distV, distH) * 1.04;
    }

    _bindResize() {
      const host = this.canvas.parentElement;
      const measure = () => {
        const w = Math.max(1, host.clientWidth);
        const h = Math.max(1, host.clientHeight);
        if (w === this.width && h === this.height) return;
        this.width = w; this.height = h;
        this.renderer.setSize(w, h, false);
        this.composer.setPixelRatio(this.renderer.getPixelRatio());
        this.composer.setSize(w, h);
        this.bloomPass.resolution.set(w, h);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        if (this.backdropMesh) this.backdropMesh.material.uniforms.uAspect.value = w / h;
        const d = this._fitDistance();
        this.defaultCam.pos.set(0, 0.215 * d, 0.977 * d);
        if (this._autoFit) {
          this.camera.position.copy(this.defaultCam.pos);
          this.controls.target.set(0, 0, 0);
          this.controls.update();
        }
      };
      measure();
      if (window.ResizeObserver) new ResizeObserver(measure).observe(host);
      window.addEventListener('resize', measure);
      this._measure = measure;
    }

    /* ── sources ── */
    setSourceSample(id) {
      const def = global.STIPPLE_SAMPLES.find(function (s) { return s.id === id; });
      if (!def) return;
      const geom = def.build();
      const raw = rawFromGeoms([geom]);
      computeVertexWeights(raw, def.weight);
      this.source = { kind: 'sample', id: def.id, name: def.name, sub: def.sub, raw: raw, tris: raw.triCount };
      this.cloud = null;
    }

    setSourceRaw(geoms, name, meta) {
      const raw = rawFromGeoms(geoms);
      if (!raw) throw new Error('No triangle geometry found in the file.');
      computeVertexWeights(raw, 'form');
      this.source = { kind: '3d', id: 'model', name: name, sub: (meta && meta.sub) || (raw.triCount + ' tris'), raw: raw, tris: raw.triCount };
      this.cloud = null;
    }

    setSourceImage(img, name) {
      this.source = { kind: 'image', id: 'image', name: name, sub: img.width + ' × ' + img.height + ' px', img: img, depth: null };
      this.cloud = null;
    }
    /* v1.3 — attach a predicted depth map ({data,width,height}) to the current image source */
    setSourceDepth(d) {
      if (!this.source || this.source.kind !== 'image') return false;
      this.source.depth = d || null;
      this.cloud = null;
      return true;
    }
    getSourceDepth() {
      return (this.source && this.source.kind === 'image') ? (this.source.depth || null) : null;
    }

    getSamplePreview(id, count) {
      const def = global.STIPPLE_SAMPLES.find(function (s) { return s.id === id; });
      if (!def) return null;
      if (!this._samplePreviews) this._samplePreviews = {};
      if (this._samplePreviews[id]) return this._samplePreviews[id];
      const geom = def.build();
      const raw = rawFromGeoms([geom]);
      computeVertexWeights(raw, def.weight);
      const cloud = sampleSurface(raw, count || 1100, 4242);
      // orthographic 3/4 projection for 2D thumbnails
      const ax = -0.62, ay = 0.42;
      const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay);
      const pts = new Float32Array(cloud.count * 3);
      for (let i = 0; i < cloud.count; i++) {
        let x = cloud.positions[i * 3], y = cloud.positions[i * 3 + 1], z = cloud.positions[i * 3 + 2];
        // rotate around Y then X
        const x1 = x * ca + z * sa;
        const z1 = -x * sa + z * ca;
        const y2 = y * cb - z1 * sb;
        const z2 = y * sb + z1 * cb;
        pts[i * 3] = x1; pts[i * 3 + 1] = y2; pts[i * 3 + 2] = z2;
      }
      const out = { points: pts, weights: cloud.weights, count: cloud.count };
      this._samplePreviews[id] = out;
      return out;
    }

    /* v1.2 — cursor ray → point on the camera-facing plane through the origin */
    _updateCursorFromPointer(e) {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this._pointerNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this._raycaster.setFromCamera(this._pointerNdc, this.camera);
      const ray = this._raycaster.ray;
      this.camera.getWorldDirection(this._camDirTmp);
      const denom = ray.direction.dot(this._camDirTmp);
      if (Math.abs(denom) < 1e-5) return;
      const t = -ray.origin.dot(this._camDirTmp) / denom;
      if (!isFinite(t) || t < 0) return;
      this._cursorTarget.copy(ray.origin).addScaledVector(ray.direction, t);
      this._cursorInside = true;
    }

    /* v1.2 — inject the Flow Motion vertex field into a built-in material.
       POINTS: displacement evaluated at the point's own `position`.
       INSTANCED: rigid displacement evaluated at instanceMatrix[3].xyz.
       v1.2.1 — POINTS also take the per-grain size / softness attribute aGrain. */
    _attachFlow(material, isInstanced, withGrain) {
      const u = this._flowUniforms;
      material.onBeforeCompile = function (shader) {
        shader.uniforms.uFlowTime = u.uFlowTime;
        shader.uniforms.uFlowAmp = u.uFlowAmp;
        shader.uniforms.uFlowFreq = u.uFlowFreq;
        shader.uniforms.uFlowBreath = u.uFlowBreath;
        shader.uniforms.uCursor = u.uCursor;
        shader.uniforms.uCursorStr = u.uCursorStr;
        shader.uniforms.uCursorMode = u.uCursorMode;
        shader.uniforms.uCursorR = u.uCursorR;
        shader.uniforms.uWellAmt = u.uWellAmt;
        shader.uniforms.uWellA = u.uWellA;
        shader.uniforms.uWellB = u.uWellB;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + STIPPLE_FLOW_GLSL + (withGrain ? '\nattribute float aGrain;\nvarying float vGrain;\nvarying float vShimmer;' : ''));
        if (isInstanced) {
          shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', STIPPLE_FLOW_PROJECT_INST);
        } else if (withGrain) {
          // each grain carries its own size factor; larger (halo) grains read softer;
          // v1.2.2 — a faint shimmer tracks the warped Gaussian wake (dims in push wells, glints in pull ribbons)
          shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3( position );\n\ttransformed += stippleFlow( position );\n\tvGrain = aGrain;\n\tvShimmer = ( uFlowAmp > 0.00001 && uWellAmt > 0.0001 ) ? stippleWake( stippleWarp( position, uFlowTime ) ) : 0.0;');
          shader.vertexShader = shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * aGrain * ( 1.0 + 0.12 * vShimmer );');
          shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGrain;\nvarying float vShimmer;');
          shader.fragmentShader = shader.fragmentShader.replace('#include <map_particle_fragment>', '#include <map_particle_fragment>\n\tdiffuseColor.a *= clamp(1.30 - 0.40 * vGrain, 0.30, 1.0) * clamp(1.0 + 0.26 * vShimmer, 0.70, 1.30);');
          material.userData.stippleGrain = true;
        } else {
          shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3( position );\n\ttransformed += stippleFlow( position );');
        }
      };
      material.customProgramCacheKey = function () { return isInstanced ? 'stipple-flow-inst-v122' : (withGrain ? 'stipple-flow-pts-v122-g' : 'stipple-flow-pts-v122'); };
      material.userData.stippleFlow = true;
      return material;
    }

    /* ── apply a full UI state ── */
    apply(state) {
      this.state = state;
      // while the GL context is lost, keep the UI state only; rebuild on restore
      if (this._ctxLost) { this._prev = null; return; }
      const prev = this._prev || null;
      this._prev = Object.assign({}, state);
      const resample = !prev
        || prev.density !== state.density
        || prev.mode !== state.mode
        || prev.shape !== state.shape
        || prev.imgDepth !== state.imgDepth
        || prev.imgCutout !== state.imgCutout
        || prev.imgVolume !== state.imgVolume
        || prev.imgAiDepth !== state.imgAiDepth
        || prev.clump !== state.clump
        || !this.cloud;
      if (resample) this._rebuildCloud(state);
      // v1.2 — Flow Motion / stage sliders only touch uniforms, so skip the
      // (expensive) geometry rebuild unless an upload-relevant key changed.
      let needUpload = resample || !prev || !this.dots;
      if (!needUpload) {
        for (let i = 0; i < UPLOAD_KEYS.length; i++) {
          const k = UPLOAD_KEYS[i];
          if (prev[k] !== state[k]) { needUpload = true; break; }
        }
      }
      if (needUpload) this._upload(state);
      this._updateStage(state);
    }

    _rebuildCloud(state) {
      const src = this.source;
      if (!src) { this.cloud = null; return; }
      try {
        if (src.kind === 'image') {
          // v1.3 — AI depth (Depth Anything V2) when available + enabled, else luminance fallback
          const aiDepth = (state.imgAiDepth !== false && src.depth) ? src.depth : null;
          this.cloud = sampleImage(src.img, {
            density: state.density, mode: state.mode, depth: state.imgDepth, cutout: state.imgCutout,
            volume: state.imgVolume !== false, aiDepth: aiDepth
          });
          this.cloud.meta.kind = 'image';
        } else if (state.mode === 'voxel') {
          const G = Math.round(12 + 30 * (state.density / 100));
          this.cloud = voxelizeRaw(src.raw, G, 20261223);
        } else {
          const maxN = MAX_BY_SHAPE[state.shape] || 48000;
          const N = Math.round(1500 * Math.pow(maxN / 1500, clamp01(state.density / 100)));
          // v1.2.1 — organic clumping: dense pockets + airy voids (0 = old uniform sampling)
          this.cloud = sampleSurface(src.raw, N, 20261223, state.clump != null ? state.clump : 0.6);
        }
      } catch (err) {
        console.error('[STIPPLE] sampling failed', err);
        this.cloud = null;
      }
      if (this.cloud && this.cloud.count > 0 && !this.cloud.jitter) {
        const rnd = mulberry32(777);
        const j = new Float32Array(this.cloud.count * 3);
        for (let i = 0; i < j.length; i++) j[i] = gauss(rnd) * 0.45;
        this.cloud.jitter = j;
        // deterministic random rotations for cube dots
        const q = new Float32Array(this.cloud.count * 3);
        for (let i = 0; i < this.cloud.count * 3; i++) q[i] = (rnd() - 0.5) * 1.1;
        this.cloud.rot = q;
        // per-grain brightness variation for DUST / POINT sparkle
        const dv = new Float32Array(this.cloud.count);
        for (let i = 0; i < dv.length; i++) dv[i] = rnd();
        this.cloud.dustVar = dv;
        // v1.2.1 — per-grain size / softness: pocket grains are small sharp glints,
        // void grains lean larger and softer, and ~4% delicate halo grains wander wide
        const gn = this.cloud.count;
        const grain = new Float32Array(gn);
        const dens = this.cloud.density;
        const imgCloud = !!(this.cloud.meta && this.cloud.meta.kind === 'image');
        for (let i = 0; i < gn; i++) {
          const a = rnd(), d = dens ? dens[i] : 0.55;
          if (imgCloud) { grain[i] = 0.86 + 0.18 * rnd(); continue; }  // v1.3 — calm, even image dots
          if (a < 0.04) grain[i] = 1.45 + 0.55 * rnd();
          else grain[i] = 0.62 + 0.16 * (1 - d) + 0.42 * Math.pow(rnd(), 2.0);
        }
        this.cloud.grain = grain;
      }
      if (this.cloud && this.cloud.count > 0 && !this.cloud.drift) {
        computeDrift(this.cloud, 20261223 + (this.cloud.count | 0));
      }
    }

    _colorsFor(cloud, state, forPoints) {
      const pal = PALETTES_LIN[state.palette] || PALETTES_LIN.phosphor;
      const stops = pal.stops;
      const n = cloud.count;
      const out = new Float32Array(n * 3);
      const orig = cloud.srcColors;
      const mode = state.colorMode;
      const s0 = stops[0], s1 = stops[1], s2 = stops[2];
      const bgLight = !state.transparent && hexLuma(state.bg) > 0.55;
      const isImgCloud = !!(cloud.meta && cloud.meta.kind === 'image');
      // v1.3 — uploaded-image clouds carry their own normal-based tone; no obsidian silver lift
      const lift = forPoints && !bgLight && state.palette === 'obsidian' && !isImgCloud ? 0.80 : 0;
      const liftCol = [0.74, 0.79, 0.88];
      const dustVar = forPoints ? cloud.dustVar : null;
      const toneArr = (cloud.tone && cloud.tone.length === n) ? cloud.tone : null;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        if (mode === 'original' && orig) {
          out[o] = orig[o]; out[o + 1] = orig[o + 1]; out[o + 2] = orig[o + 2];
        } else if (mode === 'solid') {
          out[o] = s1[0]; out[o + 1] = s1[1]; out[o + 2] = s1[2];
        } else {
          const t = clamp01((cloud.weights[i] - 0.10) / 0.80);
          if (t < 0.5) {
            const k = t * 2;
            out[o] = s0[0] + (s1[0] - s0[0]) * k; out[o + 1] = s0[1] + (s1[1] - s0[1]) * k; out[o + 2] = s0[2] + (s1[2] - s0[2]) * k;
          } else {
            const k = (t - 0.5) * 2;
            out[o] = s1[0] + (s2[0] - s1[0]) * k; out[o + 1] = s1[1] + (s2[1] - s1[1]) * k; out[o + 2] = s1[2] + (s2[2] - s1[2]) * k;
          }
        }
        if (toneArr) {
          // v1.3 — relief tone: AI/luma height + dome → lighter peaks, darker skirt & back shell
          const tn = toneArr[i];
          out[o] = clamp01(out[o] * tn); out[o + 1] = clamp01(out[o + 1] * tn); out[o + 2] = clamp01(out[o + 2] * tn);
        }
        if (lift > 0) {
          out[o] = out[o] * (1 - lift) + liftCol[0] * lift;
          out[o + 1] = out[o + 1] * (1 - lift) + liftCol[1] * lift;
          out[o + 2] = out[o + 2] * (1 - lift) + liftCol[2] * lift;
        }
        if (dustVar) {
          const rv = dustVar[i];
          const bright = bgLight ? (0.64 + 0.36 * rv) : (isImgCloud ? (0.90 + 0.20 * rv) : (0.34 + 1.20 * rv));
          out[o] = clamp01(out[o] * bright);
          out[o + 1] = clamp01(out[o + 1] * bright);
          out[o + 2] = clamp01(out[o + 2] * bright);
        }
        // studio key gradient: upper-left mass reads brighter, lower-right falls into shadow
        // (v1.3: uploaded-image clouds already carry true normal-based lambert tone → skip the 2D gradient)
        if (state.palette === 'obsidian' && !bgLight && cloud.positions && (!cloud.meta || cloud.meta.kind !== 'image')) {
          const x = cloud.positions[o], y = cloud.positions[o + 1];
          const key = clamp01(0.50 + 0.42 * (y * 0.72 - x * 0.48));
          const ao = 0.48 + 0.80 * key;
          out[o] = clamp01(out[o] * ao);
          out[o + 1] = clamp01(out[o + 1] * ao);
          out[o + 2] = clamp01(out[o + 2] * ao);
        }
      }
      return out;
    }

    _buildMaterial(state) {
      const side = state.shape === 'disk' ? T.DoubleSide : T.FrontSide;
      const base = { color: 0xffffff, side: side };
      switch (state.material) {
        case 'matte':
          return new T.MeshStandardMaterial(Object.assign({}, base, { roughness: 0.94, metalness: 0.0, envMapIntensity: 0.55 }));
        case 'brushed':
          return new T.MeshStandardMaterial(Object.assign({}, base, { roughness: 0.36, metalness: 0.86, envMapIntensity: 1.35 }));
        case 'chrome':
          return new T.MeshStandardMaterial(Object.assign({}, base, { roughness: 0.06, metalness: 1.0, envMapIntensity: 2.4 }));
        case 'glass':
          return new T.MeshPhysicalMaterial(Object.assign({}, base, { roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.58, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 2.4, depthWrite: false }));
        case 'obsidian':
          // deep dielectric black glass — clearcoat gives sharp white specular glints
          return new T.MeshPhysicalMaterial(Object.assign({}, base, {
            roughness: 0.17, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.08,
            reflectivity: 1.0, envMapIntensity: 2.2
          }));
        case 'emissive':
        default:
          return new T.MeshBasicMaterial(Object.assign({}, base, { toneMapped: false }));
      }
    }

    _disposeDots() {
      if (!this.dots) return;
      this.scene.remove(this.dots.object);
      if (this.dots.object.dispose) this.dots.object.dispose();
      if (this.dots.object.geometry) this.dots.object.geometry.dispose();
      if (this.dots.object.material) {
        if (this.dots.object.material.map && this.dots.object.material.map !== this.glowTex && this.dots.object.material.map !== this.sparkTex) this.dots.object.material.map.dispose();
        this.dots.object.material.dispose();
      }
      this.dots = null;
    }

    _upload(state) {
      this._disposeDots();
      const cloud = this.cloud;
      if (!cloud || !cloud.count) { this._emitStats(); return; }
      const n = cloud.count;
      const shape = state.shape;
      const isPoints = shape === 'point' || shape === 'dust';
      const isDust = shape === 'dust';
      const isShard = shape === 'shard';
      const colors = this._colorsFor(cloud, state, isPoints);
      const grain = (cloud.grain && cloud.grain.length === n) ? cloud.grain : null;

      // spacing estimate & particle diameter
      let spacing;
      if (cloud.meta.mode === 'voxel' && cloud.meta.cellSize) spacing = cloud.meta.cellSize;
      else if (cloud.meta.kind === 'image') spacing = cloud.meta.cellSize || (2.6 / Math.sqrt(n));
      else if (this.source && this.source.raw && this.source.raw._area) spacing = Math.sqrt(this.source.raw._area / n) * 1.03;
      else spacing = 2.55 / Math.sqrt(n);
      let baseD = spacing * 0.82;
      if (shape === 'cube' && cloud.meta.mode === 'voxel') baseD = spacing * 1.0;
      else if (cloud.meta.kind === 'image') baseD = spacing * 1.22;
      if (shape === 'disk') baseD *= 1.08;
      if (isDust) baseD = spacing * (cloud.meta.kind === 'image' ? 1.15 : 0.94);
      const d = baseD * state.size;
      const scatterAmp = state.scatter * spacing * 2.0;
      const driftAmp = (state.drift != null ? state.drift : 0) * 0.44;
      this._driftAmp = driftAmp;
      const jit = cloud.jitter;
      const drift = cloud.drift;

      const bgLight = !state.transparent && hexLuma(state.bg) > 0.55;

      if (isPoints) {
        const pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const o = i * 3;
          pos[o] = cloud.positions[o] + jit[o] * scatterAmp + drift[o] * driftAmp;
          pos[o + 1] = cloud.positions[o + 1] + jit[o + 1] * scatterAmp + drift[o + 1] * driftAmp;
          pos[o + 2] = cloud.positions[o + 2] + jit[o + 2] * scatterAmp + drift[o + 2] * driftAmp;
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3));
        g.setAttribute('color', new T.BufferAttribute(colors, 3));
        if (grain) g.setAttribute('aGrain', new T.BufferAttribute(grain, 1));
        const pm = (isDust ? DUST_MAT : POINT_MAT)[state.material] || (isDust ? DUST_MAT.matte : POINT_MAT.matte);
        const useAdd = !bgLight && pm.additive && (DIR_CTX[state.direction] ? DIR_CTX[state.direction].pointAdd : true);
        const mat = new T.PointsMaterial({
          size: d * pm.sizeMul, map: isDust ? this.sparkTex : this.glowTex, transparent: true, depthWrite: false,
          vertexColors: true, sizeAttenuation: true, opacity: pm.opacity,
          blending: useAdd ? T.AdditiveBlending : T.NormalBlending,
          toneMapped: (state.material === 'emissive' || state.material === 'obsidian') ? false : true
        });
        this._attachFlow(mat, false, !!grain);
        const pts = new T.Points(g, mat);
        pts.frustumCulled = false;
        pts.renderOrder = 3;
        this.dots = { object: pts, spacing: spacing, d: d, colors: colors, scatterAmp: scatterAmp, driftAmp: driftAmp, isPoints: true, shape: shape };
        this.scene.add(pts);
        this._emitStats();
        return;
      }

      // InstancedMesh dots / shards
      let geo;
      if (isShard) geo = makeShardGeometry();
      else if (shape === 'cube') geo = new T.BoxGeometry(1, 1, 1);
      else if (shape === 'disk') geo = new T.CircleGeometry(0.5, 12);
      else geo = new T.IcosahedronGeometry(0.5, n > 14000 ? 0 : 1);

      const mat = this._attachFlow(this._buildMaterial(state), true);
      const mesh = new T.InstancedMesh(geo, mat, n);
      mesh.frustumCulled = false;
      if (state.material === 'glass') mesh.renderOrder = 2;

      const m = new T.Matrix4();
      const q = new T.Quaternion();
      const p = new T.Vector3();
      const sc = new T.Vector3(d, d, d);
      const zAxis = new T.Vector3(0, 0, 1);
      const nv = new T.Vector3();
      const e = new T.Euler();
      const col = new T.Color();
      const rot = cloud.rot;
      const sRot = cloud.shardRot;
      const sScl = cloud.shardScale;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        p.set(
          cloud.positions[o] + jit[o] * scatterAmp + drift[o] * driftAmp,
          cloud.positions[o + 1] + jit[o + 1] * scatterAmp + drift[o + 1] * driftAmp,
          cloud.positions[o + 2] + jit[o + 2] * scatterAmp + drift[o + 2] * driftAmp
        );
        if (isShard) {
          e.set(sRot[o], sRot[o + 1], sRot[o + 2]);
          q.setFromEuler(e);
          const gs = grain ? (0.66 + 0.52 * grain[i]) : 1;
          sc.set(d * gs * sScl[o], d * gs * sScl[o + 1], d * gs * sScl[o + 2]);
        } else if (shape === 'disk') {
          const gs = grain ? (0.78 + 0.30 * grain[i]) : 1;
          sc.set(d * gs, d * gs, d * gs);
          nv.set(cloud.normals[o], cloud.normals[o + 1], cloud.normals[o + 2]);
          if (nv.lengthSq() < 1e-6) nv.set(0, 0, 1);
          nv.normalize();
          q.setFromUnitVectors(zAxis, nv);
        } else if (shape === 'cube') {
          const gs = grain ? (0.78 + 0.30 * grain[i]) : 1;
          sc.set(d * gs, d * gs, d * gs);
          if (cloud.meta.mode !== 'voxel' && state.mode !== 'voxel') {
            e.set(rot[o], rot[o + 1], rot[o + 2]);
            q.setFromEuler(e);
          } else {
            q.set(0, 0, 0, 1);
          }
        } else {
          const gs = grain ? (0.78 + 0.30 * grain[i]) : 1;
          sc.set(d * gs, d * gs, d * gs);
          q.set(0, 0, 0, 1);
        }
        m.compose(p, q, sc);
        mesh.setMatrixAt(i, m);
        col.setRGB(colors[o], colors[o + 1], colors[o + 2]);
        mesh.setColorAt(i, col);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

      this.dots = { object: mesh, spacing: spacing, d: d, colors: colors, scatterAmp: scatterAmp, driftAmp: driftAmp, isPoints: false, shape: shape };
      this.scene.add(mesh);
      this._emitStats();
    }

    _emitStats() {
      const st = this.state;
      const stats = {
        dots: this.cloud ? this.cloud.count : 0,
        source: this.source ? this.source.name : '—',
        sourceKind: this.source ? this.source.kind : '—',
        mode: this.cloud && this.cloud.meta ? this.cloud.meta.mode : '—',
        cell: this.cloud && this.cloud.meta && this.cloud.meta.cellSize ? this.cloud.meta.cellSize : null,
        grid: this.cloud && this.cloud.meta && this.cloud.meta.grid ? this.cloud.meta.grid : null,
        meta: this.cloud && this.cloud.meta ? this.cloud.meta : null,
        tris: this.source && this.source.tris ? this.source.tris : null,
        direction: st ? st.direction : 'obsidian'
      };
      if (this.opts.onStats) this.opts.onStats(stats);
    }

    _updateStage(state) {
      const renderer = this.renderer;
      const dir = DIR_CTX[state.direction] || DIR_CTX.obsidian;

      // environment map (per art direction) — generated once per kind and cached,
      // so switching directions is instant and doesn't re-run PMREM on every click
      if (!this._ctxLost && this._envKind !== dir.env) {
        if (!this._envCache) this._envCache = {};
        let env = this._envCache[dir.env];
        if (!env) {
          env = makeEnvTexture(renderer, dir.env);
          this._envCache[dir.env] = env;
        }
        this.scene.environment = env;
        this._envKind = dir.env;
      }
      renderer.toneMappingExposure = dir.exposure;

      // lights
      const lp = LIGHTS[state.light] || LIGHTS.studio;
      this.hemi.intensity = lp.hemi * state.ambient;
      this.keyLight.intensity = lp.key * state.key;
      this.rimLight.intensity = lp.rim * state.rim;
      this.fillLight.intensity = lp.fill * state.key;

      // focal orb / accent light
      const showFocal = !!state.focal;
      this.focalGroup.visible = showFocal;
      this.focalLight.intensity = showFocal ? (state.direction === 'alabaster' ? 0.4 : 0.8) : 0;

      // bloom
      this.bloomPass.strength = state.bloom.strength;
      this.bloomPass.threshold = state.bloom.threshold;
      this.bloomPass.radius = state.bloom.radius;

      // background colours (raw for direct render, linear for composer + gamma pass)
      this._bgRaw.set(state.bg);
      this._bgLin.set(state.bg).convertSRGBToLinear();

      // v1.2 — Flow Motion (GPU vertex field uniforms)
      const fu = this._flowUniforms;
      const flowOn = !!state.flow;
      this._flowSpeed = state.flowSpeed != null ? state.flowSpeed : 0.35;
      fu.uFlowAmp.value = flowOn ? (state.flowAmp != null ? state.flowAmp : 0.28) * 0.34 : 0;
      fu.uFlowFreq.value = 0.35 + (state.flowFreq != null ? state.flowFreq : 0.42) * 2.0;
      fu.uFlowBreath.value = (flowOn && state.flowBreath) ? 1 : 0;
      // v1.2.1 — ephemeral gravity wells master amount
      fu.uWellAmt.value = flowOn ? (state.wellAmt != null ? state.wellAmt : 0.74) : 0;
      const cm = flowOn ? ({ off: 0, repel: 1, swirl: 2 }[state.cursorField] || 0) : 0;
      this._cursorMode = cm;
      fu.uCursorMode.value = cm;

      // auto rotate
      this.controls.autoRotate = !!state.autoRotate;
    }

    /* v1.2.2 — ephemeral Gaussian gravity wells: each one breathes in/out on a smooth
       raised-cosine (sin²) envelope over the active part of its cycle, drifts slowly along
       a curved orbit, then dissolves to exactly 0 before re-spawning on a fresh grain
       anchor.  Cycles are long and non-commensurate (9.3 · 11.7 · 14.1 · 16.9 s) and
       hashed per cycle, so the field never repeats visibly and never pops. */
    _updateWells() {
      const fu = this._flowUniforms;
      const A = fu.uWellA.value, B = fu.uWellB.value;
      const st = this.state, cloud = this.cloud;
      const on = !!(st && st.flow && cloud && cloud.count && this.dots);
      if (!on) {
        for (let i = 0; i < 4; i++) B[i].z = 0;
        return;
      }
      const P = cloud.positions, n = cloud.count;
      const t = this._wellTime;
      for (let i = 0; i < 4; i++) {
        const w = WELL_DEFS[i];
        const tt = t + w.off;
        const cyc = Math.floor(tt / w.T);
        const ph = tt / w.T - cyc;
        // raised-cosine breathe: 0 → 1 → 0 over the active window, zero slope at both ends
        let env = 0;
        if (ph < w.active) {
          const s = Math.sin(Math.PI * (ph / w.active));
          env = Math.pow(s * s, 0.90);
        }
        // anchor: a grain of the current cloud → the well always lives inside the form
        const idx = Math.min(n - 1, Math.floor(wellRand(i, cyc, 1) * n)) * 3;
        const bx = P[idx], by = P[idx + 1], bz = P[idx + 2];
        // slow curved drift: an elliptical orbit with its own phase per cycle
        const ang = t * (0.34 + 0.24 * wellRand(i, cyc, 3)) + wellRand(i, cyc, 4) * 6.283;
        const drA = 0.09 + 0.08 * wellRand(i, cyc, 2);
        const drB = 0.07 + 0.07 * wellRand(i, cyc, 5);
        const wx = bx + Math.cos(ang) * drA;
        const wy = by + Math.sin(ang * 0.87 + wellRand(i, cyc, 6) * 6.283) * drB;
        const wz = bz + Math.sin(ang + 1.1 + wellRand(i, cyc, 7) * 6.283) * drA * 0.8;
        // sigma of the Gaussian influence (generous, continuous to infinity)
        const sig = 0.54 + 0.28 * wellRand(i, cyc, 9);
        let pol = 1;
        if (w.mix && wellRand(i, cyc, 10) < w.repelP) pol = -1;
        const str = 0.86 + 0.40 * wellRand(i, cyc, 11);
        const swirl = w.swirl * (0.84 + 0.32 * wellRand(i, cyc, 12));
        A[i].set(wx, wy, wz, sig);
        B[i].set(str, swirl, env, pol);
      }
    }

    /* ── camera helpers ── */
    resetView() {
      this._autoFit = true;
      const d = this._fitDistance();
      this.defaultCam.pos.set(0, 0.215 * d, 0.977 * d);
      this._camTween = {
        t: 0,
        fromPos: this.camera.position.clone(),
        fromTarget: this.controls.target.clone(),
        toPos: this.defaultCam.pos.clone(),
        toTarget: this.defaultCam.target.clone()
      };
    }

    setAzimuth(deg, elevDeg, dist) {
      const az = deg * Math.PI / 180, el = elevDeg * Math.PI / 180;
      const r = dist || this.defaultCam.pos.length();
      this.camera.position.set(
        r * Math.cos(el) * Math.sin(az),
        r * Math.sin(el),
        r * Math.cos(el) * Math.cos(az)
      );
      this.camera.lookAt(0, 0, 0);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
    }

    /* ── render loop ── */
    _loop(now) {
      requestAnimationFrame(this._loop);
      if (this._ctxLost) return;
      const dt = Math.min(0.1, (now - this._lastFrameT) / 1000 || 0.016);
      this._lastFrameT = now;
      this._fps = this._fps * 0.92 + (1 / Math.max(dt, 0.001)) * 0.08;

      // v1.2 — advance Flow Motion clock + damp the transient pointer field
      const stFlow = this.state;
      if (stFlow && stFlow.flow) this._flowTime += dt * (this._flowSpeed || 0.35) * 1.45;
      this._flowUniforms.uFlowTime.value = this._flowTime;
      // v1.2.1 — advance the gravity-well clock (real seconds at the default flow speed)
      if (stFlow && stFlow.flow) this._wellTime += dt * clamp((this._flowSpeed || 0.28) / 0.28, 0.3, 2.4);
      this._updateWells();
      this._cursor.lerp(this._cursorTarget, Math.min(1, dt * 9));
      const wantCursor = (this._cursorInside && stFlow && stFlow.flow && this._cursorMode > 0) ? 1 : 0;
      this._cursorStrength += (wantCursor - this._cursorStrength) * Math.min(1, dt * 7);
      this._flowUniforms.uCursor.value.copy(this._cursor);
      this._flowUniforms.uCursorStr.value = this._cursorMode > 0 ? this._cursorStrength : 0;

      if (this._camTween) {
        const tw = this._camTween;
        tw.t += dt / 0.55;
        const k = clamp01(tw.t);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        this.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
        this.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
        if (k >= 1) this._camTween = null;
      }
      this.controls.update();

      const st = this.state;
      if (st) {
        try {
        const wantComposer = !!(st.bloom && st.bloom.on && !st.transparent && st.bloom.strength > 0.001);
        // Direction B (alabaster) with bloom off renders on a transparent canvas so the CSS
        // drafting grid behind the stage shows through.
        const showCssBackdrop = st.direction === 'alabaster' && !st.transparent && !wantComposer;
        const useBackdrop = !!st.backdrop && !st.transparent && !showCssBackdrop;
        this.backdropMesh.visible = useBackdrop;
        if (st.transparent || showCssBackdrop) {
          this.scene.background = null;
          this.renderer.setClearAlpha(0);
        } else if (wantComposer) {
          this.scene.background = this._bgLin;
          this.renderer.setClearAlpha(1);
        } else {
          this.scene.background = useBackdrop ? null : this._bgRaw;
          this.renderer.setClearAlpha(1);
        }
        if (wantComposer && !st.transparent && !showCssBackdrop) this.composer.render();
        else this.renderer.render(this.scene, this.camera);
      } catch (err) {
        // a GPU reset can hit mid-frame (shader logs come back null) — treat it as context loss
        if (this._ctxLost || this.renderer.getContext().isContextLost()) this._ctxLost = true;
        else console.error('[STIPPLE] render failed', err);
      }
      }

      if (this.opts.onFrame) {
        this._hudAcc += dt;
        if (this._hudAcc > 0.12) {
          this._hudAcc = 0;
          const az = (this.controls.getAzimuthalAngle() * 180 / Math.PI + 360) % 360;
          const el = 90 - this.controls.getPolarAngle() * 180 / Math.PI;
          const dist = this.camera.position.distanceTo(this.controls.target);
          this.opts.onFrame({ az: az, el: el, dist: dist, fps: this._fps });
        }
      }
    }

    /* ── export · PNG ── */
    exportPNG(scale, transparent) {
      const renderer = this.renderer;
      const st = this.state;
      const w = Math.max(1, Math.round(this.width * scale));
      const h = Math.max(1, Math.round(this.height * scale));
      const prevPR = renderer.getPixelRatio();
      const prevAspect = this.camera.aspect;
      const prevBg = this.scene.background;
      const prevAlpha = renderer.getClearAlpha();
      const prevBackdrop = this.backdropMesh.visible;
      const prevBgAspect = this.backdropMesh.material.uniforms.uAspect.value;
      const prevSize = new T.Vector2();
      renderer.getSize(prevSize);

      this.controls.update();
      // v1.2 — clean snapshot: freeze the transient pointer field during capture
      const prevCursorStr = this._flowUniforms.uCursorStr.value;
      this._flowUniforms.uCursorStr.value = 0;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.backdropMesh.material.uniforms.uAspect.value = w / h;

      const useBloom = !!(st.bloom.on && !transparent && st.bloom.strength > 0.001);
      const useBackdrop = !!st.backdrop && !transparent && !(st.direction === 'alabaster' && !useBloom);
      this.backdropMesh.visible = useBackdrop;
      if (transparent) {
        this.scene.background = null;
        renderer.setClearAlpha(0);
        renderer.setRenderTarget(null);
        renderer.clear();
        renderer.render(this.scene, this.camera);
      } else if (useBloom) {
        this.scene.background = this._bgLin;
        renderer.setClearAlpha(1);
        this.composer.setPixelRatio(1);
        this.composer.setSize(w, h);
        this.bloomPass.resolution.set(w, h);
        this.composer.render();
      } else {
        this.scene.background = useBackdrop ? null : this._bgRaw;
        renderer.setClearAlpha(1);
        renderer.setRenderTarget(null);
        renderer.clear();
        renderer.render(this.scene, this.camera);
      }
      const dataURL = this.canvas.toDataURL('image/png');

      // restore live viewport
      renderer.setPixelRatio(prevPR);
      renderer.setSize(prevSize.x, prevSize.y, false);
      this.composer.setPixelRatio(prevPR);
      this.composer.setSize(prevSize.x, prevSize.y);
      this.bloomPass.resolution.set(prevSize.x, prevSize.y);
      this.camera.aspect = prevAspect;
      this.camera.updateProjectionMatrix();
      this.backdropMesh.material.uniforms.uAspect.value = prevBgAspect;
      this.backdropMesh.visible = prevBackdrop;
      this.scene.background = prevBg;
      renderer.setClearAlpha(prevAlpha);
      this._flowUniforms.uCursorStr.value = prevCursorStr;

      const bin = atob(dataURL.split(',')[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { blob: new Blob([bytes], { type: 'image/png' }), bytes: bytes.length, width: w, height: h };
    }

    /* ── export · PLY point cloud (binary little-endian, RGB) ── */
    exportPLY() {
      const cloud = this.cloud, dots = this.dots, st = this.state;
      if (!cloud || !cloud.count) throw new Error('Nothing to export — add a source first.');
      const cap = 120000;
      const total = cloud.count;
      const step = Math.max(1, Math.ceil(total / cap));
      const count = Math.ceil(total / step);
      const safeName = (this.source ? this.source.name : 'stipple').replace(/[^\x20-\x7E]/g, '_');
      const header = 'ply\n' +
        'format binary_little_endian 1.0\n' +
        'comment STIPPLE v1.3 - Dot & Particle 3D Studio\n' +
        'comment source ' + safeName + '\n' +
        'comment points ' + total + ' (exported ' + count + ', drift dispersion included)\n' +
        'comment units unit-normalized, Y-up, max bounding dimension = 2.0\n' +
        'element vertex ' + count + '\n' +
        'property float x\nproperty float y\nproperty float z\n' +
        'property uchar red\nproperty uchar green\nproperty uchar blue\n' +
        'end_header\n';
      const headerBytes = new TextEncoder().encode(header);
      const stride = 15;
      const buf = new ArrayBuffer(headerBytes.length + count * stride);
      const u8 = new Uint8Array(buf);
      u8.set(headerBytes, 0);
      const dv = new DataView(buf);
      const cols = dots ? dots.colors : this._colorsFor(cloud, st, st.shape === 'dust' || st.shape === 'point');
      const amp = dots ? dots.scatterAmp : 0;
      const dAmp = dots ? dots.driftAmp : (st.drift != null ? st.drift : 0) * 0.44;
      const jit = cloud.jitter;
      const drift = cloud.drift;
      let off = headerBytes.length;
      let k = 0;
      for (let i = 0; i < total && k < count; i += step, k++) {
        const o = i * 3;
        dv.setFloat32(off, cloud.positions[o] + jit[o] * amp + drift[o] * dAmp, true);
        dv.setFloat32(off + 4, cloud.positions[o + 1] + jit[o + 1] * amp + drift[o + 1] * dAmp, true);
        dv.setFloat32(off + 8, cloud.positions[o + 2] + jit[o + 2] * amp + drift[o + 2] * dAmp, true);
        u8[off + 12] = Math.round(clamp01(linearToSrgb(clamp01(cols[o]))) * 255);
        u8[off + 13] = Math.round(clamp01(linearToSrgb(clamp01(cols[o + 1]))) * 255);
        u8[off + 14] = Math.round(clamp01(linearToSrgb(clamp01(cols[o + 2]))) * 255);
        off += stride;
      }
      return { blob: new Blob([buf], { type: 'application/octet-stream' }), count: count, dots: total, bytes: buf.byteLength };
    }

    /* ── export · GLB mesh (merged indexed geometry with vertex colours) ── */
    exportGLB() {
      const cloud = this.cloud, dots = this.dots, st = this.state;
      if (!cloud || !cloud.count) throw new Error('Nothing to export — add a source first.');
      const isShard = st.shape === 'shard';
      const shape = (st.shape === 'point' || st.shape === 'dust') ? 'sphere' : st.shape;
      const tpl = buildTemplate(shape);
      const cap = GLB_CAP_BY_SHAPE[st.shape] || 7000;
      const total = cloud.count;
      const step = Math.max(1, Math.ceil(total / cap));
      const count = Math.ceil(total / step);
      const vc = tpl.vc, ic = tpl.idx.length;
      const gPos = new Float32Array(count * vc * 3);
      const gNrm = new Float32Array(count * vc * 3);
      const gCol = new Float32Array(count * vc * 3);
      const gIdx = new Uint32Array(count * ic);
      const cols = dots ? dots.colors : this._colorsFor(cloud, st, st.shape === 'dust' || st.shape === 'point');
      const amp = dots ? dots.scatterAmp : 0;
      const dAmp = dots ? dots.driftAmp : (st.drift != null ? st.drift : 0) * 0.44;
      const d = dots ? dots.d : 0.02;
      const jit = cloud.jitter;
      const drift = cloud.drift;
      const sRot = cloud.shardRot;
      const sScl = cloud.shardScale;
      const q = new T.Quaternion();
      const zAxis = new T.Vector3(0, 0, 1);
      const nv = new T.Vector3();
      const e = new T.Euler();
      const tv = new T.Vector3();
      let k = 0;
      for (let i = 0; i < total && k < count; i += step, k++) {
        const o = i * 3;
        const px = cloud.positions[o] + jit[o] * amp + drift[o] * dAmp;
        const py = cloud.positions[o + 1] + jit[o + 1] * amp + drift[o + 1] * dAmp;
        const pz = cloud.positions[o + 2] + jit[o + 2] * amp + drift[o + 2] * dAmp;
        let sx = d, sy = d, sz = d;
        if (isShard) {
          e.set(sRot[o], sRot[o + 1], sRot[o + 2]);
          q.setFromEuler(e);
          sx = d * sScl[o]; sy = d * sScl[o + 1]; sz = d * sScl[o + 2];
        } else if (shape === 'disk') {
          nv.set(cloud.normals[o], cloud.normals[o + 1], cloud.normals[o + 2]).normalize();
          q.setFromUnitVectors(zAxis, nv);
        } else if (shape === 'cube') {
          if (cloud.meta.mode !== 'voxel' && st.mode !== 'voxel') {
            e.set(cloud.rot[o], cloud.rot[o + 1], cloud.rot[o + 2]);
            q.setFromEuler(e);
          } else {
            q.set(0, 0, 0, 1);
          }
        } else {
          q.set(0, 0, 0, 1);
        }
        const vb = k * vc;
        for (let v = 0; v < vc; v++) {
          tv.set(tpl.pos[v * 3] * sx, tpl.pos[v * 3 + 1] * sy, tpl.pos[v * 3 + 2] * sz).applyQuaternion(q);
          const gi = (vb + v) * 3;
          gPos[gi] = tv.x + px; gPos[gi + 1] = tv.y + py; gPos[gi + 2] = tv.z + pz;
          tv.set(tpl.nrm[v * 3], tpl.nrm[v * 3 + 1], tpl.nrm[v * 3 + 2]).applyQuaternion(q);
          gNrm[gi] = tv.x; gNrm[gi + 1] = tv.y; gNrm[gi + 2] = tv.z;
          gCol[gi] = cols[o]; gCol[gi + 1] = cols[o + 1]; gCol[gi + 2] = cols[o + 2];
        }
        const ib = k * ic;
        for (let j = 0; j < ic; j++) gIdx[ib + j] = tpl.idx[j] + vb;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(gPos, 3));
      geo.setAttribute('normal', new T.BufferAttribute(gNrm, 3));
      geo.setAttribute('color', new T.BufferAttribute(gCol, 3));
      geo.setIndex(new T.BufferAttribute(gIdx, 1));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();

      const matCfg = { vertexColors: true, side: shape === 'disk' ? T.DoubleSide : T.FrontSide };
      let mat;
      if (st.material === 'emissive') mat = new T.MeshStandardMaterial(Object.assign({ roughness: 0.45, metalness: 0.0, emissive: 0x000000 }, matCfg));
      else if (st.material === 'obsidian') mat = new T.MeshStandardMaterial(Object.assign({ roughness: 0.06, metalness: 0.0 }, matCfg));
      else if (st.material === 'chrome') mat = new T.MeshStandardMaterial(Object.assign({ roughness: 0.07, metalness: 1.0 }, matCfg));
      else if (st.material === 'brushed') mat = new T.MeshStandardMaterial(Object.assign({ roughness: 0.36, metalness: 0.86 }, matCfg));
      else if (st.material === 'glass') mat = new T.MeshStandardMaterial(Object.assign({ roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.62 }, matCfg));
      else mat = new T.MeshStandardMaterial(Object.assign({ roughness: 0.94, metalness: 0.0 }, matCfg));
      mat.name = 'STIPPLE_' + st.material;

      const mesh = new T.Mesh(geo, mat);
      mesh.name = 'STIPPLE_Dots';
      const group = new T.Group();
      group.name = 'STIPPLE';
      group.add(mesh);

      return new Promise((resolve, reject) => {
        try {
          const exporter = new T.GLTFExporter();
          exporter.parse(group, function (result) {
            if (result instanceof ArrayBuffer) {
              const bytes = result.byteLength;
              // fix up: return blob
              resolve({ blob: new Blob([result], { type: 'model/gltf-binary' }), bytes: bytes, count: count, dots: total, capped: count < total, cap: cap, tris: count * tpl.tris, shape: st.shape });
            } else {
              reject(new Error('GLB export did not return binary data'));
            }
          }, { binary: true, onlyVisible: true });
        } catch (err) { reject(err); }
      });
    }
  }

  /* expose helpers for app-level use */
  StippleEngine.PALETTES = PALETTES;
  StippleEngine.DIR_CTX = DIR_CTX;
  StippleEngine.GLB_CAP_BY_SHAPE = GLB_CAP_BY_SHAPE;
  StippleEngine.MAX_BY_SHAPE = MAX_BY_SHAPE;
  StippleEngine.helpers = { mulberry32: mulberry32, hexToLinear: hexToLinear, clamp01: clamp01, linearToSrgb: linearToSrgb };
  global.StippleEngine = StippleEngine;
})(window);
