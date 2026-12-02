/* Pronunciation on the name: CSS opens it on :hover and :focus-visible (works without JS).
   This adds tap to open, tap elsewhere to close, Escape to close, and #tip to open on load. */
(function () {
  'use strict';
  var wrap = document.querySelector('.name-wrap');
  var btn = document.querySelector('.name');
  if (!wrap || !btn) return;

  function open() { wrap.classList.add('open'); wrap.classList.remove('shut'); }
  function close() { wrap.classList.remove('open'); wrap.classList.add('shut'); }

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    wrap.classList.contains('open') ? close() : open();
  });
  document.addEventListener('click', function (e) {
    if (!wrap.contains(e.target) && wrap.classList.contains('open')) close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
  });
  // a fresh hover or focus clears an Escape
  btn.addEventListener('pointerenter', function () { wrap.classList.remove('shut'); });
  btn.addEventListener('focus', function () { wrap.classList.remove('shut'); });
  btn.addEventListener('blur', function () { if (!wrap.matches(':hover')) wrap.classList.remove('open'); });

  if (location.hash === '#tip') open();
})();
