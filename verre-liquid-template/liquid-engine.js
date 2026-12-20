/* ══════════════════════════════════════════════════════════════════════
   VERRE — Liquid Cursor Engine  (Three.js r128 · MIT · vendored locally)

   • 2-pass ping-pong FBO momentum field
       pass 1  simPass      self-advection · 4-neighbour diffusion · dissipation
                            + aspect-corrected gaussian splat of pointer velocity
       pass 2  displayPass  refraction of the hero texture through the field,
                            RGB chromatic dispersion, champagne specular rim,
                            warm second-layer reveal, vignette + grain
   • Idle Auto-Cursor    Lissajous drift after 2.5 s without pointer input
   • Fallbacks           ?fallback=1 · no WebGL · float FBO unsupported → CSS layer
   • Reduced motion      prefers-reduced-motion: reduce → no drift, soft distortion

   Debug hook:  window.__VERRE__ = { mode, ready, frames, vel, idle, ... }
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  var V = global.__VERRE__ = {
    mode: 'boot',        // 'webgl' | 'reduced' | 'fallback'
    reduced: false,
    webgl: false,
    ready: false,
    frames: 0,
    vel: 0,              // pointer / drift speed, px per 60 fps frame
    pointer: { x: 0, y: 0, u: 0.5, v: 0.5 },
    idle: true,
    drift: true,
    strength: 1,
    simSize: [0, 0],
    renderSize: [0, 0],
    fallbackReason: ''
  };

  var VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position.xy, 0.0, 1.0);',
    '}'
  ].join('\n');

  /* ── Pass 1 · momentum field ───────────────────────────────────── */
  var SIM_FRAG = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D tPrev;',
    'uniform vec2 uMouse;',      // current pointer, uv (0..1, y up)
    'uniform vec2 uVel;',        // pointer delta this frame, uv units
    'uniform vec2 uTexel;',      // 1 / simSize
    'uniform float uAspect;',    // W / H
    'uniform float uRadius;',    // splat radius in viewport-height units
    'uniform float uDissipation;',
    'uniform float uDiffusion;',
    'uniform float uAdvect;',
    'uniform float uSplat;',
    'uniform float uClamp;',
    'void main() {',
    '  vec2 vel = texture2D(tPrev, vUv).xy;',
    '  vec2 hi = 1.0 - uTexel;',
    // self-advection — trace the fluid back along its own velocity
    '  vec2 advUv = clamp(vUv - vel * uAdvect, uTexel, hi);',
    '  vec2 adv = texture2D(tPrev, advUv).xy;',
    // diffusion — 4-neighbour average
    '  vec2 n = texture2D(tPrev, clamp(vUv + vec2(uTexel.x, 0.0), uTexel, hi)).xy;',
    '  vec2 s = texture2D(tPrev, clamp(vUv - vec2(uTexel.x, 0.0), uTexel, hi)).xy;',
    '  vec2 e = texture2D(tPrev, clamp(vUv + vec2(0.0, uTexel.y), uTexel, hi)).xy;',
    '  vec2 w = texture2D(tPrev, clamp(vUv - vec2(0.0, uTexel.y), uTexel, hi)).xy;',
    '  vec2 blur = (n + s + e + w) * 0.25;',
    '  vel = mix(adv, blur, uDiffusion) * uDissipation;',
    // gaussian splat — aspect corrected so the drop is a true circle on screen
    '  vec2 d = (vUv - uMouse) * vec2(uAspect, 1.0);',
    '  float g = exp(-dot(d, d) / (uRadius * uRadius));',
    '  vel += uVel * g * uSplat;',
    '  vel = clamp(vel, vec2(-uClamp), vec2(uClamp));',
    '  gl_FragColor = vec4(vel, 0.0, 1.0);',
    '}'
  ].join('\n');

  /* ── Pass 2 · refractive display ───────────────────────────────── */
  var DISPLAY_FRAG = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D tHero;',
    'uniform sampler2D tHeroB;',
    'uniform sampler2D tField;',
    'uniform vec2 uRes;',
    'uniform vec2 uTexA;',
    'uniform vec2 uTexB;',
    'uniform vec2 uFieldTexel;',
    'uniform float uTime;',
    'uniform float uStrength;',
    'uniform float uReveal;',
    'uniform float uFocal;',
    '',
    'vec2 coverUv(vec2 uv, vec2 res, vec2 tex, float focal) {',
    '  float rs = res.x / res.y;',
    '  float ts = tex.x / tex.y;',
    '  vec2 st = uv;',
    '  if (rs > ts) { st.y = 0.5 + (uv.y - 0.5) * (ts / rs); }',
    '  else { st.x = focal + (uv.x - 0.5) * (rs / ts); }',
    '  return st;',
    '}',
    'float fieldMag(vec2 uv) {',
    '  return length(texture2D(tField, clamp(uv, 0.002, 0.998)).xy);',
    '}',
    '',
    'void main() {',
    '  vec2 uv = vUv;',
    '  vec2 vel = texture2D(tField, uv).xy;',
    '  float speed = length(vel);',
    // follow the stream slightly downstream for a viscous, liquid trail
    '  vec2 flow = texture2D(tField, clamp(uv - vel * 1.4, 0.002, 0.998)).xy;',
    '  vec2 field = mix(vel, flow, 0.45);',
    '',
    '  float rs = uRes.x / uRes.y;',
    '  float ts = uTexA.x / uTexA.y;',
    '  vec2 sc = rs > ts ? vec2(1.0, ts / rs) : vec2(rs / ts, 1.0);',
    '  vec2 base = coverUv(uv, uRes, uTexA, uFocal);',
    '  vec2 off = field * uStrength * 2.6 * sc;',
    '',
    // RGB chromatic dispersion — three samples bent apart by the field
    '  float ca = 0.012 + 0.09 * clamp(speed * 24.0, 0.0, 1.0);',
    '  vec3 col;',
    '  col.r = texture2D(tHero, clamp(base + off * (1.0 + ca), 0.002, 0.998)).r;',
    '  col.g = texture2D(tHero, clamp(base + off, 0.002, 0.998)).g;',
    '  col.b = texture2D(tHero, clamp(base + off * (1.0 - ca), 0.002, 0.998)).b;',
    '',
    // warm second layer (furnace glow) revealed by motion
    '  vec2 baseB = coverUv(uv, uRes, uTexB, 0.5);',
    '  vec3 heroB = texture2D(tHeroB, clamp(baseB + off * 0.62, 0.002, 0.998)).rgb;',
    '  float reveal = smoothstep(0.0012, 0.02, speed) * uReveal;',
    '  col = mix(col, heroB, reveal * 0.28);',
    '  col += heroB * reveal * 0.15;',
    '',
    // champagne specular rim — where the field folds against itself
    '  vec2 tx = uFieldTexel * 2.0;',
    '  float gx = fieldMag(uv + vec2(tx.x, 0.0)) - fieldMag(uv - vec2(tx.x, 0.0));',
    '  float gy = fieldMag(uv + vec2(0.0, tx.y)) - fieldMag(uv - vec2(0.0, tx.y));',
    '  float rim = clamp(length(vec2(gx, gy)) * 14.0, 0.0, 1.0);',
    '  rim = pow(rim, 1.6) * clamp(uStrength, 0.0, 1.0);',
    '  vec3 champagne = vec3(0.784, 0.663, 0.494);',
    '  col += champagne * rim * 0.52;',
    '',
    // champagne glow proportional to local liquid speed
    '  float glow = clamp(speed * 30.0, 0.0, 1.0);',
    '  col += champagne * glow * glow * 0.10 * uStrength;',
    '',
    // vignette + fine grain
    '  vec2 q = uv - 0.5;',
    '  float vig = smoothstep(0.98, 0.30, length(q * vec2(1.08, 1.0)));',
    '  col *= mix(0.66, 1.0, vig);',
    '  float grain = fract(sin(dot(uv * uRes + uTime * 37.0, vec2(12.9898, 78.233))) * 43758.5453);',
    '  col += (grain - 0.5) * 0.022;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function shouldFallback() {
    if (location.protocol === 'file:') return 'file-protocol'; // WebGL cannot read local image pixels over file://
    if (/[?&]fallback=1\b/.test(location.search)) return 'query';
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return 'no-webgl';
    } catch (e) { return 'no-webgl'; }
    return '';
  }

  /**
   * VERRE_LIQUID.init({ canvas, heroMedia, heroEl, textureA, textureB, onReadout })
   */
  function init(opts) {
    var canvas = opts.canvas;
    var heroEl = opts.heroEl || canvas.parentElement;
    var heroMedia = opts.heroMedia || canvas.parentElement;
    var onReadout = opts.onReadout || function () {};
    var reduced = false;
    try { reduced = global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    V.reduced = reduced;

    var reason = shouldFallback();
    if (reason) { return startFallback(reason); }

    if (typeof global.THREE === 'undefined') { return startFallback('no-three'); }

    var renderer, gl;
    try {
      renderer = new global.THREE.WebGLRenderer({
        canvas: canvas, alpha: false, antialias: false, depth: false, stencil: false,
        powerPreference: 'high-performance'
      });
      gl = renderer.getContext();
    } catch (e) {
      return startFallback('renderer-failed');
    }

    // half-float render targets are required for the momentum field
    var isGL2 = renderer.capabilities.isWebGL2;
    var floatOK = isGL2
      ? !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'))
      : !!(renderer.extensions.get('OES_texture_half_float') && renderer.extensions.get('OES_texture_half_float_linear'));
    if (!floatOK) { return startFallback('no-float-fbo'); }

    var THREE = global.THREE;
    renderer.setClearColor(0x09090b, 1);

    /* ── scenes ── */
    var quad = new THREE.PlaneBufferGeometry(2, 2);
    var cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    var simScene = new THREE.Scene();
    var simMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: SIM_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tPrev: { value: null },
        uMouse: { value: new THREE.Vector2(.5, .5) },
        uVel: { value: new THREE.Vector2(0, 0) },
        uTexel: { value: new THREE.Vector2(1 / 256, 1 / 256) },
        uAspect: { value: 1.6 },
        uRadius: { value: 0.13 },
        uDissipation: { value: 0.96 },
        uDiffusion: { value: 0.07 },
        uAdvect: { value: 0.9 },
        uSplat: { value: 1.0 },
        uClamp: { value: 0.16 }
      }
    });
    simScene.add(new THREE.Mesh(quad, simMat));

    var dispScene = new THREE.Scene();
    var dispMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: DISPLAY_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tHero: { value: null },
        tHeroB: { value: null },
        tField: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTexA: { value: new THREE.Vector2(1493, 640) },
        uTexB: { value: new THREE.Vector2(1344, 756) },
        uFieldTexel: { value: new THREE.Vector2(1 / 256, 1 / 256) },
        uTime: { value: 0 },
        uStrength: { value: reduced ? 0.32 : 1.0 },
        uReveal: { value: reduced ? 0.35 : 1.0 },
        uFocal: { value: 0.62 },
        uFocalB: { value: 0.5 }
      }
    });
    dispScene.add(new THREE.Mesh(quad, dispMat));

    /* ── render targets (ping-pong) ── */
    var SIM_W = 288, simW = 288, simH = 160;
    var rtType = THREE.HalfFloatType;
    var rtOpts = {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat, type: rtType, depthBuffer: false, stencilBuffer: false
    };
    var rtA = new THREE.WebGLRenderTarget(simW, simH, rtOpts);
    var rtB = new THREE.WebGLRenderTarget(simW, simH, rtOpts);
    [rtA, rtB].forEach(function (rt) {
      rt.texture.wrapS = rt.texture.wrapT = THREE.ClampToEdgeWrapping;
      rt.texture.generateMipmaps = false;
    });

    /* ── state ── */
    var W = 1, H = 1, dpr = 1;
    var visible = true, running = false, rafId = 0;
    var lastT = 0, driftT = 0.7;
    var ptrX = 0, ptrY = 0;                 // viewport px relative to hero
    var seen = false, lastMove = -1e9, pressed = false;
    var simU = 0.62, simV = 0.5;            // simulated pointer, uv (y up)
    var hasUV = false;
    var velSmooth = 0;                      // momentum readout — lingers, then decays
    var texA = null, texB = null, assetsReady = false;
    var IDLE_MS = 2500;
    var FOCAL = 0.62;

    /* ── pointer events ── */
    function onPointerMove(e) {
      var r = heroEl.getBoundingClientRect();
      ptrX = e.clientX - r.left;
      ptrY = e.clientY - r.top;
      seen = true;
      lastMove = performance.now();
      if (e.pointerType === 'touch') lastMove = performance.now();
    }
    function onPointerDown(e) {
      var r = heroEl.getBoundingClientRect();
      ptrX = e.clientX - r.left; ptrY = e.clientY - r.top;
      seen = true; lastMove = performance.now(); pressed = true;
    }
    function onPointerUp() { pressed = false; }
    function onPointerLeave() { lastMove = -1e9; pressed = false; }
    global.addEventListener('pointermove', onPointerMove, { passive: true });
    global.addEventListener('pointerdown', onPointerDown, { passive: true });
    global.addEventListener('pointerup', onPointerUp, { passive: true });
    global.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);

    /* ── resize ── */
    function resize() {
      var rect = heroEl.getBoundingClientRect();
      var w = Math.max(1, Math.round(rect.width || global.innerWidth));
      var h = Math.max(1, Math.round(rect.height || global.innerHeight));
      dpr = Math.min(global.devicePixelRatio || 1, 1.75);
      if (w === W && h === H && renderer.getPixelRatio() === dpr) return;
      W = w; H = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);

      // simulation grid — keep the long edge at SIM_W
      var scale = SIM_W / Math.max(W, H);
      simW = Math.max(128, Math.round(W * scale));
      simH = Math.max(128, Math.round(H * scale));
      rtA.setSize(simW, simH);
      rtB.setSize(simW, simH);
      simMat.uniforms.uTexel.value.set(1 / simW, 1 / simH);
      simMat.uniforms.uAspect.value = W / H;
      dispMat.uniforms.uRes.value.set(W, H);
      dispMat.uniforms.uFieldTexel.value.set(1 / simW, 1 / simH);
      // on narrow phones keep the objects (right-of-centre) in frame
      FOCAL = W / H < 1.0 ? 0.615 : 0.62;
      dispMat.uniforms.uFocal.value = FOCAL;
      V.simSize = [simW, simH];
      V.renderSize = [W, H];
      hasUV = false;
    }
    global.addEventListener('resize', resize, { passive: true });
    resize();

    /* ── textures ── */
    var loader = new THREE.TextureLoader();
    function loadTex(url, onDone) {
      loader.load(url, function (t) {
        t.minFilter = THREE.LinearFilter;
        t.magFilter = THREE.LinearFilter;
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        t.generateMipmaps = false;
        onDone(t);
      }, undefined, function () { startFallback('texture-load'); });
    }
    loadTex(opts.textureA, function (t) {
      texA = t;
      dispMat.uniforms.tHero.value = t;
      dispMat.uniforms.uTexA.value.set(t.image.width, t.image.height);
      checkAssets();
    });
    loadTex(opts.textureB, function (t) {
      texB = t;
      dispMat.uniforms.tHeroB.value = t;
      dispMat.uniforms.uTexB.value.set(t.image.width, t.image.height);
      checkAssets();
    });
    function checkAssets() {
      if (texA && texB && !assetsReady) {
        assetsReady = true;
        V.ready = true;
        if (!running) { running = true; lastT = performance.now(); rafId = requestAnimationFrame(frame); }
      }
    }

    /* ── visibility ── */
    try {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }, { threshold: 0 });
      io.observe(heroEl);
    } catch (e) { visible = true; }

    /* ── main loop ── */
    var prevVelPx = 0;

    function frame(now) {
      rafId = requestAnimationFrame(frame);
      if (!assetsReady) return;
      var dt = Math.min(Math.max((now - lastT) / 1000, 0.001), 0.05);
      lastT = now;
      if (!visible || document.hidden) return;

      var idle = !seen || (now - lastMove) > IDLE_MS;
      V.idle = idle;
      V.drift = !reduced;

      var u, v;
      if (idle && !reduced) {
        // Idle Auto-Cursor — a slow figure-8 drift around the objects
        driftT += dt * 0.55;
        u = FOCAL + 0.135 * Math.sin(driftT * 1.0);
        v = 0.47 + 0.17 * Math.sin(driftT * 2.0 + 0.4) * 0.82;
      } else if (idle) {
        // reduced motion, idle: hold the pointer still — no auto drift
        u = simU; v = simV;
      } else {
        u = ptrX / W;
        v = 1 - ptrY / H;
      }

      if (!hasUV) { simU = u; simV = v; hasUV = true; }

      var du = u - simU, dv = v - simV;
      simU = u; simV = v;
      // clamp single-frame spikes (tab switch, pointer teleport)
      var maxStep = 0.08;
      if (Math.abs(du) > maxStep || Math.abs(dv) > maxStep) { du = 0; dv = 0; }

      var gain = idle ? 0.55 : (pressed ? 1.5 : 1.0);
      var velPxFrame = Math.sqrt(Math.pow(du * W, 2) + Math.pow(dv * H, 2)) / Math.max(dt * 60, 0.2);
      // the readout holds momentum briefly, then decays like the field itself
      velSmooth = Math.max(velPxFrame, velSmooth * Math.pow(0.9, dt * 60));
      V.vel = Math.round(velSmooth * 100) / 100;
      V.pointer.x = Math.round(u * W); V.pointer.y = Math.round((1 - v) * H);
      V.pointer.u = u; V.pointer.v = v;

      /* pass 1 — sim */
      simMat.uniforms.tPrev.value = rtA.texture;
      simMat.uniforms.uMouse.value.set(u, v);
      simMat.uniforms.uVel.value.set(du * gain, dv * gain);
      simMat.uniforms.uSplat.value = idle ? 0.95 : 1.0;
      renderer.setRenderTarget(rtB);
      renderer.render(simScene, cam);

      /* pass 2 — display */
      dispMat.uniforms.tField.value = rtB.texture;
      dispMat.uniforms.uTime.value = now / 1000;
      renderer.setRenderTarget(null);
      renderer.render(dispScene, cam);

      // swap
      var tmp = rtA; rtA = rtB; rtB = tmp;

      V.frames++;
      V.webgl = true;
      V.mode = reduced ? 'reduced' : 'webgl';
      V.strength = reduced ? 0.32 : 1.0;
      onReadout(V.vel, V.pointer.x, V.pointer.y, idle);
      prevVelPx = velPxFrame;
    }

    /* ── CSS fallback ── */
    function startFallback(why) {
      V.mode = 'fallback';
      V.webgl = false;
      V.fallbackReason = why || 'fallback';
      V.strength = 0;
      document.documentElement.classList.add('is-fallback');
      try { if (rafId) cancelAnimationFrame(rafId); } catch (e) {}

      var w = 1, h = 1, lx = 0, ly = 0, has = false, seen2 = false, lastMove2 = -1e9;
      var x = 0, y = 0, sx = 0, sy = 0, t0 = performance.now(), dr = 0.4, fbVel = 0;

      function measure() {
        var r = heroEl.getBoundingClientRect();
        w = Math.max(1, r.width || global.innerWidth);
        h = Math.max(1, r.height || global.innerHeight);
      }
      measure();
      global.addEventListener('resize', measure, { passive: true });

      function fbFrame(now) {
        requestAnimationFrame(fbFrame);
        if (document.hidden) return;
        var dt = Math.min(Math.max((now - t0) / 1000, 0.001), 0.05);
        t0 = now;
        var idle = !seen2 || (now - lastMove2) > 2500;
        V.idle = idle;
        var tu, tv;
        if (idle && !reduced) {
          dr += dt * 0.55;
          x = (0.62 + 0.14 * Math.sin(dr)) * w;
          y = (0.5 + 0.16 * Math.sin(dr * 2.0)) * h;
        } else {
          x = lx; y = ly;
        }
        if (!has) { sx = x; sy = y; has = true; }
        var k = 1 - Math.exp(-dt * 12);
        var nx = sx + (x - sx) * k, ny = sy + (y - sy) * k;
        var sp = Math.sqrt(Math.pow(nx - sx, 2) + Math.pow(ny - sy, 2)) / Math.max(dt * 60, 0.2);
        sx = nx; sy = ny;
        fbVel = Math.max(sp, fbVel * Math.pow(0.9, dt * 60));
        V.vel = Math.round(fbVel * 100) / 100;
        V.pointer.x = Math.round(sx); V.pointer.y = Math.round(sy);
        V.frames++;

        if (!reduced) {
          // gentle glass-sheen parallax
          var px = ((sx / w) - 0.5) * -22;
          var py = ((sy / h) - 0.5) * -14;
          heroMedia.style.setProperty('--par-x', px.toFixed(2));
          heroMedia.style.setProperty('--par-y', py.toFixed(2));
        }
        onReadout(V.vel, Math.round(sx), Math.round(sy), idle);
      }

      global.addEventListener('pointermove', function (e) {
        var r = heroEl.getBoundingClientRect();
        lx = e.clientX - r.left; ly = e.clientY - r.top;
        seen2 = true; lastMove2 = performance.now();
      }, { passive: true });
      document.addEventListener('mouseleave', function () { lastMove2 = -1e9; });

      V.ready = true;
      requestAnimationFrame(fbFrame);
    }
  }

  global.VERRE_LIQUID = { init: init };
})(window);
