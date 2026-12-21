/* MECHANISM — PLATE 05 · AI / GPU Compute Server Blade Stack
   3D geometry in millimetres · z = package stack axis · CCW polygons */
(function () {
  var G = Mech.G;
  var tag = Mech.tag;

  /* VRM inductors + capacitors */
  var vrm = [];
  for (var i = 0; i < 6; i++) {
    vrm = vrm.concat(tag(G.box(-128, -58 + i * 19, 2.6, -112, -42 + i * 19, 12), 'dark'));
  }
  for (var c = 0; c < 4; c++) {
    vrm = vrm.concat(tag(G.extrude(G.circle(2.6, 14, -102, -50 + c * 20), 2.6, 9), 'metal'));
  }

  /* retention frame + posts + load lever */
  var posts = [];
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) {
    posts = posts.concat(G.box(s[0] * 50 - 4.5, s[1] * 50 - 4.5, 2.6, s[0] * 50 + 4.5, s[1] * 50 + 4.5, 19));
  });
  var leverLine = [{ pts: [[54, 28, 13], [66, 28, 13], [72, 34, 13], [72, 46, 13]], width: 2.2, role: 'accent' }];

  /* HBM stacks — 6 stacks × 4 DRAM layers */
  var hbm = [];
  [[-20, -14], [-20, 0], [-20, 14], [20, -14], [20, 0], [20, 14]].forEach(function (p) {
    for (var k = 0; k < 4; k++) {
      var z0 = 15.8 + k * 1.08, z1 = z0 + 0.96;
      hbm = hbm.concat(tag(G.box(p[0] - 4.4, p[1] - 4.4, z0, p[0] + 4.4, p[1] + 4.4, z1), k === 3 ? 'metal' : 'silicon'));
    }
  });

  /* heat sink base + 26 skived fins */
  var sink = [].concat(G.box(-36, -36, 28, 36, 36, 31));
  for (var fi = 0; fi < 26; fi++) {
    var x0 = -35.6 + fi * 2.72;
    sink = sink.concat(G.box(x0, -33, 31, x0 + 1.5, 33, 56));
  }

  /* PCB traces */
  var traces = [
    [[-60, 44, 2.68], [-20, 44, 2.68], [-8, 56, 2.68], [60, 56, 2.68], [80, 36, 2.68]],
    [[-60, -44, 2.68], [-20, -44, 2.68], [-8, -56, 2.68], [60, -56, 2.68], [80, -36, 2.68]],
    [[60, 30, 2.68], [110, 30, 2.68], [120, 20, 2.68], [120, -20, 2.68], [110, -30, 2.68], [60, -30, 2.68]],
    [[-70, 20, 2.68], [-90, 20, 2.68], [-90, -20, 2.68], [-70, -20, 2.68]]
  ].map(function (pts) { return { pts: pts, width: 1.3, role: 'copper' }; });

  Mech.register({
    id: '05', slug: '05-server-blade', no: '05', sheet: 'SK-GB200', rev: 'A', theme: 'blueprint',
    title: 'AI Server Blade Stack',
    subtitle: 'OCP 3.0 · 8× GPU · 600 W TDP · direct liquid',
    desc: 'An AI compute blade exploded through eleven layers of packaging: OCP 3.0 PCB with gold edge fingers and copper traces, QSFP-DD I/O cages, six-phase VRM, load-lever retention frame, BGA substrate, 2.5D silicon interposer, GPU compute die ringed by six HBM3E stacks, vapour chamber, 26-fin skived heatsink and a direct-liquid cold plate.',
    scaleLabel: '1:2', projLabel: 'ISOMETRIC 30° · OCP 3.0 BLADE', projShort: 'ISO 30°',
    travel: 70,
    grid: { step: 50, n: 4, z: -12 },
    axis: { z0: -8, z1: 152 },
    dims: { totalH: 157.0, diam: '300 × 150 mm · OCP 3.0', datum: 'pcb', top: 'coldplate' },
    parts: [
      {
        id: 'pcb', code: 'SK-01', name: 'OCP BLADE PCB', lname: 'BLADE PCB', side: 'L',
        sub: '300 × 150 mm · 12L', material: 'FR4 high-Tg · 2 oz copper', tolerance: '±0.10 mm', mass: '0.42 kg',
        note: 'Twelve-layer blade mainboard with gold-finger edge connectors and 800G-capable differential pairs routed to the socket.',
        role: 'pcb', explode: [0, 0, -10], anchor: [-140, 56, 1.6], lines: traces,
        faces: G.merge(
          G.box(-150, -75, 0, 150, 75, 2.6),
          tag(G.box(128, -58, 2.6, 149.6, -42, 3.05), 'gold'),
          tag(G.box(128, 42, 2.6, 149.6, 58, 3.05), 'gold')
        )
      },
      {
        id: 'ioshield', code: 'SK-02', name: 'I/O SHIELD & CAGES', lname: 'I/O SHIELD', side: 'L',
        sub: '2 × QSFP-DD 800G', material: 'Stainless steel · nickel', tolerance: '±0.15 mm', mass: '0.31 kg',
        note: 'Stainless front shield with two QSFP-DD 800G cages and an RJ45 management port. Spring fingers ground the blade to the rack.',
        role: 'metal', explode: [0, 0, 4], anchor: [-154, 20, 62],
        faces: G.merge(
          G.box(-156, -36, 0, -152, 36, 80),
          tag(G.box(-162, -26, 50, -156, -2, 64), 'dark'),
          tag(G.box(-162, 8, 50, -156, 26, 64), 'dark'),
          tag(G.box(-160, -10, 14, -156, 4, 28), 'dark')
        )
      },
      {
        id: 'vrm', code: 'SK-03', name: 'VRM POWER STAGE', lname: 'VRM STAGE', side: 'L',
        sub: '6-PHASE · 110 A', material: 'Ferrite · copper · polymer caps', tolerance: '±0.05 mm', mass: '0.18 kg',
        note: 'Six-phase voltage regulator: six 110 A power stages with ferrite inductors and solid polymer capacitors step 48 V down to 0.8 V.',
        role: 'dark', explode: [0, 0, 3], anchor: [-120, 0, 8],
        faces: vrm
      },
      {
        id: 'retention', code: 'SK-04', name: 'SOCKET RETENTION FRAME', lname: 'RETENTION FRAME', side: 'R',
        sub: 'ILS LEVER · 700 W', material: 'Zinc-plated steel', tolerance: '±0.05 mm', mass: '0.24 kg',
        note: 'Independent loading mechanism frame with four posts and a vermilion load lever that applies 700 W of seating pressure to the package.',
        role: 'metal', explode: [0, 0, 9], anchor: [54, -30, 10], lines: leverLine,
        faces: G.merge(G.frameBox(0, 0, 108, 108, 84, 84, 2.6, 8), posts)
      },
      {
        id: 'substrate', code: 'SK-05', name: 'BGA PACKAGE SUBSTRATE', lname: 'SUBSTRATE', side: 'R',
        sub: '70 × 70 mm · BGA', material: 'ABF build-up · copper', tolerance: '±0.05 mm', mass: '46 g',
        note: 'Twelve-two-twelve ABF build-up substrate that fans 6,000+ micro-bumps out to a 1.0 mm BGA ball grid.',
        role: 'pcb', explode: [0, 0, 16], anchor: [30, -34, 13.5],
        faces: G.merge(
          G.box(-34, -34, 12, 34, 34, 14.4),
          tag(G.box(-30, -30, 14.4, -26, -26, 14.6), 'gold'),
          tag(G.box(26, 26, 14.4, 30, 30, 14.6), 'gold')
        )
      },
      {
        id: 'interposer', code: 'SK-06', name: '2.5D SILICON INTERPOSER', lname: 'INTERPOSER', side: 'R',
        sub: '2.5D Si · 6 HBM PHY', material: 'Czochralski silicon', tolerance: '±0.01 mm', mass: '18 g',
        note: 'A 50 mm monolithic interposer with thousands of through-silicon vias. It wires the GPU die to six HBM stacks at 1.2 TB/s.',
        role: 'silicon', explode: [0, 0, 23], anchor: [25, -24, 15.2],
        faces: G.merge(
          G.box(-25, -25, 14.6, 25, 25, 15.8),
          tag(G.box(-25, -25, 15.8, -21, -21, 15.92), 'accent')
        )
      },
      {
        id: 'die', code: 'SK-07', name: 'GPU COMPUTE DIE', lname: 'GPU DIE', side: 'R',
        sub: '22 × 20 mm · 96 SM', material: 'Monolithic silicon · CoWoS', tolerance: '±0.01 mm', mass: '6.2 g',
        note: 'The compute die: 96 streaming multiprocessors on a 5 nm-class node, mounted flip-chip on the interposer with a thermal interface above.',
        role: 'accent', explode: [0, 0, 31], anchor: [12, -10, 17.0],
        faces: G.box(-14, -10, 16.0, 14, 10, 17.8)
      },
      {
        id: 'hbm', code: 'SK-08', name: 'HBM3E STACKS × 6', lname: 'HBM3E × 6', side: 'L',
        sub: '36 GB · 8-HI · 1.2 TB/s', material: 'DRAM dies · TSV · mould', tolerance: '±0.01 mm', mass: '24 g',
        note: 'Six high-bandwidth memory cubes, each an eight-die stack linked by TSVs. Together they add 36 GB of memory beside the die.',
        role: 'silicon', explode: [0, 0, 39], anchor: [-20, 14, 18],
        faces: hbm
      },
      {
        id: 'vapor', code: 'SK-09', name: 'VAPOR CHAMBER', lname: 'VAPOR CHAMBER', side: 'R',
        sub: '72 × 72 mm · 600 W', material: 'Copper · sintered wick', tolerance: '±0.08 mm', mass: '0.19 kg',
        note: 'Lapped copper vapour chamber. A sintered wick returns condensate while vapour spreads the 600 W hotspot across the full plate.',
        role: 'copper', explode: [0, 0, 48], anchor: [36, 16, 24],
        faces: G.merge(
          G.box(-36, -36, 22, 36, 36, 26.6),
          tag(G.box(-33, -33, 26.6, 33, 33, 27.2), 'metal')
        )
      },
      {
        id: 'heatsink', code: 'SK-10', name: 'FIN STACK — 26 FINS', lname: 'FIN STACK', side: 'L',
        sub: '26 FINS · 0.15 °C/W', material: 'Skived copper fins', tolerance: '±0.05 mm', mass: '0.64 kg',
        note: 'Twenty-six skived copper fins, 1.5 mm pitch, bonded to a 3 mm base. Rated 0.15 °C/W in a 40 °C rack airflow.',
        role: 'metal', explode: [0, 0, 58], anchor: [-30, 30, 44],
        faces: sink
      },
      {
        id: 'coldplate', code: 'SK-11', name: 'DIRECT LIQUID COLD PLATE', lname: 'COLD PLATE', side: 'R',
        sub: '2 × G1/4 · 60 °C IN', material: 'Nickel-plated copper', tolerance: '±0.05 mm', mass: '0.58 kg',
        note: 'Nickel-plated cold plate with two G1/4 quick-disconnect ports and a vermilion inlet collar. Coolant enters at up to 60 °C.',
        role: 'metal', explode: [0, 0, 70], anchor: [38, 18, 66],
        faces: G.merge(
          G.box(-40, -40, 62, 40, 40, 68),
          G.extrude(G.circle(5, 20, 27, 0), 68, 77),
          G.extrude(G.circle(5, 20, -27, 0), 68, 77),
          tag(G.annulus(0, 0, 31, 29, 68, 69, 48), 'accent')
        )
      }
    ]
  });
})();
