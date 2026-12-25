// Where the camera is and where it looks. Pure numbers, so the tests can check what is really on the screen.
import { TUNE } from '../config.js';
const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const MAX_ROLL = 10 * D;
export class View {
  constructor() { this.reset(); }
  reset(r) { this.pitch = -9 * D; this.yaw = this.roll = this.hang = this.shift = 0; this.fov = 72; this.x = r ? r.x : 0; }
  // x, y, f: the runner as drawn. r: the run, for its speed and state
  update(dt, r, x, y, f, aspect = 16 / 9, calm = false, kick = 0) {
    const ease = k => 1 - Math.exp(-dt * k), drop = !!r.drop && r.state === 'air', wall = r.state === 'wall' && r.wall, v = Math.hypot(r.v, r.vy), sp = Math.max(0, (v - 40) / 44);
    const base = (drop ? TUNE.view : 68) * (aspect < 1 ? 1.18 : aspect > 1.9 ? 0.92 : 1), wide = base + (sp - 0.5) * (drop ? TUNE.viewSpeed : 14) * (calm ? 0.3 : 1) + (calm ? 0 : kick);
    this.fov += (clamp(wide, 45, 110) - this.fov) * ease(5);
    const roof = r.state === 'run' ? r.roofAt(r.f) : null, down = roof ? Math.asin(roof.sin) : 0, keep = (this.fov / 2 - 3.5) * D; // the horizon always stays on the screen
    const fall = drop ? clamp(Math.atan2(-r.vy, r.v) * 0.85, 9 * D, 34 * D) : wall ? 8 * D : 9 * D + down * 0.45;
    this.pitch += (-Math.min(fall, keep) - this.pitch) * ease(drop ? 5 : 6); this.pitch = Math.max(this.pitch, -keep);
    this.yaw += ((drop ? Math.atan2(r.vx * TUNE.look, r.v) : Math.atan2(r.vx * 0.3, r.v)) - this.yaw) * ease(drop ? 14 : 8);
    const lean = drop ? r.vx / 26 * 0.3 * TUNE.bank : wall ? -wall.side * 8 * D : r.vx / 26 * 0.1; this.roll += (clamp(lean, -MAX_ROLL, MAX_ROLL) * (calm ? 0.25 : 1) - this.roll) * ease(8.5); this.roll = clamp(this.roll, -MAX_ROLL, MAX_ROLL);
    this.hang += ((drop || r.state === 'run' ? 0 : clamp(r.vy * 0.09, -1.6, 1.3)) - this.hang) * ease(6); // the camera trails a jump a little, so you see it
    this.shift += ((wall ? -wall.side * 2.6 : 0) - this.shift) * ease(5); this.x += (x + this.shift - this.x) * ease(drop ? 16 : 11);
    const back = 8.5, cp = Math.cos(this.pitch), dy = Math.sin(this.pitch), dx = Math.sin(this.yaw) * cp, df = Math.cos(this.yaw) * cp;
    this.px = this.x - dx * back; this.py = y + 1.5 - dy * back + 1.5 - this.hang; this.pf = f - df * back; this.dx = dx; this.dy = dy; this.df = df; return this;
  }
  // is this point inside the picture?
  sees(x, y, f, aspect) {
    const ax = x - this.px, ay = y - this.py, af = f - this.pf, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    let r = ax * cy - af * sy; const h = ax * sy + af * cy; let u = ay * cp - h * sp; const d = h * cp + ay * sp; if (d < 0.3) return false;
    const c = Math.cos(this.roll), s = Math.sin(this.roll), r2 = r * c - u * s, u2 = r * s + u * c, t = Math.tan(this.fov * D / 2) * d; return Math.abs(u2) < t * 0.98 && Math.abs(r2) < t * aspect * 0.98;
  }
}
