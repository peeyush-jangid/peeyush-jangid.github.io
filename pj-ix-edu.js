/* ===== Student & Education + Career & Job tools ===== */
(function () {
  const X = IX, E = 'edu', C = 'career';
  const quizUI = (out, qs) => {
    let score = 0, done = 0;
    out.innerHTML = qs.map((q, i) => `<div class="card" data-i="${i}"><b>${i + 1}. ${esc(q.q)}</b>${q.o.map((o, j) => `<button type="button" data-j="${j}" style="display:block;width:100%;text-align:left;margin-top:6px;padding:9px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;cursor:pointer">${esc(o)}</button>`).join('')}<p class="note" hidden>${esc(q.e || '')}</p></div>`).join('') + '<h3 data-score></h3>';
    out.onclick = e => {
      const b = e.target.closest('[data-j]'); if (!b) return;
      const card = b.closest('[data-i]'), q = qs[card.dataset.i]; if (card.dataset.done) return;
      card.dataset.done = 1; done++;
      if (+b.dataset.j === +q.a) score++; else b.style.background = '#fee2e2';
      card.querySelector(`[data-j="${+q.a}"]`).style.background = '#dcfce7';
      card.querySelector('.note').hidden = false;
      out.querySelector('[data-score]').textContent = `Score: ${score}/${done}` + (done === qs.length ? ' (complete)' : '');
    };
  };

  X.aiTool(E, 'study-planner', '📅', 'AI Study Planner', 'Personalized day-wise timetable', {
    fields: [['goal', 'Exam / goal'], ['subjects', 'Subjects and topics', 'area'], ['days', 'Days left', 'num', 30], ['hours', 'Hours per day', 'num', 4], ['weak', 'Weak areas']],
    task: 'You are a study planner. Make a realistic day-wise (or week-wise if more than 21 days) timetable as a Markdown table, with more time for weak areas, revision slots and mock tests.'
  });
  X.simple(E, 'exam-readiness', '🎯', 'Exam Readiness Analyzer', 'Preparation score and what to improve', {
    fields: [['syl', 'Syllabus completed (%)', 'num', 60], ['mock', 'Average mock score (%)', 'num', 55], ['rev', 'Revisions done', 'num', 1], ['pyq', 'Previous year papers solved', 'num', 3], ['days', 'Days left', 'num', 30]],
    button: 'Check readiness',
    run: (v, out) => {
      const clamp = n => Math.max(0, Math.min(100, n));
      const parts = [['Syllabus (35%)', clamp(v.syl), .35], ['Mock tests (35%)', clamp(v.mock), .35], ['Revision (15%)', clamp(v.rev * 100 / 3), .15], ['Past papers (15%)', clamp(v.pyq * 10), .15]];
      const score = Math.round(parts.reduce((a, p) => a + p[1] * p[2], 0)), low = parts.slice().sort((a, b) => a[1] - b[1])[0];
      out.innerHTML = X.kpi([['Preparation score', score + '/100'], ['Level', score >= 75 ? 'Ready' : score >= 50 ? 'Almost there' : 'Needs work'], ['Focus first', low[0].split(' (')[0]], ['Syllabus per day needed', v.days > 0 ? ((100 - clamp(v.syl)) / v.days).toFixed(1) + '%' : '—']]) + X.bars(parts.map(p => [p[0], Math.round(p[1])]), '%') + '<p class="note">Ye ek simple weighted estimate hai, result ki guarantee nahi.</p>';
    }
  });
  X.simple(E, 'weak-topics', '🔍', 'Weak Topic Detector', 'Find weak topics from your marks', {
    fields: [['data', 'One per line: Topic, marks obtained, total marks', 'area', 'Algebra, 12, 25\nGeometry, 20, 25\nAlgebra, 10, 25']],
    button: 'Analyze',
    run: (v, out) => {
      const m = {};
      X.pairs(v.data).forEach(([t, a, b]) => { if (t && +b > 0) { m[t] = m[t] || [0, 0]; m[t][0] += +a || 0; m[t][1] += +b; } });
      const r = Object.entries(m).map(([t, [a, b]]) => [t, Math.round(a / b * 100)]).sort((a, b) => a[1] - b[1]);
      if (!r.length) throw new Error('Data sahi format me daalein.');
      out.innerHTML = X.bars(r, '%') + X.table(['Topic', 'Score', 'Status'], r.map(([t, p]) => [t, p + '%', p < 50 ? 'Weak' : p < 75 ? 'Average' : 'Strong']));
    }
  });
  X.aiTool(E, 'paper-analyzer', '📑', 'Question Paper Analyzer', 'Pattern, repeated topics and marks split', {
    fields: [['file', 'Question paper(s) file', 'file', '.pdf,.docx,.txt'], ['text', 'Or paste questions', 'area']],
    task: 'Analyze these exam questions: topic-wise count and marks table, question types, difficulty, repeated themes, and what to prioritise. Base it only on the given paper and do not promise what will be asked.', button: 'Analyze'
  });
  X.simple(E, 'quiz-studio', '❓', 'AI Quiz Studio', 'MCQ tests with score and explanations', {
    fields: [['topic', 'Topic or paste notes', 'area'], ['n', 'Questions', 'select', ['5', '10', '15']], ['level', 'Level', 'select', ['Easy', 'Medium', 'Hard']]],
    button: 'Make quiz',
    run: async (v, out) => {
      if (!v.topic.trim()) throw new Error('Topic likhein.');
      const q = await X.json('Write multiple choice questions as a JSON array of {"q":"","o":["","","",""],"a":0,"e":"short explanation"} where a is the index of the correct option. Use the language of the input.', `${v.n} ${v.level} questions on: ${v.topic.slice(0, 8000)}`);
      const ok = (Array.isArray(q) ? q : []).filter(x => x && x.q && Array.isArray(x.o) && x.o[x.a] !== undefined);
      if (!ok.length) throw new Error('Quiz nahi ban paya.');
      quizUI(out, ok);
    }
  });
  X.tool(E, 'flashcards', '🃏', 'Smart Flashcard Maker', 'Automatic flashcards from your notes', el => {
    X.form(el, {
      fields: [['notes', 'Notes or topic', 'area'], ['file', 'Or a notes file', 'file', '.pdf,.docx,.txt'], ['n', 'Cards', 'select', ['10', '15', '20']]], button: 'Make flashcards',
      run: async (v, out) => {
        const t = v.file ? await X.fileText(v.file) : v.notes;
        if (!t.trim()) throw new Error('Notes ya topic daalein.');
        const c = (await X.json('Make flashcards as a JSON array of {"f":"question or term","b":"short answer"}.', `${v.n} flashcards from:\n${t.slice(0, 9000)}`)).filter(x => x && x.f && x.b);
        if (!c.length) throw new Error('Cards nahi bane.');
        let i = 0, back = false;
        out.innerHTML = '<button type="button" data-c style="width:100%;min-height:170px;padding:20px;border:2px solid #c7d2fe;border-radius:16px;background:#eef2ff;font:inherit;font-size:1.1rem;cursor:pointer"></button><div class="row" style="margin-top:10px"><button type="button" class="btn sm" data-p>Previous</button><span data-n></span><button type="button" class="btn sm" data-x>Next</button><button type="button" class="btn sm" data-d>Export CSV</button></div>';
        const q = s => out.querySelector(s), draw = () => { q('[data-c]').textContent = back ? c[i].b : c[i].f; q('[data-n]').textContent = `${i + 1}/${c.length} (card dabakar palten)`; };
        q('[data-c]').onclick = () => { back = !back; draw(); };
        q('[data-p]').onclick = () => { i = (i + c.length - 1) % c.length; back = false; draw(); };
        q('[data-x]').onclick = () => { i = (i + 1) % c.length; back = false; draw(); };
        q('[data-d]').onclick = () => download(new Blob(['﻿' + X.toCSV(c.map(x => [x.f, x.b]))], { type: 'text/csv' }), 'flashcards.csv');
        draw();
      }
    });
  });
  X.simple(E, 'revision-scheduler', '🔁', 'Revision Scheduler', 'Spaced revision dates with calendar reminders', {
    fields: [['topics', 'Topics (one per line)', 'area'], ['start', 'Study date', 'date', todayStr()], ['gaps', 'Revise after (days)', 'text', '1,3,7,15,30'], ['time', 'Reminder time', 'time', '18:00']],
    button: 'Make schedule',
    run: (v, out) => {
      const gaps = v.gaps.split(',').map(Number).filter(n => n > 0), topics = X.lines(v.topics);
      if (!topics.length || !gaps.length || !v.start) throw new Error('Topics, date aur gaps daalein.');
      const ev = [];
      topics.forEach(t => gaps.forEach((g, i) => ev.push({ date: X.addDays(v.start, g), time: v.time, title: `Revision ${i + 1}: ${t}` })));
      ev.sort((a, b) => a.date.localeCompare(b.date));
      out.innerHTML = '<button type="button" class="btn sm">Add reminders to calendar (.ics)</button>' + X.table(['Date', 'Task'], ev.map(e => [e.date, e.title]));
      out.querySelector('button').onclick = () => X.ics(ev, 'revision');
    }
  });
  X.aiTool(E, 'learning-path', '🗺️', 'Learning Path Builder', 'Step-by-step roadmap for any skill', {
    fields: [['skill', 'What do you want to learn?'], ['level', 'Current level', 'select', ['Beginner', 'Intermediate', 'Advanced']], ['time', 'Hours per week', 'num', 6]],
    task: 'Create a staged learning roadmap with order of topics, practice projects, checkpoints and estimated weeks. Name types of free resources; do not make up links.'
  });
  X.aiTool(E, 'math-lab', '🧮', 'AI Math Lab', 'Equations and problems solved step by step', {
    fields: [['q', 'Problem or equation', 'area']], button: 'Solve',
    task: 'Solve the maths problem step by step in plain text math (no LaTeX), then verify the answer by substitution or a second method.'
  });
  X.aiTool(E, 'assignment-assistant', '📚', 'Assignment Assistant', 'Research questions and a structured outline', {
    fields: [['topic', 'Assignment topic'], ['brief', 'Instructions / word limit', 'area']], web: true,
    task: 'Help the student plan an assignment: key research points, an outline with headings and word budget, and what to verify. Do not write the full assignment.'
  });
  X.simple(E, 'attendance-intelligence', '📈', 'Attendance Intelligence', 'Predict classes you must attend or can skip', {
    fields: [['held', 'Classes held so far', 'num', 40], ['att', 'Classes attended', 'num', 28], ['need', 'Required %', 'num', 75], ['left', 'Classes remaining', 'num', 30]],
    button: 'Predict',
    run: (v, out) => {
      if (!(v.held > 0) || v.att > v.held || !(v.need > 0 && v.need <= 100)) throw new Error('Values check karein.');
      const total = v.held + v.left, req = Math.ceil(v.need / 100 * total - v.att), must = Math.max(0, req);
      out.innerHTML = X.kpi([['Current', (v.att / v.held * 100).toFixed(1) + '%'], ['If you attend all', ((v.att + v.left) / total * 100).toFixed(1) + '%'], ['If you skip all', (v.att / total * 100).toFixed(1) + '%'], must > v.left ? ['Target', 'Not reachable'] : ['Must attend', `${must} of ${v.left}`], ['Can skip', must > v.left ? '0' : String(v.left - must)]]);
    }
  });
  X.simple(E, 'grade-predictor', '🏅', 'Grade Predictor', 'Marks needed for each grade', {
    fields: [['got', 'Weighted marks earned so far (out of the done weight)', 'num', 42], ['done', 'Weight already assessed (%)', 'num', 60]],
    button: 'Show scenarios',
    run: (v, out) => {
      const left = 100 - v.done;
      if (!(v.done >= 0 && left > 0) || v.got > v.done) throw new Error('Marks assessed weight se zyada nahi ho sakte, aur weight 100 se kam ho.');
      out.innerHTML = X.table(['Final target', 'Needed in remaining part'], [90, 80, 70, 60, 50, 40].map(t => { const n = (t - v.got) / left * 100; return [t + '%', n > 100 ? 'Not possible' : n <= 0 ? 'Already secured' : n.toFixed(1) + '%']; }));
    }
  });
  X.tool(E, 'notes-intelligence', '🗂️', 'Notes Intelligence', 'Save notes and search them instantly', el => {
    X.tracker(el, { key: 'notes', fields: [['title', 'Title'], ['tags', 'Tags'], ['body', 'Note', 'area']] });
    X.aiForm(el, 'Ask my notes', { button: 'Ask', fields: [['q', 'Ask a question about your saved notes'], ['kb', 'Notes (auto-filled when empty)', 'area']], task: 'Answer the question only from the notes given. Say if the notes do not cover it.' });
    const box = el.lastElementChild, areas = box.querySelectorAll('textarea'), btn = box.querySelector('.row .btn'), go = btn.onclick;
    btn.onclick = () => { const kb = areas[areas.length - 1]; if (!kb.value.trim()) kb.value = X.store('notes', []).map(n => `## ${n.title}\n${n.body}`).join('\n').slice(0, 9000); return go(); };
  });
  X.tool(E, 'viva-trainer', '🎤', 'AI Viva Trainer', 'Voice-based oral exam practice', el => {
    el.innerHTML = '<div class="card"><div class="form"><label class="fld wide"><span>Subject / topic</span><input id="vt-t"></label><label class="fld"><span>Language</span><select id="vt-l"><option value="en-IN">English</option><option value="hi-IN">Hindi</option></select></label></div><div class="row" style="margin-top:12px"><button type="button" class="btn" id="vt-n">Ask me a question</button></div><h3 id="vt-q" style="margin-top:16px"></h3><label class="fld wide"><span>Your answer (type or speak)</span><textarea id="vt-a" rows="4"></textarea></label><div class="row" style="margin-top:10px"><button type="button" class="btn sm" id="vt-m">🎙 Speak</button><button type="button" class="btn sm" id="vt-c">Check answer</button></div><div id="vt-o"></div><p class="note">Voice Chrome / Edge me best chalta hai. Aapka answer AI server par jata hai.</p></div>';
    const g = i => el.querySelector('#vt-' + i), asked = []; let rec = null;
    CLEANUP = () => { if (rec) rec.abort(); window.speechSynthesis && speechSynthesis.cancel(); };
    g('n').onclick = async () => {
      if (!g('t').value.trim()) return toast('Topic likhein');
      g('q').textContent = 'Soch raha hoon…'; g('o').innerHTML = ''; g('a').value = '';
      try {
        const r = await X.ai('You are a viva examiner. Ask exactly ONE short new question. Output only the question.', `Topic: ${g('t').value}. Language: ${g('l').value}. Do not repeat: ${asked.slice(-8).join(' | ')}`);
        asked.push(r.text); g('q').textContent = r.text;
        if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(r.text); u.lang = g('l').value; speechSynthesis.cancel(); speechSynthesis.speak(u); }
      } catch (e) { g('q').textContent = e.message; }
    };
    g('m').onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return toast('Is browser me voice input nahi hai');
      if (rec) return rec.stop();
      rec = new SR(); rec.lang = g('l').value; rec.continuous = true; g('m').textContent = '■ Stop';
      const base = g('a').value;
      rec.onresult = ev => { g('a').value = (base + ' ' + [...ev.results].map(r => r[0].transcript).join(' ')).trim(); };
      rec.onend = () => { rec = null; g('m').textContent = '🎙 Speak'; };
      rec.onerror = () => toast('Mic allow karein');
      rec.start();
    };
    g('c').onclick = async () => {
      if (!asked.length || !g('a').value.trim()) return toast('Pehle question lein aur answer dein');
      g('o').innerHTML = '<p class="note">Checking…</p>';
      try { const r = await X.ai('You are a viva examiner. Score the answer out of 10, say what was right, what was missing, and give a model answer.', `Question: ${asked[asked.length - 1]}\nStudent answer: ${g('a').value}`); g('o').innerHTML = X.md(r.text); }
      catch (e) { g('o').innerHTML = X.err(e.message); }
    };
  });
  X.aiTool(E, 'skill-gap', '🧩', 'Skill Gap Finder', 'Compare your skills with a goal', {
    fields: [['goal', 'Target role / goal'], ['have', 'Skills you have', 'area']], button: 'Find gaps',
    task: 'Compare the current skills with what the target usually needs. Table: skill, have/missing, priority, how to learn it.'
  });

  /* ---------- Career ---------- */
  X.aiTool(C, 'job-eligibility', '✅', 'Job Eligibility Checker', 'Match your qualification with a job notice', {
    fields: [['job', 'Job description / notification', 'area'], ['me', 'Your education, age, experience, skills', 'area']], button: 'Check',
    task: 'Check eligibility criterion by criterion in a table (requirement, candidate, met / not met / unclear). Never assume a missing detail is met. End with a verdict.'
  });
  X.aiTool(C, 'career-roadmap', '🧭', 'Career Roadmap', 'Career planning with milestones', {
    fields: [['goal', 'Career goal'], ['now', 'Current education / job', 'area'], ['years', 'Time frame (years)', 'num', 3]],
    task: 'Create a milestone-based career roadmap with skills, certifications, experience to gain and checkpoints.'
  });
  X.track(C, 'job-crm', '📋', 'Job Application CRM', 'Track every application and follow-up', {
    fields: [['company', 'Company'], ['role', 'Role'], ['status', 'Status', 'select', ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected']], ['date', 'Applied on', 'date'], ['follow', 'Follow-up date', 'date'], ['notes', 'Notes']],
    summary: r => X.bars(X.count(r, 'status')) + (r.some(x => x.follow && x.follow <= todayStr() && !/Offer|Rejected/.test(x.status)) ? '<p class="err">Kuch follow-ups due hain: ' + esc(r.filter(x => x.follow && x.follow <= todayStr() && !/Offer|Rejected/.test(x.status)).map(x => x.company).join(', ')) + '</p>' : '')
  });
  X.aiTool(C, 'skill-demand', '📊', 'Skill Demand Analyzer', 'Web research on skills in demand', {
    fields: [['q', 'Role or skill (with location)']], web: true, button: 'Research',
    task: 'Using only the web results, summarise demand for this skill or role, related skills asked, and the limits of the evidence.'
  });
  X.tool(C, 'salary-intelligence', '💰', 'Salary Intelligence', 'Compare offers and research pay', el => {
    X.form(el, {
      fields: [['data', 'Offers, one per line: Name, yearly CTC, yearly deductions, monthly travel + rent', 'area', 'Offer A, 600000, 60000, 12000\nOffer B, 540000, 40000, 5000']], button: 'Compare offers',
      run: (v, out) => {
        const r = X.pairs(v.data).filter(a => a.length > 1).map(([n, c, d, m]) => [n, Math.round(((+c || 0) - (+d || 0)) / 12 - (+m || 0))]).sort((a, b) => b[1] - a[1]);
        if (!r.length) throw new Error('Offers daalein.');
        out.innerHTML = '<p class="note">Monthly money left after deductions, travel and rent (tax alag se deductions me jodein):</p>' + X.bars(r, ' ₹');
      }
    });
    X.aiForm(el, 'Salary research', { button: 'Research market pay', web: true, fields: [['q', 'Role, city, experience']], task: 'Report salary ranges found in the web results only, with the source and date for each. Say they are indicative.' });
  });
  X.aiTool(C, 'cover-letter', '✉️', 'Cover Letter Studio', 'Letters customised to the job', {
    fields: [['job', 'Job description', 'area'], ['me', 'Your resume or key points', 'area'], ['file', 'Or resume file', 'file', '.pdf,.docx,.txt'], ['tone', 'Tone', 'select', ['Professional', 'Confident', 'Warm', 'Short']]],
    task: 'Write a one-page cover letter tailored to the job. Use only facts from the candidate details; put [brackets] for anything missing.'
  });
  X.aiTool(C, 'linkedin-analyzer', '💼', 'LinkedIn Profile Analyzer', 'Improve headline, About and experience', {
    fields: [['profile', 'Paste your profile text (or upload the profile PDF)', 'area'], ['file', 'Profile PDF', 'file', '.pdf,.docx,.txt'], ['goal', 'Target role']], button: 'Analyze',
    task: 'Review this LinkedIn profile: score each section, then give rewritten headline, About and experience bullets without adding invented achievements.'
  });
  X.simple(C, 'job-scam-check', '🚨', 'Job Scam Risk Checker', 'Warning signs in a suspicious job message', {
    fields: [['text', 'Paste the job message / email', 'area']], button: 'Check risk',
    run: (v, out) => {
      if (!v.text.trim()) throw new Error('Message paste karein.');
      const rules = [[/(registration|security|processing|training|verification|refundable)\s*(fee|deposit|charge|amount)|pay\s*(₹|rs\.?|inr)\s*\d|deposit money/i, 40, 'Asks for money'], [/otp|cvv|atm pin|upi pin|bank password/i, 40, 'Asks for OTP / PIN / banking details'], [/@(gmail|yahoo|hotmail|outlook|rediffmail)\.com/i, 15, 'Uses a free email address'], [/no interview|without interview|direct (joining|selection)|guaranteed (job|selection)/i, 20, 'Selection without interview or guaranteed job'], [/telegram|whatsapp only|whatsapp (me|us)/i, 15, 'Moves you to chat apps'], [/earn\s*(₹|rs\.?)?\s*\d[\d,]*\s*(per day|daily|\/day)|like (videos|youtube)|typing work|data entry.{0,30}home/i, 30, 'Unrealistic easy earning'], [/urgent|within 24 ?hours|today only|limited seats/i, 10, 'Pressure to act fast'], [/bit\.ly|tinyurl|cutt\.ly|rb\.gy/i, 15, 'Shortened link'], [/aadhaar|pan card|passport copy/i, 10, 'Asks for ID documents early']];
      const hit = rules.filter(r => r[0].test(v.text)), s = Math.min(100, hit.reduce((a, r) => a + r[1], 0));
      out.innerHTML = X.kpi([['Risk score', s + '/100'], ['Level', s >= 50 ? 'High risk' : s >= 20 ? 'Be careful' : 'No common red flags found']]) + (hit.length ? '<ul>' + hit.map(r => `<li>${r[2]}</li>`).join('') + '</ul>' : '') + '<p class="note">Ye sirf keyword check hai. Low score ka matlab job asli hai, aisa nahi. Company ki official website par verify karein aur kabhi paise na dein. Fraud ho to cybercrime.gov.in ya 1930 par report karein.</p>';
    }
  });
  X.aiTool(C, 'career-switch', '🔀', 'Career Switch Planner', 'Plan a move into a new field', {
    fields: [['from', 'Current role and experience', 'area'], ['to', 'Target field / role'], ['months', 'Months available', 'num', 6]], button: 'Plan my switch',
    task: 'Plan the career transition: transferable skills, gaps, month-by-month plan, risks, and entry-level paths.'
  });
})();
