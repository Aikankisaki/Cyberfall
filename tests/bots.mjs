// 50 runs per level per bot on the real game physics.
import { getLevel, LEVEL_COUNT } from '../src/levels.js';
import { Sim } from '../src/sim.js';
import { Bot } from '../src/bot.js';
import { rng } from '../src/builder.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const RUNS = +(process.argv[3] || 50), LIMIT = 300;
function run(li, kind, seed) {
  const r = rng(seed * 101 + li), L = getLevel(li), s = new Sim(L, undefined, r() * 60, (r() - 0.5) * 3, (r() - 0.5) * 3), b = new Bot(s, kind, seed);
  let gap = 0, smax = 0, ssum = 0, n = 0; const where = {};
  while (s.state !== 'landed' && s.time < LIMIT) { s.step(b.input()); ssum += s.s; n++; for (const e of s.events) { if (e.type === 'respawn') gap = Math.max(gap, e.after); if (e.type === 'crash') { const k = Math.round(-e.y) + ' ' + (e.what || e.why); where[k] = (where[k] || 0) + 1; } } s.events.length = 0; }
  return { done: s.state === 'landed', time: s.time, crashes: s.crashes, score: s.score, max: s.maxDepth / L.depth, gap, slip: ssum / n, where, counts: s.counts, parts: s.parts };
}
if (!isMainThread) { const { li, kind, seeds } = workerData; parentPort.postMessage(seeds.map(i => run(li, kind, i))); }
else {
  const med = a => { a = [...a].sort((x, y) => x - y); return (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2; }; let ok = true;
  const lv = process.argv[2] && process.argv[2] !== 'all' ? [+process.argv[2]] : [...Array(LEVEL_COUNT).keys()], verbose = process.argv[4];
  for (const li of lv) {
    const res = {};
    for (const kind of ['none', 'cautious', 'risky']) {
      const parts = await Promise.all([0, 1, 2, 3].map(w => new Promise((ok, no) => { const seeds = []; for (let i = w; i < RUNS; i += 4) seeds.push(i + 1); const k = new Worker(new URL(import.meta.url), { workerData: { li, kind, seeds }, argv: process.argv.slice(2) }); k.on('message', ok); k.on('error', no); })));
      res[kind] = parts.flat();
    }
    for (const k in res) {
      const a = res[k], f = a.filter(x => x.done);
      console.log(`L${li + 1} ${k.padEnd(8)} finished ${String(f.length).padStart(2)}/${a.length} | median time ${f.length ? med(f.map(x => x.time)).toFixed(1) + 's' : '--'} | median crashes ${med(a.map(x => x.crashes))} (max ${Math.max(...a.map(x => x.crashes))}) | median score ${Math.round(med(a.map(x => x.score)))} | deepest ${(Math.max(...a.map(x => x.max)) * 100).toFixed(0)}% | avg slipstream ${(a.reduce((q, x) => q + x.slip, 0) / a.length).toFixed(2)} | slowest crash-to-control ${Math.max(...a.map(x => x.gap)).toFixed(2)}s`);
      if (verbose && k !== 'none') { const w = {}; for (const x of a) for (const q in x.where) w[q] = (w[q] || 0) + x.where[q]; console.log('   crash spots:', Object.entries(w).sort((p, q) => q[1] - p[1]).slice(0, 8).map(q => q.join(' x')).join(', '), JSON.stringify(a[0].parts), JSON.stringify(a[0].counts)); }
    }
    const ratio = med(res.risky.map(x => x.score)) / med(res.cautious.map(x => x.score));
    const t = [[res.none.every(x => !x.done), 'no steering never finishes'], [ratio >= 3, `risky scores ${ratio.toFixed(1)}x cautious`], [res.cautious.every(x => x.done), 'cautious always finishes'], [[...res.cautious, ...res.risky].every(x => x.gap < 0.7), 'crash to control under 0.7 s'], [med(res.cautious.map(x => x.time)) <= 90 && med(res.risky.map(x => x.time)) >= 60, 'dive lasts 60-90 s']];
    if (li === 0) t.push([med(res.cautious.map(x => x.crashes)) < 3, 'cautious median crashes under 3']);
    for (const [p, n] of t) { console.log(`   ${p ? 'PASS' : 'FAIL'} ${n}`); ok &&= p; }
  }
  process.exitCode = ok ? 0 : 1;
}
