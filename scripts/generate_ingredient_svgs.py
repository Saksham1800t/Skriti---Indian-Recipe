"""Generate the uniform 24x24 flat ingredient SVGs in assets/ingredients/.

Hand-drawn SVGs extracted from prototype/skriti.html are kept untouched. Every other catalog icon
(`icon: "template:colorA:colorB"` in catalog_dsl.py) is rendered from a small set of flat templates
so Android and iOS draw identical, crisp food artwork with zero platform emojis.

Run:  python -X utf8 scripts/generate_ingredient_svgs.py
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "ingredients"
HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">'


def darken(hex6: str, f: float = 0.72) -> str:
    r, g, b = (int(hex6[i : i + 2], 16) for i in (0, 2, 4))
    return "{:02X}{:02X}{:02X}".format(int(r * f), int(g * f), int(b * f))


def bowl(a, b):  # spice bowl: a = bowl, b = heap
    return f'<path d="M4 14h16a8 8 0 0 1-16 0z" fill="#{a}"/><path d="M5.5 14c1.5-4.5 11.5-4.5 13 0H5.5z" fill="#{b}"/>'


def jar(a, b):  # flour / powder jar
    return (
        f'<path d="M6 7h12l1.5 12a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2L6 7z" fill="#{a}" stroke="#{darken(b, 1) if a == b else b}" stroke-width="1.4"/>'
        f'<path d="M8 7V5h8v2" stroke="#{b}" stroke-width="1.4" fill="none"/>'
    )


def bottle(a, b):
    return (
        f'<path d="M9 4h6l1 4v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l1-4z" fill="#{a}" stroke="#{darken(a, .6)}" stroke-width="1.3"/>'
        f'<rect x="9.5" y="3" width="5" height="2" rx="0.5" fill="#{b}"/><rect x="8.5" y="11" width="7" height="4" fill="#FEF3C7" opacity="0.9"/>'
    )


def herb(a, b):  # bunch of leaves on a stem
    return (
        f'<path d="M12 20V9" stroke="#{a}" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="7" r="3" fill="#{a}"/>'
        f'<circle cx="8" cy="10.5" r="2.6" fill="#{b}"/><circle cx="16" cy="10.5" r="2.6" fill="#{b}"/>'
        f'<circle cx="9" cy="14.5" r="2.2" fill="#{a}"/><circle cx="15" cy="14.5" r="2.2" fill="#{a}"/>'
    )


def round_(a, b):  # tomato-like round veg with a leafy cap
    return (
        f'<circle cx="12" cy="13.5" r="7.5" fill="#{a}"/>'
        f'<path d="M12 6c-1.5-2-4-2-5-1 2 .5 3.5 1.8 4 3 1-1.2 2.5-2.5 5-3-1-1-2.5-1-4 1z" fill="#{b}"/>'
        f'<path d="M12 4v3" stroke="#{darken(b)}" stroke-width="1.6" stroke-linecap="round"/>'
        f'<ellipse cx="9.2" cy="11" rx="1.3" ry="2.2" transform="rotate(-25 9.2 11)" fill="#FFFFFF" opacity="0.35"/>'
    )


def long_(a, b):  # carrot / okra style elongated veg
    return (
        f'<ellipse cx="12" cy="13" rx="3.6" ry="9" transform="rotate(40 12 13)" fill="#{a}" stroke="#{darken(a, .6)}" stroke-width="1.1"/>'
        f'<path d="M17.5 7.5L20 4.5M17.5 7.5L21 7.5" stroke="#{b}" stroke-width="1.6" stroke-linecap="round"/>'
    )


def leaf(a, b):
    return (
        f'<path d="M5 19C4 10 10 4 20 4c0 10-6 16-15 15z" fill="#{a}" stroke="#{darken(a, .7)}" stroke-width="1.2"/>'
        f'<path d="M5 19C9 14 13 10 17 7" stroke="#{b}" stroke-width="1.3" stroke-linecap="round" fill="none"/>'
    )


def grain(a, b):  # bowl of grains: a = grains, b = bowl
    return (
        f'<path d="M4 13h16a8 8 0 0 1-16 0z" fill="#{b}" stroke="#{darken(b, .7)}" stroke-width="1"/>'
        f'<path d="M5.5 13c1.5-5 11.5-5 13 0H5.5z" fill="#{a}" stroke="#{darken(a, .8)}" stroke-width="1"/>'
    )


def nut(a, b):
    return (
        f'<path d="M9 6c4.5 0 7.5 3 7.5 7 0 3.2-2.2 5.5-4.8 5.5-1.5 0-2.5-1-2.5-2.2 0-1.5 1.8-2 1.8-3.8 0-1.8-1.5-2.8-3.2-2.8-1.3 0-2.3-1-2.3-2C5.5 6.6 7 6 9 6z" fill="#{a}" stroke="#{b}" stroke-width="1.3"/>'
    )


def block(a, b):
    return (
        f'<ellipse cx="12" cy="17" rx="9.5" ry="3.5" fill="#E2E8F0"/>'
        f'<path d="M6 10l6-3 6 3v5l-6 3-6-3v-5z" fill="#{a}" stroke="#{b}" stroke-width="1.3"/><path d="M6 10l6 3 6-3" stroke="#{b}" stroke-width="1.2" fill="none"/>'
    )


def drop(a, b):
    return (
        f'<path d="M12 3c3.5 4.2 6 7 6 10.2a6 6 0 0 1-12 0C6 10 8.5 7.2 12 3z" fill="#{a}" stroke="#{b}" stroke-width="1.4"/>'
        f'<path d="M9 13.5c0 1.8 1.2 3 3 3.3" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="0.8"/>'
    )


def fruit(a, b):
    return (
        f'<circle cx="12" cy="13.5" r="7.5" fill="#{a}"/><path d="M12 6.5c0-2 1.5-3.2 3.5-3.5-.2 2-1.5 3.3-3.5 3.5z" fill="#{b}"/>'
        f'<path d="M12 6.5V8.5" stroke="#{darken(b)}" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="9" cy="11.5" rx="1.2" ry="2.4" transform="rotate(-20 9 11.5)" fill="#FFFFFF" opacity="0.3"/>'
    )


def meat(a, b):  # drumstick: a = meat, b = bone
    return (
        f'<path d="M15.5 4.5c3 0 5 2.2 5 5 0 3.5-3.5 5.5-6.5 5.5l-1-1c-.5-3 0-6.5 2.5-9.5z" fill="#{a}" stroke="#{darken(a, .6)}" stroke-width="1.2"/>'
        f'<path d="M13 14.5L6.5 19" stroke="#{b}" stroke-width="2.4" stroke-linecap="round"/><circle cx="5.3" cy="19.8" r="1.6" fill="#{b}"/><circle cx="7.6" cy="20.6" r="1.4" fill="#{b}"/>'
    )


def egg(a, b):
    return (
        f'<path d="M12 3c3.6 0 6.5 5.5 6.5 10a6.5 6.5 0 0 1-13 0C5.5 8.5 8.4 3 12 3z" fill="#{a}" stroke="#D6B98C" stroke-width="1.3"/>'
        f'<circle cx="12" cy="14" r="3" fill="#{b}"/>'
    )


def fish(a, b):
    return (
        f'<path d="M3 12c3-5 9-6 13-2l5-3.5v11L16 14c-4 4-10 3-13-2z" fill="#{a}" stroke="#{darken(a, .6)}" stroke-width="1.2"/>'
        f'<circle cx="7.5" cy="11" r="1" fill="#1E293B"/><path d="M11 9.5c1 1.2 1 3.2 0 4.5" stroke="#{b}" stroke-width="1.2" fill="none" stroke-linecap="round"/>'
    )


TEMPLATES = {
    "bowl": bowl, "jar": jar, "bottle": bottle, "herb": herb, "round": round_, "long": long_, "leaf": leaf,
    "grain": grain, "nut": nut, "block": block, "drop": drop, "fruit": fruit, "meat": meat, "egg": egg, "fish": fish,
}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    catalog = json.loads((ROOT / "scripts" / "aliases.json").read_text(encoding="utf-8"))
    made, kept, missing = 0, 0, []
    for ing in catalog["ingredients"]:
        key, spec = ing["key"], ing["icon"]
        path = OUT / f"{key}.svg"
        if spec is None:
            if path.exists():
                kept += 1
            else:
                missing.append(key)
            continue
        tpl, a, b = spec.split(":")
        svg = HEAD + TEMPLATES[tpl](a.upper(), b.upper()) + "</svg>"
        path.write_text(svg, encoding="utf-8")
        made += 1
    # Neutral fallback for anything unknown at runtime.
    (OUT / "_fallback.svg").write_text(
        HEAD + '<circle cx="12" cy="12" r="8" fill="#F0DFD9" stroke="#85736E" stroke-width="1.4"/><path d="M9 12h6M12 9v6" stroke="#85736E" stroke-width="1.6" stroke-linecap="round"/></svg>',
        encoding="utf-8",
    )
    print(f"generated {made}, kept hand-drawn {kept}, missing {missing}")
    if missing:
        raise SystemExit("catalog entries with icon '-' have no prototype SVG: " + ", ".join(missing))


if __name__ == "__main__":
    main()
