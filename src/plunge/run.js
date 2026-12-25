// The movement. One body, one speed `v` along the path, one path angle `dir` (0 level, 90 degrees straight down) and two sideways speeds: `sx` to the right and `sn` square to the path, which is
// forward in a plunge and upwards in a glide. Every step in the air is the same few lines, whatever you do: wings, boost and leap only change what the angle is pulled to and what the drag is.
// Obstacles are measured with the freefall game's own dist(), close calls have its distances (NEAR). No drawing and no browser here.
import { TUNE, NEAR, PR } from '../config.js';
import { dist } from '../sim.js';
import { DT, C, RAD, drag } from './rules.js';
import { W } from './level.js';
const O = { nx: 0, ny: 0, nz: 0 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
const NAMES = { slab: 'block', traffic: 'car', sign: 'blade', kerb: 'low wall at the edge' };
export class Plunge {
  constructor(level) {
    this.level = level; this.t = 0; this.time = 0; this.events = []; this.fails = 0; this.nears = 0; this.boosts = 0; this.kicks = 0; this.perfects = 0; this.best = 0; this.bar = 0; this.cp = 0; this.cpBar = 0; this.held = true;
    this.done = new Uint8Array(level.reds.length); this.landed = []; this.place(level.cps[0]);
  }
  place(c) {
    this.f = c.f; this.x = c.x; this.y = c.y; this.v = c.v; this.dir = c.dir; this.turn = 0; this.sx = this.sn = 0; this.w = 0; this.state = c.dir ? 'air' : 'run'; this.roof = null; this.boostT = 0; this.flat = false; this.wall = null; this.wallT = 0; this.kickT = 0; this.kx = this.kn = 0; this.buf = 0; this.coy = 0; this.tap = -9; this.tapBefore = -9; this.scrapeCd = 0; this.timer = 0; this.nearAt = -9; this.nearTier = 0; this.skim = 0; this.skimSide = 0; this.why = ''; this.hop = null; this.close = new Map();
    if (!c.dir) this.roof = this.level.roofs.find(r => c.f > r.af && c.f < r.bf); for (const r of this.level.reds) if (r.y < c.y + 3) this.done[r.id] = 0;
  }
  clone() { const c = Object.assign(Object.create(Plunge.prototype), this); c.done = this.done.slice(); c.close = new Map(this.close); c.events = []; c.landed = this.landed.slice(); return c; }
  emit(type, d = {}) { d.type = type; this.events.push(d); }
  get gliding() { return this.w > 0.5; }
  get boosting() { return this.boostT > 0; }
  get vf() { return this.v * Math.cos(this.dir) + this.sn * Math.sin(this.dir); }
  get vy() { return -this.v * Math.sin(this.dir) + this.sn * Math.cos(this.dir); }
  charge(k) { const was = this.bar; this.bar = Math.min(1, this.bar + k); if (was < 1 && this.bar >= 1 - 1e-9) { this.bar = 1; this.emit('full'); } }
  fail(why) { if (this.state === 'fail') return; this.state = 'fail'; this.why = why; this.timer = 0; this.fails++; this.emit('fail', { why, x: this.x, y: this.y, f: this.f }); }

  // what a tap of the action button would do right now
  get action() { return this.state === 'run' || this.coy > 0 ? 'leap' : this.landsIn() < C.perfect + 0.15 ? 'land' : this.wall ? 'kick' : this.bar >= 1 ? 'boost' : ''; }
  landsIn() { const vy = this.vy; if (this.state !== 'air' || vy >= 0) return 9; for (const r of this.level.roofs) { const t = (r.ay + C.mid - this.y) / vy, f = this.f + this.vf * t; if (t >= 0 && t < 1 && f > r.af && f < r.bf) return t; } return 9; }

  // {x: -1..1 to the right, z: -1..1 towards the bottom of the screen, wings: held, act: the action button}
  step(i) {
    this.t += DT; if (this.state === 'done') { this.sx *= 0.98; this.sn *= 0.98; this.v *= 1 - 0.25 * DT; this.y -= this.v * DT; return; } // through the finish: you fall on and slow down
    this.time += DT; const press = !!i.act && !this.held; this.held = !!i.act; this.hold = !!i.wings; this.buf = press ? C.buffer + 1e-6 : this.buf - DT;
    if (this.state === 'fail') { this.timer += DT; if (this.timer >= C.fail) { const b = this.buf; this.place(this.level.cps[this.cp]); this.bar = this.cpBar; this.buf = b; this.emit('restart'); } return; }
    if (this.scrapeCd > 0) this.scrapeCd -= DT; const ix = clamp(i.x || 0, -1, 1), iz = clamp(i.z || 0, -1, 1);
    if (this.state === 'run') this.runStep(ix); else this.airStep(ix, iz, press);
    if (this.state === 'fail') return; this.hits(); if (this.state === 'fail') return;
    this.best = Math.max(this.best, this.v); const L = this.level;
    if (this.state === 'air') for (let n = this.cp + 1; n < L.cps.length && L.cps[n].dir && this.y < L.cps[n].y; n++) this.reach(n);
    if (this.y < L.finish) { this.state = 'done'; this.emit('done', { time: this.time }); }
  }
  reach(n) { this.cp = n; this.cpBar = this.bar; }

  // ---- on a roof: straight ahead at the speed you brought
  runStep(ix) {
    this.w = Math.max(0, this.w - DT / C.open); this.sx += (ix * C.roofSteer - this.sx) * (1 - Math.exp(-DT / C.roofWeight)); this.x += this.sx * DT; this.f += this.v * DT; this.sides(); this.skim = 0;
    if (this.buf > 0) return this.leap(); if (this.f > this.roof.bf) { this.state = 'air'; this.hop = this.roof; this.roof = null; this.coy = C.coyote; this.turn = 0; this.leaptAt = this.time; this.emit('edge'); }
  }
  leap() { this.buf = this.coy = 0; if (this.state === 'run') this.leaptAt = this.time; this.hop = this.roof || this.hop; this.roof = null; this.state = 'air'; this.dir = -C.leap; this.turn = 0; this.sn = 0; this.emit('leap', { v: this.v }); }

  // ---- in the air: always this
  airStep(ix, iz, press) {
    if (this.coy > 0) this.coy -= DT; this.near(); if (press) { this.tapBefore = this.tap; this.tap = this.time; }
    if (this.buf > 0) this.act(press);
    this.w = clamp(this.w + (this.hold ? 1 : -1) * DT / C.open, 0, 1); if (this.hold !== this.was) { if (this.was !== undefined) this.emit(this.hold ? 'open' : 'close'); this.was = this.hold; }
    if (this.boostT > 0) { if (!this.hold && this.boostHeld) this.flat = false; this.boostHeld = this.hold; this.boostT -= DT; if (this.boostT <= 0) { this.boostT = 0; this.flat = false; this.emit('spent'); } }
    // the angle of the path, on a soft spring that never overshoots
    const on = this.boostT > 0, to = on && this.flat ? C.flat : this.hold ? C.wings : C.down, k = on && this.flat ? C.bendFlat : C.bend; this.turn += (k * k * (to - this.dir) - 2 * k * this.turn) * DT; this.dir += this.turn * DT;
    // the speed along it: the share of gravity that pulls that way, drag, thrust
    this.v += (C.gravity * Math.sin(this.dir) - drag(on ? 0 : this.w) * this.v * this.v + (on ? C.thrust * Math.max(0, 1 - this.v / C.boostTop) : 0)) * DT; this.v = Math.max(20, this.v);
    // steering on two axes
    const steep = clamp((this.dir - 50 * RAD) / (35 * RAD), 0, 1), a = 1 - Math.exp(-DT / mix(TUNE.weight, TUNE.wingWeight, this.w)); let tx = ix * mix(TUNE.steer, TUNE.wingSteer, this.w), tn = -iz * mix(C.steerGlide, TUNE.steer, steep);
    if (this.kickT > 0) { this.kickT -= DT; if (Math.abs(this.kx) > 0.1) { if (this.kickT < 0.15 && ix * this.kx < -0.5) this.kickT = 0; tx = this.kx * C.kick; } if (Math.abs(this.kn) > 0.1) { if (this.kickT < 0.15 && -iz * this.kn < -0.5) this.kickT = 0; tn = this.kn * C.kick; } }
    this.sx += (tx - this.sx) * a; this.sn += (tn - this.sn) * a;
    this.x += this.sx * DT; this.f += this.vf * DT; this.y += this.vy * DT;
    this.sides(); this.surfaces();
  }
  act(press) { // a tap: leap, land, kick, or else boost
    if (this.coy > 0) return this.leap(); const land = this.landsIn(); if (land < C.perfect + 0.15) { this.buf = 0; return; } // counted when you touch down
    if (this.wall) { const { nx, nf, ny } = this.wall; this.buf = 0; this.kx = nx; this.kn = nf * Math.sin(this.dir) + ny * Math.cos(this.dir); this.kickT = C.kickTime; this.v += C.kickGain; this.wall = null; this.wallT = 0; this.tap = -9; this.kicks++; return this.emit('kick', { side: -nx, up: -this.kn }); }
    if (press && this.bar >= 1) { this.buf = 0; this.bar = 0; this.boostT = C.boost; this.flat = this.hold || this.dir < 60 * RAD; this.boostHeld = this.hold; this.tap = -9; this.boosts++; return this.emit('boost', { flat: this.flat }); } // forward is where you are heading: level in a glide or after a leap, faster down in a plunge
    if (press && !this.wall) this.emit('empty');
  }
  // ---- pale walls: nearest one, for kicks and for the light at the edge of the picture
  near() {
    let d = C.near, w = null; const s = Math.sign(this.x) || 1, g = W - Math.abs(this.x) - PR; if (g < d) { d = g; w = { nx: -s, nf: 0, ny: 0 }; }
    for (const q of this.level.near(this.y).surf) { if (q.kind !== 'wall') continue; const e = this.off(q); if (e < d + PR && e > -1) { d = e - PR; w = { nx: 0, nf: O.nx, ny: O.ny }; } }
    if (w && this.kickT <= 0) { this.wall = w; this.wallT = C.touch; } else if ((this.wallT -= DT) <= 0) this.wall = null; this.gap = w ? Math.max(0, d) : 99;
  }
  off(q) { // how far from this wall, or behind it (negative). Writes the direction away from it into O
    const pf = this.f - q.af, py = this.y - q.ay, u = pf * q.tf + py * q.ty; if (u >= 0 && u <= q.len) { O.nx = q.nf; O.ny = q.ny; const e = pf * q.nf + py * q.ny; return e < -4 ? 99 : e; }
    const cf = u < 0 ? pf : this.f - q.bf, cy = u < 0 ? py : this.y - q.by, r = Math.hypot(cf, cy) || 1e-6; O.nx = cf / r; O.ny = cy / r; return cf * q.nf + cy * q.ny < 0 && r > 1 ? 99 : r;
  }
  sides() { const m = W - PR; if (Math.abs(this.x) <= m) return; const s = Math.sign(this.x), into = this.sx * s; this.x = s * m; this.sx = 0; if (this.kx * s > 0) this.kickT = 0; if (into > 4 && this.state === 'air') this.scrape(s, 0); }
  surfaces() {
    for (const q of this.level.near(this.y).surf) {
      const e = this.off(q); if (q.kind === 'roof') { if (e < C.mid && this.vy < 0 && this.f >= q.af && this.f <= q.bf) return this.land(q); continue; } if (e >= PR) continue; if (q.kind === 'floor') return this.fail('hit the bottom of the shaft');
      const nf = O.nx, ny = O.ny; this.f += nf * (PR - e); this.y += ny * (PR - e); const pf = Math.cos(this.dir), py = -Math.sin(this.dir), pn = pf * nf + py * ny, sn = (Math.sin(this.dir) * nf + Math.cos(this.dir) * ny) * this.sn, into = -(pn * this.v + sn); // how fast you go into it
      if (pn < 0) { const tf = pf - pn * nf, ty = py - pn * ny, l = Math.hypot(tf, ty) || 1e-6; this.v = Math.max(20, this.v * l); this.dir = Math.atan2(-ty, tf); this.turn = 0; } if (sn < 0) this.sn = 0; if (this.kickT > 0 && Math.abs(this.kn) > 0.1) this.kickT = 0; if (into > 4) this.scrape(0, nf);
    }
  }
  scrape(side, fwd) { if (this.scrapeCd > 0) return; this.scrapeCd = 0.25; this.v = Math.max(20, this.v * C.scrape); this.emit('scrape', { side, fwd }); }

  land(roof) { // costs speed, unless you tapped in the last moment. Fills half the bar, once for every roof
    const was = this.v, again = this.hop === roof, good = this.time - this.tap <= C.perfect + DT && this.tap - this.tapBefore > C.early; this.y = roof.ay + C.mid; this.state = 'run'; this.roof = roof; this.dir = 0; this.turn = 0; this.sn = 0; this.boostT = 0; this.flat = false; this.kickT = 0; this.wall = null; this.tap = this.tapBefore = -9; this.buf = 0; this.gap = 99;
    if (!again && !good) this.v *= C.keep; this.v = Math.max(C.run, this.v); if (good && !again) this.perfects++; let fill = 0; if (!this.landed.includes(roof.n)) { this.landed.push(roof.n); const b = this.bar; this.charge(C.land); fill = this.bar - b; this.landAt = this.time; const n = this.level.cps.findIndex(c => !c.dir && c.f > roof.af && c.f < roof.bf); if (n > this.cp) this.reach(n); }
    this.emit('land', { good: good && !again, again, was, v: this.v, fill });
  }

  // ---- obstacles: from the front or from above they end the run, brushing their side costs speed. Passing close fills the bar
  hits() {
    let best = 0, side = 0; const z = -this.f, L = this.level;
    for (const c of L.near(this.y).reds) {
      if (this.done[c.id] === 2) continue; const d = dist(c, this.x, this.y, z, this.t, O); if (d > PR + TUNE.skim) continue;
      if (d < PR) {
        const nf = -O.nz, into = -(this.sx * O.nx + this.vf * nf + this.vy * O.ny); if (c.k === 2 || c.mv || into > C.hard || Math.abs(O.ny) > 0.7 && this.state === 'air' && this.vy * O.ny < -5) return this.fail((c.name === 'kerb' ? 'hit the ' : 'hit a ') + (NAMES[c.name] || c.name));
        const p = PR - d + 0.02; this.x += O.nx * p; this.f += nf * p; if (this.state === 'air') this.y += O.ny * p; if (this.sx * O.nx < 0) this.sx = O.nx * 5; const n = nf * Math.sin(this.dir) + O.ny * Math.cos(this.dir); if (this.sn * n < 0) this.sn = 0; this.done[c.id] = 1; this.close.delete(c.id); this.scrape(-O.nx, nf); continue;
      }
      const q = 1 - (d - PR) / TUNE.skim; if (q > best) { best = q; side = -O.nx; } if (!this.done[c.id] && c.name !== 'kerb') { const n = this.close.get(c.id); if (!n || d < n.d) this.close.set(c.id, { d, c, side: -O.nx, fwd: O.nz }); }
    }
    for (const [id, n] of this.close) { // passed it?
      if (dist(n.c, this.x, this.y, z, this.t, O) <= PR + TUNE.skim) continue; this.close.delete(id); this.done[id] = 1; const q = 1 - (n.d - PR) / TUNE.skim, tier = q >= NEAR[2][0] ? 2 : q >= NEAR[1][0] ? 1 : q >= NEAR[0][0] ? 0 : -1; if (tier < 0) continue;
      const again = this.time - this.nearAt < 0.22; if (again && tier <= this.nearTier) continue; const share = this.state === 'air' && !this.gliding ? 1 : C.half, fill = (C.fill[tier] - (again ? C.fill[this.nearTier] : 0)) * share; // one gap, one close call
      if (!again) this.nears++; this.nearAt = this.time; this.nearTier = tier; this.charge(fill); this.emit('near', { side: n.side, sideZ: n.fwd, q, tier, fill, half: share < 1 });
    }
    this.skim = best; this.skimSide = side;
  }
}
