/* ══════════════════════════════════════════════════════════════════════
   REED — Interface & Interactions  (1.0)

   HUD · glass / rib controls · motion toggle · index overlay · plate
   lightbox (glass ↔ raw) · strip hover engines · scroll parallax ·
   newsletter form with validation + reference code.
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var R = window.__REED__;
  var REED = window.REED;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var smooth = reduced ? 'auto' : 'smooth';

  /* ── works ledger ───────────────────────────────────────────────── */
  var WORKS = {
    '01': { id: '01', name: 'Silhouette', tag: 'EVERY EDGE', src: 'assets/plates/01-hero-silhouette.webp', ribs: 82, angle: 0, focus: [0.44, 0.46],
            alt: 'Side-profile silhouette lit by warm bronze rim light against a dark sage studio' },
    '02': { id: '02', name: 'Noon Shaft', tag: 'LIGHT', src: 'assets/plates/02-arch-light.webp', ribs: 74, angle: 0, focus: [0.5, 0.5],
            alt: 'Afternoon sunlight falling through a concrete arch and tall glass wall' },
    '03': { id: '03', name: 'Smoked Vessel', tag: 'STILL LIFE', src: 'assets/plates/03-glass-vessels.webp', ribs: 76, angle: 7, focus: [0.5, 0.5],
            alt: 'Smoked amber glass vessels with a wisp of smoke on a dark slate surface' },
    '04': { id: '04', name: 'Still Drape', tag: 'TEXTURE', src: 'assets/plates/04-shadow-drape.webp', ribs: 88, angle: -6, focus: [0.5, 0.5],
            alt: 'Dark olive linen drape folded in low bronze light' },
    '05': { id: '05', name: 'Dark Ripple', tag: 'REFLECTION', src: 'assets/plates/05-water-refraction.webp', ribs: 84, angle: 9, focus: [0.5, 0.5],
            alt: 'Bronze light rippling across a dark still water surface' },
    '06': { id: '06', name: 'Studio Veil', tag: 'PORTRAIT', src: 'assets/plates/06-studio-portrait.webp', ribs: 66, angle: 0, focus: [0.5, 0.5],
            alt: 'A figure in a long coat veiled behind fluted glass and amber glow' }
  };
  var ORDER = ['01', '02', '03', '04', '05', '06'];

  /* ── HUD ────────────────────────────────────────────────────────── */
  var hud = $('#hud');
  function onScrollHud() { hud.classList.toggle('is-stuck', window.scrollY > 18); }
  window.addEventListener('scroll', onScrollHud, { passive: true });
  onScrollHud();

  /* ── reveal on approach ─────────────────────────────────────────── */
  var revealEls = $$('.reveal');
  if (reduced || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var revIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); revIO.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) { revIO.observe(el); });
  }

  /* ── glass + rib controls ───────────────────────────────────────── */
  function applyGlass(key) {
    REED.setGlass(key);
    var norm = (key === 'raw') ? 'RAW' : (key === '0.4' ? '0.4' : '1.0');
    $$('[data-glass]').forEach(function (b) {
      var on = b.getAttribute('data-glass') === key;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    R.glassMode = norm;
  }
  function applyRibs(preset) {
    REED.setRibs(preset);
    $$('[data-ribs]').forEach(function (b) {
      var on = b.getAttribute('data-ribs') === preset;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  $$('[data-glass]').forEach(function (b) {
    b.addEventListener('click', function () { applyGlass(b.getAttribute('data-glass')); });
  });
  $$('[data-ribs]').forEach(function (b) {
    b.addEventListener('click', function () { applyRibs(b.getAttribute('data-ribs')); });
  });

  /* ── motion toggle ──────────────────────────────────────────────── */
  var btnMotion = $('#btnMotion');
  var motionState = $('#motionState');
  var motionOn = true;
  btnMotion.addEventListener('click', function () {
    motionOn = !motionOn;
    REED.setMotion(motionOn);
    btnMotion.setAttribute('aria-pressed', motionOn ? 'true' : 'false');
    motionState.textContent = motionOn ? 'ON' : 'OFF';
  });

  /* ── scroll helpers ─────────────────────────────────────────────── */
  function scrollToTarget(el) {
    if (!el) return;
    if (el.id === 'hero') { window.scrollTo({ top: 0, behavior: smooth }); return; }
    var y = el.getBoundingClientRect().top + window.scrollY - (el.classList.contains('plate') ? 0 : 0);
    window.scrollTo({ top: y, behavior: smooth });
  }
  $('#btnContact').addEventListener('click', function () {
    closeIndex();
    scrollToTarget($('#contact'));
    window.setTimeout(function () { var em = $('#email'); if (em) em.focus({ preventScroll: true }); }, reduced ? 30 : 700);
  });
  $('#btnTop').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: smooth }); });

  /* ── index overlay ──────────────────────────────────────────────── */
  var indexOv = $('#indexOverlay');
  var btnIndex = $('#btnIndex');
  var indexTimer = 0;

  function openIndex() {
    window.clearTimeout(indexTimer);
    indexOv.hidden = false;
    window.requestAnimationFrame(function () { indexOv.classList.add('is-open'); });
    btnIndex.setAttribute('aria-expanded', 'true');
    doc.body.classList.add('is-locked');
    R.ui.indexOpen = true;
    var first = $('.index-row', indexOv);
    if (first) first.focus({ preventScroll: true });
  }
  function closeIndex() {
    if (!R.ui.indexOpen) return;
    indexOv.classList.remove('is-open');
    btnIndex.setAttribute('aria-expanded', 'false');
    R.ui.indexOpen = false;
    if (!R.ui.lightboxOpen) doc.body.classList.remove('is-locked');
    indexTimer = window.setTimeout(function () { indexOv.hidden = true; }, 480);
  }
  btnIndex.addEventListener('click', function () { R.ui.indexOpen ? closeIndex() : openIndex(); });
  $('#btnIndexClose').addEventListener('click', closeIndex);
  $$('.index-row', indexOv).forEach(function (row) {
    row.addEventListener('click', function () {
      var go = row.getAttribute('data-goto');
      closeIndex();
      var el = (go === 'hero') ? $('#hero') : (go === 'strip' ? $('#strip') : $('#plate-' + go));
      scrollToTarget(el);
    });
  });

  /* ── lightbox ───────────────────────────────────────────────────── */
  var lb = $('#lightbox');
  var lbFrame = $('#lbFrame');
  var lbStage = $('.lb__stage', lb);
  var lbImg = $('#lbImg');
  var lbCanvas = $('#lbCanvas');
  var lbName = $('#lbName');
  var lbMeta = $('#lbMeta');
  var lbCount = $('#lbCount');
  var lbClose = $('#lbClose');
  var lbPrev = $('#lbPrev');
  var lbNext = $('#lbNext');
  var lbViewBtns = $$('[data-lb-view]', lb);
  var lbIndex = 0;
  var lbTrigger = null;
  var lbTimer = 0;

  function sizeLightbox() {
    if (lb.hidden) return;
    var cs = window.getComputedStyle(lbStage);
    var innerW = lbStage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var innerH = lbStage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var mobile = window.innerWidth <= 760;
    var navSpace = mobile ? 8 : 168;
    var capH = 44;
    var maxH = Math.max(200, innerH - capH);
    var maxW = Math.max(160, innerW - navSpace);
    var h = Math.min(maxH, maxW / 0.75);
    var w = h * 0.75;
    lbFrame.style.width = Math.round(w) + 'px';
    lbFrame.style.height = Math.round(h) + 'px';
  }

  function setLbView(view, silent) {
    var raw = view === 'raw';
    lbViewBtns.forEach(function (b) {
      var on = b.getAttribute('data-lb-view') === view;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    R.ui.lightboxView = raw ? 'raw' : 'glass';
    if (!silent) REED.setLightboxGlass(R.ui.lightboxView);
  }

  function showWork(id) {
    var work = WORKS[id];
    if (!work) return;
    lbIndex = ORDER.indexOf(id);
    R.ui.lightboxWork = id;

    lbName.textContent = work.name;
    lbCount.textContent = work.id + ' / 06';
    lbMeta.textContent = 'PLATE ' + work.id + ' — ' + work.ribs + ' RIBS · ' + work.angle + '°';
    lbFrame.classList.add('is-loading');
    lbImg.src = work.src;
    lbImg.alt = work.alt;

    setLbView('glass', true);
    sizeLightbox();

    if (R.mode === 'webgl') {
      REED.setLightboxWork(lbCanvas, work);
    } else {
      /* CSS fallback — refresh rib width for the new work */
      lbCanvas.setAttribute('data-ribs', String(work.ribs));
      lbCanvas.setAttribute('data-angle', String(work.angle));
      REED.setRibs(R.ribsPreset);
    }
  }

  function openWork(id, trigger) {
    if (!WORKS[id]) return;
    closeIndex();
    lbTrigger = trigger || doc.activeElement;
    window.clearTimeout(lbTimer);
    lb.hidden = false;
    doc.body.classList.add('is-locked');
    R.ui.lightboxOpen = true;
    showWork(id);
    REED.showLightbox(true);
    window.requestAnimationFrame(function () {
      lb.classList.add('is-open');
      lbClose.focus({ preventScroll: true });
    });
    lbImg.onload = function () { lbFrame.classList.remove('is-loading'); REED.showLightbox(true); };
    if (lbImg.complete) lbFrame.classList.remove('is-loading');
  }

  function closeLightbox() {
    if (!R.ui.lightboxOpen) return;
    lb.classList.remove('is-open');
    R.ui.lightboxOpen = false;
    REED.showLightbox(false);
    if (!R.ui.indexOpen) doc.body.classList.remove('is-locked');
    lbTimer = window.setTimeout(function () {
      lb.hidden = true;
      R.ui.lightboxWork = null;
    }, 460);
    if (lbTrigger && lbTrigger.focus) lbTrigger.focus({ preventScroll: true });
  }

  function stepWork(delta) {
    var next = ORDER[(lbIndex + delta + ORDER.length) % ORDER.length];
    showWork(next);
    REED.showLightbox(true);
  }

  $$('[data-lightbox]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      openWork(el.getAttribute('data-lightbox'), el);
    });
  });
  lbClose.addEventListener('click', closeLightbox);
  lbPrev.addEventListener('click', function () { stepWork(-1); });
  lbNext.addEventListener('click', function () { stepWork(1); });
  lbViewBtns.forEach(function (b) {
    b.addEventListener('click', function () { setLbView(b.getAttribute('data-lb-view')); });
  });
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLightbox(); });
  window.addEventListener('resize', function () { sizeLightbox(); });

  /* keyboard */
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (R.ui.lightboxOpen) { closeLightbox(); return; }
      if (R.ui.indexOpen) { closeIndex(); return; }
    }
    if (R.ui.lightboxOpen) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepWork(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepWork(1); }
    }
  });

  /* ── strip tiles: hover engines ─────────────────────────────────── */
  $$('.strip__tile').forEach(function (tile) {
    var canvas = $('canvas[data-reed-canvas]', tile);
    if (!canvas) return;
    function on() {
      var inst = REED.setHover(canvas, true);
      if (!inst) tile.classList.add('is-live');
    }
    function off() {
      var inst = REED.setHover(canvas, false);
      if (!inst) tile.classList.remove('is-live');
    }
    tile.addEventListener('pointerenter', on);
    tile.addEventListener('pointerleave', off);
    tile.addEventListener('focus', on);
    tile.addEventListener('blur', off);
    tile.addEventListener('click', function () { off(); });
  });

  /* ── scroll parallax ────────────────────────────────────────────── */
  var parallaxEls = $$('[data-parallax]');
  var pQueued = false;
  function updateParallax() {
    pQueued = false;
    var vh = window.innerHeight;
    parallaxEls.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > vh + 200) return;
      var p = (rect.top + rect.height / 2 - vh / 2) / vh;   /* -1 .. 1 at center */
      if (reduced) p = 0;
      var canvas = $('canvas[data-reed-canvas]', el);
      if (canvas) REED.setParallax(canvas, p * 1.25);
      el.style.setProperty('--py', (p * 16).toFixed(1) + 'px');
    });
  }
  window.addEventListener('scroll', function () {
    if (!pQueued) { pQueued = true; window.requestAnimationFrame(updateParallax); }
  }, { passive: true });
  window.addEventListener('resize', updateParallax);
  updateParallax();

  /* ── newsletter form ────────────────────────────────────────────── */
  var form = $('#joinForm');
  var email = $('#email');
  var formMsg = $('#formMsg');
  var formRef = $('#formRef');
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function makeRef() {
    var out = '';
    if (window.crypto && window.crypto.getRandomValues) {
      var buf = new Uint8Array(4);
      window.crypto.getRandomValues(buf);
      for (var i = 0; i < 4; i++) out += CODE_CHARS[buf[i] % CODE_CHARS.length];
    } else {
      for (var j = 0; j < 4; j++) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return 'REED-' + out;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var value = (email.value || '').trim();
    form.classList.remove('is-done');
    if (!value) {
      form.classList.add('is-err');
      formMsg.textContent = 'Enter your email address.';
      R.ui.formState = 'error';
      email.focus();
      return;
    }
    if (!EMAIL_RE.test(value)) {
      form.classList.add('is-err');
      formMsg.textContent = 'That address doesn\u2019t look right.';
      R.ui.formState = 'error';
      email.focus();
      return;
    }
    form.classList.remove('is-err');
    formMsg.textContent = '';
    var ref = makeRef();
    formRef.textContent = ref;
    form.classList.add('is-done');
    R.ui.formState = 'success';
    R.ui.formRef = ref;
  });
  email.addEventListener('input', function () {
    if (form.classList.contains('is-err')) {
      form.classList.remove('is-err');
      formMsg.textContent = '';
      R.ui.formState = 'idle';
    }
  });

  /* initial state synced to DOM */
  R.ui.lightboxView = 'glass';
  R.ui.formState = 'idle';
})();
