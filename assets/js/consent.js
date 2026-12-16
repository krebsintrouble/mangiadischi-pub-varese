/* =========================================================================
   Cookie consent (Garante Privacy 2021 guidelines)
   - The site itself only uses technical storage (theme, allergen filters,
     loader flags). The one optional item is the Google Maps embed, which can
     set Google cookies, so it loads only after consent.
   - Banner: Accept / Reject with the same weight, X = reject (keeps defaults),
     link to the policy. Choice kept 6 months in localStorage, then asked again.
   - Footer button `.cc-open` reopens the banner to change the choice.
   - Map frames (`iframe[data-src]` inside `.map-frame`) show a placeholder
     with a "Show map" button until consent is given.
   ========================================================================= */
(function () {
  'use strict';

  var KEY = 'mangiadischi.consent';
  var VERSION = 1;
  var MAX_AGE = 180 * 24 * 60 * 60 * 1000; /* 6 months */

  var html = document.documentElement;
  var en = (html.getAttribute('lang') || '').toLowerCase().indexOf('en') === 0;

  var T = en ? {
    eyebrow: 'Cookies',
    title: 'A quick word on cookies.',
    text: 'We only use the technical storage the site needs to work (theme, allergen filters). If you accept, we also load the Google Maps map, which may set third-party cookies. No ads, no profiling.',
    policy: 'Privacy & cookie policy',
    accept: 'Accept',
    reject: 'Reject',
    close: 'Close and reject',
    mapText: 'The map is provided by Google Maps, which may set cookies.',
    mapBtn: 'Show the map',
    dialog: 'Cookie consent'
  } : {
    eyebrow: 'Cookie',
    title: 'Due parole sui cookie.',
    text: 'Usiamo solo l’archiviazione tecnica necessaria al sito (tema, filtri allergeni). Se accetti, carichiamo anche la mappa di Google Maps, che può impostare cookie di terze parti. Niente pubblicità, niente profilazione.',
    policy: 'Privacy e cookie policy',
    accept: 'Accetta',
    reject: 'Rifiuta',
    close: 'Chiudi e rifiuta',
    mapText: 'La mappa è fornita da Google Maps, che può impostare cookie.',
    mapBtn: 'Mostra la mappa',
    dialog: 'Consenso cookie'
  };

  function read() {
    try {
      var c = JSON.parse(localStorage.getItem(KEY));
      if (c && c.v === VERSION && Date.now() - c.t < MAX_AGE) return c;
    } catch (e) {}
    return null;
  }

  var state = read();

  function save(maps) {
    state = { v: VERSION, t: Date.now(), maps: !!maps };
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    applyMaps();
  }

  function mapsAllowed() { return !!(state && state.maps); }

  /* ---------------- Map frames ---------------- */
  var frames = Array.prototype.slice.call(document.querySelectorAll('iframe[data-src]'));
  var frameIO = null;

  function loadFrame(f) {
    var src = f.getAttribute('data-src');
    if (src && f.getAttribute('src') !== src) f.setAttribute('src', src);
  }

  frames.forEach(function (f) {
    var box = f.parentNode;
    var ph = document.createElement('div');
    ph.className = 'map-consent';
    ph.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></g></svg>' +
      '<p></p><button type="button" class="btn primary"></button>' +
      '<a class="map-consent-link" href="privacy.html"></a>';
    ph.querySelector('p').textContent = T.mapText;
    ph.querySelector('button').textContent = T.mapBtn;
    ph.querySelector('a').textContent = T.policy;
    ph.querySelector('button').addEventListener('click', function () {
      save(true);
      hideBanner();
    });
    box.appendChild(ph);
    f._ph = ph;
  });

  function applyMaps() {
    var ok = mapsAllowed();
    frames.forEach(function (f) {
      f._ph.hidden = ok;
      f.hidden = !ok;
      if (!ok) {
        if (f.getAttribute('src') !== 'about:blank') f.setAttribute('src', 'about:blank');
        return;
      }
      if ('IntersectionObserver' in window) {
        if (!frameIO) {
          frameIO = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting && mapsAllowed()) {
                loadFrame(entry.target);
                frameIO.unobserve(entry.target);
              }
            });
          }, { rootMargin: '300px 0px' });
        }
        frameIO.observe(f);
      } else {
        loadFrame(f);
      }
    });
  }

  applyMaps();

  /* ---------------- Banner ---------------- */
  var banner = null;
  var lastFocus = null;
  var hideT = 0;

  function build() {
    banner = document.createElement('section');
    banner.className = 'cc';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', T.dialog);
    banner.setAttribute('aria-describedby', 'cc-text');
    banner.hidden = true;
    banner.innerHTML =
      '<button type="button" class="cc-x" data-cc="reject"><span aria-hidden="true">&times;</span></button>' +
      '<p class="cc-eyebrow"></p>' +
      '<h2 class="cc-title"></h2>' +
      '<p class="cc-text" id="cc-text"></p>' +
      '<a class="cc-policy" href="privacy.html"></a>' +
      '<div class="cc-actions">' +
        '<button type="button" class="cc-btn" data-cc="reject"></button>' +
        '<button type="button" class="cc-btn" data-cc="accept"></button>' +
      '</div>';
    banner.querySelector('.cc-x').setAttribute('aria-label', T.close);
    banner.querySelector('.cc-x').title = T.close;
    banner.querySelector('.cc-eyebrow').textContent = T.eyebrow;
    banner.querySelector('.cc-title').textContent = T.title;
    banner.querySelector('.cc-text').textContent = T.text;
    banner.querySelector('.cc-policy').textContent = T.policy;
    banner.querySelector('.cc-btn[data-cc="reject"]').textContent = T.reject;
    banner.querySelector('.cc-btn[data-cc="accept"]').textContent = T.accept;
    banner.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cc]');
      if (!b) return;
      save(b.getAttribute('data-cc') === 'accept');
      hideBanner();
    });
    banner.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { save(false); hideBanner(); }
    });
    document.body.appendChild(banner);
  }

  function showBanner(focus) {
    if (!banner) build();
    clearTimeout(hideT);
    if (!banner.hidden && banner.classList.contains('is-in')) return;
    lastFocus = document.activeElement;
    banner.hidden = false;
    html.classList.add('cc-open');
    /* next frame so the entrance transition runs */
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { banner.classList.add('is-in'); });
    });
    if (focus) {
      var first = banner.querySelector('.cc-btn[data-cc="accept"]');
      if (first) first.focus({ preventScroll: true });
    }
  }

  function hideBanner() {
    if (!banner || banner.hidden) return;
    banner.classList.remove('is-in');
    html.classList.remove('cc-open');
    var b = banner;
    clearTimeout(hideT);
    hideT = setTimeout(function () { b.hidden = true; }, 320);
    if (lastFocus && lastFocus !== document.body && document.contains(lastFocus)) {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  /* footer "Cookie preferences" buttons */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.cc-open');
    if (!t) return;
    e.preventDefault();
    showBanner(true);
  });

  /* first visit (or choice older than 6 months): ask once the loader is gone */
  if (!state) {
    var shown = false;
    var go = function () {
      if (shown || html.classList.contains('intro-on')) return;
      shown = true;
      setTimeout(function () { showBanner(false); }, 500);
    };
    if (html.classList.contains('intro-on') && 'MutationObserver' in window) {
      var mo = new MutationObserver(function () {
        if (!html.classList.contains('intro-on')) { mo.disconnect(); go(); }
      });
      mo.observe(html, { attributes: true, attributeFilter: ['class'] });
    }
    go();
  }
})();
