/* usnish.xyz inner pages (12/7): [data-live] boxes get .live while on screen in a visible tab (shell.css pauses the rest); the 404 kite swings from a touch. */
(function () {
  'use strict';
  var els = [].slice.call(document.querySelectorAll('[data-live]'));
  if (!els.length || !('IntersectionObserver' in window)) return;
  var rm = matchMedia('(prefers-reduced-motion: reduce)'), seen = [];
  function set() { els.forEach(function (el, i) { el.classList.toggle('live', !!seen[i] && !document.hidden && !rm.matches); }); }
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { seen[els.indexOf(e.target)] = e.isIntersecting; }); set(); });
  els.forEach(function (el) { io.observe(el); });
  document.addEventListener('visibilitychange', set);
  if (rm.addEventListener) rm.addEventListener('change', set);
  // test hooks: a gust front now (each layer keeps its own delay, so it still crosses left to right); a flock now
  var sky = window.__sky = window.__sky || {}, jump = function (re, t) { if (document.getAnimations) document.getAnimations().forEach(function (a) { if (re.test(a.animationName)) a.currentTime = t; }); };
  sky.hdGust = function () { jump(/^(hGf?|hL|lk[GT])$/, 3350); };
  sky.hdFlock = function () { jump(/^fly2$/, 52300); };

  // a short pendulum (~1.1 s a swing), pushed away from the pointer
  var kite = document.querySelector('.lk:not(.lk-s)');
  if (!kite || !kite.animate) return;
  var ns = [].slice.call(document.querySelectorAll('.lk-n')), thr = kite.querySelector('.lk-t > span'), busy = 0;
  var K = [0, 1, -0.55, 0.3, -0.14, 0.05, 0], D = 3300, LAG = 350;
  // the swing at t ms: K over D with ease-in-out, cubic-bezier(.42, 0, .58, 1) (its y is u * u * (3 - 2u))
  function sw(t) {
    if (t <= 0 || t >= D) return 0;
    for (var lo = 0, hi = 1, u, i = 0; i < 20; i++) { u = (lo + hi) / 2; if (3 * u * (1 - u) * (1 - u) * .42 + 3 * u * u * (1 - u) * .58 + u * u * u < t / D) lo = u; else hi = u; }
    var p = u * u * (3 - 2 * u) * 6, j = Math.min(5, p | 0);
    return K[j] + (K[j + 1] - K[j]) * (p - j);
  }
  function nudge(e) {
    if (rm.matches || busy > e.timeStamp) return;
    busy = e.timeStamp + 2600;
    var r = kite.getBoundingClientRect(), a = e.clientX < r.left + r.width / 2 ? -6 : 6, f = [], t;   // from the left: it swings right
    ns.forEach(function (n) {
      n.animate(K.map(function (k) { return { rotate: (a * k).toFixed(2) + 'deg' }; }), { duration: D, easing: 'ease-in-out' });
    });
    // the cut thread is light: it trails the kite by 0.35 s, as in a gust. It turns about the knot by the kite's swing
    // 0.35 s ago less its swing now, so its top stays on the knot. A span, not the svg, so the compositor runs it
    if (!thr) return;
    for (t = 0; t <= D + LAG; t += 50) f.push({ rotate: (a * (sw(t - LAG) - sw(t))).toFixed(2) + 'deg' });
    thr.animate(f, D + LAG);
  }
  kite.addEventListener('pointerenter', nudge);
  kite.addEventListener('pointerdown', nudge);
})();
