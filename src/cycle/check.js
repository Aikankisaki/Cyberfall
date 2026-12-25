// Can the whole cycle be finished with these settings? The runner's own check (src/runner/check.js) for the roofs: played at the slowest and at the fastest speed, every press
// tried early and late. In the shaft the freefall game's autopilot flies; if it hits something, every place you could steer to is searched for a way down, with a metre to spare. A generator, so the page can do it bit by bit.
import { TUNE, PR } from '../config.js';
import { dist } from '../sim.js';
import { DT } from './rules.js';
import { makeLevel } from './level.js';
import { Cycle } from './run.js';
import { CyclePilot } from './pilot.js';
import { TIGHT, SPEEDS, finish, pace as roofPace, pressTime } from '../runner/check.js';
export { TIGHT, SPEEDS, finish };
// slow: no Slipstream at all in the drop, no kicks, nothing for close calls. fast: full Slipstream all the way down
export function pace(r, who) { if (r.state === 'drop') { r.gifts = who === 'slow' ? 0 : 1; r.sim.s = who === 'slow' ? 0 : 1; } else if (r.state !== 'slide') roofPace(r, who); }
// The shaft in slices of a tenth of a second and squares of 2 m: which squares can you be in, moving one square a slice (20 of the game's 26 m/s), never less than PR + spare from anything? Gives the squares to pass through, or null
const CELL = 2, SLICE = 12, N = 33, SP = 20 * SLICE * DT, O = {}, at = i => (i - (N - 1) / 2) * CELL;
export function* wayDown(r0, who, spare = 1, to = D => D.funnel[0] + 60) {
  const c = r0.clone(), D = c.level.drop, end = to(D); while (c.state === 'drop' && c.tip < 1) { pace(c, who); c.step({ x: 0, z: 0 }); c.events.length = 0; } if (c.state !== 'drop') return null;
  const s = c.sim; let d = s.depth, vy = -s.vy, p = s.pace, t = s.t, front = new Map(), i0 = Math.round((s.x + s.vx * 0.1) / CELL + (N - 1) / 2), j0 = Math.round((s.z + s.vz * 0.1) / CELL + (N - 1) / 2); front.set(i0 * N + j0, { x: at(i0), z: at(j0), from: null, t, d }); const share = who === 'slow' ? 0 : who === 'fast' ? 1 : s.s;
  while (d < end) {
    const steps = []; for (let i = 0; i < SLICE; i++) { const R = D.roomAt(d); p += (R.pace - p) * DT * 1.2; vy += (TUNE.dive * (1 + TUNE.boost * share) * p - vy) * (1 - Math.exp(-DT / 0.7)); d += vy * DT; t += DT; if (i % 2) steps.push([d, t]); } // the game's own falling speed
    const near = new Set(); for (const [e] of steps) for (const q of s.bucket(-e)) if (!q.sensor && s.depth < -q.y + q.hy + 9) near.add(q); const [w, n, b] = D.walls(d), next = new Map();
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = at(i), z = at(j); if (Math.abs(x) > w - PR - spare || z < n + PR + spare || z > b - PR - spare) continue; const k = i * N + j, from = front.get(k) || front.get(k - 1) || front.get(k + 1) || front.get(k - N) || front.get(k + N); if (!from || Math.hypot(from.x - x, from.z - z) > SP + 0.01) continue; if (steps.every(([e, u]) => { for (const q of near) if (dist(q, x, -e, z, u, O) < PR + spare) return false; return true; })) next.set(k, { x, z, from, t, d }); }
    front = next; if (!front.size) return null; yield;
  }
  let q = [...front.values()].reduce((a, b) => Math.hypot(a.x, a.z - 8) < Math.hypot(b.x, b.z - 8) ? a : b); const path = []; while (q) { path.unshift(q); q = q.from; } return path;
}
export const follow = (path, s) => { const q = path.find(p => p.t > s.t + 0.12) || path.at(-1), k = 1 / Math.max(0.1, q.t - s.t) / TUNE.steer; return { x: (q.x - s.x) * k, z: (q.z - s.z) * k, jump: false, dive: false }; };
export function* playAt(L, T, who, look, t0 = 0) {
  let r = new Cycle(L, T), p = new CyclePilot(r), edge = null, way = null, n = 0; const fails = []; r.held = false; r.t = t0; // t0: where the moving obstacles are when you start
  while (r.state !== 'done' && r.time < 150 && fails.length < 4) {
    pace(r, who); const falling = r.state === 'drop'; if (falling && !edge) { edge = r.clone(); way = null; } else if (!falling && r.state === 'run') { edge = null; way = null; }
    r.step(way && falling ? r.tip < 1 ? { x: 0, z: 0, jump: false, dive: false } : follow(way, r.sim) : p.step());
    if (r.state === 'fail' && edge && !way) { const found = yield* wayDown(edge, who); if (found) { r = edge.clone(); way = found; p = new CyclePilot(r); continue; } edge = null; /* searched once, there is none */ }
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
