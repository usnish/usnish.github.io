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
    var q = { el: k, ph: i * 1.9 + 0.3, tp: i * 2.3, rate: 0.9 + 0.07 * ((i * 3) % 5), G: 1, damp: 1, lift: 0, hov: 0, mx: 0, my: 0,
      d: [cssNum(k, '--x'), cssNum(k, '--y'), cssNum(k, '--k') || 1], p: [cssNum(k, '--px'), cssNum(k, '--py'), cssNum(k, '--pk') || 0.6] };
    function on() { q.hov = 1; } function off() { q.hov = 0; }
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
  function measure() {
    var r = stage.getBoundingClientRect();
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
    KD.forEach(function (q) { q.at = null; if (KUP) { var cs = getComputedStyle(q.el), l = parseFloat(cs.left), tp = parseFloat(cs.top); if (isFinite(l) && isFinite(tp)) q.at = [l, tp]; } q.h = q.el.offsetHeight || 0; });
    standDown();
    var want = phone ? 40 : Math.round(Math.min(150, Math.max(70, (box.x1 - box.x0) * (box.y1 - box.y0) / 3400)));
    while (parts.length < want) parts.push(spawn(true));
    parts.length = want;
    gusts.length = 0;
    flocks.length = 0; nextFlock = 0.5;
  }

  function spawn(anywhere) {
    var b = box, r = Math.random(), L = r < LAYERS[0].n ? 0 : r < LAYERS[0].n + LAYERS[1].n ? 1 : 2;
    var x = anywhere ? lerp(b.x0, b.x1, Math.random()) : b.x0 - Math.random() * 40 * s, y = lerp(b.y0, b.y1, Math.random());
    return { x: x, y: y, tr: [], tk: 0, age: 0, life: 4 + Math.random() * 7, L: L, sp: LAYERS[L].sp * (0.85 + Math.random() * 0.3),
      w: LAYERS[L].w * (0.8 + Math.random() * 0.5), a: LAYERS[L].a * (0.55 + Math.random() * 0.45), T: LAYERS[L].T * (0.8 + Math.random() * 0.4) };
  }

  // ---- gusts: fronts rolling across the sky, left to right, a little faster than the air ----
  var gusts = [], nextGust = 1.5;
  function gustAt(xp) {   // 1 = the plain breeze; a front adds up to ~0.8 where it passes
    var g = 0.82 + 0.18 * noise(t * 0.09, 1.3, 7.7);
    for (var i = 0; i < gusts.length; i++) { var q = gusts[i], d = (xp - q.x) / q.w; g += q.a * Math.exp(-d * d) * sm(q.age / 1.5); }
    return g;
  }
  function stepGusts(dt) {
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
        ctx.beginPath(); ctx.moveTo(tr[i0 * 3], tr[i0 * 3 + 1]);
        for (var j = i0 + 1; j <= i1; j++) ctx.lineTo(tr[j * 3], tr[j * 3 + 1]);
        ctx.strokeStyle = 'rgba(' + COL + ',' + (a0 * (0.3 + 0.35 * k)).toFixed(3) + ')';
        ctx.lineWidth = p.w * Math.max(s, 0.75) * (0.5 + 0.3 * k) * (0.55 + 0.45 * env);
        ctx.stroke();
      }
    }
  }

  // ================= 12/2: the live layers =================
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sc() { return phone ? 'p' : 'd'; }
  // each kite's bridle in stage px: the kite element's left/top is its bridle, by construction (see site.css)
  function bridle(q) { var v = phone ? q.p : q.d; return q.at ? [q.at[0], q.at[1], v[2]] : [PX(v[0]), PY(v[1]), v[2]]; }   // 12/7: lifted, where the CSS put it
  // the rise on load (a CSS animation): how far below and how faded each kite still is, so its string follows
  function riseOf(q) {
    if (t > 2.5 || !q.el.getAnimations) return [0, 1];
    var an = q.el.getAnimations().filter(function (a) { return a.animationName === 'rise'; })[0];
    if (!an || an.playState === 'finished') return [0, 1];
    var tm = an.effect.getComputedTiming(), p = tm.progress == null ? (tm.localTime < tm.delay ? 0 : 1) : tm.progress;
    var e = 1 - Math.pow(1 - p, 3); return [20 * (1 - e), e];
  }
  var lines = [];   // the strings to draw this frame: [x0, y0, cx, cy, x1, y1, alpha]
  function flyKites(dt) {
    var ties = DATA ? DATA[sc()].ties : null; lines.length = 0;
    for (var i = 0; i < KD.length; i++) {
      var q = KD[i], b = bridle(q), kk = b[2] / 0.95, A = (phone ? 9 : 11) * kk, u = s;
      var g = gustAt(b[0]); q.G = lerp(q.G, g, 1 - Math.exp(-dt * 1.4)); var G1 = q.G - 1;
      q.damp = lerp(q.damp, q.hov ? 0.22 : 1, 1 - Math.exp(-dt * 6)); q.lift = lerp(q.lift, q.hov ? -6 : 0, 1 - Math.exp(-dt * 14));
      q.ph += dt * 2 * Math.PI / 6.5 * q.rate * (0.75 + 0.4 * q.G);   // the hunt quickens in a gust
      q.tp += dt * 2 * Math.PI * (1.1 + 1.3 * q.G);                   // and so does the tail
      // a figure-eight hunt with a slow wander
      var hx = A * Math.sin(q.ph) + 0.5 * A * noise(t * 0.22, i * 3.1, 0.5), hy = 0.45 * A * Math.sin(2 * q.ph + 0.6) + 0.35 * A * noise(t * 0.22, i * 3.1 + 40, 0.5);
      var mx = hx * u * q.damp, my = hy * u * q.damp;
      // a gust: the kite climbs, swinging round its tie on a taut string (at most ~24 scene units), and leans back
      if (ties) {
        var T = tieOf(ties, i), tx = PX(T[0]), ty = PY(T[1]), vx0 = b[0] - tx, vy0 = b[1] - ty, Ls = Math.sqrt(vx0 * vx0 + vy0 * vy0) || 1;
        var da = -clamp(G1 * 0.05, -0.012, 0.05) * (vx0 >= 0 ? 1 : -1); da = clamp(da, -24 * u / Ls, 24 * u / Ls) * (0.4 + 0.6 * q.damp);
        mx += vx0 * Math.cos(da) - vy0 * Math.sin(da) - vx0; my += vx0 * Math.sin(da) + vy0 * Math.cos(da) - vy0;
      }
      my += q.lift;
      flow(b[0], b[1], 1);
      var air = clamp((Math.atan2(vy, vx) * 57.3 + 6) * 0.6, -5, 5);
      var bank = (6 * Math.cos(q.ph) + 2 * noise(t * 0.5, i * 7.7, 3)) * q.damp, rot = clamp(air + bank + G1 * 10 * q.damp, -8, 10);
      var tf = -0.8 * bank + (7 + 5 * clamp(G1, 0, 1)) * Math.sin(q.tp), tk = (4 + 3 * clamp(G1, 0, 1)) * Math.sin(q.tp + 1.3);
      q.mx = mx; q.my = my; var st = q.el.style;
      st.setProperty('--mx', mx.toFixed(1) + 'px'); st.setProperty('--my', my.toFixed(1) + 'px'); st.setProperty('--lean', rot.toFixed(2) + 'deg');
      st.setProperty('--tf', tf.toFixed(1) + 'deg'); st.setProperty('--tk', tk.toFixed(1) + 'deg');
      if (ties) {   // the string, from the moving bridle to its tie: slack in a lull, near straight in a gust
        var r = riseOf(q), x0 = b[0] + mx, y0 = b[1] + my + r[0], sg = T[2] * u * clamp(1.5 - 0.65 * q.G, 0.45, 1.25);
        if (KUP) { var C = bowed(x0, y0, tx, ty, clamp(1.5 - 0.65 * q.G, 0.45, 1.25), i); lines.push([x0, y0, C[0] + noise(t * 0.4, i, 11) * 2 * u, C[1], tx, ty, r[1]]); }
        else lines.push([x0, y0, (x0 + tx) / 2 + sg * 0.35 + noise(t * 0.4, i, 11) * 2 * u, (y0 + ty) / 2 + sg, tx, ty, r[1]]);
      }
    }
  }
  // 12/7: in a tall window the link kites fly where far kites were drawn; those far kites (kite and thread) stand down
  var FK = [].slice.call(stage.querySelectorAll('.scene-d [data-fk]')).map(function (g) { var v = g.getAttribute('data-fk').split(' ').map(Number); return { g: g, x: v[0], y: v[1], z: v[2] }; });
  function crowded(xs, ys, z) {
    if (!KUP) return false;
    var cx = PX(xs), cy = PY(ys);
    var rr = (z * 2.2 + 6) * s + 22, ties = DATA ? DATA.d.ties : null;
    for (var i = 0; i < KD.length; i++) {
      var b = bridle(KD[i]), h = KD[i].h || 188 * b[2] * s, dx = cx - b[0], dy = cy - (b[1] + 0.08 * h), r = 0.6 * h + (z * 2.2 + 14) * s + 12;
      if (dx * dx + dy * dy < r * r) return true;
      if (ties) {   // and clear of its string, by the kite's own size and some sway
        var T = tieOf(ties, i), tx = PX(T[0]), ty = PY(T[1]), C = bowed(b[0], b[1], tx, ty, 0.85, i);
        for (var k = 0; k <= 24; k++) { var u = k / 24, w = 1 - u, px = w * w * b[0] + 2 * w * u * C[0] + u * u * tx, py = w * w * b[1] + 2 * w * u * C[1] + u * u * ty; if ((px - cx) * (px - cx) + (py - cy) * (py - cy) < rr * rr) return true; }
      }
    }
    return false;
  }
  var FL = [].slice.call(stage.querySelectorAll('.scene-d [data-fl]')).map(function (g) { var v = g.getAttribute('data-fl').split(' ').map(Number), pts = []; for (var i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]); return { g: g, pts: pts }; });
  function standDown() {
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
  var BOWK = [0, 0.3, 1, 0.5, 0.4];   // projects, papers (close by code's corner), code, photos (beside linkedin), linkedin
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
    for (var i = 0; i < lines.length; i++) { var L = lines[i]; if (L[6] < 0.02) continue; ctx.globalAlpha = L[6]; ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.quadraticCurveTo(L[2], L[3], L[4], L[5]); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }

  // the far kites: each sways and bobs on its thread; the thread runs from the kite to the kink the scene keeps
  var FS = [];
  function farKites(dt) {
    var F = DATA ? DATA[sc()].far : [], col = DATA ? DATA.col : [];
    for (var j = 0; j < F.length; j++) {
      var f = F[j], q = FS[j] || (FS[j] = { ph: j * 2.1, tp: j * 1.3, G: 1 });
      var x = f[0], y = f[1], z = f[2], ci = f[3], T = f[5], cx = PX(x), cy = PY(y);
      if (cy < -40 || cy > H + 40 || crowded(x, y, z) || (KUP && KID && x === KID.kite[0] && y === KID.kite[1])) continue;
      q.G = lerp(q.G, gustAt(cx), 1 - Math.exp(-dt * 1.2)); var G1 = q.G - 1;
      q.ph += dt * 2 * Math.PI / (4.2 + (j % 3) * 0.9) * (0.8 + 0.35 * q.G); q.tp += dt * 2 * Math.PI * (1.4 + 1.2 * q.G);
      var dx = 3.6 * Math.sin(q.ph) + 3 * noise(t * 0.3, j * 2.7, 9), dy = 2 * Math.sin(2 * q.ph + 0.4) + 2 * noise(t * 0.3, j * 2.7 + 20, 9) - clamp(G1, -0.2, 0.8) * 6;
      var a = (f[4] + 10 * Math.sin(q.ph * 1.3 + j) + G1 * 6) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      var kx = x + dx, ky = y + dy;
      var R = function (px, py) { return [PX(kx + px * ca - py * sa), PY(ky + px * sa + py * ca)]; };
      var ft = 14 * Math.sin(q.tp) * Math.PI / 180, ct = Math.cos(ft), stt = Math.sin(ft);
      var TL = function (px, py) { var ry = py - z * 0.9; return R(px * ct - ry * stt, z * 0.9 + px * stt + ry * ct); };   // the tail turns about its top
      var kite = [R(0, -z), R(z * 0.95, -0.05 * z), R(0, z), R(-z * 0.95, -0.05 * z)], tail = [TL(0, z * 0.9), TL(-z * 0.35, z * 1.4), TL(z * 0.35, z * 1.4)];
      poly(kite, 0.4 * s, 0.3 * s); ctx.fillStyle = col[ci]; ctx.fill();
      poly(tail, 0.3 * s, 0.2 * s); ctx.fillStyle = col[(ci + 2) % col.length]; ctx.fill();
      ctx.lineWidth = s; ctx.strokeStyle = '#6f7fa0'; poly(kite, 0, 0); ctx.stroke(); poly(tail, 0, 0); ctx.stroke();
      var A0 = R(0, z * 0.1); ctx.strokeStyle = '#8494b0'; ctx.beginPath(); ctx.moveTo(A0[0], A0[1]); ctx.lineTo(PX(x - T * 0.25), PY(y + T * 0.6)); ctx.stroke();
    }
  }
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
  function zones() {   // each kite as a circle in stage px, padded
    return KD.map(function (q) { var b = bridle(q), h = q.at && q.h ? q.h : 188 * b[2] * s; return [b[0] + q.mx, b[1] + 0.08 * h, 0.6 * h + 22]; });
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
    if (!v) KD.forEach(function (q) { ['--mx', '--my', '--lean', '--tf', '--tk'].forEach(function (p) { q.el.style.removeProperty(p); }); });
  }
  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    step(dt); flyKites(dt); flyBirds(dt);
    draw(); farKites(dt); drawBirds(); drawStrings();
    for (var i = 0; i < hooks.length; i++) { try { hooks[i](dt, t, gustAt); } catch (e) { hooks.splice(i--, 1); } }
    if (on && seen && !still.matches) raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && on && seen && !still.matches) { liveOn(true); last = 0; raf = requestAnimationFrame(frame); } }
  function calm() { liveOn(false); measure(); for (var i = 0; i < 260; i++) step(1 / 30); draw(); if (!phone && KSTR && getComputedStyle(KSTR).visibility === 'hidden') { restStrings(); drawStrings(); } }   // reduced motion: one settled, still frame

  // ---- the pointer: mouse hovers bend the wind; a tap sends one gust round the spot ----
  function at(e) { var r = stage.getBoundingClientRect(); ptr.tx = e.clientX - r.left; ptr.ty = e.clientY - r.top; }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    at(e); if (ptr.k < 0.01) { ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.vx = ptr.vy = 0; }
    ptr.tk = 1; ptr.still = 0;
  }, { passive: true });
  window.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch') return; at(e); ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.vx = ptr.vy = 0; ptr.gust = 0.9; ptr.still = 0; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { ptr.tk = 0; });
  window.addEventListener('blur', function () { ptr.tk = 0; });

  document.addEventListener('visibilitychange', function () { on = !document.hidden; go(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; go(); }).observe(stage);
  var rt = 0;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { measure(); if (still.matches) calm(); }, 120); });
  if (still.addEventListener) still.addEventListener('change', function () { still.matches ? calm() : go(); });

  // shared loop for other scene motion: fn(dt, t, gustAt) each frame; returns a function that unhooks it
  window.kiteWind = { on: function (fn) { hooks.push(fn); return function () { var i = hooks.indexOf(fn); if (i >= 0) hooks.splice(i, 1); }; }, gustAt: function (x) { return gustAt(x); } };

  measure();
  if (still.matches) calm(); else go();
})();
