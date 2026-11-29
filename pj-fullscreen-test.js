/* ===== PJ Tools – Practice Test Full Screen (sirf test full screen hoga) =====
   Jab user "Start test →" dabata hai, tab sirf test ka area full screen hota hai.
   Tool ka baaki page, tabs, header, footer – kuch nahi badalta.
   Use: pj-tools.html me pj-auth.js ke baad ye line add karein:
   <script src="pj-fullscreen-test.js"></script>
*/
(function () {
  'use strict';
  if (!document.getElementById('toolView')) return; // sirf pj-tools.html par chalega

  /* ---------- CSS ---------- */
  var st = document.createElement('style');
  st.textContent = [
    '#ppq:fullscreen{overflow:auto;padding:22px 18px 60px;box-sizing:border-box;width:100%;height:100%;background:var(--pj-fs-bg,#050816)}',
    '#ppq:-webkit-full-screen{overflow:auto;padding:22px 18px 60px;box-sizing:border-box;width:100%;height:100%;background:var(--pj-fs-bg,#050816)}',
    '#ppq:fullscreen .card{max-width:900px;margin-left:auto;margin-right:auto}',
    '#ppq:-webkit-full-screen .card{max-width:900px;margin-left:auto;margin-right:auto}',
    '#pjQuizExit{position:fixed;top:12px;right:14px;z-index:10;padding:9px 15px;border:0;border-radius:999px;',
    '  background:#6d28d9;color:#fff;font:600 13px Poppins,sans-serif;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.35)}'
  ].join('\n');
  document.head.appendChild(st);

  function getQ() { return document.getElementById('ppq'); }
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement; }
  function quizIsFS() { var f = fsEl(); return !!f && f.id === 'ppq'; }

  function enterFS() {
    var q = getQ(); if (!q) return;
    var light = document.documentElement.getAttribute('data-hub') === 'light';
    q.style.setProperty('--pj-fs-bg', light ? '#f3f5ff' : '#050816');
    try {
      var r = q.requestFullscreen || q.webkitRequestFullscreen;
      if (r) { var p = r.call(q); if (p && p.catch) p.catch(function () {}); }
    } catch (e) {}
  }

  function exitFS() {
    if (fsEl()) {
      try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
    }
  }

  /* ---------- Exit button (quiz dobara render hota hai to wapas laga deta hai) ---------- */
  var obs = null;
  function ensureExit() {
    var q = getQ(); if (!q || !quizIsFS()) return;
    if (!q.querySelector('#pjQuizExit')) {
      var b = document.createElement('button');
      b.id = 'pjQuizExit'; b.type = 'button'; b.textContent = '✕ Exit Full Screen';
      b.addEventListener('click', exitFS);
      q.insertBefore(b, q.firstChild);
    }
  }

  function onFsChange() {
    var q = getQ();
    if (quizIsFS()) {
      ensureExit();
      if (q && !obs) { obs = new MutationObserver(ensureExit); obs.observe(q, { childList: true }); }
      q.scrollTop = 0;
    } else {
      if (obs) { obs.disconnect(); obs = null; }
      var x = document.getElementById('pjQuizExit'); if (x) x.remove();
    }
  }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  /* ---------- "Start test →" par click => sirf test full screen ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#ppgo');
    if (!b) return;
    enterFS(); // click ke andar hi hona zaroori hai (browser rule)
    setTimeout(function () {
      var q = getQ();
      // agar sawaal hi nahi bane (koi quiz render nahi hua) to full screen band
      if (q && !q.querySelector('.pp-q')) exitFS();
    }, 200);
  }, true);

  /* Tool se bahar jaate hi full screen band */
  window.addEventListener('hashchange', exitFS);
})();
