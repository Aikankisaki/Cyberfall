// Can everything be done with these settings? Played at the slowest and at the fastest speed anyone can have, once to each of the three landings, with and without the roofs along the way.
// Then every press on the roofs is tried early and late (the runner's own way of measuring, src/runner/check.js). A generator, so the page can do it bit by bit.
import { DT, TOP, R, C, PAY } from './rules.js';
import { makeLevel } from './level.js';
import { Leap } from './run.js';
import { LeapPilot } from './pilot.js';
import { TIGHT, SPEEDS, finish } from '../runner/check.js';
export { TIGHT, SPEEDS, finish };
export const LANDS = ['wide', 'slope', 'glass'], SAY = { wide: 'the wide roof', slope: 'the narrow roof', glass: 'the billboard' };
// slow: never earns anything. fast: as if everything so far had been earned
export function pace(r, who) {
  r.gifts = who === 'slow' ? 0 : 1; if (who === 'fast' && r.flying) r.g = C.span; if (who === 'slow' && r.flying) r.g = 0; if (who !== 'fast' || r.state !== 'run' || r.landing && r.f < r.level.fly.last) return;
  r.v = Math.max(r.v, r.roofAt(r.f)?.vf || 0); for (const j of r.level.jumps) if (r.f < j.f && r.f > j.f - r.v * 0.3) r.v = Math.max(r.v, j.vf);
}
export function* playAt(L, T, who, o = {}, look, t0 = 0) {
  const r = new Leap(L, T), p = new LeapPilot(r, o), fails = []; r.held = false; r.t = t0; let n = 0, next = null;
  while (r.state !== 'done' && r.time < 150 && fails.length < 3) {
    pace(r, who); r.step(p.step()); if (r.landAt && next === null && r.f >= Math.min(...L.reds.filter(c => -c.z > r.landF && Math.abs(c.x - r.x) < (c.k ? c.hl : c.hx) + 2).map(c => -c.z - (c.hz || c.r)))) next = r.time - r.landAt;
    for (const e of r.events) if (e.type === 'fail') { const j = [...L.jumps].reverse().find(j => j.f < e.f + 25); fails.push({ why: e.why, f: e.f, at: e.f > L.edge && e.f < L.fly.from ? 'the flight' : e.f < L.fly.last && e.f > L.edge ? 'the landings' : j ? j.name : 'the start' }); } r.events.length = 0; if (look) look(r); if (++n % 6 === 0) yield;
  }
  return { done: r.state === 'done', time: r.time, fails, top: r.best, run1: r.leapAt, flight: r.landAt - r.leapAt, run2: r.time - r.landAt, landed: r.landed, touches: r.touches || 0, next };
}
export function* pressTime(L, T, j, c0, v, who, grid = 1 / 60) { // how early and how late may this press come?
  const good = [], [a, b] = [-1.1, 0.35];
  for (let i = 0; a + i * grid <= b; i++) {
    const s = a + i * grid, c = c0.clone(); if (c.f > j.f + s * v) continue; const p = new LeapPilot(c), from = c.fails; let t = 0, clock = -1, n = 0;
    while (c.state !== 'fail' && c.state !== 'done' && c.state !== 'fly' && t < 9) {
      if (clock < 0) pace(c, who); const o = p.step(), reach = c.f >= j.f + s * v;
      if (j.kind === 'bar') { if (reach || c.f > j.f - 0.4 * v) o.jump = false; /* earlier it may still have something to jump over */ o.dive = reach && c.f < j.f + v * 0.1 + 6; } else if (clock < 0) { if (c.f > j.f + a * v) o.jump = reach; /* before that it may still have something else to jump over */ if (reach) clock = 0; } else { clock++; if (clock < 6) o.jump = true; else if (c.state !== 'wall' && c.f < j.f + (j.len || 0)) o.jump = false; } // one press only
      if (c.state === 'run' && c.f > j.f + (j.len || 5) + 1) break; c.step(o); c.events.length = 0; t += DT; if (++n % 40 === 0) yield;
    }
    if (c.fails === from && c.state === 'run') good.push(s);
  }
  let best = 0, len = 0, to = 0; good.forEach((g, i) => { len = i && g - good[i - 1] < grid * 1.2 ? len + 1 : 1; if (len > best) { best = len; to = g; } }); return { width: best * grid, to, from: to - (best - 1) * grid };
}
export function* checkLeap(T, grid = 1 / 30) {
  const L = makeLevel(T), out = { level: L, runs: [], presses: [], tightest: null };
  for (const who of ['slow', 'fast']) for (const land of LANDS) {
    const speed = j => who === 'slow' ? j.v : j.vf, snaps = new Map(), passed = new Map(), first = land === 'wide', look = first && (r => { if (r.state === 'fail' || r.flying) return; for (const j of L.jumps) { if (!passed.has(j) && r.f >= j.f) passed.set(j, r.v); if (!snaps.has(j) && r.f > j.f - speed(j) * 1.3 - 5) snaps.set(j, r.clone()); } });
    const q = yield* playAt(L, T, who, { land, touch: land === 'slope' }, look); out.runs.push({ who, land, ...q });
    if (first) for (const j of L.jumps) { const c = snaps.get(j); if (!c) continue; const v = passed.get(j) ?? speed(j), w = yield* pressTime(L, T, j, c, v, who, grid); out.presses.push({ who, j, v, plan: speed(j), ...w }); }
  }
  out.tightest = out.presses.reduce((a, b) => !a || b.width < a.width ? b : a, null); out.tight = out.presses.filter(p => p.width <= TIGHT); out.missed = out.runs.filter(q => q.landed !== q.land);
  out.ok = !out.missed.length && !out.tight.length && out.runs.every(q => q.done && !q.fails.length); return out;
}
export { R, TOP, PAY };
