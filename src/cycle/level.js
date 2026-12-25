// One cycle: about 10 s of roofs, a drop of over 1,000 m, about 10 s of roofs. The roofs are planned like the runner's (seconds and shares of the real jump); the drop is
// planned in metres, because falling speed is the freefall game's and does not follow the sliders.
// f: metres forward, x: metres to the right, y: height. z = -f, as in the runner.
import { TUNE } from '../config.js';
import { R, C, TOP, jumpV, airTime } from './rules.js';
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
  v = TUNE.dive * C.pace.walls; vf = Math.min(TOP, v * (1 + TUNE.boost)); // nobody lands slower or faster than this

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
// The drop, planned by hand. d: metres below the edge. Steps between obstacles shrink from 105 m to 31 m.
const PLAN = b => {
  b.bridge(165, 0, 5); b.sign(270, -1, 3); b.panel(1, 245, 318); b.bridge(365, 9, 2.6); b.panel(-1, 340, 404); b.drones(455, 0, 9, 1.3);
  b.traffic(540, 15);
  b.sign(624, 1, -2); b.panel(-1, 605, 658); b.fan(708, -9.4, 8); b.panel(1, 660, 717); b.slot(768, -5, 6.5); b.bridge(816, -11, 3); b.bridge(816, 7, 3); for (const x of [-12, 0, 12]) b.pipe(855, x, 1.6); b.sign(886, -1, -1);
};
export const STACKS = [[140, 505], [560, 905]]; // the side walls stand in two stacks with a street between them, where the traffic crosses
const SLANT = 50;                              // m of sloping roof that lead you into each stack
function makeDrop(edge, edgeY, T, v, vf) {
  const reach = 0.64 * T.tip * (v + vf) / 2 * 1.12, y0 = edgeY + C.mid, Y = d => y0 - d; // reach: metres you still fly forward while you tip over. y0: the middle of your body at the edge
  const D = { edge, y0, reds: [], panels: [], col: [], Y }, plane = d => edge + reach + (C.set - reach) * Math.max(0, Math.min(1, (d - 100) / 600)); D.plane = y => plane(y0 - y); // how far in front of the tower you fall
  const add = c => { c.id = D.col.length; D.col.push(c); D.reds.push(c); return c; }, W = C.half, box = (kind, d, x, hx, f0, f1, hy, o = {}) => add({ k: 0, kind, name: kind, x, y: Y(d), z: -(f0 + f1) / 2, hx, hy, hz: (f1 - f0) / 2, ...o });
  const b = {
    bridge: (d, x, hx) => box('bridge', d, x, hx, edge, plane(d) + 15, 2),                                                   // sticks straight out of the tower
    sign: (d, side, to) => { const a = side * (W + 0.5); box('sign', d, (a + to) / 2, Math.abs(a - to) / 2, plane(d) - 6, plane(d) + 6, 1.5); }, // hangs on a side wall and reaches as far as x = to
    pipe: (d, x, r) => add({ k: 1, ax: 0, kind: 'pipe', name: 'pipe', x, y: Y(d), z: -(edge + plane(d) + 15) / 2, r, hy: r, hl: (plane(d) + 15 - edge) / 2 }),
    slot: (d, x, half) => { b.sign(d, -1, x - half); b.sign(d, 1, x + half); },
    drones: (d, x, span, sp) => { for (const [i, e] of [[0, 0], [1, 9]]) box('drone', d + e, x, 2.4, plane(d) - 2.5, plane(d) + 2.5, 1.2, { mv: 2, mx: 1, mz: 0, sp, ph: i * Math.PI, span }); },
    traffic: (d, sp) => { for (const [i, e] of [[0, 0], [1, 11]]) for (let j = 0; j < 4; j++) box('car', d + e, 0, 3.4, plane(d) - 1.8, plane(d) + 1.8, 1.5, { mv: 1, mx: 1, mz: 0, sp: i ? -sp : sp, span: 152, ph: i * 19 + j * 38 }); },
    fan: (d, x, r) => { add({ k: 2, kind: 'fan', name: 'fan', x, y: Y(d), z: -plane(d), r, hub: r * 0.2, n: 3, bw: 0.9, sp: 1.7, ph: 0, hy: 1 }); add({ k: 1, ax: 0, kind: 'fan', name: 'fan', x, y: Y(d) - 1.6, z: -(edge + plane(d)) / 2, r: 0.6, hy: 0.6, hl: (plane(d) - edge) / 2 }); },
    panel: (side, d0, d1) => D.panels.push({ side, y1: Y(d0), y0: Y(d1), face: side * W, id: D.panels.length }),
  };
  PLAN(b);
  D.towers = STACKS.map(([a, e]) => [a, e]); for (const [a, e] of STACKS) for (const s of [-1, 1]) { const c = { k: 0, name: 'tower', x: s * (W + 20.5), y: Y((a + SLANT + 8 + e) / 2), z: -(edge + 24), hx: 20, hy: (e - a - SLANT - 8) / 2, hz: 24, id: D.col.length }; D.col.push(c); }
  // how far out you can be at this height, on this side. Safe walls stand half a metre proud of the plain ones
  D.limit = (y, side) => { const d = y0 - y; for (const p of D.panels) if (p.side === side && y <= p.y1 && y >= p.y0) return W; for (const [a, e] of STACKS) if (d >= a && d <= e) return W + 0.5 + (C.open - W - 0.5) * Math.max(0, 1 - (d - a) / SLANT); return C.open; };
  D.inWalls = y => { const d = y0 - y; return STACKS.some(([a, e]) => d > a + SLANT && d < e); };
  // the landing face: a straight part leaning out of the tower, then a curve that ends flat
  { const k = C.lean, yc = Y(C.contact) - C.mid * Math.sin(k) - 14 * Math.cos(k), f1 = edge + C.set + 14 * Math.sin(k) - C.mid * Math.cos(k), straight = (f1 - edge) / Math.sin(k); // 14 m of straight wall below the spot you touch
    const turn = Math.PI / 2 - k, top = yc + straight * Math.cos(k); D.face = { top, straight, length: straight + C.bend * turn };
    D.at = s => { if (s < straight) return { f: edge + s * Math.sin(k), y: top - s * Math.cos(k), down: turn }; const a = k + Math.min(turn, (s - straight) / C.bend); return { f: f1 + C.bend * (Math.cos(k) - Math.cos(a)), y: yc - C.bend * (Math.sin(a) - Math.sin(k)), down: Math.PI / 2 - a }; }; // down: how steep it is there, 0 is flat
    const e = D.at(D.face.length); D.end = e.f; D.floor = e.y; D.height = edgeY - e.y; }
  // what the freefall game's Sim asks a level for
  const n = Math.ceil((60 - D.floor + 80) / 40), B = Array.from({ length: n }, () => []); for (const c of D.col) for (let i = Math.max(0, Math.floor((-c.y - c.hy - 6 + 40) / 40)); i <= Math.min(n - 1, Math.floor((-c.y + c.hy + 6 + 40) / 40)); i++) B[i].push(c);
  const wide = { cx: 0, cz: 0, hw: 19, hd: 1e9, pace: C.pace.open }, narrow = { ...wide, hw: W, pace: C.pace.walls }, land = { ...wide, pace: C.pace.walls };
  Object.assign(D, { count: D.col.length, buckets: B, start: [0, 0], steam: [], depth: Infinity, pad: { x: 0, z: 0, r: 0 }, roomAt: d => { const e = y0 + d; return STACKS.some(([a, b]) => e > a + SLANT * 0.6 && e < b) ? narrow : e > STACKS[1][1] ? land : wide; } });
  return D;
}
