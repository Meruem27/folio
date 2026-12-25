/* Folio for Typora 1.14. Native tables stay native. No file or network access.
   Dimensions and group ids belong to native row/cell models, so undo, reordering
   and deletion use the same identities as Typora. One comment travels with Markdown. */
(() => {
  'use strict';
  const native = '#write figure.md-table-fig > table.md-table';
  const legacy = '#write .md-htmlblock-container > table';
  const enabled = () =>
    getComputedStyle(document.documentElement).getPropertyValue('--folio-grid').trim() === '1' &&
    window.File?.editor &&
    !File.isLocked &&
    !File.editor.sourceView?.inSourceMode;
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const getNode = (t) =>
    File.editor.getNode(t.closest('figure[cid],.md-htmlblock[cid]')?.getAttribute('cid'));
  const kids = (n) => {
    const a = [];
    for (let c = n.getFirstChild(); c; c = c.get('after')) a.push(c);
    return a;
  };
  const marker = /<!--mu1:([\d.,;\/]+)-->[ \t]*$/;
  function layout(node) {
    const rows = kids(node),
      cells = rows.map(kids),
      n = cells[0]?.length;
    if (!n || cells.some((row) => row.length !== n)) return null;
    const sizes = cells[0].map((c) => +c.get('muDim') || 0);
    const heights = rows.map((row) => +row.get('muDim') || 0);
    const groups = new Map();
    cells.forEach((row, y) =>
      row.forEach((c, x) => {
        const id = c.get('muJoin');
        if (!id) return;
        const group = groups.get(id) || { x, y, right: x, bottom: y, count: 0 };
        group.x = Math.min(x, group.x);
        group.right = Math.max(x, group.right);
        group.bottom = y;
        group.count++;
        groups.set(id, group);
      }),
    );
    const spans = [];
    for (const g of groups.values()) {
      const w = g.right - g.x + 1,
        h = g.bottom - g.y + 1;
      if (w * h === g.count && g.count > 1 && (g.y > 0 || h === 1)) spans.push([g.y, g.x, h, w]);
    }
    const hasWidth = sizes.some(Boolean);
    const weights = hasWidth ? sizes.map((w) => w || 100 / n) : [];
    const total = weights.reduce((a, b) => a + b, 0);
    const widths = weights.map((w) => +((100 * w) / total).toFixed(4));
    return { rows, cells, widths, heights, spans };
  }
  function encode(l) {
    if (!l || (!l.widths.length && !l.heights.some(Boolean) && !l.spans.length)) return '';
    const hs = l.heights.map((h, i) => (h ? i + ',' + h : '')).filter(Boolean);
    return (
      '<!--mu1:' +
      l.widths.join(',') +
      ';' +
      hs.join('/') +
      ';' +
      l.spans.map((a) => a.join(',')).join('/') +
      '-->'
    );
  }
  function hydrate(node) {
    const cell = node.getFirstChild()?.getLastChild();
    const text = cell?.get('text') || '',
      m = text.match(marker);
    if (!m || m[1].length > 65536) return;
    const [ws, hs, ms, ...extra] = m[1].split(';');
    if (ms === undefined || extra.length) return;
    const rows = kids(node),
      cells = rows.map(kids),
      n = cells[0].length;
    const w = ws ? ws.split(',').map(Number) : [];
    const tuples = (s) => (s ? s.split('/').map((e) => e.split(',').map(Number)) : []);
    const h = tuples(hs),
      spans = tuples(ms);
    if (
      cells.some((r) => r.length !== n) ||
      w.some((x) => !(x > 0 && x <= 101)) ||
      w.length > n ||
      h.some((a) => a.length !== 2 || !a.every(Number.isInteger) || !rows[a[0]] || a[1] > 2000) ||
      spans.some(
        (a) =>
          a.length !== 4 ||
          !a.every(Number.isInteger) ||
          a[2] < 1 ||
          a[3] < 1 ||
          a[0] + a[2] > rows.length ||
          a[1] + a[3] > n ||
          (!a[0] && a[2] > 1),
      )
    )
      return;
    let count = 0;
    for (const a of spans) if ((count += a[2] * a[3]) > rows.length * n) return;
    w.forEach((v, x) => cells[0][x].set('muDim', v));
    for (const [i, v] of h) rows[i].set('muDim', v);
    spans.forEach(([y, x, r, c], i) => {
      for (let j = y; j < y + r; j++)
        for (let k = x; k < x + c; k++) cells[j][k].set('muJoin', i + 1);
    });
    node.set('muLayout', true);
    cell.attributes.text = text.slice(0, m.index);
    return cell;
  }
  function hookModel(node) {
    const N = node.constructor,
      P = N.prototype;
    if (P.muNative) return;
    if (!Array.isArray(N.property) || !P.toMark || !P.toHTML)
      throw Error('当前版本的表格接口不兼容。');
    N.property.push('muDim', 'muJoin', 'muLayout');
    const mark = P.toMark,
      html = P.toHTML;
    P.toMark = function (...args) {
      const value = mark.apply(this, args);
      if (this.get('type') !== 'table_cell' || this.get('after')) return value;
      const row = this.get('parent'),
        table = row?.get('parent');
      if (!table?.get('muLayout') || row.get('before') || marker.test(value)) return value;
      return value + encode(layout(table));
    };
    P.toHTML = function (...args) {
      if (this.get('type') === 'table') hydrate(this);
      return html.apply(this, args);
    };
    P.muNative = true;
  }
  function decorateExport(source, l) {
    if (!encode(l)) return source;
    const tmp = document.createElement('template');
    tmp.innerHTML = source;
    const table = tmp.content.querySelector('table'),
      rows = Array.from(table.rows),
      cells = rows.map((r) => Array.from(r.cells));
    if (rows.length !== l.rows.length || cells.some((r) => r.length !== l.cells[0].length))
      return source;
    if (l.widths.length) {
      table.style.cssText = 'width:100%;table-layout:fixed';
      const cg = document.createElement('colgroup');
      table.prepend(cg);
      for (const w of l.widths) {
        const col = document.createElement('col');
        col.style.width = w + '%';
        cg.append(col);
      }
    }
    rows.forEach((r, i) => {
      if (l.heights[i]) r.style.height = l.heights[i] + 'px';
    });
    for (const [y, x, h, w] of l.spans) {
      const first = cells[y][x],
        parts = [];
      for (let j = y; j < y + h; j++)
        for (let k = x; k < x + w; k++) {
          const c = cells[j][k];
          if (c.textContent.trim() || c.querySelector('img,svg,math')) parts.push(c.innerHTML);
          if (c !== first) c.remove();
        }
      first.innerHTML = parts.join('<br>') || '&nbsp;';
      if (h > 1) first.rowSpan = h;
      if (w > 1) first.colSpan = w;
    }
    return tmp.innerHTML;
  }
  function hookExport(ed) {
    const api = ed.export;
    if (!api?.exportCollection || api.muNative) return;
    const original = api.exportCollection;
    api.exportCollection = function (list, ...rest) {
      const out = original.call(this, list, ...rest);
      if (typeof out !== 'string' || !out.includes("<figure class='table-figure'><table>") || !list)
        return out;
      try {
        const tables = [];
        let n = Array.isArray(list) ? list[0] : list.sortedFirst();
        while (n) {
          if (n.get('type') === 'table') tables.push(n);
          n = n.get('after');
          if (Array.isArray(list) && !list.includes(n)) break;
        }
        const re = /<figure class='table-figure'><table>[\s\S]*?<\/table><\/figure>/g;
        if ((out.match(re) || []).length !== tables.length) return out;
        let i = 0;
        return out.replace(re, (str) => decorateExport(str, layout(tables[i++])));
      } catch (e) {
        console.warn('Folio table export', e);
        return out;
      }
    };
    api.muNative = true;
  }
  function paint(t) {
    if (!t.isConnected || !window.File?.editor || !t.matches(native)) return;
    const node = getNode(t);
    if (node?.get('type') !== 'table') return;
    hookModel(node);
    hookExport(File.editor);
    const fixed = hydrate(node);
    if (fixed) {
      const el = t.rows[0]?.lastElementChild?.querySelector('.td-span');
      if (el && el.getAttribute('cid') === fixed.id) {
        el.outerHTML = fixed.toHTML();
        File.editor.brush?.addToQueue(fixed.id, true);
      }
    }
    if (!node.get('muLayout') && !t.hasAttribute('data-mu')) return;
    const l = layout(node),
      rows = Array.from(t.rows);
    if (
      !l ||
      rows.length !== l.rows.length ||
      rows.some((r) => r.cells.length !== l.cells[0].length)
    )
      return;
    const active = !!encode(l);
    if (!active && !t.hasAttribute('data-mu')) return;
    t.toggleAttribute('data-mu', active);
    t.style.tableLayout = l.widths.length ? 'fixed' : '';
    Array.from(rows[0].cells).forEach(
      (td, x) => (td.style.width = l.widths.length ? l.widths[x] + '%' : ''),
    );
    rows.forEach((tr, y) => (tr.style.height = l.heights[y] ? l.heights[y] + 'px' : ''));
    t.querySelectorAll('[data-mu-group]').forEach((c) => {
      delete c.dataset.muGroup;
      c.classList.remove('mu-right', 'mu-bottom');
    });
    l.spans.forEach(([y, x, h, w], i) => {
      for (let j = y; j < y + h; j++)
        for (let k = x; k < x + w; k++) {
          const c = rows[j].cells[k];
          c.dataset.muGroup = i;
          c.classList.toggle('mu-right', k < x + w - 1);
          c.classList.toggle('mu-bottom', j < y + h - 1);
        }
    });
  }
  function addTools(bar) {
    if (!enabled() || bar.querySelector('.mu-tools') || !bar.closest('#write figure.md-table-fig'))
      return;
    const tools = make('span', 'mu-tools');
    for (const [title, fn, arg] of [
      ['Insert row below  ·  Ctrl + Enter', 'addRow', false],
      ['Insert column right', 'addCol', false],
      ['Delete row  ·  Ctrl + Shift + Backspace', 'deleteRow'],
      ['Delete column', 'deleteCol'],
    ]) {
      const b = make('button', '');
      b.type = 'button';
      b.title = title;
      b.tabIndex = -1;
      b.setAttribute('aria-label', title.split('  ·')[0]);
      const bars = fn.endsWith('Row')
        ? '<rect x="2" y="4" width="11" height="6" rx="1.3"/><rect x="2" y="14" width="11" height="6" rx="1.3"/>'
        : '<rect x="1.5" y="4" width="4.5" height="16" rx="1.2"/><rect x="9" y="4" width="4.5" height="16" rx="1.2"/>';
      const symbol = fn.startsWith('add') ? 'M16 12h7m-3.5-3.5v7' : 'M16 12h7';
      b.innerHTML =
        '<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
        bars +
        '<path d="' +
        symbol +
        '"/></svg>';
      b.onmousedown = stop;
      b.onclick = (e) => {
        stop(e);
        clearMarks();
        const sel = getSelection(),
          focus = sel.focusNode;
        const cell = (focus?.nodeType === 1 ? focus : focus?.parentElement)?.closest('td,th');
        const table = cell?.closest('table');
        if (!enabled() || !table || table !== bar.nextElementSibling || !table.matches(native))
          return notify('请先单击要操作的单元格。');
        if (fn === 'deleteCol' && table.rows[0].cells.length === 1)
          return notify('请保留至少一列。');
        if (fn === 'deleteRow' && (cell.tagName === 'TH' || table.rows.length <= 2))
          return notify('请保留表头和至少一行表身。');
        const ed = File.editor;
        File.sync();
        ed.tableEdit[fn](arg);
      };
      tools.append(b);
    }
    bar.querySelector('.md-align-gp')?.after(tools);
  }
  const watch = new MutationObserver((records) => {
    const batch = new Set();
    for (const rec of records) {
      if (rec.target.matches?.('tr,thead,tbody,table.md-table'))
        batch.add(rec.target.closest('table'));
      for (const a of rec.addedNodes)
        if (a.nodeType === 1) {
          if (a.matches('.ty-table-edit')) addTools(a);
          if (a.matches('table.md-table')) batch.add(a);
          else if (a.matches('figure,div,li,ul,ol,blockquote,section,content'))
            a.querySelectorAll('table.md-table').forEach((t) => batch.add(t));
        }
    }
    for (const t of batch) if (t) paint(t);
  });
  function init() {
    if (!window.File?.editor?.getNode || !document.querySelector('#write')) {
      setTimeout(init, 180);
      return;
    }
    hookExport(File.editor);
    watch.observe(document.querySelector('#write'), { subtree: true, childList: true });
    document.querySelectorAll(native).forEach(paint);
  }
  setTimeout(init, 0);

  const skin = make('style');
  skin.textContent = `
    @media screen{#write figure.md-table-fig{margin-top:1.75em}}
    #write table.md-table [data-mu-group]{background:#f1f6fc}
    #write table.md-table .mu-right{border-right-color:transparent}
    #write table.md-table .mu-bottom{border-bottom-color:transparent}
    #write table.md-table:focus-within .mu-right{border-right:1px dashed #a9bed9}
    #write table.md-table:focus-within .mu-bottom{border-bottom:1px dashed #a9bed9}
    #write .ty-table-edit .mu-tools{display:inline-flex;vertical-align:middle;gap:2px;border-left:1px solid #dbe3ed;margin-left:7px;padding-left:6px}
    #write .ty-table-edit .mu-tools button{background:transparent;border:0;border-radius:4px;display:inline-grid;place-items:center;width:26px;height:21px;padding:0;color:inherit;cursor:pointer}
    #write .ty-table-edit .mu-tools svg{display:block;pointer-events:none;max-width:none}
    #write .ty-table-edit .mu-tools button:hover{color:#095eb6;background:#e7f1ff}
    #write .ty-table-edit .mu-tools button:nth-child(n+3):hover{color:#ab3339;background:#ffeaea}
    @media screen and (max-width:525px),print{#write .ty-table-edit .mu-tools{display:none}}
    #write table.md-table .mu-range{background:#eaf3ff!important;box-shadow:none!important}
    .mu-selection{position:fixed;pointer-events:none;border:1.5px solid #4889d6;border-radius:5px;
      box-sizing:border-box;z-index:10118}
    body .mu-action{
      position:fixed;z-index:10121;
      display:inline-flex;align-items:center;justify-content:center;gap:5px;vertical-align:middle;
      box-sizing:border-box;height:22px;padding:0 8px;margin:0;border:1px solid #cfdef1;
      border-radius:6px;background:#eff6ff;color:#195999;font:600 12px/1 "Segoe UI",sans-serif;
      white-space:nowrap;cursor:pointer;transition:background-color .12s,border-color .12s;
    }
    body .mu-action *{pointer-events:none}
    body .mu-action svg{display:block;flex:none;width:16px;height:16px}
    body .mu-action .mu-size{padding-left:6px;margin-left:1px;border-left:1px solid #c7d9ed;
      font:500 11px/1.1 "Segoe UI",sans-serif;font-variant-numeric:tabular-nums;color:#526d8c}
    body .mu-action:hover{background:#deedff;border-color:#aac9ec}
    body .mu-action:focus-visible{outline:2px solid #4586ce;outline-offset:2px}
    body .mu-action.mu-edge{background:#fbfdff;box-shadow:0 1px 5px #1939571a}
    .mu-note{position:fixed;z-index:10121;box-sizing:border-box;border-radius:7px;
      font:13px/1.5 "Segoe UI","Microsoft YaHei UI",sans-serif;box-shadow:0 3px 12px #0f284529;
      background:#233447;color:white;padding:6px 12px;pointer-events:none;bottom:50px;left:50%;transform:translateX(-50%)}

    body.mu-x #write table *, body.mu-x #write table {cursor:col-resize!important}
    body.mu-y #write table *, body.mu-y #write table {cursor:row-resize!important}
    body.mu-hold #write, body.mu-hold #write *{user-select:none!important;-webkit-user-select:none!important}
    .mu-guide{position:fixed;z-index:10120;background:#2683e3;pointer-events:none}
    @media print{.mu-selection,.mu-action,.mu-note,.mu-guide{display:none!important}}
  `;
  document.head.append(skin);
  let down = null,
    marked = [],
    outline = null,
    action = null,
    note = null,
    timer,
    anchor = null;
  const stop = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const cellAt = (el) => el?.closest?.('td,th');
  function notify(text, duration = 2450) {
    clearTimeout(timer);
    note?.remove();
    note = make('div', 'mu-note', text);
    document.body.append(note);
    timer = setTimeout(() => note.remove(), duration);
  }
  function clearMarks() {
    marked.forEach((td) => td.classList.remove('mu-range'));
    marked = [];
    outline?.remove();
    outline = null;
    action?.remove();
    action = null;
  }
  function cleanup() {
    down?.guide?.remove();
    down = null;
    document.body.classList.remove('mu-hold', 'mu-x', 'mu-y');
    clearMarks();
    anchor = null;
  }
  function boundary(td, e) {
    const r = td.getBoundingClientRect(),
      t = td.closest('table'),
      box = t.getBoundingClientRect();
    const dx = Math.min(Math.abs(e.clientX - r.left), Math.abs(e.clientX - r.right));
    const dy = Math.min(Math.abs(e.clientY - r.top), Math.abs(e.clientY - r.bottom));
    if (dx <= 5 && dx <= dy && e.clientX > box.left + 6 && e.clientX < box.right - 6) {
      return {
        axis: 'x',
        leading: e.clientX - r.left < 6,
        pos: e.clientX - r.left < 6 ? r.left : r.right,
      };
    }
    if (dy <= 5 && e.clientY > box.top + 6)
      return {
        axis: 'y',
        leading: e.clientY - r.top < 6,
        pos: e.clientY - r.top < 6 ? r.top : r.bottom,
      };
    return null;
  }
  function area(table, begin, last) {
    const a = begin.getBoundingClientRect(),
      b = last.getBoundingClientRect();
    const l = Math.min(a.left, b.left),
      r = Math.max(a.right, b.right);
    const y = Math.min(a.top, b.top),
      z = Math.max(a.bottom, b.bottom);
    clearMarks();
    const rowA = begin.parentNode.rowIndex,
      rowB = last.parentNode.rowIndex;
    const first = Math.min(begin.cellIndex, last.cellIndex),
      end = Math.max(begin.cellIndex, last.cellIndex);
    for (let row = Math.min(rowA, rowB); row <= Math.max(rowA, rowB); row++) {
      for (let col = first; col <= end; col++) {
        const cell = table.rows[row].cells[col];
        if (!cell) continue;
        cell.classList.add('mu-range');
        marked.push(cell);
      }
    }
    outline = make('div', 'mu-selection');
    outline.setAttribute('aria-hidden', 'true');
    Object.assign(outline.style, {
      left: l + 'px',
      top: y + 'px',
      width: r - l + 'px',
      height: z - y + 'px',
    });
    document.body.append(outline);
  }
  function cancel() {
    down?.revert?.();
    cleanup();
  }

  function replace(node, change, focus) {
    const ed = File.editor;
    if (!enabled() || ed.getNode(node.id) !== node) return;
    hookModel(node);
    File.sync();
    ed.undo.endSnap();
    const prior = ed.undo.buildReplaceUndo(node),
      redo = JSON.parse(JSON.stringify(prior));
    change(redo.json);
    delete redo.json.content.userText;
    redo.json.content.muLayout = true;
    const original = ed.selection.buildUndo();
    try {
      window.getSelection().removeAllRanges();
      ed.undo.exeCommand(redo);
      const t = ed.findElemById(redo.id)[0]?.querySelector('table.md-table');
      if (!t || t.rows.length !== redo.json.children.length)
        throw Error('原生表格未生成，已取消操作。');
      paint(t);
      ed.undo.register({ undo: original ? [original, prior] : [prior], redo: [redo] });
      clearMarks();
      if (focus) {
        const el = t.rows[focus[0]]?.cells[focus[1]]?.querySelector('.td-span');
        if (el)
          try {
            ed.selection.jumpIntoElemBegin(ed.findElemById(el.getAttribute('cid')));
          } catch (_) {}
      }
      return t;
    } catch (e) {
      ed.undo.exeCommand(prior);
      throw e;
    }
  }
  function legacyText(el) {
    if (el.nodeType === 3)
      return el.data
        .replace(/\u200b/g, '')
        .replace(/([\\*_\x60~\[\]<>|])/g, '\\$1')
        .replace(/[\r\n]+/g, ' ');
    if (el.nodeType !== 1) throw Error('表中包含无法转换的内容，已保留原表。');
    const inner = Array.from(el.childNodes, legacyText).join('');
    switch (el.tagName) {
      case 'DIV':
      case 'SPAN':
      case 'TD':
      case 'TH':
        return inner;
      case 'BR':
        return '<br>';
      case 'B':
      case 'STRONG':
        return '**' + inner + '**';
      case 'I':
      case 'EM':
        return '*' + inner + '*';
      case 'DEL':
      case 'S':
      case 'STRIKE':
        return '~~' + inner + '~~';
      case 'SUB':
      case 'SUP':
      case 'KBD':
      case 'U':
      case 'MARK':
      case 'SMALL':
        return '<' + el.localName + '>' + inner + '</' + el.localName + '>';
      case 'CODE':
        if (!/[\x60|\n]/.test(el.textContent)) return '\x60' + el.textContent + '\x60';
        break;
      case 'A': {
        const url = el.getAttribute('href'),
          title = el.getAttribute('title') || '';
        if (
          url &&
          !/[<>\r\n|]/.test(url) &&
          (!/^[a-z][\w+.-]*:/i.test(url) || /^(https?|mailto):/i.test(url)) &&
          !/["\r\n|]/.test(title)
        )
          return '[' + inner + '](<' + url + '>' + (title ? ' "' + title + '"' : '') + ')';
      }
    }
    throw Error('表内含复杂格式，已保留原表。');
  }
  function restore(t) {
    const node = getNode(t),
      N = node.constructor,
      tmp = document.createElement('template');
    if (!isOld(t)) return;
    tmp.innerHTML = node.get('text');
    const table = tmp.content.firstElementChild;
    if (
      tmp.content.children.length !== 1 ||
      table.tagName !== 'TABLE' ||
      table.tHead?.rows.length !== 1 ||
      table.rows.length < 2 ||
      tmp.content.textContent.trim() !== table.textContent.trim() ||
      table.querySelector('caption,table,tfoot')
    )
      throw Error('此表无法无损恢复，已保留原表。');
    const widths = Array.from(table.querySelectorAll('col'), (c) => parseFloat(c.style.width));
    const grid = Array.from(table.rows, () => []),
      align = [];
    let gid = 0;
    for (const row of table.rows) {
      const y = row.rowIndex;
      let x = 0;
      for (const c of row.cells) {
        while (grid[y][x]) x++;
        const h = c.rowSpan,
          w = c.colSpan;
        if (!h || y + h > grid.length || x + w > 500 || (!y && h > 1))
          throw Error('表格范围有误，未转换。');
        if (c.style.textAlign) align[x] = c.style.textAlign;
        const group = h * w > 1 ? ++gid : undefined;
        const split =
          group &&
          c.childNodes.length === w * h &&
          [...c.childNodes].every((el) => el.classList?.contains('meruem-part'));
        for (let i = 0; i < h; i++)
          for (let j = 0; j < w; j++) {
            if (grid[y + i][x + j]) throw Error('表格存在重叠，未转换。');
            const src = split ? c.children[i * w + j] : i || j ? null : c;
            const text = src ? legacyText(src) : '';
            grid[y + i][x + j] = { text, muJoin: group };
          }
        x += w;
      }
    }
    if (grid.some((r) => r.length !== grid[0].length || Array.from(r).some((v) => !v)))
      throw Error('不规则表格未转换。');
    replace(
      node,
      (json) => {
        const model = new N({ type: 'table', align: grid[0].map((_, i) => align[i] || null) });
        let prev;
        try {
          grid.forEach((r, y) => {
            const tr = new N({
              type: 'table_row',
              parent: model,
              before: prev,
              header: y === 0,
              muDim: parseFloat(table.rows[y].style.height) || undefined,
            });
            prev = tr;
            let last;
            r.forEach((data, x) => {
              last = new N({
                type: 'table_cell',
                parent: tr,
                before: last,
                ...data,
                muDim: !y ? widths[x] || undefined : undefined,
              });
            });
          });
          const fresh = model.storeToJson();
          json.content = fresh.content;
          json.children = fresh.children;
          for (const row of json.children) row.relation.parent_id = json.id;
        } finally {
          model.remove();
        }
      },
      [1, 0],
    );
    notify('已恢复原生表格，Ctrl + Z 可撤销。');
  }
  function isOld(t) {
    return (
      t?.matches(legacy) &&
      enabled() &&
      /^\s*<table\b[^>]*class="meruem-table"/i.test(getNode(t)?.get('text') || '')
    );
  }
  function resizeStart(s, e) {
    const { table: t, td, edge } = s,
      box = t.getBoundingClientRect(),
      rows = t.rows,
      top = Array.from(rows[0].cells);
    const horizontal = edge.axis === 'x',
      idx = (horizontal ? td.cellIndex : td.parentNode.rowIndex) - (edge.leading ? 1 : 0);
    if (idx < 0 || (horizontal && idx >= top.length - 1)) return;
    const widths = top.map((c) => (100 * c.getBoundingClientRect().width) / box.width);
    const initial = horizontal ? widths[idx] : rows[idx].getBoundingClientRect().height;
    const sum = widths[idx] + widths[idx + 1];
    let height;
    const guide = (s.guide = make('div', 'mu-guide'));
    document.body.append(guide);
    guide.style.cssText = horizontal
      ? 'width:2px;top:' + box.top + 'px;height:' + box.height + 'px;left:' + edge.pos + 'px'
      : 'height:2px;left:' + box.left + 'px;width:' + box.width + 'px;top:' + edge.pos + 'px';
    const old = top.map((c) => c.style.width),
      style = t.style.tableLayout,
      tr = horizontal ? null : rows[idx],
      h = tr?.style.height;
    s.revert = () => {
      t.style.tableLayout = style;
      top.forEach((c, i) => (c.style.width = old[i]));
      if (tr) tr.style.height = h;
    };
    s.finish = () => {
      s.revert();
      if (!s.changed || !t.isConnected) return;
      const focus = [td.parentNode.rowIndex, td.cellIndex];
      replace(
        getNode(t),
        (json) => {
          if (horizontal)
            json.children[0].children.forEach((c, x) => (c.content.muDim = +widths[x].toFixed(4)));
          else json.children[idx].content.muDim = height;
        },
        focus,
      );
    };
    s.move = (ev) => {
      const d = horizontal ? ev.clientX - e.clientX : ev.clientY - e.clientY;
      if (!s.changed && Math.abs(d) < 3) return;
      s.changed = true;
      if (horizontal) {
        t.style.tableLayout = 'fixed';
        const min = Math.min(sum / 3, 4400 / box.width),
          w = Math.max(min, Math.min(sum - min, initial + (100 * d) / box.width));
        widths[idx] = w;
        widths[idx + 1] = sum - w;
        top.forEach((c, x) => (c.style.width = widths[x] + '%'));
        guide.style.left = edge.pos + ((w - initial) * box.width) / 100 + 'px';
      } else {
        height = Math.round(Math.min(1000, Math.max(24, initial + d)));
        tr.style.height = height + 'px';
        guide.style.top = tr.getBoundingClientRect().bottom + 'px';
      }
    };
    document.body.classList.add('mu-hold', 'mu-' + edge.axis);
  }
  function groupCells(td) {
    return td.hasAttribute('data-mu-group')
      ? [...td.closest('table').querySelectorAll('[data-mu-group="' + td.dataset.muGroup + '"]')]
      : [td];
  }
  function group(t, targets, split) {
    const cells = new Set(targets);
    if (!targets.every((c) => t.contains(c) && groupCells(c).every((other) => cells.has(other))))
      return notify('请选择完整的合并区域，或先拆分。');
    const coords = targets.map((c) => [c.parentNode.rowIndex, c.cellIndex]);
    replace(getNode(t), (json) => {
      let id = 1;
      for (const row of json.children)
        for (const c of row.children) id = Math.max(id, (c.content.muJoin || 0) + 1);
      for (const [y, x] of coords)
        json.children[y].children[x].content.muJoin = split ? undefined : id;
    });
  }
  // Prefer Typora's own toolbar. Use a compact margin control if it isn't visible.
  function showAction(t, last, targets, mode) {
    const old = mode === 'restore',
      split = mode === 'split';
    const label = old ? 'Restore table' : split ? 'Split' : 'Merge';
    const path = old
      ? 'M3 4h18v16H3z M3 10h18 M3 15h18 M10 10v10'
      : split
        ? 'M12 3v18 M9 12H2m3-3-3 3 3 3 M15 12h7m-3-3 3 3-3 3'
        : 'M4 7V4h16v3 M4 17v3h16v-3 M1 12h8l-3-3m3 3-3 3 M23 12h-8l3-3m-3 3 3 3';
    const button = (action = make('button', 'mu-action'));
    button.type = 'button';
    button.dataset.mode = mode;
    button.title = old
      ? 'Restore native Markdown table'
      : split
        ? 'Split cells'
        : 'Merge cells · Enter';
    button.setAttribute('aria-label', button.title);
    button.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
      path +
      '"/></svg>';
    button.append(make('span', 'mu-label', label));
    if (mode === 'merge') {
      const rows = new Set(targets.map((c) => c.parentNode)).size;
      button.append(make('span', 'mu-size', rows + ' × ' + targets.length / rows));
    }
    button.onmousedown = stop;
    button.onclick = (e) => {
      stop(e);
      clearMarks();
      if (!t.isConnected || !enabled()) return;
      try {
        if (old) restore(t);
        else group(t, targets, split);
      } catch (err) {
        notify(err.message);
      }
    };
    document.body.append(button);
    // Typora can create its floating toolbar on the same pointer release.
    // Measure after layout and keep the button outside the editable document.
    const place = () => {
      if (button !== action || !t.isConnected) return;
      const box = t.getBoundingClientRect(),
        r = last.getBoundingClientRect();
      const w = button.offsetWidth,
        h = button.offsetHeight;
      // Reserve the left 220px for editing tools and 90px for the overflow menu.
      const fits = !old && box.width > 310 + w && box.top > h + 10 && box.top < innerHeight - 32;
      button.classList.toggle('mu-edge', !fits);
      const margin = box.right + w + 12 < innerWidth;
      const left = fits
        ? box.right - 90 - w
        : margin
          ? box.right + 6
          : Math.min(box.right - w - 4, r.right - w);
      const top = fits
        ? box.top - h - 4
        : margin
          ? r.top
          : box.top > h + 8
            ? box.top - h - 5
            : r.bottom + h + 40 < innerHeight
              ? r.bottom + 4
              : r.top - h - 4;
      button.style.left = Math.max(6, Math.min(innerWidth - w - 6, left)) + 'px';
      button.style.top = Math.max(6, Math.min(innerHeight - h - 32, top)) + 'px';
    };
    place();
    requestAnimationFrame(place);
  }

  window.addEventListener(
    'pointerdown',
    (e) => {
      if (action?.contains(e.target)) return;
      clearMarks();
      const td = cellAt(e.target),
        table = td?.closest('table');
      if (!td || e.button !== 0 || e.altKey || e.ctrlKey || !enabled() || e.target.closest('a'))
        return;
      if (isOld(table)) {
        stop(e);
        showAction(table, table, [], 'restore');
        return;
      }
      if (!table?.matches(native)) {
        anchor = null;
        return;
      }
      const edge = boundary(td, e),
        extend =
          e.shiftKey && anchor?.isConnected && anchor.closest('table') === table && anchor !== td;
      if (!extend) anchor = td;
      const s = (down = { table, td, edge, begin: anchor, last: td, id: e.pointerId });
      if (edge) {
        stop(e);
        try {
          resizeStart(s, e);
        } catch (err) {
          cancel();
          notify(err.message);
        }
      } else if (extend) {
        stop(e);
        s.select = true;
        area(table, anchor, td);
      }
    },
    true,
  );
  window.addEventListener(
    'pointermove',
    (e) => {
      const s = down;
      if (!s) {
        if (e.buttons) return;
        const td = cellAt(e.target),
          table = td?.closest('table');
        if (!action && isOld(table)) showAction(table, table, [], 'restore');
        const edge = table?.matches(native) && enabled() ? boundary(td, e) : null;
        document.body.classList.toggle('mu-x', edge?.axis === 'x');
        document.body.classList.toggle('mu-y', edge?.axis === 'y');
        return;
      }
      if (s.id !== e.pointerId) return;
      if (!s.table.isConnected || !(e.buttons & 1)) {
        cancel();
        return;
      }
      if (s.edge) {
        stop(e);
        s.move?.(e);
        return;
      }
      const td = cellAt(document.elementFromPoint(e.clientX, e.clientY));
      if (td && td.closest('table') === s.table && td !== s.last) {
        s.select = true;
        s.last = td;
        window.getSelection().removeAllRanges();
        document.body.classList.add('mu-hold');
        area(s.table, s.begin, td);
      }
      if (s.select) stop(e);
    },
    true,
  );
  window.addEventListener(
    'pointerup',
    (e) => {
      const s = down;
      if (!s || s.id !== e.pointerId) return;
      down = null;
      document.body.classList.remove('mu-hold', 'mu-x', 'mu-y');
      if (s.edge) {
        stop(e);
        s.guide?.remove();
        try {
          s.finish?.();
        } catch (err) {
          notify(err.message);
        }
      } else if (s.select) {
        stop(e);
        window.getSelection().removeAllRanges();
        if (marked.some((c) => c.tagName !== s.last.tagName)) {
          clearMarks();
          return notify('表头和表身请分别合并。');
        }
        if (marked.length > 1) showAction(s.table, s.last, marked.slice(), 'merge');
        else clearMarks();
      } else if (s.td.hasAttribute('data-mu-group'))
        showAction(s.table, s.td, groupCells(s.td), 'split');
    },
    true,
  );
  window.addEventListener(
    'click',
    (e) => {
      if (action?.contains(e.target) || e.target.closest?.('a')) return;
      if (down?.edge || down?.select || marked.length || isOld(e.target.closest?.('table')))
        stop(e);
    },
    true,
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        action?.isConnected &&
        action.dataset.mode === 'merge' &&
        e.key === 'Enter' &&
        !e.isComposing &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !e.shiftKey
      ) {
        stop(e);
        action.click();
        return;
      }
      if (e.key === 'Escape' && (action || down)) {
        stop(e);
        cancel();
        note?.remove();
      } else if (
        action &&
        (e.key.length === 1 || /^(Arrow|Home|End|Page|Tab|Backspace|Delete|Enter)/.test(e.key))
      )
        clearMarks();
    },
    true,
  );
  window.addEventListener('pointercancel', cancel, true);
  window.addEventListener('blur', cancel);
  window.addEventListener('resize', cancel);
  window.addEventListener(
    'scroll',
    () => {
      if (down) cancel();
      else clearMarks();
    },
    true,
  );
})();
