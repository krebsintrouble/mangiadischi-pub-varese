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

  /* ===== Lazy-load iframes (map) ===== */
  if (supportsIO) {
    var lazyFrames = document.querySelectorAll('iframe[data-src]');
    if (lazyFrames.length) {
      var frameIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var f = entry.target;
            f.src = f.getAttribute('data-src');
            f.removeAttribute('data-src');
            frameIO.unobserve(f);
          }
        });
      }, { rootMargin: '300px 0px' });
      Array.prototype.forEach.call(lazyFrames, function (f) { frameIO.observe(f); });
    }
  }

  /* ===== Mobile hamburger drawer ===== */
  var navToggle = document.querySelector('.nav-toggle');
  var siteNav = document.querySelector('.site-nav');
  if (navToggle && siteNav) {
    function closeNav() {
      body.classList.remove('nav-open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
    function openNav() {
      body.classList.add('nav-open');
      navToggle.setAttribute('aria-expanded', 'true');
    }
    navToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      if (body.classList.contains('nav-open')) closeNav(); else openNav();
    });
    // Close on nav link tap
    Array.prototype.forEach.call(siteNav.querySelectorAll('a'), function (a) {
      a.addEventListener('click', closeNav);
    });
    // Close on outside click
    document.addEventListener('click', function (e) {
      if (!body.classList.contains('nav-open')) return;
      if (e.target.closest('.site-nav') || e.target.closest('.nav-toggle')) return;
      closeNav();
    });
    // Close on ESC
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && body.classList.contains('nav-open')) closeNav();
    });
  }

  /* ===== Section-nav scroll-spy =====
     Active = the last section whose top has passed just under the sticky bars.
     Recomputed on scroll (rAF-throttled) so the pill never goes stale; cleared
     above the first section. A tapped link stays pinned while its smooth scroll
     runs. The active pill is scrolled into view inside the horizontally
     scrolling bar (mobile) without moving the page. */
  var sectionNav = document.querySelector('.section-nav');
  if (sectionNav) {
    var links = [];
    var sections = [];
    Array.prototype.forEach.call(sectionNav.querySelectorAll('a[href^="#"]'), function (a) {
      var el = document.getElementById(a.getAttribute('href').slice(1));
      if (el) { links.push(a); sections.push(el); }
    });

    if (sections.length) {
      var current = -1;
      var pinnedUntil = 0;
      var ticking = false;

      var revealPill = function (a) {
        var navBox = sectionNav.getBoundingClientRect();
        var box = a.getBoundingClientRect();
        var pad = 24;
        var delta = 0;
        if (box.left < navBox.left + pad) delta = box.left - navBox.left - pad;
        else if (box.right > navBox.right - pad) delta = box.right - navBox.right + pad;
        if (delta) {
          sectionNav.scrollTo({ left: sectionNav.scrollLeft + delta, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      };

      var setCurrent = function (i) {
        if (i === current) return;
        if (current >= 0) {
          links[current].classList.remove('is-current');
          links[current].removeAttribute('aria-current');
        }
        current = i;
        if (i >= 0) {
          links[i].classList.add('is-current');
          links[i].setAttribute('aria-current', 'location');
          revealPill(links[i]);
        }
      };

      var compute = function () {
        ticking = false;
        if (Date.now() < pinnedUntil) return;
        var line = sectionNav.getBoundingClientRect().bottom + 40;
        var idx = -1;
        for (var i = 0; i < sections.length; i++) {
          if (sections[i].getBoundingClientRect().top <= line) idx = i;
          else break;
        }
        setCurrent(idx);
      };

      var onScroll = function () {
        if (!ticking) { ticking = true; requestAnimationFrame(compute); }
      };

      links.forEach(function (a, i) {
        a.addEventListener('click', function () {
          setCurrent(i);
          pinnedUntil = Date.now() + 1200;
        });
      });

      // Any real user scroll input releases the pin early.
      ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
        window.addEventListener(ev, function (e) {
          if (ev === 'keydown' && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].indexOf(e.key) < 0) return;
          pinnedUntil = 0;
        }, { passive: true });
      });

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      window.addEventListener('load', onScroll);
      compute();
    }
  }

  /* ===== Light / dark theme toggle =====
     Dark is the default. The inline head snippet applies a saved "light"
     choice before first paint; this wires the button(s) and persists. */
  var root = document.documentElement;
  var themeBtns = Array.prototype.slice.call(document.querySelectorAll('.theme-toggle'));
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var syncThemeUI = function () {
    var light = root.getAttribute('data-theme') === 'light';
    themeBtns.forEach(function (b) {
      var label = light ? b.getAttribute('data-label-dark') : b.getAttribute('data-label-light');
      b.setAttribute('aria-pressed', light ? 'true' : 'false');
      b.setAttribute('aria-label', label);
      b.setAttribute('title', label);
      var t = b.querySelector('.theme-toggle-label');
      if (t) t.textContent = label;
    });
    if (themeMeta) themeMeta.setAttribute('content', light ? '#F5F1EC' : '#141313');
  };
  var switchTimer = null;
  var applyTheme = function (light) {
    if (!reduceMotion) {
      root.classList.add('theme-switching');
      clearTimeout(switchTimer);
      switchTimer = setTimeout(function () { root.classList.remove('theme-switching'); }, 400);
    }
    if (light) root.setAttribute('data-theme', 'light');
    else root.removeAttribute('data-theme');
    try { localStorage.setItem('mangiadischi.theme', light ? 'light' : 'dark'); } catch (e) {}
    syncThemeUI();
  };
  themeBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      applyTheme(root.getAttribute('data-theme') !== 'light');
    });
  });
  syncThemeUI();

  /* ===== Hero tagline rotator ===== */
  if (!reduceMotion) {
    var rotator = document.querySelector('.hero-rotator');
    if (rotator) {
      var phrases = null;
      try { phrases = JSON.parse(rotator.getAttribute('data-phrases') || '[]'); }
      catch (e) { phrases = null; }
      if (Array.isArray(phrases) && phrases.length > 1) {
        var phraseEl = rotator.querySelector('.phrase') || rotator;
        var idx = 0;
        var swapping = false;
        var swap = function () {
          if (swapping) return;
          swapping = true;
          phraseEl.classList.add('is-leaving');
          setTimeout(function () {
            idx = (idx + 1) % phrases.length;
            phraseEl.textContent = phrases[idx];
            phraseEl.classList.remove('is-leaving');
            phraseEl.classList.add('is-entering');
            requestAnimationFrame(function () {
              requestAnimationFrame(function () {
                phraseEl.classList.remove('is-entering');
                swapping = false;
              });
            });
          }, 420);
        };
        setInterval(swap, 4200);
      }
    }
  }
})();

/* ===== Open-now status pill (header) =====
   Hours: Tue–Sun 18:00–02:00, closed Monday. Computed in Europe/Rome time. */
(function () {
  var brand = document.querySelector('.site-header-inner > .brand');
  if (!brand || !window.Intl) return;
  var en = (document.documentElement.lang || 'it').slice(0, 2) === 'en';
  var T = en
    ? { open: 'Open', closed: 'Closed', until: 'until 2 AM', soon: 'closes in {n} min',
        today: 'opens 6 PM', tue: 'opens Tue 6 PM' }
    : { open: 'Aperto', closed: 'Chiuso', until: 'fino alle 02:00', soon: 'chiude tra {n} min',
        today: 'apre alle 18:00', tue: 'apre mar 18:00' };
  var fmt;
  try {
    fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'short',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  } catch (e) { return; }
  var DAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  var el = document.createElement('span');
  el.className = 'open-status';
  el.innerHTML = '<span class="os-dot" aria-hidden="true"></span><span class="os-main"></span>' +
    '<span class="os-sep" aria-hidden="true">·</span><span class="os-sub"></span>';
  var mainEl = el.querySelector('.os-main'), subEl = el.querySelector('.os-sub');
  function openDay(d) { return d !== 1; }
  function update() {
    var p = {};
    fmt.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    var d = DAYS[p.weekday], mins = (+p.hour) * 60 + (+p.minute);
    if (d === undefined || isNaN(mins)) { el.hidden = true; return; }
    var open = (openDay(d) && mins >= 1080) || (openDay((d + 6) % 7) && mins < 120);
    var sub;
    if (open) {
      var left = mins < 120 ? 120 - mins : 1560 - mins;
      sub = left <= 45 ? T.soon.replace('{n}', left) : T.until;
    } else {
      sub = (openDay(d) && mins < 1080) ? T.today : T.tue;
    }
    el.classList.toggle('is-open', open);
    el.classList.toggle('is-closed', !open);
    mainEl.textContent = open ? T.open : T.closed;
    subEl.textContent = sub;
    el.title = mainEl.textContent + ' · ' + sub;
  }
  update();
  brand.insertAdjacentElement('afterend', el);
  setInterval(update, 30000);
})();

/* ===== Land on #anchor after full load =====
   Arriving from another page with a hash (e.g. the mobile bar's map button:
   index.html#mappa), the browser's early jump can fall short once images/fonts
   above it finish loading. Re-align instantly once everything is laid out. */
(function () {
  if (location.hash.length < 2) return;
  window.addEventListener('load', function () {
    var id = decodeURIComponent(location.hash.slice(1));
    var t = document.getElementById(id);
    if (!t) return;
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    var margin = parseFloat(getComputedStyle(t).scrollMarginTop) || 0;
    window.scrollTo(0, t.getBoundingClientRect().top + window.pageYOffset - margin);
    root.style.scrollBehavior = prev;
  });
})();
