---
name: interactive-html-templates
description: 根据 R-Zero 双语演示和论文审阅看板，制作或修改可离线使用的 HTML 演示、交互图表及论文列表与详情页。
---

# 交互式 HTML 模板

先读[设计原则](references/design.md)。选一个接近目标的案例，复制到交付目录后修改。保留用户已有的内容、版式和交互。

- **演示**用 [R-Zero](examples/r-zero.html)。第 3 页展示投票与奖励，第 7 页比较峰值，第 9 页联动读图。数据在 `script#deck`，双语文案依次写作 `English|中文`。改动页序时同时检查绘图函数、章节入口和表格索引。
- **看板**用[论文审阅](examples/papers.html)。`script#deck` 中每篇论文一条记录，`zh` 和 `en` 是题名，`cn` 和 `abstract` 是摘要，`refs` 记录分类与指标来源。换数据时同步更新分组、时间口径、阅读路线和浏览器存储键。

正式内容以用户材料为准。核实数字、单位、来源与翻译，移除案例中的无关文字。用文本节点写入用户数据。保持单文件离线可用。

交付前在小窗和全屏检查排版。演示要试翻页、双语切换和图表读数。看板要试搜索、筛选、详情返回、收藏和已审。说明未验证的设备或操作。

配色内置于 HTML。仅在维护色表时使用 `python scripts/sync_palette.py --check` 核对 [Catppuccin](https://github.com/catppuccin/catppuccin#-palette)，去掉 `--check` 同步色值。
