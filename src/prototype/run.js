// The wall-running prototype: run, jump, steer the fall, land, roll. Pure logic: no DOM, no Three.js.
import { dist } from '../sim.js';
import { SIDES, NORMAL } from './world.js';

export const DT = 1 / 120;
// The sliders. min, max and step are for the panel.
export const SLIDERS = {
  grip: { v: 12, min: 1, max: 30, step: 0.5, label: 'Grip', unit: '/s', note: 'on a wall: how sharply you turn' },
  airAccel: { v: 16, min: 0, max: 40, step: 0.5, label: 'Air acceleration', unit: 'm/s²', note: 'how fast free-fall gains speed' },
  airSteer: { v: 60, min: 5, max: 150, step: 5, label: 'Air steering', unit: 'm/s²', note: 'how quickly you turn and stop in the air' },
  boost: { v: 20, min: 0, max: 60, step: 1, label: 'Landing boost', unit: 'm/s', note: 'extra speed for a moment after you land' },
  roll: { v: 0.3, min: 0, max: 1.5, step: 0.05, label: 'Camera roll time', unit: 's', note: 'to turn the view onto a new wall' },
};
export const defaults = () => Object.fromEntries(Object.entries(SLIDERS).map(([k, s]) => [k, s.v]));
// Everything that is not on a slider.
export const FIX = {
  start: 45, wallMin: 38, wallDrag: 5, top: 95,  // m/s to begin, slowest run, m/s lost per second on a wall, fastest fall
  side: 30, airSide: 26, jump: 17,                // m/s sideways on a wall, sideways in the air, push away from the wall
  boostTime: 0.8, boostAir: 0.35,                 // seconds the landing boost lasts, shortest time in the air that earns one
  chase: false,                                   // the falling object is switched off for now. true brings back catching, winning and missing it
  stand: 1, body: 0.85,                           // metres from wall to body centre, body radius against red
  object: 64, lead: 300, catch: 5,                // object: m/s, metres ahead at the start, metres that count as caught
  back: 1.2, freeze: 0.12, rewind: 0.4,           // crash: seconds back up, pause, time to get there
};
const O = { nx: 0, ny: 0, nz: 0 }, P = {};
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Run {
  constructor(world, tune = defaults(), side = 'N') {
    this.world = world; this.tune = tune; this.events = []; this.t = 5; this.time = 0; this.state = 'run'; this.timer = 0; this.why = '';
    this.y = -5; this.v = FIX.start; this.vx = this.vz = 0; const p = world.path(5, {}); this.x = p.x; this.z = p.z;
    this.on = { side, box: null }; this.snap(); const n = NORMAL[side]; this.up = this.up0 = this.up1 = Math.atan2(n[1], n[0]); this.rollT = 1e9;
    this.hold = false; this.buffer = 0; this.leaveT = 0; this.left = null; this.ghost = 0; this.crashes = 0; this.lastCrash = -999; this.repeat = 0; this.airT = 0; this.boostT = 0; this.boost0 = 0; this.hist = []; this.n = 0;
    this.ox = this.oy = this.oz = 0; this.object();
  }
  get depth() { return -this.y; }
  get gap() { return Math.hypot(this.x - this.ox, this.y - this.oy, this.z - this.oz); }
  get ahead() { return this.y - this.oy; }                      // negative once you have passed it
  get over() { return this.state === 'won' || this.state === 'lost' || this.state === 'done'; }
  get boost() { return this.boost0 * Math.max(0, this.boostT) / FIX.boostTime; } // fades out evenly
  get speed() { return this.v + this.boost; }
  get normal() { return NORMAL[this.on.side]; }
  emit(type, d = {}) { this.events.push({ type, ...d }); }
  object() { const d = Math.min(this.world.depth, 5 + FIX.lead + FIX.object * this.time); this.world.path(d, P); this.ox = P.x; this.oy = -d; this.oz = P.z; }
  // where the surface you stand on is, along its normal
  surface(on, y) { const n = NORMAL[on.side], b = on.box; return b ? (n[0] ? b.x + n[0] * b.hx : b.z + n[1] * b.hz) : this.world.face(on.side, -y); }
  snap() { const n = this.normal, f = this.surface(this.on, this.y); if (n[0]) this.x = f + n[0] * FIX.stand; else this.z = f + n[1] * FIX.stand; }
  roll(side) { const n = NORMAL[side]; this.up0 = this.up; let d = wrap(Math.atan2(n[1], n[0]) - this.up); if (Math.abs(d) > 3.1) d = Math.PI * (this.vx * -Math.sin(this.up) + this.vz * Math.cos(this.up) < 0 ? -1 : 1); this.up1 = this.up + d; this.rollT = 0; }
  land(on) {
    if (this.state === 'air' && this.airT >= FIX.boostAir) { this.boost0 = this.tune.boost; this.boostT = FIX.boostTime; } // only out of a real fall: stepping around a corner pays nothing, and boosts do not stack
    this.on = on; this.state = 'run'; const n = NORMAL[on.side]; if (n[0]) this.vx = 0; else this.vz = 0;
    if (Math.abs(wrap(Math.atan2(n[1], n[0]) - this.up1)) > 0.01) this.roll(on.side);
    this.snap(); this.emit('land');
  }
  fall(push) { const n = this.normal; this.vx += n[0] * push; this.vz += n[1] * push; this.left = this.on; this.leaveT = 0.25; this.airT = 0; this.on = null; this.state = 'air'; this.emit(push ? 'jump' : 'edge'); }
  // input: { x: right on the screen, y: up on the screen, jump: held }
  step(input) {
    if (this.over) { this.t += DT; return; }
    this.time += DT; this.t += DT; this.object();
    if (this.rollT < 1e8) { this.rollT += DT; const T = this.tune.roll, k = T > 0 ? Math.min(1, this.rollT / T) : 1; this.up = this.up0 + (this.up1 - this.up0) * k * k * (3 - 2 * k); if (k === 1) { this.up = this.up1 = wrap(this.up1); this.rollT = 1e9; } }
    this.buffer = input.jump && !this.hold ? 0.12 : this.buffer - DT; this.hold = !!input.jump; // a press just before landing still counts
    if (this.state === 'crash') this.rewind(); else this.move(input);
    if (!FIX.chase) { if (this.state !== 'crash' && this.y <= -this.world.depth + 1) this.end('done'); return; }
    if (this.state === 'crash') { if (this.oy <= -this.world.depth + 1) this.end('lost', 'street'); return; }
    if (this.gap < FIX.catch) this.end('won');
    else if (this.oy <= -this.world.depth + 1) this.end('lost', 'street');
    else if (this.y <= -this.world.depth + 1) this.end('lost', 'first');
  }
  end(state, why = '') { this.state = state; this.why = why; this.emit(state); }
  move(input) {
    const T = this.tune, F = FIX, W = this.world; let ix = input.x, iy = input.y; const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
    // left and right always mean left and right on the screen, also while the view is rolling
    const ux = Math.cos(this.up), uz = Math.sin(this.up), wx = -uz * ix + ux * iy, wz = ux * ix + uz * iy;
    if (this.state === 'run') {
      const n = this.normal, k = 1 - Math.exp(-T.grip * DT);
      if (n[0]) { this.vz += (wz * F.side - this.vz) * k; this.vx = 0; } else { this.vx += (wx * F.side - this.vx) * k; this.vz = 0; }
      this.v = this.v > F.wallMin ? Math.max(F.wallMin, this.v - F.wallDrag * DT) : F.wallMin;
      if (this.buffer > 0) { this.buffer = 0; this.fall(F.jump); }
    } else {
      // You steer a speed, not a push: hold = go that way, let go = stop. Only across the shaft (n) do you keep drifting, so a jump still carries you over
      const n = NORMAL[this.left.side], a = T.airSteer * DT, to = (v, want) => v + Math.max(-a, Math.min(a, want - v)), across = wx * n[0] + wz * n[1], along = wx * -n[1] + wz * n[0];
      let vn = this.vx * n[0] + this.vz * n[1], vt = this.vx * -n[1] + this.vz * n[0]; vt = to(vt, along * F.airSide); if (Math.abs(across) > 0.15) vn = to(vn, across * F.airSide);
      this.vx = vn * n[0] - vt * n[1]; this.vz = vn * n[1] + vt * n[0];
      this.v = Math.min(F.top, this.v + T.airAccel * DT); this.leaveT -= DT; this.airT += DT;
    }
    if (this.boostT > 0) this.boostT -= DT;
    this.x += this.vx * DT; this.z += this.vz * DT; this.y -= this.speed * DT;
    if (this.state === 'run') {
      const b = this.on.box, n = this.normal;
      if (b && (Math.abs(n[0] ? this.z - b.z : this.x - b.x) > (n[0] ? b.hz : b.hx) + 0.3 || this.y < b.y - b.hy)) this.fall(0); // ran off the edge of a block
      else this.snap();
    }
    this.touch();
    // red
    if (this.ghost > 0) this.ghost -= DT;
    for (const c of W.near(this.depth)) { if (this.ghost > 0 && c.mv) continue; if (dist(c, this.x, this.y, this.z, this.t, O) < F.body) { this.crash(c); return; } }
    if (this.state === 'run' && ++this.n % 6 === 0 && !this.probe) this.hist.push({ t: this.time, on: this.on, x: this.x, y: this.y, z: this.z });
  }
  touch() { // any grey surface other than the one underfoot
    for (const side of SIDES) {
      const n = NORMAL[side], f = this.world.face(side, this.depth), gap = n[0] ? (this.x - f) * n[0] : (this.z - f) * n[1]; if (gap >= FIX.stand) continue;
      const on = this.on; if (on && !on.box && on.side === side) continue;
      const toward = -(this.vx * n[0] + this.vz * n[1]); if (n[0]) this.x = f + n[0] * FIX.stand; else this.z = f + n[1] * FIX.stand;
      if (this.left && this.leaveT > 0 && this.left.side === side && !this.left.box) continue; // just jumped, but the wall ramps inward faster than the jump: ride up it
      if (on && toward < 0.5) continue;                         // the wall came to you: it only pushes you along
      this.land({ side, box: null }); return;
    }
    for (const b of this.world.boxes) {
      if (Math.abs(this.y - b.y) > b.hy || (this.on && this.on.box === b)) continue;
      const dx = this.x - b.x, dz = this.z - b.z, qx = Math.abs(dx) - b.hx, qz = Math.abs(dz) - b.hz; if (qx >= FIX.stand || qz >= FIX.stand) continue;
      if (this.left && this.leaveT > 0 && this.left.box === b) continue;
      this.land({ side: qx > qz ? (dx > 0 ? 'W' : 'E') : (dz > 0 ? 'N' : 'S'), box: b }); return; // the east side of a block faces east, like the west wall does
    }
  }
  clearBelow(h, len) { for (let e = 0; e < len; e += 1.5) { const y = h.y - e; if (h.on.box && y < h.on.box.y - h.on.box.hy) return true; const n = NORMAL[h.on.side], f = this.surface(h.on, y) + (n[0] + n[1]) * FIX.stand, x = n[0] ? f : h.x, z = n[1] ? f : h.z; for (const c of this.world.near(-y)) if (!c.mv && dist(c, x, y, z, 0, O) < FIX.body + 0.3) return false; } return true; }
  crash(c) { // back up to the last spot on a wall with room to react
    this.emit('crash', { what: c.name }); this.crashes++; this.repeat = Math.abs(this.depth - this.lastCrash) < 150 ? this.repeat + 1 : 0; this.lastCrash = this.depth; this.state = 'crash'; this.timer = 0; if (this.probe) return;
    const h = this.hist, before = this.time - FIX.back, high = this.repeat && this.repeat < 6 ? this.to.y + 40 : -1e9; while (h.length > 1 && (h[h.length - 1].t > before || h[h.length - 1].y < high || // same place again: start 40 m higher each time
      !this.clearBelow(h[h.length - 1], 85))) h.pop();
    const to = h[0] ? h[h.length - 1] : { on: { side: 'N', box: null }, x: this.x, y: -5, z: this.world.face('N', 5) + FIX.stand };
    this.from = [this.x, this.y, this.z]; this.to = to; this.v = 0; this.boostT = 0; this.vx = this.vz = 0; this.on = to.on; this.roll(to.on.side);
  }
  rewind() {
    if (this.probe) return; this.timer += DT; const k = Math.min(1, Math.max(0, (this.timer - FIX.freeze) / FIX.rewind)), e = k * k * (3 - 2 * k), a = this.from, b = this.to;
    this.x = a[0] + (b.x - a[0]) * e; this.y = a[1] + (b.y - a[1]) * e; this.z = a[2] + (b.z - a[2]) * e;
    if (k === 1) { this.state = 'run'; this.v = FIX.start; this.ghost = 0.5; this.left = null; this.emit('respawn'); }
  }
  copy() { const r = Object.assign(Object.create(Run.prototype), this); r.events = []; r.hist = []; r.probe = true; return r; } // for the test pilot, which looks ahead
}
