/* =========================================================
   Mangiadischi Pub Varese — intro loader (homepages only)
   html.intro-on is set by the inline head script on the first
   homepage visit of the session. This file fills the progress line
   from real signals (fonts, logo, hero video), then plays the reveal
   (html.intro-play) and cleans up. CSS: "INTRO LOADER" in motion.css.
   ========================================================= */
(function () {
  'use strict';
  var root = document.documentElement;
  var intro = document.querySelector('.intro');
  if (!root.classList.contains('intro-on') || !intro) {
    if (intro) intro.remove();
    return;
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!(window.CSS && CSS.registerProperty)) root.classList.add('intro-nohole');

  var line = intro.querySelector('.intro-meta');
  var pct = intro.querySelector('.intro-pct');
  var MIN_MS = reduce ? 300 : 1100;   // never just flash
  var MAX_MS = 4500;                  // never hold a slow phone hostage
  var start = performance.now();

  /* ---- readiness signals ---- */
  var total = 0, done = 0;
  function track(p) {
    total++;
    p.then(function () { done++; }, function () { done++; });
  }
  function onceEvent(el, names) {
    return new Promise(function (res) {
      names.forEach(function (n) { el.addEventListener(n, res, { once: true }); });
    });
  }
  if (document.fonts && document.fonts.ready) track(document.fonts.ready);
  var mark = document.querySelector('.hero-wordmark');
  if (mark) track(mark.complete ? Promise.resolve() : onceEvent(mark, ['load', 'error']));
  var disc = intro.querySelector('img');
  if (disc) track(disc.complete ? Promise.resolve() : onceEvent(disc, ['load', 'error']));
  var video = document.querySelector('.hero-video');
  if (video && !reduce && getComputedStyle(video).display !== 'none') {
    track(video.readyState >= 3 ? Promise.resolve() : onceEvent(video, ['canplay', 'canplaythrough', 'error']));
  }
  track(document.readyState === 'complete' ? Promise.resolve() : onceEvent(window, ['load']));

  /* ---- progress: eases toward the real ratio, time-capped ---- */
  var shown = 0;
  function frame(now) {
    var t = now - start;
    var real = total ? done / total : 1;
    // time floor keeps it moving even while waiting on the network
    var floor = Math.min(0.9, t / (MAX_MS * 1.1));
    var target = Math.max(real, floor);
    // never reach 100% before MIN_MS
    if (t < MIN_MS) target = Math.min(target, 0.35 + 0.6 * (t / MIN_MS));
    shown += (target - shown) * 0.12;
    if (target >= 1 && shown > 0.995) shown = 1;
    if (line) line.style.setProperty('--p', shown.toFixed(4));
    if (pct) pct.textContent = String(Math.round(shown * 100)).padStart(3, '0');

    if ((shown === 1 && t >= MIN_MS) || t >= MAX_MS) {
      if (line) line.style.setProperty('--p', '1');
      if (pct) pct.textContent = '100';
      setTimeout(play, 140);
      return;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function play() {
    if (video && video.paused) { try { video.play().catch(function () {}); } catch (e) {} }
    root.classList.add('intro-play');
    try { sessionStorage.setItem('mangiadischi.intro', '1'); } catch (e) {}
    setTimeout(finish, reduce ? 400 : 1950);
  }
  function finish() {
    root.classList.remove('intro-on', 'intro-play', 'intro-nohole');
    intro.remove();
  }
})();
