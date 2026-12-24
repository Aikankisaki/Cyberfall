// Wind streaks, flying shards and the wings you see at the edge of your view.
import * as THREE from 'three';
import { M } from './shaders.js';
export class Fx {
  constructor(scene) {
    const quad = new THREE.PlaneGeometry(2, 2), inst = (geo, n, at) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); g.instanceCount = n; for (const [k, s, f] of at) { const a = new Float32Array(n * s); for (let i = 0; i < a.length; i++) a[i] = f ? f(i) : 0; g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s)); } return g; };
    const mesh = (g, m, o) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; };
    this.streak = mesh(inst(quad, 420, [['iPos', 3, Math.random], ['iS', 1, Math.random]]), M.streak(), 5); this.N = 160; this.k = 0;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -0.6, 0, 1, -0.4, 0, 0.1, 1, 0], 3));
    this.shard = mesh(inst(tri, this.N, [['iPos', 3], ['iV', 3], ['iC', 3], ['iP', 4, i => i % 4 === 0 ? -99 : 1]]), M.shard(), 5);
    const p = [], w = [], P = (s, u, v) => { const x = s * (0.42 + u * 1.75), y = -0.62 + 0.42 * Math.sin(u * 2.1) + (v - 0.5) * (0.5 - 0.28 * u) - 0.1 * v * Math.sin(u * 15.7) ** 2, z = -1.05 - u * 0.25; p.push(x, y, z); w.push(u, v); };
    for (const s of [-1, 1]) for (let i = 0; i < 20; i++) { const a = i / 20, b = (i + 1) / 20; P(s, a, 0); P(s, b, 0); P(s, b, 1); P(s, a, 0); P(s, b, 1); P(s, a, 1); }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); wg.setAttribute('aW', new THREE.Float32BufferAttribute(w, 2)); this.wing = mesh(wg, M.wing(), 9); this.col = new THREE.Color();
  }
  burst(t, x, y, z, vy, n, color, size, spread, life) {
    const g = this.shard.geometry.attributes; this.col.set(color); const r = () => Math.random() * 2 - 1;
    for (let i = 0; i < n; i++) { const k = this.k = (this.k + 1) % this.N; g.iPos.setXYZ(k, x + r() * 2.4, y - Math.random() * 3 - 1, z + r() * 2.4); g.iV.setXYZ(k, r() * spread, vy * (0.72 + Math.random() * 0.36), r() * spread); g.iC.setXYZ(k, this.col.r, this.col.g, this.col.b); g.iP.setXYZW(k, t, life * (0.6 + 0.7 * Math.random()), r() * 14, size * (0.35 + Math.random())); }
    for (const q of ['iPos', 'iV', 'iC', 'iP']) g[q].needsUpdate = true;
  }
}
