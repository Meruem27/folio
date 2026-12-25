# Folio 扩展

[返回主题页](../README.md) · [English](#english)

普通排版只需要 `folio.css`。以下两个选项均为本地脚本，请先阅读代码。在 Windows 版 Typora 1.14.18 上测试过。安装前备份文档及要修改的文件，先用示例验证。

## 表格工具

1. 退出 Typora，找到安装目录中的 `resources`，确认其中有 `window.html`。备份该文件。如果安装结构不同，请先停在这一步。
2. 将 [folio-table.js](../extras/folio-table.js) 复制到 `window.html` 同级目录。
3. 在 `window.html` 的结束标签 `</body>` 之前插入下方这一行，仅添加一次。保存后打开 Typora，选中 Folio 主题。

```html
<script src="./folio-table.js" defer="defer"></script>
```

打开 [示例表格](../examples/Folio.md)，跨格拖选后点击 **Merge**。用 **Split** 拆分，按 Ctrl + Z 撤销。原生的 Ctrl + Enter、Tab 和 Shift + Tab 仍可使用。窄窗口可从原生菜单增删行列。

- 脚本在 Typora 的编辑窗口中运行。切换主题后仍会解析已保存的布局，并在导出时处理带布局的表格。彻底停用请卸载脚本。
- 合并内容可在一个原生单元格中连续编辑。未修改时拆分可恢复原文，修改后拆分将最新内容保留在左上格。插入行列打断矩形选区后，可能需要重新选择并合并。
- 旧版扩展生成的 HTML 表格可用 **Restore table** 逐张恢复。转换后请检查链接和富文本。复杂表格或第三方 HTML 请保留原稿。
- **卸载**时退出 Typora，移除添加的脚本标签，再移除 `folio-table.js`。升级后如果需要重装，只在新版本文件中检查或添加标签，不要用旧备份覆盖新版窗口文件。

## A4 长图分页

在 Typora 的「偏好设置 → 导出 → PDF」中找到附加 HTML 的正文末尾输入框（Append in Body）。备份已有内容，在末尾追加 [mermaid-a4.html](../extras/mermaid-a4.html) 的完整内容，包含脚本标签。已有同名脚本时只替换原来那一段。

选用 A4 纵向、四边 16 mm 页边距，导出 [长图示例](../examples/Long-flow.md) 检查分页。该脚本只处理 Mermaid 流程图。找不到合适的分页位置时可能交由默认打印逻辑处理。卸载时仅移除带有 `typora-mermaid-a4` 标识的脚本。

## English

Both tools are optional. Review the code and back up documents and settings first. Tested on Windows with Typora 1.14.18.

### Table tools

1. Quit Typora. Locate `resources/window.html` inside the installation directory and back it up. Stop if the installation layout differs.
2. Place [folio-table.js](../extras/folio-table.js) beside `window.html`. Insert the script tag shown above once, immediately before `</body>`.
3. Open Typora, select Folio and use the [sample](../examples/Folio.md) to check Merge, Split and Undo.

This extension uses private editor APIs. It loads in the editor window and can interpret saved layouts on other themes. To uninstall, quit Typora, remove the added tag and then remove the JS file. After an upgrade, check compatibility and reapply the tag to the current file if necessary. Keep the new version of `window.html`.

When you merge, the text moves to the top-left cell in row order. Empty cells are skipped. Split restores the original positions unless you edited the text, in which case the full edited text stays in that cell.

Use **Restore table** for compatible legacy HTML tables from earlier versions of the extension. Check formatting and links afterwards. Inserting a row or column through a merge can break the rectangle. Select the cells again to regroup them.

### A4 export

In Preferences → Export → PDF, back up the current **Append in Body** field and append the full contents of [mermaid-a4.html](../extras/mermaid-a4.html) once. Preserve any unrelated settings. Export the [long example](../examples/Long-flow.md) to A4 portrait with 16 mm margins. The script only handles Mermaid flowcharts and may fall back to default printing if there is no suitable break. Remove the script with ID `typora-mermaid-a4` to uninstall.
