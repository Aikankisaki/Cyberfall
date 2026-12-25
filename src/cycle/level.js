// One cycle: about 10 s of roofs, a drop of 1,000 m, about 10 s of roofs. The roofs are planned like the runner's (seconds and shares of the real jump); the drop between them is
// a shaft made with the freefall game's own builder (shaft.js).
// f: metres forward, x: metres to the right, y: height. z = -f, as in the runner.
import { TUNE } from '../config.js';
import { R, C, TOP, jumpV, airTime } from './rules.js';
import { makeDrop } from './shaft.js';
export function makeLevel(T) {
  const L = { roofs: [], reds: [], walls: [], towers: [], drops: [], cps: [], jumps: [], line: [[0, 0]], marks: [] };
  let f = 0, y = 0, v = T.run, vf = T.run, fresh = false, past = 0; // v: speed of a runner who takes no close calls. vf: of one who takes them all. past: metres of the next roof the fastest late jumper flies over
  const gain = (dv, only) => { v = Math.min(TOP, v + (only ? 0 : dv)); vf = Math.min(TOP, vf + dv); };
  const roof = (len, hw = 14, down = 0) => {
    L.roofs.push({ f0: f, f1: f + len, y0: y, y1: y - down, hw, sin: down / Math.hypot(len, down), v, vf }); if (down && fresh) gain(T.boost); fresh = false; f += len; y -= down;
    if (down) { const a = 2 * T.gravity * down; v = Math.min(TOP, Math.sqrt(v * v + a * R.slope)); vf = Math.min(TOP, Math.sqrt(vf * vf + a * R.slide)); }
  };
  const slope = (len, deg, hw) => roof(len, hw, len * Math.tan(deg * Math.PI / 180));
  const gap = (name, share, down = 0, deg = 0) => {
    const t = airTime(T, down), len = share * v * t; L.jumps.push({ name, kind: 'gap', f, len, v, vf, reach: v * t }); const tan = Math.tan(deg * Math.PI / 180), j = jumpV(T) + vf * tan;
    past = Math.max(0, vf * ((j + Math.sqrt(Math.max(0, j * j + 2 * T.gravity * (down - tan * len)))) / T.gravity + R.coyote) - len); f += len; y -= down; fresh = true;
  };
  const cp = (name, at = f + 4) => L.cps.push({ f: at, x: 0, v, name }), go = (at, x) => L.line.push([at, x]);
  const red = (kind, at, x, hx, y0, y1, hf = 1.2) => { L.reds.push({ k: 0, x, y: (y0 + y1) / 2, z: -at, hx, hy: (y1 - y0) / 2, hz: hf, id: 0, kind }); gain(T.boost * R.near[2], true); };
  const hurdle = (at, hw = 14) => { red('hurdle', at, 0, hw, y, y + 1.3, 0.9); L.jumps.push({ name: 'red block to jump', kind: 'hurdle', f: at, v, vf }); };
  const bar = (at, hw = 14) => { red('bar', at, 0, hw, y + 1.5, y + 4.6, 0.9); L.jumps.push({ name: 'red bar to slide under', kind: 'bar', f: at, v, vf }); };
  const post = (at, x, hx = 2.5, h = 9) => red('post', at, x, hx, y, y + h, 1.5);
  const S = s => s * v, F = s => s * vf, hop = () => vf * airTime(T); // metres in s seconds: slowest speed, fastest speed
  const wall = (side, a, b, face) => L.walls.push({ side, f0: a, f1: b, face: side * face, y0: y - 16, y1: y + 13, id: L.walls.length });

  // ---- 1. first run
  L.marks.push([f, 'first run']); cp('start'); roof(S(1.3));
  gap('gap 1', 0.5);
  { const a = f, p = past + F(0.8); post(a + p, 0, 4); go(a + past * 0.5, 0); go(a + p - F(0.15), 7.5); go(a + p + 4, 7.5); go(a + p + F(0.6), 0); roof(p + F(0.7)); }
  gap('gap 2', 0.55, 4, 9); slope(Math.max(past + F(0.35), S(1.3)), 9);
  gap('gap 3', 0.6, 1); cp('roof before the leap');
  { const a = f, h = past + F(0.7); hurdle(a + h); roof(h + hop() + F(1)); go(f, 0); } // the last second and a half is an empty roof

  // ---- 2. the drop
  L.edge = f; L.top = y; L.leapV = v; L.leapVf = vf; L.leapCp = L.cps.length; cp('the edge', f - S(C.leapBack)); L.marks.push([f, 'the drop']);
  const D = L.drop = makeDrop(L.edge, y, T, v, vf); f = D.end; y = D.floor;
  { const down = m => 2 * R.slide * T.gravity * m, u = TUNE.dive * D.rooms[1].pace; v = Math.sqrt(u * u + down(60)); vf = Math.min(TOP, Math.sqrt((u * (1 + TUNE.boost)) ** 2 + down(180))); } // nobody leaves the curve slower or faster than this: the slowest fall touching it late, the fastest touching it early
  L.landV = v;

  // ---- 3. second run: a wide roof first, and nothing on it for a second and a half
  L.marks.push([f, 'second run']); cp('after the landing'); go(f, 0);
  { const a = f; bar(a + F(1.85), C.faceHalf); roof(F(2.6), C.faceHalf); }
  gap('gap 4', 0.5, 2, 8); slope(past + F(0.35), 8);
  gap('gap 5', 0.5, 1); { const a = f, p = past + F(0.55); post(a + p, -6, 8); go(a + past * 0.8, 0); go(a + p - F(0.12), 8); go(a + p + 4, 8); cp('roof before the wall', a + p + 8); roof(p + F(0.75), 14); go(f - F(0.15), 6); }
  { const down = 1, over = airTime(T, down), len = Math.min(Math.max(v * (T.wall + 0.3), vf * (over + R.coyote + 0.08)), v * (T.wall * 0.75 + over)), a = f; // the runner's own rule: too far for a plain jump, near enough for a wall and a kick
    wall(1, f - 6, f + Math.max(len - 10, vf * T.wall + 6), 8.6); L.jumps.push({ name: 'wall run (jump on)', kind: 'wall', f, len, v, vf });
    f += len; y -= down; past = Math.max(0, vf * (T.wall + airTime(T, down + 2)) - len); go(a + len, 5); go(a + len + S(0.6), 0); }
  { const p = past + F(0.45); L.finish = f + p; roof(p + F(0.9)); }
  L.length = f; L.bottom = y; L.street = y - 160; L.v = v;
  L.reds.sort((a, b) => b.z - a.z); L.reds.forEach((c, i) => { c.id = i; }); L.line.sort((a, b) => a[0] - b[0]); L.jumpV = jumpV(T); return L;
}
