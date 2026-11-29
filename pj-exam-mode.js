/* ===== PJ Tools – Exam Mode (practice test ka exam-style full screen design) =====
   - "Start test →" dabate hi test full screen mein khulta hai
   - Ek-ek karke sawaal aata hai, side mein sawaalon ke number (palette) + Analysis
   - Mark For Review, Save & Next, Pause, Zoom, Submit Test
   - "Exit Full Screen" (ya Esc) dabane par test band ho jata hai
   - Submit ke baad score + har sawaal ka review

   Use: pj-pro-core.js me test start hone par PJ.renderExam use hota hai (patch diya gaya hai),
   aur pj-tools.html me ye line add karein (pj-pro-core.js ke baad):
   <script src="pj-exam-mode.js"></script>
*/
(function () {
  'use strict';
  var PJ = window.PJ = window.PJ || {};
  if (!document.getElementById('toolView')) return; // sirf pj-tools.html par chalega

  var cur = null; // abhi chal raha test / result

  /* ---------- helpers ---------- */
  var LSx = PJ.LS || {
    get: function (k, d) { try { var v = localStorage.getItem('pjp_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('pjp_' + k, JSON.stringify(v)); } catch (e) { } }
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function p2(n) { return String(n).padStart(2, '0'); }
  function mmss(s) { return p2(Math.floor(s / 60)) + ':' + p2(s % 60); }
  function say(m) { try { if (typeof toast === 'function') toast(m); } catch (e) { } }
  function fmt(n, d) { try { if (typeof inr === 'function') return inr(n, d); } catch (e) { } return Number(n).toFixed(d); }
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement; }
  function reqFS(el) {
    try {
      var r = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!r) return false;
      var p = r.call(el);
      if (p && p.catch) p.catch(function () { pseudoOn(); });
      return true;
    } catch (e) { return false; }
  }
  function exitFS() {
    if (fsEl()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { } }
  }
  /* full screen na ho paye (jaise iPhone) to poore page par overlay */
  function pseudoOn() {
    if (!cur || cur.pseudo) return;
    cur.pseudo = true; cur.host.classList.add('px-pseudo'); document.body.style.overflow = 'hidden';
  }
  function pseudoOff(host) { host.classList.remove('px-pseudo'); document.body.style.overflow = ''; }

  function closeTest(msg) {
    var c = cur; if (!c) return;
    cur = null; clearInterval(c.tid);
    c.host.innerHTML = ''; pseudoOff(c.host); exitFS();
    if (msg) say(msg);
  }

  /* Full screen se bahar aate hi chalta hua test band */
  function onFS() {
    var c = cur; if (!c) return;
    if (fsEl() === c.host) { c.fsEntered = true; return; }
    if (c.fsEntered) {
      if (c.finished) cur = null;                       // result dikhta rahe
      else closeTest('Full screen se bahar aaye – test band ho gaya');
    }
  }
  document.addEventListener('fullscreenchange', onFS);
  document.addEventListener('webkitfullscreenchange', onFS);
  window.addEventListener('hashchange', function () {
    var c = cur; if (!c) return;
    cur = null; clearInterval(c.tid); pseudoOff(c.host); exitFS();
  });

  function saveScore(key, title, pct) {
    var s = LSx.get('scores', {}), o = s[key] || { best: 0, attempts: 0, title: title };
    o.best = Math.max(o.best, pct); o.last = pct; o.attempts++; o.title = title; o.date = Date.now(); s[key] = o; LSx.set('scores', s);
  }
  function isRight(q, a) {
    if (a == null || a === '') return false;
    if (q.t === 'mcq') return a === q.a;
    var v = parseFloat(a);
    return isFinite(v) && Math.abs(v - q.a) <= Math.max(Math.abs(q.a) * 0.01, 0.51);
  }
  function gradeMsg(p) {
    return p >= 90 ? '🏆 Excellent! You are ready.' : p >= 70 ? '👍 Good work – revise the mistakes.' : p >= 50 ? '🙂 Fair – practise a little more.' : '📘 Keep practising – review the explanations below.';
  }

  /* ---------- CSS ---------- */
  var css = [
    '.px-host:fullscreen{background:#fff;width:100%;height:100%;overflow:auto}',
    '.px-host:-webkit-full-screen{background:#fff;width:100%;height:100%;overflow:auto}',
    '.px-host.px-pseudo{position:fixed;top:0;right:0;bottom:0;left:0;z-index:99999;background:#fff;overflow:auto}',
    '.px-root{--pxz:1;position:relative;font-family:Poppins,system-ui,-apple-system,"Segoe UI",sans-serif;background:#fff;color:#14142b;min-height:100%;display:flex;flex-direction:column;border:1px solid #e3e5f3;border-radius:14px;overflow:hidden;box-sizing:border-box;text-align:left}',
    '.px-host:fullscreen .px-root{border:0;border-radius:0;min-height:100vh}',
    '.px-host:-webkit-full-screen .px-root{border:0;border-radius:0;min-height:100vh}',
    '.px-host.px-pseudo .px-root{border:0;border-radius:0;min-height:100vh}',
    '.px-root *{box-sizing:border-box}',
    '.px-top{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid #eceef8;flex-wrap:wrap}',
    '.px-zoom{display:flex;gap:10px}',
    '.px-ghost{border:0;background:#eceafd;color:#3a2fd0;border-radius:12px;padding:12px 18px;font:600 14px Poppins,sans-serif;cursor:pointer}',
    '.px-ghost:hover{background:#e0ddfb}',
    '.px-ghost:disabled{opacity:.45;cursor:not-allowed}',
    '.px-ttl{flex:1;text-align:center;min-width:180px}',
    '.px-ttl b{display:block;font-size:1.35rem;font-weight:800;color:#14142b}',
    '.px-ttl span{font-size:.9rem;color:#555}',
    '.px-tm{text-align:center}',
    '.px-tm small{display:block;font-weight:700;font-size:.95rem;color:#14142b}',
    '.px-clock{display:flex;align-items:center;gap:4px}',
    '.px-clock i{font-style:normal;background:#eceafd;color:#3a2fd0;font-weight:800;font-size:1.9rem;border-radius:10px;padding:2px 10px;min-width:52px;text-align:center}',
    '.px-clock em{font-style:normal;font-weight:800;font-size:1.6rem;color:#3a2fd0}',
    '.px-clock.low i{background:#fde4e4;color:#c01818}',
    '.px-out{border:2px solid #3a2fd0;background:#fff;color:#3a2fd0;border-radius:12px;padding:12px 18px;font:700 15px Poppins,sans-serif;cursor:pointer}',
    '.px-out:hover{background:#f3f2ff}',
    '.px-act{display:flex;align-items:center;gap:14px;padding:14px 18px;border-bottom:1px solid #eceef8;flex-wrap:wrap}',
    '.px-part{background:#15801f;color:#fff;border-radius:12px;padding:14px 22px;font:700 18px Poppins,sans-serif}',
    '.px-btn{border:0;background:#3a2fd0;color:#fff;border-radius:12px;padding:14px 22px;font:600 15px Poppins,sans-serif;cursor:pointer}',
    '.px-btn:hover{background:#2d23b3}',
    '.px-sp{flex:1}',
    '.px-main{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 340px;flex:1}',
    '.px-main.hide-side{grid-template-columns:minmax(0,1fr)}',
    '.px-main.hide-side .px-side{display:none}',
    '.px-qcol{position:relative;padding:18px 20px 26px;min-width:0}',
    '.px-qhead{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap}',
    '.px-qhead h2{margin:0;font-size:1.5rem;font-weight:800;color:#14142b}',
    '.px-qhead span{font-weight:700;color:#14142b}',
    '.px-qhead b{background:#fbf1a8;padding:2px 9px;border-radius:6px}',
    '.px-qcard{border:1px solid #e3e5f3;border-radius:22px;padding:22px 26px;background:#fff}',
    '.px-qmeta{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}',
    '.px-qmeta>b{font-size:1.15rem;margin-right:auto;color:#14142b}',
    '.px-chip{display:inline-flex;align-items:center;gap:6px;font-weight:600;color:#333}',
    '.px-chip svg{width:18px;height:18px;fill:none;stroke:#333;stroke-width:2}',
    '.px-mk{background:#a6f0a6;color:#0a5a0a;font-weight:700;font-size:.8rem;padding:4px 10px;border-radius:8px}',
    '.px-bm{border:0;background:none;cursor:pointer;padding:4px}',
    '.px-bm svg{width:22px;height:22px;fill:none;stroke:#3a2fd0;stroke-width:2}',
    '.px-bm.on svg{fill:#e21b1b;stroke:#e21b1b}',
    '.px-qtext{font-size:calc(1.08rem * var(--pxz));line-height:1.65;margin:6px 0 18px;white-space:pre-wrap;color:#14142b}',
    '.px-opts{border-top:1px solid #eef0f8}',
    '.px-opt{position:relative;display:flex;align-items:center;gap:14px;padding:16px 8px;border-bottom:1px solid #eef0f8;cursor:pointer;font-size:calc(1.05rem * var(--pxz));color:#14142b}',
    '.px-opt:hover{background:#f3f2ff}',
    '.px-opt.sel{background:#eef0ff}',
    '.px-opt input{position:absolute;opacity:0;pointer-events:none}',
    '.px-rd{flex:none;width:30px;height:30px;border-radius:50%;border:3px solid #14142b;display:inline-block;position:relative}',
    '.px-opt.sel .px-rd{border-color:#1a6cff}',
    '.px-opt.sel .px-rd::after{content:"";position:absolute;top:4px;right:4px;bottom:4px;left:4px;border-radius:50%;background:#1a6cff}',
    '.px-opt b{color:#667;font-size:.9em;min-width:22px}',
    '.px-num{display:flex;align-items:center;gap:10px;margin:6px 0}',
    '.px-num input{width:260px;max-width:100%;padding:14px 16px;border:2px solid #cfd2ee;border-radius:12px;font-weight:600;font-size:calc(1.05rem * var(--pxz));font-family:Poppins,sans-serif;color:#14142b;background:#fff}',
    '.px-num span{font-weight:600;color:#333}',
    '.px-note{display:block;color:#667;margin-top:6px}',
    '.px-nav{display:flex;gap:12px;margin-top:18px;flex-wrap:wrap}',
    '.px-pause{position:absolute;top:0;right:0;bottom:0;left:0;background:#fff;z-index:3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center}',
    '.px-pause[hidden]{display:none}',
    '.px-pause h3{margin:0;font-size:1.6rem;color:#14142b}',
    '.px-side{border-left:1px solid #e3e5f3;min-width:0;background:#fff}',
    '.px-handle{position:absolute;top:44%;right:340px;z-index:2;width:34px;height:104px;border:0;border-radius:14px 0 0 14px;background:#3a2fd0;color:#fff;font-size:22px;cursor:pointer}',
    '.px-main.hide-side .px-handle{right:0}',
    '.px-tabs{display:flex;gap:22px;padding:18px 22px;border-bottom:1px solid #eceef8}',
    '.px-tabs button{border:0;background:none;color:#ff4a14;font:600 17px Poppins,sans-serif;cursor:pointer;padding:0}',
    '.px-tabs button.on{text-decoration:underline}',
    '.px-sttl{margin:0;padding:18px 20px;text-align:center;font-size:1.2rem;font-weight:800;border-bottom:1px solid #eceef8;color:#14142b}',
    '.px-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;padding:20px 22px}',
    '.px-pb{height:44px;border:0;border-radius:12px;color:#fff;font:700 15px Poppins,sans-serif;cursor:pointer}',
    '.px-pb.na,.px-ar i.na,.px-sw.na{background:#3a2fd0}',
    '.px-pb.an,.px-ar i.an,.px-sw.an{background:#15801f}',
    '.px-pb.mk,.px-ar i.mk,.px-sw.mk{background:#e21b1b}',
    '.px-pb.ma,.px-ar i.ma,.px-sw.ma{background:#f5dd3a;color:#222}',
    '.px-pb.cur{outline:3px solid #14142b;outline-offset:2px}',
    '.px-an{background:#e9ebf5;text-align:center;font-weight:800;font-size:1.35rem;padding:16px;color:#14142b}',
    '.px-ar{display:flex;align-items:center;justify-content:space-between;padding:14px 22px;font-weight:600;font-size:1.05rem;color:#444}',
    '.px-ar i{font-style:normal;min-width:48px;text-align:center;border-radius:10px;padding:7px 10px;color:#fff;font-weight:700}',
    '.px-ar i.ma{color:#222}',
    '.px-sbox{padding:18px 22px;color:#14142b}',
    '.px-sbox ol{margin:0;padding-left:20px;line-height:1.7}',
    '.px-lg{display:flex;align-items:center;gap:12px;margin:12px 0;font-weight:600}',
    '.px-sw{flex:none;width:36px;height:32px;border-radius:9px}',
    '.px-sw.cur{background:#fff;border:3px solid #14142b}',
    '.px-modal{position:fixed;top:0;right:0;bottom:0;left:0;z-index:100000;background:rgba(15,15,40,.55);display:flex;align-items:center;justify-content:center;padding:16px}',
    '.px-mbox{background:#fff;border-radius:18px;padding:26px;max-width:420px;width:100%;color:#14142b}',
    '.px-mbox h3{margin:0 0 8px;font-size:1.3rem}',
    '.px-mstat{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0 18px}',
    '.px-mstat div{background:#f3f2ff;border-radius:10px;padding:10px 12px;font-weight:600}',
    '.px-mrow{display:flex;gap:10px;justify-content:flex-end}',
    '.px-res{padding:22px;max-width:920px;margin:0 auto;width:100%;color:#14142b}',
    '.px-score{font-size:2.6rem;font-weight:800;color:#3a2fd0}',
    '.px-score small{font-size:1.1rem;color:#666;font-weight:600}',
    '.px-bar{height:12px;background:#eceafd;border-radius:99px;overflow:hidden;margin:12px 0}',
    '.px-bar i{display:block;height:100%;background:#15801f}',
    '.px-sts{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0}',
    '.px-sts div{background:#f6f6ff;border-radius:12px;padding:12px;text-align:center;font-weight:600}',
    '.px-sts b{display:block;font-size:1.4rem}',
    '.px-rbtn{display:flex;gap:10px;flex-wrap:wrap;margin:14px 0 6px}',
    '.px-rv{border:1px solid #e3e5f3;border-left:6px solid #aaa;border-radius:12px;padding:14px 16px;margin:12px 0;line-height:1.6;background:#fff}',
    '.px-rv.ok{border-left-color:#15801f}.px-rv.no{border-left-color:#e21b1b}.px-rv.sk{border-left-color:#f59e0b}',
    '.px-ex{background:#f6f6ff;border-radius:8px;padding:8px 12px;margin-top:8px;font-size:.92rem;color:#333}',
    '@media (max-width:860px){',
    '.px-main{grid-template-columns:minmax(0,1fr)}',
    '.px-main.hide-side .px-side{display:block}',
    '.px-side{border-left:0;border-top:1px solid #e3e5f3}',
    '.px-handle{display:none}',
    '.px-ttl{order:-1;flex-basis:100%}',
    '.px-qcard{padding:16px}',
    '.px-clock i{font-size:1.4rem;min-width:42px}',
    '.px-sts{grid-template-columns:repeat(2,1fr)}',
    '}'
  ].join('\n');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- Exam ---------- */
  PJ.renderExam = function (host, qs, o) {
    o = o || {};
    if (cur) { cur.dead = true; clearInterval(cur.tid); }
    host.classList.add('px-host');

    var n = qs.length, L = 'ABCD';
    var title = String(o.title || 'Practice Test').replace(/^Practice test\s*[–-]\s*/i, '');
    var c = {
      host: host, i: 0,
      ans: new Array(n).fill(null), mark: new Array(n).fill(false), qt: new Array(n).fill(0),
      spent: 0, left: o.minutes ? o.minutes * 60 : null,
      paused: false, finished: false, dead: false, z: 1, view: 'pal', tid: null,
      fsEntered: fsEl() === host, pseudo: host.classList.contains('px-pseudo')
    };
    cur = c;

    host.innerHTML =
      '<div class="px-root">' +
      '<div class="px-top">' +
      '<div class="px-zoom"><button type="button" class="px-ghost" data-act="zin">Zoom (+)</button><button type="button" class="px-ghost" data-act="zout">Zoom (-)</button></div>' +
      '<div class="px-ttl"><b>' + esc(title) + '</b><span>Peeyush Tools Hub · Practice Test</span></div>' +
      '<div class="px-tm"><small class="px-tlbl">' + (c.left != null ? 'Time Left' : 'Time Spent') + '</small><div class="px-clock"><i class="px-h">00</i><em>:</em><i class="px-m">00</i><em>:</em><i class="px-s">00</i></div></div>' +
      '<button type="button" class="px-out px-pausebtn" data-act="pause">Pause</button>' +
      '<button type="button" class="px-out" data-act="exit">✕ Exit Full Screen</button>' +
      '</div>' +
      '<div class="px-act"><span class="px-part">Part A</span>' +
      '<button type="button" class="px-btn px-markbtn" data-act="mark">Mark For Review</button>' +
      '<button type="button" class="px-btn" data-act="next">Save &amp; Next</button>' +
      '<span class="px-sp"></span>' +
      '<button type="button" class="px-out" data-act="submit">Submit Test</button></div>' +
      '<div class="px-main">' +
      '<div class="px-qcol">' +
      '<div class="px-qhead"><h2>' + esc(title) + '</h2><span>Total Answered : <b class="px-tot">0</b></span></div>' +
      '<div class="px-qcard"></div>' +
      '<div class="px-nav"><button type="button" class="px-ghost px-prev" data-act="prev">← Previous</button><button type="button" class="px-ghost" data-act="clear">Clear Response</button></div>' +
      '<div class="px-pause" hidden><h3>⏸ Test paused</h3><p>Timer ruka hua hai.</p><button type="button" class="px-btn" data-act="pause">▶ Resume</button></div>' +
      '</div>' +
      '<button type="button" class="px-handle" data-act="side" title="Side panel">›</button>' +
      '<aside class="px-side"><div class="px-tabs"><button type="button" data-act="tab" data-v="sym">Symbols</button><button type="button" data-act="tab" data-v="ins">Instructions</button></div><div class="px-sbody"></div></aside>' +
      '</div></div>';

    var root = host.querySelector('.px-root');
    function q(s) { return root.querySelector(s); }

    function st(i) {
      var a = c.ans[i] != null && c.ans[i] !== '', m = c.mark[i];
      return m && a ? 'ma' : m ? 'mk' : a ? 'an' : 'na';
    }

    function paintTime() {
      var s = c.left != null ? c.left : c.spent;
      q('.px-h').textContent = p2(Math.floor(s / 3600));
      q('.px-m').textContent = p2(Math.floor(s % 3600 / 60));
      q('.px-s').textContent = p2(s % 60);
      q('.px-clock').classList.toggle('low', c.left != null && c.left <= 30);
    }

    function paintQ() {
      var qq = qs[c.i], a = c.ans[c.i], h = '';
      h += '<div class="px-qmeta"><b>Question No. ' + (c.i + 1) + '</b>' +
        '<span class="px-chip"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span class="px-qtm">' + mmss(c.qt[c.i]) + '</span></span>' +
        '<span class="px-mk">+1 / -0</span>' +
        '<button type="button" class="px-bm' + (c.mark[c.i] ? ' on' : '') + '" data-act="bm" title="Mark for review"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg></button></div>';
      h += '<div class="px-qtext">' + esc(qq.q) + '</div>';
      if (qq.t === 'mcq') {
        h += '<div class="px-opts">' + qq.o.map(function (x, j) {
          return '<label class="px-opt' + (a === j ? ' sel' : '') + '"><input type="radio" name="pxo" value="' + j + '"' + (a === j ? ' checked' : '') + '><span class="px-rd"></span><b>' + L[j] + '.</b><span>' + esc(x) + '</span></label>';
        }).join('') + '</div>';
      } else {
        h += '<div class="px-num"><input type="number" step="any" inputmode="decimal" placeholder="Apna answer likho" value="' + esc(a == null ? '' : a) + '"><span>' + esc(qq.u || '') + '</span></div>' +
          '<small class="px-note">Round sensibly – 1% tolerance allowed.</small>';
      }
      q('.px-qcard').innerHTML = h;
      q('.px-prev').disabled = c.i === 0;
    }

    function paintBar() {
      q('.px-markbtn').textContent = c.mark[c.i] ? 'Unmark Review' : 'Mark For Review';
    }

    function paintSide() {
      var cnt = { an: 0, na: 0, mk: 0, ma: 0 }, tot = 0, i, h = '';
      for (i = 0; i < n; i++) { var s = st(i); cnt[s]++; if (s === 'an' || s === 'ma') tot++; }
      q('.px-tot').textContent = tot;
      var tabs = root.querySelectorAll('.px-tabs button');
      for (i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].dataset.v === c.view);
      if (c.view === 'pal') {
        h += '<h3 class="px-sttl">Part - A : ' + esc(title) + '</h3><div class="px-grid">';
        for (i = 0; i < n; i++) h += '<button type="button" class="px-pb ' + st(i) + (i === c.i ? ' cur' : '') + '" data-act="goto" data-i="' + i + '">' + p2(i + 1) + '</button>';
        h += '</div><div class="px-an">Analysis</div>' +
          '<div class="px-ar"><span>Answered</span><i class="an">' + p2(cnt.an) + '</i></div>' +
          '<div class="px-ar"><span>Not Answered</span><i class="na">' + p2(cnt.na) + '</i></div>' +
          '<div class="px-ar"><span>Marked</span><i class="mk">' + p2(cnt.mk) + '</i></div>' +
          '<div class="px-ar"><span>Marked &amp; Answered</span><i class="ma">' + p2(cnt.ma) + '</i></div>';
      } else if (c.view === 'sym') {
        h += '<div class="px-sbox"><h3 style="margin:0 0 6px">Symbols</h3>' +
          '<div class="px-lg"><span class="px-sw an"></span>Answered</div>' +
          '<div class="px-lg"><span class="px-sw na"></span>Not Answered</div>' +
          '<div class="px-lg"><span class="px-sw mk"></span>Marked for review (jawab nahi diya)</div>' +
          '<div class="px-lg"><span class="px-sw ma"></span>Marked for review + Answered</div>' +
          '<div class="px-lg"><span class="px-sw cur"></span>Abhi wala sawaal</div>' +
          '<button type="button" class="px-ghost" data-act="tab" data-v="pal">← Question palette</button></div>';
      } else {
        h += '<div class="px-sbox"><h3 style="margin:0 0 6px">Instructions</h3><ol>' +
          '<li>Har sawaal ka ek hi sahi jawab hai (number wale sawaalon mein 1% tolerance hai).</li>' +
          '<li>Option chuno ya number likho, phir <b>Save &amp; Next</b> dabao.</li>' +
          '<li><b>Mark For Review</b> se sawaal baad mein dekhne ke liye mark ho jata hai.</li>' +
          '<li>Side ke number par click karke kisi bhi sawaal par ja sakte ho.</li>' +
          '<li><b>Pause</b> dabane par timer ruk jata hai.</li>' +
          '<li>Timer set ho aur time khatam ho jaye to test apne aap submit ho jata hai.</li>' +
          '<li><b>Exit Full Screen</b> ya Esc dabane par test band ho jayega aur jawab save nahi honge.</li></ol>' +
          '<p><button type="button" class="px-ghost" data-act="tab" data-v="pal">← Question palette</button></p></div>';
      }
      q('.px-sbody').innerHTML = h;
    }

    function go(i) {
      if (i < 0 || i >= n) return;
      c.i = i; paintQ(); paintSide(); paintBar();
    }

    function askSubmit() {
      var cnt = { an: 0, na: 0, mk: 0, ma: 0 }, i;
      for (i = 0; i < n; i++) cnt[st(i)]++;
      var old = q('.px-modal'); if (old) old.remove();
      root.insertAdjacentHTML('beforeend',
        '<div class="px-modal"><div class="px-mbox"><h3>Test submit karna hai?</h3><p>Submit ke baad jawab badal nahi sakte.</p>' +
        '<div class="px-mstat"><div>Answered: ' + (cnt.an + cnt.ma) + '</div><div>Not answered: ' + cnt.na + '</div><div>Marked: ' + (cnt.mk + cnt.ma) + '</div><div>Total: ' + n + '</div></div>' +
        '<div class="px-mrow"><button type="button" class="px-out" data-act="cancel">Cancel</button><button type="button" class="px-btn" data-act="submitgo">Yes, Submit</button></div></div></div>');
    }

    function act(a, b) {
      if (c.finished || cur !== c) return;
      switch (a) {
        case 'zin': c.z = Math.min(1.6, +(c.z + 0.1).toFixed(2)); root.style.setProperty('--pxz', c.z); break;
        case 'zout': c.z = Math.max(0.8, +(c.z - 0.1).toFixed(2)); root.style.setProperty('--pxz', c.z); break;
        case 'pause':
          c.paused = !c.paused; q('.px-pause').hidden = !c.paused;
          q('.px-pausebtn').textContent = c.paused ? 'Resume' : 'Pause'; break;
        case 'exit': closeTest('Test band kar diya gaya – jawab save nahi hue'); break;
        case 'goto': go(+b.dataset.i); break;
        case 'prev': go(c.i - 1); break;
        case 'next': if (c.i < n - 1) go(c.i + 1); else say('Yeh aakhri sawaal hai – Submit Test dabao'); break;
        case 'mark':
          c.mark[c.i] = !c.mark[c.i];
          if (c.mark[c.i] && c.i < n - 1) go(c.i + 1); else { paintQ(); paintSide(); paintBar(); }
          break;
        case 'bm': c.mark[c.i] = !c.mark[c.i]; paintQ(); paintSide(); paintBar(); break;
        case 'clear': c.ans[c.i] = null; paintQ(); paintSide(); break;
        case 'tab': c.view = (c.view === b.dataset.v) ? 'pal' : b.dataset.v; paintSide(); break;
        case 'side':
          var mn = q('.px-main'); mn.classList.toggle('hide-side');
          q('.px-handle').textContent = mn.classList.contains('hide-side') ? '‹' : '›'; break;
        case 'submit': askSubmit(); break;
        case 'cancel': var m = q('.px-modal'); if (m) m.remove(); break;
        case 'submitgo': finish(); break;
      }
    }

    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (b) act(b.dataset.act, b);
    });
    root.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.name === 'pxo' && !c.finished) { c.ans[c.i] = +t.value; paintQ(); paintSide(); }
    });
    root.addEventListener('input', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('.px-num') && !c.finished) { c.ans[c.i] = t.value === '' ? null : t.value; paintSide(); }
    });

    /* ---------- result ---------- */
    function finish() {
      if (c.finished) return;
      c.finished = true; clearInterval(c.tid);
      var ok = 0, wr = 0, sk = 0, i, rows = [];
      for (i = 0; i < n; i++) {
        var a = c.ans[i], has = a != null && a !== '', r = isRight(qs[i], a);
        if (!has) sk++; else if (r) ok++; else wr++;
        rows.push({ q: qs[i], a: a, has: has, r: r, i: i });
      }
      var pct = Math.round(ok / n * 100);
      if (o.key) saveScore(o.key, o.title, pct);

      function shown(qq, a) {
        if (qq.t === 'mcq') return L[a] + ') ' + qq.o[a];
        return a + (qq.u ? ' ' + qq.u : '');
      }
      function correct(qq) {
        if (qq.t === 'mcq') return L[qq.a] + ') ' + qq.o[qq.a];
        return fmt(qq.a, qq.d == null ? 2 : qq.d) + (qq.u ? ' ' + qq.u : '');
      }
      var inFS = c.pseudo || fsEl() === host;
      host.innerHTML =
        '<div class="px-root"><div class="px-top"><div class="px-ttl"><b>' + esc(title) + '</b><span>Test Result</span></div>' +
        (inFS ? '<button type="button" class="px-out" data-act="closeres">✕ Exit Full Screen</button>' : '') + '</div>' +
        '<div class="px-res"><div class="px-score">' + ok + ' / ' + n + ' <small>(' + pct + '%)</small></div>' +
        '<div class="px-bar"><i style="width:' + pct + '%"></i></div><p>' + gradeMsg(pct) + '</p>' +
        '<div class="px-sts"><div><b>' + ok + '</b>Correct</div><div><b>' + wr + '</b>Wrong</div><div><b>' + sk + '</b>Not answered</div><div><b>' + mmss(c.spent) + '</b>Time</div></div>' +
        '<div class="px-rbtn">' +
        (o.again ? '<button type="button" class="px-btn" data-act="again">🔄 New test</button>' : '') +
        '<button type="button" class="px-ghost" data-act="retry">Retry same questions</button></div>' +
        '<h3>Review</h3>' +
        rows.map(function (x) {
          var cls = !x.has ? 'sk' : x.r ? 'ok' : 'no';
          return '<div class="px-rv ' + cls + '"><b>Q' + (x.i + 1) + '.</b> ' + esc(x.q.q) +
            '<div>' + (!x.has ? '⚠️ Not answered' : (x.r ? '✅ Correct' : '❌ Wrong') + ' – aapka jawab: <b>' + esc(shown(x.q, x.a)) + '</b>') + '</div>' +
            (x.r ? '' : '<div>Sahi jawab: <b>' + esc(correct(x.q)) + '</b></div>') +
            (x.q.e ? '<div class="px-ex">' + esc(x.q.e) + '</div>' : '') + '</div>';
        }).join('') +
        '</div></div>';
      host.scrollTop = 0;
      var r2 = host.querySelector('.px-root');
      r2.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return;
        var a = b.dataset.act;
        if (a === 'again' && o.again) o.again();
        else if (a === 'retry') PJ.renderExam(host, qs, o);
        else if (a === 'closeres') {
          if (c.pseudo) pseudoOff(host);
          if (fsEl() === host) exitFS(); else if (cur === c) cur = null;
        }
      });
    }

    /* ---------- timer ---------- */
    c.tid = setInterval(function () {
      if (cur !== c || c.dead) { clearInterval(c.tid); return; }
      if (!host.isConnected) { clearInterval(c.tid); cur = null; pseudoOff(host); return; }
      if (c.paused || c.finished) return;
      c.spent++; c.qt[c.i]++;
      var t = root.querySelector('.px-qtm'); if (t) t.textContent = mmss(c.qt[c.i]);
      if (c.left != null) {
        c.left--;
        if (c.left <= 0) { c.left = 0; paintTime(); say('Time up! ⏰'); finish(); return; }
      }
      paintTime();
    }, 1000);

    paintTime(); paintQ(); paintSide(); paintBar();

    /* ---------- full screen (click ke andar hi chalna zaroori hai) ---------- */
    if (fsEl() !== host && !c.pseudo) {
      if (!reqFS(host)) pseudoOn();
      setTimeout(function () {
        if (cur === c && !c.finished && !c.fsEntered && !fsEl()) pseudoOn();
      }, 450);
    }
  };
})();
