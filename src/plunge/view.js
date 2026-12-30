// The camera: one formula from start to finish, always behind the same runner. It follows the angle of the path, sits closer the steeper that is, and opens up with speed. There are no separate
// cameras to change between: running is this at 0 degrees, gliding at 40, plunging at 90. Pure numbers, so the tests can check what is on the screen.
import { TUNE } from '../config.js';
import { C, RAD } from './rules.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, norm = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); }, soft = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const GLIDE = C.wings / RAD, O = {};
export const looks = d => (d < GLIDE ? 9 + 27 * d / GLIDE : 36 + 54 * (d - GLIDE) / (90 - GLIDE)) * RAD; // where it looks (degrees below the horizon) for this path angle
const TIP = [2, 62], SOON = [0.65, 0.2], OVER = [5, 3.1]; // before the edge of a roof with a shaft below it, it tips down until the horizon is this many degrees below the top of the picture (and on to 62 degrees in the first 50 m behind the edge), from and until this many seconds before you are there, and comes closer and higher (back, up), to see over the edge: at the leap you look down the shaft, and still see the city above it
const ROOM = [6.5, 0.64, 0.32], OPEN = [0.042, 0.13]; // along a side wall it keeps this many metres off the wall, on the open side, so that the wall does not fill the picture and the runner does not stand in front of the next roof; but never so far that the runner is further out than this share of the way to the edge of the picture (on a phone that is less; the third number is for falls and glides, where it is much closer to the runner). For every metre it moves over it also turns that much toward the open side and climbs that much
export const TOWN = [0.07, 0.2]; // in a glide it turns this much toward the side that is open to the city (wide picture, upright phone)
const HIGH = [3, 2.7]; // how many metres it sits above the runner in a glide and in a dive. Higher puts the runner lower in the picture (its size: see BOW): below 2.7 and 2.5 the runner stands in front of the next gap (`clear`)
const BOW = [0.27, 0.36]; // the runner is drawn turned by this angle (radians, glide and dive) toward its head: from this high you would see more of the length of its body, and it would look a quarter taller
export class PlungeView { // everything is [x, height, f]
  constructor(r) { this.reset(r); }
  reset(r) { this.a = looks(r ? r.dir / RAD : 90); this.roll = this.over = this.away = this.town = this.bow = 0; this.fov = 74; this.x = r ? r.x : 0; this.lx = this.ln = 0; this.dip = 0; this.dipT = 9; this.slope = r && r.state === 'run' ? r.dir / RAD : 0; this.px = this.py = this.pf = 0; }
  hit(k) { this.dip = k; this.dipT = 0; } // a landing pushes the camera down a little
  update(dt, r, x, y, f, aspect = 16 / 9, calm = false, kick = 0) { // x, y, f: the middle of the runner as drawn
    const ease = k => 1 - Math.exp(-dt * k), v = r.v, run = r.state === 'run', fast = clamp((v - 42) / 56, 0, 1.5);
    this.slope += ((run ? r.dir / RAD : 0) - this.slope) * ease(7); const E = r.level.decks.find(d => d.dive && f > d.bf - v * SOON[0] && f < d.bf + 90 && y > d.by - 90), lean = E ? soft((SOON[0] - (E.bf - f) / v) / (SOON[0] - SOON[1])) : 0, tip = E ? lean * mix(this.fov / 2 - TIP[0], TIP[1], soft((f - E.bf) / 50)) * RAD : 0; this.over += ((E && f < E.bf + 8 ? lean : 0) - this.over) * ease(E && f < E.bf + 8 ? 14 : 4); this.a += (Math.max(tip, run ? looks(0) + r.dir * 0.9 : looks(Math.max(-16, r.dir / RAD))) - this.a) * ease(run && !tip ? 7 : 11); // down a slope it looks down with it, so the horizon rises and you see how steep it is
    this.lx += (r.sx * (run ? 0.3 : TUNE.look) / Math.max(34, v) - this.lx) * ease(12); this.ln += (r.sn * TUNE.look * 0.8 / Math.max(34, v) - this.ln) * ease(12);
    this.roll += (r.sx / 26 * (run ? 0.1 : 0.28) * TUNE.bank * (calm ? 0.25 : 1) + (r.wr && !calm ? r.wr.side * -0.12 : 0) - this.roll) * ease(8.5);
    this.fov += (clamp((70 + 28 * fast * (calm ? 0.4 : 1)) * (aspect < 1 ? 1.12 : aspect > 1.9 ? 0.93 : 1) + (calm ? 0 : kick), 50, 116) - this.fov) * ease(4.5);
    const c = Math.cos(this.a), s = Math.sin(this.a), d0 = [0, -s, c], n0 = [0, c, s], k = soft((this.a / RAD - 36) / 54), air = soft((this.a / RAD - this.slope - 25) / 10), back = mix(mix(mix(8.4, 6.3, air), 4.05, k), OVER[0], this.over * (1 - k)); let up = mix(mix(mix(2.1, HIGH[0], air), HIGH[1], k), OVER[1], this.over); /* a quarter closer in a glide and a plunge than on a roof's terms */ this.x += (x - this.x) * ease(16);
    this.bow = mix(BOW[0], BOW[1], k) * air * (1 - this.over); const room = Math.min(ROOM[0], 0.9 + mix(ROOM[1], ROOM[2], air) * Math.tan(this.fov * RAD / 2) * aspect / (1 / back + OPEN[0])) /* 0.9: how far the runner itself is off the wall */, near = s => Math.max(0, s * x - r.level.half(f, s, y) + room); up += Math.abs(this.away) * OPEN[1] * (1 - k); this.away += (near(-1) - near(1) - this.away) * ease(13);
    { const G = r.glide; this.town += ((G?.side && f > G.f0 && f < G.open ? G.side * (aspect < 1 ? TOWN[1] : TOWN[0]) : 0) - this.town) * ease(4); }
    const D = this.D = norm([this.lx + this.town + this.away * OPEN[0], d0[1] + n0[1] * this.ln, d0[2] + n0[2] * this.ln]), dot = n0[1] * D[1] + n0[2] * D[2], n = norm([-dot * D[0], n0[1] - dot * D[1], n0[2] - dot * D[2]]), R = [n[1] * D[2] - n[2] * D[1], n[2] * D[0] - n[0] * D[2], n[0] * D[1] - n[1] * D[0]], cr = Math.cos(this.roll), sr = Math.sin(this.roll); // R: to the right
    this.R = R.map((q, i) => -q); if (this.R[0] < 0) this.R = R; this.U = n.map((q, i) => q * cr + this.R[i] * sr); this.R = this.R.map((q, i) => q * cr - n[i] * sr);
    this.dipT += dt; const dip = this.dip * (this.dipT / 0.09) * Math.exp(1 - this.dipT / 0.09) * (calm ? 0.3 : 1);
    this.px = this.x + this.away - D[0] * back + n[0] * up; this.py = y - D[1] * back + n[1] * up - dip; this.pf = f - D[2] * back + n[2] * up;
    this.px = clamp(this.px, 0.9 - r.level.half(this.pf, -1, this.py), r.level.half(this.pf, 1, this.py) - 0.9); for (const q of r.level.near(this.py).surf) { const e = this.off(q); if (e < 0.9) { this.pf += O.f * (0.9 - e); this.py += O.y * (0.9 - e); } } // never inside a wall
    return this;
  }
  off(q) { const pf = this.pf - q.af, py = this.py - q.ay, u = pf * q.tf + py * q.ty; if (u < 0 || u > q.len) return 99; O.f = q.nf; O.y = q.ny; const e = pf * q.nf + py * q.ny; return e < (q.end ? -0.4 : -9) ? 99 : e; } // the ceiling's end only counts from its front: until then the ceiling itself holds the camera down
  at(x, y, f, aspect) { // where a point is in the picture: [right, up], -1 to 1 at the edges, or null behind the camera
    const p = [x - this.px, y - this.py, f - this.pf], dot = q => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], d = dot(this.D); if (d < 0.3) return null; const t = Math.tan(this.fov * RAD / 2) * d; return [dot(this.R) / t / aspect, dot(this.U) / t];
  }
}
