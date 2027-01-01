// Calls CRM for admin.html (owner only, Firestore collection "crmLeads")
const $ = id => document.getElementById(id);
const STAGES = ['Info','Invite','Shortlist Call','Catch Up','Plan on Table','Plan on Zoom','New Number','Closing Call'];
const COLOR = { Hot:'#e5604f', Warm:'#d99a2b', Cold:'#4a90d9' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0,10); };
const dmy = s => s.split('-').reverse().join('-');
const say = (m, bad) => { $('c-msg').textContent = m; $('c-msg').style.color = bad ? 'var(--redtxt)' : 'var(--greentxt)'; };
let rows = [], stage = 'Info', editId = '', F, db, stop;

$('crm-root').innerHTML = `
<div class="ph"><div><h2>Calls CRM</h2><p>Stage chuno, entry dalo, date ke hisaab se dekho.</p></div><button id="c-csv" type="button" class="btn">Download CSV</button></div>
<p id="c-lock" class="u-note">Pehle <a href="#users">Registered users</a> section me owner account se sign in karo.</p>
<div id="c-app" hidden>
<div id="c-tabs" class="row-btns" style="margin:0 0 14px"></div>
<form id="c-form" class="g2">
 <div><label for="c-date">Date</label><input id="c-date" type="date" required></div>
 <div><label for="c-name">Name</label><input id="c-name" required maxlength="80"></div>
 <div><label for="c-mob">Mobile number</label><input id="c-mob" type="tel" required maxlength="16"></div>
 <div><label for="c-zone">Zone</label><select id="c-zone"><option>Hot</option><option>Warm</option><option>Cold</option></select></div>
 <div id="c-rbox"><label for="c-resp">Response</label><select id="c-resp"><option>A</option><option>B</option><option>C</option></select></div>
 <div class="full row-btns" style="margin:0"><button class="admin-button" id="c-save">Save entry</button><button type="button" class="btn" id="c-cancel">Clear</button><span id="c-msg" role="status"></span></div>
</form>
<h2 style="margin:20px 0 10px!important">Entries</h2>
<div class="g2">
 <div><label for="c-from">From date</label><input id="c-from" type="date"></div><div><label for="c-to">To date</label><input id="c-to" type="date"></div>
 <div><label for="c-fz">Zone filter</label><select id="c-fz"><option value="">All zones</option><option>Hot</option><option>Warm</option><option>Cold</option></select></div>
 <div><label for="c-q">Search</label><input id="c-q" placeholder="Name ya mobile"></div>
</div>
<div id="c-list" style="overflow-x:auto;margin-top:12px"></div>
<h2 style="margin:20px 0 10px!important">Date-wise report</h2>
<div id="c-report" style="overflow-x:auto"></div>
</div>`;

const inRange = r => (!$('c-from').value || r.date >= $('c-from').value) && (!$('c-to').value || r.date <= $('c-to').value);
const shown = () => { const q = $('c-q').value.trim().toLowerCase(), z = $('c-fz').value;
  return rows.filter(r => r.stage === stage && inRange(r) && (!z || r.zone === z) && (r.name + ' ' + r.mobile).toLowerCase().includes(q)); };
const table = (head, body) => `<table style="width:100%;border-collapse:collapse;font-size:.88rem;white-space:nowrap"><tr>${head.map(h => `<th style="text-align:left;padding:8px;border-bottom:1px solid var(--gline)">${h}</th>`).join('')}</tr>${body.map(c => `<tr>${c.map(v => `<td style="padding:8px;border-bottom:1px solid var(--line)">${v}</td>`).join('')}</tr>`).join('')}</table>`;

function render() {
  $('c-tabs').innerHTML = STAGES.map(s => `<button type="button" class="btn ${s === stage ? 'gold' : ''}" data-s="${s}">${s} (${rows.filter(r => r.stage === s && inRange(r)).length})</button>`).join('');
  const info = stage === 'Info', list = shown(); $('c-rbox').hidden = !info;
  $('c-list').innerHTML = list.length ? table(['Sr no', 'Date', 'Name', 'Mobile', 'Zone', ...(info ? ['Response'] : []), 'Action'],
    list.map((r, i) => [i + 1, dmy(r.date), esc(r.name), `<a href="tel:${esc(r.mobile)}">${esc(r.mobile)}</a>`, `<b style="color:${COLOR[r.zone]}">${esc(r.zone)}</b>`, ...(info ? [esc(r.response)] : []),
      ['next','edit','del'].filter(a => a !== 'next' || stage !== STAGES.at(-1)).map(a => `<button type="button" class="btn" data-a="${a}" data-id="${r.id}">${{next:'Next stage',edit:'Edit',del:'Delete'}[a]}</button>`).join(' ')])) : '<p class="u-note">Is stage me koi entry nahi. Upar form se add karo.</p>';
  const dates = [...new Set(rows.filter(inRange).map(r => r.date))].sort().reverse();
  $('c-report').innerHTML = table(['Date', ...STAGES, 'Total'], dates.map(d => { const day = rows.filter(r => r.date === d);
    return [dmy(d), ...STAGES.map(s => day.filter(r => r.stage === s).length), day.length]; }));
}
function reset() { editId = ''; $('c-form').reset(); $('c-date').value = today(); $('c-save').textContent = 'Save entry'; }
function fill(r) { $('c-name').value = r.name; $('c-mob').value = r.mobile; $('c-zone').value = r.zone; if (r.response) $('c-resp').value = r.response; }

$('c-tabs').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { stage = b.dataset.s; reset(); say(''); render(); } };
['c-from','c-to','c-fz','c-q'].forEach(id => $(id).addEventListener('input', render));
$('c-cancel').onclick = () => { reset(); say(''); };
$('c-form').onsubmit = async e => {
  e.preventDefault();
  const mobile = $('c-mob').value.replace(/[\s-]/g, ''), name = $('c-name').value.trim();
  if (!name || !/^\+?\d{10,15}$/.test(mobile)) return say('Naam aur sahi mobile number (10 digit) dalo.', true);
  const data = { stage, date: $('c-date').value, name, mobile, zone: $('c-zone').value, response: stage === 'Info' ? $('c-resp').value : '' };
  $('c-save').disabled = true;
  try {
    if (editId) await F.updateDoc(F.doc(db, 'crmLeads', editId), data);
    else await F.addDoc(F.collection(db, 'crmLeads'), { ...data, created: Date.now() });
    reset(); say('Saved.');
  } catch (err) { say('Save nahi hua: ' + err.message, true); }
  $('c-save').disabled = false;
};
$('c-list').onclick = async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const r = rows.find(x => x.id === b.dataset.id);
  if (b.dataset.a === 'del') {
    if (confirm(`${r.name} ki entry delete karein?`)) F.deleteDoc(F.doc(db, 'crmLeads', r.id)).catch(err => say(err.message, true));
    return;
  }
  const next = b.dataset.a === 'next';
  if (next) stage = STAGES[STAGES.indexOf(stage) + 1];
  reset(); fill(r);
  if (!next) { editId = r.id; $('c-date').value = r.date; $('c-save').textContent = 'Update entry'; }
  say(next ? `${stage} ke liye details bhar di hain, Save dabao.` : ''); render(); $('c-form').scrollIntoView();
};
$('c-csv').onclick = () => {
  const safe = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const out = [['Stage','Sr no','Date','Name','Mobile','Zone','Response'], ...shown().map((r, i) => [r.stage, i + 1, dmy(r.date), r.name, r.mobile, r.zone, r.response])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + out.map(x => x.map(safe).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = `crm-${stage.replace(/ /g, '-')}-${today()}.csv`; a.click();
};

reset();
const base = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-';
const [A, Au, Fs] = await Promise.all(['app','auth','firestore'].map(n => import(base + n + '.js')));
const app = A.getApps().some(a => a.name === 'admin') ? A.getApp('admin') : A.initializeApp(window.FIREBASE_CONFIG, 'admin'); // shares users.js sign-in
F = Fs; db = Fs.getFirestore(app);
Au.onAuthStateChanged(Au.getAuth(app), user => {
  $('c-lock').hidden = !!user; $('c-app').hidden = !user;
  stop?.(); stop = null; rows = [];
  if (user) stop = Fs.onSnapshot(Fs.collection(db, 'crmLeads'), snap => {
    rows = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
    render();
  }, err => say('Data load nahi hua (Firestore rules check karo): ' + err.message, true));
});
