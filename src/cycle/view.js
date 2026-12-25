// The camera. On the roofs it is the runner's own (src/runner/view.js). In the drop it is the freefall game's: your own eyes, straight down (FallView, the formulas of src/main.js, which
// cannot be imported because they sit inside that game's page; tests/cycle-browser.mjs compares the two). Between them it moves into your head as it tips over the edge, and back out
// behind you on the landing curve. Pure numbers, so the tests can check what is on the screen.
import { TUNE } from '../config.js';
import { View } from '../runner/view.js';
import { C, smooth } from './rules.js';
const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), BACK = 8.5, OVER = 2.05, OUT = 0.9; // OUT: seconds the camera takes to come back out behind you
const len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return a.map(q => q / l); }, blend = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k);
export class FallView { // look, up: x, y, z as in the freefall game. s: its Sim, or anything with vx, vy, vz, w, s, skimming
  constructor() { this.look = [0, -1, 0]; this.up = [0, 0.001, -1]; this.roll = 0; this.fov = TUNE.view; }
  update(dt, s, aspect, calm = false, kick = 0) {
    const v = Math.abs(s.vy), sp = Math.max(0, (v - 40) / 44), F = norm([s.vx * TUNE.look, -Math.max(34, v), s.vz * TUNE.look]);
    this.look = norm(blend(this.look, F, 1 - Math.exp(-dt * 14)));
    this.roll += (s.vx / 26 * 0.3 * TUNE.bank * (calm ? 0.25 : 1) * (1 + 0.35 * s.w) - this.roll) * (1 - Math.exp(-dt * 8.5));
    this.up = this.look[1] > -0.8 ? [Math.sin(this.roll) * 0.4, 1, -0.6] : [Math.sin(this.roll), 0.001, -Math.cos(this.roll)];
    const base = TUNE.view * (aspect < 1 ? 1.18 : aspect > 1.9 ? 0.92 : 1), want = base + (sp - 0.5) * TUNE.viewSpeed * (calm ? 0.3 : 1) - s.w * 4 + (calm ? 0 : kick);
    this.fov += (want - this.fov) * (1 - Math.exp(-dt * 5)); return this;
  }
}
export class CycleView extends View {
  reset(r) { super.reset(r); this.mode = 'run'; this.fall = null; this.rel = [0, 3, -BACK]; this.D = [0, 0, 1]; this.U = [0, 1, 0]; this.gone = 9; this.eP = [0, 0, 0]; this.eD = [0, 0, 0]; this.eU = [0, 0, 0]; }
  // x, y, f: your feet as drawn. Everything here is [x, height, f]
  update(dt, r, x, y, f, aspect = 16 / 9, calm = false, kick = 0) {
    const mode = r.state === 'drop' ? 'drop' : r.state === 'slide' ? 'slide' : 'run', ease = k => 1 - Math.exp(-dt * k), fresh = mode !== this.mode, was = { rel: this.rel, D: this.D, U: this.U }; let rel, d, u;
    if (mode === 'run') {
      super.update(dt, r, x, y, f, aspect, calm, kick); const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), c = Math.cos(this.roll), s = Math.sin(this.roll);
      rel = [this.px - x, this.py - y, this.pf - f]; d = [sy * cp, sp, cy * cp]; u = [-sy * sp * c + cy * s, cp * c, -cy * sp * c - sy * s];
    } else if (mode === 'drop') {
      const s = r.sim, eye = [0, C.mid, 0]; if (fresh) { this.start = was; this.from = Math.asin(clamp(was.D[1], -1, 1)); this.fall = new FallView(); this.fall.fov = this.fov; }
      const w = this.fall; if (r.tip < 1) { // tipping over: from behind the runner into your own eyes. What the freefall camera would see while you fall straight down
        const k = smooth(r.tip), p = this.from + (-Math.PI / 2 - this.from) * k, side = s.vx * TUNE.look * k / Math.max(34, r.v); w.update(dt, { vx: s.vx, vy: s.vy, vz: 0, w: 0 }, aspect, calm, kick);
        d = norm([this.start.D[0] * (1 - k) + side, Math.sin(p), Math.cos(p)]); rel = eye.map((q, i) => q + (this.start.rel[i] - q + (this.start.D[i] - d[i]) * BACK) * (1 - k)); /* closing in on your back, so you see yourself until you look out of your own eyes */ u = blend(this.start.U, [Math.sin(w.roll), 0, Math.cos(w.roll)], k); w.look = [d[0], d[1], -d[2]];
      } else { w.update(dt, s, aspect, calm, kick); rel = eye; d = [w.look[0], w.look[1], -w.look[2]]; u = [w.up[0], w.up[1], -w.up[2]]; }
      this.fov = clamp(w.fov, 40, 125);
    } else {
      if (fresh) { this.start = was; this.out = 0; this.pitch = Math.asin(clamp(was.D[1], -1, 1)); this.yaw = 0; this.roll = this.fall ? this.fall.roll : 0; this.hang = this.shift = 0; } this.out = Math.min(1, this.out + dt / OUT); const k = smooth(this.out);
      const sp = Math.max(0, (r.v - 40) / 44), base = 68 * (aspect < 1 ? 1.18 : aspect > 1.9 ? 0.92 : 1), q = r.down / (Math.PI / 2 - C.lean); this.fov += (clamp(base + (sp - 0.5) * 14 * (calm ? 0.3 : 1) + (calm ? 0 : kick), 45, 110) - this.fov) * ease(5);
      this.pitch += (-r.down - 9 * D * (1 - q) - this.pitch) * ease(14); this.yaw += (Math.atan2(r.vx * 0.3, Math.max(34, r.v)) - this.yaw) * ease(14); this.roll += (r.vx / 26 * 0.1 * (calm ? 0.25 : 1) - this.roll) * ease(8.5); this.x = fresh ? x : this.x + (x - this.x) * ease(16);
      const a = -this.pitch, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), c = Math.cos(this.roll), s = Math.sin(this.roll), up = [0, Math.cos(a), Math.sin(a)], ahead = [0, -Math.sin(a), Math.cos(a)], right = [cy, -ahead[1] * sy, -ahead[2] * sy]; d = [sy, ahead[1] * cy, ahead[2] * cy];
      u = blend(this.start.U, [0, 1, 2].map(i => up[i] * c + right[i] * s), k); d = norm(blend(this.start.D, d, Math.min(1, k * 2))); rel = blend(this.start.rel, [this.x - x + up[0] * OVER - d[0] * BACK, C.mid + up[1] * OVER - d[1] * BACK, up[2] * OVER - d[2] * BACK], k);
    }
    if (fresh && mode === 'run') { this.eP = was.rel.map((q, i) => q - rel[i]); this.eD = was.D.map((q, i) => q - d[i]); this.eU = was.U.map((q, i) => q - u[i]); } else if (mode !== 'run') this.eP = this.eD = this.eU = [0, 0, 0]; // back on the roof: what still differs fades out instead of jumping
    const go = Math.exp(-dt * 7), fade = e => e.map(q => q * go); this.eP = fade(this.eP); this.eD = fade(this.eD); this.eU = fade(this.eU); this.mode = mode;
    this.rel = rel.map((q, i) => q + this.eP[i]); this.D = norm(d.map((q, i) => q + this.eD[i])); { const v = u.map((q, i) => q + this.eU[i]), k = v[0] * this.D[0] + v[1] * this.D[1] + v[2] * this.D[2]; this.U = norm(v.map((q, i) => q - k * this.D[i])); }
    [this.px, this.py, this.pf] = [x + this.rel[0], y + this.rel[1], f + this.rel[2]]; [this.dx, this.dy, this.df] = this.D; this.gone = len([this.rel[0], this.rel[1] - C.mid, this.rel[2]]); return this; // gone: metres from your body, 0 when you look out of your own eyes
  }
  get steep() { return Math.asin(clamp(-this.D[1], -1, 1)) / D; } // degrees below the horizon
  sees(x, y, f, aspect) {
    const [dx, dy, df] = this.D, U = this.U, a = [x - this.px, y - this.py, f - this.pf], deep = a[0] * dx + a[1] * dy + a[2] * df; if (deep < 0.3) return false;
    const right = [df * U[1] - dy * U[2], dx * U[2] - df * U[0], dy * U[0] - dx * U[1]], t = Math.tan(this.fov * D / 2) * deep, r = a[0] * right[0] + a[1] * right[1] + a[2] * right[2], h = a[0] * U[0] + a[1] * U[1] + a[2] * U[2]; return Math.abs(h) < t * 0.98 && Math.abs(r) < t * aspect * 0.98;
  }
}
