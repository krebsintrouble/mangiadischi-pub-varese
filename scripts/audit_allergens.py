"""
Compare the current data-allergens on each dish in it/menu.html against
the authoritative source in `Menù Mangiadischi + Allergeni.txt`.

Source file uses the OLD EU numbering; site uses the NEW printed-card
numbering. We remap OLD→NEW first, then diff.
"""
import re
from pathlib import Path

MAP = {
    "01": "09", "02": "08", "03": "14", "04": "05", "05": "01",
    "06": "07", "07": "03", "08": "02", "09": "12", "10": "11",
    "11": "06", "12": "13", "13": "10", "14": "04",
}

# Map of source dish name (uppercase, as it appears in the text file)
# to the <h3 class="item-name"> text that appears in it/menu.html.
NAME_TO_SITE = {
    "SULTAN OF SWING": "Sultan of Swing",
    "DISCO INFERNO": "Disco Inferno",
    "IL MANGIADISCHI": "Il Mangiadischi",
    "C'E' CHI DICE NO": "C'è Chi Dice No",
    "GRAMIGNA DEL TONI": "Gramigna del Toni",
    "GNOCCHI AL RAGU' DELLA NONNA (DEL TONI)": "Gnocchi al Ragù della Nonna",
    "WE ARE THE CHAMPIONS": "We Are the Champions",
    "BOHEMIAN RHAPSODY": "Bohemian Rhapsody",
    "LITTLE RED ROOSTER": "Little Red Rooster",
    "EVERGREEN": "Evergreen",
    "TUTTO IL RESTO E' NOIA": "Tutto il Resto è Noia",
    "RING OF FIRE": "Ring of Fire",
    "IL FRONTMAN/IL ROCCHETTARO": "Il Frontman",
    "IL CHITARRISTA/IL METALLARO": "Il Chitarrista",
    "IL BASSISTA/ IL JAZZISTA": "Il Bassista",
    "IL BATTERISTA/IL PRODUTTORE/ IL PUNK": "Il Batterista",
    "IL TASTIERISTA/IL FONICO/ L'HIPPIE": "Il Tastierista",
    "AC/DC-/ -ROLLING STONES": "AC/DC",
    "LED ZEPPELIN- / -METALLICA": "Led Zeppelin",
    "GUNS N'ROSES/ -PINK FLOYD": "Guns N' Roses",
    "LITFIBA- / - PFM": "Litfiba",
    "NIRVANA- / THE BEATLES": "Nirvana",
    "POP- -MARGHERITA": "Pop",
    "ROCK- -WURSTEL E PATATINE": "Rock",
    "BLUES- -CRUDO E BUFALA": "Blues",
    "RAGGAE- -NAPOLI": "Reggae",
    "FUNKY- -DIAVOLA": "Funky",
    "VITA SPERICOLATA": "Vita Spericolata",
    "RED HOT CHILI PEPPERS": "Red Hot Chili Peppers",
    "PIPPO BAUDO": "Pippo Baudo",
    "MIKE BUONGIORNO": "Mike Buongiorno",
    "MINA": "Mina",
    "ARETHA FRANKLIN": "Aretha Franklin",
    "SHAKIRA": "Shakira",
    "AMY WINEHOUSE": "Amy Winehouse",
}


def parse_source(txt: str) -> dict[str, list[str]]:
    """Return source_name -> sorted NEW-numbered allergen codes."""
    out: dict[str, list[str]] = {}
    lines = txt.splitlines()
    for i, line in enumerate(lines):
        s = line.strip()
        if not s.startswith("-") or not s.endswith("-"):
            continue
        name = s.strip("-").strip()
        if name.upper() != name:
            continue
        # look ahead up to 5 lines for a digit-dash pattern
        for j in range(i + 1, min(i + 6, len(lines))):
            m = re.fullmatch(r"\s*([0-9]+(?:-[0-9]+)*)[- ]*", lines[j])
            if m:
                old_codes = [c.zfill(2) for c in m.group(1).split("-") if c]
                new_codes = sorted({MAP.get(c, c) for c in old_codes})
                out[name] = new_codes
                break
    return out


def parse_site(html: str) -> dict[str, list[str]]:
    """Return site_item_name -> current sorted allergen codes."""
    out: dict[str, list[str]] = {}
    pattern = re.compile(
        r'<article class="item"[^>]*data-allergens="([^"]*)">\s*'
        r'<h3 class="item-name">([^<]+)',
        re.DOTALL,
    )
    for m in pattern.finditer(html):
        raw = m.group(1).strip()
        name = m.group(2).strip()
        codes = sorted({c.strip() for c in raw.split(",") if c.strip()})
        out[name] = codes
    return out


def main() -> None:
    src_path = next(Path("N:/mangiadischi").glob("Men* Mangiadischi*Allerg*.txt"))
    src_txt = src_path.read_text(encoding="utf-8")
    site_html = Path("N:/mangiadischi/it/menu.html").read_text(encoding="utf-8")

    src = parse_source(src_txt)
    site = parse_site(site_html)

    print(f"Parsed {len(src)} items from source, {len(site)} items from site.")
    print()
    print(f"{'Dish':<38} {'Source (new#)':<28} {'Site now':<28} Match")
    print("-" * 110)

    rows = []
    for src_name, hint in NAME_TO_SITE.items():
        expected = src.get(src_name)
        # find site item whose name starts with hint
        found = None
        for site_name in site:
            if site_name.lower().startswith(hint.lower()):
                found = site_name
                break
        actual = site.get(found) if found else None
        mark = "OK" if expected == actual else "DIFF"
        rows.append((hint, expected, actual, mark))
        exp_s = ",".join(expected) if expected else "?"
        act_s = ",".join(actual) if actual else "?"
        print(f"{hint:<38} {exp_s:<28} {act_s:<28} {mark}")

    diffs = [r for r in rows if r[3] == "DIFF"]
    print()
    print(f"Mismatches: {len(diffs)}/{len(rows)}")


if __name__ == "__main__":
    main()
