"""Check or refresh the offline color blocks in the two examples."""
from argparse import ArgumentParser
from pathlib import Path
import re
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
REV = "d09787dd98ca6fba08af5ef2ae94a7e09f17daca"
UPSTREAM = f"https://raw.githubusercontent.com/catppuccin/catppuccin/{REV}/README.md"
RAMPS = ("blue", "teal", "mauve", "peach")
SELECTION = {
    "latte": (*RAMPS, "red", "text", "subtext0", "overlay0", "surface0", "mantle"),
    "mocha": (*RAMPS, "red", "yellow", "base"),
}


def palette(source):
    rows = re.findall(r'circles/(latte|mocha)_(\w+)\.png[^<]*</td>\s*'
                      r'<td>[^<]+</td>\s*<td><code>(#[0-9a-fA-F]{6})</code>', source)
    colors = {}
    for flavor, names in SELECTION.items():
        for name in names:
            matches = [h for f, n, h in rows if f == flavor and n == name]
            if len(matches) != 1:
                raise ValueError(f"Expected one upstream value for {flavor}/{name}")
            colors[f"{flavor}-{name}"] = matches[0].lower()
    for name in RAMPS:
        rgb = bytes.fromhex(colors["mocha-" + name][1:])
        colors["light-" + name] = "#" + bytes(round(c * .4 + 255 * .6) for c in rgb).hex()
    css = "\n".join(f"  --ctp-{key}:{value};" for key, value in colors.items())
    return (f'<style id="catppuccin">\n/* https://github.com/catppuccin/catppuccin/tree/{REV}'
            f' · MIT © Catppuccin */\n:root{{\n{css}\n}}\n</style>')


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, help="local catppuccin/catppuccin checkout")
    parser.add_argument("--check", action="store_true", help="verify without writing")
    args = parser.parse_args()
    if args.repo:
        block = palette((args.repo / "README.md").read_text(encoding="utf-8"))
    else:
        with urlopen(UPSTREAM, timeout=20) as response:
            block = palette(response.read().decode("utf-8"))
    changes = {}
    for name in ("r-zero.html", "papers.html"):
        path = ROOT / "examples" / name
        old = path.read_text(encoding="utf-8")
        new, n = re.subn(r'<style id="catppuccin">.*?</style>', lambda _: block, old, flags=re.S)
        if n != 1:
            raise ValueError(f"{name}: expected exactly one palette block")
        if old != new:
            changes[path] = new
    if args.check and changes:
        parser.error("Out of sync: " + ", ".join(p.name for p in changes))
    for path, text in changes.items():
        path.write_bytes(text.encode("utf-8"))
    print(f"Catppuccin {REV[:7]} · 2 examples · {len(changes)} changed")


if __name__ == "__main__":
    main()
