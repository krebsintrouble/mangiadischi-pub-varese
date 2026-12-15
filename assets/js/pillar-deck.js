/* =========================================================
   Mangiadischi — homepage pillars as a fanned card deck
   Mobile only (<=640px). Desktop/tablet keep the grid.

   The deck position is ONE continuous number (`pos`, in cards).
   Every card's offset, tilt, scale, brightness, text fade and
   photo parallax is derived from its distance to `pos`, so while
   you drag, the next card straightens up and comes forward with
   your finger. On release a spring carries the flick velocity
   into the nearest card (a fast flick can skip two). Autoplay,
   dots, side-card taps and arrow keys all move the same spring.
   Reduced motion: positions jump instantly (autoplay still runs).
   ========================================================= */
(function () {
  'use strict';

  var grid = document.querySelector('.pillars-grid');
  if (!grid) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.pillar'));
  var n = cards.length;
  if (n < 2 || !window.matchMedia) return;

  var mq = window.matchMedia('(max-width: 640px)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var AUTO_MS = 3200, RESUME_MS = 6000, SWIPE_PX = 30;
  // per slot of distance: % of card width, degrees, px down, scale loss
  var STEP_X = 40, STEP_R = 8, STEP_Y = 14, STEP_S = 0.1;
  var PARALLAX_PX = 34;          // photo shift inside a card per slot
  var K = 170, C = 21;           // spring stiffness / damping (slightly bouncy)
  var STACK_R = [-5, 4, -3, 6, -2, 3];

  var on = false, dots = null;
  var pos = 0, vel = 0, target = 0, raf = 0, lastT = 0;
  var autoTimer = null, resumeTimer = null, inView = false, entered = false, io = null;

  function wrapD(d) {            // signed distance folded into (-n/2, n/2]
    d = ((d % n) + n) % n;
    return d > n / 2 ? d - n : d;
  }
  function mod(i) { return ((i % n) + n) % n; }

  /* ---- render every card from the continuous position ----
     Only writes values that changed: every write invalidates style, and on
     WebKit needless invalidation of the photo layers shows up as flicker. */
  var cache = [];
  function put(i, prop, val) {
    var c = cache[i] || (cache[i] = {});
    if (c[prop] === val) return;
    c[prop] = val;
    if (prop === 'z') cards[i].style.zIndex = val;
    else cards[i].style.setProperty(prop, val);
  }
  function render() {
    var front = mod(Math.round(pos));
    for (var i = 0; i < n; i++) {
      var c = cards[i];
      var d = wrapD(i - pos);
      var a = Math.abs(d);
      put(i, '--x', (d * STEP_X).toFixed(2) + '%');
      put(i, '--r', (d * STEP_R).toFixed(2) + 'deg');
      put(i, '--y', (a * STEP_Y).toFixed(1) + 'px');
      put(i, '--s', Math.max(0.7, 1 - a * STEP_S).toFixed(3));
      put(i, '--dim', (Math.min(a, 1) * 0.22).toFixed(2));
      put(i, '--o', a <= 2 ? '1' : Math.max(0, 1 - (a - 2) / 0.6).toFixed(2));
      put(i, '--co', Math.max(0, 1 - a * 1.7).toFixed(2));
      put(i, '--px', (-d * PARALLAX_PX).toFixed(1) + 'px');
      put(i, 'z', String(100 - Math.round(a * 10)));
      if (c.classList.contains('is-front') !== (i === front)) c.classList.toggle('is-front', i === front);
    }
    if (dots) {
      var cur = mod(Math.round(target));
      for (var j = 0; j < dots.children.length; j++) {
        dots.children[j].setAttribute('aria-current', j === cur ? 'true' : 'false');
      }
    }
  }

  /* ---- spring ---- */
  function step(t) {
    var dt = Math.min(0.064, (t - lastT) / 1000 || 0.016);
    lastT = t;
    // fixed substeps keep the integration stable on slow frames
    var sub = Math.ceil(dt / (1 / 240));
    var h = dt / sub;
    for (var k = 0; k < sub; k++) {
      var acc = -K * (pos - target) - C * vel;
      vel += acc * h;
      pos += vel * h;
    }
    if (Math.abs(pos - target) < 0.0008 && Math.abs(vel) < 0.02) {
      pos = target; vel = 0;
      // keep numbers small: shift both by whole laps
      var lap = Math.floor(target / n) * n;
      pos -= lap; target -= lap;
      raf = 0;
      render();
      return;
    }
    render();
    raf = requestAnimationFrame(step);
  }
  function animate() {
    if (reduce) { pos = target; vel = 0; render(); return; }
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(step); }
  }
  function stopSpring() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  // go to card i by the shortest way round from where the deck is heading
  function go(i) {
    target = target + wrapD(i - target);
    animate();
  }
  function next(dir) { target = Math.round(target) + dir; animate(); }

  /* ---- sizing: every card as tall as the tallest one ---- */
  function measure() {
    if (!on) return;
    var max = 0;
    cards.forEach(function (c) {
      c.style.height = 'auto';
      max = Math.max(max, c.offsetHeight);
    });
    cards.forEach(function (c) { c.style.height = ''; });
    grid.style.setProperty('--card-h', Math.max(max, 360) + 'px');
  }
  function slotPx() { return (cards[0].offsetWidth || 280) * STEP_X / 100; }

  /* ---- autoplay ---- */
  function stopAuto() { clearInterval(autoTimer); autoTimer = null; }
  function startAuto() {
    stopAuto();
    if (!on || !inView || document.hidden) return;
    autoTimer = setInterval(function () { if (pid === null) next(1); }, AUTO_MS);
  }
  function userAction() {
    stopAuto();
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(startAuto, RESUME_MS);
  }

  /* ---- drag with velocity tracking ---- */
  var pid = null, sx = 0, sy = 0, dx = 0, dragging = false, startPos = 0, samples = [];
  function onDown(e) {
    if (!on || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pid = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; dragging = false;
    samples = [{ x: e.clientX, t: e.timeStamp }];
  }
  function onMove(e) {
    if (e.pointerId !== pid) return;
    dx = e.clientX - sx;
    var dy = e.clientY - sy;
    if (!dragging) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        dragging = true;
        grid.classList.add('is-dragging');
        try { grid.setPointerCapture(pid); } catch (err) { /* ignore */ }
        userAction();
        stopSpring();
        startPos = pos;
        sx = e.clientX; dx = 0;   // start from here: no jump
      } else if (Math.abs(dy) > 10) {
        pid = null;               // vertical scroll: let the page have it
      }
      return;
    }
    samples.push({ x: e.clientX, t: e.timeStamp });
    if (samples.length > 6) samples.shift();
    var cardsMoved = -dx / slotPx();
    // gentle resistance beyond ~2 cards in one drag
    var lim = 2;
    if (Math.abs(cardsMoved) > lim) {
      var over = Math.abs(cardsMoved) - lim;
      cardsMoved = Math.sign(cardsMoved) * (lim + over / (1 + over * 2));
    }
    pos = startPos + cardsMoved;
    vel = 0;
    render();
  }
  function releaseVelocity() {
    // px/ms over the last ~100ms → cards/s
    var last = samples[samples.length - 1], first = samples[0];
    for (var i = samples.length - 1; i >= 0; i--) {
      if (last.t - samples[i].t > 100) break;
      first = samples[i];
    }
    var dtm = last.t - first.t;
    if (dtm <= 0) return 0;
    return -((last.x - first.x) / dtm) * 1000 / slotPx();
  }
  function onUp(e) {
    if (e.pointerId !== pid) return;
    pid = null;
    if (dragging) {
      dragging = false;
      grid.classList.remove('is-dragging');
      var v = releaseVelocity();
      var start = Math.round(startPos);
      var t = Math.round(pos + v * 0.2);           // project the flick forward
      if (t === start && Math.abs(dx) >= SWIPE_PX) t = start + (dx < 0 ? 1 : -1);
      t = Math.max(start - 2, Math.min(start + 2, t));
      target = t;
      vel = Math.max(-14, Math.min(14, v));
      animate();
      return;
    }
    var card = e.target.closest && e.target.closest('.pillar');
    var idx = cards.indexOf(card);
    if (idx > -1 && idx !== mod(Math.round(target))) { userAction(); go(idx); }
  }
  function onCancel() {
    if (pid === null) return;
    pid = null;
    if (dragging) {
      dragging = false;
      grid.classList.remove('is-dragging');
      target = Math.round(pos);
      animate();
    }
  }

  function onKey(e) {
    if (e.key === 'ArrowRight') { userAction(); next(1); }
    else if (e.key === 'ArrowLeft') { userAction(); next(-1); }
  }

  function buildDots() {
    dots = document.createElement('div');
    dots.className = 'pillar-dots';
    cards.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button';
      var h = c.querySelector('h3');
      b.setAttribute('aria-label', h ? h.textContent.replace(/\.$/, '') : String(i + 1));
      b.addEventListener('click', function () { userAction(); go(i); });
      dots.appendChild(b);
    });
    grid.parentNode.insertBefore(dots, grid.nextSibling);
  }

  /* ---- entrance: stacked pile fans out once on screen (CSS-driven) ---- */
  /* Decode the six photos before the deck first moves: on a refresh Safari
     restores the scroll position, so the deck can start animating while the
     images are still loading — that is when the flicker was worst. */
  var ready = null;
  function photosReady() {
    if (ready) return ready;
    var urls = cards.map(function (c) {
      var m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(c, '::after').backgroundImage || '');
      return m ? m[1] : null;
    }).filter(Boolean);
    ready = Promise.all(urls.map(function (u) {
      var img = new Image();
      img.src = u;
      return (img.decode ? img.decode() : Promise.resolve()).catch(function () {});
    }));
    // never hold the deck back for more than 1.5s on a slow connection
    return (ready = Promise.race([ready, new Promise(function (r) { setTimeout(r, 1500); })]));
  }

  function fanOut() {
    if (entered) return;
    entered = true;
    photosReady().then(doFanOut);
  }
  function doFanOut() {
    if (reduce) { grid.classList.remove('is-stacked'); return; }
    grid.classList.add('is-settling');
    cards.forEach(function (c, i) {
      c.style.transitionDelay = 120 + Math.abs(wrapD(i - pos)) * 90 + 'ms';
    });
    grid.classList.remove('is-stacked');
    setTimeout(function () {
      grid.classList.remove('is-settling');
      cards.forEach(function (c) { c.style.transitionDelay = ''; });
    }, 1300);
  }

  function setup() {
    if (on) return;
    on = true;
    cards.forEach(function (c, i) {
      c.classList.remove('reveal', 'is-visible');
      c.style.transitionDelay = '';
      c.style.setProperty('--sr', STACK_R[i % STACK_R.length] + 'deg');
    });
    grid.classList.add('is-deck');
    if (!entered) grid.classList.add('is-stacked');
    grid.setAttribute('tabindex', '0');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-roledescription', 'carousel');
    if (!dots) buildDots();
    dots.hidden = false;
    pos = target = Math.round(target); vel = 0;
    cache = [];
    render();
    measure();

    grid.addEventListener('pointerdown', onDown);
    grid.addEventListener('pointermove', onMove);
    grid.addEventListener('pointerup', onUp);
    grid.addEventListener('pointercancel', onCancel);
    grid.addEventListener('keydown', onKey);

    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        if (inView) { fanOut(); startAuto(); } else { stopAuto(); }
      }, { threshold: 0.35 });
      io.observe(grid);
    } else {
      inView = true; fanOut(); startAuto();
    }
  }

  function teardown() {
    if (!on) return;
    on = false;
    stopAuto(); clearTimeout(resumeTimer); stopSpring();
    if (io) { io.disconnect(); io = null; }
    grid.classList.remove('is-deck', 'is-stacked', 'is-dragging', 'is-settling');
    grid.removeAttribute('tabindex');
    grid.removeAttribute('role');
    grid.removeAttribute('aria-roledescription');
    grid.style.removeProperty('--card-h');
    cards.forEach(function (c) {
      ['--x', '--y', '--r', '--s', '--sr', '--dim', '--o', '--co', '--px'].forEach(function (p) { c.style.removeProperty(p); });
      c.style.zIndex = ''; c.style.transitionDelay = '';
      c.classList.remove('is-front');
    });
    if (dots) dots.hidden = true;
    grid.removeEventListener('pointerdown', onDown);
    grid.removeEventListener('pointermove', onMove);
    grid.removeEventListener('pointerup', onUp);
    grid.removeEventListener('pointercancel', onCancel);
    grid.removeEventListener('keydown', onKey);
  }

  function sync() { if (mq.matches) setup(); else teardown(); }
  sync();
  if (mq.addEventListener) mq.addEventListener('change', sync); else mq.addListener(sync);

  var rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(measure, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopAuto(); else startAuto();
  });
})();
