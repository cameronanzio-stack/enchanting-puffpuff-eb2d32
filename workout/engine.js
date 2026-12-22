// Training logic. Pure functions, no page access, so it can be tested in Node.
const DAY = 864e5;
const byId = (id, customs = []) => LIB.find(e => e.id === id) || customs.find(e => e.id === id);
const canDo = (ex, kit) => (ex.k || []).every(k => kit.includes(k));
const lifts = ss => ss.filter(s => s.type === 'lift').sort((a, b) => b.start - a.start);
const lastDay = (ss, now) => ss.length ? Math.floor((now - Math.max(...ss.map(s => s.start))) / DAY) : null;

function weekSets(ss, now) {
  const o = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  for (const s of lifts(ss)) if (now - s.start < 7 * DAY && s.start <= now + DAY) for (const e of s.ex) {
    const n = e.sets.length;
    if (e.m in o) o[e.m] += n;
    for (const h of e.s || []) if (h in o) o[h] += n / 2;
  }
  return o;
}
// Newest first: every time this exercise was logged.
const historyOf = (id, ss) => lifts(ss).flatMap(s => s.ex.filter(e => e.id === id && e.sets.length).map(e => ({ ...e, start: s.start })));
const mastered = (ex, ss) => { const h = historyOf(ex.id, ss)[0]; return !!h && ex.t !== 'kg' && h.sets.every(x => x.n >= ex.hi); };
const roundTo = (v, st) => Math.max(st, Math.round(v / st) * st);

function lighter(ex, w, f, bells) {
  if (ex.step === 'kb') { const b = bells.filter(x => x <= w * f + .01); return b.length ? Math.max(...b) : Math.min(...bells); }
  return roundTo(w * f, ex.step || 2.5);
}
function startKg(ex, bells) {
  if (ex.step !== 'kb') return ex.kg || 10;
  const b = bells.filter(x => x <= ex.kg); return b.length ? Math.max(...b) : Math.min(...bells);
}

// What to aim for next time, and why.
function target(ex, nSets, ss, opt) {
  const { now, bells: raw } = opt, bells = raw && raw.length ? [...raw].sort((a, b) => a - b) : [8, 12, 16];
  const h = historyOf(ex.id, ss), L = h[0], unit = ex.t === 'sec' ? ' s' : '';
  const out = (kg, reps, why, up) => ({ kg: ex.t === 'kg' ? kg : null, reps: Array.from({ length: nSets }, (_, i) => reps[Math.min(i, reps.length - 1)]), why, up: !!up });
  if (!L) return out(startKg(ex, bells), [ex.lo], ex.t === 'kg' ? 'First time. This weight is a guess: change it so you finish with 2 or 3 reps left.' : 'First time. Stop with a little left in the tank.');
  const w = ex.t === 'kg' ? Math.max(...L.sets.map(x => x.kg || 0)) : null;
  const n = L.sets.filter(x => ex.t !== 'kg' || x.kg === w).map(x => x.n), min = Math.min(...n);
  const gap = Math.floor((now - L.start) / DAY);
  const was = (ex.t === 'kg' ? w + ' kg × ' : '') + n.join(', ') + unit;
  if (gap >= 14) {
    const f = gap >= 28 ? .8 : .9;
    if (ex.t === 'kg') return out(lighter(ex, w, f, bells), [Math.max(ex.lo, Math.min(min, ex.hi))], `${gap} days since you did this. Easing back in from ${was}.`);
    return out(null, [Math.max(1, Math.round(min * f))], `${gap} days since you did this. Easing back in from ${was}.`);
  }
  const top = n.every(x => x >= ex.hi), prev = h[1];
  if (ex.t === 'kg') {
    const prevTop = prev && prev.sets.every(x => x.kg >= w && x.n >= ex.hi);
    const easy = L.rir === 3 && min >= (ex.lo + ex.hi) / 2;
    if ((top && (L.rir !== 0 || prevTop)) || easy) {
      const nx = ex.step === 'kb' ? bells.find(b => b > w) : Math.round((w + ex.step) * 100) / 100;
      if (!nx) return out(w, [min + 1], `Last: ${was}. That is your heaviest bell, so take 3 seconds on the way down and add reps.`);
      if (ex.step === 'kb' && nx > w * 1.3 && min < ex.hi + 3) return out(w, [min + 1], `Last: ${was}. The ${nx} kg bell is a big jump. Reach ${ex.hi + 3} reps first.`);
      return out(nx, [ex.lo], `Last: ${was}. You earned ${Math.round((nx - w) * 100) / 100} kg more.`, 1);
    }
    if (top) return out(w, [ex.hi], `Last: ${was}, with nothing left. Repeat it once, then go up.`);
    if (min < ex.lo && prev && Math.min(...prev.sets.map(x => x.n)) < ex.lo && Math.max(...prev.sets.map(x => x.kg || 0)) === w && lighter(ex, w, .9, bells) < w)
      return out(lighter(ex, w, .9, bells), [ex.lo], `Under ${ex.lo} reps twice at ${w} kg. Drop a little and rebuild.`);
  } else if (top) {
    return out(null, [min + (ex.t === 'sec' ? 5 : 1)], `Last: ${was}. You have outgrown this one. Swap to something harder, or keep adding.`, 1);
  }
  if (L.rir === 0 && min < ex.lo) return out(w, n, `Last: ${was}, with nothing left. Match it.`);
  const goal = [...n], i = goal.lastIndexOf(min);
  if (ex.t === 'sec') { return out(w, goal.map(x => Math.min(ex.hi, x + 5)), `Last: ${was}. Add 5 seconds.`, 1); }
  goal[i] = min + 1;
  if (L.rir === 3) goal.forEach((_, j) => goal[j] = Math.min(ex.hi, n[j] + 2));
  return out(w, goal, L.rir === 3 ? `Last: ${was}, with plenty left. Add 2 reps a set.` : `Last: ${was}. Beat it by one rep.`, 1);
}

const restFor = (mins, ex) => mins <= 10 ? 25 : mins <= 20 ? 40 : mins <= 30 ? 60 : ex && ex.t === 'kg' && ex.hi <= 10 ? 120 : 75;
const setSecs = ex => (ex.t === 'sec' ? (ex.lo + ex.hi) / 2 : 35) * (ex.u ? 2 : 1);
const costOf = (ex, sets, mins) => sets * setSecs(ex) + (sets - 1) * restFor(mins, ex) + 45;

function rnd(seed) { let a = seed * 2654435761 >>> 0; return () => { a = a + 0x6D2B79F5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function pick(m, kit, ss, used, opt) {
  const all = [...LIB, ...(opt.customs || [])], R = opt.R || (() => .5), recent = lifts(ss)[0];
  const usedP = used.map(e => e.p);
  let best = null, bs = -1e9;
  for (const e of all) {
    if (e.m !== m || !canDo(e, kit) || used.some(u => u.id === e.id)) continue;
    const h = historyOf(e.id, ss)[0], feeders = LIB.filter(x => (x.next || []).includes(e.id));
    const earned = feeders.some(x => mastered(x, ss));
    if (e.hard && !h && !earned) continue;
    let sc = (e.r || 2) + R() * 1.6;
    if (earned && !mastered(e, ss)) sc += 3;
    if (h && opt.now - h.start < 28 * DAY) sc += 1.2;           // repeat things so they can progress
    if (e.src) sc += .4;                                        // you saved it
    if (mastered(e, ss) && (e.next || []).some(x => byId(x) && canDo(byId(x), kit))) sc -= 4;
    if (usedP.includes(e.p)) sc -= 4;
    if (recent && recent.ex.some(x => (byId(x.id, opt.customs) || {}).p === e.p)) sc -= .7;
    if (sc > bs) { bs = sc; best = e; }
  }
  return best;
}

// Choose exercises for this place, this much time and whatever has been missed lately.
function build({ kit, mins, ss, now, seed = 1, bells, customs = [] }) {
  const R = rnd(seed), done = weekSets(ss, now), gap = lastDay(lifts(ss), now);
  let sets = mins <= 10 || (gap !== null && gap >= 14) ? 2 : 3;
  const fresh = {};                                             // muscles hit in the last 36 hours get a rest
  for (const s of lifts(ss)) if (now - s.start < 1.5 * DAY) for (const e of s.ex) fresh[e.m] = (fresh[e.m] || 0) + e.sets.length;
  const need = m => FOCUS[m] * (1 - done[m] / WEEK[m]) - (fresh[m] >= 4 ? .6 : 0);
  const used = [], count = {};
  let t = mins >= 20 ? 120 : 0;
  const add = (m, must) => {
    const e = pick(m, kit, ss, used, { R, now, customs });
    if (!e) return 'none';
    const c = costOf(e, sets, mins);
    if (!must && t + c > mins * 60 * 1.05) return 'full';
    used.push(e); t += c; count[m] = (count[m] || 0) + 1; done[m] += sets; for (const h of e.s || []) if (h in done) done[h] += sets / 2;
    return 'ok';
  };
  const base = mins <= 10 ? ['chest', 'core', need('legs') >= need('back') ? 'legs' : 'back'] : ['chest', 'legs', 'back', 'core'];
  const dead = new Set();
  for (const m of base.sort((a, b) => need(b) - need(a))) if (add(m, 1) !== 'ok') dead.add(m);
  // Never drop a muscle group to save time: do fewer sets instead.
  const total = () => (mins >= 20 ? 120 : 0) + used.reduce((a, e) => a + costOf(e, sets, mins), 0);
  while (sets > 1 && (t = total()) > mins * 60 * 1.05) sets--;
  t = total();
  while (used.length < 9) {
    const m = MUSCLES.filter(x => !dead.has(x) && (count[x] || 0) < (mins <= 10 ? 1 : 3)).sort((a, b) => need(b) - need(a) + ((count[a] || 0) - (count[b] || 0)) * .5)[0]; // spread before doubling up
    if (!m) break;
    if (add(m) !== 'ok') dead.add(m);
  }
  const rank = e => (e.m === 'core' ? 50 : e.m === 'arms' ? 30 : 0) + (e.p === 'power' ? -9 : 0) + (e.t === 'kg' ? 0 : 4) - (e.s || []).length * 3 + (e.p === 'fly' || e.p === 'lateral' || e.p === 'shrug' ? 10 : 0);
  used.sort((a, b) => rank(a) - rank(b));
  return { mins, est: Math.round(t / 60), sets, items: used.map(e => ({ id: e.id, sets })) };
}

// Swap out anything this place cannot support, keeping the muscle and, where possible, the movement.
function adapt(items, kit, ss, opt) {
  const used = [], out = [];
  for (const it of items) {
    const e = byId(it.id, opt.customs);
    if (!e) continue;
    if (canDo(e, kit)) { used.push(e); out.push({ ...it }); continue; }
    const same = alternatives(e, kit, ss, opt).filter(x => !used.some(u => u.id === x.id) && !items.some(i => i.id === x.id));
    if (same[0]) { used.push(same[0]); out.push({ ...it, id: same[0].id, from: e.name }); }
  }
  return out;
}
function alternatives(ex, kit, ss, opt) {
  const ok = e => !e.hard || historyOf(e.id, ss).length || LIB.some(x => (x.next || []).includes(e.id) && mastered(x, ss));
  return [...LIB, ...(opt.customs || [])].filter(e => e.id !== ex.id && e.m === ex.m && canDo(e, kit))
    .sort((a, b) => (b.p === ex.p) * 5 + (ok(b) ? 3 : 0) + b.r - ((a.p === ex.p) * 5 + (ok(a) ? 3 : 0) + a.r));
}

function nextRun(ss, now) {
  const r = ss.filter(s => s.type === 'run').sort((a, b) => b.start - a.start), L = r[0];
  if (!L) return { km: 2, why: 'Your comfortable distance. Start here and rate how it felt.' };
  const gap = Math.floor((now - L.start) / DAY), q = x => Math.round(x * 4) / 4;
  if (gap >= 21) return { km: Math.min(2, L.km), why: `${gap} days since your last run. Back to an easy one.` };
  if (L.feel === 'easy') return { km: q(L.km + .25), why: `${L.km} km felt easy. Add 250 m.` };
  if (L.feel === 'hard') return { km: Math.max(1, q(L.km - .25)), why: `${L.km} km felt hard. Shorten it and keep the habit.` };
  return { km: L.km, why: `${L.km} km felt right. Repeat it until it feels easy.` };
}
const e1rm = (kg, n) => kg * (1 + Math.min(n, 15) / 30);
const trend = ws => { let v = null; return ws.map(w => v = v === null ? w.kg : v + .3 * (w.kg - v)); };
if (typeof module !== 'undefined') module.exports = {};
