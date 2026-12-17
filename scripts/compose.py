"""用 fastener 的内置组件或 deck JSON 生成离线 HTML 演示文稿。只需要 Python 标准库。"""
import argparse
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "scripts"
VIEWS = SCRIPTS / "views"
EXAMPLES = ROOT / "examples"
SOURCE = EXAMPLES / "source"


def read(path):
    return path.read_text(encoding="utf-8-sig")


def encoded(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")).replace("<", r"\u003c")


def catalog():
    return json.loads(read(SCRIPTS / "presets.json"))


def background():
    """将同一张等高线图内嵌一次，翻页、缩放与看板滚动均不切换底图。"""
    path = read(VIEWS / "terrain.path").strip()
    return (
        '<!-- 合肥地区等高线由 AWS Terrain Tiles (Terrarium z10) 平滑概化。https://registry.opendata.aws/terrain-tiles/ -->\n'
        '<svg id="terrainMap" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">\n'
        '<path id="terrain" fill="none" stroke="#6c6f85" stroke-width=".8" stroke-linejoin="round" '
        'opacity=".077" d="' + path + '"/>\n</svg>'
    )


def render(view, data, info=None, template=None):
    """先组装视图和依赖，最后一次性插入数据，防止正文被当作占位符。"""
    shell = template if template is not None else read(VIEWS / (view + ".html"))
    parts = {
        "DATA": encoded(data),
        "CATALOG": encoded(info),
        "CSS": '<style id="fastener-css">\n' + read(SCRIPTS / "components.css").rstrip() + '\n</style>',
        "JS": '<script id="fastener-js">\n' + read(SCRIPTS / "components.js").rstrip() + '\n</script>',
    }
    if "@@BACKGROUND@@" in shell:
        parts["BACKGROUND"] = background()
    if view == "deck":
        parts["KIT"] = read(SCRIPTS / "kit.js").rstrip()
        parts["MOTION"] = ""
        if any(p["type"] == "effect" for p in data["pages"]):
            parts["MOTION"] = '<script id="fastener-motion">\n' + read(SCRIPTS / "motion.js").rstrip() + '\n</script>'
    return re.sub(r"@@([A-Z]+)@@", lambda m: parts[m[1]], shell)


def resolve(page, presets, nested=False):
    if isinstance(page, str):
        page = {"use": page}
    if not isinstance(page, dict):
        raise ValueError("请填写组件名或页面对象")
    name = page.get("use")
    if name is not None:
        if name not in presets:
            raise ValueError("未知组件 " + str(name))
        page = {**presets[name], **{k:v for k,v in page.items() if k != "use"}}
    if page.get("type") == "wall":
        if nested:
            raise ValueError("分屏中只能放图表")
        if not isinstance(page.get("panels"), list):
            raise ValueError("分屏需要 panels")
        page = {**page, "panels": [resolve(p, presets, True) for p in page["panels"]]}
    return page



def validate(page, page_index, kinds):
    def require(ok, what):
        if not ok:
            raise ValueError("第 %d 页，%s" % (page_index, what))
    require(isinstance(page, dict), "页面应为一个对象")
    kind = page.get("type")
    require(kind in kinds, "未知类型 " + str(kind))
    require(isinstance(page.get("title"), str) and page["title"].strip(), "缺少 title")
    rows = page.get("rows", [])
    if "pace" in page:
        require(page["pace"] in {"normal", "windows", "intent", "slider", "scatter", "table"},
                "pace 请用 normal、windows、intent、slider、scatter 或 table")
    def number(v):
        return type(v) in (int, float) and math.isfinite(v)
    if kind == "effect":
        effect = page.get("effect")
        sizes = {"question":2, "bounce":0, "reel":2, "relay":2, "join":0, "curtain":1, "outro":3}
        require(effect in sizes or effect == "crowd", "未知特效")
        words = page.get("words", [])
        require(isinstance(words, list) and all(isinstance(v,str) and v.strip() for v in words), "words 应是短句数组")
        if effect == "crowd":
            require(1 <= len(words) <= 21, "词群汇入使用 1–21 个词")
            require(all(type(i) is int and 0 <= i < len(words) for i in page.get("accents", [])), "accents 越界")
        else:
            require(len(words) == sizes[effect], "本效果需要 %d 条 words" % sizes[effect])
        for color in ("tone","to"):
            require(page.get(color, "blue") in {"blue","pink","mint","yellow","lilac","peach"}, "未知高亮颜色")
        require(number(page.get("hold",2.5)) and page.get("hold",2.5) >= 1.5, "hold 至少 1.5 拍")
    if kind == "wall":
        panels = page.get("panels", [])
        require(page.get("mode") in ("scan","remodel"), "mode 请选择 scan 或 remodel")
        require(len(panels) in ((4,) if page["mode"] == "remodel" else (4,16)), "换装使用四屏，扫读可选四屏或十六屏")
        for part in panels:
            require(part["type"] in {"trend","rank","share","change","scatter","pairs"}, "分屏需要可扫读的图表")
            validate(part, page_index, kinds)
    if "hint" in page:
        hint = page["hint"]
        require(isinstance(hint, (str, dict)), "hint 需要文字或提示配置")
        if isinstance(hint, dict):
            require(isinstance(hint.get("text"), str), "hint.text 需为文字")
            require(hint.get("side", "auto") in ("auto", "above", "below", "left", "right"), "hint.side 方向无效")
            require(hint.get("tone", "blue") in ("blue", "pink", "yellow", "mint", "lilac"), "hint.tone 底色无效")
            size, length = hint.get("size", 43), hint.get("seconds", 0)
            require(number(size) and 36 <= size <= 60, "hint.size 应为 36–60")
            require(number(length) and length >= 0, "hint.seconds 应为非负数")
    if "beats" in page:
        require(number(page["beats"]) and page["beats"] > 0, "beats 须为正数")
    if "zoom" in page:
        require(kind in ("trend", "scatter", "table") and number(page["zoom"]) and
                1 <= page["zoom"] <= (1.32 if kind == "trend" else 1.12), "zoom 折线范围 1–1.32，散点和表格范围 1–1.12")
    if "origin" in page:
        xy = page["origin"]
        require(isinstance(xy, list) and len(xy) == 2 and all(number(v) and 0 <= v <= cap
                for v, cap in zip(xy, (1600, 900))), "origin 应为画布内的 [x, y] 坐标")
    if "clicks" in page:
        clicks = page["clicks"]
        require(kind == "options" and isinstance(clicks, list) and clicks and
                all(type(j) is int and 0 <= j < len(rows) for j in clicks), "clicks 需要有效的选项行序号")
    if "cleanup" in page:
        require(kind in {"table","scatter","trend"} and type(page["cleanup"]) is bool, "cleanup 用于表格、折线和散点")
        require(not (kind == "table" and page["cleanup"] and page.get("guide")), "表格精简与自动扫读分开编排")
    if "sync" in page:
        require(kind == "tiles" and type(page["sync"]) is bool, "sync 是分屏图的布尔开关")
    if kind == "handoff":
        require(isinstance(page.get("next"), str) and page["next"].strip(), "高亮交接需要 next 短句")
        require(page.get("axis", "x") in ("x", "y"), "axis 方向应为 x 或 y")
        require(number(page.get("hold", 2.5)) and page.get("hold", 2.5) >= 1, "hold 至少一拍")
    if kind == "scrub":
        require(1 <= len(rows) <= 5, "拖动对比每页可同时放 1–5 行")
        require(all(number(v) and v >= 0 for _, vs in rows for v in vs), "拖动对比需要非负数值")
        if "max" in page:
            require(number(page["max"]) and page["max"] > 0 and
                    all(v <= page["max"] for _, vs in rows for v in vs), "max 必须覆盖全部数值")

    if kind in ("highlight", "list"):
        require(page.get("tone", "blue") in ("blue", "mint", "pink", "yellow", "lilac"), "未知的高亮颜色")
    if kind == "highlight":
        title = page["title"]
        require(isinstance(title, str) and 0 < len(title.strip()) <= 14, "高亮页使用 1–14 个字的短句")
        mark = page.get("mark", title)
        require(isinstance(mark, str) and mark.strip() and mark in title, "mark 须为原文中的连续文字")
        require(isinstance(page.get("expand", False), bool), "expand 是布尔开关")
    if kind == "list":
        require(page.get("layout") in ("row", "column", "grouped", "dropdown"), "请指定列表样式 layout")
        items = page.get("items")
        require(isinstance(items, list) and items, "请提供非空的 items")
        for it in items:
            require(isinstance(it, dict) and isinstance(it.get("label"), str) and it["label"].strip(),
                    "每项需提供 label")
            v = it.get("value")
            require(number(v) or (isinstance(v, str) and v.strip()), "每项需提供 value")
            require(all(isinstance(it.get(k, ""), str) for k in ("group", "detail")), "group 和 detail 需要文字")
        ix = page.get("focus", 0)
        require(type(ix) is int and 0 <= ix < len(items), "focus 超出列表范围")

    if kind == "text":
        require(isinstance(page.get("paragraphs"), list) and page["paragraphs"], "正文需提供 paragraphs")
    if kind == "cursorSplit":
        targets = page.get("targets")
        states = page.get("states", ["之前", "之后"])
        require(isinstance(states, list) and len(states) == 2
                and all(isinstance(v, str) and v.strip() for v in states), "states 需要两个状态名称")
        require(isinstance(targets, list) and 2 <= len(targets) <= 6, "鼠标分身需要 2 到 6 个目标")
        for target in targets:
            require(isinstance(target, dict) and isinstance(target.get("label"), str)
                    and target["label"].strip(), "每个目标需填写 label")
            require(all(type(target.get(k)) in (str, int, float) and str(target[k]).strip()
                        for k in ("before", "after")), "每个目标需填写 before 和 after")

    if kind in {"pairs", "linked"}:
        labels = page.get("labels", [])
        require(isinstance(labels, list) and len(labels) == 2 and all(isinstance(s, str) and s.strip() for s in labels),
                "labels 需要两个系列名称")
        digits = page.get("digits", 0)
        require(type(digits) is int and 0 <= digits <= 3, "digits 为 0 到 3 的小数位数")
    if kind in {"pairs", "units", "pie"}:
        require(isinstance(rows, list) and all(isinstance(r, list) and r and isinstance(r[0], str)
                and r[0].strip() for r in rows), "每行第一项需要名称")
    if kind == "pairs":
        require(2 <= len(rows) <= 3 and all(len(r) in (3, 4) and all(number(v) and v >= 0 for v in r[1:3])
                and (len(r) == 3 or number(r[3])) for r in rows), "对照柱图需要两到三行，每行给名称、两个非负数和可选的增幅")
        if "max" in page:
            require(number(page["max"]) and page["max"] > 0 and all(max(r[1:3]) <= page["max"] for r in rows),
                    "max 必须覆盖两组柱高")
    if kind == "units":
        require(1 <= len(rows) <= 4 and all(len(r) == 2 and type(r[1]) is int and r[1] > 0 for r in rows)
                and sum(r[1] for r in rows) == 100, "百点图需要一到四类正整数，合计 100")
    if kind == "calendar":
        counts = page.get("counts", [])
        require(isinstance(counts, list) and len(counts) == 13 and all(type(n) is int and n >= 0 for n in counts),
                "counts 依次给出 12 个月和往年的非负整数")
        require(str(page.get("year", "")).isdigit() and len(str(page["year"])) == 4, "year 需要四位年份")
        require(type(page.get("focus", -1)) is int and -1 <= page.get("focus", -1) <= 12, "月份序号超出范围")
    if kind in {"pie", "linked"}:
        ticks = page.get("ticks", [])
        require(isinstance(ticks, list) and 2 <= len(ticks) <= 6
                and all(number(t) or isinstance(t, str) and t.strip() for t in ticks), "ticks 需要 2–6 个刻度")
    if kind == "pie":
        total = page.get("total")
        require(number(total) and total > 0, "total 应为正数")
        require(1 <= len(rows) <= 4 and all(len(r) == 2 and isinstance(r[1], list) and len(r[1]) == len(ticks)
                and all(number(v) and v >= 0 for v in r[1]) for r in rows), "轮廓饼图需要一至四组与年份等长的非负数")
        require(all(sum(v) <= total * (1 + 1e-12) for v in zip(*(r[1] for r in rows))), "每年合计不可超过 total")
        require(type(page.get("focus", 0)) is int and 0 <= page.get("focus", 0) < len(ticks), "起始年份序号超出范围")
    if kind == "linked":
        panels = page.get("panels", [])
        require(isinstance(panels, list) and len(panels) == 2, "双图联读需要两个面板")
        for panel in panels:
            require(isinstance(panel, dict) and panel.get("title"), "每张图需要标题")
            ys, values = panel.get("ys", []), panel.get("values", [])
            require(isinstance(ys, list) and len(ys) >= 2 and all(number(v) for v in ys)
                    and all(a < b for a, b in zip(ys, ys[1:])), "ys 需要递增的纵轴刻度")
            require(isinstance(values, list) and len(values) == 2 and all(isinstance(vs, list) and len(vs) == len(ticks)
                    and all(number(v) and ys[0] <= v <= ys[-1] for v in vs) for vs in values),
                    "每张图需要两条与 ticks 等长、位于纵轴范围内的序列")


    if kind == "rank":
        require(rows and all(len(row) == 2 and type(row[1]) is int and row[1] >= 0 for row in rows),
                "排名每行填写名称和非负整数")
    if kind == "change":
        require(len(page.get("labels", [])) == 3 and rows and all(len(row) == 3 for row in rows),
                "前后对比需要三列标签和三列数据")
    if kind == "share":
        columns = len(page.get("categories", []))
        require(1 <= columns <= 4 and rows, "构成图使用一到四个类别")
        for name, values in rows:
            require(len(values) == columns and min(values) >= 0 and abs(sum(values) - 100) < 0.001,
                    str(name) + " 的占比须与类别一一对应且合计 100")
    if kind in {"options", "trend", "tiles", "sliders", "scrub"}:
        ticks = page.get("ticks", [])
        require(len(ticks) >= 2 and rows, "至少要有两个刻度和一组数据")
        require(all(len(r) == 2 and len(r[1]) == len(ticks) for r in rows), "每条序列都要与 ticks 等长")
        require(0 <= page.get("focus", 0) < len(ticks), "focus 超出刻度")
        if kind == "tiles":
            require(len(rows) in (4,16), "四格用 4 行，十六格用 16 行")
        if kind == "trend":
            require(len(rows) <= 3, "折线图同屏最多三组数据，可拆页或使用分格图")
            require(page.get("max", 0) > 0, "请提供正的 max")
            require(all(0 <= x <= page["max"] for _, values in rows for x in values),
                    "数据超出 0 到 max 的绘图区，请检查数值或调整坐标轴")
        for key in ("starts", "ends"):
            if key in page:
                require(len(page[key]) == len(rows) and all(0 <= i < len(ticks) for i in page[key]), key + " 与行或刻度不匹配")
    elif kind == "scatter":
        pts = page.get("points", [])
        require(pts and all(len(p) == 2 for p in pts), "请提供二维点 points")
        require(page.get("xMax", 0) > 0 and page.get("yMax", 0) > 0, "坐标轴上限应为正数")
        require(all(0 <= i < len(pts) for i in page.get("featured", [])), "featured 超出点集")
    elif kind == "table":
        require(rows and page.get("columns") and all(len(r) == len(page["columns"]) for r in rows), "表头与各行列数不一致")
        for r, c in page.get("highlights", []):
            require(0 <= r < len(rows) and 0 <= c < len(page["columns"]), "高亮位置越界")
    elif kind == "outro":
        require(len(page.get("words", [])) == 3 and all(page["words"]), "片尾要有三段文字")
    if page.get("guide"):
        require(len(page["guide"]) >= 2, "自动演示至少需要两个目标")
        require(kind in {"table","trend","scatter","scrub","rank","change","share","pairs","linked"}, "guide 需要可扫读的行或列")
        for target in page["guide"]:
            if kind == "table":
                r, c = target
                require(type(r) is int and type(c) is int and 0 <= r < len(rows) and 0 <= c < len(rows[r]), "演示单元格越界")
            else:
                require(type(target) is int and 0 <= target < len(page["points" if kind == "scatter" else "rows" if kind in {"rank","change","share","pairs"} else "ticks"]), "演示路径的目标越界")



def build(recipe, folder=SOURCE, manual=False):
    """同一入口处理简写、完整页面和成稿的可重建源。"""
    if isinstance(recipe, dict) and "view" in recipe:
        view = recipe["view"]
        if view == "papers":
            records = recipe.get("records")
            if isinstance(records, str):
                records = json.loads(read(folder / records))
            if not isinstance(records, list) or not isinstance(recipe.get("catalog"), dict):
                raise ValueError("看板需要 catalog 和 records")
            return render(view, records, recipe["catalog"])
        if view not in ("study", "city"):
            raise ValueError("未知专用视图 " + str(view))
        return render(view, recipe["data"])
    presets = catalog()
    if isinstance(recipe, (str, dict)) and (isinstance(recipe, str) or "type" in recipe or "use" in recipe):
        recipe = [recipe]
    if isinstance(recipe, list):
        recipe = {"pages": recipe}
    if not isinstance(recipe, dict) or not isinstance(recipe.get("pages"), list) or not recipe["pages"]:
        raise ValueError("请提供非空的 pages")
    pages = [dict(resolve(p, presets)) for p in recipe["pages"]]
    data = {**recipe, "pages": pages}
    if "bpm" in data and (type(data["bpm"]) not in (int,float) or not math.isfinite(data["bpm"]) or data["bpm"] <= 0):
        raise ValueError("bpm 须为正数")
    kinds = {"text"} | {p["type"] for p in presets.values()}
    for i, p in enumerate(pages, 1):
        validate(p, i, kinds)
        if manual:
            p["manual"] = True
            for k in ("guide","clicks","hint","ends"):
                p.pop(k, None)
    data.setdefault("title", pages[0]["title"] if len(pages)==1 else "fastener")
    data.setdefault("toc", len(pages) > 1)
    if data["toc"]:
        for p in pages:
            if not p.get("chapter"):
                p["chapter"] = p["title"]
    return render("deck", data)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("names", nargs="*", help="按顺序填写组件名称")
    cli.add_argument("--list", action="store_true", help="只列出组件名")
    cli.add_argument("--get", metavar="组件名", help="只读取一个组件的配置")
    cli.add_argument("--json", type=Path, help="内容配置")
    cli.add_argument("--out", type=Path, help="生成独立的 HTML")
    cli.add_argument("--manual", action="store_true", help="将页内演示停在完成状态")
    args = cli.parse_args()
    if args.list:
        print("　".join(catalog()))
        return
    if args.get:
        if args.get not in catalog():
            cli.error("未知组件 " + args.get)
        print(json.dumps(catalog()[args.get], ensure_ascii=False, separators=(",",":")))
        return
    if bool(args.names)==bool(args.json) or not args.out:
        cli.error("请指定组件名或 --json，并提供 --out 文件.html")
    if args.out.suffix.lower() != ".html" or ROOT in args.out.resolve().parents:
        cli.error("请选择技能目录外的独立 .html 文件")
    try:
        if args.json:
            result = build(json.loads(read(args.json)), args.json.parent, args.manual)
        else:
            result = build({"note":"演示数据", "pages":args.names}, manual=args.manual)
        args.out.parent.mkdir(exist_ok=True, parents=True)
        args.out.write_bytes(result.encode("utf-8"))
        print(args.out)
    except (KeyError, IndexError, TypeError, ValueError, OSError) as exc:
        cli.error(str(exc))


if __name__ == "__main__":
    main()
