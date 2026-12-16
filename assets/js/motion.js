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
  /* The sticky header sits in the page flow, so shrinking it used to pull
     everything below it up by ~28px; the browser then corrected the scroll
     position back under the threshold, the header grew again, and it looped
     (stutter + lag when scrolling slowly from the top). Now the header gets a
     margin-bottom equal to the height it loses (--hdr-gap, measured), so the
     page below never moves; plus hysteresis so it can't flip at one pixel. */
  var SHRINK_AT = 48;
  var hdr = document.querySelector('.site-header');
  var hdrGap = 0;
  var lastScrolled = false;
  function measureHeaderGap() {
    if (!hdr) return;
    var root = document.documentElement;
    var was = body.classList.contains('is-scrolled');
    root.classList.add('hdr-measure');
    body.classList.remove('is-scrolled');
    var full = hdr.offsetHeight;
    body.classList.add('is-scrolled');
    var small = hdr.offsetHeight;
    body.classList.toggle('is-scrolled', was);
    void hdr.offsetHeight;
    root.classList.remove('hdr-measure');
    hdrGap = Math.max(0, full - small);
    root.style.setProperty('--hdr-gap', hdrGap + 'px');
  }
  function updateScrolled() {
    var y = window.scrollY;
    var should = lastScrolled ? y > Math.max(hdrGap + 2, 24) : y > SHRINK_AT;
    if (should !== lastScrolled) {
      lastScrolled = should;
      body.classList.toggle('is-scrolled', should);
    }
  }
  lastScrolled = window.scrollY > SHRINK_AT;
  body.classList.toggle('is-scrolled', lastScrolled);
  measureHeaderGap();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureHeaderGap);
  window.addEventListener('scroll', updateScrolled, { passive: true });
  /* ===== Phones: header + bottom bar hide while scrolling down, return on scroll up ===== */
  var mqPhone = window.matchMedia ? window.matchMedia('(max-width: 560px)') : null;
  var hideLastY = window.scrollY, hideAcc = 0, barsHidden = false;
  function setBarsHidden(h) {
    if (h === barsHidden) return;
    barsHidden = h;
    body.classList.toggle('hdr-hidden', h);
  }
  function updateBarsHidden() {
    var y = window.scrollY;
    var dy = y - hideLastY;
    hideLastY = y;
    var nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 48;
    if (!mqPhone || !mqPhone.matches || y < 120 || nearBottom ||
        body.classList.contains('al-island-lock') ||
        /\bintro-/.test(document.documentElement.className)) {
      hideAcc = 0;
      setBarsHidden(false);
      return;
    }
    if (dy === 0) return;
    if ((dy > 0) !== (hideAcc > 0)) hideAcc = 0;
    hideAcc += dy;
    if (hideAcc > 28) setBarsHidden(true);
    else if (hideAcc < -12) setBarsHidden(false);
  }
  window.addEventListener('scroll', updateBarsHidden, { passive: true });
  if (hdr) hdr.addEventListener('focusin', function () { setBarsHidden(false); });
  var mbarEl = document.querySelector('.mbar');
  if (mbarEl) mbarEl.addEventListener('focusin', function () { setBarsHidden(false); });
  if (mqPhone && mqPhone.addEventListener) mqPhone.addEventListener('change', function () { setBarsHidden(false); });

  var hdrResizeT;
  window.addEventListener('resize', function () {
    clearTimeout(hdrResizeT);
    hdrResizeT = setTimeout(measureHeaderGap, 150);
  });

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
      var light = root.getAttribute('data-theme') !== 'light';
      // Circle reveal from the button (same-document View Transition), else cross-fade.
      if (!reduceMotion && document.startViewTransition) {
        var r = b.getBoundingClientRect();
        var x = r.left + r.width / 2, y = r.top + r.height / 2;
        var far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        root.style.setProperty('--tx', x + 'px');
        root.style.setProperty('--ty', y + 'px');
        root.style.setProperty('--tr', Math.ceil(far) + 'px');
        root.classList.add('theme-vt');
        var vt = document.startViewTransition(function () {
          if (light) root.setAttribute('data-theme', 'light');
          else root.removeAttribute('data-theme');
          try { localStorage.setItem('mangiadischi.theme', light ? 'light' : 'dark'); } catch (e) {}
          syncThemeUI();
        });
        vt.finished.then(function () { root.classList.remove('theme-vt'); },
                         function () { root.classList.remove('theme-vt'); });
        return;
      }
      applyTheme(light);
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

/* ===== Opening status: header pill + weekly hours card =====
   PREOPEN: the pub hasn't opened its doors yet. While true, the header pill
   and the hours card say "Opening soon" instead of live open/closed.
   >>> On opening day set PREOPEN = false (and bump ?v= on every page). <<<
   Hours: Tue–Sun 18:00–02:00, closed Monday. Computed in Europe/Rome time.
   If the hours change, update openDay()/the minute maths here AND the
   .hours-week lists in index/about pages. */
(function () {
  var PREOPEN = true;

  if (!window.Intl) return;
  var en = (document.documentElement.lang || 'it').slice(0, 2) === 'en';
  var T = en
    ? { open: 'Open', closed: 'Closed', until: 'until 2 AM', soon: 'closes in {n} min',
        today: 'opens 6 PM', tue: 'opens Tue 6 PM', preopen: 'Opening soon', preopenShort: 'Opening soon',
        openNow: 'Open now', todayTag: 'Today' }
    : { open: 'Aperto', closed: 'Chiuso', until: 'fino alle 02:00', soon: 'chiude tra {n} min',
        today: 'apre alle 18:00', tue: 'apre mar 18:00', preopen: 'Apertura a breve', preopenShort: 'Apre a breve',
        openNow: 'Aperto ora', todayTag: 'Oggi' };
  var fmt;
  try {
    fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'short',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  } catch (e) { return; }
  var DAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  function openDay(d) { return d !== 1; }

  /* Current state: {day, open, sub}. "day" is the calendar day in Rome. */
  function state() {
    var p = {};
    fmt.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    var d = DAYS[p.weekday], mins = (+p.hour) * 60 + (+p.minute);
    if (d === undefined || isNaN(mins)) return null;
    var open = (openDay(d) && mins >= 1080) || (openDay((d + 6) % 7) && mins < 120);
    var sub;
    if (open) {
      var left = mins < 120 ? 120 - mins : 1560 - mins;
      sub = left <= 45 ? T.soon.replace('{n}', left) : T.until;
    } else {
      sub = (openDay(d) && mins < 1080) ? T.today : T.tue;
    }
    return { day: d, open: open, sub: sub };
  }

  /* -- header pill -- */
  var brand = document.querySelector('.site-header-inner > .brand');
  var el = null, mainEl, subEl;
  if (brand) {
    el = document.createElement('span');
    el.className = 'open-status';
    el.innerHTML = '<span class="os-dot" aria-hidden="true"></span><span class="os-main"></span>' +
      '<span class="os-sep" aria-hidden="true">·</span><span class="os-sub"></span>';
    mainEl = el.querySelector('.os-main'); subEl = el.querySelector('.os-sub');
    brand.insertAdjacentElement('afterend', el);
  }

  /* -- weekly hours cards (map sidebar) -- */
  var weeks = document.querySelectorAll('.hours-week');

  function update() {
    var st = state();
    if (!st) { if (el) el.hidden = true; return; }

    if (el) {
      el.classList.toggle('is-soon', PREOPEN);
      el.classList.toggle('is-open', !PREOPEN && st.open);
      el.classList.toggle('is-closed', !PREOPEN && !st.open);
      if (PREOPEN) {
        // long label on roomy screens, short one on narrow phones (CSS picks)
        mainEl.innerHTML = '<span class="os-long"></span><span class="os-short"></span>';
        mainEl.firstChild.textContent = T.preopen;
        mainEl.lastChild.textContent = T.preopenShort;
        subEl.textContent = '';
        el.title = T.preopen;
      } else {
        mainEl.textContent = st.open ? T.open : T.closed;
        subEl.textContent = st.sub;
        el.title = mainEl.textContent + ' · ' + st.sub;
      }
    }

    /* Phones: the week list folds to today's row + a toggle (CSS hides
       the toggle above 560px, so desktop always shows the full week). */
    var isEN = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
    Array.prototype.forEach.call(weeks, function (w) {
      if (w.querySelector('.hw-more')) return;
      var ul = w.querySelector('ul');
      if (!ul) return;
      if (!ul.id) ul.id = 'hw-list-' + Math.random().toString(36).slice(2, 7);
      var more = document.createElement('button');
      more.type = 'button';
      more.className = 'hw-more';
      more.setAttribute('aria-controls', ul.id);
      var lblOpen = isEN ? 'All opening hours' : 'Tutti gli orari';
      var lblClose = isEN ? 'Show less' : 'Mostra meno';
      var sync = function () {
        var open = w.classList.contains('is-expanded');
        more.setAttribute('aria-expanded', open ? 'true' : 'false');
        more.innerHTML = '<span>' + (open ? lblClose : lblOpen) + '</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      };
      more.addEventListener('click', function () {
        w.classList.toggle('is-expanded');
        sync();
      });
      sync();
      ul.parentNode.insertBefore(more, ul.nextSibling);
    });

    Array.prototype.forEach.call(weeks, function (w) {
      var badge = w.querySelector('.hw-status');
      if (badge) {
        badge.className = 'hw-status ' + (PREOPEN ? 'is-soon' : st.open ? 'is-open' : 'is-closed');
        badge.textContent = PREOPEN ? T.preopen : (st.open ? T.openNow + ' · ' + st.sub : T.closed + ' · ' + st.sub);
      }
      Array.prototype.forEach.call(w.querySelectorAll('li[data-day]'), function (li) {
        var isToday = +li.getAttribute('data-day') === st.day;
        li.classList.toggle('is-today', isToday);
        var tag = li.querySelector('.hw-today');
        if (isToday && !tag) {
          tag = document.createElement('span');
          tag.className = 'hw-today';
          tag.textContent = T.todayTag;
          li.firstElementChild.appendChild(tag);
        } else if (!isToday && tag) {
          tag.remove();
        }
        if (isToday) li.setAttribute('aria-current', 'date'); else li.removeAttribute('aria-current');
      });
    });
  }
  update();
  setInterval(update, 30000);
})();

/* ===== Back-to-top (long menu + drinks pages) ===== */
(function () {
  if (!/(menu|bevande|drinks)(\.html)?$/.test(location.pathname)) return;
  var en = (document.documentElement.lang || 'it').slice(0, 2) === 'en';
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.setAttribute('aria-label', en ? 'Back to top' : 'Torna su');
  btn.title = btn.getAttribute('aria-label');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">' +
    '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" ' +
    'stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.appendChild(btn);
  var shown = false, ticking = false;
  function check() {
    ticking = false;
    var want = window.scrollY > window.innerHeight * 1.5;
    if (want !== shown) { shown = want; btn.classList.toggle('is-shown', want); }
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(check); }
  }, { passive: true });
  check();
  btn.addEventListener('click', function () {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    btn.blur();
  });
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
