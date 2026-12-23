/* ══════════════════════════════════════════════════════════════════════
   STIPPLE — Dot & Particle 3D Studio · v1.2.3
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

  /* ── 00 · Obsidian Cloud — shared noise helpers ────────────────────────
     value-noise fbm3 / normal displacement used to give the vortex ring a
     ragged organic skin (faded to zero at the v1.2.3 rounded inner eye).   */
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
  /* ── 00 · Obsidian Cloud — organic vortex form (v1.2.3 rounded eye) ─────
     v1.2.3 — the dark centre hollow is now a smooth ellipsoidal vortex eye
     instead of a ragged torus hole bitten by intersecting lobes:
       · the ring is ONE continuous manifold tube. Its inner limb sits on a
         clean low-frequency ellipse a(u) (rx 0.47 · ry 0.41) and the fbm
         skin noise fades to zero toward that limb (smoothstep on |v − π|),
         so the aperture edge is a smooth closed curve — no jagged vertices,
         no polygonal corners, no concave sphere/ring intersection bites;
       · the old sphere lobes are folded into the same tube as smooth
         angular thickness bulges (upper-left, lower-right, satellites) that
         only grow OUTWARD — they can never intrude into the hollow;
       · three tapered spiral veil ribbons curl inward from the inner limb
         and fade to a hairline toward the centre — a soft feathered vortex
         enveloping the focal orbs instead of a sudden hard cliff.
     Outer silhouette scale stays ≈ v1.2.2 (R_out ≈ 0.96–1.16).                */
  function sstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }
  function gaussAng(u, c, w) {
    const d = Math.atan2(Math.sin(u - c), Math.cos(u - c));
    return Math.exp(-(d * d) / (2 * w * w));
  }
  function buildCloud() {
    const NU = 280, NV = 60;
    const AX = 0.47, AY = 0.41;                       // aperture ellipse semi-axes
    function aperture(u) {                            // clean smooth inner limb radius
      const c = Math.cos(u), s = Math.sin(u);
      const r = 1 / Math.sqrt((c * c) / (AX * AX) + (s * s) / (AY * AY));
      return r * (1 + 0.028 * Math.sin(3 * u + 1.15) + 0.016 * Math.sin(2 * u - 0.4));
    }
    function bulkR(u) {                               // smooth low-frequency bulk radius
      return 0.70 * (1 + 0.050 * Math.sin(2 * u + 0.9) + 0.028 * Math.sin(3 * u - 0.5) + 0.014 * Math.sin(5 * u + 1.2));
    }
    function bulge(u) {                               // organic lobes as outward tube thickness
      return 0.34 * gaussAng(u, 2.44, 0.62)           // upper-left main lobe (~140°)
           + 0.26 * gaussAng(u, -0.66, 0.58)          // lower-right tail clump (~-38°)
           + 0.11 * gaussAng(u, 0.72, 0.36)           // upper-right satellite (~41°)
           + 0.20 * gaussAng(u, -2.66, 0.50);         // lower-left lobe (~-152°)
    }

    /* ── main ring tube (single manifold, inner limb = aperture ellipse) ── */
    const pos = new Float32Array((NU + 1) * (NV + 1) * 3);
    const idx = [];
    for (let iu = 0; iu <= NU; iu++) {
      const u = (iu % NU) / NU * Math.PI * 2;
      const a = aperture(u);
      const tube = Math.max(0.15, bulkR(u) - a) * (1 + bulge(u));
      const cr = a + tube;                            // tube centre radius → inner limb stays at a(u)
      const cu = Math.cos(u), su = Math.sin(u);
      for (let iv = 0; iv <= NV; iv++) {
        const v = (iv % NV) / NV * Math.PI * 2;       // v = π is the inner limb
        const cv = Math.cos(v), sv = Math.sin(v);
        const rr = cr + tube * cv;
        let px = rr * cu, py = rr * su, pz = tube * sv;
        const nx = cv * cu, ny = cv * su, nz = sv;   // outward tube normal
        const dphi = Math.abs(Math.atan2(Math.sin(v - Math.PI), Math.cos(v - Math.PI)));
        const skin = sstep(0.32, 1.25, dphi);         // 0 at the inner limb → clean round eye
        if (skin > 0.0001) {
          const n1 = fbm3(px * 1.05 + 1.3, py * 1.05 + 4.1, pz * 1.05 + 7.7) - 0.5;
          const n2 = fbm3(px * 2.42 + 9.9, py * 2.42 + 2.4, pz * 2.42 + 5.1) - 0.5;
          const d = (n1 * 1.65 + n2 * 0.70) * 0.20 * skin;
          px += nx * d; py += ny * d; pz += nz * d;
        }
        const o = (iu * (NV + 1) + iv) * 3;
        pos[o] = px; pos[o + 1] = py; pos[o + 2] = pz;
      }
    }
    for (let iu = 0; iu < NU; iu++) {
      for (let iv = 0; iv < NV; iv++) {
        const a0 = iu * (NV + 1) + iv;
        const b0 = a0 + 1;
        const c0 = a0 + (NV + 1);
        const d0 = c0 + 1;
        idx.push(a0, c0, b0, b0, c0, d0);
      }
    }
    const ring = new T.BufferGeometry();
    ring.setAttribute('position', new T.BufferAttribute(pos, 3));
    ring.setIndex(idx);
    ring.computeVertexNormals();

    /* ── one small detached satellite cluster far outside the eye ── */
    const sat = new T.SphereGeometry(0.10, 28, 20);
    displace(sat, 2.0, 0.16);
    sat.scale(1.15, 0.95, 0.9);
    sat.translate(0.90, 0.50, -0.08);

    /* ── feathered vortex veil: 3 tapered spiral ribbons spiralling in from
          the inner limb and fading to a hairline toward the centre ── */
    const veils = [];
    const ARMS = 3, ST = 96, SS = 6, TURN = 1.02, TILT = 0.55;
    for (let k = 0; k < ARMS; k++) {
      const th0 = 0.42 + k * (Math.PI * 2 / ARMS);
      const w0 = [0.150, 0.125, 0.115][k];
      const a0 = aperture(th0);
      const vp = new Float32Array((ST + 1) * (SS + 1) * 3);
      const vi = [];
      for (let it = 0; it <= ST; it++) {
        const t = it / ST;
        const r = 0.04 + (a0 - 0.04) * Math.pow(1 - t, 1.25);
        const psi = th0 + TURN * Math.PI * 2 * Math.pow(t, 1.25);
        const w = w0 * Math.pow(1 - t, 1.35);
        const cz = -0.34 * Math.pow(t, 1.25);
        const cp = Math.cos(psi), sp = Math.sin(psi);
        // cross-section spans the radial direction tilted slightly in z → a corkscrew ribbon
        for (let is = 0; is <= SS; is++) {
          const s = (is / SS - 0.5) * w;
          const o = (it * (SS + 1) + is) * 3;
          vp[o] = r * cp + s * cp * Math.cos(TILT);
          vp[o + 1] = r * sp + s * sp * Math.cos(TILT);
          vp[o + 2] = cz + s * Math.sin(TILT);
        }
      }
      for (let it = 0; it < ST; it++) {
        for (let is = 0; is < SS; is++) {
          const a0i = it * (SS + 1) + is;
          const b0i = a0i + 1;
          const c0i = a0i + (SS + 1);
          const d0i = c0i + 1;
          vi.push(a0i, c0i, b0i, b0i, c0i, d0i);
        }
      }
      const vg = new T.BufferGeometry();
      vg.setAttribute('position', new T.BufferAttribute(vp, 3));
      vg.setIndex(vi);
      vg.computeVertexNormals();
      veils.push(vg);
    }

    const g = merge([ring, sat].concat(veils));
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
