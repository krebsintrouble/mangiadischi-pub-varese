"""
Rewrite every dish's data-allergens attribute and pill list in both
it/menu.html and en/menu.html directly from `Menù Mangiadischi + Allergeni.txt`.

The source file is ALREADY in the new printed-card numbering, so codes map 1:1.

After rewriting, run a sanity pass: flag dishes where the Italian description
mentions an ingredient that implies an allergen the source didn't list
(e.g. mozzarella but no 03 Latte, pinsa but no 09 Glutine).
"""
import re
from pathlib import Path

ROOT = Path("N:/mangiadischi")
IT = ROOT / "it" / "menu.html"
EN = ROOT / "en" / "menu.html"

# (source_name_fragment_uppercase, it_h3_prefix, en_h3_prefix)
DISHES = [
    ("SULTAN OF SWING",               "Sultan of Swing",                "Sultan of Swing"),
    ("DISCO INFERNO",                 "Disco Inferno",                  "Disco Inferno"),
    ("IL MANGIADISCHI",               "Il Mangiadischi",                "Il Mangiadischi"),
    ("C'E' CHI DICE NO",              "C'è Chi Dice No",                "C'è Chi Dice No"),
    ("GRAMIGNA DEL TONI",             "Gramigna del Toni",              "Gramigna del Toni"),
    ("GNOCCHI AL RAGU",               "Gnocchi al Ragù della Nonna",    "Grandma's Ragù Gnocchi"),
    ("WE ARE THE CHAMPIONS",          "We Are the Champions",           "We Are the Champions"),
    ("BOHEMIAN RHAPSODY",             "Bohemian Rhapsody",              "Bohemian Rhapsody"),
    ("LITTLE RED ROOSTER",            "Little Red Rooster",             "Little Red Rooster"),
    ("EVERGREEN",                     "Evergreen",                      "Evergreen"),
    ("TUTTO IL RESTO E' NOIA",        "Tutto il Resto è Noia",          "Tutto il Resto è Noia"),
    ("RING OF FIRE",                  "Ring of Fire",                   "Ring of Fire"),
    ("IL FRONTMAN",                   "Il Frontman",                    "The Frontman"),
    ("IL CHITARRISTA",                "Il Chitarrista",                 "The Guitarist"),
    ("IL BASSISTA",                   "Il Bassista",                    "The Bassist"),
    ("IL BATTERISTA",                 "Il Batterista",                  "The Drummer"),
    ("IL TASTIERISTA",                "Il Tastierista",                 "The Keyboardist"),
    ("AC/DC",                         "AC/DC",                          "AC/DC"),
    ("LED ZEPPELIN",                  "Led Zeppelin",                   "Led Zeppelin"),
    ("GUNS N'ROSES",                  "Guns N' Roses",                  "Guns N' Roses"),
    ("LITFIBA",                       "Litfiba",                        "Litfiba"),
    ("NIRVANA",                       "Nirvana",                        "Nirvana"),
    ("POP-",                          "Pop",                            "Pop"),
    ("ROCK-",                         "Rock",                           "Rock"),
    ("BLUES-",                        "Blues",                          "Blues"),
    ("RAGGAE-",                       "Reggae",                         "Reggae"),
    ("FUNKY-",                        "Funky",                          "Funky"),
    ("VITA SPERICOLATA",              "Vita Spericolata",               "Vita Spericolata"),
    ("RED HOT CHILI PEPPERS",         "Red Hot Chili Peppers",          "Red Hot Chili Peppers"),
    ("PIPPO BAUDO",                   "Pippo Baudo",                    "Pippo Baudo"),
    ("MIKE BUONGIORNO",               "Mike Buongiorno",                "Mike Buongiorno"),
    ("-MINA-",                        "Mina",                           "Mina"),
    ("ARETHA FRANKLIN",               "Aretha Franklin",                "Aretha Franklin"),
    ("SHAKIRA",                       "Shakira",                        "Shakira"),
    ("AMY WINEHOUSE",                 "Amy Winehouse",                  "Amy Winehouse"),
]

# For the sanity check: ingredient-substring -> allergen code that MUST be present
INGREDIENT_TO_CODE = [
    # milk/dairy (03)
    (["mozzarella", "formaggio", "burro", "panna", "stracciatella",
      "cheddar", "fontina", "scamorza", "provola", "zola", "grana",
      "maionese", "cream", "cheese"], "03", "Latte / Milk"),
    # gluten (09)
    (["pane ", " pane", "pinsa", "pasta", "gnocchi", "cotoletta",
      "impanat", "panat", "gnocco", "sandwich", "bread", "breaded",
      "bun", "burger", "pizza", "fries"], "09", "Glutine / Gluten"),
    # eggs (14)
    (["uovo", "uova", " egg"], "14", "Uova / Eggs"),
]


def find_source_codes(src_txt: str, name_key: str) -> list[str] | None:
    upper_src = src_txt.upper()
    idx = upper_src.find(name_key.upper())
    if idx < 0:
        return None
    rest = src_txt[idx:]
    for line in rest.splitlines()[1:10]:
        m = re.fullmatch(r"\s*([0-9]+(?:[- ]+[0-9]+)*)[- ]*", line)
        if m:
            raw = re.split(r"[- ]+", m.group(1).strip())
            codes = sorted({c.zfill(2) for c in raw if c})
            return codes
    return None


def build_inner(codes: list[str], label_text: str) -> str:
    pills = "".join(
        f'<span class="allergen-pill" data-code="{c}">'
        f'<svg class="al-ico" aria-hidden="true"><use href="#al-{c}"/></svg>'
        f'{c}</span>'
        for c in codes
    )
    return f'<span class="label">{label_text}</span>\n            ' + \
        "\n            ".join(
            f'<span class="allergen-pill" data-code="{c}"><svg class="al-ico" aria-hidden="true"><use href="#al-{c}"/></svg>{c}</span>'
            for c in codes
        )


def update_dish(html: str, hint: str, codes: list[str], label_text: str) -> tuple[str, int]:
    """Rewrite data-allergens + inner <div class="item-allergens"> for this dish."""
    inner = build_inner(codes, label_text)
    data_attr = ",".join(codes)
    article_re = re.compile(
        r'(<article class="item"[^>]*?data-allergens=")[^"]*("[^>]*?>)([\s\S]*?)(</article>)'
    )
    replaced = {"n": 0}

    def repl(m: re.Match) -> str:
        body = m.group(3)
        h3 = re.search(r'<h3 class="item-name">([^<]+)', body)
        if not h3:
            return m.group(0)
        name = h3.group(1).strip()
        if not name.lower().startswith(hint.lower()):
            return m.group(0)
        new_body = re.sub(
            r'(<div class="item-allergens">)[\s\S]*?(</div>)',
            lambda mm: f'{mm.group(1)}\n            {inner}\n          {mm.group(2)}',
            body,
            count=1,
        )
        replaced["n"] += 1
        return m.group(1) + data_attr + m.group(2) + new_body + m.group(4)

    new_html = article_re.sub(repl, html)
    return new_html, replaced["n"]


def sanity_check(dish: str, desc: str, codes: list[str]) -> list[str]:
    """Return a list of warning strings for implied allergens that are missing."""
    warnings = []
    desc_lower = desc.lower()
    for ingredients, needed_code, label in INGREDIENT_TO_CODE:
        if any(ing in desc_lower for ing in ingredients) and needed_code not in codes:
            found_ing = next(ing for ing in ingredients if ing in desc_lower)
            warnings.append(
                f'  [{dish}] mentions "{found_ing.strip()}" but is missing {needed_code} ({label})'
            )
    return warnings


def main() -> None:
    src_path = next(ROOT.glob("Men* Mangiadischi*Allerg*.txt"))
    src_txt = src_path.read_text(encoding="utf-8")

    it_html = IT.read_text(encoding="utf-8")
    en_html = EN.read_text(encoding="utf-8")

    warnings: list[str] = []
    missing: list[str] = []

    for source_key, it_hint, en_hint in DISHES:
        codes = find_source_codes(src_txt, source_key)
        if codes is None:
            missing.append(f'  source has no codes for "{source_key}"')
            continue

        it_html, n_it = update_dish(it_html, it_hint, codes, "Allergeni")
        en_html, n_en = update_dish(en_html, en_hint, codes, "Allergens")

        if n_it == 0:
            missing.append(f'  IT site missing dish matching hint "{it_hint}"')
        if n_en == 0:
            missing.append(f'  EN site missing dish matching hint "{en_hint}"')

        # sanity pass from the IT description (IT is the authoritative language)
        desc_match = re.search(
            r'<h3 class="item-name">' + re.escape(it_hint)
            + r'[^<]*</h3>\s*<p class="item-desc">([^<]+)',
            it_html,
        )
        if desc_match:
            warnings.extend(sanity_check(it_hint, desc_match.group(1), codes))

    IT.write_text(it_html, encoding="utf-8")
    EN.write_text(en_html, encoding="utf-8")
    print(f"[ok] rewrote {IT}")
    print(f"[ok] rewrote {EN}")

    if missing:
        print("\n--- MISSING DISHES ---")
        for m in missing:
            print(m)

    if warnings:
        print("\n--- POSSIBLE INCONSISTENCIES (ingredient implies allergen not listed) ---")
        for w in warnings:
            print(w)
    else:
        print("\n[sanity] no obvious ingredient/allergen mismatches found.")


if __name__ == "__main__":
    main()
