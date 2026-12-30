// The level: twice roof, plunge, side gap, glide, then the last roof. One long corridor.
// f: metres forward, x: metres to the right, y: height. z = -f. Its walls are a line drawn in (f, y) and pulled across the whole width: `surf`. Pale grey walls never end a run; everything dark does.
// The obstacles in the shafts come from the freefall game's own builder (src/builder.js): bridges, ledges, blades, slots, pipes, traffic.
import { Builder } from '../builder.js';
import { RAD, C } from './rules.js';
export const rise = (q, f) => q.ay + (f - q.af) * (q.by - q.ay) / (q.bf - q.af), reach = (q, f) => q.h0 ? q.h0 + (q.h1 - q.h0) * Math.max(0, Math.min(1, (f - q.af) / (q.bf - q.af))) : 1e3; // height of a piece of roof at f, and how far to the side it goes
export const EDGE = 30;                          // a glide is open to the city on one side: that far out its floor and ceiling end. The wind turns you back before that (`C.wind` in rules.js)
export const W = 24, H = 26, OUT = 24, MOUTH = 16, RIM = 12; // half the width; half the depth of a shaft (52 m, the freefall game's tightest); how far in front of the roof's edge it starts, so that slow and fast leaps come down in its middle; how much deeper it is at the top on the far side; how far below the roof its far rim lies, so you look over it at the city
const TALL = 4.2;                                // blocks on a roof: too high for a leap, low enough to see what comes behind
const RIB = 1.1;                                 // half of how far a rib sticks out of a wall
const GREY = { walls: [1], layers: [0], metal: 1, deck: 1, joint: 1, neon: [1], holo: [1], pipes: [1], cars: [1], steamCol: 1, setback: 0, drop: 0 };
const covers = (q, x, z) => !q.mv && Math.abs(x - q.x) < (q.k ? q.ax ? q.hl : q.r : q.hx) && Math.abs(z - q.z) < (q.k ? q.ax ? q.r : q.hl : q.hz); // is this obstacle above or below that spot
const open = (a, b, max, shut) => { let best = null, from = null; for (let u = a; u <= b + 1; u += 1) { if (u <= b && !shut(u)) from ??= u; else if (from !== null) { if (!best || u - 1 - from > best[1] - best[0]) best = [from, u - 1]; from = null; } } if (!best || best[1] - best[0] < 8) return null; const m = (best[0] + best[1]) / 2, h = Math.min(max, best[1] - best[0]) / 2; return [m - h, m + h]; }; // the longest open stretch between a and b, up to max long
class Rows extends Builder { wall(s) { this.R.faces[s] = []; } } // the walls are drawn here, not by the builder
export function makeLevel() {
  const b = new Rows(9, GREY, 21), L = { surf: [], roofs: [], decks: [], narrow: [], jumps: [], floors: [], gaps: [], shafts: [], cps: [], path: [], opens: [] }; L.openAt = u => L.opens.find(D => u > D.af && u < D.end); // opens: the downhill roofs, open to both sides
  const seg = (kind, af, ay, bf, by, nf, ny, o = {}) => { const len = Math.hypot(bf - af, by - ay), s = { kind, af, ay, bf, by, nf, ny, len, tf: (bf - af) / len, ty: (by - ay) / len, id: L.surf.length, ...o }; L.surf.push(s); return s; };
  const go = (f, y, x) => L.path.push([f, y, x]);
  const box = (f, x, y, hf, hx, hy, name = 'block', mv) => b.box(x, -y, -f, hx, hy, hf, { name, ...(mv ? { mv } : {}) });
  let f = 0, y = 0; // the back wall of the next shaft, and the height of its mouth

  // ---- a shaft: vertical, blocked at the bottom, with a gap in the front wall. X, F: metres from its middle, right and forward. d: metres below its mouth
  const maker = (b, d, c) => ({ // everything that can stand in a shaft, d metres down, around its middle c
      across: (F, w, o) => b.bridge(d, 'x', -c - F, w, o), along: (X, w, o) => b.bridge(d, 'z', X, w, o), pipeX: (F, r) => b.pipe(d, 'x', -c - F, r), pipeF: (X, r) => b.pipe(d, 'z', X, r),
      ledge: (side, at, out, w) => b.ledge(d, side, side === 'E' || side === 'W' ? -c - at : at, out, w), blade: (side, at, out, h, o) => b.blade(d, side, side === 'E' || side === 'W' ? -c - at : at, out, h, o),
      carsX: (F, sp, step, o) => b.lane(d, 'x', -c - F, sp, step, o), carsF: (X, sp, step, o) => b.lane(d, 'z', X, sp, step, o), slotX: (F, g, w) => b.slot(d, 'x', -c - F, g, { w }), slotF: (X, g, w) => b.slot(d, 'z', X, g, { w }),
    });
  // between two rows dark ribs on the walls, so that no wall is a free way down: wherever the row above leaves a wall open. Behind it you could not see them, and could not come along there either.
  // hidden: the few that a player further away would still see too late (row and wall; the test `views` names them), left out
  const ribs = (rows, P, hidden, most = 24, low = 0.68) => { const { w: W, h: H, c } = P; for (let k = 0; k + 1 < rows.length; k++) { const y = P.zero - rows[k].d * (1 - low) - rows[k + 1].d * low;
      for (const [wall, fb, s] of [['W', 0, -1], ['E', 0, 1], ['S', 1, -1], ['N', 1, 1]]) { if (hidden.split(' ').includes(k + wall)) continue; const w = fb ? W : H, q = open(-w + 1, w - 1, most, u => rows[k].col.some(o => [2, 5, 8, 11].some(e => e < (fb ? H : W) && (fb ? covers(o, u, -c - s * (H - e)) : covers(o, s * (W - e), -c - u))))); if (!q) continue;
        const u = (q[0] + q[1]) / 2, h = (q[1] - q[0]) / 2; if (fb) box(c + s * (H - RIB), u, y, RIB, h, 1, 'rib'); else box(c + u, s * (W - RIB), y, h, RIB, 1, 'rib'); b.col.at(-1).tag = k + wall; } } };
  const slope = (a, h, s) => { const l = Math.hypot(a, h); return [s * h / l, a / l]; };
  const shaft = (len, gap, rows, line, lead = 0, hidden = '') => { // lead: this much more room before the first row, for where you come in fast
    len += lead; rows = rows.map(([d, make]) => [d + lead, make]); line = line.map(([d, X, F]) => [d + lead, X, F]);
    const mouth = MOUTH, top = y, edge = f; f += OUT; const floor = y - len, c = f + H, front = f + 2 * H, S = { edge, f0: f, f1: front, c, top, floor, len, gap, mouth, line, rows: [] };
    b.d = -top; b.room(len, 0, -c, W, H, 'NESW', {});
    const P = { top, floor, zero: top, f0: f, f1: front, c, w: W, h: H, rows: S.rows }; S.parts = [P]; S.at = () => P;
    for (const [d, make] of rows) { const n = b.col.length; make(maker(b, d, c)); S.rows.push({ d, col: b.col.slice(n).filter(q => !q.sensor) }); }
    ribs(S.rows, P, hidden);
    L.decks.at(-1).dive = true; seg('wall', edge, top, f, top - 130, ...slope(OUT, 130, 1)); seg('wall', f, top - 130, f, floor, 1, 0);
    seg('wall', front + mouth, top - RIM, front, top - 130, ...slope(mouth, 130 - RIM, -1));
    seg('wall', front, top - 130, front, floor + gap, -1, 0);
    for (const [d, X, F] of line) go(c + F, top - d, X);
    L.floors.push(seg('floor', f, floor, front, floor, 0, 1));
    L.shafts.push(S); f = front; y = floor; return S;
  };
  // ---- a shaft in two halves. Above: `up` = { w, h: half its width and depth, rows: a few huge blocks, each [from, to (metres down), x from, x to, F from, F to] }. Then a dark slab, `hole` = { d: how far down, thick, F: its middle, half }.
  // Below: `low` = { w, h, rows as in a shaft, F from its own middle, hidden }, right under the hole. line: metres down, X, and F from the middle of the upper half, all the way
  const well = (len, gap, up, hole, low, line) => {
    const top = y, edge = f, f0 = f + OUT, c = f0 + up.h, front = f0 + 2 * up.h, c2 = c + hole.F, floor = y - len, a = c2 - low.h, e = c2 + low.h, under = top - hole.d - hole.thick, S = { edge, f0, f1: front, c, top, floor, len, gap, mouth: MOUTH, line, rows: [], hole };
    const P = { top, floor: under, zero: top, f0, f1: front, c, w: up.w, h: up.h, rows: [] }, Q = { top: under, floor, zero: top, f0: a, f1: e, c: c2, w: low.w, h: low.h, rows: [] }; S.parts = [P, Q]; S.at = h => h > under ? P : Q;
    const block = (d0, d1, x0, x1, F0, F1, name = 'block') => { const o = (v, m) => Math.abs(v) >= m ? Math.sign(v) * (m + 4) : v, [l, r, n, k] = [o(x0, up.w), o(x1, up.w), o(F0, up.h), o(F1, up.h)]; box(c + (n + k) / 2, (l + r) / 2, top - (d0 + d1) / 2, (k - n) / 2, (r - l) / 2, (d1 - d0) / 2, name); }; // into the wall, where it touches one
    for (const row of up.rows) { const n = b.col.length; for (const q of row) block(...q); b.col.slice(n).forEach(q => { q.big = true; }); P.rows.push({ d: row[0][0], col: b.col.slice(n) }); }
    { const n = b.col.length, h = hole.half, d = [hole.d, hole.d + hole.thick]; block(...d, -up.w, -h, -up.h, up.h, 'slab'); block(...d, h, up.w, -up.h, up.h, 'slab'); block(...d, -h, h, -up.h, hole.F - h, 'slab'); block(...d, -h, h, hole.F + h, up.h, 'slab'); P.rows.push({ d: hole.d, col: b.col.slice(n), slab: true }); }
    b.d = -top; b.room(len, 0, -c2, low.w, low.h, 'NESW', {}); for (const [d, make] of low.rows) { const n = b.col.length; make(maker(b, d, c2)); Q.rows.push({ d, col: b.col.slice(n).filter(q => !q.sensor) }); }
    ribs(Q.rows, Q, low.hidden || '', 14, 0.78); S.rows = [...P.rows, ...Q.rows];
    L.decks.at(-1).dive = true; const wide = { w: up.w }, thin = { w: low.w }; seg('wall', edge, top, f0, top - 130, ...slope(OUT, 130, 1), wide); seg('wall', f0, top - 130, f0, under, 1, 0, wide); seg('wall', front + MOUTH, top - RIM, front, top - 130, ...slope(MOUTH, 130 - RIM, -1), wide); seg('wall', front, top - 130, front, under, -1, 0, wide);
    seg('wall', a, under, a, floor, 1, 0, thin); seg('wall', e, under, e, floor + gap, -1, 0, thin);
    for (const [d, X, F] of line) go(c + F, top - d, X);
    L.floors.push(seg('floor', a, floor, e, floor, 0, 1, thin)); L.shafts.push(S); f = e; y = floor; return S;
  };
  // ---- a glide: the gap, then a corridor going down at the angle of open wings, with a floor and a ceiling. s: metres along its middle line, X: right, h: metres above the middle line
  const glide = (len, gap, free, low, high, rows, line, o = {}) => { // free: how far from the middle you can be in the gap
    const c = Math.cos(40 * RAD), k = Math.sin(40 * RAD), y0 = y + (o.mid ?? gap * 0.46), G = { f0: f, y0, free, h: L.shafts.at(-1).parts.at(-1).h,  gap, len, floor: y, line, rows: [], ...o, at: (s, h = 0) => [f0 + s * c, y0 - s * k + h] }, f0 = f, floor = y;
    const end = f + len * c, a = low * RAD, q = high * RAD, fl = u => floor - (u - f0) * Math.tan(a), ce = u => floor + gap - (u - f0) * Math.tan(q), short = end - (o.sky || 34); // the ceiling ends a little sooner, so the roof comes into view
    G.low = fl; G.high = ce; G.end = end; G.open = short; const wide = (x0, x1) => G.side > 0 ? [x0, x1 > W - 3 ? EDGE + 1 : x1] : [x0 < 3 - W ? -EDGE - 1 : x0, x1]; // what reaches the open side sticks out of it a little, so there is no way round it. side: the open one
    seg('wall', f0, y, end, fl(end), Math.sin(a), Math.cos(a), { side: G.side }); seg('wall', f0, ce(f0), short, ce(short), -Math.sin(q), -Math.cos(q), { side: G.side }); seg('wall', short, ce(short), short, ce(short) + 120, 1, 0, { end: true, side: G.side });
    for (const s of [-1, 1]) { const w = s === G.side ? EDGE + 1 : W + 4; box(f0 + (o.deep || 3) / 2, s * (free + w) / 2, y + gap / 2 - (o.deep ? 6 : 0), (o.deep || 3) / 2, (w - free) / 2, gap / 2 + (o.deep ? 8 : 2), 'post'); } // the gap is narrower than the shaft. deep: how long you are between its two sides
    for (const [s, make] of rows) { const n = b.col.length, [rf, ry] = G.at(s); make({
      above: (h, x0 = -W - 3, x1 = W + 3) => { [x0, x1] = wide(x0, x1); const t = ce(rf) + 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (t - ry - h) / 2, 'beam'); }, // from the ceiling down to h
      below: (h, x0 = -W - 3, x1 = W + 3) => { [x0, x1] = wide(x0, x1); const t = fl(rf) - 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (ry + h - t) / 2, 'beam'); }, // from the floor up to h
      post: (x, hw) => { const [a, b] = wide(x - hw, x + hw); box(rf, (a + b) / 2, (fl(rf) + ce(rf)) / 2, 2, (b - a) / 2, (ce(rf) - fl(rf)) / 2 + 6, 'post'); },
      bar: (h, x0 = -W - 3, x1 = W + 3, hy = 2) => { [x0, x1] = wide(x0, x1); box(rf, (x0 + x1) / 2, ry + h, 2, (x1 - x0) / 2, hy, 'beam'); },
    }); G.rows.push({ s, col: b.col.slice(n) }); }
    for (let k = 0; k + 1 < rows.length; k++) { const [rf] = G.at((rows[k][0] + rows[k + 1][0]) / 2), [pf] = G.at(rows[k][0]), lo = fl(rf), hi = ce(rf), shift = lo - fl(pf); // ribs on both side walls, where the row before leaves them open
      for (const s of [-1, 1]) { if (s === G.side) { box(rf, s * (W + 1.5), (lo + hi) / 2, 1, 2.1, (hi - lo) / 2 + 2, 'column'); continue; } /* on the open side thin columns, at its edge */ const q = open(lo, hi, 34, u => G.rows[k].col.some(q => [2, 5, 8].some(e => Math.abs(s * (W - e) - q.x) < q.hx && Math.abs(u - shift - q.y) < q.hy))); if (q) box(rf, s * (W - RIB), (q[0] + q[1]) / 2, 1, RIB, (q[1] - q[0]) / 2, 'rib'); } }
    for (const [s, X, h] of line) { const [pf, py] = G.at(s, h); go(pf, py, X); }
    G.n = L.decks.length; L.gaps.push(G); f = end; y = fl(end); return G;
  };
  // ---- a roof: pieces going downhill, each lower than the last, open to both sides. parts: { len, down: degrees, w: [half the width at its start, at its end] } or { gap: metres, drop }, with `walls` where it takes a wall jump: [side, from, to (metres from its edge), how far out, how long its slanted front is]
  // so that no way over is free. In a gap a dark beam lies in front of the next roof, `low` metres above it: a leap clears it, running off the edge ends in it. In a hole a dark block stands on the wall, its top `low` metres above the edge you come from: over it with a leap, or the wall would catch you without one
  const low = (p, a, e, w) => { if (p.walls) { const [s, , , hw] = p.walls[0]; box(a + 14, s * (hw - 0.6), y + p.low - 2, 0.8, 1.6, 2, 'low'); } else box(e - 1.4, 0, y - p.drop + p.low - 1.4, 0.8, w + 5, 1.4, 'low'); };
  const downhill = (drop, parts, make, line, after = 0, min = C.roof.min) => { // after: the open air goes on this far behind its last edge. min: the speed that running fades to
    const n = L.decks.length, f0 = f, D = { af: f, ay: y - drop, n, jumps: [], line, min, pieces: [], y: u => { const P = D.pieces, q = P.find(q => u <= q.bf) || P.at(-1); if (u >= q.af || q === P[0]) return rise(q, u); const p = P[P.indexOf(q) - 1]; return p.by + (q.ay - p.by) * (u - p.bf) / (q.af - p.bf); } };
    if (drop) seg('wall', f, y, f, y - drop, 1, 0); y -= drop; L.decks.push(D); L.opens.push(D); let last = null;
    for (const p of parts) {
      if (p.gap) { const a = f, e = f + p.gap; seg('wall', a, y, a, y - 60, 1, 0, { lip: true, h: last.h1 }); D.jumps.push({ kind: p.walls ? 'hole' : 'gap', f: a, to: e, n, way: p.way }); for (const [s, from, to, hw, turn = 16] of p.walls || []) L.narrow.push({ s, a0: a + from - turn, a1: a + from, b1: a + to, b0: a + to + 0.1, hw, out: hw + 8, y, n }); low(p, a, e, last.h1); y -= p.drop; f = e; seg('wall', e, y, e, y - 60, -1, 0, { lip: true, h: 0 }); last = null; continue; }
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
  L.outside = (u, s, h) => L.gaps.some(G => G.side === s && u > G.f0 + (G.deep || 3) && u <= G.end && h > G.low(u) - 6 && h < (u < G.open ? G.high(u) + 6 : G.high(G.open) + 60)); // no wall there. At this height only: a glide can lie below a shaft
  L.half = (u, s, h) => { if (!s) return Math.min(L.half(u, -1, h), L.half(u, 1, h)); for (const q of L.narrow) if (q.s === s && u > q.a0 && u < q.b0) { const o = q.out || W; return u < q.a1 ? o + (q.hw - o) * (u - q.a0) / (q.a1 - q.a0) : u > q.b1 ? q.hw + (o - q.hw) * (u - q.b1) / (q.b0 - q.b1) : q.hw; } if (L.openAt(u) || h !== undefined && L.outside(u, s, h)) return 400; if (h !== undefined) for (const S of L.shafts) if (u > S.edge && u < S.f1 + S.mouth && h > S.floor && h < S.top + 60) { const P = S.at(h); if (u < P.f1 + (P === S.parts[0] ? S.mouth : 0)) return P.w; } return W; }; // half the width at f (and, in a shaft, at height h): to the wall on side s, or to the nearer one
  const cp = (name, at, x, h, v) => L.cps.push({ name, f: at, x, y: h, v, dir: 90 * RAD }), rest = (name, D, at, x, v) => L.cps.push({ name, f: D.af + at, x, y: D.y(D.af + at) + C.mid, v, dir: 0, roof: D.n });

  // ======== 1. the first roof, and the first plunge
  f = -40; const A = downhill(0, [{ len: 130, down: 3, w: [18, 16] }, { len: 136.5, down: 5, w: [16, 13] }, { gap: 45.5, drop: 4, low: 0.15, walls: [[1, -6, 45, 4.4]], way: [[1, 0.22]] }, { len: 62, down: 6, w: [13, 12.5] }, { gap: 50, drop: 5, low: 0, walls: [[-1, -6, 40, 4.4], [1, 45.5, 57, 11, 10]], way: [[-1, 0.22], [1]] }, { len: 70, down: 8, w: [12.5, 12] }, { len: 16, down: 10, w: [12, 11.8] }, { len: 40, down: 12, w: [11.8, 11.5] }],
    r => { r.gate(88, -11, -1); r.gate(117, -15, -5); r.over(148); r.post(196, -12, -2.5, 14); r.rib(1, 310); r.rib(-1, 414); r.post(492, 1, 7); },
    [[0, 0], [60, 0], [88, -6], [117, -9.5], [126, -9], [148, -1.5], [196, 2.5], [240, 3], [266, 1.5], [312, 1], [344, -1.5], [374, -1.5], [424, 0], [470, -3], [492, -4], [520, -1], [550, 0]], 0, 50);
  rest('start', A, 42, 0, 50); rest('before the first hole', A, 156, 4, 55); rest('before the wide hole', A, 316, 1, 58);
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
  ], [[0, 0, 0], [40, 0, 0], [70, -4, 1], [112, 2, 3], [154, 5, 2.5], [196, -1, 2.5], [238, -1, 2.5], [262, 0, 0]], { v: 72, sky: 60, auto: 134, side: 1 });
  // ======== 2. the second roof, and a longer plunge
  const B = downhill(3, [{ len: 129, down: 6, w: [30, 13] }, { gap: 21, drop: 4, low: -0.35 }, { len: 94, down: 8, w: [12.5, 11] }, { gap: 52, drop: 5, low: 0, walls: [[1, -6, 42, 4.4], [-1, 42, 59, 11, 10]], way: [[1, 0.25], [-1]] }, { len: 84, down: 10, w: [10.5, 10] }, { len: 10, down: 15, w: [10, 9.8] }, { len: 10, down: 20, w: [9.8, 9.5] }, { len: 54, down: 25, w: [9.5, 9] }],
    r => { r.over(102); r.post(211, -2, 5); r.rib(1, 286); r.gate(369, -7, 2); r.post(417, -9.4, -5, 17); r.post(434, 5, 9.2, 17); }, // the beam comes first: anything behind one is hidden by it. The two stacks on the way to the leap are tall, so you see them over the crest
    [[0, 0], [60, 0], [102, 0], [124, -1], [158, -5], [211, -6.8], [234, 0], [248, 2.5], [296, 0], [332, -2], [369, -2.5], [400, 0], [454, 0]]);
  rest('second roof', B, 34, 0, 72); rest('before the wall jump', B, 172, -6.8, 72); rest('before the sprint', B, 314, -2.5, 72);
  const S2 = well(1580, 94, { w: 40, h: 38, rows: [ // the wide half: four buildings hang in it. Each one leaves another side open, a quarter turn further, so that a corner of the next way is always in view
    [[150, 215, -40, 6, -38, 38], [95, 215, -40, -2, 12, 38]], // the first has a tower that you see from the roof
    [[312, 376, -20, 40, -10, 38]],
    [[474, 536, -8, 40, -38, 38]],
    [[636, 700, -40, 20, -38, 4]],
  ] }, { d: 800, thick: 26, F: 8, half: 13 }, { w: 14, h: 14, hidden: '10N 10E 4N 6N 8N 7W 8E', rows: [ // the narrow half: small things, 42 m apart
    [888, r => { r.slotX(0, 10, 8); r.ledge('E', -3, 14, 9); }],
    [933, r => { r.along(0, 8); r.ledge('N', 4, 14, 12); }],
    [978, r => { r.slotX(2, 9, 8); r.ledge('W', 1, 7, 15); }],
    [1023, r => { r.slotF(2, 9, 8); r.blade('W', 6, 10, 7); }],
    [1068, r => { r.across(-1, 7); r.ledge('S', 9, 9, 14); r.ledge('S', 1, 8, 11); }],
    [1113, r => { r.slotF(-3, 9, 6); r.ledge('E', 1, 12, 14); }],
    [1158, r => { r.across(-5, 9); r.ledge('N', 5, 13, 15); }],
    [1203, r => { r.ledge('S', 0, 13, 36); r.ledge('N', -7, 7, 10); }],
    [1248, r => { r.across(-5, 7); r.ledge('W', 6, 10, 14); }],
    [1293, r => { r.ledge('N', 0, 11, 36); r.blade('E', 1, 9, 7); r.ledge('E', -6, 10, 10); }],
    [1338, r => { r.along(-5, 8); r.ledge('S', -9, 11, 15); r.ledge('S', 0, 9, 14); }],
    [1383, r => { r.across(-5, 7); r.ledge('S', 7, 14, 16); }],
  ] }, [[60, 3, -12], [100, 6, -13], [140, 10, -17], [180, 13, -18], [220, 12, -19], [260, 8, -20], [300, 2, -19], [340, -3, -18], [380, -8, -16], [420, -12, -12], [460, -14, -9], [500, -15, -4], [540, -15, 1], [580, -14, 5], [620, -13, 9], [660, -10, 10], [700, -7, 11], [740, -4, 10], [780, -2, 9], [826, 0, 8], [888, -4.2, 6.8], [933, -7.8, 9.3], [978, -3.3, 10.3], [1023, 1.6, 10.4], [1068, 2.1, 15.7], [1113, -2.7, 15.5], [1158, -8.1, 15.1], [1203, -5.4, 11], [1248, -0.2, 12.1], [1293, -1.1, 6.9], [1338, 3.7, 8.2], [1383, 2.1, 12.7], [1460, 0, 8], [1580, 0, 10]]);
  for (const [d, x, F, v = 95] of [[90, 8, -12, 72], [236, 10, -19], [396, -14, -14], [560, -12, 10], [715, -7, 11], [835, -9, -3], [900, 9, -12], [1017, 0, 6], [1080, -6, 3], [1224, 0, -9], [1332, 0, 6], [1415, 0, 3]]) cp('the long plunge, ' + d + ' m down', S2.at(S2.top - d - 6).c + F, x, S2.top - d, v); // F from the middle of the half it is in
  glide(262, 94, 6.5, 39, 45, [ // in through a tall, narrow slot. As fast as the first one
    [70, r => { r.above(9.5, -27, -1); r.below(-7.8); r.post(6, 4); }],
    [112, r => { r.above(14); r.below(-4.8, 3, 27); r.post(-9, 3); r.post(11, 6); }],
    [154, r => { r.above(10); r.below(-11.3); r.post(-19, 6); r.bar(-0.7, -27, -1); }],
    [196, r => { r.above(6, -5, 27); r.below(-7, -5, 27); }],
    [238, r => { r.above(8); r.below(-8, -27, -2); r.post(8, 5); r.bar(2, 4, 27); }],
  ], [[0, 0, 0], [40, 0, 0], [70, -2, 0], [112, -0.5, 0], [154, 3, 0], [196, 0, -0.5], [238, -1, -0.5], [262, 0, 0]], { v: 72, sky: 60, auto: 134, mid: 28.5, deep: 12, side: -1 });
  // ======== 3. the last roof: the fastest. It ends in a steep sprint and a leap through the gate that hangs in the air behind its edge
  const E = downhill(3, [{ len: 139, down: 8, w: [30, 13] }, { gap: 21, drop: 4.5, low: -0.35 }, { len: 114, down: 14, w: [12.5, 11.5] }, { gap: 52, drop: 6, low: -0.6, walls: [[-1, -6, 42, 4.4], [1, 42, 59, 11, 10]], way: [[-1, 0.25], [1]] }, { len: 140, down: 16, w: [11.5, 11] }, { gap: 54, drop: 7, low: -1.15, walls: [[1, -6, 50, 4.4]], way: [[1, 0.25]] }, { len: 74, down: 18, w: [11, 10.5] }, { len: 10, down: 22, w: [10.5, 10.3] }, { len: 10, down: 27, w: [10.3, 10] }, { len: 90, down: 32, w: [10, 9] }],
    r => { r.gate(104, 2, 11); r.post(228, 1, 6); r.rib(-1, 315.5); r.over(406); r.rib(1, 512); r.post(594, -10, -4, 9); r.post(650, -9.6, -3.5, 21); r.post(674, 4, 9.3, 17); },
    [[0, 0], [60, 3], [104, 6.5], [139, 1], [164, 0], [190, -4], [228, -5], [254, -2], [274, -1.5], [326, 0], [406, 0], [450, 1.5], [466, 1.5], [524, 0], [564, 2], [594, 3], [624, 1], [650, 0.5], [674, 0], [714, 0]], 420);
  rest('last roof', E, 34, 0, 72); rest('before the wide hole in the last roof', E, 222, -4, 72); rest('before the last hole', E, 412, 0, 72); rest('before the last sprint', E, 546, 0, 72);
  L.goal = { f: E.bf + 50, hw: 14, low: E.by - 27, high: E.by - 2 }; L.finish = L.goal.f; L.low = L.goal.low; E.jumps.push({ kind: 'gap', f: E.bf, to: L.finish, n: E.n, last: true });
  L.cps.sort((p, q) => p.f - p.y - q.f + q.y); L.count = b.col.length; L.reds = b.col.filter(c => !c.sensor && c.name !== 'tower'); L.reds.forEach((c, i) => { c.id = i; });
  // everything sorted by height, 40 m at a time: the way through the level only ever goes down
  const n = Math.ceil((60 - L.low) / 40) + 12; L.buckets = Array.from({ length: n }, () => ({ reds: [], surf: [] })); L.slot = h => Math.max(0, Math.min(n - 1, Math.floor((120 - h) / 40)));
  for (const c of L.reds) { const r = (c.hy ?? c.r ?? 1) + 7; for (let i = L.slot(c.y + r); i <= L.slot(c.y - r); i++) L.buckets[i].reds.push(c); }
  for (const s of L.surf) for (let i = L.slot(Math.max(s.ay, s.by) + 12); i <= L.slot(Math.min(s.ay, s.by) - 12); i++) L.buckets[i].surf.push(s);
  L.near = h => L.buckets[L.slot(h)];
  return L;
}
