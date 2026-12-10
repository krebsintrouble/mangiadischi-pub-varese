"""
Sort .allergen-pill spans inside each .item-allergens div by data-code ascending,
so pills display 01, 02, 03... instead of the leftover order from pre-remap.
Preserves surrounding whitespace + the <span class="label">...</span> prefix.
"""
import re
from pathlib import Path

FILES = [
    Path("N:/mangiadischi/it/menu.html"),
    Path("N:/mangiadischi/en/menu.html"),
]

PILL_RE = re.compile(
    r'<span class="allergen-pill" data-code="(\d{2})">.*?</span>'
)


def sort_block(match: re.Match) -> str:
    block = match.group(0)
    pills = PILL_RE.findall(block)  # just the codes, for sorting lookup
    full_pills = list(
        re.finditer(
            r'<span class="allergen-pill" data-code="(\d{2})">.*?</span>', block
        )
    )
    if len(full_pills) < 2:
        return block
    sorted_pills = sorted(full_pills, key=lambda m: m.group(1))
    # Rebuild: strip existing pills, keep everything else, then re-insert sorted pills
    # Strategy: replace the sequence of pills (and the whitespace between them)
    # with the sorted sequence joined by a single space, then normalise.
    first_start = full_pills[0].start()
    last_end = full_pills[-1].end()
    prefix = block[:first_start]
    suffix = block[last_end:]
    joined = "".join(p.group(0) for p in sorted_pills)
    # Preserve original separator style: look between first and second original pills
    between = block[full_pills[0].end() : full_pills[1].start()]
    # Join with the same separator (usually newline + indent, or empty)
    joined = between.join(p.group(0) for p in sorted_pills)
    return prefix + joined + suffix


ITEM_BLOCK_RE = re.compile(
    r'<div class="item-allergens">.*?</div>', re.DOTALL
)


def main() -> None:
    for path in FILES:
        text = path.read_text(encoding="utf-8")
        new = ITEM_BLOCK_RE.sub(sort_block, text)
        if new != text:
            path.write_text(new, encoding="utf-8")
            print(f"[sorted] {path}")
        else:
            print(f"[no change] {path}")


if __name__ == "__main__":
    main()
