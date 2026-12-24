// Checks the planned lines: clear of hazards, steerable, and no straight fall gets far.
import { getLevel, LEVEL_COUNT } from '../src/levels.js';
import { dist } from '../src/sim.js';
const only = process.argv[2]; let bad = 0; const O = {};
for (let i = 0; i < LEVEL_COUNT; i++) {
  if (only !== undefined && +only !== i) continue;
  const L = getLevel(i), clear = (x, d, z, mv, wall) => // wall: on a marked wall run a plain wall may be close, a hazard may not
     { let m = 99, w = null; for (const c of L.buckets[Math.floor((d + 40) / 40)]) { if (c.sensor || c.smash || !!c.mv !== mv || wall && c.name === 'tower' && dist(c, x, -d, z, 0, O) >= 2.3) continue; if (mv) { for (let t = 0; t < 12; t += 0.25) { const e = dist(c, x, -d, z, t, O); if (e < m) { m = e; w = c; } } } else { const e = dist(c, x, -d, z, 0, O); if (e < m) { m = e; w = c; } } } return [m, w]; };
  for (const [name, min, slope] of [['safe', 4, [0.31, 0.35, 0.4][i]], ['risk', i === 2 ? 0.5 : 1.1, 0.42]]) {
    let last = null, worst = 99, ws = 0, flag = -99;
    for (let d = 4; d < L.depth - 6; d += 2) {
      const p = L[name](d), [m, c] = clear(p.x, d, p.z, false, name === 'safe' && L.runs.some(r => r.w(d) > 0)), s = last ? Math.hypot(p.x - last.x, p.z - last.z) / 2 : 0; last = { x: p.x, z: p.z };
      let mm = 99; if (name === 'safe') mm = clear(p.x, d, p.z, true)[0];
      worst = Math.min(worst, m, mm); ws = Math.max(ws, s);
      if ((m < min && c.name !== 'fan' || s > slope || mm < 3) && d > flag + 25) { flag = d; bad++; const R = L.roomAt(d); console.log(`  L${i + 1} ${name} depth ${d} (room ${L.rooms.indexOf(R) + 1} +${d - R.d0}) clear ${m.toFixed(1)} ${c && c.name} movers ${mm.toFixed(1)} slope ${s.toFixed(2)} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`); }
    }
    console.log(`L${i + 1} ${name}: tightest ${worst.toFixed(1)} m, steepest ${ws.toFixed(2)}`);
  }
  console.log(`L${i + 1} easy wall runs on the safe line: ${L.runs.map(r => Math.round(r.d0) + '-' + Math.round(r.d1)).join(', ')} m; wide gold gate: ${L.easy ? Math.round(L.easy[0]) + ' m, radius ' + L.easy[3].toFixed(1) : 'none'}`); if (L.runs.length < 3 || !L.easy) bad++;
  // longest straight drop from anywhere
  let far = 0, at = ''; const tops = []; const x0 = Math.min(...L.rooms.map(r => r.cx - r.hw)), x1 = Math.max(...L.rooms.map(r => r.cx + r.hw)), z0 = Math.min(...L.rooms.map(r => r.cz - r.hd)), z1 = Math.max(...L.rooms.map(r => r.cz + r.hd));
  for (let x = x0; x <= x1; x += 3) for (let z = z0; z <= z1; z += 3) { let run = 0; for (let d = 2; d < L.depth; d += 1.5) { if (clear(x, d, z, false)[0] < 0.8) run = 0; else { const R = L.roomAt(d); if (Math.abs(x - R.cx) > R.hw + 5 || Math.abs(z - R.cz) > R.hd + 5) run = 0; else run += 1.5; } if (run > (tops[tops.length - 1]?.[1] === x + ',' + z ? tops[tops.length - 1][0] : 900)) { if (tops[tops.length - 1]?.[1] === x + ',' + z) tops.pop(); tops.push([run, x + ',' + z, d]); } if (run > far) { far = run; at = `${x},${z} ending ${d}`; } } }
  let d = 0; for (; d < L.depth; d++) if (clear(L.start[0], d, L.start[1], false)[0] < 0.8) break;
  console.log(`L${i + 1} depth ${L.depth} m, straight fall from the start hits at ${d} m, longest straight drop anywhere ${far.toFixed(0)} m (${at}), colliders ${L.count}`);
  if (process.argv[3]) { tops.sort((a, b) => b[0] - a[0]); const seen = []; for (const t of tops) { const [x, z] = t[1].split(',').map(Number); if (seen.every(s => Math.hypot(s[0] - x, s[1] - z) > 9 || Math.abs(s[2] - t[2]) > 300)) { seen.push([x, z, t[2]]); if (seen.length < 14) console.log('   drop', t[0].toFixed(0), 'm at', t[1], 'from', (t[2] - t[0]).toFixed(0), 'to', t[2]); } } }
  if (far > 2000 || d > 600) bad++;
}
console.log(bad ? `${bad} problems` : 'routes OK'); process.exitCode = bad ? 1 : 0;
