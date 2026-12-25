// The level: plunge, side gap, glide, roof, longer plunge, gap, glide, roof, final plunge. One long corridor.
// f: metres forward, x: metres to the right, y: height. z = -f. Its walls are a line drawn in (f, y) and pulled across the whole width: `surf`. Pale grey walls never end a run; everything dark does.
// The obstacles in the shafts come from the freefall game's own builder (src/builder.js): bridges, ledges, blades, slots, pipes, traffic.
import { Builder } from '../builder.js';
import { RAD } from './rules.js';
export const W = 24, H = 26, MOUTH = 34; // half the width; half the depth of a shaft (52 m, the freefall game's tightest); how much deeper its mouth is where you come in from a roof
const GREY = { walls: [1], layers: [0], metal: 1, deck: 1, joint: 1, neon: [1], holo: [1], pipes: [1], cars: [1], steamCol: 1, setback: 0, drop: 0 };
class Rows extends Builder { wall(s) { this.R.faces[s] = []; } } // the walls are drawn here, not by the builder
export function makeLevel() {
  const b = new Rows(9, GREY, 21), L = { surf: [], roofs: [], floors: [], gaps: [], shafts: [], cps: [], path: [] };
  const seg = (kind, af, ay, bf, by, nf, ny, o = {}) => { const len = Math.hypot(bf - af, by - ay), s = { kind, af, ay, bf, by, nf, ny, len, tf: (bf - af) / len, ty: (by - ay) / len, id: L.surf.length, ...o }; L.surf.push(s); return s; };
  const go = (f, y, x) => L.path.push([f, y, x]);
  const box = (f, x, y, hf, hx, hy, name = 'block', mv) => b.box(x, -y, -f, hx, hy, hf, { name, ...(mv ? { mv } : {}) });
  let f = 0, y = 0; // the back wall of the next shaft, and the height of its mouth

  // ---- a shaft: vertical, blocked at the bottom, with a gap in the front wall. X, F: metres from its middle, right and forward. d: metres below its mouth
  const shaft = (len, gap, rows, line, last) => {
    const mouth = L.shafts.length ? MOUTH : 0, top = y, floor = y - len, c = f + H, front = f + 2 * H, S = { f0: f, f1: front, c, top, floor, len, gap, mouth, line, rows: [] };
    b.d = -top; b.room(len, 0, -c, W, H, 'NESW', {});
    const put = (d, make) => { const n = b.col.length; make({
      across: (F, w, o) => b.bridge(d, 'x', -c - F, w, o), along: (X, w, o) => b.bridge(d, 'z', X, w, o), pipeX: (F, r) => b.pipe(d, 'x', -c - F, r), pipeF: (X, r) => b.pipe(d, 'z', X, r),
      ledge: (side, at, out, w) => b.ledge(d, side, side === 'E' || side === 'W' ? -c - at : at, out, w), blade: (side, at, out, h, o) => b.blade(d, side, side === 'E' || side === 'W' ? -c - at : at, out, h, o),
      carsX: (F, sp, step, o) => b.lane(d, 'x', -c - F, sp, step, o), carsF: (X, sp, step, o) => b.lane(d, 'z', X, sp, step, o), slotX: (F, g, w) => b.slot(d, 'x', -c - F, g, { w }), slotF: (X, g, w) => b.slot(d, 'z', X, g, { w }),
    }); S.rows.push({ d, col: b.col.slice(n).filter(q => !q.sensor) }); };
    for (const [d, make] of rows) put(d, make);
    if (last) { seg('wall', f, top, f, floor - 900, 1, 0); } else seg('wall', f, top, f, floor, 1, 0);
    if (mouth) { seg('wall', front + mouth, top + 95, front + mouth, top + 6, -1, 0); seg('wall', front + mouth, top + 6, front, top - 130, -Math.cos(Math.atan(mouth / 136)), Math.sin(Math.atan(mouth / 136))); }
    seg('wall', front, mouth ? top - 130 : top + 60, front, last ? floor - 900 : floor + gap, -1, 0);
    if (!mouth) seg('wall', f, top + 60, f, top, 1, 0);
    for (const [d, X, F] of line) go(c + F, top - d, X);
    if (!last) L.floors.push(seg('floor', f, floor, front, floor, 0, 1));
    L.shafts.push(S); f = front; y = floor; return S;
  };
  // ---- a glide: the gap, then a corridor going down at the angle of open wings, with a floor and a ceiling. s: metres along its middle line, X: right, h: metres above the middle line
  const glide = (len, gap, free, low, high, rows, line) => {
    const c = Math.cos(40 * RAD), k = Math.sin(40 * RAD), y0 = y + gap * 0.46, G = { f0: f, y0, gap, len, floor: y, line, rows: [], at: (s, h = 0) => [f0 + s * c, y0 - s * k + h] }, f0 = f, floor = y;
    const end = f + len * c, a = low * RAD, q = high * RAD, fl = u => floor - (u - f0) * Math.tan(a), ce = u => floor + gap - (u - f0) * Math.tan(q), short = end - 34; // the ceiling ends a little sooner, so a boost has somewhere to go
    G.low = fl; G.high = ce; G.end = end; G.open = short;
    const sill = f0 + 24; L.floors.push(seg('floor', f0, y, sill, fl(sill), Math.sin(a), Math.cos(a), { sill: true })); // the first metres are still the bottom of the shaft: only open wings carry you over them
    seg('wall', sill, fl(sill), end, fl(end), Math.sin(a), Math.cos(a)); seg('wall', f0, y + gap, short, ce(short), -Math.sin(q), -Math.cos(q)); seg('wall', short, ce(short), short, ce(short) + 120, 1, 0, { end: true });
    for (const s of [-1, 1]) box(f0 + 1.5, s * (free + W + 4) / 2, y + gap / 2, 1.5, (W + 4 - free) / 2, gap / 2 + 2, 'post'); // the gap is narrower than the shaft
    for (const [s, make] of rows) { const n = b.col.length, [rf, ry] = G.at(s); make({
      above: (h, x0 = -W - 3, x1 = W + 3) => { const t = ce(rf) + 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (t - ry - h) / 2, 'beam'); }, // from the ceiling down to h
      below: (h, x0 = -W - 3, x1 = W + 3) => { const t = fl(rf) - 6; box(rf, (x0 + x1) / 2, (ry + h + t) / 2, 2, (x1 - x0) / 2, (ry + h - t) / 2, 'beam'); }, // from the floor up to h
      post: (x, hw) => box(rf, x, (fl(rf) + ce(rf)) / 2, 2, hw, (ce(rf) - fl(rf)) / 2 + 6, 'post'),
      bar: (h, x0 = -W - 3, x1 = W + 3, hy = 2) => box(rf, (x0 + x1) / 2, ry + h, 2, (x1 - x0) / 2, hy, 'beam'),
    }); G.rows.push({ s, col: b.col.slice(n) }); }
    for (const [s, X, h] of line) { const [pf, py] = G.at(s, h); go(pf, py, X); }
    L.gaps.push(G); f = end; y = fl(end); return G;
  };
  // ---- a roof in the open, all the way across, then the mouth of the next shaft. A low dark wall stands at its edge: leap over it
  const roof = (len, drop, dodge) => {
    seg('wall', f, y, f, y - drop, 1, 0); y -= drop; const R = seg('roof', f, y, f + len, y, 0, 1, { n: L.roofs.length }); L.roofs.push(R);
    for (const [at, x, hw] of dodge) box(f + at, x, y + 5, 1.5, hw, 5, 'post');
    box(f + len - 1, 0, y + 0.4, 0.8, W + 3, 0.4, 'kerb'); f += len; return R;
  };
  const cp = (name, at, x, h, v, dir) => L.cps.push({ name, f: at, x, y: h, v, dir: dir * RAD });

  // ======== 1. the first plunge
  cp('start', H, 0, -2, 34, 90);
  shaft(660, 66, [
    [185, r => { r.across(9, 14); r.ledge('W', -10, 17, 24); }],
    [255, r => { r.along(-9, 13); r.blade('E', -16, 15, 12); }],
    [325, r => { r.across(-7, 15); r.ledge('E', 16, 20, 18); }],
    [395, r => { r.slotF(-2, 13, 16); r.blade('N', 0, 12, 12, { t: 3.5 }); }],
    [462, r => { r.ledge('S', 0, 22, 62); r.carsX(17, 16, 26); }],
  ], [[0, 0, 0], [120, 2, -2], [185, 6, -6], [255, 7, -5], [325, 0, 8], [395, -2, 2], [462, -1, 5], [530, 0, 6]]);
  cp('before the first gap', H + 4, 0, y + 262, 84, 90);
  glide(222, 66, 16, 39, 43.5, [
    [84, r => { r.above(13); r.below(-11); r.bar(1, 8); }],
    [130, r => { r.above(12); r.below(-13, -W - 3, 2); r.below(-4, 2); }],
    [174, r => { r.above(17); r.below(-9); r.post(-15, 5); }],
  ], [[0, 0, 0], [34, -1, 0], [84, -6, 1], [130, -6, 0], [174, 1, 3], [212, 0, 3]]);
  // ======== 2. the first roof, and a longer plunge
  roof(150, 14, [[108, -15, 10]]); go(f - 60, y + 2, 4); go(f, y + 1, 4); cp('first roof', f - 96, 4, y + 0.95, 42, 0);
  shaft(1080, 62, [
    [205, r => { r.along(8, 13); r.ledge('W', 14, 16, 22); }],
    [272, r => { r.across(-10, 13); r.blade('N', -10, 15, 12); }],
    [340, r => { r.slotX(2, 12, 11); r.blade('W', 2, 14, 12); }],
    [408, r => { r.ledge('E', 0, 24, 62); r.carsF(-17, 16, 24); }],
    [474, r => { r.pipeX(-5, 3); r.pipeF(-13, 3); r.blade('W', 14, 16, 14); }],
    [540, r => { r.ledge('N', 0, 25, 62); r.blade('S', 12, 15, 12); }],
    [606, r => { r.along(-10, 13); r.ledge('E', -14, 14, 24); }],
    [672, r => { r.slotF(8, 12, 11); r.blade('S', 8, 14, 12); }],
    [738, r => { r.across(6, 13); r.carsX(-16, -18, 24); }],
    [804, r => { r.ledge('W', 0, 22, 62); r.pipeX(-14, 3); }],
    [868, r => { r.across(-12, 12); r.blade('E', -1, 15, 12); }],
  ], [[110, 0, 4], [205, -5, -2], [272, -4, 3], [340, 0, 2], [408, -7, 0], [474, -1, 4], [540, -4, -6], [606, 4, -2], [672, 8, 2], [738, 5, -5], [804, 8, 0], [868, 2, 3], [940, 0, 6]]);
  cp('before the second gap', f - 22, 0, y + 262, 90, 90); L.cps.splice(-1, 0, { name: 'halfway down', f: f - H - 6, x: -4, y: y + 1080 - 560, v: 86, dir: 90 * RAD });
  glide(262, 62, 13, 39, 42.5, [
    [84, r => { r.above(12); r.below(-10); r.post(14, 7); }],
    [126, r => { r.above(13); r.below(-14); r.bar(1, -W - 3, -6); }],
    [168, r => { r.above(12); r.below(-10, -W - 3, 0); r.below(-2, 0); }],
    [212, r => { r.above(11); r.below(-12); r.post(-14, 8); r.post(19, 5); }],
  ], [[0, 0, 0], [30, 0, 0], [84, -3, 1], [126, 3, -2], [168, -6, 2], [212, 4, 0], [254, 2, 0]]);
  // ======== 3. the second roof, and the final plunge
  roof(150, 14, [[104, 14, 11]]); go(f - 60, y + 2, -5); go(f, y + 1, -4); cp('second roof', f - 96, -5, y + 0.95, 42, 0);
  const S = shaft(860, 0, [
    [200, r => { r.across(-8, 13); r.ledge('E', 16, 18, 20); }],
    [266, r => { r.slotF(-5, 12, 11); r.blade('N', -5, 13, 12); }],
    [332, r => { r.ledge('W', 0, 25, 62); r.ledge('E', -18, 12, 18); }],
    [398, r => { r.across(12, 13); r.carsX(-3, 18, 24); }],
    [462, r => { r.ledge('N', 0, 26, 62); r.pipeF(-10, 3); }],
    [526, r => { r.along(8, 13); r.blade('W', -4, 15, 12); r.pipeX(-15, 3); }],
    [590, r => { r.slotX(3, 12, 11); r.blade('E', 3, 14, 12); }],
    [654, r => { r.along(-8, 13); r.carsF(17, -18, 24); }],
    [716, r => { r.across(-6, 13); r.ledge('W', 16, 18, 20); }],
  ], [[110, -2, 4], [200, -3, 6], [266, -5, 1], [332, 6, 3], [398, 2, -13], [462, 2, -9], [526, -4, 4], [590, -4, 3], [654, 5, 2], [716, 4, 8], [860, 0, 4]], true);
  L.finish = S.floor; L.cps.push({ name: 'the final plunge', f: S.c - 9, x: 2, y: S.top - 480, v: 86, dir: 90 * RAD });
  L.cps.sort((p, q) => q.y - p.y); L.top = 0; L.count = b.col.length; L.reds = b.col.filter(c => !c.sensor && c.name !== 'tower'); L.reds.forEach((c, i) => { c.id = i; });
  // everything sorted by height, 40 m at a time: the way through the level only ever goes down
  const n = Math.ceil((60 - L.finish) / 40) + 12; L.buckets = Array.from({ length: n }, () => ({ reds: [], surf: [] })); L.slot = h => Math.max(0, Math.min(n - 1, Math.floor((120 - h) / 40)));
  for (const c of L.reds) { const r = (c.hy ?? c.r ?? 1) + 7; for (let i = L.slot(c.y + r); i <= L.slot(c.y - r); i++) L.buckets[i].reds.push(c); }
  for (const s of L.surf) for (let i = L.slot(Math.max(s.ay, s.by) + 12); i <= L.slot(Math.min(s.ay, s.by) - 12); i++) L.buckets[i].surf.push(s);
  L.near = h => L.buckets[L.slot(h)];
  return L;
}
