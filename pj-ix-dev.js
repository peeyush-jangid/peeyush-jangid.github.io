/* ===== Developer & Engineering Studio ===== */
(function () {
  const X = IX, D = 'dev';
  const CODE = '.js,.ts,.jsx,.tsx,.py,.java,.c,.cpp,.cs,.php,.go,.rb,.rs,.html,.css,.sql,.json,.yml,.yaml,.sh,.txt,.log,.env,.md';
  const input = async v => { const t = v.file ? await X.fileText(v.file) : v.text; if (!String(t || '').trim()) throw new Error('Input paste karein ya file chunein.'); return t; };
  const src = (label, ph) => [['text', label, 'area', ph], ['file', 'Or choose a file', 'file', CODE]];

  X.aiTool(D, 'code-reviewer', '🧑‍💻', 'AI Code Reviewer', 'Bugs, readability and improvements', {
    fields: src('Code'), button: 'Review',
    task: 'Review the code: bugs first (with line references), security issues, performance, readability, then corrected snippets. Do not report issues you cannot point to.'
  });

  /* secret / security patterns: everything below stays in the browser */
  const SECRETS = [['AWS access key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/], ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/], ['GitHub token', /\b(gh[pousr]_[0-9A-Za-z]{36,}|github_pat_\w{40,})\b/], ['Slack token', /\bxox[abprs]-[0-9A-Za-z-]{10,}/], ['Stripe live key', /\b(sk|rk)_live_[0-9A-Za-z]{16,}/], ['OpenAI-style key', /\bsk-[A-Za-z0-9_-]{32,}/], ['Private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/], ['JWT', /\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,}/], ['Password / secret assignment', /(password|passwd|pwd|secret|api[_-]?key|access[_-]?token)["']?\s*[:=]\s*["'][^"'\s]{6,}["']/i], ['Database URL with password', /\b(mongodb(\+srv)?|postgres(ql)?|mysql|redis):\/\/[^\s:@/]+:[^\s@/]+@/i]];
  const RISKS = [['eval / Function constructor', /\beval\s*\(|new Function\s*\(/], ['innerHTML assignment (XSS risk)', /\.(inner|outer)HTML\s*\+?=|document\.write\s*\(|dangerouslySetInnerHTML/], ['Possible SQL built by string concatenation', /(SELECT|INSERT|UPDATE|DELETE)\b.{0,80}(["']\s*\+|\$\{|%s["']\s*%|f["'])/i], ['Shell command execution', /\b(os\.system|subprocess\.\w+\(.*shell\s*=\s*True|child_process|shell_exec)\b/], ['Weak hash (MD5/SHA1)', /\b(md5|sha1)\s*\(/i], ['TLS verification disabled', /verify\s*=\s*False|rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED/], ['Unsafe deserialization', /\bpickle\.loads?\b|yaml\.load\((?!.*Safe)|unserialize\s*\(/], ['Insecure http URL', /["']http:\/\/(?!localhost|127\.|www\.w3\.org)/], ['Math.random for secrets', /(token|password|secret|otp).{0,40}Math\.random/i], ['CORS allows every origin', /Access-Control-Allow-Origin["']?\s*[,:]\s*["']\*/]];
  const scan = async (v, out, rules, mask) => {
    const files = v.files.length ? v.files : [null];
    const found = [];
    for (const f of files) {
      const text = f ? await f.text() : v.text;
      text.split('\n').forEach((line, i) => rules.forEach(([name, re]) => {
        const m = line.match(re);
        if (m) found.push([f ? f.name : 'pasted', i + 1, name, mask ? m[0].slice(0, 6) + '••••••' : line.trim().slice(0, 120)]);
      }));
    }
    if (!v.files.length && !v.text.trim()) throw new Error('Code paste karein ya files chunein.');
    out.innerHTML = X.kpi([['Findings', String(found.length)]]) + (found.length ? X.table(['File', 'Line', 'Issue', 'Match'], found.slice(0, 200)) : '<p class="note">In rules se kuch nahi mila. Iska matlab code poori tarah safe hai, aisa nahi.</p>');
  };
  const SCANF = [['text', 'Paste code', 'area'], ['files', 'Or choose files', 'files', CODE]];
  X.simple(D, 'code-security', '🛡️', 'Code Security Scanner', 'Risky patterns, checked locally', { fields: SCANF, button: 'Scan', note: 'Pattern-based scan. Code browser se bahar nahi jata.', run: (v, o) => scan(v, o, [...RISKS, ...SECRETS], false) });
  X.simple('sec', 'secret-scanner', '🔑', 'Source Code Secret Scanner', 'Find leaked keys and passwords locally', { fields: SCANF, button: 'Scan', note: 'Files browser se bahar nahi jati. Leak hui key ko turant rotate karein.', run: (v, o) => scan(v, o, SECRETS, true) });

  X.simple(D, 'api-tester', '🛰️', 'API Testing Studio', 'Send requests and inspect responses', {
    fields: [['method', 'Method', 'select', ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD']], ['url', 'URL', 'text', 'https://api.github.com/zen'], ['headers', 'Headers (Name: value per line)', 'area'], ['body', 'Body', 'area']], button: 'Send',
    note: 'Request aapke browser se jati hai, isliye server ko CORS allow karna zaroori hai.',
    run: async (v, out) => {
      const headers = {};
      X.lines(v.headers).forEach(l => { const i = l.indexOf(':'); if (i > 0) headers[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
      const t = performance.now();
      let r;
      try { r = await fetch(v.url, { method: v.method, headers, body: /GET|HEAD/.test(v.method) ? undefined : v.body || undefined }); }
      catch (e) { throw new Error('Request fail hui (URL galat, network, ya CORS block).'); }
      let body = await r.text(); const ms = Math.round(performance.now() - t), size = body.length;
      try { body = JSON.stringify(JSON.parse(body), null, 2); } catch (e) { }
      out.innerHTML = X.kpi([['Status', r.status + ' ' + r.statusText], ['Time', ms + ' ms'], ['Size', size + ' chars']]) + `<h4>Headers</h4>${X.table(['Name', 'Value'], [...r.headers])}<h4>Body</h4><pre style="max-height:380px;overflow:auto;white-space:pre-wrap">${esc(body.slice(0, 50000))}</pre>`;
    }
  });
  X.aiTool(D, 'api-docs', '📗', 'API Documentation Builder', 'Docs from routes, code or samples', {
    fields: src('Routes / controller code / sample requests'), button: 'Build docs',
    task: 'Write API documentation in Markdown: each endpoint with method, path, parameters, request and response examples, errors. Document only what is present; mark unknowns.'
  });

  const tsType = (v, name, seen) => {
    if (v === null) return 'null';
    if (Array.isArray(v)) return v.length ? tsType(v[0], name + 'Item', seen) + '[]' : 'unknown[]';
    if (typeof v !== 'object') return typeof v;
    seen.push(`interface ${name} {\n${Object.entries(v).map(([k, x]) => `  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${tsType(x, name + '_' + k.replace(/\W/g, ''), seen)};`).join('\n')}\n}`);
    return name;
  };
  X.simple(D, 'json-studio', '🧾', 'JSON Intelligence Studio', 'Format, validate, query, type generation', {
    fields: [['text', 'JSON', 'area', '{"user":{"name":"Asha","tags":["a","b"]}}'], ['mode', 'Action', 'select', ['Format', 'Minify', 'Query path', 'TypeScript types', 'To CSV']], ['path', 'Path (for query), e.g. user.tags[0]']], button: 'Run',
    run: (v, out) => {
      let j; try { j = JSON.parse(v.text); } catch (e) { throw new Error('Invalid JSON: ' + e.message); }
      let r;
      if (v.mode === 'Format') r = JSON.stringify(j, null, 2);
      else if (v.mode === 'Minify') r = JSON.stringify(j);
      else if (v.mode === 'Query path') r = JSON.stringify(v.path.split(/[.\[\]]+/).filter(Boolean).reduce((a, k) => a == null ? a : a[k], j), null, 2) ?? 'Not found';
      else if (v.mode === 'TypeScript types') { const s = []; const t = tsType(j, 'Root', s); r = s.reverse().join('\n\n') + (t === 'Root' ? '' : `\ntype RootType = ${t};`); }
      else { const a = Array.isArray(j) ? j : [j], keys = [...new Set(a.flatMap(o => Object.keys(o || {})))]; r = X.toCSV([keys, ...a.map(o => keys.map(k => typeof o?.[k] === 'object' ? JSON.stringify(o[k]) : o?.[k]))]); }
      X.result(out, '```\n' + r + '\n```', [], 'json');
      out.querySelector('[data-a=copy]').onclick = () => copy(r);
    }
  });
  X.tool(D, 'sql-analyzer', '🗃️', 'SQL Query Analyzer', 'Spot risky and slow query patterns', el => {
    X.form(el, {
      fields: [['q', 'SQL query', 'area']], button: 'Quick check',
      run: (v, out) => {
        const q = v.q.trim(); if (!q) throw new Error('Query paste karein.');
        const r = [[/select\s+\*/i, 'SELECT * : sirf zaroori columns lein'], [/like\s+['"]%/i, 'Leading % wala LIKE index use nahi karta'], [/where[\s\S]*\b(lower|upper|date|year|month|substr(ing)?)\s*\(/i, 'WHERE me column par function: index bekar ho sakta hai'], [/not\s+in\s*\(\s*select/i, 'NOT IN (SELECT…) : NULL se galat result; NOT EXISTS dekhein'], [/from\s+\w+(\s+\w+)?\s*,\s*\w+/i, 'Comma join: explicit JOIN … ON likhein'], [/order\s+by\s+rand/i, 'ORDER BY RAND() bade table par slow hai']].filter(x => x[0].test(q)).map(x => x[1]);
        q.split(';').forEach(s => { if (/^\s*(update|delete)\b/i.test(s) && !/\bwhere\b/i.test(s)) r.unshift('⚠ UPDATE/DELETE bina WHERE: saari rows badal jayengi'); });
        if (/^\s*select/i.test(q) && !/\b(limit|top|fetch\s+first|count\s*\()/i.test(q)) r.push('LIMIT nahi hai');
        out.innerHTML = r.length ? '<ul>' + r.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '<p class="note">Basic checks me koi warning nahi.</p>';
      }
    });
    X.aiForm(el, 'SQL review', { button: 'AI explain and optimise', fields: [['q', 'SQL query', 'area'], ['schema', 'Table schema (optional)', 'area']], task: 'Explain the query, point out performance and correctness problems, suggest indexes and give an optimised version.' });
  });
  X.tool(D, 'db-designer', '🧱', 'Database Schema Designer', 'Tables to SQL, or design from a description', el => {
    X.form(el, {
      fields: [['def', 'One table per line: table: column type, column type', 'area', 'users: id pk, name text, email text unique\norders: id pk, user_id int -> users.id, total decimal']], button: 'Generate SQL',
      run: (v, out) => {
        const sql = X.lines(v.def).map(l => {
          const i = l.indexOf(':'); if (i < 0) throw new Error('Format: table: column type, …');
          const fks = [], cols = l.slice(i + 1).split(',').map(c => c.trim()).filter(Boolean).map(c => {
            const [def, ref] = c.split('->').map(s => s.trim()), [name, ...t] = def.split(/\s+/);
            if (ref) { const [rt, rc = 'id'] = ref.split('.'); fks.push(`  FOREIGN KEY (${name}) REFERENCES ${rt}(${rc})`); }
            return `  ${name} ${t.join(' ').replace(/\bpk\b/i, 'INTEGER PRIMARY KEY').toUpperCase() || 'TEXT'}`;
          });
          return `CREATE TABLE ${l.slice(0, i).trim()} (\n${[...cols, ...fks].join(',\n')}\n);`;
        }).join('\n\n');
        X.result(out, '```sql\n' + sql + '\n```', [], 'schema');
      }
    });
    X.aiForm(el, 'Schema', { button: 'Design with AI', fields: [['idea', 'Describe your app', 'area']], task: 'Design a normalised relational schema: tables, columns, types, keys, relationships and the CREATE TABLE SQL.' });
  });
  X.simple(D, 'regex-lab', '🔤', 'Regex Testing Lab', 'Test patterns with live matches and groups', {
    fields: [['re', 'Pattern (without slashes)', 'text', '(\\w+)@(\\w+)\\.com'], ['flags', 'Flags', 'text', 'gi'], ['text', 'Test text', 'area', 'Mail asha@example.com and ravi@test.com'], ['rep', 'Replace with (optional)']], button: 'Test',
    run: (v, out) => new Promise((done, fail) => { // worker so a runaway pattern cannot freeze the page
      const code = 'onmessage=e=>{const[p,f,t,r]=e.data;try{const re=new RegExp(p,f),m=re.global?[...t.matchAll(re)]:[t.match(re)].filter(Boolean);postMessage({m:m.slice(0,200).map(x=>[x.index,x[0],x.slice(1).join(" | ")]),n:m.length,r:r?t.replace(re,r):null})}catch(x){postMessage({err:x.message})}}';
      const url = URL.createObjectURL(new Blob([code])), w = new Worker(url), end = () => { clearTimeout(t); w.terminate(); URL.revokeObjectURL(url); };
      const t = setTimeout(() => { end(); fail(new Error('Pattern bahut der le raha hai (catastrophic backtracking).')); }, 2000);
      w.onmessage = e => { end(); const d = e.data; if (d.err) return fail(new Error(d.err)); out.innerHTML = `<p class="note">${d.n} matches</p>${X.table(['Index', 'Match', 'Groups'], d.m)}${d.r != null ? `<h4>Replaced</h4><pre style="white-space:pre-wrap">${esc(d.r)}</pre>` : ''}`; done(); };
      w.postMessage([v.re, v.flags, v.text, v.rep]);
    })
  });
  X.tool(D, 'diff-analyzer', '🔀', 'Git Diff Analyzer', 'Summarise changes and review them', el => {
    X.form(el, {
      fields: [['d', 'Paste output of git diff', 'area']], button: 'Summarise',
      run: (v, out) => {
        const files = []; let f = null, inHunk = false;
        v.d.split('\n').forEach(l => {
          if (l.startsWith('diff --git')) { f = [l.split(' b/')[1] || l, 0, 0]; files.push(f); inHunk = false; }
          else if (l.startsWith('@@')) { if (!f) files.push(f = ['(patch)', 0, 0]); inHunk = true; }
          else if (inHunk && f) { if (l[0] === '+') f[1]++; if (l[0] === '-') f[2]++; }
        });
        if (!files.length) throw new Error('Ye git diff jaisa nahi lag raha.');
        out.innerHTML = X.kpi([['Files', String(files.length)], ['Added', '+' + files.reduce((a, x) => a + x[1], 0)], ['Removed', '-' + files.reduce((a, x) => a + x[2], 0)]]) + X.table(['File', 'Added', 'Removed'], files);
      }
    });
    X.aiForm(el, 'Diff review', { button: 'AI review', fields: [['d', 'Git diff', 'area']], task: 'Summarise this diff, list likely bugs and risks, and propose a commit message.' });
  });
  const pkgs = text => {
    const t = text.trim();
    if (t.startsWith('{')) { let j; try { j = JSON.parse(t); } catch (e) { throw new Error('package.json valid nahi hai.'); } return Object.entries(Object.assign({}, j.dependencies, j.devDependencies)).map(([n, v]) => ({ eco: 'npm', n, v: String(v) })); }
    return X.lines(t).filter(l => !/^[#-]/.test(l)).map(l => { const m = l.match(/^([A-Za-z0-9_.-]+)(?:\[.*?\])?\s*(==|>=|~=)?\s*([\w.]*)/); return m && { eco: 'PyPI', n: m[1], v: (m[2] || '') + m[3] }; }).filter(Boolean);
  };
  const DEPF = [['text', 'package.json or requirements.txt', 'area'], ['file', 'Or choose the file', 'file', '.json,.txt']];
  X.simple(D, 'dependency-analyzer', '📦', 'Dependency Analyzer', 'Compare your versions with the latest', {
    fields: DEPF, button: 'Analyze', note: 'Package names npm / PyPI registry se check hote hain (pehle 60).',
    run: async (v, out) => {
      const list = pkgs(await input(v)).slice(0, 60); if (!list.length) throw new Error('Koi dependency nahi mili.');
      const rows = await Promise.all(list.map(async p => {
        try {
          const r = await fetch(p.eco === 'npm' ? `https://registry.npmjs.org/${p.n.replace('/', '%2F')}/latest` : `https://pypi.org/pypi/${encodeURIComponent(p.n)}/json`);
          const j = await r.json(), latest = p.eco === 'npm' ? j.version : j.info.version, mine = (p.v.match(/\d+/) || [])[0];
          return [p.n, p.v || 'unpinned', latest, mine == null ? 'Check' : +latest.split('.')[0] > +mine ? 'Major update' : 'Same major'];
        } catch (e) { return [p.n, p.v, '?', 'Lookup failed']; }
      }));
      out.innerHTML = X.table(['Package', 'Yours', 'Latest', 'Status'], rows);
    }
  });
  X.simple('sec', 'vuln-checker', '🐞', 'Dependency Vulnerability Checker', 'Known vulnerabilities from the OSV database', {
    fields: DEPF, button: 'Check', note: 'Package name aur version OSV.dev ko bheje jate hain. Version range me sabse neeche wala version check hota hai; lock file ke exact version zyada sahi honge.',
    run: async (v, out) => {
      const list = pkgs(await input(v)).map(p => Object.assign(p, { ver: (p.v.match(/\d+(\.\w+)*/) || [])[0] })).filter(p => p.ver).slice(0, 200);
      if (!list.length) throw new Error('Version wali dependency nahi mili.');
      const r = await fetch('https://api.osv.dev/v1/querybatch', { method: 'POST', body: JSON.stringify({ queries: list.map(p => ({ package: { name: p.n, ecosystem: p.eco }, version: p.ver })) }) });
      if (!r.ok) throw new Error('OSV server error ' + r.status);
      const res = (await r.json()).results, bad = list.map((p, i) => ({ p, v: res[i].vulns || [] })).filter(x => x.v.length);
      out.innerHTML = X.kpi([['Checked', String(list.length)], ['With known issues', String(bad.length)]]) + bad.map(x => `<h4>${esc(x.p.n)} ${esc(x.p.ver)}</h4><ul>${x.v.slice(0, 15).map(a => `<li><a href="https://osv.dev/vulnerability/${encodeURIComponent(a.id)}" target="_blank" rel="noopener">${esc(a.id)}</a></li>`).join('')}</ul>`).join('');
    }
  });
  X.simple(D, 'site-mapper', '🕸️', 'Website Architecture Mapper', 'Tree view from a sitemap or URL list', {
    fields: [['text', 'sitemap.xml content, or one URL per line, or page HTML', 'area'], ['file', 'Or choose a file', 'file', '.xml,.html,.txt']], button: 'Map',
    run: async (v, out) => {
      const t = await input(v);
      let urls = [...t.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>|href=["']([^"'#]+)["']/gi)].map(m => m[1] || m[2]);
      if (!urls.length) urls = X.lines(t);
      const tree = Object.create(null);
      urls.slice(0, 2000).forEach(u => {
        try { const x = new URL(u, 'https://site.local'); if (!/^https?:$/.test(x.protocol)) return; let node = tree[x.host] = tree[x.host] || Object.create(null); x.pathname.split('/').filter(Boolean).forEach(s => node = node[s] = node[s] || Object.create(null)); } catch (e) { }
      });
      const walk = (n, d) => Object.keys(n).sort().map(k => '  '.repeat(d) + (d ? '└ ' : '') + k + '\n' + walk(n[k], d + 1)).join('');
      const s = walk(tree, 0); if (!s) throw new Error('Koi URL nahi mila.');
      X.result(out, '```\n' + s + '```', [], 'site-map');
    }
  });
  X.tool(D, 'playground', '🧪', 'HTML/CSS/JS Playground', 'Write code and preview instantly', el => {
    const s = X.store('play', { h: '<h1>Hello 👋</h1>\n<button>Click</button>', c: 'body{font-family:sans-serif}', j: "document.querySelector('button').onclick=()=>alert('Hi')" });
    el.innerHTML = '<div class="card"><div class="form">' + [['h', 'HTML'], ['c', 'CSS'], ['j', 'JavaScript']].map(([k, l]) => `<label class="fld"><span>${l}</span><textarea data-k="${k}" rows="12" spellcheck="false" style="font-family:monospace">${esc(s[k])}</textarea></label>`).join('') + '</div><div class="row" style="margin:10px 0"><button type="button" class="btn" data-a="run">Run</button><button type="button" class="btn sm" data-a="dl">Download HTML</button></div><iframe sandbox="allow-scripts allow-modals" style="width:100%;height:360px;border:1px solid #e2e8f0;border-radius:10px;background:#fff"></iframe></div>';
    const doc = () => { el.querySelectorAll('textarea').forEach(t => s[t.dataset.k] = t.value); X.save('play', s); return `<!doctype html><meta charset="utf-8"><style>${s.c}</style>${s.h}<script>${s.j.replace(/<\/script/gi, '<\\/script')}<\/script>`; };
    el.querySelector('[data-a=run]').onclick = () => el.querySelector('iframe').srcdoc = doc();
    el.querySelector('[data-a=dl]').onclick = () => download(new Blob([doc()], { type: 'text/html' }), 'page.html');
    el.querySelector('iframe').srcdoc = doc();
  });
  X.simple(D, 'web-performance', '⚡', 'Web Performance Analyzer', 'Google PageSpeed scores for a public URL', {
    fields: [['url', 'Website URL', 'url', 'https://peeyush-jangid.github.io/'], ['s', 'Device', 'select', ['mobile', 'desktop']]], button: 'Analyze', note: 'Google PageSpeed API use hoti hai; 30-60 second lag sakte hain aur free limit khatam ho sakti hai.',
    run: async (v, out) => {
      if (!/^https?:\/\//.test(v.url)) throw new Error('Poora URL likhein (https://…).');
      const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?strategy=${v.s}&category=performance&category=seo&category=accessibility&category=best-practices&url=${encodeURIComponent(v.url)}`);
      const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message || 'PageSpeed error').slice(0, 160) + ' — pagespeed.web.dev par seedha check kar sakte hain.');
      const L = j.lighthouseResult;
      out.innerHTML = X.bars(Object.values(L.categories).map(c => [c.title, Math.round(c.score * 100)])) + X.table(['Metric', 'Value'], ['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index'].filter(k => L.audits[k]).map(k => [L.audits[k].title, L.audits[k].displayValue]));
    }
  });
  X.simple(D, 'cicd-designer', '🚚', 'CI/CD Pipeline Designer', 'GitHub Actions workflow file', {
    fields: [['stack', 'Project type', 'select', ['Node.js', 'Python', 'Static website (GitHub Pages)', 'Java (Maven)']], ['branch', 'Branch', 'text', 'main'], ['test', 'Run tests', 'select', ['Yes', 'No']], ['lint', 'Run lint', 'select', ['No', 'Yes']]], button: 'Generate',
    run: (v, out) => {
      const b = v.branch.replace(/[^\w./-]/g, '') || 'main', step = (n, r) => `      - name: ${n}\n        run: ${r}\n`;
      let s = '';
      if (v.stack === 'Node.js') s = '      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n' + step('Install', 'npm ci') + (v.lint === 'Yes' ? step('Lint', 'npm run lint') : '') + (v.test === 'Yes' ? step('Test', 'npm test') : '') + step('Build', 'npm run build --if-present');
      else if (v.stack === 'Python') s = "      - uses: actions/setup-python@v5\n        with:\n          python-version: '3.12'\n" + step('Install', 'pip install -r requirements.txt') + (v.lint === 'Yes' ? step('Lint', 'pip install ruff && ruff check .') : '') + (v.test === 'Yes' ? step('Test', 'pip install pytest && pytest') : '');
      else if (v.stack.startsWith('Java')) s = '      - uses: actions/setup-java@v4\n        with:\n          distribution: temurin\n          java-version: 21\n' + step('Build', 'mvn -B package' + (v.test === 'Yes' ? '' : ' -DskipTests'));
      else s = '      - uses: actions/upload-pages-artifact@v3\n        with:\n          path: .\n      - uses: actions/deploy-pages@v4\n';
      const pages = v.stack.startsWith('Static');
      const y = `name: CI\non:\n  push:\n    branches: [${b}]\n  pull_request:\n    branches: [${b}]\n${pages ? 'permissions:\n  contents: read\n  pages: write\n  id-token: write\n' : ''}jobs:\n  build:\n    runs-on: ubuntu-latest\n${pages ? "    if: github.event_name == 'push'\n    environment: github-pages\n" : ''}    steps:\n      - uses: actions/checkout@v4\n${s}`;
      X.result(out, 'Save as `.github/workflows/ci.yml`\n\n```yaml\n' + y + '```', [], 'ci');
      out.querySelector('[data-a=copy]').onclick = () => copy(y);
    }
  });
  X.tool(D, 'log-analyzer', '📜', 'Log Intelligence Analyzer', 'Error counts and repeated messages', el => {
    let sample = '';
    X.form(el, {
      fields: [['text', 'Paste logs', 'area'], ['file', 'Or log file', 'file', '.log,.txt,.json,.csv']], button: 'Analyze locally',
      run: async (v, out) => {
        const lines = (await input(v)).split('\n').filter(Boolean), lv = { ERROR: 0, WARN: 0, INFO: 0, DEBUG: 0 }, groups = new Map(), errs = [];
        lines.forEach(l => {
          const k = /\b(error|fatal|exception|failed)\b/i.test(l) ? 'ERROR' : /\bwarn(ing)?\b/i.test(l) ? 'WARN' : /\binfo\b/i.test(l) ? 'INFO' : /\bdebug\b/i.test(l) ? 'DEBUG' : null;
          if (k) lv[k]++;
          if (k === 'ERROR' || k === 'WARN') { const key = l.replace(/\d{4}-\d\d-\d\d[T ][\d:.,Z+-]+/g, '').replace(/0x[0-9a-f]+|\b[0-9a-f-]{16,}\b|\d+/gi, '#').trim().slice(0, 160); groups.set(key, (groups.get(key) || 0) + 1); errs.push(l); }
        });
        sample = errs.slice(0, 60).join('\n');
        out.innerHTML = X.kpi([['Lines', String(lines.length)], ...Object.entries(lv).map(([k, n]) => [k, String(n)])]) + '<h4>Most repeated problems</h4>' + X.table(['Count', 'Message pattern'], [...groups].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([m, n]) => [n, m]));
      }
    });
    X.aiForm(el, 'Log diagnosis', { button: 'AI find root cause', fields: [['log', 'Error lines (remove secrets first)', 'area']], task: 'Diagnose these log lines: likely root causes ranked, evidence for each, and how to confirm and fix.' });
    const area = el.lastElementChild.querySelector('textarea'); area.onfocus = () => { if (!area.value) area.value = sample.slice(0, 8000); };
  });
})();
