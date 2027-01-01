// Calls CRM for admin.html (owner only, Firestore collection "crmLeads")
const $ = id => document.getElementById(id);
const STAGES = ['Info','Invite','Shortlist Call','Catch Up','Plan on Table','Plan on Zoom','New Number','Closing Call'];
const COLOR = { Hot:'#e5604f', Warm:'#d99a2b', Cold:'#4a90d9' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0,10); };
const dmy = s => s.split('-').reverse().join('-');
const nice = s => new Date(s + 'T00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const say = (m, bad) => { $('c-msg').textContent = m; $('c-msg').style.color = bad ? 'var(--redtxt)' : 'var(--greentxt)'; };
let rows = [], stage = 'All', editId = '', from = null, F, db, stop;

$('crm-root').innerHTML = `
<style>
#crm-root{container-type:inline-size}
#crm-root h2{font-size:1rem!important}
#crm-root .btn,#crm-root .admin-button{text-transform:none!important;letter-spacing:0!important;min-height:0!important;margin:0!important;padding:9px 14px!important;font-size:.84rem!important;border-radius:9px!important}
#crm-root .card{border:1px solid var(--line);border-radius:14px;padding:16px;background:var(--inset);min-width:0;margin-bottom:16px}
#crm-root .card>h2{margin:0 0 12px!important}
#crm-root .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}
#crm-root .kpi{border:1px solid var(--line);border-top:3px solid var(--c);border-radius:12px;padding:14px 16px;background:linear-gradient(160deg,color-mix(in srgb,var(--c) 18%,transparent),transparent 70%)}
#crm-root .kpi small{color:var(--muted)}
#crm-root .kpi b{display:block;font-size:2rem;line-height:1.2;color:var(--text)}
#crm-root .duo{display:grid;grid-template-columns:1.4fr 1fr;gap:16px}
#crm-root .pipe{display:grid;grid-template-columns:110px 1fr 28px;gap:10px;align-items:center;width:100%;background:none;border:0;padding:5px 0;color:var(--text);font:inherit;font-size:.82rem;text-align:left;cursor:pointer}
#crm-root .bar{display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--hover)}
#crm-root table{font-variant-numeric:tabular-nums}
#crm-root th{color:var(--muted);font-weight:600;background:var(--card2)}
#crm-root tr:hover td{background:var(--hover)}
#crm-root td .btn{padding:5px 10px!important;font-size:.78rem!important}
#crm-root .chip{display:inline-block;padding:3px 10px;border-radius:99px;font-weight:600;font-size:.78rem;color:var(--c);background:color-mix(in srgb,var(--c) 16%,transparent)}
@container (max-width:760px){#crm-root .duo{grid-template-columns:1fr}#crm-root .kpis{grid-template-columns:1fr 1fr}}
</style>
<div class="ph"><div><h2>Calls CRM</h2><p>Stage chuno, entry dalo, date ke hisaab se dekho.</p></div><button id="c-xl" type="button" class="btn">Excel export (all records)</button></div>
<p id="c-lock" class="u-note">Pehle <a href="#users">Registered users</a> section me owner account se sign in karo.</p>
<div id="c-app" hidden>
<div id="c-dash" class="kpis"></div>
<div class="duo"><div class="card"><h2>Activity pipeline</h2><div id="c-split"></div></div>
<div class="card"><h2>Pending follow-ups</h2><div id="c-fups" style="overflow:auto;max-height:280px"></div></div></div>
<h2 style="margin:0 0 10px!important">Activity Categories</h2>
<div id="c-tabs" class="row-btns" style="margin:0 0 14px"></div>
<div class="card"><h2>New entry</h2><form id="c-form" class="g2">
 <div class="full"><label for="c-head">Headline (activity)</label><select id="c-head">${STAGES.map(s => `<option>${s}</option>`).join('')}</select></div>
 <div><label for="c-date">Date</label><input id="c-date" type="date" required></div>
 <div><label for="c-name">Name</label><input id="c-name" required maxlength="80"></div>
 <div><label for="c-mob">Mobile number</label><input id="c-mob" type="tel" required maxlength="16"></div>
 <div><label for="c-zone">Zone</label><select id="c-zone"><option>Hot</option><option>Warm</option><option>Cold</option></select></div>
 <div id="c-rbox"><label for="c-resp">Response</label><select id="c-resp"><option>A</option><option>B</option><option>C</option></select></div>
 <div><label for="c-fu">Next follow-up date (optional)</label><input id="c-fu" type="date"></div>
 <div class="full row-btns" style="margin:0"><button class="admin-button" id="c-save">Save entry</button><button type="button" class="btn" id="c-cancel">Clear</button><span id="c-msg" role="status"></span></div>
</form></div>
<div class="card"><h2>Entries</h2>
<div class="g2">
 <div><label for="c-from">From date</label><input id="c-from" type="date"></div><div><label for="c-to">To date</label><input id="c-to" type="date"></div>
 <div><label for="c-fz">Zone filter</label><select id="c-fz"><option value="">All zones</option><option>Hot</option><option>Warm</option><option>Cold</option></select></div>
 <div><label for="c-q">Search</label><input id="c-q" placeholder="Name ya mobile"></div>
</div>
<div id="c-list" style="overflow-x:auto;margin-top:12px"></div>
</div>
<div class="card"><h2>Date-wise report</h2>
<div id="c-report" style="overflow-x:auto"></div></div>
</div>`;

const inRange = r => (!$('c-from').value || r.date >= $('c-from').value) && (!$('c-to').value || r.date <= $('c-to').value);
const shown = () => { const q = $('c-q').value.trim().toLowerCase(), z = $('c-fz').value;
  return rows.filter(r => (stage === 'All' || r.stage === stage) && inRange(r) && (!z || r.zone === z) && (r.name + ' ' + r.mobile).toLowerCase().includes(q)); };
const table = (head, body) => `<table style="width:100%;border-collapse:collapse;font-size:.88rem;white-space:nowrap"><tr>${head.map(h => `<th style="text-align:left;padding:8px;border-bottom:1px solid var(--gline)">${h}</th>`).join('')}</tr>${body.map(c => `<tr>${c.map(v => `<td style="padding:8px;border-bottom:1px solid var(--line)">${v}</td>`).join('')}</tr>`).join('')}</table>`;

function renderTop() {
  const all = rows.filter(inRange), count = (k, v) => all.filter(r => r[k] === v).length;
  $('c-dash').innerHTML = [['Total entries', all.length, 'var(--gold)'], ...Object.keys(COLOR).map(z => [z + ' leads', count('zone', z), COLOR[z]])]
    .map(([n, v, c]) => `<div class="kpi" style="--c:${c}"><small>${n}</small><b>${v}</b></div>`).join('');
  const max = Math.max(1, ...STAGES.map(s => count('stage', s)));
  $('c-split').innerHTML = STAGES.map(s => { const a = all.filter(r => r.stage === s);
    const parts = Object.keys(COLOR).map(z => [z, a.filter(r => r.zone === z).length]);
    return `<button type="button" class="pipe" data-s="${s}" title="${parts.map(p => p.join(': ')).join(', ')}"><span>${s}</span><span class="bar">${parts.map(([z, n]) => `<i style="width:${n / max * 100}%;background:${COLOR[z]}"></i>`).join('')}</span><b>${a.length}</b></button>`; }).join('');
  const due = rows.filter(r => r.follow && !r.done).sort((a, b) => a.follow.localeCompare(b.follow)), now = today();
  $('c-fups').innerHTML = due.length ? table(['Follow-up', 'Status', 'Name', 'Mobile', 'Headline', 'Action'], due.map(r => [dmy(r.follow),
    r.follow < now ? '<b style="color:var(--redtxt)">Overdue</b>' : r.follow === now ? '<b style="color:var(--gt)">Aaj</b>' : 'Aane wala',
    esc(r.name), `<a href="tel:${esc(r.mobile)}">${esc(r.mobile)}</a>`, esc(r.stage),
    `<button type="button" class="btn" data-done="${r.id}">Done</button>`])) : '<p class="u-note">Koi follow-up pending nahi.</p>';
}
function render() {
  renderTop();
  $('c-tabs').innerHTML = ['All', ...STAGES].map(s => `<button type="button" class="btn ${s === stage ? 'gold' : ''}" data-s="${s}">${s} (${rows.filter(r => (s === 'All' || r.stage === s) && inRange(r)).length})</button>`).join('');
  const list = shown(); $('c-rbox').hidden = $('c-head').value !== 'Info';
  $('c-list').innerHTML = list.length ? table(['Sr.', 'Date', 'Name', 'Mobile', 'Headline', 'Zone', 'Response', 'Follow-up', 'Action'],
    list.map((r, i) => [String(i + 1).padStart(3, '0'), nice(r.date), esc(r.name), `<a href="tel:${esc(r.mobile)}">${esc(r.mobile)}</a>`, esc(r.stage), `<span class="chip" style="--c:${COLOR[r.zone]}">${esc(r.zone)}</span>`, r.stage === 'Info' ? esc(r.response) : '—', r.follow ? dmy(r.follow) + (r.done ? ' (done)' : '') : '-',
      ['next','edit','del'].filter(a => a !== 'next' || r.stage !== STAGES.at(-1)).map(a => `<button type="button" class="btn" data-a="${a}" data-id="${r.id}">${{next:'Next stage',edit:'Edit',del:'Delete'}[a]}</button>`).join(' ')])) : '<p class="u-note">Koi entry nahi. Upar form se add karo.</p>';
  const dates = [...new Set(rows.filter(inRange).map(r => r.date))].sort().reverse();
  $('c-report').innerHTML = table(['Date', ...STAGES, 'Total'], dates.map(d => { const day = rows.filter(r => r.date === d);
    return [dmy(d), ...STAGES.map(s => day.filter(r => r.stage === s).length), day.length]; }));
}
function reset() { editId = ''; from = null; $('c-form').reset(); $('c-date').value = today(); $('c-head').value = stage === 'All' ? 'Info' : stage; $('c-save').textContent = 'Save entry'; }
function fill(r) { $('c-name').value = r.name; $('c-mob').value = r.mobile; $('c-zone').value = r.zone; if (r.response) $('c-resp').value = r.response; }

$('c-split').onclick = $('c-tabs').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { stage = b.dataset.s; reset(); say(''); render(); } };
['c-from','c-to','c-fz','c-q'].forEach(id => $(id).addEventListener('input', render));
$('c-fups').onclick = e => { const b = e.target.closest('[data-done]'); if (b) F.updateDoc(F.doc(db, 'crmLeads', b.dataset.done), { done: true }).catch(err => say(err.message, true)); };
$('c-head').onchange = render;
$('c-cancel').onclick = () => { reset(); say(''); };
$('c-form').onsubmit = async e => {
  e.preventDefault();
  const mobile = $('c-mob').value.replace(/[\s-]/g, ''), name = $('c-name').value.trim();
  if (!name || !/^\+?\d{10,15}$/.test(mobile)) return say('Naam aur sahi mobile number (10 digit) dalo.', true);
  const head = $('c-head').value;
  const data = { stage: head, date: $('c-date').value, name, mobile, zone: $('c-zone').value, response: head === 'Info' ? $('c-resp').value : '', follow: $('c-fu').value };
  const key = m => m.slice(-10), old = rows.find(r => r.id === editId), prev = from;
  data.done = old?.follow === data.follow && !!old.done;
  const dups = rows.filter(r => r.id !== editId && key(r.mobile) === key(mobile));
  const expected = prev && key(prev.mobile) === key(mobile) && !dups.some(r => r.stage === head);
  const unchanged = old && key(old.mobile) === key(mobile);
  if (dups.length && !expected && !unchanged && !confirm(`Ye number pehle se hai:\n${dups.slice(0, 5).map(r => `${r.name}, ${r.stage}, ${dmy(r.date)}`).join('\n')}\n\nPhir bhi save karein?`)) return;
  $('c-save').disabled = true;
  try {
    if (editId) await F.updateDoc(F.doc(db, 'crmLeads', editId), data);
    else await F.addDoc(F.collection(db, 'crmLeads'), { ...data, created: Date.now() });
    if (prev && key(prev.mobile) === key(mobile) && prev.follow) await F.updateDoc(F.doc(db, 'crmLeads', prev.id), { done: true });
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
  const target = next ? STAGES[STAGES.indexOf(r.stage) + 1] : r.stage;
  if (stage !== 'All') stage = target;
  reset(); fill(r); $('c-head').value = target;
  if (next) from = r; else $('c-fu').value = r.follow || '';
  if (!next) { editId = r.id; $('c-date').value = r.date; $('c-save').textContent = 'Update entry'; }
  say(next ? `${target} ke liye details bhar di hain, Save dabao.` : ''); render(); $('c-form').scrollIntoView();
};
$('c-xl').onclick = () => {
  if (!rows.length) return say('Export ke liye koi record nahi hai.', true);
  const save = () => {
    const X = window.XLSX, book = X.utils.book_new();
    const data = rows.map((r, i) => ({ 'Sr no': i + 1, Date: dmy(r.date), Headline: r.stage, Name: r.name, Mobile: r.mobile, Zone: r.zone, Response: r.response, 'Follow-up': r.follow ? dmy(r.follow) : '', Done: r.done ? 'Yes' : '' }));
    X.utils.book_append_sheet(book, X.utils.json_to_sheet(data), 'CRM');
    X.writeFile(book, `crm-${today()}.xlsx`);
  };
  if (window.XLSX) return save();
  const js = document.createElement('script');
  js.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
  js.onload = save; js.onerror = () => say('Excel library load nahi hui, internet check karo.', true);
  document.head.appendChild(js);
};

reset();
const base = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-';
const [A, Au, Fs] = await Promise.all(['app','auth','firestore'].map(n => import(base + n + '.js')));
const app = A.getApps().some(a => a.name === 'admin') ? A.getApp('admin') : A.initializeApp(window.FIREBASE_CONFIG, 'admin'); // shares users.js sign-in
F = Fs; db = Fs.getFirestore(app);
Au.onAuthStateChanged(Au.getAuth(app), user => {
  $('c-lock').hidden = !!user; $('c-app').hidden = !user;
  stop?.(); stop = null; rows = [];
  if (user) render();
  if (user) stop = Fs.onSnapshot(Fs.collection(db, 'crmLeads'), snap => {
    rows = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
    render();
  }, err => say('Data load nahi hua (Firestore rules check karo): ' + err.message, true));
});
