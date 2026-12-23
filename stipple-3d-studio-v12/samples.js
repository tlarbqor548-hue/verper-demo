/* ══════════════════════════════════════════════════════════════════════
   STIPPLE — Dot & Particle 3D Studio · v1.2.2
   samples.js — five procedural built-in sample models (no external assets)
   Everything here is generated in code: Obsidian Cloud (organic vortex
   form) · Torus Knot · Monolith · Atom Core · Wave Ribbon. The engine
   samples these meshes into shards / dust / dots / voxels just like an
   uploaded .glb / .obj file.
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  const T = global.THREE;

  /* Merge indexed or non-indexed BufferGeometries into one non-indexed mesh */
  function merge(geoms) {
    const parts = geoms.map(function (g) {
      const n = g.index ? g.toNonIndexed() : g;
      if (!n.attributes.normal) n.computeVertexNormals();
      return n;
    });
    let total = 0;
    parts.forEach(function (g) { total += g.attributes.position.count; });
    const pos = new Float32Array(total * 3);
    const nrm = new Float32Array(total * 3);
    let o = 0;
    parts.forEach(function (g) {
      pos.set(g.attributes.position.array, o * 3);
      nrm.set(g.attributes.normal.array, o * 3);
      o += g.attributes.position.count;
    });
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    return out;
  }

  function box(w, h, d, x, y, z, ry) {
    const g = new T.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return g;
  }

  /* ── 00 · Obsidian Cloud — organic vortex form ─────────────────────────
     A multi-frequency displaced sphere with a soft asymmetric cavity and
     vortex lobes. Sampled + dispersed by the Drift field it reads as a
     sculptural cloud of obsidian fragments rather than a ball.            */
  function hash3(ix, iy, iz) {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
    h = (h ^ (h >>> 13));
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function vnoise(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
    function L(a, b, t) { return a + (b - a) * t; }
    const c000 = hash3(ix, iy, iz), c100 = hash3(ix + 1, iy, iz);
    const c010 = hash3(ix, iy + 1, iz), c110 = hash3(ix + 1, iy + 1, iz);
    const c001 = hash3(ix, iy, iz + 1), c101 = hash3(ix + 1, iy, iz + 1);
    const c011 = hash3(ix, iy + 1, iz + 1), c111 = hash3(ix + 1, iy + 1, iz + 1);
    const x00 = L(c000, c100, fx), x10 = L(c010, c110, fx);
    const x01 = L(c001, c101, fx), x11 = L(c011, c111, fx);
    return L(L(x00, x10, fy), L(x01, x11, fy), fz);
  }
  function fbm3(x, y, z) {
    return 0.56 * vnoise(x, y, z) + 0.30 * vnoise(x * 2.03 + 7.1, y * 2.03 + 3.3, z * 2.03 + 5.7) + 0.14 * vnoise(x * 4.1 + 1.9, y * 4.1 + 6.2, z * 4.1 + 2.8);
  }
  /* push vertices along their normals with multi-octave noise — ragged organic skin */
  function displace(g, freq, amp) {
    const pos = g.attributes.position, nrm = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const n1 = fbm3(x * freq + 1.3, y * freq + 4.1, z * freq + 7.7) - 0.5;
      const n2 = fbm3(x * freq * 2.3 + 9.9, y * freq * 2.3 + 2.4, z * freq * 2.3 + 5.1) - 0.5;
      const d = (n1 * 1.65 + n2 * 0.7) * amp;
      pos.setXYZ(i, x + nrm.getX(i) * d, y + nrm.getY(i) * d, z + nrm.getZ(i) * d);
    }
    g.computeVertexNormals();
    return g;
  }
  /* ── 00 · Obsidian Cloud — organic vortex form ─────────────────────────
     A ragged fat ring (the vortex eye / cavity) merged with an upper-left
     lobe, a lower-right tail clump and a small satellite cluster. Sampled
     and dispersed by the Drift field it reads as a torn cloud of obsidian
     fragments rather than a ball.                                            */
  function buildCloud() {
    const ring = new T.TorusGeometry(0.70, 0.31, 44, 150);
    displace(ring, 1.05, 0.18);
    // lobed, slightly egg-shaped ring instead of a geometric donut
    const rp = ring.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i);
      const th = Math.atan2(y, x);
      const f = 1 + 0.10 * Math.sin(2 * th + 0.9) + 0.065 * Math.sin(3 * th - 0.5) + 0.04 * Math.sin(5 * th + 1.2);
      rp.setXYZ(i, x * f, y * f, z * 1.12);
    }
    ring.computeVertexNormals();

    const lobeA = new T.SphereGeometry(0.40, 64, 44);
    displace(lobeA, 1.35, 0.24);
    lobeA.scale(1.18, 1.06, 0.94);
    lobeA.translate(-0.40, 0.34, 0.06);

    const lobeB = new T.SphereGeometry(0.24, 44, 30);
    displace(lobeB, 1.7, 0.22);
    lobeB.scale(1.25, 0.92, 0.86);
    lobeB.translate(0.50, -0.56, 0.12);

    const lobeC = new T.SphereGeometry(0.14, 36, 24);
    displace(lobeC, 2.0, 0.20);
    lobeC.translate(0.58, 0.44, -0.06);

    const lobeD = new T.SphereGeometry(0.21, 40, 28);
    displace(lobeD, 1.8, 0.22);
    lobeD.scale(1.25, 0.95, 0.9);
    lobeD.translate(-0.62, -0.34, 0.10);

    const g = merge([ring, lobeA, lobeB, lobeC, lobeD]);
    g.rotateX(0.12);
    g.rotateY(-0.20);
    g.rotateZ(0.14);
    return g;
  }

  /* ── 01 · Sculptural Torus Knot ─────────────────────────────────────── */
  function buildKnot() {
    const g = new T.TorusKnotGeometry(0.70, 0.235, 210, 26, 2, 3);
    // slight sculptural tilt for a more dynamic silhouette
    g.rotateZ(0.32);
    g.rotateX(-0.22);
    return g;
  }

  /* ── 02 · Architectural Monolith — brutalist cluster of 7 volumes ──── */
  function buildMonolith() {
    const g = merge([
      box(1.94, 0.10, 1.28, 0.00, 0.05, 0.00),        // plinth
      box(0.66, 1.74, 0.56, -0.16, 0.97, 0.02),       // central tower
      box(0.46, 0.34, 0.44, -0.10, 2.01, 0.02),       // tower crown setback
      box(0.44, 0.80, 0.96, -0.70, 0.50, -0.08),      // left wing slab
      box(0.36, 1.12, 0.62, 0.46, 0.66, 0.14),        // right tower
      box(0.92, 0.09, 0.36, 0.12, 1.46, -0.14),       // cantilever bridge
      box(1.00, 0.16, 0.32, 0.26, 0.19, 0.66),        // front step
      box(0.22, 0.34, 0.22, 0.46, 1.34, 0.14)         // rooftop block
    ]);
    g.rotateY(-0.48);
    return g;
  }

  /* ── 03 · Atom Core — layered sphere with orbital rings ────────────── */
  function buildCore() {
    function ring(R, tube, rx, ry, rz) {
      const g = new T.TorusGeometry(R, tube, 9, 170);
      g.rotateX(rx || 0);
      g.rotateY(ry || 0);
      g.rotateZ(rz || 0);
      return g;
    }
    function ball(r, x, y, z) {
      const g = new T.SphereGeometry(r, 18, 12);
      g.translate(x, y, z);
      return g;
    }
    const core = new T.SphereGeometry(0.33, 30, 22);
    const g = merge([
      core,
      ring(0.76, 0.036, 1.12, 0.30, 0.00),
      ring(0.76, 0.036, -1.04, 0.10, 0.86),
      ring(0.52, 0.025, 0.34, 1.20, 0.00),
      ring(0.985, 0.014, Math.PI / 2, 0.00, 0.00),
      ring(0.905, 0.012, 0.26, 0.00, 0.30),
      ball(0.078, 0.755, 0.31, -0.22),
      ball(0.058, -0.50, -0.55, 0.34),
      ball(0.05, 0.28, 0.79, 0.42)
    ]);
    g.rotateZ(0.20);
    return g;
  }

  /* ── 04 · Organic Wave Ribbon — twisted parametric ribbon ──────────── */
  function buildRibbon() {
    const NU = 200, NV = 26;
    const pos = new Float32Array((NU + 1) * (NV + 1) * 3);
    const idx = [];
    for (let iu = 0; iu <= NU; iu++) {
      const u = iu / NU;
      const cx = (u - 0.5) * 2.18;
      const cy = Math.sin(u * Math.PI * 2.45) * 0.40 + Math.sin(u * Math.PI * 6.8) * 0.055;
      const cz = Math.cos(u * Math.PI * 1.70) * 0.42 - 0.04;
      const twist = u * Math.PI * 2.30 + 0.52;
      const width = 0.94 * (0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))));
      for (let iv = 0; iv <= NV; iv++) {
        const v = iv / NV;
        const w = (v - 0.5) * width;
        const ripple = Math.sin(v * Math.PI) * 0.10 * Math.cos(u * 5.2);
        const o = (iu * (NV + 1) + iv) * 3;
        pos[o] = cx;
        pos[o + 1] = cy + Math.cos(twist) * w;
        pos[o + 2] = cz + Math.sin(twist) * w + ripple;
      }
    }
    for (let iu = 0; iu < NU; iu++) {
      for (let iv = 0; iv < NV; iv++) {
        const a = iu * (NV + 1) + iv;
        const b = a + 1;
        const c = a + (NV + 1);
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /* ── Registry ───────────────────────────────────────────────────────── */
  const STIPPLE_SAMPLES = [
    { id: 'cloud',    name: 'Obsidian Cloud', sub: 'Organic · vortex form',    weight: 'form',   build: buildCloud },
    { id: 'knot',     name: 'Torus Knot',  sub: 'Sculptural · (2,3) knot',     weight: 'form',   build: buildKnot },
    { id: 'monolith', name: 'Monolith',    sub: 'Brutalist · 8 volumes',        weight: 'form',   build: buildMonolith },
    { id: 'core',     name: 'Atom Core',   sub: 'Core · 5 orbital rings',       weight: 'radial', build: buildCore },
    { id: 'ribbon',   name: 'Wave Ribbon', sub: 'Twisted · parametric ribbon',  weight: 'wave',   build: buildRibbon }
  ];

  global.STIPPLE_SAMPLES = STIPPLE_SAMPLES;
})(window);
