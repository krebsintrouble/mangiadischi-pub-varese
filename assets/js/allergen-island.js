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
  const labelExclude = countEl.dataset.labelExclude || 'Exclude';
  const labelInclude = countEl.dataset.labelInclude || 'Include';
  const labelDismiss = countEl.dataset.labelDismiss || 'Close';
  const popIntro = countEl.dataset.popIntro || 'Allergen';
  const labelSeeAll = countEl.dataset.labelSeeAll || 'See the full list';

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
  // the "coming soon" placeholder card is not a dish: keep it out of the counts
  const totalItems = items.filter((i) => !i.classList.contains('placeholder')).length;
  const resetBtn = document.getElementById('reset-filters');
  const resetBtn2 = document.getElementById('reset-filters-2');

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
        item.classList.add('is-filter-hiding');
        item.setAttribute('aria-hidden', 'true');
        // schedule the collapse unless it is already hidden or about to be
        if (!item.hidden && !hideTimers.has(item)) {
          const t = setTimeout(() => {
            hideTimers.delete(item);
            if (item.classList.contains('is-filter-hiding')) item.hidden = true;
          }, FADE_MS + 20);
          hideTimers.set(item, t);
        }
      } else {
        if (!item.classList.contains('placeholder')) visible += 1;
        const t = hideTimers.get(item);
        if (t) { clearTimeout(t); hideTimers.delete(item); }
        if (item.hidden) item.hidden = false;
        item.removeAttribute('aria-hidden');
        // re-check on the next frame: a quick second tap may have hidden it again
        requestAnimationFrame(() => { if (item.getAttribute('aria-hidden') !== 'true') item.classList.remove('is-filter-hiding'); });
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
  pills.forEach((p) => p.addEventListener('click', (e) => {
    e.stopPropagation();
    openPillPopover(p);
  }));
  island.chips.forEach((c) => c.addEventListener('click', () => toggleCode(c.dataset.code)));
  island.clear.addEventListener('click', clearAll);
  if (island.seeAll) {
    island.seeAll.addEventListener('click', (e) => {
      const target = document.getElementById('allergen-index');
      if (!target) return;
      e.preventDefault();
      closeIsland();
      requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  if (resetBtn) resetBtn.addEventListener('click', clearAll);
  if (resetBtn2) resetBtn2.addEventListener('click', clearAll);

  /* ------------ Pill confirmation popover ------------ */
  const pop = buildPillPopover();
  document.body.appendChild(pop.root);
  let popAnchor = null;
  let popLastFocus = null;

  function allergenName(code) {
    const chip = document.querySelector(`.filters .chip[data-code="${code}"] .chip-label`);
    return chip ? chip.textContent.trim() : code;
  }

  function openPillPopover(anchor) {
    const code = anchor.dataset.code;
    popAnchor = anchor;
    popLastFocus = document.activeElement;
    pop.code.textContent = `[${code}]`;
    pop.name.textContent = allergenName(code);
    pop.icon.setAttribute('href', `#al-${code}`);
    const isExcluded = excluded.has(code);
    pop.action.textContent = isExcluded ? labelInclude : labelExclude;
    pop.action.dataset.code = code;
    pop.action.classList.toggle('is-include', isExcluded);
    pop.root.hidden = false;
    positionPopover(anchor);
    requestAnimationFrame(() => pop.close.focus());
    document.addEventListener('keydown', onPopKey);
    document.addEventListener('click', onPopOutside, true);
    window.addEventListener('scroll', closePillPopover, { passive: true, once: true });
    window.addEventListener('resize', closePillPopover, { once: true });
  }

  function closePillPopover() {
    if (pop.root.hidden) return;
    pop.root.hidden = true;
    document.removeEventListener('keydown', onPopKey);
    document.removeEventListener('click', onPopOutside, true);
    window.removeEventListener('scroll', closePillPopover);
    window.removeEventListener('resize', closePillPopover);
    if (popLastFocus && typeof popLastFocus.focus === 'function') {
      try { popLastFocus.focus(); } catch (e) {}
    }
    popAnchor = null;
  }

  function onPopKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); closePillPopover(); }
  }

  function onPopOutside(e) {
    if (pop.root.contains(e.target)) return;
    if (popAnchor && popAnchor.contains(e.target)) return;
    closePillPopover();
  }

  function positionPopover(anchor) {
    const rect = anchor.getBoundingClientRect();
    pop.root.style.visibility = 'hidden';
    pop.root.style.left = '0px';
    pop.root.style.top = '0px';
    const popRect = pop.root.getBoundingClientRect();
    const popW = popRect.width;
    const popH = popRect.height;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const gap = 8;
    let left = rect.left + rect.width / 2 - popW / 2;
    let top = rect.bottom + gap;
    let placement = 'below';
    if (top + popH > vh - 8) {
      top = rect.top - popH - gap;
      placement = 'above';
    }
    if (left < 8) left = 8;
    if (left + popW > vw - 8) left = vw - popW - 8;
    pop.root.dataset.placement = placement;
    pop.root.style.left = `${Math.round(left)}px`;
    pop.root.style.top = `${Math.round(top)}px`;
    pop.root.style.visibility = '';
  }

  pop.close.addEventListener('click', closePillPopover);
  pop.action.addEventListener('click', () => {
    const code = pop.action.dataset.code;
    if (code) toggleCode(code);
    closePillPopover();
  });

  function buildPillPopover() {
    const root = document.createElement('div');
    root.className = 'al-pop';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-labelledby', 'al-pop-title');
    root.hidden = true;
    root.innerHTML = `
      <div class="al-pop-arrow" aria-hidden="true"></div>
      <div class="al-pop-head">
        <span class="al-pop-icon-wrap" aria-hidden="true">
          <svg viewBox="0 0 24 24"><use class="al-pop-icon"/></svg>
        </span>
        <div class="al-pop-text">
          <p class="al-pop-eyebrow">${escapeHtml(popIntro)}</p>
          <p class="al-pop-title" id="al-pop-title">
            <span class="al-pop-code"></span>
            <span class="al-pop-name"></span>
          </p>
        </div>
      </div>
      <div class="al-pop-actions">
        <button class="al-pop-close" type="button">${escapeHtml(labelDismiss)}</button>
        <button class="al-pop-action" type="button"></button>
      </div>
    `;
    return {
      root,
      icon: root.querySelector('.al-pop-icon'),
      code: root.querySelector('.al-pop-code'),
      name: root.querySelector('.al-pop-name'),
      close: root.querySelector('.al-pop-close'),
      action: root.querySelector('.al-pop-action'),
    };
  }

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
        <a class="al-island-seeall" href="#allergen-index">
          <span>${escapeHtml(labelSeeAll)}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </a>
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
      seeAll: root.querySelector('.al-island-seeall'),
    };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }
})();
