// A test player. It knows the way drawn in the level, looks a second and a bit ahead by trying things out on a copy of the run, and steers for the clear way nearest to that line,
// or, if it wants to boost, for the clear way that fills the bar best.
import { DT, C } from './rules.js';
import { H } from './level.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), none = () => ({ x: 0, z: 0, wings: false, act: false });
const along = (P, at, k) => { if (at <= P[0][0]) return P[0][k]; for (let i = 1; i < P.length; i++) if (at <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[k] + (b[k] - a[k]) * (at - a[0]) / (b[0] - a[0]); } return P.at(-1)[k]; };
const shaftOf = r => r.level.shafts.find(s => r.f >= s.f0 - 2 && r.f <= s.f1 + s.mouth + 2 && r.y > s.floor - 1 && r.y < s.top + 95), glideOf = r => r.level.gaps.find(G => r.f > G.f0 - 14 && r.f < G.end && r.y < G.y0 + 55 && r.y > G.floor - G.len);
export class Pilot {
  // o.boost: collects close calls and boosts past every roof it can. o.good: taps for well-timed landings. o.react: seconds it reacts late. o.wobble: metres its hand is off. o.lead: metres sooner (or later) it opens its wings
  constructor(run, o = {}) { this.run = run; this.o = o; this.rnd = o.rnd || (() => 0.5); this.queue = []; this.n = 0; this.goal = null; this.off = [0, 0]; }
  // ---- a goal is the drawn line, a spot across the shaft {x, F} or a height above the middle of the glide {x, h}. Here: how far it is, to the right and square to the path
  want(r, g) {
    const s = shaftOf(r), G = glideOf(r), c = Math.cos(r.dir), k = Math.sin(r.dir);
    if (G && (r.f > G.f0 || r.w > 0)) { const f = r.f + r.v * c * 0.3, y = r.y - r.v * k * 0.3, at = clamp((f - G.f0) / Math.cos(C.wings), 0, G.len), h = g.line ? along(G.line, at, 2) : g.h ?? 0, x = g.line ? along(G.line, at, 1) : g.x; return [x - r.x, clamp(G.at(at, h)[1] - y, -20, 20) * c]; }
    if (s) { const d = s.top - r.y + r.v * k * 0.3; return [(g.line ? along(s.line, d, 1) : g.x) - r.x, (s.c + (g.line ? along(s.line, d, 2) : g.F ?? 0) - r.f) * k]; } return [(g.line ? 0 : g.x) - r.x, 0];
  }
  aim(r, g, off) { const [x, n] = this.want(r, g); return { x: clamp((x + off[0] - r.sx * 0.14) / 3, -1, 1), z: -clamp((n + off[1] - r.sn * 0.14) / 3, -1, 1) }; }
  wings(r) { // open them above a gap, hold them until you stand on the roof. After a boost, close them over the next shaft
    if (r.state !== 'air') return false; for (const G of r.level.gaps) { const roof = r.level.roofs[r.level.gaps.indexOf(G)]; if (r.f < G.f0 - 2 * H - 1 || r.f > roof.bf + 5 || r.hop === roof || r.y > G.floor + 122 + (this.o.lead || 0)) continue; return r.f < roof.bf - (r.v > 70 ? r.v * 0.12 : 0); } return false;
  }
  step() { const r = this.run, o = this.plan(r); if (!this.o.react) return o; this.queue.push(o); return this.queue.length > this.o.react / DT ? this.queue.shift() : none(); }
  plan(r) {
    const L = r.level, out = none(), o = this.o; this.n++; if (this.n % 60 === 1 && o.wobble) this.off = [(this.rnd() * 2 - 1) * o.wobble, (this.rnd() * 2 - 1) * o.wobble]; out.wings = this.wings(r);
    if (r.state === 'run') {
      let x = r.x; for (const c of L.near(r.y).reds) if (c.name === 'post' && -c.z > r.f - 3 && -c.z < r.f + 90 && Math.abs(r.x - c.x) < c.hx + 4) x = c.x - Math.sign(c.x) * (c.hx + 6); this.goal = null; this.slip ??= o.wobble ? (this.rnd() - 0.5) * 0.14 : 0;
      out.x = clamp((x + this.off[0] - r.x) / 2.5, -1, 1); if (r.roof.bf - 1.8 - r.f < r.v * (0.17 + (o.react || 0) + this.slip)) out.act = !r.held; return out;
    }
    this.slip = undefined; if (r.state !== 'air') { this.goal = null; return out; }
    if (o.good && r.landsIn() < 0.12) out.act = true; // one tap, held until the feet are down
    if (this.n % 12 === 1 || !this.goal) this.goal = this.choose(r);
    Object.assign(out, this.aim(r, this.goal, this.off));
    if (o.boost && r.bar >= 1 && r.action === 'boost' && this.n % 4 === 0) { const roof = L.roofs.find(q => q.bf > r.f && r.f > q.af - 70 && r.y > q.ay && r.y < q.ay + 110); if (roof && r.hop !== roof && this.clears(r, roof)) { out.act = !r.held; out.wings = true; } }
    return out;
  }
  clears(r, roof) { const c = r.clone(); c.held = false; c.step({ wings: true, act: true }); if (!c.boosting) return false; let n = 0; while (c.state === 'air' && n++ < 500 && c.f < roof.bf + 4) c.step({ wings: true }); return c.state === 'air' && c.f >= roof.bf + 4 && c.y > roof.ay + 3; }
  test(r, g) { // flies a copy for a moment, with every way a shaky hand can be off
    const w = (this.o.wobble || 0) * 0.8, N = Math.round((this.o.look ?? 1.15) / DT); let bad = 0, fill = 0; for (const q of w ? [[-w, -w], [w, w], [w, -w], [-w, w]] : [[0, 0]]) { const c = r.clone(); let i = 0; for (; i < N && c.state === 'air'; i++) { c.step({ ...this.aim(c, g, q), wings: this.wings(c), act: false }); c.events.length = 0; } if (c.state === 'fail') bad += 1000 - i * 3; else if (c.scrapeCd > 0) bad += 10; fill += Math.max(0, c.bar - r.bar); } return { bad, fill };
  }
  choose(r) {
    if (r.cp !== this.cp) { this.cp = r.cp; this.crashes = r.fails; } const daring = this.o.boost && r.bar < 1 && r.fails - this.crashes < 2, // two crashes in the same stretch, and it takes the easy way there, as anyone would
      line = { line: true }, a = this.test(r, line); if (!daring && !a.bad) return line; let best = line, bs = a.bad - (daring ? a.fill * 160 : 0); const G = glideOf(r), glide = G && (r.f > G.f0 || r.w > 0), s = shaftOf(r);
    for (const x of [-21, -14, -7, 0, 7, 14, 21]) for (const h of glide ? [-14, -7, 0, 7, 14] : [-23, -15, -7, 0, 7, 15, 23]) { const g = glide ? { x, h } : { x, F: h }, q = this.test(r, g), v = q.bad - (daring ? q.fill * 160 : 0) + Math.abs(x - r.x) * 0.3 + (glide ? Math.abs(h) : s ? Math.abs(s.c + h - r.f) : 0) * 0.3; if (v < bs) { bs = v; best = g; } } return best;
  }
}
export function play(run, o = {}, max = 120) { const p = new Pilot(run, o), log = []; while (run.state !== 'done' && run.time < max && !(o.until && o.until(run))) { const i = p.step(); run.step(i); if (o.see) o.see(run, i); for (const e of run.events) log.push({ t: run.time, f: run.f, y: run.y, x: run.x, v: run.v, ...e }); run.events.length = 0; if (run.fails > (o.fails ?? 25)) break; } return log; }
