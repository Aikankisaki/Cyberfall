// A test player. The page uses it to check your settings, the tests to check the level. It follows the line drawn in the level, jumps, slides and kicks when a player would, and looks ahead in the big drops.
import { R, airTime } from './rules.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lineAt = (L, f) => { const p = L.line; if (f <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (f <= p[i][0]) { const a = p[i - 1], b = p[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / Math.max(0.01, b[0] - a[0]); } return p.at(-1)[1]; };
export class Pilot {
  // late: seconds every press comes late (or early). wobble: how badly it steers. rnd: random numbers
  constructor(run, o = {}) { this.run = run; this.early = o.early ?? 0.12; this.err = o.err || 0; this.wobble = o.wobble || 0; this.rnd = o.rnd || (() => 0.5); this.edgeDive = o.dive; this.kicks = o.kicks ?? 0.72; this.force = o.force; this.n = 0; this.jit = {}; this.off = 0; this.tx = null; }
  slip(key) { return this.jit[key] ??= (this.rnd() * 2 - 1) * this.err; }
  step() {
    const r = this.run, L = r.level, T = r.tune, out = { x: 0, jump: false, dive: false }; this.n++; if (this.n % 60 === 1) this.off = (this.rnd() * 2 - 1) * this.wobble;
    let tx = lineAt(L, r.f + r.v * 0.2) + this.off;
    if (r.state === 'run') {
      const roof = r.roofAt(r.f), at = L.roofs.indexOf(roof), next = L.roofs[at + 1], last = next && next.f0 > roof.f1 ? roof.f1 : Infinity, drop = L.drops.some(d => Math.abs(d.f0 - last) < 1);
      if (!drop && last - r.f < r.v * (this.early + this.slip('e' + at + r.fails))) out.jump = true;
      for (const c of L.reds) { const g = -c.z - r.f; if (g < -3 || g > 80) continue; if (c.kind === 'hurdle' && g > 0 && g < r.v * (0.34 + this.slip('h' + c.id + r.fails) * 0.8)) out.jump = true; if (c.kind === 'bar' && g < r.v * (0.3 + this.slip('b' + c.id + r.fails) * 0.8)) out.dive = true; }
      if (out.dive) out.jump = false;
    } else if (r.state === 'wall') { const more = L.walls[L.walls.indexOf(r.wall) + 1], k = T.wall * this.kicks + this.slip('w' + r.wall.id + r.fails); if (r.wallT > k || r.f > r.wall.f1 - r.v * 0.12) out.jump = true; tx = r.x; if (more) tx = r.x; }
    else if (r.kickT > 0) tx = r.x;
    else if (r.drop && this.n % 10 === 0) { // big drop: try a few ways ahead, take the clear one nearest the line
      let best = -1e9; const want = lineAt(L, r.f + r.v * 0.35); const tries = this.wobble ? [-this.wobble, this.wobble] : [0]; /* leave room for your own shaky hand */ for (const x of [want, r.x, -22, -18, -14, -10, -6, -2, 2, 6, 10, 14, 18, 22]) { let bad = 0; for (const w of tries) { const c = r.clone(); let n = 0; for (; n < 170 && c.state === 'air'; n++) c.step({ x: clamp((x + w - c.x) / 3, -1, 1), jump: false, dive: false }); if (c.state === 'fail') bad += n - 1000; } const s = bad - Math.abs(x - want) - Math.abs(x - r.x) * 0.3; if (s > best) { best = s; this.tx = x; } }
    }
    if (r.drop && this.tx !== null) tx = this.tx + this.off; else this.tx = null;
    out.x = clamp((tx - r.x) / 2.5, -1, 1); if (r.state === 'air' && !r.drop && this.edgeDive) out.dive = true;
    out.jump = out.jump && !r.held; return this.force ? this.force(r, out) : out;
  }
}
export function play(run, o, max = 200) { const p = new Pilot(run, o), log = []; while (run.state !== 'done' && run.time < max && !(o && o.until && o.until(run))) { run.step(p.step()); for (const e of run.events) log.push({ t: run.time, at: run.f, v: run.v, ...e }); run.events.length = 0; if (run.fails > (o?.fails ?? 40)) break; } return log; }
