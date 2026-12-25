// Steers only at the target ring on screen and never looks at obstacles. If the ring lies, this bot crashes.
import { Fx, GR } from '../src/fx.js'; import { getLevel } from '../src/levels.js'; import { Sim } from '../src/sim.js'; import { TUNE } from '../src/config.js';
if (process.env.GR) Object.assign(GR, JSON.parse(process.env.GR)); const runs = +(process.argv[2] || 20); let bad = 0;
for (let li = 0; li < 3; li++) for (const small of [0.1, 0.075]) {
  const crashes = [], times = [], spots = {}; let done = 0;
  for (let k = 0; k < runs; k++) {
    const L = getLevel(li), s = new Sim(L, undefined, k * 2.7, Math.sin(k * 7) * 3, Math.cos(k * 5) * 3), f = Object.create(Fx.prototype); f.small = small; let g = null, n = 0, c = 0; const inp = { x: 0, z: 0, wings: false };
    while (s.state !== 'landed' && s.time < 240 && n++ < 40000) {
      if (s.state === 'dive') { const v = Math.max(34, -s.vy), up = small < 0.1; f.view = { x: s.vx * TUNE.look / v, z: s.vz * TUNE.look / v, tx: up ? 0.42 : 1.4, ty: up ? 0.92 : 0.78 }; g = f.choose(s, g, n % 12 === 0); if (g) { const t = Math.max(0.25, (g[0] - s.depth) / Math.max(20, -s.vy)), k2 = 1.6 / t; const ax = (g[1] - s.x) * k2 / 26, az = (g[2] - s.z) * k2 / 26, m = Math.max(1, Math.hypot(ax, az)); inp.x = ax / m; inp.z = az / m; } else { inp.x = inp.z = 0; } inp.wings = s.depth > L.depth - 70; } else g = null;
      s.step(inp); for (const e of s.events) if (e.type === "crash") { c++; const q = Math.round(s.depth / 20) * 20; spots[q] = (spots[q] || 0) + 1; }
      s.events.length = 0;
    }
    if (s.state === 'landed') done++; crashes.push(c); times.push(s.time);
  }
  crashes.sort((a, b) => a - b); times.sort((a, b) => a - b); const med = crashes[runs >> 1]; if (done < runs || med > 2 || Object.values(spots).some(n => n >= runs / 2)) bad++; // no single spot may catch half the runs
  console.log(`L${li + 1} ${small === 0.1 ? 'wide screen ' : 'phone upright'} finished ${done}/${runs} | median crashes ${med} (max ${crashes.at(-1)}) | median time ${times[runs >> 1].toFixed(1)}s | crash spots ${JSON.stringify(spots)}`);
}
console.log(bad ? 'FAIL following the ring is not safe enough' : 'follow OK'); process.exitCode = bad ? 1 : 0;
