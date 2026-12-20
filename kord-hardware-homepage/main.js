/* ══════════════════════════════════════════════════════════════════
   KORD — main.js
   Vanilla JS · zero dependencies · zero external requests
   Sections: clocks · split reveal · counters · hero scope + parallax
             quick view · bag drawer · sound lab EQ · matrix · launch form
   ══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad2 = (n) => String(n).padStart(2, '0');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = motionQuery.matches;

  const store = {
    get(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (_) { return fallback; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* private mode */ }
    }
  };

  /* ── Product catalogue ─────────────────────────────────────────── */
  const PRODUCTS = {
    k01: {
      id: 'k01', model: 'K-01', name: 'FIELD SYNTH', price: 840,
      kicker: 'FIELD SYNTHESIZER & ACOUSTIC MONITOR',
      img: 'assets/products/hero-k01.webp', w: 1152, h: 864,
      alt: 'KORD K-01 Field Synth — brushed aluminium desktop synthesizer with signal-orange knob',
      desc: 'A complete 24-bit field instrument machined from a single aluminium billet. One orange gain knob, three bands, zero menus.',
      specs: [
        ['Converter', '24-bit / 192 kHz'],
        ['Dynamic range', '118 dB'],
        ['Battery', '42 h · USB-C PD 65W'],
        ['Chassis', 'CNC 6061 aluminium']
      ]
    },
    k02: {
      id: 'k02', model: 'K-02', name: 'REFERENCE MONITOR', price: 560,
      kicker: 'TWO-WAY BOOKSHELF MONITOR',
      img: 'assets/products/k02-speaker.webp', w: 1344, h: 756,
      alt: 'KORD K-02 Reference Monitor — white aluminium bookshelf speaker with perforated grille and dial',
      desc: 'A sealed aluminium cabinet with a perforated steel grille and a single machined level dial. Built for near-field truth.',
      specs: [
        ['Drivers', '5" aluminium + 1" silk'],
        ['Response', '42 Hz – 24 kHz'],
        ['Peak SPL', '118 dB'],
        ['THD+N @ 1 kHz', '0.02%']
      ]
    },
    k03: {
      id: 'k03', model: 'K-03', name: 'STUDIO HEADPHONES', price: 640,
      kicker: 'CLOSED-BACK REFERENCE HEADPHONES',
      img: 'assets/products/k03-headphones.webp', w: 1152, h: 864,
      alt: 'KORD K-03 Studio Headphones — CNC aluminium reference headphones with black lambskin pads',
      desc: 'CNC aluminium cups, black lambskin pads and a 45 mm beryllium driver. Calibrated by hand in Zurich.',
      specs: [
        ['Driver', '45 mm beryllium'],
        ['Impedance', '42 ohm · passive'],
        ['Sensitivity', '118 dB SPL'],
        ['Cable', '2.5 m detachable']
      ]
    },
    k04: {
      id: 'k04', model: 'K-04', name: 'PRECISION TURNTABLE', price: 1280,
      kicker: 'TURNTABLE & MONITOR CONTROLLER',
      img: 'assets/products/k04-turntable.webp', w: 1152, h: 864,
      alt: 'KORD K-04 Precision Turntable — right-angle aluminium turntable with monitor controller',
      desc: 'A right-angle aluminium plinth, machined tonearm and 24-bit USB-C converter in one quiet chassis.',
      specs: [
        ['Converter', '24-bit / 192 kHz'],
        ['Wow & flutter', '0.02%'],
        ['Signal / noise', '118 dB'],
        ['Speeds', '33 / 45 rpm']
      ]
    }
  };

  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

  /* ── Clocks: Zurich + Seoul ────────────────────────────────────── */
  function initClocks() {
    const fmt = (tz) => {
      try {
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).format(new Date());
      } catch (_) { return '--:--'; }
    };
    const targets = [
      ['#clock-zrh', 'Europe/Zurich'], ['#clock-zrh-m', 'Europe/Zurich'], ['#clock-zrh-f', 'Europe/Zurich'],
      ['#clock-sel', 'Asia/Seoul'], ['#clock-sel-m', 'Asia/Seoul'], ['#clock-sel-f', 'Asia/Seoul']
    ].map(([sel, tz]) => [$(sel), tz]).filter(([el]) => el);
    const tick = () => {
      targets.forEach(([el, tz]) => {
        const t = fmt(tz);
        if (el.textContent !== t) el.textContent = t;
      });
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ── Split-text headings ───────────────────────────────────────── */
  const revealObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.16, rootMargin: '0px 0px -6% 0px' })
    : null;

  function initSplitText() {
    $$('[data-split]').forEach((el) => {
      const words = el.textContent.trim().split(/\s+/);
      el.textContent = '';
      words.forEach((word, i) => {
        const outer = document.createElement('span');
        outer.className = 'split__w';
        const inner = document.createElement('span');
        inner.className = 'split__i';
        inner.style.setProperty('--i', i);
        inner.textContent = word;
        outer.appendChild(inner);
        el.appendChild(outer);
        if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      });
      if (reduceMotion || !revealObserver) el.classList.add('in');
      else revealObserver.observe(el);
    });
  }

  function initReveals() {
    const groups = [
      ['.pillar', 0],
      ['.pcard', 0],
      ['.stat', 0],
      ['.lab__grid', 0],
      ['.matrix__scroll', 0],
      ['.matrix__note', 0],
      ['.detail__next', 0],
      ['.cta__lead', 0],
      ['.cta__formwrap', 0],
      ['.footer__top', 0]
    ];
    groups.forEach(([sel]) => {
      $$(sel).forEach((el, i) => {
        el.classList.add('reveal');
        el.style.transitionDelay = (i % 4) * 70 + 'ms';
        if (reduceMotion || !revealObserver) {
          el.classList.add('in');
          el.style.transitionDelay = '';
        } else {
          revealObserver.observe(el);
        }
      });
    });
  }

  /* ── Rolling counters ──────────────────────────────────────────── */
  function initCounters() {
    const nums = $$('.stat__num[data-count]');
    const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
    const render = (el, value) => {
      const dec = parseInt(el.dataset.dec || '0', 10);
      el.textContent = value.toFixed(dec);
    };
    const run = (el) => {
      if (el.dataset.done === '1') return;
      el.dataset.done = '1';
      const to = parseFloat(el.dataset.count);
      if (reduceMotion) { render(el, to); return; }
      const start = performance.now();
      const dur = 1500;
      const step = (now) => {
        const p = clamp((now - start) / dur, 0, 1);
        render(el, to * easeOutExpo(p));
        if (p < 1) requestAnimationFrame(step);
        else render(el, to);
      };
      render(el, 0);
      requestAnimationFrame(step);
    };
    if (!('IntersectionObserver' in window)) { nums.forEach(run); return; }
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { run(entry.target); obs.unobserve(entry.target); }
      });
    }, { threshold: 0.55 });
    nums.forEach((el) => io.observe(el));
  }

  /* ── Hero: live oscilloscope + parallax ────────────────────────── */
  function initHero() {
    const hero = $('#hero');
    const canvas = $('#hero-scope');
    const product = $('#hero-product');
    const readout = $('#hero-osc-readout');
    if (!hero || !canvas || !product) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = 0, H = 0, dpr = 1;
    let targetX = 0.372, targetY = 0.5;
    let curX = 0.372, curY = 0.5;
    let lastMove = -1e9;
    let heroVisible = true;
    let rafId = 0;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(time) {
      if (reduceMotion) { curX = 0.372; curY = 0.5; targetX = 0.372; targetY = 0.5; }
      else {
        // idle drift after 2.4 s without pointer input
        if (time - lastMove > 2400) {
          targetX = 0.5 + 0.24 * Math.sin(time * 0.00042);
          targetY = 0.48 + 0.2 * Math.sin(time * 0.00063 + 1.2);
        }
        curX += (targetX - curX) * 0.08;
        curY += (targetY - curY) * 0.08;
      }

      ctx.clearRect(0, 0, W, H);
      const mid = H * 0.5;

      // Swiss ruler grid
      ctx.lineWidth = 1;
      const cols = 12;
      for (let i = 0; i <= cols; i++) {
        const x = Math.round((W / cols) * i) + 0.5;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(17,17,16,0.09)' : 'rgba(17,17,16,0.045)';
        ctx.beginPath();
        ctx.moveTo(x, mid - 26);
        ctx.lineTo(x, mid + 26);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(17,17,16,0.10)';
      ctx.beginPath();
      ctx.moveTo(0, Math.round(mid) + 0.5);
      ctx.lineTo(W, Math.round(mid) + 0.5);
      ctx.stroke();

      // signal
      const phase = reduceMotion ? 0.6 : time * 0.0019;
      const cycles = 1.2 + curX * 7.2;
      const amp = H * 0.19 * (0.34 + curY * 0.78);

      const trace = (a, cy, ph, color, lw, alpha) => {
        ctx.beginPath();
        const steps = Math.min(420, Math.max(120, Math.floor(W / 3)));
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const env = 0.38 + 0.62 * Math.pow(Math.sin(Math.PI * u), 0.55);
          const y = mid + a * env * (
            0.64 * Math.sin(ph + u * cycles * Math.PI * 2) +
            0.26 * Math.sin(ph * 1.7 - u * cycles * Math.PI * 2 * 2.15 + 0.8) +
            0.10 * Math.sin(ph * 0.55 + u * 23 + curY * 5)
          );
          const x = u * W;
          if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.globalAlpha = 1;
      };

      trace(amp, mid, phase, 'rgba(17,17,16,0.52)', 1.25, 1);
      trace(amp * 0.34, mid, -phase * 1.25 + 0.9, '#FF4D00', 1.15, 0.9);

      // pointer cursor
      const cx = Math.round(curX * W) + 0.5;
      ctx.strokeStyle = 'rgba(17,17,16,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, mid - 40);
      ctx.lineTo(cx, mid + 40);
      ctx.stroke();
      ctx.fillStyle = '#FF4D00';
      ctx.fillRect(cx - 2.5, mid - 2.5, 5, 5);

      // DOM readout
      if (readout) {
        const hz = Math.round(120 + curX * 840);
        const db = -6 + curY * 12;
        const txt = hz + ' HZ / ' + (db >= 0 ? '+' : '') + db.toFixed(1) + ' DB';
        if (readout.textContent !== txt) readout.textContent = txt;
      }

      // product drift on pointer
      if (!reduceMotion) {
        product.style.setProperty('--px', ((curX - 0.5) * 14).toFixed(2) + 'px');
        product.style.setProperty('--py', ((curY - 0.5) * 10).toFixed(2) + 'px');
      }
    }

    function loop(time) {
      if (heroVisible && !document.hidden) draw(time || 0);
      rafId = requestAnimationFrame(loop);
    }

    function onPointer(e) {
      if (reduceMotion) return;
      const rect = hero.getBoundingClientRect();
      if (e.clientY < rect.top || e.clientY > rect.bottom) return;
      targetX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      targetY = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      lastMove = performance.now();
    }

    // scroll parallax
    let scrollTick = false;
    function onScroll() {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(() => {
        scrollTick = false;
        if (reduceMotion) return;
        const p = clamp(window.scrollY / Math.max(1, hero.offsetHeight), 0, 1.2);
        product.style.setProperty('--prod-y', (-p * 42).toFixed(1) + 'px');
        product.style.setProperty('--prod-s', (1 + p * 0.025).toFixed(4));
        const word = $('.hero__wordwrap', hero);
        if (word) word.style.setProperty('--word-y', (p * 30).toFixed(1) + 'px');
      });
    }

    resize();
    draw(0);
    window.addEventListener('resize', () => { resize(); if (reduceMotion) draw(0); }, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((entry) => { heroVisible = entry.isIntersecting; });
      }, { threshold: 0.02 }).observe(hero);
    }
    motionQuery.addEventListener('change', (e) => {
      reduceMotion = e.matches;
      if (reduceMotion) {
        product.style.removeProperty('--px');
        product.style.removeProperty('--py');
        product.style.removeProperty('--prod-y');
        product.style.removeProperty('--prod-s');
        const word = $('.hero__wordwrap', hero);
        if (word) word.style.removeProperty('--word-y');
        draw(0);
      }
    });
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  /* ── Body scroll lock ──────────────────────────────────────────── */
  let lockCount = 0;
  function lockScroll(on) {
    lockCount = Math.max(0, lockCount + (on ? 1 : -1));
    document.body.style.overflow = lockCount > 0 ? 'hidden' : '';
  }

  /* ── Toast ─────────────────────────────────────────────────────── */
  let toastTimer = 0;
  function showToast(text) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('is-on'), 2400);
  }

  /* ── Quick View modal ──────────────────────────────────────────── */
  let qvProduct = 'k01';
  let qvQty = 1;
  let qvOpen = false;
  let lastFocus = null;

  function qvFill(id) {
    const p = PRODUCTS[id];
    if (!p) return;
    qvProduct = id;
    qvQty = 1;
    const img = $('#qv-img');
    img.src = p.img;
    img.width = p.w;
    img.height = p.h;
    img.alt = p.alt;
    $('#qv-model').textContent = p.model;
    $('#qv-type').textContent = p.kicker;
    $('#qv-title').textContent = p.name;
    $('#qv-desc').textContent = p.desc;
    $('#qv-price').textContent = money(p.price);
    $('#qv-qty').textContent = pad2(qvQty);
    const dl = $('#qv-specs');
    dl.textContent = '';
    p.specs.forEach(([k, v]) => {
      const row = document.createElement('div');
      row.className = 'qv__spec';
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      row.appendChild(dt);
      row.appendChild(dd);
      dl.appendChild(row);
    });
  }

  function openQv(id) {
    const modal = $('#qv');
    const overlay = $('#qv-overlay');
    if (!modal || !overlay) return;
    qvFill(id);
    lastFocus = document.activeElement;
    overlay.hidden = false;
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    void modal.offsetWidth;
    overlay.classList.add('is-open');
    modal.classList.add('is-open');
    if (!qvOpen) lockScroll(true);
    qvOpen = true;
    const closeBtn = $('#qv-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeQv() {
    const modal = $('#qv');
    const overlay = $('#qv-overlay');
    if (!modal || !qvOpen) return;
    modal.classList.remove('is-open');
    if (overlay) overlay.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    qvOpen = false;
    lockScroll(false);
    window.setTimeout(() => {
      if (qvOpen) return;
      modal.hidden = true;
      if (overlay) overlay.hidden = true;
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    }, 340);
  }

  function initQuickView() {
    $$('[data-quick]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openQv(btn.dataset.quick);
      });
    });
    const close = $('#qv-close');
    const overlay = $('#qv-overlay');
    const minus = $('#qv-minus');
    const plus = $('#qv-plus');
    const add = $('#qv-add');
    if (close) close.addEventListener('click', closeQv);
    if (overlay) overlay.addEventListener('click', closeQv);
    if (minus) minus.addEventListener('click', () => {
      qvQty = clamp(qvQty - 1, 1, 9);
      $('#qv-qty').textContent = pad2(qvQty);
    });
    if (plus) plus.addEventListener('click', () => {
      qvQty = clamp(qvQty + 1, 1, 9);
      $('#qv-qty').textContent = pad2(qvQty);
    });
    if (add) add.addEventListener('click', () => {
      const p = PRODUCTS[qvProduct];
      if (!p) return;
      addToBag(qvProduct, qvQty);
      showToast(p.model + ' — ' + pad2(qvQty) + ' ADDED TO BAG');
      closeQv();
      window.setTimeout(openBag, 360);
    });

    // card tilt (fine pointers only)
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    $$('[data-tilt]').forEach((card) => {
      card.addEventListener('pointerenter', () => {
        if (reduceMotion || !fine.matches) return;
        card.style.transition = 'transform 0.6s cubic-bezier(0.16,1,0.3,1), border-color 0.35s, box-shadow 0.5s';
      });
      card.addEventListener('pointermove', (e) => {
        if (reduceMotion || !fine.matches) return;
        if (e.target.closest('button')) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transition = 'transform 0.14s ease-out, border-color 0.35s, box-shadow 0.5s';
        card.style.transform = `perspective(1100px) rotateX(${(-y * 2.6).toFixed(2)}deg) rotateY(${(x * 2.6).toFixed(2)}deg)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transition = 'transform 0.6s cubic-bezier(0.16,1,0.3,1), border-color 0.35s, box-shadow 0.5s';
        card.style.transform = '';
      });
    });
  }

  /* ── Bag state + drawer ────────────────────────────────────────── */
  let bag = [];
  let bagOpen = false;

  function loadBag() {
    const raw = store.get('kord_bag_v1', []);
    if (!Array.isArray(raw)) { bag = []; return; }
    bag = raw
      .filter((it) => it && PRODUCTS[it.id] && Number(it.qty) > 0)
      .map((it) => ({ id: it.id, qty: clamp(Math.round(Number(it.qty)), 1, 9) }));
  }
  function saveBag() { store.set('kord_bag_v1', bag); }
  function bagCount() { return bag.reduce((n, it) => n + it.qty, 0); }
  function bagTotal() { return bag.reduce((n, it) => n + PRODUCTS[it.id].price * it.qty, 0); }

  function addToBag(id, qty) {
    if (!PRODUCTS[id]) return;
    const existing = bag.find((it) => it.id === id);
    if (existing) existing.qty = clamp(existing.qty + qty, 1, 9);
    else bag.push({ id, qty: clamp(qty, 1, 9) });
    saveBag();
    renderBag();
  }

  function setQty(id, fn) {
    const item = bag.find((it) => it.id === id);
    if (!item) return;
    const next = fn(item.qty);
    if (next <= 0) bag = bag.filter((it) => it.id !== id);
    else item.qty = clamp(next, 1, 9);
    saveBag();
    renderBag();
  }

  function renderBag() {
    const count = bagCount();
    const total = bagTotal();
    const c1 = $('#bag-count');
    const c2 = $('#bag-count-2');
    if (c1) c1.textContent = String(count);
    if (c2) c2.textContent = String(count);
    const sub = $('#bag-subtotal');
    if (sub) sub.textContent = money(total);

    const list = $('#bag-items');
    const drawer = $('#bag');
    if (drawer) drawer.classList.toggle('has-items', bag.length > 0);
    if (list) {
      list.textContent = '';
      bag.forEach((it) => {
        const p = PRODUCTS[it.id];
        const row = document.createElement('div');
        row.className = 'bag__item';
        row.dataset.id = p.id;

        const thumb = document.createElement('div');
        thumb.className = 'bag__thumb';
        const img = document.createElement('img');
        img.src = p.img; img.alt = p.name; img.width = 72; img.height = 72;
        thumb.appendChild(img);

        const info = document.createElement('div');
        info.className = 'bag__info';
        const model = document.createElement('span');
        model.className = 'bag__model';
        model.textContent = p.model + ' / SERIES 01';
        const name = document.createElement('div');
        name.className = 'bag__name';
        name.textContent = p.name;
        const qty = document.createElement('div');
        qty.className = 'bag__qty';
        const dec = document.createElement('button');
        dec.type = 'button'; dec.dataset.act = 'dec'; dec.dataset.id = p.id;
        dec.setAttribute('aria-label', 'Decrease quantity of ' + p.name);
        dec.textContent = '−';
        const qv = document.createElement('span');
        qv.textContent = pad2(it.qty);
        const inc = document.createElement('button');
        inc.type = 'button'; inc.dataset.act = 'inc'; inc.dataset.id = p.id;
        inc.setAttribute('aria-label', 'Increase quantity of ' + p.name);
        inc.textContent = '+';
        qty.append(dec, qv, inc);
        info.append(model, name, qty);

        const right = document.createElement('div');
        right.className = 'bag__right';
        const price = document.createElement('span');
        price.className = 'bag__price';
        price.textContent = money(p.price * it.qty);
        const rem = document.createElement('button');
        rem.type = 'button'; rem.className = 'bag__remove'; rem.dataset.act = 'remove'; rem.dataset.id = p.id;
        rem.textContent = 'REMOVE';
        right.append(price, rem);

        row.append(thumb, info, right);
        list.appendChild(row);
      });
    }
    if (!bag.length) {
      const note = $('#bag-note');
      if (note) note.textContent = '';
    }
  }

  function openBag() {
    const drawer = $('#bag');
    const overlay = $('#bag-overlay');
    const trigger = $('#bag-open');
    if (!drawer || !overlay || bagOpen) return;
    overlay.hidden = false;
    drawer.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    void drawer.offsetWidth;
    overlay.classList.add('is-open');
    drawer.classList.add('is-open');
    bagOpen = true;
    lockScroll(true);
    const close = $('#bag-close');
    if (close) close.focus();
  }

  function closeBag() {
    const drawer = $('#bag');
    const overlay = $('#bag-overlay');
    const trigger = $('#bag-open');
    if (!drawer || !bagOpen) return;
    drawer.classList.remove('is-open');
    if (overlay) overlay.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    bagOpen = false;
    lockScroll(false);
    window.setTimeout(() => {
      if (bagOpen) return;
      drawer.hidden = true;
      if (overlay) overlay.hidden = true;
      if (trigger) trigger.focus();
    }, 360);
  }

  function initBag() {
    loadBag();
    renderBag();
    const open = $('#bag-open');
    const close = $('#bag-close');
    const overlay = $('#bag-overlay');
    const list = $('#bag-items');
    const checkout = $('#bag-checkout');
    const browse = $('#bag-browse');
    const note = $('#bag-note');
    if (open) open.addEventListener('click', openBag);
    if (close) close.addEventListener('click', closeBag);
    if (overlay) overlay.addEventListener('click', closeBag);
    if (browse) browse.addEventListener('click', () => closeBag());
    if (list) list.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const id = btn.dataset.id;
      const act = btn.dataset.act;
      if (act === 'inc') setQty(id, (q) => q + 1);
      else if (act === 'dec') setQty(id, (q) => q - 1);
      else if (act === 'remove') setQty(id, () => 0);
      if (note) note.textContent = '';
    });
    if (checkout) checkout.addEventListener('click', () => {
      if (!note) return;
      note.textContent = bag.length
        ? 'CHECKOUT OPENS AT SERIES 01 LAUNCH — SPRING 2027.'
        : 'YOUR BAG IS EMPTY — ADD A UNIT FROM THE LINEUP.';
    });
    $$('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PRODUCTS[btn.dataset.add];
        if (!p) return;
        addToBag(p.id, 1);
        showToast(p.model + ' — ADDED TO BAG');
        openBag();
      });
    });
    // restore a bag draw scroll lock state after bfcache
    window.addEventListener('pageshow', () => { lockCount = 0; document.body.style.overflow = ''; });
  }

  /* ── Mobile menu ───────────────────────────────────────────────── */
  function initMenu() {
    const toggle = $('#menu-toggle');
    const drawer = $('#nav-drawer');
    if (!toggle || !drawer) return;
    const set = (on) => {
      drawer.classList.toggle('is-open', on);
      drawer.setAttribute('aria-hidden', on ? 'false' : 'true');
      toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
      toggle.setAttribute('aria-label', on ? 'Close menu' : 'Open menu');
      const txt = $('.nav__menu-txt', toggle);
      if (txt) txt.textContent = on ? 'CLOSE' : 'MENU';
    };
    toggle.addEventListener('click', () => set(!drawer.classList.contains('is-open')));
    drawer.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    window.addEventListener('resize', () => { if (window.innerWidth > 900) set(false); }, { passive: true });
    window.__kordCloseMenu = () => set(false);
  }

  /* ── Keyboard: Escape + focus trap for Quick View ──────────────── */
  function initKeys() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (qvOpen) { closeQv(); return; }
        if (bagOpen) { closeBag(); return; }
        if (window.__kordCloseMenu) window.__kordCloseMenu();
        return;
      }
      if (e.key === 'Tab' && qvOpen) {
        const modal = $('#qv');
        if (!modal) return;
        const f = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', modal)
          .filter((el) => !el.disabled && el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ── Sound Lab: EQ sliders + Canvas 2D response / oscilloscope ─── */
  function initSoundLab() {
    const canvas = $('#eq-canvas');
    const screen = canvas ? canvas.closest('.lab__screen') : null;
    if (!canvas || !screen) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const PRESETS = {
      flat: { low: 0, mid: 0, high: 0, label: 'FLAT' },
      warm: { low: 2.5, mid: 1, high: -1.5, label: 'WARM' },
      field: { low: -2, mid: 0.5, high: 3.5, label: 'FIELD' }
    };
    const BANDS = { low: 0, mid: 0, high: 0 };
    const CENTERS = { low: 120, mid: 1000, high: 6000 };
    const WIDTHS = { low: 0.95, mid: 0.8, high: 0.7 };
    const inputs = { low: $('#eq-low'), mid: $('#eq-mid'), high: $('#eq-high') };
    const outputs = { low: $('#out-low'), mid: $('#out-mid'), high: $('#out-high') };
    const chips = $$('.chip[data-preset]');
    const readout = $('#lab-readout');
    const formatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    let W = 0, H = 0, dpr = 1;
    let presetName = 'flat';
    let labVisible = false;
    let phase = 0;
    let lastT = 0;

    const fmtDb = (v) => (v >= 0 ? '+' : '−') + formatter.format(Math.abs(v)) + ' DB';

    function resize() {
      const rect = screen.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduceMotion || !labVisible) draw(0);
    }

    const xOf = (f, x0, plotW) => x0 + (Math.log10(f / 20) / Math.log10(1000)) * plotW;
    const bell = (f, center, width) => Math.exp(-0.5 * Math.pow(Math.log2(f / center) / width, 2));

    function responseAt(f) {
      let db = 0;
      for (const key of ['low', 'mid', 'high']) {
        db += BANDS[key] * bell(f, CENTERS[key], WIDTHS[key]);
      }
      return clamp(db, -14, 14);
    }

    function draw(dt) {
      if (W < 2 || H < 2) return;
      if (!reduceMotion && labVisible && dt) {
        phase += Math.min(50, dt) * 0.0042;
      }
      ctx.fillStyle = '#111110';
      ctx.fillRect(0, 0, W, H);

      const padL = Math.max(18, W * 0.045);
      const padR = padL;
      const padT = Math.max(42, H * 0.13);
      const padB = Math.max(34, H * 0.12);
      const x0 = padL, x1 = W - padR;
      const y0 = (padT + (H - padB)) / 2;
      const plotW = x1 - x0;
      const plotH = H - padT - padB;
      const yOf = (db) => y0 - (db / 14) * (plotH / 2);

      // grid — frequency
      const freqs = [20, 30, 50, 100, 200, 300, 500, 1000, 2000, 3000, 5000, 10000, 20000];
      ctx.lineWidth = 1;
      freqs.forEach((f) => {
        const major = [20, 100, 1000, 10000, 20000].includes(f);
        const x = Math.round(xOf(f, x0, plotW)) + 0.5;
        ctx.strokeStyle = major ? 'rgba(244,244,242,0.16)' : 'rgba(244,244,242,0.065)';
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, H - padB);
        ctx.stroke();
      });
      // grid — dB
      [-12, -6, 0, 6, 12].forEach((db) => {
        const y = Math.round(yOf(db)) + 0.5;
        ctx.strokeStyle = db === 0 ? 'rgba(244,244,242,0.26)' : 'rgba(244,244,242,0.09)';
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.stroke();
      });

      // response curve
      const pts = [];
      const steps = Math.max(120, Math.floor(plotW / 2));
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const f = 20 * Math.pow(1000, u);
        const x = x0 + u * plotW;
        const y = yOf(responseAt(f));
        pts.push([x, y]);
      }
      // flat orange tint between curve and 0 dB baseline
      ctx.beginPath();
      ctx.moveTo(pts[0][0], y0);
      pts.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.lineTo(pts[pts.length - 1][0], y0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,77,0,0.12)';
      ctx.fill();
      // stroke
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.strokeStyle = '#FF4D00';
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      // band handles (small flat squares)
      ['low', 'mid', 'high'].forEach((key) => {
        const f = CENTERS[key];
        const x = xOf(f, x0, plotW);
        const y = yOf(responseAt(f));
        ctx.fillStyle = '#111110';
        ctx.fillRect(x - 5, y - 5, 10, 10);
        ctx.fillStyle = '#FF4D00';
        ctx.fillRect(x - 3, y - 3, 6, 6);
        ctx.fillStyle = 'rgba(244,244,242,0.6)';
        ctx.font = '500 8px "Azeret Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(key.toUpperCase(), x, H - padB + 16);
      });

      // oscilloscope trace (white)
      const waveAmp = plotH * 0.13 * (0.5 + (Math.abs(BANDS.low) + Math.abs(BANDS.mid) + Math.abs(BANDS.high)) / 72 + Math.max(0, BANDS.mid) / 26);
      const cycles = 3.1 + BANDS.high * 0.06;
      ctx.beginPath();
      const wSteps = Math.max(140, Math.floor(plotW / 2.5));
      for (let s = 0; s <= wSteps; s++) {
        const u = s / wSteps;
        const x = x0 + u * plotW;
        const env = 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * u), 0.5);
        const y = y0 + waveAmp * env * (
          0.62 * Math.sin(u * cycles * Math.PI * 2 + phase) +
          0.26 * Math.sin(u * cycles * Math.PI * 2 * 2.1 - phase * 1.35 + 0.6) +
          0.12 * Math.sin(u * cycles * Math.PI * 2 * 0.5 + phase * 0.7)
        );
        if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(244,244,242,0.78)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // corner registration marks
      ctx.strokeStyle = 'rgba(244,244,242,0.35)';
      ctx.lineWidth = 1;
      const m = 8, L = 9;
      [[x0, padT], [x1, padT], [x0, H - padB], [x1, H - padB]].forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.moveTo(cx - m - L, cy + 0.5); ctx.lineTo(cx - m, cy + 0.5);
        ctx.moveTo(cx + m, cy + 0.5); ctx.lineTo(cx + m + L, cy + 0.5);
        ctx.stroke();
      });
    }

    function syncUI() {
      for (const key of ['low', 'mid', 'high']) {
        if (inputs[key]) inputs[key].value = String(BANDS[key]);
        if (outputs[key]) outputs[key].textContent = fmtDb(BANDS[key]);
      }
      const active = PRESETS[presetName] &&
        PRESETS[presetName].low === BANDS.low &&
        PRESETS[presetName].mid === BANDS.mid &&
        PRESETS[presetName].high === BANDS.high;
      chips.forEach((chip) => {
        const on = active && chip.dataset.preset === presetName;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (readout) {
        const label = active ? PRESETS[presetName].label : 'CUSTOM';
        readout.textContent = label + ' / ' + (BANDS.mid >= 0 ? '+' : '−') + formatter.format(Math.abs(BANDS.mid)) + ' DB';
      }
      if (reduceMotion) draw(0);
    }

    function detectPreset() {
      const match = Object.keys(PRESETS).find((name) => {
        const p = PRESETS[name];
        return p.low === BANDS.low && p.mid === BANDS.mid && p.high === BANDS.high;
      });
      if (match) presetName = match;
    }

    Object.keys(BANDS).forEach((key) => {
      const input = inputs[key];
      if (!input) return;
      input.addEventListener('input', () => {
        BANDS[key] = parseFloat(input.value) || 0;
        const match = Object.keys(PRESETS).find((name) => {
          const p = PRESETS[name];
          return p[key] === BANDS[key] && ['low', 'mid', 'high'].filter((k) => k !== key).every((k) => p[k] === BANDS[k]);
        });
        if (match) presetName = match;
        syncUI();
      });
    });

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const p = PRESETS[chip.dataset.preset];
        if (!p) return;
        presetName = chip.dataset.preset;
        BANDS.low = p.low; BANDS.mid = p.mid; BANDS.high = p.high;
        syncUI();
      });
    });

    const reset = $('#lab-reset');
    if (reset) reset.addEventListener('click', () => {
      presetName = 'flat';
      BANDS.low = 0; BANDS.mid = 0; BANDS.high = 0;
      syncUI();
    });

    // label non-preset changes as CUSTOM immediately
    Object.keys(BANDS).forEach((key) => {
      const input = inputs[key];
      if (!input) return;
      input.addEventListener('input', () => {
        const matched = Object.keys(PRESETS).find((name) => {
          const p = PRESETS[name];
          return p.low === BANDS.low && p.mid === BANDS.mid && p.high === BANDS.high;
        });
        if (!matched) {
          presetName = 'custom';
          chips.forEach((chip) => { chip.classList.remove('is-active'); chip.setAttribute('aria-pressed', 'false'); });
          if (readout) readout.textContent = 'CUSTOM / ' + (BANDS.mid >= 0 ? '+' : '−') + formatter.format(Math.abs(BANDS.mid)) + ' DB';
        }
      });
    });

    resize();
    syncUI();
    draw(0);
    window.addEventListener('resize', resize, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(screen);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          labVisible = entry.isIntersecting;
          if (labVisible) draw(0);
        });
      }, { threshold: 0.05 }).observe(screen);
    } else { labVisible = true; }

    let raf = 0;
    const loop = (t) => {
      if (labVisible && !document.hidden) {
        if (reduceMotion) { if (!lastT) draw(0); }
        else { draw(lastT ? t - lastT : 16); lastT = t; }
      } else { lastT = t; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    motionQuery.addEventListener('change', (e) => {
      reduceMotion = e.matches;
      draw(0);
    });
  }

  /* ── Technical Matrix: column hover highlight ──────────────────── */
  function initMatrix() {
    const table = $('.matrix__table');
    if (!table) return;
    const cells = $$('th, td', table);
    const clear = () => cells.forEach((c) => c.classList.remove('is-col'));
    table.addEventListener('mouseover', (e) => {
      const cell = e.target.closest('th, td');
      if (!cell) return;
      clear();
      const idx = cell.cellIndex;
      cells.forEach((c) => { if (c.cellIndex === idx) c.classList.add('is-col'); });
    });
    table.addEventListener('mouseleave', clear);
  }

  /* ── Launch list form ──────────────────────────────────────────── */
  function initLaunchForm() {
    const form = $('#launch-form');
    const input = $('#launch-email');
    const msg = $('#email-msg');
    const success = $('#launch-success');
    const codeEl = $('#launch-code');
    if (!form || !input || !msg || !success) return;
    const field = $('.field', form);
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    const makeCode = () => {
      let hex = '';
      if (window.crypto && window.crypto.getRandomValues) {
        const arr = new Uint8Array(2);
        window.crypto.getRandomValues(arr);
        hex = Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      } else {
        hex = Math.floor(Math.random() * 0xFFFF).toString(16).padStart(4, '0').toUpperCase();
      }
      return 'KORD-' + hex + '-01';
    };

    const showSuccess = (code) => {
      form.hidden = true;
      success.hidden = false;
      if (codeEl) codeEl.textContent = code;
      success.setAttribute('tabindex', '-1');
      success.focus({ preventScroll: true });
    };

    const saved = store.get('kord_launch_ref_v1', null);
    if (saved && saved.code) showSuccess(saved.code);

    input.addEventListener('input', () => {
      if (field) field.classList.remove('is-error');
      if (msg.textContent) msg.textContent = '';
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = input.value.trim();
      if (msg.textContent) msg.textContent = '';
      if (field) field.classList.remove('is-error');

      if (!value) {
        msg.textContent = 'ENTER AN EMAIL ADDRESS.';
        if (field) field.classList.add('is-error');
        input.focus();
        return;
      }
      if (!EMAIL_RE.test(value)) {
        msg.textContent = 'ENTER A VALID EMAIL ADDRESS — E.G. NAME@STUDIO.COM.';
        if (field) field.classList.add('is-error');
        input.focus();
        return;
      }
      const code = makeCode();
      store.set('kord_launch_ref_v1', { email: value, code });
      showSuccess(code);
      showToast('LAUNCH LIST — CONFIRMED');
    });
  }

  /* ── Boot ──────────────────────────────────────────────────────── */
  function boot() {
    initClocks();
    initSplitText();
    initReveals();
    initCounters();
    initHero();
    initQuickView();
    initBag();
    initMenu();
    initKeys();
    initSoundLab();
    initMatrix();
    initLaunchForm();
    document.documentElement.dataset.kordReady = '1';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
