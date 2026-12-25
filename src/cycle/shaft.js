// The shaft of the drop. It is built with the freefall game's own builder (src/builder.js): its rooms, walls, bridges, slots, lanes, fans, pipes, its safe line and its guide rings, in the
// size of its rooms with four walls. Added here: a mouth that leads you in, and in the last three seconds walls that lean in towards the landing curve.
// The shaft has its own coordinates, the freefall game's: x right, y down from 0 at the edge, z towards the bottom of the screen. World: f = D.f0 - z, height = D.y0 + y.
import { Builder } from '../builder.js';
import { TUNE, PR } from '../config.js';
import { C, smooth } from './rules.js';
const GREY = { walls: [1], layers: [0], metal: 1, deck: 1, joint: 1, neon: [1], holo: [1], pipes: [1], cars: [1], steamCol: 1, setback: 0, drop: 0 }; // nothing to dress: grey blocks. setback, drop: flush walls, so no grey edge sticks out into your way
class Shaft extends Builder { wallRuns() { return []; } easyGate() { } } // no green strips and no golden ring on the safe line
const H = C.hall, OPEN = [70, 170], MOUTH = 56; // half the width of the shaft; from where to where the mouth narrows (m below the edge), and half its width on top
// Planned by hand from the freefall game's patterns, turned and mixed so that every side of the shaft gets some. Metres below the edge. The steps between rows shrink from 73 to 36 m.
function plan(z0) {
  const b = new Shaft(9, GREY, 21), at = f => { b.o = 0; f(); b.o = b.R.d0; }, W = 'NESW';
  b.room(170, 0, 0, H, H, '', { safe: [[0, 0, z0], [110, 0, z0]] });
  b.room(270, 0, 0, H, H, W, { safe: [[35, 2, -8], [108, 5, 5], [176, 9, 13], [238, 10, 8], [269, 10, 2]] });
  at(() => { b.bridge(205, 'x', 7, 12); b.ledge(278, 'N', 0, 24, 62); b.blade(278, 'S', -16, 14, 16); b.blade(300, 'W', 0, 10, 14); b.lane(341, 'x', 1, 22, 24); b.lane(352, 'x', -9, -20, 26); b.lane(346, 'z', -20, 18, 26); b.slot(408, 'z', -15, 7, { w: 11 }); b.ledge(408, 'E', -14, 18, 28); });
  b.room(275, 0, 0, H, H, W, { safe: [[24, 10, -1], [74, 6, -11], [120, -3, -10], [162, -9, -4], [200, -7, 5], [236, -2, 11], [274, 0, 14]] });
  at(() => { b.tower(-22, 20, 16, 20, 430, 600); b.ledge(464, 'S', 4, 24, 52); b.blade(464, 'W', -14, 14, 18); b.fan(514, 14, 8, 9, 3, 1.5, { m: 4 }); b.ledge(514, 'W', -5, 18, 24); b.pipe(560, 'x', 6, 3); b.pipe(568, 'z', 8, 3); b.blade(560, 'E', -16, 14, 14); b.ledge(602, 'E', 0, 30, 62); b.drones(606, -20, -18, 'x', 6, 4, 2); b.bridge(640, 'x', -9, 12); b.blade(640, 'W', 14, 12, 14); b.pipe(676, 'z', 13, 3); b.pipe(678, 'z', -14, 3); b.blade(676, 'N', 0, 12, 14); });
  b.room(300, 0, 0, H, H, '', { safe: [[90, 0, 14], [195, 0, 13], [299, 0, 13]] }); b.R.pace = b.rooms[1].pace;
  return b.finish(0, 0);
}
export const ROWS = [205, 278, 346, 408, 464, 514, 560, 602, 640, 676], FUNNEL = 715;
const mix = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
export function makeDrop(edge, edgeY, T, v, vf) {
  const reach = 0.64 * T.tip * (v + vf) / 2 * 1.12; // metres you still fly forward while you tip over
  const f0 = edge + Math.max(H, reach), y0 = edgeY + C.mid, L = plan(f0 - edge - reach), S0 = f0 - edge, D = Object.assign(L, { edge, f0, y0, H });
  D.risk = L.safe; D.depth = Infinity; // the game's own landing pad is not used: the curve is
  D.reds = L.col.filter(c => !c.sensor && c.name !== 'tower'); D.greys = L.col.filter(c => c.name === 'tower'); D.inner = D.greys.filter(c => Math.abs(c.x) + c.hx < H + 1 && Math.abs(c.z) + c.hz < H + 1); // red caps go on these: falling on a roof ends the drop, as in the freefall game
  D.Y = d => y0 - d; D.F = z => f0 - z;
  // the landing face, on the side you came from (the bottom of the screen): a straight part leaning in, then a curve that ends flat
  { const k = C.lean, back = f0 - H, yc = y0 - C.contact - C.mid * Math.sin(k) - 14 * Math.cos(k), f1 = back + C.set + 14 * Math.sin(k) - C.mid * Math.cos(k), straight = (f1 - back) / Math.sin(k); // 14 m of straight wall below the spot where the safe line touches
    const turn = Math.PI / 2 - k, top = yc + straight * Math.cos(k), cf = f1 + C.bend * Math.cos(k), cy = yc + C.bend * Math.sin(k); D.face = { back, top, straight, length: straight + C.bend * turn };
    D.at = s => { if (s < straight) return { f: back + s * Math.sin(k), y: top - s * Math.cos(k), down: turn }; const a = k + Math.min(turn, (s - straight) / C.bend); return { f: cf - C.bend * Math.cos(a), y: cy - C.bend * Math.sin(a), down: Math.PI / 2 - a }; }; // down: how steep it is there, 0 is flat
    D.touch = (f, y) => { // how far along the face you are when your body meets it, or null
      if (y >= top) return null; const s = (top - y) * Math.cos(k) + (f - back) * Math.sin(k); if (s <= straight) return (f - back) * Math.cos(k) - (top - y) * Math.sin(k) <= C.mid ? s : null;
      const r = Math.hypot(f - cf, y - cy); return r >= C.bend - C.mid && y < cy ? straight + C.bend * Math.max(0, Math.min(turn, Math.atan2(cy - y, cf - f) - k)) : null; };
    const e = D.at(D.face.length); D.end = e.f; D.floor = e.y; D.height = edgeY - e.y; }
  // where the leading walls stand at this depth: [half width, z of the top one on the screen, z of the bottom one]
  D.funnel = [FUNNEL, C.contact + 20];
  D.walls = d => { if (d < FUNNEL) { const k = (d - OPEN[0]) / (OPEN[1] - OPEN[0]); return [mix(MOUTH, H, k), mix(-MOUTH, -H, k), mix(S0, H, k)]; } const k = (d - FUNNEL) / (C.contact - FUNNEL); return [mix(H, C.mouth, k), mix(-H, H - C.set - C.way, k), H]; };
  D.led = d => d > OPEN[0] && d < OPEN[1] + 2 || d >= FUNNEL && d <= D.funnel[1];
  const room = { ...L.rooms[0] }, inner = L.roomAt; // there the game's own soft edge does the pushing, from 6 m before the leaning wall
  D.roomAt = d => { const R = inner(d); if (d >= OPEN[1] && d < FUNNEL) return R; const [x, n, s] = D.walls(d), m = 6 * (d < FUNNEL ? smooth((OPEN[1] - d) / 40) : smooth((d - FUNNEL) / 60)); room.pace = R.pace; room.walls = R.walls; room.d0 = R.d0; room.d1 = R.d1; room.cx = 0; room.hw = x - m - 5; room.cz = (n + s) / 2 + (d < FUNNEL ? 0 : m / 2); room.hd = (s - n) / 2 - (d < FUNNEL ? m : m / 2) - 5; return room; };
  return D;
}
