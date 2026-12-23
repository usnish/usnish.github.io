/* usnish.xyz chart pages (12/23): the wall's house gecko, a tiktiki. In Bengal its "tik tik tik" after someone speaks
   means what they said is true, so it looks up when a reader checks a guess against the data.
   It lives on the wall, in page space: scrolling carries it off with the wall, and now and then, when the page has been
   still a while, it runs back into view. Wide windows: the wall right of the sheet. Narrow ones: the strip of wall under the sheet.
   Every foot is planted and stays put until the body has passed it. Nothing runs while it rests; reduced motion: it only sits. */
(function () {
  'use strict';
  var main = document.querySelector('main'), foot = document.querySelector('.wl-foot');
  if (!main || !foot || !window.requestAnimationFrame) return;
  var NS = 'http://www.w3.org/2000/svg', rm = matchMedia('(prefers-reduced-motion: reduce)');
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'wl-gk'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  svg.setAttribute('width', 1); svg.setAttribute('height', 1);
  function el(cls, w) { var p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); if (w) p.setAttribute('stroke-width', w); svg.appendChild(p); return p; }
  var pSh = el('gs'), pShL = el('gsl', 2.1), pShT = el('gsl', 1.05), pLo = el('gi', 3), pTo = el('gi', .95), pLf = el('gf', 1.45),
    pBody = el('gb'), pDark = el('gd'), pBand = el('gn'), pLine = el('gi', 1), pEye = el('ge');
  document.body.appendChild(svg);

  // its size: every length below is for a gecko 57 px long, drawn at 44
  var Z = .77;
  // the spine, nose to tail tip: the gap to the next joint and the half-width at each
  var GAP = 4.1 * Z, HW = [1.3, 3.4, 4.1, 2.5, 3.3, 4, 4, 3.1, 2.1, 1.9, 1.6, 1.25, .9, .55, .2].map(function (w) { return w * Z; }), N = HW.length;
  var REACH = 11.2 * Z, S = [], hd = Math.PI / 2, look = 0, flick = 0, wave = 0, i;
  // legs: joint, side, reach ahead of the joint, reach out, which diagonal pair, knee bends toward the head (1) or tail (-1)
  var LEGS = [[4, -1, 4.2, 8.6, 0, -1], [4, 1, 4.2, 8.6, 1, -1], [7, -1, -2.6, 8.4, 1, 1], [7, 1, -2.6, 8.4, 0, 1]].map(function (a) { return { j: a[0], s: a[1], f: a[2] * Z, o: a[3] * Z, g: a[4], k: a[5], x: 0, y: 0, px: 0, py: 0, t: 1 }; });
  function dirAt(j) { var a = S[Math.max(0, j - 1)], b = S[Math.min(N - 1, j + 1)], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / l, (a[1] - b[1]) / l]; }
  function home(L, lead) { var d = dirAt(L.j), p = S[L.j]; return [p[0] + d[0] * (L.f + lead) - d[1] * L.s * L.o, p[1] + d[1] * (L.f + lead) + d[0] * L.s * L.o]; }
  function plant(L) { var h = home(L, 0); L.x = h[0]; L.y = h[1]; L.t = 1; }
  // set down whole at a point, with a resting curve in the body and tail
  function put(x, y, a, curl) {
    hd = a; S = [[x, y]];
    for (i = 1; i < N; i++) { a += curl * (i < 8 ? .05 : -.13); S.push([S[i - 1][0] - Math.cos(a) * GAP, S[i - 1][1] - Math.sin(a) * GAP]); }
    LEGS.forEach(plant);
  }
  function f(v) { return Math.round(v * 10) / 10; }
  function xy(p) { return f(p[0] - S[5][0]) + ' ' + f(p[1] - S[5][1]); }

  function draw() {
    var B = S.map(function (p) { return p.slice(); }), k, a, c, s, x, y;
    // the head turns on the neck; the tail tip swings from the tail's root
    if (look) for (k = 0; k < 3; k++) { a = look * (1 - k * .2); c = Math.cos(a); s = Math.sin(a); x = B[k][0] - S[3][0]; y = B[k][1] - S[3][1]; B[k] = [S[3][0] + x * c - y * s, S[3][1] + x * s + y * c]; }
    if (flick) for (k = 10; k < N; k++) { a = flick * (k - 9) / 5; c = Math.cos(a); s = Math.sin(a); x = B[k][0] - S[9][0]; y = B[k][1] - S[9][1]; B[k] = [S[9][0] + x * c - y * s, S[9][1] + x * s + y * c]; }
    var l = [], r = [], mid = [], dk = [], nrm = [];
    for (k = 0; k < N; k++) {
      var p = B[Math.max(0, k - 1)], q = B[Math.min(N - 1, k + 1)], d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, nx = -(p[1] - q[1]) / d, ny = (p[0] - q[0]) / d, w = HW[k];
      nrm.push([nx, ny]);
      l.push([B[k][0] + nx * w, B[k][1] + ny * w]); r.push([B[k][0] - nx * w, B[k][1] - ny * w]);
      var sd = nx * 1.73 + ny * 1.06 > 0 ? 1 : -1; mid.push(B[k]); dk.push([B[k][0] + nx * w * sd, B[k][1] + ny * w * sd]);
    }
    function smooth(pts) { var o = 'M' + xy(pts[0]); for (var m = 1; m < pts.length - 1; m++) { o += 'Q' + xy(pts[m]) + ' ' + xy([(pts[m][0] + pts[m + 1][0]) / 2, (pts[m][1] + pts[m + 1][1]) / 2]); } return o + 'L' + xy(pts[pts.length - 1]); }
    var body = smooth(l.concat(r.slice().reverse())) + 'Z', legs = '', toes = '';
    LEGS.forEach(function (L) {
      var d = dirAt(L.j), h = [S[L.j][0] - d[1] * L.s * 2 * Z, S[L.j][1] + d[0] * L.s * 2 * Z], u = L.t < 1 ? Math.sin(L.t * Math.PI) : 0, fx = L.x, fy = L.y;
      if (L.t < 1) { var e = L.t * L.t * (3 - 2 * L.t); fx = L.px + (L.x - L.px) * e; fy = L.py + (L.y - L.py) * e; }
      var rx = fx - h[0], ry = fy - h[1], rl = Math.hypot(rx, ry); if (rl > REACH) { fx = h[0] + rx / rl * REACH; fy = h[1] + ry / rl * REACH; }   // a leg is only so long
      var vx = fx - h[0], vy = fy - h[1], D = Math.hypot(vx, vy) || 1, seg = 5.9 * Z, b = Math.sqrt(Math.max(.6, seg * seg - Math.min(D, REACH) * Math.min(D, REACH) / 4));
      // the knee: off the line hip to foot, on the side nearer the head or the tail
      var kx = -vy / D, ky = vx / D; if ((kx * d[0] + ky * d[1]) * L.k < 0) { kx = -kx; ky = -ky; }
      legs += 'M' + xy(h) + 'L' + xy([h[0] + vx / 2 + kx * b, h[1] + vy / 2 + ky * b]) + 'L' + xy([fx, fy]);
      var out = Math.atan2(vy, vx);
      for (var t = -2; t <= 2; t++) { var ta = out + t * .52, tl = (3.5 - Math.abs(t) * .25) * Z * (1 - u * .35); toes += 'M' + xy([fx, fy]) + 'L' + xy([fx + Math.cos(ta) * tl, fy + Math.sin(ta) * tl]); }
    });
    var bands = '', eyes = '';
    [4, 5.4, 6.8, 8.4, 9.8, 11.2].forEach(function (b) {
      var m = Math.floor(b), t = b - m, P = function (kk, z) { var g = Math.min(N - 1, kk); return [B[g][0] + nrm[g][0] * HW[g] * z, B[g][1] + nrm[g][1] * HW[g] * z]; };
      function at(z, o) { var tt = t + o, mm = m + Math.floor(tt); tt -= Math.floor(tt); var a1 = P(mm, z), a2 = P(mm + 1, z); return [a1[0] + (a2[0] - a1[0]) * tt, a1[1] + (a2[1] - a1[1]) * tt]; }
      bands += 'M' + xy(at(-.8, .1)) + 'L' + xy(at(0, -.16)) + 'L' + xy(at(.8, .1)) + 'L' + xy(at(.75, .5)) + 'L' + xy(at(0, .24)) + 'L' + xy(at(-.75, .5)) + 'Z';
    });
    [1, -1].forEach(function (z) { var e = [B[1][0] + nrm[1][0] * 2.5 * Z * z, B[1][1] + nrm[1][1] * 2.5 * Z * z]; eyes += 'M' + xy([e[0] - .8, e[1]]) + 'a.8 .8 0 1 0 1.6 0a.8 .8 0 1 0 -1.6 0Z'; });
    pSh.setAttribute('d', body); pShL.setAttribute('d', legs); pShT.setAttribute('d', toes);
    pLo.setAttribute('d', legs); pTo.setAttribute('d', toes); pLf.setAttribute('d', legs);
    pBody.setAttribute('d', body); pLine.setAttribute('d', body); pBand.setAttribute('d', bands); pEye.setAttribute('d', eyes);
    pDark.setAttribute('d', 'M' + mid.concat(dk.slice().reverse()).map(xy).join('L') + 'Z');
    svg.style.transform = 'translate(' + f(S[5][0]) + 'px,' + f(S[5][1]) + 'px)';
  }

  /* ---------- where it may go ---------- */
  var wide = false, lane, top0, bot0, vh, placed = false;
  function box(e) { var r = e.getBoundingClientRect(); return { l: r.left + scrollX, r: r.right + scrollX, t: r.top + scrollY, b: r.bottom + scrollY }; }
  function measure() {
    var m = box(main), ft = box(foot), vw = document.documentElement.clientWidth, was = wide; vh = innerHeight;
    wide = vw - m.r > 96;
    if (wide) { lane = [m.r + 34, Math.min(vw - 30, m.r + 96)]; top0 = m.t + 70; bot0 = ft.t - 40; }
    else { lane = [m.l + 40, m.r - 40]; top0 = m.b + 34; bot0 = ft.t + 12; }
    svg.style.display = bot0 - top0 < (wide ? 200 : 24) ? 'none' : '';
    if (!placed || was !== wide || S[5][0] > vw - 16 || (wide && S[0][0] < m.r + 16) || S[0][1] > bot0 + 30 || (!wide && S[0][1] < top0 - 20)) rest0();
    show();
  }
  var came = !window.IntersectionObserver;   // under the sheet it stays out of sight until the page end brings it in
  function show() { svg.style.visibility = wide || came || rm.matches ? '' : 'hidden'; }
  function rest0() {
    way = []; placed = true;
    if (wide) put((lane[0] + lane[1]) / 2, Math.min(bot0, Math.max(top0, scrollY + vh * .62)), -Math.PI / 2 - .25, 1);
    else put(lane[0] + (lane[1] - lane[0]) * .68, (top0 + bot0) / 2, Math.PI + .12, -1);
    draw();
  }

  /* ---------- running: short bursts, then a freeze ---------- */
  var way = [], v = 0, hold = 0, raf = 0, last = 0, tidy = false, act = 0, actAt = 0;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function route(tx, ty) { // break the way into darts, each a little off the straight line
    way = []; var x = S[0][0], y = S[0][1], D = Math.hypot(tx - x, ty - y), n = Math.max(1, Math.round(D / 190)), k;
    for (k = 1; k <= n; k++) way.push([k === n ? tx : Math.max(lane[0], Math.min(lane[1], x + (tx - x) * k / n + rnd(-16, 16))), y + (ty - y) * k / n, k === n ? 0 : rnd(.05, .26)]);
    wake();
  }
  function wake() { if (!raf && !rm.matches) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0; var dt = Math.min(.032, last ? (now - last) / 1000 : .016); last = now; var busy = false;
    if (hold > 0) { hold -= dt; busy = true; }
    else if (way.length) {
      busy = true;
      var w = way[0], dx = w[0] - S[0][0], dy = w[1] - S[0][1], D = Math.hypot(dx, dy), e = Math.atan2(dy, dx) - hd; e = Math.atan2(Math.sin(e), Math.cos(e));
      var turn = Math.min(11, v / 9) * dt; hd += Math.max(-turn, Math.min(turn, e));   // it turns by running round, never on the spot
      var want = Math.max(50, Math.min(280, D * 9)) * Math.max(.12, Math.cos(e)); v += Math.max(-5200 * dt, Math.min(2600 * dt, want - v));
      wave += v * dt * .24 / Z;   // one swing a stride
      // small steps, so the spine and the feet stay true at speed
      for (var go = v * dt; go > 0; go -= 3) step(Math.min(3, go), dt);
      if (D < 7 || (D < 28 && Math.abs(e) > 1.2)) { hold = w[2]; v = 0; way.shift(); if (!way.length) tidy = true; }
    } else v = 0;
    if (tidy && !way.length) { // stopped: each foot left behind or ahead takes one last step, a pair at a time
      var off = LEGS.filter(function (L) { var h = home(L, 0); return L.t >= 1 && Math.hypot(h[0] - L.x, h[1] - L.y) > 2 * Z; });
      if (!off.length && LEGS.every(function (L) { return L.t >= 1; })) tidy = false;
      else if (LEGS.every(function (L) { return L.t >= 1; })) off.forEach(function (L) { if (L.g === off[0].g) { L.px = L.x; L.py = L.y; L.t = 0; } });
      busy = true;
    }
    // a foot in the air lands ahead of its joint, wherever the body has got to by then
    LEGS.forEach(function (L) { if (L.t < 1) { L.t = Math.min(1, L.t + dt / Math.max(.034, Math.min(.09, 11 * Z / (v + 1)))); var g = home(L, way.length ? 5 * Z : 0); L.x = g[0]; L.y = g[1]; busy = true; } });
    if (act) { // the look and the three flicks
      var t = (now - actAt) / 1000; busy = true;
      if (act === 1) { look = side() * .5 * Math.min(1, t / .16) * (t > 1.5 ? Math.max(0, 1 - (t - 1.5) / .3) : 1); flick = t > .3 && t < 1.35 ? .55 * Math.sin((t - .3) / .35 * 2 * Math.PI) : 0; if (t > 1.8) act = 0; }
      else { flick = .5 * Math.sin(t / .9 * 2 * Math.PI) * (1 - t / .9); if (t > .9) act = 0; }
      if (!act) look = flick = 0;
    }
    if (after && !busy) { after = false; act = 1; actAt = now; busy = true; }
    draw();
    if (busy) raf = requestAnimationFrame(tick);
  }
  function step(d) {
    var a = hd + Math.sin(wave) * .3; // the body swings from side to side as it runs
    S[0] = [S[0][0] + Math.cos(a) * d, S[0][1] + Math.sin(a) * d];
    for (var k = 1; k < N; k++) { var p = S[k - 1], q = S[k]; q = Math.atan2(q[1] - p[1], q[0] - p[0]);
      // a spine bends only so far at each joint, so a turn never folds it over itself
      var pr = k > 1 ? Math.atan2(p[1] - S[k - 2][1], p[0] - S[k - 2][0]) : a + Math.PI, bend = Math.atan2(Math.sin(q - pr), Math.cos(q - pr)); q = pr + Math.max(-.36, Math.min(.36, bend));
      S[k] = [p[0] + Math.cos(q) * GAP, p[1] + Math.sin(q) * GAP]; }
    LEGS.forEach(function (L) {
      var h = home(L, 0), dj = dirAt(L.j), lag = (h[0] - L.x) * dj[0] + (h[1] - L.y) * dj[1], off = Math.hypot(h[0] - L.x, h[1] - L.y), other = LEGS.some(function (o) { return o.g !== L.g && o.t < 1; });
      if (L.t >= 1 && (off > 9 * Z || ((lag > 5 * Z || off > 6.5 * Z) && !other))) { var g = home(L, 5 * Z); L.px = L.x; L.py = L.y; L.x = g[0]; L.y = g[1]; L.t = 0; }
    });
  }
  function side() { // which way to turn the head to face the sheet
    if (!wide) return Math.cos(hd) > 0 ? -1 : 1;
    var e = Math.PI - hd; return Math.sin(e) >= 0 ? 1 : -1;
  }
  function inView(pad) { var y = S[5][1] - scrollY; return y > pad && y < vh - pad; }

  /* ---------- what sets it off ---------- */
  // It must not run beside someone who is reading: it comes back only after the page has been still for 4 s, and at most
  // once in 45 s. A checked guess is different: the reader has just acted, so it may come in at once to look.
  var settle = 0, lastRun = performance.now();
  function come(now) { // run back into view if the wall carried it off
    if (rm.matches || document.hidden || !wide || svg.style.display) return;
    if (inView(vh * .1)) return;
    if (now !== true && (way.length || performance.now() - lastRun < 45000)) return;
    lastRun = performance.now(); act = 0; look = flick = 0;
    var y = S[5][1] - scrollY, up = y < vh / 2, prog = scrollY / Math.max(1, document.documentElement.scrollHeight - vh);
    var ty = Math.max(top0, Math.min(bot0, scrollY + vh * (.3 + .4 * prog)));
    if (y < -90 || y > vh + 90) { var ey = up ? scrollY - 12 : scrollY + vh + 12; if (ey < top0 - 30 || ey > bot0 + 30) { put(rnd(lane[0], lane[1]), ty, -Math.PI / 2, 1); draw(); return; } put(rnd(lane[0], lane[1]), ey, up ? Math.PI / 2 : -Math.PI / 2, 0); v = 0; }
    route(rnd(lane[0], lane[1]), ty);
  }
  addEventListener('scroll', function () { clearTimeout(settle); settle = setTimeout(come, 4000); }, { passive: true });
  var rs = 0; function re() { clearTimeout(rs); rs = setTimeout(measure, 200); }
  addEventListener('resize', re);
  if (window.ResizeObserver) new ResizeObserver(re).observe(main); // charts fill in and answers open: the wall under it grows

  // a hand comes near: it bolts, along the wall and away
  var shy = 0;
  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || rm.matches || svg.style.display || svg.style.visibility || e.timeStamp < shy) return;
    var dx = e.pageX - S[5][0], dy = e.pageY - S[5][1]; if (dx * dx + dy * dy > 46 * 46) return;
    flee(dx, dy, e.timeStamp);
  }, { passive: true });
  addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' || rm.matches || svg.style.display || svg.style.visibility) return; var dx = e.pageX - S[5][0], dy = e.pageY - S[5][1]; if (dx * dx + dy * dy < 44 * 44) flee(dx, dy, e.timeStamp); }, { passive: true });
  function flee(dx, dy, t) {
    shy = t + 700; act = 0; look = flick = 0; hold = 0;
    if (wide) { var a = Math.max(top0, scrollY + 40), b = Math.min(bot0, scrollY + vh - 40), y = S[0][1] + (dy > 0 ? -1 : 1) * rnd(150, 230); if (y < a || y > b) y = S[0][1] + (dy > 0 ? 1 : -1) * rnd(170, 240); route(rnd(lane[0], lane[1]), Math.max(a, Math.min(b, y))); }
    else { var w = lane[1] - lane[0], x = S[0][0] + (dx > 0 ? -1 : 1) * w * .4; if (x < lane[0] || x > lane[1]) x = S[0][0] + (dx > 0 ? 1 : -1) * w * .5; route(Math.max(lane[0], Math.min(lane[1], x)), rnd(top0, bot0)); }
  }

  // a guess is checked: it turns to the sheet and flicks its tail three times, tik tik tik
  var after = false;
  function nod() { if (rm.matches || svg.style.display || !wide && !(came && inView(0))) return;
    if (wide && !inView(vh * .06)) { come(true); after = true; return; }
    if (way.length) { after = true; return; }
    after = false; act = 1; actAt = performance.now(); wake(); }
  main.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#reveal, #reveal1, #reveal2, #g1btn, #g2btn')) setTimeout(nod, 350); });

  // at rest: one lazy tail flick now and then, only on screen
  (function idle() { setTimeout(function () { if (!document.hidden && !rm.matches && !raf && !svg.style.display && inView(0)) { act = 2; actAt = performance.now(); wake(); } idle(); }, rnd(9000, 21000)); })();

  // narrow windows: it runs in along the wall the first time the end of the page comes up
  if (window.IntersectionObserver) { var io = new IntersectionObserver(function (es) { if (!es[0].isIntersecting || scrollY < 50) return; clearTimeout(rs); measure(); io.disconnect(); came = true; show(); if (wide || rm.matches || svg.style.display) return; var x = S[0][0], y = S[0][1]; put(document.documentElement.clientWidth - 6, y - 6, Math.PI, 0); draw(); route(x, y); }, { rootMargin: '0px 0px -40px 0px' }); io.observe(foot); }
  if (rm.addEventListener) rm.addEventListener('change', function () { way = []; act = look = flick = 0; LEGS.forEach(function (L) { L.t = 1; }); show(); draw(); });

  measure();
  (window.__sky = window.__sky || {}).gecko = { nod: nod, come: come, at: function () { return { x: S[5][0], y: S[5][1], wide: wide, running: !!raf, way: way.length }; }, run: route };   // test hooks
})();
