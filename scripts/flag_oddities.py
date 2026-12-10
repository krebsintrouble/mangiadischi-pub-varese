"""
Walk every <article class="item"> in it/menu.html and flag any dish whose
listed allergens include seafood codes (04 Molluschi, 05 Pesce, 08 Crostacei)
without the description mentioning seafood. These are commonly declared
for cross-contamination risk, but worth double-checking with the kitchen.
"""
import re
from pathlib import Path

HTML = Path("N:/mangiadischi/it/menu.html")
SEAFOOD_WORDS = {
    "pesce", "tonno", "acciug", "sardina", "salmone", "gamberi",
    "scampi", "crostac", "mollusc", "frutti di mare", "ostric", "cozz", "vongol",
    "polpo", "seppia", "calamar",
}
CODE_LABELS = {"04": "Molluschi", "05": "Pesce", "08": "Crostacei"}


def main() -> None:
    html = HTML.read_text(encoding="utf-8")
    pattern = re.compile(
        r'<article class="item"[^>]*?data-allergens="([^"]*)"[^>]*?>\s*'
        r'<h3 class="item-name">([^<]+)</h3>\s*'
        r'<p class="item-desc">([^<]+)',
        re.DOTALL,
    )
    for m in pattern.finditer(html):
        codes = {c for c in m.group(1).split(",") if c}
        name = m.group(2).strip()
        desc = m.group(3).strip().lower()
        for code, label in CODE_LABELS.items():
            if code in codes and not any(w in desc for w in SEAFOOD_WORDS):
                print(f"  [{name}] has {code} ({label}) but description mentions no seafood")
                print(f"      -> \"{desc[:120]}\"")


if __name__ == "__main__":
    main()
