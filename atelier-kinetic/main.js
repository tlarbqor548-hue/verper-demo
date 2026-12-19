(() => {
  'use strict';
  const root = document.documentElement;
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
  let reduced = mqReduce.matches;
  if (mqReduce.addEventListener) {
    mqReduce.addEventListener('change', (e) => { reduced = e.matches; });
  }
  function initChrome() {
    const header = document.querySelector('[data-header]');
    const progress = document.querySelector('[data-progress]');
    function update() {
      const y = window.scrollY || window.pageYOffset || 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? clamp(y / max, 0, 1) : 0;
      if (header) header.classList.toggle('is-scrolled', y > 18);
      if (progress) progress.style.transform = `scaleX(${p.toFixed(4)})`;
    }
    return { update };
  }
  const HERO_VERTEX = `
    uniform float uTime;
    uniform vec2 uPointerSmooth;
    uniform float uScroll;
    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
    float snoise(vec3 v) {
      const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i  = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;
      i = mod289(i);
      vec4 p = permute(permute(permute(
                i.z + vec4(0.0, i1.z, i2.z, 1.0))
              + i.y + vec4(0.0, i1.y, i2.y, 1.0))
              + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0) * 2.0 + 1.0;
      vec4 s1 = floor(b1) * 2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
      p0 *= norm.x;
      p1 *= norm.y;
      p2 *= norm.z;
      p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
    }
    float liquid(vec3 p) {
      float t = uTime * 0.26;
      vec3 q = p * 0.72;
      q.xy += uPointerSmooth * 0.40;
      q.y += uScroll * 0.80;
      float base = snoise(q + vec3(0.0, t * 0.34, t * 0.14));
      float detail = snoise(q * 1.55 + vec3(5.2, t * 0.22, -t * 0.16)) * 0.26;
      float ripple = snoise(p * 1.45 + vec3(t * 0.26, -t * 0.20, t * 0.09)) * 0.07;
      vec3 pd = normalize(vec3(uPointerSmooth * 1.5, 0.72));
      float poke = exp(-dot(p - pd * 1.2, p - pd * 1.2) * 1.4) * 0.26 * min(1.0, length(uPointerSmooth) * 1.6);
      return (base + detail) * 0.82 + ripple + poke;
    }
    void main() {
      vec3 n = normalize(normal);
      vec3 up = abs(n.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 tangent = normalize(cross(up, n));
      vec3 bitangent = normalize(cross(n, tangent));
      float eps = 0.14;
      float a0 = liquid(position);
      vec3 p0 = position + n * a0 * 0.36;
      vec3 pa = position + tangent * eps;
      vec3 pA = pa + normalize(pa) * liquid(pa) * 0.36;
      vec3 pb = position + bitangent * eps;
      vec3 pB = pb + normalize(pb) * liquid(pb) * 0.36;
      vec3 newNormal = normalize(cross(pA - p0, pB - p0));
      if (dot(newNormal, n) < 0.0) newNormal = -newNormal;
      newNormal = normalize(mix(n, newNormal, 0.62));
      vec4 world = modelMatrix * vec4(p0, 1.0);
      vWorldPos = world.xyz;
      vNormalW = normalize(mat3(modelMatrix) * newNormal);
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `;
  const HERO_FRAGMENT = `
    precision highp float;
    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    vec3 studioEnv(vec3 d) {
      float y = d.y;
      vec3 floorC = vec3(0.045, 0.042, 0.038);
      vec3 stone  = vec3(0.54, 0.50, 0.45);
      vec3 light  = vec3(0.965, 0.945, 0.905);
      vec3 col = mix(floorC, stone, smoothstep(-0.90, -0.20, y));
      col = mix(col, light, smoothstep(0.02, 0.55, y));
      col *= 1.0 - 0.60 * smoothstep(0.10, 0.0, abs(y - 0.02));
      float strip = smoothstep(0.13, 0.015, abs(d.x - 0.44)) * smoothstep(-0.15, 0.25, y);
      col += vec3(0.80, 0.77, 0.70) * strip;
      float strip2 = smoothstep(0.06, 0.0, abs(d.x + 0.58)) * smoothstep(0.05, 0.45, y);
      col += vec3(0.34, 0.32, 0.29) * strip2;
      vec3 accentDir = normalize(vec3(-0.76, 0.08, 0.64));
      float acc = smoothstep(0.62, 0.02, distance(d, accentDir));
      col = mix(col, vec3(1.0, 0.24, 0.06), acc * 1.0);
      vec3 warmDir = normalize(vec3(0.72, -0.28, 0.62));
      float wb = smoothstep(0.46, 0.0, distance(d, warmDir));
      col = mix(col, vec3(0.88, 0.55, 0.36), wb * 0.62);
      return col;
    }
    void main() {
      vec3 N = normalize(vNormalW);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 R = reflect(-V, N);
      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 3.4);
      vec3 col = studioEnv(R);
      float wrapLight = clamp(dot(N, normalize(vec3(0.35, 0.82, 0.45))), 0.0, 1.0);
      col *= 0.68 + 0.46 * wrapLight;
      col = mix(col, vec3(0.99, 0.97, 0.93), fres * 0.38);
      col += vec3(1.0, 0.30, 0.10) * fres * 0.28;
      vec3 L = normalize(vec3(0.42, 0.88, 0.56));
      float spec = pow(max(dot(R, L), 0.0), 120.0);
      col += vec3(1.0, 0.97, 0.92) * spec * 0.55;
      float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - 0.5) * 0.02;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;
  function initHero() {
    const hero = document.querySelector('[data-hero]');
    if (!hero) return null;
    const wrap = hero.querySelector('.hero__canvas-wrap');
    const canvas = hero.querySelector('[data-hero-canvas]');
    const THREE = window.THREE;
    if (!wrap || !canvas || !THREE) {
      hero.dataset.webgl = 'off';
      return null;
    }
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch (err) {
      hero.dataset.webgl = 'off';
      return null;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
    camera.position.set(0, 0, 8.6);
    const uniforms = {
      uTime: { value: 2.2 },
      uPointerSmooth: { value: new THREE.Vector2(0, 0) },
      uScroll: { value: 0 }
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: HERO_VERTEX,
      fragmentShader: HERO_FRAGMENT
    });
    const group = new THREE.Group();
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 20), material);
    group.add(blob);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.007, 8, 220),
      new THREE.MeshBasicMaterial({ color: 0x111110, transparent: true, opacity: 0.32 })
    );
    ring.rotation.set(Math.PI * 0.42, 0.35, 0);
    group.add(ring);
    group.rotation.set(-0.12, 0.55, 0.04);
    scene.add(group);
    const state = {
      time: 2.2,
      inView: true,
      ready: false,
      scroll: 0,
      frames: 0,
      px: 0, py: 0,
      tx: 0, ty: 0
    };
    function markReady() {
      if (state.ready) return;
      state.ready = true;
      hero.dataset.webgl = 'on';
    }
    function renderStatic() {
      uniforms.uTime.value = 2.4;
      uniforms.uPointerSmooth.value.set(0.35, 0.15);
      uniforms.uScroll.value = 0;
      group.rotation.set(-0.12, 0.55, 0.04);
      group.position.set(0, 0, 0);
      renderer.render(scene, camera);
      markReady();
    }
    function resize() {
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = w < 620 ? 6.8 : 8.6;
      camera.updateProjectionMatrix();
      group.scale.setScalar(w < 620 ? 1.02 : 1.06);
      ring.scale.setScalar(w < 620 ? 0.78 : 1.0);
      if (reduced) renderStatic();
    }
    window.addEventListener('pointermove', (e) => {
      if (!mqFine.matches) return;
      state.tx = (e.clientX / window.innerWidth) * 2 - 1;
      state.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { state.inView = entry.isIntersecting; });
    }, { threshold: 0.01 });
    io.observe(hero);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      hero.dataset.webgl = 'off';
    });
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    function update(dt) {
      if (reduced) return;
      if (!state.inView || document.hidden) return;
      state.scroll = clamp((window.scrollY || 0) / Math.max(1, hero.offsetHeight), 0, 1);
      hero.style.setProperty('--hp', state.scroll.toFixed(3));
      state.time += dt;
      state.px = lerp(state.px, state.tx, damp(3.2, dt));
      state.py = lerp(state.py, state.ty, damp(3.2, dt));
      uniforms.uTime.value = state.time;
      uniforms.uPointerSmooth.value.set(state.px, state.py);
      uniforms.uScroll.value = state.scroll;
      group.rotation.y = state.px * 0.42 + Math.sin(state.time * 0.16) * 0.16 + state.scroll * 1.15;
      group.rotation.x = -state.py * 0.30 + Math.sin(state.time * 0.11) * 0.06 + state.scroll * 0.55;
      group.rotation.z = Math.sin(state.time * 0.21) * 0.05;
      group.position.y = state.scroll * 0.35;
      ring.rotation.z = state.time * 0.05;
      renderer.render(scene, camera);
      state.frames += 1;
      canvas.dataset.frames = String(state.frames);
      markReady();
    }
    if (reduced) {
      renderStatic();
    } else {
      update(0);
    }
    window.AtelierKinetic = window.AtelierKinetic || {};
    window.AtelierKinetic.hero = {
      get kind() { return hero.dataset.webgl; },
      get frames() { return state.frames; },
      renderOnce() { if (reduced) renderStatic(); else update(0.016); }
    };
    return { update };
  }
  function initText() {
    document.querySelectorAll('[data-split]').forEach((el) => {
      if (el.dataset.splitDone === '1') return;
      let i = 0;
      const walk = (node) => {
        const frag = document.createDocumentFragment();
        Array.from(node.childNodes).forEach((child) => {
          if (child.nodeType === Node.TEXT_NODE) {
            child.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) {
                frag.appendChild(document.createTextNode(' '));
                return;
              }
              const word = document.createElement('span');
              word.className = 'split-word';
              const inner = document.createElement('span');
              inner.className = 'split-word__in';
              inner.style.setProperty('--i', String(i++));
              inner.textContent = part;
              word.appendChild(inner);
              frag.appendChild(word);
            });
          } else if (child.nodeType === Node.ELEMENT_NODE) {
            const clone = child.cloneNode(false);
            clone.appendChild(walk(child));
            frag.appendChild(clone);
          }
        });
        return frag;
      };
      const frag = walk(el);
      el.textContent = '';
      el.appendChild(frag);
      el.dataset.splitDone = '1';
      el.classList.add('split');
    });
    const targets = Array.from(document.querySelectorAll('.split, [data-reveal]'));
    if (!('IntersectionObserver' in window)) {
      targets.forEach((t) => t.classList.add('is-inview'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-inview');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    targets.forEach((t) => io.observe(t));
  }
  function revealHero() {
    const hero = document.querySelector('[data-hero]');
    if (!hero) return;
    const start = () => hero.classList.add('is-ready');
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fontsReady.then(() => requestAnimationFrame(() => requestAnimationFrame(start)));
    setTimeout(start, 1800);
  }
  function initWork() {
    const list = document.querySelector('[data-work-list]');
    if (!list) return null;
    const preview = document.querySelector('[data-work-preview]');
    const rows = Array.from(list.querySelectorAll('[data-work]'));
    const imgs = preview ? Array.from(preview.querySelectorAll('[data-preview-img]')) : [];
    const titleEl = preview ? preview.querySelector('[data-preview-title]') : null;
    const metaEl = preview ? preview.querySelector('[data-preview-meta]') : null;
    const frame = preview ? preview.querySelector('[data-preview-frame]') : null;
    const fine = mqFine.matches;
    const state = {
      active: false,
      index: -1,
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      tx: window.innerWidth / 2,
      ty: window.innerHeight / 2,
      w: 280,
      h: 380,
      rot: 0,
      vx: 0,
      hasPointer: false,
      lastX: 0,
      lastY: 0
    };
    function measure() {
      if (!preview) return;
      state.w = preview.offsetWidth || 280;
      state.h = preview.offsetHeight || 380;
    }
    function positionStatic() {
      if (!preview) return;
      const left = Math.max(16, window.innerWidth - state.w - Math.max(24, window.innerWidth * 0.06));
      const top = clamp(window.innerHeight / 2 - state.h / 2, 12, Math.max(12, window.innerHeight - state.h - 12));
      preview.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      if (frame) frame.style.setProperty('--rot', '0deg');
    }
    function show(index, fromKeyboard) {
      if (!preview || !fine) return;
      const row = rows[index];
      if (!row) return;
      if (state.index !== index) {
        state.index = index;
        imgs.forEach((img, i) => img.classList.toggle('is-active', i === index));
        if (titleEl) titleEl.textContent = row.dataset.title || '';
        if (metaEl) metaEl.textContent = (row.dataset.meta || '').split('—')[0].trim();
      }
      measure();
      if (reduced) {
        state.active = true;
        preview.classList.add('is-active');
        positionStatic();
        return;
      }
      if (fromKeyboard || !state.hasPointer) {
        state.tx = window.innerWidth - state.w - Math.max(24, window.innerWidth * 0.06);
        state.ty = window.innerHeight / 2;
        state.x = state.tx;
        state.y = state.ty;
      } else if (!state.active) {
        state.x = state.lastX;
        state.y = state.lastY;
        state.tx = state.lastX;
        state.ty = state.lastY;
      }
      state.active = true;
      preview.classList.add('is-active');
    }
    function hide() {
      state.active = false;
      state.index = -1;
      if (preview) preview.classList.remove('is-active');
    }
    rows.forEach((row, i) => {
      const link = row.querySelector('.work__link');
      if (!link) return;
      link.addEventListener('mouseenter', () => show(i, false));
      link.addEventListener('mouseleave', hide);
      link.addEventListener('focus', () => {
        if (link.matches(':focus-visible')) show(i, true);
      });
      link.addEventListener('blur', hide);
    });
    list.addEventListener('mouseleave', hide);
    window.addEventListener('pointermove', (e) => {
      const vx = e.clientX - state.lastX;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.hasPointer = true;
      if (state.active && !reduced) {
        state.vx = lerp(state.vx, vx, 0.4);
        state.tx = e.clientX;
        state.ty = e.clientY;
      }
    }, { passive: true });
    window.addEventListener('scroll', () => {
      if (state.active && state.index !== -1 && !reduced) hide();
    }, { passive: true });
    let lastScrollY = window.scrollY || 0;
    let skew = 0;
    function update(dt) {
      if (preview && state.active) {
        if (reduced) {
          positionStatic();
        } else {
          state.x = lerp(state.x, state.tx, damp(12, dt));
          state.y = lerp(state.y, state.ty, damp(12, dt));
          const W = state.w;
          const H = state.h;
          const gap = 26;
          let left = state.x + gap;
          if (left + W > window.innerWidth - 16) left = state.x - gap - W;
          const top = clamp(state.y - H * 0.5, 12, Math.max(12, window.innerHeight - H - 12));
          preview.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
          const rotTarget = clamp(state.vx * 0.18, -7, 7);
          state.rot = lerp(state.rot, rotTarget, damp(8, dt));
          state.vx = lerp(state.vx, 0, damp(6, dt));
          if (frame) frame.style.setProperty('--rot', `${state.rot.toFixed(2)}deg`);
        }
      }
      const y = window.scrollY || window.pageYOffset || 0;
      const dy = y - lastScrollY;
      lastScrollY = y;
      if (reduced) {
        if (skew !== 0) {
          skew = 0;
          list.style.setProperty('--skew', '0deg');
        }
        return;
      }
      const target = clamp(-dy * 0.085, -4.2, 4.2);
      skew = lerp(skew, target, damp(10, dt));
      if (Math.abs(skew) < 0.015) skew = 0;
      list.style.setProperty('--skew', `${skew.toFixed(3)}deg`);
    }
    return { update };
  }
  function initMagnetic() {
    const els = Array.from(document.querySelectorAll('[data-magnetic]'));
    if (!els.length || !mqFine.matches) return null;
    const items = els.map((el) => ({
      el,
      inner: el.querySelector('[data-magnetic-inner]'),
      x: 0, y: 0, tx: 0, ty: 0, active: false
    }));
    items.forEach((item) => {
      const el = item.el;
      el.addEventListener('pointermove', (e) => {
        if (reduced) return;
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        item.tx = (e.clientX - cx) * 0.32;
        item.ty = (e.clientY - cy) * 0.32;
        item.active = true;
      });
      const reset = () => { item.tx = 0; item.ty = 0; item.active = false; };
      el.addEventListener('pointerleave', reset);
      el.addEventListener('blur', reset);
    });
    function update(dt) {
      const k = damp(14, dt);
      items.forEach((it) => {
        if (reduced) { it.tx = 0; it.ty = 0; }
        it.x = lerp(it.x, it.tx, k);
        it.y = lerp(it.y, it.ty, k);
        if (!it.active && Math.abs(it.x) < 0.02 && Math.abs(it.y) < 0.02) {
          if (it.el.style.transform) it.el.style.transform = '';
          if (it.inner && it.inner.style.transform) it.inner.style.transform = '';
          return;
        }
        it.el.style.transform = `translate3d(${it.x.toFixed(2)}px, ${it.y.toFixed(2)}px, 0)`;
        if (it.inner) {
          it.inner.style.transform = `translate3d(${(it.x * -0.32).toFixed(2)}px, ${(it.y * -0.32).toFixed(2)}px, 0)`;
        }
      });
    }
    return { update };
  }
  function initAccordion() {
    document.querySelectorAll('[data-accordion]').forEach((acc) => {
      const items = Array.from(acc.querySelectorAll('.caps__item'));
      items.forEach((item) => {
        const btn = item.querySelector('.caps__trigger');
        if (!btn) return;
        btn.addEventListener('click', () => {
          const wasOpen = item.classList.contains('is-open');
          items.forEach((other) => {
            const open = other === item && !wasOpen;
            other.classList.toggle('is-open', open);
            const trigger = other.querySelector('.caps__trigger');
            if (trigger) trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
          });
        });
      });
    });
  }
  function initCounters() {
    const els = Array.from(document.querySelectorAll('[data-count]'));
    if (!els.length || reduced || !('IntersectionObserver' in window)) return;
    els.forEach((el) => {
      el.dataset.final = el.textContent.trim();
      el.dataset.target = String(parseInt(el.dataset.count, 10) || 0);
      el.textContent = '0'.repeat(el.dataset.final.length);
    });
    const pad = (n, len) => String(n).padStart(len, '0');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        io.unobserve(el);
        const target = parseInt(el.dataset.target, 10) || 0;
        const len = el.dataset.final.length;
        const dur = 1400;
        const start = performance.now();
        const step = (now) => {
          const t = clamp((now - start) / dur, 0, 1);
          const eased = 1 - Math.pow(1 - t, 3);
          el.textContent = pad(Math.round(target * eased), len);
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }, { threshold: 0.5 });
    els.forEach((el) => io.observe(el));
  }
  function initMenu() {
    const toggle = document.querySelector('[data-menu-toggle]');
    const menu = document.querySelector('[data-mobile-menu]');
    if (!toggle || !menu) return;
    let closeTimer = 0;
    function openMenu() {
      window.clearTimeout(closeTimer);
      menu.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Close menu');
      root.classList.add('menu-open');
      requestAnimationFrame(() => menu.classList.add('is-open'));
      const first = menu.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    }
    function closeMenu(returnFocus) {
      menu.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open menu');
      root.classList.remove('menu-open');
      closeTimer = window.setTimeout(() => {
        if (!menu.classList.contains('is-open')) menu.hidden = true;
      }, 420);
      if (returnFocus) toggle.focus({ preventScroll: true });
    }
    toggle.addEventListener('click', () => {
      if (menu.hidden) openMenu();
      else closeMenu(true);
    });
    menu.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => closeMenu(false));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) closeMenu(true);
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 960 && !menu.hidden) closeMenu(false);
    }, { passive: true });
  }
  function initClocks() {
    const els = Array.from(document.querySelectorAll('[data-clock="seoul"]'));
    if (!els.length) return;
    let fmt;
    try {
      fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Seoul',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch (err) {
      fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    const set = () => {
      const t = fmt.format(new Date());
      els.forEach((el) => { el.textContent = t; });
    };
    set();
    window.setInterval(set, 20000);
  }
  const chrome = initChrome();
  initText();
  const hero = initHero();
  const work = initWork();
  const magnetic = initMagnetic();
  initAccordion();
  initCounters();
  initMenu();
  initClocks();
  revealHero();
  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;
    if (chrome) chrome.update();
    if (hero) hero.update(dt);
    if (work) work.update(dt);
    if (magnetic) magnetic.update(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();