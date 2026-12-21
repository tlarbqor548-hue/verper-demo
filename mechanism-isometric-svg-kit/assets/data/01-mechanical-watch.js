/* MECHANISM — PLATE 01 · Automatic Movement (Calibre MW-07A)
   3D geometry in millimetres · z = stacking axis · CCW polygons */
(function () {
  var G = Mech.G;
  var tag = Mech.tag;

  function hand(len, w, ang, tail) {
    tail = tail == null ? 3.0 : tail;
    var poly = [[-tail, -w], [len * 0.52, -w * 1.35], [len, 0], [len * 0.52, w * 1.35], [-tail, w]];
    return G.rotPoly(poly, 0, 0, ang);
  }

  var markers = [];
  for (var i = 0; i < 12; i++) {
    var a = (i / 12) * Math.PI * 2;
    var px = Math.cos(a) * 13.9, py = Math.sin(a) * 13.9;
    markers = markers.concat(G.extrude(G.rotRect(px, py, 3.0, 1.35, a), 22.2, 23.05));
    if (i === 0) markers = markers.concat(G.extrude(G.rotRect(Math.cos(a + 0.14) * 13.9, Math.sin(a + 0.14) * 13.9, 3.0, 1.35, a + 0.14), 22.2, 23.05));
  }

  var crownGear = G.gear(0, 0, 3.6, 3.0, 14, 0, 4.6);
  var crownStem = G.extrude(G.circle(1.25, 16, 0, 0), -5.4, 0);
  function toX(faces) { return G.remap(faces, function (p) { return [19.6 + p[2], p[1], 11.6 + p[0]]; }); }

  Mech.register({
    id: '01', slug: '01-mechanical-watch', no: '01', sheet: 'MW-07A', rev: 'A', theme: 'vellum',
    title: 'Automatic Movement',
    subtitle: 'Calibre MW-07A · Ø 40.0 mm · 28,800 vph',
    desc: 'An 11-part orthographic exploded plate of a 30 mm automatic calibre: exhibition caseback, oscillating weight, main plate, four-wheel gear train, bridges with ruby jewels, lacquered dial, three hands, box-domed sapphire crystal and screw-down crown.',
    scaleLabel: '1:1', projLabel: 'ISOMETRIC 30° · Ø 40 MM', projShort: 'ISO 30°',
    travel: 50,
    grid: { step: 10, n: 3, z: -16 },
    axis: { z0: -18, z1: 100 },
    dims: { totalH: 96.7, diam: 'Ø 40.0 mm', datum: 'caseback', top: 'crystal' },
    parts: [
      {
        id: 'caseback', code: 'MW-01', name: 'CASEBACK', lname: 'CASEBACK', side: 'L',
        sub: '316L STEEL · SAPPHIRE', material: '316L stainless steel · sapphire',
        tolerance: '±0.03 mm', mass: '8.4 g',
        note: 'Exhibition caseback with a polished chamfer and screw-down bayonet. The sapphire port reveals the oscillating weight.',
        role: 'metal', explode: [0, 0, -12], anchor: [-14, 14, 1.6],
        faces: G.annulus(0, 0, 20, 15.2, 0, 3.2, 48)
      },
      {
        id: 'rotor', code: 'MW-02', name: 'OSCILLATING WEIGHT', lname: 'ROTOR', side: 'L',
        sub: 'BRASS · RHODIUM', material: 'Brass C3604 · rhodium plate',
        tolerance: '±0.02 mm', mass: '4.1 g',
        note: 'Bi-directional winding rotor on a ceramic ball bearing. The semi-circular mass swings with wrist motion to tension the mainspring.',
        role: 'brass', explode: [0, 0, 0], anchor: [-9.6, 9.6, 6],
        faces: G.merge(
          G.extrude(G.sectorRing(0, 0, 13.6, 8.6, 0.08 * Math.PI, 0.92 * Math.PI, 26), 5, 7.4),
          G.extrude(G.circle(4.4, 28, 0, 0), 5, 7.4)
        )
      },
      {
        id: 'mainplate', code: 'MW-03', name: 'MAIN PLATE', lname: 'MAIN PLATE', side: 'L',
        sub: 'GERMAN SILVER · 32J', material: 'CuNi18Zn20 German silver',
        tolerance: '±0.015 mm', mass: '6.8 g',
        note: 'The structural base plate carrying 32 synthetic ruby bearings. Perlage finishing under the gear train.',
        role: 'metal', explode: [0, 0, 6.5], anchor: [-10.2, 10.2, 11.6],
        faces: G.merge(
          G.extrude(G.circle(14.4, 44, 0, 0), 10, 13),
          G.annulus(0, 0, 14.4, 13.4, 13, 13.7, 44)
        )
      },
      {
        id: 'gears', code: 'MW-04', name: 'GEAR TRAIN', lname: 'GEAR TRAIN', side: 'L',
        sub: '5 WHEELS · 28,800 VPH', material: 'Hardened brass · nickel',
        tolerance: '±0.008 mm', mass: '2.6 g',
        note: 'Barrel, centre, third and escape wheels. Four wheels step the 4 Hz beat down to one revolution per minute at the fourth wheel.',
        role: 'gold', explode: [0, 0, 13], anchor: [-9.4, 1.0, 14.8],
        faces: G.merge(
          G.gear(-5.2, -3.2, 6.0, 5.3, 40, 13.2, 15.6, 0.10),
          G.gear(2.4, 1.4, 4.5, 3.9, 32, 13.4, 15.4, 0.32),
          G.gear(6.2, -2.8, 3.2, 2.75, 24, 13.6, 15.5, 0.20),
          G.gear(2.8, 6.4, 2.3, 1.8, 16, 13.8, 15.3, 0.10)
        )
      },
      {
        id: 'bridges', code: 'MW-05', name: 'BRIDGES', lname: 'BRIDGES', side: 'L',
        sub: 'CÔTE DE GENÈVE · RUBY', material: 'German silver · ruby jewels',
        tolerance: '±0.01 mm', mass: '1.9 g',
        note: 'Two Geneva-striped bridges clamp the gear train. Three ruby jewels sit in gold chatons on the bridge surface.',
        role: 'metal', explode: [0, 0, 19.5], anchor: [-11, 6, 18.2],
        faces: G.merge(
          G.extrude(G.rotRect(-3.0, 1.0, 22, 5.4, 0.32), 16, 18.4),
          G.extrude(G.rotRect(3.0, 6.4, 12, 4.4, -0.55), 16, 18.4),
          tag(G.extrude(G.circle(1.3, 14, 2.4, 1.4), 18.4, 19.2), 'accent'),
          tag(G.extrude(G.circle(1.1, 14, -4.6, 0.6), 18.4, 19.1), 'accent')
        )
      },
      {
        id: 'dial', code: 'MW-06', name: 'DIAL', lname: 'DIAL', side: 'R',
        sub: 'LACQUER · 12 INDICES', material: 'Brass blank · lacquer · gold',
        tolerance: '±0.05 mm', mass: '1.7 g',
        note: 'A deep ink-lacquer dial with twelve applied gold baton indices, double at 12 o’clock.',
        role: 'dark', explode: [0, 0, 28], anchor: [11, -11, 21.4],
        faces: G.merge(
          G.extrude(G.circle(17.2, 48, 0, 0), 20, 22.2),
          tag(markers, 'gold')
        )
      },
      {
        id: 'hour', code: 'MW-07', name: 'HOUR HAND', lname: 'HOUR HAND', side: 'R',
        sub: 'BLUED STEEL · 7.2 mm', material: 'Blued carbon steel', tolerance: '±0.03 mm', mass: '0.18 g',
        note: 'Dauphine-profile hour hand, heat-blued to a deep ink tone and hand-polished.',
        role: 'dark', explode: [0, 0, 34], anchor: [7.6 * Math.cos(0.55), 7.6 * Math.sin(0.55), 23.8],
        faces: G.extrude(hand(8.6, 0.9, 0.55, 3.0), 23.4, 24.2)
      },
      {
        id: 'minute', code: 'MW-08', name: 'MINUTE HAND', lname: 'MINUTE HAND', side: 'R',
        sub: 'BLUED STEEL · 11.6 mm', material: 'Blued carbon steel', tolerance: '±0.03 mm', mass: '0.14 g',
        note: 'Longer dauphine minute hand, friction-fitted on the cannon pinion. Reaches the chapter ring.',
        role: 'dark', explode: [0, 0, 37.5], anchor: [8.9, -8.3, 24.9],
        faces: G.extrude(hand(12.4, 0.72, -0.75, 3.2), 24.6, 25.3)
      },
      {
        id: 'second', code: 'MW-09', name: 'SECOND HAND', lname: 'SECOND HAND', side: 'R',
        sub: 'VERMILION · 4 Hz SWEEP', material: 'Lacquered steel', tolerance: '±0.02 mm', mass: '0.05 g',
        note: 'Centre-sweep seconds hand with counterweight tail, lacquered in signal vermilion for instant read.',
        role: 'accent', explode: [0, 0, 41], anchor: [10.4, 1.6, 26.3],
        faces: G.merge(
          G.extrude(hand(14.8, 0.34, 0.15, 4.4), 26, 26.7),
          G.extrude(G.circle(1.15, 14, 0, 0), 26, 26.7)
        )
      },
      {
        id: 'crystal', code: 'MW-10', name: 'SAPPHIRE CRYSTAL', lname: 'CRYSTAL', side: 'R',
        sub: 'BOX DOMED · AR COATED', material: 'Synthetic sapphire', tolerance: '±0.02 mm', mass: '1.8 g',
        note: 'Box-domed sapphire crystal with double-sided anti-reflective coating. Mohs 9 — second only to diamond.',
        role: 'glass', opacity: 0.36, explode: [0, 0, 50], anchor: [12.6, -12.6, 31.4],
        faces: tag(G.merge(
          G.frustum(0, 0, 17.8, 17.6, 29.5, 32.4, 40, false),
          G.dome(0, 0, 17.6, 32.4, 2.3, 2, 40)
        ), 'glass')
      },
      {
        id: 'crown', code: 'MW-11', name: 'CROWN & STEM', lname: 'CROWN & STEM', side: 'R',
        sub: 'SCREW-DOWN · KNURLED', material: '316L stainless steel', tolerance: '±0.02 mm', mass: '1.2 g',
        note: 'Knurled screw-down crown on a winding stem. Two gaskets seal the case to 100 m.',
        role: 'metal', explode: [10, 0, 0], anchor: [26, 0, 11.6],
        faces: G.merge(toX(crownGear), toX(crownStem))
      }
    ]
  });
})();
