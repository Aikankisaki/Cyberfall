// Movement, collisions, Slipstream and score. Pure logic: no DOM, no Three.js.
import { DT, TUNE, PR, REWIND, FREEZE_CRASH, REWIND_TIME, NEAR, CHAIN, WALL } from './config.js';

export function curve(pts) { // smooth line through [depth,x,z] points
  const n = pts.length, mx = [], mz = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], h = b[0] - a[0] || 1;
    let sx = (b[1] - a[1]) / h, sz = (b[2] - a[2]) / h;
    if (i > 0 && i < n - 1) { // no overshoot past a turning point
      const p = pts[i];
      if ((p[1] - a[1]) * (b[1] - p[1]) <= 0) sx = 0;
      if ((p[2] - a[2]) * (b[2] - p[2]) <= 0) sz = 0;
    } else { sx = 0; sz = 0; }
    mx.push(sx); mz.push(sz);
  }
  let k = 0;
  return (d, o = {}) => {
    if (d <= pts[0][0]) { o.x = pts[0][1]; o.z = pts[0][2]; return o; }
    if (d >= pts[n - 1][0]) { o.x = pts[n - 1][1]; o.z = pts[n - 1][2]; return o; }
    if (d < pts[k][0]) k = 0;
    while (d > pts[k + 1][0]) k++;
    const a = pts[k], b = pts[k + 1], h = b[0] - a[0], t = (d - a[0]) / h, t2 = t * t, t3 = t2 * t;
    const h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2;
    o.x = h0 * a[1] + h1 * h * mx[k] + h2 * b[1] + h3 * h * mx[k + 1];
    o.z = h0 * a[2] + h1 * h * mz[k] + h2 * b[2] + h3 * h * mz[k + 1];
    return o;
  };
}

export const mod = (a, n) => ((a % n) + n) % n;
export function moveOffset(c, t) {
  return c.mv === 1 ? mod(c.ph + c.sp * t, c.span) - c.span / 2 : Math.sin(t * c.sp + c.ph) * c.span;
}
// distance from a point to a collider; writes the outward direction into o
export function dist(c, x, y, z, t, o) {
  let px = x - c.x, py = y - c.y, pz = z - c.z;
  if (c.mv) { const m = moveOffset(c, t); px -= m * c.mx; pz -= m * c.mz; }
  if (c.k === 1) { // horizontal pipe along ax
    const a = c.ax ? px : pz, b = c.ax ? pz : px;
    const e = Math.max(Math.abs(a) - c.hl, 0), r = Math.hypot(py, b) || 1e-6, q = Math.max(r - c.r, 0);
    o.ny = py / r; if (c.ax) { o.nz = b / r; o.nx = 0; } else { o.nx = b / r; o.nz = 0; }
    return Math.hypot(e, q) || (r - c.r);
  }
  if (c.k === 2) { // fan: hub plus spinning blades
    const r = Math.hypot(px, pz), qy = Math.max(Math.abs(py) - 0.7, 0);
    let q;
    if (r > c.r) q = r - c.r;
    else {
      const seg = Math.PI * 2 / c.n, a = mod(Math.atan2(pz, px) - c.sp * t - c.ph + seg / 2, seg) - seg / 2;
      q = Math.min(Math.max(r - c.hub, 0), Math.max(Math.abs(Math.sin(a)) * r - c.bw, 0));
    }
    o.nx = 0; o.ny = py >= 0 ? 1 : -1; o.nz = 0;
    return Math.hypot(qy, q);
  }
  if (c.cs !== undefined) { const u = px * c.cs + pz * c.sn; pz = -px * c.sn + pz * c.cs; px = u; }
  const qx = Math.abs(px) - c.hx, qy = Math.abs(py) - c.hy, qz = Math.abs(pz) - c.hz;
  let nx = 0, ny = 0, nz = 0, d;
  if (qx > 0 || qy > 0 || qz > 0) {
    const ax = Math.max(qx, 0), ay = Math.max(qy, 0), az = Math.max(qz, 0);
    d = Math.sqrt(ax * ax + ay * ay + az * az);
    nx = ax * Math.sign(px) / d; ny = ay * Math.sign(py) / d; nz = az * Math.sign(pz) / d;
  } else if (qy > qx && qy > qz) { d = qy; ny = Math.sign(py) || 1; }
  else if (qx > qz) { d = qx; nx = Math.sign(px) || 1; }
  else { d = qz; nz = Math.sign(pz) || 1; }
  if (c.cs !== undefined) { const u = nx * c.cs - nz * c.sn; nz = nx * c.sn + nz * c.cs; nx = u; }
  o.nx = nx; o.ny = ny; o.nz = nz;
  return d;
}

const O = { nx: 0, ny: 0, nz: 0 };
export class Sim {
  constructor(level, tune = TUNE, t0 = 0, sx = 0, sz = 0) {
    this.level = level; this.tune = tune; this.events = [];
    this.done = new Uint8Array(level.count); this.near = new Float32Array(level.count).fill(99); this.active = [];
    this.t = t0; this.time = 0; this.x = level.start[0] + sx; this.y = 0; this.z = level.start[1] + sz;
    this.vx = 0; this.vy = -12; this.vz = 0; this.w = 0; this.s = 0;
    this.state = 'dive'; this.timer = 0; this.freeze = 0; this.ghost = 0; this.scrapeCd = 0;
    this.score = 0; this.maxDepth = 0; this.crashes = 0; this.skimming = 0; this.skimSide = 0; this.skimZ = 0; this.nearAt = -9; this.nearTier = 0; this.chain = 0; this.chainT = 0; this.bestChain = 0; this.wall = { t: 0, m: 0, pot: 0, gap: 0 }; this.spent = 0; this.spentT = 0; this.bestMult = 1;
    this.parts = { depth: 0, skim: 0, near: 0, smash: 0, thread: 0, land: 0 }; this.counts = { smash: 0, thread: 0, near: 0 };
    this.hist = [this.x, this.y, this.z]; this.n = 0; this.lastCrash = -999; this.repeat = 0; this.steered = 0; this.grind = 0; this.pace = 1; this.from = null; this.to = null; this.fresh = true;
  }
  get mult() { return 1 + 4 * this.s; }
  get depth() { return -this.y; }
  bucket(y) { return this.level.buckets[Math.max(0, Math.min(this.level.buckets.length - 1, Math.floor((-y + 40) / 40)))]; }
  add(kind, pts) { this.score += pts; this.parts[kind] += pts; }
  link() { this.chain = this.chainT > 0 ? this.chain + 1 : 1; this.chainT = CHAIN.time; this.bestChain = Math.max(this.bestChain, this.chain); return 1 + CHAIN.step * (Math.min(this.chain, CHAIN.max) - 1); }
  get wallStep() { return Math.min(WALL.top, 1 + this.wall.t / WALL.ramp); }
  leaveWall(clean, full) { // points of a wall run are yours once you leave the wall without touching it
    const w = this.wall; if (w.t > WALL.min) { if (clean) { this.add('skim', w.pot); this.s = Math.min(1, this.s + 0.04 * this.wallStep); this.emit('wall', { full: !!full, m: w.m, pts: w.pot, step: this.wallStep }); } else if (w.pot > 60) this.emit('lost', { pts: w.pot }); }
    w.t = w.m = w.pot = w.gap = 0;
  }
  emit(type, d = {}) { d.type = type; this.events.push(d); }
  // One physics step. input: {x, z in -1..1, wings: bool}
  step(input) {
    const T = this.tune, L = this.level;
    if (this.state !== 'landed') this.time += DT;
    if (this.state === 'landed') { this.t += DT; return; }
    if (this.freeze > 0) { this.freeze -= DT; if (this.state === 'dive') return; }
    this.t += DT;
    if (this.state === 'crash') {
      this.timer += DT;
      const k = Math.min(1, Math.max(0, (this.timer - FREEZE_CRASH) / REWIND_TIME)), e = k * k * (3 - 2 * k);
      this.x = this.from[0] + (this.to[0] - this.from[0]) * e;
      this.y = this.from[1] + (this.to[1] - this.from[1]) * e;
      this.z = this.from[2] + (this.to[2] - this.from[2]) * e;
      if (k >= 1) { this.state = 'dive'; this.vx = this.vz = 0; this.vy = -44; this.w = 0; this.ghost = 0.5; this.emit('respawn', { after: this.timer }); }
      return;
    }
    // wings
    const ow = this.w;
    this.w = Math.max(0, Math.min(1, this.w + (input.wings ? 1 : -1) * DT / 0.15));
    if (ow === 0 && this.w > 0) this.emit('open'); if (ow === 1 && this.w < 1) this.emit('close');
    // steering
    let ix = input.x, iz = input.z; const m = Math.hypot(ix, iz); this.steered += Math.min(1, m) * DT; if (m > 1) { ix /= m; iz /= m; }
    const ms = T.steer + (T.wingSteer - T.steer) * this.w, tau = T.weight + (T.wingWeight - T.weight) * this.w, a = 1 - Math.exp(-DT / tau);
    let px = 0, pz = 0;
    const R = L.roomAt(-this.y), ex = Math.abs(this.x - R.cx) - R.hw - 5, ez = Math.abs(this.z - R.cz) - R.hd - 5;
    this.edge = Math.max(ex, ez, 0);
    if (ex > 0) px -= Math.sign(this.x - R.cx) * Math.min(34, ex * 3.2);
    if (ez > 0) pz -= Math.sign(this.z - R.cz) * Math.min(34, ez * 3.2);
    for (const s of L.steam) if (-this.y > s.d0 && -this.y < s.d1) {
      if (Math.abs(this.x - s.x) < s.hx && Math.abs(this.z - s.z) < s.hz) { px += s.px; pz += s.pz; }
    }
    this.vx += (ix * ms + px - this.vx) * a; this.vz += (iz * ms + pz - this.vz) * a;
    // fall speed
    this.pace += (R.pace - this.pace) * DT * 1.2; // open air is faster, tight shafts are slower
    const top = T.dive * (1 + T.boost * this.s) * this.pace, tv = top + (T.wing - top) * this.w;
    this.vy += (-tv - this.vy) * (1 - Math.exp(-DT / (this.w > 0.5 ? 0.3 : 0.7)));
    const oy = this.y;
    this.x += this.vx * DT; this.y += this.vy * DT; this.z += this.vz * DT;
    if (this.ghost > 0) this.ghost -= DT; if (this.scrapeCd > 0) this.scrapeCd -= DT;
    const depth = -this.y; this.fresh = depth > this.maxDepth;
    if (this.fresh) { this.add('depth', (depth - this.maxDepth) * this.mult); this.maxDepth = depth; }
    // contacts
    let best = 0, side = 0, sideZ = 0, wall = 0, face = 0;
    for (const c of this.bucket(this.y)) {
      if (this.done[c.id] === 2) continue;
      if (c.sensor === 'thread') {
        if (!this.done[c.id] && oy > c.y && this.y <= c.y && Math.abs(this.x - c.x) < c.hx && Math.abs(this.z - c.z) < c.hz) {
          this.done[c.id] = 2; const p = 500 * this.mult; this.add('thread', p); this.counts.thread++; this.link(); this.s = Math.min(1, this.s + 0.16); this.emit('thread', { pts: p });
        }
        continue;
      }
      if (c.sensor === 'beacon') {
        if (oy > c.y && this.y <= c.y && Math.hypot(this.x - c.x, this.z - c.z) < 5.5) { this.done[c.id] = 2; this.add('depth', 15 * this.mult); this.s = Math.min(1, this.s + 0.05); this.emit('beacon', { id: c.id }); }
        continue;
      }
      const d = dist(c, this.x, this.y, this.z, this.t, O);
      if (c.smash) {
        if (d < PR + 0.3) {
          this.done[c.id] = 2; const p = (c.smash === 'glass' ? 150 : 110) * this.mult; this.add('smash', p); this.counts.smash++; if (this.chainT > 0) this.chainT = CHAIN.time;
          this.s = Math.min(1, this.s + 0.08); this.freeze = 0.045; this.emit('smash', { kind: c.smash, id: c.id, pts: p, x: this.x, y: this.y, z: this.z });
        }
        continue;
      }
      if (this.ghost > 0 && c.mv) continue;
      if (d < PR) {
        const vn = this.vx * O.nx + this.vz * O.nz;
        if (c.k !== 2 && !c.mv && Math.abs(O.ny) < 0.35 && vn > -17) { // scrape
          this.x += O.nx * (PR - d + 0.02); this.z += O.nz * (PR - d + 0.02);
          this.grind = 0.4; if (vn < 0) { this.vx -= O.nx * vn * 1.5; this.vz -= O.nz * vn * 1.5; }
          if (this.scrapeCd <= 0) { this.s = Math.max(0, this.s - 0.18); this.scrapeCd = 0.25; this.vy *= 0.88; this.leaveWall(false); this.chain = this.chainT = 0; this.emit('scrape', { side: -O.nx, x: this.x - O.nx, y: this.y, z: this.z - O.nz }); }
          continue;
        }
        if (c.soft) { for (const id of c.soft) this.done[id] = 2; this.s = Math.max(0, this.s - 0.35); this.vy *= 0.7; this.emit('clip', { x: this.x, y: this.y, z: this.z, side: -O.nx }); continue; } // gold gates give way
        this.crash(c); return;
      }
      const q = 1 - (d - PR) / T.skim;
      if (q > 0) {
        if (q > best) { best = q; side = -O.nx; sideZ = -O.nz; }
        if (c.hy > 6 && !c.mv && Math.abs(O.ny) < 0.35 && q > wall) { wall = q; face = Math.abs(O.nx) > Math.abs(O.nz) ? Math.sign(O.nx) : 2 * Math.sign(O.nz); }
        if (this.near[c.id] > 90) this.active.push(c);
        if (d < this.near[c.id]) { this.near[c.id] = d; c.side = -O.nx; c.sideZ = -O.nz; }
      }
    }
    for (let i = this.active.length - 1; i >= 0; i--) { // passed something close
      const c = this.active[i];
      if (dist(c, this.x, this.y, this.z, this.t, O) > PR + T.skim) {
        this.active.splice(i, 1);
        const q = 1 - (this.near[c.id] - PR) / T.skim; this.near[c.id] = 99;
        if (!this.done[c.id] && this.fresh) {
          this.done[c.id] = 1; if (c.name === 'tower') continue; // walls pay by the metre instead
          const tier = q >= NEAR[2][0] ? 2 : q >= NEAR[1][0] ? 1 : q >= NEAR[0][0] ? 0 : -1; if (tier < 0) continue;
          if (this.time - this.nearAt < 0.22 && tier <= this.nearTier) continue; // one gap, one near miss
          const more = this.time - this.nearAt < 0.22 ? NEAR[this.nearTier][1] : 0, k = more ? 1 + CHAIN.step * (Math.min(this.chain, CHAIN.max) - 1) : this.link(); this.nearAt = this.time; this.nearTier = tier; if (!more) this.counts.near++;
          const p = (NEAR[tier][1] - more) * k * this.mult; this.add('near', p);
          this.s = Math.min(1, this.s + NEAR[tier][2] * T.gain); this.emit('near', { side: c.side || 0, sideZ: c.sideZ || 0, q, tier, chain: this.chain, pts: p });
        }
      }
    }
    if (this.grind > 0) { this.grind -= DT; best = wall = 0; } // grinding along a wall is not skimming
    this.skimming = best; this.skimSide = side; this.skimZ = sideZ;
    const W = this.wall;
    if (this.spent) { if (wall > 0.1 && face === this.spent) { this.spentT = WALL.rest; wall = 0; } else if (wall > 0.1 || (this.spentT -= DT) <= 0) this.spent = 0; } // this wall has paid out: find another one
    if (wall > 0.1 && this.fresh) { const m = -this.vy * DT; W.t += DT; W.m += m; W.gap = WALL.grace; W.pot += WALL.rate * m * wall * this.wallStep * this.mult; if (this.chainT > 0) this.chainT = Math.max(this.chainT, 1); if (W.m >= WALL.full) { this.spent = face; this.spentT = WALL.rest; this.leaveWall(true, true); } }
    else if (W.t > 0 && (W.gap -= DT) <= 0) this.leaveWall(true);
    if (this.chainT > 0 && (this.chainT -= DT) <= 0) this.chain = 0;
    if (best > 0) { this.s = Math.min(1, this.s + (0.05 + 0.34 * best) * T.gain * DT); if (this.fresh) this.add('skim', 1.45 * -this.vy * best * this.mult * DT); }
    else this.s = Math.max(0, this.s - 0.05 * T.drain * DT);
    if (this.w > 0) this.s = Math.max(0, this.s - 0.5 * this.w * T.drain * DT);
    if (this.s > 0.3 && !this.surged) { this.surged = true; this.emit('surge'); } else if (this.s < 0.04) this.surged = false;
    if (this.mult > this.bestMult) this.bestMult = this.mult;
    if (++this.n % 4 === 0) this.hist.push(this.x, this.y, this.z);
    // landing
    if (depth > L.depth - PR) {
      const r = Math.hypot(this.x - L.pad.x, this.z - L.pad.z);
      if (r < L.pad.r && this.w > 0.6 && -this.vy < T.dive * 0.75) {
        this.leaveWall(true); this.state = 'landed'; this.y = -L.depth + PR; const p = 400 + Math.round(600 * (1 - r / L.pad.r)); this.add('land', p); this.emit('land', { pts: p, r });
      } else this.crash({ why: r < L.pad.r ? 'fast' : 'miss' });
    }
  }
  clearFall(d) { const p = this.level.safe(d, {}); for (let e = 0; e < 200; e += 1.5) for (const c of this.bucket(-d - e)) if (!c.sensor && !c.smash && !c.mv && dist(c, p.x, -d - e, p.z, 0, O) < PR + 0.4) return e; return 200; }
  crash(c) {
    this.leaveWall(false); this.chain = this.chainT = 0; this.state = 'crash'; this.timer = 0; this.crashes++; this.s = 0; this.freeze = 0; this.active.forEach(a => { this.near[a.id] = 99; }); this.active.length = 0; this.skimming = 0;
    const h = this.hist; this.repeat = Math.abs(-this.y - this.lastCrash) < 170 ? this.repeat + 1 : 0; this.lastCrash = -this.y;
    const back = Math.min(5, REWIND + this.repeat * 0.7), i = Math.max(0, h.length / 3 - Math.round(back * 30)); // stuck? start higher each time
    this.from = [this.x, this.y, this.z]; this.to = [h[i * 3], h[i * 3 + 1], h[i * 3 + 2]]; h.length = Math.max(3, i * 3);
    if (this.steered > 0.3) { // you were steering: restart on the safe line, at the spot nearby with the most clear air straight below
      let bd = -this.to[1], bc = -1; const low = Math.max(0, bd - (this.repeat ? 60 : 110));
      for (let d = bd; d >= low; d -= 10) { const c = this.clearFall(d); if (c > bc + 8) { bc = c; bd = d; } if (c >= 200) break; }
      const p = this.level.safe(bd, {}); this.to = [p.x, -bd, p.z]; while (h.length > 3 && h[h.length - 2] < -bd) h.length -= 3;
    }
    const idle = this.steered <= 0.3; this.steered = 0;
    this.emit('crash', { idle, x: this.x, y: this.y, z: this.z, what: c.name || '', why: c.why || '' });
  }
}

