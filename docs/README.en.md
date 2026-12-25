# Folio

A light Typora theme for English and Chinese notes. Folio pairs Times New Roman with SimSun, frames code in compact window-style panels and gives Mermaid flowcharts pale blue nodes.

[Download folio.css](https://github.com/Meruem27/folio/releases/latest/download/folio.css) · [Releases](https://github.com/Meruem27/folio/releases/latest) · [中文](../README.md)

<img src="preview.png" width="720" alt="A page exported from Typora with Folio, including a table, Python code and a flowchart">

## Install

Open the themes folder from Typora's **Preferences → Appearance**. Copy `folio.css` directly into that folder, restart Typora and select **Themes → Folio**. Try the [sample document](../examples/Folio.md).

The CSS works on its own. It uses local fonts, including Cascadia Mono or Consolas for code. If a font is unavailable, your system picks a fallback. Enable diagrams in Typora to render Mermaid.

## Optional tools

Tested with Typora 1.14.18 on Windows. See [setup and removal](extensions.md#english) before installing either tool.

- **Table tools** keep Markdown cells editable. Drag the divider between columns or the bottom edge of a row. The four toolbar icons insert and delete rows or columns. Select a rectangle within the header or body and click **Merge** or press **Enter**. Press **Esc** to cancel. Click in a merged area and choose **Split** to undo the grouping.
- **A4 flowcharts** look for gaps between Mermaid nodes when exporting long diagrams to portrait A4 with 16 mm margins. Check the output when a single node is unusually tall or the chart has no clear gaps.

<img src="tables.png" width="720" alt="Merge action above a two-by-two selection in Typora">

Table layout travels in an HTML comment in the last header cell. Merged cells form one editable field. Folio joins nonempty text in row order with a space between entries. Split restores the original cells if the text is unchanged. After an edit, Split keeps the entire updated text in the top-left cell. The exported table uses row and column spans. Other editors can show the underlying table. Changing the grid in source mode may shift a merge. Removing the comment removes the saved layout and split positions. To upgrade from 1.0.0, quit Typora, replace the installed `folio-table.js` and reopen your document. Version 1.0.1 reads older layouts. The older extension cannot read the new merge marker.
