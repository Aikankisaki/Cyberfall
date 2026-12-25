// The runner's own movement on the roofs (src/runner/run.js, not copied, so your runner feel is the same code), and between them a drop that is played by the
// freefall game's own Sim (src/sim.js): its speed, steering, contacts, close calls and Slipstream. New here: the leap, kicks off safe walls and the landing curve.
import { TUNE, PR } from '../config.js';
import { Sim } from '../sim.js';
import { Run } from '../runner/run.js';
import { DT, TOP, R, C, smooth } from './rules.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SPAN = TUNE.dive * TUNE.boost; // m/s that full Slipstream adds
class Fall extends Sim {
  constructor(level, t) { super(level, TUNE, t); this.hit = null; }
  crash(c) { if (c.name === 'tower') { this.vy *= 0.88; return; } /* only red ends a fall, never a grey wall */ this.hit = c; this.state = 'crash'; } // the freefall game rewinds here; this mode puts you back at the edge
  clone() { const c = Object.assign(Object.create(Fall.prototype), this); c.done = this.done.slice(); c.near = this.near.slice(); c.active = this.active.slice(); c.wall = { ...this.wall }; c.hist = []; c.events = []; return c; }
}
export class Cycle extends Run {
  place(c) { super.place(c); this.sim = null; this.tip = 0; this.touchT = 0; this.touched = this.spent = null; this.path = 0; }
  clone() { const c = Object.assign(Object.create(Cycle.prototype), this); c.done = this.done.slice(); c.close = new Map(this.close); c.events = []; if (this.sim) c.sim = this.sim.clone(); return c; }
  get falling() { return this.state === 'drop'; }
  step(input) {
    if (this.state !== 'drop' && this.state !== 'slide') {
      super.step(input); if ((this.state === 'air' || this.state === 'run') && this.f >= this.level.edge && this.f < this.level.drop.end - 1) this.leap(); return;
    }
    this.t += DT; this.time += DT; const press = input.jump && !this.held; this.held = !!input.jump; if (press) this.buf = R.buffer + 1e-6; else this.buf -= DT;
    const ix = clamp(input.x, -1, 1); if (this.state === 'drop') this.fallStep(ix); else this.slideStep(ix);
    this.best = Math.max(this.best, this.v);
  }
  // ---- over the edge: all your speed stays, only its direction tips from forward to down
  leap() {
    const D = this.level.drop, U = Math.hypot(this.v, this.vy), s = this.sim = new Fall(D, this.t); this.from = Math.atan2(-this.vy, this.v); this.tip = 0; this.state = 'drop'; this.wall = null; this.kickT = 0; this.coy = this.coyWall = 0; this.buf = 0; this.sliding = false; this.leapAt = this.time; this.leapV = U; this.cp = this.level.leapCp; this.pushT = 0;
    s.pace = C.pace.open; s.s = this.gifts ? clamp((U / (TUNE.dive * s.pace) - 1) / TUNE.boost, 0, 1) : 0; s.vx = this.vx; s.x = this.x; s.y = this.y + C.mid; s.maxDepth = -s.y; s.chain = this.chain; s.chainT = this.chainT; this.v = U; this.emit('leap', { v: U });
  }
  fallStep(ix) {
    const s = this.sim, D = this.level.drop, T = this.tune;
    if (this.tip < 1) {
      this.tip = Math.min(1, this.tip + DT / T.tip); s.t = this.t; const a = this.from + (Math.PI / 2 - this.from) * smooth(this.tip), R0 = D.roomAt(-s.y), ex = Math.abs(s.x) - R0.hw - 5; // the freefall game's steering, soft edges and pull of gravity, along a turning path
      s.vx += (ix * TUNE.steer - (ex > 0 ? Math.sign(s.x) * Math.min(34, ex * 3.2) : 0) - s.vx) * (1 - Math.exp(-DT / TUNE.weight)); s.x += s.vx * DT;
      const top = TUNE.dive * (1 + TUNE.boost * s.s) * s.pace; if (top > this.v) this.v += (top - this.v) * (1 - Math.exp(-DT / 0.7)); s.vy = -this.v * Math.sin(a); s.y += s.vy * DT; this.f += this.v * Math.cos(a) * DT; s.maxDepth = Math.max(s.maxDepth, -s.y);
    } else {
      this.sides(ix); if (this.kickT > 0) { this.kickT -= DT; s.vx = this.kickX + ix * 5; if (ix * this.kickX < -0.5 * C.kick && this.kickAge > 0.25) this.kickT = 0; this.kickAge += DT; } // steer against a kick to end it
      s.t = this.t - DT; s.z = -this.f; s.vz = 0; s.step({ x: this.kickT > 0 ? Math.sign(this.kickX) : ix, z: 0, wings: false }); s.z = -this.f; this.f += clamp((D.plane(s.y) - this.f) * 1.5, -10, 10) * DT; if (!this.gifts) s.s = 0; this.v = Math.abs(s.vy);
    }
    this.x = s.x; this.vx = s.vx; this.vy = s.vy; this.y = s.y - C.mid; this.skim = s.skimming; this.skimSide = s.skimSide; this.chain = s.chain; this.chainT = s.chainT;
    for (const e of s.events) {
      if (e.type === 'near') { this.nears++; this.emit('near', { ...e, dv: [0.05, 0.1, 0.17][e.tier] * SPAN * this.gifts }); }
      else if (e.type === 'wall') this.emit('skimmed', e); else if (e.type === 'scrape' || e.type === 'surge') this.emit(e.type, e);
    } s.events.length = 0;
    if (s.hit) return this.fail(`hit a red ${s.hit.name}`);
    const F = D.face, k = C.lean, n = (this.f - this.level.edge) * Math.cos(k) - (F.top - s.y) * Math.sin(k); if (s.y < F.top && n <= C.mid) this.touchDown((F.top - s.y) * Math.cos(k) + (this.f - this.level.edge) * Math.sin(k));
  }
  // the side walls: a pale one is safe and gives you one kick, a plain one costs what a scrape costs in the freefall game. Neither lets you stay
  sides(ix) {
    const s = this.sim, D = this.level.drop, side = Math.sign(s.x) || 1, lim = D.limit(s.y, side), gap = lim - PR - Math.abs(s.x), p = D.panels.find(q => q.side === side && s.y <= q.y1 && s.y >= q.y0), out = (this.kickT > 0 ? this.kickX : s.vx) * side;
    if (this.touchT > 0 && (this.touchT -= DT) <= 0) { this.spent = this.touched; this.touched = null; }
    if (this.touched && p !== this.touched) this.touchT = Math.min(this.touchT, 0.1); // past its end
    if (this.spent && (gap > C.away || p && p !== this.spent)) this.spent = null; if (this.pushT > 0) { this.pushT -= DT; s.vx = -side * 12; }
    if (p && gap < C.catch && !this.touched && p !== this.spent && (out > 1 || ix * side > 0.3)) { this.touched = p; this.touchT = C.touch; this.kickT = 0; this.emit('touch', { side }); }
    if (this.touched && this.buf > 0) return this.kick();
    if (this.pushT <= 0 && gap - Math.max(0, out) * DT < 0.05) { // at the wall
      s.x = side * (lim - PR - 0.05); if (this.kickT > 0) this.kickT = 0; s.vx = 0;
      if (p && p === this.spent) this.pushT = 0.15;
      else if (!p && D.inWalls(s.y)) { s.vx = -side * Math.max(5, out * 0.5); if (s.scrapeCd <= 0) { s.s = Math.max(0, s.s - 0.18); s.scrapeCd = 0.25; s.vy *= 0.88; s.leaveWall(false); s.chain = s.chainT = 0; this.emit('scrape', { side }); } }
    }
  }
  kick() {
    const s = this.sim, D = this.level.drop, p = this.touched, dv = C.kickBoost * this.tune.boost; this.buf = 0; this.touchT = 0; this.spent = p; this.touched = null;
    const across = C.half * 2 - 2 * PR - (D.panels.some(q => q.side === -p.side && q.y0 < s.y - 45 && q.y1 > s.y - 60) ? 0.3 : 3); // all the way to a safe wall, or just short of a plain one
    this.kickX = -p.side * C.kick; this.kickT = across / C.kick - TUNE.weight; this.kickAge = 0; s.vx = this.kickX; s.vy -= dv; if (this.gifts) s.s = Math.min(1, s.s + dv / SPAN); this.kicks = (this.kicks || 0) + 1; this.emit('kick', { side: p.side, dv, drop: true });
  }
  // ---- the landing face: you slide down it and round the curve at the speed you came with
  touchDown(at) { this.state = 'slide'; this.path = at; this.v = Math.min(TOP, this.v); this.kickT = 0; this.touched = null; this.touchAt = this.time; this.sliding = true; this.follow(); this.emit('face', { v: this.v }); }
  follow() { const p = this.level.drop.at(this.path); this.down = p.down; this.f = p.f + C.mid * Math.sin(p.down); this.y = p.y + C.mid * Math.cos(p.down) - C.mid; this.vy = -this.v * Math.sin(p.down); }
  slideStep(ix) {
    this.vx += (ix * R.steer - this.vx) * (1 - Math.exp(-DT / R.weight)); this.x = clamp(this.x + this.vx * DT, -C.faceHalf + 1, C.faceHalf - 1); this.path += this.v * DT; this.skim = 0; if (this.chainT > 0 && (this.chainT -= DT) <= 0) this.chain = 0;
    const F = this.level.drop.face; if (this.path < F.length) return this.follow();
    this.down = 0; this.f = this.level.drop.end + this.path - F.length + 0.01; this.y = this.level.drop.floor; this.vy = 0; this.top = this.y; this.last = null; this.lastT = 0; this.state = 'run'; this.sliding = false; this.landAt = this.time; this.sim = null; this.emit('landed', { v: this.v });
  }
}
