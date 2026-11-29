/* ===== PJ Tools – Practice Test Full Screen =====
   Practice Test tab / button / "Start test" par click karte hi page full screen ho jata hai.
   Use: pj-tools.html me pj-auth.js ke baad ye line add karein:
   <script src="pj-fullscreen-test.js"></script>
*/
(function () {
  'use strict';

  /* ---------- CSS (script khud inject karta hai) ---------- */
  var css = [
    'body.pj-fs .nav, body.pj-fs .foot, body.pj-fs .thead { display:none !important; }',
    'body.pj-fs #toolView { max-width:none; padding:14px 18px; }',
    '#pjFsBtn{display:none;position:fixed;right:14px;bottom:14px;z-index:9999;padding:10px 16px;',
    '  border:0;border-radius:999px;background:#6d28d9;color:#fff;font:600 14px Poppins,sans-serif;',
    '  cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.35)}',
    '#pjFsBtn.show{display:block}'
  ].join('\n');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- Floating button ---------- */
  var btn = document.createElement('button');
  btn.id = 'pjFsBtn';
  btn.type = 'button';
  document.body.appendChild(btn);

  var el = document.documentElement;
  var toolView = document.getElementById('toolView');
  if (!toolView) return; // sirf pj-tools.html par chalega

  function isFS() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

  function enterFS() {
    try {
      var r = el.requestFullscreen || el.webkitRequestFullscreen;
      if (r) { var p = r.call(el); if (p && p.catch) p.catch(function () {}); }
    } catch (e) {}
  }

  function exitFS() {
    if (isFS()) {
      try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
    }
  }

  /* Practice Test abhi khula hai? */
  function testOpen() {
    return !toolView.hidden && !!document.querySelector(
      '#toolBody #lt .tab.on[data-t="test"], #toolBody .pp-lv button.on[data-m="test"], #toolBody #ppq > *'
    );
  }

  function sync() {
    var fs = isFS() && !toolView.hidden;
    document.body.classList.toggle('pj-fs', fs);
    btn.classList.toggle('show', fs || testOpen());
    btn.textContent = fs ? '✕ Exit Full Screen' : '⛶ Full Screen';
  }

  btn.addEventListener('click', function () { isFS() ? exitFS() : enterFS(); });

  /* Click par fullscreen (browser ko user gesture chahiye) */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#toolBody button');
    if (!b) return;
    var goTest = b.dataset.t === 'test' || b.dataset.m === 'test' || b.id === 'ppgo';
    var goOther = (b.closest('#lt') && b.dataset.t && b.dataset.t !== 'test') || b.dataset.m === 'sheet';
    if (goTest) enterFS(); else if (goOther) exitFS();
    setTimeout(sync, 60);
  }, true);

  /* Tool se bahar jaate hi fullscreen band */
  window.addEventListener('hashchange', function () {
    setTimeout(function () {
      if (testOpen()) { if (!isFS()) enterFS(); } else exitFS();
      sync();
    }, 250);
  });

  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  sync();
})();
