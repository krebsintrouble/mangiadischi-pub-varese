"""
Inject allergen icons into the menu pages.

Does five things to each of it/menu.html and en/menu.html:
  1. Inserts an inline SVG symbol sprite (14 icons) right after <body>.
  2. Appends icon-related CSS rules inside the existing <style> block.
  3. Adds an icon <use> element inside every .allergen-pill span.
  4. Rewrites the filter-chips block to printed-card order with icons + labels.
  5. Rewrites the allergen index table to printed-card order with icons.
"""
import re
from pathlib import Path

ROOT = Path("N:/mangiadischi")
IT = ROOT / "it" / "menu.html"
EN = ROOT / "en" / "menu.html"

SPRITE = """<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">
<defs>
<symbol id="al-01" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="7.5" rx="4.2" ry="4.8"/><ellipse cx="12" cy="16.5" rx="4.2" ry="4.8"/><path d="M8.2 11.8c1.3 1 6.3 1 7.6 0"/></g></symbol>
<symbol id="al-02" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17"/><path d="M5 8.5c2.5 1.5 4.5 2 7 2s4.5-.5 7-2"/><path d="M5 15.5c2.5-1.5 4.5-2 7-2s4.5.5 7 2"/></g></symbol>
<symbol id="al-03" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3.5h6v2.5l2 2v10.5c0 1-.7 2-1.8 2H8.8c-1.1 0-1.8-1-1.8-2V8l2-2z"/><path d="M9 11.5h6"/></g></symbol>
<symbol id="al-04" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4C6.5 4 3 10 3 16c0 1.6 1 2.5 2.5 2.5h13c1.5 0 2.5-.9 2.5-2.5 0-6-3.5-12-9-12z"/><path d="M12 4v14.5"/><path d="M6 18l-1-9"/><path d="M18 18l1-9"/><path d="M9 18.5L8 7"/><path d="M15 18.5L16 7"/></g></symbol>
<symbol id="al-05" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12c3-4 7-6 11-6 3.5 0 6.5 2 7 6-0.5 4-3.5 6-7 6-4 0-8-2-11-6z"/><path d="M3 12l-1.5-2.5M3 12l-1.5 2.5"/><circle cx="17" cy="10.5" r="0.9" fill="currentColor" stroke="none"/></g></symbol>
<symbol id="al-06" viewBox="0 0 24 24"><g fill="currentColor"><ellipse cx="7" cy="8" rx="1.8" ry="2.8" transform="rotate(-25 7 8)"/><ellipse cx="14" cy="7" rx="1.8" ry="2.8" transform="rotate(30 14 7)"/><ellipse cx="10" cy="14" rx="1.8" ry="2.8" transform="rotate(15 10 14)"/><ellipse cx="17" cy="15" rx="1.8" ry="2.8" transform="rotate(-20 17 15)"/><ellipse cx="6" cy="17" rx="1.8" ry="2.8" transform="rotate(40 6 17)"/></g></symbol>
<symbol id="al-07" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15C4 8.5 8.5 4 15 4c2.8 0 5 1.8 5 4.5 0 6.5-4.5 11-11 11-2.8 0-5-1.8-5-4.5z"/><circle cx="9" cy="15" r="1.3"/><circle cx="12.5" cy="11.5" r="1.3"/><circle cx="16" cy="8" r="1.3"/></g></symbol>
<symbol id="al-08" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13c0-4.5 4-7.5 9-7.5 3.5 0 6.5 2 8 4.5l-2 2c-1.3-1.3-3-2-5-2"/><path d="M5 13.5c0 3 2.3 5 5 5 2 0 3.6-.8 5-2"/><path d="M18 10l2.5-2.5"/><path d="M3 13l-1.5-1M3 13l-1.5 1.5"/><circle cx="19" cy="10" r="0.7" fill="currentColor" stroke="none"/></g></symbol>
<symbol id="al-09" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21.5V10"/><path d="M12 10c-2.5 0-4.5-1.5-4.5-4 0-.8.6-1.5 1.4-1.5C11 4.5 12 7 12 10z"/><path d="M12 10c2.5 0 4.5-1.5 4.5-4 0-.8-.6-1.5-1.4-1.5C13 4.5 12 7 12 10z"/><path d="M12 15c-2.5 0-4.5-1.5-4.5-4 0-.8.6-1.2 1.4-1.2C11 9.8 12 12 12 15z"/><path d="M12 15c2.5 0 4.5-1.5 4.5-4 0-.8-.6-1.2-1.4-1.2C13 9.8 12 12 12 15z"/><path d="M12 20c-2.5 0-4.5-1.5-4.5-4 0-.8.6-1.2 1.4-1.2C11 14.8 12 17 12 20z"/><path d="M12 20c2.5 0 4.5-1.5 4.5-4 0-.8-.6-1.2-1.4-1.2C13 14.8 12 17 12 20z"/></g></symbol>
<symbol id="al-10" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="8" r="3.5"/><circle cx="16.5" cy="8" r="3.5"/><circle cx="12" cy="16" r="3.5"/></g></symbol>
<symbol id="al-11" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3h4v2.5c0 .5 2.5 1.5 2.5 5V20c0 .8-.7 1.5-1.5 1.5h-6c-.8 0-1.5-.7-1.5-1.5v-9.5c0-3.5 2.5-4.5 2.5-5z"/><path d="M9 11h6"/></g></symbol>
<symbol id="al-12" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 21V9c0-3 2-5 5.5-5s5.5 2 5.5 5v12"/><path d="M6.5 9h11"/><path d="M10 21V9"/><path d="M14 21V9"/></g></symbol>
<symbol id="al-13" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3.5h6"/><path d="M10 3.5v6l-5 9c-.7 1.2.2 2.5 1.6 2.5h10.8c1.4 0 2.3-1.3 1.6-2.5l-5-9v-6"/><path d="M7 15h10"/></g></symbol>
<symbol id="al-14" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="13.5" rx="5.8" ry="7.5"/></g></symbol>
</defs>
</svg>"""

ICON_CSS = """
    /* ============ ALLERGEN ICONS ============ */
    .al-ico {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      display: inline-block;
      vertical-align: middle;
    }
    .chip .al-ico { width: 15px; height: 15px; margin-right: 2px; }
    .allergen-pill {
      gap: 4px;
      padding: 0 8px;
      min-width: 32px;
    }
    .allergen-pill .al-ico { width: 12px; height: 12px; opacity: 0.85; }
    .allergen-table .icon-cell {
      width: 52px;
      text-align: center;
      padding-right: 0;
    }
    .allergen-table .icon-cell svg {
      width: 26px;
      height: 26px;
      color: var(--ink);
    }
"""

# ---------- IT content -----------------------------------------------------

IT_CHIPS = """    <div class="chips" role="group" aria-label="Filtra per allergene">
      <button class="chip" data-code="01" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-01"/></svg><span class="chip-code">[01]</span><span class="chip-label">Arachidi</span></button>
      <button class="chip" data-code="02" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-02"/></svg><span class="chip-code">[02]</span><span class="chip-label">Frutta a guscio</span></button>
      <button class="chip" data-code="03" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-03"/></svg><span class="chip-code">[03]</span><span class="chip-label">Latte</span></button>
      <button class="chip" data-code="04" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-04"/></svg><span class="chip-code">[04]</span><span class="chip-label">Molluschi</span></button>
      <button class="chip" data-code="05" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-05"/></svg><span class="chip-code">[05]</span><span class="chip-label">Pesce</span></button>
      <button class="chip" data-code="06" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-06"/></svg><span class="chip-code">[06]</span><span class="chip-label">Sesamo</span></button>
      <button class="chip" data-code="07" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-07"/></svg><span class="chip-code">[07]</span><span class="chip-label">Soia</span></button>
      <button class="chip" data-code="08" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-08"/></svg><span class="chip-code">[08]</span><span class="chip-label">Crostacei</span></button>
      <button class="chip" data-code="09" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-09"/></svg><span class="chip-code">[09]</span><span class="chip-label">Glutine</span></button>
      <button class="chip" data-code="10" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-10"/></svg><span class="chip-code">[10]</span><span class="chip-label">Lupini</span></button>
      <button class="chip" data-code="11" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-11"/></svg><span class="chip-code">[11]</span><span class="chip-label">Senape</span></button>
      <button class="chip" data-code="12" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-12"/></svg><span class="chip-code">[12]</span><span class="chip-label">Sedano</span></button>
      <button class="chip" data-code="13" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-13"/></svg><span class="chip-code">[13]</span><span class="chip-label">Solfiti</span></button>
      <button class="chip" data-code="14" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-14"/></svg><span class="chip-code">[14]</span><span class="chip-label">Uova</span></button>
    </div>"""

IT_TABLE_BODY = """      <tbody>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-01"/></svg></td><td class="code-cell"><span class="code-badge">01</span></td><td class="name-cell">Arachidi e derivati</td><td class="desc-cell">Salse, oli e preparazioni con arachidi</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-02"/></svg></td><td class="code-cell"><span class="code-badge">02</span></td><td class="name-cell">Frutta a guscio</td><td class="desc-cell">Noci, mandorle, nocciole, pistacchi e derivati</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-03"/></svg></td><td class="code-cell"><span class="code-badge">03</span></td><td class="name-cell">Latte e derivati</td><td class="desc-cell">Formaggi, burro, panna, mozzarella</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-04"/></svg></td><td class="code-cell"><span class="code-badge">04</span></td><td class="name-cell">Molluschi</td><td class="desc-cell">Salse, condimenti e preparazioni ittiche</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-05"/></svg></td><td class="code-cell"><span class="code-badge">05</span></td><td class="name-cell">Pesce</td><td class="desc-cell">Salse e preparazioni con base di pesce</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-06"/></svg></td><td class="code-cell"><span class="code-badge">06</span></td><td class="name-cell">Sesamo</td><td class="desc-cell">Pani, panature e condimenti</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-07"/></svg></td><td class="code-cell"><span class="code-badge">07</span></td><td class="name-cell">Soia</td><td class="desc-cell">Salse di soia, derivati e alcune panature</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-08"/></svg></td><td class="code-cell"><span class="code-badge">08</span></td><td class="name-cell">Crostacei</td><td class="desc-cell">Preparazioni che possono contenere crostacei</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-09"/></svg></td><td class="code-cell"><span class="code-badge">09</span></td><td class="name-cell">Glutine</td><td class="desc-cell">Pane, pinsa, impanature, pasta, farine</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-10"/></svg></td><td class="code-cell"><span class="code-badge">10</span></td><td class="name-cell">Lupini</td><td class="desc-cell">Alcuni salumi e preparazioni vegetali</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-11"/></svg></td><td class="code-cell"><span class="code-badge">11</span></td><td class="name-cell">Senape</td><td class="desc-cell">Maionesi, salse BBQ e marinature</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-12"/></svg></td><td class="code-cell"><span class="code-badge">12</span></td><td class="name-cell">Sedano</td><td class="desc-cell">Brodi, fondi di carne e soffritti</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-13"/></svg></td><td class="code-cell"><span class="code-badge">13</span></td><td class="name-cell">Anidride solforosa e solfiti</td><td class="desc-cell">Vini, aceti e alcune carni conservate</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-14"/></svg></td><td class="code-cell"><span class="code-badge">14</span></td><td class="name-cell">Uova e derivati</td><td class="desc-cell">Maionesi, panature, impasti, pasta fresca</td></tr>
      </tbody>"""

IT_TABLE_HEAD = """      <thead>
        <tr>
          <th class="icon-cell"></th>
          <th class="code-cell">Codice</th>
          <th class="name-cell">Allergene</th>
          <th class="desc-cell">Dove lo trovi</th>
        </tr>
      </thead>"""

# ---------- EN content -----------------------------------------------------

EN_CHIPS = """    <div class="chips" role="group" aria-label="Filter by allergen">
      <button class="chip" data-code="01" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-01"/></svg><span class="chip-code">[01]</span><span class="chip-label">Peanuts</span></button>
      <button class="chip" data-code="02" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-02"/></svg><span class="chip-code">[02]</span><span class="chip-label">Tree nuts</span></button>
      <button class="chip" data-code="03" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-03"/></svg><span class="chip-code">[03]</span><span class="chip-label">Milk</span></button>
      <button class="chip" data-code="04" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-04"/></svg><span class="chip-code">[04]</span><span class="chip-label">Molluscs</span></button>
      <button class="chip" data-code="05" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-05"/></svg><span class="chip-code">[05]</span><span class="chip-label">Fish</span></button>
      <button class="chip" data-code="06" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-06"/></svg><span class="chip-code">[06]</span><span class="chip-label">Sesame</span></button>
      <button class="chip" data-code="07" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-07"/></svg><span class="chip-code">[07]</span><span class="chip-label">Soy</span></button>
      <button class="chip" data-code="08" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-08"/></svg><span class="chip-code">[08]</span><span class="chip-label">Crustaceans</span></button>
      <button class="chip" data-code="09" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-09"/></svg><span class="chip-code">[09]</span><span class="chip-label">Gluten</span></button>
      <button class="chip" data-code="10" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-10"/></svg><span class="chip-code">[10]</span><span class="chip-label">Lupin</span></button>
      <button class="chip" data-code="11" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-11"/></svg><span class="chip-code">[11]</span><span class="chip-label">Mustard</span></button>
      <button class="chip" data-code="12" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-12"/></svg><span class="chip-code">[12]</span><span class="chip-label">Celery</span></button>
      <button class="chip" data-code="13" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-13"/></svg><span class="chip-code">[13]</span><span class="chip-label">Sulphites</span></button>
      <button class="chip" data-code="14" type="button"><svg class="al-ico" aria-hidden="true"><use href="#al-14"/></svg><span class="chip-code">[14]</span><span class="chip-label">Eggs</span></button>
    </div>"""

EN_TABLE_HEAD = """      <thead>
        <tr>
          <th class="icon-cell"></th>
          <th class="code-cell">Code</th>
          <th class="name-cell">Allergen</th>
          <th class="desc-cell">Where you'll find it</th>
        </tr>
      </thead>"""

EN_TABLE_BODY = """      <tbody>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-01"/></svg></td><td class="code-cell"><span class="code-badge">01</span></td><td class="name-cell">Peanuts</td><td class="desc-cell">Sauces, oils and peanut-based preparations</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-02"/></svg></td><td class="code-cell"><span class="code-badge">02</span></td><td class="name-cell">Tree nuts</td><td class="desc-cell">Walnuts, almonds, hazelnuts, pistachios and derivatives</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-03"/></svg></td><td class="code-cell"><span class="code-badge">03</span></td><td class="name-cell">Milk &amp; dairy</td><td class="desc-cell">Cheese, butter, cream, mozzarella</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-04"/></svg></td><td class="code-cell"><span class="code-badge">04</span></td><td class="name-cell">Molluscs</td><td class="desc-cell">Sauces, condiments and seafood preparations</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-05"/></svg></td><td class="code-cell"><span class="code-badge">05</span></td><td class="name-cell">Fish</td><td class="desc-cell">Sauces and fish-based preparations</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-06"/></svg></td><td class="code-cell"><span class="code-badge">06</span></td><td class="name-cell">Sesame</td><td class="desc-cell">Breads, breadings and condiments</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-07"/></svg></td><td class="code-cell"><span class="code-badge">07</span></td><td class="name-cell">Soy</td><td class="desc-cell">Soy sauce, derivatives and some breadings</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-08"/></svg></td><td class="code-cell"><span class="code-badge">08</span></td><td class="name-cell">Crustaceans</td><td class="desc-cell">Preparations that may contain crustaceans</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-09"/></svg></td><td class="code-cell"><span class="code-badge">09</span></td><td class="name-cell">Gluten</td><td class="desc-cell">Bread, pinsa, breading, pasta, flour</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-10"/></svg></td><td class="code-cell"><span class="code-badge">10</span></td><td class="name-cell">Lupin</td><td class="desc-cell">Some cured meats and plant-based preparations</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-11"/></svg></td><td class="code-cell"><span class="code-badge">11</span></td><td class="name-cell">Mustard</td><td class="desc-cell">Mayos, BBQ sauces and marinades</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-12"/></svg></td><td class="code-cell"><span class="code-badge">12</span></td><td class="name-cell">Celery</td><td class="desc-cell">Broths, meat jus and sautés</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-13"/></svg></td><td class="code-cell"><span class="code-badge">13</span></td><td class="name-cell">Sulphur dioxide &amp; sulphites</td><td class="desc-cell">Wines, vinegars and some cured meats</td></tr>
        <tr><td class="icon-cell"><svg aria-hidden="true"><use href="#al-14"/></svg></td><td class="code-cell"><span class="code-badge">14</span></td><td class="name-cell">Eggs</td><td class="desc-cell">Mayos, breadings, batters, fresh pasta</td></tr>
      </tbody>"""


def add_pill_icons(html: str) -> str:
    """
    Transform:
      <span class="allergen-pill" data-code="03">03</span>
    into:
      <span class="allergen-pill" data-code="03"><svg class="al-ico" aria-hidden="true"><use href="#al-03"/></svg>03</span>
    Skips pills that already have an al-ico (idempotent).
    """
    pattern = re.compile(
        r'<span class="allergen-pill" data-code="(\d{2})">(\d{2})</span>'
    )

    def sub(m: re.Match) -> str:
        code, text = m.group(1), m.group(2)
        return (
            f'<span class="allergen-pill" data-code="{code}">'
            f'<svg class="al-ico" aria-hidden="true"><use href="#al-{code}"/></svg>'
            f'{text}</span>'
        )

    return pattern.sub(sub, html)


def inject_sprite(html: str) -> str:
    if "<svg" in html and 'id="al-01"' in html:
        return html  # already injected
    return html.replace("<body>\n", f"<body>\n{SPRITE}\n", 1)


def inject_css(html: str) -> str:
    if "/* ============ ALLERGEN ICONS ============ */" in html:
        return html
    # Append just before closing </style> of the first <style> block
    marker = "    @media (prefers-reduced-motion: reduce) {"
    return html.replace(marker, ICON_CSS + "\n" + marker, 1)


def swap_chips(html: str, new_block: str) -> str:
    # Replace from `<div class="chips"` through its closing `</div>`.
    pattern = re.compile(
        r'    <div class="chips" role="group"[^>]*>.*?    </div>',
        re.DOTALL,
    )
    assert pattern.search(html), "chips block not found"
    return pattern.sub(new_block, html, count=1)


def swap_table(html: str, new_head: str, new_body: str) -> str:
    # Replace the <thead>...</thead> and <tbody>...</tbody> inside allergen-table.
    html = re.sub(
        r"      <thead>.*?      </thead>",
        new_head,
        html,
        count=1,
        flags=re.DOTALL,
    )
    html = re.sub(
        r"      <tbody>.*?      </tbody>",
        new_body,
        html,
        count=1,
        flags=re.DOTALL,
    )
    return html


def process(path: Path, chips: str, thead: str, tbody: str) -> None:
    html = path.read_text(encoding="utf-8")
    html = inject_sprite(html)
    html = inject_css(html)
    html = add_pill_icons(html)
    html = swap_chips(html, chips)
    html = swap_table(html, thead, tbody)
    path.write_text(html, encoding="utf-8")
    print(f"[ok] {path}")


if __name__ == "__main__":
    process(IT, IT_CHIPS, IT_TABLE_HEAD, IT_TABLE_BODY)
    process(EN, EN_CHIPS, EN_TABLE_HEAD, EN_TABLE_BODY)
