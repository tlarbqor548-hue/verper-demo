/* ══════════════════════════════════════════════════════════════════════
   VERRE — app.js
   Header · mobile menu · reveal · fit-to-edge words · liquid engine hook
   magnetic cursor · collection tilt + quick view · bag drawer · craft tabs
   journal preview · private form · clocks · scroll-velocity marquee
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var reducedMotion = false;
  try { reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var finePointer = false;
  try { finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) {}

  /* ── Product catalogue ─────────────────────────────────────────── */
  var PRODUCTS = {
    nocturne: {
      idx: '01', name: 'Nocturne Vessel', sub: 'SMOKED AMBER · HAND-BLOWN VESSEL',
      price: 1480, ar: '4 / 3', img: 'assets/objects/01-nocturne-vessel.webp',
      alt: 'Nocturne Vessel — hand-blown smoked amber glass vessel',
      cap: 'FIG. 01 — NOCTURNE VESSEL',
      desc: 'A free-blown vessel in smoked amber, shaped on the pipe in a single breath.',
      specs: [
        ['MATERIAL', 'Smoked amber glass, iron-amber oxide'],
        ['DIMENSIONS', 'H 24 cm × Ø 19 cm'],
        ['WEIGHT', '1.8 kg'],
        ['EDITION', '24 + 2 artist proofs'],
        ['LEAD TIME', '4–6 weeks']
      ]
    },
    sphere: {
      idx: '02', name: 'Obsidian Sphere', sub: 'BLOWN OBSIDIAN · SPHERE',
      price: 1240, ar: '1 / 1', img: 'assets/objects/02-obsidian-sphere.webp',
      alt: 'Obsidian Sphere — mirror-black blown glass sphere',
      cap: 'FIG. 02 — OBSIDIAN SPHERE',
      desc: 'Mirror-black obsidian, blown and polished until it holds a second room.',
      specs: [
        ['MATERIAL', 'Blown obsidian glass'],
        ['DIMENSIONS', 'Ø 16 cm'],
        ['WEIGHT', '2.1 kg'],
        ['EDITION', '40'],
        ['LEAD TIME', '4–6 weeks']
      ]
    },
    arch: {
      idx: '03', name: 'Fumée Arch', sub: 'SMOKED GLASS · ARCHITECTURAL FORM',
      price: 2150, ar: '3 / 4', img: 'assets/objects/03-fumee-arch.webp',
      alt: 'Fumée Arch — sculptural smoked glass arch',
      cap: 'FIG. 03 — FUMÉE ARCH',
      desc: 'A smoked glass arch, cut and fused into a single architectural gesture.',
      specs: [
        ['MATERIAL', 'Smoked optical glass'],
        ['DIMENSIONS', 'H 31 × W 18 × D 9 cm'],
        ['WEIGHT', '4.6 kg'],
        ['EDITION', '12'],
        ['LEAD TIME', '6–8 weeks']
      ]
    },
    halo: {
      idx: '04', name: 'Pewter Halo', sub: 'BRUSHED PEWTER · RING STUDY',
      price: 890, ar: '1 / 1', img: 'assets/objects/04-pewter-halo.webp',
      alt: 'Pewter Halo — brushed pewter ring sculpture',
      cap: 'FIG. 04 — PEWTER HALO',
      desc: 'Solid pewter, brushed in circles until the light turns soft.',
      specs: [
        ['MATERIAL', 'Pewter 92 %, cast solid'],
        ['DIMENSIONS', 'Ø 22 cm'],
        ['WEIGHT', '1.2 kg'],
        ['EDITION', '60'],
        ['LEAD TIME', '3–5 weeks']
      ]
    },
    eclat: {
      idx: '05', name: 'Éclat Lens', sub: 'OPTICAL CRYSTAL · LENS',
      price: 1680, ar: '4 / 5', img: 'assets/objects/05-eclat-lens.webp',
      alt: 'Éclat Lens — circular optical crystal lens',
      cap: 'FIG. 05 — ÉCLAT LENS',
      desc: 'Optical crystal lens, ground to throw a quiet caustic flare.',
      specs: [
        ['MATERIAL', 'Optical crystal, clear'],
        ['DIMENSIONS', 'Ø 18 cm'],
        ['WEIGHT', '1.4 kg'],
        ['EDITION', '18'],
        ['LEAD TIME', '5–7 weeks']
      ]
    },
    dome: {
      idx: '06', name: 'Brume Dome', sub: 'SMOKE GREY GLASS · DOME',
      price: 1120, ar: '4 / 5', img: 'assets/objects/06-brume-dome.webp',
      alt: 'Brume Dome — hand-blown smoke-grey glass dome',
      cap: 'FIG. 06 — BRUME DOME',
      desc: 'Smoke-grey dome, hand-blown with a fire-polished rim.',
      specs: [
        ['MATERIAL', 'Smoke grey glass'],
        ['DIMENSIONS', 'Ø 20 × H 14 cm'],
        ['WEIGHT', '1.5 kg'],
        ['EDITION', '30'],
        ['LEAD TIME', '4–6 weeks']
      ]
    }
  };

  function money(n) { return '$' + Number(n).toLocaleString('en-US'); }
  function pad(n, len) { var s = String(Math.max(0, Math.round(n))); while (s.length < len) s = '0' + s; return s; }

  /* ── Header stuck state ───────────────────────────────────────── */
  var head = $('#site-head');
  function onScrollHead() {
    if (!head) return;
    head.classList.toggle('is-stuck', window.scrollY > 24);
  }
  window.addEventListener('scroll', onScrollHead, { passive: true });
  onScrollHead();

  /* ── Mobile menu ──────────────────────────────────────────────── */
  var menuBtn = $('#menu-toggle');
  var mobileMenu = $('#mobile-menu');
  function setMenu(open) {
    if (!menuBtn || !mobileMenu) return;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      mobileMenu.hidden = false;
      requestAnimationFrame(function () { mobileMenu.classList.add('is-open'); });
      document.body.classList.add('is-locked');
    } else {
      mobileMenu.classList.remove('is-open');
      document.body.classList.remove('is-locked');
      setTimeout(function () { if (menuBtn.getAttribute('aria-expanded') === 'false') mobileMenu.hidden = true; }, 450);
    }
  }
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', function () {
      setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
    });
    $$('a', mobileMenu).forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
  }

  /* ── Scroll reveal ────────────────────────────────────────────── */
  var reveals = $$('[data-reveal]');
  if (reducedMotion || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          revealIO.unobserve(en.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });
    reveals.forEach(function (el) { revealIO.observe(el); });
  }

  /* ── Fit-to-edge words (hero VERRE + footer VERRE) ────────────── */
  var fitEls = $$('[data-fit]');
  function fitWords() {
    fitEls.forEach(function (el) {
      var box = el.parentElement;
      if (!box) return;
      var cs = window.getComputedStyle(box);
      var avail = box.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
      if (avail <= 0) return;
      el.style.fontSize = '100px';
      var w = el.getBoundingClientRect().width;
      if (!w) return;
      var fs = 100 * avail / w * 0.998;
      el.style.fontSize = fs.toFixed(2) + 'px';
      // second measuring pass — lands exactly on the edge regardless of hinting
      var w2 = el.getBoundingClientRect().width;
      if (w2 > 0 && Math.abs(w2 - avail) > 1) {
        fs = fs * avail / w2 * 0.998;
        el.style.fontSize = fs.toFixed(2) + 'px';
      }
    });
  }
  var fitQueued = false;
  function queueFit() {
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(function () { fitQueued = false; fitWords(); });
  }
  fitWords();
  window.addEventListener('resize', queueFit, { passive: true });
  window.addEventListener('load', queueFit);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { fitWords(); measureMarquee(); });
  }
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', queueFit);
  }

  /* ── Liquid engine hook + readout ─────────────────────────────── */
  var roVel = $('#ro-vel'), roX = $('#ro-x'), roY = $('#ro-y');
  var lastReadout = { vel: '', x: '', y: '' };
  function onReadout(vel, x, y) {
    var v = (Math.round(vel * 100) / 100).toFixed(2);
    var xs = pad(x, 4), ys = pad(y, 4);
    if (roVel && v !== lastReadout.vel) { roVel.textContent = v; lastReadout.vel = v; }
    if (roX && xs !== lastReadout.x) { roX.textContent = xs; lastReadout.x = xs; }
    if (roY && ys !== lastReadout.y) { roY.textContent = ys; lastReadout.y = ys; }
  }
  if (window.VERRE_LIQUID && window.VERRE_LIQUID.init) {
    window.VERRE_LIQUID.init({
      canvas: $('#liquid-canvas'),
      heroEl: $('#hero'),
      heroMedia: $('#hero-media'),
      textureA: 'assets/objects/hero.webp',
      textureB: 'assets/objects/08-atelier-furnace.webp',
      onReadout: onReadout
    });
  }

  /* ── Custom magnetic liquid cursor ────────────────────────────── */
  (function cursorInit() {
    var cursor = $('#cursor');
    var label = $('#cursor-label');
    if (!cursor || !label || !finePointer || reducedMotion) return;
    document.documentElement.classList.add('has-cursor');

    var tx = -200, ty = -200, cx = -200, cy = -200;
    var on = false, lastAng = 0, lastSp = 0;

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      tx = e.clientX; ty = e.clientY;
      if (!on) { on = true; cx = tx; cy = ty; cursor.classList.add('is-on'); }
    }, { passive: true });
    document.addEventListener('mouseleave', function () {
      on = false; cursor.classList.remove('is-on');
    });

    document.addEventListener('pointerover', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-cursor]') : null;
      if (t) {
        var lbl = t.getAttribute('data-cursor') || 'OPEN';
        if (label.textContent !== lbl) label.textContent = lbl;
        cursor.classList.add('is-hover');
      } else if (e.target && e.target.closest && e.target.closest('a, button, input, label')) {
        label.textContent = '';
        cursor.classList.add('is-hover');
      } else {
        label.textContent = '';
        cursor.classList.remove('is-hover');
      }
    });

    function tick() {
      requestAnimationFrame(tick);
      if (!on) return;
      var nx = cx + (tx - cx) * 0.22;
      var ny = cy + (ty - cy) * 0.22;
      var dx = nx - cx, dy = ny - cy;
      cx = nx; cy = ny;
      var sp = Math.min(Math.sqrt(dx * dx + dy * dy), 60);
      if (sp > 0.4) lastAng = Math.atan2(dy, dx);
      lastSp = lastSp + (sp - lastSp) * 0.25;
      var sx = 1 + Math.min(lastSp / 55, 0.55);
      var sy = 1 / (1 + Math.min(lastSp / 95, 0.32));
      cursor.style.transform =
        'translate3d(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px,0) translate(-50%,-50%) rotate(' +
        lastAng.toFixed(3) + 'rad) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
      label.style.transform = 'rotate(' + (-lastAng).toFixed(3) + 'rad) scale(' + (1 / sx).toFixed(3) + ',' + (1 / sy).toFixed(3) + ')';
    }
    tick();
  })();

  /* ── Collection cards — 3D tilt + sheen + quick view ──────────── */
  $$('.card').forEach(function (card) {
    var media = $('.card__media', card);
    if (!media) return;
    media.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || reducedMotion) return;
      var r = media.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width;
      var py = (e.clientY - r.top) / r.height;
      card.classList.add('is-tilting');
      media.style.setProperty('--ry', ((px - 0.5) * 6.5).toFixed(2) + 'deg');
      media.style.setProperty('--rx', ((0.5 - py) * 6.5).toFixed(2) + 'deg');
      media.style.setProperty('--sx', ((px - 0.5) * -14).toFixed(1) + 'px');
      media.style.setProperty('--sy', ((py - 0.5) * -14).toFixed(1) + 'px');
      media.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      media.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    });
    media.addEventListener('pointerleave', function () {
      card.classList.remove('is-tilting');
      media.style.setProperty('--rx', '0deg'); media.style.setProperty('--ry', '0deg');
      media.style.setProperty('--sx', '0px'); media.style.setProperty('--sy', '0px');
    });
    media.addEventListener('click', function () { openQuickView(card.getAttribute('data-product')); });
  });

  /* ── Quick View modal ─────────────────────────────────────────── */
  var qv = $('#quickview');
  var qvImg = $('#qv-img'), qvCap = $('#qv-cap'), qvIdx = $('#qv-idx'), qvName = $('#qv-name');
  var qvSub = $('#qv-sub'), qvPrice = $('#qv-price'), qvDesc = $('#qv-desc'), qvSpecs = $('#qv-specs');
  var qvQty = $('#qv-qty'), qvAddPrice = $('#qv-add-price'), qvAdd = $('#qv-add');
  var qvState = { id: 'nocturne', qty: 1, lastFocus: null };

  function openQuickView(id) {
    var p = PRODUCTS[id];
    if (!p || !qv) return;
    qvState.id = id; qvState.qty = 1; qvState.lastFocus = document.activeElement;
    qvImg.src = p.img; qvImg.alt = p.alt;
    qvImg.style.setProperty('--ar', p.ar);
    qvCap.textContent = p.cap;
    qvIdx.textContent = p.idx + ' / 06';
    qvName.textContent = p.name;
    qvSub.textContent = p.sub;
    qvPrice.textContent = money(p.price);
    qvDesc.textContent = p.desc;
    var rows = '';
    for (var i = 0; i < p.specs.length; i++) {
      rows += '<div><dt class="mono">' + p.specs[i][0] + '</dt><dd>' + p.specs[i][1] + '</dd></div>';
    }
    qvSpecs.innerHTML = rows;
    qvQty.textContent = '1';
    qvAddPrice.textContent = '— ' + money(p.price);
    qv.hidden = false;
    document.body.classList.add('is-locked');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { qv.classList.add('is-open'); });
    });
    var closeBtn = $('.modal__close', qv);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }
  function closeQuickView() {
    if (!qv || qv.hidden) return;
    qv.classList.remove('is-open');
    setTimeout(function () {
      qv.hidden = true;
      if (!bagDrawerOpen() && !menuOpen()) document.body.classList.remove('is-locked');
      if (qvState.lastFocus && qvState.lastFocus.focus) qvState.lastFocus.focus({ preventScroll: true });
    }, 320);
  }
  if (qv) {
    $$('[data-qv-close]', qv).forEach(function (el) { el.addEventListener('click', closeQuickView); });
    $('#qv-dec').addEventListener('click', function () {
      qvState.qty = Math.max(1, qvState.qty - 1);
      qvQty.textContent = String(qvState.qty);
      qvAddPrice.textContent = '— ' + money(qvState.qty * PRODUCTS[qvState.id].price);
    });
    $('#qv-inc').addEventListener('click', function () {
      qvState.qty = Math.min(9, qvState.qty + 1);
      qvQty.textContent = String(qvState.qty);
      qvAddPrice.textContent = '— ' + money(qvState.qty * PRODUCTS[qvState.id].price);
    });
    qvAdd.addEventListener('click', function () {
      addToBag(qvState.id, qvState.qty);
      closeQuickView();
      setTimeout(function () { openBag(); }, 180);
    });
  }

  /* ── Bag + drawer ─────────────────────────────────────────────── */
  var BAG_KEY = 'verre-bag-v1';
  var bag = [];
  var drawer = $('#bag-drawer');
  var bagItems = $('#bag-items');
  var bagCountEl = $('#bag-count'), bagCount2 = $('#bag-count-2'), bagSub = $('#bag-subtotal');
  var bagBtn = $('#bag-open'), bagMsg = $('#bag-msg');

  try { bag = JSON.parse(window.localStorage.getItem(BAG_KEY) || '[]') || []; } catch (e) { bag = []; }
  if (!Array.isArray(bag)) bag = [];
  bag = bag.filter(function (it) { return it && PRODUCTS[it.id] && it.qty > 0; });

  function saveBag() {
    try { window.localStorage.setItem(BAG_KEY, JSON.stringify(bag)); } catch (e) {}
  }
  function bagCount() { return bag.reduce(function (n, it) { return n + it.qty; }, 0); }
  function bagTotal() { return bag.reduce(function (n, it) { return n + it.qty * PRODUCTS[it.id].price; }, 0); }
  function bagDrawerOpen() { return drawer && !drawer.hidden && drawer.classList.contains('is-open'); }
  function menuOpen() { return mobileMenu && !mobileMenu.hidden && mobileMenu.classList.contains('is-open'); }

  function renderBag() {
    var n = bagCount();
    if (bagCountEl) bagCountEl.textContent = '(' + n + ')';
    if (bagCount2) bagCount2.textContent = '(' + n + ')';
    if (bagSub) bagSub.textContent = money(bagTotal());
    if (!bagItems) return;
    if (!bag.length) {
      bagItems.innerHTML = '<p class="drawer__empty mono">YOUR BAG IS EMPTY — SIX OBJECTS AWAIT.</p>';
      return;
    }
    bagItems.innerHTML = bag.map(function (it) {
      var p = PRODUCTS[it.id];
      return '<div class="bag-item" data-id="' + it.id + '">' +
        '<img class="bag-item__thumb" src="' + p.img + '" alt="' + p.name + '" width="64" height="64">' +
        '<div class="bag-item__main">' +
        '<p class="bag-item__name">' + p.name + '</p>' +
        '<p class="bag-item__spec mono">' + p.sub + '</p>' +
        '<div class="bag-item__ctrl">' +
        '<button class="bag-item__qbtn" type="button" data-bag-dec aria-label="Decrease quantity">−</button>' +
        '<span class="bag-item__qval mono">' + it.qty + '</span>' +
        '<button class="bag-item__qbtn" type="button" data-bag-inc aria-label="Increase quantity">+</button>' +
        '<button class="bag-item__remove mono" type="button" data-bag-remove>REMOVE</button>' +
        '</div></div>' +
        '<p class="bag-item__price mono">' + money(p.price * it.qty) + '</p>' +
        '</div>';
    }).join('');
  }

  function addToBag(id, qty) {
    if (!PRODUCTS[id]) return;
    var found = null;
    for (var i = 0; i < bag.length; i++) { if (bag[i].id === id) { found = bag[i]; break; } }
    if (found) found.qty = Math.min(99, found.qty + qty); else bag.push({ id: id, qty: qty });
    saveBag(); renderBag();
    if (bagBtn) {
      bagBtn.classList.remove('is-pulse');
      void bagBtn.offsetWidth;
      bagBtn.classList.add('is-pulse');
    }
  }

  function openBag() {
    if (!drawer) return;
    if (bagMsg) bagMsg.textContent = '';
    drawer.hidden = false;
    document.body.classList.add('is-locked');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { drawer.classList.add('is-open'); });
    });
    var c = $('.drawer__close', drawer);
    if (c) c.focus({ preventScroll: true });
  }
  function closeBag() {
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove('is-open');
    setTimeout(function () {
      drawer.hidden = true;
      if (!qvOpen()) document.body.classList.remove('is-locked');
    }, 420);
  }
  function qvOpen() { return qv && !qv.hidden && qv.classList.contains('is-open'); }

  if (bagBtn) bagBtn.addEventListener('click', openBag);
  if (drawer) {
    $$('[data-bag-close]', drawer).forEach(function (el) { el.addEventListener('click', closeBag); });
    drawer.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button') : null;
      if (!btn) return;
      var item = btn.closest('.bag-item');
      if (!item) return;
      var id = item.getAttribute('data-id');
      var rec = null;
      for (var i = 0; i < bag.length; i++) { if (bag[i].id === id) { rec = bag[i]; break; } }
      if (!rec) return;
      if (btn.hasAttribute('data-bag-inc')) rec.qty = Math.min(99, rec.qty + 1);
      else if (btn.hasAttribute('data-bag-dec')) rec.qty = rec.qty - 1;
      else if (btn.hasAttribute('data-bag-remove')) rec.qty = 0;
      bag = bag.filter(function (it) { return it.qty > 0; });
      saveBag(); renderBag();
    });
    var checkout = $('#bag-checkout');
    if (checkout) checkout.addEventListener('click', function () {
      if (!bag.length) { if (bagMsg) bagMsg.textContent = 'YOUR BAG IS EMPTY.'; return; }
      if (bagMsg) bagMsg.textContent = 'TEMPLATE DEMO — CONNECT STRIPE OR GUMROAD TO COMPLETE CHECKOUT.';
    });
  }
  renderBag();

  /* ── Escape closes topmost layer ──────────────────────────────── */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (qvOpen()) { closeQuickView(); return; }
    if (bagDrawerOpen()) { closeBag(); return; }
    if (menuOpen()) { setMenu(false); }
  });

  /* ── Craft & materiality tabs ─────────────────────────────────── */
  var craftTabs = $$('.craft__tab');
  var craftPanels = $$('.craft__panel');
  function selectCraft(name, focus) {
    craftTabs.forEach(function (t) {
      var on = t.getAttribute('data-craft') === name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    craftPanels.forEach(function (p) {
      p.classList.toggle('is-active', p.getAttribute('data-panel') === name);
    });
  }
  craftTabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectCraft(t.getAttribute('data-craft')); });
    t.addEventListener('keydown', function (e) {
      var k = e.key, n = i;
      if (k === 'ArrowRight') n = (i + 1) % craftTabs.length;
      else if (k === 'ArrowLeft') n = (i - 1 + craftTabs.length) % craftTabs.length;
      else if (k === 'Home') n = 0;
      else if (k === 'End') n = craftTabs.length - 1;
      else return;
      e.preventDefault();
      selectCraft(craftTabs[n].getAttribute('data-craft'), true);
    });
  });

  /* ── Journal hover preview ────────────────────────────────────── */
  var preview = $('#journal-preview');
  var pImg = $('#journal-preview-img'), pLbl = $('#journal-preview-label');
  var pvX = 0, pvY = 0, pvTX = 0, pvTY = 0, pvOn = false;
  $$('.ledger__link').forEach(function (link) {
    link.addEventListener('click', function (e) { e.preventDefault(); });
    link.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch' || !preview) return;
      pImg.src = link.getAttribute('data-preview');
      pLbl.textContent = link.getAttribute('data-preview-label');
      pvX = pvTX = e.clientX; pvY = pvTY = e.clientY;
      preview.style.setProperty('--px', pvX.toFixed(1) + 'px');
      preview.style.setProperty('--py', pvY.toFixed(1) + 'px');
      pvOn = true;
      preview.classList.add('is-on');
    });
    link.addEventListener('pointermove', function (e) { pvTX = e.clientX; pvTY = e.clientY; });
    link.addEventListener('pointerleave', function () {
      pvOn = false;
      if (preview) preview.classList.remove('is-on');
    });
  });
  function previewTick() {
    requestAnimationFrame(previewTick);
    if (!pvOn || !preview || reducedMotion) return;
    pvX += (pvTX - pvX) * 0.16;
    pvY += (pvTY - pvY) * 0.16;
    preview.style.setProperty('--px', pvX.toFixed(1) + 'px');
    preview.style.setProperty('--py', pvY.toFixed(1) + 'px');
  }
  previewTick();

  /* ── Private viewing form ─────────────────────────────────────── */
  var form = $('#private-form');
  if (form) {
    var emailWrap = $('#field-email'), cityWrap = $('#field-city');
    var emailIn = $('#pv-email'), cityIn = $('#pv-city');
    var emailErr = $('#pv-email-err'), cityErr = $('#pv-city-err');
    var doneEl = $('#private-done');

    function setErr(wrap, errEl, msg) {
      if (msg) { wrap.classList.add('has-error'); errEl.textContent = msg; }
      else { wrap.classList.remove('has-error'); errEl.textContent = ''; }
    }
    emailIn.addEventListener('input', function () { setErr(emailWrap, emailErr, ''); });
    cityIn.addEventListener('input', function () { setErr(cityWrap, cityErr, ''); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = emailIn.value.trim(), city = cityIn.value.trim();
      var ok = true;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setErr(emailWrap, emailErr, 'ENTER A VALID EMAIL ADDRESS'); ok = false; }
      else setErr(emailWrap, emailErr, '');
      if (city.length < 2) { setErr(cityWrap, cityErr, 'TELL THE ATELIER YOUR CITY'); ok = false; }
      else setErr(cityWrap, cityErr, '');
      if (!ok) {
        (emailWrap.classList.contains('has-error') ? emailIn : cityIn).focus();
        return;
      }
      var now = new Date();
      var ref = 'VERRE-' + String(now.getFullYear()).slice(2) +
        padStr(now.getMonth() + 1, 2) + padStr(now.getDate(), 2) + '-' +
        Math.random().toString(36).slice(2, 6).toUpperCase();
      form.classList.add('is-sent');
      doneEl.hidden = false;
      doneEl.innerHTML = 'MERCI — YOU ARE ON THE LIST. REF <b>' + ref + '</b>';
      doneEl.setAttribute('data-email', email);
    });
  }
  function padStr(n, len) { var s = String(n); while (s.length < len) s = '0' + s; return s; }

  /* ── Paris / Seoul live clocks ────────────────────────────────── */
  var parisEl = $('#clock-paris'), seoulEl = $('#clock-seoul');
  if (parisEl && seoulEl && window.Intl && Intl.DateTimeFormat) {
    try {
      var fParis = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      var fSeoul = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      var tickClocks = function () {
        var d = new Date();
        parisEl.textContent = fParis.format(d);
        seoulEl.textContent = fSeoul.format(d);
      };
      tickClocks();
      setInterval(tickClocks, 1000);
    } catch (e) {}
  }

  /* ── Scroll-velocity marquee ──────────────────────────────────── */
  var mTrack = $('#marquee-track');
  var mRow = mTrack ? $('.marquee__row', mTrack) : null;
  var mRowW = 0, mOffset = 0, mLast = 0, scrollVel = 0, lastScrollY = window.scrollY;
  function measureMarquee() {
    if (mRow) mRowW = mRow.getBoundingClientRect().width;
  }
  measureMarquee();
  window.addEventListener('resize', function () { measureMarquee(); }, { passive: true });
  window.addEventListener('scroll', function () {
    var y = window.scrollY;
    var inst = y - lastScrollY;
    lastScrollY = y;
    scrollVel += (inst - scrollVel) * 0.35;
  }, { passive: true });

  function marqueeTick(now) {
    requestAnimationFrame(marqueeTick);
    if (!mTrack || reducedMotion) return;
    if (!mLast) mLast = now;
    var dt = Math.min((now - mLast) / 1000, 0.05);
    mLast = now;
    scrollVel *= 0.93;
    if (!mRowW) measureMarquee();
    var base = 46; // px / s — slow drift
    var boost = Math.min(Math.abs(scrollVel) * 7, 680);
    var dir = scrollVel < -1.5 ? -1 : 1;
    mOffset += (base + boost) * dt * dir;
    if (mRowW > 0) mOffset = ((mOffset % mRowW) + mRowW) % mRowW;
    var skew = Math.max(-4, Math.min(4, scrollVel * 0.22));
    mTrack.style.transform = 'translate3d(' + (-mOffset).toFixed(2) + 'px,0,0) skewX(' + skew.toFixed(2) + 'deg)';
  }
  requestAnimationFrame(marqueeTick);

  /* ── Expose a tiny app handle for QA / customisation ──────────── */
  window.__VERRE_APP__ = {
    products: PRODUCTS,
    openQuickView: openQuickView,
    closeQuickView: closeQuickView,
    openBag: openBag,
    closeBag: closeBag,
    getBag: function () { return bag.slice(); }
  };
})();
