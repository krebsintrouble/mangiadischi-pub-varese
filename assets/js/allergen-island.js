/* Allergen Island — bottom-right floating allergen filter.
   Works in tandem with the existing #filters strip:
     - When #filters is in view, the island stays stowed (hidden).
     - When the user scrolls past #filters, the island FAB appears.
     - FAB expands into a popover (desktop) or bottom sheet (mobile).
     - Per-dish allergen pills become <button>s wired to the same filter state.
     - State persists in sessionStorage.
*/
(function () {
  const filterSection = document.getElementById('filters');
  if (!filterSection) return;

  const STORAGE_KEY = 'mangiadischi.allergenExcluded';
  const FADE_MS = 200;

  const excluded = new Set();
  let islandAutoOpened = false;
  let lastFocus = null;

  const countEl = document.getElementById('result-count');
  const noResults = document.getElementById('no-results');

  const tmplAll = countEl.dataset.tmplAll || '{total} items';
  const tmplOne = countEl.dataset.tmplFilteredSingular || '{visible}/{total} · 1 excluded';
  const tmplMany = countEl.dataset.tmplFilteredPlural || '{visible}/{total} · {n} excluded';
  const labelOpen = countEl.dataset.labelOpen || 'Filter by allergen';
  const labelClose = countEl.dataset.labelClose || 'Close filters';

  /* ------------ Convert pill <span>s into <button>s ------------ */
  document.querySelectorAll('span.allergen-pill').forEach((span) => {
    const code = span.dataset.code;
    const chipLabel = document.querySelector(`.filters .chip[data-code="${code}"] .chip-label`);
    const name = chipLabel ? chipLabel.textContent.trim() : code;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'allergen-pill';
    btn.dataset.code = code;
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', `${name} · ${labelOpen}`);
    btn.innerHTML = span.innerHTML;
    span.replaceWith(btn);
  });

  const chips = Array.from(document.querySelectorAll('.filters .chip'));
  const pills = Array.from(document.querySelectorAll('button.allergen-pill'));
  const items = Array.from(document.querySelectorAll('.item'));
  const totalItems = items.length;

  /* ------------ Build island markup ------------ */
  const island = buildIsland();
  document.body.appendChild(island.root);

  /* ------------ Core apply ------------ */
  const hideTimers = new WeakMap();

  function apply() {
    let visible = 0;

    items.forEach((item) => {
      const codes = (item.dataset.allergens || '').trim();
      const list = codes ? codes.split(',') : [];
      const hit = list.some((c) => excluded.has(c));

      if (hit) {
        if (!item.classList.contains('is-filter-hiding')) {
          item.classList.add('is-filter-hiding');
          item.setAttribute('aria-hidden', 'true');
          const t = setTimeout(() => {
            if (item.classList.contains('is-filter-hiding')) item.hidden = true;
          }, FADE_MS + 20);
          hideTimers.set(item, t);
        }
      } else {
        visible += 1;
        const t = hideTimers.get(item);
        if (t) { clearTimeout(t); hideTimers.delete(item); }
        if (item.hidden) item.hidden = false;
        item.removeAttribute('aria-hidden');
        requestAnimationFrame(() => item.classList.remove('is-filter-hiding'));
      }

      item.querySelectorAll('.allergen-pill').forEach((p) => {
        p.classList.toggle('hit', excluded.has(p.dataset.code));
      });
    });

    chips.forEach((c) => {
      const on = excluded.has(c.dataset.code);
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    pills.forEach((p) => {
      p.setAttribute('aria-pressed', excluded.has(p.dataset.code) ? 'true' : 'false');
    });
    island.chips.forEach((c) => {
      const on = excluded.has(c.dataset.code);
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    const n = excluded.size;
    let text;
    if (n === 0) {
      text = tmplAll.replace('{total}', String(totalItems));
    } else if (n === 1) {
      text = tmplOne
        .replace('{visible}', String(visible))
        .replace('{total}', String(totalItems));
    } else {
      text = tmplMany
        .replace('{visible}', String(visible))
        .replace('{total}', String(totalItems))
        .replace('{n}', String(n));
    }
    countEl.textContent = text;
    if (island.count) island.count.textContent = text;
    noResults.classList.toggle('visible', n > 0 && visible === 0);

    island.badge.textContent = n > 0 ? String(n) : '';
    island.root.classList.toggle('has-filters', n > 0);

    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...excluded])); } catch (e) {}
  }

  function toggleCode(code) {
    if (excluded.has(code)) excluded.delete(code);
    else excluded.add(code);
    apply();
  }

  function clearAll() {
    excluded.clear();
    apply();
  }

  chips.forEach((c) => c.addEventListener('click', () => toggleCode(c.dataset.code)));
  pills.forEach((p) => p.addEventListener('click', () => {
    toggleCode(p.dataset.code);
    if (!islandAutoOpened && !island.root.classList.contains('is-stowed')) {
      islandAutoOpened = true;
      openIsland();
    }
  }));
  island.chips.forEach((c) => c.addEventListener('click', () => toggleCode(c.dataset.code)));
  island.clear.addEventListener('click', clearAll);

  const resetBtn = document.getElementById('reset-filters');
  if (resetBtn) resetBtn.addEventListener('click', clearAll);
  const resetBtn2 = document.getElementById('reset-filters-2');
  if (resetBtn2) resetBtn2.addEventListener('click', clearAll);

  /* ------------ Open/close ------------ */
  function isMobile() {
    return window.matchMedia('(max-width: 640px)').matches;
  }

  function openIsland() {
    if (island.root.classList.contains('is-open')) return;
    island.root.classList.add('is-open');
    island.panel.hidden = false;
    island.backdrop.hidden = false;
    island.fab.setAttribute('aria-expanded', 'true');
    lastFocus = document.activeElement;
    if (isMobile()) {
      island.panel.setAttribute('role', 'dialog');
      island.panel.setAttribute('aria-modal', 'true');
      document.body.classList.add('al-island-lock');
    } else {
      island.panel.setAttribute('role', 'region');
      island.panel.removeAttribute('aria-modal');
    }
    requestAnimationFrame(() => {
      const target = island.panel.querySelector('.al-island-chip.active') || island.close;
      if (target) target.focus();
    });
    document.addEventListener('keydown', onKey);
    island.backdrop.addEventListener('click', closeIsland);
    document.addEventListener('click', onOutsideClick, true);
  }

  function closeIsland() {
    if (!island.root.classList.contains('is-open')) return;
    island.root.classList.remove('is-open');
    island.panel.hidden = true;
    island.backdrop.hidden = true;
    island.fab.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('al-island-lock');
    document.removeEventListener('keydown', onKey);
    island.backdrop.removeEventListener('click', closeIsland);
    document.removeEventListener('click', onOutsideClick, true);
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus(); } catch (e) {}
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); closeIsland(); return; }
    if (e.key !== 'Tab' || !isMobile()) return;
    const f = island.panel.querySelectorAll('button:not([disabled])');
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function onOutsideClick(e) {
    if (isMobile()) return;
    if (island.root.contains(e.target)) return;
    closeIsland();
  }

  island.fab.addEventListener('click', () => {
    if (island.root.classList.contains('is-open')) closeIsland();
    else openIsland();
  });
  island.close.addEventListener('click', closeIsland);

  /* ------------ Scroll-based visibility ------------ */
  function stickyOffset() {
    const header = document.querySelector('.site-header');
    const nav = document.querySelector('.section-nav');
    return (header ? header.offsetHeight : 0) + (nav ? nav.offsetHeight : 0);
  }

  if ('IntersectionObserver' in window) {
    const buildObserver = () => {
      const top = Math.max(60, stickyOffset() + 8);
      return new IntersectionObserver((entries) => {
        const e = entries[0];
        const stow = e.isIntersecting;
        island.root.classList.toggle('is-stowed', stow);
        if (stow && island.root.classList.contains('is-open')) closeIsland();
      }, { threshold: 0, rootMargin: `-${top}px 0px 0px 0px` });
    };
    let io = buildObserver();
    io.observe(filterSection);
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        io.disconnect();
        io = buildObserver();
        io.observe(filterSection);
      }, 180);
    });
  } else {
    island.root.classList.remove('is-stowed');
  }

  /* ------------ Hydrate ------------ */
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) arr.forEach((c) => excluded.add(String(c)));
    }
  } catch (e) {}

  apply();

  /* ------------ Island DOM factory ------------ */
  function buildIsland() {
    const root = document.createElement('div');
    root.className = 'al-island is-stowed';

    const chipsHtml = chips.map((c) => {
      const code = c.dataset.code;
      const label = c.querySelector('.chip-label')?.textContent.trim() || code;
      return `<button class="al-island-chip" type="button" data-code="${code}" aria-pressed="false">
          <svg class="al-ico" aria-hidden="true"><use href="#al-${code}"/></svg>
          <span class="al-island-chip-code">[${code}]</span>
          <span class="al-island-chip-label">${label}</span>
        </button>`;
    }).join('');

    const headerText = filterSection.querySelector('h2')?.textContent.trim() || 'Filter allergens';
    const clearText = (resetBtn && resetBtn.textContent.trim()) || 'Clear';

    root.innerHTML = `
      <button class="al-island-fab" type="button" aria-label="${labelOpen}" aria-expanded="false" aria-controls="al-island-panel">
        <svg class="al-island-fab-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3.5 5.5h17l-6.5 8.2v5.8l-4-2v-3.8L3.5 5.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
        </svg>
        <span class="al-island-badge" aria-hidden="true"></span>
      </button>
      <div class="al-island-backdrop" hidden></div>
      <aside class="al-island-panel" id="al-island-panel" hidden aria-labelledby="al-island-title" role="region">
        <div class="al-island-grip" aria-hidden="true"></div>
        <header class="al-island-head">
          <div class="al-island-heading">
            <p class="al-island-eyebrow">UE · [01]–[14]</p>
            <h3 class="al-island-title" id="al-island-title">${escapeHtml(headerText)}</h3>
          </div>
          <button class="al-island-close" type="button" aria-label="${labelClose}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
        </header>
        <div class="al-island-chips" role="group" aria-label="${escapeHtml(headerText)}">${chipsHtml}</div>
        <footer class="al-island-foot">
          <span class="al-island-count" aria-live="polite"></span>
          <button class="al-island-clear" type="button">${escapeHtml(clearText)}</button>
        </footer>
      </aside>
    `;

    return {
      root,
      fab: root.querySelector('.al-island-fab'),
      badge: root.querySelector('.al-island-badge'),
      panel: root.querySelector('.al-island-panel'),
      backdrop: root.querySelector('.al-island-backdrop'),
      close: root.querySelector('.al-island-close'),
      clear: root.querySelector('.al-island-clear'),
      count: root.querySelector('.al-island-count'),
      chips: Array.from(root.querySelectorAll('.al-island-chip')),
    };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }
})();
