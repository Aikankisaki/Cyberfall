// The Undercity dive as a plain test shaft: same rooms, same hazards, no decoration, nothing that scores.
// Pure data: no DOM, no Three.js. The level itself is only read, never changed.
import { getLevel } from '../levels.js';
import { curve } from '../sim.js';

export const SIDES = ['N', 'E', 'S', 'W'];
// inward normal of each wall (x, z)
export const NORMAL = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] };

export function makeWorld() {
  const L = getLevel(2), D = L.depth, faces = {};
  // Each room wall was two blocks set back a few metres from each other. Here it is one flat face,
  // and where two rooms do not line up the wall ramps from one to the other, so there is always floor to run on.
  for (const s of SIDES) {
    const inner = s === 'N' || s === 'W' ? Math.max : Math.min, k = [];
    const at = L.rooms.map(r => inner(...r.faces[s].map(f => f[2])));
    k.push([-120, at[0]]);
    for (let i = 1; i < at.length; i++) { const d = L.rooms[i].d0, h = Math.max(6, Math.abs(at[i] - at[i - 1]) * 1.4); k.push([d - h, at[i - 1]], [d + h, at[i]]); }
    k.push([D + 40, at[at.length - 1]]); faces[s] = k;
  }
  const face = (s, d) => { const k = faces[s]; let a = 0, b = k.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (k[m][0] <= d) a = m; else b = m; } const p = k[a], q = k[b], t = Math.max(0, Math.min(1, (d - p[0]) / (q[0] - p[0]))); return p[1] + (q[1] - p[1]) * t; };

  const wall = c => c.name === 'tower', inRoomWall = c => c.hx === 17 || c.hz === 17; // room walls are 34 m thick blocks, now replaced by the flat faces
  const boxes = L.col.filter(c => wall(c) && !inRoomWall(c)).map(c => ({ x: c.x, y: c.y, z: c.z, hx: c.hx, hy: c.hy, hz: c.hz }));
  // hazards: everything solid that is not a wall. Glass, holograms, gold rings and bonus gaps only existed to score, so they are gone.
  const reds = L.col.filter(c => !wall(c) && !c.sensor && !c.smash && !c.soft).map(c => ({ ...c }));
  for (const b of boxes) reds.push({ k: 0, x: b.x, y: b.y + b.hy + 0.5, z: b.z, hx: b.hx, hy: 0.5, hz: b.hz, name: 'roof' }); // a roof stops you dead, so it is red
  const cell = 40, nb = Math.ceil((D + 160) / cell), buckets = Array.from({ length: nb }, () => []), idx = d => Math.max(0, Math.min(nb - 1, Math.floor((d + 40) / cell)));
  for (const c of reds) for (let i = idx(-c.y - c.hy - 6); i <= idx(-c.y + c.hy + 6); i++) buckets[i].push(c);
  return { depth: D, faces, face, boxes, reds, near: d => buckets[idx(d)], path: curve(L.safePts) };
}
