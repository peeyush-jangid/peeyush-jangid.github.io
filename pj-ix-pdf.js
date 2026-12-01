/* ===== PDF & Document Intelligence (only what PDF Tools / Text Extractor do not already do) ===== */
(function () {
  const X = IX, P = 'pdfx', PDF = '.pdf';
  const base = f => f.name.replace(/\.[^.]+$/, '');
  const need = (f, m = 'File chunein.') => { if (!f || (Array.isArray(f) && !f.length)) throw new Error(m); return f; };
  const load = async f => (await X.lib('pdflib')).PDFDocument.load(await f.arrayBuffer());
  const blobOf = async d => new Blob([await d.save()], { type: 'application/pdf' });
  const pages = (s, n) => { // "1-3,5" -> [0,1,2,4]
    if (!s.trim()) return [...Array(n).keys()];
    const out = [];
    s.split(',').forEach(p => { const [a, b = a] = p.split('-').map(x => parseInt(x, 10)); for (let i = a; i <= b && i <= n; i++) if (i >= 1) out.push(i - 1); });
    if (!out.length) throw new Error('Page numbers sahi likhein, jaise 1-3,5');
    return out;
  };
  const edit = async (d, v) => {
    const { StandardFonts, rgb, degrees } = await X.lib('pdflib'), font = await d.embedFont(StandardFonts.Helvetica), all = d.getPages();
    if (v.mark && /[^\x20-\x7e]/.test(v.mark)) throw new Error('Watermark me sirf English letters aur numbers chalte hain.');
    all.forEach((p, i) => {
      const { width, height } = p.getSize();
      if (v.rot && v.rot !== '0') p.setRotation(degrees((p.getRotation().angle + +v.rot) % 360));
      if (v.mark) { const s = Math.min(60, width / (v.mark.length * .65)); p.drawText(v.mark, { x: width * .15, y: height * .3, size: s, font, color: rgb(.6, .6, .6), opacity: .35, rotate: degrees(35) }); }
      if (v.num === 'Yes') p.drawText(`${i + 1} / ${all.length}`, { x: width / 2 - 15, y: 18, size: 10, font, color: rgb(.2, .2, .2) });
    });
  };
  const OPTS = [['rot', 'Rotate', 'select', ['0', '90', '180', '270']], ['mark', 'Watermark text'], ['num', 'Page numbers', 'select', ['No', 'Yes']]];

  X.simple(P, 'pdf-studio', '🧠', 'PDF Intelligence Studio', 'Reorder, delete, rotate, watermark, number pages', {
    fields: [['file', 'PDF file', 'file', PDF], ['order', 'Pages to keep, in order (e.g. 3,1-2). Empty = all'], ...OPTS, ['title', 'Document title']], button: 'Make PDF',
    run: async (v, out) => {
      const src = await load(need(v.file)), lib = await X.lib('pdflib'), d = await lib.PDFDocument.create();
      (await d.copyPages(src, pages(v.order, src.getPageCount()))).forEach(p => d.addPage(p));
      await edit(d, v); if (v.title) d.setTitle(v.title);
      download(await blobOf(d), base(v.file) + '-edited.pdf');
      out.innerHTML = `<p class="note">Done: ${d.getPageCount()} pages (original ${src.getPageCount()}).</p>`;
    }
  });
  X.simple(P, 'bulk-pdf', '📚', 'Bulk PDF Processor', 'Apply rotate, watermark, numbers to many PDFs', {
    fields: [['files', 'PDF files', 'files', PDF], ...OPTS], button: 'Process all',
    run: async (v, out) => {
      need(v.files);
      const Zip = await X.lib('zip'), z = new Zip(), rows = [];
      for (const [i, f] of v.files.entries()) {
        try { const d = await load(f); await edit(d, v); z.file(`${i + 1}-${base(f)}.pdf`, await d.save()); rows.push([f.name, d.getPageCount() + ' pages, done']); }
        catch (e) { rows.push([f.name, 'Failed: ' + e.message.slice(0, 80)]); }
      }
      if (Object.keys(z.files).length) download(await z.generateAsync({ type: 'blob' }), 'processed-pdfs.zip');
      out.innerHTML = X.table(['File', 'Result'], rows);
    }
  });
  X.simple(P, 'word-to-pdf', '📘', 'Word to PDF', 'Convert .docx to PDF using your browser', {
    fields: [['file', 'Word file (.docx)', 'file', '.docx']], button: 'Convert',
    note: 'Print window khulega: wahan "Save as PDF" chunein. Complex layout thoda badal sakta hai.',
    run: async (v, out) => {
      const m = await X.lib('mammoth'), r = await m.convertToHtml({ arrayBuffer: await need(v.file).arrayBuffer() });
      const doc = new DOMParser().parseFromString(r.value, 'text/html');
      doc.querySelectorAll('a[href]').forEach(a => { if (!/^(https?:|mailto:|#)/i.test(a.getAttribute('href'))) a.removeAttribute('href'); });
      X.print(`<!doctype html><meta charset="utf-8"><title>${esc(base(v.file))}</title><style>body{font-family:Calibri,Arial,sans-serif;line-height:1.5}table{border-collapse:collapse}td,th{border:1px solid #777;padding:4px 8px}img{max-width:100%}</style>${doc.body.innerHTML}`);
      out.innerHTML = '<p class="note">Print window me "Save as PDF" chunein.</p>';
    }
  });
  X.simple(P, 'doc-compare', '🆚', 'Document Comparison', 'See added and removed lines between two files', {
    fields: [['a', 'Original file', 'file', '.pdf,.docx,.txt,.md,.csv'], ['b', 'New file', 'file', '.pdf,.docx,.txt,.md,.csv']], button: 'Compare',
    run: async (v, out) => { need(v.a); need(v.b); out.innerHTML = X.diffHTML(X.diff(await X.fileText(v.a), await X.fileText(v.b))) + '<p class="note">Pehli 2500 lines compare hoti hain.</p>'; }
  });
  X.aiTool(P, 'contract-analyzer', '📜', 'Contract Analyzer', 'Key terms, obligations and risky clauses', {
    fields: [['file', 'Contract file', 'file', '.pdf,.docx,.txt'], ['text', 'Or paste text', 'area'], ['side', 'You are the', 'select', ['Employee', 'Employer', 'Client', 'Service provider', 'Tenant', 'Landlord', 'Other']]], button: 'Analyze',
    task: 'Analyze the contract for the stated side: parties, dates, money, obligations, termination, penalties, risky or unusual clauses (quote them), and missing clauses. State that this is not legal advice.'
  });
  X.simple(P, 'invoice-extractor', '🧾', 'Invoice Data Extractor', 'Pull invoice fields into CSV', {
    fields: [['files', 'Invoice files (up to 8)', 'files', '.pdf,.docx,.txt']], button: 'Extract',
    note: 'Invoice ka text AI server par jata hai. Numbers ko original se match karein.',
    run: async (v, out) => {
      need(v.files);
      const keys = ['file', 'invoice_no', 'date', 'seller', 'seller_gstin', 'buyer', 'subtotal', 'tax', 'total'], rows = [];
      for (const f of v.files.slice(0, 8)) {
        out.innerHTML = `<p class="note">Reading ${esc(f.name)}…</p>`;
        try { const j = await X.json('Extract invoice data as one JSON object with keys ' + keys.slice(1).join(', ') + '. Use "" when not present. Never guess.', (await X.fileText(f)).slice(0, 9000)); rows.push(keys.map(k => k === 'file' ? f.name : j[k] ?? '')); }
        catch (e) { rows.push([f.name, 'Failed: ' + e.message, '', '', '', '', '', '', '']); }
      }
      out.innerHTML = '<button type="button" class="btn sm">Download CSV</button>' + X.table(keys, rows);
      out.querySelector('button').onclick = () => download(new Blob(['﻿' + X.toCSV([keys, ...rows])], { type: 'text/csv' }), 'invoices.csv');
    }
  });
  X.simple(P, 'table-extractor', '▦', 'Table Extractor', 'Get tables from PDF or Word into CSV', {
    fields: [['file', 'PDF or DOCX', 'file', '.pdf,.docx']], button: 'Find tables',
    run: async (v, out) => {
      const f = need(v.file), tables = [];
      if (/\.docx$/i.test(f.name)) {
        const m = await X.lib('mammoth'), r = await m.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
        new DOMParser().parseFromString(r.value, 'text/html').querySelectorAll('table').forEach(t => tables.push([...t.rows].map(tr => [...tr.cells].map(c => c.textContent.trim()))));
      } else {
        const lib = await X.lib('pdfjs'), pdf = await lib.getDocument({ data: await f.arrayBuffer() }).promise;
        for (let n = 1; n <= pdf.numPages; n++) {
          const items = (await (await pdf.getPage(n)).getTextContent()).items.filter(i => i.str.trim()), byY = new Map();
          items.forEach(i => { const y = Math.round(i.transform[5] / 4); if (!byY.has(y)) byY.set(y, []); byY.get(y).push(i); });
          let cur = [];
          [...byY.entries()].sort((a, b) => b[0] - a[0]).forEach(([, row]) => {
            row.sort((a, b) => a.transform[4] - b.transform[4]);
            const cells = []; let end = -1e9;
            row.forEach(i => { if (i.transform[4] - end > 12) cells.push(i.str); else cells[cells.length - 1] += ' ' + i.str; end = i.transform[4] + i.width; });
            if (cells.length > 1) cur.push(cells); else { if (cur.length > 1) tables.push(cur); cur = []; }
          });
          if (cur.length > 1) tables.push(cur);
        }
      }
      if (!tables.length) throw new Error('Koi table nahi mili.');
      out.innerHTML = tables.map((t, i) => `<h4>Table ${i + 1}</h4><button type="button" class="btn sm" data-i="${i}">Download CSV</button>${X.table(t[0], t.slice(1, 50))}`).join('');
      out.onclick = e => { const i = e.target.dataset.i; if (i != null) download(new Blob(['﻿' + X.toCSV(tables[i])], { type: 'text/csv' }), `table-${+i + 1}.csv`); };
    }
  });
  X.tool(P, 'version-manager', '🕘', 'Document Version Manager', 'Save versions, compare and restore', el => {
    el.innerHTML = '<div class="card"><div class="form"><label class="fld"><span>Document name</span><input id="vm-n" list="vm-list"><datalist id="vm-list"></datalist></label><label class="fld"><span>Load text from file</span><input id="vm-f" type="file" accept=".pdf,.docx,.txt,.md"></label><label class="fld wide"><span>Content</span><textarea id="vm-t" rows="10"></textarea></label></div><div class="row" style="margin-top:10px"><button type="button" class="btn" id="vm-s">Save version</button></div><div id="vm-v"></div><p class="note">Versions isi browser me save hote hain (har document ke last 20).</p></div>';
    const g = i => el.querySelector('#vm-' + i); let db = X.store('versions', {});
    const draw = () => {
      g('list').innerHTML = Object.keys(db).map(n => `<option value="${esc(n)}">`).join('');
      const v = db[g('n').value.trim()] || [];
      g('v').innerHTML = v.length ? '<h4>Versions</h4>' + v.map((x, i) => `<div class="row" style="margin:6px 0"><span>${esc(new Date(x.d).toLocaleString())} (${x.t.length} chars)</span><button type="button" class="btn sm" data-r="${i}">Restore</button><button type="button" class="btn sm" data-c="${i}">Compare with editor</button><button type="button" class="btn sm" data-w="${i}">Download</button></div>`).join('') + '<div id="vm-d"></div>' : '';
    };
    g('n').oninput = draw;
    g('f').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { g('t').value = await X.fileText(f); if (!g('n').value) g('n').value = f.name; draw(); } catch (x) { toast(x.message); } };
    g('s').onclick = () => {
      const n = g('n').value.trim(); if (!n || !g('t').value) return toast('Naam aur content daalein');
      db[n] = [{ d: Date.now(), t: g('t').value }, ...(Object.prototype.hasOwnProperty.call(db, n) ? db[n] : [])].slice(0, 20);
      if (X.save('versions', db)) toast('Saved'); draw();
    };
    g('v').onclick = e => {
      const d = e.target.dataset, v = db[g('n').value.trim()];
      if (d.r != null) g('t').value = v[d.r].t;
      if (d.c != null) g('d').innerHTML = X.diffHTML(X.diff(v[d.c].t, g('t').value));
      if (d.w != null) download(new Blob([v[d.w].t]), g('n').value.trim() + '.txt');
    };
    draw();
  });
  X.simple(P, 'doc-search', '🔎', 'Smart Document Search', 'Search words across many files at once', {
    fields: [['files', 'Files', 'files', '.pdf,.docx,.txt,.md,.csv,.xlsx'], ['q', 'Search words']], button: 'Search',
    run: async (v, out) => {
      need(v.files); const words = v.q.toLowerCase().split(/\s+/).filter(Boolean); need(words, 'Search word likhein.');
      const hits = [], failed = [];
      for (const f of v.files) {
        try {
          (await X.fileText(f)).split(/\n|(?<=[.?!])\s+/).forEach((l, i) => { const low = l.toLowerCase(), s = words.filter(w => low.includes(w)).length; if (s) hits.push([s, f.name, i + 1, l.trim().slice(0, 300)]); });
        } catch (e) { failed.push(f.name); }
      }
      hits.sort((a, b) => b[0] - a[0]);
      out.innerHTML = `<p class="note">${hits.length} matches${failed.length ? '. Padhi nahi gayi: ' + esc(failed.join(', ')) : ''}</p>` + X.table(['File', 'Line', 'Text'], hits.slice(0, 100).map(h => h.slice(1)));
    }
  });
})();
