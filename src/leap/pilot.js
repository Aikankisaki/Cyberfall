// A test player for the whole thing. On the roofs it plays like the runner's (src/runner/pilot.js), but only minds what is in its own lane. In the flight it tries a few ways ahead,
// takes the clear one nearest to the way drawn in the level, and then goes for the landing it was asked for.
import { R, C, DT } from './rules.js';
import { Pilot, lineAt } from '../runner/pilot.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), NONE = { x: 0, z: 0, jump: false, dive: false };
const pathAt = (P, f) => { if (f <= P[0][0]) return P[0]; for (let i = 1; i < P.length; i++) if (f <= P[i][0]) { const a = P[i - 1], b = P[i], k = (f - a[0]) / (b[0] - a[0]); return a.map((q, j) => q + (b[j] - q) * k); } return P.at(-1); };
export const aimAt = (r, x, h) => ({ ...NONE, x: clamp((x - r.x - r.vx * 0.12) / 3, -1, 1), z: clamp((r.height0 - h + (r.level.fly.A - r.dir) * r.v * 0.12) / 4, -1, 1) }); // steer towards x metres to the right and h metres above the diagonal
export class LeapPilot extends Pilot {
  // o.land: wide, slope or glass. o.touch: goes for the roofs along the way. o.press: seconds before a landing at which it presses dive (0: never). o.kick: kicks off walls it comes near. o.react: seconds it reacts late in the flight (on the roofs err does that)
  constructor(run, o = {}) { super(run, o); this.land = o.land || 'wide'; this.touch = !!o.touch; this.press = o.press || 0; this.kick = !!o.kick; this.react = o.react || 0; this.queue = []; this.goal = null; this.hold = 0; this.lookAt = o.look ?? 1.35; }
  step() {
    const r = this.run; let o = r.flying ? this.fly() : this.roofs(); o.z = o.z || 0;
    if (this.react && !r.flying) this.queue = []; else if (this.react) { this.queue.push(o); o = this.queue.length > this.react / DT ? this.queue.shift() : NONE; } return o;
  }
  roofs() {
    const r = this.run, L = r.level, T = r.tune, out = { ...NONE }; this.goal = null; this.hold = 0; this.n++; if (this.n % 60 === 1) this.off = (this.rnd() * 2 - 1) * this.wobble; const deck = r.f > L.fly.from && r.f < L.fly.last;
    let tx = lineAt(L, r.f + r.v * 0.2) + this.off; const roof = r.state === 'run' ? r.roofAt(r.f) : null;
    if (r.state === 'run' && roof) {
      if (roof.land === 'touch') tx = roof.side * L.fly.W * 0.5; const next = L.roofs.find(q => q.f0 > roof.f1 && !q.land), last = !roof.land || roof.land === 'wide' ? roof.f1 : Infinity;
      if (next && last !== L.edge && last - r.f < r.v * (this.early + this.slip('e' + last.toFixed(0) + r.fails))) out.jump = true;
      if (deck) { tx = r.x; for (const c of L.reds) { const g = -c.z - r.f; if (g < -2 || g > r.v * 1.3) continue; if (c.kind === 'sign' && r.x < c.x + c.hx + 1.5) tx = c.x + c.hx + 2.5; } if (!L.reds.some(c => -c.z > r.f - 2 && -c.z < L.fly.last)) tx = 0; }
      const mine = c => c.mv || Math.abs(r.x - c.x) < (c.k ? c.hl : c.hx) + 1.2;
      for (const c of L.reds) { const g = -c.z - r.f; if (g < -3 || g > 80 || !mine(c)) continue; if (c.kind === 'hurdle' && g > 0 && g < r.v * (0.34 + this.slip('h' + c.id + r.fails) * 0.8)) out.jump = true; if (c.kind === 'bar' && g < r.v * (0.3 + this.slip('b' + c.z + r.fails) * 0.8)) out.dive = true; }
      if (out.dive) out.jump = false;
    } else if (r.state === 'wall') { const k = T.wall * this.kicks + this.slip('w' + r.wall.id + r.fails); if (r.wallT > k || r.f > r.wall.f1 - r.v * 0.12) out.jump = true; tx = r.x; } else if (r.kickT > 0 || deck) tx = r.x;
    out.x = clamp((tx - r.x) / 2.5, -1, 1); out.jump = out.jump && !r.held; return this.force ? this.force(r, out) : out;
  }
  fly() {
    const r = this.run, L = r.level, F = L.fly; this.n++; const near = F.aim[this.land]; let x, h; if (this.n % 40 === 1) { this.off = (this.rnd() * 2 - 1) * this.wobble; this.offH = (this.rnd() * 2 - 1) * this.wobble; }
    const roof = this.touch && F.touch.find(t => r.f > t.f0 - 80 && r.f < t.f1);
    if (r.f > L.rows.at(-1).f + 3) { x = near[0]; h = 0; this.goal = { x, h }; } // past the last obstacle: straight for the landing
    else if (this.hold-- <= 0) { // ten times a second
      this.hold = 12; const p = pathAt(L.path, r.f + r.v * 0.55); x = roof ? roof.side * F.W * 0.5 : p[1]; h = roof ? -8 : p[2]; let best = -1e9; if (this.test([x, h]) === 0) this.goal = { x, h }; else
      for (const q of [[x, h], [r.x, r.height0], ...GRID.map(([a, b]) => [a * F.W, b])]) { const s = this.test(q) - Math.hypot(q[0] - x, q[1] - h) - Math.hypot(q[0] - r.x, q[1] - r.height0) * 0.25; if (s > best) { best = s; this.goal = { x: q[0], h: q[1] }; } }
    }
    const o = aimAt(r, this.goal.x + this.off, this.goal.h + (this.offH || 0)); o.jump = this.kick && !!r.touched && !r.held && this.sure(o);
    if (this.press) { const a = r.ahead(1); o.dive = !!a && a.t < this.press; } return this.force ? this.force(r, o) : o;
  }
  test([x, h]) { let bad = 0; for (const w of this.wobble ? [-this.wobble, this.wobble] : [0]) { const c = this.run.clone(); c.gifts = this.run.gifts; const n = Math.round(this.lookAt / DT); let i = 0; for (; i < n && c.flying; i++) { c.step(aimAt(c, x + w, h + w * 0.7)); c.events.length = 0; } if (c.state === 'fail') bad += (i - n) * 3 - 400; else if (c.scrapeCd > 0) bad -= 20; } return bad; }
  sure(o) { const c = this.run.clone(); c.step({ ...o, jump: true }); for (let i = 0; i < 150 && c.flying; i++) c.step(aimAt(c, 0, c.height0)); return c.state !== 'fail'; }
}
const GRID = []; for (const a of [-0.88, -0.6, -0.3, 0, 0.3, 0.6, 0.88]) for (const b of [-24, -14, -5, 5, 14, 24]) GRID.push([a, b]);
export function play(run, o = {}, max = 120) { const p = new LeapPilot(run, o), log = []; run.held = false; while (run.state !== 'done' && run.time < max && !(o.until && o.until(run))) { if (o.pace) o.pace(run); run.step(p.step()); if (o.see) o.see(run); for (const e of run.events) log.push({ t: run.time, at: run.f, y: run.y, v: run.v, ...e }); run.events.length = 0; if (run.fails > (o.fails ?? 20)) break; } return log; }
