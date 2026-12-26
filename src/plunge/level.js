// The level: twice roof, plunge, side gap, glide, then the last roof; off the second roof a small empty glide of about a second leads into the plunge. One long corridor.
// f: metres forward, x: metres to the right, y: height. z = -f. Its walls are a line drawn in (f, y) and pulled across the whole width: `surf`. Pale grey walls never end a run; everything dark does.
// The obstacles in the shafts come from the freefall game's own builder (src/builder.js): bridges, ledges, blades, slots, pipes, traffic.
import { Builder } from '../builder.js';
import { RAD, C } from './rules.js';
export const rise = (q, f) => q.ay + (f - q.af) * (q.by - q.ay) / (q.bf - q.af), reach = (q, f) => q.h0 ? q.h0 + (q.h1 - q.h0) * Math.max(0, Math.min(1, (f - q.af) / (q.bf - q.af))) : 1e3; // height of a piece of roof at f, and how far to the side it goes
export const W = 24, H = 26, MOUTH = 34; // half the width; half the depth of a shaft (52 m, the freefall game's tightest); how much deeper its mouth is where you come in from a roof
const TALL = 4.2;                                // blocks on a roof: too high for a leap at running speed, low enough to see what comes behind
const RIB = 1.1;                                 // half of how far a rib sticks out of a wall
const GREY = { walls: [1], layers: [0], metal: 1, deck: 1, joint: 1, neon: [1], holo: [1], pipes: [1], cars: [1], steamCol: 1, setback: 0, drop: 0 };
const covers = (q, x, z) => !q.mv && Math.abs(x - q.x) < (q.k ? q.ax ? q.hl : q.r : q.hx) && Math.abs(z - q.z) < (q.k ? q.ax ? q.r : q.hl : q.hz); // is this obstacle above or below that spot
const open = (a, b, max, shut) => { let best = null, from = null; for (let u = a; u <= b + 1; u += 1) { if (u <= b && !shut(u)) from ??= u; else if (from !== null) { if (!best || u - 1 - from > best[1] - best[0]) best = [from, u - 1]; from = null; } } if (!best || best[1] - best[0] < 8) return null; const m = (best[0] + best[1]) / 2, h = Math.min(max, best[1] - best[0]) / 2; return [m - h, m + h]; }; // the longest open stretch between a and b, up to max long
class Rows extends Builder { wall(s) { this.R.faces[s] = []; } } // the walls are drawn here, not by the builder
export function makeLevel() {
  const b = new Rows(9, GREY, 21), L = { surf: [], roofs: [], decks: [], narrow: [], jumps: [], floors: [], gaps: [], dives: [], shafts: [], cps: [], path: [], opens: [] }; L.openAt = u => L.opens.find(D => u > D.af && u < D.end); // opens: the downhill roofs, open to both sides
  const seg = (kind, af, ay, bf, by, nf, ny, o = {}) => { const len = Math.hypot(bf - af, by - ay), s = { kind, af, ay, bf, by, nf, ny, len, tf: (bf - af) / len, ty: (by - ay) / len, id: L.surf.length, ...o }; L.surf.push(s); return s; };
  const go = (f, y, x) => L.path.push([f, y, x]);
  const box = (f, x, y, hf, hx, hy, name = 'block', mv) => b.box(x, -y, -f, hx, hy, hf, { name, ...(mv ? { mv } : {}) });
  let f = 0, y = 0; // the back wall of the next shaft, and the height of its mouth

  // ---- a shaft: vertical, blocked at the bottom, with a gap in the front wall. X, F: metres from its middle, right and forward. d: metres below its mouth
  const shaft = (len, gap, rows, line, lead = 0, hidden = '') => { // lead: this much more room before the first row, for where you come in fast
    len += lead; rows = rows.map(([d, make]) => [d + lead, make]); line = line.map(([d, X, F]) => [d + lead, X, F]);
    const mouth = MOUTH, top = y, floor = y - len, c = f + H, front = f + 2 * H, S = { f0: f, f1: front, c, top, floor, len, gap, mouth, line, rows: [] };
    b.d = -top; b.room(len, 0, -c, W, H, 'NESW', {});
    const put = (d, make) => { const n = b.col.length; make({
      across: (F, w, o) => b.bridge(d, 'x', -c - F, w, o), along: (X, w, o) => b.bridge(d, 'z', X, w, o), pipeX: (F, r) => b.pipe(d, 'x', -c - F, r), pipeF: (X, r) => b.pipe(d, 'z', X, r),
      ledge: (side, at, out, w) => b.ledge(d, side, side === 'E' || side === 'W' ? -c - at : at, out, w), blade: (side, at, out, h, o) => b.blade(d, side, side === 'E' || side === 'W' ? -c - at : at, out, h, o),
      carsX: (F, sp, step, o) => b.lane(d, 'x', -c - F, sp, step, o), carsF: (X, sp, step, o) => b.lane(d, 'z', X, sp, step, o), slotX: (F, g, w) => b.slot(d, 'x', -c - F, g, { w }), slotF: (X, g, w) => b.slot(d, 'z', X, g, { w }),
    }); S.rows.push({ d, col: b.col.slice(n).filter(q => !q.sensor) }); };
    for (const [d, make] of rows) put(d, make);
    // between two rows dark ribs on the walls, so that no wall is a free way down: wherever the row above leaves a wall open. Behind it you could not see them, and could not come along there either.
    // hidden: the few that a player further away would still see too late (row and wall; the test `views` names them), left out
    for (let k = 0; k + 1 < rows.length; k++) { const y = top - rows[k][0] * 0.32 - rows[k + 1][0] * 0.68;
      for (const [wall, fb, s] of [['W', 0, -1], ['E', 0, 1], ['S', 1, -1], ['N', 1, 1]]) { if (hidden.split(' ').includes(k + wall)) continue; const w = fb ? W : H, q = open(-w + 1, w - 1, 24, u => S.rows[k].col.some(o => [2, 5, 8, 11].some(e => fb ? covers(o, u, -c - s * (H - e)) : covers(o, s * (W - e), -c - u)))); if (!q) continue;
        const u = (q[0] + q[1]) / 2, h = (q[1] - q[0]) / 2; if (fb) box(c + s * (H - RIB), u, y, RIB, h, 1, 'rib'); else box(c + u, s * (W - RIB), y, h, RIB, 1, 'rib'); b.col.at(-1).tag = k + wall; } }
    seg('wall', f, top, f, floor, 1, 0);
    seg('wall', front + mouth, top + 95, front + mouth, top + 6, -1, 0); seg('wall', front + mouth, top + 6, front, top - 130, -Math.cos(Math.atan(mouth / 136)), Math.sin(Math.atan(mouth / 136)));
    seg('wall', front, top - 130, front, floor + gap, -1, 0);
    for (const [d, X, F] of line) go(c + F, top - d, X);
    L.floors.push(seg('floor', f, floor, front, floor, 0, 1));
    L.shafts.push(S); f = front; y = floor; return S;
  };
  // ---- a glide: the gap, then a corridor going down at the angle of open wings, with a floor and a ceiling. s: metres along its middle line, X: right, h: metres above the middle line
  const glide = (len, gap, free, low, high, rows, line, o = {}) => {
    const c = Math.cos(40 * RAD), k = Math.sin(40 * RAD), y0 = y + gap * 0.46, G = { f0: f, y0, gap, len, floor: y, line, rows: [], ...o, at: (s, h = 0) => [f0 + s * c, y0 - s * k + h] }, f0 = f, floor = y;
    const end = f + len * c, a = low * RAD, q = high * RAD, fl = u => floor - (u - f0) * Math.tan(a), ce = u => floor + gap - (u - f0) * Math.tan(q), short = end - (o.sky || 34); // the ceiling ends a little sooner, so the roof comes into view
    G.low = fl; G.high = ce; G.end = end; G.open = short;
    seg('wall', f0, y, end, fl(end), Math.sin(a), Math.cos(a)); seg('wall', f0, ce(f0), short, ce(short), -Math.sin(q), -Math.cos(q)); seg('wall', short, ce(short), short, ce(short) + 120, 1, 0, { end: true });
    for (const s of [-1, 1]) box(f0 + 1.5, s * (free + W + 4) / 2, y + gap / 2, 1.5, (W + 4 - free) / 2, gap / 2 + 2, 'post'); // the gap is narrower than the shaft
    for (const [s, make] of rows) { const n = b.col.length, [rf, ry] = G.at(s); make({
      above: (h, x0 = -W - 3, x1 = W + 3) => { const t = ce(rf) + 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (t - ry - h) / 2, 'beam'); }, // from the ceiling down to h
      below: (h, x0 = -W - 3, x1 = W + 3) => { const t = fl(rf) - 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (ry + h - t) / 2, 'beam'); }, // from the floor up to h
      post: (x, hw) => box(rf, x, (fl(rf) + ce(rf)) / 2, 2, hw, (ce(rf) - fl(rf)) / 2 + 6, 'post'),
      bar: (h, x0 = -W - 3, x1 = W + 3, hy = 2) => box(rf, (x0 + x1) / 2, ry + h, 2, (x1 - x0) / 2, hy, 'beam'),
    }); G.rows.push({ s, col: b.col.slice(n) }); }
    for (let k = 0; k + 1 < rows.length; k++) { const [rf] = G.at((rows[k][0] + rows[k + 1][0]) / 2), [pf] = G.at(rows[k][0]), lo = fl(rf), hi = ce(rf), shift = lo - fl(pf); // ribs on both side walls, where the row before leaves them open
      for (const s of [-1, 1]) { const q = open(lo, hi, 34, u => G.rows[k].col.some(q => [2, 5, 8].some(e => Math.abs(s * (W - e) - q.x) < q.hx && Math.abs(u - shift - q.y) < q.hy))); if (q) box(rf, s * (W - RIB), (q[0] + q[1]) / 2, 1, RIB, (q[1] - q[0]) / 2, 'rib'); } }
    for (const [s, X, h] of line) { const [pf, py] = G.at(s, h); go(pf, py, X); }
    G.n = L.decks.length; L.gaps.push(G); f = end; y = fl(end); return G;
  };
  // ---- the small glide off a roof, into the shaft behind it: nothing in it, open above. Below you a pale slope, `from` metres under the edge you leap from
  const small = (len, from) => {
    const c = Math.cos(40 * RAD), k = Math.sin(40 * RAD), f0 = f, y0 = y, floor = y - from, a = 39 * RAD, end = f + len * c, low = u => floor - (u - f0) * Math.tan(a);
    seg('wall', f0, y, f0, floor, 1, 0); seg('wall', f0, floor, end, low(end), Math.sin(a), Math.cos(a)); go(end, y0 - len * k, 0);
    L.dives.push({ dive: true, f0, y0, floor, len, end, low, rows: [], line: [[0, 0, 0], [len, 0, 0]], n: L.decks.length, at: (s, h = 0) => [f0 + s * c, y0 - s * k + h] }); f = end; y = low(end);
  };
  // ---- a roof in the open, all the way across, then the mouth of the next shaft. at: metres from its start, X: right. Everything on it is dark and ends the run, except the walls of the narrow stretch
  const roof = (len, drop, make, line) => {
    const n = L.decks.length, f0 = f, D = { af: f, ay: y - drop, by: y - drop, bf: f + len, y: () => D.ay, n, jumps: [], line }, holes = []; if (drop) seg('wall', f, y, f, y - drop, 1, 0); y -= drop; L.decks.push(D);
    const jump = (kind, at, o = {}) => D.jumps.push({ kind, f: f0 + at, n, ...o });
    make({
      post: (at, X, hw, h = TALL) => box(f0 + at, X, y + h / 2, 1.5, hw, h / 2, 'post'),
      gate: (at, x0, x1, h = TALL) => { for (const [a, e] of [[-W - 3, x0], [x1, W + 3]]) box(f0 + at, (a + e) / 2, y + h / 2, 1.5, (e - a) / 2, h / 2, 'post'); }, // a wall with one opening
      low: at => { box(f0 + at, 0, y + 0.4, 0.8, W + 3, 0.4, 'kerb'); jump('low', at); }, // leap over it
      over: at => { box(f0 + at, 0, y + 2.85, 0.8, W + 3, 1.6, 'over'); jump('over', at); }, // slide under it: the slit is 1.25 m high
      wall: (s, a, e, hw = 4.4, in_ = 34) => L.narrow.push({ s, a0: f0 + a - in_, a1: f0 + a, b1: f0 + e, b0: f0 + e + 16, hw, y }), // on this side a building stands this close. The other side stays open
      hole: (a, e, way) => { holes.push([f0 + a, f0 + e]); jump('hole', a, { to: f0 + e, way }); },
      rib: (s, at, hw = 4.4) => box(f0 + at, s * (hw - 0.75), y + 3, 0.8, 0.75, 8, 'rib'), // on that building: jump off before it // too wide for a leap: over it you need the walls. way: how the test player does it, a list of [side, seconds it runs there before it jumps off (none: to the end)]
    });
    for (const [a, e] of [...holes, [f0 + len]]) { // the pieces of roof between the holes
      L.roofs.push(seg('roof', n || f ? f : -40, y, a, y, 0, 1, { n })); if (e === undefined) { f = a; continue; }
      seg('wall', a, y, a, y - 12, 1, 0, { lip: true }); seg('wall', e, y, e, y - 12, -1, 0, { lip: true }); L.floors.push(seg('floor', a, y - 12, e, y - 12, 0, 1, { hole: true })); f = e;
    }
    for (const [at, X] of line) go(f0 + at, y + 1, X); return D;
  };
  // ---- the downhill roof: pieces of roof, each lower than the last, open to both sides. parts: { len, down: degrees, w: [half the width at its start, at its end] } or { gap: metres, drop }, with `walls` where it takes a wall jump: [side, from, to (metres from its edge), how far out]
  const downhill = (drop, parts, make, line, after = 0) => { // after: the open air goes on this far behind its last edge
    const n = L.decks.length, f0 = f, D = { af: f, ay: y - drop, n, jumps: [], line, fast: true, pieces: [], y: u => { const P = D.pieces, q = P.find(q => u <= q.bf) || P.at(-1); if (u >= q.af || q === P[0]) return rise(q, u); const p = P[P.indexOf(q) - 1]; return p.by + (q.ay - p.by) * (u - p.bf) / (q.af - p.bf); } };
    seg('wall', f, y, f, y - drop, 1, 0); y -= drop; L.decks.push(D); L.opens.push(D); let last = null;
    for (const p of parts) {
      if (p.gap) { const a = f, e = f + p.gap; seg('wall', a, y, a, y - 60, 1, 0, { lip: true, h: last.h1 }); D.jumps.push({ kind: p.walls ? 'hole' : 'gap', f: a, to: e, n, way: p.way }); for (const [s, from, to, hw] of p.walls || []) L.narrow.push({ s, a0: a + from - 16, a1: a + from, b1: a + to, b0: a + to + 0.1, hw, out: hw + 8, y, open: true, n }); y -= p.drop; f = e; seg('wall', e, y, e, y - 60, -1, 0, { lip: true, h: 0 }); last = null; continue; }
      const s = p.down * RAD, q = seg('roof', f, y, f + p.len, y - p.len * Math.tan(s), Math.sin(s), Math.cos(s), { n, slope: s, h0: p.w[0], h1: p.w[1] }); L.roofs.push(q); D.pieces.push(q); if (!last && D.pieces.length > 1) L.surf.at(-2).h = q.h0; last = q; f = q.bf; y = q.by;
    }
    D.bf = f; D.by = y; D.end = f + after; const at = u => [f0 + u, D.y(f0 + u)], wide = u => reach(D.pieces.find(q => f0 + u <= q.bf), f0 + u);
    make({
      post: (u, x0, x1, h = TALL) => { const [a, b] = at(u); box(a, (x0 + x1) / 2, b + h / 2 - 0.5, 1.5, (x1 - x0) / 2, h / 2 + 0.5, 'post'); },
      gate: (u, x0, x1, h = TALL) => { const [a, b] = at(u), w = wide(u); for (const [l, r] of [[-w, x0], [x1, w]]) if (r > l) box(a, (l + r) / 2, b + h / 2 - 0.5, 1.5, (r - l) / 2, h / 2 + 0.5, 'post'); }, // from edge to edge, with one opening
      over: u => { const [a, b] = at(u), w = wide(u); box(a, 0, b + 2.45, 0.8, w, 1.2, 'over'); for (const s of [-1, 1]) box(a, s * (w + 0.4), b - 1, 0.8, 0.4, 4.65, 'post'); D.jumps.push({ kind: 'over', f: a, n, w }); },
      rib: (s, u, hw = 4.4) => { const [a, b] = at(u); box(a, s * (hw - 0.75), b + 3, 0.8, 0.75, 8, 'rib'); },
    }); D.jumps.sort((p, q) => p.f - q.f);
    for (const [u, X] of line) go(f0 + u, D.y(f0 + u) + 1, X); return D;
  };
  L.half = (u, s) => { if (!s) return Math.min(L.half(u, -1), L.half(u, 1)); for (const q of L.narrow) if (q.s === s && u > q.a0 && u < q.b0) { const o = q.out || W; return u < q.a1 ? o + (q.hw - o) * (u - q.a0) / (q.a1 - q.a0) : u > q.b1 ? q.hw + (o - q.hw) * (u - q.b1) / (q.b0 - q.b1) : q.hw; } return L.openAt(u) ? 400 : W; }; // half the width at f: to the wall on side s, or to the nearer one
  const cp = (name, at, x, h, v) => L.cps.push({ name, f: at, x, y: h, v, dir: 90 * RAD }), rest = (name, D, at, x, v = C.run) => L.cps.push({ name, f: D.af + at, x, y: D.y(D.af + at) + C.mid, v, dir: 0, roof: D.n });

  // ======== 1. the first roof, and the first plunge
  const A = roof(407, 0, r => { r.gate(59, -11, -2); r.gate(89, -15, -6); r.over(119); r.post(150, -11, 6); r.wall(1, 187, 245); r.hole(198, 239, [[1]]); r.wall(-1, 270, 330); r.wall(1, 320, 362, 6.5, 14); r.hole(280, 343, [[-1, 0.3], [1]]); r.rib(-1, 328); r.low(405); },
    [[2, 0], [59, -6], [92, -9.5], [102, -9], [146, -1], [173, 1.5], [191, 2], [243, 1], [267, -1.5], [284, -2], [354, 0], [407, 0]]);
  rest('start', A, 2, 0); rest('before the first hole', A, 124, -1); rest('before the wide hole', A, 244, 0);
  shaft(1130, 66, [
    [122, r => { r.pipeX(-9, 3); r.pipeF(12, 3); r.ledge('N', -5, 22, 18); }],
    [174, r => { r.ledge('E', 0, 18, 62); r.ledge('E', 8, 22, 23); r.carsX(20, -16, 24); }],
    [226, r => { r.slotF(-9, 11, 13); r.ledge('S', -1, 13, 25); }],
    [278, r => { r.slotX(-1, 11, 12); r.ledge('W', 13, 19, 23); }],
    [330, r => { r.ledge('E', 0, 23, 62); r.ledge('S', -18, 24, 22); r.carsX(20, -16, 24); }],
    [382, r => { r.ledge('W', 0, 22, 62); r.blade('S', 6, 15, 12); }],
    [434, r => { r.slotX(2, 12, 12); r.ledge('N', 2, 18, 18); }],
    [486, r => { r.ledge('E', 0, 18, 62); r.ledge('N', -7, 17, 26); r.carsX(20, -16, 24); }],
    [538, r => { r.ledge('S', 0, 30, 62); r.ledge('W', 4, 23, 26); }],
    [590, r => { r.along(9, 15); r.ledge('E', 5, 19, 26); }],
    [642, r => { r.slotX(2, 11, 12); r.blade('N', -15, 14, 12); }],
    [694, r => { r.ledge('W', 0, 22, 62); r.ledge('S', -6, 24, 17); }],
    [746, r => { r.across(1, 10); r.ledge('E', -14, 23, 21); }],
    [798, r => { r.ledge('E', 0, 27, 62); r.ledge('W', -13, 24, 22); }],
    [850, r => { r.slotX(3, 11, 11); r.ledge('N', -3, 14, 20); r.ledge('S', -13, 24, 25); }],
    [902, r => { r.ledge('S', 0, 22, 62); r.ledge('W', -4, 18, 17); }],
    [954, r => { r.slotF(4, 11, 9); r.ledge('W', 15, 17, 18); }],
  ], [[70, 4.0, 4.0], [122, 1.8, -1.8], [174, -3.3, -0.1], [226, -9.6, 1.8], [278, -8.2, -2.7], [330, -3.6, -4.3], [382, 2.8, -4.9], [434, 6.4, -0.6], [486, 2.7, 2.9], [538, 2.8, 7.7], [590, -2.7, 8.1], [642, -3.2, 2.1], [694, 1.7, 3.9], [746, -1.4, 9.6], [798, -7.8, 8.7], [850, -8.4, 2.9], [902, -1.8, 3.4], [954, 1.8, -0.2], [1028, 0, 3]], 0, '14E');
  cp('the first plunge', f - H + 2, -9, y + 1062, 72); cp('the first plunge, 184 m down', f - H - 2, 12, y + 946, 95); cp('the first plunge, 340 m down', f - H + 6, 0, y + 790, 95); cp('the first plunge, 456 m down', f - H + 6, 0, y + 674, 95); cp('the first plunge, 548 m down', f - H + 2, 0, y + 582, 95); cp('the first plunge, 704 m down', f - H + 10, -6, y + 426, 95); cp('the first plunge, 860 m down', f - H - 2, 0, y + 270, 95); cp('before the first gap', f - H - 6, -9, y + 166, 95);
  glide(262, 66, 16, 39, 42.8, [ // you are 40% faster here than in the other glides, so the same obstacles stand 40% further apart
    [70, r => { r.above(10, -27, -5); r.below(-4, -1, 27); r.bar(-1, 8, 27); r.post(3, 3); }],
    [112, r => { r.above(6, 7, 27); r.below(-10); r.post(-12, 3); r.bar(-7, -27, -1); }],
    [154, r => { r.above(7.6, -27, 2); r.below(-1.4, -27, 1); r.post(-15, 8); r.bar(6.3, -27, -3); }],
    [196, r => { r.above(10, -6, 27); r.below(-7, -8, 27); r.post(17, 6); r.post(7, 4); }],
    [238, r => { r.above(11); r.below(-9); r.post(-12, 7); }],
  ], [[0, 0, 0], [40, 0, 0], [70, -4, 1], [112, 2, 3], [154, 5, 2.5], [196, -1, 2.5], [238, -1, 2.5], [262, 0, 0]], { v: 72, sky: 60, auto: 134 });
  // ======== 2. the second roof, and a longer plunge
  const B = downhill(3, [{ len: 128, down: 6, w: [30, 13] }, { gap: 22, drop: 4 }, { len: 94, down: 8, w: [12.5, 11] }, { gap: 62, drop: 5, walls: [[1, -6, 50, 4.4], [-1, 40, 69, 8]], way: [[1, 0.25], [-1]] }, { len: 74, down: 10, w: [10.5, 10] }, { len: 10, down: 15, w: [10, 9.8] }, { len: 10, down: 20, w: [9.8, 9.5] }, { len: 54, down: 25, w: [9.5, 9] }],
    r => { r.over(102); r.post(211, -2, 5); r.rib(1, 292); r.gate(369, -7, 2); r.post(417, -9.4, -5, 17); r.post(434, 5, 9.2, 17); }, // the beam comes first: anything behind one is hidden by it. The two stacks on the way to the leap are tall, so you see them over the crest
    [[0, 0], [60, 0], [102, 0], [124, -1], [158, -5], [211, -6.8], [234, 0], [248, 1.5], [306, 0], [332, -2], [369, -2.5], [400, 0], [454, 0]]);
  rest('second roof', B, 34, 0, 72); rest('before the wall jump', B, 172, -6.8, 72); rest('before the sprint', B, 314, -2.5, 72);
  small(90, 30);
  shaft(1550, 62, [
    [127, r => { r.ledge('S', 0, 30, 62); r.blade('N', -10, 13, 12); }],
    [179, r => { r.slotF(-1, 11, 10); r.blade('W', 14, 16, 12); r.carsX(20, 16, 24); }],
    [231, r => { r.ledge('N', 0, 19, 62); r.ledge('W', -7, 19, 19); }],
    [283, r => { r.slotF(6, 11, 11); r.blade('E', -8, 18, 12); }],
    [335, r => { r.ledge('S', 0, 29, 62); r.blade('E', 5, 15, 12); r.carsX(20, -16, 24); }],
    [387, r => { r.along(0, 13); r.ledge('W', 10, 22, 25); }],
    [439, r => { r.ledge('S', 0, 23, 62); r.ledge('E', 19, 14, 21); }],
    [491, r => { r.ledge('S', 0, 22, 62); r.ledge('E', -4, 16, 25); r.carsX(20, 16, 24); }],
    [543, r => { r.ledge('N', 0, 24, 62); r.ledge('W', 5, 15, 24); }],
    [595, r => { r.slotF(-2, 11, 10); r.ledge('E', -16, 16, 22); r.ledge('E', -4, 13, 18); }],
    [647, r => { r.ledge('S', 0, 25, 62); r.ledge('W', -8, 13, 21); }],
    [699, r => { r.across(9, 13); r.ledge('N', -7, 24, 25); r.ledge('N', 16, 21, 23); }],
    [751, r => { r.slotF(-1, 14, 10); r.ledge('E', -13, 16, 18); }],
    [803, r => { r.ledge('N', 0, 18, 62); r.ledge('S', 2, 21, 27); }],
    [855, r => { r.slotF(8, 11, 11); r.ledge('W', -18, 22, 25); r.carsX(20, 16, 24); }],
    [907, r => { r.across(-8, 15); r.ledge('E', -17, 14, 17); }],
    [959, r => { r.ledge('W', 0, 28, 62); r.ledge('N', -2, 23, 24); }],
    [1011, r => { r.across(3, 13); r.ledge('N', 13, 22, 20); r.carsX(20, -16, 24); }],
    [1063, r => { r.slotF(-6, 11, 11); r.ledge('S', 17, 14, 15); }],
    [1115, r => { r.ledge('W', 0, 28, 62); r.ledge('E', -15, 14, 24); }],
    [1167, r => { r.slotF(9, 10, 10); r.ledge('N', 16, 16, 20); r.carsX(20, 16, 24); }],
    [1219, r => { r.pipeX(-5, 3); r.pipeF(15, 3); r.ledge('E', -17, 23, 18); }],
    [1271, r => { r.ledge('W', 0, 22, 62); r.ledge('N', -5, 22, 25); }],
    [1323, r => { r.slotF(9, 12, 11); r.blade('E', 5, 14, 12); }],
    [1375, r => { r.ledge('S', 0, 20, 62); r.ledge('N', 14, 14, 23); r.ledge('E', 8, 17, 19); }],
  ], [[75, 2.0, 4.0], [127, 4.9, 7.5], [179, -0.1, 7.4], [231, -0.7, 2.3], [283, 5.2, 2.6], [335, 4.4, 9.0], [387, 10.6, 10.2], [439, 7.8, 5.9], [491, 3.7, 2.8], [543, 4.8, -2.0], [595, -0.7, -2.7], [647, 3.4, 2.4], [699, 6.1, -3.0], [751, -0.2, -1.8], [803, 1.3, 1.2], [855, 6.7, -1.4], [907, 8.7, 3.3], [959, 10.7, -1.1], [1011, 10.2, -7.4], [1063, 14.8, -3.4], [1115, 14.7, 2.4], [1167, 9.7, 0.9], [1219, 6.1, 4.4], [1271, 11.0, 5.9], [1323, 7.6, 0.3], [1375, 1.2, -1.3], [1448, 0, 3]], 30, '9N 12N 14N 18N 18E 20N 23N');
  cp('the long plunge', f - H + 6, -3, y + 1482, 72); cp('the long plunge, 247 m down', f - H + 6, 9, y + 1303, 95); cp('the long plunge, 397 m down', f - H - 2, -6, y + 1153, 95); cp('the long plunge, 501 m down', f - H - 10, -3, y + 1049, 95); cp('the long plunge, 657 m down', f - H - 10, -6, y + 893, 95); cp('the long plunge, 761 m down', f - H + 2, 6, y + 789, 95); cp('the long plunge, 917 m down', f - H - 12, 12, y + 633, 95); cp('the long plunge, 1021 m down', f - H + 4, 18, y + 529, 95); cp('the long plunge, 1183 m down', f - H + 2, 6, y + 367, 95); cp('the long plunge, 1281 m down', f - H - 2, -9, y + 269, 95); cp('before the second gap', f - H - 6, -9, y + 165, 95);
  glide(262, 62, 13, 39, 42.2, [ // as fast as the first one
    [70, r => { r.above(9.5, -27, -1); r.below(-7.8); r.post(6, 4); }],
    [112, r => { r.above(12.1); r.below(-4.8, 3, 27); r.post(-9, 3); r.post(11, 6); }],
    [154, r => { r.above(10); r.below(-11.3); r.post(-19, 6); r.bar(-0.7, -27, -1); }],
    [196, r => { r.above(6, -5, 27); r.below(-7, -5, 27); }],
    [238, r => { r.above(8); r.below(-8, -27, -2); r.post(8, 5); r.bar(2, 4, 27); }],
  ], [[0, 0, 0], [40, 0, 0], [70, -2, 0], [112, -0.5, 0], [154, 3, 0], [196, 0, -0.5], [238, -1, -0.5], [262, 0, 0]], { v: 72, sky: 60, auto: 134 });
  // ======== 3. the last roof: the fastest. It ends in a steep sprint and a leap through the gate that hangs in the air behind its edge
  const E = downhill(3, [{ len: 140, down: 8, w: [30, 13] }, { gap: 20, drop: 4.5 }, { len: 114, down: 14, w: [12.5, 11.5] }, { gap: 62, drop: 6, walls: [[-1, -6, 50, 4.4], [1, 40, 69, 8]], way: [[-1, 0.25], [1]] }, { len: 130, down: 16, w: [11.5, 11] }, { gap: 54, drop: 7, walls: [[1, -6, 50, 4.4]], way: [[1]] }, { len: 74, down: 18, w: [11, 10.5] }, { len: 10, down: 22, w: [10.5, 10.3] }, { len: 10, down: 27, w: [10.3, 10] }, { len: 90, down: 32, w: [10, 9] }],
    r => { r.gate(104, 2, 11); r.post(228, 1, 6); r.rib(-1, 316); r.over(406); r.post(594, -10, -4, 9); r.post(650, -9.6, -3.5, 17); r.post(674, 4, 9.3, 17); },
    [[0, 0], [60, 3], [104, 6.5], [140, 1], [164, 0], [190, -4], [228, -5], [254, -2], [274, -1.5], [336, 0], [406, 0], [450, 1.5], [466, 1.5], [524, 0], [564, 2], [594, 3], [624, 1], [650, 0.5], [674, 0], [714, 0]], 420);
  rest('last roof', E, 34, 0, 72); rest('before the wide hole in the last roof', E, 232, -4, 72); rest('before the last hole', E, 412, 0, 72); rest('before the last sprint', E, 546, 0, 72);
  L.goal = { f: E.bf + 50, hw: 14, low: E.by - 27, high: E.by - 2 }; L.finish = L.goal.f; L.low = L.goal.low; E.jumps.push({ kind: 'gap', f: E.bf, to: L.finish, n: E.n, last: true });
  L.cps.sort((p, q) => p.f - p.y - q.f + q.y); L.count = b.col.length; L.reds = b.col.filter(c => !c.sensor && c.name !== 'tower'); L.reds.forEach((c, i) => { c.id = i; });
  // everything sorted by height, 40 m at a time: the way through the level only ever goes down
  const n = Math.ceil((60 - L.low) / 40) + 12; L.buckets = Array.from({ length: n }, () => ({ reds: [], surf: [] })); L.slot = h => Math.max(0, Math.min(n - 1, Math.floor((120 - h) / 40)));
  for (const c of L.reds) { const r = (c.hy ?? c.r ?? 1) + 7; for (let i = L.slot(c.y + r); i <= L.slot(c.y - r); i++) L.buckets[i].reds.push(c); }
  for (const s of L.surf) for (let i = L.slot(Math.max(s.ay, s.by) + 12); i <= L.slot(Math.min(s.ay, s.by) - 12); i++) L.buckets[i].surf.push(s);
  L.near = h => L.buckets[L.slot(h)];
  return L;
}
