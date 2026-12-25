// The runner's rules. No drawing and no browser here. Contacts and close calls use the freefall game's own measuring (dist) and steps (NEAR, CHAIN).
import { TUNE, NEAR, CHAIN, PR } from '../config.js';
import { dist } from '../sim.js';
import { DT, TOP, R, jumpV, kickV } from './rules.js';
const O = { nx: 0, ny: 0, nz: 0 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Run {
  constructor(level, tune) {
    this.level = level; this.tune = tune; this.t = 0; this.time = 0; this.fails = 0; this.events = []; this.cp = 0; this.held = true; this.best = 0; this.nears = 0; this.boosts = 0; this.gifts = 1; /* 0: close calls add no speed, for checking the slowest player */
    this.done = new Uint8Array(level.reds.length); this.place(level.cps[0]);
  }
  clone() { const c = Object.assign(Object.create(Run.prototype), this); c.done = this.done.slice(); c.close = new Map(this.close); c.events = []; return c; }
  place(c) {
    this.f = c.f; this.x = c.x; this.y = this.ground(c.f, c.x) ?? 0; this.v = Math.max(c.v, this.tune.run); this.vx = this.vy = 0; this.state = 'run'; this.air = 0; this.top = this.y; this.wall = null; this.wallT = 0; this.last = null; this.lastT = 0; this.kickT = 0; this.kickX = 0; this.coy = 0; this.coyWall = 0; this.buf = 0; this.sliding = false; this.drop = this.dropped = null; this.timer = 0; this.chain = this.chainT = 0; this.nearAt = -9; this.nearTier = 0; this.skim = 0; this.skimSide = 0; this.close = new Map(); this.scrapeCd = 0; this.why = '';
    for (const r of this.level.reds) if (-r.z > c.f) this.done[r.id] = 0;
  }
  roofAt(f) { for (const r of this.level.roofs) if (f >= r.f0 && f <= r.f1) return r; return null; }
  ground(f, x) { const r = this.roofAt(f); return r && Math.abs(x) <= r.hw + 0.3 ? r.y0 + (r.y1 - r.y0) * (f - r.f0) / (r.f1 - r.f0) : null; }
  floor(f) { const r = this.roofAt(f); if (r) return r.y0 + (r.y1 - r.y0) * (f - r.f0) / (r.f1 - r.f0); for (const n of this.level.roofs) if (n.f0 > f) return n.y0; return -1e9; } // height you still have to reach
  get height() { return this.sliding ? R.low : R.tall; }
  emit(type, d = {}) { d.type = type; this.events.push(d); }
  speed(dv) { this.v = clamp(this.v + dv, this.tune.run, TOP); this.best = Math.max(this.best, this.v); }
  fail(why) { if (this.state === 'fail') return; this.state = 'fail'; this.why = why; this.timer = 0; this.fails++; this.wall = null; this.emit('fail', { why, x: this.x, y: this.y, f: this.f }); }
  step(input) { // {x: -1..1, jump, dive}
    const T = this.tune, L = this.level; this.t += DT; if (this.state === 'done') { this.f += this.v * DT; this.v *= 1 - DT * 1.5; const g = this.ground(this.f, this.x); if (g !== null) this.y = g; return; }
    if (this.time < 1e6) this.time += DT;
    const early = this.state === 'wall' && this.wallT < R.kickFrom, press = input.jump && !this.held; this.held = !!input.jump; if (press) this.buf = R.buffer + 1e-6; else if (!early) this.buf -= DT;
    if (this.state === 'fail') { this.timer += DT; if (this.timer >= R.restart) { const b = this.buf; this.place(L.cps[this.cp]); this.buf = b; this.emit('restart', {}); } return; }
    const of = this.f, oy = this.y, ix = clamp(input.x, -1, 1);
    this.sliding = !!input.dive && this.state === 'run'; if (this.lastT > 0) this.lastT -= DT; if (this.kickT > 0) this.kickT -= DT; if (this.scrapeCd > 0) this.scrapeCd -= DT;
    // jump: from a roof, just after an edge, from a wall, or just after a wall
    if (this.buf > 0 && !early) {
      if (this.state === 'wall' || this.coyWall > 0) { const s = this.last.side; this.buf = this.coyWall = 0; this.vx = -s * kickV(T); this.kickX = this.vx; this.kickT = R.kickHold; this.vy = jumpV(T); this.speed(T.boost * R.kickPush); this.leave(); this.emit('kick', { side: s }); }
      else if (this.state === 'run' || this.coy > 0) { this.buf = this.coy = 0; this.vy = jumpV(T); this.leave(); this.coy = 0; this.emit('jump'); }
    }
    this.coy -= DT; this.coyWall -= DT;
    this.f += this.v * DT;
    // sideways
    if (this.state !== 'wall') {
      const d = this.drop, ms = this.state === 'run' ? R.steer : this.tune.air * (d ? R.dropSteer : 1), want = this.kickT > 0 ? this.kickX + ix * 5 : ix * ms; this.vx += (want - this.vx) * (1 - Math.exp(-DT / (d ? R.dropWeight : R.weight))); this.x += this.vx * DT;
    }
    if (this.state === 'run') {
      const g = this.ground(this.f, this.x);
      if (g === null) { this.vy = 0; this.leave(); this.coy = R.coyote; const D = L.drops.find(d => Math.abs(this.f - d.f0) < 3); if (D) this.coy = 0.05; } else { const r = this.roofAt(this.f); this.y = g; if (r.sin) this.speed(T.gravity * r.sin * (this.sliding ? R.slide : R.slope) * DT); }
    } else if (this.state === 'wall') {
      const w = this.wall; this.wallT += DT; this.x += (w.face - w.side * R.body - this.x) * (1 - Math.exp(-DT * 18)); this.vx = 0; this.vy -= 8 / T.wall * DT; this.y += this.vy * DT;
      if (this.wallT >= T.wall || this.f > w.f1 || input.dive) { this.vx = -w.side * 3; this.coyWall = input.dive ? 0 : R.coyote; this.leave(); this.emit('off'); }
    } else {
      this.air += DT; const dive = !!input.dive, g = T.gravity * (dive ? R.dive : 1), top = dive ? R.diveFall : R.fall;
      if (this.vy > -top) this.vy = Math.max(-top, this.vy - g * DT); else this.vy += (-top - this.vy) * DT * 4; this.y += this.vy * DT; if (this.vy < 0) this.speed(R.falling * DT); this.top = Math.max(this.top, this.y);
      this.drop = L.drops.find(d => d !== this.dropped && this.f > d.f0 && this.f < d.f2) || null;
      this.catchWall(ix); if (this.state === 'air') this.land(of, oy);
    }
    if (this.state === 'fail') return;
    this.hits(); if (this.state === 'fail') return;
    if (this.state === 'air' && this.y < this.floor(this.f) - R.miss) return this.fail('missed the roof');
    if (this.state === 'run') for (let i = this.cp + 1; i < L.cps.length; i++) if (this.f >= L.cps[i].f) { this.cp = i; this.emit('checkpoint', { name: L.cps[i].name }); }
    if (this.f >= L.finish) { this.state = 'done'; this.emit('done', { time: this.time }); }
  }
  leave() { this.state = 'air'; this.air = 0; this.top = this.y; this.wall = null; this.sliding = false; }
  catchWall(ix) {
    if (this.drop || this.air < 0.04) return; const front = this.f;
    for (const w of this.level.walls) {
      if (w === this.last && this.lastT > 0 || front < w.f0 || front > w.f1 - 3 || this.y < w.y0 || this.y > w.y1) continue;
      const gap = (w.face - this.x) * w.side - R.body; if (gap > R.reach || gap < -4 || this.vx * w.side < -6 || ix * w.side < -0.5) continue;
      this.state = 'wall'; this.wall = this.last = w; this.lastT = 99; this.wallT = 0; this.kickT = 0; this.vy = 4; this.emit('wall', { side: w.side }); return;
    }
  }
  land(of, oy) {
    const r = this.roofAt(this.f); if (!r || Math.abs(this.x) > r.hw + 0.3) return; const g = this.ground(this.f, this.x); if (this.y > g) return;
    if (of < r.f0 && this.y < g - R.ledge && !this.level.roofs.some(q => q.f1 === r.f0)) return this.fail('hit the front of the roof');
    if (this.y < g - R.ledge && oy < g - R.ledge) return; // under the roof, beside it: this is a miss
    if (this.vy > 0 && this.y < g - 0.3) { this.y = g; return; }
    const fell = this.top - g, air = this.air; this.y = g; this.state = 'run'; this.last = null; this.lastT = 0; this.kickT = 0; if (this.drop) this.dropped = this.drop; this.drop = null; let kind = 'soft';
    if (r.sin > 0.1 && air > 0.3) { kind = 'boost'; this.boosts++; this.speed(this.tune.boost); } else if (fell > R.bigFall) { kind = 'heavy'; this.speed(this.v * (R.heavy - 1)); }
    this.vy = 0; this.emit('land', { kind, fell, air });
  }
  hits() {
    let best = 0, side = 0; const lo = this.y + R.body, hi = Math.max(lo, this.y + this.height - R.body), z = -this.f;
    for (const c of this.level.towers) { if (Math.abs(c.z - z) > c.hz + 2) continue; const d = dist(c, this.x, lo, z, this.t, O); if (d < R.body) { this.x += O.nx * (R.body - d + 0.02); this.vx = O.nx * 8; this.scrape(-O.nx); } }
    if (this.state !== 'wall') for (const w of this.level.walls) if (this.f > w.f0 && this.f < w.f1 && this.y < w.y1 && this.y > w.y0) { const into = (this.x - w.face) * w.side + R.body; if (into > 0 && into < 4) { this.x = w.face - w.side * R.body; if (this.vx * w.side > 0) this.vx = 0; } }
    for (const c of this.level.reds) {
      const reach = (c.k === 1 ? c.r : c.hz) + PR + TUNE.skim + 1; if (Math.abs(c.z - z) > reach || this.done[c.id] === 1) continue;
      const d = dist(c, this.x, clamp(c.y, lo, hi), z, this.t, O);
      if (d < R.body) {
        const top = c.y + (c.k === 1 ? c.r : c.hy);
        if (c.k === 0 && !c.mv && this.y > top - 0.4 && this.vy <= 0) { this.y = top; this.vy = 0; } // toes on top: you step over it
        else if (O.ny < -0.7) { this.vy = Math.min(this.vy, 0); this.y -= R.body - d; }
        else if (Math.abs(O.nx) > 0.75) { this.x += O.nx * (R.body - d + 0.02); this.vx = O.nx * 6; this.scrape(-O.nx); }
        else return this.fail('hit a red ' + ({ hurdle: 'block', bar: 'bar', post: 'block', sign: 'sign', pipe: 'pipe', car: 'car' })[c.kind]);
      }
      const q = clamp(1 - (d - PR) / TUNE.skim, 0, 1); if (q > 0) { if (q > best) { best = q; side = -O.nx; } const n = this.close.get(c.id); if (!n || d < n.d) this.close.set(c.id, { d, side: -O.nx, c }); }
    }
    for (const [id, n] of this.close) { // passed something close: the same steps, chain and one-gap rule as in the freefall game
      if (-n.c.z > this.f - 1.5) continue; this.close.delete(id); this.done[id] = 1; const q = clamp(1 - (n.d - PR) / TUNE.skim, 0, 1), tier = q >= NEAR[2][0] ? 2 : q >= NEAR[1][0] ? 1 : q >= NEAR[0][0] ? 0 : -1; if (tier < 0) continue;
      const again = this.time - this.nearAt < 0.22; if (again && tier <= this.nearTier) continue; const dv = this.gifts * this.tune.boost * (R.near[tier] - (again ? R.near[this.nearTier] : 0));
      if (!again) { this.chain = this.chainT > 0 ? this.chain + 1 : 1; this.nears++; } else this.chain = Math.max(1, this.chain); /* a scrape may just have ended the chain */ this.chainT = CHAIN.time; this.nearAt = this.time; this.nearTier = tier; this.speed(dv); this.emit('near', { side: n.side, sideZ: 0, q, tier, chain: this.chain, dv });
    }
    if (this.chainT > 0 && (this.chainT -= DT) <= 0) this.chain = 0;
    if (this.state === 'wall') { best = Math.max(best, 0.6); side = this.wall.side; } this.skim = best; this.skimSide = side;
  }
  scrape(side) { if (this.scrapeCd > 0) return; this.scrapeCd = 0.25; this.chain = this.chainT = 0; this.emit('scrape', { side }); }
}
