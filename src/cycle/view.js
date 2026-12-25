// The camera. On the roofs it is the runner's own (src/runner/view.js). In the drop it looks, banks, widens and shakes by the freefall game's formulas, from behind the
// runner instead of from inside. In between it tips over the edge and comes back round the curve. Pure numbers, so the tests can check what is on the screen.
import { TUNE } from '../config.js';
import { View } from '../runner/view.js';
import { C, smooth } from './rules.js';
const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), BACK = 8.5, OVER = 2.05, norm = a => { const l = Math.hypot(...a); return a.map(q => q / l); }; // [x, y, f]
export class CycleView extends View {
  reset(r) { super.reset(r); this.mode = 'run'; this.rel = null; this.eP = [0, 0, 0]; this.eD = [0, 0, 0]; this.eU = [0, 0, 0]; }
  update(dt, r, x, y, f, aspect = 16 / 9, calm = false, kick = 0) {
    const mode = r.state === 'drop' ? 'drop' : r.state === 'slide' ? 'slide' : 'run', ease = k => 1 - Math.exp(-dt * k); let p, d, u;
    if (mode === 'run') {
      super.update(dt, r, x, y, f, aspect, calm, kick); const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), c = Math.cos(this.roll), s = Math.sin(this.roll);
      p = [this.px, this.py, this.pf]; d = [sy * cp, sp, cy * cp]; u = [-sy * sp * c + cy * s, cp * c, -cy * sp * c - sy * s];
    } else {
      const fall = mode === 'drop', v = r.v, sp = Math.max(0, (v - 40) / 44); if (fall && this.mode !== 'drop') this.from = this.pitch;
      if (fall && r.tip < 1) this.pitch = this.from + (-Math.PI / 2 - this.from) * smooth(r.tip); else { const k = fall ? 1 : r.down / (Math.PI / 2 - C.lean); this.pitch += ((fall ? -Math.PI / 2 : -r.down - 9 * D * (1 - k)) - this.pitch) * ease(14); }
      const base = (fall ? TUNE.view : 68) * (aspect < 1 ? 1.18 : aspect > 1.9 ? 0.92 : 1); this.fov += (clamp(base + (sp - 0.5) * (fall ? TUNE.viewSpeed : 14) * (calm ? 0.3 : 1) + (calm ? 0 : kick), 45, 110) - this.fov) * ease(5);
      const k = fall ? smooth(r.tip) : 0; this.yaw += (Math.atan2(r.vx * (TUNE.look * k + 0.3 * (1 - k)), Math.max(34, v)) - this.yaw) * ease(14); this.roll += ((fall ? r.vx / 26 * 0.3 * TUNE.bank : r.vx / 26 * 0.1) * (calm ? 0.25 : 1) - this.roll) * ease(8.5);
      this.hang += (0 - this.hang) * ease(6); this.shift += (0 - this.shift) * ease(5); this.x += (x - this.x) * ease(16); { const lag = 1.6 * Math.min(1, aspect); this.x = clamp(this.x, x - lag, x + lag); } // a kick must not leave you at the edge of a narrow screen
      const a = -this.pitch, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), c = Math.cos(this.roll), s = Math.sin(this.roll), up = [0, Math.cos(a), Math.sin(a)], ahead = [0, -Math.sin(a), Math.cos(a)]; d = [sy, ahead[1] * cy, ahead[2] * cy]; const right = [cy, -ahead[1] * sy, -ahead[2] * sy];
      u = [0, 1, 2].map(i => up[i] * c + right[i] * s); p = [this.x + up[0] * OVER - d[0] * BACK, y + C.mid + up[1] * OVER - d[1] * BACK, f + up[2] * OVER - d[2] * BACK];
    }
    const at = [x, y, f], rel = p.map((q, i) => q - at[i]); if (mode !== this.mode && this.rel) { this.eP = this.rel.map((q, i) => q - rel[i]); this.eD = this.D.map((q, i) => q - d[i]); this.eU = this.U.map((q, i) => q - u[i]); } this.mode = mode; // whatever differs where two cameras meet fades out instead of jumping
    const go = Math.exp(-dt * 7); for (const e of [this.eP, this.eD, this.eU]) for (let i = 0; i < 3; i++) e[i] *= go;
    this.rel = rel.map((q, i) => q + this.eP[i]); this.D = norm(d.map((q, i) => q + this.eD[i])); this.U = norm(u.map((q, i) => q + this.eU[i])); [this.px, this.py, this.pf] = this.rel.map((q, i) => q + at[i]); [this.dx, this.dy, this.df] = this.D; return this;
  }
  get steep() { return Math.asin(clamp(-this.D[1], -1, 1)) / D; } // degrees below the horizon
  sees(x, y, f, aspect) {
    const [dx, dy, df] = this.D, k = this.U[0] * dx + this.U[1] * dy + this.U[2] * df, U = norm([this.U[0] - k * dx, this.U[1] - k * dy, this.U[2] - k * df]), a = [x - this.px, y - this.py, f - this.pf], deep = a[0] * dx + a[1] * dy + a[2] * df; if (deep < 0.3) return false;
    const right = [dy * -U[2] + df * U[1], df * -U[0] + dx * U[2], dx * -U[1] + dy * U[0]], t = Math.tan(this.fov * D / 2) * deep, r = a[0] * right[0] + a[1] * right[1] + a[2] * right[2], h = a[0] * U[0] + a[1] * U[1] + a[2] * U[2]; return Math.abs(h) < t * 0.98 && Math.abs(r) < t * aspect * 0.98;
  }
}
