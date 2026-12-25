// The level: roof, plunge, side gap, glide, roof, longer plunge, gap, glide, last roof. One long corridor.
// f: metres forward, x: metres to the right, y: height. z = -f. Its walls are a line drawn in (f, y) and pulled across the whole width: `surf`. Pale grey walls never end a run; everything dark does.
// The obstacles in the shafts come from the freefall game's own builder (src/builder.js): bridges, ledges, blades, slots, pipes, traffic.
import { Builder } from '../builder.js';
import { RAD, C } from './rules.js';
export const W = 24, H = 26, MOUTH = 34; // half the width; half the depth of a shaft (52 m, the freefall game's tightest); how much deeper its mouth is where you come in from a roof
const GREY = { walls: [1], layers: [0], metal: 1, deck: 1, joint: 1, neon: [1], holo: [1], pipes: [1], cars: [1], steamCol: 1, setback: 0, drop: 0 };
class Rows extends Builder { wall(s) { this.R.faces[s] = []; } } // the walls are drawn here, not by the builder
export function makeLevel() {
  const b = new Rows(9, GREY, 21), L = { surf: [], roofs: [], decks: [], narrow: [], jumps: [], floors: [], gaps: [], shafts: [], cps: [], path: [] };
  const seg = (kind, af, ay, bf, by, nf, ny, o = {}) => { const len = Math.hypot(bf - af, by - ay), s = { kind, af, ay, bf, by, nf, ny, len, tf: (bf - af) / len, ty: (by - ay) / len, id: L.surf.length, ...o }; L.surf.push(s); return s; };
  const go = (f, y, x) => L.path.push([f, y, x]);
  const box = (f, x, y, hf, hx, hy, name = 'block', mv) => b.box(x, -y, -f, hx, hy, hf, { name, ...(mv ? { mv } : {}) });
  let f = 0, y = 0; // the back wall of the next shaft, and the height of its mouth

  // ---- a shaft: vertical, blocked at the bottom, with a gap in the front wall. X, F: metres from its middle, right and forward. d: metres below its mouth
  const shaft = (len, gap, rows, line) => {
    const mouth = MOUTH, top = y, floor = y - len, c = f + H, front = f + 2 * H, S = { f0: f, f1: front, c, top, floor, len, gap, mouth, line, rows: [] };
    b.d = -top; b.room(len, 0, -c, W, H, 'NESW', {});
    const put = (d, make) => { const n = b.col.length; make({
      across: (F, w, o) => b.bridge(d, 'x', -c - F, w, o), along: (X, w, o) => b.bridge(d, 'z', X, w, o), pipeX: (F, r) => b.pipe(d, 'x', -c - F, r), pipeF: (X, r) => b.pipe(d, 'z', X, r),
      ledge: (side, at, out, w) => b.ledge(d, side, side === 'E' || side === 'W' ? -c - at : at, out, w), blade: (side, at, out, h, o) => b.blade(d, side, side === 'E' || side === 'W' ? -c - at : at, out, h, o),
      carsX: (F, sp, step, o) => b.lane(d, 'x', -c - F, sp, step, o), carsF: (X, sp, step, o) => b.lane(d, 'z', X, sp, step, o), slotX: (F, g, w) => b.slot(d, 'x', -c - F, g, { w }), slotF: (X, g, w) => b.slot(d, 'z', X, g, { w }),
    }); S.rows.push({ d, col: b.col.slice(n).filter(q => !q.sensor) }); };
    for (const [d, make] of rows) put(d, make);
    seg('wall', f, top, f, floor, 1, 0);
    seg('wall', front + mouth, top + 95, front + mouth, top + 6, -1, 0); seg('wall', front + mouth, top + 6, front, top - 130, -Math.cos(Math.atan(mouth / 136)), Math.sin(Math.atan(mouth / 136)));
    seg('wall', front, top - 130, front, floor + gap, -1, 0);
    for (const [d, X, F] of line) go(c + F, top - d, X);
    L.floors.push(seg('floor', f, floor, front, floor, 0, 1));
    L.shafts.push(S); f = front; y = floor; return S;
  };
  // ---- a glide: the gap, then a corridor going down at the angle of open wings, with a floor and a ceiling. s: metres along its middle line, X: right, h: metres above the middle line
  const glide = (len, gap, free, low, high, rows, line) => {
    const c = Math.cos(40 * RAD), k = Math.sin(40 * RAD), y0 = y + gap * 0.46, G = { f0: f, y0, gap, len, floor: y, line, rows: [], at: (s, h = 0) => [f0 + s * c, y0 - s * k + h] }, f0 = f, floor = y;
    const end = f + len * c, a = low * RAD, q = high * RAD, fl = u => floor - (u - f0) * Math.tan(a), ce = u => floor + gap - (u - f0) * Math.tan(q), short = end - 34; // the ceiling ends a little sooner, so the roof comes into view
    G.low = fl; G.high = ce; G.end = end; G.open = short;
    seg('wall', f0, y, end, fl(end), Math.sin(a), Math.cos(a)); seg('wall', f0, y + gap, short, ce(short), -Math.sin(q), -Math.cos(q)); seg('wall', short, ce(short), short, ce(short) + 120, 1, 0, { end: true });
    for (const s of [-1, 1]) box(f0 + 1.5, s * (free + W + 4) / 2, y + gap / 2, 1.5, (W + 4 - free) / 2, gap / 2 + 2, 'post'); // the gap is narrower than the shaft
    for (const [s, make] of rows) { const n = b.col.length, [rf, ry] = G.at(s); make({
      above: (h, x0 = -W - 3, x1 = W + 3) => { const t = ce(rf) + 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (t - ry - h) / 2, 'beam'); }, // from the ceiling down to h
      below: (h, x0 = -W - 3, x1 = W + 3) => { const t = fl(rf) - 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (ry + h - t) / 2, 'beam'); }, // from the floor up to h
      post: (x, hw) => box(rf, x, (fl(rf) + ce(rf)) / 2, 2, hw, (ce(rf) - fl(rf)) / 2 + 6, 'post'),
      bar: (h, x0 = -W - 3, x1 = W + 3, hy = 2) => box(rf, (x0 + x1) / 2, ry + h, 2, (x1 - x0) / 2, hy, 'beam'),
    }); G.rows.push({ s, col: b.col.slice(n) }); }
    for (const [s, X, h] of line) { const [pf, py] = G.at(s, h); go(pf, py, X); }
    G.n = L.decks.length; L.gaps.push(G); f = end; y = fl(end); return G;
  };
  // ---- a roof in the open, all the way across, then the mouth of the next shaft. at: metres from its start, X: right. Everything on it is dark and ends the run, except the walls of the narrow stretch
  const roof = (len, drop, make, line) => {
    const n = L.decks.length, f0 = f, D = { af: f, ay: y - drop, bf: f + len, n, jumps: [], line }, holes = []; if (drop) seg('wall', f, y, f, y - drop, 1, 0); y -= drop; L.decks.push(D);
    const jump = (kind, at, o = {}) => D.jumps.push({ kind, f: f0 + at, n, ...o });
    make({
      post: (at, X, hw, h = 5) => box(f0 + at, X, y + h / 2, 1.5, hw, h / 2, 'post'),
      gate: (at, x0, x1, h = 5) => { for (const [a, e] of [[-W - 3, x0], [x1, W + 3]]) box(f0 + at, (a + e) / 2, y + h / 2, 1.5, (e - a) / 2, h / 2, 'post'); }, // a wall with one opening
      low: at => { box(f0 + at, 0, y + 0.4, 0.8, W + 3, 0.4, 'kerb'); jump('low', at); }, // leap over it
      over: at => box(f0 + at, 0, y + 6, 1.2, W + 3, 3, 'over'), // stay on your feet under it
      narrow: (a, e, hw = 7) => L.narrow.push({ a0: f0 + a - 34, a1: f0 + a, b1: f0 + e, b0: f0 + e + 16, hw, y }), // two buildings close in to a lane this wide
      hole: (a, e, kicks) => { holes.push([f0 + a, f0 + e]); jump('hole', a, { to: f0 + e, kicks }); }, // too wide for a leap: jump off the walls of the lane
    });
    for (const [a, e] of [...holes, [f0 + len]]) { // the pieces of roof between the holes
      L.roofs.push(seg('roof', n || f ? f : -40, y, a, y, 0, 1, { n })); if (e === undefined) { f = a; continue; }
      seg('wall', a, y, a, y - 12, 1, 0, { lip: true }); seg('wall', e, y, e, y - 12, -1, 0, { lip: true }); L.floors.push(seg('floor', a, y - 12, e, y - 12, 0, 1, { hole: true })); f = e;
    }
    for (const [at, X] of line) go(f0 + at, y + 1, X); return D;
  };
  L.half = u => { for (const q of L.narrow) if (u > q.a0 && u < q.b0) return u < q.a1 ? W + (q.hw - W) * (u - q.a0) / (q.a1 - q.a0) : u > q.b1 ? q.hw + (W - q.hw) * (u - q.b1) / (q.b0 - q.b1) : q.hw; return W; }; // half the width at f
  const cp = (name, at, x, h, v) => L.cps.push({ name, f: at, x, y: h, v, dir: 90 * RAD }), rest = (name, D, at, x) => L.cps.push({ name, f: D.af + at, x, y: D.ay + C.mid, v: C.run, dir: 0, roof: D.n });

  // ======== 1. the first roof, and the first plunge
  const A = roof(258, 0, r => { r.post(68, 0, 7); r.gate(98, -13, -1); r.low(139); r.narrow(148, 206); r.hole(167, 197, [1]); r.post(234, -16, 13); r.low(257); }, [[2, 0], [22, -4], [46, -11], [68, -11], [90, -7], [112, -4], [160, 3], [198, 0], [226, 6], [258, 6]]);
  rest('start', A, 2, 0); rest('before the first wall jump', A, 101, -7);
  shaft(640, 66, [
    [185, r => { r.across(9, 14); r.ledge('W', -10, 17, 24); }],
    [255, r => { r.along(-9, 13); r.blade('E', -16, 15, 12); r.ledge('W', 20, 8, 14); }],
    [325, r => { r.across(-7, 15); r.ledge('E', 16, 20, 18); }],
    [395, r => { r.slotF(-2, 13, 11); r.blade('N', 0, 12, 12, { t: 3.5 }); }],
    [462, r => { r.ledge('S', 0, 22, 62); r.carsX(17, 16, 26); }],
  ], [[110, 5, 0], [185, 6, -6], [255, 7, -5], [325, 0, 8], [395, -2, 2], [462, -1, 5], [530, 0, 6]]);
  cp('the first plunge', f - H - 2, 5, y + 540, 80); cp('before the first gap', f - 22, 0, y + 168, 95);
  glide(210, 66, 16, 39, 43.5, [
    [84, r => { r.above(13); r.below(-11); r.bar(1, 8); }],
    [130, r => { r.above(12); r.below(-13, -W - 3, 2); r.below(-4, 2); }],
    [174, r => { r.above(17); r.below(-9); r.post(-15, 5); }],
  ], [[0, 0, 0], [34, -1, 0], [84, -6, 1], [130, -6, 0], [174, 1, 3], [206, 0, 3]]);
  // ======== 2. the second roof, and a longer plunge
  const B = roof(306, 14, r => { r.post(100, -14, 11); r.low(138); r.gate(178, 3, 13); r.narrow(224, 276); r.hole(235, 265, [-1]); r.low(305); }, [[0, 1], [60, 3], [100, 5], [138, 6], [178, 8], [202, 4], [228, -3], [276, 0], [306, 0]]);
  rest('second roof', B, 62, 3); rest('before the second wall jump', B, 184, 8);
  shaft(922, 62, [
    [205, r => { r.along(8, 13); r.ledge('W', 14, 16, 22); }],
    [272, r => { r.across(-10, 13); r.blade('N', -10, 15, 12); }],
    [340, r => { r.slotX(2, 12, 11); r.blade('W', 2, 14, 12); }],
    [408, r => { r.ledge('E', 0, 24, 62); r.carsF(-17, 16, 24); }],
    [474, r => { r.pipeX(-5, 3); r.pipeF(-13, 3); r.blade('W', 14, 16, 14); }],
    [540, r => { r.ledge('N', 0, 25, 62); r.blade('S', -8, 15, 12); r.ledge('W', -20, 9, 14); }],
    [606, r => { r.along(-13, 13); r.ledge('E', -16, 14, 20); }],
    [672, r => { r.slotF(8, 12, 11); r.blade('S', 8, 14, 12); }],
    [738, r => { r.across(6, 13); r.carsX(-16, -18, 24); }],
  ], [[110, 0, 4], [205, -5, -2], [272, -4, 3], [340, 0, 2], [408, -7, 0], [474, -1, 4], [540, -4, -6], [606, 4, -2], [672, 8, 2], [738, 5, -5], [800, 0, 4]]);
  cp('the long plunge', f - H - 2, -4, y + 802, 80); cp('halfway down', f - H - 5, 2, y + 922 - 560, 86); cp('before the second gap', f - 22, 0, y + 174, 98);
  glide(238, 62, 13, 39, 42.5, [
    [84, r => { r.above(12); r.below(-10); r.post(14, 7); }],
    [126, r => { r.above(13); r.below(-14); r.bar(1, -W - 3, -6); }],
    [168, r => { r.above(12); r.below(-10, -W - 3, 0); r.below(-2, 0); }],
    [212, r => { r.above(11); r.below(-12); r.post(-14, 8); r.post(19, 5); }],
  ], [[0, 0, 0], [30, 0, 0], [84, -3, 1], [126, 3, -2], [168, -6, 2], [212, 4, 0], [234, 2, 0]]);
  // ======== 3. the last roof, with the finish on it
  const E = roof(540, 14, r => { r.post(100, 13, 12); r.gate(138, 1, 11); r.low(174); r.over(202); r.narrow(250, 324); r.hole(261, 311, [1, -1]); r.gate(366, -11, -1); r.low(404); }, [[0, 1], [60, -2], [100, -5], [138, 6], [174, 4], [228, 3], [254, 3], [324, 0], [366, -6], [404, -4], [548, 0]]);
  rest('last roof', E, 62, -3); rest('before the last wall jumps', E, 207, 4); rest('last stretch', E, 330, -2); L.finish = E.af + 414; L.low = y;
  L.cps.sort((p, q) => p.f - p.y - q.f + q.y); L.count = b.col.length; L.reds = b.col.filter(c => !c.sensor && c.name !== 'tower'); L.reds.forEach((c, i) => { c.id = i; });
  // everything sorted by height, 40 m at a time: the way through the level only ever goes down
  const n = Math.ceil((60 - L.low) / 40) + 12; L.buckets = Array.from({ length: n }, () => ({ reds: [], surf: [] })); L.slot = h => Math.max(0, Math.min(n - 1, Math.floor((120 - h) / 40)));
  for (const c of L.reds) { const r = (c.hy ?? c.r ?? 1) + 7; for (let i = L.slot(c.y + r); i <= L.slot(c.y - r); i++) L.buckets[i].reds.push(c); }
  for (const s of L.surf) for (let i = L.slot(Math.max(s.ay, s.by) + 12); i <= L.slot(Math.min(s.ay, s.by) - 12); i++) L.buckets[i].surf.push(s);
  L.near = h => L.buckets[L.slot(h)];
  return L;
}
