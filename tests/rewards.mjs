// Do near misses and wall falling pay as promised? Uses the real physics on a tiny made-up shaft.
import { Sim } from '../src/sim.js'; import { PR, CHAIN } from '../src/config.js';
let bad = 0; const ok = (p, t) => { console.log(`${p ? 'PASS' : 'FAIL'} ${t}`); if (!p) bad++; };
const box = (id, x, y, z, hx, hy, hz, name) => ({ id, k: 0, x, y, z, hx, hy, hz, name });
function level(slabs) { // one long wall on the right with its face at x = 20, plus slabs you can pass
  const col = [box(0, 30, -2000, 0, 10, 2100, 60, 'tower'), ...slabs.map(([d, x], i) => box(i + 1, x, -d, 0, 5, 1.5, 5, 'bridge'))];
  return { col, count: col.length, buckets: Array.from({ length: 101 }, () => col), depth: 4000, start: [0, 0], steam: [], roomAt: () => ({ cx: 0, cz: 0, hw: 40, hd: 40, pace: 1 }), pad: { x: 0, z: 0, r: 8 }, safe: (d, o) => { o.x = 0; o.z = 0; return o; } };
}
function fall(slabs, x, secs, wings = false, move) { const s = new Sim(level(slabs)), ev = []; s.x = x; for (let i = 0; i < secs * 120; i++) { s.step({ x: move ? move(s) : 0, z: 0, wings }); ev.push(...s.events.splice(0)); } return { s, ev, of: t => ev.filter(e => e.type === t) }; }
const at = gap => 20 - PR - gap; // this far from the wall
{ const open = fall([], 0, 4).s, near = fall([], at(3), 4).s, hug = fall([], at(0.6), 4).s, half = fall([], at(0.6), 2).s;
  ok(near.score + near.wall.pot > open.score && hug.score + hug.wall.pot > 2.5 * (open.score), `falling 0.6 m from a wall for 4 s: ${Math.round(hug.score + hug.wall.pot)} points, 3 m away ${Math.round(near.score + near.wall.pot)}, open air ${Math.round(open.score)}`);
  ok(hug.wall.pot > 3 * half.wall.pot, `a wall run grows the longer you hold it: ${Math.round(half.wall.pot)} after 2 s, ${Math.round(hug.wall.pot)} after 4 s`);
  const w = fall([], at(0.6), 4, true).s; ok((w.score + w.wall.pot) / w.depth < (hug.score + hug.wall.pot) / hug.depth, 'open wings beside a wall pay less per metre than diving beside it'); }
{ const r = fall([], at(0.6), 7, false, s => s.time > 3 ? -1 : 0), e = r.of('wall')[0]; ok(e && e.pts > 500 && Math.abs(r.s.parts.skim - e.pts) < r.s.parts.skim, `leaving the wall cleanly banks the run: +${Math.round(e?.pts)} for ${Math.round(e?.m)} m`);
  const c = fall([], at(0.6), 7, false, s => s.time > 3 ? 0.5 : 0); ok(c.of('lost').length === 1 && !c.of('wall').length && c.s.wall.pot === 0, `touching the wall loses the run: ${Math.round(c.of('lost')[0]?.pts)} points gone`); }
{ const long = fall([], at(0.6), 16); ok(long.of('wall').length === 1 && long.of('wall')[0].full && long.s.wall.pot === 0, `one wall pays for ${Math.round(long.of('wall')[0]?.m)} m and then stops, so sliding down it for ${Math.round(long.s.depth)} m is not the best way to score`);
const to = s => s.time < 6 ? at(0.6) : s.time < 8.5 ? at(9) : at(0.8), hop = fall([], at(0.6), 14, false, s => Math.max(-1, Math.min(1, (to(s) - s.x) * 0.25 - s.vx * 0.02))); ok(hop.of('wall').length === 2 && !hop.of('lost').length, `leave it for a moment and it pays again: ${hop.of('wall').map(e => '+' + Math.round(e.pts)).join(', ')}`); }
{ const d = [300, 400, 500, 600, 700], gap = g => d.map(q => [q, 5 + PR + g]), pts = g => fall(gap(g), 0, 14).of('near'); const razor = pts(0.4), close = pts(1.4), near = pts(3), far = pts(5);
  ok(razor[0].tier === 2 && close[0].tier === 1 && near[0].tier === 0 && !far.length, `three steps: ${near.length} Near at 3 m, ${close.length} Close at 1.4 m, ${razor.length} Razor at 0.4 m, nothing at 5 m`);
  ok(razor[0].pts > 1.8 * close[0].pts && close[0].pts > 1.8 * near[0].pts, `closer pays more: ${[near, close, razor].map(a => Math.round(a[0].pts)).join(', ')} points`);
  ok(razor.map(e => e.chain).join() === '1,2,3,4,5', `misses in a row count up: ${razor.map(e => `${e.chain}: +${Math.round(e.pts)}`).join(', ')}`);
  const slow = fall([[300, 5 + PR + 1], [300 + 62 * (CHAIN.time + 1.6), 5 + PR + 1]], 0, 12).of('near'); ok(slow.length === 2 && slow[1].chain === 1, `wait more than ${CHAIN.time} s and the row starts again`);
  const pair = fall([[300, 5 + PR + 1], [300, -5 - PR - 1]], 0, 8).of('near'); ok(pair.length === 1, 'one gap with two sides counts once'); }
{ const r = fall([[300, 5 + PR + 1], [380, 0]], 0, 9); ok(r.of('near').length === 1 && r.of('crash').length > 0 && r.s.chain === 0, 'a crash ends the row'); }
console.log(bad ? `${bad} FAILED` : 'rewards OK'); process.exitCode = bad ? 1 : 0;
