/* =========================================================
   Mangiadischi Pub Varese — loader + page transitions
   CSS: "INTRO LOADER + PAGE TRANSITIONS" in motion.css.
   The inline head script on every page sets, before first paint:
     html.intro-on               first homepage visit of the session
     html.intro-on.intro-arrive  arrived through an in-site link
   This file:
     1. finishes the overlay that is up (progress, then the reveal)
     2. turns in-site link taps into the leave animation (the loader
        spreads from the tap, the logo pops up), then navigates.
   ========================================================= */
(function () {
  'use strict';
  var root = document.documentElement;
  var intro = document.querySelector('.md-loader');
  if (!intro) return;

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!(window.CSS && CSS.registerProperty)) root.classList.add('intro-nohole');

  var line = intro.querySelector('.intro-meta');
  var pct = intro.querySelector('.intro-pct');
  var video = document.querySelector('.hero-video');
  var finishTimer = 0;

  /* ---------- 1. overlay that is already up ---------- */
  if (root.classList.contains('intro-on')) runLoader(root.classList.contains('intro-arrive'));

  function runLoader(arrive) {
    var MIN_MS = reduce ? 200 : (arrive ? 220 : 1100);
    var MAX_MS = arrive ? 2500 : 4500;
    var start = performance.now();
    var total = 0, done = 0;
    function track(p) { total++; p.then(function () { done++; }, function () { done++; }); }
    function onceEvent(el, names) {
      return new Promise(function (res) {
        names.forEach(function (n) { el.addEventListener(n, res, { once: true }); });
      });
    }
    if (document.fonts && document.fonts.ready) track(document.fonts.ready);
    var mark = document.querySelector('.hero-wordmark');
    if (mark) track(mark.complete ? Promise.resolve() : onceEvent(mark, ['load', 'error']));
    if (video && !reduce && getComputedStyle(video).display !== 'none') {
      track(video.readyState >= 3 ? Promise.resolve() : onceEvent(video, ['canplay', 'canplaythrough', 'error']));
    }
    if (!arrive) {
      var disc = intro.querySelector('.intro-disc img');
      if (disc) track(disc.complete ? Promise.resolve() : onceEvent(disc, ['load', 'error']));
      track(document.readyState === 'complete' ? Promise.resolve() : onceEvent(window, ['load']));
    }

    var shown = 0;
    function frame(now) {
      var t = now - start;
      var real = total ? done / total : 1;
      if (arrive) {
        if ((real >= 1 && t >= MIN_MS) || t >= MAX_MS) return play();
        return requestAnimationFrame(frame);
      }
      var target = Math.max(real, Math.min(0.9, t / (MAX_MS * 1.1)));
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
  }

  /* what rises in behind the hole: the first screen of each page */
  function markRise() {
    var els = [];
    var hero = document.querySelector('.hero, .page-hero');
    if (hero) {
      var box = hero.querySelector('.page-hero-inner') || hero;
      Array.prototype.forEach.call(box.children, function (el) {
        if (!el.matches('.hero-video, .hero-veil, script')) els.push(el);
      });
      var next = hero.nextElementSibling;
      while (next && next.matches('script, style')) next = next.nextElementSibling;
      if (next) els.push(next);
    }
    els.forEach(function (el, i) {
      el.style.setProperty('--i', i);
      el.classList.add('intro-rise');
    });
    return els;
  }

  function play() {
    if (video && video.paused) { try { video.play().catch(function () {}); } catch (e) {} }
    var risen = markRise();
    root.classList.remove('intro-leave');
    root.classList.add('intro-on', 'intro-play');
    try { sessionStorage.setItem('mangiadischi.intro', '1'); } catch (e) {}
    clearTimeout(finishTimer);
    finishTimer = setTimeout(function () {
      root.classList.remove('intro-on', 'intro-play', 'intro-arrive');
      risen.forEach(function (el) { el.classList.remove('intro-rise'); el.style.removeProperty('--i'); });
      if (line) line.style.removeProperty('--p');
    }, reduce ? 400 : 1950);
  }

  /* ---------- 2. leaving through an in-site link ---------- */
  function norm(path) { return path.replace(/(index)?(\.html)?$/, ''); }
  function internalTarget(a, e) {
    if (!a || e.defaultPrevented || e.button !== 0) return null;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
    if (a.target && a.target !== '_self') return null;
    if (a.hasAttribute('download')) return null;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(mailto|tel|javascript):/i.test(href)) return null;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return null; }
    if (url.origin !== location.origin) return null;
    if (norm(url.pathname) === norm(location.pathname)) return null; // same page (anchors, reload)
    if (!/(\/|\.html)$/.test(url.pathname) && /\.[a-z0-9]+$/i.test(url.pathname)) return null; // files
    return url;
  }

  var prefetched = {};
  function prefetch(url) {
    var k = url.href.split('#')[0];
    if (prefetched[k]) return;
    prefetched[k] = 1;
    var l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = k;
    document.head.appendChild(l);
  }
  document.addEventListener('pointerdown', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    var url = a && internalTarget(a, { button: 0 });
    if (url) prefetch(url);
  }, { passive: true });

  var leaving = false;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    var url = internalTarget(a, e);
    if (!url || leaving) return;
    e.preventDefault();
    leaving = true;
    prefetch(url);

    // circle grows from the tap (keyboard: from the link's centre)
    var x = e.clientX, y = e.clientY;
    if (!x && !y) {
      var r = a.getBoundingClientRect();
      x = r.left + r.width / 2; y = r.top + r.height / 2;
    }
    var w = window.innerWidth, h = window.innerHeight;
    intro.style.setProperty('--lx', x + 'px');
    intro.style.setProperty('--ly', y + 'px');
    intro.style.setProperty('--lr', Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 'px');

    clearTimeout(finishTimer);
    root.classList.remove('intro-on', 'intro-play', 'intro-arrive');
    void intro.offsetWidth; // restart the CSS animations
    root.classList.add('intro-leave');

    try { sessionStorage.setItem('mangiadischi.nav', String(Date.now())); } catch (err) {}
    setTimeout(function () { location.href = url.href; }, reduce ? 320 : 1050);
  });

  /* Back/forward cache: the page comes back still covered, so open it again */
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    leaving = false;
    try { sessionStorage.removeItem('mangiadischi.nav'); } catch (err) {}
    if (root.classList.contains('intro-leave')) {
      root.classList.add('intro-arrive');
      play();
    }
  });
})();
