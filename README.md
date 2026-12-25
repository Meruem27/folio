# Folio

**一款适合中英文笔记的 Typora 浅色主题。** 宋体与 Times New Roman 搭配，代码块采用三色圆点窗口样式，Mermaid 流程图使用细蓝边框和淡蓝底色。

[下载 folio.css](https://github.com/Meruem27/folio/releases/latest/download/folio.css) · [完整发布包](https://github.com/Meruem27/folio/releases/latest) · [示例文档](examples/Folio.md) · [English](docs/README.en.md)

<p align="center"><img src="docs/preview.png" width="740" alt="Folio 在 Typora 导出的中英文文档，包含表格、Python 代码、Mermaid 流程图和引用"></p>

## 安装主题

1. 下载 [folio.css](https://github.com/Meruem27/folio/releases/latest/download/folio.css)。
2. 在 Typora 的「偏好设置 → 外观」中打开主题文件夹，把文件放到该目录的顶层。
3. 重新启动 Typora，在「主题」菜单中选择 **Folio**。打开 [Folio.md](examples/Folio.md) 检查效果。

单个 CSS 文件即可使用字体、代码块、表格样式和自适应流程图。字体取自系统，缺少相应字体时会回退。代码优先使用 Cascadia Mono 或 Consolas。绘制流程图前请在 Typora 中启用图表。

## 可选扩展

| 功能 | 文件 | 使用场景 |
| --- | --- | --- |
| 原生表格工具 | [folio-table.js](extras/folio-table.js) | 拖动行高、列宽，在原生表格中合并或拆分单元格 |
| 长流程图分页 | [mermaid-a4.html](extras/mermaid-a4.html) | 纵向 A4 导出时，优先在节点间隙分页 |

两个扩展各自独立。已在 **Windows 版 Typora 1.14.18** 上测试。表格扩展需要修改安装目录，依赖 Typora 内部接口，版本升级后可能需要重新安装。请先阅读 [安装、卸载与兼容性说明](docs/extensions.md)。

### 表格操作

拖选一个矩形区域，工具栏会出现 **Merge** 和选区行列数。按 **Enter** 或点按钮合并，按 **Esc** 取消。点击合并区后用 **Split** 拆分。表头和表身请分别选择。

<p align="center"><img src="docs/tables.png" width="740" alt="Typora 表格工具栏的 Merge 按钮和 2 × 2 选区"></p>

- 拖列间竖线调整列宽，拖行底横线调整高度。每行至少容纳该行的文字。
- 工具栏的横格和竖格图标分别操作行和列。加号在下方或右侧插入，减号删除当前行或列。
- 合并后，原有文字按从左到右、从上到下的顺序组成一段话，用空格分隔，空单元格会跳过。可以在整个合并区内连续编辑。Tab 会跳过被覆盖的格子。
- 文字未改动时，**Split** 会还原各格内容，包括空格子。改过文字后拆分，最新的整段文字保留在左上格。

布局记录在表头末尾的 `mu1` 或 `mu2` 注释中。正文仍然是 Markdown 表格，合并后的文字只保存一份。其他编辑器会显示普通网格。删除注释会丢失自定义布局和拆分位置。

从 1.0.0 升级时，退出 Typora，替换已安装的 `folio-table.js`，然后重新打开文档。新版可读取旧表，旧版扩展无法识别新版的合并标记。

### Mermaid 与 PDF

Folio 会为默认流程图设置浅蓝色节点，并保留手动指定的节点配色。长图分页扩展按纵向 A4 和 16 mm 页边距计算，允许适量缩放以避开节点。超大单节点、找不到合适间隙的流程图或其他纸张尺寸仍需人工检查。

[查看长流程图示例](examples/Long-flow.md) · [English guide](docs/README.en.md)
