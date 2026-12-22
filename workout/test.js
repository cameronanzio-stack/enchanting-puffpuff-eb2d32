// Run: node workout/test.js
const fs = require('fs'), vm = require('vm'), assert = require('assert'), d = __dirname + '/';
vm.runInThisContext(fs.readFileSync(d + 'data.js', 'utf8') + fs.readFileSync(d + 'engine.js', 'utf8') + ';Object.assign(globalThis,{LIB,SAVED,PLACES,KIT,MUSCLES,DAY,byId,build,target,adapt,canDo,nextRun,weekSets,trend})');
const now = Date.now(), ses = (ago, ex) => ({ type: 'lift', start: now - ago * DAY, ex });
const log = (id, sets, rir) => { const e = byId(id); return { id, m: e.m, s: e.s, t: e.t, rir, sets: sets.map(([kg, n]) => ({ kg, n })) }; };
const T = (id, ss, bells) => target(byId(id), 3, ss, { now, bells });
// library integrity
assert.equal(new Set(LIB.map(e => e.id)).size, LIB.length);
for (const e of LIB) { for (const k of e.k) assert(KIT[k], e.id + k); for (const n of e.next || []) assert(byId(n), n); assert(e.lo < e.hi && e.cue.length); if (e.t === 'kg') assert(e.kg && e.step, e.id); }
for (const r of SAVED) for (const id of r.ex) assert(byId(id), id);
// progression
assert.equal(T('bb-bench', [ses(3, [log('bb-bench', [[40, 10], [40, 10], [40, 10]], 1)])]).kg, 42.5);
assert.deepEqual(T('bb-bench', [ses(3, [log('bb-bench', [[40, 8], [40, 8], [40, 7]], 1)])]).reps, [8, 8, 8]);
assert.equal(T('bb-bench', [ses(3, [log('bb-bench', [[40, 10], [40, 10], [40, 10]], 0)])]).kg, 40);
assert.equal(T('bb-bench', [ses(20, [log('bb-bench', [[40, 8]], 1)])]).kg, 35);
assert.equal(T('bb-bench', [ses(40, [log('bb-bench', [[40, 8]], 1)])]).kg, 32.5);
assert.equal(T('bb-bench', [ses(2, [log('bb-bench', [[40, 4]], 0)]), ses(5, [log('bb-bench', [[40, 5]], 0)])]).kg, 35);
assert.equal(T('kb-row', [ses(2, [log('kb-row', [[12, 15]], 1)])], [8, 12, 16]).kg, 12); // 33% jump needs extra reps
assert.equal(T('kb-row', [ses(2, [log('kb-row', [[12, 18]], 1)])], [8, 12, 16]).kg, 16);
assert.equal(T('kb-row', [ses(2, [log('kb-row', [[16, 20]], 1)])], [8, 12, 16]).kg, 16);
assert.deepEqual(T('plank', [ses(2, [log('plank', [[0, 30]], 1)])]).reps, [35, 35, 35]);
// generator: every place, time and seed
const stat = {};
for (const [p, P] of Object.entries(PLACES)) for (const kit of [[], P.on, P.kit]) for (const mins of [10, 20, 30, 45, 60]) for (let seed = 1; seed < 40; seed++) {
  const w = build({ kit, mins, ss: [], now, seed }), ex = w.items.map(i => byId(i.id)), ms = ex.map(e => e.m);
  assert(ex.every(e => canDo(e, kit) && !e.hard)); assert.equal(new Set(w.items.map(i => i.id)).size, ex.length);
  assert(ms.includes('chest') && ms.includes('core'), p + mins); if (mins >= 20) assert(ms.includes('legs'), 'legs ' + p + mins + ms);
  if (ms.filter(m => m === 'chest').length > 1) assert(ms.includes('legs'), 'doubled chest before legs');
  assert(w.est <= mins * 1.1, `${p} ${mins} est ${w.est}`); (stat[p + kit.length + '/' + mins] ??= []).push(w.est);
}
console.log(Object.entries(stat).map(([k, v]) => k + ': ' + Math.min(...v) + '-' + Math.max(...v) + ' min').join('\n'));
// neglected legs come back
const upper = [1, 2, 3, 4].map(d => ses(d + 1, [log('pu', [[0, 9], [0, 9], [0, 9]], 1), log('shoulder-tap', [[0, 20], [0, 20], [0, 20]], 1), log('towel-row', [[0, 20], [0, 20], [0, 20]], 1)]));
for (let s = 1; s < 20; s++) assert(build({ kit: ['chair', 'towel'], mins: 10, ss: upper, now, seed: s }).items.some(i => byId(i.id).m === 'legs'));
// mastered push-up moves on to a harder one
const pro = [ses(3, [log('pu', [[0, 20], [0, 20], [0, 20]], 1)])]; let up = 0;
for (let s = 1; s < 20; s++) { const ids = build({ kit: ['chair'], mins: 20, ss: pro, now, seed: s }).items.map(i => i.id); assert(!ids.includes('pu')); up += ids.some(i => ['pu-dec', 'pu-slow', 'pu-clap'].includes(i)); }
assert(up >= 17, 'step-ups ' + up);
// saved routines adapt to a bare hotel room
for (const r of SAVED) { const a = adapt(r.ex.map(id => ({ id, sets: 2 })), ['chair', 'towel'], [], { now, customs: [] }); assert(a.length && a.every(i => canDo(byId(i.id), ['chair', 'towel']))); console.log(r.name, '>', a.map(i => byId(i.id).name).join(', ')); }
assert.equal(nextRun([], now).km, 2); assert.equal(nextRun([{ type: 'run', start: now - DAY, km: 2, feel: 'easy' }], now).km, 2.25);
console.log('all passed');
