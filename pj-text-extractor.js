/* ===== File to Text Extractor – ADVANCED =====
   PDF / Word / PowerPoint / Excel / RTF / Images (OCR, 25 languages) -> file jaisa hi text, page-by-page -> edit / copy / export.
   Sab kuch browser me hota hai. Libraries tabhi load hoti hain jab tool use ho. */
(function () {
  const CDN = {
    pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    pdfWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
    zip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
    ocr: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.0.5/dist/tesseract.min.js',
    xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
  };
  const LANGS = [['eng', 'English'], ['hin', 'हिन्दी Hindi'], ['mar', 'मराठी Marathi'], ['guj', 'ગુજરાતી Gujarati'], ['pan', 'ਪੰਜਾਬੀ Punjabi'], ['ben', 'বাংলা Bengali'], ['tam', 'தமிழ் Tamil'], ['tel', 'తెలుగు Telugu'], ['kan', 'ಕನ್ನಡ Kannada'], ['mal', 'മലയാളം Malayalam'], ['urd', 'اردو Urdu'], ['san', 'संस्कृत Sanskrit'], ['nep', 'नेपाली Nepali'], ['ara', 'العربية Arabic'], ['chi_sim', '中文 Chinese (Simp.)'], ['chi_tra', '中文 Chinese (Trad.)'], ['jpn', '日本語 Japanese'], ['kor', '한국어 Korean'], ['rus', 'Русский Russian'], ['fra', 'Français French'], ['deu', 'Deutsch German'], ['spa', 'Español Spanish'], ['por', 'Português Portuguese'], ['ita', 'Italiano Italian'], ['tha', 'ไทย Thai']];
  const SCRIPTS = [
    ['Latin / English', /[A-Za-z\u00C0-\u024F]/g, 'en-US'], ['Devanagari (Hindi/Marathi)', /[\u0900-\u097F]/g, 'hi-IN'], ['Bengali', /[\u0980-\u09FF]/g, 'bn-IN'],
    ['Gurmukhi (Punjabi)', /[\u0A00-\u0A7F]/g, 'pa-IN'], ['Gujarati', /[\u0A80-\u0AFF]/g, 'gu-IN'], ['Tamil', /[\u0B80-\u0BFF]/g, 'ta-IN'],
    ['Telugu', /[\u0C00-\u0C7F]/g, 'te-IN'], ['Kannada', /[\u0C80-\u0CFF]/g, 'kn-IN'], ['Malayalam', /[\u0D00-\u0D7F]/g, 'ml-IN'],
    ['Arabic / Urdu', /[\u0600-\u06FF]/g, 'ar-SA'], ['Cyrillic', /[\u0400-\u04FF]/g, 'ru-RU'], ['Chinese', /[\u4E00-\u9FFF]/g, 'zh-CN'],
    ['Japanese Kana', /[\u3040-\u30FF]/g, 'ja-JP'], ['Korean', /[\uAC00-\uD7AF]/g, 'ko-KR'], ['Thai', /[\u0E00-\u0E7F]/g, 'th-TH']
  ];
  const KEY = 'pj_txext_v3';
  const loadS = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const saveS = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } };

  /* ---------- lazy library loader ---------- */
  const loading = {};
  function lib(url, test) {
    if (test()) return Promise.resolve();
    return loading[url] || (loading[url] = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = url; s.onload = () => ok();
      s.onerror = () => { delete loading[url]; no(new Error('Library load nahi hui – internet check karein.')); };
      document.head.appendChild(s);
    }));
  }
  const needPdf = () => lib(CDN.pdf, () => window.pdfjsLib).then(() => { pdfjsLib.GlobalWorkerOptions.workerSrc = CDN.pdfWorker; });
  const needDocx = () => lib(CDN.mammoth, () => window.mammoth);
  const needZip = () => lib(CDN.zip, () => window.JSZip);
  const needOcr = () => lib(CDN.ocr, () => window.Tesseract);
  const needXlsx = () => lib(CDN.xlsx, () => window.XLSX);

  /* ---------- small helpers ---------- */
  const ext = n => (n.split('.').pop() || '').toLowerCase();
  const tidy = t => t.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const baseName = n => n.replace(/\.[^.]+$/, '');
  const counts = s => `${(s.match(/\S+/g) || []).length} words · ${s.length} chars · ${s ? s.split('\n').length : 0} lines`;
  function detectScripts(text) {
    const r = SCRIPTS.map(s => ({ name: s[0], n: (text.match(s[1]) || []).length, voice: s[2] }));
    const tot = r.reduce((a, b) => a + b.n, 0) || 1;
    return r.filter(x => x.n / tot >= 0.02).map(x => ({ name: x.name, pct: Math.round(x.n / tot * 100), voice: x.voice })).sort((a, b) => b.pct - a.pct);
  }
  function parseRange(str, total) {
    if (!str) return null;
    const set = new Set();
    str.split(/[,\s]+/).filter(Boolean).forEach(p => {
      const m = p.match(/^(\d*)-(\d*)$/);
      if (m && (m[1] || m[2])) { const a = +m[1] || 1, b = +m[2] || total; for (let i = a; i <= Math.min(b, total); i++) set.add(i); }
      else if (/^\d+$/.test(p) && +p >= 1 && +p <= total) set.add(+p);
    });
    if (!set.size) throw new Error('Page range galat hai (is file me ' + total + ' pages hain). Example: 1-3, 5, 8-');
    return [...set].sort((a, b) => a - b);
  }

  /* ---------- image pre-processing (better OCR) ---------- */
  function prep(src, mode, rot) {
    const w = src.width, h = src.height;
    let sc = 1;
    if (mode !== 'none') sc = Math.min(3, Math.max(1, 2200 / Math.max(w, h)));
    if (Math.max(w, h) * sc > 4500) sc = 4500 / Math.max(w, h);
    const cw = Math.round(w * sc), ch = Math.round(h * sc), swap = rot % 180 !== 0;
    const c = document.createElement('canvas'); c.width = swap ? ch : cw; c.height = swap ? cw : ch;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.translate(c.width / 2, c.height / 2); g.rotate(rot * Math.PI / 180);
    g.drawImage(src, -cw / 2, -ch / 2, cw, ch); g.setTransform(1, 0, 0, 1, 0, 0);
    if (mode === 'none') return c;
    const id = g.getImageData(0, 0, c.width, c.height), d = id.data, n = c.width * c.height;
    const gray = new Uint8ClampedArray(n), hist = new Uint32Array(256);
    for (let i = 0, j = 0; i < n; i++, j += 4) { const v = (d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114) | 0; gray[i] = v; hist[v]++; }
    let lo = 0, hi = 255, acc = 0;
    for (; lo < 255; lo++) { acc += hist[lo]; if (acc > n * 0.01) break; }
    acc = 0; for (hi = 255; hi > 0; hi--) { acc += hist[hi]; if (acc > n * 0.01) break; }
    if (hi <= lo + 10) { lo = 0; hi = 255; }
    const k = 255 / (hi - lo), h2 = new Uint32Array(256);
    for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, ((gray[i] - lo) * k) | 0)); gray[i] = v; h2[v]++; }
    let thr = -1;
    if (mode === 'strong') { // Otsu threshold -> pure black & white
      let sum = 0; for (let t = 0; t < 256; t++) sum += t * h2[t];
      let sB = 0, wB = 0, best = 0; thr = 127;
      for (let t = 0; t < 256; t++) { wB += h2[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * h2[t]; const mB = sB / wB, mF = (sum - sB) / wF, bt = wB * wF * (mB - mF) * (mB - mF); if (bt > best) { best = bt; thr = t; } }
      let white = 0; for (let i = 0; i < n; i++) if (gray[i] > thr) white++;
      if (white < n * 0.5) { for (let i = 0; i < n; i++) gray[i] = gray[i] > thr ? 0 : 255; } // dark background -> invert
      else for (let i = 0; i < n; i++) gray[i] = gray[i] > thr ? 255 : 0;
    }
    for (let i = 0, j = 0; i < n; i++, j += 4) { d[j] = d[j + 1] = d[j + 2] = gray[i]; d[j + 3] = 255; }
    g.putImageData(id, 0, 0);
    return c;
  }
  async function loadBitmap(file) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) {
      return new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('Image khul nahi payi.')); im.src = u; });
    }
  }

  /* ---------- OCR engine (worker is reused between pages / files) ---------- */
  let worker = null, workerLang = '', logFn = () => { };
  async function getWorker(o, ctx) {
    await needOcr();
    const key = o.lang + (o.hq ? '|hq' : '');
    if (worker && workerLang === key) return worker;
    if (worker) { try { await worker.terminate(); } catch (e) { } worker = null; }
    ctx.say('OCR engine + language data load ho raha hai… (pehli baar thoda time lagta hai)');
    const make = hq => Tesseract.createWorker(o.lang, 1, Object.assign({ logger: m => logFn(m) }, hq ? { langPath: 'https://tessdata.projectnaptha.com/4.0.0' } : {}));
    try { worker = await make(o.hq); }
    catch (e) { if (!o.hq) throw e; ctx.say('High-accuracy data load nahi hua, normal model use kar raha hoon…'); worker = await make(false); }
    workerLang = key; return worker;
  }
  const CANCEL_MSG = 'Cancel kar diya gaya.';
  const isCancel = e => !!e && e.message === CANCEL_MSG;
  /* macro-task yield (works even in background tabs) so the page never freezes on big files */
  const yieldUI = (() => {
    const ch = new MessageChannel(); let last = performance.now();
    return () => performance.now() - last < 40 ? Promise.resolve() : new Promise(r => { ch.port1.onmessage = () => { last = performance.now(); r(); }; ch.port2.postMessage(0); });
  })();

  /* ---------- OCR post-processing: sirf kachra (ruling lines, symbols, bahut kam confidence) hatao ---------- */
  function cleanOcr(d) {
    const paras = d && d.paragraphs;
    if (!paras || !paras.length) return null;
    const raw = (d.text || '').replace(/\s/g, '').length; if (!raw) return null;
    const alnum = s => (s.match(/[\p{L}\p{N}]/gu) || []).length, out = [];
    for (const p of paras) {
      const ls = (p.lines || []).filter(l => {
        const a = alnum((l.text || '').trim()), cf = l.confidence;
        if (!a) return false;
        if (cf < 25 && a < 6) return false;
        if (cf < 12 && a < 12) return false;
        return true;
      }).map(l => String(l.text).replace(/\s+$/, ''));
      if (ls.length) out.push(ls.join('\n'));
    }
    const res = out.join('\n\n');
    return res.replace(/\s/g, '').length < raw * 0.5 ? null : res; // safety: kuch bhi zyada kat jaye to original lo
  }
  async function ocrCanvas(c, o, ctx) {
    const w = await getWorker(o, ctx);
    await w.setParameters({ tessedit_pageseg_mode: o.psm, preserve_interword_spaces: '1' });
    logFn = m => { if (m.status === 'recognizing text') { ctx.sub(m.progress); ctx.say('Text padh raha hoon… ' + Math.round(m.progress * 100) + '%'); } };
    const r = await Promise.race([w.recognize(c), ctx.cancelP]);
    ctx.lastConf = r.data.confidence; ctx.ocr = true;
    let text = r.data.text || '';
    if (o.clean) { const cl = cleanOcr(r.data); if (cl !== null) text = cl; }
    c.width = c.height = 0; // memory free
    return text;
  }

  /* ---------- file reading helpers ---------- */
  async function readText(file) { // BOM / UTF-16 / UTF-8 / purana windows-1252 sab sahi padhe
    const b = new Uint8Array(await file.arrayBuffer());
    if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return new TextDecoder('utf-8').decode(b.subarray(3));
    if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
    if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b.subarray(2));
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); }
  }
  const xmlDoc = s => new DOMParser().parseFromString(s, 'application/xml');
  const kids = (n, name) => [...n.childNodes].filter(c => c.nodeType === 1 && c.localName === name);
  const kid = (n, name) => kids(n, name)[0];
  const pick = (o, total, ctx) => { // page / slide / sheet list (+ resume ke liye pehle se ho chuke hataye)
    const all = parseRange(o.range, total) || Array.from({ length: total }, (_, i) => i + 1);
    ctx.list = all; return all.filter(n => !ctx.done.has(n));
  };
  const LIG = { '\uFB00': 'ff', '\uFB01': 'fi', '\uFB02': 'fl', '\uFB03': 'ffi', '\uFB04': 'ffl', '\uFB05': 'st', '\uFB06': 'st' };
  const badText = t => { const s = t.replace(/\s/g, ''); return s.length >= 5 && (s.match(/[\uFFFD\uE000-\uF8FF]/g) || []).length / s.length > 0.3; }; // toota hua font / cid garbage

  /* ---------- PDF text rebuild ---------- */
  function medianPitch(items) {
    const d = []; let ly = null;
    for (const it of items) {
      if (!it.str || !it.str.trim()) continue;
      const y = it.transform[5], sz = Math.hypot(it.transform[2], it.transform[3]) || 10;
      if (ly !== null) { const dy = ly - y; if (dy > sz * 0.5 && dy < sz * 4) d.push(dy); }
      ly = y;
    }
    if (d.length < 3) return null; d.sort((a, b) => a - b); return d[d.length >> 1];
  }
  function textReading(items) { // reading order (file ke andar jaisa order), paragraph gaps ke saath
    const pitch = medianPitch(items); let t = '', lastY = null, lastEnd = null, lastX = null, eol = false;
    for (const it of items) {
      if (it.str === undefined || (!it.str && !it.hasEOL)) continue;
      const tr = it.transform, x = tr[4], y = tr[5], sz = Math.hypot(tr[2], tr[3]) || Math.abs(tr[0]) || 10, wd = it.width || 0;
      if (lastY !== null) {
        const dy = lastY - y;
        if (Math.abs(dy) > sz * 0.5 || eol) {
          if (!eol) t += '\n';
          if (Math.abs(dy) > sz * 0.5 && (dy > (pitch ? pitch * 1.45 : sz * 1.7) || dy < -sz * 4)) t += '\n';
          lastEnd = null;
        } else if (lastEnd !== null) {
          const gap = Math.max(x - lastEnd, lastX - (x + wd));
          if (gap > sz * 0.15 && !/\s$/.test(t) && !/^\s/.test(it.str)) t += ' ';
        }
      }
      t += it.str; lastY = y; lastEnd = x + wd; lastX = x; eol = !!it.hasEOL;
      if (eol) { t += '\n'; lastEnd = null; }
    }
    return t.replace(/[ \t]+\n/g, '\n').replace(/^\n+/, '').replace(/\s+$/, '');
  }
  function textLayout(items) { // "Original layout": har text apni jagah (columns / tables aligned)
    const its = [];
    for (const it of items) {
      if (it.str === undefined || !it.str.trim()) continue;
      const tr = it.transform; its.push({ x: tr[4], y: tr[5], w: it.width || 0, sz: Math.hypot(tr[2], tr[3]) || 10, s: it.str.trim() });
    }
    if (!its.length) return '';
    its.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    for (const it of its) { const r = rows[rows.length - 1]; if (r && Math.abs(r.y - it.y) <= Math.max(r.sz, it.sz) * 0.5) r.items.push(it); else rows.push({ y: it.y, sz: it.sz, items: [it] }); }
    const cw = []; let minX = Infinity;
    its.forEach(i => { if (i.x < minX) minX = i.x; if (i.s.length > 1 && i.w > 0) cw.push(i.w / i.s.length); });
    cw.sort((a, b) => a - b); const charW = cw.length ? cw[cw.length >> 1] : 5;
    const gaps = []; for (let i = 1; i < rows.length; i++) { const g = rows[i - 1].y - rows[i].y; if (g > 0 && g < rows[i].sz * 4) gaps.push(g); }
    gaps.sort((a, b) => a - b); const pitch = gaps.length > 2 ? gaps[gaps.length >> 1] : null;
    const lines = []; let prev = null;
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      let line = '';
      for (const it of r.items) {
        const col = Math.round((it.x - minX) / charW);
        if (col > line.length) line += ' '.repeat(Math.min(col - line.length, 100));
        else if (line && !/\s$/.test(line)) line += ' ';
        line += it.s;
      }
      if (prev) {
        const g = prev.y - r.y;
        if (g > (pitch ? pitch * 1.45 : r.sz * 1.7)) { const nb = Math.min(2, Math.max(1, Math.round(g / (pitch || r.sz * 1.2)) - 1)); for (let k = 0; k < nb; k++) lines.push(''); }
      }
      lines.push(line.replace(/\s+$/, '')); prev = r;
    }
    return lines.join('\n').replace(/^\n+/, '').replace(/\s+$/, '');
  }

  /* ---------- extractors (har extractor page-by-page ctx.emit() karta hai) ---------- */
  async function fromImage(file, o, ctx) {
    ctx.check(); ctx.say('Image taiyaar kar raha hoon…');
    const bmp = await loadBitmap(file);
    const c = prep(bmp, o.enh, o.rot); if (bmp.close) bmp.close();
    ctx.pages = c.width + '×' + c.height + ' px';
    const text = await ocrCanvas(c, o, ctx);
    ctx.emit({ n: 1, label: 'Image', text: text.trim(), ocr: true, conf: ctx.lastConf });
  }

  async function fromPdf(file, o, ctx) {
    await needPdf();
    let pwDenied = false;
    const task = pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
    task.onPassword = (update, reason) => {
      const pw = prompt(reason === 2 ? 'Password galat hai. Dobara daalein:' : 'Yeh PDF password-protected hai. Password daalein:');
      if (pw === null) { pwDenied = true; task.destroy(); } else update(pw);
    };
    let pdf;
    try { pdf = await task.promise; } catch (e) { throw new Error(pwDenied ? 'PDF ka password nahi diya gaya.' : (e.message || 'PDF khul nahi payi.')); }
    try {
      const list = pick(o, pdf.numPages, ctx);
      ctx.pages = ctx.list.length + ' / ' + pdf.numPages + ' pages';
      for (let i = 0; i < list.length; i++) {
        ctx.check(); const p = list[i];
        ctx.base = i / list.length; ctx.span = 1 / list.length; ctx.prog(ctx.base);
        ctx.say(`PDF page ${p} (${ctx.done.size + 1}/${ctx.list.length})…`);
        try {
          const page = await pdf.getPage(p);
          let txt = '', ocr = false, conf = null;
          if (o.scan !== 'always') {
            const tc = await page.getTextContent();
            txt = (o.layout ? textLayout(tc.items) : textReading(tc.items)).replace(/[\uFB00-\uFB06]/g, c => LIG[c]).replace(/\u00AD/g, '');
          }
          if (o.scan === 'always' || (o.scan === 'auto' && (txt.replace(/\s/g, '').length < 5 || badText(txt)))) {
            ctx.say(`Page ${p} par OCR chal raha hai…`);
            const v1 = page.getViewport({ scale: 1 }), sc = Math.max(0.5, Math.min(2.2, 3600 / Math.max(v1.width, v1.height)));
            const vp = page.getViewport({ scale: sc });
            const raw = document.createElement('canvas'); raw.width = Math.round(vp.width); raw.height = Math.round(vp.height);
            await page.render({ canvasContext: raw.getContext('2d'), viewport: vp }).promise;
            const c = prep(raw, o.enh, o.rot); raw.width = raw.height = 0;
            txt = (await ocrCanvas(c, o, ctx)).trim(); ocr = true; conf = ctx.lastConf;
          }
          page.cleanup();
          ctx.emit({ n: p, label: 'Page ' + p, text: txt, ocr, conf });
        } catch (e) {
          if (isCancel(e)) throw e;
          console.error(e); ctx.fails.push({ n: p, msg: e.message || 'page padhne me error' });
        }
        await yieldUI();
      }
    } finally { try { pdf.destroy(); } catch (e) { } }
    ctx.prog(1);
  }

  /* ----- Word (.docx): seedha XML se – text boxes, tables, lists, tabs sab file jaisa ----- */
  const WNS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const wAttr = (n, a) => n ? (n.getAttributeNS(WNS, a) || n.getAttribute('w:' + a) || '') : '';
  const romanN = n => { let s = ''; for (const [v, r] of [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]) while (n >= v) { s += r; n -= v; } return s; };
  const alphaN = n => { let s = ''; while (n > 0) { n--; s = String.fromCharCode(97 + n % 26) + s; n = Math.floor(n / 26); } return s; };
  const fmtNum = (n, f) => f === 'lowerLetter' ? alphaN(n) : f === 'upperLetter' ? alphaN(n).toUpperCase() : f === 'lowerRoman' ? romanN(n) : f === 'upperRoman' ? romanN(n).toUpperCase() : f === 'decimalZero' ? (n < 10 ? '0' : '') + n : String(n);

  function docxReader(numXml, stylesXml) {
    const abs = {}, nums = {}, styleNum = {}, counters = {};
    if (numXml) {
      const d = xmlDoc(numXml);
      [...d.getElementsByTagNameNS(WNS, 'abstractNum')].forEach(a => {
        const lv = {}; kids(a, 'lvl').forEach(l => { lv[wAttr(l, 'ilvl')] = { fmt: wAttr(kid(l, 'numFmt'), 'val'), text: wAttr(kid(l, 'lvlText'), 'val'), start: +(wAttr(kid(l, 'start'), 'val') || 1) }; });
        abs[wAttr(a, 'abstractNumId')] = lv;
      });
      [...d.getElementsByTagNameNS(WNS, 'num')].forEach(n => { nums[wAttr(n, 'numId')] = wAttr(kid(n, 'abstractNumId'), 'val'); });
    }
    if (stylesXml) {
      [...xmlDoc(stylesXml).getElementsByTagNameNS(WNS, 'style')].forEach(s => {
        const pp = kid(s, 'pPr'), np = pp && kid(pp, 'numPr');
        if (np) styleNum[wAttr(s, 'styleId')] = { numId: wAttr(kid(np, 'numId'), 'val'), ilvl: wAttr(kid(np, 'ilvl'), 'val') || '0' };
      });
    }
    function listPrefix(p) {
      const pp = kid(p, 'pPr'); if (!pp) return '';
      const np = kid(pp, 'numPr'), sn = styleNum[wAttr(kid(pp, 'pStyle'), 'val')] || {};
      const numId = (np && wAttr(kid(np, 'numId'), 'val')) || sn.numId, ilvl = (np && wAttr(kid(np, 'ilvl'), 'val')) || sn.ilvl || '0';
      if (!numId || numId === '0') return '';
      const lv = abs[nums[numId]] || {}, L = lv[ilvl]; if (!L) return '';
      const c = counters[numId] || (counters[numId] = []), li = +ilvl, ind = '  '.repeat(li);
      c[li] = c[li] === undefined ? L.start : c[li] + 1;
      for (let k = li + 1; k < c.length; k++) c[k] = undefined;
      if (L.fmt === 'none') return '';
      if (L.fmt === 'bullet') return ind + '• ';
      const t = (L.text || '%' + (li + 1) + '.').replace(/%(\d)/g, (m, d) => { const LL = lv[+d - 1], v = c[+d - 1]; return fmtNum(v === undefined ? (LL ? LL.start : 1) : v, LL ? LL.fmt : 'decimal'); });
      return ind + t + ' ';
    }
    function runsText(node, extras) {
      let s = '';
      const walk = n => {
        for (const c of n.childNodes) {
          if (c.nodeType !== 1) continue;
          const t = c.localName;
          if (t === 'Fallback' || t === 'pPr' || t === 'rPr' || t === 'instrText' || t === 'delText') continue;
          if (t === 'txbxContent') { extras.push(blockText(c)); continue; }
          if (c.namespaceURI === WNS) {
            if (t === 't') { s += c.textContent; continue; }
            if (t === 'tab' || t === 'ptab') { s += '\t'; continue; }
            if (t === 'br' || t === 'cr') { s += '\n'; continue; }
            if (t === 'noBreakHyphen') { s += '-'; continue; }
          }
          walk(c);
        }
      };
      walk(node); return s;
    }
    function paraText(p) {
      const extras = [], s = listPrefix(p) + runsText(p, extras), parts = [s, ...extras].filter(x => x.trim());
      return parts.length ? parts.join('\n') : '';
    }
    function tableLines(tbl) {
      return kids(tbl, 'tr').map(tr => kids(tr, 'tc').map(tc => blockText(tc).split('\n').map(x => x.trim()).filter(Boolean).join(' ')).join('\t'));
    }
    function blockText(node) {
      const out = [];
      for (const c of node.childNodes) {
        if (c.nodeType !== 1) continue;
        const t = c.localName;
        if (t === 'p') out.push(paraText(c));
        else if (t === 'tbl') out.push(...tableLines(c));
        else if (t === 'sdt') { const sc = kid(c, 'sdtContent'); if (sc) out.push(blockText(sc)); }
        else if (t === 'customXml' || t === 'ins' || t === 'moveTo' || t === 'smartTag' || t === 'footnote' || t === 'endnote') out.push(blockText(c));
      }
      return out.join('\n');
    }
    return blockText;
  }
  async function fromDocx(file, o, ctx) {
    ctx.say('Word file padh raha hoon…');
    let text = null;
    try {
      await needZip();
      const zip = await JSZip.loadAsync(await file.arrayBuffer()), df = zip.file('word/document.xml');
      if (!df) throw new Error('document.xml nahi mila');
      const str = async n => zip.file(n) ? zip.file(n).async('string') : '';
      const blockText = docxReader(await str('word/numbering.xml'), await str('word/styles.xml'));
      const body = xmlDoc(await df.async('string')).getElementsByTagNameNS(WNS, 'body')[0];
      text = blockText(body); ctx.prog(0.6);
      if (o.hdr) {
        const names = Object.keys(zip.files).sort();
        const grab = async re => { const seen = new Set(), res = []; for (const n of names.filter(n => re.test(n))) { const t = blockText(xmlDoc(await zip.file(n).async('string')).documentElement).trim(); if (t && !seen.has(t)) { seen.add(t); res.push(t); } } return res; };
        const hd = await grab(/^word\/header\d*\.xml$/), ft = await grab(/^word\/footer\d*\.xml$/), fn = await grab(/^word\/footnotes\.xml$/), en = await grab(/^word\/endnotes\.xml$/);
        if (hd.length) text = '[Header]\n' + hd.join('\n') + '\n\n' + text;
        if (ft.length) text += '\n\n[Footer]\n' + ft.join('\n');
        if (fn.length) text += '\n\n[Footnotes]\n' + fn.join('\n');
        if (en.length) text += '\n\n[Endnotes]\n' + en.join('\n');
      }
    } catch (e) { console.warn('docx direct parse fail, mammoth use kar raha hoon', e); text = null; }
    if (text === null) { // fallback
      await needDocx();
      const r = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
      text = htmlToText(r.value);
    }
    ctx.prog(1); ctx.emit({ n: 1, label: 'Document', text });
  }

  /* ----- PowerPoint ----- */
  const ANS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  function slideText(xml) {
    const d = xmlDoc(xml), out = [];
    const tx = c => [...c.childNodes].filter(x => x.localName === 't').map(x => x.textContent).join('');
    const para = p => {
      let s = '';
      for (const c of p.childNodes) {
        if (c.nodeType !== 1) continue;
        const t = c.localName;
        if (t === 'r') s += tx(c); else if (t === 'br') s += '\n';
        else if (t === 'fld' && !/^slidenum/i.test(c.getAttribute('type') || '')) s += tx(c);
      }
      return s;
    };
    const visit = n => {
      for (const c of n.childNodes) {
        if (c.nodeType !== 1 || c.localName === 'Fallback') continue;
        if (c.localName === 'tbl') kids(c, 'tr').forEach(tr => out.push(kids(tr, 'tc').map(tc => [...tc.getElementsByTagNameNS('*', 'p')].map(para).join(' ').trim()).join('\t')));
        else if (c.localName === 'p' && c.namespaceURI === ANS) out.push(para(c));
        else visit(c);
      }
    };
    visit(d.documentElement);
    return out.filter(s => s.trim()).join('\n');
  }
  async function fromPptx(file, o, ctx) {
    await needZip();
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const num = n => +(n.match(/(\d+)\.xml$/) || [0, 0])[1];
    let slides = [];
    try { // real presentation order (not just file-name order)
      const pres = await zip.file('ppt/presentation.xml').async('string'), rels = await zip.file('ppt/_rels/presentation.xml.rels').async('string');
      const map = {};
      [...rels.matchAll(/<Relationship\b[^>]*>/g)].forEach(m => { const id = /\bId="([^"]+)"/.exec(m[0]), t = /\bTarget="([^"]+)"/.exec(m[0]); if (id && t) map[id[1]] = t[1]; });
      slides = [...pres.matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/g)].map(m => map[m[1]]).filter(Boolean).map(t => 'ppt/' + t.replace(/^\/?(ppt\/)?/, '')).filter(n => zip.file(n));
    } catch (e) { slides = []; }
    if (!slides.length) slides = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => num(a) - num(b));
    if (!slides.length) throw new Error('Is file me koi slide nahi mili.');
    const list = pick(o, slides.length, ctx);
    ctx.pages = ctx.list.length + ' / ' + slides.length + ' slides';
    for (let i = 0; i < list.length; i++) {
      ctx.check(); const n = list[i], sf = slides[n - 1];
      ctx.base = i / list.length; ctx.span = 1 / list.length; ctx.prog(ctx.base); ctx.say(`Slide ${n}/${slides.length}…`);
      let t = slideText(await zip.file(sf).async('string'));
      if (o.notes) {
        const rf = zip.file(sf.replace('slides/', 'slides/_rels/') + '.rels');
        if (rf) {
          const m = /Target="[^"]*notesSlides\/([^"]+)"/.exec(await rf.async('string')), nf = m && zip.file('ppt/notesSlides/' + m[1]);
          if (nf) { const nt = slideText(await nf.async('string')).replace(/^\d+$/gm, '').trim(); if (nt) t += '\n\n[Notes]\n' + nt; }
        }
      }
      ctx.emit({ n, label: 'Slide ' + n, text: t });
      await yieldUI();
    }
    ctx.prog(1);
  }

  /* ----- Excel / ODS (SheetJS) ----- */
  async function fromXlsx(file, o, ctx) {
    await needXlsx(); ctx.say('Spreadsheet khol raha hoon…');
    let wb;
    try { wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true }); } catch (e) { throw new Error('Spreadsheet khul nahi payi (password-protected ya corrupt ho sakti hai).'); }
    const names = wb.SheetNames, list = pick(o, names.length, ctx);
    ctx.pages = ctx.list.length + ' / ' + names.length + ' sheets';
    for (let i = 0; i < list.length; i++) {
      ctx.check(); const n = list[i];
      ctx.base = i / list.length; ctx.span = 1 / list.length; ctx.prog(ctx.base); ctx.say(`Sheet ${n}/${names.length}: ${names[n - 1]}…`);
      const t = XLSX.utils.sheet_to_csv(wb.Sheets[names[n - 1]], { FS: '\t', RS: '\n', blankrows: false });
      ctx.emit({ n, label: 'Sheet: ' + names[n - 1], text: t });
      await yieldUI();
    }
    ctx.prog(1);
  }

  /* ----- RTF ----- */
  function rtfToText(src) {
    const SKIPD = /^(fonttbl|colortbl|stylesheet|info|pict|header|headerl|headerr|headerf|footer|footerl|footerr|footerf|footnote|themedata|datastore|latentstyles|listtable|listoverridetable|rsidtbl|generator|fldinst|xmlnstbl|object)$/;
    const SYM = { par: '\n', line: '\n', page: '\n', sect: '\n\n', row: '\n', tab: '\t', cell: '\t', emdash: '—', endash: '–', bullet: '•', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”' };
    const cp = new TextDecoder('windows-1252'), st = []; let out = '', i = 0, skip = false, uc = 1, first = false, drop = 0;
    const emit = s => { if (skip) return; if (drop > 0) { drop--; return; } out += s; };
    while (i < src.length) {
      const ch = src[i];
      if (ch === '{') { st.push([skip, uc]); first = true; i++; continue; }
      if (ch === '}') { const s = st.pop(); if (s) { skip = s[0]; uc = s[1]; } first = false; i++; continue; }
      if (ch === '\\') {
        const nx = src[i + 1], wasFirst = first; first = false;
        if (nx === '\\' || nx === '{' || nx === '}') { emit(nx); i += 2; continue; }
        if (nx === '~') { emit(' '); i += 2; continue; }
        if (nx === '_') { emit('-'); i += 2; continue; }
        if (nx === "'") { emit(cp.decode(Uint8Array.of(parseInt(src.substr(i + 2, 2), 16) || 63))); i += 4; continue; }
        if (nx === '*') { skip = true; i += 2; continue; }
        const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(src.substr(i, 40));
        if (!m) { i += 2; continue; }
        i += m[0].length;
        const w = m[1], v = m[2];
        if (wasFirst && SKIPD.test(w)) skip = true;
        if (w === 'u') { let cu = +v; if (cu < 0) cu += 65536; emit(String.fromCharCode(cu)); if (!skip) drop = uc; }
        else if (w === 'uc') uc = +v;
        else if (SYM[w] !== undefined) emit(SYM[w]);
        continue;
      }
      if (ch === '\r' || ch === '\n') { i++; continue; }
      emit(ch); first = false; i++;
    }
    return out;
  }

  function htmlFileText(html) {
    const d = new DOMParser().parseFromString(html, 'text/html');
    d.querySelectorAll('script,style,noscript,template').forEach(x => x.remove());
    const tw = document.createTreeWalker(d.body, NodeFilter.SHOW_TEXT), nodes = [];
    while (tw.nextNode()) nodes.push(tw.currentNode);
    nodes.forEach(n => { if (!n.parentElement.closest('pre')) n.nodeValue = n.nodeValue.replace(/\s+/g, ' '); });
    d.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
    d.querySelectorAll('p,div,section,article,header,footer,li,tr,h1,h2,h3,h4,h5,h6,pre,blockquote,ul,ol,table').forEach(b => b.append('\n'));
    d.querySelectorAll('td,th').forEach(b => b.append('\t'));
    return (d.body.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n[ ]+/g, '\n').replace(/\n{3,}/g, '\n\n');
  }
  function htmlToText(html) { // mammoth fallback
    const doc = new DOMParser().parseFromString(html, 'text/html'), out = [];
    const walk = n => {
      for (const c of n.children) {
        const t = c.tagName;
        if (t === 'TABLE') { c.querySelectorAll('tr').forEach(r => out.push([...r.children].map(x => x.textContent.trim().replace(/\s+/g, ' ')).join('\t'))); out.push(''); }
        else if (t === 'UL' || t === 'OL') { [...c.children].forEach((li, i) => out.push((t === 'OL' ? (i + 1) + '. ' : '• ') + li.textContent.trim())); out.push(''); }
        else if (/^H[1-6]$/.test(t)) { out.push(c.textContent); out.push(''); }
        else if (t === 'P') out.push(c.textContent);
        else walk(c);
      }
    };
    walk(doc.body); return out.join('\n');
  }

  async function extract(file, o, ctx) {
    const e = ext(file.name), t = file.type || '';
    if (e === 'pdf' || t === 'application/pdf') return fromPdf(file, o, ctx);
    if (e === 'docx') return fromDocx(file, o, ctx);
    if (e === 'pptx') return fromPptx(file, o, ctx);
    if (/^(xlsx|xlsm|xls|xlsb|ods)$/.test(e)) return fromXlsx(file, o, ctx);
    if (e === 'doc' || e === 'ppt') throw new Error('Purana .' + e + ' format support nahi hai. File ko .' + e + 'x me "Save As" karke dobara upload karein.');
    if (t.startsWith('image/') || /^(jpe?g|png|webp|bmp|gif)$/.test(e)) return fromImage(file, o, ctx);
    if (/^(html?|xhtml)$/.test(e)) { ctx.emit({ n: 1, label: 'Text', text: htmlFileText(await readText(file)) }); return; }
    if (e === 'rtf') { ctx.emit({ n: 1, label: 'Text', text: rtfToText(await readText(file)) }); return; }
    if (/^(txt|md|csv|json|log|tsv|xml)$/.test(e) || t.startsWith('text/')) { ctx.emit({ n: 1, label: 'Text', text: await readText(file) }); return; }
    throw new Error('Yeh file type support nahi hai. PDF, Word, PowerPoint, Excel, image ya text file upload karein.');
  }

  /* ---------- text tools ---------- */
  const OPS = {
    spaces: t => t.replace(/[ \t]+/g, ' ').replace(/^ +| +$/gm, ''),
    blank: t => t.split('\n').filter(l => l.trim()).join('\n'),
    join: t => t.split(/\n{2,}/).map(par => {
      let o = ''; par.split('\n').map(s => s.trim()).filter(Boolean).forEach((l, i) => {
        if (!i) o = l; else if (/[.!?।:;]["”')\]]?$/.test(o) || /^([•\-*–▪●]|\d+[.)])\s/.test(l)) o += '\n' + l; else o += ' ' + l;
      }); return o;
    }).join('\n\n'),
    hyph: t => t.replace(/(\S)-\n\s*(\S)/g, '$1$2'),
    one: t => t.replace(/\s+/g, ' ').trim(),
    dedupe: t => { const s = new Set(); return t.split('\n').filter(l => { const k = l.trim(); if (!k) return true; if (s.has(k)) return false; s.add(k); return true; }).join('\n'); },
    sort: t => t.split('\n').filter(l => l.trim()).sort((a, b) => a.localeCompare(b)).join('\n'),
    upper: t => t.toUpperCase(), lower: t => t.toLowerCase(),
    title: t => t.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase())
  };
  const uniq = a => [...new Set(a)];
  const FIND = {
    'Email': t => uniq(t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || []),
    'Phone': t => uniq((t.match(/\+?\d[\d\s().-]{8,16}\d/g) || []).map(s => s.trim()).filter(s => { const n = s.replace(/\D/g, '').length; return n >= 10 && n <= 13; })),
    'Links': t => uniq((t.match(/(?:https?:\/\/|www\.)[^\s<>"')]+/g) || []).map(s => s.replace(/[.,;]+$/, '')))
  };

  /* ---------- the tool ---------- */
  add('office', 'text-extractor', '📝', 'File to Text Extractor', 'PDF, Word, PowerPoint, Excel ya photo se file jaisa hi text nikaalein – page-by-page, 25 languages OCR ke saath. Edit, copy ya download karein.', el => {
    const S = Object.assign({ langs: ['eng', 'hin'], enh: 'auto', rot: '0', psm: '3', scan: 'auto', range: '', labels: false, notes: false, layout: false, hyph: false, hq: true, clean: true, hdr: false }, loadS());
    const sel = (id, label, opts, v) => `<label class="fld"><span>${label}</span><select id="${id}">${opts.map(o => `<option value="${o[0]}"${String(o[0]) === String(v) ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></label>`;
    const chk = (id, label, v) => `<label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="${id}" style="width:auto"${v ? ' checked' : ''}> ${label}</label>`;
    el.innerHTML = `
    <div class="card">
      <label id="tx-drop" for="tx-file" style="display:block;border:2px dashed #93c5fd;border-radius:14px;padding:34px 16px;text-align:center;background:#f8faff;cursor:pointer">
        <div style="font-size:34px">📂</div>
        <b>File yahan drop karein ya click karke chunein</b>
        <div class="note" style="margin-top:6px">PDF · Word (.docx) · PowerPoint (.pptx) · Excel (.xlsx) · Photo (JPG, PNG, WEBP…) · TXT/HTML/RTF &nbsp;|&nbsp; kai files ek saath · Ctrl+V se screenshot paste</div>
        <input id="tx-file" type="file" multiple accept=".pdf,.docx,.pptx,.xlsx,.xlsm,.xls,.ods,.rtf,.txt,.md,.csv,.tsv,.json,.xml,.html,.htm,image/*" hidden>
      </label>
      <div id="tx-run" hidden style="margin-top:14px">
        <div class="bar" style="background:#e2e8f0"><i id="tx-pi" style="width:0%;transition:width .2s"></i></div>
        <div class="row" style="margin:6px 0 0;align-items:center"><span class="note" id="tx-status" style="margin:0;font-weight:500"></span><button class="btn sm red" id="tx-cancel">✕ Cancel</button></div>
      </div>
      <p class="note" id="tx-done" style="font-weight:500"></p>
    </div>

    <details open><summary>⚙️ Advanced settings (language, image quality, PDF options)</summary>
      <div class="fld wide" style="margin-bottom:14px"><span>Photo / scanned PDF me kaun si language hai? (ek ya kai chunein)</span>
        <div id="tx-langs" style="display:flex;flex-wrap:wrap;gap:6px;font-weight:400">${LANGS.map(l => `<label class="chip" style="cursor:pointer;display:inline-flex;gap:5px;align-items:center;margin:0"><input type="checkbox" value="${l[0]}" style="width:auto"${S.langs.includes(l[0]) ? ' checked' : ''}>${l[1]}</label>`).join('')}</div>
        <small>Hindi-zyada documents me kabhi-kabhi sirf <b>Hindi</b> tick karke (English untick) behtar result milta hai. Zyada languages = slow OCR. Sirf wahi chunein jo image me hain. Normal PDF / Word / PPT ka text kisi bhi language me apne aap aata hai.</small></div>
      <div class="form">
        ${sel('tx-enh', '🖼 Image enhancement (OCR se pehle)', [['auto', 'Auto enhance (recommended)'], ['strong', 'Strong – black & white (dhundhli / phaki photo)'], ['none', 'Original (koi change nahi)']], S.enh)}
        ${sel('tx-rot', '🔄 Image rotate (agar ulti / side me hai)', [['0', 'Normal'], ['90', '90° clockwise'], ['180', '180°'], ['270', '90° anti-clockwise']], S.rot)}
        ${sel('tx-psm', '📐 Text layout (OCR)', [['3', 'Auto'], ['6', 'Single block of text'], ['4', 'Single column'], ['11', 'Sparse / bikhra hua text'], ['7', 'Single line']], S.psm)}
        ${sel('tx-scan', '📄 Scanned PDF pages', [['auto', 'Auto – jahan text na ho wahan OCR'], ['always', 'Hamesha OCR (image-wali PDF)'], ['never', 'OCR kabhi nahi']], S.scan)}
        <label class="fld"><span>📑 Page / slide / sheet range (khali = saare)</span><input id="tx-range" placeholder="e.g. 1-3, 5, 8-" value="${esc(S.range)}"></label>
        <div class="fld"><span>Options</span><div style="display:flex;flex-direction:column;gap:6px">
          ${chk('tx-lab', 'Page / Slide labels add karein', S.labels)}
          ${chk('tx-notes', 'PPT ke speaker notes bhi lein', S.notes)}
          ${chk('tx-layout', '📐 Original layout – jaisa PDF me dikhta hai (columns / tables apni jagah, monospace)', S.layout)}
          ${chk('tx-hyph', 'Line-end hyphen waale words jodein (text thoda badal sakta hai)', S.hyph)}
          ${chk('tx-hq', '🎯 High accuracy OCR models (Hindi ke liye zaroori – zyada download, slow)', S.hq)}
          ${chk('tx-clean', '🧹 OCR ka kachra hatayein (ruling lines, symbols, bahut kam confidence wali lines)', S.clean)}
          ${chk('tx-hdr', '📎 Word: header / footer / footnotes bhi lein', S.hdr)}
        </div></div>
      </div>
    </details>

    <div id="tx-out"></div>
    <p class="note">🔒 Aapki file kahin upload nahi hoti – sab kuch aapke browser me hota hai. OCR ka accuracy image ki quality par depend karta hai: saaf, seedhi aur achhi roshni wali photo lein.</p>`;

    const $f = s => $(s, el), outBox = $f('#tx-out'), drop = $f('#tx-drop');
    let busy = false, cancelled = false, cancelNow = () => { };
    const say = m => $f('#tx-status').textContent = m;
    const setBar = f => $f('#tx-pi').style.width = Math.round(Math.min(1, f) * 100) + '%';

    const getO = () => ({
      lang: [...el.querySelectorAll('#tx-langs input:checked')].map(i => i.value).join('+') || 'eng',
      enh: $f('#tx-enh').value, rot: +$f('#tx-rot').value, psm: $f('#tx-psm').value, scan: $f('#tx-scan').value, range: $f('#tx-range').value.trim(),
      labels: $f('#tx-lab').checked, notes: $f('#tx-notes').checked, layout: $f('#tx-layout').checked, hyph: $f('#tx-hyph').checked, hq: $f('#tx-hq').checked, clean: $f('#tx-clean').checked, hdr: $f('#tx-hdr').checked
    });
    const persist = () => { const o = getO(); saveS({ langs: o.lang.split('+'), enh: o.enh, rot: String(o.rot), psm: o.psm, scan: o.scan, range: o.range, labels: o.labels, notes: o.notes, layout: o.layout, hyph: o.hyph, hq: o.hq, clean: o.clean, hdr: o.hdr }); };
    el.querySelectorAll('details input, details select').forEach(i => i.addEventListener('change', persist));

    /* ----- bulk bar (copy all / download all / clear) ----- */
    function refreshBar() {
      const cards = [...outBox.querySelectorAll('.tx-card')], has = cards.filter(c => c.querySelector('.tx-area'));
      let bar = $f('#tx-bar');
      if (!has.length) { if (bar) bar.remove(); return; }
      if (!bar) {
        outBox.insertAdjacentHTML('afterbegin', '<div class="row" id="tx-bar" style="margin:0 0 14px"><button class="btn" id="tx-ca">📋 Saara text copy karein</button><button class="btn ghost" id="tx-da">⬇ Sab ek .txt me</button><button class="btn ghost" id="tx-clr">🗑 Sab clear karein</button></div>');
        const all = () => [...outBox.querySelectorAll('.tx-card')].filter(c => c.querySelector('.tx-area')).map(c => (outBox.querySelectorAll('.tx-card').length > 1 ? `===== ${c.dataset.name} =====\n` : '') + c.querySelector('.tx-area').value).join('\n\n');
        $f('#tx-ca').onclick = () => copy(all());
        $f('#tx-da').onclick = () => download(new Blob([all()], { type: 'text/plain;charset=utf-8' }), 'extracted-text.txt');
        $f('#tx-clr').onclick = () => { if (busy) return toast('Pehle process rukne dein.'); outBox.innerHTML = ''; $f('#tx-done').textContent = ''; };
      }
    }

    /* ----- text-to-speech ----- */
    const stopSpeech = () => { try { speechSynthesis.cancel(); } catch (e) { } };
    function speak(text, voice, btn) {
      if (!('speechSynthesis' in window)) return toast('Aapka browser read-aloud support nahi karta.');
      if (speechSynthesis.speaking) { stopSpeech(); return; }
      const parts = []; let cur = '';
      text.split(/(?<=[.!?।\n])\s*/).forEach(s => { if ((cur + s).length > 200) { if (cur) parts.push(cur); cur = s; } else cur += (cur ? ' ' : '') + s; });
      if (cur) parts.push(cur);
      parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p); u.lang = voice; if (i === parts.length - 1) u.onend = u.onerror = () => btn.textContent = '🔊 Sunein'; speechSynthesis.speak(u); });
      btn.textContent = '⏹ Stop';
    }

    /* ----- paint one result card ----- */
    function paint(card, f, text, meta, thumbUrl, info) {
      info = info || {}; const pgs = info.pages || [];
      const pgHtml = pgs.length > 1 ? `<details style="margin-top:10px"><summary>📑 Page-wise (${pgs.length} ${/^Slide/.test(pgs[0].label) ? 'slides' : /^Sheet/.test(pgs[0].label) ? 'sheets' : 'pages'}) – ek-ek karke dekhein / copy karein</summary>
        <div class="row" style="margin:0 0 8px;align-items:center"><button class="btn sm ghost tx-pgprev">‹</button><select class="tx-pgsel" style="max-width:340px"></select><button class="btn sm ghost tx-pgnext">›</button><button class="btn sm tx-pgcopy">📋 Copy</button><button class="btn sm ghost tx-pgtxt">⬇ .txt</button></div>
        <textarea class="tx-pgarea" rows="8" readonly style="font-family:inherit;line-height:1.6"></textarea><p class="note" style="margin:4px 0 0">Yeh har page ka original nikaala hua text hai (upar ke edits yahan nahi dikhte).</p></details>` : '';
      card.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap;margin-bottom:8px">
        <div style="display:flex;gap:12px;align-items:center;min-width:0">${thumbUrl ? `<img src="${thumbUrl}" alt="" style="max-height:60px;border-radius:8px;border:1px solid var(--bd)">` : ''}<div style="min-width:0"><h3 style="margin:0;word-break:break-all">${esc(f.name)}</h3><small class="note" style="margin:0">${esc(meta)}</small></div></div>
        <div class="row" style="margin:0"><button class="btn sm tx-copy">📋 Copy</button><button class="btn sm ghost tx-txt">⬇ .txt</button><button class="btn sm ghost tx-doc">⬇ Word</button><button class="btn sm ghost tx-say">🔊 Sunein</button><button class="btn sm ghost tx-re">🔄 Re-scan</button><button class="btn sm ghost tx-x">✕</button></div>
      </div>
      <div class="tx-warn"></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><span class="tx-chips"></span><span class="note tx-c" style="margin:0"></span></div>
      <textarea class="tx-area" rows="14" placeholder="Is file me koi text nahi mila." style="font-family:inherit;line-height:1.6"></textarea>
      ${pgHtml}
      <details style="margin-top:10px"><summary>🛠 Edit tools (clean-up, find &amp; replace)</summary>
        <div class="row" style="margin:0 0 10px">
          <button class="btn sm ghost" data-op="spaces">Extra spaces hatayein</button><button class="btn sm ghost" data-op="blank">Khali lines hatayein</button>
          <button class="btn sm ghost" data-op="join">Lines jodein (paragraph)</button><button class="btn sm ghost" data-op="hyph">Hyphen breaks jodein</button>
          <button class="btn sm ghost" data-op="one">Ek hi line me</button><button class="btn sm ghost" data-op="dedupe">Duplicate lines hatayein</button>
          <button class="btn sm ghost" data-op="sort">A–Z sort</button><button class="btn sm ghost" data-op="upper">UPPERCASE</button>
          <button class="btn sm ghost" data-op="lower">lowercase</button><button class="btn sm ghost" data-op="title">Title Case</button>
          <button class="btn sm ghost tx-undo">↩ Undo</button><button class="btn sm ghost tx-reset">⟲ Original text</button>
        </div>
        <div class="row" style="margin:0 0 10px;align-items:center">
          <input class="tx-find" placeholder="Dhundhein…" style="width:180px"><input class="tx-repl" placeholder="Isse badlein…" style="width:180px">
          <label style="display:flex;gap:5px;align-items:center;font-size:.82rem"><input type="checkbox" class="tx-rx" style="width:auto"> Regex</label>
          <label style="display:flex;gap:5px;align-items:center;font-size:.82rem"><input type="checkbox" class="tx-ci" style="width:auto" checked> Aa=aa</label>
          <button class="btn sm tx-rep">Replace all</button>
        </div>
      </details>
      <details><summary>🔍 Smart extract (email, phone, links)</summary>
        <div class="row" style="margin:0 0 10px"><button class="btn sm tx-find-all">Text scan karein</button></div><div class="tx-found"></div>
      </details>`;
      const ta = $('.tx-area', card), chips = $('.tx-chips', card), cnt = $('.tx-c', card);
      let voice = 'en-US', orig = text; const undo = [];
      const upd = () => {
        const sc = detectScripts(ta.value); voice = sc[0] ? sc[0].voice : 'en-US';
        chips.innerHTML = sc.map(s => `<span class="chip">${esc(s.name)} ${s.pct}%</span>`).join('');
        cnt.textContent = counts(ta.value);
      };
      ta.value = text; upd(); ta.addEventListener('input', upd);
      if (info.mono) { ta.style.fontFamily = 'ui-monospace,Menlo,Consolas,monospace'; ta.wrap = 'off'; }
      const rem = info.remaining || [];
      let w = '';
      if (!text.trim() && !rem.length) w += '<p class="err">Koi text nahi mila. Scanned PDF / photo ho to "Scanned PDF pages" ko "Hamesha OCR" karke 🔄 Re-scan karein.</p>';
      if (rem.length) w += `<p class="note" style="color:#b45309;margin:0 0 8px">${info.cancelled ? '⏹ Process beech me roka gaya.' : '⚠ Kuch pages process nahi ho paye' + (info.err ? ' (' + esc(info.err) + ')' : '') + '.'} ${info.done} / ${info.total} pages ka text neeche hai. <button class="btn sm tx-resume" style="margin-left:6px">▶ Baaki ${rem.length} pages process karein</button></p>`;
      if (info.fails && info.fails.length) w += `<p class="note" style="color:#b45309;margin:0 0 8px">⚠ In pages me error aaya: ${esc(info.fails.slice(0, 15).map(x => x.n).join(', '))}${info.fails.length > 15 ? '…' : ''} (${esc(info.fails[0].msg)})</p>`;
      if (info.lowConf) w += '<p class="note" style="color:#b45309;margin:0 0 8px">⚠ OCR confidence kam hai. Sahi language chunein, "Strong – black & white" enhancement try karein, ya image rotate karke 🔄 Re-scan dabayein.</p>';
      $('.tx-warn', card).innerHTML = w;
      const rb = $('.tx-resume', card);
      if (rb) rb.onclick = () => { if (ta.value !== orig && !confirm('Aapne text edit kiya hai. Baaki pages jodne par ye edits hat jayenge. Aage badhein?')) return; runBatch([{ f, card, prev: pgs }]); };
      if (pgs.length > 1) {
        const sel = $('.tx-pgsel', card), pa = $('.tx-pgarea', card);
        sel.innerHTML = pgs.map((p, i) => `<option value="${i}">${esc(p.label)} · ${p.text.length} chars${p.ocr ? ' · OCR' + (p.conf != null ? ' ' + Math.round(p.conf) + '%' : '') : ''}</option>`).join('');
        const show = () => { pa.value = pgs[+sel.value].text; if (info.mono) { pa.style.fontFamily = 'ui-monospace,Menlo,Consolas,monospace'; pa.wrap = 'off'; } };
        sel.onchange = show; show();
        $('.tx-pgprev', card).onclick = () => { if (+sel.value > 0) { sel.value = +sel.value - 1; show(); } };
        $('.tx-pgnext', card).onclick = () => { if (+sel.value < pgs.length - 1) { sel.value = +sel.value + 1; show(); } };
        $('.tx-pgcopy', card).onclick = () => copy(pgs[+sel.value].text);
        $('.tx-pgtxt', card).onclick = () => { const p = pgs[+sel.value]; download(new Blob([p.text], { type: 'text/plain;charset=utf-8' }), baseName(f.name) + '-' + p.label.replace(/[^\w\u0900-\u097F-]+/g, '_') + '.txt'); };
      }
      const apply = fn => { undo.push(ta.value); ta.value = fn(ta.value); upd(); };
      card.querySelectorAll('[data-op]').forEach(b => b.onclick = () => apply(OPS[b.dataset.op]));
      $('.tx-undo', card).onclick = () => { if (undo.length) { ta.value = undo.pop(); upd(); } else toast('Undo ke liye kuch nahi hai'); };
      $('.tx-reset', card).onclick = () => { undo.push(ta.value); ta.value = orig; upd(); };
      $('.tx-rep', card).onclick = () => {
        const q = $('.tx-find', card).value; if (!q) return toast('Pehle "Dhundhein" box me likhein');
        try {
          const re = new RegExp($('.tx-rx', card).checked ? q : q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g' + ($('.tx-ci', card).checked ? 'i' : ''));
          const n = (ta.value.match(re) || []).length; if (!n) return toast('Kuch nahi mila');
          undo.push(ta.value); ta.value = ta.value.replace(re, $('.tx-repl', card).value); upd(); toast(n + ' jagah badla');
        } catch (e) { toast('Regex galat hai'); }
      };
      $('.tx-find-all', card).onclick = () => {
        const box = $('.tx-found', card); box.innerHTML = '';
        Object.entries(FIND).forEach(([k, fn]) => {
          const r = fn(ta.value);
          box.insertAdjacentHTML('beforeend', `<div style="margin-bottom:8px"><b style="font-size:.85rem">${k} (${r.length})</b> ${r.length ? '<button class="btn sm ghost" style="margin-left:6px">Copy all</button>' : ''}<div>${r.map(x => `<span class="chip">${esc(x)}</span>`).join('') || '<span class="note">Kuch nahi mila</span>'}</div></div>`);
          const b = box.lastElementChild.querySelector('button'); if (b) b.onclick = () => copy(r.join('\n'));
        });
      };
      $('.tx-copy', card).onclick = () => copy(ta.value);
      $('.tx-txt', card).onclick = () => download(new Blob([ta.value], { type: 'text/plain;charset=utf-8' }), baseName(f.name) + '.txt');
      $('.tx-doc', card).onclick = () => {
        const body = ta.value.split('\n').map(l => `<p style="margin:0 0 6pt">${esc(l).replace(/\t/g, '&emsp;') || '&nbsp;'}</p>`).join('');
        download(new Blob([`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(baseName(f.name))}</title></head><body style="font-family:Calibri,'Nirmala UI',Arial;font-size:12pt;line-height:1.5">${body}</body></html>`], { type: 'application/msword' }), baseName(f.name) + '.doc');
      };
      const sayBtn = $('.tx-say', card); sayBtn.onclick = () => speak(ta.value, voice, sayBtn);
      $('.tx-re', card).onclick = () => runBatch([{ f, card }]);
      $('.tx-x', card).onclick = () => { if (busy) return toast('Pehle process rukne dein.'); if (thumbUrl) URL.revokeObjectURL(thumbUrl); card.remove(); refreshBar(); };
    }

    /* ----- batch runner ----- */
    async function runBatch(entries) {
      if (busy) return toast('Pehle wali file process ho rahi hai…');
      busy = true; cancelled = false; persist();
      let rej; const cancelP = new Promise((_, r) => rej = r); cancelP.catch(() => { });
      cancelNow = () => { cancelled = true; rej(new Error(CANCEL_MSG)); if (worker) { const w = worker; worker = null; Promise.resolve(w.terminate()).catch(() => { }); } };
      $f('#tx-run').hidden = false; $f('#tx-done').textContent = ''; setBar(0);
      const o = getO(); let ok = 0, partialAny = false;
      for (let i = 0; i < entries.length; i++) {
        const { f, card, prev = [] } = entries[i], t0 = Date.now();
        card.dataset.name = f.name;
        let lt = 0;
        const ctx = {
          ocr: false, lastConf: null, out: prev.slice(), done: new Set(prev.map(p => p.n)), fails: [], list: [], pages: '', base: 0, span: 1, cancelP, say,
          check() { if (cancelled) throw new Error(CANCEL_MSG); },
          prog(fr) { setBar((i + fr) / entries.length); },
          sub(p) { ctx.prog(ctx.base + ctx.span * p); },
          emit(pg) { ctx.out.push(pg); ctx.done.add(pg.n); live(false); }
        };
        /* live preview: har page ke baad (throttled) – badi file me bhi dikhta rahe ki kaam ho raha hai */
        const live = force => {
          const now = Date.now(); if (!force && now - lt < 350) return; lt = now;
          const ta = card.querySelector('.tx-live'), m = card.querySelector('.tx-lm'); if (!ta) return;
          const t = ctx.out.slice(-8).map(p => p.text).join('\n\n');
          ta.hidden = !t.trim(); ta.value = t.length > 4000 ? '… ' + t.slice(-4000) : t; ta.scrollTop = ta.scrollHeight;
          m.textContent = `⏳ ${ctx.done.size}${ctx.list.length ? ' / ' + ctx.list.length : ''} page(s) ho gaye…`;
        };
        card.innerHTML = `<h3 style="margin:0 0 6px;word-break:break-all">${esc(f.name)}</h3><p class="note tx-lm" style="margin:0">⏳ Processing…</p><textarea class="tx-live" readonly rows="5" hidden style="margin-top:8px;font-family:inherit;opacity:.8"></textarea>`;
        say(`"${f.name}" (${i + 1}/${entries.length}) padh raha hoon…`);
        let errMsg = '';
        try { ctx.check(); await extract(f, o, ctx); }
        catch (e) {
          console.error(e); errMsg = e.message || 'File padh nahi payi.';
          if (!ctx.out.length) {
            card.innerHTML = `<h3 style="margin:0 0 6px;word-break:break-all">${esc(f.name)}</h3><p class="err">${esc(errMsg)}</p><div class="row" style="margin:8px 0 0"><button class="btn sm tx-retry">🔄 Dobara try karein</button><button class="btn sm ghost tx-rm">✕ Hatayein</button></div>`;
            $('.tx-retry', card).onclick = () => runBatch([{ f, card }]);
            $('.tx-rm', card).onclick = () => { if (!busy) { card.remove(); refreshBar(); } };
            continue;
          }
        }
        /* poora ya (cancel / error ke baad) adhura – jitna mila woh sab dikhao */
        const pages = ctx.out.slice().sort((a, b) => a.n - b.n);
        let text = pages.map(p => (o.labels && pages.length > 1 ? `--- ${p.label} ---\n` : '') + p.text).join('\n\n');
        text = tidy(text); if (o.hyph) text = OPS.hyph(text);
        const ocrP = pages.filter(p => p.ocr), confs = ocrP.map(p => p.conf).filter(c => c != null), conf = confs.length ? Math.round(confs.reduce((a, b) => a + b, 0) / confs.length) : null;
        const remaining = ctx.list.filter(n => !ctx.done.has(n)), total = ctx.list.length;
        if (remaining.length) partialAny = true;
        const meta = [fmtSize(f.size), remaining.length ? `${ctx.done.size} / ${total} pages` : ctx.pages,
          !ocrP.length ? 'direct text' : (ocrP.length === pages.length ? 'OCR' : ocrP.length + ' pages OCR') + (conf != null ? ' · confidence ~' + conf + '%' : ''),
          ((Date.now() - t0) / 1000).toFixed(1) + 's'].filter(Boolean).join(' · ');
        paint(card, f, text, meta, (f.type || '').startsWith('image/') ? URL.createObjectURL(f) : '', {
          pages, remaining, done: ctx.done.size, total, fails: ctx.fails, cancelled: cancelled || /Cancel kar diya/.test(errMsg), err: errMsg,
          lowConf: !!(ocrP.length && conf != null && conf < 65 && text.trim()), mono: !!(o.layout && ext(f.name) === 'pdf')
        });
        ok++;
      }
      busy = false; $f('#tx-run').hidden = true; refreshBar();
      $f('#tx-done').textContent = cancelled ? '⏹ Cancel kiya gaya – ab tak ka text neeche hai (PDF me "▶ Baaki pages" se aage badh sakte hain).' : (ok ? (partialAny ? '⚠ Kuch pages baaki hain – card me "▶ Baaki pages" dabayein.' : '✅ Ho gaya! Text neeche hai – edit karein ya Copy button dabayein.') : '⚠ Koi file process nahi ho payi.');
      const first = entries[0] && entries[0].card; if (first && !cancelled) first.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function run(files) {
      files = [...files]; if (!files.length) return;
      if (busy) return toast('Pehle wali file process ho rahi hai…');
      const entries = files.map(f => { const card = document.createElement('div'); card.className = 'card tx-card'; card.dataset.name = f.name; outBox.appendChild(card); return { f, card }; });
      runBatch(entries);
    }

    $f('#tx-cancel').onclick = () => cancelNow();
    $f('#tx-file').addEventListener('change', e => { run(e.target.files); e.target.value = ''; });
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.style.background = '#e0ecff'; }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.style.background = '#f8faff'; }));
    drop.addEventListener('drop', e => run(e.dataTransfer.files));

    const onPaste = e => {
      const imgs = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
      if (imgs.length) { e.preventDefault(); run(imgs.map((f, i) => new File([f], 'pasted-image-' + (i + 1) + '.png', { type: f.type }))); }
    };
    document.addEventListener('paste', onPaste);
    CLEANUP = () => {
      document.removeEventListener('paste', onPaste); stopSpeech(); cancelNow();
      if (worker) { const w = worker; worker = null; Promise.resolve(w.terminate()).catch(() => { }); }
    };
  });
})();
