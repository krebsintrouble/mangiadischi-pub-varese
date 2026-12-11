/* =========================================================
   Mangiadischi Pub Varese — Motion layer (JS)
   Progressive enhancement: scroll reveals, shrinking header,
   section-nav scroll-spy. Safe if IntersectionObserver missing.
   ========================================================= */

(function () {
  'use strict';

  var body = document.body;
  var supportsIO = 'IntersectionObserver' in window;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===== Scroll reveals ===== */
  if (supportsIO && !reduceMotion) {
    var revealSelectors = [
      '.pillar',
      '.story-block',
      '.item',
      '.manifesto .credo > li',
      '.info-card',
      '.menu-section-head',
      '.pullquote blockquote',
      '.tracklist li',
      '.map-frame',
      '.map-sidebar'
    ].join(',');

    var els = document.querySelectorAll(revealSelectors);

    Array.prototype.forEach.call(els, function (el) {
      el.classList.add('reveal');
    });

    // Stagger based on index within parent
    Array.prototype.forEach.call(els, function (el) {
      if (!el.parentElement) return;
      var kids = el.parentElement.children;
      var idx = 0;
      var count = 0;
      for (var i = 0; i < kids.length; i++) {
        if (kids[i].classList && kids[i].classList.contains('reveal')) {
          if (kids[i] === el) idx = count;
          count++;
        }
      }
      el.style.transitionDelay = Math.min(idx, 10) * 55 + 'ms';
    });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    Array.prototype.forEach.call(els, function (el) { io.observe(el); });
  }

  /* ===== Shrinking header ===== */
  var SHRINK_THRESHOLD = 40;
  var lastScrolled = false;
  function updateScrolled() {
    var should = window.scrollY > SHRINK_THRESHOLD;
    if (should !== lastScrolled) {
      lastScrolled = should;
      body.classList.toggle('is-scrolled', should);
    }
  }
  updateScrolled();
  window.addEventListener('scroll', updateScrolled, { passive: true });

  /* ===== Section-nav scroll-spy ===== */
  var sectionNav = document.querySelector('.section-nav');
  if (sectionNav && supportsIO) {
    var links = Array.prototype.slice.call(sectionNav.querySelectorAll('a[href^="#"]'));
    var linkMap = {};
    var sections = [];
    links.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var el = document.getElementById(id);
      if (el) {
        linkMap[id] = a;
        sections.push(el);
      }
    });

    if (sections.length) {
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            links.forEach(function (l) { l.classList.remove('is-current'); });
            var link = linkMap[entry.target.id];
            if (link) link.classList.add('is-current');
          }
        });
      }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });

      sections.forEach(function (s) { spy.observe(s); });
    }
  }
})();
