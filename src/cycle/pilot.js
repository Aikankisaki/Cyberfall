// A test player for the whole cycle: the runner's own on the roofs, and one that looks ahead in the drop.
import { DT, C } from './rules.js';
import { Pilot, lineAt } from '../runner/pilot.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TRY = [-16, -13, -10, -7, -4, -1, 2, 5, 8, 11, 14, 16.5];
export class CyclePilot extends Pilot {
  // o.kick: goes for the safe walls and kicks. The rest as in the runner's test player
  constructor(run, o = {}) { super(run, o); this.goKick = !!o.kick; this.lag = []; this.react = Math.round((o.react || 0) / DT); }
  step() {
    const r = this.run; if (r.state === 'slide') { this.tx = null; return { x: clamp((lineAt(r.level, r.f) - r.x) / 2.5, -1, 1), jump: false, dive: false }; }
    if (r.state !== 'drop') { const o = super.step(); if (r.state === 'run' && r.f > r.level.edge - r.v * 0.5 && r.f < r.level.edge) o.jump = false; return o; }
    this.n++; if (this.n % 60 === 1) this.off = (this.rnd() * 2 - 1) * this.wobble; const s = r.sim, D = r.level.drop; let jump = false;
    if (r.touched && this.goKick && r.touchT < C.touch - 0.08) jump = !r.held && this.clear(q => q.step({ x: 0, jump: true, dive: false }), 100);
    if (r.kickT > 0) { this.tx = null; return { x: 0, jump: false, dive: false }; }
    if (this.n % 10 === 0 || this.tx === null) {
      let best = -1e9, to = r.x; const p = this.goKick && D.panels.find(p => s.y > p.y0 + 25 && s.y < p.y1 + 60 && p !== r.spent), want = p ? p.side * 19 : 0;
      for (const x of p ? [want, r.x, ...TRY] : [r.x, ...TRY]) { let bad = 0; for (const w of this.wobble ? [-this.wobble, this.wobble] : [0]) bad += this.crash(x + w, 170); const v = -bad * 10 - Math.abs(x - want) * (p ? 1 : 0.15) - Math.abs(x - r.x) * 0.3; if (v > best) { best = v; to = x; } } this.tx = to;
    }
    let x = clamp((this.tx + this.off - r.x) / 2.5, -1, 1); if (this.react) { this.lag.push(x); x = this.lag.length > this.react ? this.lag.shift() : 0; } return { x, jump, dive: false };
  }
  crash(x, n) { const c = this.run.clone(); let i = 0; for (; i < n && c.state === 'drop'; i++) c.step({ x: clamp((x - c.x) / 2.5, -1, 1), jump: false, dive: false }); return c.state === 'fail' ? n + 20 - i : 0; }
  clear(first, n) { const c = this.run.clone(); c.held = false; first(c); for (let i = 0; i < n && c.state === 'drop'; i++) c.step({ x: 0, jump: false, dive: false }); return c.state !== 'fail'; }
}
export function play(run, o = {}, max = 120) { const p = new CyclePilot(run, o), log = []; while (run.state !== 'done' && run.time < max && !(o.until && o.until(run))) { if (o.pace) o.pace(run); run.step(p.step()); for (const e of run.events) log.push({ t: run.time, at: run.f, y: run.y, v: run.v, ...e }); run.events.length = 0; if (run.fails > (o.fails ?? 20)) break; } return log; }
