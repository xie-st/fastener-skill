# fastener 组件使用方法

[选用组件](#选用组件)　[列表](#列表)　[高亮](#高亮)　[页面字段](#页面字段)　[动效组件](#动效组件)　[双语演示](#双语演示)　[论文看板](#论文看板)

## 选用组件

制作新稿先读[通勤案例](../examples/source/commute.json)。用 `python scripts/compose.py --list` 列出可用名称，用 `python scripts/compose.py --get 折线` 查看单个组件。只需读取与当前任务有关的配置。

- 页面写成组件名，直接采用对应配置。写成 `{"use":"折线", ...}` 时，页面字段替换同名默认值，数组整体替换。更换数据时一并核对单位、范围、初始位置、路径、图注和结论。
- 提供完整的 `type` 与数据可避免继承示例内容。示例见[城市空间与出行](../examples/source/fastener-city.json)的 `data.charts`。参数下标从 0 起，正文页码从 01 起。
- 多页稿用 `pages` 给出顺序。默认生成独立的 00 页。右上角只列章节名称与正文起始页码。`chapter` 相同的页面共用入口，省略时用该页标题。只有明确要求省略目录时才设置 `toc: false`。正文右下角常驻当前页码，目录页右下角留空。`title` 是原题，`summary` 交代结论，`note` 标单位和出处。
- 演示用滚轮、方向键或空格翻页。按 `0` 或 `Home` 回到目录，`End` 到末页，`R` 重播本页动作，`G` 开关参考线。其他按键见[翻页手势](conventions.md#常用图表的翻页手势)。组件预设和组装命令只供制作时使用。

在技能目录运行，成稿放在工作目录。输出不依赖技能目录、脚本或联网服务。

```sh
python scripts/compose.py --json examples/source/commute.json --out ../commute.html
python scripts/compose.py --json ../deck.json --manual --out ../manual.html
```

## 列表

同一组 `items` 可以切换四种布局。

| 样式 | `layout` | 操作 |
| --- | --- | --- |
| 横向列表 | `row` | 并排显示，选中一项更新下方内容 |
| 纵向列表 | `column` | 逐行选择，右侧显示详情 |
| 分组列表 | `grouped` | 按 `group` 排列，每组共用一个组名。未分组项归入「其他」 |
| 下拉列表 | `dropdown` | 点当前项展开，方向键预选，回车确定或 Esc 取消 |

页面类型为 `list`。`field` 是列表名称，`items` 每项用 `label` 写名称、`value` 写数值或短文本，`detail` 写说明，`group` 写组名。`tone` 控制字头标记。原有「选项」同时使用横排与下拉，适合分别选择系列和时段，字段见[页面字段](#页面字段)。

在现有 HTML 内单独使用时，调用 `Fastener.list(host, settings, (index, item) => …)`。`host` 为容器元素，`settings` 接收上述字段，纯选项也可直接给 `items` 传字符串数组。返回对象的 `select(index)` 只更新选中项，用户确认才触发回调。`destroy()` 移除控件和监听。

## 高亮

按原文中的连续文字设置标记。共用组件会识别链接、按钮和可操作的选项，只有已有高亮的可点击文字才在悬停或键盘聚焦时稍微伸长。静态标注保持原宽。`expand` 显式开启后，点选展开到整段标记，再次点选收回。

| 字段 | 填法 |
| --- | --- |
| `type`、`title` | `highlight` 与原文，最多 14 字 |
| `mark` | 标出原文中第一次出现的这一段。省略时从句首开始 |
| `tone` | `blue`、`mint`、`lilac`、`yellow`、`pink` |
| `expand` | 允许展开时用 `true`，始终只标字头时用 `false` |
| `manual` | `true` 直接显示稳定状态 |

给已有文字加标记时，把目标文字放在独立的 `span`，调用 `Fastener.highlight(span, {tone: 'mint', active: true})`。再次调用并设 `active: false` 可撤下标记。该方法只负责显示，列表负责处理选择。尺寸与层次见[颜色与高亮](conventions.md#颜色与高亮)。

## 页面字段

索引从 0 开始。折线、滑块、选项和多格图共用 `ticks` 与 `rows`。每行格式为 `["系列名", [数值, 数值]]`，数值个数与刻度数相同。

| 组件 | type | 要改的字段 |
| --- | --- | --- |
| 标题 | `title` | `title` 单独入场，`next` 指定后续短句，`hold` 指定间隔拍数 |
| 折线 | `trend` | 1–3 组数据，`max` 为上限，`focus` 为初始刻度，`unit` 为单位。[图表读数](conventions.md#图表读数) |
| 滑块 | `sliders` | `starts` 和 `ends` 为每行的起止刻度。省略 `ends` 后手动读数 |
| 表格 | `table` | `columns` 为表头，`rows` 为数据行。用 `highlights` 列出重点坐标，如 `[[0,2]]`，表头不计入行号 |
| 散点 | `scatter` | `points` 为坐标对，`featured` 为重点点序号。设置 `xLabel`、`xUnit`、`xMax` 及对应纵轴字段 |
| 选项、月份筛选 | `options` | `rows` 行名为并列选项，`field` 为下拉列表名称，`ticks` 为可选项 |
| 排名 | `rank` | 每行给出名称和数量，按行读数 |
| 构成 | `share` | `categories` 对应每行的占比数组，每行合计 100 |
| 前后 | `change` | `labels` 为三列名称，数据行按对象、原值、现值排列。差额为原值减现值 |
| 对照柱图 | `pairs` | `labels` 为两组名称。`rows` 填 2–3 行，每行依次为名称、两组数值和可选的增幅百分数。`max` 控制上限，`digits` 控制小数位 |
| 轮廓饼图 | `pie` | `ticks` 填 2–6 个年份，`rows` 填 1–4 组数量。`total` 为各年共用的分母，未分配部分自动补足，`rest` 命名余量，`focus` 指定起始年份序号 |
| 百点图 | `units` | `rows` 每行填名称和正整数，最多四类，合计 100。`unit` 写数量单位 |
| 月份筛选 | `calendar` | `year` 填四位年份。`counts` 依次填 1 至 12 月和往年的数量。`focus` 取 −1 显示全部，0–11 选月份，12 选往年 |
| 双图联读 | `linked` | `ticks` 为 2–6 个共用刻度，`labels` 为两条线的名称。`panels` 放两张图，各填 `title`、递增纵轴刻度 `ys` 和两组与刻度等长的 `values`。`digits` 控制小数位 |
| 四格、十六格 | `tiles` | 4 或 16 行等长序列，分屏后各图独立读数 |
| [鼠标分身](#鼠标分身) | `cursorSplit` | `origin` 为分身起点，`targets` 列出并行目标，`beats` 控制总拍数 |
| 片尾 | `outro` | `words` 为三段短语，可加 `location`。按短语顺序播放 |

正文页用 `type: "text"` 与字符串数组 `paragraphs`。

## 动效组件

页内特效按本页节拍运行一次。每种完整动作只保留最后两遍。读者继续留在当页，翻页或切换数据时停止旧动作。下表各项均可通过 `use` 调用。

| 组件 | 适用页面 | 参数 |
| --- | --- | --- |
| 随行文字 | 任何带演示指针的组件 | `hint` 写短句或文字配置，`pace` 选速度。折线、表格和散点要同时给出 `guide` |
| 顺序点选 | `options` | `clicks` 按顺序列出要点选的行序号，`origin` 可指定起点。抵达后切换当前项 |
| 拖动对比 | `scrub` | `ticks` 和 `rows` 沿用折线格式。1–5 行共用一个滑块，`guide` 填经过的刻度，`focus` 为起点。可设 `unit`、`max` |
| 局部推近 | `trend`、`scatter`、`table` | 在 `guide` 上加 `zoom`。折线最高 1.32 倍，散点和表格最高 1.12 倍。设 1 关闭。结束或接手时恢复原位 |
| 高亮交接 | `handoff` | `title` 和 `next` 分别填两句文字，`hold` 设交接前的拍数。`axis` 取 `x` 从右进入，取 `y` 从下进入 |
| 逐项精简 | `table` | `cleanup: true` 依次去掉表格底色和边线，保留原始重点。与 `guide` 分开编排 |
| 多图联读、双图联读 | `tiles` | `sync: true` 让四格或十六格同步读取同一刻度。关闭后各图独立操作 |

### 片内特效

下列效果来自同一套分镜时序。只在内容需要时选用。独立标题用 `title`，其他文字用 `words` 数组。动作时间由 `beats` 给出，未填时沿用原节拍。普通演示翻页始终左右交接。

| 组件名 | 参数与作用 |
| --- | --- |
| 问答接力 | `title` 是问题，`words` 是前后两段回答。高亮从第一段跳到第二段 |
| 高亮起跳、高亮合拢 | 只填 `title`。分别表现蓄力与回落、两段标记合为一块 |
| 标题滚轮 | 主标题收至左侧，`words` 的两个短语在右侧轮换。字头高亮随轮换弯曲回弹 |
| 场景接力 | 两个 `words` 依次推入，原题随碰撞让位，高亮跟到新词 |
| 词群汇入 | `words` 给 1–21 个短词，`accents` 选少数词的下标。四组依次让位 |
| 横向揭页 | `words` 给一个新标题。两页沿同一方向扫过，交接处使用互补遮罩 |
| 撞边上提 | `words` 给三段文字。高亮经过各段，在末字右沿压缩、上提，正文停稳 |
| 折线换装、散点精简 | 沿用折线或散点数据。`cleanup: true` 先撤标注和网格。散点还会合并两个零点，再按 `guide` 读数 |
| 四屏换装、多屏扫读 | `panels` 填组件名或页面配置。换装用 4 张图，扫读用 4 或 16 张。可用排名、折线、前后、构成、散点和对照柱图 |

前八种为 `type: effect`，`tone` 设起始色。问答、滚轮、场景和词群可用 `hold` 调整主标题停留拍数。四屏换装与扫读用实际图表重新绘制，保留分屏、分身与错时扫读，不依赖原片或图片。

### 路径与播放

`deck.bpm` 设全篇拍速，`beats` 设本段拍数。`guide` 至少给两个目标，折线、拖动对比、对照柱图和双图联读填刻度或列序号，排名、构成和前后填行序号，散点填样本序号，表格填行列对。`pace` 选局部档位，倍率见[指针速率与随行文字](conventions.md#指针速率与随行文字)。移入图表可接手。`--manual` 关闭自动指针和交接，保留手动操作。

### 随行文字

先设路径和速度，再填提示。`hint` 可直接填一句话或使用下表字段。

| `hint` 字段 | 约定 |
| --- | --- |
| `text` | 提示文字。只填一句话时可以直接把字符串赋给 `hint` |
| `seconds` | 最少完整显示秒数。省略或设 0 时自动计算。超出动作时长的部分留在终点 |
| `size` | 36–60 个设计像素。保持字号，长句可换行 |
| `side` | `auto`、`above`、`below`、`left`、`right`。靠近边界时留出画面内的空白 |
| `tone` | `blue`、`pink`、`lilac`、`yellow`、`mint` |

### 鼠标分身

用 `targets` 列出并行比较的对象。读者接手时保留已完成的切换。

| 字段 | 作用 |
| --- | --- |
| `targets` | 2–6 个目标，按行排列。每项用 `label` 写名称，`before` 和 `after` 写切换前后的值 |
| `states`、`unit` | 两个状态的名称与共用单位。值可用短文本，单位可省略 |
| `origin` | 单支指针分开的坐标 `[x, y]`。以 1600 × 900 画布左上角为原点，落点随按钮实际位置测量 |
| `beats` | 整段动作的总拍数，默认 6 拍。所有分身共用一个起点，沿各自的路径抵达 |
| `manual` | 设为 `true` 时保留原值和操作按钮，关闭自动分身 |

命令行可用 `python scripts/compose.py 鼠标分身 --out ../fastener.html` 生成单页。读者可以直接点选，或聚焦按钮后用左右键切换。读者接手后，其他目标保留当前状态。

## 组件维护

只改内容时修改工作目录中的配置，用 `compose.py --json` 生成。维护技能时，`scripts/components.js` 与 `components.css` 管图表、读数和分页，`kit.js` 负责页内编排，`motion.js` 负责分镜动效，`presets.json` 保存默认参数，`views` 放专用版式。公共逻辑只改源文件。

修改后运行 `python scripts/sync.py` 从配置重建三份成稿，再执行 `python scripts/sync.py --check`。用 `python scripts/package.py --out ../fastener.zip` 打包。技能包不含视频。

已有文稿可在 `Fastener` 上调用 `tableReader(table)` 为现有表格添加读数，或用 `calendar(host, settings, onChange)` 绑定月份筛选。回调接收月份序号，返回的控件用 `update(counts, focus, paints)` 接收新统计，`paints` 可选，按月份顺序提供各柱的颜色或渐变。联动图表用 `synchronize(...views)` 连接同刻度的 `linePlot` 视图。

## 目录与背景

`Fastener.contents(host, chapters)` 在 00 页右上角生成章节入口。每项用 `title` 指定章节名，`start` 指定从 1 开始的正文页码，`color` 可选。交给 `Fastener.pager` 的第一项设为 `type: "toc"` 时，目录页隐藏页码条，正文展开后仍可点 00 返回。`Fastener.navigation` 统一处理滚轮、触控板与翻页快捷键。粉色滑块通过 `Fastener.pinkLabel` 处理反白副本，只给数字加粗。生成器默认处理这些步骤。

演示和看板的模板共用 `@@BACKGROUND@@`。生成器通过 `background()` 将 `scripts/views/terrain.path` 内嵌一次，保持离线使用。更新底纹只需替换这一份路径并重新生成。

## 片区占比图

打开[片区增长与面积占比](../examples/fastener-city.html#4)，选「占比」，沿右侧年份移动或用上下键切换。点「点数」查看同组数据。占比图使用第 03 页的片区表。[城市空间与出行](../examples/source/fastener-city.json)中，`chapters` 的 `start` 从第一张正文页算起，`1` 对应成稿第 01 页。`tables` 提供表身，`charts` 依次提供第 05 至 13 页的配置。地形、点数图及其刻度属于专用图解，改数时一并核对分母、说明和图注。

## 双语演示

[R-Zero](../examples/fastener-r-zero.html) 的源配置在 `data` 中用 `English|中文` 存放两种语言。保留竖线两侧的术语、单位和限定条件。用 `L` 核对两种排版，`G` 开关参考线。00 页只列章节，01 页展示概览，03 页演示投票与奖励，07 页比较峰值，09 页联动两张图。

`pages` 的顺序与 `renderPage` 中的绘图函数对应。改页序时一起调整章节入口、表格索引和绘图函数。换训练步数时同时核对 `steps`、`figures` 的列数和说明文字。更换论文时更新作者、来源链接和页脚。

## 论文看板

[看板](../examples/fastener-papers.html)内置 252 篇题录。四领域总览与独立的 RSI 专题分别统计。先改源配置里的 `catalog`，再用 `records` 指向题录 JSON。相对路径从配置文件所在目录计算。

| 位置 | 约定 |
| --- | --- |
| `catalog` | `title` 是看板标题，`overview` 是总表名称，`year` 标记月份统计年份，`asOf` 标记资料日期。每份独立资料用不同的 `key` 隔离本地进度 |
| `catalog.groups` | 以 `name` 写短名，可用 `full` 补全称，`asOf` 单设截止日期。独立专题设 `separate: true`，其余栏目汇总去重 |
| `deck` | 每篇一条。正整数 `id` 用于详情定位，稳定且唯一的 `url` 用于收藏和已审。首发时间 `date` 用 YYYY-MM 或 YYYY-MM-DD |
| 题录 | `zh`、`en` 是题名，`cn`、`abstract` 是摘要，`authors`、`orgs` 为数组。`checked` 仅在确实校订过译文后设为 true |
| `refs` | 每篇至少一项。用 `g` 指向栏目序号，`cat` 写类别，`via` 写入选方式，`m` 写指标。可在 `note` 和 `sources` 记录依据。跨领域只增加引用项 |

总榜的月份柱统一用浅蓝色，单领域沿用该领域的颜色，往年为灰色。鼠标扫过时显示粉色滑块，选中后柱子变深，月份保留淡黄色标记。跨领域论文在总榜中只计一篇。首发月份可点选或取消。中文题名进入详情，英文题名打开外部原文。按 `/` 搜索，列表用上下键选文献，右方向键进入详情，`B` 收藏，`R` 切换已审，详情用左右键换篇，`Esc` 返回。筛选菜单用方向键预选、回车确认、`Esc` 取消。浏览器禁用本地存储时，进度仅在本次打开期间有效。


[fastener 设计原则](design.md)　[fastener 约定](conventions.md)
