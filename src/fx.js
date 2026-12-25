// Wind streaks, flying shards and the wings you see at the edge of your view.
import * as THREE from 'three';
import { M, U } from './shaders.js';
// How the target ring is picked: distances to look at (m), cost of leaving the safe line, seconds before it may move, clear air needed, sideways speed a player can count on.
export const GR = { h: [90, 65, 115, 50, 75, 40], e: 0.6, k: 0.05, hold: 0.3, jump: 2, far: 80, below: 60, room: 1.8, push: 25, lag: 0.15, me: 0.6, flat: 0.4, aim: 0.2, thin: 0.7, off: 10, gold: 0.05, mid: 3, deep: 2, soon: 230, t1: 0.3, t2: 0.8, line: 0.2, then: 0.4, also: 0.7, on: 100, hi: 1, gain: 1 };
export class Fx {
  constructor(scene) {
    const quad = new THREE.PlaneGeometry(2, 2), inst = (geo, n, at) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); g.instanceCount = n; for (const [k, s, f] of at) { const a = new Float32Array(n * s); for (let i = 0; i < a.length; i++) a[i] = f ? f(i) : 0; g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s)); } return g; };
    const mesh = (g, m, o) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; };
    this.streak = mesh(inst(quad, 420, [['iPos', 3, Math.random], ['iS', 1, Math.random]]), M.streak(), 5); this.N = 160; this.k = 0;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -0.6, 0, 1, -0.4, 0, 0.1, 1, 0], 3));
    this.shard = mesh(inst(tri, this.N, [['iPos', 3], ['iV', 3], ['iC', 3], ['iP', 4, i => i % 4 === 0 ? -99 : 1]]), M.shard(), 5);
    const p = [], w = [], P = (s, u, v) => { const sc = 0.09 * (1 - v) * Math.sin(u * 7 * Math.PI) ** 2, x = s * (0.36 + u * 1.5), y = -0.66 + 0.5 * Math.sin(u * 1.9) + (v - 0.5) * (0.46 - 0.3 * u * u) + sc, z = -1 - u * 0.2; p.push(x, y, z); w.push(u, v); };
    for (const s of [-1, 1]) for (let i = 0; i < 42; i++) { const a = i / 42, b = (i + 1) / 42; P(s, a, 0); P(s, b, 0); P(s, b, 1); P(s, a, 0); P(s, b, 1); P(s, a, 1); }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); wg.setAttribute('aW', new THREE.Float32BufferAttribute(w, 2)); this.wing = mesh(wg, M.wing(), 9); this.col = new THREE.Color();
    this.guide = mesh(quad, M.guide(), 7); this.gi = null; this.gk = 1;
    const cp = [], line = (x, z, a, len, w) => { const X = x + Math.cos(a) * len, Z = z + Math.sin(a) * len, nx = -Math.sin(a) * w, nz = Math.cos(a) * w; cp.push(x + nx, 0, z + nz, x - nx, 0, z - nz, X, 0, Z); return [X, Z]; };
    for (let i = 0; i < 13; i++) { let a = i / 13 * 6.28 + Math.random() * 0.3, x = 0, z = 0, l = 1 + Math.random(), w = 0.13; for (let k = 0; k < 4; k++) { [x, z] = line(x, z, a, l, w); if (k === 1) line(x, z, a + 0.8, l * 0.8, w * 0.6); a += (Math.random() - 0.5) * 1.1; w *= 0.72; l *= 1.1; } }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); this.crack = mesh(cg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthTest: false }), 6); this.crack.visible = false;
    const box = (w, h, d, c, y = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); q.position.y = y; return q; }; this.parcel = new THREE.Group(); this.parcel.add(box(1.1, 0.7, 0.8, 0xb9a386), box(1.12, 0.72, 0.16, 0x1d6a8a), box(0.3, 0.02, 0.24, 0xf4f8ff, 0.36)); this.parcel.visible = false; scene.add(this.parcel); // the delivery
  }
  near(s) { // the solid things in the next stretch, as plain boxes
    const D = s.depth; if (this.nl === s.level && Math.abs(D - this.nd) < 6) return this.nb; this.nl = s.level; this.nd = D; this.nb = [];
    for (const c of s.level.col) { if (c.sensor || c.smash) continue; const mx = c.mv ? c.span * (c.mv === 1 ? 0.5 : 1) * c.mx : 0, mz = c.mv ? c.span * (c.mv === 1 ? 0.5 : 1) * c.mz : 0; const hy = c.k === 2 ? 1 : c.k === 1 ? c.r : c.hy, top = -(c.y + hy), bot = -(c.y - hy); if (bot < D - 8 || top > D + 600) continue;
      this.nb.push({ x: c.x, z: c.z, top, bot, hx: c.k === 2 ? c.r : c.k === 1 ? (c.ax ? c.hl : c.r) : c.hx + mx, hz: c.k === 2 ? c.r : c.k === 1 ? (c.ax ? c.r : c.hl) : c.hz + mz, lane: !!c.mv, wall: c.name === 'tower', soft: c.soft }); } return this.nb;
  }
  cast(list, x, d, z, ux, uz, len, pad) { // first box a straight line down meets: how far, and whether from above
    let best = len, roof = false;
    for (const b of list) { if (pad ? b.soft : b.lane && b.top - d > 170) continue; /* never send you through a lane of traffic */ let e0 = b.top - pad - d, e1 = b.bot + pad - d; if (e0 > best || e1 < 0) continue; const y0 = e0;
      const fx = b.x - x, fz = b.z - z, hx = b.hx + pad, hz = b.hz + pad;
      if (Math.abs(ux) < 1e-6) { if (Math.abs(fx) > hx) continue; } else { const p = (fx - hx) / ux, q = (fx + hx) / ux; e0 = Math.max(e0, Math.min(p, q)); e1 = Math.min(e1, Math.max(p, q)); }
      if (Math.abs(uz) < 1e-6) { if (Math.abs(fz) > hz) continue; } else { const p = (fz - hz) / uz, q = (fz + hz) / uz; e0 = Math.max(e0, Math.min(p, q)); e1 = Math.min(e1, Math.max(p, q)); }
      if (e0 > e1 || e1 < 0 || e0 >= best) continue; if (e0 <= 0 && pad && (pad < 0.86 || this.cast([b], x, d, z, ux, uz, len, 0.85) >= len)) continue; /* already beside it: only a real hit counts */ best = Math.max(0, e0); this.lane = b.lane; roof = !b.wall || e0 === y0; }
    this.roof = roof && best < len; return best;
  }
  sees(s, x, d, z, room = 1.3) { const h = d - s.depth; return this.cast(this.near(s), s.x, s.depth, s.z, (x - s.x) / h, (z - s.z) / h, h, room) >= h; } // is the straight way from you to this point clear?
  openBelow(s, x, d, z, len) { return this.cast(this.near(s), x, d, z, 0, 0, len, 1.6) >= len; }
  wayOn(s, x, d, z) { // clear air below, and a clear way from there back to the safe line, no sharper than you can fly
    if (!this.openBelow(s, x, d, z, GR.below)) return false; const L = GR.on, p = s.level.safe(d + L, {}), ux = (p.x - x) / L, uz = (p.z - z) / L; return Math.hypot(ux, uz) < 0.3 && this.cast(this.near(s), x, d, z, ux, uz, L, 1.3) >= L;
  }
  covers(s, x, d, z, size, lim = 99) { // now, and as it will look a moment later: red must not slide in behind it while you fly there
    const n = this.behind(s, x, d, z, size, lim), t = GR.then; if (!t || n > 6 || n >= lim || d - s.depth + s.vy * t < 30) return n; const o = this.ahead || (this.ahead = {}); o.level = s.level; o.done = s.done; o.x = s.x + s.vx * t; o.z = s.z + s.vz * t; o.depth = s.depth - s.vy * t; return Math.max(n, this.behind(o, x, d, z, size, lim / GR.also, this.near(s)) * GR.also);
  }
  behind(s, x, d, z, size, lim, list = this.near(s)) { // lim: a spot this bad has already lost, stop looking // how much of the ring, as seen on screen, has something deadly behind it (0-9), plus a fine for covering a gold gate
    const D = s.depth, dd = d - D, w = Math.max(size / dd, this.small), cx = (x - s.x) / dd, cz = (z - s.z) / dd; let n = 0, red = false;
    for (let i = 0; i < 17 && n < lim; i++) { const a = i * 0.7854 + (i > 8 ? 0.39 : 0), r = i ? w * (i > 8 ? 0.6 : 1.1) : 0, e = this.cast(list, s.x, D, s.z, cx + Math.cos(a) * r, cz + Math.sin(a) * r, dd + 440, 0); if (this.roof) { red = true; n += this.lane ? 1.3 : e < dd ? 0.8 : e < dd + GR.soon ? GR.mid : GR.deep; } else if (e < dd) n += 0.4; else if (e < dd + 40) n += GR.flat; } // open air behind it is best, a wall far behind is fine, a wall close behind looks like flying into it, a roof is worst
    if (!red && n < lim) for (const b of list) { const t = b.top - D; if (b.wall || b.lane || t < dd || t > dd + 440 || Math.min(b.hx, b.hz) / t > w * 0.4) continue; const q = (c, m, h) => Math.max((m - h * 0.9) / t, Math.min((m + h * 0.9) / t, c)), px = q(cx, b.x - s.x, b.hx), pz = q(cz, b.z - s.z, b.hz); if (Math.hypot(px - cx, pz - cz) < w && this.cast(list, s.x, D, s.z, px, pz, t + 2, 0) >= t - 0.5) { n += t < dd + GR.soon ? GR.mid : GR.deep; break; } } // thin signs and pipes slip between those looks: check them one by one
    for (const c of s.level.twins) { const e = -c.y - D; if (e > 8 && e < 190 && !s.done[c.id] && Math.hypot((c.x - s.x) / e - cx, (c.z - s.z) / e - cz) < w * 1.2 + Math.max(c.hx, c.hz) / e) n += 4; } return n; // never on top of a gold gate or a hologram: one circle at a time
  }
  fit(s, g) { // a tight spot: draw the ring smaller so it hides less red, and clear its middle so red soon after it is never hidden
    const dd = g[0] - s.depth, W = Math.max(g[3] / dd, this.small), cx = (g[1] - s.x) / dd, cz = (g[2] - s.z) / dd, list = this.near(s); let red = 0;
    const edge = r => { let n = 0; for (let i = 0; i < 16; i++) { const a = i * 0.3927; this.cast(list, s.x, s.depth, s.z, cx + Math.cos(a) * r, cz + Math.sin(a) * r, dd + 300, 0); if (this.roof) n++; } return n; }, big = edge(W); this.wantSize = big && edge(W * GR.thin) < big ? GR.thin : 1; const w = W * this.wantSize * 0.75;
    for (let i = 0; i < 17; i++) { const a = i * 0.7854, r = i ? w * (i > 8 ? 0.5 : 1) : 0, e = this.cast(list, s.x, s.depth, s.z, cx + Math.cos(a) * r, cz + Math.sin(a) * r, dd + 560, 0); if (this.roof && e < dd + 200) red++; }
    this.wantFill = Math.min(1, red / 1.5);
  }
  gates(s, dt) { // a gold gap you are not heading for goes thin and quiet, so only one target leads
    for (const c of s.level.twins) { const e = -c.y - s.depth; if (!c.marks || e < 6 || e > 320) continue; const r = Math.max(c.hx, c.hz), off = Math.hypot(c.x - s.x - s.vx * 0.2, c.z - s.z - s.vz * 0.2) - r, w = Math.min(1, Math.max(0, (off / e - GR.gold) / 0.07)); // how far beside it you are, seen as an angle
      const q = c.quiet ?? 0; if (Math.abs(q - w) < 0.004) continue; c.quiet = q + (w - q) * Math.min(1, dt * 5); for (const m of c.marks) { const at = m.at[0].attributes.iP; at.setComponent(m.at[1], 3, 1 + 0.4 * c.quiet); at.needsUpdate = true; } }
  }
  holos(s, city, dt) { // a hologram with something red behind it is only an outline: its glow must not wash out a hazard
    for (const h of s.level.v.holo) { const e = -h.y - s.depth; if (e < 4 || e > 120 || s.done[h.id]) continue; if (!this.gt || this.gt === 0.1 || h.want === undefined) { const w = h.s / 2 / e, list = this.near(s); let n = 0; for (let i = 0; i < 9; i++) { const a = i * 0.7854, r = i ? w * 0.8 : 0; this.cast(list, s.x, s.depth, s.z, (h.x - s.x) / e + Math.cos(a) * r, (h.z - s.z) / e + Math.sin(a) * r, e + 200, 0); if (this.roof) n++; } h.want = Math.min(1, n / 3); }
      h.dim = (h.dim ?? h.want) + (h.want - (h.dim ?? h.want)) * Math.min(1, dt * 6); const at = h.at[0].attributes.iP; at.setComponent(h.at[1], 3, h.dim); at.needsUpdate = true; }
  }
  pickAim(s, any, prev = this.last) { this.blind = false; // the next ring you can reach and see, with clear air around it; if there is none, open air near the safe line
    const L = s.level, D = s.depth, ok = (x, d, z) => this.canReach(s, x, d, z) && this.sees(s, x, d, z, GR.room);
    let top = null, bs = 99; const tryIt = (q, extra) => { if (!any && any !== 1 && !this.onScreen(s, q, this.small < 0.1 ? 0.85 : 0.72)) return; const e = q[0] - D; if (prev) extra += GR.jump * Math.max(0, Math.hypot((q[1] - s.x) / e - prev[0], (q[2] - s.z) / e - prev[1]) - 0.08); if (e < GR.far) extra += (GR.far - e) * 0.01; if (extra >= bs || !ok(q[1], q[0], q[2])) return; const f = this.covers(s, q[1], q[0], q[2], q[3], bs - extra) + extra; if (f < bs) { bs = f; top = q; } };
    let n = 0; for (const q of L.guides) if (q[0] > D + this.reach(s) + 8) { tryIt(q, n * 0.4); if (++n > 1) break; } if (bs < GR.t1) return top;
    for (let d = Math.min(D + 130, L.depth - 8); d > D + 40; d -= 15) { const p = L.safe(d, {}); tryIt([d, p.x, p.z, 3.2], GR.line); } if (bs < GR.t2) return top;
    for (let r = 5; r < 31; r += 5) for (const h of GR.h) { const e = GR.e + r * GR.k; if (e >= bs) break; const g = L.safe(D + h, {}); for (let i = 0; i < 12; i++) { const x = g.x + Math.cos(i * 0.5236) * r, z = g.z + Math.sin(i * 0.5236) * r; if (e < bs && this.wayOn(s, x, D + h, z)) tryIt([D + h, x, z, 3.2], e); } } // look wider and wider around it for a clean background
    const here = L.safe(D, {}); if (bs > 1.6 && Math.hypot(here.x - s.x, here.z - s.z) > GR.off) for (const h of GR.h) { const g = L.safe(D + h, {}); for (let r = 0; r < 25; r += 6) for (let i = 0; i < (r ? 10 : 1); i++) { const x = s.x + Math.cos(i * 0.628 + r) * r, z = s.z + Math.sin(i * 0.628 + r) * r, e = GR.e + Math.hypot(x - g.x, z - g.z) * GR.k * GR.me; if (e < bs && this.wayOn(s, x, D + h, z)) tryIt([D + h, x, z, 3.2], e); } } // far off the safe line: around where you are, too
    if (top) return top;
    for (const h of [80, 55]) { const g = L.safe(D + h, {}); for (let r = 0; r < 30; r += 6) for (let i = 0; i < (r ? 10 : 1); i++) { const x = s.x + Math.cos(i * 0.628) * r, z = s.z + Math.sin(i * 0.628) * r, e = 1 + Math.hypot(x - g.x, z - g.z) * 0.08; if (e < bs && this.openBelow(s, x, D + h, z, 50)) tryIt([D + h, x, z, 3.2], e); } if (top) return top; } // cut off from the safe line: the open air around you
    if (any === 0) return null; if (!any) return this.pickAim(s, 1); // nothing safe in view: a safe spot outside it, and the arrow points there
    this.blind = true; return L.guides.find(q => q[0] > D + 16) || null;
  }
  onScreen(s, q, part) { // inside the view, seen from where you look now
    const v = this.view || { x: 0, z: 0, tx: 1, ty: 0.75 }, h = q[0] - s.depth, r = Math.min(0.3, q[3] / h) - 0.06; return Math.abs((q[1] - s.x) / h - v.x) + r < v.tx * part && Math.abs((q[2] - s.z) / h - v.z) + r < v.ty * part;
  }
  reach(s) { return Math.max(14, -s.vy * 0.34); } // a ring closer than this is as good as reached
  canReach(s, x, d, z) { const t = (d - s.depth) / Math.max(30, -s.vy); return Math.hypot(x - s.x - s.vx * 0.13, z - s.z - s.vz * 0.13) < GR.push * (t - GR.lag); } // could you steer there in time, from how you move now?
  gapAhead(s) { const D = s.depth; return s.level.twins.some(c => c.gate && !s.done[c.id] && -c.y > D + 18 && -c.y < D + 95 && Math.hypot(c.x - s.x, c.z - s.z) < Math.max(5, (-c.y - D) * GR.aim) && this.sees(s, c.x, -c.y - 3, c.z, 0)); }
  choose(s, g, look) { const n = this.pick(s, g, look); if (look) this.veil = !!n && this.covers(s, n[1], n[0], n[2], n[3]) >= 4.5 && this.gapAhead(s); // diving into a gold gap with red all around: the gap is the target, a ring on top would only confuse
    if (n) { const e = Math.max(10, n[0] - s.depth); this.last = [(n[1] - s.x) / e, (n[2] - s.z) / e]; } else this.last = null; return n; }
  pick(s, g, look) { // keep the current target until it is passed, blocked or out of reach
    if (g && g[0] < s.depth + this.reach(s)) { if (g[0] > s.depth + 5) { if (!look) return g; const p = this.pickAim(s); if (this.blind) return g; this.since = s.time; return p; } g = null; } // nearly there: hand over only to a ring with a clear way
    if (g && look && !this.onScreen(s, g, 0.88)) { const p = this.pickAim(s, 0); if (p) { this.since = s.time; return p; } }
    if (g && look && (!this.sees(s, g[1], g[0], g[2], 0.9) || Math.hypot(g[1] - s.x, g[2] - s.z) > (g[0] - s.depth) * 0.9)) g = null;
    if (!g) { this.since = s.time; return this.pickAim(s); }
    if (look && s.time - (this.since || 0) > GR.hold) { // something red slid in behind it: move to a clearly better spot
      const c = this.covers(s, g[1], g[0], g[2], g[3]); if (c >= GR.hi) { const p = this.pickAim(s); if (p && p !== g && this.covers(s, p[1], p[0], p[2], p[3]) <= c - GR.gain) { this.since = s.time; return p; } } }
    return g;
  }
  aim(s, dt, aspect, cam) { // one clear target at a time
    this.small = aspect < 1 ? 0.075 : 0.1; const d = cam.getWorldDirection(this.dir || (this.dir = new THREE.Vector3())), th = Math.tan(cam.fov * Math.PI / 360); this.view = { x: d.x / Math.max(0.3, -d.y), z: d.z / Math.max(0.3, -d.y), tx: th * aspect, ty: th };
    const on = s.state === 'dive'; this.guide.visible = false; if (!on) { this.gi = null; return null; }
    this.gt = (this.gt || 0) - dt; const look = this.gt <= 0; if (look) this.gt = 0.1; const g = this.choose(s, this.gl === s.level ? this.gi : null, look); this.gl = s.level; if (!g) { this.gi = null; return null; } if (this.veil) { this.gi = g; this.gk = 0; return null; }
    if (g !== this.gi) { this.gi = g; this.gk = 0; this.fit(s, g); this.size = this.wantSize; this.fill = this.wantFill; } else if (look) this.fit(s, g); { const k = 1 - Math.exp(-dt * 10); this.size += (this.wantSize - this.size) * k; this.fill += (this.wantFill - this.fill) * k; } this.gk = Math.min(1, this.gk + dt * 8); this.guide.visible = true; this.guide.material.uniforms.uTh.value = 0.17;
    const u = this.guide.material.uniforms; u.uAt.value.set(g[1], -g[0], g[2]); U.uAim.value.set(g[1], -g[0], g[2]); u.uG.value.set(g[3], aspect < 1 ? 0.055 : 0.088, (1 + 0.35 * (1 - this.gk)) * this.size, 1); u.uF.value = this.fill; return g;
  }
  burst(t, x, y, z, vy, n, color, size, spread, life) {
    const g = this.shard.geometry.attributes; this.col.set(color); const r = () => Math.random() * 2 - 1;
    for (let i = 0; i < n; i++) { const k = this.k = (this.k + 1) % this.N; g.iPos.setXYZ(k, x + r() * 2.4, y - Math.random() * 3 - 1, z + r() * 2.4); g.iV.setXYZ(k, r() * spread, vy * (0.72 + Math.random() * 0.36), r() * spread); g.iC.setXYZ(k, this.col.r, this.col.g, this.col.b); g.iP.setXYZW(k, t, life * (0.6 + 0.7 * Math.random()), r() * 14, size * (0.35 + Math.random())); }
    for (const q of ['iPos', 'iV', 'iC', 'iP']) g[q].needsUpdate = true;
  }
}
