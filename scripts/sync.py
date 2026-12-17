"""从可编辑的配置重建正式示例，或验证现有成稿是否能逐字节复现。"""
import argparse
import json
import sys

sys.dont_write_bytecode = True
from compose import EXAMPLES, SOURCE, build, catalog, read

NAMES = ("fastener-city", "fastener-r-zero", "fastener-papers")


def compile_examples():
    for name in NAMES:
        data = json.loads(read(SOURCE / (name + ".json")))
        yield EXAMPLES / (name + ".html"), build(data, SOURCE).encode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="只核对，不写入")
    args = parser.parse_args()
    presets = catalog()
    for name in presets:
        build([name])
    build(json.loads(read(SOURCE / "commute.json")))
    changed = []
    for path, data in compile_examples():
        if not path.exists() or path.read_bytes() != data:
            changed.append(path.name)
            if not args.check:
                path.write_bytes(data)
    if args.check and changed:
        parser.error("请先运行 scripts/sync.py 重建 " + "、".join(changed))
    print(f"已核对 {len(NAMES)} 份示例、{len(presets)} 个组件配置和通勤案例")


if __name__ == "__main__":
    main()
