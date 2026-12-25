// One camera from start to finish: behind the same runner, on the roofs exactly the rooftop runner's (src/runner/view.js). In the flight it moves up and back, tilts with the angle you fly at, and
// stands so that the runner is always below the spot you are flying to. Nothing here ever jumps: every value moves towards where it should be. Pure numbers, so the tests can check what is on the screen.
import { TUNE } from '../config.js';
import { View, MAX_ROLL } from '../runner/view.js';
import { C, RAD } from './rules.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const FLY = { back: 1.25, under: 14 * RAD, fov: 78, look: 0.35, roll: 15 * RAD, steep: 12 }; // times the camera distance; how far below the way ahead the runner sits; angle of view; how far the camera turns with a sidestep; lean; how much wider the view gets at the steepest
export const tilt = a => { const d = a / RAD; return -(d < 35 ? 9 + d * 0.36 : d < 50 ? 21.6 + (d - 35) * 0.8 : 33.6 + (d - 50) * 0.58) * RAD; }; // where the camera looks at this flight angle: 34 degrees down at 50, 39 at 60, 48 at 75, so the sky stays in the picture
export class LeapView extends View {
  reset(r) { super.reset(r); this.fly = 0; this.steep = 0; this.dip = 0; this.dipT = 9; this.gx = r ? r.x : 0; }
  hit(k) { if (k <= 0) return; this.dip = 1.15 * k; this.dipT = 0; } // a landing pushes the camera down
  update(dt, r, x, y, f, aspect = 16 / 9, calm = false, kick = 0, dist = 8.5) {
    const ease = k => 1 - Math.exp(-dt * k), on = r.state === 'fly';
    if (!on) { super.update(dt, r, x, y, f, aspect, calm, kick); this.steep += (0 - this.steep) * ease(6); }
    else {
      const sp = Math.max(0, (r.v - 40) / 44), base = FLY.fov * (aspect < 1 ? 1.12 : aspect > 1.9 ? 0.95 : 1), roll = clamp(r.vx / 26 * 0.3 * TUNE.bank, -FLY.roll, FLY.roll) * (calm ? 0.25 : 1); this.steep += (r.dir - this.steep) * ease(11);
      this.fov += (clamp(base + FLY.steep * clamp((this.steep / RAD - 50) / 15, 0, 1.3) + (sp - 0.5) * TUNE.viewSpeed * 0.7 * (calm ? 0.3 : 1) + (calm ? 0 : kick), 45, 110) - this.fov) * ease(5);
      this.pitch += (tilt(this.steep) - this.pitch) * ease(11); this.yaw += (Math.atan2(r.vx * FLY.look, r.v * Math.cos(r.dir) + 20) - this.yaw) * ease(9); this.roll += (roll - this.roll) * ease(8.5); this.hang += (0 - this.hang) * ease(6); this.shift += (0 - this.shift) * ease(5); this.x += (x - this.x) * ease(15);
    }
    this.fly += ((on ? 1 : 0) - this.fly) * ease(on ? 3.5 : 5); const k = this.fly, cp = Math.cos(this.pitch), dy = Math.sin(this.pitch), dx = Math.sin(this.yaw) * cp, df = Math.cos(this.yaw) * cp, sy = Math.sin(this.yaw);
    // on the roofs: the runner's place for it. In the flight: straight behind the way you fly, raised by FLY.under
    const back = dist * FLY.back, a = this.steep + FLY.under, run = [-dx * dist, 3 - dy * dist - this.hang, -df * dist], air = [-sy * back * 0.6, C.mid + Math.sin(a) * back, -Math.cos(a) * back];
    this.dipT += dt; const dip = this.dip * (this.dipT / 0.09) * Math.exp(1 - this.dipT / 0.09) * (calm ? 0.3 : 1); const at = run.map((q, i) => q + (air[i] - q) * k);
    this.px = this.x + at[0]; this.py = y + at[1] - dip; this.pf = f + at[2]; this.dx = dx; this.dy = dy; this.df = df; this.dipNow = dip;
    if (r.level.fly && this.pf > r.level.fly.wall0) this.px = clamp(this.px, -r.level.fly.W + 0.7, r.level.fly.W - 0.7); // never inside a building
    return this;
  }
  // where a point is in the picture: [right, up], -1 to 1 at the edges, or null behind the camera
  at(x, y, f, aspect) {
    const ax = x - this.px, ay = y - this.py, af = f - this.pf, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), r = ax * cy - af * sy, h = ax * sy + af * cy, u = ay * cp - h * sp, d = h * cp + ay * sp; if (d < 0.3) return null;
    const c = Math.cos(this.roll), s = Math.sin(this.roll), t = Math.tan(this.fov * RAD / 2) * d; return [(r * c - u * s) / t / aspect, (r * s + u * c) / t];
  }
}
export { MAX_ROLL };
