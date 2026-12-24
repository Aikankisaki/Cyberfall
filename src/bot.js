// Autopilots. They play through the same input as a person: steer x/z in -1..1 plus the wings button.
import { dist } from './sim.js';
import { PR } from './config.js';
import { rng } from './builder.js';
const O = {}, P = {};
export const KINDS = {
  // delay: reaction time. wander: how far off the intended line they drift (m). jitter: shaky hands.
  none: null,
  cautious: { line: 'safe', delay: 0.16, wander: 1.4, jitter: 0.08, room: 5, skim: 0, wingsAt: 9, prize: 0 },
  risky: { line: 'risk', delay: 0.07, wander: 0.35, jitter: 0.03, room: 0.5, skim: 1, wingsAt: 1e9, prize: 1 },
};
const DIRS = []; for (let i = 0; i < 8; i++) for (const m of [1, 0.45]) DIRS.push([Math.cos(i * Math.PI / 4) * m, Math.sin(i * Math.PI / 4) * m]); DIRS.push([0, 0]);

export class Bot {
  constructor(sim, kind, seed = 1) { this.sim = sim; this.k = KINDS[kind]; this.rand = rng(seed * 7919 + 13); this.next = 0; this.q = []; this.out = { x: 0, z: 0, wings: false }; this.wx = this.wz = 0; }
  input() {
    const s = this.sim, k = this.k;
    if (!k) return this.out;
    if (s.time >= this.next) { this.next = s.time + 0.05; this.q.push([s.time + k.delay, this.think()]); }
    while (this.q.length && this.q[0][0] <= s.time) this.out = this.q.shift()[1];
    return this.out;
  }
  toward(x, z, d, vy, tx, tz) { // steer toward the line a little ahead
    const L = this.sim.level, look = vy * 0.45; L[this.k.line](d + look, P);
    return [(P.x + tx - x) / 0.45 / 26, (P.z + tz - z) / 0.45 / 26];
  }
  think() {
    const s = this.sim, k = this.k, L = s.level, T = s.tune, g = () => this.rand() + this.rand() - 1;
    this.wx += (-this.wx * 0.06 + g() * 0.33 * k.wander); this.wz += (-this.wz * 0.06 + g() * 0.33 * k.wander);
    if (s.state !== 'dive') return { x: 0, z: 0, wings: false };
    const d0 = s.depth, end = L.depth - d0, land = end < 95, room = k.room > 1 && L.runs.some(r => d0 > r.d0 - 40 && d0 < r.d1) ? 1.3 : k.room; // the marked wall runs are flown close
    let best = null, bc = 1e9;
    L[k.line](d0, P); const off = Math.hypot(P.x - s.x, P.z - s.z);
    const wingOpts = land ? [1] : off > k.wingsAt ? [0, 1] : [0, 1];
    for (const w of wingOpts) for (let i = -1; i < DIRS.length; i++) {
      let c = w && !land ? (k.skim ? 60 : 8) : 0;
      if (i >= 0) c += 1.5;
      let x = s.x, y = s.y, z = s.z, vx = s.vx, vz = s.vz, vy = s.vy, t = s.t, wa = s.w, first;
      const h = 1 / 40, N = k.skim ? 52 : 60;
      for (let n = 0; n < N; n++) {
        let ix, iz;
        if (i >= 0 && n < 13) [ix, iz] = DIRS[i]; else [ix, iz] = this.toward(x, z, -y, -vy, this.wx, this.wz);
        const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
        if (n === 0) first = [ix, iz];
        const ww = w && (land || n < 20) ? 1 : 0; wa = Math.max(0, Math.min(1, wa + (ww ? 1 : -1) * h / 0.15));
        const ms = T.steer + (T.wingSteer - T.steer) * wa, a = 1 - Math.exp(-h / (T.weight + (T.wingWeight - T.weight) * wa));
        vx += (ix * ms - vx) * a; vz += (iz * ms - vz) * a;
        const top = T.dive * (1 + T.boost * s.s) * s.pace, tv = top + (T.wing - top) * wa; vy += (-tv - vy) * (1 - Math.exp(-h / (wa > 0.5 ? 0.3 : 0.7)));
        x += vx * h; y += vy * h; z += vz * h; t += h;
        if (-y > L.depth - 1) { const r = Math.hypot(x - L.pad.x, z - L.pad.z); if (r > L.pad.r - 1) c += 4000; c += r * 8; if (-vy > 42) c += 2000; break; }
        let near = 99, hit = false;
        for (const q of s.bucket(y)) {
          if (q.sensor || s.done[q.id] === 2) continue;
          const e = dist(q, x, y, z, t, O);
          if (q.smash) { if (k.prize && e < PR) c -= 14; continue; }
          if (q.mv && e < PR + 0.7) { hit = true; break; } // cannot see exact traffic timing
          if (e < PR + 0.12) { hit = true; break; }
          if (e < near) near = e;
        }
        if (hit) { c += 6000 - n * 60; break; }
        if (near < room + PR) c += (room + PR - near) * (k.skim ? 6 : 3.5) * (1 - n / N * 0.6);
        if (k.skim && near < PR + 3.4) c -= 1.1 * (1 - (near - PR) / 3.4);
        L[k.line](-y, P); const e = Math.hypot(P.x + this.wx - x, P.z + this.wz - z); c += e * 0.22;
      }
      if (c < bc) { bc = c; best = { x: first[0], z: first[1], wings: !!w }; }
    }
    best.x += g() * k.jitter; best.z += g() * k.jitter; if (land) best.wings = true;
    return best;
  }
}
