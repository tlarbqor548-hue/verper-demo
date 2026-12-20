/* ══════════════════════════════════════════════════════════════════════
   REED — Fluted Glass Engine  (Three.js r128 · MIT · vendored locally)

   • Real-time reeded / fluted glass — a vertical rib lens array. Every rib
     computes a cylindrical lens slope, bends the sampled UV (Snell-style
     refraction), splits RGB chromatically and lays a warm bronze specular
     band + groove shadow over the plate.
   • Pointer   — light band follows pointer X; proximity & velocity add local
     bend + shimmer; press-and-drag widens the ribs (uOpen) and clears the
     glass back toward the raw plate.
   • Idle      — a slow breathing wave sweeps across the ribs on first load
     and whenever the pointer rests.
   • Controls  — REED.setGlass('0.4' | '1.0' | 'raw')
                 REED.setRibs('bold' | 'std' | 'fine')
                 REED.setMotion(true | false)
   • Fallback  — ?fallback=1 · no WebGL · file:// → CSS ribbed overlay with
                 pointer parallax (console-clean).
   • Reduced   — prefers-reduced-motion: reduce → one static glass pass.

   Debug hook:  window.__REED__ = { mode, ready, frames, ribs, strength, ... }
   ══════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  var document = global.document;

  /* ── global state (exposed for QA + UI) ─────────────────────────── */
  var R = global.__REED__ = {
    mode: 'boot',          // 'webgl' | 'fallback'
    webgl: false,
    ready: false,
    reduced: false,
    frames: 0,
    instances: 0,
    active: 0,
    glass: 1.0,            // 1.0 · 0.4 · 0 (raw)
    glassMode: '1.0',      // '1.0' | '0.4' | 'RAW'
    ribsPreset: 'std',     // 'bold' | 'std' | 'fine'
    heroRibs: 0,           // effective rib count per viewport-height (hero)
    heroRibsAcross: 0,     // approximate ribs across hero width
    heroStrength: 1,
    heroAngle: 0,
    pointer: { x: 0, y: 0, u: 0.5, v: 0.5, vel: 0 },
    motion: true,
    idle: true,
    reason: '',
    ui: {
      indexOpen: false,
      lightboxOpen: false,
      lightboxWork: null,
      lightboxView: 'glass',
      formState: 'idle',
      formRef: ''
    }
  };

  var RIB_SCALE = { bold: 0.66, std: 1.0, fine: 1.46 };
  var GLASS_VALUE = { '1.0': 1.0, '0.4': 0.4, 'raw': 0.0, 'RAW': 0.0 };

  var instances = [];
  var heroInst = null;
  var lbInst = null;
  var booted = false;
  var rafId = 0;
  var lastT = 0;
  var phase = 0;
  var idleFactor = 1;           // starts at 1 → slow wave greets the first load
  var lastPointerTime = -1e9;
  var dprCap = 1.5;

  /* ── Shaders ────────────────────────────────────────────────────── */
  var VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position.xy, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FRAG = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D tImg;',
    'uniform float uTime;',
    'uniform float uAspect;',
    'uniform float uImgAspect;',
    'uniform vec2  uFocus;',
    'uniform float uParallax;',
    'uniform float uRibs;',
    'uniform float uAngle;',
    'uniform float uStrength;',
    'uniform float uBend;',
    'uniform float uBreathe;',
    'uniform float uPhase;',
    'uniform vec2  uPointer;',
    'uniform float uVel;',
    'uniform float uOpen;',
    'uniform float uPulse;',
    'uniform float uSpec;',
    'uniform float uGrain;',
    'uniform float uVignette;',
    '',
    'float hash(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    '/* cover-fitted sampling of the plate (keeps aspect, honours focus + parallax) */',
    'vec3 cover(vec2 p) {',
    '  vec2 span = uAspect > uImgAspect ? vec2(1.0, uImgAspect / uAspect) : vec2(uAspect / uImgAspect, 1.0);',
    '  vec2 f = clamp(uFocus, span * 0.5, 1.0 - span * 0.5);',
    '  vec2 t = f + (p - 0.5) * span;',
    '  t.y += uParallax * span.y * 0.30;',
    '  t = clamp(t, vec2(0.0015), vec2(0.9985));',
    '  return texture2D(tImg, t).rgb;',
    '}',
    '',
    'void main() {',
    '  vec2 uv = vUv;',
    '  float str = uStrength;',
    '',
    '  /* rib space — rotate so the rib axis follows uAngle */',
    '  vec2 a = (uv - 0.5) * vec2(uAspect, 1.0);',
    '  float ca = cos(uAngle);',
    '  float sa = sin(uAngle);',
    '  vec2 r = vec2(a.x * ca + a.y * sa, -a.x * sa + a.y * ca);',
    '  float ribs = uRibs * (1.0 - 0.70 * uOpen);',
    '  float q = r.x * ribs;',
    '  float id = floor(q);',
    '  float s = fract(q) * 2.0 - 1.0;',          /* -1 .. 1 across one rib */
    '',
    '  /* idle breathing wave travelling along the ribs */',
    '  float breath = 0.5 + 0.5 * sin(q * 0.21 - uPhase * 0.85 + r.y * 1.7);',
    '  float strL = str * (0.86 + 0.30 * breath * uBreathe);',
    '  float pw = sin(q * 0.42 - uPhase * 3.2 + r.y * 2.4) * uPulse;',
    '',
    '  /* pointer proximity & velocity */',
    '  vec2 pd = (uv - uPointer) * vec2(uAspect, 1.0);',
    '  float prox = exp(-dot(pd, pd) * 4.2);',
    '  float loc = 1.0 + prox * (0.5 + 0.9 * uVel);',
    '  strL *= loc * (1.0 - 0.62 * uOpen);',
    '',
    '  /* flute lens slope — informational; the refraction below is a continuous fold */',
    '  float slope = -s * (1.0 + 0.85 * s * s);',
    '',
    '  /* continuous lens-array refraction: each rib sweeps the scene through a sine fold',
    '     (no seam jump — image content folds gracefully inside every flute) */',
    '  float f = fract(q);',
    '  float wav = 0.60 * sin(r.y * 2.1 + uPhase * 0.35) * uBreathe;',
    '  float dq = -0.40 * sin(6.28318 * f + wav) * strL * uBend;',
    '  dq += (pw * 0.18 + 0.035 * sin(r.y * 3.1 + q * 1.7 + uPhase * 0.22) * uBreathe) * min(uStrength, 1.0);',
    '',
    '  /* chromatic dispersion + a soft 3-tap lens blur along the rib axis */',
    '  vec2 dir = vec2(ca / uAspect, sa) / ribs;',
    '  float soft = 0.16 * strL * uBend;',
    '  vec2 offG = dir * dq;',
    '  vec2 offR = dir * (dq * 1.09 + 0.022 * s * strL);',
    '  vec2 offB = dir * (dq * 0.91 - 0.022 * s * strL);',
    '',
    '  vec3 col;',
    '  col.r = cover(uv + offR).r;',
    '  col.g = (cover(uv + offG).g + cover(uv + dir * (dq - soft)).g + cover(uv + dir * (dq + soft)).g) / 3.0;',
    '  col.b = cover(uv + offB).b;',
    '',
    '  /* bronze specular band, edge sliver, groove shadow */',
    '  float lp = mix(-0.40, 0.40, uPointer.x) + 0.14 * sin(uPhase * 0.21 + id * 0.37 * uBreathe);',
    '  float bt = (s - lp) / 0.24;',
    '  float band = exp(-bt * bt);',
    '  float sliver = smoothstep(0.78, 0.92, abs(s)) * (1.0 - smoothstep(0.92, 1.0, abs(s)));',
    '  float seam = smoothstep(0.93, 1.0, abs(s));',
    '  float specMask = uSpec * (1.0 - 0.8 * uOpen) * min(uStrength, 1.0);',
    '  vec3 bronze = vec3(0.69, 0.545, 0.404);',
    '  float luma = dot(col, vec3(0.299, 0.587, 0.114));',
    '  col += bronze * (band * 0.20 + sliver * 0.11) * specMask * (0.40 + 1.0 * luma) * (1.0 + prox * (0.5 + uVel));',
    '  col *= 1.0 - seam * 0.46 * min(strL, 1.2) * (1.0 - 0.5 * uOpen);',
    '',
    '  /* gentle sage tint in the glass, vignette, film grain */',
    '  col = mix(col, col * vec3(0.94, 1.0, 0.95), 0.18 * min(str, 1.0));',
    '  vec2 vd = (uv - 0.5) * vec2(uAspect * 0.82, 1.0);',
    '  float vg = smoothstep(1.05, 0.34, length(vd));',
    '  col *= mix(1.0 - uVignette, 1.0, vg);',
    '  float n = hash(gl_FragCoord.xy + fract(uTime * 0.37) * 113.0) - 0.5;',
    '  col += n * uGrain;',
    '',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  /* ── helpers ────────────────────────────────────────────────────── */
  function num(v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function now() { return global.performance && performance.now ? performance.now() : Date.now(); }

  function detectReason() {
    try {
      if (global.location && global.location.protocol === 'file:') return 'file://';
      if (/[?&]fallback=1(&|$)/.test(global.location.search || '')) return 'forced (?fallback=1)';
    } catch (e) { /* ignore */ }
    if (!THREE || !THREE.WebGLRenderer) return 'three.js missing';
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return 'WebGL unavailable';
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    } catch (e2) { return 'WebGL probe failed'; }
    return '';
  }

  function detectReduced() {
    try {
      return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  }

  /* ── CSS fallback layer ─────────────────────────────────────────── */
  function applyFallbackVars(canvas) {
    var host = canvas.parentElement;
    if (!host) return;
    var ribs = num(canvas.getAttribute('data-ribs'), 38) * RIB_SCALE[R.ribsPreset];
    var angle = num(canvas.getAttribute('data-angle'), 0);
    var h = host.clientHeight || 600;
    var w = h / Math.max(8, ribs);
    host.style.setProperty('--rib-w', clamp(w, 6, 64).toFixed(1) + 'px');
    host.style.setProperty('--rib-angle', angle.toFixed(1) + 'deg');
    host.classList.add('is-fallback');
    var img = host.querySelector('.reed__img, .strip__img');
    if (img) {
      var f = (canvas.getAttribute('data-focus') || '0.5,0.5').split(',');
      img.style.setProperty('--focus', (num(f[0], 0.5) * 100).toFixed(1) + '% ' + (num(f[1], 0.5) * 100).toFixed(1) + '%');
    }
    canvas.style.display = 'none';
  }

  function fallbackPointer(canvas, e) {
    var host = canvas.parentElement;
    if (!host) return;
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) rect = host.getBoundingClientRect();
    if (rect.width && rect.height) {
      var u = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      var v = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
      host.style.setProperty('--mx', ((u - 0.5) * 2).toFixed(3));
      host.style.setProperty('--my', ((v - 0.5) * 2).toFixed(3));
      var ribW = parseFloat(host.style.getPropertyValue('--rib-w')) || 24;
      host.style.setProperty('--glass-x', ((u - 0.5) * ribW * -3).toFixed(1) + 'px');
      if (heroInst === null && host.classList.contains('reed') && host.closest('.hero')) {
        R.pointer.x = e.clientX; R.pointer.y = e.clientY; R.pointer.u = u; R.pointer.v = v;
      }
    }
  }

  function setupFallback(selector) {
    var list = (selector || document).querySelectorAll('canvas[data-reed-canvas]');
    Array.prototype.forEach.call(list, function (canvas) {
      applyFallbackVars(canvas);
      var host = canvas.parentElement;
      var scope = canvas.closest('[data-reed-scope]') || host;
      if (scope && !scope.__reedFb) {
        scope.__reedFb = true;
        scope.addEventListener('pointermove', function (e) { fallbackPointer(canvas, e); }, { passive: true });
      }
    });
  }

  function refreshFallbackVars() {
    var list = document.querySelectorAll('canvas[data-reed-canvas]');
    Array.prototype.forEach.call(list, function (canvas) { applyFallbackVars(canvas); });
  }

  /* ── WebGL instance ─────────────────────────────────────────────── */
  function makeInstance(canvas) {
    var host = canvas.parentElement;
    var opts = {
      src: canvas.getAttribute('data-src'),
      ribs: num(canvas.getAttribute('data-ribs'), 38),
      angleDeg: num(canvas.getAttribute('data-angle'), 0),
      strength: num(canvas.getAttribute('data-strength'), 1),
      bend: num(canvas.getAttribute('data-bend'), 1),
      focus: (canvas.getAttribute('data-focus') || '0.5,0.5').split(',').map(function (v) { return num(v, 0.5); }),
      spec: num(canvas.getAttribute('data-spec'), 1),
      grain: num(canvas.getAttribute('data-grain'), 0.032),
      vignette: num(canvas.getAttribute('data-vignette'), 0.4),
      speed: num(canvas.getAttribute('data-speed'), 1),
      hoverOnly: canvas.hasAttribute('data-reed-hover'),
      manual: canvas.hasAttribute('data-reed-manual'),
      drag: canvas.hasAttribute('data-reed-drag')
    };

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance'
      });
    } catch (e) {
      R.reason = 'renderer: ' + (e && e.message ? e.message : 'failed');
      return null;
    }
    renderer.setClearColor(0x131614, 1);

    var uniforms = {
      tImg: { value: null },
      uTime: { value: 0 },
      uAspect: { value: 1.6 },
      uImgAspect: { value: 0.75 },
      uFocus: { value: new THREE.Vector2(opts.focus[0], opts.focus[1]) },
      uParallax: { value: 0 },
      uRibs: { value: opts.ribs },
      uAngle: { value: opts.angleDeg * Math.PI / 180 },
      uStrength: { value: opts.strength },
      uBend: { value: opts.bend },
      uBreathe: { value: 0 },
      uPhase: { value: 0 },
      uPointer: { value: new THREE.Vector2(0.5, 0.56) },
      uVel: { value: 0 },
      uOpen: { value: 0 },
      uPulse: { value: 0 },
      uSpec: { value: opts.spec },
      uGrain: { value: opts.grain },
      uVignette: { value: opts.vignette }
    };

    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false
    });
    var scene = new THREE.Scene();
    var cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

    var inst = {
      id: instances.length + 1,
      canvas: canvas,
      host: host,
      scope: canvas.closest('[data-reed-scope]') || host,
      opts: opts,
      renderer: renderer,
      scene: scene,
      cam: cam,
      mat: mat,
      uniforms: uniforms,
      ribsBase: opts.ribs,
      angle: opts.angleDeg * Math.PI / 180,
      strengthBase: opts.strength,
      localMul: 1,
      bend: opts.bend,
      focus: opts.focus.slice(),
      spec: opts.spec,
      grain: opts.grain,
      vignette: opts.vignette,
      speed: opts.speed,
      hoverOnly: opts.hoverOnly,
      manual: opts.manual,
      drag: opts.drag,
      visible: true,
      hovering: false,
      hoveringUntil: 0,
      loaded: false,
      live: false,
      frames: 0,
      aspect: 1.6,
      imgAspect: 0.75,
      dirty: true,
      staticDone: false,
      time: Math.random() * 40,
      phase0: Math.random() * 6.28,
      pu: 0.5, pv: 0.56, tu: 0.5, tv: 0.56,
      vel: 0, velTarget: 0,
      open: 0, dragOn: false,
      pulse: 0,
      breathe: 1,
      parallax: 0,
      parallaxTarget: 0,
      tex: null,
      resizeObs: null
    };
    inst.uniforms.uImgAspect.value = inst.imgAspect;

    function onPointerMove(e) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var u = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      var v = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
      var du = u - inst.tu, dv = v - inst.tv;
      inst.tu = u; inst.tv = v;
      var sp = Math.sqrt(du * du + dv * dv);
      inst.velTarget = Math.max(inst.velTarget, clamp(sp * 26, 0, 1));
      lastPointerTime = now();
      R.idle = false;
      R.pointer.x = e.clientX; R.pointer.y = e.clientY; R.pointer.u = u; R.pointer.v = v;
    }
    function onPointerDown(e) {
      if (e.target && e.target.closest && e.target.closest('.ctl, .hud, button, a')) {
        if (!inst.manual && !inst.hoverOnly) return;
      }
      inst.pulse = Math.max(inst.pulse, 0.85);
      if (inst.drag) inst.dragOn = true;
      lastPointerTime = now();
    }
    function onPointerUp() { inst.dragOn = false; }
    function onLeave() { inst.dragOn = false; inst.velTarget = 0; }

    if (inst.scope) {
      inst.scope.addEventListener('pointermove', onPointerMove, { passive: true });
      inst.scope.addEventListener('pointerdown', onPointerDown, { passive: true });
      inst.scope.addEventListener('pointerup', onPointerUp, { passive: true });
      inst.scope.addEventListener('pointercancel', onPointerUp, { passive: true });
      inst.scope.addEventListener('pointerleave', onLeave, { passive: true });
    }

    if (inst.hoverOnly && host) {
      /* hover state is driven by the UI layer through REED.setHover(canvas, on) */
      inst.hoveringUntil = 0;
    }

    function fit() {
      var cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (!cw || !ch) return;
      var dpr = Math.min(global.devicePixelRatio || 1, dprCap);
      var w = Math.round(cw * dpr), h = Math.round(ch * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        renderer.setPixelRatio(1);
        renderer.setSize(w, h, false);
      }
      inst.aspect = cw / ch;
      inst.dirty = true;
      inst.staticDone = false;
    }
    inst.fit = fit;

    var loadTexture = function (src, first) {
      inst.loaded = false;
      inst.live = false;
      if (host) host.classList.remove('is-webgl');
      var loader = new THREE.TextureLoader();
      loader.load(src, function (tex) {
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.generateMipmaps = false;
        if (inst.tex && inst.tex !== tex) inst.tex.dispose();
        inst.tex = tex;
        uniforms.tImg.value = tex;
        inst.opts.src = src;
        inst.src = src;
        var im = tex.image;
        if (im && im.width && im.height) {
          inst.imgAspect = im.width / im.height;
          uniforms.uImgAspect.value = inst.imgAspect;
        }
        inst.loaded = true;
        inst.dirty = true;
        inst.staticDone = false;
        if (first) fit();
      }, undefined, function () {
        inst.loaded = false;
        R.reason = 'texture: ' + src;
      });
    };
    inst.loadTexture = loadTexture;
    loadTexture(opts.src, true);

    if (global.ResizeObserver) {
      inst.resizeObs = new ResizeObserver(function () { fit(); });
      inst.resizeObs.observe(canvas);
    }

    if (global.IntersectionObserver && !inst.manual) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var was = inst.visible;
          inst.visible = en.isIntersecting || inst.hoverOnly;
          if (inst.visible && !was) { inst.pulse = Math.max(inst.pulse, 0.55); inst.staticDone = false; }
        });
      }, { rootMargin: '12% 0px 12% 0px', threshold: 0 });
      io.observe(canvas);
    }

    instances.push(inst);
    R.instances = instances.length;
    return inst;
  }

  /* ── texture swap for the lightbox ──────────────────────────────── */
  function configureForWork(inst, work) {
    inst.focus = [work.focus[0], work.focus[1]];
    inst.ribsBase = work.ribs;
    inst.angle = work.angle * Math.PI / 180;
    inst.uniforms.uFocus.value.set(work.focus[0], work.focus[1]);
    inst.pulse = 0.9;
    inst.dirty = true;
    inst.staticDone = false;
  }

  /* ── render loop ────────────────────────────────────────────────── */
  function frame(t) {
    rafId = global.requestAnimationFrame(frame);
    if (!lastT) lastT = t;
    var dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000));
    lastT = t;
    step(dt);
  }

  function step(dt) {
    var reduced = R.reduced;
    var motion = R.motion && !reduced;

    /* global idle envelope */
    var idleMs = now() - lastPointerTime;
    var targetIdle = (motion && idleMs > 1800) ? 1 : 0.14;
    idleFactor += (targetIdle - idleFactor) * Math.min(1, dt * 1.1);
    R.idle = idleMs > 1800;

    /* global phase advances with time + a little extra from pointer energy */
    if (motion) phase += dt * (0.55 + idleFactor * 0.35);

    /* pointer readout */
    var velGlobal = 0;
    var activeCount = 0;

    for (var i = 0; i < instances.length; i++) {
      var inst = instances[i];
      if (inst.hoverOnly) {
        if (inst.hovering && now() > inst.hoveringUntil) {
          inst.hovering = false;
          if (inst.host) inst.host.classList.remove('is-live');
        }
      }

      var shouldRender = inst.loaded && (inst.manual ? inst.visible : inst.visible) && (!inst.hoverOnly || inst.hovering);
      if (!shouldRender) continue;
      if (reduced && inst.staticDone && !inst.dirty) continue;

      activeCount++;

      /* pointer smoothing / decay */
      inst.pu += (inst.tu - inst.pu) * Math.min(1, dt * 7);
      inst.pv += (inst.tv - inst.pv) * Math.min(1, dt * 7);
      inst.vel += (inst.velTarget - inst.vel) * Math.min(1, dt * 9);
      inst.velTarget *= Math.exp(-dt * 3.4);
      velGlobal = Math.max(velGlobal, inst.vel);

      /* drag open */
      var openTarget = (inst.drag && inst.dragOn && !reduced) ? 1 : 0;
      inst.open += (openTarget - inst.open) * Math.min(1, dt * 5.5);

      /* pulse decay */
      if (inst.pulse > 0) inst.pulse = Math.max(0, inst.pulse - dt * 1.15);

      /* parallax smoothing */
      inst.parallax += (inst.parallaxTarget - inst.parallax) * Math.min(1, dt * 4);

      /* time */
      if (motion) inst.time += dt;
      var breatheTarget = reduced ? 0 : (inst.hoverOnly ? (motion ? 1 : 0) : (motion ? idleFactor : 0));
      inst.breathe += (breatheTarget - inst.breathe) * Math.min(1, dt * 2.4);

      var u = inst.uniforms;
      u.uTime.value = inst.time;
      u.uPhase.value = inst.time * 0.62 * inst.speed + inst.phase0;
      u.uBreathe.value = inst.breathe;
      u.uStrength.value = R.glass * inst.strengthBase * inst.localMul;
      u.uRibs.value = inst.ribsBase * RIB_SCALE[R.ribsPreset];
      u.uAngle.value = inst.angle;
      u.uBend.value = inst.bend;
      u.uOpen.value = inst.open;
      u.uPointer.value.set(inst.pu, inst.pv);
      u.uVel.value = inst.vel;
      u.uPulse.value = inst.pulse;
      u.uParallax.value = inst.parallax;
      u.uFocus.value.set(inst.focus[0], inst.focus[1]);
      u.uSpec.value = inst.spec;
      u.uGrain.value = inst.grain;
      u.uVignette.value = inst.vignette;
      u.uAspect.value = inst.aspect;
      u.uImgAspect.value = inst.imgAspect;

      inst.renderer.render(inst.scene, inst.cam);
      inst.frames++;
      R.frames++;
      inst.dirty = false;
      if (reduced) inst.staticDone = true;

      if (!inst.live && inst.frames >= 1) {
        inst.live = true;
        if (inst.host) inst.host.classList.add('is-webgl');
      }
      if (inst === heroInst && !R.ready) {
        R.ready = true;
      }
    }

    R.active = activeCount;

    if (heroInst) {
      var hu = heroInst.uniforms;
      R.heroRibs = Math.round(hu.uRibs.value);
      R.heroRibsAcross = Math.round(hu.uRibs.value * heroInst.aspect);
      R.heroStrength = Math.round(hu.uStrength.value * 100) / 100;
      R.heroAngle = Math.round(heroInst.angle * 180 / Math.PI);
    }
    R.pointer.vel = Math.round(velGlobal * 100) / 100;
  }

  /* ── boot ───────────────────────────────────────────────────────── */
  function boot() {
    if (booted) return;
    booted = true;
    R.reduced = detectReduced();
    var reason = detectReason();

    if (reason) {
      R.mode = 'fallback';
      R.webgl = false;
      R.reason = reason;
      R.ready = true;
      if (document.documentElement) document.documentElement.classList.add('is-fallback');
      setupFallback(document);
      global.addEventListener('resize', refreshFallbackVars);
      return;
    }

    R.mode = 'webgl';
    R.webgl = true;
    if (document.documentElement) document.documentElement.classList.add('is-webgl');

    var canvases = document.querySelectorAll('canvas[data-reed-canvas]');
    Array.prototype.forEach.call(canvases, function (canvas) {
      if (canvas.hasAttribute('data-reed-lazy')) return;
      var inst = makeInstance(canvas);
      if (!inst) return;
      if (canvas.hasAttribute('data-reed-hero')) heroInst = inst;
      if (canvas.hasAttribute('data-reed-lightbox')) lbInst = inst;
    });

    /* safety: if the hero instance could not be created at all, fall back to CSS */
    if (!heroInst && !instances.length) {
      R.mode = 'fallback';
      R.webgl = false;
      R.reason = R.reason || 'no instance';
      if (document.documentElement) {
        document.documentElement.classList.remove('is-webgl');
        document.documentElement.classList.add('is-fallback');
      }
      setupFallback(document);
      return;
    }

    global.addEventListener('resize', function () {
      for (var i = 0; i < instances.length; i++) instances[i].fit();
    });

    rafId = global.requestAnimationFrame(frame);
  }

  /* ── public API ─────────────────────────────────────────────────── */
  var REED = global.REED = {
    boot: boot,

    setGlass: function (key) {
      var k = String(key);
      if (k === 'raw' || k === 'RAW' || k === '0' || k === '0.0') { R.glassMode = 'RAW'; R.glass = 0; }
      else if (k === '0.4') { R.glassMode = '0.4'; R.glass = 0.4; }
      else { R.glassMode = '1.0'; R.glass = 1.0; }
      instances.forEach(function (inst) {
        inst.dirty = true; inst.staticDone = false;
        inst.pulse = Math.max(inst.pulse, 0.5);
      });
      return R.glassMode;
    },

    setRibs: function (preset) {
      if (!RIB_SCALE[preset]) preset = 'std';
      R.ribsPreset = preset;
      instances.forEach(function (inst) {
        inst.dirty = true; inst.staticDone = false;
        inst.pulse = Math.max(inst.pulse, 0.45);
      });
      if (R.mode === 'fallback') refreshFallbackVars();
      return R.ribsPreset;
    },

    setMotion: function (on) {
      R.motion = !!on;
      return R.motion;
    },

    pulseAll: function (amt) {
      var a = amt == null ? 0.7 : amt;
      instances.forEach(function (inst) { inst.pulse = Math.max(inst.pulse, a); });
    },

    /* lazily create a WebGL instance for a deferred canvas (strip tile / lightbox) */
    ensure: function (canvas) {
      if (R.mode !== 'webgl') return null;
      for (var i = 0; i < instances.length; i++) {
        if (instances[i].canvas === canvas) return instances[i];
      }
      var inst = makeInstance(canvas);
      return inst;
    },

    setHover: function (canvas, on) {
      var inst = this.ensure(canvas);
      if (!inst) return null;
      inst.hovering = !!on;
      inst.hoveringUntil = now() + 60000;
      if (inst.host) inst.host.classList.toggle('is-live', !!on);
      if (on) { inst.pulse = Math.max(inst.pulse, 0.75); fitIfNeeded(inst); }
      return inst;
    },

    /* lightbox plumbing */
    setLightboxWork: function (canvas, work) {
      var inst = this.ensure(canvas);
      if (!inst) return null;
      lbInst = inst;
      configureForWork(inst, work);
      inst.loadTexture(work.src, false);
      inst.fit();
      return inst;
    },

    showLightbox: function (on) {
      if (!lbInst) return;
      lbInst.visible = !!on;
      lbInst.dirty = true;
      lbInst.staticDone = false;
      if (on) { lbInst.pulse = 0.9; lbInst.fit(); }
    },

    setLightboxGlass: function (view) {
      if (!lbInst) return;
      lbInst.localMul = (view === 'raw') ? 0 : 1;
      lbInst.dirty = true; lbInst.staticDone = false;
      lbInst.pulse = Math.max(lbInst.pulse, 0.6);
    },

    setParallax: function (canvas, p) {
      for (var i = 0; i < instances.length; i++) {
        if (instances[i].canvas === canvas) {
          instances[i].parallaxTarget = clamp(p, -1.6, 1.6);
          return;
        }
      }
    },

    inspect: function () {
      return {
        mode: R.mode, ready: R.ready, frames: R.frames, active: R.active,
        glass: R.glass, glassMode: R.glassMode, ribsPreset: R.ribsPreset,
        heroRibs: R.heroRibs, heroRibsAcross: R.heroRibsAcross, heroStrength: R.heroStrength,
        reduced: R.reduced, motion: R.motion, idle: R.idle, reason: R.reason,
        instances: instances.map(function (inst) {
          return {
            id: inst.id,
            src: inst.opts.src.split('/').pop(),
            canvas: inst.canvas.id || '',
            ribs: Math.round(inst.uniforms.uRibs.value),
            strength: Math.round(inst.uniforms.uStrength.value * 100) / 100,
            angleDeg: Math.round(inst.angle * 180 / Math.PI),
            aspect: Math.round(inst.aspect * 100) / 100,
            frames: inst.frames,
            loaded: inst.loaded,
            visible: inst.visible,
            hovering: inst.hoverOnly ? inst.hovering : undefined,
            manual: inst.manual || undefined,
            open: Math.round(inst.open * 100) / 100
          };
        })
      };
    }
  };

  function fitIfNeeded(inst) { inst.fit(); }

  /* internal handle for live tuning in dev (not part of the public API) */
  REED._instances = instances;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
