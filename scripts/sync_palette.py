"""Embed selected colors from catppuccin/catppuccin in standalone HTML files."""
from argparse import ArgumentParser
from pathlib import Path
import re
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
REV = "d09787dd98ca6fba08af5ef2ae94a7e09f17daca"
UPSTREAM = f"https://raw.githubusercontent.com/catppuccin/catppuccin/{REV}/README.md"
PAGES = ("assets/base.html", "assets/charts.html", "assets/points.html", "examples/city.html")
RAMPS = {"blue": "天蓝", "teal": "薄荷", "mauve": "淡紫", "peach": "杏橙"}
SELECTION = {
    "latte": (*RAMPS, "text", "subtext0", "overlay0", "surface0", "mantle"),
    "mocha": (*RAMPS, "red", "yellow", "base"),
}


def extract(source):
    rows = re.findall(r'circles/(latte|mocha)_(\w+)\.png[^<]*</td>\s*'
                      r'<td>[^<]+</td>\s*<td><code>(#[0-9a-fA-F]{6})</code>', source)
    colors = {}
    for flavor, names in SELECTION.items():
        for name in names:
            matches = [h for f, n, h in rows if f == flavor and n == name]
            if len(matches) != 1:
                raise ValueError(f"Expected one upstream value for {flavor}/{name}")
            colors[f"{flavor}-{name}"] = matches[0].lower()
    # The light reading-point tint is local, not another Catppuccin flavor.
    for name in RAMPS:
        rgb = bytes.fromhex(colors["mocha-" + name][1:])
        colors["light-" + name] = "#" + bytes(round(c * .4 + 255 * .6) for c in rgb).hex()
    return colors


def render(colors):
    css = "\n".join(f"  --ctp-{key}:{value};" for key, value in colors.items())
    style = (f'<style id="catppuccin">\n/* https://github.com/catppuccin/catppuccin/tree/{REV}'
             f' · MIT © Catppuccin */\n:root{{\n{css}\n}}\n</style>')
    table = ["<!-- palette:start -->", "| 色系 | Latte | Mocha | 浅色 | 浅色选中后 |", "|---|---|---|---|---|"]
    for name, label in RAMPS.items():
        row = " | ".join(f"`{colors[key+'-'+name]}`" for key in ("latte", "mocha", "light"))
        table.append(f"| {label} {name.title()} | {row} | `#ffffff` |")
    table.append("<!-- palette:end -->")
    for file in PAGES:
        yield file, r'<style id="catppuccin">.*?</style>', style
    yield "references/design.md", r'<!-- palette:start -->.*?<!-- palette:end -->', "\n".join(table)


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument("--repo", type=Path, help="use a local catppuccin/catppuccin checkout")
    cli.add_argument("--check", action="store_true", help="compare without writing")
    args = cli.parse_args()
    if args.repo:
        source = (args.repo / "README.md").read_text(encoding="utf-8")
    else:
        with urlopen(UPSTREAM, timeout=20) as response:
            source = response.read().decode("utf-8")
    colors = extract(source)
    changes = {}
    for file, pattern, replacement in render(colors):
        p = ROOT / file
        text = p.read_text(encoding="utf-8")
        updated, n = re.subn(pattern, lambda m: replacement, text, flags=re.S)
        if n != 1:
            raise ValueError(f"{file}: expected exactly one palette block")
        if updated != text:
            changes[p] = updated
    if args.check and changes:
        cli.error("Out of sync: " + ", ".join(str(p.relative_to(ROOT)) for p in changes))
    for p, text in changes.items():
        p.write_bytes(text.encode("utf-8"))
    print(f"Catppuccin {REV[:7]}: {len(colors)-len(RAMPS)} upstream colors, "
          f"{len(RAMPS)} local tints, {len(changes)} updated files.")


if __name__ == "__main__":
    main()
