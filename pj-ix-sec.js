/* ===== Cybersecurity & Privacy (secret scanner and vulnerability checker live in pj-ix-dev.js) ===== */
(function () {
  const X = IX, S = 'sec';
  const host = s => { const h = String(s).trim().replace(/^[a-z]+:\/\//i, '').split(/[/?#:]/)[0].toLowerCase(); if (!/^([a-z0-9_]([a-z0-9_-]*[a-z0-9_])?\.)+[a-z][a-z0-9-]+$/.test(h)) throw new Error('Sahi domain likhein, jaise example.com'); return h; };
  const dns = async (name, type) => {
    const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`);
    if (!r.ok) throw new Error('DNS lookup fail hua.');
    const j = await r.json(); return { status: j.Status, ad: j.AD, list: (j.Answer || []).map(a => a.data) };
  };

  X.simple(S, 'header-checker', '🧱', 'Security Header Checker', 'Grade your HTTP response headers', {
    fields: [['h', 'Paste response headers (curl -I https://yoursite, or DevTools > Network)', 'area']], button: 'Check',
    note: 'Browser doosri site ke headers padhne nahi deta, isliye paste karna padta hai.',
    run: (v, out) => {
      const h = {}; X.lines(v.h).forEach(l => { const i = l.indexOf(':'); if (i > 0) h[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim(); });
      if (!Object.keys(h).length) throw new Error('Headers paste karein.');
      const csp = h['content-security-policy'] || '';
      const checks = [['Strict-Transport-Security', /max-age=[1-9]/.test(h['strict-transport-security'] || ''), 'max-age=31536000; includeSubDomains'], ['Content-Security-Policy', !!csp, "default-src 'self'"], ['X-Content-Type-Options', /nosniff/i.test(h['x-content-type-options'] || ''), 'nosniff'], ['Clickjacking protection', /deny|sameorigin/i.test(h['x-frame-options'] || '') || /frame-ancestors/.test(csp), "frame-ancestors 'self'"], ['Referrer-Policy', !!h['referrer-policy'], 'strict-origin-when-cross-origin'], ['Permissions-Policy', !!h['permissions-policy'], 'camera=(), microphone=()']];
      const n = checks.filter(c => c[1]).length;
      out.innerHTML = X.kpi([['Score', `${n}/${checks.length}`], ['Grade', 'FEDCBAA'[n]]]) + X.table(['Header', 'Status', 'Suggested value'], checks.map(c => [c[0], c[1] ? '✅ Present' : '❌ Missing / weak', c[2]])) + (h.server && /\d/.test(h.server) ? `<p class="err">Server header version dikha raha hai: ${esc(h.server)}</p>` : '');
    }
  });

  /* minimal DER reader for certificate dates and names */
  const der = (b, p) => { let len = b[p + 1], h = 2; if (len > 127) { const n = len & 127; len = 0; for (let i = 0; i < n; i++) len = len * 256 + b[p + 2 + i]; h += n; } return { tag: b[p], start: p + h, end: p + h + len }; };
  const kids = (b, n) => { const a = []; for (let p = n.start; p < n.end;) { const c = der(b, p); if (c.end <= p) break; a.push(c); p = c.end; } return a; };
  const txt = (b, n) => new TextDecoder().decode(b.slice(n.start, n.end));
  const dname = (b, n) => kids(b, n).flatMap(set => kids(b, set)).map(seq => { const [o, v] = kids(b, seq), id = b.slice(o.start, o.end).join(); return ({ '85,4,3': 'CN', '85,4,10': 'O', '85,4,6': 'C' }[id] || '') && ({ '85,4,3': 'CN', '85,4,10': 'O', '85,4,6': 'C' }[id] + '=' + txt(b, v)); }).filter(Boolean).join(', ');
  const time = (b, n) => { let s = txt(b, n); if (n.tag === 0x17) s = (+s.slice(0, 2) < 50 ? '20' : '19') + s; return new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12))); };
  X.tool(S, 'ssl-analyzer', '🔒', 'SSL/TLS Analyzer', 'Read a certificate and check expiry', el => {
    X.form(el, {
      fields: [['pem', 'Paste certificate (-----BEGIN CERTIFICATE----- …)', 'area']], button: 'Analyze certificate',
      note: 'Browser me padlock > Certificate se PEM export kar sakte hain.',
      run: (v, out) => {
        const m = v.pem.match(/-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/);
        if (!m) throw new Error('PEM certificate paste karein.');
        let subject, issuer, from, to;
        try {
          const b = Uint8Array.from(atob(m[1].replace(/\s/g, '')), c => c.charCodeAt(0)), tbs = kids(b, kids(b, der(b, 0))[0]);
          const i = tbs[0].tag === 0xa0 ? 1 : 0, valid = kids(b, tbs[i + 3]);
          issuer = dname(b, tbs[i + 2]); subject = dname(b, tbs[i + 4]); from = time(b, valid[0]); to = time(b, valid[1]);
          if (isNaN(to)) throw 0;
        } catch (e) { throw new Error('Certificate padh nahi paaye.'); }
        const days = Math.floor((to - Date.now()) / 864e5);
        out.innerHTML = X.kpi([['Subject', subject], ['Issuer', issuer], ['Valid from', from.toDateString()], ['Valid to', to.toDateString()], ['Status', days < 0 ? 'EXPIRED' : days < 30 ? `Expiring in ${days} days` : `Valid, ${days} days left`]]);
      }
    });
    X.form(el, {
      fields: [['d', 'Or open a full live TLS test for a domain']], button: 'Open SSL Labs test', note: 'Protocol aur cipher ki jaanch browser se nahi ho sakti; ye Qualys SSL Labs par khulta hai.',
      run: (v, out) => { const u = 'https://www.ssllabs.com/ssltest/analyze.html?d=' + encodeURIComponent(host(v.d)); out.innerHTML = `<a class="btn sm" href="${u}" target="_blank" rel="noopener">Open report</a>`; }
    });
  });
  X.simple(S, 'dns-intelligence', '🌐', 'DNS Intelligence', 'All common DNS records of a domain', {
    fields: [['d', 'Domain', 'text', 'github.com']], button: 'Look up', note: 'Lookup Google Public DNS se hota hai.',
    run: async (v, out) => {
      const d = host(v.d), types = ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA'];
      const r = await Promise.all(types.map(t => dns(d, t)));
      const rows = r.flatMap((x, i) => x.list.map(a => [types[i], a]));
      out.innerHTML = rows.length ? X.table(['Type', 'Value'], rows) : '<p class="note">Koi record nahi mila.</p>';
    }
  });
  X.simple(S, 'domain-health', '🩺', 'Domain Health Checker', 'Email security, DNS and expiry checks', {
    fields: [['d', 'Domain', 'text', 'github.com']], button: 'Check health',
    run: async (v, out) => {
      const d = host(v.d);
      const [a, ns, mx, tx, dm, caa] = await Promise.all([dns(d, 'A'), dns(d, 'NS'), dns(d, 'MX'), dns(d, 'TXT'), dns('_dmarc.' + d, 'TXT'), dns(d, 'CAA')]);
      if (a.status === 3) throw new Error('Ye domain exist nahi karta.');
      let expiry = null;
      try { const j = await (await fetch('https://rdap.org/domain/' + d)).json(); expiry = (j.events || []).find(e => e.eventAction === 'expiration')?.eventDate.slice(0, 10); } catch (e) { }
      const spf = tx.list.some(t => /v=spf1/i.test(t)), dmarc = dm.list.some(t => /v=dmarc1/i.test(t));
      out.innerHTML = X.table(['Check', 'Result'], [['Website address (A)', a.list.length ? '✅ ' + a.list.join(', ') : '❌ None'], ['Name servers', ns.list.length >= 2 ? '✅ ' + ns.list.length : '⚠ ' + ns.list.length], ['Mail (MX)', mx.list.length ? '✅ ' + mx.list.length + ' record(s)' : '— No mail setup'], ['SPF', spf ? '✅ Present' : '❌ Missing'], ['DMARC', dmarc ? '✅ Present' : '❌ Missing'], ['CAA', caa.list.length ? '✅ Present' : '⚠ Not set'], ['DNSSEC validated', a.ad ? '✅ Yes' : '⚠ No'], ['Domain expiry', expiry || 'Not available']]);
    }
  });
  X.simple(S, 'phishing-analyzer', '🎣', 'Phishing Link Analyzer', 'Warning signs in a link before you click', {
    fields: [['u', 'Paste the link (do not open it)']], button: 'Analyze', note: 'Link open ya bheja nahi jata. Ye sirf URL ke pattern dekhta hai.',
    run: (v, out) => {
      let u; try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v.u.trim()) ? v.u.trim() : 'http://' + v.u.trim()); } catch (e) { throw new Error('URL sahi nahi hai.'); }
      const h = u.hostname, f = [];
      const brands = ['google', 'paypal', 'amazon', 'flipkart', 'paytm', 'phonepe', 'sbi', 'hdfc', 'icici', 'microsoft', 'apple', 'facebook', 'instagram', 'whatsapp', 'netflix'];
      const parts = h.split('.'), root = parts.slice(/^(co|com|net|org|gov|ac|bank)$/.test(parts[parts.length - 2]) ? -3 : -2).join('.');
      if (!/^https?:$/.test(u.protocol)) f.push([50, 'Not a normal web link: ' + u.protocol]);
      if (u.protocol === 'http:') f.push([15, 'Not HTTPS']);
      if (/^\d+(\.\d+){3}$|^\[/.test(h)) f.push([35, 'IP address instead of a domain name']);
      if (u.username || u.password) f.push([40, 'Contains "@" login part that hides the real site']);
      if (h.includes('xn--')) f.push([35, 'Look-alike (punycode) characters in the domain']);
      if (/(bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|rb\.gy|is\.gd)$/.test(h)) f.push([25, 'Shortened link hides the destination']);
      const b = brands.find(b => h.split(/[.-]/).includes(b) && !new RegExp('^' + b + '\\.(com|in|co\\.in|bank\\.in)$').test(root));
      if (b) f.push([35, `Mentions "${b}" but the real domain is ${root} (verify it is official)`]);
      if (parts.length > 4) f.push([15, 'Too many subdomains']);
      if ((h.match(/-/g) || []).length >= 3) f.push([10, 'Many hyphens']);
      if (/\.(zip|mov|xyz|top|click|tk|ml|ga|cf|gq|buzz|rest)$/.test(h)) f.push([20, 'Domain ending often abused']);
      if (/login|verify|secure|update|kyc|reward|prize|gift|unlock|suspend/i.test(u.href)) f.push([15, 'Urgency or login words in the link']);
      if (/\.(apk|exe|scr|msi|bat)(\?|$)/i.test(u.pathname)) f.push([35, 'Downloads a program']);
      const s = Math.min(100, f.reduce((a, x) => a + x[0], 0));
      out.innerHTML = X.kpi([['Real domain', root || u.protocol], ['Risk score', s + '/100'], ['Level', s >= 50 ? 'High risk' : s >= 20 ? 'Suspicious' : 'No obvious signs']]) + '<ul>' + f.map(x => `<li>${esc(x[1])}</li>`).join('') + '</ul><p class="note">Low score safe hone ki guarantee nahi hai.</p>';
    }
  });
  X.simple(S, 'metadata-cleaner', '🧼', 'File Metadata Cleaner', 'Remove hidden info from photos, PDF, Office files', {
    fields: [['f', 'JPG, PNG, WEBP, PDF, DOCX, XLSX or PPTX', 'file', '.jpg,.jpeg,.png,.webp,.pdf,.docx,.xlsx,.pptx']], button: 'Clean and download', note: 'Sab kuch browser me hota hai. Document ke andar ke comments / tracked changes nahi hatte.',
    run: async (v, out) => {
      const f = v.f; if (!f) throw new Error('File chunein.');
      const ext = f.name.split('.').pop().toLowerCase(), name = 'clean-' + f.name;
      let blob;
      if (/jpe?g|png|webp/.test(ext)) {
        const im = await createImageBitmap(f, { imageOrientation: 'from-image' }), c = document.createElement('canvas');
        c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
        blob = await new Promise(ok => c.toBlob(ok, ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg', .95));
      } else if (ext === 'pdf') {
        const { PDFDocument, PDFName } = await X.lib('pdflib'), src = await PDFDocument.load(await f.arrayBuffer());
        delete src.context.trailerInfo.Info; src.catalog.delete(PDFName.of('Metadata'));
        // drop the now unreferenced info and XMP objects
        for (const [ref, obj] of src.context.enumerateIndirectObjects()) { const dict = obj.dict || obj; if (dict.get && (String(dict.get(PDFName.of('Type'))) === '/Metadata' || dict.get(PDFName.of('Producer')) || dict.get(PDFName.of('Author')) && dict.get(PDFName.of('CreationDate')))) src.context.delete(ref); }
        blob = new Blob([await src.save({ updateFieldAppearances: false })], { type: 'application/pdf' });
      } else if (/docx|xlsx|pptx/.test(ext)) {
        const Zip = await X.lib('zip'), z = await Zip.loadAsync(await f.arrayBuffer());
        const empty = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
        if (z.file('docProps/core.xml')) z.file('docProps/core.xml', empty + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"/>');
        if (z.file('docProps/app.xml')) z.file('docProps/app.xml', empty + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"/>');
        if (z.file('docProps/custom.xml')) z.file('docProps/custom.xml', empty + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties"/>');
        blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      } else throw new Error('Ye file type support nahi hai.');
      download(blob, name); out.innerHTML = `<p class="note">${esc(name)} download ho gayi (${f.size} → ${blob.size} bytes).</p>`;
    }
  });
  X.aiTool(S, 'privacy-analyzer', '🕵️', 'Privacy Policy Analyzer', 'What data is collected and shared', {
    fields: [['text', 'Paste the privacy policy', 'area'], ['file', 'Or file', 'file', '.pdf,.docx,.txt']], button: 'Analyze',
    task: 'Analyze the privacy policy: data collected, purposes, sharing and selling, retention, user rights, red flags (quote them) and what is not mentioned.'
  });
  X.tool(S, 'backup-integrity', '💾', 'Backup Integrity Checker', 'SHA-256 manifest to verify backups', el => {
    const hashAll = async files => { const r = []; for (const f of files) { if (f.size > 500e6) throw new Error(f.name + ' 500 MB se badi hai.'); r.push([await X.sha(await f.arrayBuffer()), f.size, f.webkitRelativePath || f.name]); } return r; };
    X.form(el, {
      fields: [['files', '1. Original files', 'files']], button: 'Create manifest',
      run: async (v, out) => { if (!v.files.length) throw new Error('Files chunein.'); const r = await hashAll(v.files); download(new Blob([JSON.stringify({ created: new Date().toISOString(), files: r }, null, 1)]), 'backup-manifest.json'); out.innerHTML = X.table(['SHA-256', 'Bytes', 'File'], r); }
    });
    X.form(el, {
      fields: [['m', '2. Manifest (.json)', 'file', '.json'], ['files', 'Backup copy files', 'files']], button: 'Verify backup',
      run: async (v, out) => {
        if (!v.m || !v.files.length) throw new Error('Manifest aur files dono chunein.');
        let want; try { want = JSON.parse(await v.m.text()).files; if (!Array.isArray(want)) throw 0; } catch (e) { throw new Error('Manifest file sahi nahi hai.'); }
        const got = await hashAll(v.files), byName = new Map(got.map(g => [g[2], g[0]]));
        const rows = want.map(([h, , n]) => [n, !byName.has(n) ? '❌ Missing' : byName.get(n) === h ? '✅ OK' : '❌ Changed / corrupt']);
        got.filter(g => !want.some(w => w[2] === g[2])).forEach(g => rows.push([g[2], '➕ Not in manifest']));
        out.innerHTML = X.table(['File', 'Result'], rows);
      }
    });
  });
})();
