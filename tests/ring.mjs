// How often is the target ring confusing? Flies whole dives and measures what is behind the ring on screen, ten times a second.
// node tests/ring.mjs [seeds]   or   node tests/ring.mjs at <level> <bot> 10,25,37   to look at single moments
import { Fx, GR } from '../src/fx.js'; import { getLevel } from '../src/levels.js'; import { Sim } from '../src/sim.js'; import { Bot } from '../src/bot.js'; import { TUNE } from '../src/config.js';
if (process.env.GR) Object.assign(GR, JSON.parse(process.env.GR)); const small = 0.1, TH = 0.8, NEAR = 260;
export function judge(f, s, g) { // share of the ring's disc with red behind it, and whether it touches a hologram or a gold gate
  const D = s.depth, dd = g[0] - D, w = Math.max(g[3] / dd, 0.088 * TH) * 1.17 * (f.wantSize || 1), cx = (g[1] - s.x) / dd, cz = (g[2] - s.z) / dd, list = f.near(s); let red = 0, wall = [0, 0, 0, 0, 0], n = 0;
  for (let r = 0; r <= 4; r++) for (let i = 0; i < (r ? r * 8 : 1); i++) { const a = i / (r * 8 || 1) * 6.2832, q = w * r / 4, e = f.cast(list, s.x, D, s.z, cx + Math.cos(a) * q, cz + Math.sin(a) * q, NEAR, 0); n++; if (f.roof && e < NEAR) red++; else if (!f.roof) [20, 40, 60, 90, 140].forEach((k, j) => { if (e < dd + k) wall[j]++; }); }
  let twin = ''; for (const c of s.level.col) if ((c.smash === 'holo' || c.gate) && !s.done[c.id]) { const e = -c.y - D; if (e > 30 && e < 170 && f.sees(s, c.x, -c.y, c.z, 0) && Math.hypot((c.x - s.x) / e - cx, (c.z - s.z) / e - cz) < w + Math.max(c.hx, c.hz) / e) twin = c.gate ? 'gate' : 'holo'; }
  return { red: red / n, wall: wall.map(k => k / n), twin };
}
export function fly(li, kind, seed, each) {
  const L = getLevel(li), s = new Sim(L, undefined, 5), b = new Bot(s, kind, seed), f = Object.create(Fx.prototype); f.small = small; let g = null, k = 0, lx = 0, lz = 0, gt = 0;
  while (s.state !== 'landed' && s.time < 200) {
    for (let i = 0; i < 4; i++) s.step(b.input()); s.events.length = 0; k++; const v = Math.max(34, -s.vy), a = 1 - Math.exp(-14 / 30); lx += (s.vx * TUNE.look / v - lx) * a; lz += (s.vz * TUNE.look / v - lz) * a;
    if (s.state !== 'dive') { g = null; continue; } f.view = { x: lx, z: lz, tx: TH * 16 / 9, ty: TH }; gt -= 1 / 30; const look = gt <= 0; if (look) gt = 0.1; const o = g; g = f.choose(s, g, look); if (g && (look || o !== g)) f.fit(s, g); if (k % 3 === 0 && s.level.depth - s.depth > 60) each(s, f, g, o !== g);
  }
  return s;
}
const main = /ring\.mjs$/.test(process.argv[1]);
if (!main) { /* used by another script */ } else if (process.argv[2] === 'at') { const at = process.argv[5].split(',').map(Number); let i = 0; fly(process.argv[3] - 1, process.argv[4], 1, (s, f, g) => { if (i < at.length && s.time >= at[i] - 0.06) { const j = g ? judge(f, s, g) : null; console.log(`L${process.argv[3]} ${process.argv[4]} ${at[i++]} s:`, f.veil ? 'ring hidden, gold gap ahead' : j ? `red ${(j.red * 100).toFixed(0)}% wall ${j.wall.map(q => (q * 100).toFixed(0)).join('/')} ${j.twin} | ${(g[0] - s.depth).toFixed(0)} m ahead` : 'no ring'); } }); }
else {
  const seeds = +(process.argv[2] || 4), T = { n: 0, red: 0, twin: 0, none: 0, sw: 0 };
  for (let li = 0; li < 3; li++) for (const kind of ['cautious', 'risky']) { const r = { n: 0, red: 0, holo: 0, gate: 0, none: 0, sw: 0, jump: 0 }; let time = 0, last = null;
    for (let k = 1; k <= seeds; k++) time += fly(li, kind, k, (s, f, g) => { r.n++; if (g !== last) { r.sw++; if (g && last) { const e = Math.max(10, last[0] - s.depth), h = g[0] - s.depth; if (Math.hypot((g[1] - s.x) / h - (last[1] - s.x) / e, (g[2] - s.z) / h - (last[2] - s.z) / e) > 0.3) r.jump++; } last = g; } if (g && f.veil) { r.veil = (r.veil || 0) + 1; return; } if (!g) { r.none++; return; } const j = judge(f, s, g); if (j.red >= 0.15) r.red++; if (j.wall[1] >= 0.6) r.wall = (r.wall || 0) + 1; if (j.twin) r[j.twin]++; }).time;
    const p = x => (x / r.n * 100).toFixed(1) + '%'; console.log(`L${li + 1} ${kind.padEnd(8)} red behind ring ${p(r.red)} | flat on a wall ${p(r.wall || 0)} | on a hologram ${p(r.holo)} | on a gold gate ${p(r.gate)} | no ring ${p(r.none)} | hidden at a gold gap ${p(r.veil || 0)} | new target every ${(time / r.sw).toFixed(1)} s`); T.n += r.n; T.red += r.red; T.wall = (T.wall || 0) + (r.wall || 0); T.twin += r.holo + r.gate; T.none += r.none; T.jump = (T.jump || 0) + r.jump; T.time = (T.time || 0) + time; }
  console.log(`all dives: red ${(T.red / T.n * 100).toFixed(1)}%, flat on a wall ${(T.wall / T.n * 100).toFixed(1)}%, hologram or gate ${(T.twin / T.n * 100).toFixed(1)}%, no ring ${(T.none / T.n * 100).toFixed(1)}%, big jump every ${(T.time / T.jump).toFixed(1)} s`);
}
