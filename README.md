# 交互式 HTML 模板

用于演示、读图和查表的中文设计规范与组件。每份演示都是一个独立的 HTML 文件，用浏览器打开即可离线使用。

[下载完整模板包](https://github.com/xie-st/interactive-html-templates/archive/refs/heads/main.zip)　·　[设计原则](references/design.md)　·　[数据格式](references/data.md)

![趋势图在 18 点同时标出工作日 94 千人次和周末 60 千人次，两条线的圆心分别为浅蓝和浅青绿](examples/trend.png)

## 设计原则如何落到图上

- **认知带宽**　上图只标出一个时刻的两组读数。想比较傍晚的客流，视线不用在两排数字间来回找。
- **动效**　鼠标在刻度附近轻微晃动，读数保持稳定。朝下一刻度移动时，色块先跟随，再滑到目标位置。
- **交互**　同一时刻的点共用粉色外圈。圆心沿各自色系变浅一档，原色已是最浅档时才变白。指针移开后，图表回到默认读数。

## 从哪里开始

| 文件 | 用途 |
| --- | --- |
| [基础模板](assets/base.html) | 编辑目录、正文、表格和四类图表，目录随章节自动生成 |
| [常用图表](assets/charts.html) | 分别试用排名、趋势、构成、前后对比。上图取自第 2 页 |
| [读数点](assets/points.html) | 对照四个色系的原色、选中状态和实际小点 |
| [八页示例](examples/city.html) | 对照设计原则中的页码，查看表格、时间轴、散点和点阵的完整布局 |
| [技能说明](SKILL.md) | 使用 Codex 制作或修改同风格的汇报 |

解压后打开任意 HTML 文件。用方向键或 WASD 翻页。图表获得焦点后，用上下键逐项读数，按 Esc 退出。

## 换成自己的数据

复制 `assets/base.html`，编辑文件开头 `script#deck` 里的 JSON。也可以修改 [城市出行示例](examples/commute.json)，在仓库根目录用 Python 3.9 或更高版本生成新文件。

```sh
python scripts/build.py examples/commute.json report.html
```

脚本只使用 Python 标准库。输出路径已存在时，脚本会保留原文件并提示换用新路径。生成后请核对文字、单位与数据来源。

## 配色

颜色直接取自 [catppuccin/catppuccin](https://github.com/catppuccin/catppuccin#-palette)。章节标记用 Mocha，彩色曲线用 Latte。读数点的浅色档由模板混入白色生成，具体规则见 [设计原则](references/design.md#配色来源)。

HTML 内置色表，演示和生成文稿均无需联网。维护模板时，可运行以下命令核对[上游版本](https://github.com/catppuccin/catppuccin/tree/d09787dd98ca6fba08af5ef2ae94a7e09f17daca)。去掉 `--check` 即可同步模板和设计文档。使用本地检出的上游仓库时，加上 `--repo 路径`。

    python scripts/sync_palette.py --check

[Catppuccin 授权说明](references/Catppuccin-LICENSE.txt)

## 字体与素材

模板优先使用华文中宋、思源宋体和 MiSans，未安装时由浏览器回退。仓库不附带字体文件。

图表采用演示数据。四类图表的表达方式参考 Lieflat Charts（躺在废墟里），等高线底纹根据 [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的合肥区域高程数据绘制。
