// The runner's own movement on the roofs (src/runner/run.js, not copied, so your runner feel is the same code), and between them the freefall game itself: its Sim (src/sim.js) moves you
// down the shaft with its own numbers, steering on both axes, wings, contacts, close calls and Slipstream. New here: the handover at the edge, kicks off walls, and the landing curve.
import { TUNE, PR } from '../config.js';
import { Sim, dist } from '../sim.js';
import { Run } from '../runner/run.js';
import { DT, TOP, R, C, smooth } from './rules.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SPAN = TUNE.dive * TUNE.boost, O = { nx: 0, ny: 0, nz: 0 }; // SPAN: m/s that full Slipstream adds
export class Fall extends Sim {
  constructor(level, t) { super(level, TUNE, t); this.hit = null; }
  crash(c) { this.hit = c; this.state = 'crash'; } // the freefall game rewinds here; this mode puts you back at the edge
  clone() { const c = Object.assign(Object.create(Fall.prototype), this); c.done = this.done.slice(); c.near = this.near.slice(); c.active = this.active.slice(); c.wall = { ...this.wall }; c.hist = []; c.events = []; return c; }
}
export class Cycle extends Run {
  place(c) { super.place(c); this.sim = null; this.tip = 0; this.touched = this.spent = null; this.touchT = 0; this.path = 0; this.free = false; }
  clone() { const c = Object.assign(Object.create(Cycle.prototype), this); c.done = this.done.slice(); c.close = new Map(this.close); c.events = []; if (this.sim) c.sim = this.sim.clone(); return c; }
  step(input) { // {x, z: -1..1 (z: towards the bottom of the screen, only used in the drop), jump, dive}
    if (this.state !== 'drop' && this.state !== 'slide') {
      super.step(input); if ((this.state === 'air' || this.state === 'run') && this.f >= this.level.edge && this.f < this.level.drop.end - 1) this.leap(); return;
    }
    this.t += DT; this.time += DT; const press = input.jump && !this.held; this.held = !!input.jump; if (press) this.buf = R.buffer + 1e-6; else this.buf -= DT;
    if (this.state === 'drop') this.fallStep(input); else this.slideStep(clamp(input.x, -1, 1));
    this.best = Math.max(this.best, this.v);
  }
  // ---- the handover: the freefall game's Sim takes over your place and speed. While the camera tips, your speed turns from forward to down without getting less
  leap() {
    const D = this.level.drop, U = Math.hypot(this.v, this.vy), s = this.sim = new Fall(D, this.t); this.from = Math.atan2(-this.vy, this.v); this.tip = 0; this.state = 'drop'; this.wall = null; this.kickT = 0; this.coy = this.coyWall = 0; this.buf = 0; this.sliding = false; this.leapAt = this.time; this.leapV = U; this.cp = this.level.leapCp;
    s.pace = D.rooms[0].pace; s.s = this.gifts ? clamp((U / (TUNE.dive * s.pace) - 1) / TUNE.boost, 0, 1) : 0; s.vx = this.vx; s.x = this.x; s.y = this.y + C.mid - D.y0; s.z = D.f0 - this.f; s.vz = -this.v; s.vy = this.vy; s.maxDepth = Math.max(0, -s.y); s.chain = this.chain; s.chainT = this.chainT; this.side = 0; this.v = U; this.emit('leap', { v: U });
  }
  fallStep(i) {
    const s = this.sim, D = this.level.drop, ix = clamp(i.x, -1, 1), iz = clamp(i.z || 0, -1, 1); if (!i.jump) this.free = true; // a jump button you still hold from the roof, or from a kick, does not open the wings
    if (this.tip < 1) {
      this.tip = Math.min(1, this.tip + DT / this.tune.tip); const k = smooth(this.tip), a = this.from + (Math.PI / 2 - this.from) * k, w = 1 - Math.exp(-DT / TUNE.weight); s.t = this.t; s.time += DT; // the game's steering, with up and down growing from nothing to all of it
      s.vx += (ix * TUNE.steer - s.vx) * w; this.side += (iz * TUNE.steer * k - this.side) * w; const top = TUNE.dive * (1 + TUNE.boost * s.s) * s.pace; if (top > this.v) this.v += (top - this.v) * (1 - Math.exp(-DT / 0.7));
      s.vy = -this.v * Math.sin(a); s.vz = this.side - this.v * Math.cos(a); s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT; if (s.depth > s.maxDepth) s.maxDepth = s.depth;
    } else {
      this.reach(ix, iz); let x = ix, z = iz; const K = this.kickT > 0 ? this.kicked : null;
      if (K) { this.kickT -= DT; this.kickAge += DT; const along = K.nx ? s.vz : s.vx; if (K.nx) { s.vx = K.nx * C.kick; s.vz = along; x = K.nx; } else { s.vz = K.nz * C.kick; s.vx = along; z = K.nz; } if (this.kickAge > 0.25 && ix * K.nx + iz * K.nz < -0.5) this.kickT = 0; } // steer against a kick to end it
      s.t = this.t - DT; s.step({ x, z, wings: !!i.jump && this.free }); if (!s.hit) this.lead(); if (!this.gifts) s.s = 0; this.v = Math.abs(s.vy);
    }
    this.x = s.x; this.vx = s.vx; this.vy = s.vy; this.y = s.y + D.y0 - C.mid; this.f = D.f0 - s.z; this.skim = s.skimming; this.skimSide = s.skimSide; this.chain = s.chain; this.chainT = s.chainT;
    for (const e of s.events) { if (e.type === 'near') { this.nears++; e.dv = [0.05, 0.1, 0.17][e.tier] * SPAN * this.gifts; } this.emit(e.type === 'wall' ? 'skimmed' : e.type, e); } s.events.length = 0;
    if (s.hit) return this.fail(s.hit.name === 'tower' ? 'hit the red roof of a tower' : `hit a red ${{ slab: 'housing', traffic: 'car' }[s.hit.name] || s.hit.name}`);
    const at = D.touch(this.f, this.y + C.mid); if (at !== null) this.touchDown(at);
  }
  lead() { // the leaning walls of the mouth and of the last three seconds: they lead you in and never cost anything
    const s = this.sim, D = this.level.drop, d = s.depth; if (!D.led(d)) return; const [x, n, b] = D.walls(d).map((q, i) => i === 1 ? q + PR : q - PR);
    if (Math.abs(s.x) > x) { s.x = Math.sign(s.x) * x; if (s.vx * s.x > 0) s.vx = 0; } if (s.z < n) { s.z = n; if (s.vz < 0) s.vz = 0; } else if (s.z > b) { s.z = b; if (s.vz > 0) s.vz = 0; }
  }
  // ---- kicks: within a metre of any grey wall, whichever way it faces, the jump button launches you away from it
  reach(ix, iz) {
    const s = this.sim; if (this.touchT > 0) this.touchT -= DT; if (this.spent && (s.x * this.spent.nx + s.z * this.spent.nz) - this.spent.at - PR > C.away) this.spent = null;
    for (const c of s.bucket(s.y)) if (c.name === 'tower') {
      const d = dist(c, s.x, s.y, s.z, s.t, O); if (d > PR + C.catch || Math.abs(O.ny) > 0.35) continue; const nx = Math.abs(O.nx) > Math.abs(O.nz) ? Math.sign(O.nx) : 0, nz = nx ? 0 : Math.sign(O.nz), at = nx ? c.x * nx + c.hx : c.z * nz + c.hz, vn = s.vx * O.nx + s.vz * O.nz;
      if (d < PR + 0.4 && vn < -14.9) { const m = -14.9 - vn; s.vx += O.nx * m; s.vz += O.nz * m; if (this.kickT > 0 && this.kicked.nx * O.nx + this.kicked.nz * O.nz < -0.5) this.kickT = 0; } // in the freefall game a hard hit on a wall ends the dive. Here you need the walls, so it counts as the game's scrape
      const old = this.spent; if (old && old.nx === nx && old.nz === nz && Math.abs(old.at - at) < 0.5) continue; if (vn > 1 || this.kickT > 0 && this.kickAge < 0.1) continue;
      if (!this.touched || this.touched.nx !== nx || this.touched.nz !== nz) { if (this.touchT <= 0 || this.touched) this.emit('touch', { side: -nx, sideZ: -nz }); } this.touched = { nx, nz, at }; this.touchT = C.touch;
    }
    if (this.touchT <= 0) this.touched = null; if (this.touched && this.buf > 0) this.kick();
  }
  kick() {
    const s = this.sim, w = this.touched, dv = C.kickBoost * this.tune.boost; this.buf = 0; this.touchT = 0; this.kicked = this.spent = w; this.touched = null; this.free = false; this.kickT = C.kickTime; this.kickAge = 0;
    s.vy -= dv; if (this.gifts) s.s = Math.min(1, s.s + dv / SPAN); this.kicks = (this.kicks || 0) + 1; this.emit('kick', { side: -w.nx, sideZ: -w.nz, dv, drop: true });
  }
  // ---- the landing face: you slide down it and round the curve, never slower than you came
  touchDown(at) { this.state = 'slide'; this.path = at; this.v = Math.min(TOP, this.v); this.kickT = 0; this.touched = null; this.touchAt = this.time; this.sliding = true; this.follow(); this.emit('face', { v: this.v }); }
  follow() { const p = this.level.drop.at(this.path); this.down = p.down; this.f = p.f + C.mid * Math.sin(p.down); this.y = p.y + C.mid * Math.cos(p.down) - C.mid; this.vy = -this.v * Math.sin(p.down); }
  slideStep(ix) {
    this.vx += (ix * R.steer - this.vx) * (1 - Math.exp(-DT / R.weight)); this.x = clamp(this.x + this.vx * DT, -C.faceHalf + 1, C.faceHalf - 1); this.v = Math.min(TOP, this.v + this.tune.gravity * Math.sin(this.down) * R.slide * DT); if (this.v < this.level.landV) this.v = Math.min(this.level.landV, this.v + 45 * DT); /* sliding down gives speed by the runner's own rule for slopes, and what wings or scrapes just cost you comes back */ this.path += this.v * DT; this.skim = 0; if (this.chainT > 0 && (this.chainT -= DT) <= 0) this.chain = 0;
    const F = this.level.drop.face; if (this.path < F.length) return this.follow();
    this.down = 0; this.f = this.level.drop.end + this.path - F.length + 0.01; this.y = this.level.drop.floor; this.vy = 0; this.top = this.y; this.last = null; this.lastT = 0; this.state = 'run'; this.sliding = false; this.landAt = this.time; this.sim = null; this.emit('landed', { v: this.v });
  }
}
