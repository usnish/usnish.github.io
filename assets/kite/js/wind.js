/* Wind over the rooftops (round 8). A few soft, tapered streaks ride a curl-noise flow field: a steady breeze
   from the left with slow gusts, eddies that drift and change, and the pointer as an obstacle the air bends
   around (potential flow past a cylinder, eased in and out). Only in the open sky past the wall's corner, under
   the board, bio and kites. Pauses when the tab is hidden or the scene is off screen; with reduced motion it
   draws one still frame. No layout: the canvas is absolutely placed in .stage and ignores the pointer. */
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
  // the pointer as an obstacle: (x, y) follows the target through a critically damped spring; k is its strength,
  // R grows a little with pointer speed and everything relaxes after 2 s of stillness or when the pointer leaves
  var ptr = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, k: 0, tk: 0, still: 0, sp: 0 };
  var board = stage.querySelector('.board'), kites = [].slice.call(stage.querySelectorAll('.kite')), lean = kites.map(function () { return 0; });
  // the top of the roofs, as [scene x from, scene y] steps; streaks fade out over the last 40 scene units above them
  var SKY_D = [[0, 400], [900, 480], [952, 360], [1130, 410], [1470, 285], [1740, 430]], SKY_P = [[0, 690], [176, 615], [250, 660]];
  function roof(xs) { var L = phone ? SKY_P : SKY_D, y = L[0][1]; for (var i = 0; i < L.length; i++) if (xs >= L[i][0]) y = L[i][1]; return y; }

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

  // ---- where the open sky is, in page pixels ----
  var kpos = [];   // each kite's bridle point in stage pixels, read once per resize (no layout reads per frame)
  function measure() {
    var r = stage.getBoundingClientRect();
    kpos = kites.map(function (k) { var q = k.getBoundingClientRect(); return [q.left - r.left + q.width / 2, q.top - r.top + q.height * 0.43]; });
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    phone = W < 760;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (phone) { // the sky window under the wall's jutting slab (scene units of 390 wide)
      var u = W / 390;
      s = u; c = 0; box = { x0: 30 * u, x1: W, y0: 486 * u, y1: 700 * u };
    } else {     // past the wall's corner, above the far roofs (scene units of 1440x900, bottom-anchored)
      s = board ? board.getBoundingClientRect().width / 480 : Math.min(W / 1440, H / 900);   // the scene scale the CSS chose (zoom included)
      c = parseFloat(getComputedStyle(stage).getPropertyValue('--c')) || 720;
      var X = function (x) { return W / 2 + (x - c) * s; }, Y = function (y) { return H - (900 - y) * s; };
      box = { x0: Math.max(0, X(784)), x1: W, y0: Math.max(0, Y(-2200)), y1: Y(500) };
    }
    var want = phone ? 11 : Math.round(Math.min(34, Math.max(16, (box.x1 - box.x0) * (box.y1 - box.y0) / 15000)));
    while (parts.length < want) parts.push(spawn(true));
    parts.length = want;
  }

  function spawn(anywhere) {
    var b = box, x = anywhere ? lerp(b.x0, b.x1, Math.random()) : b.x0 + Math.random() * 30 * s - 30 * s, y = lerp(b.y0, b.y1, Math.random());
    return { x: x, y: y, tr: [], age: 0, life: 4 + Math.random() * 6, sp: 0.75 + Math.random() * 0.5, w: 1.1 + Math.random() * 1.1, n: 22 + Math.floor(Math.random() * 26) };
  }

  // ---- the air: breeze + curl of slowly moving noise + gusts, bent around the pointer ----
  var vx = 0, vy = 0;
  function flow(x, y, sp) {
    var sc = 0.0042 / Math.max(s, 0.5), e = 0.5, z = t * 0.07;
    var nx = x * sc, ny = y * sc;
    var dx = (noise(nx + e, ny, z) - noise(nx - e, ny, z)), dy = (noise(nx, ny + e, z) - noise(nx, ny - e, z));
    var gust = 0.7 + 0.55 * (noise(t * 0.12, 3.7, 9.1) + 0.5) + 0.25 * noise(nx * 0.3, ny * 0.3 + t * 0.05, 4.2);
    var base = 58 * s * gust * sp;
    vx = base + dy * 70 * s;            // curl: (dN/dy, -dN/dx)
    vy = -dx * 52 * s - 4 * s;          // a slight lift
    if (ptr.k > 0.01) {                 // potential flow round a cylinder of radius R at the pointer
      var R = (phone ? 46 : 60 + Math.min(60, ptr.sp * 0.06)) * Math.max(s, 0.7), rx = x - ptr.x, ry = y - ptr.y, d2 = rx * rx + ry * ry, R2 = R * R;
      if (d2 < R2 * 9) {
        var d = Math.sqrt(d2) || 1, c = rx / d, sn = ry / d, ang = Math.atan2(vy, vx), U = Math.sqrt(vx * vx + vy * vy);
        var cr = Math.cos(ang), srr = Math.sin(ang);
        var a = c * cr + sn * srr, b = sn * cr - c * srr;     // pointer frame aligned with the local wind
        var q = R2 / Math.max(d2, R2 * 0.6);
        var vr = U * (1 - q) * a, vt = -U * (1 + q) * b;       // radial and tangential speeds
        if (d < R) vr = Math.max(vr, U * 0.6 * (1 - d / R));   // inside the cylinder: always out
        var fx = vr * c - vt * sn, fy = vr * sn + vt * c;     // back to page axes
        var m = ptr.k * Math.min(1, Math.max(0, (3 - d / R) / 2)); m = m * m * (3 - 2 * m);
        vx = lerp(vx, fx, m); vy = lerp(vy, fy, m);
      }
    }
  }

  function step(dt) {
    t += dt;
    var w0 = 16;   // critically damped spring, about 250 ms behind the pointer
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
      // the trail keeps a point every 5 page px, so a streak is 100-250 px long whatever the frame rate
      var L = p.tr.length, gap = 5 * Math.max(s, 0.7);
      if (!L || Math.abs(p.x - p.tr[L - 2]) + Math.abs(p.y - p.tr[L - 1]) >= gap) { p.tr.push(p.x, p.y); if (p.tr.length > p.n * 2) p.tr.splice(0, 2); }
      if (p.age > p.life || p.x > box.x1 + 40 || p.y < box.y0 - 40 || p.y > box.y1 + 20) parts[i] = spawn(Math.random() < 0.6);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], tr = p.tr, n = tr.length / 2;
      if (n < 3) continue;
      var life = Math.min(1, p.age / 1.1, (p.life - p.age) / 1.4);
      var ys = phone ? p.y / s : 900 - (H - p.y) / s, xs = phone ? p.x / s : c + (p.x - W / 2) / s;   // back to scene units
      var edge = Math.min(1, (p.x - box.x0) / (60 * s), (roof(xs) - ys) / 40);   // fade at the wall's corner and above the roofs
      var a0 = 0.62 * Math.max(0, life) * Math.max(0, edge);
      if (a0 < 0.01) continue;
      // four chunks from tail to head, each wider and more opaque: a tapered streak
      for (var k = 0; k < 4; k++) {
        var i0 = Math.floor(k * (n - 1) / 4), i1 = Math.floor((k + 1) * (n - 1) / 4);
        if (i1 <= i0) continue;
        ctx.beginPath(); ctx.moveTo(tr[i0 * 2], tr[i0 * 2 + 1]);
        for (var j = i0 + 1; j <= i1; j++) ctx.lineTo(tr[j * 2], tr[j * 2 + 1]);
        if (k === 3) ctx.lineTo(p.x, p.y);
        ctx.strokeStyle = 'rgba(250,245,232,' + (a0 * (0.2 + 0.27 * k)).toFixed(3) + ')';
        ctx.lineWidth = p.w * Math.max(s, 0.75) * (0.45 + 0.22 * k);
        ctx.stroke();
      }
    }
  }

  // the kites lean a few degrees with the air at their bridles (link targets move a hair at most)
  function leanKites(dt) {
    for (var i = 0; i < kites.length; i++) {
      flow(kpos[i][0], kpos[i][1], 1);
      var a = Math.atan2(vy, vx) * 57.3 + 4;   // the breeze itself rises about 4 deg; lean only with the change
      a = Math.max(-5, Math.min(5, a * 0.6));
      lean[i] = lerp(lean[i], a, 1 - Math.exp(-dt * 3));
      kites[i].style.setProperty('--lean', lean[i].toFixed(2) + 'deg');
    }
  }
  var lk = 0;
  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    step(dt); draw();
    if ((lk += dt) > 1 / 30) { leanKites(lk); lk = 0; }
    if (on && seen && !still.matches) raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && on && seen && !still.matches) { last = 0; raf = requestAnimationFrame(frame); } }
  function calm() { measure(); for (var i = 0; i < 260; i++) step(1 / 30); draw(); }   // reduced motion: one settled, still frame

  // ---- the pointer: mouse hovers bend the wind; a touch bends it while the finger is down ----
  function at(e) { var r = stage.getBoundingClientRect(); ptr.tx = e.clientX - r.left; ptr.ty = e.clientY - r.top; }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;   // a finger moving is a scroll: leave the wind alone
    at(e); if (ptr.k < 0.01) { ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.vx = ptr.vy = 0; }
    ptr.tk = 1; ptr.still = 0;
  }, { passive: true });
  // a tap sends one gust round the spot: strength up and back down over about 0.9 s
  window.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch') return; at(e); ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.vx = ptr.vy = 0; ptr.gust = 0.9; ptr.still = 0; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { ptr.tk = 0; });
  window.addEventListener('blur', function () { ptr.tk = 0; });

  document.addEventListener('visibilitychange', function () { on = !document.hidden; go(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; go(); }).observe(stage);
  var rt = 0;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { measure(); if (still.matches) calm(); }, 120); });
  if (still.addEventListener) still.addEventListener('change', function () { still.matches ? calm() : go(); });

  measure();
  if (still.matches) calm(); else go();
})();
