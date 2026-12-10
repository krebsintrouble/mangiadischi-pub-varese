"""
One-off remap of allergen codes in the IT and EN menu pages to match the
printed allergen card used at the pub.

OLD numbering (EU standard order) -> NEW numbering (printed-card order).
"""
import re
from pathlib import Path

MAP = {
    "01": "09",  # Glutine / Gluten
    "02": "08",  # Crostacei / Crustaceans
    "03": "14",  # Uova / Eggs
    "04": "05",  # Pesce / Fish
    "05": "01",  # Arachidi / Peanuts
    "06": "07",  # Soia / Soy
    "07": "03",  # Latte / Milk
    "08": "02",  # Frutta a guscio / Tree nuts
    "09": "12",  # Sedano / Celery
    "10": "11",  # Senape / Mustard
    "11": "06",  # Sesamo / Sesame
    "12": "13",  # Solfiti / Sulphites
    "13": "10",  # Lupini / Lupin
    "14": "04",  # Molluschi / Molluscs
}

FILES = [
    Path("N:/mangiadischi/it/menu.html"),
    Path("N:/mangiadischi/en/menu.html"),
]


def remap_data_code(match: re.Match) -> str:
    old = match.group(1)
    return f'data-code="{MAP.get(old, old)}"'


def remap_data_allergens(match: re.Match) -> str:
    raw = match.group(1).strip()
    if not raw:
        return 'data-allergens=""'
    codes = [c.strip() for c in raw.split(",") if c.strip()]
    new_codes = sorted({MAP.get(c, c) for c in codes})
    return f'data-allergens="{",".join(new_codes)}"'


def sync_pill_text(html: str) -> str:
    """
    After data-code is remapped, the visible pill text (which previously
    equalled the old code) is out of sync. Rewrite the inner text to match.
    """
    pattern = re.compile(
        r'(<span class="allergen-pill" data-code=")(\d{2})(">)\d{2}(</span>)'
    )
    return pattern.sub(r"\1\2\3\2\4", html)


def main() -> None:
    for path in FILES:
        text = path.read_text(encoding="utf-8")
        before = text

        text = re.sub(r'data-code="(\d{2})"', remap_data_code, text)
        text = re.sub(r'data-allergens="([0-9,\s]*)"', remap_data_allergens, text)
        text = sync_pill_text(text)

        if text != before:
            path.write_text(text, encoding="utf-8")
            print(f"[rewrote] {path}")
        else:
            print(f"[no change] {path}")


if __name__ == "__main__":
    main()
