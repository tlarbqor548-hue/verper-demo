/* ══════════════════════════════════════════════════════════════════════════
   REFRACT — Optical Glass & Shader Studio · Engine (shaders.js)
   Three.js r128 (MIT, vendored locally) · single-pass multi-layer GLSL

   Layers (all combinable — mix freely):
     L1  Fluted / Ribbed Glass      sinusoidal flute lens array + ridge light
     L2  Liquid Distortion          pointer ripples, chroma, idle drift
     L3  Prism / Chromatic Disp.    spectral split, spherical lens, gloss sheet
     L4  Frosted Glass & Grain      disc blur, film grain, vignette
     G   Grade                      temperature · contrast · saturation

   Every time term is an integer multiple of 2π / 6 s, so the whole motion
   is a seamless 6-second breathing loop (used for WebM loop recording).

   Debug / QA hook:  window.RefractEngine.create(canvas) → engine
   ══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  var VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position.xy, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FRAG = [
    'precision highp float;',
    '',
    'varying vec2 vUv;',
    '',
    'uniform sampler2D tImg;',
    'uniform vec2  uRes;',
    'uniform float uAspect;',
    'uniform float uImgAspect;',
    'uniform float uTime;',
    'uniform vec2  uPointer;',
    'uniform float uVel;',
    'uniform float uPress;',
    'uniform float uSeed;',
    '',
    'uniform float uFluteOn;',
    'uniform float uFluteRibs;',
    'uniform float uFluteAngle;',
    'uniform float uFluteDepth;',
    'uniform float uFluteEdge;',
    '',
    'uniform float uLiquidOn;',
    'uniform float uLiquidAmp;',
    'uniform float uLiquidScale;',
    'uniform float uLiquidChroma;',
    'uniform float uLiquidDrift;',
    '',
    'uniform float uPrismOn;',
    'uniform float uPrismDisp;',
    'uniform float uPrismLens;',
    'uniform float uPrismGloss;',
    '',
    'uniform float uFrostOn;',
    'uniform float uFrostBlur;',
    'uniform float uFrostGrain;',
    'uniform float uFrostVignette;',
    '',
    'uniform float uTemp;',
    'uniform float uContrast;',
    'uniform float uSat;',
    '',
    'uniform float uSplitOn;',
    'uniform float uSplit;',
    'uniform float uForceOpaque;',
    'uniform vec3  uBgColor;',
    '',
    'const float TAU = 6.28318530718;',
    'const float LOOP = 6.0;',
    '',
    'float hash21(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    '/* cover-fit sampling: keeps the image aspect, small overscan hides edges */',
    'vec2 coverUV(vec2 p) {',
    '  vec2 span = uAspect > uImgAspect ? vec2(1.0, uImgAspect / uAspect) : vec2(uAspect / uImgAspect, 1.0);',
    '  span *= 0.985;',
    '  vec2 t = 0.5 + (p - 0.5) * span;',
    '  return clamp(t, vec2(0.0015), vec2(0.9985));',
    '}',
    '',
    'vec4 sampleStraight(vec2 p) {',
    '  return texture2D(tImg, coverUV(p));',
    '}',
    '',
    '/* Frosted glass — alpha-weighted disc of 10 taps, straight-alpha out */',
    'vec4 frostTap(vec2 p, float r) {',
    '  if (r <= 0.0008) return sampleStraight(p);',
    '  vec3 rgb = vec3(0.0);',
    '  float a = 0.0;',
    '  float wsum = 0.0;',
    '  for (int i = 0; i < 10; i++) {',
    '    float fi = float(i);',
    '    float ang = fi * 2.39996323 + 0.7;',
    '    float rad = sqrt((fi + 0.5) / 10.0) * r;',
    '    vec2 o = vec2(cos(ang) * rad / uAspect, sin(ang) * rad);',
    '    float w = 1.0 - 0.5 * (rad / r);',
    '    vec4 s = sampleStraight(p + o);',
    '    rgb += s.rgb * s.a * w;',
    '    a += s.a * w;',
    '    wsum += w;',
    '  }',
    '  return vec4(rgb / max(a, 1e-5), a / wsum);',
    '}',
    '',
    'void main() {',
    '  vec2 uv = vUv;',
    '  vec4 raw = sampleStraight(uv);',
    '  bool rawSide = (uSplitOn > 0.5) && (uv.x < uSplit);',
    '',
    '  float T = TAU * uTime / LOOP;',
    '  vec2 uvA = uv * vec2(uAspect, 1.0);',
    '  vec2 ptrV = (uv - uPointer) * vec2(uAspect, 1.0);',
    '  float pdist = length(ptrV);',
    '  float prox = exp(-pdist * pdist * 6.0);',
    '  float pvel = clamp(uVel, 0.0, 1.0);',
    '',
    '  /* ── 02 · LIQUID DISTORTION ───────────────────────────────────────── */',
    '  vec2 flow = vec2(0.0);',
    '  if (uLiquidOn > 0.001) {',
    '    float amp = uLiquidAmp * uLiquidOn;',
    '    float ring = sin(pdist * 30.0 - T * 2.0) * exp(-pdist * 3.0);',
    '    vec2 pdir = pdist > 1e-4 ? ptrV / pdist : vec2(0.0);',
    '    flow += pdir * ring * (0.017 * amp) * (0.45 + 1.5 * pvel + 0.35 * uPress);',
    '    flow -= pdir * prox * 0.016 * amp * (0.35 + uPress);',
    '    float sc = uLiquidScale;',
    '    float n1 = sin(uvA.y * sc * 0.90 + T + sin(uvA.x * sc * 0.52 + T) * 0.85);',
    '    float n2 = cos(uvA.x * sc * 0.78 - T * 2.0 + sin(uvA.y * sc * 0.56 - T) * 0.80);',
    '    flow += vec2(n1, n2) * 0.0125 * amp * uLiquidDrift;',
    '    flow += vec2(sin(uvA.y * sc * 1.85 + T * 2.0), cos(uvA.x * sc * 1.65 - T * 2.0)) * 0.0030 * amp * uLiquidDrift;',
    '  }',
    '',
    '  /* ── 01 · FLUTED / RIBBED GLASS ───────────────────────────────────── */',
    '  vec2 fluteOff = vec2(0.0);',
    '  float ridge = 0.0;',
    '  float groove = 0.0;',
    '  if (uFluteOn > 0.001) {',
    '    vec2 q = (uv - 0.5) * vec2(uAspect, 1.0);',
    '    float ca = cos(uFluteAngle);',
    '    float sa = sin(uFluteAngle);',
    '    vec2 r = vec2(q.x * ca + q.y * sa, -q.x * sa + q.y * ca);',
    '    float ribs = max(uFluteRibs, 1.0);',
    '    float s = r.x * ribs;',
    '    float f = fract(s);',
    '    float ph = f * TAU;',
    '    float g = sin(ph * 0.5);',
    '    float breath = 0.76 + 0.24 * sin(s * 0.19 - T * 2.0 + r.y * 2.6);',
    '    float depth = uFluteDepth * uFluteOn * breath;',
    '    float wob = sin(r.y * 4.2 + T * 2.0 + s * 0.35) * 0.05;',
    '    float fold = sin(ph) * 0.62 + sin(ph * 2.0 + 0.7) * 0.10 + wob;',
    '    fluteOff += vec2(ca / uAspect, sa) * (fold * 0.036 * depth);',
    '    float edge = uFluteEdge * uFluteOn;',
    '    ridge = pow(max(g, 0.0), 22.0) * edge * (0.5 + 0.9 * exp(-pow((uv.x - uPointer.x) * 4.5, 2.0)));',
    '    groove = pow(1.0 - max(g, 0.0), 6.0) * edge;',
    '  }',
    '',
    '  /* ── 03 · PRISM / CHROMATIC DISPERSION ────────────────────────────── */',
    '  vec2 pP = uv;',
    '  vec2 prismRad = vec2(0.0);',
    '  float gloss = 0.0;',
    '  float prismR = 0.0;',
    '  if (uPrismOn > 0.001) {',
    '    vec2 c = vec2(0.5);',
    '    vec2 d = uv - c;',
    '    float r2 = dot(d, d);',
    '    float k = uPrismLens * uPrismOn;',
    '    pP = c + d * (1.0 - k * (0.17 - 0.62 * r2));',
    '    vec2 dd = (pP - c) * vec2(uAspect, 1.0);',
    '    prismR = length(dd);',
    '    vec2 dirC = normalize(dd + 1e-5);',
    '    float sh = uPrismDisp * uPrismOn * (0.0045 + 0.075 * prismR * prismR);',
    '    prismRad = vec2(dirC.x / uAspect, dirC.y) * sh;',
    '    vec2 gaxis = vec2(cos(0.60), sin(0.60));',
    '    float band = dot((uv - vec2(0.5 + (uPointer.x - 0.5) * 0.55, 0.5)) * vec2(uAspect, 1.0), gaxis);',
    '    gloss = exp(-band * band * 24.0) * uPrismGloss * uPrismOn;',
    '  }',
    '',
    '  /* ── COMBINE + SAMPLE ─────────────────────────────────────────────── */',
    '  vec2 base = pP + flow + fluteOff;',
    '  vec2 chOff = prismRad;',
    '  if (uLiquidOn > 0.001 && uLiquidChroma > 0.001) {',
    '    float fl = length(flow);',
    '    vec2 fdir = fl > 1e-5 ? flow / fl : vec2(0.0);',
    '    chOff += fdir * (0.016 * uLiquidChroma * uLiquidOn) * (0.25 + prox * (0.55 + pvel));',
    '  }',
    '',
    '  float frostR = uFrostBlur * uFrostOn * 0.060;',
    '  vec3 col;',
    '  float alpha;',
    '  if (dot(chOff, chOff) > 1e-10) {',
    '    vec4 sR = frostTap(base + chOff, frostR * 0.92);',
    '    vec4 sG = frostTap(base, frostR);',
    '    vec4 sB = frostTap(base - chOff, frostR * 0.92);',
    '    col = vec3(sR.r, sG.g, sB.b);',
    '    alpha = clamp((sR.a + sG.a + sB.a) / 3.0, 0.0, 1.0);',
    '  } else {',
    '    vec4 sG = frostTap(base, frostR);',
    '    col = sG.rgb;',
    '    alpha = clamp(sG.a, 0.0, 1.0);',
    '  }',
    '',
    '  /* flute light & seam shading */',
    '  if (uFluteOn > 0.001) {',
    '    col *= 1.0 - 0.30 * groove;',
    '    col += ridge * vec3(1.0, 0.975, 0.94) * 0.34 * alpha;',
    '  }',
    '',
    '  /* prism gloss sheet — spectral tinted screen highlight */',
    '  if (uPrismOn > 0.001) {',
    '    vec3 hue = 0.5 + 0.5 * cos(TAU * (prismR * 1.35 + vec3(0.0, 0.33, 0.67)));',
    '    vec3 gcol = mix(vec3(1.0, 0.975, 0.94), hue, 0.45);',
    '    vec3 sheen = clamp(gcol * gloss * 0.30, 0.0, 1.0);',
    '    vec3 screened = 1.0 - (1.0 - clamp(col, 0.0, 1.0)) * (1.0 - sheen);',
    '    col = mix(col, screened, alpha);',
    '    col += vec3(1.0) * pow(gloss, 2.0) * 0.08 * alpha;',
    '  }',
    '',
    '  /* ── GRADE ────────────────────────────────────────────────────────── */',
    '  float tp = uTemp;',
    '  col *= vec3(1.0 + 0.11 * tp, 1.0 + 0.025 * tp, 1.0 - 0.10 * tp);',
    '  col = (col - 0.5) * uContrast + 0.5;',
    '  float lum = dot(col, vec3(0.299, 0.587, 0.114));',
    '  col = mix(vec3(lum), col, uSat);',
    '',
    '  /* ── 04 · FROST & GRAIN — vignette + film grain ───────────────────── */',
    '  if (uFrostOn > 0.001) {',
    '    float vig = uFrostVignette * uFrostOn;',
    '    vec2 vd = (uv - 0.5) * vec2(1.04, 0.94);',
    '    float vmask = smoothstep(0.24, 0.80, length(vd));',
    '    col *= 1.0 - vig * 0.78 * vmask;',
    '    float gr = uFrostGrain * uFrostOn;',
    '    if (gr > 0.001) {',
    '      float gf = mod(floor(uTime * 12.0), 72.0);',
    '      vec2 gp = floor(uv * uRes * 0.85);',
    '      float n1 = hash21(gp + vec2(gf * 13.7 + uSeed, gf * 5.3));',
    '      float n2 = hash21(floor(uv * uRes * 0.42) + vec2(gf * 3.1, gf * 9.7 + uSeed));',
    '      float gl = dot(col, vec3(0.299, 0.587, 0.114));',
    '      float shape = 1.0 - 0.5 * abs(gl * 2.0 - 1.0);',
    '      col += ((n1 - 0.5) * 0.72 + (n2 - 0.5) * 0.5) * gr * 0.34 * shape * alpha;',
    '    }',
    '  }',
    '',
    '  /* before / after split */',
    '  if (rawSide) { col = raw.rgb; alpha = raw.a; }',
    '',
    '  /* opaque composite (solid background export) */',
    '  if (uForceOpaque > 0.5) {',
    '    col = mix(uBgColor, col, clamp(alpha, 0.0, 1.0));',
    '    alpha = 1.0;',
    '  }',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(alpha, 0.0, 1.0));',
    '}'
  ].join('\n');

  global.REFRACT_SHADERS = { VERT: VERT, FRAG: FRAG, LOOP_SECONDS: 6.0 };

  /* ── Engine ─────────────────────────────────────────────────────────── */
  function isSupported() {
    try {
      var c = document.createElement('canvas');
      return !!(global.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) {
      return false;
    }
  }

  function create(canvas, opts) {
    opts = opts || {};
    if (!global.THREE) throw new Error('three.js is not loaded');

    var renderer = new global.THREE.WebGLRenderer({
      canvas: canvas,
      antialias: false,
      alpha: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;

    var scene = new global.THREE.Scene();
    var camera = new global.THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    var u = {
      tImg: { value: null },
      uRes: { value: new global.THREE.Vector2(1280, 720) },
      uAspect: { value: 16 / 9 },
      uImgAspect: { value: 16 / 9 },
      uTime: { value: 0.0 },
      uPointer: { value: new global.THREE.Vector2(0.5, 0.5) },
      uVel: { value: 0.0 },
      uPress: { value: 0.0 },
      uSeed: { value: 0.0 },
      uFluteOn: { value: 0.0 },
      uFluteRibs: { value: 24.0 },
      uFluteAngle: { value: 0.0 },
      uFluteDepth: { value: 0.5 },
      uFluteEdge: { value: 0.4 },
      uLiquidOn: { value: 0.0 },
      uLiquidAmp: { value: 0.45 },
      uLiquidScale: { value: 6.0 },
      uLiquidChroma: { value: 0.3 },
      uLiquidDrift: { value: 0.55 },
      uPrismOn: { value: 0.0 },
      uPrismDisp: { value: 0.5 },
      uPrismLens: { value: 0.2 },
      uPrismGloss: { value: 0.45 },
      uFrostOn: { value: 0.0 },
      uFrostBlur: { value: 0.18 },
      uFrostGrain: { value: 0.2 },
      uFrostVignette: { value: 0.25 },
      uTemp: { value: 0.0 },
      uContrast: { value: 1.0 },
      uSat: { value: 1.0 },
      uSplitOn: { value: 0.0 },
      uSplit: { value: 0.5 },
      uForceOpaque: { value: 0.0 },
      uBgColor: { value: new global.THREE.Vector3(0.043, 0.043, 0.047) }
    };

    var material = new global.THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      blending: global.THREE.NoBlending,
      transparent: false
    });
    var mesh = new global.THREE.Mesh(new global.THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    var maxTex = renderer.capabilities.maxTextureSize || 4096;
    var tex = null;
    var buf = { w: 1280, h: 720 };

    // 1×1 placeholder so the sampler is always bound
    var ph = document.createElement('canvas');
    ph.width = 2; ph.height = 2;
    var pctx = ph.getContext('2d');
    pctx.fillStyle = '#111113'; pctx.fillRect(0, 0, 2, 2);

    function makeTexture(source) {
      if (tex) tex.dispose();
      var src = source;
      if (src.width > maxTex || src.height > maxTex) {
        var k = Math.min(maxTex / src.width, maxTex / src.height);
        var cnv = document.createElement('canvas');
        cnv.width = Math.max(1, Math.floor(src.width * k));
        cnv.height = Math.max(1, Math.floor(src.height * k));
        cnv.getContext('2d').drawImage(src, 0, 0, cnv.width, cnv.height);
        src = cnv;
      }
      tex = new global.THREE.Texture(src);
      tex.flipY = true;
      tex.wrapS = tex.wrapT = global.THREE.ClampToEdgeWrapping;
      tex.minFilter = global.THREE.LinearFilter;
      tex.magFilter = global.THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      u.tImg.value = tex;
      var w = source.width || source.videoWidth || 16;
      var h = source.height || source.videoHeight || 9;
      u.uImgAspect.value = w / h;
    }

    function setSource(source) {
      try {
        makeTexture(source);
        return true;
      } catch (e) {
        return false;
      }
    }

    function setParams(p) {
      u.uFluteOn.value = p.fluteOn ? 1 : 0;
      u.uFluteRibs.value = +p.fluteRibs;
      u.uFluteAngle.value = (+p.fluteAngle) * Math.PI / 180;
      u.uFluteDepth.value = (+p.fluteDepth) / 100;
      u.uFluteEdge.value = (+p.fluteEdge) / 100;

      u.uLiquidOn.value = p.liquidOn ? 1 : 0;
      u.uLiquidAmp.value = (+p.liquidAmp) / 100;
      u.uLiquidScale.value = +p.liquidScale;
      u.uLiquidChroma.value = (+p.liquidChroma) / 100;
      u.uLiquidDrift.value = (+p.liquidDrift) / 100;

      u.uPrismOn.value = p.prismOn ? 1 : 0;
      u.uPrismDisp.value = (+p.prismDisp) / 100;
      u.uPrismLens.value = (+p.prismLens) / 100;
      u.uPrismGloss.value = (+p.prismGloss) / 100;

      u.uFrostOn.value = p.frostOn ? 1 : 0;
      u.uFrostBlur.value = (+p.frostBlur) / 100;
      u.uFrostGrain.value = (+p.frostGrain) / 100;
      u.uFrostVignette.value = (+p.frostVignette) / 100;

      u.uTemp.value = (+p.temp) / 100;
      u.uContrast.value = (+p.contrast) / 100;
      u.uSat.value = (+p.sat) / 100;
    }

    function setBuffer(w, h) {
      buf.w = Math.max(2, Math.round(w));
      buf.h = Math.max(2, Math.round(h));
      renderer.setSize(buf.w, buf.h, false);
      u.uRes.value.set(buf.w, buf.h);
      u.uAspect.value = buf.w / buf.h;
      return { w: buf.w, h: buf.h };
    }

    function setTime(t) { u.uTime.value = t; }
    function setPointer(x, y, vel, press) {
      u.uPointer.value.set(x, y);
      if (vel !== undefined) u.uVel.value = vel;
      if (press !== undefined) u.uPress.value = press;
    }
    function setSplit(on, pos) {
      u.uSplitOn.value = on ? 1 : 0;
      if (pos !== undefined) u.uSplit.value = pos;
    }
    function setOutput(forceOpaque, bg) {
      u.uForceOpaque.value = forceOpaque ? 1 : 0;
      if (bg) u.uBgColor.value.set(bg[0], bg[1], bg[2]);
    }
    function setSeed(s) { u.uSeed.value = s; }
    function render() { renderer.render(scene, camera); }

    function isContextLost() {
      var gl = renderer.getContext();
      return !gl || gl.isContextLost();
    }

    // bind placeholder first
    makeTexture(ph);
    setBuffer(canvas.width || 1280, canvas.height || 720);

    return {
      renderer: renderer,
      uniforms: u,
      gl: renderer.getContext(),
      maxTex: maxTex,
      setSource: setSource,
      setBuffer: setBuffer,
      bufferSize: function () { return { w: buf.w, h: buf.h }; },
      setParams: setParams,
      setTime: setTime,
      setPointer: setPointer,
      setSplit: setSplit,
      setOutput: setOutput,
      setSeed: setSeed,
      render: render,
      isContextLost: isContextLost,
      dispose: function () {
        if (tex) tex.dispose();
        mesh.geometry.dispose();
        material.dispose();
        renderer.dispose();
      }
    };
  }

  global.RefractEngine = { isSupported: isSupported, create: create };
})(window);
