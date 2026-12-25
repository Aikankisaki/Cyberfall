// Can the whole cycle be finished with these settings? The runner's own check (src/runner/check.js) for the roofs: played at the slowest and at the fastest speed, every press
// tried early and late. For the drop, if the test player hits something, every way down is searched, with a metre to spare on both sides. A generator, so the page can do it bit by bit.
import { makeLevel } from './level.js';
import { Cycle } from './run.js';
import { CyclePilot } from './pilot.js';
import { TIGHT, SPEEDS, finish, pace as roofPace, pressTime } from '../runner/check.js';
export { TIGHT, SPEEDS, finish };
// slow: no Slipstream at all in the drop, no kicks, nothing for close calls. fast: full Slipstream all the way down
export function pace(r, who) { if (r.state === 'drop') { r.gifts = who === 'slow' ? 0 : 1; r.sim.s = who === 'slow' ? 0 : 1; } else if (r.state !== 'slide') roofPace(r, who); }
const HOLD = 20, STEER = [0, -0.5, 0.5, -1, 1];
export function* wayDown(r0, who, spare = 1) {
  let front = [{ trio: [-spare, 0, spare].map(d => { const c = r0.clone(); c.x += d; if (c.sim) c.sim.x += d; return c; }), path: [], cost: 0 }];
  for (let k = 0; k < 140 && front.length; k++) {
    const next = new Map();
    for (const s of front) { for (const x of STEER) {
      const trio = s.trio.map(c => c.clone()); let ok = true; for (let i = 0; i < HOLD && ok; i++) for (const c of trio) { if (c.state === 'drop') { pace(c, who); c.step({ x, jump: false, dive: false }); } c.events.length = 0; if (c.state === 'fail') { ok = false; break; } }
      if (!ok) continue; const m = trio[1], way = { trio, path: [...s.path, x], cost: s.cost + Math.abs(x) + Math.abs(m.x) * 0.02 }; if (trio.every(c => c.state === 'slide')) return way.path;
      const key = Math.round(m.x / 2) + ' ' + Math.round(m.vx / 9), old = next.get(key); if (!old || way.cost < old.cost) next.set(key, way);
    } yield; }
    front = [...next.values()];
  }
  return null;
}
export { HOLD };
export function* playAt(L, T, who, look, t0 = 0) {
  let r = new Cycle(L, T), p = new CyclePilot(r), edge = null, way = null, from = 0, n = 0; const fails = []; r.held = false; r.t = t0; // t0: where the moving obstacles are when you start
  while (r.state !== 'done' && r.time < 150 && fails.length < 4) {
    pace(r, who); const falling = r.state === 'drop'; if (falling && !edge) { edge = r.clone(); way = null; } else if (!falling && r.state === 'run') { edge = null; way = null; }
    r.step(way && falling ? { x: way[Math.min(way.length - 1, Math.floor(from++ / HOLD))], jump: false, dive: false } : p.step());
    if (r.state === 'fail' && edge && !way) { const found = yield* wayDown(edge, who); if (found) { r = edge.clone(); way = found; from = 0; p = new CyclePilot(r); continue; } edge = null; /* searched once, there is none */ }
    for (const e of r.events) if (e.type === 'fail') { const j = [...L.jumps].reverse().find(j => j.f < e.f + 25); fails.push({ why: e.why, at: e.f > L.edge && e.f < L.drop.end ? 'the drop' : j ? j.name : 'the start' }); } r.events.length = 0; if (look) look(r); if (++n % 10 === 0) yield;
  }
  return { done: r.state === 'done', time: r.time, fails, top: r.best, run1: r.leapAt, fall: r.touchAt - r.leapAt, drop: r.landAt - r.leapAt, run2: r.time - r.landAt, searched: !!way };
}
export function* checkCycle(T, grid = 1 / 30) {
  const L = makeLevel(T), out = { level: L, slow: null, fast: null, presses: [], tightest: null };
  for (const who of ['slow', 'fast']) {
    const speed = j => who === 'slow' ? j.v : j.vf, snaps = new Map(), passed = new Map(), look = r => { if (r.state === 'fail') return; for (const j of L.jumps) { if (!passed.has(j) && r.f >= j.f) passed.set(j, r.v); if (!snaps.has(j) && r.state !== 'drop' && r.state !== 'slide' && r.f > j.f - speed(j) * 1.3 - 5) snaps.set(j, r.clone()); } };
    out[who] = yield* playAt(L, T, who, look);
    for (const j of L.jumps) { const c = snaps.get(j); if (!c) continue; const v = passed.get(j) ?? speed(j), w = yield* pressTime(L, T, j, c, v, who, grid); out.presses.push({ who, j, v, plan: speed(j), ...w }); }
  }
  out.tightest = out.presses.reduce((a, b) => !a || b.width < a.width ? b : a, null); out.tight = out.presses.filter(p => p.width <= TIGHT);
  out.ok = out.slow.done && out.fast.done && !out.slow.fails.length && !out.fast.fails.length && !out.tight.length; return out;
}
