/* MECHANISM — PLATE 02 · Prime Lens Assembly (50 mm f/1.4)
   3D geometry in millimetres · z = optical axis · CCW polygons */
(function () {
  var G = Mech.G;
  var tag = Mech.tag;

  /* bayonet lugs on the mount ring */
  var lugs = [];
  for (var k = 0; k < 3; k++) {
    var a = 0.55 + k * (Math.PI * 2 / 3);
    lugs = lugs.concat(G.extrude(G.rotRect(Math.cos(a) * 26.6, Math.sin(a) * 26.6, 9.0, 5.6, a), 0.9, 5.0));
  }

  /* knurled ribs — reusable ring of radial blocks */
  function ribs(cx, cy, radius, n, wRad, wTan, z0, z1) {
    var f = [];
    for (var i = 0; i < n; i++) {
      var ang = (i / n) * Math.PI * 2;
      f = f.concat(G.extrude(G.rotRect(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius, wRad, wTan, ang), z0, z1));
    }
    return f;
  }

  /* iris blades — 9 overlapping leaf segments */
  var blades = [];
  function polar(r, a) { return [Math.cos(a) * r, Math.sin(a) * r]; }
  for (var b = 0; b < 9; b++) {
    var a0 = (b / 9) * Math.PI * 2 + 0.12;
    var poly = [
      polar(8.8, a0),
      polar(24.4, a0 + 0.50),
      polar(24.4, a0 + 0.82),
      polar(8.8, a0 + 0.34)
    ];
    var zz = 16.15 + b * 0.07;
    blades = blades.concat(tag(G.extrude(poly, zz, zz + 0.42), 'metal'));
  }
  var irisRing = tag(G.annulus(0, 0, 27, 23.4, 15, 17.6, 48), 'dark');

  Mech.register({
    id: '02', slug: '02-camera-lens', no: '02', sheet: 'LN-50A', rev: 'A', theme: 'blueprint',
    title: 'Prime Lens Assembly',
    subtitle: '50 mm f/1.4 · Ø 72 mm barrel · 9-blade iris',
    desc: 'A fast fifty dissected along its optical axis into eight concentric assemblies: chromed three-lug bayonet mount, rear element group, helicoid barrel, nine-blade iris diaphragm, knurled focus ring, three-element optical core, 67 mm filter ring and moulded front element.',
    scaleLabel: '1:1', projLabel: 'ISOMETRIC 30° · Ø 72 MM', projShort: 'ISO 30°',
    travel: 70,
    grid: { step: 15, n: 3, z: -12 },
    axis: { z0: -14, z1: 138 },
    dims: { totalH: 123.0, diam: 'Ø 72.0 mm · 67 mm FILTER', datum: 'mount', top: 'frontElement' },
    parts: [
      {
        id: 'mount', code: 'LN-01', name: 'BAYONET MOUNT', lname: 'MOUNT', side: 'L',
        sub: 'CHROME BRASS · 3 LUGS', material: 'Chrome-plated brass', tolerance: '±0.02 mm', mass: '62 g',
        note: 'Precision bayonet mount with three chrome lugs and a stainless locking pin. The flange focal distance is held to 44.0 mm.',
        role: 'metal', explode: [0, 0, -8], anchor: [-19, 19, 2.6],
        faces: G.merge(G.annulus(0, 0, 27, 22.5, 0, 5, 48), lugs)
      },
      {
        id: 'rearGroup', code: 'LN-02', name: 'REAR ELEMENT GROUP', lname: 'REAR GROUP', side: 'L',
        sub: '2 ELEMENTS · 1 ED', material: 'Optical glass · ED element', tolerance: '±0.01 mm', mass: '34 g',
        note: 'Two-element rear group with one extra-low dispersion element, seated in a blackened retaining ring.',
        role: 'glass', explode: [0, 0, 0], anchor: [-8.8, 8.8, 10],
        faces: G.merge(
          tag(G.lens(0, 0, 12.5, 7, 13, 0.55, 36), 'glass'),
          tag(G.annulus(0, 0, 15.5, 12.6, 6.4, 8.4, 40), 'metal')
        )
      },
      {
        id: 'barrel', code: 'LN-03', name: 'HELICOID BARREL', lname: 'BARREL', side: 'L',
        sub: 'ANODISED AL · HELICOID', material: 'Anodised 6061 aluminium', tolerance: '±0.03 mm', mass: '96 g',
        note: 'The main barrel shell that carries both helicoids — the outer cam drives focus, the inner cam floats the optical core.',
        role: 'metal', explode: [0, 0, 9], anchor: [-21, 21, 14],
        faces: G.merge(
          G.annulus(0, 0, 31, 27.5, 5, 27, 48),
          G.annulus(0, 0, 32.2, 31, 8, 10, 48),
          G.annulus(0, 0, 32.2, 31, 22, 24, 48)
        )
      },
      {
        id: 'aperture', code: 'LN-04', name: 'IRIS DIAPHRAGM', lname: 'IRIS', side: 'L',
        sub: '9 BLADES · F/1.4–F/16', material: 'Steel blades · dark ring', tolerance: '±0.02 mm', mass: '9 g',
        note: 'Nine overlapping steel blades form a near-circular aperture. The ring rotates 60° to stop down from f/1.4 to f/16.',
        role: 'dark', explode: [0, 0, 22], anchor: [-17, 17, 16.6],
        faces: irisRing.concat(blades)
      },
      {
        id: 'focusRing', code: 'LN-05', name: 'FOCUS RING', lname: 'FOCUS RING', side: 'R',
        sub: '48-GROOVE RUBBER', material: 'Aluminium · vulcanised rubber', tolerance: '±0.05 mm', mass: '48 g',
        note: 'Wide knurled focus ring with a 48-groove rubber grip and a vermilion depth-of-field index line.',
        role: 'metal', explode: [0, 0, 33], anchor: [23, -23, 18],
        faces: G.merge(
          G.annulus(0, 0, 36, 31, 10, 25, 64),
          tag(ribs(0, 0, 36.3, 48, 2.0, 1.5, 11, 24), 'dark'),
          tag(G.annulus(0, 0, 36.35, 36.0, 14, 15.4, 64), 'accent')
        )
      },
      {
        id: 'opticalCore', code: 'LN-06', name: 'OPTICAL CORE', lname: 'OPTICAL CORE', side: 'R',
        sub: '3 ELEMENTS · 6 GROUPS', material: 'Lanthanum · fluorite glass', tolerance: '±0.01 mm', mass: '58 g',
        note: 'Three cemented and air-spaced elements correct spherical and chromatic aberration across the full frame.',
        role: 'glass', explode: [0, 0, 46], anchor: [12, -12, 30],
        faces: G.merge(
          G.lens(0, 0, 19, 19, 25, 0.62, 40),
          G.lens(0, 0, 17.5, 26, 30, 0.66, 40),
          G.lens(0, 0, 14.5, 30.8, 34, 0.55, 40)
        )
      },
      {
        id: 'frontTrim', code: 'LN-07', name: 'FILTER RING', lname: 'FILTER RING', side: 'R',
        sub: 'Ø 67 mm · 36 RIBS', material: 'Anodised aluminium', tolerance: '±0.04 mm', mass: '22 g',
        note: 'Front trim ring carrying the 67 mm filter thread and 36 machined grip ribs.',
        role: 'metal', explode: [0, 0, 58], anchor: [22, -22, 30],
        faces: G.merge(
          G.annulus(0, 0, 36, 30.5, 27, 33, 56),
          tag(ribs(0, 0, 36.2, 36, 1.8, 1.3, 28, 32), 'dark')
        )
      },
      {
        id: 'frontElement', code: 'LN-08', name: 'FRONT ELEMENT', lname: 'FRONT ELEMENT', side: 'R',
        sub: 'Ø 52 mm · MULTI-COATED', material: 'Moulded optical glass', tolerance: '±0.02 mm', mass: '74 g',
        note: 'Large convex front element with seven-layer multi-coating. Its deep curve gathers light from a 46° field.',
        role: 'glass', explode: [0, 0, 70], anchor: [18, -18, 41],
        faces: G.lens(0, 0, 26, 36, 45, 0.72, 44)
      }
    ]
  });
})();
