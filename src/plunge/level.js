// The level: roof, plunge, side gap, glide, roof, glide, longer plunge, side gap, glide, last roof. One long corridor.
// f: metres forward, x: metres to the right, y: height. z = -f. Its walls are a line drawn in (f, y) and pulled across the whole width: `surf`. Pale grey walls never end a run; everything dark does.
// The obstacles in the shafts come from the freefall game's own builder (src/builder.js): bridges, ledges, blades, slots, pipes, traffic.
import { Builder } from '../builder.js';
import { RAD, C } from './rules.js';
export const W = 24, H = 26, MOUTH = 34; // half the width; half the depth of a shaft (52 m, the freefall game's tightest); how much deeper its mouth is where you come in from a roof
const TALL = 3.4;                                // blocks on a roof: too high for a leap at running speed, low enough to see what comes behind
const GREY = { walls: [1], layers: [0], metal: 1, deck: 1, joint: 1, neon: [1], holo: [1], pipes: [1], cars: [1], steamCol: 1, setback: 0, drop: 0 };
class Rows extends Builder { wall(s) { this.R.faces[s] = []; } } // the walls are drawn here, not by the builder
export function makeLevel() {
  const b = new Rows(9, GREY, 21), L = { surf: [], roofs: [], decks: [], narrow: [], jumps: [], floors: [], gaps: [], dives: [], glides: [], tracks: [], shafts: [], cps: [], path: [] };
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
  // from: this many metres above the glide's own floor there is a roof you leap from, instead of a shaft with a gap
  const glide = (len, gap, free, low, high, rows, line, from) => {
    if (from) y -= from;
    const c = Math.cos(40 * RAD), k = Math.sin(40 * RAD), y0 = y + gap * 0.46, G = { f0: f, y0, gap, len, floor: y, line, rows: [], at: (s, h = 0) => [f0 + s * c, y0 - s * k + h] }, f0 = f, floor = y;
    const end = f + len * c, a = low * RAD, q = high * RAD, fl = u => floor - (u - f0) * Math.tan(a), ce = u => floor + gap - (u - f0) * Math.tan(q), short = end - 34; // the ceiling ends a little sooner, so the roof comes into view
    G.low = fl; G.high = ce; G.end = end; G.open = short;
    const roofed = from ? f0 + 74 : f0; G.roofed = roofed; if (from) { G.dive = true; seg('wall', f0, y + from, f0, y, 1, 0); seg('wall', roofed, ce(roofed) + 120, roofed, ce(roofed), -1, 0); } // off a roof the ceiling starts a little later
    seg('wall', f0, y, end, fl(end), Math.sin(a), Math.cos(a)); seg('wall', roofed, ce(roofed), short, ce(short), -Math.sin(q), -Math.cos(q)); seg('wall', short, ce(short), short, ce(short) + 120, 1, 0, { end: true });
    if (!from) for (const s of [-1, 1]) box(f0 + 1.5, s * (free + W + 4) / 2, y + gap / 2, 1.5, (W + 4 - free) / 2, gap / 2 + 2, 'post'); // the gap is narrower than the shaft
    for (const [s, make] of rows) { const n = b.col.length, [rf, ry] = G.at(s); make({
      above: (h, x0 = -W - 3, x1 = W + 3) => { const t = ce(rf) + 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (t - ry - h) / 2, 'beam'); }, // from the ceiling down to h
      below: (h, x0 = -W - 3, x1 = W + 3) => { const t = fl(rf) - 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (ry + h - t) / 2, 'beam'); }, // from the floor up to h
      post: (x, hw) => box(rf, x, (fl(rf) + ce(rf)) / 2, 2, hw, (ce(rf) - fl(rf)) / 2 + 6, 'post'),
      bar: (h, x0 = -W - 3, x1 = W + 3, hy = 2) => box(rf, (x0 + x1) / 2, ry + h, 2, (x1 - x0) / 2, hy, 'beam'),
    }); G.rows.push({ s, col: b.col.slice(n) }); }
    for (const [s, X, h] of line) { const [pf, py] = G.at(s, h); go(pf, py, X); }
    G.n = L.decks.length; (from ? L.dives : L.gaps).push(G); L.glides.push(G); f = end; y = fl(end); return G;
  };
  // ---- a roof in the open, all the way across, then the mouth of the next shaft. at: metres from its start, X: right. Everything on it is dark and ends the run, except the walls of the narrow stretch
  const roof = (len, drop, make, line) => {
    const n = L.decks.length, f0 = f, D = { af: f, ay: y - drop, bf: f + len, n, jumps: [], line }, holes = []; if (drop) seg('wall', f, y, f, y - drop, 1, 0); y -= drop; L.decks.push(D);
    const jump = (kind, at, o = {}) => D.jumps.push({ kind, f: f0 + at, n, ...o });
    make({
      post: (at, X, hw, h = TALL) => box(f0 + at, X, y + h / 2, 1.5, hw, h / 2, 'post'),
      gate: (at, x0, x1, h = TALL) => { for (const [a, e] of [[-W - 3, x0], [x1, W + 3]]) box(f0 + at, (a + e) / 2, y + h / 2, 1.5, (e - a) / 2, h / 2, 'post'); }, // a wall with one opening
      low: at => { box(f0 + at, 0, y + 0.4, 0.8, W + 3, 0.4, 'kerb'); jump('low', at); }, // leap over it
      over: at => { box(f0 + at, 0, y + 2.45, 0.8, W + 3, 1.2, 'over'); jump('over', at); }, // slide under it: the slit is 1.25 m high
      narrow: (a, e, hw = 5) => L.narrow.push({ a0: f0 + a - 34, a1: f0 + a, b1: f0 + e, b0: f0 + e + 16, hw, y }), // two buildings close in to a lane this wide
      hole: (a, e, kicks) => { holes.push([f0 + a, f0 + e]); jump('hole', a, { to: f0 + e, kicks }); }, // too wide for a leap: jump off the walls of the lane
      wallrun: (a, e, side) => { holes.push([f0 + a, f0 + e]); jump('hole', a, { to: f0 + e, kicks: [], wall: side }); L.tracks.push({ f0: f0 + a + 1, f1: f0 + e, side, y }); }, // wider still: run along the marked wall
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
  const A = roof(276, 0, r => { r.gate(48, -11, -2); r.gate(72, -15, -6); r.over(96); r.post(121, -11, 6); r.narrow(142, 254); r.hole(153, 180, [1]); r.wallrun(206, 246, -1); r.low(275); },
    [[2, 0], [48, -6], [74, -9.5], [82, -9], [118, -1], [140, 2], [154, 2.4], [180, -1], [196, -2.2], [208, -2.4], [248, -1], [276, 0]]);
  rest('start', A, 2, 0); rest('before the first wall jump', A, 100, -1); rest('before the first wall run', A, 186, 0);
  shaft(556, 66, [
    [122, r => { r.ledge('W', 0, 24, 62); r.ledge('N', -4, 22, 20); }],
    [168, r => { r.ledge('E', -9, 19, 26); r.ledge('N', 4, 19, 25); r.ledge('E', 15, 14, 25); r.carsX(20, -16, 24); }],
    [214, r => { r.pipeX(-1, 3); r.pipeF(-9, 3); r.ledge('S', 3, 19, 20); }],
    [260, r => { r.ledge('W', 0, 19, 62); r.ledge('N', -5, 22, 17); }],
    [306, r => { r.ledge('N', 0, 19, 62); r.ledge('E', -17, 22, 22); r.carsX(-20, -16, 24); }],
    [352, r => { r.across(-14, 12); r.ledge('E', 2, 18, 25); r.ledge('S', 5, 23, 22); }],
    [398, r => { r.along(-4, 10); r.ledge('W', 1, 22, 19); r.ledge('S', -10, 20, 24); }],
  ], [[76, 4.0, 4.0], [122, 6.4, -1.0], [168, 0.1, 0.4], [214, 2.1, 6.2], [260, 8.0, 7.9], [306, 7.0, 3.5], [352, 1.3, 5.3], [398, 5.7, 7.4], [454, 0, 5]]);
  cp('the first plunge', f - H - 6, 3, y + 488, 72); cp('halfway down the first plunge', f - H - 2, -3, y + 332, 78); cp('before the first gap', f - H + 2, 3, y + 148, 78);
  glide(210, 66, 16, 39, 43.5, [
    [70, r => { r.above(10, -27, -5); r.below(-4, -1, 27); r.bar(-1, 8, 27); r.post(3, 3); }],
    [100, r => { r.above(6, 7, 27); r.below(-10); r.post(-12, 3); r.bar(-4, -27, -1); }],
    [130, r => { r.above(9, -27, 3); r.below(-4.5, -27, 0); r.post(-13, 7); r.bar(5, -27, -1); }],
    [160, r => { r.above(10, -6, 27); r.below(-7, -8, 27); r.post(17, 6); r.post(7, 4); }],
    [190, r => { r.above(11); r.below(-9); r.post(-12, 7); }],
  ], [[0, 0, 0], [40, 0.0, 0.0], [70, -3.2, 0.2], [100, 0, 2.5], [130, 3, 1], [160, -2.6, -2.7], [190, 0.8, -4.3], [210, 0, 0]]);
  // ======== 2. the second roof, and a longer plunge
  const B = roof(315, 14, r => { r.gate(98, 1, 11); r.gate(122, 7, 17); r.over(146); r.gate(170, -2, 7); r.low(193); r.narrow(222, 270); r.wallrun(230, 270, 1); r.gate(296, -7, 6); r.low(314); },
    [[0, 1], [60, 3], [98, 7.5], [124, 11.5], [140, 10.5], [170, 3], [193, 1], [214, 2.2], [231, 2.4], [272, 1.5], [296, 0], [315, 0]]);
  rest('second roof', B, 62, 3); rest('before the second wall run', B, 196, 1); rest('before the leap into the glide', B, 272, 0);
  glide(194, 62, 0, 39, 42, [
    [100, r => { r.above(5, -1, 27); r.below(-13, 0, 27); r.post(6, 6); r.post(18, 5); }],
    [130, r => { r.above(11, -27, 7); r.below(-9); r.bar(-2, -27, -3); }],
    [160, r => { r.above(14); r.below(-8); r.post(-11, 4); r.post(-18, 3); }],
    [190, r => { r.above(7, -27, 10); r.below(-4, -27, 8); r.post(13, 5); r.post(-5, 5); }],
  ], [[0, 0, 0], [70, 0.0, 0.0], [100, -3.7, 0.1], [130, -4.1, 3.3], [160, -0.3, 2.5], [190, 3.5, 2.9], [194, 0, 0]], 30);
  shaft(604, 62, [
    [127, r => { r.ledge('N', 15, 24, 23); r.ledge('W', 13, 17, 23); r.ledge('E', 5, 23, 26); }],
    [168, r => { r.slotX(6, 11, 11); r.ledge('N', -6, 13, 17); r.carsX(-20, -16, 24); }],
    [214, r => { r.ledge('S', 0, 19, 62); r.ledge('W', 19, 20, 24); }],
    [260, r => { r.across(9, 13); r.ledge('E', -7, 20, 21); }],
    [306, r => { r.slotF(6, 10, 12); r.blade('W', -2, 16, 12); r.ledge('N', 13, 18, 22); r.carsX(20, -16, 24); }],
    [352, r => { r.ledge('W', 0, 21, 62); r.ledge('E', -10, 21, 22); }],
    [398, r => { r.across(10, 11); r.ledge('S', 12, 22, 21); r.ledge('S', 14, 18, 25); }],
    [444, r => { r.slotF(8, 11, 11); r.ledge('N', 8, 20, 25); r.ledge('W', 20, 23, 19); r.carsX(20, 16, 24); }],
  ], [[76, 2.0, 4.0], [122, -3.6, 0.7], [168, -4.2, 6.9], [214, -0.3, 4.7], [260, -0.4, -1.8], [306, 5.2, 0.0], [352, 3.2, 4.5], [398, 0.9, -0.6], [444, 5.5, -4.3], [502, 0, -2]]);
  cp('the long plunge', f - H + 2, -6, y + 536, 72); cp('in the long plunge', f - H + 2, 3, y + 334, 78); cp('before the second gap', f - H - 2, 0, y + 150, 88);
  glide(202, 62, 13, 39, 42.5, [
    [70, r => { r.above(10, -27, 1); r.below(-7); r.post(6, 4); }],
    [100, r => { r.above(10); r.below(-6, 1, 27); r.post(-8, 3); r.post(11, 6); }],
    [130, r => { r.above(10); r.below(-9); r.post(-16, 7); r.bar(-1, -27, -1); }],
    [160, r => { r.above(6, -5, 27); r.below(-7, -5, 27); }],
    [190, r => { r.above(8); r.below(-8, -27, -2); r.post(8, 5); r.bar(2, 4, 27); }],
  ], [[0, 0, 0], [40, 0.0, 0.0], [70, -3.0, -1.5], [100, -0.3, -2.8], [130, 2.3, -4.0], [160, 3.8, -1.5], [190, 0.3, -1.2], [202, 0, 0]]);
  // ======== 3. the last roof, with the finish on it
  const E = roof(500, 14, r => { r.gate(98, -10, -1); r.gate(122, -16, -7); r.low(146); r.over(178); r.narrow(204, 332, 4.4); r.hole(209, 256, [1, -1]); r.wallrun(284, 324, 1); r.over(348); },
    [[0, 0], [60, -3], [98, -6.5], [124, -10.5], [134, -9], [178, -1], [194, 1.5], [210, 1.9], [260, 0.5], [272, 1.8], [286, 2], [326, 1], [348, 0], [508, 0]]);
  rest('last roof', E, 62, -3); rest('before the last wall jumps', E, 182, 0); rest('last wall run', E, 262, 0); L.finish = E.af + 355; L.low = y;
  L.cps.sort((p, q) => p.f - p.y - q.f + q.y); L.count = b.col.length; L.reds = b.col.filter(c => !c.sensor && c.name !== 'tower'); L.reds.forEach((c, i) => { c.id = i; });
  // everything sorted by height, 40 m at a time: the way through the level only ever goes down
  const n = Math.ceil((60 - L.low) / 40) + 12; L.buckets = Array.from({ length: n }, () => ({ reds: [], surf: [] })); L.slot = h => Math.max(0, Math.min(n - 1, Math.floor((120 - h) / 40)));
  for (const c of L.reds) { const r = (c.hy ?? c.r ?? 1) + 7; for (let i = L.slot(c.y + r); i <= L.slot(c.y - r); i++) L.buckets[i].reds.push(c); }
  for (const s of L.surf) for (let i = L.slot(Math.max(s.ay, s.by) + 12); i <= L.slot(Math.min(s.ay, s.by) - 12); i++) L.buckets[i].surf.push(s);
  L.near = h => L.buckets[L.slot(h)];
  return L;
}
