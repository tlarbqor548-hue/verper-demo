/* MOCKSTAGE — built-in sample screens, drawn procedurally on Canvas 2D.
   Three high-fidelity UI mock screens: Dashboard, Landing, Mobile app.
   Cache is keyed by id + scale so exports at 4K/6K re-render vectors crisp. */
(function (global) {
  'use strict';

  const FONT = {
    display: '"Bricolage Grotesque", "Arial Narrow", Arial, sans-serif',
    text: '"Schibsted Grotesk", "Helvetica Neue", Arial, sans-serif',
    mono: '"Spline Sans Mono", "SFMono-Regular", Menlo, monospace'
  };

  function rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.arcTo(x + w, y, x + w, y + r, r);
    g.lineTo(x + w, y + h - r);
    g.arcTo(x + w, y + h, x + w - r, y + h, r);
    g.lineTo(x + r, y + h);
    g.arcTo(x, y + h, x, y + h - r, r);
    g.lineTo(x, y + r);
    g.arcTo(x, y, x + r, y, r);
    g.closePath();
  }

  function T(g, s, x, y, o) {
    o = o || {};
    const size = o.size || 14;
    const weight = o.weight || 500;
    g.font = weight + ' ' + size + 'px ' + FONT[o.family || 'text'];
    g.fillStyle = o.color || '#000';
    g.textAlign = o.align || 'left';
    g.textBaseline = o.baseline || 'alphabetic';
    const ls = o.ls == null ? 0 : o.ls;
    if ('letterSpacing' in g) g.letterSpacing = ls ? ls + 'px' : '0px';
    g.fillText(s, x, y);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
  }

  function L(g, x1, y1, x2, y2, color, lw) {
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
    g.strokeStyle = color; g.lineWidth = lw || 1; g.stroke();
  }

  function smoothPath(g, pts) {
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const last = pts[pts.length - 1];
    g.lineTo(last[0], last[1]);
  }

  /* --------------------------------------------------------------------------
     SAMPLE 01 — Dashboard (1440 × 900 design units)
     -------------------------------------------------------------------------- */
  function drawDashboard(g) {
    const W = 1440, H = 900;
    const ink = '#14171B', paper = '#F3F0EA', line = '#DDD7CB', muted = '#8A8474', accent = '#D6FF4B';
    g.fillStyle = paper; g.fillRect(0, 0, W, H);

    /* sidebar */
    g.fillStyle = '#14171B'; g.fillRect(0, 0, 236, H);
    g.fillStyle = accent; g.fillRect(28, 30, 11, 11);
    T(g, 'NORTHWIND', 48, 42, { family: 'display', size: 18, weight: 700, color: '#F4F1EA', ls: 1.6 });
    T(g, 'WORKSPACE', 28, 98, { family: 'mono', size: 10.5, weight: 500, color: '#6F7A85', ls: 1.8 });
    const nav = ['Overview', 'Revenue', 'Customers', 'Reports', 'Automations'];
    nav.forEach(function (it, i) {
      const y = 116 + i * 36;
      if (i === 0) {
        g.fillStyle = 'rgba(255,255,255,0.075)'; g.fillRect(12, y, 212, 32);
        g.fillStyle = accent; g.fillRect(12, y, 2, 32);
        T(g, it, 30, y + 21, { size: 13.5, weight: 600, color: '#F4F1EA' });
        T(g, '01', 208, y + 20, { family: 'mono', size: 10, color: '#6F7A85', align: 'right' });
      } else {
        T(g, it, 30, y + 21, { size: 13.5, weight: 500, color: '#95A0AB' });
      }
    });
    L(g, 24, 314, 212, 314, '#272D34', 1);
    T(g, 'MANAGE', 28, 342, { family: 'mono', size: 10.5, weight: 500, color: '#6F7A85', ls: 1.8 });
    ['Team', 'Billing', 'Settings'].forEach(function (it, i) {
      T(g, it, 30, 116 + 36 * 5 + 36 + i * 36 + 21, { size: 13.5, weight: 500, color: '#95A0AB' });
    });
    /* user block */
    L(g, 24, H - 92, 212, H - 92, '#272D34', 1);
    g.fillStyle = '#2A3037'; rr(g, 24, H - 74, 32, 32, 6); g.fill();
    T(g, 'MP', 40, H - 54, { family: 'mono', size: 10.5, weight: 600, color: '#F4F1EA', align: 'center' });
    T(g, 'Mina Park', 68, H - 58, { size: 13, weight: 600, color: '#F4F1EA' });
    T(g, 'Operations · Admin', 68, H - 41, { size: 11.5, weight: 500, color: '#6F7A85' });

    /* top bar */
    L(g, 236, 63.5, W, 63.5, line, 1);
    T(g, 'Workspace', 272, 38, { size: 12.5, weight: 500, color: muted });
    T(g, '/', 348, 38, { family: 'mono', size: 12.5, color: '#B9B3A5' });
    T(g, 'Overview', 366, 38, { size: 12.5, weight: 600, color: ink });
    g.strokeStyle = '#D2CBBE'; g.lineWidth = 1; rr(g, 1060, 17.5, 186, 30, 15); g.stroke();
    T(g, '01 Nov — 30 Nov 2026', 1153, 37, { family: 'mono', size: 11, weight: 500, color: '#4A463D', align: 'center' });
    g.fillStyle = ink; rr(g, 1262, 17.5, 138, 30, 15); g.fill();
    T(g, 'Export data', 1331, 37, { size: 12, weight: 600, color: '#F4F1EA', align: 'center' });

    /* headline */
    T(g, 'Revenue Overview', 272, 124, { family: 'display', size: 36, weight: 600, color: ink, ls: -0.5 });
    T(g, 'Monthly recurring revenue across every plan and region.', 272, 150, { size: 13.5, weight: 500, color: muted });
    T(g, 'LAST SYNC — 09:42 KST', 1400, 124, { family: 'mono', size: 10.5, weight: 500, color: '#9A9484', align: 'right', ls: 1.4 });

    /* KPI cards */
    const kpis = [
      { label: 'MRR', value: '$48,290', delta: '+12.4%', note: ' vs last month', spark: [10, 14, 12, 18, 17, 22, 21, 28, 27, 34] },
      { label: 'ACTIVE SEATS', value: '2,480', delta: '+86', note: ' this week', spark: [16, 18, 17, 20, 22, 21, 25, 26, 29, 31] },
      { label: 'NET CHURN', value: '1.8%', delta: '−0.3 pt', note: ' vs Oct', spark: [30, 28, 29, 26, 25, 23, 24, 21, 19, 17] }
    ];
    const cw = (1128 - 32) / 3, cy = 176, ch = 138;
    kpis.forEach(function (k, i) {
      const x = 272 + i * (cw + 16);
      g.fillStyle = '#FBFAF6'; rr(g, x, cy, cw, ch, 14); g.fill();
      g.strokeStyle = line; g.lineWidth = 1; rr(g, x + 0.5, cy + 0.5, cw - 1, ch - 1, 14); g.stroke();
      T(g, k.label, x + 24, cy + 34, { family: 'mono', size: 10.5, weight: 500, color: muted, ls: 1.6 });
      T(g, k.value, x + 24, cy + 88, { family: 'display', size: 38, weight: 700, color: ink, ls: -0.8 });
      T(g, k.delta, x + 24, cy + 114, { size: 12.5, weight: 700, color: '#1D7A46' });
      T(g, k.note, x + 24 + (k.delta.length * 7.4), cy + 114, { size: 12.5, weight: 500, color: muted });
      /* sparkline */
      const sx = x + cw - 122, sy = cy + 52, sw = 98, sh = 48;
      const mn = Math.min.apply(null, k.spark), mx = Math.max.apply(null, k.spark);
      g.beginPath();
      k.spark.forEach(function (v, j) {
        const px = sx + (j / (k.spark.length - 1)) * sw;
        const py = sy + sh - ((v - mn) / (mx - mn || 1)) * sh;
        if (j === 0) g.moveTo(px, py); else g.lineTo(px, py);
      });
      g.strokeStyle = i === 2 ? '#9C9484' : ink; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
      const lx = sx + sw, ly = sy + sh - ((k.spark[k.spark.length - 1] - mn) / (mx - mn || 1)) * sh;
      g.beginPath(); g.arc(lx, ly, 3.2, 0, Math.PI * 2); g.fillStyle = accent; g.fill();
      g.strokeStyle = ink; g.lineWidth = 1.4; g.stroke();
    });

    /* chart card */
    const chx = 272, chy = 330, chw = 628, chh = 530;
    g.fillStyle = '#FBFAF6'; rr(g, chx, chy, chw, chh, 14); g.fill();
    g.strokeStyle = line; g.lineWidth = 1; rr(g, chx + 0.5, chy + 0.5, chw - 1, chh - 1, 14); g.stroke();
    T(g, 'Net revenue', chx + 24, chy + 36, { size: 14.5, weight: 600, color: ink });
    T(g, 'Trailing 12 months', chx + 122, chy + 36, { size: 13, weight: 500, color: muted });
    T(g, 'FY 2026', chx + chw - 24, chy + 36, { family: 'mono', size: 10.5, weight: 500, color: muted, align: 'right', ls: 1.4 });
    const gx0 = chx + 66, gx1 = chx + chw - 26, gy0 = chy + 92, gy1 = chy + 398;
    [0, 1, 2, 3, 4].forEach(function (i) {
      const y = gy0 + (gy1 - gy0) * (i / 4);
      L(g, gx0, y, gx1, y, i === 4 ? '#CFC8BA' : '#E8E3D8', 1);
      const lab = [60, 45, 30, 15, 0][i] + 'K';
      T(g, lab, gx0 - 12, y + 4, { family: 'mono', size: 10.5, weight: 500, color: '#9A9484', align: 'right' });
    });
    const vals = [21, 25, 23, 30, 28, 34, 32, 39, 43, 40, 46, 54];
    const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
    const pts = vals.map(function (v, i) {
      return [gx0 + (i / 11) * (gx1 - gx0), gy1 - (v / 60) * (gy1 - gy0)];
    });
    g.save();
    g.beginPath(); smoothPath(g, pts);
    g.lineTo(gx1, gy1); g.lineTo(gx0, gy1); g.closePath();
    const ag = g.createLinearGradient(0, gy0, 0, gy1);
    ag.addColorStop(0, 'rgba(20,23,27,0.13)'); ag.addColorStop(1, 'rgba(20,23,27,0.00)');
    g.fillStyle = ag; g.fill();
    g.restore();
    g.beginPath(); smoothPath(g, pts); g.strokeStyle = ink; g.lineWidth = 2.6; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
    months.forEach(function (m, i) {
      T(g, m, gx0 + (i / 11) * (gx1 - gx0), gy1 + 26, { family: 'mono', size: 10.5, weight: 500, color: '#9A9484', align: 'center' });
    });
    /* accent highlight on final quarter */
    const lp = pts[pts.length - 1];
    g.beginPath(); g.arc(lp[0], lp[1], 5, 0, Math.PI * 2); g.fillStyle = accent; g.fill();
    g.strokeStyle = ink; g.lineWidth = 1.8; g.stroke();
    g.strokeStyle = '#BEB6A6'; g.lineWidth = 1; g.setLineDash([4, 4]);
    L(g, lp[0], lp[1] + 8, lp[0], gy1, '#C9C1B1', 1);
    g.setLineDash([]);
    /* footnote strip */
    L(g, chx + 24, chy + 452, chx + chw - 24, chy + 452, '#E8E3D8', 1);
    T(g, 'Q4 run-rate', chx + 24, chy + 486, { family: 'mono', size: 10.5, weight: 500, color: muted, ls: 1.4 });
    T(g, '$61,400', chx + 140, chy + 488, { family: 'display', size: 22, weight: 700, color: ink });
    T(g, '+9.1% QoQ', chx + chw - 24, chy + 487, { size: 12, weight: 600, color: '#1D7A46', align: 'right' });

    /* right column — plans */
    const rx = 916, rw = 484;
    g.fillStyle = '#FBFAF6'; rr(g, rx, 330, rw, 254, 14); g.fill();
    g.strokeStyle = line; g.lineWidth = 1; rr(g, rx + 0.5, 330.5, rw - 1, 253, 14); g.stroke();
    T(g, 'Revenue by plan', rx + 24, 366, { size: 14.5, weight: 600, color: ink });
    const plans = [['Scale', '$499 / mo', 0.42], ['Studio', '$249 / mo', 0.28], ['Team', '$99 / mo', 0.19], ['Starter', '$39 / mo', 0.11]];
    plans.forEach(function (p, i) {
      const y = 400 + i * 42;
      T(g, p[0], rx + 24, y + 12, { size: 13, weight: 600, color: ink });
      T(g, p[1], rx + rw - 24, y + 12, { family: 'mono', size: 11, weight: 500, color: '#5F5A50', align: 'right' });
      g.fillStyle = '#E8E3D8'; g.fillRect(rx + 24, y + 22, rw - 48, 3);
      g.fillStyle = i === 0 ? ink : '#4A463D'; g.fillRect(rx + 24, y + 22, (rw - 48) * p[2] / 0.42 * 0.42, 3);
      g.fillStyle = accent; g.fillRect(rx + 24 + (rw - 48) * p[2] - 3, y + 22, 3, 3);
    });

    /* right column — activity */
    g.fillStyle = '#FBFAF6'; rr(g, rx, 600, rw, 260, 14); g.fill();
    g.strokeStyle = line; g.lineWidth = 1; rr(g, rx + 0.5, 600.5, rw - 1, 259, 14); g.stroke();
    T(g, 'Recent activity', rx + 24, 636, { size: 14.5, weight: 600, color: ink });
    const acts = [
      ['09:42', 'Scale plan renewed — Aster Studio'],
      ['09:15', 'New seat added — Junho L.'],
      ['08:58', 'Invoice #4821 paid — $1,497.00'],
      ['08:20', 'Trial converted — North Pier Co.']
    ];
    acts.forEach(function (a, i) {
      const y = 668 + i * 46;
      T(g, a[0], rx + 24, y + 4, { family: 'mono', size: 10.5, weight: 500, color: '#9A9484' });
      T(g, a[1], rx + 78, y + 4, { size: 13, weight: 500, color: '#2A2823' });
      if (i < acts.length - 1) L(g, rx + 24, y + 20, rx + rw - 24, y + 20, '#EDE9DF', 1);
    });
  }

  /* --------------------------------------------------------------------------
     SAMPLE 02 — Landing page (1440 × 900 design units)
     -------------------------------------------------------------------------- */
  function drawLanding(g) {
    const W = 1440, H = 900;
    const bg = '#0D0E0C', paper = '#F2F1EA', lime = '#D8FF3E', muted = '#8C8F86';
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    /* nav */
    T(g, 'KILN®', 56, 54, { family: 'display', size: 25, weight: 800, color: paper, ls: 1.2 });
    const links = ['Work', 'Studio', 'Journal', 'Contact'];
    links.forEach(function (l, i) {
      T(g, l, 806 + i * 88, 52, { size: 13.5, weight: 500, color: '#C9CBC2' });
    });
    g.strokeStyle = 'rgba(242,241,234,0.45)'; g.lineWidth = 1; rr(g, 1218, 24.5, 166, 38, 19); g.stroke();
    T(g, 'Start a project', 1301, 48, { size: 12.5, weight: 600, color: paper, align: 'center', ls: 0.4 });
    L(g, 56, 84, 1384, 84, 'rgba(242,241,234,0.16)', 1);

    /* hero copy */
    T(g, 'INDEPENDENT OBJECT STUDIO — EST. 2019', 56, 156, { family: 'mono', size: 11.5, weight: 500, color: lime, ls: 2.2 });
    T(g, 'Objects', 52, 292, { family: 'display', size: 132, weight: 700, color: paper, ls: -4.5 });
    T(g, 'for slow', 52, 406, { family: 'display', size: 132, weight: 700, color: paper, ls: -4.5 });
    T(g, 'rooms.', 52, 520, { family: 'display', size: 132, weight: 700, color: paper, ls: -4.5 });
    T(g, 'Ceramics, lighting and furniture made in', 56, 588, { size: 15, weight: 500, color: '#A7AAA1' });
    T(g, 'small batches — shaped by hand, fired in', 56, 612, { size: 15, weight: 500, color: '#A7AAA1' });
    T(g, 'Gyeonggi, and shipped worldwide.', 56, 636, { size: 15, weight: 500, color: '#A7AAA1' });
    T(g, 'View the collection', 56, 696, { size: 14, weight: 600, color: lime, ls: 0.4 });
    L(g, 56, 704, 206, 704, lime, 1.2);
    L(g, 208, 704, 216, 696, lime, 1.2); L(g, 216, 696, 216, 704, lime, 1.2);

    /* geometric still life */
    g.save();
    g.beginPath(); g.arc(1136, 352, 232, 0, Math.PI * 2); g.strokeStyle = 'rgba(242,241,234,0.18)'; g.lineWidth = 1.4; g.stroke();
    /* arch */
    g.beginPath();
    g.moveTo(884, 640); g.lineTo(884, 410);
    g.arc(974, 410, 90, Math.PI, 0, false);
    g.lineTo(1064, 640); g.closePath();
    const archGrad = g.createLinearGradient(884, 320, 1064, 640);
    archGrad.addColorStop(0, '#26382A'); archGrad.addColorStop(1, '#131F17');
    g.fillStyle = archGrad; g.fill();
    g.strokeStyle = 'rgba(242,241,234,0.22)'; g.lineWidth = 1; g.stroke();
    /* lime disc */
    g.beginPath(); g.arc(1150, 330, 152, 0, Math.PI * 2); g.fillStyle = lime; g.fill();
    /* eclipsing dark disc slice */
    g.save();
    g.beginPath(); g.arc(1150, 330, 152, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#0D0E0C'; g.beginPath(); g.arc(1236, 268, 152, 0, Math.PI * 2); g.fill();
    g.restore();
    g.beginPath(); g.arc(1150, 330, 152, 0, Math.PI * 2); g.strokeStyle = 'rgba(242,241,234,0.3)'; g.lineWidth = 1; g.stroke();
    /* vertical rule + ticks */
    L(g, 1318, 150, 1318, 640, 'rgba(242,241,234,0.28)', 1);
    for (let i = 0; i <= 10; i++) {
      const y = 150 + i * 49;
      L(g, 1318, y, i % 5 === 0 ? 1338 : 1328, y, 'rgba(242,241,234,0.34)', 1);
    }
    T(g, '09', 1346, 156, { family: 'mono', size: 10.5, color: 'rgba(242,241,234,0.5)' });
    T(g, 'STILL 01 — ARCHIVAL VESSEL, 2026', 860, 690, { family: 'mono', size: 11, weight: 500, color: 'rgba(242,241,234,0.55)', ls: 1.8 });
    T(g, 'EDITION OF 40', 1384, 690, { family: 'mono', size: 11, weight: 500, color: lime, ls: 1.8, align: 'right' });
    g.restore();

    /* bottom index */
    L(g, 56, 742, 1384, 742, 'rgba(242,241,234,0.18)', 1);
    const cols = [
      ['01', 'Ceramics of place', 'Vessels thrown from local clay bodies'],
      ['02', 'Slow lighting', 'Diffused, dimmable, built to outlast'],
      ['03', 'Seasonal editions', 'Twelve releases a year — never restocked']
    ];
    cols.forEach(function (c, i) {
      const x = 56 + i * 448;
      T(g, c[0], x, 784, { family: 'mono', size: 11.5, weight: 500, color: lime, ls: 1.6 });
      T(g, c[1], x + 40, 785, { family: 'display', size: 21, weight: 600, color: paper, ls: -0.2 });
      T(g, c[2], x + 40, 812, { size: 12.5, weight: 500, color: muted });
      if (i < 2) L(g, x + 420, 762, x + 420, 822, 'rgba(242,241,234,0.14)', 1);
    });
    T(g, 'KILN — 2026', 1384, 812, { family: 'mono', size: 10.5, weight: 500, color: 'rgba(242,241,234,0.4)', align: 'right', ls: 1.6 });
  }

  /* --------------------------------------------------------------------------
     SAMPLE 03 — Mobile app (390 × 844 design units)
     -------------------------------------------------------------------------- */
  function drawMobile(g) {
    const W = 390, H = 844;
    const paper = '#F5EFE4', ink = '#1A1814', muted = '#8A8272', amber = '#F2A93B';
    g.fillStyle = paper; g.fillRect(0, 0, W, H);

    /* status bar */
    T(g, '9:41', 28, 36, { size: 14, weight: 700, color: ink });
    for (let i = 0; i < 4; i++) { g.fillStyle = ink; g.fillRect(302 + i * 5, 31 - i * 2.4, 3, 5 + i * 2.4); }
    g.strokeStyle = ink; g.lineWidth = 1.4;
    g.beginPath(); g.arc(330, 34, 8, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke();
    g.beginPath(); g.arc(330, 34, 4, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke();
    g.lineWidth = 1.2; rr(g, 344, 27, 22, 11, 3); g.stroke();
    g.fillStyle = ink; rr(g, 346.5, 29.5, 13, 6, 1.5); g.fill();
    g.fillRect(367.5, 30.5, 2, 4);

    /* greeting */
    T(g, 'TUESDAY · 22 DECEMBER', 24, 80, { family: 'mono', size: 10.5, weight: 500, color: muted, ls: 1.6 });
    T(g, 'Good evening,', 24, 116, { family: 'display', size: 30, weight: 600, color: ink, ls: -0.4 });
    T(g, 'Mina.', 24, 150, { family: 'display', size: 30, weight: 600, color: ink, ls: -0.4 });

    /* focus card */
    const cg = g.createLinearGradient(20, 180, 370, 480);
    cg.addColorStop(0, '#24365F'); cg.addColorStop(1, '#141F38');
    rr(g, 20, 180, 350, 302, 28); g.fillStyle = cg; g.fill();
    T(g, 'FOCUS SESSION — DEEP WORK', 44, 218, { family: 'mono', size: 10, weight: 500, color: 'rgba(255,255,255,0.62)', ls: 1.5 });
    T(g, '24:18', 44, 296, { family: 'display', size: 64, weight: 700, color: '#FFFFFF', ls: -1.5 });
    T(g, 'Session 2 of 4 · 50 min block', 44, 324, { size: 12.5, weight: 500, color: 'rgba(255,255,255,0.66)' });
    /* progress ring */
    g.beginPath(); g.arc(304, 262, 42, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 6; g.stroke();
    g.beginPath(); g.arc(304, 262, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.32); g.strokeStyle = amber; g.lineWidth = 6; g.lineCap = 'round'; g.stroke();
    T(g, '32%', 304, 267, { family: 'mono', size: 12.5, weight: 600, color: '#FFFFFF', align: 'center' });
    /* buttons */
    rr(g, 44, 358, 140, 46, 23); g.fillStyle = amber; g.fill();
    T(g, 'Pause', 114, 387, { size: 14, weight: 700, color: '#1A1814', align: 'center' });
    rr(g, 198, 358, 140, 46, 23); g.strokeStyle = 'rgba(255,255,255,0.38)'; g.lineWidth = 1.2; g.stroke();
    T(g, 'Skip', 268, 387, { size: 14, weight: 600, color: '#FFFFFF', align: 'center' });
    L(g, 44, 432, 346, 432, 'rgba(255,255,255,0.14)', 1);
    T(g, 'Next break · 18:00', 44, 458, { family: 'mono', size: 10.5, weight: 500, color: 'rgba(255,255,255,0.55)', ls: 1.2 });
    T(g, '4 / 5 today', 346, 458, { family: 'mono', size: 10.5, weight: 500, color: 'rgba(255,255,255,0.55)', align: 'right', ls: 1.2 });

    /* today list */
    T(g, 'Today', 24, 532, { family: 'display', size: 19, weight: 600, color: ink, ls: -0.2 });
    T(g, '2 OF 5 DONE', 366, 531, { family: 'mono', size: 10, weight: 500, color: muted, align: 'right', ls: 1.4 });
    /* item 1 — checked */
    rr(g, 24, 552, 18, 18, 5); g.fillStyle = ink; g.fill();
    g.beginPath(); g.moveTo(28.5, 561.5); g.lineTo(32, 565.5); g.lineTo(38.5, 556.5); g.strokeStyle = paper; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
    T(g, 'Read — The Shape of Design', 54, 566, { size: 14.5, weight: 600, color: ink });
    T(g, '10 min · completed 09:00', 54, 585, { size: 11.5, weight: 500, color: muted });
    L(g, 54, 601, 366, 601, 'rgba(26,24,20,0.10)', 1);
    /* item 2 */
    rr(g, 24.5, 613.5, 17, 17, 5); g.strokeStyle = 'rgba(26,24,20,0.45)'; g.lineWidth = 1.4; g.stroke();
    T(g, 'Evening stretch', 54, 627, { size: 14.5, weight: 600, color: ink });
    T(g, '5 min · scheduled 21:30', 54, 646, { size: 11.5, weight: 500, color: muted });

    /* soundscape */
    T(g, 'SOUNDSCAPE', 24, 690, { family: 'mono', size: 10, weight: 500, color: muted, ls: 1.6 });
    const tiles = [['Rain', '#EBDDBF'], ['Lo-fi', '#D9E0CF'], ['Café', '#E6D6CE']];
    tiles.forEach(function (t, i) {
      const x = 24 + i * 117, y = 702, w = 107, h = 74;
      rr(g, x, y, w, h, 16); g.fillStyle = t[1]; g.fill();
      g.strokeStyle = 'rgba(26,24,20,0.16)'; g.lineWidth = 1; rr(g, x + 0.5, y + 0.5, w - 1, h - 1, 16); g.stroke();
      for (let b = 0; b < 5; b++) {
        const bh = [8, 16, 11, 20, 7][b];
        g.fillStyle = 'rgba(26,24,20,0.62)';
        rr(g, x + 14 + b * 7, y + 28 - bh / 2, 3, bh, 1.5); g.fill();
      }
      T(g, t[0], x + 14, y + 58, { size: 12.5, weight: 700, color: ink });
    });

    /* tab bar */
    L(g, 0, 795, W, 795, 'rgba(26,24,20,0.12)', 1);
    const tabX = [62, 151, 239, 328];
    const drawTab = function (i, active) {
      const x = tabX[i], col = active ? ink : 'rgba(26,24,20,0.36)';
      g.strokeStyle = col; g.lineWidth = 1.5; g.lineJoin = 'round'; g.lineCap = 'round';
      if (i === 0) {
        g.beginPath(); g.moveTo(x - 9, 818); g.lineTo(x, 809); g.lineTo(x + 9, 818); g.lineTo(x + 9, 830); g.lineTo(x - 9, 830); g.closePath(); g.stroke();
      } else if (i === 1) {
        g.beginPath(); g.arc(x, 820, 9, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(x + 2, 816); g.lineTo(x + 6, 814); g.lineTo(x + 4, 818); g.closePath(); g.stroke();
      } else if (i === 2) {
        L(g, x - 8, 828, x - 8, 820, col, 1.5); L(g, x, 828, x, 812, col, 1.5); L(g, x + 8, 828, x + 8, 817, col, 1.5);
      } else {
        g.beginPath(); g.arc(x, 816, 4.5, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(x, 832, 9, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      }
      if (active) { g.fillStyle = ink; g.fillRect(x - 8, 840, 16, 2.5); }
    };
    for (let i = 0; i < 4; i++) drawTab(i, i === 0);
  }

  /* --------------------------------------------------------------------------
     Cache + public API
     -------------------------------------------------------------------------- */
  const SPECS = {
    dashboard: { draw: drawDashboard, w: 1440, h: 900, kind: 'desktop', name: 'Dashboard' },
    landing: { draw: drawLanding, w: 1440, h: 900, kind: 'desktop', name: 'Landing' },
    mobile: { draw: drawMobile, w: 390, h: 844, kind: 'mobile', name: 'Mobile App' }
  };
  const cache = {};

  function get(id, targetWidth) {
    const spec = SPECS[id];
    if (!spec) return null;
    const raw = (targetWidth || 1440) / spec.w;
    const s = Math.max(0.5, Math.min(4, Math.round(raw * 4) / 4));
    const key = id + '@' + s;
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas');
    c.width = Math.round(spec.w * s); c.height = Math.round(spec.h * s);
    const g = c.getContext('2d');
    g.save(); g.scale(s, s); spec.draw(g, spec.w, spec.h); g.restore();
    cache[key] = c;
    return c;
  }

  /* clear cache when fonts finish loading so text is re-rendered with the bundled faces */
  function clearCache() { for (const k in cache) delete cache[k]; }

  function drawInto(g, id, dx, dy, dw, dh, mode) {
    const src = get(id, Math.round(dw * 1.5));
    if (!src) return;
    if (mode === 'contain') {
      const r = Math.min(dw / src.width, dh / src.height);
      const w = src.width * r, h = src.height * r;
      g.drawImage(src, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
    } else {
      const r = Math.max(dw / src.width, dh / src.height);
      const sw = dw / r, sh = dh / r;
      g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, dx, dy, dw, dh);
    }
  }

  global.MSSamples = { SPECS: SPECS, get: get, clearCache: clearCache, drawInto: drawInto };
})(typeof window !== 'undefined' ? window : this);
