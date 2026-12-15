/* =========================================================
   Mangiadischi — homepage pillars as a fanned card deck
   Mobile only (<=640px). Desktop/tablet keep the grid.
   Front card upright, neighbours tilted and tucked behind;
   swipe, tap a side card or use the dots; auto-advances
   while on screen (instant swaps under reduced motion).
   Cards "stack up" then fan out on entry.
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
  var AUTO_MS = 3200, RESUME_MS = 6000, SWIPE_PX = 40;
  var STEP_X = 40, STEP_R = 8, STEP_S = 0.1, STEP_Y = 14; // per slot: % of card width, degrees, scale
  var STACK_R = [-5, 4, -3, 6, -2, 3];

  var on = false, active = 0, prevD = [], dots = null;
  var autoTimer = null, resumeTimer = null, inView = false, entered = false, io = null;

  function rel(i) {
    var d = i - active;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  }

  function place(c, d) {
    var a = Math.abs(d);
    var hidden = a > 2;
    c.style.setProperty('--x', d * STEP_X + '%');
    c.style.setProperty('--r', d * STEP_R + 'deg');
    c.style.setProperty('--y', a * STEP_Y + 'px');
    c.style.setProperty('--s', String(Math.max(0.7, 1 - a * STEP_S)));
    c.style.zIndex = String(10 - a);
    c.style.opacity = hidden ? '0' : '1';
    c.classList.toggle('is-front', d === 0);
  }

  function layout() {
    var wrapped = [];
    cards.forEach(function (c, i) {
      var d = rel(i);
      // A card that wraps round the back (e.g. -3 -> +2) must not slide across
      // the front: park it hidden on its new side first, then animate in.
      if (prevD[i] !== undefined && Math.abs(d - prevD[i]) > 2) {
        c.classList.add('no-anim');
        place(c, d > 0 ? 3 : -3);
        wrapped.push(c);
      }
      prevD[i] = d;
    });
    if (wrapped.length) {
      void grid.offsetWidth; // commit the parked position
      wrapped.forEach(function (c) { c.classList.remove('no-anim'); });
    }
    cards.forEach(function (c, i) { place(c, rel(i)); });
    if (dots) {
      Array.prototype.forEach.call(dots.children, function (b, i) {
        b.setAttribute('aria-current', i === active ? 'true' : 'false');
      });
    }
  }

  function go(i) {
    active = ((i % n) + n) % n;
    layout();
  }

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

  /* ---- autoplay ---- */
  function stopAuto() { clearInterval(autoTimer); autoTimer = null; }
  function startAuto() {
    stopAuto();
    if (!on || !inView || document.hidden) return; // cycles even with reduced motion (CSS makes the swap instant)
    autoTimer = setInterval(function () { go(active + 1); }, AUTO_MS);
  }
  function userAction() {
    stopAuto();
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(startAuto, RESUME_MS);
  }

  /* ---- swipe / tap ---- */
  var sx = 0, sy = 0, dx = 0, pid = null, dragging = false;
  function onDown(e) {
    if (!on || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pid = e.pointerId; sx = e.clientX; sy = e.clientY; dx = 0; dragging = false;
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
      } else if (Math.abs(dy) > 10) {
        pid = null; // vertical scroll: let the page have it
      }
      return;
    }
    grid.style.setProperty('--dx', dx * 0.6 + 'px');
  }
  function onUp(e) {
    if (e.pointerId !== pid) return;
    pid = null;
    if (dragging) {
      dragging = false;
      grid.classList.remove('is-dragging');
      grid.style.setProperty('--dx', '0px');
      if (dx <= -SWIPE_PX) go(active + 1);
      else if (dx >= SWIPE_PX) go(active - 1);
      return;
    }
    var card = e.target.closest && e.target.closest('.pillar');
    var idx = cards.indexOf(card);
    if (idx > -1 && idx !== active) { userAction(); go(idx); }
  }
  function onCancel() {
    pid = null; dragging = false;
    grid.classList.remove('is-dragging');
    grid.style.setProperty('--dx', '0px');
  }

  function onKey(e) {
    if (e.key === 'ArrowRight') { userAction(); go(active + 1); }
    else if (e.key === 'ArrowLeft') { userAction(); go(active - 1); }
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

  /* ---- entrance: stacked pile fans out once on screen ---- */
  function fanOut() {
    if (entered) return;
    entered = true;
    if (reduce) { grid.classList.remove('is-stacked'); return; }
    cards.forEach(function (c) {
      var a = Math.abs(rel(cards.indexOf(c)));
      c.style.transitionDelay = 120 + a * 90 + 'ms';
    });
    grid.classList.remove('is-stacked');
    setTimeout(function () {
      cards.forEach(function (c) { c.style.transitionDelay = ''; });
    }, 1100);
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
    prevD = [];
    layout();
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
    stopAuto(); clearTimeout(resumeTimer);
    if (io) { io.disconnect(); io = null; }
    grid.classList.remove('is-deck', 'is-stacked', 'is-dragging');
    grid.removeAttribute('tabindex');
    grid.removeAttribute('role');
    grid.removeAttribute('aria-roledescription');
    grid.style.removeProperty('--card-h');
    grid.style.removeProperty('--dx');
    cards.forEach(function (c) {
      ['--x', '--y', '--r', '--s', '--sr'].forEach(function (p) { c.style.removeProperty(p); });
      c.style.zIndex = ''; c.style.opacity = ''; c.style.transitionDelay = '';
      c.classList.remove('is-front', 'no-anim');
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
