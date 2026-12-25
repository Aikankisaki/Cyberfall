// A test player for the whole cycle: the runner's own on the roofs, and in the shaft the freefall game's own autopilot (src/bot.js), which plays by the same input as you.
import { Bot, KINDS } from '../bot.js';
import { DT, C } from './rules.js';
import { Pilot, lineAt } from '../runner/pilot.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), NONE = { x: 0, z: 0, jump: false, dive: false };
export class CyclePilot extends Pilot {
  // o.kick: goes for walls and kicks off them. o.kind: a player of the freefall game (cautious, risky). Without wobble and react it flies the safe line with a steady hand
  constructor(run, o = {}) { super(run, o); this.goKick = !!o.kick; this.kind = o.kind ? KINDS[o.kind] : { ...KINDS.cautious, delay: o.react || 0, wander: o.wobble || 0, jitter: o.wobble ? 0.08 : 0 }; this.seed = o.seed || 1; this.plan = []; this.rest = 0; }
  step() {
    const r = this.run; if (r.state === 'slide') { this.tx = null; return { ...NONE, x: clamp((lineAt(r.level, r.f) - r.x) / 2.5, -1, 1) }; }
    if (r.state !== 'drop') { const o = super.step(); if (r.state === 'run' && r.f > r.level.edge - r.v * 0.5 && r.f < r.level.edge) o.jump = false; o.z = 0; return o; }
    if (r.tip < 1) { this.plan = []; this.rest = 0.6; return NONE; } if (this.plan.length) return this.plan.shift();
    if (this.at !== r.sim) { this.at = r.sim; this.bot = new Bot(r.sim, 'cautious', this.seed + r.fails); this.bot.k = this.kind; }
    const q = this.bot.input(); this.rest -= DT; if (this.goKick && this.rest <= 0 && this.n++ % 12 === 0 && this.try()) return this.plan.shift(); return { x: q.x, z: q.z, jump: q.wings, dive: false };
  }
  try() { // to a wall, kick, and back to the safe line: tried out first, and only done if it ends well
    const D = this.run.level.drop, back = c => { const s = c.sim, p = D.safe(s.depth + 32, {}); return { ...NONE, x: clamp((p.x - s.x - s.vx * 0.2) / 10, -1, 1), z: clamp((p.z - s.z - s.vz * 0.2) / 10, -1, 1) }; };
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (this.last === x + ' ' + z) continue; const c = this.run.clone(), list = []; let n = 0; c.free = true; const go = o => { list.push(o); c.step(o); c.events.length = 0; return c.state === 'drop'; };
      while (n++ < 110 && !c.touched && go({ ...NONE, x, z })); if (!c.touched || c.state !== 'drop') continue; const k = c.kicks || 0; if (!go({ ...NONE, x, z, jump: true }) || c.kicks !== k + 1) continue; n = 0; while (n++ < 150 && go(back(c))); if (c.state === 'fail') continue; this.plan = list; this.last = x + ' ' + z; this.rest = 0.5; return true; } return false;
  }
}
export function play(run, o = {}, max = 120) { const p = new CyclePilot(run, o), log = []; while (run.state !== 'done' && run.time < max && !(o.until && o.until(run))) { if (o.pace) o.pace(run); run.step(p.step()); for (const e of run.events) log.push({ t: run.time, at: run.f, y: run.y, v: run.v, ...e }); run.events.length = 0; if (run.fails > (o.fails ?? 20)) break; } return log; }
