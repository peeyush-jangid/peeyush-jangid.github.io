/* "Download PDF" for Excel – Formulas & Questions. Exports the tab that is open (formulas table or Q&A).
   It copies what is on screen, so when the page is in Hindi the PDF is in Hindi too.
   Load AFTER pj-tools-extra.js and BEFORE pj-tools-app.js. */
(function () {
  var xt = TOOLS.find(function (t) { return t.id === 'excel-formulas'; });
  if (!xt) return;
  var inner = xt.render, LIB = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
  var CSS = '<style>.pdfdoc .card{border:0!important;box-shadow:none!important;padding:0!important;margin:0 0 12px!important;background:none!important}' +
    '.pdfdoc table{width:100%;border-collapse:collapse;font-size:11px}.pdfdoc th,.pdfdoc td{padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top;overflow-wrap:anywhere}' +
    '.pdfdoc th{background:#f1f5f9}.pdfdoc tr{page-break-inside:avoid}.pdfdoc code{background:#eef2ff;padding:1px 5px;border-radius:4px;font-size:10.5px}' +
    '.pdfdoc h3{font-size:14px;margin:14px 0 8px;color:#1d4ed8}.pdfdoc details{border:1px solid #e2e8f0;border-radius:8px;padding:2px 12px;margin:0 0 8px;page-break-inside:avoid}' +
    '.pdfdoc summary{list-style:none;font-weight:600;padding:8px 0}.pdfdoc summary::-webkit-details-marker{display:none}.pdfdoc p{margin:0 0 8px}</style>';

  function loadLib() {
    return window.html2pdf ? Promise.resolve() : new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = function () { no(new Error('lib')); }; document.head.appendChild(s);
    });
  }
  function build(main, kind) {
    var hi = window.PJ_LANG === 'hi';
    var title = kind === 'f' ? (hi ? 'Excel फ़ॉर्मूले और शॉर्टकट' : 'Excel Formulas & Shortcuts') : (hi ? 'Excel प्रश्न और उत्तर' : 'Excel Questions & Answers');
    var root = main.querySelector(kind === 'f' ? '#xl-f' : '#xl-q').cloneNode(true);
    root.removeAttribute('id'); root.removeAttribute('hidden');
    root.querySelectorAll('[hidden]').forEach(function (e) { e.removeAttribute('hidden'); });
    root.querySelectorAll('input').forEach(function (i) { var c = i.closest('.card'); if (c && !c.querySelector('table')) c.remove(); else i.remove(); });
    root.querySelectorAll('button').forEach(function (b) { b.remove(); });
    root.querySelectorAll('tr').forEach(function (r) { if (r.lastElementChild && !r.lastElementChild.textContent.trim()) r.lastElementChild.remove(); });
    root.querySelectorAll('details').forEach(function (d) { d.setAttribute('open', ''); });
    var doc = document.createElement('div');
    doc.className = 'pdfdoc';
    doc.style.cssText = 'width:760px;padding:8px 10px;background:#fff;color:#111;font:12px/1.55 Poppins,"Nirmala UI","Noto Sans Devanagari",system-ui,sans-serif';
    doc.innerHTML = CSS + '<div style="border-bottom:3px solid #2563eb;padding-bottom:10px;margin-bottom:14px"><div style="font-size:20px;font-weight:700;color:#1d4ed8">' + title + '</div><div style="color:#64748b;font-size:11px">Peeyush Tools Hub · peeyush-jangid.pages.dev · ' + new Date().toLocaleDateString('en-IN') + '</div></div>';
    doc.appendChild(root);
    return { doc: doc, title: title, file: (kind === 'f' ? 'Excel-Formulas' : 'Excel-Questions-Answers') + (hi ? '-Hindi' : '') + '.pdf' };
  }
  function printFallback(o) {
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    var d = f.contentWindow.document; d.open();
    d.write('<!doctype html><meta charset="utf-8"><title>' + o.file.replace('.pdf', '') + '</title><style>@page{margin:12mm}body{margin:0}</style>' + o.doc.outerHTML.replace('width:760px', 'width:auto')); d.close();
    setTimeout(function () { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function () { f.remove(); }, 3000); }, 400);
  }

  xt.render = function (el) {
    el.innerHTML = '<div class="noprint" style="display:flex;justify-content:flex-end;margin-bottom:12px"><button class="btn" id="xl-pdf" type="button">⬇ Download PDF</button></div><div id="xl-main"></div>';
    var main = el.querySelector('#xl-main'), btn = el.querySelector('#xl-pdf');
    inner(main);
    btn.addEventListener('click', function () {
      var tab = main.querySelector('.tab.on'), o = build(main, tab && tab.dataset.t === 'q' ? 'q' : 'f'), label = btn.textContent;
      btn.disabled = true; btn.textContent = '⏳ Preparing PDF…';
      loadLib().then(function () {
        return html2pdf().set({
          margin: [10, 8, 12, 8], filename: o.file, image: { type: 'jpeg', quality: .95 },
          html2canvas: { scale: 1.5, useCORS: true, backgroundColor: '#ffffff', windowWidth: 800 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', 'details', 'h3'] }
        }).from(o.doc).save();
      }).then(function () { toast('PDF downloaded ✓'); })
        .catch(function () { toast('Opening print dialog – choose "Save as PDF"'); printFallback(o); })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    });
  };
})();


/* ===== Unlock PDF (remove password / restrictions) =====
   Works fully in the browser. Opens the PDF with the password the user types,
   then re-saves every page as an unprotected PDF. Pages become images, so text is not selectable.
   Load AFTER pj-tools-extra.js and BEFORE pj-tools-app.js (same place as the code above). */
(function () {
  if (typeof TOOLS === 'undefined' || TOOLS.some(function (t) { return t.id === 'unlock-pdf'; })) return;
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

  function loadScript(src, ready) {
    if (ready()) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { no(new Error('Could not load ' + src)); }; document.head.appendChild(s);
    });
  }
  function say(msg) { if (typeof toast === 'function') toast(msg); }

  /* Build the tool entry by copying an existing tool, so it has the same fields the hub expects */
  var tpl = TOOLS.find(function (t) { return t.id === 'excel-formulas'; }) || TOOLS[0] || {};
  var tool = {};
  Object.keys(tpl).forEach(function (k) { tool[k] = tpl[k]; });
  tool.id = 'unlock-pdf';
  Object.keys(tool).forEach(function (k) {
    if (typeof tool[k] !== 'string' || k === 'id') return;
    if (/^(name|title|n|label)$/i.test(k)) tool[k] = 'Unlock PDF';
    else if (/^(desc|description|d|sub|subtitle)$/i.test(k)) tool[k] = 'Remove password or restrictions from a PDF (you must know the password).';
    else if (/^(icon|ico|i|emoji)$/i.test(k)) tool[k] = '🔓';
    else if (/^(kw|keywords|tags|search)$/i.test(k)) tool[k] = 'unlock pdf password remove decrypt protect';
  });
  if (!tool.name && !tool.title) tool.name = 'Unlock PDF';
  if (!tool.desc && !tool.description) tool.desc = 'Remove password or restrictions from a PDF (you must know the password).';
  if (!tool.icon && !tool.ico) tool.icon = '🔓';
  tool.popular = false; tool.trending = false; tool.isNew = true;

  tool.render = function (el) {
    el.innerHTML =
      '<div class="card" style="padding:18px">' +
      '<p style="margin:0 0 12px">Select a password-protected PDF, type its password and download an unlocked copy. ' +
      'Works only if you know the password. Everything happens in your browser; the file is never uploaded.</p>' +
      '<input type="file" id="up-file" accept="application/pdf,.pdf" style="display:block;margin:0 0 10px;max-width:100%">' +
      '<input type="password" id="up-pw" placeholder="PDF password (leave empty if only editing/printing is restricted)" ' +
      'style="display:block;width:100%;max-width:420px;padding:10px;margin:0 0 12px;border-radius:8px;border:1px solid #94a3b8;box-sizing:border-box">' +
      '<button class="btn" id="up-go" type="button">🔓 Unlock &amp; Download</button>' +
      '<p id="up-msg" style="margin:12px 0 0;font-size:13px"></p>' +
      '<p style="margin:10px 0 0;font-size:12px;opacity:.75">Note: the unlocked PDF is rebuilt from page images, so text may not be selectable and the file can be larger.</p>' +
      '</div>';
    var fileEl = el.querySelector('#up-file'), pwEl = el.querySelector('#up-pw'),
        go = el.querySelector('#up-go'), msg = el.querySelector('#up-msg');
    function status(t) { msg.textContent = t; }

    go.addEventListener('click', function () {
      var f = fileEl.files && fileEl.files[0];
      if (!f) { status('Please choose a PDF file first.'); return; }
      var label = go.textContent; go.disabled = true; go.textContent = '⏳ Working…'; status('Loading…');
      var pdfDoc, out;
      loadScript(PDFJS, function () { return window.pdfjsLib; })
        .then(function () { return loadScript(JSPDF, function () { return window.jspdf && window.jspdf.jsPDF; }); })
        .then(function () {
          pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER;
          return f.arrayBuffer();
        })
        .then(function (buf) {
          return pdfjsLib.getDocument({ data: new Uint8Array(buf), password: pwEl.value || undefined }).promise;
        })
        .then(function (pdf) {
          pdfDoc = pdf;
          var chain = Promise.resolve();
          var jsPDF = window.jspdf.jsPDF;
          for (var n = 1; n <= pdf.numPages; n++) (function (i) {
            chain = chain.then(function () {
              status('Processing page ' + i + ' of ' + pdf.numPages + '…');
              return pdf.getPage(i).then(function (page) {
                var vp = page.getViewport({ scale: 2 }), c = document.createElement('canvas');
                c.width = vp.width; c.height = vp.height;
                return page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () {
                  var w = vp.width / 2, h = vp.height / 2, o = w > h ? 'l' : 'p';
                  if (!out) out = new jsPDF({ unit: 'pt', format: [w, h], orientation: o });
                  else out.addPage([w, h], o);
                  out.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h);
                  c.width = c.height = 0;
                });
              });
            });
          })(n);
          return chain;
        })
        .then(function () {
          out.save(f.name.replace(/\.pdf$/i, '') + '-unlocked.pdf');
          status('Done ✓ Unlocked PDF downloaded (' + pdfDoc.numPages + ' pages).'); say('Unlocked PDF downloaded ✓');
        })
        .catch(function (e) {
          if (e && e.name === 'PasswordException') status(e.code === 2 ? 'Wrong password. Please try again.' : 'This PDF needs a password. Please type it above.');
          else status('Could not open this PDF. It may be corrupted or use an unsupported protection.');
        })
        .then(function () { go.disabled = false; go.textContent = label; });
    });
  };
  TOOLS.push(tool);
})();
