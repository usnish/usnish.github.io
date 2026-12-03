/* usnish.xyz type rules for running text (12/2, from the type audit): curly quotes and apostrophes, en dashes in
   number ranges, and non-breaking spaces inside units, bill numbers and "rung 1"-style labels. Characters only: no
   word changes. The build applies fix() to every page's static text; on the chart pages this script applies it again
   to text the charts write at run time (tooltips, lists, labels), so the data files and their keys stay as they are.
   Attributes, scripts, styles, code and form fields are never touched. */
(function (root) {
  'use strict';
  var L = 'A-Za-z0-9À-ɏ';
  var NB = ' ';
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // prose: not inside an svg (chart labels keep their measured widths). 12/2 (Ush's go): ISO dates in prose read
  // "November 12, 2026", the bylines' style; the date itself never changes.
  function fix(s, heading, prose) {
    if (prose) s = s.replace(/\b((?:19|20)\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g, function (m, y, mo, d) { return MONTHS[+mo - 1] + ' ' + (+d) + ', ' + y; });
    if (!/['"\-\s]/.test(s)) return s;
    s = s
      .replace(new RegExp('([' + L + '])\'([' + L + '])', 'g'), '$1’$2')          // don't, Prince George's
      .replace(/(^|[^A-Za-z0-9])'(\d\d)(?!\d)/g, '$1’$2')                           // '90s
      .replace(/(^|[\s(\[—–\/])'/g, '$1‘').replace(/'/g, '’')
      .replace(/(^|[\s(\[—–\/])"/g, '$1“').replace(/"/g, '”')
      .replace(/\b((?:19|20)\d\d)-((?:19|20)\d\d)\b/g, '$1–$2')                     // 2015-2019
      .replace(/(^|[^\d\-–.\/:])(\d{1,2})-(\d{1,2})(?![\d\-–])/g, '$1$2–$3') // aged 5-17 (not 06-24-050)
      .replace(/\b(\d+)-(year|month|week|day)\b/g, '$1-\u2060$2')                       // 1-year: a word joiner stops a break after the hyphen
      .replace(/(\d) (am|pm|a\.m\.|p\.m\.)(?![A-Za-z])/g, '$1' + NB + '$2')
      .replace(/(^|[\s(])(s\.|ss\.|§|H\.R\.|S\.|H\.B\.|S\.B\.|HB|SB|AB|HF|SF|LD|LB|Pub\. L\.) (\d)/g, '$1$2' + NB + '$3')
      .replace(/\b(rung|Rung|phase|Phase|stage|Stage|step|Step|Tier|tier) (\d)/g, '$1' + NB + '$2');
    if (heading) s = s.replace(/Medicare for All/g, 'Medicare' + NB + 'for' + NB + 'All');
    return s;
  }
  if (typeof module === 'object' && module.exports) { module.exports = { fix: fix }; return; }

  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE|KBD|SAMP)$/;
  var HEAD = /^(H1|H2|H3|H4)$/;
  function run(node) {
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null), t;
    while ((t = w.nextNode())) {
      var p = t.parentNode, skip = false, head = false, svg = false;
      for (var q = p; q && q !== node.parentNode; q = q.parentNode) { if (SKIP.test(q.nodeName)) { skip = true; break; } if (HEAD.test(q.nodeName)) head = true; if (q.namespaceURI === 'http://www.w3.org/2000/svg') svg = true; }
      if (skip) continue;
      var v = t.nodeValue, nv = fix(v, head, !svg);
      if (nv !== v) t.nodeValue = nv;
    }
  }
  var main = document.querySelector('main') || document.body, queued = false;
  run(main);
  if (!window.MutationObserver) return;
  new MutationObserver(function () {
    if (queued) return; queued = true;
    requestAnimationFrame(function () { queued = false; run(main); });
  }).observe(main, { childList: true, subtree: true, characterData: true });
})(this);
