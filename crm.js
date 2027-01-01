// Calls CRM for admin.html (owner only, Firestore collection "crmLeads")
const $ = id => document.getElementById(id);
const STAGES = ['Info','Invite','Shortlist Call','Catch Up','Plan on Table','Plan on Zoom','New Number','Closing Call'];
const COLOR = { Hot:'#e5604f', Warm:'#d99a2b', Cold:'#4a90d9' };
const HC = Object.fromEntries(STAGES.map((s, i) => [s, ['#3b82f6','#9b5cf6','#06b6d4','#22b465','#f97316','#6366f1','#8b95a7','#d4a72c'][i]]));
const badge = s => `<span class="chip" style="--c:${HC[s]}">${esc(s)}</span>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0,10); };
const dmy = s => s.split('-').reverse().join('-');
const nice = s => new Date(s + 'T00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const person = r => `<button type="button" class="who" data-p="${r.id}">${esc(r.name)}</button>`;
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
#crm-root .chip,#c-prof .chip{display:inline-block;padding:3px 10px;border-radius:99px;font-weight:600;font-size:.78rem;color:var(--c);background:color-mix(in srgb,var(--c) 16%,transparent)}
#crm-root .tracks{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
#crm-root .track{display:block;text-align:left;font:inherit;cursor:pointer;color:var(--text);padding:12px;border-radius:12px;border:1px solid var(--line);border-left:4px solid var(--c);background:color-mix(in srgb,var(--c) 12%,transparent)}
#crm-root .track.on{border-color:var(--c);box-shadow:0 0 0 2px var(--c)}
#crm-root .track b{display:block;font-size:1.7rem;color:var(--c)}
#crm-root .track small{display:block;color:var(--muted);font-size:.74rem;margin-top:2px}
@container (max-width:760px){#crm-root .tracks{grid-template-columns:1fr 1fr}#crm-root .duo{grid-template-columns:1fr}#crm-root .kpis{grid-template-columns:1fr 1fr}}
</style>
<div class="ph"><div><h2>Calls CRM</h2><p>Stage chuno, entry dalo, date ke hisaab se dekho.</p></div><button id="c-xl" type="button" class="btn">Excel export (all records)</button></div>
<p id="c-lock" class="u-note">Pehle <a href="#users">Registered users</a> section me owner account se sign in karo.</p>
<div id="c-app" hidden>
<div id="c-dash" class="kpis"></div>
<div class="card"><h2>Headline tracking</h2><div id="c-split" class="tracks"></div></div>
<div class="card"><h2>Pending follow-ups</h2><div id="c-fups" style="overflow:auto;max-height:280px"></div></div>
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
<div id="c-wait" style="overflow:auto;max-height:300px;margin-top:12px"></div>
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
  $('c-split').innerHTML = STAGES.map(s => { const a = all.filter(r => r.stage === s);
    const zones = Object.keys(COLOR).map(z => `<span style="color:${COLOR[z]}">${z} ${a.filter(r => r.zone === z).length}</span>`).join(' ');
    return `<button type="button" class="track ${s === stage ? 'on' : ''}" data-s="${s}" style="--c:${HC[s]}"><span>${s}</span><b>${a.length}</b><small>Aaj: ${rows.filter(r => r.stage === s && r.date === today()).length}, Follow-up pending: ${rows.filter(r => r.stage === s && r.follow && !r.done).length}</small><small>${zones}</small></button>`; }).join('');
  const due = rows.filter(r => r.follow && !r.done).sort((a, b) => a.follow.localeCompare(b.follow)), now = today();
  $('c-fups').innerHTML = due.length ? table(['Follow-up', 'Status', 'Name', 'Mobile', 'Headline', 'Action'], due.map(r => [dmy(r.follow),
    r.follow < now ? '<b style="color:var(--redtxt)">Overdue</b>' : r.follow === now ? '<b style="color:var(--gt)">Aaj</b>' : 'Aane wala',
    person(r), `<a href="tel:${esc(r.mobile)}">${esc(r.mobile)}</a>`, badge(r.stage),
    `<button type="button" class="btn" data-done="${r.id}">Done</button>`])) : '<p class="u-note">Koi follow-up pending nahi.</p>';
}
function waiting() {
  if (stage === 'All') return void ($('c-wait').innerHTML = '');
  const key = r => r.mobile.slice(-10), done = new Set(rows.filter(r => r.stage === stage).map(key)), people = new Map();
  rows.forEach(r => { if (!done.has(key(r)) && (!people.has(key(r)) || r.stage === 'Info')) people.set(key(r), r); });
  const q = $('c-q').value.trim().toLowerCase();
  const list = [...people.values()].filter(r => (r.name + ' ' + r.mobile).toLowerCase().includes(q));
  $('c-wait').innerHTML = list.length ? `<p class="u-note">${stage} me abhi add nahi hue contacts (${list.length})</p>` + table(['Date', 'Name', 'Mobile', 'Kahan se', 'Action'],
    list.map(r => [nice(r.date), person(r), esc(r.mobile), badge(r.stage), `<button type="button" class="btn" data-add="${r.id}">${stage} me add karo</button>`])) : '';
}
function render() {
  renderTop();
  waiting();
  $('c-tabs').innerHTML = ['All', ...STAGES].map(s => `<button type="button" class="btn" data-s="${s}" style="border-color:${HC[s] || 'var(--gold)'}!important;${s === stage ? `background:${HC[s] || 'var(--gold)'}!important;color:#08101f!important;font-weight:700` : ''}">${s} (${rows.filter(r => (s === 'All' || r.stage === s) && inRange(r)).length})</button>`).join('');
  const list = shown(); $('c-rbox').hidden = $('c-head').value !== 'Info';
  $('c-list').innerHTML = list.length ? table(['Sr.', 'Date', 'Name', 'Mobile', 'Headline', 'Zone', 'Response', 'Follow-up', 'Action'],
    list.map((r, i) => [String(i + 1).padStart(3, '0'), nice(r.date), person(r), `<a href="tel:${esc(r.mobile)}">${esc(r.mobile)}</a>`, badge(r.stage), `<span class="chip" style="--c:${COLOR[r.zone]}">${esc(r.zone)}</span>`, r.stage === 'Info' ? esc(r.response) : '—', r.follow ? dmy(r.follow) + (r.done ? ' (done)' : '') : '-',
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
  data.pnote = old?.pnote || rows.find(r => r.mobile.slice(-10) === mobile.slice(-10) && r.pnote)?.pnote || '';
  data.done = old?.follow === data.follow && !!old.done;
  const low = t => t.trim().toLowerCase();
  const same = r => key(r.mobile) === key(mobile) || low(r.name) === low(name);
  const unchanged = old && old.stage === head && key(old.mobile) === key(mobile) && low(old.name) === low(name);
  const dups = unchanged ? [] : rows.filter(r => r.id !== editId && r.stage === head && same(r));
  if (dups.length && !confirm(`${head} me ye naam ya number pehle se hai:\n${dups.slice(0, 5).map(r => `${r.name}, ${r.mobile}, ${nice(r.date)}`).join('\n')}\n\nPhir bhi save karein?`)) return;
  $('c-save').disabled = true;
  try {
    if (editId) await F.updateDoc(F.doc(db, 'crmLeads', editId), data);
    else await F.addDoc(F.collection(db, 'crmLeads'), { ...data, created: Date.now() });
    if (prev && key(prev.mobile) === key(mobile) && prev.follow) await F.updateDoc(F.doc(db, 'crmLeads', prev.id), { done: true });
    reset(); say('Saved.');
  } catch (err) { say('Save nahi hua: ' + err.message, true); }
  $('c-save').disabled = false;
};
$('c-wait').onclick = e => {
  const b = e.target.closest('[data-add]'); if (!b) return;
  const r = rows.find(x => x.id === b.dataset.add), target = stage;
  reset(); fill(r); from = r; $('c-head').value = target; render();
  say(`Details bhar di hain, Save dabao.`); $('c-form').scrollIntoView();
};
$('c-mob').addEventListener('input', () => {
  const m = $('c-mob').value.replace(/\D/g, ''); if (m.length < 10 || $('c-name').value) return;
  const r = rows.find(x => x.mobile.slice(-10) === m.slice(-10)); if (r) fill(r);
});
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

// ---- Contact profile ----
const ICON = { 'Info':'ℹ️', 'Invite':'✉️', 'Shortlist Call':'📞', 'Catch Up':'☕', 'Plan on Table':'🗓️', 'Plan on Zoom':'💻', 'New Number':'📱', 'Closing Call':'🤝' };
let open = '';
$('crm-root').insertAdjacentHTML('beforeend', `<style>
#crm-root .who{background:none;border:0;padding:0;color:var(--gt);font:inherit;font-weight:700;cursor:pointer;text-decoration:underline}
#c-prof{width:min(1000px,96vw);max-height:92vh;border:0;border-radius:18px;padding:20px;background:#f5f7fb;color:#14213a;overflow:auto}
#c-prof::backdrop{background:rgba(3,10,25,.7)}
#c-prof h2{color:#14213a!important;margin:0 0 14px!important;font-size:1.15rem!important}
#c-prof .cols2{display:grid;grid-template-columns:1.6fr 1fr;gap:20px;align-items:start}
#c-prof .box{background:#fff;border-radius:14px;padding:18px;box-shadow:0 6px 22px rgba(20,40,80,.1)}
#c-prof .ev{display:grid;grid-template-columns:84px 44px 1fr;gap:12px;margin-bottom:12px;--d:#aab4c5}
#c-prof .when{text-align:right;font-size:.8rem;color:#6b7890;border-right:2px solid #dde3ee;padding-right:12px;position:relative}
#c-prof .when::after{content:"";position:absolute;right:-8px;top:14px;width:10px;height:10px;border-radius:50%;background:var(--d);border:2px solid #fff}
#c-prof .ic{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:#fff;box-shadow:0 4px 12px rgba(20,40,80,.14)}
#c-prof details{background:#fff;border:1px solid #e3e8f2;border-radius:12px;padding:12px 14px;font-size:.86rem;line-height:1.8}
#c-prof details[open]{background:#eef5ff;border-color:#86b4f5}
#c-prof summary{cursor:pointer;font-weight:700}
#c-prof .tag{display:inline-block;margin-left:8px;padding:0 8px;border-radius:6px;font-size:.74rem;background:#e2efff;color:#1c5fc4}
#c-prof dl{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0}
#c-prof dt{font-size:.76rem;color:#6b7890}
#c-prof dd{margin:0;font-weight:600}
#c-prof .av2{width:64px;height:64px;border-radius:14px;display:grid;place-items:center;background:#7b74e8;color:#fff;font-size:1.4rem;font-weight:700;margin-bottom:10px}
#c-prof textarea{background:#f7f9fd!important;color:#14213a!important;border:1px solid #dde3ee!important;margin:4px 0 8px}
#c-prof label{color:#6b7890!important}
#c-prof .go{border:0;border-radius:9px;padding:10px 16px;background:#1c6fe0;color:#fff;font:inherit;font-weight:700;cursor:pointer}
#c-prof .x{float:right;background:#e6ebf4;color:#14213a}
@media(max-width:700px){#c-prof .cols2{grid-template-columns:1fr}#c-prof .ev{grid-template-columns:64px 1fr}#c-prof .ic{display:none}}
</style>
<dialog id="c-prof" aria-label="Contact profile"><button type="button" class="go x" id="p-x">Close</button>
<div class="cols2"><div><h2>Activity Timeline</h2><div id="p-line"></div><button type="button" class="go" id="p-log">+ Log Activity</button></div>
<div class="box"><div id="p-info"></div><label for="p-note">Personal notes</label><textarea id="p-note" rows="4" maxlength="2000"></textarea><button type="button" class="go" id="p-save">Save notes</button> <span id="p-msg" role="status"></span></div></div></dialog>`);

const history = () => { const base = rows.find(r => r.id === open); return base ? rows.filter(r => r.mobile.slice(-10) === base.mobile.slice(-10)).sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created) : []; };
function profile() {
  const h = history(); if (!h.length) return $('c-prof').close();
  const last = h.at(-1), resp = h.findLast(r => r.response)?.response || '—';
  const due = h.filter(r => r.follow && !r.done).sort((a, b) => a.follow.localeCompare(b.follow));
  const time = r => new Date(r.created).toLocaleDateString('en-CA') === r.date ? new Date(r.created).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) + '<br>' : '';
  const ev = (when, icon, color, body) => `<div class="ev" style="--d:${color}"><div class="when">${when}</div><div class="ic" style="border-bottom:3px solid ${color}">${icon}</div>${body}</div>`;
  $('p-line').innerHTML = h.map(r => ev(time(r) + nice(r.date), ICON[r.stage], HC[r.stage],
    `<details ${r === last ? 'open' : ''}><summary>${esc(r.stage)}${r === last ? '<span class="tag">Latest</span>' : ''}</summary>Zone: ${esc(r.zone)}<br>Response: ${esc(r.response || '—')}<br>Follow-up: ${r.follow ? nice(r.follow) + (r.done ? ' (done)' : '') : '—'}</details>`)).join('')
    + due.map(r => ev(nice(r.follow), '🔔', '#f0a91e', `<details><summary>Follow-up<span class="tag">${r.follow < today() ? 'Overdue' : 'Upcoming'}</span></summary>${esc(r.stage)} ke baad</details>`)).join('');
  const item = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  $('p-info').innerHTML = `<div class="av2">${esc(last.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</div><h2>${esc(last.name)}</h2><a href="tel:${esc(last.mobile)}">${esc(last.mobile)}</a>
    <dl>${item('Current zone', `<span style="color:${COLOR[last.zone]}">${esc(last.zone)}</span>`)}${item('Latest headline', badge(last.stage))}${item('Response', esc(resp))}${item('Next follow-up', due[0] ? nice(due[0].follow) : '—')}${item('Previous activities', h.length - 1)}${item('First contact', nice(h[0].date))}</dl>`;
}
$('crm-root').addEventListener('click', e => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  open = b.dataset.p; $('p-msg').textContent = '';
  $('p-note').value = history().find(r => r.pnote)?.pnote || '';
  profile(); $('c-prof').showModal();
});
$('p-x').onclick = () => $('c-prof').close();
$('p-save').onclick = async () => {
  const pnote = $('p-note').value.trim();
  try { await Promise.all(history().map(r => F.updateDoc(F.doc(db, 'crmLeads', r.id), { pnote }))); $('p-msg').textContent = 'Saved.'; }
  catch (err) { $('p-msg').textContent = 'Save nahi hua: ' + err.message; }
};
$('p-log').onclick = () => {
  const last = history().at(-1); $('c-prof').close();
  reset(); fill(last); from = last; render(); $('c-form').scrollIntoView();
};

reset();
const base = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-';
const [A, Au, Fs] = await Promise.all(['app','auth','firestore'].map(n => import(base + n + '.js')));
const app = A.getApps().some(a => a.name === 'admin') ? A.getApp('admin') : A.initializeApp(window.FIREBASE_CONFIG, 'admin'); // shares users.js sign-in
F = Fs; db = Fs.getFirestore(app);
Au.onAuthStateChanged(Au.getAuth(app), user => {
  $('c-lock').hidden = !!user; $('c-app').hidden = !user;
  stop?.(); stop = null; rows = [];
  if (!user) $('c-prof').close();
  if (user) render();
  if (user) stop = Fs.onSnapshot(Fs.collection(db, 'crmLeads'), snap => {
    rows = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
    render(); if ($('c-prof').open) profile();
  }, err => say('Data load nahi hua (Firestore rules check karo): ' + err.message, true));
});

