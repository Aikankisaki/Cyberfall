// The runner's own movement on the roofs (src/runner/run.js, not copied), and a new state 'fly' for the diagonal leap. No drawing and no browser here.
// One set of rules: hits() below measures every obstacle, close call and scrape for running and flying alike, and earn() is the only way to win or lose speed.
import { TUNE, NEAR, CHAIN, PR } from '../config.js';
import { dist } from '../sim.js';
import { Run } from '../runner/run.js';
import { DT, R, C, PAY, kickSpeed, flySpeed, jumpV } from './rules.js';
const O = { nx: 0, ny: 0, nz: 0 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), NAMES = { beam: 'beam', pipe: 'pipe', block: 'block', sign: 'sign', car: 'car' };
export const topAt = (r, f) => r.y0 + (r.y1 - r.y0) * (f - r.f0) / (r.f1 - r.f0);
export class Leap extends Run {
  place(c) {
    this.y = 1e9; super.place(c); this.dir = 0; this.g = 0; this.freeze = 0; this.grace = 0; this.wobble = 0; this.touched = this.spent = null; this.touchT = 0; this.kicked = null; this.kickAge = 0; this.landing = null; this.presses = []; this.heldDive = true; this.heldDown = true; this.sinceLand = 99; this.gliding = false;
  }
  clone() { const c = Object.assign(Object.create(Leap.prototype), this); c.done = this.done.slice(); c.close = new Map(this.close); c.events = []; c.presses = this.presses.slice(); return c; }
  get flying() { return this.state === 'fly'; }
  // ---- roofs may lie beside and above each other here: the highest one under your feet counts
  roofAt(f) {
    let best = null, h = -1e9; const spare = this.state === 'run' ? 1.3 : R.miss + 0.5;
    for (const r of this.level.roofs) if (f >= r.f0 && f <= r.f1 && this.x >= r.x0 - 0.3 && this.x <= r.x1 + 0.3) { const t = topAt(r, f); if (t <= this.y + spare && t > h) { h = t; best = r; } } return best;
  }
  ground(f, x) { const was = this.x; this.x = x; const r = this.roofAt(f); this.x = was; return r ? topAt(r, f) : null; }
  floor(f) { let low = 1e9; for (const r of this.level.roofs) if (f >= r.f0 && f <= r.f1) low = Math.min(low, topAt(r, f)); if (low < 1e9) return low; for (const r of this.level.roofs) if (r.f0 > f) return r.y0; return -1e9; }
  earn(dv) { this.speed(dv); if (this.flying) this.g = clamp(this.g + dv, 0, C.span); }

  // {x: -1..1, z: -1..1 (1: steeper, only used in the flight), jump, dive, press: the dive button itself (dive may also be the down arrow), down: the down arrow, which steers steeper in the flight. A press of it at the right moment counts, at the wrong moment it does not}
  step(i) {
    const L = this.level, F = L.fly; this.timing(i);
    if (this.freeze > 0) { this.freeze -= DT; this.time += DT; if (i.jump && !this.held) this.buf = R.buffer; this.held = !!i.jump; return; } // the blow: everything stands still
    this.sinceLand += DT; if (this.grace > 0) this.grace -= DT; if (this.wobble > 0) this.wobble -= DT; if (this.landing && this.sinceLand < C.late && !this.landing.timed && this.presses.some(p => p > this.landing.t)) this.late();
    if (this.flying) this.flyStep(i);
    else {
      const ev = this.events.length, x = this.x, f = this.f, y = this.y; super.step(i); if (this.state === 'fail') return;
      for (const e of this.events.slice(ev)) {
        if (e.type === 'kick') this.earn(this.tune.boost * (PAY.kick - R.kickPush)); // the runner's own share of it is paid already
        if (e.type === 'land') { if (this.gliding) e.kind = 'glide'; else if (e.air > 0.3 && this.wellTimed()) { e.perfect = true; this.perfects = (this.perfects || 0) + 1; this.earn(this.tune.boost * PAY.perfect); } this.gliding = false; } // an ordinary jump: the same press, the same boost. Never a stumble, because there dive is a move of its own
      }
      this.sides(); if ((this.state === 'air' || this.state === 'run') && this.f >= L.glass.fb - 2 && f < L.glass.ft) this.glass(x, y, f);
      if (this.state === 'air' && this.f >= L.edge && this.f < F.from) this.leap();
    }
    this.best = Math.max(this.best, this.v);
  }
  // ---- when was dive pressed?
  timing(i) { const now = i.press ?? i.dive, press = now && !this.heldDive, soft = i.down && !this.heldDown; this.heldDive = !!now; this.heldDown = !!i.down; if (press) this.presses.push(this.time); if (soft) this.softT = this.time; if (this.presses.length > 6) this.presses.shift(); }
  wellTimed() { const ago = this.presses.map(p => this.time - p).filter(a => a < C.early); return ago.length === 1 && ago[0] <= C.perfect || !ago.length && this.time - (this.softT ?? -9) <= C.perfect; } // one press in the last moment. Pressing over and over is bad timing too
  tooEarly() { return !this.wellTimed() && this.presses.some(p => this.time - p < C.early); }

  // ---- the flight
  leap() {
    const again = this.f > this.level.edge + 60; this.dir = Math.atan2(-this.vy, this.v); this.v = Math.max(this.tune.run, Math.hypot(this.v, this.vy)); this.g = clamp(this.v - (again ? TUNE.dive : this.tune.run), 0, C.span); /* the speed you earned on the roofs comes along */ if (!this.gifts) this.g = 0;
    this.state = 'fly'; this.wall = null; this.kickT = 0; this.coy = this.coyWall = 0; this.buf = 0; this.sliding = false; this.touched = this.spent = null; this.touchT = 0; this.landing = null; this.leapV = this.v; if (!again) { this.leapAt = this.time; this.cp = Math.max(this.cp, this.level.leapCp); } this.emit('leap', { v: this.v, again });
  }
  get height0() { return this.y + C.mid - this.level.fly.lineY(this.f); } // metres above the diagonal
  flyStep(i) {
    const F = this.level.fly, T = this.tune, ix = clamp(i.x, -1, 1), iz = clamp(i.z || 0, -1, 1), h = this.height0, of = this.f, oy = this.y; this.t += DT; this.time += DT;
    const press = i.jump && !this.held; this.held = !!i.jump; if (press) this.buf = R.buffer + 1e-6; else this.buf -= DT; if (this.scrapeCd > 0) this.scrapeCd -= DT;
    // up and down: the angle. Far above or below the diagonal it flattens out, so the canyon has a top and a bottom
    let want = F.A + iz * C.swing; if (h < -C.band) want = Math.max(F.A - C.swing, Math.min(want, F.A + C.swing * (1 - (-h - C.band) / C.soft))); else if (h > C.band) want = Math.min(F.A + C.swing, Math.max(want, F.A - C.swing * (1 - (h - C.band) / C.soft)));
    this.dir += clamp((want - this.dir) * (1 - Math.exp(-DT / C.settle)), -C.turn * DT, C.turn * DT);
    // left and right: the freefall game's own steering, or the kick that carries you
    this.reach(ix); if (this.kickT > 0) { this.kickT -= DT; this.kickAge += DT; this.vx = this.kicked * kickSpeed(T); if (this.kickAge > 0.25 && ix * this.kicked < -0.5) this.kickT = 0; } else this.vx += (ix * TUNE.steer - this.vx) * (1 - Math.exp(-DT / TUNE.weight));
    this.v += (Math.min(90, flySpeed(this.dir, T) + this.g) - this.v) * (1 - Math.exp(-DT / 0.7));
    this.vy = -this.v * Math.sin(this.dir); this.x += this.vx * DT; this.y += this.vy * DT; this.f += this.v * Math.cos(this.dir) * DT;
    this.sides(); if (this.glass(this.x, oy, of) || this.touchDown(of, oy)) return;
    this.hits(); if (this.state === 'fly' && this.y < F.street) this.fail('hit the street');
  }
  // ---- grey walls: the canyon, and the sides of the roofs that stand in it. They never end a run. Next to one, jump kicks you off it
  faces() { // [side it is on, where it is], for every wall beside you
    const F = this.level.fly, out = []; if (this.f > F.wall0 && this.f < F.f1) out.push([-1, -F.W], [1, F.W]);
    for (const r of this.level.roofs) if (r.solid && this.f > r.f0 && this.f < r.f1 && this.y + (this.flying ? C.mid : 0) < topAt(r, this.f) - 1.2) { if (this.x > (r.x0 + r.x1) / 2) out.push([-1, r.x1]); else out.push([1, r.x0]); } return out;
  }
  sides() {
    if (this.f < this.level.fly.wall0 || this.f > this.level.fly.f1 || this.state === 'wall' || this.state === 'fail') return; const b = this.flying ? PR : R.body;
    for (const [s, at] of this.faces()) { const into = (this.x - at) * s + b; if (into <= 0) continue; const vn = this.vx * s; this.x = at - s * b; if (vn > 0) this.vx = -s * Math.min(10, vn * 0.5); if (this.kickT > 0 && this.kicked === s) this.kickT = 0; if (this.flying && vn > 0) this.scrape(s); }
  }
  reach(ix) {
    if (this.touchT > 0) this.touchT -= DT; const list = this.faces(); if (this.spent && (this.spent.at - this.x) * this.spent.s - PR > C.away) this.spent = null;
    for (const [s, at] of list) { const gap = (at - this.x) * s - PR; if (gap > C.catch || this.vx * s < -1 || this.kickT > 0 && this.kickAge < 0.1 || this.spent && this.spent.s === s && Math.abs(this.spent.at - at) < 0.5) continue; if (!this.touched || this.touched.s !== s) this.emit('touch', { side: s }); this.touched = { s, at }; this.touchT = C.touch; }
    if (this.touchT <= 0) this.touched = null;
    if (this.touched && this.buf > 0) { const w = this.touched; this.buf = 0; this.touchT = 0; this.spent = w; this.touched = null; this.kicked = -w.s; this.kickT = C.kickTime; this.kickAge = 0; this.kicks = (this.kicks || 0) + 1; this.earn(this.gifts * this.tune.boost * PAY.kick); this.emit('kick', { side: w.s, dv: this.tune.boost * PAY.kick, fly: true }); }
  }
  // ---- touching down. Where you land decides how much speed you keep, when you press dive decides whether you win or lose some
  touchDown(of, oy) {
    const r = this.roofAt(this.f); if (!r || r.f0 < this.level.edge) return false; const g = topAt(r, this.f); if (this.y > g) return false; this.y = g; this.vy = 0; this.impact(r.land, r); return true;
  }
  glass(x, y, f) { // did you pass through the billboard in this step?
    const G = this.level.glass; if (this.broke || this.x < G.x0 - 0.5 || this.x > G.x1 + 0.5) return false; const tall = this.flying ? [C.mid] : [0.2, 1, 1.7], n = [-Math.sin(G.q), Math.cos(G.q)], d = (q, p) => (q - G.fb) * n[0] + (p - G.yb) * n[1], along = (q, p) => (q - G.fb) * Math.cos(G.q) + (p - G.yb) * Math.sin(G.q);
    if (!tall.some(m => { const a = d(f, y + m), b = d(this.f, this.y + m), k = along(this.f, this.y + m); return a > 0 !== b > 0 && k > -0.5 && k < C.glassLong + 0.5; })) return false;
    const down = this.y - this.level.fly.Y; this.broke = this.time; if (this.state === 'run') { this.earn(this.tune.boost * PAY.glass); this.emit('impact', { land: 'glass', how: '', v: this.v, was: this.v, x: this.x, y: this.y, f: this.f, small: true }); return true; }
    this.impact('glass', null); if (down > 0.3) { this.state = 'air'; this.air = 0; this.top = this.y; this.gliding = true; this.vy = -Math.max(3, down / 0.4 - this.tune.gravity * 0.2); } else this.y = this.level.fly.Y; return true; // and down onto the roof behind it
  }
  impact(land, roof) {
    const T = this.tune, was = this.v, how = this.wellTimed() ? 'perfect' : this.tooEarly() ? 'early' : ''; this.state = 'run'; this.kickT = 0; this.touched = null; this.last = null; this.lastT = 0; this.coy = 0; this.g = 0; this.sliding = false;
    if (land === 'wide') this.speed(this.v * (C.flat - 1)); if (land === 'glass') this.earn(T.boost * PAY.glass); if (how === 'perfect') { this.earn(T.boost * PAY.perfect); this.perfects = (this.perfects || 0) + 1; } if (how === 'early') this.trip();
    this.freeze = C.freeze * T.impact; this.grace = C.grace; this.sinceLand = 0; this.landing = { land, how, t: this.time, timed: !!how, v: this.v }; if (land !== 'touch') { this.landAt = this.time; this.landed = land; this.landF = this.f; } else this.touches = (this.touches || 0) + 1;
    if (land !== 'touch') for (let i = this.cp + 1; i < this.level.cps.length; i++) if (this.level.cps[i].f <= this.level.fly.next.wide) this.cp = i; // a crash after the landing does not cost you the flight
    this.emit('impact', { land, how, v: this.v, was, x: this.x, y: this.y, f: this.f, sin: roof ? roof.sin : 0 });
  }
  trip() { this.speed(this.v * (C.stumble - 1)); this.wobble = 0.6; this.chain = this.chainT = 0; this.stumbles = (this.stumbles || 0) + 1; }
  late() { this.landing.timed = true; this.landing.how = 'late'; this.trip(); this.emit('late', { v: this.v }); }

  // ---- obstacles, close calls, scrapes: the same measuring, steps, chain and pay on the roofs and in the air. Hit something from the front or from above and it is over, brush its side and it costs speed
  hits() {
    let best = 0, side = 0; const fly = this.flying, r = fly ? PR : R.body, z = -this.f, T = this.tune, lo = this.y + (fly ? C.mid : R.body), hi = fly ? lo : Math.max(lo, this.y + this.height - R.body);
    if (this.state !== 'wall') for (const w of this.level.walls) if (this.f > w.f0 && this.f < w.f1 && this.y < w.y1 && this.y > w.y0) { const into = (this.x - w.face) * w.side + R.body; if (into > 0 && into < 4) { this.x = w.face - w.side * R.body; if (this.vx * w.side > 0) this.vx = 0; } }
    for (const c of this.level.reds) {
      const far = Math.abs(c.z - z); if (far > (c.k === 1 ? c.r : c.hz) + PR + TUNE.skim + 1 || this.done[c.id] === 1) continue; const d = dist(c, this.x, clamp(c.y, lo, hi), z, this.t, O);
      if (d < r) {
        const top = c.y + (c.k === 1 ? c.r : c.hy);
        if (this.grace > 0) { this.done[c.id] = 1; this.trip(); this.emit('scrape', { side: -O.nx }); continue; }
        if (!fly && c.k === 0 && !c.mv && this.y > top - 0.4 && this.vy <= 0) { this.y = top; this.vy = 0; } // toes on top: you step over it
        else if (!fly && c.k === 1 && this.y > top - 0.5 && this.vy <= 0) { this.y = top; this.vy = 0; }
        else if (!fly && O.ny < -0.7) { this.vy = Math.min(this.vy, 0); this.y -= r - d; }
        else if (Math.abs(O.nx) > 0.75) { this.x += O.nx * (r - d + 0.02); this.vx = O.nx * 6; this.scrape(-O.nx); }
        else return this.fail('hit a red ' + NAMES[c.name]);
      }
      const q = clamp(1 - (d - PR) / TUNE.skim, 0, 1); if (q > 0) { if (q > best) { best = q; side = -O.nx; } const n = this.close.get(c.id); if (!n || d < n.d) this.close.set(c.id, { d, side: -O.nx, up: -O.ny, c }); }
    }
    for (const [id, n] of this.close) {
      if (-n.c.z > this.f - 1.5) continue; this.close.delete(id); this.done[id] = 1; const q = clamp(1 - (n.d - PR) / TUNE.skim, 0, 1), tier = q >= NEAR[2][0] ? 2 : q >= NEAR[1][0] ? 1 : q >= NEAR[0][0] ? 0 : -1; if (tier < 0) continue;
      const again = this.time - this.nearAt < 0.22; if (again && tier <= this.nearTier) continue; const dv = this.gifts * T.boost * (R.near[tier] - (again ? R.near[this.nearTier] : 0));
      if (!again) { this.chain = this.chainT > 0 ? this.chain + 1 : 1; this.nears++; } else this.chain = Math.max(1, this.chain); this.chainT = CHAIN.time; this.nearAt = this.time; this.nearTier = tier; this.earn(dv); this.emit('near', { side: n.side, sideZ: fly ? -n.up : 0, q, tier, chain: this.chain, dv });
    }
    if (this.chainT > 0 && (this.chainT -= DT) <= 0) this.chain = 0;
    if (fly) for (const [s, at] of this.faces()) { const q = clamp(1 - ((at - this.x) * s - PR) / TUNE.skim, 0, 1); if (q > best) { best = q; side = s; } if (q > 0) this.earn(this.gifts * C.span * (C.skim[0] + C.skim[1] * q) * DT); } // flying along a plain wall pays by the second, as in the freefall game. Red things pay once, as a close call
    if (this.state === 'wall') { best = Math.max(best, 0.6); side = this.wall.side; } this.skim = best; this.skimSide = side;
  }
  scrape(side) { if (this.scrapeCd > 0) return; this.scrapeCd = 0.25; this.chain = this.chainT = 0; this.earn(this.tune.boost * PAY.scrape); this.emit('scrape', { side }); }

  // ---- where will you touch down if you keep going like this? For the ring on the ground and for the test player
  ahead(max = 3.2) {
    if (!this.flying) return null; let best = null; const L = this.level, tan = Math.tan(this.dir), c = this.v * Math.cos(this.dir), y = this.y, G = L.glass, take = (df, o) => { const t = df / c; if (t > 0 && t < max && (!best || t < best.t)) best = { t, f: this.f + df, ...o }; };
    for (const r of L.roofs) if (r.land && r.f1 > this.f) { const n = (r.y0 - r.y1) / (r.f1 - r.f0), df = (y - topAt(r, this.f)) / (tan - n), f = this.f + df; if (df > 0 && f >= r.f0 && f <= r.f1 && this.x >= r.x0 - 0.3 && this.x <= r.x1 + 0.3) take(df, { x: this.x, y: topAt(r, f), slope: Math.asin(r.sin), land: r.land }); }
    if (!this.broke && this.x > G.x0 - 0.5 && this.x < G.x1 + 0.5) { const m = Math.tan(G.q), df = (y + C.mid - G.yb - (this.f - G.fb) * m) / (tan + m), f = this.f + df; if (df > 0 && f > G.fb && f < G.ft) take(df, { x: this.x, y: y + C.mid - df * tan, slope: -G.q, land: 'glass' }); }
    return best;
  }
}
export { jumpV };
