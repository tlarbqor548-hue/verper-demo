/* ==========================================================================
   AXON — Isometric Architecture & Hyper-Metric Spatial Archive
   axon-engine.js — declarative diorama spec + Three.js r128 orthographic engine
   + pure-JS orthographic projector (shared with hyper-metric SVG overlay & fallback)
   ========================================================================== */
(function () {
  'use strict';

  var THREE = window.THREE;
  var M_PER_UNIT = 4;          // 1 scene unit = 4 metres
  var LAYER_GAP = 2.2;         // units of vertical separation per stratum in EXPLODE
  var ISO_EL = 35.264;         // atan(1/sqrt(2)) in degrees
  var ISO_AZ = 45;

  /* ------------------------------------------------------------------------
     SPEC — every solid in the diorama, in scene units.
     layer: 1 PLINTH · 2 CORE · 3 CANTILEVER · 4 PAVILION · 5 DATUM
     owner: index into SPEC.monoliths (0..5) or -1 for shared site elements
     ---------------------------------------------------------------------- */
  var SPEC = { boxes: [], lines: [], monoliths: [], strata: [] };

  function B(x0, x1, y0, y1, z0, z1, mat, layer, owner) {
    SPEC.boxes.push({ x0: x0, x1: x1, y0: y0, y1: y1, z0: z0, z1: z1, mat: mat, layer: layer, owner: owner == null ? -1 : owner });
  }
  function BR(cx, cy, cz, w, h, d, rot, mat, layer, owner) {
    SPEC.boxes.push({ cx: cx, cy: cy, cz: cz, w: w, h: h, d: d, rot: rot, mat: mat, layer: layer, owner: owner == null ? -1 : owner, rotated: true });
  }
  function LN(x0, y0, z0, x1, y1, z1, tone) {
    SPEC.lines.push({ a: [x0, y0, z0], b: [x1, y1, z1], tone: tone || 'grid', layer: 5 });
  }

  function buildSpec() {
    /* ============ PLINTH (layer 1) — plot 27 x 23 units, pit cut-out ============ */
    var PX0 = -13.5, PX1 = 13.5, PZ0 = -11.5, PZ1 = 11.5;
    var HX0 = -5.6, HX1 = 2.0, HZ0 = -3.0, HZ1 = 4.0, PY = -1.85, PD = -1.7;
    // Podium slabs framing the sunken plaza pit
    B(PX0, HX0, PY, 0, PZ0, PZ1, 'paper', 1, 2);          // west slab (also plaza)
    B(HX1, PX1, PY, 0, PZ0, PZ1, 'paper', 1, 2);          // east slab
    B(HX0, HX1, PY, 0, PZ0, HZ0, 'paper', 1, 2);          // north slab
    B(HX0, HX1, PY, 0, HZ1, PZ1, 'paper', 1, 2);          // south slab
    // Pit floor
    B(HX0, HX1, PY, PD, HZ0, HZ1, 'concMid', 1, 2);
    // Pool surround + cobalt water plane
    B(-4.0, 0.0, PD, PD + 0.08, 0.4, 3.4, 'paper', 1, 2);
    B(-3.4, -0.6, PD + 0.08, PD + 0.14, 0.8, 3.0, 'cobalt', 1, 2);
    // East amphitheatre steps descending into the court (6 treads)
    for (var s = 0; s < 6; s++) {
      var sx1 = HX1 - s * 0.30;
      B(sx1 - 0.30, sx1, PD, -0.26 * s - 0.04, HZ0, 2.9, 'conc', 1, 2);
    }
    // West terraces (3 tiers)
    B(-5.6, -4.85, PD, -0.32, HZ0, 0.3, 'conc', 1, 2);
    B(-4.85, -4.35, PD, -0.76, HZ0, 0.3, 'conc', 1, 2);
    B(-4.35, -3.95, PD, -1.16, HZ0, 0.3, 'conc', 1, 2);
    // North bench
    B(-3.9, 0.4, PD, -0.55, HZ0, -2.2, 'conc', 1, 2);
    // Datum obelisk standing in the pool
    B(-2.15, -1.75, PD + 0.14, 0.6, 1.65, 2.05, 'cobalt', 2, 2);

    // Colonnade through the court (layer 3, supports canopy) — 6 slim piers
    var colPts = [[-5.25, -2.6], [-1.8, -2.6], [1.65, -2.6], [-5.25, 3.65], [-1.8, 3.65], [1.65, 3.65]];
    for (var c = 0; c < colPts.length; c++) {
      B(colPts[c][0] - 0.09, colPts[c][0] + 0.09, PD + 0.9, 2.7, colPts[c][1] - 0.09, colPts[c][1] + 0.09, 'graph', 3, 2);
    }
    // Court canopy (E–W slab over the south rim)
    B(-5.5, 2.0, 2.7, 2.92, 2.5, 4.05, 'paper', 3, 2);
    B(-5.5, 2.0, 2.62, 2.70, 3.92, 4.05, 'graph', 3, 2);

    // Site stair at the south edge (4 steps out of the podium)
    for (var st = 0; st < 4; st++) {
      B(-3.6 + st * 0.18, -0.2 - st * 0.18, PY, -0.22 - st * 0.02, PZ1 + st * 0.24, PZ1 + (st + 1) * 0.24, 'conc', 1, 2);
    }
    // Promenade pavers (thin paper plates)
    var pav = [[-2.5, -1.2, 4.3, 6.3], [-2.5, -1.2, 6.6, 8.6], [-2.5, -1.2, 8.9, 10.7], [-2.5, -1.2, 11.0, 11.45]];
    for (var p = 0; p < pav.length; p++) {
      B(pav[p][0], pav[p][1], 0, 0.05, pav[p][2], pav[p][3], 'paper', 1, 2);
    }
    B(2.1, 4.9, 0, 0.05, 1.3, 2.3, 'paper', 1, 2);
    B(-5.9, -4.6, 0, 0.05, 4.4, 5.3, 'paper', 1, 2);
    B(-6.6, -5.4, 0, 0.05, -0.9, 1.6, 'paper', 1, 2);

    /* ============ 01 CANTILEVER HALL (owner 0) ============ */
    B(5.0, 11.0, 0, 0.35, 0.4, 5.0, 'concMid', 1, 0);             // base pad
    B(5.2, 10.8, 0.35, 3.8, 0.6, 4.8, 'conc', 2, 0);              // main hall volume
    // Cobalt glazing — vertical slot on +z face, ribbon on +x face
    B(5.24, 6.95, 0.45, 3.45, 4.8, 4.86, 'glass', 2, 0);
    B(10.8, 10.86, 1.85, 2.65, 0.95, 4.45, 'glass', 2, 0);
    // Louver fins on +z facade
    for (var f = 0; f < 17; f++) {
      var fx = 7.15 + f * 0.215;
      B(fx, fx + 0.05, 0.45, 3.6, 4.8, 5.04, 'graph', 2, 0);
    }
    // Cantilever slab (overhangs 3.6 u toward the plaza)
    B(1.6, 10.0, 3.8, 4.25, 0.2, 5.2, 'paper', 3, 0);
    // Floating second plate + slim posts
    B(3.0, 9.4, 4.85, 5.15, 1.0, 4.6, 'conc', 3, 0);
    B(3.4, 3.48, 4.25, 4.85, 1.36, 1.44, 'graph', 3, 0);
    B(3.4, 3.48, 4.25, 4.85, 4.16, 4.24, 'graph', 3, 0);
    B(8.92, 9.0, 4.25, 4.85, 1.36, 1.44, 'graph', 3, 0);
    B(8.92, 9.0, 4.25, 4.85, 4.16, 4.24, 'graph', 3, 0);
    // Piloti under the overhang
    var pil = [[2.2, 1.0], [2.2, 4.4], [4.2, 1.0], [4.2, 4.4]];
    for (var q = 0; q < pil.length; q++) {
      B(pil[q][0] - 0.11, pil[q][0] + 0.11, 0, 3.8, pil[q][1] - 0.11, pil[q][1] + 0.11, 'graph', 2, 0);
    }
    // Roof lantern pavilion (layer 4)
    B(6.4, 8.6, 5.15, 5.95, 1.8, 3.8, 'glass', 4, 0);
    B(6.3, 8.7, 5.95, 6.08, 1.7, 3.9, 'paper', 4, 0);
    // Parapet on cantilever slab (layer 4)
    B(1.6, 10.0, 4.25, 4.52, 0.2, 0.28, 'conc', 4, 0);
    B(1.6, 10.0, 4.25, 4.52, 5.12, 5.2, 'conc', 4, 0);
    B(9.92, 10.0, 4.25, 4.52, 0.28, 5.12, 'conc', 4, 0);
    B(1.6, 1.68, 4.25, 4.52, 0.28, 5.12, 'conc', 4, 0);

    /* ============ 02 DATUM TOWER (owner 1) ============ */
    B(6.3, 11.3, 0, 0.2, -9.7, -4.5, 'concMid', 1, 1);            // plinth pad
    B(6.6, 11.0, 0.2, 1.4, -9.4, -4.8, 'conc', 1, 1);             // podium
    B(7.4, 10.4, 1.4, 11.2, -8.8, -5.4, 'conc', 2, 1);            // shaft
    // Floor ledges (12 bands)
    for (var b = 0; b < 12; b++) {
      var by = 2.0 + b * 0.78;
      B(7.25, 10.55, by, by + 0.07, -8.95, -5.25, 'paper', 2, 1);
    }
    // Cobalt vertical glass slot on +x corner
    B(10.4, 10.66, 1.4, 11.2, -7.7, -6.5, 'glass', 2, 1);
    // Graphite service stripe on +z face
    B(8.2, 9.6, 1.6, 11.0, -5.4, -5.33, 'graph', 2, 1);
    // Crown cantilever (layer 3) — slides toward +x / +z
    B(7.9, 11.3, 11.2, 13.3, -8.3, -4.9, 'paper', 3, 1);
    B(11.3, 11.36, 11.5, 12.9, -7.6, -5.6, 'glass', 3, 1);
    // Crown frame & roof (layer 4)
    B(8.3, 8.38, 13.3, 14.5, -8.0, -7.92, 'graph', 4, 1);
    B(10.92, 11.0, 13.3, 14.5, -8.0, -7.92, 'graph', 4, 1);
    B(8.3, 8.38, 13.3, 14.5, -5.28, -5.2, 'graph', 4, 1);
    B(10.92, 11.0, 13.3, 14.5, -5.28, -5.2, 'graph', 4, 1);
    B(8.1, 11.1, 14.5, 14.66, -8.15, -5.05, 'conc', 4, 1);
    // Beacon mast (layer 5)
    B(9.55, 9.75, 14.66, 15.55, -6.65, -6.45, 'cobalt', 5, 1);

    /* ============ 03 SUNKEN PLAZA (owner 2) — pit pieces above are tagged owner 2 ============ */
    // (pit slabs, pool, steps, terraces, colonnade, canopy, obelisk all tagged 2)

    /* ============ 04 VOID BRIDGE (owner 3) ============ */
    B(-11.8, -8.8, 0, 0.3, -8.4, -4.8, 'concMid', 1, 3);
    B(-6.4, -3.4, 0, 0.3, -8.4, -4.8, 'concMid', 1, 3);
    B(-11.6, -9.0, 0.3, 5.4, -8.2, -5.0, 'conc', 2, 3);           // pier A
    B(-6.2, -3.6, 0.3, 5.4, -8.2, -5.0, 'conc', 2, 3);            // pier B
    // Pier glass slits on +z face
    B(-11.0, -10.68, 0.9, 4.7, -5.0, -4.94, 'glass', 2, 3);
    B(-5.58, -5.26, 0.9, 4.7, -5.0, -4.94, 'glass', 2, 3);
    // Bridge mass with true void (x -8.5..-6.9, y 3.9..4.9)
    B(-9.8, -5.4, 3.2, 3.9, -7.5, -5.7, 'paper', 3, 3);           // bottom chord
    B(-9.8, -5.4, 4.9, 5.4, -7.5, -5.7, 'paper', 3, 3);           // top chord
    B(-9.8, -8.5, 3.9, 4.9, -7.5, -5.7, 'paper', 3, 3);           // left pier of void
    B(-6.9, -5.4, 3.9, 4.9, -7.5, -5.7, 'paper', 3, 3);           // right pier of void
    // Cobalt void lining frame
    B(-8.56, -8.5, 3.9, 4.9, -5.71, -5.66, 'cobalt', 3, 3);
    B(-6.9, -6.84, 3.9, 4.9, -5.71, -5.66, 'cobalt', 3, 3);
    B(-8.5, -6.9, 4.9, 4.96, -5.71, -5.66, 'cobalt', 3, 3);
    B(-8.5, -6.9, 3.84, 3.9, -5.71, -5.66, 'cobalt', 3, 3);
    // Deck ribs under the void
    for (var r = 0; r < 12; r++) {
      var rx = -9.65 + r * 0.36;
      B(rx, rx + 0.05, 3.2, 3.82, -5.7, -5.56, 'conc', 3, 3);
    }
    // Railing — posts + top rail on +z edge, rail on back edge
    for (var rp = 0; rp < 13; rp++) {
      var px = -9.7 + rp * 0.35;
      B(px, px + 0.05, 5.4, 5.92, -5.79, -5.74, 'graph', 3, 3);
    }
    B(-9.75, -5.45, 5.9, 5.96, -5.81, -5.72, 'graph', 3, 3);
    B(-9.75, -5.45, 5.9, 5.96, -7.48, -7.39, 'graph', 3, 3);

    /* ============ 05 HELIOSTAT ROOF (owner 4) ============ */
    B(2.4, 10.6, 0, 0.28, 6.0, 10.4, 'concMid', 1, 4);           // base pad
    B(3.4, 9.6, 0.28, 2.5, 6.9, 9.3, 'glass', 2, 4);              // glasshouse volume
    // Mullions on +z and +x faces
    for (var m = 0; m < 10; m++) {
      var mx = 3.45 + m * 0.67;
      B(mx, mx + 0.05, 0.28, 2.5, 9.3, 9.37, 'ink', 2, 4);
    }
    for (var n = 0; n < 3; n++) {
      var mz = 7.1 + n * 0.75;
      B(9.6, 9.67, 0.28, 2.5, mz, mz + 0.05, 'ink', 2, 4);
    }
    // Ring beams
    B(3.3, 9.7, 2.2, 2.5, 9.26, 9.4, 'paper', 2, 4);
    B(9.56, 9.7, 2.2, 2.5, 6.82, 9.4, 'paper', 2, 4);
    // Roof deck (layer 4)
    B(3.2, 9.8, 2.5, 2.68, 6.82, 9.5, 'paper', 4, 4);
    // Tilted glass skylight wedge
    BR(6.4, 2.98, 8.86, 5.8, 0.1, 1.5, [0.34, 0, 0], 'glass', 4, 4);
    // Heliostat array — 6 tilted mirrors on stalks
    for (var h = 0; h < 6; h++) {
      var hx = 3.95 + h * 1.08;
      B(hx - 0.04, hx + 0.04, 2.68, 3.3, 7.48, 7.56, 'graph', 4, 4);
      BR(hx, 3.62, 7.42, 0.9, 0.05, 0.62, [-0.62, 0, 0], 'mirror', 4, 4);
    }
    // Service core / stair box at the back edge
    B(3.5, 4.35, 2.68, 3.75, 6.95, 7.35, 'concMid', 4, 4);
    B(3.6, 4.25, 3.75, 3.9, 6.98, 7.32, 'glass', 4, 4);

    /* ============ 06 ARCHIVE VAULT (owner 5) ============ */
    B(-11.7, -4.3, 0, 0.3, 4.9, 10.7, 'concMid', 1, 5);
    B(-11.4, -4.6, 0.3, 4.6, 5.2, 10.4, 'conc', 2, 5);            // vault body
    // Shelf fins on +z facade + horizontal ledges
    for (var k = 0; k < 11; k++) {
      var kx = -11.0 + k * 0.36;
      B(kx, kx + 0.07, 0.8, 4.3, 10.4, 10.64, 'graph', 2, 5);
    }
    B(-11.05, -7.28, 1.75, 1.81, 10.4, 10.58, 'conc', 2, 5);
    B(-11.05, -7.28, 2.86, 2.92, 10.4, 10.58, 'conc', 2, 5);
    B(-11.05, -7.28, 3.94, 4.0, 10.4, 10.58, 'conc', 2, 5);
    // Cobalt glass slot on +x face
    B(-4.6, -4.53, 2.2, 4.2, 6.2, 7.1, 'glass', 2, 5);
    B(-4.6, -4.53, 2.2, 4.2, 8.0, 9.2, 'glass', 2, 5);
    // Rotunda drum (cylinder) — east end
    SPEC.boxes.push({ cyl: true, cx: -4.85, cy: 2.6, cz: 7.75, r: 1.5, h: 5.2, mat: 'conc', layer: 2, owner: 5 });
    SPEC.boxes.push({ cyl: true, cx: -4.85, cy: 5.28, cz: 7.75, r: 1.62, h: 0.16, mat: 'paper', layer: 3, owner: 5 });
    SPEC.boxes.push({ cyl: true, cx: -4.85, cy: 4.12, cz: 7.75, r: 1.54, h: 0.24, mat: 'glass', layer: 2, owner: 5 });
    // Roof plate (layer 3)
    B(-12.0, -3.6, 4.6, 5.0, 4.9, 10.7, 'paper', 3, 5);
    // Roof pavilion: skylight slot + archive stack (layer 4)
    B(-10.6, -6.4, 5.0, 5.12, 7.3, 8.05, 'glass', 4, 5);
    B(-9.3, -8.2, 5.0, 6.35, 8.95, 10.0, 'concMid', 4, 5);
    B(-9.3, -8.2, 5.9, 6.05, 10.0, 10.05, 'cobalt', 4, 5);

    /* ============ SHARED SITE CONNECTORS (owner -1) ============ */
    // Skybridge tower ↔ hall (glass tube)
    B(8.35, 9.45, 1.82, 1.94, -4.8, 0.6, 'paper', 3, -1);
    B(8.35, 9.45, 2.56, 2.68, -4.8, 0.6, 'paper', 3, -1);
    B(8.42, 9.38, 1.94, 2.56, -4.8, 0.6, 'glass', 3, -1);
    for (var sb = 0; sb < 6; sb++) {
      var sz = -4.2 + sb * 0.86;
      B(8.38, 8.44, 1.94, 2.56, sz, sz + 0.06, 'ink', 3, -1);
    }
    // Vault entry canopy + columns
    B(-11.0, -5.2, 2.4, 2.56, 4.1, 5.2, 'paper', 3, -1);
    var vc = [[-10.6, 4.3], [-8.6, 4.3], [-6.6, 4.3], [-5.5, 4.3]];
    for (var vv = 0; vv < vc.length; vv++) {
      B(vc[vv][0] - 0.07, vc[vv][0] + 0.07, 0, 2.4, vc[vv][1] - 0.07, vc[vv][1] + 0.07, 'graph', 3, -1);
    }

    /* ============ DATUM LAYER (layer 5) — survey grid, benchmarks ============ */
    for (var gx = -12; gx <= 12; gx += 2) {
      LN(gx, 0.03, PZ0, gx, 0.03, PZ1, 'grid');
    }
    for (var gz = -10; gz <= 10; gz += 2) {
      LN(PX0, 0.03, gz, PX1, 0.03, gz, 'grid');
    }
    // Plot border (accent)
    LN(PX0, 0.05, PZ0, PX1, 0.05, PZ0, 'accent');
    LN(PX1, 0.05, PZ0, PX1, 0.05, PZ1, 'accent');
    LN(PX1, 0.05, PZ1, PX0, 0.05, PZ1, 'accent');
    LN(PX0, 0.05, PZ1, PX0, 0.05, PZ0, 'accent');
    // Corner survey poles
    var poles = [[-12.9, -10.9], [12.9, -10.9], [12.9, 10.9], [-12.9, 10.9]];
    for (var pl = 0; pl < poles.length; pl++) {
      B(poles[pl][0] - 0.04, poles[pl][0] + 0.04, 0, 1.25, poles[pl][1] - 0.04, poles[pl][1] + 0.04, 'cobalt', 5, -1);
    }

    /* ============ MONOLITH RECORDS ============ */
    SPEC.monoliths = [
      { id: '01', name: 'CANTILEVER HALL', type: 'PUBLIC HALL', year: '2026',
        center: [6.3, 2.7], bbox: [1.6, 11.0, 0, 6.08, 0.2, 5.2], anchor: [5.6, 6.15, 2.7], tag: [34, -30],
        h: '24.3 M', foot: '37.6 × 20.0 M', load: '12.4 MN', el: '+24.3', coords: 'X +25.2 · Z +10.8',
        struct: 'STEEL MEGA-FRAME + RC CORE', mats: 'BOARD-FORMED CONCRETE · LOW-IRON GLASS',
        note: 'A 14.4 m post-tensioned plate cantilevers over four piloti toward the sunken court.' },
      { id: '02', name: 'DATUM TOWER', type: 'ARCHIVE TOWER', year: '2026',
        center: [8.8, -7.1], bbox: [6.3, 11.3, 0, 15.55, -9.7, -4.5], anchor: [9.6, 15.7, -6.6], tag: [40, -34],
        h: '62.2 M', foot: '20.0 × 20.8 M', load: '148.0 MN', el: '+62.2', coords: 'X +35.2 · Z −28.4',
        struct: 'RC SHEAR CORE + STEEL CROWN', mats: 'SELF-COMPACTING CONCRETE · COBALT GLASS',
        note: 'Twelve stacked ledges index floor levels; a 2.4 m crown shifts off-axis toward the datum.' },
      { id: '03', name: 'SUNKEN PLAZA', type: 'CIVIC COURT', year: '2026',
        center: [-1.8, 0.5], bbox: [-5.6, 2.0, -1.85, 2.92, -3.0, 4.05], anchor: [-1.8, 3.05, 0.5], tag: [-58, 26],
        h: '−7.4 M', foot: '30.4 × 28.0 M', load: '6.8 MN', el: '−7.4', coords: 'X −7.2 · Z +2.0',
        struct: 'RC RETAINING WALLS · STEEL CANOPY', mats: 'BUSH-HAMMERED CONCRETE · STILL WATER',
        note: 'A 7.4 m excavation with amphitheatre treads, a mirror pool and six piers carrying a canopy.' },
      { id: '04', name: 'VOID BRIDGE', type: 'ELEVATED LINK', year: '2026',
        center: [-7.6, -6.5], bbox: [-11.8, -3.4, 0, 5.96, -8.4, -4.8], anchor: [-7.7, 6.05, -6.4], tag: [-44, -30],
        h: '24.0 M', foot: '33.6 × 14.4 M', load: '9.2 MN', el: '+24.0', coords: 'X −30.4 · Z −26.0',
        struct: 'POST-TENSIONED DECK · RC PIERS', mats: 'PRECAST CONCRETE · GRAPHITE RAIL',
        note: 'A 6.4 × 4.0 m framed void pierces the deck between two 21.6 m piers above the datum.' },
      { id: '05', name: 'HELIOSTAT ROOF', type: 'PAVILION', year: '2026',
        center: [6.5, 8.2], bbox: [2.4, 10.6, 0, 4.0, 6.0, 10.4], anchor: [6.4, 4.15, 8.2], tag: [42, -26],
        h: '17.2 M', foot: '32.8 × 17.6 M', load: '4.1 MN', el: '+17.2', coords: 'X +26.0 · Z +32.8',
        struct: 'STEEL GLASSHOUSE · MIRROR ARRAY', mats: 'LOW-IRON GLASS · POLISHED ALUMINIUM',
        note: 'Six heliostats tilt 35° across a glasshouse roof, tracking a datum sun over the archive.' },
      { id: '06', name: 'ARCHIVE VAULT', type: 'DEPOSITORY', year: '2026',
        center: [-8.0, 7.8], bbox: [-12.0, -3.35, 0, 6.35, 4.9, 10.7], anchor: [-8.0, 6.5, 8.0], tag: [-56, -18],
        h: '25.4 M', foot: '29.6 × 23.2 M', load: '84.0 MN', el: '+25.4', coords: 'X −32.0 · Z +31.2',
        struct: 'RC VAULT · STEEL SHELF FINS', mats: 'BOARD-FORMED CONCRETE · GRAPHITE FINS',
        note: 'Eleven facade fins grid a heavy deposit box; a 12 m rotunda drum anchors its east end.' }
    ];

    /* ============ STRATA (Viewport 02) ============ */
    SPEC.strata = [
      { id: '01', name: 'PLINTH', datum: '±0.00 M', material: 'C40 REINFORCED CONCRETE', load: '214.0 MN', area: '1,296 M²',
        desc: 'Cast in-situ podium with a 7.4 m sunken excavation. Carries the 4 m survey grid and every vertical load to the ground plane.' },
      { id: '02', name: 'CORE', datum: 'EL +00.0 → +46.4 M', material: 'SHEAR WALLS · STEEL FRAMES', load: '148.0 MN', area: '6 CORES',
        desc: 'Vertical structure: the datum tower shaft, archive vault, bridge piers, hall body and the court colonnade.' },
      { id: '03', name: 'CANTILEVER', datum: 'EL +14.4 → +21.2 M', material: 'POST-TENSIONED SLABS', load: '12.4 MN', area: '4 PLATES',
        desc: 'Horizontal transfer: 14.4 m hall overhang, void bridge deck, court canopy, vault roof plate and skybridge.' },
      { id: '04', name: 'PAVILION', datum: 'EL +17.2 → +25.2 M', material: 'STEEL · LOW-IRON GLASS', load: '4.1 MN', area: '6 ROOFS',
        desc: 'Lightweight roofscape: heliostat array, crown frame, skylights, lantern and parapets.' },
      { id: '05', name: 'DATUM', datum: 'REF ±0.00 → +100.0 M', material: 'SURVEY GRID · 4.0 M MODULE', load: '—', area: '4 BENCHMARKS',
        desc: 'Reference plane: a 4 m survey grid, plot border, corner benchmarks and the tower beacon projected above the assembly.' }
    ];
  }
  buildSpec();

  /* ------------------------------------------------------------------------
     Orthographic projector (pure math, shared by engine + fallback)
     ---------------------------------------------------------------------- */
  function makeProjector(cfg) {
    // cfg: w,h,viewSize,fx,fy,tx,ty,tz,az,el (deg)
    var az = cfg.az * Math.PI / 180, el = cfg.el * Math.PI / 180;
    var dir = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
    // right R = normalize(cross(up, dir))
    var R = [dir[2], 0, -dir[0]];
    var rl = Math.hypot(R[0], R[2]) || 1; R = [R[0] / rl, 0, R[2] / rl];
    // up U = cross(dir, R)
    var U = [dir[1] * R[2] - dir[2] * R[1], dir[2] * R[0] - dir[0] * R[2], dir[0] * R[1] - dir[1] * R[0]];
    var halfH = cfg.viewSize, halfW = cfg.viewSize * (cfg.w / cfg.h);
    var dxr = (cfg.fx - 0.5) * 2 * halfW, dyr = (cfg.fy - 0.5) * 2 * halfH;
    var C = [cfg.tx - R[0] * dxr - U[0] * dyr, cfg.ty - R[1] * dxr - U[1] * dyr, cfg.tz - R[2] * dxr - U[2] * dyr];
    var pxPerUnit = cfg.h / (2 * halfH);
    return {
      dir: dir, R: R, U: U, C: C, halfW: halfW, halfH: halfH, w: cfg.w, h: cfg.h, pxPerUnit: pxPerUnit,
      project: function (x, y, z) {
        var px = x - C[0], py = y - C[1], pz = z - C[2];
        var rx = px * R[0] + py * R[1] + pz * R[2];
        var uy = px * U[0] + py * U[1] + pz * U[2];
        return { x: (0.5 + rx / (2 * halfW)) * cfg.w, y: (0.5 - uy / (2 * halfH)) * cfg.h };
      },
      // inverse: screen pixel -> world point on horizontal plane y = planeY
      unprojectPlane: function (sx, sy, planeY) {
        var rx = (sx / cfg.w - 0.5) * 2 * halfW, uy = (0.5 - sy / cfg.h) * 2 * halfH;
        var p = [C[0] + R[0] * rx + U[0] * uy, C[1] + R[1] * rx + U[1] * uy, C[2] + R[2] * rx + U[2] * uy];
        if (Math.abs(dir[1]) < 1e-6) return null;
        var t = (planeY - p[1]) / dir[1];
        return [p[0] + dir[0] * t, planeY, p[2] + dir[2] * t];
      }
    };
  }

  /* ------------------------------------------------------------------------
     Colour helpers for the 2D fallback renderer
     ---------------------------------------------------------------------- */
  var SOLID_HEX = {
    paper: '#F3F4F6', conc: '#D9DDE3', concMid: '#B6BDC8', graph: '#525866', ink: '#0C0E12',
    cobalt: '#0038FF', glass: '#1E48FF', mirror: '#F8F9FF', core: '#0038FF'
  };

  /* ------------------------------------------------------------------------
     AXON Engine (Three.js r128, OrthographicCamera, true isometric)
     ---------------------------------------------------------------------- */
  function AxonEngine(canvas) {
    this.canvas = canvas;
    this.ready = false;
    this.frames = 0;
    this.mode = 'solid';
    this.explode = 0;
    this.explodeTarget = 0;
    this.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.camTarget = { tx: 0, ty: 4.2, tz: 0, viewSize: 20.5, az: ISO_AZ, el: ISO_EL, fx: 0.58, fy: 0.5 };
    this.camCur = { tx: 0, ty: 4.2, tz: 0, viewSize: 20.5, az: ISO_AZ, el: ISO_EL, fx: 0.58, fy: 0.5 };
    this.camSpeed = 4.2;
    this.user = { az: 0, el: 0, zoom: 1, parX: 0, parY: 0 };
    this.highlight = null;
    this.focusOwner = null;
    this.totalVerts = 0; this.meshCount = 0;
    this._proj = null;
    this._t0 = performance.now();
    this._init();
  }

  AxonEngine.prototype._init = function () {
    var self = this;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-16, 16, 10, -10, 0.1, 400);

    // Lights — architectural model lighting: bright top, lit +z (left) face, shaded +x (right) face
    var hemi = new THREE.HemisphereLight(0xffffff, 0x5f6a7c, 0.66);
    this.scene.add(hemi);
    var key = new THREE.DirectionalLight(0xffffff, 0.92);
    key.position.set(-10, 17, 12);
    this.scene.add(key);
    var fill = new THREE.DirectionalLight(0xdfe8ff, 0.12);
    fill.position.set(12, 4, 6);
    this.scene.add(fill);

    // Materials
    var defs = {
      paper: { c: 0xF2F3F5 }, conc: { c: 0xD2D7DE }, concMid: { c: 0xACB4C0 },
      graph: { c: 0x4E5563 }, ink: { c: 0x0C0E12 }, cobalt: { c: 0x0038FF, e: 0x0b22aa },
      glass: { c: 0x0b3dff, e: 0x0a25c8, op: 0.92, tr: true }, mirror: { c: 0xF8F9FF, e: 0x6f7fb5 },
      core: { c: 0x0038FF, e: 0x2244ff }
    };
    this.mats = { solid: {}, xray: {} };
    Object.keys(defs).forEach(function (k) {
      var d = defs[k];
      var sm = new THREE.MeshLambertMaterial({ color: d.c });
      if (d.e != null) sm.emissive = new THREE.Color(d.e);
      if (d.tr) { sm.transparent = true; sm.opacity = d.op || 0.9; }
      self.mats.solid[k] = sm;
      var xm = new THREE.MeshBasicMaterial({ color: 0xF6F7F9, transparent: true, opacity: k === 'core' ? 0.95 : (k === 'glass' ? 0.22 : 0.07), depthWrite: false });
      if (k === 'core') { xm.opacity = 0.92; xm.depthWrite = true; }
      self.mats.xray[k] = xm;
    });
    this.hiddenMat = new THREE.MeshBasicMaterial({ visible: false });
    this.edges = {
      solid: new THREE.LineBasicMaterial({ color: 0x0C0E12, transparent: true, opacity: 0.5 }),
      wireBlue: new THREE.LineBasicMaterial({ color: 0x5f7dff, transparent: true, opacity: 0.82 }),
      wireWhite: new THREE.LineBasicMaterial({ color: 0xF6F7F9, transparent: true, opacity: 0.72 }),
      xray: new THREE.LineBasicMaterial({ color: 0xF6F7F9, transparent: true, opacity: 0.78 })
    };
    this.lineMats = {
      solidGrid: new THREE.LineBasicMaterial({ color: 0x0C0E12, transparent: true, opacity: 0.16 }),
      solidAccent: new THREE.LineBasicMaterial({ color: 0x0038FF, transparent: true, opacity: 0.5 }),
      wireGrid: new THREE.LineBasicMaterial({ color: 0x4f6dff, transparent: true, opacity: 0.45 }),
      wireAccent: new THREE.LineBasicMaterial({ color: 0xF6F7F9, transparent: true, opacity: 0.55 }),
      xrayGrid: new THREE.LineBasicMaterial({ color: 0xF6F7F9, transparent: true, opacity: 0.3 }),
      xrayAccent: new THREE.LineBasicMaterial({ color: 0x0C0E12, transparent: true, opacity: 0.65 })
    };

    // Layer groups (strata)
    this.layers = [];
    for (var i = 0; i < 5; i++) { var g = new THREE.Group(); g.name = 'layer-' + (i + 1); this.scene.add(g); this.layers.push(g); }

    // Build geometry
    var boxGeoCache = {};
    var getBoxGeo = function (w, h, d) {
      var k = w.toFixed(4) + '|' + h.toFixed(4) + '|' + d.toFixed(4);
      if (!boxGeoCache[k]) boxGeoCache[k] = new THREE.BoxGeometry(w, h, d);
      return boxGeoCache[k];
    };
    var edgeGeoCache = new Map();
    var getEdges = function (geo) {
      var e = edgeGeoCache.get(geo);
      if (!e) { e = new THREE.EdgesGeometry(geo, 28); edgeGeoCache.set(geo, e); }
      return e;
    };

    this.allMeshes = []; this.coreMeshes = []; this.coreBoxes = [];
    SPEC.boxes.forEach(function (b) {
      if (b.mat === 'core') return;
      var mesh;
      if (b.cyl) {
        var geo = new THREE.CylinderGeometry(b.r, b.r, b.h, 28, 1);
        mesh = new THREE.Mesh(geo, self.mats.solid[b.mat]);
        mesh.position.set(b.cx, b.cy, b.cz);
      } else if (b.rotated) {
        var g2 = new THREE.BoxGeometry(b.w, b.h, b.d);
        mesh = new THREE.Mesh(g2, self.mats.solid[b.mat]);
        mesh.position.set(b.cx, b.cy, b.cz);
        mesh.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
      } else {
        var w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0;
        mesh = new THREE.Mesh(getBoxGeo(w, h, d), self.mats.solid[b.mat]);
        mesh.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
      }
      mesh.userData.mat = b.mat;
      mesh.userData.layer = b.layer;
      mesh.userData.owner = b.owner;
      mesh.castShadow = false; mesh.receiveShadow = false;
      // Edges
      var eg = getEdges(mesh.geometry);
      var line = new THREE.LineSegments(eg, self.edges.solid);
      line.userData.isEdge = true;
      mesh.add(line);
      mesh.userData.line = line;
      self.layers[b.layer - 1].add(mesh);
      self.allMeshes.push(mesh);
      var pos = mesh.geometry.attributes.position;
      if (pos) self.totalVerts += pos.count;
      self.meshCount++;
      if (b.owner === 1 && b.layer === 5) self.beacon = mesh;
    });

    // Interior structural cores (X-RAY / WIRE only)
    var coreDefs = [
      [5.6, 10.4, 0.45, 3.5, 0.95, 4.45, 0], [8.1, 9.7, 1.5, 13.0, -8.2, -6.0, 1], [-2.15, -1.75, -1.56, 1.9, 1.65, 2.05, 2],
      [-10.7, -9.6, 0.4, 5.1, -7.5, -5.6, 3], [-5.3, -4.2, 0.4, 5.1, -7.5, -5.6, 3], [4.2, 8.8, 0.3, 2.3, 7.4, 8.8, 4], [-10.6, -5.4, 0.5, 4.4, 5.8, 9.8, 5]
    ];
    coreDefs.forEach(function (cd) {
      var b = { x0: cd[0], x1: cd[1], y0: cd[2], y1: cd[3], z0: cd[4], z1: cd[5] };
      var geo = new THREE.BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
      var mesh = new THREE.Mesh(geo, self.mats.xray.core);
      mesh.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
      mesh.userData.mat = 'core'; mesh.userData.owner = cd[6];
      var line = new THREE.LineSegments(getEdges(geo), self.edges.wireWhite);
      mesh.add(line); mesh.userData.line = line;
      mesh.visible = false;
      self.layers[1].add(mesh); // layer 2 (CORE)
      self.coreMeshes.push(mesh);
    });

    // Datum lines (layer 5)
    this.datumLines = [];
    var buckets = { grid: [], accent: [] };
    SPEC.lines.forEach(function (l) { buckets[l.tone].push(l.a, l.b); });
    ['grid', 'accent'].forEach(function (tone) {
      var arr = [];
      buckets[tone].forEach(function (p) { arr.push(p[0], p[1], p[2]); });
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      var mat = tone === 'accent' ? self.lineMats.solidAccent : self.lineMats.solidGrid;
      var ls = new THREE.LineSegments(geo, mat);
      ls.userData.tone = tone;
      self.layers[4].add(ls);
      self.datumLines.push(ls);
    });

    // Highlight halos (cobalt survey box per monolith)
    this.haloMats = {
      solid: new THREE.LineBasicMaterial({ color: 0x0038FF, transparent: true, opacity: 1 }),
      wire: new THREE.LineBasicMaterial({ color: 0xF6F7F9, transparent: true, opacity: 0.95 }),
      xray: new THREE.LineBasicMaterial({ color: 0x0C0E12, transparent: true, opacity: 0.9 })
    };
    this.halos = SPEC.monoliths.map(function (m) {
      var bb = m.bbox, pad = 0.28;
      var w = bb[1] - bb[0] + pad * 2, h = bb[3] - bb[2] + pad * 2, d = bb[5] - bb[4] + pad * 2;
      var geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
      var grp = new THREE.Group();
      var halo = new THREE.LineSegments(geo, self.haloMats.solid);
      grp.add(halo);
      // Survey pole from roof centre
      var poleGeo = new THREE.BufferGeometry();
      poleGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1.8, 0], 3));
      var pole = new THREE.Line(poleGeo, self.haloMats.solid);
      pole.position.set(m.anchor[0] - (bb[0] + bb[1]) / 2, (bb[3] - bb[2]) / 2 + pad, m.anchor[2] - (bb[4] + bb[5]) / 2);
      halo.add(pole);
      grp.position.set((bb[0] + bb[1]) / 2, (bb[2] + bb[3]) / 2, (bb[4] + bb[5]) / 2);
      grp.visible = false;
      self.scene.add(grp);
      return grp;
    });

    this.resize(this.w, this.h, true);
    this.setMode('solid');
    this.ready = true;
    // First synchronous render so page never shows an empty canvas
    this._applyCamera();
    this.renderer.render(this.scene, this.camera);
    this.frames++;
  };

  AxonEngine.prototype.resize = function (w, h, immediate) {
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (immediate) { /* projection rebuilt every frame */ }
  };

  AxonEngine.prototype.setCameraTarget = function (cfg, speed) {
    var t = this.camTarget;
    for (var k in cfg) if (cfg.hasOwnProperty(k) && cfg[k] != null) t[k] = cfg[k];
    if (speed) this.camSpeed = speed;
  };

  AxonEngine.prototype.snapCamera = function (cfg) {
    this.setCameraTarget(cfg);
    for (var k in this.camTarget) this.camCur[k] = this.camTarget[k];
  };

  AxonEngine.prototype.setExplode = function (v, immediate) {
    this.explodeTarget = Math.max(0, Math.min(1, v));
    if (immediate) this.explode = this.explodeTarget;
  };

  AxonEngine.prototype.setHighlight = function (owner) { this.highlight = owner; };
  AxonEngine.prototype.setFocusOwner = function (owner) { this.focusOwner = owner; };

  AxonEngine.prototype.setMode = function (mode) {
    this.mode = mode;
    var self = this;
    var wire = mode === 'wire', xray = mode === 'xray';
    this.allMeshes.forEach(function (m) {
      var k = m.userData.mat;
      if (wire) m.material = self.hiddenMat;
      else if (xray) m.material = self.mats.xray[k];
      else m.material = self.mats.solid[k];
      var line = m.userData.line;
      if (wire) line.material = (k === 'paper' || k === 'conc' || k === 'concMid') ? self.edges.wireBlue : self.edges.wireWhite;
      else if (xray) line.material = self.edges.xray;
      else line.material = self.edges.solid;
      line.visible = true;
    });
    this.coreMeshes.forEach(function (m) {
      m.visible = wire || xray;
      if (m.material !== self.mats.xray.core) m.material = self.mats.xray.core;
      m.userData.line.material = wire ? self.edges.wireWhite : self.edges.xray;
      if (wire) m.material = self.hiddenMat; else m.material = self.mats.xray.core;
    });
    this.datumLines.forEach(function (ls) {
      var accent = ls.userData.tone === 'accent';
      if (wire) ls.material = accent ? self.lineMats.wireAccent : self.lineMats.wireGrid;
      else if (xray) ls.material = accent ? self.lineMats.xrayAccent : self.lineMats.xrayGrid;
      else ls.material = accent ? self.lineMats.solidAccent : self.lineMats.solidGrid;
    });
    // halos
    var hm = wire ? this.haloMats.wire : (xray ? this.haloMats.xray : this.haloMats.solid);
    this.halos.forEach(function (g) { g.traverse(function (o) { if (o.material && (o.isLine || o.isLineSegments)) o.material = hm; }); });
  };

  AxonEngine.prototype._applyCamera = function () {
    var c = this.camCur, u = this.user;
    var az = c.az + u.az + u.parX, el = Math.max(18, Math.min(62, c.el + u.el + u.parY));
    var viewSize = c.viewSize * u.zoom;
    var proj = makeProjector({ w: this.w, h: this.h, viewSize: viewSize, fx: c.fx, fy: c.fy, tx: c.tx, ty: c.ty, tz: c.tz, az: az, el: el });
    this._proj = proj;
    this._az = az; this._el = el; this._viewSize = viewSize;
    var cam = this.camera;
    cam.left = -proj.halfW; cam.right = proj.halfW; cam.top = proj.halfH; cam.bottom = -proj.halfH;
    cam.updateProjectionMatrix();
    cam.up.set(0, 1, 0);
    var D = 120;
    cam.position.set(proj.C[0] + proj.dir[0] * D, proj.C[1] + proj.dir[1] * D, proj.C[2] + proj.dir[2] * D);
    cam.lookAt(proj.C[0], proj.C[1], proj.C[2]);
    cam.updateMatrixWorld();
  };

  AxonEngine.prototype.tick = function (dt) {
    if (!this.ready) return;
    dt = Math.min(dt || 0.016, 0.05);
    var kc = 1 - Math.exp(-this.camSpeed * dt);
    var cc = this.camCur, ct = this.camTarget;
    for (var key in ct) cc[key] += (ct[key] - cc[key]) * kc;
    // explode damping
    var ke = 1 - Math.exp(-5.2 * dt);
    this.explode += (this.explodeTarget - this.explode) * ke;
    if (Math.abs(this.explodeTarget - this.explode) < 0.0005) this.explode = this.explodeTarget;
    var e = this.explode;
    for (var i = 0; i < 5; i++) this.layers[i].position.y = i * LAYER_GAP * e;
    // user offsets damping toward 0 for parallax (handled by app), az/el/zoom persist
    // halos
    var h = this.highlight != null ? this.highlight : this.focusOwner;
    for (var j = 0; j < this.halos.length; j++) this.halos[j].visible = (j === h);
    // beacon pulse (disabled for reduced motion)
    if (this.beacon) {
      var t = (performance.now() - this._t0) / 1000;
      var s = this.reducedMotion ? 1 : 0.85 + 0.25 * (0.5 + 0.5 * Math.sin(t * 2.2));
      this.beacon.scale.set(s, 1, s);
    }
    this._applyCamera();
    this.renderer.render(this.scene, this.camera);
    this.frames++;
  };

  AxonEngine.prototype.project = function (x, y, z) { return this._proj.project(x, y, z); };
  AxonEngine.prototype.unprojectPlane = function (sx, sy, py) { return this._proj.unprojectPlane(sx, sy, py); };
  AxonEngine.prototype.info = function () {
    return { az: this._az, el: this._el, viewSize: this._viewSize, pxPerUnit: this._proj.pxPerUnit, explode: this.explode,
      mode: this.mode, meshes: this.meshCount, verts: this.totalVerts, frames: this.frames };
  };

  /* ------------------------------------------------------------------------
     Static SVG fallback renderer (same SPEC, pure 2D isometric)
     ---------------------------------------------------------------------- */
  function shade(hex, f) {
    var c = hex.replace('#', '');
    var r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16);
    r = Math.max(0, Math.min(255, Math.round(r * f))); g = Math.max(0, Math.min(255, Math.round(g * f))); b = Math.max(0, Math.min(255, Math.round(b * f)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function buildFallbackSVG(proj, opts) {
    opts = opts || {};
    var T = function (x, y, z) { var p = proj.project(x, y, z); return p.x.toFixed(1) + ',' + p.y.toFixed(1); };
    var out = [];
    var stroke = opts.stroke || '#0C0E12';
    var poly = function (pts, fill, op) {
      return '<polygon points="' + pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') + '" fill="' + fill + '" fill-opacity="' + op + '" stroke="' + stroke + '" stroke-opacity="0.42" stroke-width="0.7"/>';
    };
    var drawBox = function (b) {
      var fill = SOLID_HEX[b.mat] || '#D9DDE3';
      if (b.cyl) {
        var top = b.cy + b.h / 2, bot = b.cy - b.h / 2, n = 16, topPts = [], side = [];
        for (var i = 0; i < n; i++) {
          var a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
          var p0 = proj.project(b.cx + Math.cos(a0) * b.r, top, b.cz + Math.sin(a0) * b.r);
          var p1 = proj.project(b.cx + Math.cos(a1) * b.r, top, b.cz + Math.sin(a1) * b.r);
          var q0 = proj.project(b.cx + Math.cos(a0) * b.r, bot, b.cz + Math.sin(a0) * b.r);
          var q1 = proj.project(b.cx + Math.cos(a1) * b.r, bot, b.cz + Math.sin(a1) * b.r);
          var mid = (a0 + a1) / 2;
          if (Math.sin(mid) + Math.cos(mid) > -0.1) {
            var f = 0.86 + 0.14 * Math.cos(mid - Math.PI / 4);
            side.push(poly([p0, p1, q1, q0], shade(fill, f), 1));
          }
          topPts.push(p0);
        }
        out.push(side.join(''));
        out.push(poly(topPts, shade(fill, 1.05), 1));
        return;
      }
      var x0 = b.rotated ? b.cx - b.w / 2 : b.x0, x1 = b.rotated ? b.cx + b.w / 2 : b.x1;
      var y0 = b.rotated ? b.cy - b.h / 2 : b.y0, y1 = b.rotated ? b.cy + b.h / 2 : b.y1;
      var z0 = b.rotated ? b.cz - b.d / 2 : b.z0, z1 = b.rotated ? b.cz + b.d / 2 : b.z1;
      var op = b.mat === 'glass' ? 0.88 : 1;
      out.push(poly([proj.project(x0, y1, z0), proj.project(x1, y1, z0), proj.project(x1, y1, z1), proj.project(x0, y1, z1)], shade(fill, 1.06), op));
      out.push(poly([proj.project(x0, y0, z1), proj.project(x1, y0, z1), proj.project(x1, y1, z1), proj.project(x0, y1, z1)], shade(fill, 0.95), op));
      out.push(poly([proj.project(x1, y0, z0), proj.project(x1, y0, z1), proj.project(x1, y1, z1), proj.project(x1, y1, z0)], shade(fill, 0.8), op));
    };
    var meta = SPEC.boxes.filter(function (b) { return b.mat !== 'core'; }).map(function (b) {
      var cx, cy, cz;
      if (b.cyl || b.rotated) { cx = b.cx; cy = b.cy; cz = b.cz; }
      else { cx = (b.x0 + b.x1) / 2; cy = (b.y0 + b.y1) / 2; cz = (b.z0 + b.z1) / 2; }
      return { b: b, cy: cy, key: cx + cz };
    });
    var cmp = function (A, B2) { if (Math.abs(A.key - B2.key) > 0.02) return A.key - B2.key; return A.cy - B2.cy; };
    // 1) ground slabs (layer-1 solids whose top is the podium plane)
    var slabs = meta.filter(function (it) { var b = it.b; return !b.rotated && !b.cyl && b.layer === 1 && b.y1 <= 0.001; }).sort(cmp);
    slabs.forEach(function (it) { drawBox(it.b); });
    // 2) datum grid lines on the podium plane
    SPEC.lines.forEach(function (l) {
      var a = proj.project(l.a[0], l.a[1], l.a[2]), b = proj.project(l.b[0], l.b[1], l.b[2]);
      var accent = l.tone === 'accent';
      out.push('<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="' + (accent ? '#0038FF' : '#0C0E12') + '" stroke-opacity="' + (accent ? 0.5 : 0.16) + '" stroke-width="1"/>');
    });
    // 3) everything above the podium, back-to-front
    var rest = meta.filter(function (it) { return slabs.indexOf(it) === -1; }).sort(cmp);
    rest.forEach(function (it) { drawBox(it.b); });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + proj.w + ' ' + proj.h + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="AXON isometric architecture — static vector projection">' + out.join('') + '</svg>';
  }

  window.AXON = {
    M_PER_UNIT: M_PER_UNIT, LAYER_GAP: LAYER_GAP, ISO_EL: ISO_EL, ISO_AZ: ISO_AZ,
    SPEC: SPEC, AxonEngine: AxonEngine, makeProjector: makeProjector, buildFallbackSVG: buildFallbackSVG, shade: shade, SOLID_HEX: SOLID_HEX
  };
})();
