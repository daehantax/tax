/* ===========================================================
   문서 모델 → 화면(HTML) / 워드(DOCX) 변환
   - 근로계약서·취업규칙은 "블록 목록"으로 만들고, 같은 목록을
     화면 미리보기와 DOCX 파일에 똑같이 그립니다.
   블록 종류
     { t:'title', text }                  큰 제목
     { t:'h', text }                      장 제목
     { t:'p', text, indent }              문단 (text 안의 **굵게** 지원)
     { t:'art', title, items:[...] }      조문: 제n조(제목) ①… (번호는 자동)
     { t:'table', head:[], rows:[[]], widths:[] }
     { t:'sign', date, parties:[{ label, lines:[] }] }
     { t:'note', text }                   작은 안내 글
     { t:'toc' }                          목차(장 제목 모음)
     { t:'pagebreak' }
   =========================================================== */
(function () {
  var CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function rich(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }

  // 조문 번호 매기기
  function numberArticles(blocks) {
    var n = 0;
    return blocks.map(function (b) {
      if (b.t === 'art') { n++; return Object.assign({}, b, { no: n }); }
      return b;
    });
  }
  function artItems(b) {
    var items = b.items || [];
    if (items.length === 1) return [items[0]];
    return items.map(function (it, i) { return CIRCLED[i] + ' ' + it; });
  }

  // ---------- HTML ----------
  function toHTML(blocks) {
    blocks = numberArticles(blocks);
    var heads = blocks.filter(function (b) { return b.t === 'h'; }).map(function (b) { return b.text; });
    return blocks.map(function (b) {
      switch (b.t) {
        case 'title': return '<h1>' + esc(b.text) + '</h1>';
        case 'h': return '<h2>' + esc(b.text) + '</h2>';
        case 'p': return '<p' + (b.indent ? ' class="indent"' : '') + '>' + rich(b.text) + '</p>';
        case 'note': return '<p class="note">' + rich(b.text) + '</p>';
        case 'art':
          var items = artItems(b);
          return '<div class="art"><p><b>제' + b.no + '조(' + esc(b.title) + ')</b> ' + rich(items[0] || '') + '</p>' +
            items.slice(1).map(function (it) { return '<p class="indent">' + rich(it) + '</p>'; }).join('') + '</div>';
        case 'table':
          return '<table>' + (b.head ? '<thead><tr>' + b.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead>' : '') +
            '<tbody>' + b.rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + rich(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
        case 'sign':
          return '<div class="sign"><p class="date">' + esc(b.date) + '</p><div class="sign-grid">' +
            b.parties.map(function (p) { return '<div><b>' + esc(p.label) + '</b><br>' + p.lines.map(rich).join('<br>') + '</div>'; }).join('') + '</div></div>';
        case 'toc':
          return '<div class="toc"><b>목차</b><br>' + heads.map(esc).join('<br>') + '</div>';
        case 'pagebreak': return '<div class="pagebreak"></div>';
      }
      return '';
    }).join('\n');
  }

  // ---------- 텍스트(복사용) ----------
  function toText(blocks) {
    blocks = numberArticles(blocks);
    var out = [];
    blocks.forEach(function (b) {
      var strip = function (s) { return String(s || '').replace(/\*\*/g, ''); };
      if (b.t === 'title') out.push(b.text, '');
      else if (b.t === 'h') out.push('', b.text);
      else if (b.t === 'p' || b.t === 'note') out.push((b.indent ? '  ' : '') + strip(b.text));
      else if (b.t === 'art') { var it = artItems(b); out.push('제' + b.no + '조(' + b.title + ') ' + strip(it[0] || '')); it.slice(1).forEach(function (x) { out.push('  ' + strip(x)); }); }
      else if (b.t === 'table') { if (b.head) out.push(b.head.join(' | ')); b.rows.forEach(function (r) { out.push(r.map(strip).join(' | ')); }); }
      else if (b.t === 'sign') { out.push('', b.date); b.parties.forEach(function (p) { out.push(p.label + ' ' + p.lines.map(strip).join(' / ')); }); }
    });
    return out.join('\n');
  }

  // ---------- DOCX ----------
  function runs(text, opts) {
    var D = window.docx; opts = opts || {};
    var parts = String(text || '').split(/(\*\*.+?\*\*)/g);
    var out = [];
    parts.forEach(function (p) {
      if (!p) return;
      var bold = /^\*\*.+\*\*$/.test(p);
      var lines = (bold ? p.slice(2, -2) : p).split('\n');
      lines.forEach(function (ln, i) {
        out.push(new D.TextRun({ text: ln, bold: bold || opts.bold, size: opts.size || 22, font: '맑은 고딕', break: i > 0 ? 1 : 0 }));
      });
    });
    return out;
  }
  function para(text, o) {
    var D = window.docx; o = o || {};
    return new D.Paragraph({
      children: runs(text, o), alignment: o.align, spacing: { after: o.after != null ? o.after : 80, line: 320 },
      indent: o.indent ? { left: 400 } : undefined, keepNext: o.keepNext, pageBreakBefore: o.pageBreakBefore
    });
  }
  function toDocxDoc(blocks) {
    var D = window.docx;
    blocks = numberArticles(blocks);
    var heads = blocks.filter(function (b) { return b.t === 'h'; }).map(function (b) { return b.text; });
    var children = [];
    var cellBorder = { style: D.BorderStyle.SINGLE, size: 4, color: '555555' };
    var borders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };
    var pendingBreak = false;
    blocks.forEach(function (b) {
      var pb = pendingBreak; pendingBreak = false;
      if (b.t === 'title') children.push(para(b.text, { bold: true, size: 36, align: D.AlignmentType.CENTER, after: 300, pageBreakBefore: pb }));
      else if (b.t === 'h') children.push(para(b.text, { bold: true, size: 25, after: 100, keepNext: true, pageBreakBefore: pb }));
      else if (b.t === 'p') children.push(para(b.text, { indent: b.indent, pageBreakBefore: pb }));
      else if (b.t === 'note') children.push(para(b.text, { size: 19, pageBreakBefore: pb }));
      else if (b.t === 'toc') { children.push(para('목차', { bold: true })); heads.forEach(function (h) { children.push(para(h, { size: 20, after: 20 })); }); children.push(para('')); }
      else if (b.t === 'pagebreak') pendingBreak = true;
      else if (b.t === 'art') {
        var items = artItems(b);
        children.push(para('**제' + b.no + '조(' + b.title + ')** ' + (items[0] || ''), { pageBreakBefore: pb }));
        items.slice(1).forEach(function (it) { children.push(para(it, { indent: true })); });
      } else if (b.t === 'table') {
        var rows = [];
        var mk = function (cells, header) {
          return new D.TableRow({
            children: cells.map(function (c) {
              return new D.TableCell({ borders: borders, shading: header ? { fill: 'F0F0F0', type: D.ShadingType.CLEAR, color: 'auto' } : undefined,
                children: [para(c, { bold: header, size: 20, after: 0 })], margins: { top: 60, bottom: 60, left: 100, right: 100 } });
            })
          });
        };
        if (b.head) rows.push(mk(b.head, true));
        b.rows.forEach(function (r) { rows.push(mk(r, false)); });
        if (pb) children.push(para('', { pageBreakBefore: true, after: 0 }));
        children.push(new D.Table({ rows: rows, width: { size: 100, type: D.WidthType.PERCENTAGE } }));
        children.push(para('', { after: 60 }));
      } else if (b.t === 'sign') {
        children.push(para('', { after: 200 }));
        children.push(para(b.date, { align: D.AlignmentType.CENTER, after: 240 }));
        b.parties.forEach(function (p) {
          children.push(para('**' + p.label + '**', { after: 40 }));
          p.lines.forEach(function (ln) { children.push(para(ln, { indent: true, after: 40 })); });
          children.push(para('', { after: 120 }));
        });
      }
    });
    return new D.Document({
      styles: { default: { document: { run: { font: '맑은 고딕', size: 22 } } } },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1020, right: 1020 } } }, children: children }]
    });
  }
  function downloadDocx(blocks, filename) {
    if (!window.docx) { alert('워드 변환 도구를 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도하세요.'); return; }
    window.docx.Packer.toBlob(toDocxDoc(blocks)).then(function (blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    });
  }

  window.LaborDoc = { toHTML: toHTML, toText: toText, toDocxDoc: toDocxDoc, downloadDocx: downloadDocx, esc: esc };
})();
