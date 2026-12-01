/* ===== PJ Certification Test – Excel, MS Word, PowerPoint =====
   - 60 sawaal (Medium 20 + Advanced 20 + Pro 20), 60 minute ka timer, exam-style screen (pj-exam-mode.js)
   - 70% ya usse zyada aane par naam + marks wala certificate (PNG / PDF download) + QR "Verify Certificate"
   - "Verify Certificate" tool: QR scan karo ya code paste karo
   Load order (pj-tools.html): pj-pro-core.js → pj-exam-mode.js → pj-cert-excel-data.js → pj-cert-test.js → pj-tools-app.js */
(function () {
  'use strict';
  if (typeof TOOLS === 'undefined') return;
  var PJ = window.PJ = window.PJ || {};

  var PASS = 70, TOTAL_Q = 60, MINUTES = 60, PER_LEVEL = 20;
  var LEVELS = [['medium', 'A', 'Medium'], ['advanced', 'B', 'Advanced'], ['pro', 'C', 'Pro']];
  var SALT = 'pj-cert-v1';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ---------- small helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function g(el, s) { return el.querySelector(s); }
  function say(m) { try { if (typeof toast === 'function') toast(m); } catch (e) { } }
  var LS = PJ.LS || {
    get: function (k, d) { try { var v = localStorage.getItem('pjp_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('pjp_' + k, JSON.stringify(v)); } catch (e) { } }
  };
  function shuffle(a) {
    if (PJ.shuffle) return PJ.shuffle(a);
    a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a;
  }
  function cleanName(s) { return String(s || '').replace(/[~\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); }
  function fmtDate(d) { return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); }
  function ymd(d) { return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
  function h36(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36).toUpperCase(); }
  function checksum(id, name, ok, n) { return (h36(SALT + '|' + id + '|' + name + '|' + ok + '|' + n) + h36(SALT + '#' + name + '|' + id)).slice(0, 8); }
  function gradeOf(pct) { return pct >= 90 ? 'Excellence' : pct >= 80 ? 'Distinction' : 'Merit'; }

  /* =====================================================================
     QR code encoder (byte mode, versions 1-10, ECC L/M)
     ===================================================================== */
  var EXP = [], LOG = [];
  (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  function gmul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
  function rsGen(deg) {
    var p = [1];
    for (var i = 0; i < deg; i++) {
      var np = new Array(p.length + 1).fill(0);
      for (var j = 0; j < p.length; j++) { np[j] ^= p[j]; np[j + 1] ^= gmul(p[j], EXP[i]); }
      p = np;
    }
    return p;
  }
  function rsRem(data, gen) {
    var deg = gen.length - 1, res = new Array(deg).fill(0);
    for (var k = 0; k < data.length; k++) {
      var f = data[k] ^ res.shift(); res.push(0);
      if (f) for (var i = 0; i < deg; i++) res[i] ^= gmul(gen[i + 1], f);
    }
    return res;
  }
  var Q_TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  var Q_ECC = { L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18], M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26] };
  var Q_BLK = { L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4], M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5] };
  var Q_ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  function utf8(s) { return Array.prototype.slice.call(new TextEncoder().encode(s)); }

  function qrMatrix(text, ecl) {
    ecl = ecl || 'M';
    var bytes = utf8(text), ver, nb, ec, dataCap;
    for (ver = 1; ver <= 10; ver++) {
      nb = Q_BLK[ecl][ver - 1]; ec = Q_ECC[ecl][ver - 1]; dataCap = Q_TOTAL[ver - 1] - ec * nb;
      if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= dataCap * 8) break;
    }
    if (ver > 10) return null;
    /* data bits */
    var bits = [];
    function put(v, len) { for (var i = len - 1; i >= 0; i--) bits.push((v >>> i) & 1); }
    put(4, 4); put(bytes.length, ver < 10 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    put(0, Math.min(4, dataCap * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) { var v = 0; for (var j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; data.push(v); }
    for (var pad = 0xEC; data.length < dataCap; pad ^= 0xEC ^ 0x11) data.push(pad);
    /* blocks + error correction */
    var shortLen = Math.floor(dataCap / nb), nLong = dataCap % nb, gen = rsGen(ec), blocks = [], ecs = [], pos = 0;
    for (var b = 0; b < nb; b++) {
      var len = shortLen + (b >= nb - nLong ? 1 : 0), blk = data.slice(pos, pos + len); pos += len;
      blocks.push(blk); ecs.push(rsRem(blk, gen));
    }
    var out = [], maxLen = shortLen + (nLong ? 1 : 0);
    for (i = 0; i < maxLen; i++) blocks.forEach(function (blk) { if (i < blk.length) out.push(blk[i]); });
    for (i = 0; i < ec; i++) ecs.forEach(function (e) { out.push(e[i]); });
    /* matrix */
    var size = 17 + 4 * ver, M = [], F = [];
    for (var y = 0; y < size; y++) { M.push(new Array(size).fill(false)); F.push(new Array(size).fill(false)); }
    function setF(x, y, dark) { if (x < 0 || y < 0 || x >= size || y >= size) return; M[y][x] = !!dark; F[y][x] = true; }
    function finder(cx, cy) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d = Math.max(Math.abs(dx), Math.abs(dy)); setF(cx + dx, cy + dy, d !== 2 && d !== 4); } }
    for (i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var ap = Q_ALIGN[ver - 1], last = ap.length - 1;
    for (i = 0; i < ap.length; i++) for (j = 0; j < ap.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setF(ap[i] + dx, ap[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    function bit(x, i) { return ((x >>> i) & 1) !== 0; }
    function formatBits(mask) {
      var d = ((ecl === 'L' ? 1 : 0) << 3) | mask, r = d;
      for (var i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var b = ((d << 10) | r) ^ 0x5412;
      for (i = 0; i <= 5; i++) setF(8, i, bit(b, i));
      setF(8, 7, bit(b, 6)); setF(8, 8, bit(b, 7)); setF(7, 8, bit(b, 8));
      for (i = 9; i < 15; i++) setF(14 - i, 8, bit(b, i));
      for (i = 0; i < 8; i++) setF(size - 1 - i, 8, bit(b, i));
      for (i = 8; i < 15; i++) setF(8, size - 15 + i, bit(b, i));
      setF(8, size - 8, true);
    }
    formatBits(0);
    if (ver >= 7) {
      var r = ver; for (i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      var vb = (ver << 12) | r;
      for (i = 0; i < 18; i++) { var c = bit(vb, i), a = size - 11 + i % 3, bb = Math.floor(i / 3); setF(a, bb, c); setF(bb, a, c); }
    }
    /* codewords */
    var k = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) {
        var x = right - j, up = ((right + 1) & 2) === 0, yy = up ? size - 1 - vert : vert;
        if (!F[yy][x] && k < out.length * 8) { M[yy][x] = bit(out[k >>> 3], 7 - (k & 7)); k++; }
      }
    }
    function mask(m) {
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
        if (F[y][x]) continue; var inv;
        switch (m) {
          case 0: inv = (x + y) % 2 === 0; break;
          case 1: inv = y % 2 === 0; break;
          case 2: inv = x % 3 === 0; break;
          case 3: inv = (x + y) % 3 === 0; break;
          case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
          case 5: inv = x * y % 2 + x * y % 3 === 0; break;
          case 6: inv = (x * y % 2 + x * y % 3) % 2 === 0; break;
          default: inv = ((x + y) % 2 + x * y % 3) % 2 === 0;
        }
        if (inv) M[y][x] = !M[y][x];
      }
    }
    function penalty() {
      var s = 0, y, x, run, i, dark = 0;
      for (y = 0; y < size; y++) {
        run = 1; for (x = 1; x < size; x++) { if (M[y][x] === M[y][x - 1]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; }
      }
      for (x = 0; x < size; x++) {
        run = 1; for (y = 1; y < size; y++) { if (M[y][x] === M[y - 1][x]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; }
      }
      for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) { var c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) s += 3; }
      var pa = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pb = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      function match(get, p) { for (var i = 0; i < 11; i++) if ((get(i) ? 1 : 0) !== p[i]) return false; return true; }
      for (y = 0; y < size; y++) for (x = 0; x <= size - 11; x++) {
        if (match(function (i) { return M[y][x + i]; }, pa)) s += 40;
        if (match(function (i) { return M[y][x + i]; }, pb)) s += 40;
      }
      for (x = 0; x < size; x++) for (y = 0; y <= size - 11; y++) {
        if (match(function (i) { return M[y + i][x]; }, pa)) s += 40;
        if (match(function (i) { return M[y + i][x]; }, pb)) s += 40;
      }
      for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (M[y][x]) dark++;
      s += (Math.ceil(Math.abs(dark * 20 - size * size * 10) / (size * size)) - 1) * 10;
      return s;
    }
    var best = 0, bestP = Infinity;
    for (var m = 0; m < 8; m++) {
      mask(m); formatBits(m);
      var p = penalty(); if (p < bestP) { bestP = p; best = m; }
      mask(m);
    }
    mask(best); formatBits(best);
    return M;
  }
  PJ.qrMatrix = qrMatrix;

  /* =====================================================================
     Certificate (canvas) – 1536 x 1024 design units
     ===================================================================== */
  var FONT_URL = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Great+Vibes&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500;1,600&display=swap';
  var F_TITLE = '"Cinzel","Playfair Display","Times New Roman",serif';
  var F_BODY = '"Playfair Display","Georgia","Times New Roman",serif';
  var F_SCRIPT = '"Great Vibes","Segoe Script","Brush Script MT","Lucida Handwriting",cursive';
  var F_SANS = '"Poppins","Segoe UI",Arial,sans-serif';
  var fontsReady = null;
  function loadFonts() {
    if (fontsReady) return fontsReady;
    try {
      if (!document.getElementById('pjCertFonts')) {
        var l = document.createElement('link'); l.id = 'pjCertFonts'; l.rel = 'stylesheet'; l.href = FONT_URL; document.head.appendChild(l);
      }
    } catch (e) { }
    var loads = [];
    try {
      ['800 60px "Cinzel"', '700 40px "Cinzel"', '600 40px "Playfair Display"', 'italic 500 30px "Playfair Display"', '700 40px "Playfair Display"', '80px "Great Vibes"', '700 30px "Poppins"', '800 100px "Poppins"']
        .forEach(function (f) { loads.push(document.fonts.load(f, 'AaBb Peeyush 0123').catch(function () { })); });
    } catch (e) { }
    fontsReady = Promise.race([Promise.all(loads), new Promise(function (r) { setTimeout(r, 3500); })]);
    return fontsReady;
  }
  PJ.certFonts = loadFonts;

  function drawCert(ctx, d, S) {
    var W = 1536, H = 1024;
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';

    function gold(x0, y0, x1, y1) { var gr = ctx.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#f8e58f'); gr.addColorStop(.35, '#d9a521'); gr.addColorStop(.62, '#f4d86e'); gr.addColorStop(1, '#a8740e'); return gr; }
    function navy(x0, y0, x1, y1) { var gr = ctx.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#12358f'); gr.addColorStop(.55, '#0a1f63'); gr.addColorStop(1, '#06103a'); return gr; }
    var NAVY = '#0b1c5a', DARK = '#0a1445';
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function fitFont(txt, weightStyle, family, maxW, size, min) { do { ctx.font = weightStyle + ' ' + size + 'px ' + family; if (ctx.measureText(txt).width <= maxW || size <= min) break; size -= 2; } while (true); return size; }
    function spaced(txt, cx, y, sp) {
      var ws = [], w = 0, i; for (i = 0; i < txt.length; i++) { ws.push(ctx.measureText(txt[i]).width); w += ws[i] + sp; } w -= sp;
      var x = cx - w / 2; ctx.textAlign = 'left'; for (i = 0; i < txt.length; i++) { ctx.fillText(txt[i], x, y); x += ws[i] + sp; } ctx.textAlign = 'center';
    }
    function diamond(x, y, s, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill(); }
    function goldLine(x0, x1, y, w) { ctx.fillStyle = gold(x0, y, x1, y); ctx.fillRect(Math.min(x0, x1), y - w / 2, Math.abs(x1 - x0), w); }
    function leaf(x, y, ang, len, wid, fill) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(len / 2, 0, len / 2, wid / 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    function laurel(cx, cy, rx, ry, a0, a1, n, size, fill) {
      for (var i = 0; i < n; i++) {
        var t = n === 1 ? 0 : i / (n - 1), a = a0 + (a1 - a0) * t, px = cx + rx * Math.cos(a), py = cy + ry * Math.sin(a);
        var dir = a1 > a0 ? 1 : -1, tx = -rx * Math.sin(a) * dir, ty = ry * Math.cos(a) * dir, ta = Math.atan2(ty, tx);
        leaf(px, py, ta - 0.65, size, size * .42, fill); leaf(px, py, ta + 0.65, size, size * .42, fill);
      }
      ctx.strokeStyle = fill; ctx.lineWidth = 2.5; ctx.beginPath();
      for (i = 0; i <= 24; i++) { var aa = a0 + (a1 - a0) * i / 24, x = cx + rx * Math.cos(aa), y = cy + ry * Math.sin(aa); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
    function rosette(cx, cy, r, bumps, amp) {
      ctx.beginPath();
      for (var i = 0; i <= bumps * 10; i++) { var a = i / (bumps * 10) * Math.PI * 2, rad = r + amp * (0.5 + 0.5 * Math.cos(a * bumps)); var x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.closePath();
    }
    function star(cx, cy, r, fill) {
      ctx.fillStyle = fill; ctx.beginPath();
      for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * .42 : r; var x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.closePath(); ctx.fill();
    }
    function ribbonTail(pts, fill) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = gold(pts[0][0], pts[0][1], pts[2][0], pts[2][1]); ctx.stroke();
    }

    /* ----- paper ----- */
    ctx.fillStyle = '#fcfbf7'; ctx.fillRect(0, 0, W, H);
    var vg = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 900); vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(210,200,175,.22)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    /* thin gold frame */
    ctx.strokeStyle = gold(0, 0, W, H); ctx.lineWidth = 2.5; ctx.strokeRect(26, 26, W - 52, H - 52);
    ctx.lineWidth = 1; ctx.strokeRect(34, 34, W - 68, H - 68);

    /* ----- navy corners ----- */
    /* top-left */
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(560, 0); ctx.bezierCurveTo(430, 48, 340, 125, 272, 238); ctx.bezierCurveTo(200, 352, 112, 432, 0, 482); ctx.closePath();
    ctx.fillStyle = navy(0, 0, 500, 400); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(430, 0); ctx.bezierCurveTo(330, 55, 255, 135, 195, 235); ctx.bezierCurveTo(130, 335, 60, 385, 0, 408); ctx.closePath();
    ctx.fillStyle = 'rgba(70,120,230,.30)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(300, 0); ctx.bezierCurveTo(230, 40, 170, 90, 120, 160); ctx.bezierCurveTo(80, 220, 40, 250, 0, 262); ctx.lineTo(0, 0); ctx.closePath();
    ctx.fillStyle = 'rgba(5,15,60,.55)'; ctx.fill();
    function curveTL(off) { ctx.beginPath(); ctx.moveTo(560 + off, 0); ctx.bezierCurveTo(430 + off, 48 + off, 340 + off, 125 + off, 272 + off, 238 + off * .6); ctx.bezierCurveTo(200 + off, 352 + off * .4, 112, 432 + off, 0, 482 + off); }
    curveTL(0); ctx.lineWidth = 11; ctx.strokeStyle = gold(0, 0, 560, 480); ctx.stroke();
    curveTL(22); ctx.lineWidth = 3; ctx.stroke();
    curveTL(-24); ctx.lineWidth = 2.5; ctx.stroke();
    /* bottom-left */
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, 912); ctx.bezierCurveTo(90, 940, 230, 950, 420, 952); ctx.bezierCurveTo(560, 954, 700, 990, 840, H); ctx.closePath();
    ctx.fillStyle = navy(0, 800, 800, H); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 912); ctx.bezierCurveTo(90, 940, 230, 950, 420, 952); ctx.bezierCurveTo(560, 954, 700, 990, 840, H);
    ctx.lineWidth = 9; ctx.strokeStyle = gold(0, 800, 840, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 888); ctx.bezierCurveTo(96, 916, 236, 926, 420, 928); ctx.bezierCurveTo(580, 930, 730, 972, 862, H);
    ctx.lineWidth = 2.5; ctx.stroke();
    /* bottom-right */
    ctx.beginPath(); ctx.moveTo(W, H); ctx.lineTo(W, 560); ctx.bezierCurveTo(1500, 760, 1400, 905, 1205, 968); ctx.bezierCurveTo(1100, 1000, 1030, 1012, 950, H); ctx.closePath();
    ctx.fillStyle = navy(W, 560, 950, H); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W, 560); ctx.bezierCurveTo(1500, 760, 1400, 905, 1205, 968); ctx.bezierCurveTo(1100, 1000, 1030, 1012, 950, H);
    ctx.lineWidth = 9; ctx.strokeStyle = gold(W, 560, 950, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W, 520); ctx.bezierCurveTo(1520, 760, 1420, 930, 1220, 995); ctx.bezierCurveTo(1130, 1022, 1060, 1024, 1000, H);
    ctx.lineWidth = 2.5; ctx.stroke();
    /* top-right corner mark */
    ctx.strokeStyle = gold(1400, 0, W, 100); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(1470, 24); ctx.lineTo(1500, 24); ctx.quadraticCurveTo(1512, 24, 1512, 36); ctx.lineTo(1512, 66); ctx.stroke();

    /* ----- seal (top-left) ----- */
    var sx = 203, sy = 215;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
    ribbonTail([[150, 322], [222, 346], [268, 462], [208, 430], [160, 470]], navy(150, 322, 268, 462));
    ribbonTail([[236, 330], [300, 304], [336, 410], [284, 440], [262, 380]], navy(236, 330, 336, 440));
    rosette(sx, sy, 128, 28, 9); ctx.fillStyle = gold(sx - 140, sy - 140, sx + 140, sy + 140); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(sx, sy, 118, 0, Math.PI * 2); ctx.fillStyle = gold(sx - 118, sy - 118, sx + 118, sy + 118); ctx.fill();
    ctx.beginPath(); ctx.arc(sx, sy, 107, 0, Math.PI * 2); ctx.fillStyle = '#0a1020'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx, sy, 101, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = gold(sx - 100, sy, sx + 100, sy); ctx.stroke();
    laurel(sx, sy + 8, 84, 86, 2.25, 4.1, 8, 22, gold(sx - 90, sy, sx + 90, sy));
    laurel(sx, sy + 8, 84, 86, 0.9, -0.95, 8, 22, gold(sx - 90, sy, sx + 90, sy));
    /* crown */
    ctx.fillStyle = gold(sx - 34, 130, sx + 34, 170); ctx.beginPath();
    ctx.moveTo(sx - 32, 172); ctx.lineTo(sx - 38, 140); ctx.lineTo(sx - 18, 156); ctx.lineTo(sx, 132); ctx.lineTo(sx + 18, 156); ctx.lineTo(sx + 38, 140); ctx.lineTo(sx + 32, 172); ctx.closePath(); ctx.fill();
    ctx.fillRect(sx - 32, 174, 64, 7);
    [[-38, 138], [0, 129], [38, 138]].forEach(function (p) { ctx.beginPath(); ctx.arc(sx + p[0], p[1], 4, 0, 7); ctx.fill(); });
    ctx.fillStyle = gold(sx - 60, 200, sx + 60, 260); ctx.font = '700 27px ' + F_BODY; ctx.fillText('Skills', sx, 209); ctx.fillText('Certified', sx, 239);
    star(sx, 283, 14, gold(sx - 14, 270, sx + 14, 296));

    /* ----- logo + tagline ----- */
    ctx.save(); ctx.translate(536, 108); ctx.transform(1, 0, -0.22, 1, 0, 0);
    ctx.font = '800 150px ' + F_SANS; ctx.textAlign = 'center'; ctx.fillStyle = '#f2b134'; ctx.fillText('P', 12, 8);
    var lg = ctx.createLinearGradient(-40, -60, 40, 70); lg.addColorStop(0, '#31b6ff'); lg.addColorStop(1, '#2037c9'); ctx.fillStyle = lg; ctx.fillText('P', 0, 0);
    ctx.restore(); ctx.textAlign = 'center';
    ctx.textAlign = 'left'; ctx.fillStyle = NAVY; ctx.font = '700 52px ' + F_SANS; ctx.fillText('Peeyush Website', 666, 82);
    ctx.font = '500 26px ' + F_SANS; ctx.fillStyle = '#1b2a66'; ctx.textAlign = 'center';
    var tw = ctx.measureText('Learn  •  Practice  •  Grow').width; goldLine(880 - tw / 2 - 74, 880 - tw / 2 - 16, 133, 2); ctx.fillText('Learn  •  Practice  •  Grow', 880, 133); goldLine(880 + tw / 2 + 16, 880 + tw / 2 + 74, 133, 2);
    ctx.save(); ctx.translate(1355, 100); ctx.rotate(-0.09); ctx.fillStyle = '#10205f'; ctx.font = 'italic 500 33px ' + F_BODY;
    ctx.fillText('Skills Today...', 0, -14); ctx.fillText('Success Tomorrow...', 0, 24); ctx.restore();
    ctx.strokeStyle = gold(1250, 160, 1470, 130); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(1252, 172); ctx.quadraticCurveTo(1380, 150, 1478, 128); ctx.stroke();

    /* ----- title ----- */
    ctx.fillStyle = DARK;
    var ts = fitFont('CERTIFICATE', '800', F_TITLE, 740, 124, 60); ctx.font = '800 ' + ts + 'px ' + F_TITLE; ctx.fillText('CERTIFICATE', 770, 224);
    ctx.font = '700 50px ' + F_TITLE; spaced('OF ACHIEVEMENT', 770, 295, 3);
    goldLine(330, 490, 295, 3); diamond(497, 295, 6, '#c8941a'); goldLine(1050, 1232, 295, 3); diamond(1043, 295, 6, '#c8941a');
    /* ribbon banner */
    ctx.beginPath(); ctx.moveTo(508, 332); ctx.lineTo(1040, 332); ctx.lineTo(1018, 358); ctx.lineTo(1046, 384); ctx.lineTo(508, 384); ctx.lineTo(534, 358); ctx.closePath();
    ctx.fillStyle = gold(508, 332, 1046, 384); ctx.fill();
    ctx.fillStyle = 'rgba(120,80,0,.25)'; ctx.beginPath(); ctx.moveTo(508, 384); ctx.lineTo(536, 384); ctx.lineTo(536, 394); ctx.closePath(); ctx.fill();
    ctx.fillStyle = DARK; ctx.font = '700 35px ' + F_BODY; ctx.fillText('This is to certify that', 777, 358);

    /* ----- name ----- */
    var nm = d.name, ns = fitFont(nm, '', F_SCRIPT, 820, 112, 50);
    ctx.font = ns + 'px ' + F_SCRIPT; ctx.fillStyle = '#10205f'; ctx.fillText(nm, 770, 438);
    goldLine(300, 748, 486, 2); diamond(768, 486, 8, '#c8941a'); goldLine(788, 1238, 486, 2);
    ctx.fillStyle = DARK; ctx.font = '600 31px ' + F_BODY; ctx.fillText('has successfully completed the', 770, 520);

    /* ----- course badge ----- */
    ctx.save(); ctx.beginPath(); ctx.moveTo(470, 545); ctx.lineTo(1070, 545); ctx.quadraticCurveTo(1108, 548, 1106, 585); ctx.quadraticCurveTo(1108, 622, 1070, 625); ctx.lineTo(470, 625); ctx.quadraticCurveTo(432, 622, 434, 585); ctx.quadraticCurveTo(432, 548, 470, 545); ctx.closePath();
    ctx.fillStyle = navy(434, 545, 1106, 625); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = gold(434, 545, 1106, 625); ctx.stroke(); ctx.restore();
    /* subject badge */
    ctx.fillStyle = d.color || '#107c41'; rr(514, 558, 52, 52, 9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 30px ' + F_SANS; ctx.fillText(d.letter || 'X', 540, 585);
    ctx.fillStyle = gold(0, 560, 0, 612); ctx.fillRect(611, 563, 2.5, 44);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; var cs = fitFont(d.course, '600', F_SANS, 420, 41, 24); ctx.font = '600 ' + cs + 'px ' + F_SANS; ctx.fillText(d.course, 646, 586); ctx.textAlign = 'center';

    /* ----- score row ----- */
    var y6 = 664, t1 = 'with a score of', t2 = 'and achieved the grade';
    ctx.font = '600 31px ' + F_BODY; var w1 = ctx.measureText(t1).width, w2 = ctx.measureText(t2).width;
    var pillTxt = d.pct + '%'; ctx.font = '700 46px ' + F_SANS; var wp = Math.max(172, ctx.measureText(pillTxt).width + 56);
    ctx.font = '700 46px ' + F_BODY; var wg = ctx.measureText(d.grade).width, lw = 40, gap = 14;
    var total = w1 + gap + wp + gap + w2 + gap + lw + wg + lw + 26;
    var cx0 = 768 - total / 2 + 8;
    ctx.fillStyle = DARK; ctx.font = '600 31px ' + F_BODY; ctx.textAlign = 'left'; ctx.fillText(t1, cx0, y6); cx0 += w1 + gap;
    rr(cx0, y6 - 28, wp, 56, 28); ctx.fillStyle = navy(cx0, y6 - 28, cx0, y6 + 28); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = gold(cx0, y6, cx0 + wp, y6); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '700 40px ' + F_SANS; ctx.fillText(pillTxt, cx0 + wp / 2, y6 + 1); cx0 += wp + gap;
    ctx.fillStyle = DARK; ctx.textAlign = 'left'; ctx.font = '600 31px ' + F_BODY; ctx.fillText(t2, cx0, y6); cx0 += w2 + gap + 12;
    var gcx = cx0 + lw + wg / 2;
    laurel(gcx, y6, wg / 2 + 46, 36, 2.62, 3.72, 6, 19, gold(cx0, y6 - 30, cx0 + 60, y6 + 30));
    laurel(gcx, y6, wg / 2 + 46, 36, 0.52, -0.58, 6, 19, gold(cx0, y6 - 30, cx0 + 60, y6 + 30));
    ctx.textAlign = 'center'; ctx.font = '700 46px ' + F_BODY; ctx.fillStyle = gold(gcx - wg / 2, y6 - 22, gcx + wg / 2, y6 + 22); ctx.fillText(d.grade, gcx, y6 + 2);
    /* marks line */
    ctx.fillStyle = '#10205f'; ctx.font = '600 27px ' + F_BODY; ctx.fillText('Marks Obtained: ' + d.ok + ' / ' + d.n + '   (Pass mark: ' + PASS + '%)', 770, 708);

    ctx.fillStyle = '#10205f'; ctx.font = 'italic 500 30px ' + F_BODY;
    ctx.fillText('In recognition of your outstanding performance and dedication', 770, 744);
    ctx.fillText('to enhance your computer skills.', 770, 776);

    /* ----- footer: date + id ----- */
    function iconBox(x, y) { ctx.strokeStyle = gold(x, y, x + 44, y + 44); ctx.lineWidth = 3; rr(x, y, 44, 44, 7); ctx.stroke(); }
    iconBox(66, 836); ctx.fillStyle = gold(66, 836, 110, 880); ctx.fillRect(66, 848, 44, 4);
    for (var cy2 = 0; cy2 < 2; cy2++) for (var cx2 = 0; cx2 < 3; cx2++) ctx.fillRect(74 + cx2 * 12, 858 + cy2 * 10, 7, 6);
    ctx.fillStyle = '#0a1445'; ctx.textAlign = 'left'; ctx.font = '700 22px ' + F_SANS; ctx.fillText('Issue Date:', 125, 833); ctx.font = '500 22px ' + F_SANS; ctx.fillText(d.date, 125, 862);
    ctx.fillStyle = gold(0, 806, 0, 876); ctx.fillRect(288, 806, 2.5, 70);
    iconBox(322, 816); ctx.fillStyle = gold(322, 816, 366, 860); ctx.beginPath(); ctx.arc(344, 830, 6, 0, 7); ctx.fill(); ctx.fillRect(332, 840, 24, 6);
    ctx.fillStyle = '#0a1445'; ctx.font = '700 22px ' + F_SANS; ctx.fillText('Certificate ID:', 377, 824); ctx.font = '500 21px ' + F_SANS; ctx.fillText(d.id, 377, 855);
    ctx.textAlign = 'center';

    /* ----- bottom seal ----- */
    var bx = 770, by = 872;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ribbonTail([[722, 918], [764, 928], [742, 1004], [716, 990], [690, 1000]], navy(690, 918, 764, 1004));
    ribbonTail([[776, 928], [818, 918], [850, 1000], [824, 990], [800, 1004]], navy(776, 918, 850, 1004));
    rosette(bx, by, 64, 26, 6); ctx.fillStyle = gold(bx - 70, by - 70, bx + 70, by + 70); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(bx, by, 56, 0, 7); ctx.fillStyle = gold(bx + 56, by - 56, bx - 56, by + 56); ctx.fill();
    ctx.beginPath(); ctx.arc(bx, by, 47, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#a8740e'; ctx.stroke();
    laurel(bx, by + 4, 36, 38, 2.3, 4.0, 7, 13, '#b98512'); laurel(bx, by + 4, 36, 38, 0.84, -0.86, 7, 13, '#b98512');
    star(bx, by, 24, '#b98512'); star(bx, by - 1, 20, gold(bx - 20, by - 20, bx + 20, by + 20));

    /* ----- signature ----- */
    ctx.save(); ctx.translate(1075, 836); ctx.rotate(-0.06); ctx.fillStyle = '#10205f'; ctx.font = '56px ' + F_SCRIPT; ctx.fillText('Peeyush Jangid', 0, 0); ctx.restore();
    ctx.fillStyle = '#10205f'; ctx.fillRect(925, 868, 296, 2);
    ctx.fillStyle = '#0a1445'; ctx.font = '700 25px ' + F_BODY; ctx.fillText('Peeyush Kumar Jangid', 1073, 895);
    ctx.font = '500 21px ' + F_SANS; ctx.fillText('Founder & Developer', 1073, 924); ctx.fillText('Peeyush Website', 1073, 949);

    /* ----- QR ----- */
    ctx.fillStyle = '#fff'; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 8; rr(1283, 727, 154, 180, 10); ctx.fill(); ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = '#222'; rr(1283, 727, 154, 180, 10); ctx.stroke();
    if (d.qr) {
      var N = d.qr.length, cell = Math.floor(132 * S / N) / S, qs = cell * N, qx = 1360 - qs / 2, qy = 738;
      ctx.fillStyle = '#fff'; ctx.fillRect(qx - 4 * cell, qy - 4 * cell, qs + 8 * cell, qs + 8 * cell); ctx.fillStyle = '#000';
      for (var yy = 0; yy < N; yy++) for (var xx = 0; xx < N; xx++) if (d.qr[yy][xx]) ctx.fillRect(qx + xx * cell, qy + yy * cell, cell + 0.02, cell + 0.02);
    }
    ctx.fillStyle = '#111'; ctx.font = '700 15px ' + F_SANS; ctx.fillText('Verify Certificate', 1360, 890);

    /* ----- website ----- */
    ctx.strokeStyle = '#e8eefc'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(84, 986, 15, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(84, 986, 7, 15, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(69, 986); ctx.lineTo(99, 986); ctx.moveTo(72, 977); ctx.lineTo(96, 977); ctx.moveTo(72, 995); ctx.lineTo(96, 995); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '500 24px ' + F_SANS; ctx.fillText(d.site, 114, 987); ctx.textAlign = 'center';
  }

  /* certificate data object -> canvas (Promise) */
  function verifyURL(rec) {
    var base = location.origin && location.origin !== 'null' ? location.origin + location.pathname : 'https://peeyush-jangid.github.io/pj-tools.html';
    var payload = [rec.id, rec.name, rec.ok, rec.n, checksum(rec.id, rec.name, rec.ok, rec.n)].join('~');
    return base + '?verify=' + encodeURIComponent(payload).replace(/%20/g, '+');
  }
  PJ.certVerifyURL = verifyURL;

  function makeCanvas(rec, S) {
    S = S || 2;
    return loadFonts().then(function () {
      var cv = document.createElement('canvas'); cv.width = 1536 * S; cv.height = 1024 * S;
      var pct = Math.round(rec.ok / rec.n * 1000) / 10;
      drawCert(cv.getContext('2d'), {
        name: rec.name, course: subjectOf(rec.id).course, letter: subjectOf(rec.id).letter, color: subjectOf(rec.id).color, pct: pct, grade: gradeOf(pct), ok: rec.ok, n: rec.n,
        id: rec.id, date: rec.date, qr: qrMatrix(verifyURL(rec), 'M'), site: 'https://peeyush-jangid.github.io'
      }, S);
      return cv;
    });
  }
  PJ.certCanvas = makeCanvas;

  function pdfBlob(jpg, w, h) {
    var enc = new TextEncoder(), parts = [], off = 0, xr = [];
    function push(x) { var u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); off += u.length; }
    var pw = 841.89, ph = 595.28, iw = pw, ih = pw * h / w; if (ih > ph) { ih = ph; iw = ph * w / h; }
    var ix = (pw - iw) / 2, iy = (ph - ih) / 2;
    push('%PDF-1.4\n');
    xr[1] = off; push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    xr[2] = off; push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
    xr[3] = off; push('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n');
    xr[4] = off; push('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n'); push(jpg); push('\nendstream\nendobj\n');
    var cs = 'q ' + iw.toFixed(2) + ' 0 0 ' + ih.toFixed(2) + ' ' + ix.toFixed(2) + ' ' + iy.toFixed(2) + ' cm /Im0 Do Q';
    xr[5] = off; push('5 0 obj\n<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream\nendobj\n');
    var xo = off, x = 'xref\n0 6\n0000000000 65535 f \n';
    for (var i = 1; i <= 5; i++) x += String(xr[i]).padStart(10, '0') + ' 00000 n \n';
    push(x + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xo + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function save(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function fileBase(rec) { return 'Certificate-' + rec.id; }
  function downloadPNG(rec) {
    makeCanvas(rec, 2).then(function (cv) { cv.toBlob(function (b) { save(b, fileBase(rec) + '.png'); }, 'image/png'); });
  }
  function downloadPDF(rec) {
    makeCanvas(rec, 2).then(function (cv) {
      cv.toBlob(function (b) {
        b.arrayBuffer().then(function (buf) { save(pdfBlob(new Uint8Array(buf), cv.width, cv.height), fileBase(rec) + '.pdf'); });
      }, 'image/jpeg', 0.93);
    });
  }
  PJ.certPDF = pdfBlob;

  /* certificate block (preview + buttons) */
  function certBlock(host, rec) {
    host.innerHTML = '<div class="px-cert"><p class="px-cmsg">⏳ Certificate ban raha hai…</p></div>';
    makeCanvas(rec, 2).then(function (cv) {
      cv.style.cssText = 'width:100%;height:auto;display:block;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.25)';
      host.innerHTML = '<div class="px-cert"></div>';
      var box = g(host, '.px-cert'); box.appendChild(cv);
      var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin:12px 0';
      row.innerHTML = '<button type="button" class="px-btn" data-c="png">⬇ Download PNG</button><button type="button" class="px-ghost" data-c="pdf">⬇ Download PDF</button>';
      row.addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (!b) return; if (b.dataset.c === 'png') downloadPNG(rec); else downloadPDF(rec); });
      box.appendChild(row);
    });
  }

  /* =====================================================================
     Certification test tool
     ===================================================================== */
  var SUBJECTS = [
    { bank: 'excel', code: 'EXCEL', id: 'excel-certification', host: 'excel-formulas', tab: '📚 Formulas & Practice', name: 'Excel', course: 'Microsoft Excel Test', letter: 'X', color: '#107c41' },
    { bank: 'word', code: 'WORD', id: 'word-certification', host: 'word-commands', tab: '📚 Commands & Practice', name: 'MS Word', course: 'Microsoft Word Test', letter: 'W', color: '#2155a8' },
    { bank: 'ppt', code: 'PPT', id: 'ppt-certification', host: 'ppt-commands', tab: '📚 Commands & Practice', name: 'PowerPoint', course: 'Microsoft PowerPoint Test', letter: 'P', color: '#b7472a' }
  ];
  function subjectOf(id) { var code = String(id || '').split('-')[1]; return SUBJECTS.filter(function (x) { return x.code === code; })[0] || SUBJECTS[0]; }
  function pickQuestions(S) {
    var KEY = 'cert-' + S.bank, bank = (window.PJ_CERT_BANKS || {})[S.bank];
    if (!bank) return [];
    var seenKey = 'qs:' + KEY, seen = new Set(LS.get(seenKey, [])), out = [];
    LEVELS.forEach(function (lv) {
      var pool = (bank[lv[0]] || []).slice(), fresh = shuffle(pool.filter(function (m) { return !seen.has(m[0]); }));
      var take = fresh.slice(0, PER_LEVEL);
      if (take.length < PER_LEVEL) {
        var used = new Set(take.map(function (m) { return m[0]; }));
        take = take.concat(shuffle(pool.filter(function (m) { return !used.has(m[0]); })).slice(0, PER_LEVEL - take.length));
        pool.forEach(function (m) { seen.delete(m[0]); });
      }
      take.forEach(function (m) { seen.add(m[0]); });
      shuffle(take).forEach(function (m) {
        var right = m[1][m[2]], o = shuffle(m[1]);
        out.push({ t: 'mcq', q: m[0], o: o, a: o.indexOf(right), e: m[3] || '', part: lv[1], partName: lv[2] });
      });
    });
    LS.set(seenKey, Array.from(seen).slice(-300));
    return out;
  }

  function newRec(S, name, ok, n) {
    var now = new Date(), id = 'PW-' + S.code + '-' + ymd(now) + '-' + (h36(name + now.getTime() + Math.random()) + '0000').slice(0, 4);
    return { id: id, name: name, ok: ok, n: n, course: S.course, date: fmtDate(now), ts: now.getTime() };
  }

  var wantTest = '';
  SUBJECTS.forEach(function (S) {
  var KEY = 'cert-' + S.bank;
  /* alag tool nahi: pehle se bane Excel / Word / PowerPoint tool ke andar tab */
  var renderTest = function (el) {
      var best = LS.get('scores', {})[KEY], certs = LS.get('certs', []);
      el.innerHTML =
        '<div class="card"><h3 style="margin-top:0">🏆 ' + S.course.replace(' Test', '') + ' Certification Test</h3>' +
        '<ul style="margin:6px 0 14px;padding-left:20px;line-height:1.7">' +
        '<li><b>60 questions</b> – Part A Medium (20), Part B Advanced (20), Part C Pro (20)</li>' +
        '<li><b>' + MINUTES + ' minutes</b> timer – time khatam hote hi test apne aap submit ho jata hai</li>' +
        '<li><b>' + PASS + '% ya usse zyada</b> (' + Math.ceil(PASS * TOTAL_Q / 100) + ' / ' + TOTAL_Q + ') aane par <b>certificate</b> milega – aapke <b>naam aur marks</b> ke saath (PNG / PDF)</li>' +
        '<li>Test full screen mein khulta hai. Exit Full Screen dabane par test band ho jata hai.</li></ul>' +
        '<label class="fld"><span>Your full name (certificate par yahi naam aayega)</span><input id="cxn" type="text" maxlength="40" placeholder="e.g. Peeyush Kumar Jangid" autocomplete="name" value="' + esc(LS.get('certname', '')) + '"></label>' +
        '<div class="row"><button class="btn" id="cxgo" type="button">Start certification test →</button></div>' +
        '<p class="note" id="cxbest">' + (best ? 'Best: <b>' + best.best + '%</b> · Last: ' + best.last + '% · Attempts: ' + best.attempts : 'Abhi tak koi attempt nahi.') + '</p></div>' +
        '<div id="cxq"></div>' +
        '<div class="card" id="cxlist"' + (certs.length ? '' : ' hidden') + '></div>';
      var host = g(el, '#cxq');

      function paintList() {
        var list = g(el, '#cxlist'), cs = LS.get('certs', []);
        list.hidden = !cs.length; if (!cs.length) return;
        list.innerHTML = '<h3 style="margin-top:0">🎓 Your certificates</h3>' + cs.map(function (c, i) {
          return '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--bd,#e3e5f3)"><span style="flex:1;min-width:220px"><b>' + esc(c.name) + '</b><br><small>' + esc(c.id) + ' · ' + c.ok + '/' + c.n + ' (' + Math.round(c.ok / c.n * 100) + '%) · ' + esc(c.date) + '</small></span>' +
            '<button class="btn sm" data-i="' + i + '" data-c="png" type="button">PNG</button><button class="btn ghost sm" data-i="' + i + '" data-c="pdf" type="button">PDF</button></div>';
        }).join('');
      }
      g(el, '#cxlist').addEventListener('click', function (e) {
        var b = e.target.closest('[data-c]'); if (!b) return; var rec = LS.get('certs', [])[+b.dataset.i]; if (!rec) return;
        if (b.dataset.c === 'png') downloadPNG(rec); else downloadPDF(rec);
      });
      paintList();

      function start() {
        var name = cleanName(g(el, '#cxn').value);
        if (name.length < 3) { say('Pehle apna poora naam likho (certificate par yahi aayega)'); g(el, '#cxn').focus(); return; }
        if (!PJ.renderExam) { say('Exam screen load nahi hui – pj-exam-mode.js check karo'); return; }
        var qs = pickQuestions(S);
        if (qs.length < TOTAL_Q) { say('Question bank mein ' + qs.length + ' sawaal hi hain – question bank file check karo'); if (!qs.length) return; }
        LS.set('certname', name);
        PJ.renderExam(host, qs, {
          minutes: MINUTES, key: KEY, title: S.course.replace(' Test', '') + ' Certification Test',
          sub: qs.length + ' Questions · ' + MINUTES + ' Minutes · Pass ' + PASS + '%', passPct: PASS,
          noRetry: true, again: start, againLabel: '🔄 New attempt',
          onResult: function (res, extra) {
            var b2 = LS.get('scores', {})[KEY], bn = g(el, '#cxbest');
            if (bn && b2) bn.innerHTML = 'Best: <b>' + b2.best + '%</b> · Last: ' + b2.last + '% · Attempts: ' + b2.attempts;
            if (res.passed) {
              var rec = newRec(S, name, res.ok, res.n), all = LS.get('certs', []); all.unshift(rec); LS.set('certs', all.slice(0, 20));
              extra.innerHTML = '<div class="px-pf ok" style="display:block">🎉 Congratulations ' + esc(name) + '! Aapne ' + res.ok + ' / ' + res.n + ' marks (' + res.pct + '%) laaye – ye raha aapka certificate.</div><div class="px-certhost"></div>';
              certBlock(g(extra, '.px-certhost'), rec); paintList();
            } else {
              var need = Math.ceil(PASS * res.n / 100), weak = res.parts.slice().sort(function (a, b) { return a.ok / a.n - b.ok / b.n; })[0];
              extra.innerHTML = '<div class="px-pf no" style="display:block">Certificate ke liye ' + need + ' / ' + res.n + ' (' + PASS + '%) chahiye. Aapne ' + res.ok + ' sahi kiye – ' + Math.max(0, need - res.ok) + ' aur chahiye.' +
                (weak ? '<br>Sabse kamzor: <b>Part ' + esc(weak.k) + ' · ' + esc(weak.name) + '</b> (' + weak.ok + '/' + weak.n + ') – neeche explanations padho aur dobara try karo.' : '') + '</div>';
            }
          }
        });
      }
      g(el, '#cxgo').onclick = start;
      g(el, '#cxn').addEventListener('keydown', function (e) { if (e.key === 'Enter') start(); });
      loadFonts();
  };
  var T = TOOLS.filter(function (t) { return t.id === S.host; })[0];
  if (!T) return;
  var original = T.render;
  T.desc += ' · 🏆 60-question certificate test';
  T.render = function (el) {
    el.innerHTML = '<div class="row noprint" style="margin:0 0 14px">' +
      '<button type="button" class="btn" data-tab="learn">' + S.tab + '</button>' +
      '<button type="button" class="btn ghost" data-tab="test">🏆 Certification Test (60 Q)</button></div>' +
      '<div data-pane="learn"></div><div data-pane="test" hidden></div>';
    var learn = g(el, '[data-pane=learn]'), test = g(el, '[data-pane=test]'), tabs = el.querySelectorAll('[data-tab]'), built = false;
    original(learn);
    function show(name) {
      if (name === 'test' && !built) { built = true; renderTest(test); }
      learn.hidden = name !== 'learn'; test.hidden = name !== 'test';
      Array.prototype.forEach.call(tabs, function (b) { b.className = b.getAttribute('data-tab') === name ? 'btn' : 'btn ghost'; });
    }
    Array.prototype.forEach.call(tabs, function (b) { b.onclick = function () { show(b.getAttribute('data-tab')); }; });
    if (wantTest === S.host) { wantTest = ''; show('test'); }
  };
  });

  /* purane links (#/word-certification waghera) naye tool ke test tab par le jayein */
  function oldLink() {
    var id = location.hash.replace(/^#\/?/, '');
    SUBJECTS.forEach(function (S) { if (id === S.id) { wantTest = S.host; location.replace('#/' + S.host); } });
  }
  window.addEventListener('hashchange', oldLink);
  oldLink();

  /* =====================================================================
     Verify Certificate tool
     ===================================================================== */
  function parseVerify(input) {
    input = String(input || '').trim(); if (!input) return null;
    var p = input;
    var m = input.match(/[?&]verify=([^&#\s]+)/);
    if (m) { try { p = decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { p = m[1]; } }
    var a = p.split('~'); if (a.length !== 5) return null;
    return { id: a[0], name: a[1], ok: +a[2], n: +a[3], chk: a[4] };
  }
  function checkRec(r) {
    if (!r || !/^PW-(EXCEL|WORD|PPT)-\d{8}-[0-9A-Z]{4}$/.test(r.id) || !(r.n > 0) || !(r.ok >= 0) || r.ok > r.n) return false;
    return checksum(r.id, r.name, r.ok, r.n) === r.chk;
  }

  TOOLS.push({
    cat: 'office', id: 'verify-certificate', ico: '✅', name: 'Verify Certificate',
    desc: 'Check a Peeyush Website certificate – scan the QR code or paste the verify code / link',
    render: function (el) {
      el.innerHTML = '<div class="card"><h3 style="margin-top:0">✅ Verify Certificate</h3>' +
        '<p class="note" style="margin-top:0">Certificate ke QR code ko phone se scan karo – ye page apne aap khul jayega. Ya verify link / code yahan paste karo.</p>' +
        '<label class="fld"><span>Verify link or code</span><input id="vc" type="text" placeholder="https://…?verify=PW-EXCEL-…"></label>' +
        '<div class="row"><button class="btn" id="vgo" type="button">Verify</button></div><div id="vr" style="margin-top:12px"></div>' +
        '<p class="note">Ye check browser mein hota hai (checksum se). Kisi bhi shak ki surat mein certificate jaari karne wale se confirm karein.</p></div>';
      function run(txt) {
        var r = parseVerify(txt), out = g(el, '#vr');
        if (!r) { out.innerHTML = '<div class="pp-exp" style="background:#fde4e4;color:#a11;padding:10px 14px;border-radius:10px">❌ Code samajh nahi aaya. Poora link ya code paste karo.</div>'; return; }
        if (!checkRec(r)) { out.innerHTML = '<div class="pp-exp" style="background:#fde4e4;color:#a11;padding:10px 14px;border-radius:10px">❌ <b>Invalid certificate</b> – ye code match nahi karta.</div>'; return; }
        var pct = Math.round(r.ok / r.n * 1000) / 10, ds = r.id.split('-')[2];
        out.innerHTML = '<div style="background:#e6f7e9;border:1px solid #7fcf8c;color:#0a3d14;padding:14px 16px;border-radius:12px;line-height:1.8">✅ <b>Valid certificate</b><br>' +
          'Name: <b>' + esc(r.name) + '</b><br>Course: <b>' + esc(subjectOf(r.id).course) + '</b><br>Marks: <b>' + r.ok + ' / ' + r.n + ' (' + pct + '%)</b> · Grade: <b>' + gradeOf(pct) + '</b><br>' +
          'Issued: <b>' + parseInt(ds.slice(6), 10) + ' ' + MON[+ds.slice(4, 6) - 1] + ' ' + ds.slice(0, 4) + '</b><br>Certificate ID: <b>' + esc(r.id) + '</b></div>';
      }
      g(el, '#vgo').onclick = function () { run(g(el, '#vc').value); };
      g(el, '#vc').addEventListener('keydown', function (e) { if (e.key === 'Enter') run(g(el, '#vc').value); });
      var q = location.search.match(/[?&]verify=([^&#]+)/);
      if (q) { g(el, '#vc').value = location.href.split('#')[0]; run(location.href); }
    }
  });

  /* QR scan se aaya link (…pj-tools.html?verify=…) – seedha Verify page khol do */
  try { if (/[?&]verify=/.test(location.search) && (!location.hash || location.hash === '#' || location.hash === '#/')) location.hash = '#/verify-certificate'; } catch (e) { }
})();
