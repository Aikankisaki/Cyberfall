// Draws a level. Repeated parts are instanced: one draw call for thousands of copies, split into depth bands.
import * as THREE from 'three';
import { U, M } from './shaders.js';
import { frontTexture, signAtlas, noiseTexture, wideUV, tallUV, iconUV, ROOF_UV } from './textures.js';
const BAND = 650, VIEW = 1250, C = new THREE.Color(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const rgb = h => { C.set(h); return [C.r, C.g, C.b]; };

function frustums(parts) { // small vehicles and drones from tapered boxes: [x,y,z,hx,hy,hz,topScaleX,topScaleZ,kind]
  const p = [], n = [], k = [], F = [[0, 1, 3, 2], [5, 4, 6, 7], [4, 0, 2, 6], [1, 5, 7, 3], [2, 3, 7, 6], [4, 5, 1, 0]];
  for (const [x, y, z, a, b, c, sx, sz, kind] of parts) {
    const v = []; for (let i = 0; i < 8; i++) { const t = i & 2 ? 1 : 0; v.push([x + (i & 1 ? a : -a) * (t ? sx : 1), y + (t ? b : -b), z + (i & 4 ? -c : c) * (t ? sz : 1)]); }
    for (const f of F) { const A = v[f[0]], B = v[f[1]], D = v[f[2]], G = v[f[3]], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]]; const N = new THREE.Vector3(...u).cross(new THREE.Vector3(...w)).normalize(); for (const q of [A, B, D, A, D, G]) { p.push(...q); n.push(N.x, N.y, N.z); k.push(kind); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1)); return g;
}
const rim = (hx, hz, y, t = 0.13) => [[0, y, hz, hx, 0.12, t, 1, 1, 3], [0, y, -hz, hx, 0.12, t, 1, 1, 3], [hx, y, 0, t, 0.12, hz, 1, 1, 3], [-hx, y, 0, t, 0.12, hz, 1, 1, 3]];
const CAR = () => frustums([[0, -0.15, 0, 2.7, 0.5, 1.15, 0.94, 0.9, 0], [-0.3, 0.6, 0, 1.45, 0.36, 0.85, 0.72, 0.8, 1], [-1.7, 0.55, 0, 0.75, 0.12, 1.3, 0.8, 1, 0], [2.72, 0, 0.72, 0.12, 0.15, 0.27, 1, 1, 2], [2.72, 0, -0.72, 0.12, 0.15, 0.27, 1, 1, 2], [0, -0.7, 0, 2.1, 0.08, 0.8, 1, 1, 4], [1.5, -0.4, 1.3, 0.6, 0.22, 0.25, 1, 1, 1], [1.5, -0.4, -1.3, 0.6, 0.22, 0.25, 1, 1, 1], ...rim(2.8, 1.25, 0.36)]);
const BARGE = () => frustums([[-0.6, 0, 0, 5.2, 1.1, 1.5, 0.98, 0.94, 0], [5, 0.1, 0, 0.9, 0.9, 1.3, 0.7, 0.8, 1], [-3.6, 1.35, 0, 1.4, 0.3, 1.2, 0.9, 0.9, 0], [0, 1.3, 0, 1.4, 0.25, 1.2, 0.9, 0.9, 1], [5.9, -0.5, 0.8, 0.1, 0.2, 0.3, 1, 1, 2], [5.9, -0.5, -0.8, 0.1, 0.2, 0.3, 1, 1, 2], [-0.6, -1.25, 0, 4.6, 0.1, 1.1, 1, 1, 4], ...rim(5.85, 1.6, 1.12, 0.17)]);
const DRONE = () => frustums([[0, 0, 0, 0.55, 0.32, 0.55, 0.7, 0.7, 0], [0, 0.36, 0, 0.26, 0.1, 0.26, 1, 1, 3], [0, 0, 0, 1.35, 0.08, 0.1, 1, 1, 1], [0, 0, 0, 0.1, 0.08, 1.35, 1, 1, 1], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([a, b]) => [[a * 1.05, 0.12, b * 1.05, 0.5, 0.05, 0.5, 0.9, 0.9, 1], [a * 1.05, 0.2, b * 1.05, 0.34, 0.04, 0.34, 1, 1, 3]])]);

export class City {
  constructor(L) {
    this.L = L; this.group = new THREE.Group(); this.bands = []; const v = L.v, g = this.group; this.trash = [];
    if (!U.uFac.value) { U.uFac.value = frontTexture(); U.uAtlas.value = signAtlas(); U.uNoise.value = noiseTexture(); }
    const box = new THREE.BoxGeometry(2, 2, 2), quad = new THREE.PlaneGeometry(2, 2), tube = new THREE.CylinderGeometry(1, 1, 2, 12, 1, true).rotateZ(Math.PI / 2);
    const add = (geo, mat, list, attrs, ext, banded = true, order = 0) => { // ext(item) = half height
      const groups = new Map(); for (const i of list) { const k = banded ? Math.floor(-i.y / BAND) : 0; (groups.get(k) || groups.set(k, []).get(k)).push(i); }
      const made = [];
      for (const items of groups.values()) {
        const ig = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) ig.setAttribute(k, geo.attributes[k]); if (geo.index) ig.setIndex(geo.index); ig.instanceCount = items.length;
        for (const [name, size, fn] of attrs) { const a = new Float32Array(items.length * size); items.forEach((it, i) => { const r = fn(it); for (let j = 0; j < size; j++) a[i * size + j] = size === 1 ? r : r[j]; }); ig.setAttribute(name, new THREE.InstancedBufferAttribute(a, size)); }
        const m = new THREE.Mesh(ig, mat); m.frustumCulled = false; m.renderOrder = order; let hi = -1e9, lo = 1e9; for (const it of items) { const e = ext ? ext(it) : 4; hi = Math.max(hi, it.y + e); lo = Math.min(lo, it.y - e); it.at = [ig, items.indexOf(it)]; }
        if (banded) this.bands.push([m, hi, lo]); g.add(m); made.push(m); this.trash.push(ig);
      }
      return made;
    };
    const pos = ['iPos', 3, i => [i.x, i.y, i.z]], colr = ['iC', 3, i => rgb(i.col)], half = ['iH', 3, i => [i.hx, i.hy, i.hz]];
    const quat = ['iQ', 4, i => { Q.setFromEuler(E.set(i.pitch || 0, i.yaw || 0, i.roll || 0, 'YXZ')); return [Q.x, Q.y, Q.z, Q.w]; }];
    const mats = this.mats = {}; const mk = (k, ...a) => (mats[k] = M[k](...a));
    add(box, mk('bldg'), v.bldg, [pos, half, colr, ['iP', 4, i => [i.layer, i.lit, i.edge, i.seed]]], i => i.hy);
    mats.bround = M.bldg(true); const ba = [pos, half, colr, ['iP', 4, i => [i.layer, i.lit, i.edge, i.seed]]]; for (const [k, geo] of [['round', new THREE.CylinderGeometry(1, 1, 2, 24)], ['spire', new THREE.CylinderGeometry(0.03, 1, 2, 10)]]) if (v[k].length) add(geo, mats.bround, v[k], ba, i => i.hy); if (v.taper.length) add(new THREE.CylinderGeometry(0.72 * Math.SQRT1_2, Math.SQRT1_2 * 1.02, 2, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), mats.bldg, v.taper, ba, i => i.hy);
    add(box, mk('solid', false), v.solid, [pos, half, colr, quat, ['iP', 4, i => [i.emi, i.haz, (i.x * 0.13 + 99) % 1, i.keep]]], i => i.hy + i.hx * 0.01);
    if (v.leaf.length) add(new THREE.IcosahedronGeometry(1, 0), mats.solid, v.leaf, [pos, half, colr, quat, ['iP', 4, () => [0, 0, 0.3, 0]]], i => i.hy);
    mats.tube = M.solid(true);
    if (v.cyl.length) add(tube, mats.tube, v.cyl, [pos, ['iH', 3, i => [i.hl, i.r, i.r]], colr, ['iQ', 4, i => { const s = Math.SQRT1_2; return i.dir === 'x' ? [0, 0, 0, 1] : i.dir === 'z' ? [0, s, 0, s] : [0, 0, s, s]; }], ['iP', 4, i => [0, i.haz, 0.4, 0]]], i => i.dir === 'y' ? i.hl : i.r);
    const DIR = { N: [1, 0, 0], S: [-1, 0, 0], W: [0, 0, -1], E: [0, 0, 1], U: [1, 0, 0] };
    if (v.sign.length) add(quad, mk('sign'), v.sign, [pos, ['iR', 3, i => DIR[i.side].map(q => q * i.w / 2)], ['iUp', 3, i => i.side === 'U' ? [0, 0, -i.h / 2] : [0, i.h / 2, 0]], colr, ['iUV', 4, i => i.kind === 'v' ? tallUV(i.art) : i.kind === 'roof' ? ROOF_UV[i.art] : i.kind === 'icon' ? iconUV(i.art) : wideUV(i.art)], ['iP', 4, i => [(i.x * 0.37 + i.y * 0.11 + 999) % 1, i.a, i.kind === 'roof' ? 1 : 0, 0]]], i => i.h / 2);
    const veh = ['iM', 4, i => [i.ph, i.sp, i.span, 0]]; mk('mover');
    for (const t of [0, 1]) { const l = v.veh.filter(q => q.type === t); if (l.length) add(t ? BARGE() : CAR(), mats.mover, l, [pos, colr, veh, ['iP', 4, i => [i.X ? 1 : 0, 1, i.haz, 1]]]); }
    if (v.drone.length) add(DRONE(), mats.mover, v.drone, [pos, ['iC', 3, () => rgb(0x9aa6ba)], veh, ['iP', 4, i => [i.mx, 0, 1, 0]]], null, false);
    if (v.fan.length) { const bl = []; for (const f of v.fan) for (let i = 0; i < f.n; i++) bl.push({ ...f, a: i * Math.PI * 2 / f.n }); add(box, mk('blade'), bl, [pos, ['iP', 4, i => [i.a, i.sp, i.r, i.bw * 0.8]]], null, false); add(new THREE.CylinderGeometry(1, 1, 2, 18).rotateZ(Math.PI / 2), mats.tube, v.fan, [pos, ['iH', 3, i => [1.1, i.r * 0.2, i.r * 0.2]], ['iC', 3, () => rgb(0x3a2420)], ['iQ', 4, () => [0, 0, Math.SQRT1_2, Math.SQRT1_2]], ['iP', 4, () => [0, 1, 0.4, 0]]], null, false); }
    if (v.lamp.length) add(quad, mk('lamp'), v.lamp, [pos, colr, ['iP', 4, i => [i.s, i.a, 0, 0]]], i => i.s, true, 3);
    if (v.puff.length) this.puffs = add(quad, mk('puff'), v.puff, [pos, colr, ['iP', 4, i => [i.s, i.a, i.rise, i.ph]]], i => i.s + i.rise, true, 4);
    if (v.glass.length) this.glass = add(quad, mk('glass'), v.glass, [pos, ['iH', 3, i => [i.hx, 0, i.hz]], ['iP', 4, () => [1, 0, 0, 0]]], null, false, 2);
    if (v.haze.length) add(quad, mk('haze'), v.haze, [pos, ['iH', 3, i => [i.hx, i.round, i.hz]]], null, false, 1);
    if (v.holo.length) add(quad, mk('holo'), v.holo, [pos, colr, ['iUV', 4, i => iconUV(i.art)], ['iP', 4, i => [(i.x * 0.31 + 99) % 1, i.s, 1, 0]]], null, false, 2);
    add(new THREE.TorusGeometry(4.2, 0.13, 5, 36).rotateX(Math.PI / 2), mk('ring'), v.ring, [pos, ['iP', 4, () => [0, 1, 1, 0]]], null, false, 2);
    add(new THREE.OctahedronGeometry(0.34), mats.ring, v.dot, [pos, ['iP', 4, () => [0, 1, 1, 1]]], null, true, 2);
    this.byId = new Map(); for (const k of ['glass', 'holo', 'ring']) for (const i of v[k]) this.byId.set(i.id, [k, i]);
    this.sky = new THREE.Mesh(quad, M.sky(L.style.sky.kind)); this.sky.frustumCulled = false; this.sky.renderOrder = 1; g.add(this.sky); const S = this.sky.material.uniforms; S.uDeck.value = -L.depth - L.style.sky.deck; ['uC1', 'uC2', 'uC3'].forEach((k, i) => S[k].value.set(L.style.sky.c[i])); mats.sky = this.sky.material;
    U.uFloor.value = L.style.sky.clip ? -L.depth - L.style.sky.deck : -1e9;
    this.mood(0);
  }
  mood(k) { // the colors of the air change as you fall
    const m = this.L.style.mood; let i = 0; while (i < m.length - 2 && k > m[i + 1][0]) i++;
    const a = m[i][1], b = m[i + 1][1], t = Math.max(0, Math.min(1, (k - m[i][0]) / (m[i + 1][0] - m[i][0]))), c = (u, n) => U[u].value.set(a[n]).lerp(C.set(b[n]), t), f = n => a[n] + (b[n] - a[n]) * t;
    c('uFogA', 'far'); c('uFogB', 'deep'); c('uSunC', 'sun'); U.uSunC.value.multiplyScalar(f('sunI')); c('uAmb', 'amb'); U.uAmb.value.multiplyScalar(f('ambI')); c('uN1', 'n1'); c('uN2', 'n2'); U.uBn.value = f('neon'); U.uFogD.value = f('fog'); U.uWin.value = f('win'); U.uCool.value.set(this.L.style.win[0]); U.uWarm.value.set(this.L.style.win[1]); this.exposure = f('ex');
  }
  setOn(id, a) { const e = this.byId.get(id); if (!e) return; const [k, i] = e, [g, n] = i.at, at = g.attributes.iP; at.setComponent(n, k === 'glass' ? 0 : k === 'holo' ? 2 : 1, a); at.needsUpdate = true; }
  update(sim, t, camY, dt) {
    U.uT.value = t; this.mood(sim.depth / this.L.depth);
    for (const [m, hi, lo] of this.bands) m.visible = lo < camY + 40 && hi > camY - VIEW;
    if (this.fade) for (const [id, a] of this.fade) { const n = a - dt * 3; this.setOn(id, Math.max(0, n)); if (n <= 0) this.fade.delete(id); else this.fade.set(id, n); }
  }
  off(id, soft) { if (soft) (this.fade || (this.fade = new Map())).set(id, 1); else this.setOn(id, 0); }
  reset() { this.fade = null; for (const id of this.byId.keys()) this.setOn(id, 1); }
  dispose() { this.trash.forEach(g => g.dispose()); Object.values(this.mats).forEach(m => m.dispose()); }
}
