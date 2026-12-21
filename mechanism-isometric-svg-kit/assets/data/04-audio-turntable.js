/* MECHANISM — PLATE 04 · Direct-Drive Turntable Drive Unit
   3D geometry in millimetres · z = platter axis · CCW polygons */
(function () {
  var G = Mech.G;
  var tag = Mech.tag;

  /* stator coils — 12 pole pieces around r = 49 */
  var coils = [];
  for (var k = 0; k < 12; k++) {
    var a = (k / 12) * Math.PI * 2 + 0.13;
    coils = coils.concat(tag(G.extrude(G.rotRect(Math.cos(a) * 49, Math.sin(a) * 49, 15, 9.2, a), 16, 28), 'copper'));
  }

  /* tonearm geometry */
  var P = [150, -95, 70];                       // gimbal pivot (arm axis)
  var H = [-62, 42, 70];                        // headshell end
  var armAng = Math.atan2(H[1] - P[1], H[0] - P[0]);

  Mech.register({
    id: '04', slug: '04-audio-turntable', no: '04', sheet: 'DD-300', rev: 'A', theme: 'vellum',
    title: 'Direct-Drive Turntable',
    subtitle: 'Direct drive · Ø 300 mm platter · 33.3 / 45 rpm',
    desc: 'A direct-drive turntable stripped to its drive core: die-cast deck with speed trim encoders, 12-coil cog-free stator, 16-pole neodymium rotor and spindle, 300 mm machined aluminium platter, felt mat, gimbal bearing base, carbon tone-arm, dial counterweight and moving-coil headshell.',
    scaleLabel: '1:4', projLabel: 'ISOMETRIC 30° · Ø 300 MM', projShort: 'ISO 30°',
    travel: 152,
    grid: { step: 50, n: 4, z: -12 },
    axis: { z0: -12, z1: 200 },
    dims: { totalH: 234.0, diam: 'Ø 300.0 mm · 12 INCH', datum: 'chassis', top: 'headshell' },
    parts: [
      {
        id: 'chassis', code: 'TT-01', name: 'CHASSIS DECK', lname: 'CHASSIS', side: 'L',
        sub: 'DIE-CAST AL · 6.2 kg', material: 'Die-cast aluminium', tolerance: '±0.10 mm', mass: '6.2 kg',
        note: 'Damped die-cast aluminium deck with a raised top plate that locates the motor stator, gimbal pillar and speed encoders.',
        role: 'metal', explode: [0, 0, -10], anchor: [-150, 130, 8],
        faces: G.merge(
          G.box(-180, -150, 0, 180, 150, 14),
          G.box(-174, -144, 14, 174, 144, 15.4)
        )
      },
      {
        id: 'control', code: 'TT-06', name: 'SPEED & TORQUE TRIM', lname: 'SPEED TRIM', side: 'L',
        sub: '2 × ROTARY ENCODER', material: 'Aluminium · brass shaft', tolerance: '±0.05 mm', mass: '0.4 kg',
        note: 'Two knurled rotary encoders for 33.3 / 45 rpm and quartz-lock torque trim, each with a vermilion index cap.',
        role: 'metal', explode: [0, 0, 4], anchor: [-132, 104, 20],
        faces: G.merge(
          G.extrude(G.circle(12, 28, -132, 104), 14, 26),
          tag(G.extrude(G.circle(4.6, 20, -132, 104), 26, 26.9), 'accent'),
          G.extrude(G.circle(12, 28, -96, 126), 14, 26),
          tag(G.extrude(G.circle(4.6, 20, -96, 126), 26, 26.9), 'accent')
        )
      },
      {
        id: 'stator', code: 'TT-02', name: 'DIRECT-DRIVE STATOR', lname: 'STATOR', side: 'L',
        sub: '12 COILS · COG-FREE', material: 'Copper coils · laminated core', tolerance: '±0.05 mm', mass: '1.8 kg',
        note: 'Twelve copper coils wound on a laminated core. A three-phase sine drive rotates the field smoothly with no cogging.',
        role: 'dark', explode: [0, 0, 2], anchor: [-32, 32, 22],
        faces: G.merge(G.annulus(0, 0, 60, 40, 16, 24, 48), coils)
      },
      {
        id: 'rotor', code: 'TT-03', name: 'MAGNET ROTOR', lname: 'ROTOR', side: 'L',
        sub: '16-POLE NdFeB · Ø160', material: 'Neodymium · steel yoke', tolerance: '±0.03 mm', mass: '2.4 kg',
        note: 'Sixteen-pole neodymium ring rotor bonded to a steel yoke. The hardened spindle is pressed into its hub and turns on a thrust pad.',
        role: 'metal', explode: [0, 0, 12], anchor: [-52, 52, 36],
        faces: G.merge(
          G.annulus(0, 0, 80, 66, 31, 41, 56),
          tag(G.annulus(0, 0, 80, 76, 41, 42.2, 56), 'dark'),
          G.extrude(G.circle(6.0, 24, 0, 0), 14, 50)
        )
      },
      {
        id: 'platter', code: 'TT-04', name: 'ALUMINIUM PLATTER', lname: 'PLATTER', side: 'R',
        sub: 'Ø 300 mm · CNC TURNED', material: 'Cast aluminium alloy', tolerance: '±0.02 mm', mass: '2.2 kg',
        note: 'CNC-turned 300 mm platter with a machined rim lip and a stroboscopic index ring. Balanced to within 0.5 g·cm.',
        role: 'metal', explode: [0, 0, 112], anchor: [96, -96, 53],
        faces: G.merge(
          G.extrude(G.circle(150, 64, 0, 0), 44, 62),
          G.annulus(0, 0, 150, 145, 62, 63.4, 64),
          tag(G.annulus(0, 0, 140, 138, 63.4, 63.9, 64), 'accent')
        )
      },
      {
        id: 'mat', code: 'TT-05', name: 'FELT PLATTER MAT', lname: 'FELT MAT', side: 'L',
        sub: 'Ø 292 mm · WOOL FELT', material: 'Pressed wool felt', tolerance: '±0.20 mm', mass: '0.3 kg',
        note: 'Pressed wool felt mat with a centre ring. It damps platter resonance and couples the record to the aluminium surface.',
        role: 'dark', explode: [0, 0, 130], anchor: [-92, 92, 65.2],
        faces: G.merge(
          G.annulus(0, 0, 146, 10, 64, 66.4, 64),
          tag(G.annulus(0, 0, 146, 143.5, 66.4, 66.75, 64), 'accent')
        )
      },
      {
        id: 'base', code: 'TT-07', name: 'GIMBAL BEARING BASE', lname: 'GIMBAL BASE', side: 'R',
        sub: '2-AXIS GIMBAL · BRASS', material: 'Machined brass · steel bearings', tolerance: '±0.01 mm', mass: '0.9 kg',
        note: 'Pillar and gimbal yoke carrying the arm’s vertical and horizontal bearings. The side dial sets anti-skate bias.',
        role: 'metal', explode: [0, 0, 88], anchor: [158, -112, 30],
        faces: G.merge(
          G.extrude(G.circle(22, 32, 150, -95), 14, 26),
          G.extrude(G.circle(10, 24, 150, -95), 26, 46),
          G.annulus(150, -95, 15, 11, 46, 52, 28),
          G.extrude(G.circle(5, 18, 170, -112), 30, 42)
        )
      },
      {
        id: 'armTube', code: 'TT-08', name: 'CARBON TONEARM', lname: 'TONEARM', side: 'R',
        sub: 'Ø 8.4 mm CARBON TUBE', material: 'Carbon-fibre tube', tolerance: '±0.05 mm', mass: '14 g',
        note: 'Woven carbon-fibre arm tube with a machined rear stub for the counterweight. Stiff and light — first bending mode above 400 Hz.',
        role: 'dark', explode: [0, 0, 128], anchor: [30, -22, 70],
        faces: G.merge(
          G.rod(P, H, 4.2, 16, true),
          G.rod(P, [196, -124, 70], 4.2, 16, true)
        )
      },
      {
        id: 'counterweight', code: 'TT-09', name: 'COUNTERWEIGHT', lname: 'COUNTERWEIGHT', side: 'R',
        sub: '148 g · DIAL WEIGHT', material: 'Brass · black oxide', tolerance: '±0.1 g', mass: '148 g',
        note: 'Black-oxide brass counterweight with a graduated dial. It adjusts tracking force in 0.1 g steps around 2.0 g.',
        role: 'metal', explode: [0, 0, 140], anchor: [186, -118, 70],
        faces: G.rod([172, -109, 70], [204, -130, 70], 13, 24, true)
      },
      {
        id: 'headshell', code: 'TT-10', name: 'HEADSHELL & CARTRIDGE', lname: 'HEADSHELL', side: 'L',
        sub: 'MC CARTRIDGE · 0.3 mV', material: 'Aluminium shell · boron cantilever', tolerance: '±0.02 mm', mass: '11 g',
        note: 'Machined aluminium headshell with a moving-coil cartridge, boron cantilever and a line-contact stylus tip.',
        role: 'metal', explode: [0, 0, 152], anchor: [-62, 42, 68],
        faces: G.merge(
          G.extrude(G.rotRect(-62, 42, 34, 17, armAng), 66, 72),
          tag(G.extrude(G.rotRect(-64.5, 43.6, 18, 15, armAng), 58, 66), 'dark'),
          tag(G.extrude(G.rotRect(-69.5, 46.9, 2.6, 2.6, armAng), 50, 58), 'accent')
        )
      }
    ]
  });
})();
