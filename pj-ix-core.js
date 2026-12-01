/* ===== PJ Intelligence Tools: shared helpers. Load after pj-tools-core.js, before the other pj-ix-*.js files. ===== */
(function () {
  Object.assign(CATS, {
    edu: 'Student & Education Intelligence', pdfx: 'PDF & Document Intelligence', image: 'Image & Design Studio',
    dev: 'Developer & Engineering Studio', sec: 'Cybersecurity & Privacy', biz: 'Business & Finance Intelligence',
    creator: 'Creator & Freelancer Studio', future: 'Universal & Future-Tech Tools'
  });
  // existing tools move into the new categories (no duplicates are created)
  const move = { 'pdf-tools': 'pdfx', 'text-extractor': 'pdfx', 'bg-remover': 'image' };
  const API = 'https://morning-union-c527.pusjangid123.workers.dev';
  const X = window.IX = { API, MAX: 12500 };
  X.moveExisting = () => TOOLS.forEach(t => { if (move[t.id]) t.cat = move[t.id]; });

  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
  const libs = {
    pdfjs: ['pdfjsLib', 'pdf.js/3.11.174/pdf.min.js'], pdflib: ['PDFLib', 'pdf-lib/1.17.1/pdf-lib.min.js'],
    mammoth: ['mammoth', 'mammoth/1.6.0/mammoth.browser.min.js'], xlsx: ['XLSX', 'xlsx/0.18.5/xlsx.full.min.js'],
    zip: ['JSZip', 'jszip/3.10.1/jszip.min.js']
  };
  const pending = {};
  X.lib = k => {
    const [g, p] = libs[k];
    if (window[g]) return Promise.resolve(window[g]);
    return pending[k] || (pending[k] = new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = CDN + p;
      s.onload = () => { if (k === 'pdfjs') pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/3.11.174/pdf.worker.min.js'; ok(window[g]); };
      s.onerror = () => { delete pending[k]; s.remove(); no(new Error('Library load nahi hui. Internet check karein.')); };
      document.head.appendChild(s);
    }));
  };

  X.store = (k, d) => { try { const v = JSON.parse(localStorage.getItem('ix_' + k)); return v == null ? d : v; } catch (e) { return d; } };
  X.save = (k, v) => { try { localStorage.setItem('ix_' + k, JSON.stringify(v)); return true; } catch (e) { toast('Storage full hai'); return false; } };
  X.err = m => `<p class="err">${esc(m)}</p>`;
  X.kpi = a => `<div class="res">${a.map(r => `<div class="rr"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}</div>`;
  X.table = (head, rows) => `<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:.85rem"><tr>${head.map(h => `<th style="text-align:left;padding:7px;border-bottom:2px solid #e2e8f0">${esc(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td style="padding:7px;border-bottom:1px solid #eef2f7;overflow-wrap:anywhere">${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
  X.bars = (items, unit = '') => {
    const mx = Math.max(1e-9, ...items.map(i => Math.abs(i[1])));
    return `<div>${items.map(([l, v]) => `<div style="display:flex;gap:8px;align-items:center;margin:5px 0;font-size:.82rem"><span style="width:32%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l)}</span><div style="flex:1;background:#eef2ff;border-radius:6px"><div style="width:${Math.abs(v) / mx * 100}%;height:16px;border-radius:6px;background:${v < 0 ? '#dc2626' : '#4f46e5'}"></div></div><b style="min-width:70px;text-align:right">${esc(inr(v))}${esc(unit)}</b></div>`).join('')}</div>`;
  };

  /* safe markdown: everything is escaped first */
  X.md = s => String(s || '').split('```').map((p, i) => {
    if (i % 2) return `<pre style="background:#0f172a;color:#e2e8f0;padding:12px;border-radius:10px;overflow:auto;font-size:.8rem">${esc(p.replace(/^[\w+#.-]*\n/, ''))}</pre>`;
    let o = '', list = '', tb = false;
    const close = () => { if (list) o += `</${list}>`; list = ''; if (tb) o += '</table></div>'; tb = false; };
    const inl = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    p.split('\n').forEach(l => {
      let m;
      if (/^\s*\|.*\|\s*$/.test(l)) {
        if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) return;
        if (!tb) { close(); o += '<div style="overflow:auto"><table style="border-collapse:collapse;font-size:.85rem">'; tb = true; }
        o += '<tr>' + l.trim().slice(1, -1).split('|').map(c => `<td style="border:1px solid #e2e8f0;padding:5px 9px">${inl(c.trim())}</td>`).join('') + '</tr>';
      } else if ((m = l.match(/^(#{1,6})\s+(.*)/))) { close(); o += `<h4>${inl(m[2])}</h4>`; }
      else if ((m = l.match(/^\s*(?:([-*•])|(\d+)[.)])\s+(.*)/))) {
        const t = m[1] ? 'ul' : 'ol';
        if (list !== t) { close(); o += t === 'ol' ? `<ol start="${+m[2]}">` : '<ul>'; list = t; }
        o += `<li>${inl(m[3])}</li>`;
      } else { close(); if (l.trim()) o += `<p>${inl(l)}</p>`; }
    });
    close(); return o;
  }).join('');

  // Worker ke paas web search na ho to Wikipedia se sources lo (latest news nahi milti)
  async function wikiSearch(query) {
    try {
      const u = 'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=4&prop=extracts%7Cinfo&exintro=1&explaintext=1&exlimit=4&inprop=url&format=json&origin=*&gsrsearch=' + encodeURIComponent(String(query).slice(0, 250));
      const j = await (await fetch(u)).json();
      return Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index).map(p => ({ title: p.title + ' (Wikipedia)', url: p.fullurl, text: String(p.extract || '').slice(0, 1200) }));
    } catch (e) { return []; }
  }
  const wikiPrompt = (sys, w) => sys + '\n\nWEB RESULTS (Wikipedia only, not live news). Cite as [n] and say if they are not enough:\n' + w.map((x, i) => `[${i + 1}] ${x.title}\n${x.text}`).join('\n\n');
  X.ai = async (sys, user, web) => {
    const c = new AbortController(), timer = setTimeout(() => c.abort(), 90000);
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal,
        body: JSON.stringify({ web: !!web, max_tokens: 3500, messages: [{ role: 'system', content: sys }, { role: 'user', content: String(user).slice(0, 13900) }] }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.reply) throw new Error(j.error || 'AI server se jawab nahi mila (' + r.status + ')');
      if (web && !(j.sources || []).length) {
        const w = await wikiSearch(user);
        if (w.length) { const r2 = await X.ai(wikiPrompt(sys, w), user); return { text: r2.text, sources: w }; }
      }
      return { text: j.reply, sources: j.sources || [] };
    } catch (e) { throw new Error(e.name === 'AbortError' ? 'AI ne bahut der laga di. Dobara try karein.' : e.message === 'Failed to fetch' ? 'AI server se connect nahi hua. Internet check karein.' : e.message); }
    finally { clearTimeout(timer); }
  };
  X.json = async (sys, user) => {
    const r = await X.ai(sys + ' Reply with ONLY valid JSON, no explanation, no code fence.', user);
    const m = r.text.match(/[\[{][\s\S]*[\]}]/);
    try { return JSON.parse(m[0]); } catch (e) { throw new Error('AI ka jawab samajh nahi aaya. Dobara try karein.'); }
  };
  X.result = (out, text, sources, name) => {
    out.innerHTML = `<div class="row" style="margin-bottom:8px"><button type="button" class="btn sm" data-a="copy">Copy</button><button type="button" class="btn sm" data-a="doc">Word (.doc)</button><button type="button" class="btn sm" data-a="pdf">Print / PDF</button></div><div class="doc">${X.md(text)}${sources && sources.length ? '<h4>Sources</h4><ol>' + sources.map(s => /^https?:/.test(s.url) ? `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>` : '').join('') + '</ol>' : ''}</div>`;
    const html = () => `<!doctype html><meta charset="utf-8"><title>${esc(name || 'report')}</title><body style="font-family:Arial;line-height:1.6">${out.querySelector('.doc').innerHTML}`;
    out.querySelector('[data-a=copy]').onclick = () => copy(text);
    out.querySelector('[data-a=doc]').onclick = () => download(new Blob([html()], { type: 'application/msword' }), (name || 'report') + '.doc');
    out.querySelector('[data-a=pdf]').onclick = () => X.print(html());
  };
  X.print = html => {
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 400);
  };

  /* ---------- files ---------- */
  X.fileText = async f => {
    if (f.size > 15e6) throw new Error('File 15 MB se badi hai.');
    const ext = f.name.split('.').pop().toLowerCase();
    if (ext === 'pdf') {
      const lib = await X.lib('pdfjs'), p = await lib.getDocument({ data: await f.arrayBuffer() }).promise;
      let t = '';
      for (let i = 1; i <= p.numPages; i++) {
        const c = await (await p.getPage(i)).getTextContent();
        t += c.items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n';
      }
      if (!t.trim()) throw new Error('Is PDF me text nahi mila (scanned ho sakti hai). File to Text Extractor se OCR karein.');
      return t;
    }
    if (ext === 'docx') return (await (await X.lib('mammoth')).extractRawText({ arrayBuffer: await f.arrayBuffer() })).value;
    if (ext === 'xlsx' || ext === 'xls') {
      const x = await X.lib('xlsx'), w = x.read(await f.arrayBuffer());
      return w.SheetNames.map(s => x.utils.sheet_to_csv(w.Sheets[s])).join('\n');
    }
    const t = await f.text();
    if (t.slice(0, 2000).includes('\u0000')) throw new Error('Ye file type support nahi hai: ' + f.name);
    return t;
  };
  X.csv = text => {
    const rows = []; let r = [], c = '', q = false;
    const first = text.split('\n')[0], d = first.includes('\t') ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"' && !c) q = true;
      else if (ch === d) { r.push(c); c = ''; }
      else if (ch === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; }
      else c += ch;
    }
    if (c || r.length) { r.push(c.replace(/\r$/, '')); rows.push(r); }
    return rows.filter(x => x.some(v => v.trim()));
  };
  // the leading quote stops spreadsheet formula injection
  X.toCSV = rows => rows.map(r => r.map(v => { let s = String(v ?? ''); if (/^[=+@]|^-(?![\d.])/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
  X.num = v => { const n = parseFloat(String(v).replace(/[₹$,%\s]/g, '')); return isFinite(n) ? n : null; };
  X.lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
  X.pairs = s => X.lines(s).map(l => l.split(/[,:|\t]/).map(x => x.trim()));

  /* ---------- UI builders ---------- */
  // field: [id, label, type, default or options]
  const control = ([id, label, type = 'text', d], pre) => {
    const i = `id="${pre}${id}"`; let c;
    if (type === 'area') c = `<textarea ${i} rows="5">${esc(d || '')}</textarea>`;
    else if (type === 'select') c = `<select ${i}>${d.map(o => `<option>${esc(o)}</option>`).join('')}</select>`;
    else if (type === 'file' || type === 'files') c = `<input ${i} type="file" ${type === 'files' ? 'multiple' : ''} ${d ? `accept="${d}"` : ''}>`;
    else c = `<input ${i} type="${type === 'num' ? 'number' : type}" ${type === 'num' ? 'step="any"' : ''} value="${esc(d ?? '')}">`;
    return `<label class="fld ${type === 'area' || type.startsWith('file') ? 'wide' : ''}"><span>${esc(label)}</span>${c}</label>`;
  };
  const read = (root, fields, pre) => {
    const v = {};
    fields.forEach(([id, , type]) => {
      const e = root.querySelector('#' + pre + id);
      v[id] = type === 'file' ? e.files[0] : type === 'files' ? [...e.files] : type === 'num' ? (parseFloat(e.value) || 0) : e.value;
    });
    return v;
  };
  let uid = 0;
  X.form = (el, { fields, button = 'Run', note, run }) => {
    const pre = 'ix' + (++uid) + '_';
    const box = document.createElement('div'); box.className = 'card';
    box.innerHTML = `<div class="form">${fields.map(f => control(f, pre)).join('')}</div><div class="row" style="margin-top:14px"><button type="button" class="btn">${esc(button)}</button></div>${note ? `<p class="note">${esc(note)}</p>` : ''}<div style="margin-top:14px"></div>`;
    el.appendChild(box);
    const btn = box.querySelector('.row .btn'), out = box.lastElementChild;
    btn.onclick = async () => {
      btn.disabled = true; out.innerHTML = '<p class="note">Working…</p>';
      try { await run(read(box, fields, pre), out); }
      catch (e) { console.warn(e); out.innerHTML = X.err((e.message === 'Failed to fetch' ? 'Service se connect nahi ho paaya. Internet check karke dobara try karein.' : e.message) || 'Kuch galat ho gaya.'); }
      btn.disabled = false;
    };
    return box;
  };
  X.tool = (cat, id, ico, name, desc, render) => TOOLS.push({ cat, id, ico, name, desc, render });
  X.simple = (cat, id, ico, name, desc, cfg) => X.tool(cat, id, ico, name, desc, el => { X.form(el, cfg); });

  const AINOTE = 'AI tool: aapka text/file Peeyush AI server par bheja jata hai. Private ya sensitive data na daalein. AI se galti ho sakti hai, verify karein.';
  /* AI tool. o = {fields, task, web, button}. With web, the first field is the search query. */
  X.aiForm = (el, name, o) => X.form(el, {
    fields: o.fields, button: o.button || 'Generate', note: AINOTE + (o.note ? ' ' + o.note : ''),
    run: async (v, out) => {
      let parts = [], cut = false;
      for (const [id, label, type] of o.fields) {
        let val = v[id];
        if (type === 'file') { if (!val) continue; val = await X.fileText(val); }
        if (String(val ?? '').trim()) parts.push([label, String(val)]);
      }
      if (!parts.some(p => { const f = o.fields.find(f => f[1] === p[0]); return f[2] !== 'select'; })) throw new Error('Pehle details bharein.');
      const room = Math.floor(X.MAX / parts.length);
      parts = parts.map(([l, s]) => { if (s.length > room) cut = true; return [l, s.slice(0, room)]; });
      let sys = o.task + ' Reply in the language of the user input (Hinglish if unsure). Use clear Markdown. Never invent facts; if information is missing, say so.';
      let user = parts.map(([l, s]) => `${l}:\n${s}`).join('\n\n');
      if (o.web) { // worker searches using the user message, so keep it to the query only
        user = parts[0][1].slice(0, 300);
        sys += parts.slice(1).map(([l, s]) => `\n${l}: ${s.slice(0, 1500)}`).join('') + '\nCite web results like [1]. If there are no web results, say clearly that nothing could be verified.';
      }
      const r = await X.ai(sys, user, o.web);
      X.result(out, (cut ? '> Note: input lamba tha, sirf shuruaati hissa padha gaya.\n\n' : '') + r.text, r.sources, name.replace(/\W+/g, '-').toLowerCase());
    }
  });
  X.aiTool = (cat, id, ico, name, desc, o) => X.tool(cat, id, ico, name, desc, el => { X.aiForm(el, name, o); });

  /* saved list with add / edit / delete / search / CSV. o = {key, fields, summary(rows), extra(row) -> html} */
  X.tracker = (el, o) => {
    const pre = 'ix' + (++uid) + '_';
    const box = document.createElement('div'); el.appendChild(box);
    let rows = X.store(o.key, []), edit = -1, q = '';
    box.innerHTML = `<div class="card"><div class="form">${o.fields.map(f => control(f, pre)).join('')}</div><div class="row" style="margin-top:14px"><button type="button" class="btn" data-a="add">Add</button><button type="button" class="btn sm" data-a="csv">Export CSV</button></div><p class="note">Data sirf isi browser me save hota hai.</p></div><div data-s></div><div class="card"><input data-q placeholder="Search…" style="width:100%;padding:9px;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:10px"><div data-l></div></div>`;
    const set = r => o.fields.forEach(f => { box.querySelector('#' + pre + f[0]).value = r ? r[f[0]] ?? '' : (f[2] === 'select' ? f[3][0] : f[3] ?? ''); });
    const draw = () => {
      box.querySelector('[data-s]').innerHTML = o.summary && rows.length ? `<div class="card">${o.summary(rows)}</div>` : '';
      const list = rows.map((r, i) => [r, i]).filter(([r]) => !q || Object.values(r).join(' ').toLowerCase().includes(q));
      box.querySelector('[data-l]').innerHTML = list.map(([r, i]) => `<div style="border-bottom:1px solid #eef2f7;padding:10px 0"><b style="overflow-wrap:anywhere">${esc(r[o.fields[0][0]])}</b><div class="note" style="white-space:pre-wrap;margin:2px 0">${o.fields.slice(1).filter(f => r[f[0]] !== '').map(f => esc(f[1]) + ': ' + esc(r[f[0]])).join(' · ')}</div>${o.extra ? o.extra(r) : ''}<div class="row"><button type="button" class="btn sm" data-e="${i}">Edit</button><button type="button" class="btn sm red" data-d="${i}">Delete</button></div></div>`).join('') || '<p class="note">Abhi kuch nahi hai.</p>';
    };
    box.onclick = e => {
      const d = e.target.dataset;
      if (d.a === 'add') {
        const v = read(box, o.fields, pre);
        if (!String(v[o.fields[0][0]]).trim()) return toast(o.fields[0][1] + ' bharein');
        if (edit >= 0) rows[edit] = Object.assign(rows[edit], v); else rows.unshift(v);
        edit = -1; box.querySelector('[data-a=add]').textContent = 'Add'; set(); X.save(o.key, rows); draw();
      } else if (d.a === 'csv') download(new Blob(['﻿' + X.toCSV([o.fields.map(f => f[1]), ...rows.map(r => o.fields.map(f => r[f[0]]))])], { type: 'text/csv' }), o.key + '.csv');
      else if (d.e != null) { edit = +d.e; set(rows[edit]); box.querySelector('[data-a=add]').textContent = 'Update'; box.scrollIntoView(); }
      else if (d.d != null && confirm('Delete karein?')) { rows.splice(+d.d, 1); edit = -1; X.save(o.key, rows); draw(); }
    };
    box.querySelector('[data-q]').oninput = e => { q = e.target.value.toLowerCase(); draw(); };
    draw();
    return { add: r => { rows = X.store(o.key, []); rows.unshift(r); X.save(o.key, rows); draw(); } };
  };
  X.track = (cat, id, ico, name, desc, o) => X.tool(cat, id, ico, name, desc, el => { X.tracker(el, Object.assign({ key: id }, o)); });
  X.count = (rows, k) => Object.entries(rows.reduce((a, r) => (a[r[k]] = (a[r[k]] || 0) + 1, a), {}));
  X.ics = (events, name) => {
    const e = s => String(s).replace(/[\;,]/g, '\\$&').replace(/\n/g, '\\n');
    const body = events.map((v, i) => `BEGIN:VEVENT\r\nUID:${Date.now()}-${i}@peeyush-tools\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}\r\nDTSTART${v.time ? '' : ';VALUE=DATE'}:${v.date.replace(/-/g, '')}${v.time ? 'T' + v.time.replace(':', '') + '00' : ''}\r\nSUMMARY:${e(v.title)}\r\n${v.rule ? 'RRULE:FREQ=' + v.rule + '\r\n' : ''}BEGIN:VALARM\r\nTRIGGER:-PT10M\r\nACTION:DISPLAY\r\nDESCRIPTION:${e(v.title)}\r\nEND:VALARM\r\nEND:VEVENT`).join('\r\n');
    download(new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Peeyush Tools Hub//EN\r\n${body}\r\nEND:VCALENDAR`], { type: 'text/calendar' }), name + '.ics');
  };
  X.addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  X.diff = (a, b) => { // line diff (LCS)
    const A = a.split('\n').slice(0, 2500), B = b.split('\n').slice(0, 2500), n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && A[i] === B[j]) { out.push([' ', A[i]]); i++; j++; }
      else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) out.push(['+', B[j++]]);
      else out.push(['-', A[i++]]);
    }
    return out;
  };
  X.diffHTML = d => `<p class="note">${d.filter(x => x[0] === '+').length} lines added, ${d.filter(x => x[0] === '-').length} removed</p><pre style="max-height:420px;overflow:auto;font-size:.8rem;white-space:pre-wrap">${d.map(([s, l]) => `<div style="background:${s === '+' ? '#dcfce7' : s === '-' ? '#fee2e2' : 'transparent'}">${s} ${esc(l)}</div>`).join('')}</pre>`;
  X.sha = async (buf, alg = 'SHA-256') => [...new Uint8Array(await crypto.subtle.digest(alg, buf))].map(b => b.toString(16).padStart(2, '0')).join('');
})();
