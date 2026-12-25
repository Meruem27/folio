# Folio

一页手记，记录从初稿到出版的过程。*Notes on a small edition.*

## Editorial calendar

| Edition | Section | Editor | Stage |
| --- | --- | --- | --- |
| No. 01 | Field notes | Ada | Draft |
| No. 02 | Interviews | Lin | Review |
| No. 03 | Book design | Iris | Proof |
| No. 04 | Colophon | Kai | Print |

## Reading time

```python
def minutes(words, rate=240):
    """Estimate reading time for the next edition."""
    return max(1, (words + rate - 1) // rate)
```

## 出版流程

```mermaid
flowchart LR
    A["撰写初稿"] --> B["审阅版面"] --> C["导出 PDF"]
```

> **校样**　检查图表和页边距后，再将定稿交付印刷。
