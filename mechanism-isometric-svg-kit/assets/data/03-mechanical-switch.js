/* MECHANISM — PLATE 03 · Mechanical Switch & PCB Assembly
   3D geometry in millimetres · z = actuation axis · CCW polygons */
(function () {
  var G = Mech.G;
  var tag = Mech.tag;

  /* PCB traces (z = top of FR4) */
  var traces = [
    [[-4, -3.4, 1.72], [-9, -3.4, 1.72], [-12, -6.4, 1.72], [-12, -14, 1.72]],
    [[4, -3.4, 1.72], [9, -3.4, 1.72], [12, -6.4, 1.72], [12, -14, 1.72]],
    [[-4, 3.4, 1.72], [-8, 3.4, 1.72], [-10, 5.4, 1.72], [-10, 14, 1.72]],
    [[4, 3.4, 1.72], [8, 3.4, 1.72], [10, 5.4, 1.72], [10, 14, 1.72]],
    [[8, -9, 1.72], [14, -9, 1.72], [18, -13, 1.72], [18, -16, 1.72]],
    [[-4, -3.4, 1.72], [-8, -6.4, 1.72], [-16, -6.4, 1.72], [-18, -4.4, 1.72]]
  ].map(function (pts) { return { pts: pts, width: 1.25, role: 'copper' }; });

  var pcb = G.merge(
    G.box(-23, -17, 0, 23, 17, 1.6),
    tag(G.box(-4.6, -2.0, 1.6, -2.2, 2.0, 1.78), 'gold'),
    tag(G.box(2.2, -2.0, 1.6, 4.6, 2.0, 1.78), 'gold'),
    tag(G.box(-4.6, -10.4, 1.6, -2.2, -6.4, 1.78), 'gold'),
    tag(G.box(2.2, -10.4, 1.6, 4.6, -6.4, 1.78), 'gold')
  );

  /* contact leaf wedges */
  var leafA = G.loft(G.rect(-5.6, -2.6, -1.4, -1.2), 10.4, G.rect(-4.8, -1.8, -0.8, -0.4), 12.3);
  var leafB = G.loft(G.rect(-5.6, 1.2, -1.4, 2.6), 10.4, G.rect(-4.8, 0.4, -0.8, 1.8), 12.3);

  /* spring */
  var springLines = [
    { pts: G.helix(0, 0, 3.2, 10.0, 22.0, 7, 20, 0.4), width: 1.7, role: 'metal' },
    { pts: G.ringPath2D(0, 0, 3.2, 26, 10.0), width: 1.5, role: 'metal' },
    { pts: G.ringPath2D(0, 0, 3.2, 26, 22.0), width: 1.5, role: 'metal' }
  ];

  var topHousing = G.merge(
    G.frameBox(0, 0, 15.6, 15.6, 8.8, 8.8, 21.5, 27.5),
    G.box(-8.8, -7.2, 20.2, -6.8, 7.2, 23.4),
    G.box(6.8, -7.2, 20.2, 8.8, 7.2, 23.4),
    G.frameBox(0, 0, 8.8, 8.8, 6.4, 6.4, 27.5, 28.2)
  );

  var stemFaces = G.merge(
    G.extrude(G.crossPoly(2.05, 5.6), 22, 33),
    G.loft(G.crossPoly(2.05, 5.6), 33, G.crossPoly(1.55, 4.3), 35.6),
    G.extrude(G.circle(3.1, 20, 0, 0), 22, 24)
  );

  Mech.register({
    id: '03', slug: '03-mechanical-switch', no: '03', sheet: 'SW-MX84', rev: 'A', theme: 'obsidian',
    title: 'Mechanical Switch Assembly',
    subtitle: 'Tactile MX-style switch · 1.6 mm FR4 · hot-swap socket',
    desc: 'A single keyswitch peeled into eight parts: four-layer hot-swap PCB with ENIG pads and copper traces, 5-pin gold socket with SMD diode, nylon bottom housing, phosphor-bronze contact leaf, SUS304 coil spring, clear polycarbonate top housing, POM cross stem and an SA-profile 1U keycap.',
    scaleLabel: '2:1', projLabel: 'ISOMETRIC 30° · 1U SWITCH', projShort: 'ISO 30°',
    travel: 46,
    grid: { step: 5, n: 5, z: -8 },
    axis: { z0: -8, z1: 100 },
    dims: { totalH: 96.0, diam: '□ 18.2 mm · 1U KEYCAP', datum: 'pcb', top: 'keycap' },
    parts: [
      {
        id: 'pcb', code: 'SW-01', name: 'HOT-SWAP PCB', lname: 'HOT-SWAP PCB', side: 'L',
        sub: 'FR4 1.6 mm · ENIG', material: 'FR4 glass-epoxy · 1 oz copper', tolerance: '±0.05 mm', mass: '14 g',
        note: 'Four-layer 1.6 mm board with electroless nickel immersion gold pads. Six copper traces route the switch matrix to the controller.',
        role: 'pcb', explode: [0, 0, -6], anchor: [-20, 12, 1.6], lines: traces, faces: pcb
      },
      {
        id: 'socket', code: 'SW-02', name: 'HOT-SWAP SOCKET', lname: 'SOCKET', side: 'L',
        sub: '5-PIN · GOLD · DIODE', material: 'PA9T · phosphor bronze · gold', tolerance: '±0.03 mm', mass: '0.9 g',
        note: 'Surface-mount Kailh-style hot-swap socket with two gold-plated spring contacts and an integrated 1N4148 SMD diode.',
        role: 'metal', explode: [0, 0, 1], anchor: [-5, 0, 3.2],
        faces: G.merge(
          G.box(-4.6, -2.2, 1.6, -2.2, 2.2, 3.4),
          G.box(2.2, -2.2, 1.6, 4.6, 2.2, 3.4),
          G.box(-2.2, -2.2, 1.6, 2.2, 2.2, 2.5),
          tag(G.box(-4.2, -1.2, 3.4, -2.6, 1.2, 3.56), 'gold'),
          tag(G.box(2.6, -1.2, 3.4, 4.2, 1.2, 3.56), 'gold'),
          tag(G.box(6.4, -10.6, 1.6, 9.6, -7.4, 3.0), 'dark')
        )
      },
      {
        id: 'bottom', code: 'SW-03', name: 'BOTTOM HOUSING', lname: 'BOTTOM HOUSING', side: 'L',
        sub: 'PA66 NYLON · PCB MOUNT', material: 'PA66 polyamide', tolerance: '±0.05 mm', mass: '1.4 g',
        note: 'Glass-filled nylon base with a centre floor and two locating pegs that clip into the PCB. The central cavity seats the spring and leaf.',
        role: 'dark', explode: [0, 0, 8], anchor: [-8.2, 7.8, 6.6],
        faces: G.merge(
          G.frameBox(0, 0, 15.6, 15.6, 9.4, 9.4, 4, 10),
          G.box(-4.6, -4.6, 4, 4.6, 4.6, 4.8),
          G.extrude(G.circle(1.1, 12, -5.6, -8.4), 2.6, 4),
          G.extrude(G.circle(1.1, 12, 5.6, -8.4), 2.6, 4)
        )
      },
      {
        id: 'leaf', code: 'SW-04', name: 'CONTACT LEAF', lname: 'CONTACT LEAF', side: 'L',
        sub: 'PHOSPHOR BRONZE · 24K', material: 'Phosphor bronze · 24K gold plate', tolerance: '±0.01 mm', mass: '0.3 g',
        note: 'Two spring leaves meet at 1.9 mm travel to close the circuit with a crisp tactile bump and an audible click.',
        role: 'gold', explode: [0, 0, 14], anchor: [-5.4, 1.6, 11.8],
        faces: G.merge(leafA, leafB)
      },
      {
        id: 'spring', code: 'SW-05', name: 'COIL SPRING', lname: 'COIL SPRING', side: 'R',
        sub: 'SUS304 · 58 gf', material: 'Stainless steel SUS304', tolerance: '±0.02 mm', mass: '0.2 g',
        note: 'Seven-turn polished steel spring rated at 58 gf bottom-out. It returns the stem after each keystroke.',
        role: 'metal', explode: [0, 0, 20], anchor: [3.2, 0, 16], faces: [], lines: springLines
      },
      {
        id: 'top', code: 'SW-06', name: 'TOP HOUSING', lname: 'TOP HOUSING', side: 'R',
        sub: 'POLYCARBONATE · CLEAR', material: 'Polycarbonate', tolerance: '±0.05 mm', mass: '1.0 g',
        note: 'Clear polycarbonate upper shell that clips onto the bottom housing and guides the cross stem through a square bore.',
        role: 'light', opacity: 0.9, explode: [0, 0, 28], anchor: [8.2, 4, 24.5],
        faces: topHousing
      },
      {
        id: 'stem', code: 'SW-07', name: 'STEM', lname: 'STEM', side: 'R',
        sub: 'POM · MX 4.1 mm CROSS', material: 'POM acetal', tolerance: '±0.02 mm', mass: '0.4 g',
        note: 'Acetal stem with a tapered 4.1 mm MX cross mount, a circular collar and a twin-cam actuator that presses the leaf.',
        role: 'accent', explode: [0, 0, 36], anchor: [4.2, 0, 30],
        faces: stemFaces
      },
      {
        id: 'keycap', code: 'SW-08', name: 'KEYCAP — 1U SA', lname: 'KEYCAP 1U', side: 'R',
        sub: 'PBT DYE-SUB · 1.5 mm', material: 'PBT thermoplastic', tolerance: '±0.10 mm', mass: '3.1 g',
        note: 'Spherical SA-profile keycap, 18.2 mm base tapering to 12.8 mm, in thick 1.5 mm PBT with a dye-sublimated legend.',
        role: 'base', explode: [0, 0, 46], anchor: [6.4, -7.4, 40],
        faces: G.merge(
          G.loft(G.rectC(0, 0, 18.2, 18.2), 36, G.rectC(0, 0, 12.8, 12.8), 44),
          tag(G.box(-5.6, -5.6, 44, 5.6, 5.6, 44.12), 'light')
        )
      }
    ]
  });
})();
