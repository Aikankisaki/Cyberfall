// The movement. One body, one speed `v` along the path, one path angle `dir` (0 level, 90 degrees straight down) and two sideways speeds: `sx` to the right and `sn` square to the path, which is
// forward in a plunge and upwards in a glide. Every step in the air is the same few lines, whatever you do: wings and leaps only change what the angle is pulled to and what the drag is.
// Obstacles are measured with the freefall game's own dist(), close calls have its distances (NEAR). No drawing and no browser here.
import { TUNE, NEAR, PR } from '../config.js';
import { dist } from '../sim.js';
import { DT, C, RAD, drag } from './rules.js';
import { H } from './level.js';
const O = { nx: 0, ny: 0, nz: 0 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
const NAMES = { slab: 'block', traffic: 'car', sign: 'blade', kerb: 'low wall', over: 'beam' };
export class Plunge {
  constructor(level) {
    this.level = level; this.t = 0; this.time = 0; this.events = []; this.fails = 0; this.nears = 0; this.kicks = 0; this.slides = 0; this.wallRuns = 0; this.slideHeld = false; this.perfects = 0; this.best = 0; this.cp = 0; this.held = true;
    this.done = new Uint8Array(level.reds.length); this.place(level.cps[0]);
  }
  place(c) {
    this.f = c.f; this.x = c.x; this.y = c.y; this.v = c.v; this.dir = c.dir; this.turn = 0; this.sx = this.sn = 0; this.w = 0; this.state = c.dir ? 'air' : 'run'; this.roof = null; this.glide = null; this.was = false; this.wall = null; this.wallT = 0; this.hang = 0; this.wr = null; this.ranOn = null; this.kickT = 0; this.sl = 0; this.sbuf = 0; this.buf = 0; this.coy = 0; this.tap = -9; this.tapBefore = -9; this.scrapeCd = 0; this.timer = 0; this.nearAt = -9; this.nearTier = 0; this.skim = 0; this.skimSide = 0; this.why = ''; this.hop = null; this.close = new Map();
    if (!c.dir) this.roof = this.level.roofs.find(r => c.f > r.af && c.f < r.bf); for (const r of this.level.reds) if (r.y < c.y + 15) this.done[r.id] = 0;
  }
  clone() { const c = Object.assign(Object.create(Plunge.prototype), this); c.done = this.done.slice(); c.close = new Map(this.close); c.events = []; return c; }
  emit(type, d = {}) { d.type = type; this.events.push(d); }
  get gliding() { return this.w > 0.5; }
  get vf() { return this.v * Math.cos(this.dir) + this.sn * Math.sin(this.dir); }
  get vy() { return -this.v * Math.sin(this.dir) + this.sn * Math.cos(this.dir); }
  fail(why) { if (this.state === 'fail') return; this.state = 'fail'; this.why = why; this.timer = 0; this.fails++; this.emit('fail', { why, x: this.x, y: this.y, f: this.f }); }

  // what a tap of the action button would do right now
  get action() { return this.state === 'run' ? this.next() : this.coy > 0 ? 'leap' : this.glide && this.landsIn() < C.perfect + 0.15 ? 'land' : this.wall ? 'kick' : ''; }
  next() { if (this.sl) return ''; const j = this.level.decks[this.roof.n]?.jumps.find(j => j.f > this.f - 1); return j && j.f - this.f < this.v * 0.9 ? (j.kind === 'over' ? 'slide' : 'leap') : ''; }
  get inZone() { const j = this.roof && this.level.decks[this.roof.n]?.jumps.find(j => j.f > this.f); return !!j && j.kind === 'over' && j.f - this.f < 21; } // on the striped floor before a beam
  get sliding() { return this.sl > 0; }
  landsIn() { const vy = this.vy; if (this.state !== 'air' || vy >= 0) return 9; for (const r of this.level.roofs) { const t = (r.ay + C.mid - this.y) / vy, f = this.f + this.vf * t; if (t >= 0 && t < 1 && f > r.af && f < r.bf) return t; } return 9; }

  // {x: -1..1 to the right, z: -1..1 towards the bottom of the screen, act: the action button, slide: held, only on a roof}. Wings are not yours to open
  step(i) {
    this.t += DT; if (this.state === 'done') { this.v *= 1 - 0.9 * DT; this.f += this.v * DT; this.y = Math.max(this.level.roofs.at(-1).ay + C.mid, this.y - 14 * DT); return; } // through the finish: you run on and slow down
    this.time += DT; const press = !!i.act && !this.held; this.held = !!i.act; this.sbuf = i.slide && !this.slideHeld ? 0.25 : this.sbuf - DT; this.slideHeld = !!i.slide; this.buf = press ? C.buffer + 1e-6 : this.buf - DT;
    if (this.state === 'fail') { this.timer += DT; if (this.timer >= C.fail) { const b = this.buf; this.place(this.level.cps[this.cp]); this.buf = b; this.emit('restart'); } return; }
    if (this.scrapeCd > 0) this.scrapeCd -= DT; const ix = clamp(i.x || 0, -1, 1), iz = clamp(i.z || 0, -1, 1);
    if (this.state === 'run') this.runStep(ix); else this.airStep(ix, iz);
    if (this.state === 'fail') return; this.hits(); if (this.state === 'fail') return;
    this.best = Math.max(this.best, this.v); const L = this.level;
    for (let n = this.cp + 1; n < L.cps.length && (L.cps[n].dir ? this.state === 'air' && this.y < L.cps[n].y : this.roof && this.roof.n === L.cps[n].roof && this.f > L.cps[n].f); n++) this.cp = n;
    if (this.f > L.finish) { this.state = 'done'; this.emit('done', { time: this.time }); }
  }

  steer(ix, iz) { // the one rule for all phases, on both axes. On a roof and in the hops over it a little quicker, fading out as the path turns down
    if (this.kickT > 0) { this.kickT -= DT; return; } const g = this.state === 'run' || this.hop && !this.glide ? clamp((65 * RAD - this.dir) / (25 * RAD), 0, 1) : 0, a = 1 - Math.exp(-this.v * DT / mix(C.settle, C.roofSettle, g)), to = mix(C.share, C.roofShare, g) * this.v; this.sx += (ix * to - this.sx) * a; this.sn += (-iz * to - this.sn) * a;
  }
  // ---- on a roof: straight ahead at the speed you brought
  runStep(ix) {
    if (this.sbuf > 0) { this.sbuf = 0; if (!this.sl) { this.sl = DT; this.slides++; this.emit('slide'); } }
    if (this.sl > 0) { this.sl += DT; if ((this.sl > C.slide[1] || this.sl > C.slide[0] && !this.slideHeld) && !this.level.decks[this.roof.n]?.jumps.some(j => j.kind === 'over' && Math.abs(this.f - j.f) < 3.5)) this.sl = 0; } // never stands up under a beam
    this.w = Math.max(0, this.w - DT / C.open); this.steer(ix, 0); this.x += this.sx * DT; this.f += this.v * DT; this.sides(); this.skim = 0;
    if (this.buf > 0) return this.leap(); if (this.f > this.roof.bf) { this.state = 'air'; this.sl = 0; this.hop = this.roof; this.roof = null; this.coy = C.coyote; this.turn = 0; this.leaptAt = this.time; this.emit('edge'); }
  }
  leap() { this.buf = this.coy = 0; this.sl = 0; if (this.state === 'run') this.leaptAt = this.time; this.hop = this.roof || this.hop; this.roof = null; this.state = 'air'; this.dir = -C.leap; this.turn = 0; this.sn = 0; this.emit('leap', { v: this.v }); }

  // ---- in the air: always this
  airStep(ix, iz) {
    if (this.wr) return this.wallStep(ix); if (this.coy > 0) this.coy -= DT; this.near(); if (this.buf > C.buffer) { this.tapBefore = this.tap; this.tap = this.time; }
    if (this.buf > 0) this.act();
    // the wings open by themselves above a blocked bottom and stay open until your feet are on the roof. Off a roof that has a glide behind it they open at once, and close above the next shaft
    if (this.glide?.dive && this.f > this.glide.end - C.shut) { this.glide = null; this.was = false; this.emit('shut'); }
    if (!this.glide) { const G = this.level.dives.find(G => this.f > G.f0 + 3 && this.f < G.end - C.shut && this.y > G.low(this.f)); if (G) { this.glide = G; this.hop = null; } }
    this.glide ??= this.level.gaps.find(G => this.f > G.f0 - 2 * H - 1 && this.f < G.f0 + 2 && this.y > G.floor && this.y < G.floor + C.auto - (this.f - G.f0 + H) * C.autoF) || null;
    const open = !!this.glide; this.w = clamp(this.w + (open ? 1 : -1) * DT / C.open, 0, 1); if (open && !this.was) { this.was = true; this.emit('open'); }
    // the angle of the path, on a soft spring that never overshoots
    const to = open ? C.wings : C.down, k = C.bend; this.turn += (k * k * (to - this.dir) - 2 * k * this.turn) * DT; this.dir += this.turn * DT;
    // the speed along it: the share of gravity that pulls that way, and drag
    this.v += (C.gravity * Math.sin(this.dir) - drag(this.w) * this.v * this.v) * DT; this.v = Math.max(20, this.v);
    // steering on two axes
    this.steer(ix, iz);
    this.x += this.sx * DT; this.f += this.vf * DT; this.y += this.vy * DT;
    this.sides(); this.surfaces();
  }
  // ---- along a marked wall for a moment: touch it in a leap. You run down along the rails to the roof beyond the hole and come off by yourself, at the same height at any speed. A tap does nothing here
  grab(s) {
    if (this.glide || this.dir > 50 * RAD || this.state !== 'air') return; const T = this.level.tracks.find(T => T !== this.ranOn && T.side === s && this.f > T.f0 && this.f < T.f1 - 5 && this.y > T.y + 0.3 && this.y < T.y + 8); if (!T) return;
    this.wr = { T, t: 0 }; this.ranOn = T; this.wallRuns++; this.coy = 0; this.kickT = 0; this.emit('wallrun', { side: s });
  }
  wallStep(ix) {
    const { T } = this.wr, s = T.side; this.wr.t += DT; this.w = Math.max(0, this.w - DT / C.open); this.sx = this.sn = 0; this.x = s * (this.level.half(this.f) - PR); this.wall = null; this.wallT = 0; this.gap = 0;
    const to = Math.atan2(this.y - T.y - C.mid - C.wallEnd, Math.max(6, T.f1 - this.f)), k = 14; this.turn += (k * k * (to - this.dir) - 2 * k * this.turn) * DT; this.dir += this.turn * DT; this.f += this.vf * DT; this.y += this.vy * DT;
    if (this.wr.t > C.wallRun || this.f > T.f1 || ix * s < -0.5) { this.wr = null; this.hang = C.grip; this.emit('off'); } this.surfaces();
  }
  act() { // a tap: leap, land or kick. With no wall there yet it waits a moment for one, or for the roof
    if (this.coy > 0) return this.leap(); if (this.glide && this.landsIn() < C.perfect + 0.15) { this.buf = 0; return; } // counted when you touch down
    if (this.wall) {
      const { nx, nf, ny } = this.wall; this.buf = 0; const k = C.kick * this.v, kn = nf * Math.sin(this.dir) + ny * Math.cos(this.dir); if (nx) this.sx = nx * k; if (Math.abs(kn) > 0.1) this.sn = kn * k; this.kickT = C.kickTime; this.wall = null; this.wallT = 0; this.tap = -9; this.kicks++;
      const up = !!nx && !this.glide && this.dir < 65 * RAD; if (up) { this.dir = -C.wallLeap; this.turn = 0; this.sn = 0; this.v = Math.max(C.run, this.v) + C.wallGain; } else this.v += C.kickGain; this.emit('kick', { side: -nx, up: -kn, leap: up }); // still up beside a roof it is a second leap, off the wall. Deep in a shaft it only carries you across
    }
  }
  // ---- pale walls: nearest one, for kicks and for the light at the edge of the picture
  near() {
    let d = C.near, w = null; const s = Math.sign(this.x) || 1, g = this.level.half(this.f) - Math.abs(this.x) - PR; if (g < d) { d = g; w = { nx: -s, nf: 0, ny: 0 }; }
    for (const q of this.level.near(this.y).surf) { if (q.kind !== 'wall' || q.lip) continue; const e = this.off(q); if (e < d + PR && e > -1) { d = e - PR; w = { nx: 0, nf: O.nx, ny: O.ny }; } }
    this.hang = w ? this.hang + DT : 0; if (w && this.kickT <= 0 && this.hang < C.grip) { this.wall = w; this.wallT = C.touch; } else if (w || (this.wallT -= DT) <= 0) this.wall = null; this.gap = w ? Math.max(0, d) : 99;
  }
  off(q) { // how far from this wall, or behind it (negative). Writes the direction away from it into O
    const pf = this.f - q.af, py = this.y - q.ay, u = pf * q.tf + py * q.ty; if (u >= 0 && u <= q.len) { O.nx = q.nf; O.ny = q.ny; const e = pf * q.nf + py * q.ny; return e < -4 ? 99 : e; }
    const cf = u < 0 ? pf : this.f - q.bf, cy = u < 0 ? py : this.y - q.by, r = Math.hypot(cf, cy) || 1e-6; O.nx = cf / r; O.ny = cy / r; return cf * q.nf + cy * q.ny < 0 && r > 1 ? 99 : r;
  }
  sides() { const m = this.level.half(this.f) - PR; if (Math.abs(this.x) <= m) return; const s = Math.sign(this.x), into = this.sx * s; this.x = s * m; this.sx = 0; this.kickT = 0; if (this.state === 'air' && !this.wr) this.grab(s); if (into > 4 && this.state === 'air' && (this.glide || this.dir > 65 * RAD)) this.scrape(s, 0); /* beside a roof touching a wall costs nothing: that is how a wall jump starts */ }
  surfaces() {
    for (const q of this.level.near(this.y).surf) {
      const e = this.off(q); if (q.kind === 'roof') { if (e < C.mid && this.vy < 0 && this.f >= q.af && this.f <= q.bf) return this.land(q); continue; } if (e >= PR) continue; if (q.kind === 'floor') return this.fail(q.hole ? 'fell short' : 'hit the bottom of the shaft');
      const nf = O.nx, ny = O.ny; this.f += nf * (PR - e); this.y += ny * (PR - e); const pf = Math.cos(this.dir), py = -Math.sin(this.dir), pn = pf * nf + py * ny, sn = (Math.sin(this.dir) * nf + Math.cos(this.dir) * ny) * this.sn, into = -(pn * this.v + sn); // how fast you go into it
      if (pn < 0) { const tf = pf - pn * nf, ty = py - pn * ny, l = Math.hypot(tf, ty) || 1e-6; this.v = Math.max(20, this.v * l); this.dir = Math.atan2(-ty, tf); this.turn = 0; } if (sn < 0) this.sn = 0; if (sn < 0) this.kickT = 0; if (into > 4) this.scrape(0, nf);
    }
  }
  scrape(side, fwd) { if (this.scrapeCd > 0) return; this.scrapeCd = 0.25; this.v = Math.max(20, this.v * C.scrape); this.emit('scrape', { side, fwd }); }

  land(roof) { // out of a glide it costs speed, unless you tapped in the last moment. After a leap or a wall jump on the same roof it costs nothing
    const was = this.v, again = !!this.hop && this.hop.n === roof.n, good = this.time - this.tap <= C.perfect + DT && this.tap - this.tapBefore > C.early; this.y = roof.ay + C.mid; this.state = 'run'; this.roof = roof; this.wr = null; this.ranOn = null; this.dir = 0; this.turn = 0; this.sn = 0; this.glide = null; this.was = false; this.kickT = 0; this.wall = null; this.tap = this.tapBefore = -9; if (!again) this.buf = 0; this.gap = 99; // a tap just before the feet are down is the next leap
    if (!again && !good) this.v *= C.keep; this.v = Math.max(C.run, this.v); if (good && !again) this.perfects++; if (!again) { this.landAt = this.time; const n = this.level.cps.findIndex(c => !c.dir && c.roof === roof.n); if (n > this.cp) this.cp = n; }
    this.emit('land', { good: good && !again, again, was, v: this.v });
  }

  // ---- obstacles: from the front or from above they end the run, brushing their side costs speed. Passing close is a close call
  hits() {
    let best = 0, side = 0; const z = -this.f, L = this.level, R = this.sl ? C.low : PR, hy = this.sl ? this.y - C.mid + C.low : this.y;
    for (const c of L.near(this.y).reds) {
      if (this.done[c.id] === 2) continue; const d = dist(c, this.x, hy, z, this.t, O); if (d > PR + TUNE.skim) continue;
      if (d < R) {
        const nf = -O.nz, into = -(this.sx * O.nx + this.vf * nf + this.vy * O.ny); if (c.k === 2 || c.mv || into > C.hard || Math.abs(O.ny) > 0.7 && this.state === 'air' && this.vy * O.ny < -5) return this.fail((c.name === 'kerb' ? 'hit the ' : 'hit a ') + (NAMES[c.name] || c.name));
        const p = R - d + 0.02; this.x += O.nx * p; this.f += nf * p; if (this.state === 'air') this.y += O.ny * p; if (this.sx * O.nx < 0) this.sx = O.nx * 5; const n = nf * Math.sin(this.dir) + O.ny * Math.cos(this.dir); if (this.sn * n < 0) this.sn = 0; this.done[c.id] = 1; this.close.delete(c.id); this.scrape(-O.nx, nf); continue;
      }
      const q = 1 - (d - PR) / TUNE.skim; if (q > best) { best = q; side = -O.nx; } if (!this.done[c.id] && c.name !== 'kerb' && c.name !== 'over') { const n = this.close.get(c.id); if (!n || d < n.d) this.close.set(c.id, { d, c, side: -O.nx, fwd: O.nz }); }
    }
    for (const [id, n] of this.close) { // passed it?
      if (dist(n.c, this.x, hy, z, this.t, O) <= PR + TUNE.skim) continue; this.close.delete(id); this.done[id] = 1; const q = 1 - (n.d - PR) / TUNE.skim, tier = q >= NEAR[2][0] ? 2 : q >= NEAR[1][0] ? 1 : q >= NEAR[0][0] ? 0 : -1; if (tier < 0) continue;
      const again = this.time - this.nearAt < 0.22; if (again && tier <= this.nearTier) continue; // one gap, one close call
      if (!again) this.nears++; this.nearAt = this.time; this.nearTier = tier; this.emit('near', { side: n.side, sideZ: n.fwd, q, tier });
    }
    this.skim = best; this.skimSide = side;
  }
}
