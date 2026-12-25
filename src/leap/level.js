// About 10 s of roofs, one long diagonal leap of about 12 s down a canyon, about 10 s of roofs. The roofs are planned like the runner's (seconds and shares of the real jump).
// Every obstacle, on a roof or in the canyon, comes from the same five makers below: beam, pipe, block, sign, cars.
// f: metres forward, x: metres to the right, y: height. z = -f, as in the runner.
import { TUNE } from '../config.js';
import { R, C, PAY, RAD, TOP, jumpV, airTime } from './rules.js';
export function makeLevel(T) {
  const L = { roofs: [], reds: [], walls: [], towers: [], drops: [], cps: [], jumps: [], line: [[0, 0]], marks: [], canyon: [], rows: [] };
  let f = 0, y = 0, v = T.run, vf = T.run, fresh = false, past = 0; // v: speed of a runner who earns nothing. vf: of one who earns everything. past: metres of the next roof the fastest late jumper flies over
  const gain = (dv, only) => { v = Math.min(TOP, v + (only ? 0 : dv)); vf = Math.min(TOP, vf + dv); }, near = () => gain(T.boost * R.near[2], true);

  // ---- the five obstacles, by their middle
  const red = (o, pay = true) => { L.reds.push({ k: 0, id: 0, ...o }); if (pay) near(); };
  const beam = (at, x, y, hx, hy = 2.5, role = '') => red({ name: 'beam', kind: role, x, y, z: -at, hx, hy, hz: Math.min(hy, 2) });
  const pipe = (at, x, y, hl, r = 1.6, role = '') => red({ name: 'pipe', kind: role, k: 1, ax: 1, x, y, z: -at, r, hl });
  const block = (at, x, y0, y1, hx, role = 'post') => red({ name: 'block', kind: role, x, y: (y0 + y1) / 2, z: -at, hx, hy: (y1 - y0) / 2, hz: 1.5 });
  const sign = (at, x, y, hx, hy) => red({ name: 'sign', kind: 'sign', x, y, z: -at, hx, hy, hz: 0.6 });
  const cars = (at, x0, x1, y, sp, step = 15, role = '') => { const span = x1 - x0 + 12, n = Math.max(1, Math.round(span / step)); for (let i = 0; i < n; i++) red({ name: 'car', kind: role, x: (x0 + x1) / 2, y, z: -at, hx: 2.6, hy: 1.4, hz: 1.4, mv: 1, mx: 1, mz: 0, sp, span, ph: i * span / n + at }, !i); };

  // ---- roofs
  const addRoof = (o) => { L.roofs.push({ sin: (o.y0 - o.y1) / Math.hypot(o.f1 - o.f0, o.y0 - o.y1), hw: (o.x1 - o.x0) / 2, v, vf, ...o }); return L.roofs.at(-1); };
  const roof = (len, hw = 14, down = 0) => {
    addRoof({ f0: f, f1: f + len, y0: y, y1: y - down, x0: -hw, x1: hw }); if (down && fresh) gain(T.boost * PAY.slope); fresh = false; f += len; y -= down;
    if (down) { const a = 2 * T.gravity * down; v = Math.min(TOP, Math.sqrt(v * v + a * R.slope)); vf = Math.min(TOP, Math.sqrt(vf * vf + a * R.slide)); }
  };
  const gap = (name, share, down = 0, deg = 0) => {
    const t = airTime(T, down), len = share * v * t; L.jumps.push({ name, kind: 'gap', f, len, v, vf, reach: v * t }); const tan = Math.tan(deg * RAD), j = jumpV(T) + vf * tan;
    past = Math.max(0, vf * ((j + Math.sqrt(Math.max(0, j * j + 2 * T.gravity * (down - tan * len)))) / T.gravity + R.coyote) - len); f += len; y -= down; fresh = true; gain(T.boost * PAY.perfect, true);
  };
  const cp = (name, at = f + 4) => L.cps.push({ f: at, x: 0, v, name }), go = (at, x) => L.line.push([at, x]), S = s => s * v, F = s => s * vf, hop = () => vf * airTime(T); // metres in s seconds: slowest speed, fastest speed
  const press = (name, kind, at) => L.jumps.push({ name, kind, f: at, v, vf });
  const hurdle = (at, h = y, hw = 14) => { beam(at, 0, h + 0.65, hw, 0.65, 'hurdle'); press('red beam to jump', 'hurdle', at); };
  const rail = (at, h = y, hw = 14) => { pipe(at, 0, h + 0.7, hw, 0.7, 'hurdle'); press('red pipe to jump', 'hurdle', at); };
  const bar = (at, h = y, hw = 14) => { beam(at, 0, h + 3.05, hw, 1.55, 'bar'); press('red beam to slide under', 'bar', at); };
  const traffic = (at, h = y, hw = 14, sp = 17) => { cars(at, -hw, hw, h + 2.95, sp, 11, 'bar'); press('traffic to slide under', 'bar', at); };
  const gate = (at, h = y, free = 5.5, hw = 14) => { for (const s of [-1, 1]) red({ name: 'block', kind: 'post', x: s * (free + hw) / 2, y: h + 4.5, z: -at, hx: (hw - free) / 2, hy: 4.5, hz: 1.5 }, false); go(at, 0); }; // two blocks, with the middle free
  const wall = (side, a, b, face) => L.walls.push({ side, f0: a, f1: b, face: side * face, y0: y - 16, y1: y + 13, id: L.walls.length });

  // ---- 1. first run. No roof is empty
  L.marks.push([f, 'first run']); cp('start'); gate(f + S(1.05)); roof(S(1.5));
  gap('gap 1', 0.5);
  { const a = f, p = past + F(0.75); block(a + p, 0, y, y + 9, 4); go(a + past * 0.5, 0); go(a + p - F(0.15), 7.5); go(a + p + 4, 7.5); go(a + p + F(0.5), 0); roof(p + F(0.65)); }
  gap('gap 2', 0.55, 4, 9); { const a = f, p = past + F(0.5), n = Math.tan(9 * RAD), len = p + F(0.4); bar(a + p, y - p * n); gate(a + past * 0.45, y - past * 0.45 * n, 7); roof(len, 14, len * n); }
  gap('gap 3', 0.6, 1); cp('roof before the leap');
  { const a = f, h = past + F(0.6), t = h + hop() + F(0.4); rail(a + h); traffic(a + t); go(a + t, 0); roof(t + F(0.5)); go(f, 0); }

  // ---- 2. the leap
  const W = T.canyon / 2, A = T.angle * RAD, tan = Math.tan(A), cos = Math.cos(A), sin = Math.sin(A), edge = f; L.edge = f; L.top = y; L.leapV = v; L.leapVf = vf; L.leapCp = L.cps.length; cp('the edge', f - S(C.leapBack)); L.marks.push([f, 'the leap']);
  const f0 = f + 20, y0 = y - 10, at = (s, h = 0) => ({ f: f0 + s * cos, y: y0 - s * sin + h }), lineY = q => y0 - (q - f0) * tan; // the diagonal starts where you have tipped over. s: metres along it, h: metres above it
  const fly = L.fly = { W, A, f0, y0, at, lineY, length: C.length, touch: [] }, path = L.path = []; // path: a way through for the test player: [f, x, metres above the diagonal]
  const row = (s, make) => { const n = L.reds.length, q = at(s); make((x, h) => [q.f, x * W, q.y + h], q); L.rows.push({ s, f: q.f, reds: L.reds.slice(n) }); }; // x in shares of half the canyon
  const way = (s, x, h) => path.push([at(s).f, x * W, h]);
  const touchRoof = (s, side) => { // a roof across half the canyon. You can land on it, or fly past on the other side
    const n = Math.tan(Math.min(40 * RAD, A - C.touchLess)), c = at(s), rate = tan - n, a = c.f - C.hard / rate, b = c.f + C.touchPast / rate, h = q => c.y - (q - c.f) * n, x = [side * 1.5, side * W].sort((p, q) => p - q);
    fly.touch.push(addRoof({ f0: a, f1: b, y0: h(a), y1: h(b), x0: x[0], x1: x[1], solid: true, land: 'touch', side })); };
  const wide = (s, h, hy) => row(s, p => beam(...p(0, h), W, hy));
  touchRoof(265, 1); touchRoof(512, -1);
  const rim = (p, up, side) => beam(...p(side * 0.5, up * 28), W / 2, 3.5); // holding up or down all the way takes you to the top or the bottom of the canyon. That must not be a way around everything
  way(0, 0, 0);
  row(100, p => { beam(...p(0, 2), W, 2); beam(...p(0.5, -22), W / 2, 2.5); pipe(...p(-0.45, 21), W * 0.55); sign(...p(0.8, 14), W * 0.2, 5); }); way(100, -0.1, -8);
  row(129, p => { beam(...p(0, -20), W, 2.5); });
  row(158, p => { sign(...p(-0.45, -6), W * 0.55, 14); pipe(...p(0, 19), W); cars(p(0, 0)[0], -W, W, p(0, -23)[2], 16); sign(...p(0.8, 2), W * 0.2, 10); rim(p, 1, 1); }); way(158, 0.35, 0);
  row(186, p => { pipe(...p(0, -18), W); });
  row(214, p => { sign(...p(-0.78, 2), W * 0.22, 18); beam(...p(-0.45, -19), W * 0.55, 2.5); beam(...p(-0.45, 19), W * 0.55, 2.5); rim(p, -1, 1); rim(p, 1, -1); sign(...p(0.86, 4), W * 0.14, 14); }); way(214, -0.3, 2);
  row(268, p => { beam(...p(-0.5, 8), W / 2, 3); sign(...p(-0.2, -20), W * 0.2, 9); pipe(...p(-0.5, 20), W / 2); }); way(268, -0.6, -5);
  row(320, p => { cars(p(0, 0)[0], -W, 0, p(0, -11)[2], 18, 13); cars(p(0, 0)[0] + 5, -W, 0, p(0, 12)[2], -15, 13); block(p(0, 0)[0], -0.85 * W, p(0, 0)[2] - 24, p(0, 0)[2] + 20, W * 0.15); rim(p, 1, -1); rim(p, -1, -1); }); way(320, -0.4, 1);
  row(376, p => { const x = 0.2, w = 8, h = 10, a = (x * W - w + W) / 2, b = (W - x * W - w) / 2; sign(...p(0, 0).map((q, i) => i === 1 ? -W + a : q), a, 34); sign(...p(0, 0).map((q, i) => i === 1 ? W - b : q), b, 34); beam(...p(x, h + 11), w, 11); beam(...p(x, -h - 11), w, 11); }); way(376, 0.2, 0); // a wall with a window
  row(400, p => { sign(...p(-0.55, 0), W * 0.45, 16); });
  row(426, p => { beam(...p(0, -11), W, 2.5); pipe(...p(-0.35, 9), W * 0.65); sign(...p(0.75, 4), W * 0.25, 13); beam(...p(0, 25), W, 2.5); }); way(426, 0.4, 0.5);
  row(484, p => { sign(...p(0.75, 5), W * 0.25, 14); beam(...p(0.5, -18), W * 0.5, 3); rim(p, 1, -1); rim(p, -1, 1); pipe(...p(0.5, 17), W / 2); }); way(484, 0.25, 2);
  row(522, p => { beam(...p(0.5, -4), W * 0.5, 3); pipe(...p(0.5, 17), W * 0.5); }); way(522, 0.5, 6.5);
  row(545, p => { beam(...p(0.5, -11), W / 2, 2.5); });
  row(568, p => { block(p(0, 0)[0], 0.3 * W, p(0, 0)[2] - 28, p(0, 0)[2] + 4, W * 0.18); cars(p(0, 0)[0], 0, W, p(0, 14)[2], 16, 13); beam(...p(0.5, -17), W / 2, 2.5); }); way(568, 0.75, 0);
  row(591, p => { sign(...p(0.12, -2), W * 0.1, 10); });
  row(614, p => { beam(...p(0, 7), W, 2.5); cars(p(0, 0)[0], -W, W, p(0, -15)[2], -17); sign(...p(-0.68, -4), W * 0.32, 8); }); way(614, 0.3, -4);
  row(660, p => { sign(...p(-0.7, -6), W * 0.3, 13); sign(...p(0.75, 9), W * 0.25, 12); pipe(...p(0, -21), W); }); way(660, 0, 0);
  row(683, p => { beam(...p(0, -13), W, 2.5); });
  row(706, p => { beam(...p(-0.5, 0), W * 0.5, 2.5); pipe(...p(0.45, -14), W * 0.55); sign(...p(0.85, 8), W * 0.15, 9); }); way(706, 0.4, 3); way(740, 0.2, 0); // and then the last two seconds are free

  // ---- the three landings. The wide roof fills the canyon; the narrow one and the billboard stand in its left and right lane, so whatever you do there is a roof under you
  const c = at(C.length), Y = c.y, n = Math.tan(C.narrowSlope), end = c.f + C.hard / tan, start = c.f - C.hard / tan, from = end - 2 * C.hard / (tan - n), nw = Math.min(C.narrow, W * 0.42); L.marks.push([from, 'the landings']);
  const lands = fly.lands = {}, est = TUNE.dive + 12; // est: m/s of an ordinary flight
  lands.slope = addRoof({ f0: from, f1: end, y0: Y + (end - from) * n, y1: Y, x0: -W, x1: -W + nw, solid: true, land: 'slope' });
  { const q = Math.PI / 2 - A, hw = Math.min(C.glass, W * 0.6) / 2, low = 1, mh = low + C.glassLong / 2 * Math.sin(q), mf = c.f - mh / tan, x = W - 1 - hw; // leaning back, square to the flight
    lands.glass = { land: 'glass', x0: x - hw, x1: x + hw, fb: mf - C.glassLong / 2 * Math.cos(q), yb: Y + low, ft: mf + C.glassLong / 2 * Math.cos(q), yt: Y + low + C.glassLong * Math.sin(q), q, mid: [mf, x, Y + mh] }; L.glass = lands.glass; }
  fly.from = from; fly.deck = start; fly.Y = Y; fly.end = end; fly.street = Y - 70;
  const lane = [-W + nw + 1.5, W - Math.min(C.glass, W * 0.6) - 2.5], hit = { wide: c.f, slope: c.f - (C.hard * n / tan) / (tan - n), glass: lands.glass.mid[0] }; // where the middle of the flight touches each of them
  fly.aim = { wide: [(lane[0] + lane[1]) / 2, hit.wide], slope: [-W + nw / 2, hit.slope], glass: [lands.glass.mid[1], hit.glass] };
  v = T.run; vf = TOP; // from here on anyone may be as slow as after a stumble, or as fast as it gets
  const next = { wide: hit.wide + est * C.flat * C.next, slope: hit.slope + est * C.next, glass: hit.glass + (est + T.boost * PAY.glass) * C.next }; fly.next = next; // one obstacle for each lane, 1.5 s after the landing at the speed that landing leaves you
  const deckEnd = Math.max(next.wide + T.run * 1.6 + hop() * 0.35, next.wide + ((TUNE.dive + C.span) * C.flat + T.boost) * (airTime(T) + 0.3), next.glass + F(0.45), next.slope + F(0.45));
  lands.wide = addRoof({ f0: start, f1: deckEnd, y0: Y, y1: Y, x0: -W, x1: W, land: 'wide' });
  y = Y; const wx = (lane[0] + lane[1]) / 2, wh = (lane[1] - lane[0]) / 2;
  beam(next.wide, wx, Y + 0.65, wh, 0.65, 'hurdle'); sign(next.slope, -W + nw / 2 + 0.5, Y + 6, nw / 2 + 0.5, 6); beam(next.glass, (lane[1] + W) / 2 + 0.5, Y + 3.05, (W - lane[1]) / 2 - 0.5, 1.55, 'bar');
  L.cps.push({ f: next.wide - T.run * 1.2, x: wx, v: T.run, name: 'after the landing' }); fly.last = deckEnd;
  f = deckEnd; go(next.wide, wx); go(f, 0);

  // ---- 3. second run
  L.marks.push([f, 'second run']);
  gap('gap 4', 0.5, 2, 8); { const len = past + F(0.75), m = Math.tan(8 * RAD); gate(f + past * 0.5, y - past * 0.5 * m, 6); traffic(f + past + F(0.4), y - (past + F(0.4)) * m, 14, -17); roof(len, 14, len * m); }
  gap('gap 5', 0.5, 1); { const a = f, p = past + F(0.55); gate(a + past * 0.45, y, 7); block(a + p, -6, y, y + 9, 8); go(a + past * 0.8, 0); go(a + p - F(0.12), 8); go(a + p + 4, 8); cp('roof before the wall', a + p + 8); roof(p + F(0.75)); go(f - F(0.15), 6); }
  { const down = 1, over = airTime(T, down), len = Math.min(Math.max(v * (T.wall + 0.3), vf * (over + R.coyote + 0.08)), v * (T.wall * 0.75 + over)), a = f; // the runner's own rule: near enough for a wall and a kick
    wall(1, f - 6, f + Math.max(len - 10, vf * T.wall + 6), 8.6); L.jumps.push({ name: 'wall run (jump on)', kind: 'wall', f, len, v, vf });
    f += len; y -= down; past = Math.max(0, vf * (T.wall + airTime(T, down + 2)) - len); go(a + len, 5); go(a + len + S(0.6), 0); }
  { const a = f, p = past + F(0.5); bar(a + p); L.finish = a + p + F(0.45); roof(p + F(0.95)); }
  L.length = f; L.bottom = y; L.street = fly.street; L.v = v;

  // ---- the canyon: grey towers, flush along both sides, each a little lower than the one before
  { let s = 7; const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    fly.f1 = lands.wide.f1; for (const side of [-1, 1]) for (let q = edge + 6; q < fly.f1;) { const len = Math.min(24 + rnd() * 26, fly.f1 - q), e = fly.f1 - q - len < 12 ? fly.f1 : q + len, m = (q + e) / 2; L.canyon.push({ side, f0: q, f1: e, top: Math.max(lineY(q) + 46 + rnd() * 46, Y + 30 + rnd() * 25), deep: 26 + rnd() * 14, tone: 0.66 + rnd() * 0.36, mid: m }); q = e; } fly.wall0 = edge + 6; }
  L.reds.sort((a, b) => b.z - a.z); L.reds.forEach((c, i) => { c.id = i; }); L.line.sort((a, b) => a[0] - b[0]); L.jumpV = jumpV(T); return L;
}
