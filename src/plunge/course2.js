// Level 2: traffic. The same order as level 1, other roofs, other dives, and cars that cross your way in both dives and both glides.
// The rows are plain lists ([what, ...its numbers], see `maker` and `glide` in level.js), because a search chose them (tools/plunge-search.mjs). line: the planned way.
import { ROWS2 } from './rows2.js';
const put = list => r => { for (const [what, ...a] of list) r[what](...a); }, rows = q => q.map(([d, list]) => [d, put(list)]);
export const course2 = (K, R = ROWS2) => {
  const { downhill, shaft, well, glide, cp, rest } = K, spots = (name, S, list) => { for (const [d, x, F, v = 95] of list) cp(`${name}, ${d} m down`, S.at(S.top - d - 6).c + F, x, S.top - d, v); };
  // ======== 1. the first roof, and the first dive: a hall with three huge blocks and traffic between them, a slab with one hole, a narrow shaft
  K.f = -1; const A = downhill(0, [{ len: 117, down: 7, w: [18, 15] }, { gap: 17.5, drop: 1.8, low: -0.35 }, { len: 141.5, down: 6, w: [14.5, 13] }, { gap: 50, drop: 5, low: 0, walls: [[1, -6, 40, 4.4], [-1, 45.5, 57, 11, 10]], way: [[1, 0.22], [-1]] }, { len: 112, down: 7, w: [12.5, 12] }, { gap: 45.5, drop: 4.5, low: 0.15, walls: [[-1, -6, 45, 4.4]], way: [[-1, 0.22]] }, { len: 62, down: 7, w: [12, 11.8] }, { len: 46, down: 10, w: [11.8, 11.5] }],
    r => { r.over(184); r.post(231, -12, -1); r.rib(1, 316); r.gate(386, -9, 0); r.rib(-1, 482); r.post(534, -8, -1.5); },
    [[0, 0], [70, 0], [117, 0], [144, 0], [184, 1.5], [231, 4], [252, 2], [276, 1.5], [326, 0], [352, -2], [386, -4.5], [414, -2], [438, -1], [488, 0], [512, 2.5], [534, 3.5], [560, 1], [592, 0]], 0);
  rest('start', A, 1, 0, 55); rest('before the wide hole', A, 212, 4, 58); rest('before the second hole', A, 394, -4, 60);
  const S1 = well(R.dive1.len, 84, R.dive1.up, R.dive1.hole, { ...R.dive1.low, rows: rows(R.dive1.low.rows) }, R.dive1.line); spots('the first dive', S1, R.dive1.cps);
  glide(R.glide1.len, 84, 16, 39, 45.5, rows(R.glide1.rows), R.glide1.line, { v: 72.2, sky: 60, auto: 134, mid: 28.3, side: -1 });
  // ======== 2. the second roof, and the long dive: one shaft with a lane of traffic in every third row
  const B = downhill(3, [{ len: 139, down: 8, w: [30, 11.3] }, { gap: 52, drop: 5, low: 0, walls: [[-1, -6, 42, 4.4], [1, 41, 58, 11, 10]], way: [[-1, 0.25], [1]] }, { len: 129, down: 8, w: [12, 11] }, { gap: 18, drop: 2, low: -0.35 }, { len: 95, down: 11, w: [10.8, 10.3] }, { len: 10, down: 15, w: [10.3, 10] }, { len: 10, down: 20, w: [10, 9.6] }, { len: 60, down: 25, w: [9.6, 9] }],
    r => { r.gate(104, -9, 0); r.rib(-1, 181); r.over(276); r.post(403, -10.5, -3); r.post(454, 4.8, 9.5, 17); r.post(476, -9.3, -4.6, 17); },
    [[0, 0], [60, -3], [104, -4.5], [126, -1], [139, -1.5], [191, 0], [240, 0], [276, 0], [319, 1], [350, 2], [403, 3.5], [430, 0], [512, 0]]);
  rest('second roof', B, 34, 0, 72); rest('after the hole in the second roof', B, 206, 0, 72); rest('before the sprint', B, 346, 1, 72);
  const S2 = shaft(R.dive2.len, 70, rows(R.dive2.rows), R.dive2.line, 0, R.dive2.hidden, { w: 26, h: 24, most: 34 }); spots('the long dive', S2, R.dive2.cps);
  glide(R.glide2.len, 70, 16, 39, 43.5, rows(R.glide2.rows), R.glide2.line, { v: 72, sky: 60, auto: 134, mid: 28.5, side: 1 });
  // ======== 3. the last roof: the fastest, and the leap through the gate
  const E = downhill(3, [{ len: 139, down: 8, w: [30, 13] }, { gap: 21, drop: 4.5, low: -0.35 }, { len: 134, down: 15, w: [12.5, 11.5] }, { gap: 54, drop: 7, low: -1.15, walls: [[-1, -6, 50, 4.4]], way: [[-1, 0.25]] }, { len: 132, down: 14, w: [11.5, 11.5] }, { gap: 52, drop: 6, low: -0.6, walls: [[1, -6, 42, 4.4], [-1, 42, 59, 11, 10]], way: [[1, 0.25], [-1]] }, { len: 84, down: 16, w: [11.6, 10.8] }, { len: 10, down: 22, w: [10.8, 10.3] }, { len: 10, down: 27, w: [10.3, 10] }, { len: 90, down: 32, w: [10, 9] }],
    r => { r.over(104); r.post(236, -7, -1); r.rib(-1, 340); r.gate(430, -1, 6); r.rib(1, 521.5); r.post(606, 3, 10.3, 9); r.post(662, 3.5, 9.6, 21); r.post(686, -9.3, -4, 17); },
    [[0, 0], [60, 0], [104, 0], [139, 0], [164, 1], [200, 3], [236, 4], [262, 1], [294, -1.5], [348, 0], [390, 2], [430, 2.5], [456, 2], [480, 1.5], [532, 0], [570, -2], [606, -3], [636, -1], [662, -0.5], [686, 0], [726, 0]], 420);
  rest('last roof', E, 34, 0, 72); rest('before the first hole in the last roof', E, 242, 3, 72); rest('before the last hole', E, 424, 2.5, 72); rest('before the last sprint', E, 560, -1, 72);
  return E;
};
