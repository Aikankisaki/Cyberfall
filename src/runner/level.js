// One hand-built level. Lengths are written in seconds or as a share of the real jump, and turned into metres at the speed the runner has there.
// f: metres forward, x: metres to the right, y: height. The runner is drawn going towards -z, so z = -f.
import { R, TOP, jumpV, airTime, fallen } from './rules.js';
export function makeLevel(T) {
  const L = { roofs: [], reds: [], walls: [], towers: [], drops: [], cps: [], jumps: [], line: [[0, 0]], marks: [] };
  let f = 0, y = 0, v = T.run, vf = T.run, fresh = false; // v: speed of a runner who takes no close calls. vf: of one who takes them all
  const gain = (dv, only) => { v = Math.min(TOP, v + (only ? 0 : dv)); vf = Math.min(TOP, vf + dv); };
  const box = (list, x, y, f, hx, hy, hf, o = {}) => { const c = { k: 0, x, y, z: -f, hx, hy, hz: hf, id: L.reds.length + 1000 * (list !== L.reds), ...o }; list.push(c); return c; };
  const roof = (len, hw = 14, down = 0) => {
    L.roofs.push({ f0: f, f1: f + len, y0: y, y1: y - down, hw, sin: down / Math.hypot(len, down), v, vf });
    if (down && fresh) gain(T.boost); fresh = false; f += len; y -= down;
    if (down) { const a = 2 * T.gravity * down; v = Math.min(TOP, Math.sqrt(v * v + a * R.slope)); vf = Math.min(TOP, Math.sqrt(vf * vf + a * R.slide)); }
  };
  const slope = (len, deg, hw) => roof(len, hw, len * Math.tan(deg * Math.PI / 180));
  let past = 0; // metres of the next roof that the fastest late jumper flies over
  const gap = (name, share, down = 0, deg = 0) => { // deg: the next roof slopes down this much, so you fly further over it
    const t = airTime(T, down), len = share * v * t; L.jumps.push({ name, kind: 'gap', f, len, v, vf, reach: v * t }); const tan = Math.tan(deg * Math.PI / 180), j = jumpV(T) + vf * tan; past = Math.max(0, vf * ((j + Math.sqrt(Math.max(0, j * j + 2 * T.gravity * (down - tan * len)))) / T.gravity + R.coyote) - len); f += len; y -= down; fresh = true; };
  const cp = name => L.cps.push({ f: f + 4, x: 0, v, name });
  const go = (at, x) => L.line.push([at, x]);
  const near = () => gain(T.boost * R.near[2], true);
  // reds. `at` is metres from the start of the roof being planned
  const red = (kind, at, x, hx, y0, y1, hf = 1.2) => { const c = box(L.reds, x, (y0 + y1) / 2, at, hx, (y1 - y0) / 2, hf, { kind }); near(); return c; };
  const hurdle = (at, hw = 14) => { red('hurdle', at, 0, hw, y, y + 1.3, 0.9); L.jumps.push({ name: 'red block to jump', kind: 'hurdle', f: at, v, vf }); };
  const bar = (at, hw = 14) => { red('bar', at, 0, hw, y + 1.5, y + 4.6, 0.9); L.jumps.push({ name: 'red bar to slide under', kind: 'bar', f: at, v, vf }); };
  const post = (at, x, hx = 2.5, h = 9) => red('post', at, x, hx, y, y + h, 1.5);
  const S = s => s * v, F = s => s * vf, hop = () => vf * airTime(T); // metres in s seconds: usual speed, fastest speed
  const wall = (side, a, b, face) => L.walls.push({ side, f0: a, f1: b, face: side * face, y0: y - 16, y1: y + 13, id: L.walls.length });

  // ---- 1. easy roofs and gaps
  L.marks.push([f, 'easy roofs']); cp('start'); roof(S(1.7));
  gap('gap 1', 0.5);
  { const a = f, p = past + F(0.8); post(a + p, 0, 4); go(a + past * 0.5, 0); go(a + p - F(0.15), 7.5); go(a + p + 4, 7.5); go(a + p + F(0.6), 0); roof(p + F(0.8)); }
  gap('gap 2', 0.55, 4, 9); slope(Math.max(past + F(0.35), S(1.8)), 9);
  gap('gap 3', 0.6, 1); cp('roof with the first red block');
  { const a = f, h = past + F(0.8); hurdle(a + h); roof(h + hop() + F(0.5)); }

  // ---- 2. one wall run
  L.marks.push([f, 'one wall run']); cp('first wall run'); roof(S(1.2), 8); go(f - S(1), 0); go(f - S(0.35), 6);
  { const down = 1, over = airTime(T, down), len = Math.min(Math.max(v * (T.wall + 0.3), vf * (over + R.coyote + 0.08)), v * (T.wall * 0.75 + over)), a = f; // too far for a plain jump, near enough for a wall and a kick
    wall(1, f - 6, f + Math.max(len - 10, vf * T.wall + 6), 8.6); L.jumps.push({ name: 'wall run 1 (jump on)', kind: 'wall', f, len, v, vf });
    f += len; y -= down; past = Math.max(0, vf * (T.wall + airTime(T, down + 2)) - len); go(a + len, 5); go(a + len + S(0.6), 0); }
  { const a = f, h = past + F(0.7); bar(a + h); cp('big drop 1'); L.cps.at(-1).f = a + h + F(0.2); roof(h + F(1)); }

  // ---- 3 and 5. big drops: three seconds of falling between towers, then a wide slope
  const drop = (name, plan) => {
    L.marks.push([f, name]); const e = f, top = y, t = 3, deg = 14, tan = Math.tan(deg * Math.PI / 180), D = { name, f0: e, y0: y, v, hw: 28 };
    const by = s => ({ f: e + v * s, hi: top - fallen(T, s * v / TOP) + 9 + T.jump, lo: top - fallen(T, s, T.gravity * R.dive, R.diveFall) - 8 }); // where everyone is, fast or slow, diving or not
    plan(by, e); const start = 1.6 * v; gain(R.falling * t); const hot = Math.min(TOP, vf + 6);
    f = e + start; y = top - fallen(T, t) + (t * v - start) * tan; D.f1 = f; D.land = e + t * v; fresh = true;
    for (const s of [-1, 1]) box(L.towers, s * 58, top - 130, e + 1.25 * D.v + 4, 28, 190, 1.25 * D.v, {});
    L.drops.push(D); let far = 3.2; while (top - fallen(T, far) > y - (hot * far - start) * tan) far += 0.05; // the fastest runner jumps off the edge and still lands on the slope
    slope(hot * (far + 0.2) - start + F(0.2), deg, 28); D.f2 = f; go(D.land, 0);
  };
  const slab = (p, x, hx) => red('sign', p.f, x, hx, p.lo, p.hi, 1);
  const pipes = (p, x, hl) => { for (let h = p.hi - 4; h > p.lo; h -= 13) { L.reds.push({ k: 1, ax: 1, x, y: h, z: -p.f, r: 1.8, hl, id: L.reds.length, kind: 'pipe' }); } near(); };
  const cars = (p, sp) => { for (let h = p.hi - 4, i = 0; h > p.lo; h -= 11, i++) for (let j = 0; j < 2; j++) box(L.reds, 0, h, p.f + (i % 2) * 4, 3.4, 1.5, 1.6, { mv: 1, mx: 1, mz: 0, sp: i % 2 ? sp : -sp, span: 76, ph: i * 23 + j * 38, kind: 'car' }); near(); };
  drop('big drop 1', (by, e) => { slab(by(1.1), 0, 7.5); go(e + v * 0.5, -7); go(e + v * 1.05, -13); const p = by(1.8); pipes(p, -19, 9); pipes(p, 19, 9); go(p.f - v * 0.1, 0); cars(by(2.6), 15); });

  // ---- 4. two wall runs linked by a kick
  cp('two wall runs'); L.marks.push([f, 'two wall runs']); roof(F(0.8)); post(f - F(0.2), -10, 3); post(f - F(0.2), 10, 3);
  gap('gap 4', 0.55); const face = (T.kick * 0.75 + R.reach) / 2 + R.body; roof(past + S(1.1), face - 0.6); go(f - S(1), 0); go(f - S(0.35), 2.6 - face); // as far apart as a kick carries you, with a little to spare
  { const w = T.wall, down = 3, cross = R.kickHold + 0.1, a = f, len = v * (w * 0.67 + cross + w * 0.67 + airTime(T, down) * 0.65);
    wall(-1, a - 6, a + vf * w + 6, face); wall(1, a + v * cross, a + len - v * airTime(T, down) * 0.3, face);
    L.jumps.push({ name: 'wall run 2 (jump on)', kind: 'wall', f, len, v, vf }, { name: 'kick from wall to wall', kind: 'kick', wall: 1, f: a, end: a + len, v, vf }, { name: 'kick off the last wall', kind: 'kick', wall: 2, f: a, end: a + len, v, vf });
    gain(T.boost * R.kickPush * 2); f += len; y -= down; past = Math.max(0, vf * (w * 2 + cross + airTime(T, down)) - len); go(a + len, 0); }
  past = Math.min(past, F(1.1)); cp('after the walls'); L.cps.at(-1).f = f + past;
  { const a = f, p = past + F(0.7); post(a + p, -9, 5); post(a + p, 9, 5); hurdle(a + p + F(0.8)); cp('big drop 2'); L.cps.at(-1).f = a + p + F(0.8) + hop() * 0.9; roof(p + F(0.8) + hop() + F(0.4)); }

  // ---- 5. big drop, harder
  drop('big drop 2', (by, e) => { slab(by(0.95), -12, 14); go(e + v * 0.3, 4); go(e + v * 0.9, 14); slab(by(1.65), 16, 10); go(by(1.65).f - v * 0.1, -9); cars(by(2.8), 21); const p = by(2.8); go(p.f, -8); });

  // ---- 6. final sprint
  cp('final sprint'); L.marks.push([f, 'final sprint']); roof(F(0.55)); bar(f);
  roof(F(0.5)); gap('gap 5', 0.62, 3); { const a = f, p = past + F(0.7); post(a + p, -5, 9); go(a + past, 0); go(a + p - F(0.1), 9); go(a + p + 3, 9); roof(p + F(0.4)); go(f, 4); cp('last jumps'); L.cps.at(-1).f = f - F(0.35); }
  gap('gap 6', 0.66, 5, 10); slope(past + F(0.3), 10); go(f, 0);
  gap('gap 7', 0.66, 2, 8); slope(past + F(0.3), 8); { const a = f, p = F(0.4); post(a + p, 9, 5); post(a + p, -9, 5); roof(p + F(0.8)); L.finish = f - F(0.6); }
  L.length = f; L.bottom = y; L.street = y - 160; L.v = v; L.reds.forEach((c, i) => { c.id = i; });
  L.reds.sort((a, b) => b.z - a.z); L.reds.forEach((c, i) => { c.id = i; });
  L.line.sort((a, b) => a[0] - b[0]); L.jumpV = jumpV(T); return L;
}
