"""Package a JSON brief as a self-contained academic slide deck. Python 3.9+."""
import argparse
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def number(x):
    return type(x) in (int, float) and math.isfinite(x)


def validate(d):
    require(isinstance(d, dict) and d.get("title") and isinstance(d.get("pages"), list) and d["pages"], "需要 title 和非空 pages 数组")
    for i, p in enumerate(d["pages"], 1):
        def check(condition, msg):
            require(condition, f"pages 第 {i} 项，{msg}")
        check(isinstance(p, dict) and all(isinstance(p.get(k), str) and p[k].strip() for k in ("chapter","title","type")), "需要 chapter、title、type")
        kind = p["type"]
        if kind == "text":
            lines = p.get("paragraphs")
            check(isinstance(lines,list) and lines and all(isinstance(x,str) for x in lines), "paragraphs 应为非空文本数组")
            continue
        rows = p.get("rows")
        check(isinstance(rows,list) and rows and all(isinstance(r,list) and r for r in rows), "需要二维 rows")
        if kind in ("rank","trend","change"):
            check(isinstance(p.get("unit"),str), "需要 unit，可填空字符串")
        if kind == "table":
            cols=p.get("columns")
            check(isinstance(cols,list) and len(cols)>=2 and all(len(r)==len(cols) for r in rows), "表头与数据列数应一致，至少两列")
            for pair in p.get("highlights",[]):
                check(isinstance(pair,list) and len(pair)==2 and all(type(x) is int and 0<=x<n for x,n in zip(pair,[len(rows),len(cols)])), "高亮坐标越界")
        elif kind == "rank":
            check(len(rows)<=5 and all(len(r)==2 and type(r[1]) is int and r[1]>=0 for r in rows), "点数排名最多五行，数量应为非负整数")
        elif kind == "trend":
            ticks=p.get("ticks")
            check(isinstance(ticks,list) and 2<=len(ticks)<=9 and number(p.get("max")) and p["max"]>0, "需要 2–9 个等间隔刻度和正数 max")
            if "seriesColors" in p:
                palette=p["seriesColors"]
                check(isinstance(palette,list) and len(palette)==len(rows) and all(isinstance(c,str) and re.fullmatch(r"#[0-9a-fA-F]{6}",c) for c in palette), "seriesColors 需为每条曲线提供一个 #RRGGBB 色号")
            focus=p.get("focus",len(ticks)-1)
            check(type(focus) is int and 0<=focus<len(ticks), "focus 超出刻度范围")
            check(len(rows)<=2 and all(len(r)==2 and isinstance(r[1],list) and len(r[1])==len(ticks) and all(number(v) and 0<=v<=p["max"] for v in r[1]) for r in rows), "检查序列数、取值范围和刻度数")
        elif kind == "share":
            cats=p.get("categories")
            check(isinstance(cats,list) and 2<=len(cats)<=4 and len(rows)<=3, "构成图支持 2–4 类，最多三行")
            for r in rows:
                check(len(r)==2 and isinstance(r[1],list) and len(r[1])==len(cats) and all(number(v) and v>0 for v in r[1]) and abs(sum(r[1])-100)<1e-6, "每行均为正数，与类别数一致且合计 100")
        elif kind == "change":
            check(isinstance(p.get("labels"),list) and len(p["labels"])==3, "需要三个标签")
            check(len(rows)<=5 and all(len(r)==3 and all(type(v) is int for v in r[1:]) and r[1]>r[2] for r in rows), "节省量模板最多五行，前值和后值须为整数且前值更大")
        else:
            check(False, f"不支持的页型 {kind}")


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample",action="store_true",help="导出示例 JSON")
    parser.add_argument("file",type=Path)
    parser.add_argument("output",type=Path,nargs="?")
    args=parser.parse_args()
    template=(ROOT/"assets/base.html").read_text(encoding="utf-8")
    head,tag,tail=template.partition('<script type="application/json" id="deck">')
    sample,end,body=tail.partition("</script>")
    if not tag or not end:
        parser.error("基础模板缺少 deck 数据区")
    if args.sample:
        if args.output:
            parser.error("--sample 只需要一个目标路径")
        dest=args.file
        payload=sample.strip()+"\n"
    else:
        if not args.output:
            parser.error("请指定输出 HTML 路径")
        dest=args.output
        try:
            data=json.loads(args.file.read_text(encoding="utf-8-sig"))
            validate(data)
            content=json.dumps(data,ensure_ascii=False,indent=2,allow_nan=False).replace("<",r"\u003c")
        except (ValueError,OSError) as e:
            parser.error(str(e))
        payload=head+tag+"\n"+content+"\n"+end+body
    try:
        with dest.open("x",encoding="utf-8") as out:
            out.write(payload)
    except OSError as e:
        parser.error(str(e))
    print(dest.resolve())


if __name__=="__main__":
    main()
