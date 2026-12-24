// Wind streaks, flying shards and the wings you see at the edge of your view.
import * as THREE from 'three';
import { M, U } from './shaders.js';
import { dist } from './sim.js';
const SO = {};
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
  sees(s, x, d, z, room = 1.3) { // is the straight way from you to this point clear?
    const dx = x - s.x, dd = d - s.depth, dz = z - s.z, n = Math.ceil(Math.hypot(dx, dd, dz) / 2.5); for (let i = 1; i <= n; i++) { const k = i / n, y = -(s.depth + dd * k); for (const c of s.bucket(y)) if (!c.sensor && !c.smash && !c.mv && !c.soft && dist(c, s.x + dx * k, y, s.z + dz * k, s.t, SO) < room) return false; } return true;
  }
  openBelow(s, x, d, z, len) { for (let e = 0; e < len; e += 2) for (const c of s.bucket(-d - e)) if (!c.sensor && !c.smash && !c.mv && dist(c, x, -d - e, z, s.t, SO) < 1.6) return false; return true; }
  pickAim(s) { // the next ring you can reach and see; if something is in the way, the nearest open air beside it
    const L = s.level, D = s.depth, ok = (x, d, z) => Math.hypot(x - s.x, z - s.z) < (d - D) * 0.7 && this.sees(s, x, d, z);
    const back = (x, d, z) => { // how much open air you see behind the ring, and whether it would cover a gold gate
      const dd = d - D, ux = (x - s.x) / dd, uz = (z - s.z) / dd; let free = 0; const w = 3.2 / dd;
      for (let e = dd + 4; e < dd + 230; e += 4) { let hit = false; for (const c of s.bucket(-D - e)) if (!c.sensor && !c.smash && !c.mv && dist(c, s.x + ux * e, -D - e, s.z + uz * e, s.t, SO) < w * e * 0.8) { hit = true; break; } if (hit) break; free = e - dd; }
      for (const c of L.gates) { const e = -c.y - D; if (e > 8 && e < 260 && Math.hypot((c.x - s.x) / e - ux, (c.z - s.z) / e - uz) < w + Math.max(c.hx, c.hz) / e) free -= 260; } return free; };
    let top = null, bs = -1e9; const tryIt = (q, bonus) => { if (!ok(q[1], q[0], q[2])) return; const f = Math.min(200, back(q[1], q[0], q[2])) + bonus; if (f > bs) { bs = f; top = q; } };
    let n = 0; for (const q of L.guides) if (q[0] > D + 16) { tryIt(q, n ? 10 : 30); if (++n > 1) break; }
    if (bs < 200) for (let d = Math.min(D + 130, L.depth - 8); d > D + 40; d -= 10) { const p = L.safe(d, {}); tryIt([d, p.x, p.z, 3.2], 0); }
    if (top && bs > -20) return top; // otherwise it would cover a gold gate: look for open air beside it first
    const g = L.safe(D + 60, {}); let best = null, bc = 1e9;
    for (const d of [75, 50]) { for (let r = 0; r < 34; r += 4) for (let i = 0; i < (r ? 14 : 1); i++) { const x = s.x + Math.cos(i * 0.449) * r, z = s.z + Math.sin(i * 0.449) * r, c = r + 0.35 * Math.hypot(x - g.x, z - g.z); if (c < bc && ok(x, D + d, z) && back(x, D + d, z) > 110 && this.openBelow(s, x, D + d, z, 70)) { bc = c; best = [D + d, x, z, 3.2]; } } if (best) return best; }
    return top || L.guides.find(q => q[0] > D + 16) || null;
  }
  aim(s, dt, aspect) { // one clear target at a time
    const on = s.state === 'dive'; this.guide.visible = false; if (!on) { this.gi = null; return null; }
    this.gt = (this.gt || 0) - dt; let g = this.gi; if (g && (g[0] < s.depth + 14 || this.gl !== s.level)) g = null;
    if (!g || this.gt <= 0) { this.gt = 0.1; if (!g || !this.sees(s, g[1], g[0], g[2], 0.9) || Math.hypot(g[1] - s.x, g[2] - s.z) > (g[0] - s.depth) * 0.9) g = this.pickAim(s); } this.gl = s.level; if (!g) { this.gi = null; return null; }
    if (g !== this.gi) { this.gi = g; this.gk = 0; } this.gk = Math.min(1, this.gk + dt * 8); this.guide.visible = true;
    const u = this.guide.material.uniforms; u.uAt.value.set(g[1], -g[0], g[2]); U.uAim.value.set(g[1], -g[0], g[2]); u.uG.value.set(g[3], aspect < 1 ? 0.055 : 0.088, 1 + 0.7 * (1 - this.gk), this.gk); return g;
  }
  burst(t, x, y, z, vy, n, color, size, spread, life) {
    const g = this.shard.geometry.attributes; this.col.set(color); const r = () => Math.random() * 2 - 1;
    for (let i = 0; i < n; i++) { const k = this.k = (this.k + 1) % this.N; g.iPos.setXYZ(k, x + r() * 2.4, y - Math.random() * 3 - 1, z + r() * 2.4); g.iV.setXYZ(k, r() * spread, vy * (0.72 + Math.random() * 0.36), r() * spread); g.iC.setXYZ(k, this.col.r, this.col.g, this.col.b); g.iP.setXYZW(k, t, life * (0.6 + 0.7 * Math.random()), r() * 14, size * (0.35 + Math.random())); }
    for (const q of ['iPos', 'iV', 'iC', 'iP']) g[q].needsUpdate = true;
  }
}
