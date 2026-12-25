// Can this level be finished with these settings? Played by the test player twice: at the slowest and at the fastest speed anyone can have
// at each place. Then every press is tried early and late, to see how much time it leaves. A generator, so the page can do it bit by bit.
import { DT } from './rules.js';
import { makeLevel } from './level.js';
import { Run } from './run.js';
import { Pilot } from './pilot.js';
export const TIGHT = 0.25; // seconds to press; this or less is too tight
export const SPEEDS = { slow: 'slowest', fast: 'fastest' };
// slow: never gets anything for a close call, like someone who just restarted. fast: as if every obstacle so far had been a Razor
export function pace(r, who) { r.gifts = who === 'slow' ? 0 : 1; if (who === 'fast' && r.state === 'run') { r.v = Math.max(r.v, r.roofAt(r.f)?.vf || 0); for (const j of r.level.jumps) if (r.f < j.f && r.f > j.f - r.v * 0.3) r.v = Math.max(r.v, j.vf); } }
// The test player looks 1.4 s ahead in a big drop, and now and then a car closes the way it chose. Then the whole drop is searched, from the edge
// down, for a way through that still works a metre further left and right. Gives the steering for every 0.25 s, or null: there is no such way
const HOLD = 30, STEER = [0, -0.5, 0.5, -1, 1];
export function* wayDown(r0) {
  let front = [{ trio: [-1, 0, 1].map(d => { const c = r0.clone(); c.x += d; return c; }), path: [], cost: 0 }];
  for (let k = 0; k < 24 && front.length; k++) {
    const next = new Map();
    for (const s of front) { for (const x of STEER) {
      const trio = s.trio.map(c => c.clone()); let ok = true; for (let i = 0; i < HOLD && ok; i++) for (const c of trio) { if (c.state === 'air') c.step({ x, jump: false, dive: false }); c.events.length = 0; if (c.state === 'fail') { ok = false; break; } }
      if (!ok) continue; const m = trio[1], way = { trio, path: [...s.path, x], cost: s.cost + Math.abs(x) + Math.abs(m.x) * 0.02 }; if (trio.every(c => c.state === 'run')) return way.path;
      yield; const key = Math.round(m.x / 1.5) + ' ' + Math.round((m.x - s.trio[1].x) / 1.5), old = next.get(key); if (!old || way.cost < old.cost) next.set(key, way);
    } yield; }
    front = [...next.values()];
  }
  return null;
}
export function* playAt(L, T, who, look) {
  let r = new Run(L, T), p = new Pilot(r), edge = null, way = null, from = 0; const fails = []; r.held = false; let n = 0;
  while (r.state !== 'done' && r.time < 150 && fails.length < 4) {
    pace(r, who); const falling = !!r.drop && r.state === 'air'; if (falling && !edge) { edge = r.clone(); way = null; } else if (!falling && r.state === 'run') { edge = null; way = null; }
    r.step(way && falling ? { x: way[Math.min(way.length - 1, Math.floor(from++ / HOLD))], jump: false, dive: false } : p.step());
    if (r.state === 'fail' && edge && !way) { const found = yield* wayDown(edge); if (found) { r = edge.clone(); way = found; from = 0; p = new Pilot(r); continue; } }
    for (const e of r.events) if (e.type === 'fail') { const j = [...L.jumps].reverse().find(j => j.f < e.f + 25), d = L.drops.find(d => e.f > d.f0 && e.f < d.f2); fails.push({ why: e.why, at: d ? d.name : j ? j.name : 'the start' }); } r.events.length = 0; if (look) look(r); if (++n % 10 === 0) yield;
  }
  return { done: r.state === 'done', time: r.time, fails, top: r.best };
}
// how early and how late may this press come? c0: the runner a little before it, v: the speed it will have there
export function* pressTime(L, T, j, c0, v, who, grid = 1 / 60) {
  const good = [], kick = j.kind === 'kick', [a, b] = kick ? [0, T.wall + 0.25] : [-1.1, 0.35];
  for (let i = 0; a + i * grid <= b; i++) {
    const s = a + i * grid, c = c0.clone(); if (!kick && c.f > j.f + s * v) continue;
    const p = new Pilot(c), from = c.fails; let t = 0, clock = -1, n = 0;
    while (c.state !== 'fail' && c.state !== 'done' && t < 9) {
      if (clock < 0) pace(c, who); const o = p.step();
      if (kick) { if (clock < 0) { o.jump = t >= s; if (o.jump) clock = 0; else if (c.state !== 'wall') o.x = 0; } else if (c.state === 'run') break; }
      else {
        const reach = c.f >= j.f + s * v;
        if (j.kind === 'bar') { o.jump = false; o.dive = reach && c.f < j.f + v * 0.1 + 6; }
        else if (clock < 0) { o.jump = reach; if (reach) clock = 0; }
        else { clock++; if (clock < 6) o.jump = true; else if (c.state !== 'wall' && c.f < j.f + (j.len || 0)) o.jump = false; } // one press only
        if (c.state === 'run' && c.f > j.f + (j.len || 5) + 1) break;
      }
      c.step(o); c.events.length = 0; t += DT; if (++n % 40 === 0) yield;
    }
    if (c.fails === from && c.state === 'run' && (!kick || c.f > j.end)) good.push(s);
  }
  let best = 0, len = 0, to = 0; good.forEach((g, i) => { len = i && g - good[i - 1] < grid * 1.2 ? len + 1 : 1; if (len > best) { best = len; to = g; } }); return { width: best * grid, to, from: to - (best - 1) * grid };
}
export function* checkLevel(T, grid = 1 / 30) {
  const L = makeLevel(T), out = { level: L, slow: null, fast: null, presses: [], tightest: null };
  for (const who of ['slow', 'fast']) {
    const speed = j => who === 'slow' ? j.v : j.vf, snaps = new Map(), passed = new Map(), look = r => { if (r.state === 'fail') return; for (const j of L.jumps) if (!passed.has(j) && (j.kind === 'kick' ? r.wall === L.walls[j.wall] : r.f >= j.f)) passed.set(j, r.v); for (const j of L.jumps) if (!snaps.has(j) && (j.kind === 'kick' ? r.wall === L.walls[j.wall] : r.f > j.f - speed(j) * 1.3 - 5)) snaps.set(j, r.clone()); };
    out[who] = yield* playAt(L, T, who, look);
    for (const j of L.jumps) { const c = snaps.get(j); if (!c) continue; const v = passed.get(j) ?? speed(j), w = yield* pressTime(L, T, j, c, v, who, grid); out.presses.push({ who, j, v, plan: speed(j), ...w }); }
  }
  out.tightest = out.presses.reduce((a, b) => !a || b.width < a.width ? b : a, null); out.tight = out.presses.filter(p => p.width <= TIGHT);
  out.ok = out.slow.done && out.fast.done && !out.slow.fails.length && !out.fast.fails.length && !out.tight.length; return out;
}
export const finish = gen => { let r; while (!(r = gen.next()).done); return r.value; };
