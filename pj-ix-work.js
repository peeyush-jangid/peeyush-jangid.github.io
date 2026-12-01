/* ===== Office & Productivity + Creator & Freelancer + Universal tools ===== */
(function () {
  const X = IX, O = 'office', C = 'creator', U = 'future';
  const PRI = ['Medium', 'High', 'Low'], ST = ['To do', 'In progress', 'Done'];
  const board = r => ST.map(s => `<h4>${s} (${r.filter(x => x.status === s).length})</h4>${r.filter(x => x.status === s).map(x => `<div>• ${esc(Object.values(x)[0])}</div>`).join('')}`).join('');
  const overdue = (r, k) => { const o = r.filter(x => x[k] && x[k] < todayStr() && x.status !== 'Done'); return o.length ? `<p class="err">${o.length} overdue</p>` : ''; };

  /* ---------- Office ---------- */
  X.tool(O, 'smart-workspace', '🧭', 'Smart Workspace', 'Notes, to-dos and links on one page', el => {
    el.innerHTML = '<div class="card"><h3>Scratchpad</h3><textarea id="ws-n" rows="5" style="width:100%"></textarea><p class="note">Auto-save hota hai.</p></div><h3>To-do</h3><div id="ws-t"></div><h3>Links</h3><div id="ws-l"></div>';
    const n = el.querySelector('#ws-n'); n.value = X.store('ws-note', ''); n.oninput = () => X.save('ws-note', n.value);
    X.tracker(el.querySelector('#ws-t'), { key: 'ws-todo', fields: [['task', 'Task'], ['status', 'Status', 'select', ST]] });
    X.tracker(el.querySelector('#ws-l'), { key: 'ws-links', fields: [['name', 'Name'], ['url', 'URL', 'url']], extra: r => /^https?:\/\//i.test(r.url) ? `<p><a href="${esc(r.url)}" target="_blank" rel="noopener">Open</a></p>` : '' });
  });
  X.track(O, 'project-studio', '🏗️', 'Project Management Studio', 'Tasks by stage with due dates', {
    fields: [['task', 'Task'], ['project', 'Project'], ['status', 'Status', 'select', ST], ['priority', 'Priority', 'select', PRI], ['due', 'Due date', 'date']],
    summary: r => overdue(r, 'due') + board(r)
  });
  X.track(O, 'team-tasks', '👥', 'Team Task Manager', 'Assign work and see each person’s load', {
    fields: [['task', 'Task'], ['who', 'Assigned to'], ['status', 'Status', 'select', ST], ['due', 'Due date', 'date']],
    summary: r => overdue(r, 'due') + '<h4>Open tasks per person</h4>' + X.bars(X.count(r.filter(x => x.status !== 'Done'), 'who'))
  });
  X.tool(O, 'action-tracker', '✅', 'Meeting Action Tracker', 'Pull action items from notes and track them', el => {
    const top = document.createElement('div'), list = document.createElement('div'); el.append(top, list);
    const t = X.tracker(list, { key: 'actions', fields: [['action', 'Action item'], ['who', 'Owner'], ['due', 'Due date', 'date'], ['status', 'Status', 'select', ST]], summary: r => overdue(r, 'due') + X.bars(X.count(r, 'status')) });
    X.form(top, {
      fields: [['notes', 'Paste meeting notes', 'area']], button: 'Extract action items', note: 'Notes AI server par jate hain.',
      run: async (v, out) => {
        if (!v.notes.trim()) throw new Error('Notes paste karein.');
        const a = await X.json('Extract action items as a JSON array of {"action":"","who":"","due":"YYYY-MM-DD or empty"}. Only items actually in the notes. Today is ' + todayStr() + '.', v.notes.slice(0, 10000));
        const items = (Array.isArray(a) ? a : []).filter(x => x && x.action);
        items.reverse().forEach(x => t.add({ action: String(x.action), who: String(x.who || ''), due: /^\d{4}-\d\d-\d\d$/.test(x.due) ? x.due : '', status: 'To do' }));
        out.innerHTML = `<p class="note">${items.length} action items add hue.</p>`;
      }
    });
  });
  const eventsTool = (key, fields, toEvent, label) => el => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = label; b.style.marginBottom = '12px'; el.appendChild(b);
    X.tracker(el, { key, fields });
    b.onclick = () => { const e = X.store(key, []).map(toEvent).filter(e => e.date); e.length ? X.ics(e, key) : toast('Pehle date ke saath entry add karein'); };
  };
  X.tool(O, 'calendar-planner', '🗓️', 'Smart Calendar Planner', 'Plan events and export to your calendar', eventsTool('calendar', [['title', 'Event'], ['date', 'Date', 'date', todayStr()], ['time', 'Time', 'time'], ['place', 'Place / notes']], r => ({ title: r.title, date: r.date, time: r.time }), 'Export to calendar (.ics)'));
  X.tool(O, 'workflow-scheduler', '⏱️', 'Workflow Scheduler', 'Recurring work with calendar reminders', eventsTool('schedule', [['title', 'Workflow / task'], ['repeat', 'Repeats', 'select', ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']], ['date', 'Starts on', 'date', todayStr()], ['time', 'Time', 'time', '09:00'], ['steps', 'Steps', 'area']], r => ({ title: r.title, date: r.date, time: r.time, rule: r.repeat }), 'Export reminders (.ics)'));
  X.simple(O, 'document-automation', '🤖', 'Document Automation', 'Fill a {{template}} for every CSV row', {
    fields: [['tpl', 'Template with {{column}} names', 'area', 'Dear {{name}},\n\nYour fee of ₹{{amount}} is due on {{date}}.\n\nRegards'], ['data', 'CSV data', 'area', 'name,amount,date\nAsha,500,5 Dec\nRavi,750,8 Dec']], button: 'Generate documents',
    run: async (v, out) => {
      const [head, ...rows] = X.csv(v.data); if (!rows.length) throw new Error('CSV me data rows chahiye.');
      const docs = rows.slice(0, 500).map(r => v.tpl.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, k) => { const i = head.findIndex(h => h.trim() === k); return i < 0 ? m : r[i] ?? ''; }));
      out.innerHTML = `<p class="note">${docs.length} documents</p><button type="button" class="btn sm">Download ZIP</button><pre style="white-space:pre-wrap">${esc(docs[0])}</pre>`;
      out.querySelector('button').onclick = async () => { try { const Z = await X.lib('zip'), z = new Z(); docs.forEach((d, i) => z.file(`document-${i + 1}.txt`, d)); download(await z.generateAsync({ type: 'blob' }), 'documents.zip'); } catch (e) { toast(e.message); } };
    }
  });
  X.aiTool(O, 'excel-ai', '📗', 'Excel Formula Intelligence', 'Describe the task, get the formula', {
    fields: [['task', 'What should the formula do? (or paste a formula to explain)', 'area'], ['layout', 'Your columns, e.g. A=Name, B=Sales'], ['app', 'App', 'select', ['Excel 365', 'Excel 2016/2019', 'Google Sheets']]],
    task: 'Give the exact spreadsheet formula in a code block, explain each part, and add one worked example and a common error fix.'
  });
  X.simple(O, 'data-cleaning', '🧹', 'Data Cleaning Studio', 'Trim, dedupe and fix CSV data', {
    fields: [['file', 'CSV / Excel file', 'file', '.csv,.xlsx,.xls,.txt'], ['data', 'Or paste CSV', 'area'], ['dup', 'Remove duplicate rows', 'select', ['Yes', 'No']], ['cs', 'Text case', 'select', ['Keep', 'Title Case', 'UPPER', 'lower']], ['empty', 'Rows with empty cells', 'select', ['Keep', 'Remove']]], button: 'Clean',
    run: async (v, out) => {
      const [head, ...rows] = X.csv(v.file ? await X.fileText(v.file) : v.data);
      if (!head || !rows.length) throw new Error('Header aur data chahiye.');
      const fix = s => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return v.cs === 'UPPER' ? s.toUpperCase() : v.cs === 'lower' ? s.toLowerCase() : v.cs === 'Title Case' ? s.toLowerCase().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase()) : s; };
      let r = rows.map(x => head.map((_, i) => fix(x[i])));
      if (v.empty === 'Remove') r = r.filter(x => x.every(c => c !== ''));
      if (v.dup === 'Yes') { const seen = new Set(); r = r.filter(x => { const k = JSON.stringify(x).toLowerCase(); return !seen.has(k) && seen.add(k); }); }
      const clean = [head.map(h => h.trim()), ...r];
      out.innerHTML = X.kpi([['Rows before', String(rows.length)], ['Rows after', String(r.length)]]) + '<button type="button" class="btn sm">Download clean CSV</button>' + X.table(clean[0], r.slice(0, 30));
      out.querySelector('button').onclick = () => download(new Blob(['﻿' + X.toCSV(clean)], { type: 'text/csv' }), 'cleaned.csv');
    }
  });
  X.tool(O, 'time-tracking', '⌛', 'Time Tracking Analytics', 'Timer, time log and project totals', el => {
    el.innerHTML = '<div class="card"><div class="form"><label class="fld"><span>Working on</span><input id="tt-n"></label><label class="fld"><span>Project</span><input id="tt-p"></label></div><div class="row" style="margin-top:10px"><button type="button" class="btn" id="tt-b"></button><b id="tt-c"></b></div></div><div></div>';
    const g = i => el.querySelector('#tt-' + i);
    const t = X.tracker(el.lastElementChild, { key: 'timelog', fields: [['task', 'Task'], ['project', 'Project'], ['min', 'Minutes', 'num'], ['date', 'Date', 'date', todayStr()]], summary: r => { const m = {}; r.forEach(x => m[x.project || '—'] = (m[x.project || '—'] || 0) + (+x.min || 0)); return '<h4>Hours by project</h4>' + X.bars(Object.entries(m).map(([k, v]) => [k, +(v / 60).toFixed(2)]), ' h'); } });
    let run = X.store('timer', null);
    const paint = () => { g('b').textContent = run ? '■ Stop and save' : '▶ Start timer'; if (run) { const s = Math.floor((Date.now() - run.at) / 1000); g('c').textContent = `${run.task}: ${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}m ${s % 60}s`; } else g('c').textContent = ''; };
    g('b').onclick = () => {
      if (run) { t.add({ task: run.task, project: run.project, min: Math.max(1, Math.round((Date.now() - run.at) / 60000)), date: todayStr() }); run = null; }
      else run = { task: g('n').value.trim() || 'Work', project: g('p').value.trim(), at: Date.now() };
      X.save('timer', run); paint();
    };
    const iv = setInterval(paint, 1000); CLEANUP = () => clearInterval(iv); paint();
  });

  /* ---------- Creator & Freelancer ---------- */
  const ai = (cat, id, ico, name, desc, fields, task) => X.aiTool(cat, id, ico, name, desc, { fields, task });
  ai(C, 'content-repurposer', '♻️', 'Content Repurposing Studio', 'One piece of content into many posts', [['content', 'Original content', 'area'], ['file', 'Or file', 'file', '.pdf,.docx,.txt']], 'Repurpose into: LinkedIn post, 5-tweet thread, Instagram caption with hashtags, short video script, email newsletter. Keep facts unchanged.');
  X.tool(C, 'youtube-growth', '▶️', 'YouTube Growth Analyzer', 'Video stats analysis and ideas', el => {
    X.form(el, {
      fields: [['data', 'Title, views, likes, comments, click-through %, avg view %', 'area', 'Excel VLOOKUP, 5200, 310, 24, 6.1, 42\nHVAC basics, 900, 80, 12, 3.2, 55']], button: 'Analyze stats',
      run: (v, out) => {
        const r = X.pairs(v.data).filter(a => a.length >= 4 && +a[1] > 0).map(([t, vw, l, c, ctr, avp]) => [t, +vw, ((+l + +c) / +vw * 100).toFixed(1) + '%', ctr ? ctr + '%' : '—', avp ? avp + '%' : '—']).sort((a, b) => b[1] - a[1]);
        if (!r.length) throw new Error('Stats daalein (titles me comma na rakhein).');
        out.innerHTML = X.bars(r.map(x => [x[0], x[1]]), ' views') + X.table(['Video', 'Views', 'Engagement', 'CTR', 'Avg viewed'], r);
      }
    });
    X.aiForm(el, 'YouTube plan', { button: 'Get growth ideas', fields: [['niche', 'Channel niche'], ['stats', 'Titles and stats', 'area']], task: 'Suggest title and thumbnail improvements, 10 video ideas and a posting plan. Do not claim live trend data.' });
  });
  ai(C, 'social-planner', '📱', 'Social Media Planner', 'Posting plan with captions', [['brand', 'Brand / niche'], ['goal', 'Goal'], ['platform', 'Platform', 'select', ['Instagram', 'LinkedIn', 'Facebook', 'X (Twitter)', 'YouTube']], ['days', 'Days', 'num', 7]], 'Create a day-wise social media plan table: date slot, format, hook, caption, hashtags.');
  ai(C, 'brand-voice', '🗣️', 'Brand Voice Analyzer', 'Describe and keep a consistent tone', [['samples', 'Paste 3 or more writing samples', 'area'], ['draft', 'Optional: draft to rewrite in that voice', 'area']], 'Describe the brand voice (tone, vocabulary, sentence style, do and do not). If a draft is given, rewrite it in this voice.');
  ai(C, 'client-brief', '📨', 'Client Brief Analyzer', 'Requirements, gaps and questions', [['brief', 'Client message / brief', 'area'], ['file', 'Or file', 'file', '.pdf,.docx,.txt']], 'Extract deliverables, deadline, budget, constraints; list unclear points, questions to ask the client and red flags.');
  ai(C, 'proposal-builder', '🤝', 'Freelance Proposal Builder', 'Client-ready proposal', [['brief', 'Project details', 'area'], ['you', 'About you / experience', 'area'], ['price', 'Price'], ['time', 'Timeline']], 'Write a persuasive but honest freelance proposal with understanding, approach, deliverables, timeline, price, terms. Use [brackets] for missing facts.');
  ai(C, 'scope-generator', '📐', 'Project Scope Generator', 'Scope of work with exclusions', [['project', 'Project description', 'area'], ['revisions', 'Revision rounds included', 'num', 2]], 'Write a scope of work: objectives, deliverables, exclusions, assumptions, milestones, acceptance criteria, revision and change-request policy.');
  X.track(C, 'revision-tracker', '🔂', 'Revision Tracker', 'Client changes and rounds used', {
    fields: [['change', 'Requested change'], ['project', 'Project'], ['round', 'Round', 'num', 1], ['status', 'Status', 'select', ST], ['date', 'Date', 'date', todayStr()]],
    summary: r => X.table(['Project', 'Highest round', 'Open changes'], [...new Set(r.map(x => x.project))].map(p => { const a = r.filter(x => x.project === p); return [p || '—', Math.max(...a.map(x => +x.round || 0)), a.filter(x => x.status !== 'Done').length]; }))
  });
  X.tool(C, 'content-calendar', '📆', 'Content Calendar Intelligence', 'Plan posts and spot empty days', el => {
    X.tracker(el, {
      key: 'content-cal', fields: [['topic', 'Topic'], ['date', 'Publish date', 'date', todayStr()], ['platform', 'Platform', 'select', ['Instagram', 'YouTube', 'LinkedIn', 'Blog', 'Facebook', 'X']], ['status', 'Status', 'select', ['Idea', 'Draft', 'Scheduled', 'Published']]],
      summary: r => { const next = Array.from({ length: 14 }, (_, i) => X.addDays(todayStr(), i)), gaps = next.filter(d => !r.some(x => x.date === d)); return X.bars(X.count(r, 'platform')) + `<p class="note">Agle 14 din me ${gaps.length} khaali din: ${esc(gaps.join(', '))}</p>`; }
    });
  });
  X.simple(C, 'income-planner', '💰', 'Creator Income Planner', 'Hours and projects needed for your target', {
    fields: [['target', 'Monthly take-home target', 'num', 60000], ['tax', 'Tax + fees %', 'num', 15], ['exp', 'Monthly expenses', 'num', 5000], ['rate', 'Hourly rate', 'num', 600], ['project', 'Average project value', 'num', 12000], ['other', 'Other monthly income (ads, sponsors)', 'num', 0]], button: 'Plan',
    run: (v, out) => {
      if (!(v.tax < 100 && v.rate > 0 && v.project > 0)) throw new Error('Values check karein.');
      const gross = Math.max(0, v.target / (1 - v.tax / 100) + v.exp - v.other);
      out.innerHTML = X.kpi([['Earn from clients / month', cur(Math.ceil(gross))], ['Billable hours / month', String(Math.ceil(gross / v.rate))], ['Billable hours / week', (gross / v.rate / 4.33).toFixed(1)], ['Projects / month', (gross / v.project).toFixed(1)], ['Yearly target', cur(Math.ceil(gross * 12))]]);
    }
  });

  /* ---------- Universal & future-tech ---------- */
  X.tool(U, 'universal-file', '🗃️', 'Universal File Intelligence', 'Type, fingerprint and summary of any file', el => {
    X.form(el, {
      fields: [['f', 'Any file', 'file']], button: 'Inspect',
      run: async (v, out) => {
        const f = v.f; if (!f) throw new Error('File chunein.');
        if (f.size > 200e6) throw new Error('File 200 MB se badi hai.');
        const buf = await f.arrayBuffer(), head = [...new Uint8Array(buf.slice(0, 12))].map(b => b.toString(16).padStart(2, '0')).join('');
        const sig = [['25504446', 'PDF'], ['89504e47', 'PNG image'], ['ffd8ff', 'JPEG image'], ['47494638', 'GIF image'], ['504b0304', 'ZIP / Office document'], ['52617221', 'RAR archive'], ['1f8b', 'GZIP'], ['4d5a', 'Windows program'], ['7f454c46', 'Linux program'], ['494433', 'MP3 audio'], ['d0cf11e0', 'Old Office document']].find(s => head.startsWith(s[0]));
        let preview = ''; try { preview = (await X.fileText(f)).slice(0, 1500); } catch (e) { }
        out.innerHTML = X.kpi([['Name', f.name], ['Detected type', sig ? sig[1] : preview ? 'Text' : 'Unknown binary'], ['Browser type', f.type || '—'], ['Size', (f.size / 1024).toFixed(1) + ' KB'], ['Modified', new Date(f.lastModified).toLocaleString()], ['SHA-256', await X.sha(buf)]]) + (preview ? `<h4>Preview</h4><pre style="white-space:pre-wrap;max-height:260px;overflow:auto">${esc(preview)}</pre>` : '');
      }
    });
    X.aiForm(el, 'File summary', { button: 'AI summary', fields: [['file', 'Document to summarise', 'file']], task: 'Say what this file is, summarise it and list key data and next actions.' });
  });
  X.simple(U, 'simulation-lab', '🎲', 'AI Simulation Lab', 'Monte Carlo what-if simulation', {
    fields: [['data', 'Variables: name, minimum, likely, maximum', 'area', 'price, 90, 100, 115\nunits, 800, 1000, 1500\ncost, 55000, 60000, 75000'], ['formula', 'Result formula (use variable names, + - * / and brackets)', 'text', 'price * units - cost'], ['n', 'Runs', 'select', ['1000', '10000', '50000']]], button: 'Simulate',
    run: (v, out) => {
      const vars = X.pairs(v.data).map(a => ({ n: a[0], a: +a[1], m: +a[2], b: +a[3] }));
      if (!vars.length || vars.some(x => !/^[A-Za-z_]\w*$/.test(x.n) || !(x.a <= x.m && x.m <= x.b))) throw new Error('Har line: name, min, likely, max');
      const names = vars.map(x => x.n);
      if ((v.formula.match(/[A-Za-z_]\w*|\S/g) || []).some(t => /^[A-Za-z_]/.test(t) ? !names.includes(t) : !/^[\d.+\-*/()]$/.test(t))) throw new Error('Formula me sirf variable names, numbers aur + - * / ( ) chalte hain.');
      let fn; try { fn = Function(...names, 'return (' + v.formula + ')'); } catch (e) { throw new Error('Formula sahi nahi hai.'); }
      const tri = ({ a, m, b }) => { if (a === b) return a; const u = Math.random(), c = (m - a) / (b - a); return u < c ? a + Math.sqrt(u * (b - a) * (m - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - m)); };
      const r = Array.from({ length: +v.n }, () => fn(...vars.map(tri))).filter(isFinite).sort((a, b) => a - b);
      if (!r.length) throw new Error('Result nahi nikla.');
      const q = p => r[Math.min(r.length - 1, Math.floor(p * r.length))], min = r[0], step = (r[r.length - 1] - min) / 10 || 1, h = new Array(10).fill(0);
      r.forEach(x => h[Math.min(9, Math.floor((x - min) / step))]++);
      out.innerHTML = X.kpi([['Average', inr(r.reduce((a, b) => a + b) / r.length)], ['Low case (10%)', inr(q(.1))], ['Middle (50%)', inr(q(.5))], ['High case (90%)', inr(q(.9))], ['Chance below zero', (r.filter(x => x < 0).length / r.length * 100).toFixed(1) + '%']]) + X.bars(h.map((c, i) => [`${inr(min + i * step, 0)}+`, c]));
    }
  });
  X.tool(U, 'digital-twin', '🧬', 'Personal Digital Twin', 'Your profile with AI what-if advice', el => {
    X.aiForm(el, 'What if', { button: 'Ask my twin', fields: [['profile', 'About you: goals, routine, skills, money, health habits', 'area'], ['q', 'What-if question', 'area']], task: 'Act as a reflective what-if advisor using only this profile: likely effects, trade-offs, assumptions and a small experiment to try. Not medical, legal or financial advice.', note: 'Profile is browser me save hota hai.' });
    const a = el.querySelector('textarea'); a.value = X.store('twin', ''); a.oninput = () => X.save('twin', a.value);
  });
  X.track(U, 'knowledge-system', '🧠', 'Knowledge Management System', 'Searchable knowledge cards with tags', {
    fields: [['title', 'Title'], ['tags', 'Tags'], ['source', 'Source / link'], ['body', 'Details', 'area']],
    summary: r => `<p class="note">${r.length} cards · tags: ${esc([...new Set(r.flatMap(x => String(x.tags).split(/[, ]+/)).filter(Boolean))].join(', '))}</p>`
  });
  X.track(U, 'life-command', '🎛️', 'Life Command Center', 'Goals and habits with progress', {
    fields: [['goal', 'Goal / habit'], ['area', 'Area', 'select', ['Career', 'Health', 'Money', 'Learning', 'Family', 'Personal']], ['progress', 'Progress %', 'num', 0], ['next', 'Next step'], ['due', 'Target date', 'date']],
    summary: r => X.bars(r.slice(0, 15).map(x => [x.goal, Math.max(0, Math.min(100, +x.progress || 0))]), '%')
  });
  X.simple(U, 'decision-lab', '⚖️', 'Smart Decision Lab', 'Weighted scoring to compare options', {
    fields: [['crit', 'Criteria: name, weight', 'area', 'Salary, 5\nGrowth, 4\nCommute, 2'], ['opts', 'Options: name, score 1-10 for each criterion', 'area', 'Job A, 8, 6, 5\nJob B, 6, 9, 8']], button: 'Rank options',
    run: (v, out) => {
      const c = X.pairs(v.crit).map(a => [a[0], +a[1] || 0]), total = c.reduce((a, x) => a + x[1], 0);
      const o = X.pairs(v.opts);
      if (!total || !o.length || o.some(a => a.length !== c.length + 1)) throw new Error(`Har option me ${c.length} scores hone chahiye.`);
      const r = o.map(a => [a[0], +(c.reduce((s, x, i) => s + x[1] * (+a[i + 1] || 0), 0) / total).toFixed(2)]).sort((a, b) => b[1] - a[1]);
      out.innerHTML = `<h4>Top: ${esc(r[0][0])}</h4>` + X.bars(r, ' / 10');
    }
  });
  X.simple(U, 'data-converter', '🔃', 'Universal Data Converter', 'CSV, JSON, XML, Excel conversion', {
    fields: [['file', 'File (CSV, JSON, XML, XLSX)', 'file', '.csv,.tsv,.json,.xml,.xlsx,.xls,.txt'], ['data', 'Or paste data', 'area'], ['to', 'Convert to', 'select', ['JSON', 'CSV', 'XML', 'Excel', 'Markdown table']]], button: 'Convert',
    run: async (v, out) => {
      const t = (v.file ? await X.fileText(v.file) : v.data).replace(/^﻿/, '').trim(); if (!t) throw new Error('Data daalein.');
      let rows;
      if (t[0] === '[' || t[0] === '{') {
        let j; try { j = JSON.parse(t); } catch (e) { throw new Error('Invalid JSON.'); }
        const a = Array.isArray(j) ? j : [j], keys = [...new Set(a.flatMap(o => Object.keys(o || {})))];
        rows = [keys, ...a.map(o => keys.map(k => typeof o?.[k] === 'object' ? JSON.stringify(o[k]) : String(o?.[k] ?? '')))];
      } else if (t[0] === '<') {
        const d = new DOMParser().parseFromString(t, 'text/xml'); if (d.querySelector('parsererror')) throw new Error('Invalid XML.');
        const items = [...d.documentElement.children], keys = [...new Set(items.flatMap(i => [...i.children].map(c => c.tagName)))];
        rows = [keys, ...items.map(i => keys.map(k => [...i.children].find(c => c.tagName === k)?.textContent ?? ''))];
      } else rows = X.csv(t);
      if (!rows.length || !rows[0].length) throw new Error('Table jaisa data nahi mila.');
      const [head, ...body] = rows;
      if (v.to === 'Excel') { const x = await X.lib('xlsx'), w = x.utils.book_new(); x.utils.book_append_sheet(w, x.utils.aoa_to_sheet(rows), 'Data'); x.writeFile(w, 'converted.xlsx'); out.innerHTML = '<p class="note">Excel file download ho gayi.</p>'; return; }
      const tag = k => (k.replace(/[^\w.-]/g, '_').replace(/^(?![A-Za-z_])/, '_'));
      const text = v.to === 'JSON' ? JSON.stringify(body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']))), null, 2) : v.to === 'CSV' ? X.toCSV(rows) : v.to === 'XML' ? `<?xml version="1.0"?>\n<rows>\n${body.map(r => `  <row>${head.map((h, i) => `<${tag(h)}>${esc(r[i])}</${tag(h)}>`).join('')}</row>`).join('\n')}\n</rows>` : [head, head.map(() => '---'), ...body].map(r => '| ' + r.map(c => String(c).replace(/\|/g, '\\|')).join(' | ') + ' |').join('\n');
      out.innerHTML = `<div class="row"><button type="button" class="btn sm">Copy</button><button type="button" class="btn sm">Download</button></div><pre style="max-height:380px;overflow:auto;white-space:pre-wrap">${esc(text.slice(0, 100000))}</pre>`;
      const [c, d] = out.querySelectorAll('button'); c.onclick = () => copy(text); d.onclick = () => download(new Blob([text]), 'converted.' + { JSON: 'json', CSV: 'csv', XML: 'xml', 'Markdown table': 'md' }[v.to]);
    }
  });
  X.tool(U, 'automation-studio', '⚙️', 'Personal Automation Studio', 'Chain text steps and save your recipe', el => {
    const STEPS = {
      trim: s => s.split('\n').map(l => l.trim()).join('\n'), noblank: s => s.split('\n').filter(l => l.trim()).join('\n'), unique: s => [...new Set(s.split('\n'))].join('\n'), sort: s => s.split('\n').sort((a, b) => a.localeCompare(b)).join('\n'),
      upper: s => s.toUpperCase(), lower: s => s.toLowerCase(), emails: s => (s.match(/[\w.+-]+@[\w-]+\.[\w.-]*\w/g) || []).join('\n'), phones: s => (s.match(/(\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g) || []).join('\n'),
      urls: s => (s.match(/https?:\/\/[^\s<>"']+/g) || []).join('\n'), number: s => s.split('\n').map((l, i) => `${i + 1}. ${l}`).join('\n'), comma: s => s.split('\n').join(', '), split: s => s.split(',').map(x => x.trim()).join('\n')
    };
    const form = X.form(el, {
      fields: [['text', 'Input text', 'area'], ['steps', 'Steps in order: ' + Object.keys(STEPS).join(', '), 'text', X.store('recipe', 'trim, noblank, unique, sort')]], button: 'Run automation',
      run: (v, out) => {
        const names = v.steps.split(/[,>\s]+/).filter(Boolean), bad = names.find(n => !Object.prototype.hasOwnProperty.call(STEPS, n));
        if (bad) throw new Error('Unknown step: ' + bad);
        X.save('recipe', v.steps);
        const r = names.reduce((s, n) => STEPS[n](s), v.text);
        out.innerHTML = `<button type="button" class="btn sm">Copy result</button><pre style="white-space:pre-wrap">${esc(r)}</pre>`;
        out.querySelector('button').onclick = () => copy(r);
      }
    });
    return form;
  });
})();
