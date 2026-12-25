// Turns the hand-planned rooms into colliders (for sim.js) and lists of parts to draw (for city.js).
import { curve, dist } from './sim.js';
import { PR, HAZARD } from './config.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Builder {
  constructor(id, style, seed) {
    this.id = id; this.style = style; this.rand = rng(seed); this.geo = rng(seed + 500); this.d = 0;
    this.col = []; this.rooms = []; this.safePts = []; this.riskPts = []; this.steam = [];
    this.v = { bldg: [], solid: [], cyl: [], sign: [], holo: [], haze: [], glass: [], veh: [], drone: [], fan: [], ring: [], dot: [], round: [], spire: [], taper: [], lamp: [], puff: [], leaf: [] };
  }
  r(a = 1, b) { return b === undefined ? this.rand() * a : a + this.rand() * (b - a); }
  g(a = 1, b) { return b === undefined ? this.geo() * a : a + this.geo() * (b - a); } // layout has its own dice, so decoration never moves a wall
  pick(a) { return a[Math.floor(this.rand() * a.length)]; }
  // ---- raw parts
  solid(x, d, z, hx, hy, hz, o = {}) { this.v.solid.push({ x, y: -d, z, hx, hy, hz, col: o.col ?? this.style.metal, emi: o.emi || 0, haz: o.haz || 0, yaw: o.yaw || 0, pitch: o.pitch || 0, roll: o.roll || 0, keep: o.flow ? 2 : o.keep || 0 }); }
  box(x, d, z, hx, hy, hz, o = {}) { const c = { k: 0, x, y: -d, z, hx, hy, hz, name: o.name || 'block' }; if (o.mv) Object.assign(c, o.mv); if (o.smash) c.smash = o.smash; if (o.sensor) c.sensor = o.sensor; c.id = this.col.length; this.col.push(c); return c; }
  building(x, d0, d1, z, hx, hz, o = {}) {
    const S = this.style;
    const b = { x, y: -(d0 + d1) / 2, z, hx, hy: (d1 - d0) / 2, hz, col: o.col ?? this.pick(S.walls), layer: o.layer ?? this.pick(S.layers), lit: o.lit ?? this.r(0.35, 1), edge: o.edge ?? 1, seed: this.r() };
    this.v.bldg.push(b); return b;
  }
  shape(kind, x, d0, d1, z, hx, hz, o = {}) { const S = this.style; this.v[kind].push({ x, y: -(d0 + d1) / 2, z, hx, hy: (d1 - d0) / 2, hz, col: o.col ?? this.pick(S.walls), layer: o.layer ?? this.pick(S.layers), lit: this.r(0.35, 1), edge: 0, seed: this.r() }); }
  halo(d, x, z, r, n, w, col, emi) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.solid(x + Math.cos(a) * r, d, z + Math.sin(a) * r, w, w * 0.7, r * Math.PI / n * 0.86, { col, emi, yaw: -a }); } }
  glow(x, d, z, s, col, a = 1) { this.v.lamp.push({ x, y: -d, z, s, col, a }); }
  puff(x, d, z, s, col, a, rise = 0) { this.v.puff.push({ x, y: -d, z, s, col, a, rise, ph: this.r() }); }
  sign(x, d, z, side, w, h, o = {}) { // flat lit panel. side: N E S W = which wall it hangs on, U = faces up
    this.v.sign.push({ x, y: -d, z, side, w, h, col: o.col ?? this.pick(this.style.neon), art: o.art ?? Math.floor(this.r(16)), kind: o.kind || (h > w * 1.6 ? 'v' : 'h'), a: o.a ?? 1 });
  }
  // ---- room = one stretch of the shaft
  room(len, cx, cz, hw, hd, walls, lines) {
    this.R = { n: this.rooms.length, faces: {}, d0: this.d, d1: this.d + len, cx, cz, hw, hd, walls };
    this.R.pace = [1.16, 1.1, 1.04, 0.98, 0.94][walls.length]; this.rooms.push(this.R); this.o = this.d; this.d += len;
    for (const [d, x, z] of lines.safe || []) this.safePts.push([this.o + d, x, z]);
    for (const [d, x, z] of lines.risk || []) this.riskPts.push([this.o + d, x, z]);
    for (const s of walls) this.wall(s);
    if (this.style.roomDress) this.style.roomDress(this, this.R);
    return this;
  }
  wall(side) {
    const R = this.R, NS = side === 'N' || side === 'S', sg = side === 'N' || side === 'W' ? -1 : 1, T = 17;
    const c = NS ? R.cx : R.cz, half = (NS ? R.hw : R.hd) + 14, face = (NS ? R.cz : R.cx) + sg * (NS ? R.hd : R.hw);
    const n = half > 48 ? 3 : 2, cuts = [-half]; for (let i = 1; i < n; i++) cuts.push(-half + 2 * half * (i / n) + this.g(-7, 7)); cuts.push(half);
    R.faces[side] = [];
    for (let i = 0; i < n; i++) {
      const a = c + cuts[i], b = c + cuts[i + 1], set = this.g() < 0.4 ? 0 : this.g(this.style.setback ?? 6), top = R.d0 + this.g(this.style.drop ?? 32);
      const p = face + sg * (set + T), m = (a + b) / 2, h = (b - a) / 2;
      const x = NS ? m : p, z = NS ? p : m, hx = NS ? h : T, hz = NS ? T : h;
      R.faces[side].push([a, b, face + sg * set]);
      this.box(x, (top + R.d1) / 2, z, hx, (R.d1 - top) / 2, hz, { name: 'tower' });
      const bl = this.building(x, top, R.d1 + 6, z, hx, hz);
      if (this.style.dress) this.style.dress(this, bl, side, face + sg * set, a, b, top, R.d1);
    }
  }
  // ---- set pieces. y = depth inside the room, x and z absolute
  tower(x, z, w, dd, y0, y1, o = {}) {
    const a = this.o + y0, b = this.o + y1;
    this.box(x, (a + b) / 2, z, w / 2, (b - a) / 2, dd / 2, { name: 'tower' });
    const bl = this.building(x, a, b, z, w / 2, dd / 2, { edge: 2, ...o });
    if (this.style.towerDress) this.style.towerDress(this, bl, a, b);
  }
  slab(x, y, z, hx, hy, hz, o = {}) { // hazard block
    this.box(x, this.o + y + hy, z, hx, hy, hz, { name: o.name || 'slab' });
    this.solid(x, this.o + y + hy, z, hx, hy, hz, { haz: 1, col: o.col ?? this.style.deck });
  }
  ends(axis) { const R = this.R; return axis === 'x' ? [R.cx - R.hw - 9, R.cx + R.hw + 9, R.walls.includes('W'), R.walls.includes('E')] : [R.cz - R.hd - 9, R.cz + R.hd + 9, R.walls.includes('N'), R.walls.includes('S')]; }
  bridge(y, axis, off, w, o = {}) {
    const [a, b, wa, wb] = this.ends(axis), h = o.h ?? 3, m = (a + b) / 2, L = (b - a) / 2, X = axis === 'x';
    this.slab(X ? m : off, y, X ? off : m, X ? L : w / 2, h / 2, X ? w / 2 : L, { name: 'bridge' });
    this.joint(axis, off, y - 5, y + h + 1.4, w / 2 + 1.8, y - 2.5, w / 2 - 0.8);
    if (!wa) this.pylon(X ? a - 4 : off, X ? off : a - 4, y - 14);
    if (!wb) this.pylon(X ? b + 4 : off, X ? off : b + 4, y - 14);
    if (this.style.bridgeDress) this.style.bridgeDress(this, axis, off, w, this.o + y, a, b, h);
  }
  joint(axis, along, y0, y1, hw, door, dw, r) { // where a bridge or pipe meets the wall: a frame with a lit doorway, or a bolted flange
    for (const s of axis === 'x' ? ['W', 'E'] : ['N', 'S']) {
      const F = (this.R.faces[s] || []).find(f => along >= f[0] && along <= f[1]); if (!F) continue;
      const q = s === 'N' || s === 'W' ? 1 : -1, X = axis === 'x', at = (d, hh, hl, out, o) => { const c = F[2] + q * out / 2; X ? this.solid(c, d, along, out / 2, hh, hl, o) : this.solid(along, d, c, hl, hh, out / 2, o); };
      at(this.o + (y0 + y1) / 2, (y1 - y0) / 2, hw, 1.1, { col: this.style.joint });
      if (dw) at(this.o + door, 1.9, dw, 1.25, { col: 0xeaf4ff, emi: 0.75 }); else { const c = F[2] + q * 1.6; this.v.cyl.push({ x: X ? c : along, y: -(this.o + door), z: X ? along : c, dir: axis, hl: 0.7, r: r * 1.4, col: this.style.joint, haz: 0 }); }
    }
  }
  pylon(x, z, y) { const d = this.o + y, e = this.R.d1; this.box(x, (d + e) / 2, z, 8, (e - d) / 2, 8, { name: 'tower' }); const bl = this.building(x, d, e, z, 8, 8, { edge: 2 }); if (this.style.towerDress) this.style.towerDress(this, bl, d, e); }
  ledge(y, side, along, out, w, o = {}) {
    const R = this.R, sg = side === 'N' || side === 'W' ? -1 : 1, NS = side === 'N' || side === 'S', h = o.h ?? 2.5;
    const wall = NS ? R.cz + sg * R.hd : R.cx + sg * R.hw, m = wall + sg * (8 - out) / 2, hl = (out + 8) / 2;
    this.slab(NS ? along : m, y, NS ? m : along, NS ? w / 2 : hl, h / 2, NS ? hl : w / 2, { name: 'ledge' });
    if (this.style.ledgeDress) this.style.ledgeDress(this, side, along, wall, out, w, this.o + y);
  }
  blade(y, side, along, out, h, o = {}) { // sign sticking out from a wall
    const R = this.R, sg = side === 'N' || side === 'W' ? -1 : 1, NS = side === 'N' || side === 'S';
    const wall = NS ? R.cz + sg * R.hd : R.cx + sg * R.hw, m = wall + sg * (6 - out) / 2, hl = (out + 6) / 2, t = o.t ?? 1.7;
    this.slab(NS ? along : m, y, NS ? m : along, NS ? t : hl, h / 2, NS ? hl : t, { name: 'sign', col: 0x10131c });
    const d = this.o + y + h / 2, c = wall - sg * out / 2, col = (this.pick(this.style.neon), HAZARD), art = Math.floor(this.r(16));
    for (const q of [-1, 1]) this.sign(NS ? along + q * (t + 0.08) : c, d, NS ? c : along + q * (t + 0.08), NS ? (q > 0 ? 'W' : 'E') : (q > 0 ? 'N' : 'S'), out - 1, h - 1.2, { col, art, kind: h > out * 1.6 ? 'v' : 'h' });
  }
  slot(y, axis, off, gap, o = {}) { // two slabs with a narrow gap
    const w = o.w ?? 12, X = axis === 'x', [a, b] = this.ends(axis), m = (a + b) / 2;
    for (const s of [-1, 1]) this.bridge(y, axis, off + s * (gap + w) / 2, w, { ...o, free: s < 0 });
    this.thread(y, X ? m : off, X ? off : m, X ? (b - a) / 2 - 9 : gap / 2, X ? gap / 2 : (b - a) / 2 - 9);
  }
  window(y, x, z, gw, gd, o = {}) { // plate with a hole
    const m = o.m ?? 9, h = (o.h ?? 2.6) / 2, W = gw / 2 + m, D = gd / 2 + m;
    this.slab(x - gw / 2 - m / 2, y, z, m / 2, h, D, { name: 'frame' }); this.slab(x + gw / 2 + m / 2, y, z, m / 2, h, D, { name: 'frame' });
    this.slab(x, y, z - gd / 2 - m / 2, gw / 2, h, m / 2, { name: 'frame' }); this.slab(x, y, z + gd / 2 + m / 2, gw / 2, h, m / 2, { name: 'frame' });
    this.thread(y, x, z, gw / 2, gd / 2);
    if (this.style.windowDress) this.style.windowDress(this, x, z, W, D, this.o + y);
  }
  thread(y, x, z, hx, hz) { const c = this.box(x, this.o + y + 1.5, z, hx, 0.5, hz, { sensor: 'thread' }); // gold brackets
    c.gate = { x, y: -(this.o + y - 0.4), z, hx, hz };
  }
  ring(y, x, z, r) {
    const n = 12, grp = [], body = [], rr = r + 1.5, hw = rr * Math.tan(Math.PI / n) + 0.35;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, c = this.box(x + Math.cos(a) * rr, this.o + y + 1.4, z + Math.sin(a) * rr, 1.5, 1.4, hw, { name: 'ring' });
      c.cs = Math.cos(a); c.sn = Math.sin(a); c.soft = grp; grp.push(c.id);
      this.solid(c.x, this.o + y + 1.4, c.z, 1.5, 1.4, hw, { yaw: -a, col: 0xffc828, emi: 0.26, keep: 1 }); body.push(this.v.solid[this.v.solid.length - 1]);
    }
    this.thread(y, x, z, r * 0.92, r * 0.92); const g = this.col[this.col.length - 1].gate; g.round = r; g.body = body;
    if (this.style.ringDress) this.style.ringDress(this, x, z, r, this.o + y);
  }
  glass(y, x, z, w, d) {
    const c = this.box(x, this.o + y, z, w / 2, 0.3, d / 2, { smash: 'glass' }); this.v.glass.push({ id: c.id, x, y: c.y, z, hx: w / 2, hz: d / 2 });
    for (const s of [-1, 1]) { this.solid(x + s * (w / 2 + 0.2), this.o + y, z, 0.12, 0.25, d / 2 + 0.4, { col: 0xdfefff, emi: 0.22 }); this.solid(x, this.o + y, z + s * (d / 2 + 0.2), w / 2, 0.25, 0.12, { col: 0xdfefff, emi: 0.22 }); }
  }
  holo(y, x, z, s, o = {}) { const c = this.box(x, this.o + y, z, s / 2, 0.8, s / 2, { smash: 'holo' }); this.v.holo.push({ id: c.id, x, y: c.y, z, s, art: o.art ?? Math.floor(this.r(8)), col: o.col ?? this.pick(this.style.holo) }); }
  lane(y, axis, off, sp, gap, o = {}) { // crossing flying traffic
    const R = this.R, X = axis === 'x', c0 = X ? R.cx : R.cz, open = !(X ? R.walls.includes('E') : R.walls.includes('S'));
    const half = (X ? R.hw : R.hd) + (open ? 110 : 26), n = Math.max(1, Math.round(half * 2 / gap)), ph0 = this.g(100), haz = o.haz ?? 1;
    for (let i = 0; i < n; i++) {
      const type = o.type ?? (this.g() < 0.28 ? 1 : 0), len = type ? 6 : 2.9, wid = type ? 1.7 : 1.35, hi = type ? 1.7 : 1;
      const mv = { mv: 1, mx: X ? 1 : 0, mz: X ? 0 : 1, sp, ph: ph0 + i * half * 2 / n, span: half * 2 };
      const x = X ? c0 : off, z = X ? off : c0, d = this.o + y;
      if (haz) this.box(x, d, z, X ? len : wid, hi, X ? wid : len, { mv, name: 'traffic' });
      this.v.veh.push({ x, y: -d, z, X, type, haz, ...mv, col: this.pick(this.style.cars) });
    }
    if (haz && this.style.laneDress) this.style.laneDress(this, X, off, this.o + y, half, open);
  }
  drones(y, x, z, axis, amp, per, n = 1, o = {}) {
    for (let i = 0; i < n; i++) {
      const X = axis === 'x', mv = { mv: 2, mx: X ? 1 : 0, mz: X ? 0 : 1, sp: Math.PI * 2 / per, ph: i * Math.PI * 2 / n, span: amp }, d = this.o + y + i * 5;
      this.box(x, d, z, 1.5, 0.6, 1.5, { mv, name: 'drone' }); this.v.drone.push({ x, y: -d, z, ...mv, haz: 1 });
    }
  }
  pipe(y, axis, off, r, o = {}) {
    const [a, b] = this.ends(axis), X = axis === 'x', m = (a + b) / 2, d = this.o + y + r;
    const c = { k: 1, x: X ? m : off, y: -d, z: X ? off : m, ax: X, hl: (b - a) / 2, r, name: 'pipe', id: this.col.length, hy: r }; this.col.push(c);
    this.v.cyl.push({ x: c.x, y: c.y, z: c.z, dir: axis, hl: c.hl, r, col: o.col ?? this.pick(this.style.pipes), haz: 1 });
    this.joint(axis, off, y - r * 0.9, y + r * 2.9, r * 1.9, y + r, 0, r);
  }
  vpipe(x, z, r, d0, d1, o = {}) { this.v.cyl.push({ x, y: -(d0 + d1) / 2, z, dir: 'y', hl: (d1 - d0) / 2, r, col: o.col ?? this.pick(this.style.pipes), haz: 0 }); }
  fan(y, x, z, R, n, sp, o = {}) { // spinning blades in a square housing
    const c = { k: 2, x, y: -(this.o + y), z, r: R, hub: R * 0.2, n, bw: o.bw ?? 0.9, sp, ph: 0, name: 'fan', id: this.col.length, hy: 1 }; this.col.push(c);
    this.v.fan.push({ x, y: c.y, z, r: R, n, sp, bw: c.bw });
    const m = o.m ?? 6;
    if (m > 0) for (const s of [-1, 1]) { this.slab(x + s * (R + m / 2), y - 1.5, z, m / 2, 1.6, R + m); this.slab(x, y - 1.5, z + s * (R + m / 2), R, 1.6, m / 2); }
    this.thread(y, x, z, R * 0.8, R * 0.8); this.col[this.col.length - 1].gate.round = R; this.col[this.col.length - 1].gate.fan = 1;
  }
  jet(y0, y1, x, z, hx, hz, px, pz) { this.steam.push({ d0: this.o + y0, d1: this.o + y1, x, z, hx, hz, px, pz }); // steam blows you sideways
    for (let i = 0; i < 9; i++) this.puff(x + this.r(-hx, hx), this.o + this.r(y0, y1 + 14), z + this.r(-hz, hz), this.r(5, 9), this.style.steamCol, 0.26, 16); }
  buckets(D) {
    const nb = Math.ceil((D + 120) / 40) + 1, B = Array.from({ length: nb }, () => []);
    for (const c of this.col) { const a = Math.floor((-c.y - c.hy - 6 + 40) / 40), b = Math.floor((-c.y + c.hy + 6 + 40) / 40); for (let i = Math.max(0, a); i <= Math.min(nb - 1, b); i++) B[i].push(c); }
    return B;
  }
  clear(B, x, d, z, skip) { // free space around a point, moving things included at every moment
    let m = 99; const O = {}; for (const c of B[Math.floor((d + 40) / 40)]) { if (c === skip || c.sensor || c.smash) continue; if (c.mv) { for (let t = 0; t < 12; t += 0.4) m = Math.min(m, dist(c, x, -d, z, t, O) + 0.6); } else m = Math.min(m, dist(c, x, -d, z, 0, O)); } return m;
  }
  // Four easy wall runs per dive: the safe line leans in beside a plain wall, so everyone feels Slipstream.
  wallRuns(line, risk, D) {
    const B = this.buckets(D), out = [], ss = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, RAMP = 62;
    for (const f of [0.15, 0.36, 0.6, 0.82]) {
      let best = null, bs = 1e9;
      for (const HALF of [50, 38]) if (!best) for (let mid = (f - 0.115) * D; mid < (f + 0.115) * D; mid += 8) for (const c of B[Math.floor((mid + 40) / 40)]) {
        if (c.name !== 'tower' || -c.y - c.hy > mid - HALF - 12 || -c.y + c.hy < mid + HALF - 6) continue;
        for (const ax of ['x', 'z']) {
          const o = ax === 'x' ? 'z' : 'x', p = line(mid, {}), n = Math.sign(p[ax] - c[ax]), gap = Math.abs(p[ax] - c[ax]) - c['h' + ax], shift = Math.abs(gap - 2.9), sc = shift + Math.abs(mid - f * D) * 0.02;
          if (gap < 1.5 || shift > 16 || sc >= bs) continue;
          const at = c[ax] + n * (c['h' + ax] + 2.9), w = d => ss((d - mid + HALF + RAMP) / RAMP) * ss((mid + HALF + RAMP - d) / RAMP); let ok = true, last = null;
          for (let d = mid - HALF - RAMP; d <= mid + HALF + RAMP && ok; d += 3) {
            const q = line(d, {}), k = w(d); q[ax] += (at - q[ax]) * k; if (last && Math.hypot(q.x - last.x, q.z - last.z) / 3 > 0.29) ok = false; last = q;
            if (this.clear(B, q.x, d, q.z, c) < 4.4) ok = false; if (Math.abs(d - mid) <= HALF && Math.abs(q[o] - c[o]) > c['h' + o] - 3.6) ok = false;
            if (dist(c, q.x, -d, q.z, 0, {}) < 2.6) ok = false;
          }
          if (ok) { bs = sc; best = { d0: mid - HALF, d1: mid + HALF, ax, at, n, w }; }
        }
      }
      if (best) out.push(best);
    }
    return out;
  }
  easyGate(safe, risk, D) { // one wide gold ring that the safe line goes straight through
    const B = this.buckets(D); let best = null, bs = -1e9;
    for (let d = D * 0.2; d < D * 0.8; d += 8) {
      if (this.runs.some(r => d > r.d0 - 40 && d < r.d1 + 40)) continue; const p = safe(d, {}), k = risk(d, {}), a = safe(d - 12, {}), m = Math.min(this.clear(B, p.x, d, p.z), this.clear(B, p.x, d + 5, p.z), this.clear(B, p.x, d - 5, p.z)), r = Math.min(10, m - 3.6), far = Math.hypot(k.x - p.x, k.z - p.z);
      if (r < 6.5 || (far > r - 2.5 && far < r + 5.5) || Math.hypot(p.x - a.x, p.z - a.z) > 2.6) continue; const sc = r * 60 - Math.abs(d - D * 0.3); if (sc > bs) { bs = sc; best = [d, p.x, p.z, r]; }
    }
    if (best) { this.o = 0; this.ring(...best); this.easy = best; }
  }
  // ---- close the level
  finish(px, pz, pr = 10) {
    const D = this.d; this.pad = { x: px, z: pz, r: pr };
    const line = curve(this.safePts), risk = curve(this.riskPts), rooms = this.rooms;
    const runs = this.runs = this.wallRuns(line, risk, D), safe = (d, o = {}) => { line(d, o); for (const r of runs) { const w = r.w(d); if (w > 0) o[r.ax] += (r.at - o[r.ax]) * w; } return o; };
    this.easyGate(safe, risk, D);
    for (const r of runs) { for (let d = r.d0; d <= r.d1; d += 9) { const p = safe(d), q = r.at - r.n * 2.9 + r.n * 0.18; for (const [u, hw, hh] of [[0, 1.5, 0.35], [-3.2, 0.16, 4.5], [3.2, 0.16, 4.5]]) r.ax === 'x' ? this.solid(q, d, p.z + u, 0.2, hh, hw, { col: 0x12ff86, emi: 0.7, keep: 1 }) : this.solid(p.x + u, d, q, hw, hh, 0.2, { col: 0x12ff86, emi: 0.7, keep: 1 }); } }
    for (let d = 90; d < D - 120; d += 95) { if (runs.some(r => d > r.d0 - 25 && d < r.d1 + 25)) continue; const p = safe(d); const c = this.box(p.x, d, p.z, 5.5, 0.5, 5.5, { sensor: 'beacon' }); this.v.ring.push({ id: c.id, x: p.x, y: -d, z: p.z }); }
    for (let d = 30; d < D - 30; d += 13) { const p = safe(d); this.v.dot.push({ x: p.x, y: -d, z: p.z }); }
    for (const c of this.col) if (c.gate) { // gold marks around every bonus gap
      const g = c.gate, o = { col: 0xffd23c, emi: 1, keep: 1 }, mark = (...a) => { this.solid(...a); c.marks.push(this.v.solid[this.v.solid.length - 1]); }; c.marks = [...(g.body || [])]; this.v.haze.push({ x: g.x, y: g.y - 1.6, z: g.z, hx: g.round || g.hx, hz: g.round || g.hz, round: g.fan ? 2 : g.round ? 1 : 0 });
      if (g.round) { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = g.round - 0.25; mark(g.x + Math.cos(a) * r, -g.y - 0.3, g.z + Math.sin(a) * r, 0.55, 0.3, r * 0.19, { ...o, yaw: -a }); } continue; }
      const X = g.hx > g.hz, L = Math.max(g.hx, g.hz), W = Math.min(g.hx, g.hz), slot = L > W * 2.5;
      for (const s of [-1, 1]) for (let a = -L + (slot ? 3 : 1); a <= L; a += slot ? 7 : (L - 1) * 2) { const q = [s * (W + (slot ? 0.3 : 0)), a]; X ? mark(g.x + q[1], -g.y - 0.3, g.z + q[0], slot ? 2.6 : 1.2, 0.25, slot ? 0.75 : 0.45, o) : mark(g.x + q[0], -g.y - 0.3, g.z + q[1], slot ? 0.75 : 0.45, 0.25, slot ? 2.6 : 1.2, o); if (!slot) mark(g.x + s * (g.hx - 1), -g.y - 0.3, g.z + Math.sign(a) * (g.hz - 0.1), 1.2, 0.25, 0.45, o); }
    }
    if (this.style.finish) this.style.finish(this, D);
    if (this.style.fill) this.fill(this.style.fill);
    const buckets = this.buckets(D); let k = 0;
    const guides = this.v.ring.map(r => [-r.y, r.x, r.z, 4.2]); for (const r of runs) for (const d of [r.d0 + 10, (r.d0 + r.d1) / 2, r.d1 + 5]) { const p = safe(d); guides.push([d, p.x, p.z, 2.4]); } guides.sort((a, b) => a[0] - b[0]);
    return { twins: this.col.filter(c => c.gate || c.smash === 'holo'), guides, runs, easy: this.easy, places: this.style.places || [], id: this.id, style: this.style, depth: D, start: [this.safePts[0][1], this.safePts[0][2]], pad: this.pad, rooms, buckets, col: this.col, count: this.col.length, steam: this.steam, v: this.v, safe, risk, safePts: this.safePts, riskPts: this.riskPts,
      roomAt(d) { while (k > 0 && d < rooms[k].d0) k--; while (k < rooms.length - 1 && d >= rooms[k].d1) k++; return rooms[k]; } };
  }
  // the rest of the city, everywhere the dive does not go
  fill({ cell = 62, reach = 5, chance = 0.5, tops = 1400, pad = 46 }) {
    const xs = this.rooms.map(r => r.cx), zs = this.rooms.map(r => r.cz), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
      const x = mx + i * cell + this.r(-12, 12), z = mz + j * cell + this.r(-12, 12), w = this.r(15, 25), h = this.r(15, 25);
      if (this.r() > chance) continue;
      let from = null, top = this.r(-250, tops);
      const free = R => Math.abs(x - R.cx) > R.hw + w + pad - 14 * (R.walls.length > 2) || Math.abs(z - R.cz) > R.hd + h + pad - 14 * (R.walls.length > 2);
      for (const R of [...this.rooms, null]) {
        const ok = R && free(R) && (from !== null || R.d0 <= top || Math.max(Math.abs(x - R.cx) - R.hw - w, Math.abs(z - R.cz) - R.hd - h) > pad + 30); // a roof that starts beside the dive looks like something to dodge
        if (ok && from === null) from = Math.max(R.d0, top);
        if (!ok && from !== null) { const end = R ? R.d0 : this.d + 260; if (end - from > 60) { const k = this.style.shapes ? this.r() : 1; if (k < 0.3) { this.shape('round', x, from, end, z, w * 0.9, w * 0.9); this.shape(k < 0.16 ? 'spire' : 'round', x, from - (k < 0.16 ? 70 : 14), from, z, w * 0.6, w * 0.6); from = null; continue; } if (k < 0.5) { this.shape('taper', x, from, from + 170, z, w * 1.3, h * 1.3); this.building(x, from + 170, end, z, w * 0.93, h * 0.93, { edge: 0 }); this.shape('spire', x, from - 46, from, z, 3, 3); from = null; continue; } const b = this.building(x, from, end, z, w, h, { edge: 0 }); if (this.style.farDress) this.style.farDress(this, b, from, end); } from = null; }
      }
    }
  }
}
