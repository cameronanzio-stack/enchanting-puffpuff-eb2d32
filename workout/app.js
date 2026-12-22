// Loaded: screens, storage and timers. Training logic lives in engine.js.
{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s[0].toUpperCase() + s.slice(1);
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; };
const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fromYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const nice = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- storage: phone first, then synced to the private store ----------
const KEY = 'loaded-v1';
let docs = {}, outbox = {}, col = null, synced = false, flushing = false, sync = 'wait';
try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); docs = j.docs || {}; outbox = j.outbox || {}; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ docs, outbox })); } catch {} };
function save(id, data) {
  if (data) docs[id] = data; else delete docs[id];
  outbox[id] = data ? JSON.stringify(data) : 0; keep(); flush();
}
async function flush() {
  if (flushing || !synced) return; flushing = true;
  for (let id; (id = Object.keys(outbox)[0]);) {
    const v = outbox[id];
    try {
      if (v) await col.doc(id).set(JSON.parse(v)); else await col.doc(id).delete();
      if (outbox[id] === v) delete outbox[id];
      keep(); setSync('ok');
    } catch (e) { setSync(e && e.code === 'quota_exceeded' ? 'full' : 'wait'); setTimeout(flush, 20000); break; }
  }
  flushing = false;
}
function setSync(s) { if (s === sync) return; sync = s; const e = $('#sync'); if (e) e.textContent = syncText(); }
const syncText = () => ({ ok: 'Synced to your account. Open this on any device you sign in to.', wait: 'Saved on this phone. It will sync when the connection is back.', local: 'Saved on this phone only. Sign in to Claude to sync.', full: 'Your storage is full. Delete old sessions to sync again.' }[sync]);
async function connect() {
  if (!window.claude?.use) { setSync('local'); return; }
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const id = user && await user.id();
  if (!db || !id) { setSync('local'); return; }
  col = db.collection('data/users/' + id);
  col.onSnapshot(q => {
    const next = q.metadata.fromCache ? { ...docs } : {};
    q.docs.forEach(d => next[d.id] = JSON.parse(JSON.stringify(d.data())));
    if (outbox.settings && next.settings) outbox.settings = JSON.stringify({ ...next.settings, ...JSON.parse(outbox.settings) });
    for (const k in outbox) if (outbox[k]) next[k] = JSON.parse(outbox[k]); else delete next[k];
    const same = JSON.stringify(Object.entries(next).sort()) === JSON.stringify(Object.entries(docs).sort());
    docs = next; keep();
    if (!q.metadata.fromCache) { setSync(Object.keys(outbox).length ? 'wait' : 'ok'); if (!synced) { synced = true; setTimeout(flush); } }
    if (!A && docs.active) A = docs.active;
    if (!same && !W && !$('#sheet').open && !/INPUT|SELECT/.test(document.activeElement?.tagName)) render();
  }, () => setSync('wait'));
}
addEventListener('online', flush);

const sessions = () => Object.entries(docs).filter(([k]) => k[0] === 's' && k !== 'settings').map(([id, d]) => ({ ...d, id }));
const weights = () => Object.entries(docs).filter(([k]) => k.startsWith('b-')).map(([k, d]) => ({ day: k.slice(2), kg: d.kg })).sort((a, b) => a.day < b.day ? -1 : 1);
const routines = () => Object.entries(docs).filter(([k]) => k.startsWith('r-')).map(([id, d]) => ({ ...d, id })).sort((a, b) => b.at - a.at);
const customs = () => Object.entries(docs).filter(([k]) => k.startsWith('x-')).map(([id, d]) => ({ s: [], cue: [], k: [], r: 2, lo: 8, hi: 15, kg: 10, step: 2.5, ...d, id, p: 'own-' + id }));
const conf = () => ({ place: 'home', mins: 20, bells: [8, 12, 16], kit: {}, ...docs.settings });
const setConf = o => save('settings', { ...docs.settings, ...o });
const kitOf = (p, c = conf()) => (c.kit && c.kit[p]) || (PLACES[p] || PLACES.home).on;
const EX = id => byId(id, customs());
const opts = () => ({ now: Date.now(), bells: conf().bells, customs: customs() });

// ---------- state ----------
let tab = 'today', seed = Math.floor(Date.now() / DAY), plan = null, A = docs.active || null, W = false, draft = null, chartEx = null, sheetFn = null;
const exLabel = (e, t) => {
  const r = [...new Set(t.reps)], lo = Math.min(...r), hi = Math.max(...r);
  return `${t.reps.length} × ${lo === hi ? lo : lo + '–' + hi}${e.t === 'sec' ? ' s' : ''}${t.kg ? `<br><span class="soft sm">${t.kg} kg</span>` : e.u ? '<br><span class="soft sm">each side</span>' : ''}`;
};
const moveRow = (e, right, sub) => `<div class="move"><span class="dot ${e.m}" style="background:var(--${e.m})"></span><div><h3>${esc(e.name)}</h3><p class="soft sm">${sub ?? cap(e.m)}</p></div><div class="aim num">${right}</div></div>`;

// ---------- today ----------
function coach(ss, done) {
  const gap = lastDay(ss, Date.now());
  const low = ['chest', 'back', 'shoulders', 'core', 'legs'].sort((a, b) => done[a] / WEEK[a] - done[b] / WEEK[b])[0];
  if (gap === null) return ['Load the bar', 'Each plate fills as you train that area over seven days. Any session counts, even ten minutes.'];
  if (gap >= 14) return ['Good to have you back', `It has been ${gap} days. Today is shorter and lighter on purpose, so tomorrow is still possible.`];
  if (gap >= 5) return ['Pick it up again', `${gap} days off costs you very little strength. Ten minutes gets you moving.`];
  if (done[low] >= WEEK[low]) return ['The bar is loaded', 'Everything has had its week’s work. Rest, run, or do something for fun.'];
  return [`${cap(low)} ${/s$/.test(low) ? 'need' : 'needs'} some weight`, `${gap === 0 ? 'You trained today.' : gap === 1 ? 'You trained yesterday.' : `Last session ${gap} days ago.`} Your next workout leans that way.`];
}
function makePlan() { const c = conf(); plan = build({ kit: kitOf(c.place), mins: c.mins, ss: sessions(), seed, ...opts() }); }
function vToday() {
  const c = conf(), ss = sessions(), done = weekSets(ss, Date.now()), [h, p] = coach(ss, done);
  if (c.place !== 'run' && !plan) makePlan();
  const o = opts();
  const hero = `<header class="hero"><div class="wrap"><h1>${h}</h1><p>${p}</p>
  <div class="bar" role="img" aria-label="${MUSCLES.map(m => `${m} ${done[m]} of ${WEEK[m]} sets`).join(', ')}">${MUSCLES.map((m, i) => { const f = Math.min(1, done[m] / WEEK[m]); return `<div class="plate" style="grid-column:${i + 2}"><i style="height:${m === 'arms' ? 70 : 100}%"></i><b style="background:var(--${m});height:${done[m] ? Math.max(14, f * (m === 'arms' ? 70 : 100)) : 0}%"></b></div>`; }).join('')}</div>
  <div class="names"><span></span>${MUSCLES.map(m => `<span><b class="num">${done[m]}/${WEEK[m]}</b>${m === 'shoulders' ? 'Shoulder' : cap(m)}</span>`).join('')}<span></span></div></div></header>`;
  const resume = A ? `<section><button class="go" data-a="resume">Resume ${esc(A.title)}</button></section>` : '';
  const where = `<div class="pick"><h2>Where are you?</h2><div class="seg">${[...Object.entries(PLACES).map(([k, v]) => [k, v.name]), ['run', 'Run']].map(([k, n]) => `<button data-a="place" data-v="${k}" aria-pressed="${c.place === k}">${n}</button>`).join('')}</div></div>`;
  if (c.place === 'run') {
    const r = nextRun(ss, Date.now()), runs = ss.filter(s => s.type === 'run').sort((a, b) => b.start - a.start);
    return `${hero}<div class="wrap">${resume}${where}<section><p class="big num">${r.km} km</p><p style="margin:6px 0 16px">${r.why}</p><button class="go" data-a="runlog">Log a run</button></section>
    ${runs.length ? `<section><h2>Recent runs</h2><ul class="list">${runs.slice(0, 6).map(sessionRow).join('')}</ul></section>` : ''}</div>`;
  }
  const kit = kitOf(c.place);
  return `${hero}<div class="wrap">${resume}${where}
  <div class="pick"><h2>How long have you got?</h2><div class="seg">${[10, 20, 30, 45, 60].map(m => `<button data-a="mins" data-v="${m}" aria-pressed="${c.mins === m}">${m}<span class="sm"> min</span></button>`).join('')}</div></div>
  <div class="pick"><h2>What is there?</h2><div class="chips">${PLACES[c.place].kit.map(k => `<button data-a="kit" data-v="${k}" aria-pressed="${kit.includes(k)}">${KIT[k]}</button>`).join('')}</div>
  ${kit.includes('kb') && c.place === 'home' ? `<button class="link sm" data-a="bells">Your bells: ${c.bells.join(', ')} kg. Change</button>` : ''}</div>
  <section><div class="row between"><h2>Your ${c.mins}-minute session</h2><button class="link" data-a="shuffle">Shuffle</button></div>
  <ul class="list">${plan.items.map((it, i) => { const e = EX(it.id), t = target(e, it.sets, ss, o); return `<li><button class="tap" data-a="planswap" data-v="${i}" aria-label="${esc(e.name)}, details and swaps">${moveRow(e, exLabel(e, t), t.up ? 'Step up from last time' : cap(e.m) + (e.src ? ', from your saves' : ''))}</button></li>`; }).join('')}</ul>
  <button class="go" data-a="startplan">Start workout</button></section></div>`;
}

// ---------- routines ----------
function vRoutines() {
  const c = conf(), pl = c.place === 'run' ? 'home' : c.place, mine = routines();
  const card = (r, saved) => `<li><button class="tap" data-a="${saved ? 'opensaved' : 'openroutine'}" data-v="${r.id}"><h3>${esc(r.name)}</h3><p class="soft sm">${saved ? `${r.ex.length} moves, from ${esc(r.by)}` : r.items.map(i => esc(EX(i.id)?.name)).join(', ')}</p></button></li>`;
  return `<div class="wrap" style="padding-top:24px"><h1>Routines</h1><p class="soft" style="margin-top:6px">Open any routine and it swaps moves to suit where you are. Right now: ${PLACES[pl].name.toLowerCase()}.</p>
  <section><div class="row between"><h2>Yours</h2><button class="link" data-a="newroutine">New routine</button></div>${mine.length ? `<ul class="list">${mine.map(r => card(r)).join('')}</ul>` : '<p>None yet. Build one, or save a session you liked from your history.</p>'}</section>
  <section><h2>From your saved posts</h2><ul class="list">${SAVED.map(r => card(r, 1)).join('')}</ul></section>
  <section><div class="row between"><h2>Your own exercises</h2><button class="link" data-a="newex">Add one</button></div>${customs().length ? `<ul class="list">${customs().map(e => `<li class="row between"><div><h3>${esc(e.name)}</h3><p class="soft sm">${cap(e.m)}</p></div><button class="link sm" data-a="delex" data-v="${e.id}">Delete</button></li>`).join('')}</ul>` : '<p class="soft">Anything missing from the library goes here.</p>'}</section></div>`;
}
const routineItems = r => r.items || r.ex.map(id => ({ id, sets: r.sets }));
function sRoutine(r) {
  const c = conf(), pl = PLACES[c.place] ? c.place : 'home', ss = sessions(), o = opts(), items = adapt(routineItems(r), kitOf(pl), ss, o), lost = routineItems(r).length - items.length;
  return () => `<h2>${esc(r.name)}</h2>${r.note ? `<p>${esc(r.note)}</p>` : ''}
  <div class="seg">${Object.entries(PLACES).map(([k, v]) => `<button data-a="rplace" data-v="${k}" data-r="${r.id}" aria-pressed="${pl === k}">${v.name}</button>`).join('')}</div>
  <ul class="list">${items.map(i => { const e = EX(i.id); return `<li>${moveRow(e, exLabel(e, target(e, i.sets, ss, o)), i.from ? 'In place of ' + esc(i.from) : cap(e.m))}</li>`; }).join('')}</ul>
  ${lost ? `<p class="soft sm">${lost} ${lost > 1 ? 'moves have' : 'move has'} no match with this kit and will be left out.</p>` : ''}
  <button class="go" data-a="startroutine" data-v="${r.id}">Start workout</button>
  <div class="row"><button class="alt" data-a="editroutine" data-v="${r.id}">${r.by ? 'Edit a copy' : 'Edit'}</button>${r.by ? '' : `<button class="alt" data-a="delroutine" data-v="${r.id}">Delete</button>`}</div>`;
}
const findRoutine = id => SAVED.find(r => r.id === id) || routines().find(r => r.id === id);
const sEdit = () => `<h2>${draft.id ? 'Edit routine' : 'New routine'}</h2><label>Name<input id="rname" value="${esc(draft.name)}" placeholder="Chest and core" maxlength="60"></label>
  <ul class="list">${draft.items.map((it, i) => `<li class="row between"><div style="flex:1"><h3>${esc(EX(it.id)?.name)}</h3></div>
  <button class="alt" data-a="dsets" data-v="${i}" aria-label="Sets, tap to change">${it.sets} set${it.sets > 1 ? 's' : ''}</button><button class="alt" data-a="dup" data-v="${i}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button><button class="alt" data-a="ddel" data-v="${i}" aria-label="Remove">✕</button></li>`).join('')}</ul>
  <button class="alt" data-a="dadd">Add exercise</button><button class="go" data-a="dsave">Save routine</button>`;
let onPick = null, picks = [];
function sPick(title, list, cb) {
  onPick = cb; picks = list;
  return () => `<h2>${title}</h2><input id="find" type="search" placeholder="Search name or muscle" aria-label="Search exercises"><ul class="list" id="found">${found('')}</ul>`;
}
const found = q => { q = q.toLowerCase(); const l = picks.filter(e => (e.name + ' ' + e.m + ' ' + (e.k || []).map(k => KIT[k]).join(' ')).toLowerCase().includes(q)); return l.map(e => `<li><button class="tap" data-a="picked" data-v="${e.id}">${moveRow(e, '', cap(e.m) + ((e.k || []).length ? ', ' + e.k.map(k => KIT[k].toLowerCase()).join(', ') : ', no kit'))}</button></li>`).join('') || '<li>Nothing matches. Add your own from the Routines tab.</li>'; };

// ---------- guided workout ----------
function begin(title, items, place, circuit, mins) {
  const ss = sessions(), o = opts();
  A = { title, place, kit: kitOf(place), start: Date.now(), circuit: !!circuit, mins: mins || 30, i: 0, ex: items.map(it => newEx(it.id, it.sets, ss, o)) };
  W = true; store(); unlock(); awake(); close(); scrollTo(0, 0); render();
}
function newEx(id, sets, ss = sessions(), o = opts()) { const e = EX(id), t = target(e, sets, ss, o); return { id, why: t.why, rir: null, sets: t.reps.map(n => ({ kg: t.kg, n, done: false })) }; }
const store = () => save('active', JSON.parse(JSON.stringify(A)));
const nextSet = x => x.sets.findIndex(s => !s.done);
const exDone = x => nextSet(x) < 0;
function vWork() {
  const x = A.ex[A.i], e = EX(x.id) || { name: 'Deleted exercise', m: 'core', t: 'rep', cue: [], k: [] }, cur = nextSet(x), kg = e.t === 'kg';
  const all = A.ex.every(exDone), sets = A.ex.flatMap(y => y.sets);
  const stepper = (f, i, s) => `<div class="step"><button data-a="bump" data-f="${f}" data-i="${i}" data-d="-1" aria-label="Less">−</button><input id="${f}${i}" inputmode="decimal" data-f="${f}" data-i="${i}" value="${s[f] ?? 0}" aria-label="Set ${i + 1} ${f === 'kg' ? 'kilograms' : e.t === 'sec' ? 'seconds' : 'reps'}"><button data-a="bump" data-f="${f}" data-i="${i}" data-d="1" aria-label="More">+</button></div>`;
  let dock;
  if (A.hold) dock = `<div class="rest"><output id="clock"></output><span>Hold${A.hold.ready > Date.now() ? ', get ready' : ''}</span><button class="alt" data-a="holdstop">Stop</button></div>`;
  else if (A.restEnd) { const nx = A.ex[A.i], ne = EX(nx.id); dock = `<div class="rest"><output id="clock"></output><span class="sm">Next: ${esc(ne?.name)}</span><button class="alt" data-a="rest15">+15</button><button class="alt" data-a="restskip">Skip</button></div>`; }
  else if (all) dock = `<button class="go" data-a="finish">Finish and save</button>`;
  else if (cur < 0) dock = `<button class="go" data-a="nextex">Next exercise</button>`;
  else if (e.t === 'sec') dock = `<button class="go" data-a="hold">Start ${x.sets[cur].n} second ${e.m === 'cardio' ? 'round' : 'hold'}</button>`;
  else dock = `<button class="go" data-a="done" data-i="${cur}">Set ${cur + 1} done</button>`;
  return `<div class="wrap"><div class="steps">${A.ex.map((y, i) => `<button data-a="goto" data-v="${i}" class="${i === A.i ? 'now' : exDone(y) ? 'done' : ''}" aria-label="Exercise ${i + 1}"></button>`).join('')}</div>
  <div class="row between"><p class="soft sm num">${sets.filter(s => s.done).length} of ${sets.length} sets${A.circuit ? ', going round' : ''}</p><button class="link sm" data-a="finish">End workout</button></div>
  <h1>${esc(e.name)}</h1>${e.u ? '<p class="soft">Do each side, then log the set once.</p>' : ''}
  <p class="why">${esc(x.why)}</p>
  <div class="sets">${x.sets.map((s, i) => `<div class="set ${kg ? '' : 'one'} ${s.done ? 'done' : i === cur ? 'now' : ''}"><span class="num">${i + 1}</span>${kg ? stepper('kg', i, s) : ''}${stepper('n', i, s)}<button class="tick" data-a="done" data-i="${i}" aria-label="${s.done ? 'Undo' : 'Log'} set ${i + 1}">${s.done ? '✓' : ''}</button></div>`).join('')}
  <p class="soft sm">${kg ? 'Kilograms, then reps.' : e.t === 'sec' ? 'Seconds.' : 'Reps.'}</p></div>
  ${cur < 0 ? `<div class="pick"><h2>How many more could you have done?</h2><div class="seg">${[[0, 'None'], [1, '1 or 2'], [3, '3 or more']].map(([v, l]) => `<button data-a="rir" data-v="${v}" aria-pressed="${x.rir === v}">${l}</button>`).join('')}</div></div>` : ''}
  <ul class="cue">${(e.cue || []).map(q => `<li>${esc(q)}</li>`).join('')}</ul>
  <div class="row" style="flex-wrap:wrap;margin-top:14px"><button class="alt" data-a="swap">Swap</button><button class="alt" data-a="addset">Add set</button><button class="alt" data-a="addex">Add exercise</button>
  <a class="link" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent('how to ' + e.name)}">Watch how</a></div></div>
  <div class="dock"><div class="wrap">${dock}</div></div>`;
}
function complete(i) {
  const x = A.ex[A.i], s = x.sets[i], e = EX(x.id);
  if (s.done) { s.done = false; A.restEnd = 0; return; }
  s.done = true;
  for (const later of x.sets.slice(i + 1)) if (!later.done && s.kg !== null) later.kg = s.kg;
  if (A.ex.every(exDone)) return;
  const rest = A.circuit ? (e.m === 'cardio' ? 12 : 25) : restFor(A.mins, e);
  A.restEnd = Date.now() + rest * 1000;
  if (A.circuit) advance();
}
function advance() { for (let k = 1; k <= A.ex.length; k++) { const j = (A.i + k) % A.ex.length; if (!exDone(A.ex[j])) { A.i = j; return; } } }

let ac = null, lock = null;
function unlock() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {} }
function beep(f = 880, n = 1) { try { for (let k = 0; k < n; k++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + k * .22; o.frequency.value = f; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .2); } } catch {} try { navigator.vibrate?.(150); } catch {} }
async function awake() { try { lock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && W) awake(); });
function tick() {
  if (!W || !A) return; const c = $('#clock'), now = Date.now();
  if (A.hold) {
    const ready = A.hold.ready - now;
    if (ready > 0) { if (c) c.textContent = Math.ceil(ready / 1000); return; }
    if (!A.hold.on) { A.hold.on = 1; beep(880); render(); }
    const left = A.hold.end - now;
    if (left <= 0) { const i = A.hold.i; A.hold = null; beep(660, 2); complete(i); store(); render(); } else if (c) c.textContent = clock(Math.ceil(left / 1000));
  } else if (A.restEnd) {
    const left = A.restEnd - now;
    if (left <= 0) { A.restEnd = 0; if (left > -3000) beep(880, 2); store(); render(); } else if (c) c.textContent = clock(Math.ceil(left / 1000));
  }
}
setInterval(tick, 200);

const sFinish = () => { const n = A.ex.flatMap(x => x.sets).filter(s => s.done).length, left = A.ex.flatMap(x => x.sets).length - n;
  return n ? `<h2>${n} set${n > 1 ? 's' : ''} banked</h2><p>${left ? `${left} left undone. That is fine: what you did counts, and next time adjusts.` : 'Everything on the list is done.'}</p>
  <label>Session name<input id="fname" value="${esc(A.title)}" maxlength="60"></label><label>Date<input id="fdate" type="date" value="${ymd(A.start)}" max="${ymd(Date.now())}"></label>
  <button class="go" data-a="bank">Save workout</button><div class="row"><button class="alt" data-a="close">Keep going</button><button class="alt" data-a="drop">Discard</button></div>`
  : `<h2>Nothing logged yet</h2><p>End this workout without saving?</p><button class="go" data-a="drop">End workout</button><button class="alt" data-a="close">Keep going</button>`; };

// ---------- progress ----------
const sessionRow = s => `<li><button class="tap" data-a="session" data-v="${s.id}"><div class="row between"><h3>${s.type === 'run' ? `${s.km} km run` : esc(s.title)}</h3><span class="soft sm">${nice(s.start)}</span></div><p class="soft sm">${s.type === 'run' ? `${s.sec ? clock(s.sec) + ', ' + clock(s.sec / s.km) + ' per km, ' : ''}felt ${s.feel}` : `${s.ex.reduce((a, e) => a + e.sets.length, 0)} sets: ${s.ex.map(e => esc(e.name)).join(', ')}`}</p></button></li>`;
function vProgress() {
  const ss = sessions().sort((a, b) => b.start - a.start), ws = weights(), tr = trend(ws), now = Date.now();
  const byDay = {}; ss.forEach(s => (byDay[ymd(s.start)] ??= new Set()).add(s.type));
  const days = Array.from({ length: 28 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 27 + i); const k = ymd(d), t = byDay[k]; return `<i class="${t ? t.size > 1 ? 'both' : [...t][0] : ''} ${i === 27 ? 'today' : ''}" title="${nice(d)}"></i>`; }).join('');
  const active = Object.keys(byDay).filter(k => now - fromYmd(k) < 28 * DAY).length;
  const names = {}; ss.filter(s => s.type === 'lift').forEach(s => s.ex.forEach(e => names[e.id] = e.name));
  if (!names[chartEx]) chartEx = Object.keys(names)[0];
  const old = ws.findIndex(w => now - fromYmd(w.day) <= 28 * DAY), diff = ws.length > 1 && old >= 0 ? tr.at(-1) - tr[old] : null;
  return `<div class="wrap" style="padding-top:24px"><h1>Progress</h1>
  <section><h2>${active} active day${active === 1 ? '' : 's'} in the last 28</h2><div class="days">${days}</div><p class="soft sm" style="margin-top:8px"><span class="key" style="background:var(--chest)"></span>Workout &nbsp; <span class="key" style="background:var(--back)"></span>Run. A gap never resets anything.</p></section>
  <section><h2>Body weight</h2>${ws.length ? `<p class="big num">${tr.at(-1).toFixed(1)} kg</p><p class="soft sm">Smoothed, so one salty dinner does not show.${diff !== null && Math.abs(diff) >= .05 ? ` ${diff > 0 ? 'Up' : 'Down'} ${Math.abs(diff).toFixed(1)} kg over the last four weeks.` : ''}</p>${ws.length > 1 ? '<svg class="chart" id="wchart" role="img" aria-label="Body weight over time"></svg>' : ''}` : '<p>Weigh in at the same time of day, a few times a week. Two entries draw a line.</p>'}
  <div class="row" style="margin-top:12px"><input id="bw" inputmode="decimal" placeholder="Today, in kg" aria-label="Body weight in kilograms"><button class="alt" data-a="weigh" style="flex:none">Save weight</button></div>${ws.length ? '<button class="link sm" data-a="wlist">Edit entries</button>' : ''}</section>
  <section><h2>Strength</h2>${chartEx ? `<select id="chartsel" aria-label="Exercise">${Object.entries(names).map(([k, n]) => `<option value="${esc(k)}" ${k === chartEx ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><p class="soft sm" id="schartnote" style="margin-top:8px"></p><svg class="chart" id="schart" role="img" aria-label="Best set over time"></svg>` : '<p>Finish a workout and your lifts show here.</p>'}</section>
  <section><h2>History</h2>${ss.length ? `<ul class="list">${ss.slice(0, 60).map(sessionRow).join('')}</ul>` : '<p>No sessions yet.</p>'}</section>
  <section><h2>Your data</h2><p class="soft" id="sync">${syncText()}</p><button class="alt" data-a="copy" style="margin-top:10px">Copy a backup</button></section></div>`;
}
function line(svg, pts, fmt, extra) {
  if (!svg || !pts.length) return; const w = svg.clientWidth, h = 170, all = [...pts, ...(extra || [])].map(p => p.y); let lo = Math.min(...all), hi = Math.max(...all); if (hi - lo < 1) { lo -= 1; hi += 1; }
  const x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)), X = x => 8 + (x1 === x0 ? .5 : (x - x0) / (x1 - x0)) * (w - 16), Y = y => 26 + (1 - (y - lo) / (hi - lo)) * (h - 62);
  const L = pts.at(-1), txt = (x, y, a, t) => `<text x="${x}" y="${y}" text-anchor="${a}" fill="currentColor" stroke="var(--bg)" stroke-width="5" paint-order="stroke">${esc(t)}</text>`;
  svg.innerHTML = `<line x1="0" x2="${w}" y1="${h - 24}" y2="${h - 24}" stroke="var(--line)" stroke-width="1.5"/>${(extra || []).map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3" fill="var(--arms)"/>`).join('')}<polyline points="${pts.map(p => X(p.x) + ',' + Y(p.y)).join(' ')}" fill="none" stroke="var(--go)" stroke-width="3" stroke-linejoin="round"/>${(extra ? [L] : pts).map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4.5" fill="var(--go)"/>`).join('')}
  ${pts.length > 1 ? txt(0, h - 6, 'start', nice(x0)) : ''}${txt(w, h - 6, 'end', nice(x1))}${txt(Math.min(w - 2, X(L.x) + 4), Math.max(14, Y(L.y) - 11), 'end', fmt(L.y))}`;
}
function charts() {
  const ws = weights(), tr = trend(ws); line($('#wchart'), ws.map((w, i) => ({ x: fromYmd(w.day), y: tr[i] })), v => v.toFixed(1) + ' kg', ws.map(w => ({ x: fromYmd(w.day), y: w.kg })));
  if ($('#schart')) { const h = historyOf(chartEx, sessions()).reverse(), t = h[0]?.t; $('#schartnote').textContent = t === 'kg' ? 'Estimated one-rep max from your best set, in kg. Compare the direction, not the exact number.' : t === 'sec' ? 'Longest hold, in seconds.' : 'Most reps in one set.';
    line($('#schart'), h.map(e => ({ x: e.start, y: Math.max(...e.sets.map(s => t === 'kg' ? e1rm(s.kg, s.n) : s.n)) })), v => t === 'kg' ? v.toFixed(1) + ' kg' : v + (t === 'sec' ? ' s' : ' reps')); }
}
new ResizeObserver(() => { if (tab === 'progress' && !W) charts(); }).observe($('#app'));
let edit = null;
const sSession = () => edit.type === 'run' ? runForm(edit) : `<h2>Edit session</h2><label>Name<input id="ename" value="${esc(edit.title)}"></label><label>Date<input id="edate" type="date" value="${ymd(edit.start)}" max="${ymd(Date.now())}"></label>
  ${edit.ex.map((e, i) => `<div><h3>${esc(e.name)}</h3>${e.sets.map((s, j) => `<div class="row" style="margin-top:6px">${e.t === 'kg' ? `<input data-e="${i},${j},kg" inputmode="decimal" value="${s.kg}" aria-label="Kilograms"> kg` : ''}<input data-e="${i},${j},n" inputmode="numeric" value="${s.n}" aria-label="Amount"> ${e.t === 'sec' ? 's' : 'reps'}<button class="alt" data-a="esetdel" data-v="${i},${j}" aria-label="Remove set">✕</button></div>`).join('')}</div>`).join('')}
  <button class="go" data-a="esave">Save changes</button><div class="row"><button class="alt" data-a="toroutine">Save as routine</button><button class="alt" data-a="sdel">Delete</button></div>`;
const runForm = r => `<h2>${r.id ? 'Edit run' : 'Log a run'}</h2><div class="three"><label>Distance, km<input id="rkm" inputmode="decimal" value="${r.km}"></label><label>Minutes<input id="rmin" inputmode="numeric" value="${r.sec ? Math.floor(r.sec / 60) : ''}" placeholder="13"></label><label>Seconds<input id="rsec" inputmode="numeric" value="${r.sec ? r.sec % 60 : ''}" placeholder="0"></label></div>
  <label>Date<input id="rdate" type="date" value="${ymd(r.start || Date.now())}" max="${ymd(Date.now())}"></label><div><p style="margin-bottom:6px;font-weight:600">How did it feel?</p><div class="seg">${[['easy', 'Easy'], ['ok', 'About right'], ['hard', 'Hard']].map(([v, l]) => `<button data-a="feel" data-v="${v}" aria-pressed="${r.feel === v}">${l}</button>`).join('')}</div></div>
  <button class="go" data-a="runsave">Save run</button>${r.id ? '<button class="alt" data-a="sdel">Delete</button>' : ''}`;
const readRun = () => { edit.km = num($('#rkm').value); edit.sec = Math.round(num($('#rmin').value) * 60 + num($('#rsec').value)); edit.day = $('#rdate').value; };

// ---------- plumbing ----------
function render() {
  document.body.classList.toggle('working', !!(W && A));
  $('#app').innerHTML = W && A ? vWork() : { today: vToday, routines: vRoutines, progress: vProgress }[tab]();
  document.querySelectorAll('#nav button').forEach(b => b.dataset.v === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (tab === 'progress' && !W) charts();
  if (W && A && (A.restEnd > Date.now() || A.hold?.ready > Date.now())) tick();
}
const sheet = fn => { sheetFn = fn; const d = $('#sheet'); d.innerHTML = `<div>${fn()}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0; };
const redo = () => { const d = $('#sheet'), y = d.scrollTop; d.innerHTML = `<div>${sheetFn()}</div>`; d.scrollTop = y; };
const close = () => { if ($('#sheet').open) $('#sheet').close(); };
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); };
$('#sheet').addEventListener('click', e => { if (e.target === $('#sheet')) close(); });
const newDraft = r => ({ id: r && !r.by ? r.id : null, name: r ? r.name : '', items: r ? routineItems(r).map(i => ({ id: i.id, sets: i.sets })) : [] });
const everything = () => [...LIB, ...customs()];
const whenAt = (day, old) => day && day !== ymd(old) ? fromYmd(day) : old;
const xform = { name: '', m: 'chest', t: 'kg', k: [] };
const sNewEx = () => `<h2>Your own exercise</h2><label>Name<input id="xname" value="${esc(xform.name)}" maxlength="60"></label><label>Main area<select id="xm">${[...MUSCLES, 'cardio'].map(m => `<option value="${m}" ${xform.m === m ? 'selected' : ''}>${cap(m)}</option>`).join('')}</select></label><label>Measured in<select id="xt">${[['kg', 'Weight and reps'], ['rep', 'Reps'], ['sec', 'Seconds']].map(([v, l]) => `<option value="${v}" ${xform.t === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <div><p style="margin-bottom:6px;font-weight:600">What does it need?</p><div class="chips">${Object.entries(KIT).map(([k, n]) => `<button data-a="xkit" data-v="${k}" aria-pressed="${xform.k.includes(k)}">${n}</button>`).join('')}</div></div><button class="go" data-a="xsave">Add exercise</button>`;
const readX = () => { xform.name = $('#xname').value; xform.m = $('#xm').value; xform.t = $('#xt').value; };

const act = {
  tab: v => { tab = v; plan = null; scrollTo(0, 0); render(); },
  place: v => { plan = null; setConf({ place: v }); render(); },
  mins: v => { plan = null; setConf({ mins: +v }); render(); },
  kit: v => { const c = conf(), k = kitOf(c.place); plan = null; setConf({ kit: { ...c.kit, [c.place]: k.includes(v) ? k.filter(x => x !== v) : [...k, v] } }); render(); },
  shuffle: () => { seed++; makePlan(); render(); },
  bells: () => sheet(() => `<h2>Your kettlebells</h2><p>List every weight you own. Suggestions only use these.</p><label>Weights in kg, separated by spaces<input id="bellin" value="${conf().bells.join(' ')}"></label><button class="go" data-a="bellsave">Save bells</button>`),
  bellsave: () => { const b = [...new Set($('#bellin').value.split(/[^0-9.]+/).map(num).filter(x => x > 0 && x < 100))].sort((a, b) => a - b); if (!b.length) return toast('Enter at least one weight, like 8 12 16'); setConf({ bells: b }); close(); render(); toast('Bells saved'); },
  planswap: v => { const it = plan.items[+v], e = EX(it.id), t = target(e, it.sets, sessions(), opts()); sheet(() => `<h2>${esc(e.name)}</h2><p>${esc(t.why)}</p><ul class="cue">${(e.cue || []).map(q => `<li>${esc(q)}</li>`).join('')}</ul><button class="go" data-a="planpick" data-v="${v}">Swap this move</button><button class="alt" data-a="plandel" data-v="${v}">Leave it out</button>`); },
  planpick: v => { const it = plan.items[+v]; sheet(sPick('Swap for', alternatives(EX(it.id), kitOf(conf().place), sessions(), opts()).filter(e => !plan.items.some(i => i.id === e.id)), id => { it.id = id; close(); render(); })); },
  plandel: v => { plan.items.splice(+v, 1); if (!plan.items.length) makePlan(); close(); render(); },
  startplan: () => { const c = conf(); if (A) return toast('Resume or end your open workout first'); begin(`${PLACES[c.place].name}, ${c.mins} minutes`, plan.items, c.place, c.mins <= 10, c.mins); },
  resume: () => { W = true; unlock(); awake(); scrollTo(0, 0); render(); },
  opensaved: v => sheet(sRoutine(findRoutine(v))), openroutine: v => sheet(sRoutine(findRoutine(v))),
  rplace: (v, d) => { plan = null; setConf({ place: v }); render(); sheet(sRoutine(findRoutine(d.r))); },
  startroutine: v => { if (A) return toast('Resume or end your open workout first'); const r = findRoutine(v), p = PLACES[conf().place] ? conf().place : 'home', items = adapt(routineItems(r), kitOf(p), sessions(), opts()); if (!items.length) return toast('Nothing here works with this kit'); begin(r.name, items, p, r.circuit, 30); },
  newroutine: () => { draft = newDraft(); sheet(sEdit); }, editroutine: v => { draft = newDraft(findRoutine(v)); sheet(sEdit); },
  delroutine: (v, d, b) => sure(b, () => { save(v, null); close(); render(); toast('Routine deleted'); }),
  dsets: v => { const i = draft.items[+v]; i.sets = i.sets % 6 + 1; redo(); }, dup: v => { v = +v; const [i] = draft.items.splice(v, 1); draft.items.splice(v - 1, 0, i); redo(); }, ddel: v => { draft.items.splice(+v, 1); redo(); },
  dadd: () => sheet(sPick('Add exercise', everything(), id => { draft.items.push({ id, sets: 3 }); sheet(sEdit); })),
  dsave: () => { if (!draft.name.trim()) return toast('Give the routine a name'); if (!draft.items.length) return toast('Add at least one exercise'); save(draft.id || 'r-' + Date.now(), { name: draft.name.trim(), items: draft.items, at: Date.now() }); draft = null; close(); tab = 'routines'; render(); toast('Routine saved'); },
  picked: v => onPick(v),
  newex: () => { Object.assign(xform, { name: '', m: 'chest', t: 'kg', k: [] }); sheet(sNewEx); },
  xkit: v => { readX(); xform.k = xform.k.includes(v) ? xform.k.filter(x => x !== v) : [...xform.k, v]; redo(); },
  xsave: () => { readX(); if (!xform.name.trim()) return toast('Give the exercise a name'); save('x-' + Date.now(), { name: xform.name.trim(), m: xform.m, t: xform.t, k: [...xform.k], ...(xform.t === 'sec' ? { lo: 20, hi: 60 } : {}) }); close(); render(); toast('Exercise added'); },
  delex: (v, d, b) => sure(b, () => { save(v, null); for (const r of routines()) if (r.items.some(i => i.id === v)) save(r.id, { name: r.name, at: r.at, items: r.items.filter(i => i.id !== v) }); plan = null; render(); }),
  goto: v => { A.i = +v; A.hold = null; render(); },
  bump: (v, d) => { const x = A.ex[A.i], e = EX(x.id), s = x.sets[+d.i], dir = +d.d; if (d.f === 'n') s.n = Math.max(0, s.n + dir * (e.t === 'sec' ? 5 : 1)); else if (e.step === 'kb' && A.place === 'home') { const b = conf().bells; s.kg = (dir > 0 ? b.find(q => q > s.kg) : b.filter(q => q < s.kg).at(-1)) ?? s.kg; } else s.kg = Math.max(0, Math.round((s.kg + dir * (e.step === 'kb' ? 2 : e.step || 2.5)) * 100) / 100); $('#' + d.f + d.i).value = s[d.f]; store(); },
  done: (v, d) => { unlock(); complete(+d.i); store(); render(); },
  hold: () => { unlock(); const x = A.ex[A.i], i = nextSet(x), ready = Date.now() + 4000; A.hold = { i, ready, end: ready + x.sets[i].n * 1000 }; render(); },
  holdstop: () => { const h = A.hold, x = A.ex[A.i], got = Math.round((Date.now() - h.ready) / 1000); A.hold = null; if (got >= 3) { x.sets[h.i].n = got; complete(h.i); } store(); render(); },
  rest15: () => { A.restEnd += 15000; store(); }, restskip: () => { A.restEnd = 0; store(); render(); },
  nextex: () => { advance(); scrollTo(0, 0); store(); render(); },
  rir: v => { A.ex[A.i].rir = +v; store(); render(); },
  addset: () => { const s = A.ex[A.i].sets; s.push({ ...s.at(-1), done: false }); store(); render(); },
  swap: () => { const x = A.ex[A.i], e = EX(x.id); if (!e) return; sheet(sPick('Swap for', alternatives(e, A.kit, sessions(), opts()), id => { const did = x.sets.filter(s => s.done), left = x.sets.length - did.length || 1, n = newEx(id, left); if (did.length) { x.sets = did; A.ex.splice(++A.i, 0, n); } else A.ex[A.i] = n; close(); store(); render(); })); },
  addex: () => sheet(sPick('Add exercise', everything().filter(e => canDo(e, A.kit)), id => { A.ex.push(newEx(id, 3)); A.i = A.ex.length - 1; close(); store(); render(); })),
  finish: () => sheet(sFinish), close,
  drop: (v, d, b) => { const end = () => { A = null; W = false; save('active', null); plan = null; close(); render(); }; A.ex.some(x => x.sets.some(s => s.done)) ? sure(b, end) : end(); },
  bank: () => {
    const ex = A.ex.map(x => { const e = EX(x.id); return e && { id: x.id, name: e.name, m: e.m, s: e.s || [], t: e.t, rir: x.rir, sets: x.sets.filter(s => s.done).map(s => ({ kg: s.kg || 0, n: s.n })) }; }).filter(x => x && x.sets.length);
    const start = whenAt($('#fdate').value, A.start);
    save('s' + A.start, { type: 'lift', title: $('#fname').value.trim() || A.title, place: A.place, start, end: Date.now(), ex });
    A = null; W = false; save('active', null); plan = null; seed++; tab = 'today'; close(); try { lock?.release(); } catch {} scrollTo(0, 0); render(); toast('Workout saved');
  },
  runlog: () => { edit = { type: 'run', km: nextRun(sessions(), Date.now()).km, sec: 0, feel: 'ok' }; sheet(sSession); },
  feel: v => { readRun(); edit.feel = v; edit.start = whenAt(edit.day, edit.start || Date.now()); redo(); },
  runsave: () => { readRun(); if (!edit.km) return toast('Enter a distance'); const at = Date.now(); save(edit.id || 's' + at, { type: 'run', km: edit.km, sec: edit.sec, feel: edit.feel, start: whenAt(edit.day, edit.start || at) }); close(); render(); toast('Run saved'); },
  session: v => { edit = JSON.parse(JSON.stringify(sessions().find(s => s.id === v))); sheet(sSession); },
  esetdel: v => { const [i, j] = v.split(',').map(Number); edit.ex[i].sets.splice(j, 1); if (!edit.ex[i].sets.length) edit.ex.splice(i, 1); redo(); },
  esave: () => { if (!edit.ex.length) return toast('No sets left. Use Delete instead.'); const { id, ...d } = edit; save(id, d); plan = null; close(); render(); toast('Changes saved'); },
  sdel: (v, d, b) => sure(b, () => { save(edit.id, null); plan = null; close(); render(); toast('Session deleted'); }),
  toroutine: () => { draft = { id: null, name: edit.title, items: edit.ex.filter(e => EX(e.id)).map(e => ({ id: e.id, sets: e.sets.length })) }; sheet(sEdit); },
  weigh: () => { const k = num($('#bw').value); if (k < 25 || k > 350) return toast('Enter your weight in kg, like 78.4'); save('b-' + ymd(Date.now()), { kg: k }); render(); toast('Weight saved'); },
  wlist: () => sheet(() => `<h2>Weight entries</h2><ul class="list">${weights().reverse().map(w => `<li class="row"><span style="flex:1">${nice(fromYmd(w.day))}</span><input data-w="${w.day}" inputmode="decimal" value="${w.kg}" style="width:90px" aria-label="Kilograms"><button class="alt" data-a="wdel" data-v="${w.day}" aria-label="Delete">✕</button></li>`).join('')}</ul><button class="go" data-a="close">Done</button>`),
  wdel: v => { save('b-' + v, null); redo(); render(); },
  copy: () => navigator.clipboard.writeText(JSON.stringify(docs)).then(() => toast('Backup copied. Paste it somewhere safe.'), () => toast('This browser blocked copying'))
};
function sure(b, fn) { if (b.dataset.sure) return fn(); b.dataset.sure = 1; b.textContent = 'Tap again to confirm'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = b.dataset.a === 'drop' ? 'Discard' : 'Delete'; } }, 3500); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) act[b.dataset.a](b.dataset.v, b.dataset, b); });
document.addEventListener('focusin', e => { if (e.target.matches('.step input')) e.target.select(); });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'find') $('#found').innerHTML = found(t.value);
  else if (t.id === 'rname') draft.name = t.value;
  else if (t.id === 'ename') edit.title = t.value;
  else if (d.e) { const [i, j, f] = d.e.split(','); edit.ex[i].sets[j][f] = num(t.value); }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.f && A) { A.ex[A.i].sets[+d.i][d.f] = num(t.value); store(); if (d.f === 'n') { const g = $('[data-a=hold]'); if (g) render(); } }
  else if (t.id === 'chartsel') { chartEx = t.value; charts(); }
  else if (t.id === 'edate') edit.start = whenAt(t.value, edit.start);
  else if (d.w && num(t.value) >= 25) { save('b-' + d.w, { kg: num(t.value) }); render(); }
});
function start(s) {
  if (s && s.tab) { tab = s.tab; seed = s.seed ?? seed; plan = s.plan || null; W = !!(s.W && A); draft = s.draft || null; }
  render(); if (draft) sheet(sEdit); connect();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ tab, seed, plan, W, draft: $('#sheet').open ? draft : null }));
hot?.ready ? hot.ready(start) : start(hot?.data);
}
