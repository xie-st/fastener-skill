"""分发清单。包含生成器、短配置、所需资源与离线成稿。"""
import argparse
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile

sys.dont_write_bytecode = True
from sync import compile_examples, NAMES
from compose import ROOT

FILES = (
    "SKILL.md", "README.md", "agents/openai.yaml",
    "references/design.md", "references/conventions.md", "references/components.md",
    "references/Catppuccin-LICENSE.txt", "references/file-tree.png",
    *(f"examples/{n}.html" for n in NAMES),
    *(f"examples/source/{n}.json" for n in (*NAMES, "entries", "commute")),
    "scripts/compose.py", "scripts/components.js", "scripts/components.css",
    "scripts/kit.js", "scripts/motion.js", "scripts/presets.json",
    "scripts/sync.py", "scripts/package.py",
    *(f"scripts/views/{v}.html" for v in ("deck","city","study","papers")),
    "scripts/views/terrain.path",
)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path, required=True, help="技能目录之外的 ZIP 路径")
    dest = cli.parse_args().out.resolve()
    if dest.suffix.lower() != ".zip" or ROOT in dest.parents:
        cli.error("请在技能目录之外保存 ZIP")
    for name in FILES:
        path = ROOT / name
        if not path.is_file() or path.is_symlink() or ROOT not in path.resolve().parents:
            cli.error("文件缺失或路径无效 " + name)
    for path, data in compile_examples():
        if path.read_bytes() != data:
            cli.error("请先运行 scripts/sync.py 重建 " + path.name)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=dest.parent, suffix=".zip", delete=False) as tmp:
        staging = Path(tmp.name)
    try:
        with ZipFile(staging, "w", ZIP_DEFLATED, compresslevel=9) as bundle:
            for name in FILES:
                bundle.write(ROOT / name, "fastener/" + name)
        with ZipFile(staging) as bundle:
            if bundle.testzip() is not None:
                cli.error("压缩包校验未通过")
        staging.replace(dest)
        print(dest, len(FILES), "个文件")
    finally:
        if staging.exists():
            staging.unlink()


if __name__ == "__main__":
    main()
