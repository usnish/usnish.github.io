/* Wind over the rooftops (round 8; reworked 12/2 for Ush: "many more, subtler, more like wind").
   One shared flow field drives everything: a prevailing breeze from the left, rising a few degrees (the way the
   kites lean and the birds fly), stirred by slowly moving curl noise. Gusts are fronts that roll across the sky
   from left to right; where one passes, the air speeds up and the streaks grow longer with it, since each streak
   is the path its air travelled in the last fraction of a second. The air lifts over the roofs and parts round
   the clouds and the pointer. Streaks come in three depths (far = thinner, slower, fainter) and thin and fade in
   and out rather than pop. Only in the open sky past the wall's corner, under the board, bio and kites.
   One canvas, one rAF loop, paused when the tab is hidden or the scene is off screen; with reduced motion it draws
   one still frame. window.kiteWind.on(fn) lets other scene motion share this loop: fn(dt, t, gustAt) per frame.
   12/2 (Ush: "the kites aren't moving enough"; "animate the birds"): the same air now flies the kites (a figure-eight
   hunt, a bank into each swing, a lean and a climb round the tie in each gust, tails flicking faster as the wind
   rises), draws their strings from the moving bridles (slacker in lulls, tighter in gusts), sways the far kites on
   their threads, and sends flocks across the open sky in lanes clear of the kites. The scene keeps still copies of
   all of these (class mv) for reduced motion and no script; .live on the stage hides them while this runs. */
(function () {
  'use strict';
  var stage = document.querySelector('.stage');
  if (!stage || !window.requestAnimationFrame) return;
  var cv = document.createElement('canvas');
  cv.className = 'wind'; cv.setAttribute('aria-hidden', 'true');
  var ctx = cv.getContext('2d');
  if (!ctx) return;
  stage.insertBefore(cv, stage.querySelector('.board'));

  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var W = 0, H = 0, dpr = 1, phone = false, s = 1, c = 720, box = null, parts = [], t = 0, last = 0, raf = 0, on = true, seen = true;
  var hooks = [];
  // the pointer as an obstacle: (x, y) follows the target through a critically damped spring; k is its strength
  var ptr = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, k: 0, tk: 0, still: 0, sp: 0, gust: 0 };
  var board = stage.querySelector('.board'), kites = [].slice.call(stage.querySelectorAll('.kite'));
  var KSTR = stage.querySelector('.kstr'), KUP = 0;   // 12/7: how far the kites fly above their scene places in a tall window (site.css --kup)
  var DATA = null; try { DATA = JSON.parse(document.getElementById('sky-data').textContent); } catch (e) { DATA = null; }
  var INK = '#252b4c';
  function cssNum(el, v) { return parseFloat(el.style.getPropertyValue(v)) || 0; }
  var KD = kites.map(function (k, i) {
    var q = { el: k, tl: k.querySelector('.tail') || k, ph: i * 1.9 + 0.3, tp: i * 2.3, rate: 0.9 + 0.07 * ((i * 3) % 5), fr: 1.5 + 0.28 * ((i * 3) % 5), G: 1, Gf: 1, damp: 1, hs: 0, hov: 0, mx: 0, my: 0,
      hv: 0, ha: 0, rm: 0, ta: 0, tv: 0, dd: 0, dv: 0, tz: 0, pa: null,
      d: [cssNum(k, '--x'), cssNum(k, '--y'), cssNum(k, '--k') || 1], p: [cssNum(k, '--px'), cssNum(k, '--py'), cssNum(k, '--pk') || 0.6] };
    function on() { if (!q.hov && raf) pull(q, 0.5, 0); q.hov = 1; } function off() { q.hov = 0; }
    k.addEventListener('pointerenter', on); k.addEventListener('pointerleave', off); k.addEventListener('focus', on); k.addEventListener('blur', off);
    return q;
  });

  // roofs, as [scene x from, scene y] steps; the air rides up over them and streaks fade out just above them
  var SKY_D = [[0, 400], [900, 480], [952, 360], [1130, 410], [1470, 285], [1740, 430]], SKY_P = [[0, 690], [176, 615], [250, 660]];
  function roof(xs) { var L = phone ? SKY_P : SKY_D, y = L[0][1]; for (var i = 0; i < L.length; i++) if (xs >= L[i][0]) y = L[i][1]; return y; }
  function roofS(xs) { return (roof(xs - 50) + roof(xs) * 2 + roof(xs + 50)) / 4; }   // the step softened, as air sees it
  // clouds on the computer scene, as ellipses in scene units [cx, cy, rx, ry] (from draw.js)
  var CLOUDS = [[1350, 80, 370, 130], [970, -508, 205, 85], [1430, -935, 245, 100]];

  // ---- gradient noise (improved Perlin, 3D), tiny ----
  var P = new Uint8Array(512);
  (function () { var p = [], i, j, r = 7; for (i = 0; i < 256; i++) p[i] = i; for (i = 255; i > 0; i--) { r = (r * 16807) % 2147483647; j = r % (i + 1); var q = p[i]; p[i] = p[j]; p[j] = q; } for (i = 0; i < 512; i++) P[i] = p[i & 255]; })();
  function fade(x) { return x * x * x * (x * (x * 6 - 15) + 10); }
  function lerp(a, b, x) { return a + (b - a) * x; }
  function grad(h, x, y, z) { h &= 15; var u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }
  function noise(x, y, z) {
    var X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    var u = fade(x), v = fade(y), w = fade(z), A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return lerp(lerp(lerp(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), lerp(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), lerp(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }
  function sm(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  // scene units <-> stage pixels
  function SX(xp) { return phone ? xp / s : c + (xp - W / 2) / s; }
  function SY(yp) { return phone ? yp / s : 900 - (H - yp) / s; }
  function PX(xs) { return phone ? xs * s : W / 2 + (xs - c) * s; }
  function PY(ys) { return phone ? ys * s : H - (900 - ys) * s; }

  // ---- where the open sky is ----
  var LAYERS = [   // far, mid, near: share of streaks, speed, width, opacity, streak time (s)
    { n: 0.42, sp: 0.55, w: 0.55, a: 0.55, T: 2.2 },
    { n: 0.34, sp: 0.8, w: 0.85, a: 0.8, T: 2.8 },
    { n: 0.24, sp: 1, w: 1.15, a: 1, T: 3.4 }];
  var MS = null;   // 12/7 fix: what the last measure saw: [W, H, dpr, s, c, phone, KUP]
  function measure(soft) {   // soft: the stage only grew or shrank in height; keep the motion where it is
    var r = stage.getBoundingClientRect(), dH = r.height - H;
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    phone = W < 760;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (phone) {   // the sky window under the wall's jutting slab (scene units of 390 wide)
      s = W / 390; c = 0; box = { x0: 30 * s, x1: W, y0: 486 * s, y1: 700 * s };
    } else {       // past the wall's corner, above the far roofs (scene units of 1440x900, bottom-anchored)
      s = parseFloat(getComputedStyle(board).width) / (parseFloat(getComputedStyle(board).getPropertyValue('--bw')) || 480) || Math.min(W / 1440, H / 900);
      c = parseFloat(getComputedStyle(stage).getPropertyValue('--c')) || 720;
      box = { x0: Math.max(0, PX(784)), x1: W, y0: Math.max(0, PY(-2200)), y1: PY(500) };
    }
    KUP = 0; if (!phone && KD.length) { var top0 = parseFloat(getComputedStyle(KD[0].el).top); if (isFinite(top0)) KUP = Math.max(0, PY(KD[0].d[1]) - top0); if (KUP < 0.5) KUP = 0; }
    KD.forEach(function (q) { if (!soft) { q.pa = null; q.dd = q.dv = q.tz = q.ta = q.tv = 0; } q.t0 = parseFloat(getComputedStyle(q.el).getPropertyValue(phone ? '--pt' : '--t')) || 0; q.at = null; if (KUP) { var cs = getComputedStyle(q.el), l = parseFloat(cs.left), tp = parseFloat(cs.top); if (isFinite(l) && isFinite(tp)) q.at = [l, tp]; } q.h = q.el.offsetHeight || 0; });
    MS = [W, H, dpr, s, c, phone, KUP];
    if (!soft) reelOff();
    if (soft) { if (!phone) shiftY(dH); return; }
    standDown();
    propsReset();
    var want = phone ? 40 : Math.round(Math.min(150, Math.max(70, (box.x1 - box.x0) * (box.y1 - box.y0) / 3400)));
    while (parts.length < want) parts.push(spawn(true));
    parts.length = want;
    gusts.length = 0;
    flocks.length = 0; nextFlock = 0.5;
  }

  function shiftY(d) {   // the scene is anchored to the stage's foot: carry the air and the birds with it
    parts.forEach(function (p) { p.y += d; for (var i = 1; i < p.tr.length; i += 3) p.tr[i] += d; });
    flocks.forEach(function (F) { F.y += d; F.ly += d; F.birds.forEach(function (B) { B.y += d; }); });
  }
  function spawn(anywhere) {
    var b = box, r = Math.random(), L = r < LAYERS[0].n ? 0 : r < LAYERS[0].n + LAYERS[1].n ? 1 : 2;
    var x = anywhere ? lerp(b.x0, b.x1, Math.random()) : b.x0 - Math.random() * 40 * s, y = lerp(b.y0, b.y1, Math.random());
    return { x: x, y: y, tr: [], tk: 0, age: 0, life: 4 + Math.random() * 7, L: L, sp: LAYERS[L].sp * (0.85 + Math.random() * 0.3),
      w: LAYERS[L].w * (0.8 + Math.random() * 0.5), a: LAYERS[L].a * (0.55 + Math.random() * 0.45), T: LAYERS[L].T * (0.8 + Math.random() * 0.4) };
  }

  // ---- gusts: fronts rolling across the sky, left to right, a little faster than the air ----
  var gusts = [], nextGust = 1.5, gN = 0.82;   // gN: the breeze's slow swell, once per step
  // 12/7 refine: roof-top air is choppy: 0.5-3 s puffs ride with the wind (MG, a coarse grid), stronger inside a front
  var MG = new Float32Array(26), MGd = 1;
  function gustAt(xp) {   // 1 = the plain breeze; a front adds up to ~0.8 where it passes
    var F = 0, f = clamp(xp / MGd, 0, 24.99), j = Math.floor(f), m = lerp(MG[j], MG[j + 1], f - j);
    for (var i = 0; i < gusts.length; i++) { var q = gusts[i], d = (xp - q.x) / q.w; F += q.a * Math.exp(-d * d) * sm(q.age / 1.5); }
    return gN + F * (0.8 + 0.3 * m) + 0.09 * m;
  }
  function stepGusts(dt) {
    gN = 0.82 + 0.13 * noise(t * 0.09, 1.3, 7.7); MGd = (W || 1) / 25;
    for (var j = 0; j < 26; j++) { var xs = SX(j * MGd); MG[j] = 1.6 * noise(xs / 210 - t * 0.55, t * 0.3, 5.5) + 0.8 * noise(xs / 80 - t * 1.4, t * 0.8, 9.1); }
    if ((nextGust -= dt) <= 0) {
      nextGust = 5 + Math.random() * 7;
      gusts.push({ x: box.x0 - 300 * s, w: (260 + Math.random() * 220) * s, a: 0.45 + Math.random() * 0.4, v: (95 + Math.random() * 40) * s, age: 0 });
    }
    for (var i = gusts.length - 1; i >= 0; i--) { var q = gusts[i]; q.x += q.v * dt; q.age += dt; if (q.x - 2 * q.w > W) gusts.splice(i, 1); }
  }

  // ---- the air at a point: breeze + curl noise, times the gust; lifted over roofs, parted round clouds and the pointer ----
  var vx = 0, vy = 0;
  function around(x, y, ox, oy, rx, ry, k) {   // potential flow past an ellipse (a cylinder, squashed), blended in by k
    var ux = (x - ox) / rx, uy = (y - oy) / ry, d2 = ux * ux + uy * uy;
    if (d2 > 9 || k < 0.01) return;
    var d = Math.sqrt(d2) || 1, cs = ux / d, sn = uy / d, U = Math.sqrt(vx * vx + vy * vy), ang = Math.atan2(vy, vx);
    var cr = Math.cos(ang), sr = Math.sin(ang), a = cs * cr + sn * sr, b = sn * cr - cs * sr, q = 1 / Math.max(d2, 0.6);
    var vr = U * (1 - q) * a, vt = -U * (1 + q) * b;
    if (d < 1) vr = Math.max(vr, U * 0.6 * (1 - d));
    var fx = (vr * cs - vt * sn), fy = (vr * sn + vt * cs) * (ry / rx);
    var m = k * sm((3 - d) / 2);
    vx = lerp(vx, fx, m); vy = lerp(vy, fy, m);
  }
  function flow(x, y, sp) {
    var sc = 0.0036 / Math.max(s, 0.5), e = 0.5, z = t * 0.06, nx = x * sc, ny = y * sc;
    var dx = noise(nx + e, ny, z) - noise(nx - e, ny, z), dy = noise(nx, ny + e, z) - noise(nx, ny - e, z);
    var g = gustAt(x), base = 62 * s * g * sp;
    vx = base + dy * 46 * s;                        // curl: (dN/dy, -dN/dx), gentle
    vy = -base * 0.1 - dx * 34 * s;                 // the breeze rises about 6 degrees
    var xs = SX(x), ys = SY(y);
    // lift over the roofs: the air follows the roofline's slope ahead of it, most strongly just above the roofs
    var r0 = roofS(xs), slope = (roofS(xs + 70) - r0) / 70, near = sm(1 - (r0 - ys) / 190);
    if (ys < r0) vy += slope * vx * 0.9 * near;
    if (!phone) for (var i = 0; i < CLOUDS.length; i++) { var C = CLOUDS[i]; around(x, y, PX(C[0]), PY(C[1]), C[2] * s * 1.05, C[3] * s * 1.15, 0.55); }
    if (ptr.k > 0.01) { var R = (phone ? 46 : 60 + Math.min(60, ptr.sp * 0.06)) * Math.max(s, 0.7); around(x, y, ptr.x, ptr.y, R, R, ptr.k); }
  }

  function step(dt) {
    t += dt;
    stepGusts(dt);
    var w0 = 16;   // pointer spring, about 250 ms behind
    ptr.vx += (w0 * w0 * (ptr.tx - ptr.x) - 2 * w0 * ptr.vx) * dt; ptr.vy += (w0 * w0 * (ptr.ty - ptr.y) - 2 * w0 * ptr.vy) * dt;
    ptr.x += ptr.vx * dt; ptr.y += ptr.vy * dt;
    ptr.sp = lerp(ptr.sp, Math.sqrt(ptr.vx * ptr.vx + ptr.vy * ptr.vy), 1 - Math.exp(-dt * 3));
    ptr.still += dt; if (ptr.still > 2 && ptr.tk > 0 && !ptr.gust) ptr.tk = 0;
    if (ptr.gust) { ptr.gust -= dt; ptr.tk = ptr.gust > 0.45 ? 1 : 0; if (ptr.gust <= 0) ptr.gust = 0; }
    ptr.k = lerp(ptr.k, ptr.tk, 1 - Math.exp(-dt * 4));
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      flow(p.x, p.y, p.sp);
      p.x += vx * dt; p.y += vy * dt; p.age += dt;
      // the trail is where this air was over the last p.T seconds, so a streak lengthens as the gust speeds it up
      if ((p.tk += dt) >= 0.05 || p.tr.length < 3) { p.tk = 0; p.tr.push(p.x, p.y, t); } else { var L3 = p.tr.length; p.tr[L3 - 3] = p.x; p.tr[L3 - 2] = p.y; }   // a point every 50 ms; the head always current
      while (p.tr.length > 6 && t - p.tr[2] > p.T) p.tr.splice(0, 3);
      if (p.age > p.life || p.x > box.x1 + 60 || p.y < box.y0 - 60 || p.y > box.y1 + 30) parts[i] = spawn(Math.random() < 0.55);
    }
  }

  var COL = '236,243,250';   // a breath lighter than the sky
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var bat = !still.matches && window.Path2D, BK = {}, bks = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], tr = p.tr, n = tr.length / 3;
      if (n < 4) continue;
      var env = sm(p.age / 1.4) * sm((p.life - p.age) / 1.8);            // thin and fade in, thin and fade out
      var edge = Math.min(sm((p.x - box.x0) / (70 * s)), sm((roof(SX(p.x)) - SY(p.y)) / 45));
      var a0 = 0.42 * p.a * env * edge * (0.8 + 0.25 * gustAt(p.x));
      if (a0 < 0.008) continue;
      // three chunks from tail to head, each wider and more opaque: a tapered streak
      for (var k = 0; k < 3; k++) {
        var i0 = Math.floor(k * (n - 1) / 3), i1 = Math.floor((k + 1) * (n - 1) / 3);
        if (i1 <= i0) continue;
        var al = a0 * (0.3 + 0.35 * k), lw = p.w * Math.max(s, 0.75) * (0.5 + 0.3 * k) * (0.55 + 0.45 * env), g = ctx;
        if (bat) {   // 12/7 refine: chunks of like ink share a path (~300 strokes to ~50)
          var key = Math.round(al / 0.03) * 64 + Math.max(1, Math.round(lw / 0.35));
          g = BK[key]; if (!g) { g = BK[key] = new Path2D(); bks.push(key); }
        } else ctx.beginPath();
        g.moveTo(tr[i0 * 3], tr[i0 * 3 + 1]);
        for (var j = i0 + 1; j <= i1; j++) g.lineTo(tr[j * 3], tr[j * 3 + 1]);
        if (!bat) { ctx.strokeStyle = 'rgba(' + COL + ',' + al.toFixed(3) + ')'; ctx.lineWidth = lw; ctx.stroke(); }
      }
    }
    for (i = 0; i < bks.length; i++) { k = bks[i]; ctx.strokeStyle = 'rgba(' + COL + ',' + (Math.floor(k / 64) * 0.03).toFixed(2) + ')'; ctx.lineWidth = (k % 64) * 0.35; ctx.stroke(BK[k]); }
  }

  // ================= 12/2: the live layers =================
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function soft(x) { return x > 0 ? 10 * Math.tanh(x / 10) : 8 * Math.tanh(x / 8); }   // 12/7 fix: the tilt eases into its -8..+10 limits, never sits on them
  function sc() { return phone ? 'p' : 'd'; }
  // each kite's bridle in stage px: the kite element's left/top is its bridle, by construction (see site.css)
  function bridle(q) { var v = phone ? q.p : q.d; return q.at ? [q.at[0], q.at[1], v[2]] : [PX(v[0]), PY(v[1]), v[2]]; }   // 12/7: lifted, where the CSS put it
  // the rise on load (a CSS animation): how far below each kite still is, so its string follows, and the string's alpha
  function riseOf(q) {
    if (t > 2.5 || !q.el.getAnimations) return [0, 1];
    var an = q.ra !== undefined ? q.ra : (q.ra = q.el.getAnimations().filter(function (a) { return a.animationName === 'rise'; })[0] || null);   // looked up once
    if (!an || an.playState === 'finished') return [0, 1];
    var tm = an.effect.getComputedTiming(), p = tm.progress == null ? (tm.localTime < tm.delay ? 0 : 1) : tm.progress;
    var e = 1 - Math.pow(1 - p, 3); return [20 * (1 - e), sm((p - 0.35) / 0.5)];   // 12/7 fix: the string shows once its kite is there
  }
  function huntX(i, A, ph, tt) { return A * (0.8 + 0.2 * sm(0.5 + noise(tt * 0.11, i * 2.9, 4))) * Math.sin(ph) + 0.5 * A * noise(tt * 0.22, i * 3.1, 0.5); }   // the hunt's sideways part
  // 12/7 fix: a tapped reel rocks a few degrees toward its line about the foot on the line's side and settles at once
  var RL = { el: null, k: -1, a: 0, v: 0, o: 0, f: 0 };   // f: 0 about the near flange's foot, 2 the far one's
  function reelStep(dt) {
    if (!RL.el) return;
    var E = Math.exp(-18 * dt), B = RL.v + 18 * RL.a; RL.a = (RL.a + B * dt) * E; RL.v = (RL.v - 18 * B * dt) * E;   // critically damped, exact at any frame rate
    if (Math.abs(RL.a) < 0.02 && Math.abs(RL.v) < 0.5) RL.a = RL.v = 0;
    if (RL.a || RL.o) { var f = RL.el.getAttribute('data-reel').split(' '); if (RL.a) RL.el.setAttribute('transform', 'rotate(' + RL.a.toFixed(2) + ' ' + f[RL.f] + ' ' + f[RL.f + 1] + ')'); else RL.el.removeAttribute('transform'); RL.o = RL.a; }
  }
  function reelTie(i, x, y) {   // tie i, as the rocking reel carries it
    if (i !== RL.k || !RL.a) return [x, y];
    var R = DATA[sc()].reel, px = PX(R[4 + RL.f]), py = PY(R[5 + RL.f]), a = RL.a * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
    return [px + (x - px) * c - (y - py) * n, py + (x - px) * n + (y - py) * c];
  }
  function reelOff() { if (RL.el) RL.el.removeAttribute('transform'); RL.el = null; RL.a = RL.v = RL.o = 0; RL.k = -1; }
  var lines = [];   // the strings to draw this frame: [x0, y0, cx, cy, x1, y1, alpha]
  function flyKites(dt) {
    var ties = DATA ? DATA[sc()].ties : null; lines.length = 0; reelStep(dt);
    for (var i = 0; i < KD.length; i++) {
      var q = KD[i], b = bridle(q), kk = b[2] / 0.95, A = (phone ? 9 : 11) * kk, u = s;
      // 12/7 fix: higher air is a little ahead, as for the far kites
      var g = gustAt(b[0] - 45 * (phone ? 0 : clamp((480 - SY(b[1])) / 900, 0, 1)) * s); q.G = lerp(q.G, g, 1 - Math.exp(-dt * 1.4)); q.Gf = lerp(q.Gf, g, 1 - Math.exp(-dt * 5)); var G1 = q.G - 1;
      q.damp = lerp(q.damp, q.hov ? 0.22 : 1, 1 - Math.exp(-dt * 6)); q.hs = lerp(q.hs, q.hov, 1 - Math.exp(-dt * 8));
      // 12/7 refine: a tied-off patang hunts side to side at an uneven pace, sinking a little at each end (an arc on its line)
      var om = 2 * Math.PI / 6.5 * q.rate * (0.75 + 0.4 * q.G) * (0.45 + 1.1 * sm(0.5 + noise(t * 0.17, i * 5.3, 2))); q.ph += dt * om;
      q.tp += dt * 2 * Math.PI * (q.fr + 1.5 * clamp(q.Gf, 0.6, 1.8)) * (1 + 0.5 * noise(t * 1.3, i * 3.3, 13));   // 12/7 fix: each tail its own rate, never steady
      var aA = A * (0.8 + 0.2 * sm(0.5 + noise(t * 0.11, i * 2.9, 4))), sw = Math.sin(q.ph);
      var hx = huntX(i, A, q.ph, t), hy = 0.7 * aA * (sw * sw - 0.5) + 0.4 * A * noise(t * 0.22, i * 3.1 + 40, 0.5) + 0.22 * A * noise(t * 0.75, i * 6.1, 8);
      // 12/7 fix: the nose leads: the bank follows the hunt's sideways speed 0.25 s ahead (its phase and noise run on)
      var hf = huntX(i, A, q.ph + om * 0.25, t + 0.25), hv = q.hf == null ? 0 : (hf - q.hf) / Math.max(dt, 1e-3), h0 = q.hv; q.hf = hf; q.hv = lerp(q.hv, hv, 1 - Math.exp(-dt * 12)); q.ha = lerp(q.ha, (q.hv - h0) / Math.max(dt, 1e-3), 1 - Math.exp(-dt * 6));
      var hu = Math.min(u, 1.3), mx = hx * hu * q.damp, my = hy * hu * q.damp, T, tx = 0, ty = 0, ux = 0, uy = -1, Ls = 1;
      // (12/7 fix: hu, the hunt no wider than at scale 1.3, as on the scaled-up phone layout 600-759 wide)
      // a gust: the kite climbs, swinging round its tie on a taut string (at most ~24 scene units), and leans back
      if (ties) {
        T = tieOf(ties, i); tx = PX(T[0]); ty = PY(T[1]); if (i === RL.k) { var RT = reelTie(i, tx, ty); tx = RT[0]; ty = RT[1]; } var vx0 = b[0] - tx, vy0 = b[1] - ty; Ls = Math.sqrt(vx0 * vx0 + vy0 * vy0) || 1; ux = vx0 / Ls; uy = vy0 / Ls;
        var da = -clamp(G1 * 0.05, -0.012, 0.05) * (vx0 >= 0 ? 1 : -1); da = clamp(da, -24 * u / Ls, 24 * u / Ls) * (0.4 + 0.6 * q.damp);
        // 12/7 fix: hovered, line is taken in: the kite swings up round its tie, toward plumb (up to 7 px, never past it), on a line 2 px shorter
        da -= Math.min(7 / Ls, 0.6 * Math.atan2(Math.abs(vx0), Math.max(-vy0, 1))) * q.hs * (vx0 >= 0 ? 1 : -1);
        mx += vx0 * Math.cos(da) - vy0 * Math.sin(da) - vx0 - ux * 2 * q.hs; my += vx0 * Math.sin(da) + vy0 * Math.cos(da) - vy0 - uy * 2 * q.hs;
      } else my -= 6 * q.hs;
      flow(b[0], b[1], 1);
      // 12/8 polish: the kite trims to the air it sits in (q.am, its last ~8 s), so a change of air tips it, not a steady lean
      // (photos sat in a cloud's downwash and banked one way); gains 0.2 (was 0.6) and 0.385 (0.55), so neither sits on its clamp
      var aa = Math.atan2(vy, vx) * 57.3; q.am = q.am == null ? aa : lerp(q.am, aa, 1 - Math.exp(-dt / 8));
      var air = clamp((aa - q.am) * 0.2, -5, 5);
      // the nose leads the hunt; a sudden puff tips it back
      var bank = (clamp(q.hv * 0.385, -7, 7) + 2 * noise(t * 0.5, i * 7.7, 3)) * q.damp, rot = soft(air + bank + (G1 * 6 + 4 * (q.Gf - q.G)) * q.damp);
      // a tug's dart along the nose, critically damped
      var E = Math.exp(-11 * dt), B = q.dv + 11 * q.dd; q.dd = (q.dd + B * dt) * E; q.dv = (q.dv - 11 * B * dt) * E;   // exact at any frame rate
      var th = (q.t0 + rot) * Math.PI / 180; mx += Math.sin(th) * q.dd; my -= Math.cos(th) * q.dd;
      // the tissue tail lags each bank on a soft spring, ripples, and streams straight while the kite darts
      q.rm = lerp(q.rm, rot, 1 - Math.exp(-dt * 0.5));
      var dk = clamp(Math.abs(q.dv) / 40, 0, 1), fl = (1 - 0.7 * dk) * (2.5 + 2.5 * clamp(q.Gf - 1, 0, 1));
      q.tv += (90 * (clamp(-0.6 * (rot - q.rm) - 0.25 * q.ha * q.damp, -14, 14) - q.ta) - 7 * q.tv) * dt; q.ta += q.tv * dt;
      var tf = q.ta + fl * Math.sin(q.tp) + 1.5 * noise(t * 2.3, i * 4.1, 6), tk = 0.6 * fl * Math.sin(q.tp * 1.6 + 1.3);
      q.mx = mx; q.my = my; var st = q.el.style;
      // 12/7 refine: transforms, not custom properties, which restyled each kite's whole drawing every frame
      st.transform = 'translate(' + mx.toFixed(1) + 'px,' + my.toFixed(1) + 'px) rotate(' + (q.t0 + rot).toFixed(2) + 'deg)';
      q.tl.style.transform = 'rotate(' + tf.toFixed(1) + 'deg) skewX(' + tk.toFixed(1) + 'deg)';
      var pu = null, pam = 0;
      if (q.pa != null) {
        var pd = 0.22 + Ls / 1500; q.pa += dt;
        if (q.pa >= pd) { if (q.pdart && !q.hov) q.dv += 90 * q.pdart; q.pa = null; }   // 90: a 3 px dart (90 / 11e)
        else if (q.pa > 0) { var pf = q.pa / pd; pu = 1 - pf; pam = (2.1 * Math.min(q.ps, 1) + 1.05 * Math.max(0, q.ps - 1)) * (KUP ? 0.6 : 1) * sm(q.pa / 0.05) * (1 - 0.4 * pf); }
      }
      q.tz = Math.max(0, q.tz - dt * 1.6); q.tzo = Math.max(0, (q.tzo || 0) - dt * 1.6);
      if (ties) {   // the string: slack in a lull, near straight in a gust or when pulled
        var r = riseOf(q), x0 = b[0] + mx, y0 = b[1] + my + r[0], k0 = clamp(1.5 - 0.65 * q.G, 0.45, 1.25) * (1 - 0.55 * q.hs), wob = noise(t * 0.4, i, 11) * 2 * u;
        // 12/7 fix: while a pull's kink runs up, only the line behind it (the tie side, kT) is tight; kS is the rest
        var kS = k0 * (1 - 0.45 * (q.pa == null ? q.tz : q.tzo)), kT = k0 * (1 - 0.45 * q.tz);
        if (KUP) { var C = bowed(x0, y0, tx, ty, Math.max(kS, 0.45), i), D = pu == null ? C : bowed(x0, y0, tx, ty, Math.max(kT, 0.45), i); lines.push([x0, y0, C[0] + wob, C[1], tx, ty, r[1], pu, pam, D[0] + wob, D[1]]); }
        else {   // the belly nears the tie when slack
          var sg = T[2] * u, fq = 0.5 + 0.06 * clamp((1.15 - q.G) / 0.35, 0, 1), cx = x0 + (tx - x0) * fq + wob, cy = y0 + (ty - y0) * fq;
          lines.push([x0, y0, cx + sg * kS * 0.35, cy + sg * kS, tx, ty, r[1], pu, pam, cx + sg * kT * 0.35, cy + sg * kT]);
        }
      }
    }
  }
  // 12/7 refine: a jerk at the tie: the belly tightens, a kink runs up, the kite darts 3s px along its nose when it
  // arrives; never while hovered or focused. pull(q, s, 0) is the kink alone. tug(i, s): s 0-2.5 (the kink grows less)
  function pull(q, s, dart) { q.tzo = q.tz; q.tz = Math.max(q.tz, Math.min(s, 1)); q.pa = -0.06; q.ps = s; q.pdart = dart; }
  function tug(i, s) { var q = KD[i]; s = clamp(s, 0, 2.5); if (q && !q.hov && on && seen && !still.matches) pull(q, s, s); }   // the loop runs (raf is 0 inside frame(), so not raf)
  // 12/7: in a tall window the link kites fly where far kites were drawn; those far kites (kite and thread) stand down
  var FK = [].slice.call(stage.querySelectorAll('.scene-d [data-fk]')).map(function (g) { var v = g.getAttribute('data-fk').split(' ').map(Number); return { g: g, x: v[0], y: v[1], z: v[2] }; });
  function crowded(xs, ys, z) { return !!KUP && near(PX(xs), PY(ys), (z * 2.2 + 14) * s + 12, (z * 2.2 + 6) * s + 22); }
  var FL = [].slice.call(stage.querySelectorAll('.scene-d [data-fl]')).map(function (g) { var v = g.getAttribute('data-fl').split(' ').map(Number), pts = []; for (var i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]); return { g: g, pts: pts }; });
  function standDown() {
    FC = (DATA ? DATA[sc()].far : []).map(function (f) { return crowded(f[0], f[1], f[2]) || !!(KUP && KID && f[0] === KID.kite[0] && f[1] === KID.kite[1]); });   // 12/7 (H3): the far kites' answer, once per measure
    BJ = -1; if (!phone && KID) (DATA.d.far || []).forEach(function (f, j) { if (f[0] === KID.kite[0] && f[1] === KID.kite[1]) BJ = j; });   // the boy's own kite
    boyRest();
    looseOff(); if (LZ.nf) LZ.due = 20, LZ.nf = 0;
    FK.forEach(function (f) { var his = KUP && KID && f.x === KID.kite[0] && f.y === KID.kite[1]; f.g.style.visibility = his || crowded(f.x, f.y, f.z) ? 'hidden' : ''; });
    FL.forEach(function (f) { f.g.style.visibility = f.pts.some(function (p) { return crowded(p[0], p[1], 4); }) ? 'hidden' : ''; });   // a still flock on a string
  }
  // 12/7: the tie for kite i. Lifted, the long strings come down almost plumb, and the spool and the brick sit right under
  // the seated reader and the boy on the roofs behind: so code shares papers' bamboo pole (pole and spool would cross, a kite
  // fight), and photos goes to the boy's raised hand (his own small kite stands down)
  var KID = DATA && DATA.d && DATA.d.kid;
  function tieOf(ties, i) { return KUP && i === 2 && ties.length > 2 ? ties[1] : KUP && i === 3 && KID ? [KID.hand[0], KID.hand[1], 30] : ties[i]; }
  // 12/7: the control point of a long string (lifted kites): it bows below its chord (downwind), about 1.5% of its length at
  // rest; some bow less where a neighbour is close (BOWK)
  var BOWK = [0.3, 0.3, 1, 0.5, 0.4];   // 12/7 fix: projects 0.3 (was 0, a rod), clear of the roof corner; papers (close by code's corner), code, photos (beside linkedin), linkedin
  function bowed(x0, y0, tx, ty, k, i) {
    k *= BOWK[i] == null ? 1 : BOWK[i];
    var dx = x0 - tx, dy = y0 - ty, L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L;
    if (ny < 0) { nx = -nx; ny = -ny; }
    var b = 2 * 0.018 * L * k; return [(x0 + tx) / 2 + nx * b, (y0 + ty) / 2 + ny * b];
  }
  function restStrings() {   // reduced motion in a tall window: the strings at rest, from the lifted kites to their ties
    var ties = DATA ? DATA[sc()].ties : null; lines.length = 0; if (!ties) return;
    for (var i = 0; i < KD.length; i++) {
      var b = bridle(KD[i]), T = tieOf(ties, i), tx = PX(T[0]), ty = PY(T[1]), C = bowed(b[0], b[1], tx, ty, 0.85, i);
      lines.push([b[0], b[1], C[0], C[1], tx, ty, 1]);
    }
  }
  function drawStrings() {
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(0.8 * s, 0.7);
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i]; if (L[6] < 0.02) continue; ctx.globalAlpha = L[6]; ctx.beginPath(); ctx.moveTo(L[0], L[1]);
      if (L[7] == null) ctx.quadraticCurveTo(L[2], L[3], L[4], L[5]);
      else {   // a kink: the curve as points, bent round L[7]; behind it (toward the tie) the line is tight (control L[9], L[10])
        var dx = L[4] - L[0], dy = L[5] - L[1], n = Math.sqrt(dx * dx + dy * dy) || 1;
        for (var j = 1; j <= 20; j++) {
          var w = j / 20, v = 1 - w, e = (w - L[7]) / 0.07, o = L[8] * Math.exp(-e * e) * sm(w / 0.06) * sm(v / 0.06), m = sm((w - L[7]) / 0.12 + 0.5);
          var cx = L[2] + (L[9] - L[2]) * m, cy = L[3] + (L[10] - L[3]) * m;
          ctx.lineTo(v * v * L[0] + 2 * v * w * cx + w * w * L[4] - dy / n * o, v * v * L[1] + 2 * v * w * cy + w * w * L[5] + dx / n * o);
        }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // the far kites: each sways and bobs on its thread; the thread runs from the kite to the kink the scene keeps
  var FS = [], FC = [], KX = 0, KY = 0, KZ = 0, CA = 1, SA = 0, CT = 1, ST = 0;   // FC: crowded() per far kite (standDown)
  function fkR(px, py) { return [PX(KX + px * CA - py * SA), PY(KY + px * SA + py * CA)]; }
  function fkT(px, py) { var ry = py - KZ * 0.9; return fkR(px * CT - ry * ST, KZ * 0.9 + px * ST + ry * CT); }   // the tail turns about its top
  function farKites(dt) {
    var F = DATA ? DATA[sc()].far : [], col = DATA ? DATA.col : [];
    for (var j = 0; j < F.length; j++) {
      var f = F[j], q = FS[j] || (FS[j] = { ph: j * 2.1, tp: j * 1.3, G: 1, sk: 0 });
      var x = f[0], y = f[1], z = f[2], ci = !phone && q.ci >= 0 ? q.ci : f[3], T = f[5], cx = PX(x), cy = PY(y);
      if (cy < -40 || cy > H + 40 || FC[j]) continue;
      var hf = phone ? 0 : clamp((480 - y) / 900, 0, 1);   // 12/7 (H3): higher up the air is faster and cleaner, so a front reaches it a moment sooner
      q.G = lerp(q.G, gustAt(cx - 45 * hf * s), 1 - Math.exp(-dt * (1.2 + 0.4 * hf))); var G1 = q.G - 1;
      q.ph += dt * 2 * Math.PI / (4.2 + (j % 3) * 0.9) * (0.8 + 0.35 * q.G); q.tp += dt * 2 * Math.PI * (1.4 + 1.2 * q.G);
      var dx = 3.6 * Math.sin(q.ph) + 3 * (1 - 0.3 * hf) * noise(t * 0.3, j * 2.7, 9), dy = 2 * Math.sin(2 * q.ph + 0.4) + 2 * (1 - 0.3 * hf) * noise(t * 0.3, j * 2.7 + 20, 9) - clamp(G1, -0.2, 0.8) * 6;
      var a = (f[4] + 10 * Math.sin(q.ph * 1.3 + j) + G1 * 6) * Math.PI / 180; CA = Math.cos(a); SA = Math.sin(a);
      if (j === BJ) { var d = dart(); dx += d * SA; dy += q.sk - d * CA; }   // his kite: it sags in a lull and darts along its nose when he tugs
      KX = x + dx; KY = y + dy; KZ = z;
      var ft = 14 * Math.sin(q.tp) * Math.PI / 180; CT = Math.cos(ft); ST = Math.sin(ft);
      q.x = KX; q.y = KY; q.a = a; q.f = ft;
      if (j === LZ.j && LZ.st && LZ.st < 4) continue;   // cut loose, gone, or climbing back: its twin in the scene draws it
      var kite = [fkR(0, -z), fkR(z * 0.95, -0.05 * z), fkR(0, z), fkR(-z * 0.95, -0.05 * z)], tail = [fkT(0, z * 0.9), fkT(-z * 0.35, z * 1.4), fkT(z * 0.35, z * 1.4)];
      poly(kite, 0.4 * s, 0.3 * s); ctx.fillStyle = col[ci]; ctx.fill();
      poly(tail, 0.3 * s, 0.2 * s); ctx.fillStyle = col[(ci + 2) % col.length]; ctx.fill();
      ctx.lineWidth = s; ctx.strokeStyle = '#6f7fa0'; poly(kite, 0, 0); ctx.stroke(); poly(tail, 0, 0); ctx.stroke();
      var A0 = fkR(0, z * 0.1); ctx.strokeStyle = '#8494b0'; ctx.beginPath(); ctx.moveTo(A0[0], A0[1]); ctx.lineTo(PX(x - T * 0.25), PY(y + T * 0.6)); ctx.stroke();
    }
    if (!phone && DATA) boy(dt);
    if (!phone && DATA) loose(dt);
  }
  // 12/7 (H3): the boy tugs twice when his kite sags in a lull; it darts along its nose 0.2 s after each pull (tall: photos)
  var ARM = [].slice.call(stage.querySelectorAll('.scene-d .lv-tug')), KT = stage.querySelector('.scene-d [data-kt]'), KT0 = KT && KT.getAttribute('d');
  var KTV = KT ? KT.getAttribute('data-kt').split(' ').map(Number) : null, KH = KID && KID.hand.slice(), BJ = -1;
  var BOY = { s: 0, n: 14, l: 0, a: -1, h: [], r: 0 };
  function dart() { var d = 0; for (var i = 0; i < BOY.h.length; i++) { var u = (t - BOY.h[i]) / 0.13; if (u > 0) d += 2.4 * u * Math.exp(1 - u); } return d; }
  function pulse(u) { return u < 0 ? 0 : u < 0.12 ? sm(u / 0.12) : 1 - sm((u - 0.12) / 0.35); }   // a pull: quick down, slower back
  function hand(p) {   // his fist pulled p of 3.5 units down along the thread: the arm turns and foreshortens about the shoulder (the elbow bends toward us)
    var S = KID.sh, dx = KH[0] - S[0], dy = KH[1] - S[1], D = Math.hypot(dx, dy), ex = KH[0] - KTV[2], ey = KH[1] - KTV[3], e = 3.5 * p / Math.hypot(ex, ey), x = KH[0] + ex * e, y = KH[1] + ey * e,
      k = Math.hypot(x - S[0], y - S[1]) / D - 1, a = k * dx * dy / D / D, m = 'matrix(' + [1 + k * dx * dx / D / D, a, a, 1 + k * dy * dy / D / D].map(function (n) { return n.toFixed(4); }) + ',0,0)';
    BOY.r = p; KID.hand[0] = x; KID.hand[1] = y;
    ARM.forEach(function (g) { g.style.transform = p ? 'rotate(' + ((Math.atan2(y - S[1], x - S[0]) - Math.atan2(dy, dx)) * 57.3).toFixed(2) + 'deg) ' + m : ''; });
    if (KT) KT.setAttribute('d', p ? 'M' + KTV[0] + ' ' + KTV[1] + 'Q' + KTV[2] + ' ' + KTV[3] + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) : KT0);
  }
  function boyRest() { if (BOY.a >= 0) hand(0); BOY.a = -1; BOY.h = []; }
  function boy(dt) {
    var B = BOY, q = KUP ? KD[3] : FS[BJ], p;
    if (!q || !KH || !KID.sh || !ARM.length || !KTV) return;
    B.l = q.G < 0.9 ? B.l + dt : 0; B.s += dt;
    if (!KUP) q.sk = B.h.length ? q.sk * Math.exp(-dt * 4) : B.l > 0 ? Math.min(4, q.sk + dt * 1.5) : q.sk * Math.exp(-dt * 0.3);
    if (B.a < 0) {
      if (B.s < B.n && (B.l < 1.5 || B.s < 6)) return;
      B.a = 0; B.s = 0; B.n = 12 + 8 * Math.random(); B.h = [];
    }
    B.a += dt;   // two pulls, peaks at 0.27 s and 0.82 s; his kite darts 0.2 s after each
    if (KUP && B.a >= 0.2 && B.a - dt < 0.2) setTimeout(tug, 0, 3, 2);   // after this frame: tug() pulls only while raf is set
    if (B.a > 0.47 && !B.h.length) B.h.push(t);
    if (B.a > 1.02 && B.h.length < 2) B.h.push(t);
    p = pulse(B.a - 0.15) + 0.85 * pulse(B.a - 0.7);
    if (Math.abs(p - B.r) > 0.005 || (!p && B.r)) hand(p);
    if (B.a > 1.3) { B.a = -1; B.h = []; }
  }
  (window.__sky = window.__sky || {}).boy = function () { BOY.n = -1; };

  // 12/7 (H3): now and then a far kite is cut (bho-katta) and drifts off behind the roofs; ~40 s later a new one climbs back
  var LZ = { st: 0, nf: 0, due: 45 + 30 * Math.random() }, RN = Math.random;
  function xy(x, y) { return x.toFixed(1) + ' ' + y.toFixed(1); }
  function lpose(L, a) {   // the cut kite after a s of air: x, y, turn, width. A dry leaf's side-slip, drifting downwind
    var r = sm(a / 1.5), w = Math.PI * a + L.p;
    return [L.x + 36 * (a - 0.9 + 0.9 * Math.exp(-a / 0.9)) + 7 * r * Math.sin(w), L.y + L.v * (a - 1.2 + 1.2 * Math.exp(-a / 1.2)) + 3 * r * Math.cos(2 * w),
      L.r + L.d * sm(a / 2.5) + 35 * r * Math.sin(w) + L.sg * sm((a - L.tb) / 0.9), 1 - 0.22 * r * (0.5 + 0.5 * Math.sin(16 * a + 4 * Math.sin(5.7 * a)))];
  }
  function near(cx, cy, rk, rs) {   // within rk px (plus 0.6 h) of a link kite, or rs of its string
    var ties = DATA && DATA.d.ties;
    for (var i = 0; i < KD.length; i++) {
      var b = bridle(KD[i]), h = KD[i].h || 188 * b[2] * s, dx = cx - b[0], dy = cy - (b[1] + 0.08 * h), r = 0.6 * h + rk;
      if (dx * dx + dy * dy < r * r) return true;
      if (!ties) continue;
      var T = tieOf(ties, i), tx = PX(T[0]), ty = PY(T[1]), C = KUP ? bowed(b[0], b[1], tx, ty, 0.85, i) : [(b[0] + tx) / 2 + T[2] * s * 0.35, (b[1] + ty) / 2 + T[2] * s];
      for (var k = 0; k <= 24; k++) { var u = k / 24, w = 1 - u, px = w * w * b[0] + 2 * w * u * C[0] + u * u * tx, py = w * w * b[1] + 2 * w * u * C[1] + u * u * ty; if ((px - cx) * (px - cx) + (py - cy) * (py - cy) < rs * rs) return true; }
    }
    return false;
  }
  function arc(L, e) {   // the new kite's climb (e 0..1): up the arc round its flyer, who is out of sight down left
    var f = L.f, M = L.M = [f[0] - f[5] * 0.25, f[1] + f[5] * 0.6], F = L.F = [M[0] - 0.125 * (600 - M[1]), 600], R = Math.hypot(f[0] - F[0], F[1] - f[1]), b = Math.atan2(F[1] - f[1], f[0] - F[0]) * e;
    return [F[0] + R * Math.cos(b), F[1] - R * Math.sin(b), b * 57.3 - 90];
  }
  function plan(j, f) {   // a cut for far kite j, if the fall and the climb back both clear every link kite, label and string
    var q = FS[j], z = f[2], k = 1.5 * z * s, P, a, L;
    if (!q || q.x == null || FC[j] || (KID && f[0] === KID.kite[0] && f[1] === KID.kite[1]) || PY(f[1]) < 30 || PX(f[0]) > W - 30 * s) return null;
    L = { st: 1, j: j, f: f, x: q.x, y: q.y, r: q.a * 57.3, v: 5 + 3 * RN(), p: 6.3 * RN(), d: (RN() < 0.5 ? -1 : 1) * (110 + 60 * RN()), sg: RN() < 0.5 ? -360 : 360, tb: 3 + 4 * RN(),
      n: f[5] * 0.85, a: 0, t: 0, G: 1, nf: 0, ci: q.ci >= 0 ? q.ci : f[3], due: 180 + 120 * RN() };   // cut to cut: 3-5 min
    for (a = 0; a <= 1; a += 0.05) { P = arc(L, a); if (near(PX(P[0]), PY(P[1]), 8 + k, 6 + k)) return null; }
    for (a = 0; a < 40; a += 0.25) {
      P = lpose(L, a); var r = 0.45 * L.n * s;
      if (PX(P[0]) - 2 * z * s > W || P[1] - 1.5 * z > 590) return L;
      if (near(PX(P[0]), PY(P[1]), 8 + k, 6 + k) || near(PX(P[0] + 0.1 * L.n), PY(P[1] + 0.45 * L.n), 8 + r, 6 + r)) return null;   // the kite, and its line below
    }
    return null;
  }
  function cut() {   // drawn as scene SVG beside its own group, so every nearer roof, tank and aerial hides it
    var ok = DATA.d.far.map(function (f, j) { return plan(j, f); }).filter(Boolean), L = ok[Math.floor(RN() * ok.length)];
    if (!L || !(L.g = FK.filter(function (g) { return g.x === L.f[0] && g.y === L.f[1]; })[0])) return false;
    var f = L.f, z = f[2], c = DATA.col, q = FS[L.j], K = 'M0 ' + -z + 'L' + 0.95 * z + ' ' + -0.05 * z + 'L0 ' + z + 'L' + -0.95 * z + ' ' + -0.05 * z + 'Z',
      T = 'M0 ' + 0.9 * z + 'L' + -0.35 * z + ' ' + 1.4 * z + 'L' + 0.35 * z + ' ' + 1.4 * z + 'Z', O = '" fill="none" stroke="#6f7fa0" stroke-width="1"/>', e = L.e = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    e.innerHTML = '<g><path d="' + K + '" fill="' + c[L.ci] + '" transform="translate(.4 .3)"/><g><path d="' + T + '" fill="' + c[(L.ci + 2) % c.length] + '" transform="translate(.3 .2)"/><path d="' + T + O + '</g><path d="' + K + O + '</g><path fill="none" stroke="#8494b0" stroke-width="1"/>';
    L.g.g.parentNode.insertBefore(e, L.g.g.nextSibling); L.k = e.firstChild; L.tl = L.k.childNodes[1]; L.ln = e.lastChild; LZ = L;
    var A = put(L, q.x, q.y, q.a * 57.3, 1, q.f * 57.3), M = arc(L, 1) && L.M, m = Math.hypot(M[0] - A[0], M[1] - A[1]), d;
    L.sl = 1.4 * m / 6; L.c = [];   // the line left on the kite: its old thread to the kink and a little more, now slack
    for (var i = 0; i < 7; i++) { d = i * L.sl; d = d < m ? [A[0] + (M[0] - A[0]) * d / m, A[1] + (M[1] - A[1]) * d / m] : [M[0] - 0.124 * (d - m), M[1] + 0.992 * (d - m)]; L.c.push([d[0], d[1], d[0], d[1]]); }
    L.ln.setAttribute('d', 'M' + xy(A[0], A[1]) + 'L' + xy(M[0], M[1])); return true;
  }
  function put(L, x, y, r, w, ft) {   // the twin's pose (scene units); returns its bridle
    L.k.setAttribute('transform', 'translate(' + xy(x, y) + ') rotate(' + r.toFixed(1) + ')' + (w < 1 ? ' scale(' + w.toFixed(3) + ' 1)' : ''));
    L.tl.setAttribute('transform', 'rotate(' + ft.toFixed(1) + ' 0 ' + 0.9 * L.f[2] + ')');
    return [x - 0.1 * L.f[2] * Math.sin(r / 57.3), y + 0.1 * L.f[2] * Math.cos(r / 57.3)];
  }
  function loose(dt) {
    var L = LZ, f = L.f, q = FS[L.j], G = L.g && L.g.g.style, P, A, C, d, i;
    if (!L.st) { if ((L.due -= dt) <= 0 && !cut()) LZ.due = LZ.nf++ ? 1 / 0 : 20; return; }   // twice no kite here can fall clear (a tall window): no more tries till the next measure
    L.due -= dt; L.t += dt;
    if (L.st === 1) {   // falling, the rest of its line dropping away
      P = lpose(L, L.a); L.G = lerp(L.G, gustAt(PX(P[0])), 1 - Math.exp(-dt * 1.2)); var da = dt * clamp(L.G / 0.85, 0.7, 1.25); L.a += da;
      A = put(L, P[0], P[1], P[2], P[3], 22 * Math.sin(21 * L.a)); C = L.c; C[0][0] = A[0]; C[0][1] = A[1]; d = 'M' + xy(A[0], A[1]);
      for (i = 1; i < 7; i++) {   // the slack line falls through the air faster than the kite: it hangs and trails
        var c = C[i], p = C[i - 1], vx = c[0] - c[2], vy = c[1] - c[3]; c[2] = c[0]; c[3] = c[1];
        c[0] += vx + 2.2 * (36 * da - vx) * da; c[1] += vy + 70 * da * da - 2.2 * vy * da;
        var ex = c[0] - p[0], ey = c[1] - p[1], el = L.sl / (Math.hypot(ex, ey) || 1); c[0] = p[0] + ex * el; c[1] = p[1] + ey * el;
        d += i < 6 ? 'Q' + xy(c[0], c[1]) + ' ' + xy((c[0] + C[i + 1][0]) / 2, (c[1] + C[i + 1][1]) / 2) : 'L' + xy(c[0], c[1]);
      }
      L.ln.setAttribute('d', d);
      if (L.t < 0.5) G.opacity = (1 - 2 * L.t).toFixed(2); else if (G.opacity) { G.opacity = ''; G.visibility = 'hidden'; }
      if (PX(P[0]) - 2 * f[2] * s > W || P[1] - 1.5 * f[2] > 590) { L.st = 2; L.w = 40; L.e.style.display = 'none'; }
    } else if (L.st === 2 && (L.w -= dt) <= 0) { if (FC[L.j] || !q || q.x == null) return looseOff(); L.st = 3; L.b = L.h = 0; L.px = null; L.e.style.display = '';
      i = DATA.col.length; L.ci = (L.ci + 1 + Math.floor(RN() * (i - 1))) % i; L.k.firstChild.setAttribute('fill', DATA.col[L.ci]); L.tl.firstChild.setAttribute('fill', DATA.col[(L.ci + 2) % i]); }   // another kite, another colour
    if (L.st === 3) {   // climbing on its new line from low downwind, hunting less as it rises, into its own sway
      L.b += dt; var u = Math.min(1, L.b / 11), e = 1 - Math.pow(1 - u, 3), sw = 10 * (1 - e) * Math.sin(2.4 * L.b), F = L.F, M = L.M, x, y, h, w; P = arc(L, e); i = (P[2] + 90) / 57.3;
      x = P[0] - sw * Math.sin(i) + (q.x - f[0]) * e * e; y = P[1] - sw * Math.cos(i) + (q.y - f[1]) * e * e;
      if (L.px != null) { d = Math.hypot(x - L.px, y - L.py); if (d > 5 * dt) L.h += (Math.atan2(x - L.px, L.py - y) * 57.3 - L.h) * Math.min(1, dt * 10); }   // it flies where its nose points
      w = Math.max(L.px == null ? 0 : sm(1 - d / (dt || 1) / 15), sm((u - 0.75) / 0.25)); L.px = x; L.py = y;   // slowing at the top, it settles into its flying attitude
      A = put(L, x, y, lerp(L.h, q.a * 57.3, w) + 8 * (1 - e) * Math.cos(2.4 * L.b), 1, q.f * 57.3);
      // its new line: one curve from the flyer, belly below the chord; parked at the top, it takes the scene's kink
      C = bowed(A[0], A[1], F[0], F[1], 1 + 1.5 * (1 - e), 9); h = Math.min(0.9, Math.hypot(A[0] - M[0], A[1] - M[1]) / Math.hypot(A[0] - F[0], A[1] - F[1])); w = sm((u - 0.93) / 0.07);
      var c1 = [lerp(lerp(A[0], C[0], h), (A[0] + M[0]) / 2, w), lerp(lerp(A[1], C[1], h), (A[1] + M[1]) / 2, w)], c2 = [lerp(C[0], F[0], h), lerp(C[1], F[1], h)], K = [lerp(lerp(lerp(A[0], C[0], h), c2[0], h), M[0], w), lerp(lerp(lerp(A[1], C[1], h), c2[1], h), M[1], w)];
      L.ln.setAttribute('d', 'M' + xy(A[0], A[1]) + 'Q' + xy(c1[0], c1[1]) + ' ' + xy(K[0], K[1]) + 'Q' + xy(lerp(c2[0], (M[0] + F[0]) / 2, w), lerp(c2[1], (M[1] + F[1]) / 2, w)) + ' ' + xy(F[0], F[1]));
      if (u >= 1) { L.st = 4; G.visibility = ''; q.ci = L.ci; }
    } else if (L.st === 4) {   // the canvas has it again; the new line below the kink fades into the scene's own
      L.k.style.display = 'none'; L.ln.setAttribute('d', 'M' + xy(L.M[0], L.M[1]) + 'L' + xy(L.F[0], 600)); L.st = 5; L.o = 1;
    } else if (L.st === 5) { if ((L.o -= dt / 2.5) > 0) L.ln.style.opacity = L.o.toFixed(2); else { L.e.remove(); L.st = 0; } }
  }
  function looseOff() { var L = LZ; if (L.e) L.e.remove(); if (L.g) L.g.g.style.opacity = ''; L.e = L.g = null; L.st = 0; }   // standDown resets visibility
  (window.__sky = window.__sky || {}).loose = function () { return !raf ? false : LZ.st === 2 ? !(LZ.w = 0) : !LZ.st && cut(); };
  function poly(pts, ox, oy) { ctx.beginPath(); ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + ox, pts[i][1] + oy); ctx.closePath(); }

  // flocks: they come out from behind the party wall, cross the open sky with the wind in a lane clear of every kite,
  // flap in bursts and glide between, ride up and glide through gusts, and fly off the right edge. Desktop only: the
  // phone's sky window has no lane clear of its kites.
  var BIRD = {   // the scene's two masters (draw.js) plus a downstroke
    glide: [[-11, 1], [-6, -2.5], [-2, -0.5], [0, 1.2], [2, -0.5], [6, -2.5], [11, 1], [6, -0.6], [2, 2.6], [0, 3.4], [-2, 2.6], [-6, -0.6]],
    up: [[-10, -5], [-5, -3], [-1.5, 1], [0, 2], [1.5, 1], [5, -3], [10, -5], [5, -0.5], [1.5, 3.2], [0, 4], [-1.5, 3.2], [-5, -0.5]],
    down: [[-8.5, 5.5], [-5, 1.8], [-1.5, 0.6], [0, 1.4], [1.5, 0.6], [5, 1.8], [8.5, 5.5], [5, 3.6], [1.5, 3], [0, 3.8], [-1.5, 3], [-5, 3.6]] };
  var WALL_X = 681;   // the party wall's sunlit edge above its slab, in scene x; birds are hidden left of it
  var flocks = [], nextFlock = 0.5;
  var ZN = [];
  function zones() {   // each kite as a circle in stage px, padded
    KD.forEach(function (q, i) { var b = bridle(q), h = q.at && q.h ? q.h : 188 * b[2] * s, z = ZN[i] || (ZN[i] = []); z[0] = b[0] + q.mx; z[1] = b[1] + 0.08 * h; z[2] = 0.6 * h + 22; });
    ZN.length = KD.length; return ZN;
  }
  function laneClear(x0, y0, half, Z) {
    for (var x = x0; x < W + 60; x += 18) {
      var y = y0 - (x - x0) * 0.07;
      if (y - half < 14) return false;
      if (y + half > PY(roofS(SX(x))) - 60 * s) return false;
      for (var k = 0; k < Z.length; k++) { var dx = x - Z[k][0], dy = Math.max(0, Math.abs(y - Z[k][1]) - half); if (dx * dx + dy * dy < Z[k][2] * Z[k][2]) return false; }
    }
    return true;
  }
  function spawnFlock(mid) {
    var Z = zones(), x0 = mid ? PX(WALL_X) + (W - PX(WALL_X)) * (0.25 + Math.random() * 0.3) : PX(WALL_X) - 90 * s, n = 3 + Math.floor(Math.random() * 4);
    var half = 24 * s, ys = [], top = 30, bot = Math.min(H - 40, PY(450));
    if (KUP) { var kt = Math.min.apply(null, KD.map(function (q) { return bridle(q)[1] - 0.45 * (q.h || 0); })); bot = Math.min(bot, kt - 40); if (bot - top < 2 * half) return false; }   // 12/7: lifted, the strings fill the sky below the kites; flocks keep above them
    for (var k = 0; k < 30; k++) { var y = lerp(top, bot, Math.random()); if (laneClear(mid ? x0 - 60 * s : PX(WALL_X), y + (mid ? 0 : -(PX(WALL_X) - x0) * 0.07), half, Z)) ys.push(y); }
    if (!ys.length) return false;
    var y0 = ys[Math.floor(Math.random() * ys.length)], birds = [];
    for (var j = 0; j < n; j++) birds.push({ ox: -j * 21 + Math.random() * 8, oy: (j % 2 ? -1 : 1) * Math.ceil(j / 2) * 9 + Math.random() * 5 - 2.5, sc: 0.85 + Math.random() * 0.75,
      ph: Math.random() * 6.3, hz: 3 + Math.random() * 1.2, beats: 0, glide: Math.random() * 1.5, w: 0.2 });
    flocks.push({ x: x0, y: y0, ly: y0, lx: x0, v: 40 + Math.random() * 16, seed: Math.random() * 50, birds: birds });
    return true;
  }
  function flyBirds(dt) {
    if (phone) return;
    if ((nextFlock -= dt) <= 0) { nextFlock = flocks.length ? 9 + Math.random() * 12 : 2; if (flocks.length < (H > 1100 ? 3 : 2)) spawnFlock(!flocks.length && t < 3); }
    var Z = zones();
    for (var f = flocks.length - 1; f >= 0; f--) {
      var F = flocks[f], G = gustAt(F.x), G1 = G - 1;
      F.x += F.v * (0.8 + 0.35 * G) * s * dt;
      var want = F.ly - (F.x - F.lx) * 0.07 - clamp(G1, 0, 0.8) * 16 * s + 5 * s * Math.sin(t * 0.7 + F.seed);   // a gust lifts them
      for (var k = 0; k < Z.length; k++) { var dx = F.x - 40 * s - Z[k][0]; if (Math.abs(dx) < Z[k][2] + 70 * s) { var dy = F.y - Z[k][1], m = Z[k][2] + 30 * s - Math.abs(dy); if (m > 0) want += (dy >= 0 ? 1 : -1) * m; } }
      F.y = lerp(F.y, want, 1 - Math.exp(-dt * 1.5));
      var gone = true;
      for (var j = 0; j < F.birds.length; j++) {
        var B = F.birds[j];
        if (B.beats > 0) { B.ph += dt * 2 * Math.PI * B.hz; if (B.ph > 2 * Math.PI) { B.ph -= 2 * Math.PI; B.beats--; } B.w = Math.sin(B.ph); }
        else { B.glide -= dt; B.w = lerp(B.w, 0.12, 1 - Math.exp(-dt * 8)); if (B.glide <= 0 && G < 1.35) { B.beats = 2 + Math.floor(Math.random() * 4); B.ph = 0; B.glide = 0.8 + Math.random() * 1.8 + clamp(G1, 0, 1) * 2; } }
        B.x = F.x + (B.ox + 4 * noise(t * 0.18, j * 1.7, F.seed)) * s * (1 + clamp(G1, 0, 1) * 0.25);
        B.y = F.y + (B.oy + 3.5 * noise(t * 0.18, j * 1.7 + 30, F.seed)) * s * (1 + clamp(G1, 0, 1) * 0.25);
        if (B.x < W + 30 * s) gone = false;
      }
      if (gone && F.x > PX(WALL_X)) flocks.splice(f, 1);
    }
  }
  function drawBirds() {
    if (phone || !flocks.length) return;
    ctx.save(); ctx.beginPath(); ctx.rect(PX(WALL_X), 0, W, H); ctx.clip();
    ctx.fillStyle = '#3a4064';
    var a = -10 * Math.PI / 180, c0 = Math.cos(a), s0 = Math.sin(a);
    for (var f = 0; f < flocks.length; f++) for (var j = 0; j < flocks[f].birds.length; j++) {
      var B = flocks[f].birds[j], w = B.w, P2 = w >= 0 ? BIRD.up : BIRD.down, m = Math.abs(w), k = B.sc * s;
      ctx.beginPath();
      for (var i = 0; i < 12; i++) {
        var px = lerp(BIRD.glide[i][0], P2[i][0], m), py = lerp(BIRD.glide[i][1], P2[i][1], m); px *= px < 0 ? 0.78 : 1;
        var X = B.x + (px * c0 - py * s0) * k, Y = B.y + (px * s0 + py * c0) * k;
        if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function liveOn(v) {
    stage.classList.toggle('live', v);
    if (!v) { KD.forEach(function (q) { q.el.style.transform = q.tl.style.transform = ''; }); reelOff(); }
    if (!v) propsReset();
  }
  /* props: begin */
  // 12/7 (H2): washing (data-cl), vines (data-vine x y deg) and the AC fan (data-fan) answer each gust where it reaches them
  var PR = [], prF = 0;
  function propsReset() {
    PR.forEach(function (q) { q.el.removeAttribute('transform'); }); PR = [];
    var R0 = stage.getBoundingClientRect(), S0 = '.scene-d ';   // not on the phone: its two towels are too small to show it
    if (!phone) [].forEach.call(stage.querySelectorAll(S0 + '[data-cl],' + S0 + '[data-vine],' + S0 + '[data-fan]'), function (el, i) {
      var d = el.dataset, v = (d.fan || d.cl || d.vine).split(' ').map(Number), r = el.getBoundingClientRect(), x = r.left + r.width / 2 - R0.left, y = r.top - R0.top;
      if ((d.fan || d.cl || v[2]) && r.width && x > -30 && x < W + 30 && y + r.height > 0 && y < H)
        PR.push({ el: el, f: !!d.fan, vn: !d.cl, x: x, c: v, m: d.cl ? v[2] : 0, A: v[v.length - 1], a: 0, v: 0, w: 0, o: 0, i: i });
    });
  }
  function props(dt) {
    var two = !(prF ^= 1);
    for (var i = 0; i < PR.length; i++) {
      var q = PR[i], G = gustAt(q.x + 90 * s), c = q.c, T, r, k, e, b;   // the air 90 px downwind: what reaches the roofs ~0.7-0.9 s after the high kites
      if (q.f) {   // rev/s: up to 0.45 in a gust, then a slow coast down
        T = clamp(0.55 * (G - 1.03), 0, 0.45);
        q.w += (T - q.w) * (1 - Math.exp(-dt / (T > q.w ? 1.2 : 3)));
        if (q.w < 0.01 && !T) q.w = 0;
        q.a = (q.a + q.w * 360 * dt) % 360;
        if (two && Math.abs(q.a - q.o) > 0.5) q.el.setAttribute('transform', 'rotate(' + (q.o = q.a).toFixed(1) + ' ' + c[0] + ' ' + c[1] + ')');
        continue;
      }
      // a spring toward the gust's push; near critically damped on the way back, so cloth falls back, not like rubber
      G = Math.max(0, G - 1); T = q.A * Math.min(1, G / 0.8) * (1 + (q.vn ? 0.35 : 0.35 + 0.4 * G) * noise(t * (q.vn ? 1.7 : 0.7), q.i * 3.7, 5));   // cloth held out still breathes
      k = 2 * Math.PI * (q.vn ? 1.1 : 0.45 + q.A / 32);
      q.v += (k * k * (T - q.a) - (T > q.a ? 0.9 : 1.8) * k * q.v) * dt; q.a += q.v * dt;
      if (!G && Math.abs(q.a) < 0.03 && Math.abs(q.v) < 0.05) q.a = q.v = 0;
      if (!two || (Math.abs(q.a - q.o) < 0.05 && (q.a || !q.o))) continue;   // the last write before rest clears it
      if (!(q.o = q.a)) { q.el.removeAttribute('transform'); continue; }
      // a shear that holds the pegged top edge (c0 c1, slope m) still
      r = q.a / 57.3; k = Math.tan(r); e = Math.cos(r) - 1 - 0.002 * Math.abs(q.a); b = q.m * c[0] - c[1];
      q.el.setAttribute('transform', 'matrix(' + [1 - k * q.m, -e * q.m, k, 1 + e, k * b, e * b].map(function (n) { return n.toFixed(4); }).join(' ') + ')');
    }
  }
  // a tap on pigeon 3 (it has open-wing art): it crouches, hops up with its wings open, lands on the same spot
  function startle() {
    var Q = function (c) { return stage.querySelectorAll('.scene-d .lv-pg' + c); }, g = Q(3)[0], A = g && g.getAnimations()[0], p = A ? A.effect.getComputedTiming().progress : 0.4;
    if (phone || still.matches || !g || g.busy > t || g.parentNode.style.visibility || (p - 0.37) * (p - 0.43) < 0 || (p - 0.79) * (p - 0.845) < 0) return;   // not in its own flights
    g.busy = t + 1;
    function an(el, k, add) { el.animate(k.split(',').map(function (s) { return { transform: s }; }), { duration: 700, composite: add ? 'add' : 'replace' }); }
    an(g, 'none,translateY(.6px) scaleX(1.04) scaleY(.9),translateY(-4px),translateY(-3px),scaleX(1.03) scaleY(.95),none', 1);
    an(Q('3w')[0], 'scaleY(0),scaleY(0),none,scaleY(.3),none,scaleY(0)');
    an(Q('3f')[0], 'none,none,scaleY(0),scaleY(0),none,none');   // its feet and contact leave the ledge
    an(Q('3f')[1], 'none,none,scaleY(0),scaleY(0),scaleY(0),none');   // the folded wing, while the open ones show
  }
  // a tap within about 24 px of pigeon 3 startles it (tested in the one stage pointerdown listener below)
  function pigeonHit(e) {
    var g = stage.querySelector('.scene-d .lv-pg3'), r = g && g.getBoundingClientRect(), x = r && e.clientX - r.left - r.width / 2, y = r && e.clientY - r.top - r.height / 2;
    return r && x * x + y * y < 600 && !e.target.closest('a');
  }
  (window.__sky = window.__sky || {}).startle = startle;
  // 12/8: a pigeon's next peck or look comes 9-19 s after its last, drawn afresh each time (pigeon 3's clear of its flights)
  // 12/8 polish: its hops, shuffles and turns (lvPgN, and pigeon 3's wing layers with them) also take a new length each
  // time round, 0.8-1.25 of their own; the next length is drawn a loop ahead, so pigeon 3's peck can be kept off its flights
  function pgLen(g, A) { if (!g.pgD) { g.pgD = A.effect.getComputedTiming().duration; g.pgN = pgLen(g); } return g.pgD * (0.8 + 0.45 * Math.random()); }
  stage.addEventListener('animationiteration', function (e) {
    var n = e.animationName, g = e.target, D;
    if (/^lvPg\d+$/.test(n)) {
      var L = g.getAnimations({ subtree: true }).filter(function (x) { return x.animationName === n || x.animationName === n + 'f' || x.animationName === n + 'w'; });
      if (!L.length || e.timeStamp - g.pgT < 200) return;   // the reset below fires this event a second time: skip it
      g.pgT = e.timeStamp;
      pgLen(g, L[0]); D = g.pgN; g.pgN = pgLen(g);
      L.forEach(function (x) { x.effect.updateTiming({ delay: 0, duration: D }); x.currentTime = 0; });
      return;
    }
    var a = /^lvPg\d+b$/.test(n) && g.getAnimations()[0], P = n === 'lvPg3b' && g.parentNode, F = P && P.getAnimations()[0], k = 9, d, p, T, r;
    if (!a) return;
    do {
      d = (n === 'lvPg4b' ? 2 : 1) * (9 + 10 * Math.random()); p = 0;
      if (F) { pgLen(P, F); T = F.effect.getComputedTiming(); r = (1 - T.progress) * T.duration; p = 565 * d < r ? T.progress + 565 * d / T.duration : ((565 * d - r) / P.pgN) % 1; }   // where the outer loop is at the peck
    } while (k-- && ((p - 0.36) * (p - 0.44) < 0 || (p - 0.78) * (p - 0.85) < 0));
    a.effect.updateTiming({ delay: 0, duration: d * 1e3 }); a.currentTime = 0;
  });
  /* props: end */
  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    step(dt); flyKites(dt); flyBirds(dt);
    draw(); farKites(dt); drawBirds(); drawStrings();
    props(dt);
    for (var i = 0; i < hooks.length; i++) { try { hooks[i](dt, t, gustAt); } catch (e) { hooks.splice(i--, 1); } }
    if (on && seen && !still.matches) raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && on && seen && !still.matches) { liveOn(true); last = 0; raf = requestAnimationFrame(frame); } }
  function calm() {   // liveOn(false) and measure() both run propsReset()
    liveOn(false); measure(); for (var i = 0; i < 260; i++) step(1 / 30); draw(); if (!phone && KSTR && getComputedStyle(KSTR).visibility === 'hidden') { restStrings(); drawStrings(); } }   // reduced motion: one settled, still frame
  // 12/7 refine: calm() reruns on any resize (a phone's URL bar), so it starts from one seed: the same still frame
  var calm0 = calm;
  calm = function () { var R = Math.random, a = 20261207; Math.random = function () { a = a * 16807 % 2147483647; return a / 2147483647; }; parts.length = 0; t = 0; nextGust = 1.5; ptr.k = ptr.tk = 0; try { calm0(); } finally { Math.random = R; } };

  // ---- the pointer: mouse hovers bend the wind; a tap sends one gust round the spot ----
  function at(e) { var r = stage.getBoundingClientRect(); ptr.tx = e.clientX - r.left; ptr.ty = e.clientY - r.top; }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    at(e); if (ptr.k < 0.01) { ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.vx = ptr.vy = 0; }
    ptr.tk = 1; ptr.still = 0;
  }, { passive: true });
  window.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch') return; at(e); ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.vx = ptr.vy = 0; ptr.gust = 0.9; ptr.still = 0; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { ptr.tk = 0; });
  // 12/7 refine: a press on a kite sends a kink up its line (the link is not delayed); a tap on pigeon 3 startles it; a tap on the reel tugs its kite
  stage.addEventListener('pointerdown', function (e) {
    if (!raf) return;
    var k = e.target.closest && e.target.closest('.kite'), i = KD.map(function (q) { return q.el; }).indexOf(k);
    if (i >= 0) { if (e.pointerType !== 'touch') pull(KD[i], 0.7, 0); return; }   // a tap navigates before a kink could show
    if (pigeonHit(e)) { startle(); return; }
    var R = DATA && DATA[sc()].reel, r = stage.getBoundingClientRect(), xs = SX(e.clientX - r.left), ys = SY(e.clientY - r.top);
    if (R && !KUP && xs > R[0] && xs < R[2] && ys > R[1] && ys < R[3]) {
      // a 7 px dart you can see; on the phone 3 px, since papers flies right under the slab (a 6 px dart put its tip 9 px over it)
      var k = phone ? 1 : 2, Lk = lines[k]; tug(k, phone ? 1 : 2.33);
      RL.el = stage.querySelector((phone ? '.scene-p' : '.scene-d') + ' [data-reel]'); RL.k = k;
      // it tips toward its line about the foot on that side, and the other foot lifts: up-right (desktop), about the far
      // (right) flange's foot; up-left (phone), about the near (left) one's
      if (RL.el && R.length > 7 && Lk && !KD[k].hov && !RL.a) { var ur = Lk[0] >= Lk[4]; RL.f = ur ? 2 : 0; RL.v = ur ? 147 : -147; }   // 3 deg (147 / 18e)
    }
  }, { passive: true });
  (window.__sky = window.__sky || {}).tug = function (i, s) { tug(i, s == null ? 1 : s); };
  window.__sky.gust = function () { gusts.push({ x: box.x0 - 300 * s, w: 420 * s, a: 0.85, v: 120 * s, age: 1.5 }); };
  window.addEventListener('blur', function () { ptr.tk = 0; });

  document.addEventListener('visibilitychange', function () { on = !document.hidden; go(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; go(); }).observe(stage);
  var rt = 0;
  // 12/7 fix: a resize to the same size (a phone's URL bar, a screenshot) changes nothing; a small change in height at the
  // same scale moves things without a reset; any other change measures afresh (which ends gusts, kinks and darts)
  function resized() {
    var r = stage.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2), M = MS, sw = M && Math.abs(r.width - M[0]) < 0.5 && d === M[2];
    if (sw && Math.abs(r.height - M[1]) < 0.5) return;
    if (sw && !still.matches && !M[6] && !M[5] && Math.abs(r.height - M[1]) < 160) { measure(1); if (Math.abs(s - M[3]) < 1e-4 && c === M[4] && !phone && !KUP) return; }
    measure(); if (still.matches) calm();
  }
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(resized, 120); });
  if (still.addEventListener) still.addEventListener('change', function () { still.matches ? calm() : go(); });

  // shared loop for other scene motion: fn(dt, t, gustAt) each frame; returns a function that unhooks it
  window.kiteWind = { on: function (fn) { hooks.push(fn); return function () { var i = hooks.indexOf(fn); if (i >= 0) hooks.splice(i, 1); }; }, gustAt: function (x) { return gustAt(x); } };

  measure();
  if (still.matches) calm(); else go();
})();
