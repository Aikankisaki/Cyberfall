// A test player. It knows the way drawn in the level, looks a second and a bit ahead by trying things out on a copy of the run, and steers for the clear way nearest to that line,
// or, if it is daring, for the clear way that passes things closest. On a roof it runs along the drawn line, leaps where a leap is due and jumps off the walls it was told to.
import { DT, C } from './rules.js';
import { W, H } from './level.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), none = () => ({ x: 0, z: 0, act: false, slide: false });
const along = (P, at, k) => { if (at <= P[0][0]) return P[0][k]; for (let i = 1; i < P.length; i++) if (at <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[k] + (b[k] - a[k]) * (at - a[0]) / (b[0] - a[0]); } return P.at(-1)[k]; };
const shaftOf = r => r.level.shafts.find(s => r.f >= s.edge - 2 && r.f <= s.f1 + s.mouth + 2 && r.y > s.floor - 1 && r.y < s.top + 95), glideOf = r => r.level.gaps.find(G => r.f > G.f0 - 14 && r.f < G.end && r.y < G.y0 + 55 && r.y > G.floor - G.len);
export class Pilot {
  // o.daring: goes for close calls. o.good: taps for well-timed landings. o.react: seconds it reacts late. o.wobble: metres its hand is off
  constructor(run, o = {}) { this.run = run; this.o = o; this.rnd = o.rnd || (() => 0.5); this.queue = []; this.n = 0; this.goal = null; this.off = [0, 0]; this.tapN = -99; }
  // ---- a goal is the drawn line, a spot across the shaft {x, F} or a height above the middle of the glide {x, h}. Here: how far it is, to the right and square to the path
  want(r, g) {
    const s = shaftOf(r), G = glideOf(r), c = Math.cos(r.dir), k = Math.sin(r.dir);
    if (G && (r.f > G.f0 || r.glide)) { const f = r.f + r.v * c * 0.3, y = r.y - r.v * k * 0.3, at = clamp((f - G.f0) / Math.cos(C.wings), 0, G.len), h = g.line ? along(G.line, at, 2) : g.h ?? 0, x = g.line ? along(G.line, at, 1) : g.x; return [x - r.x, clamp(G.at(at, h)[1] - y, -20, 20) * c]; }
    if (s) { const d = s.top - r.y + r.v * k * 0.3; return [(g.line ? along(s.line, d, 1) : g.x) - r.x, ((g.line ? s.c + along(s.line, d, 2) : g.f) - r.f) * k]; } return [(g.line ? 0 : g.x) - r.x, 0];
  }
  aim(r, g, off) { const [x, n] = this.want(r, g), k = C.settle / r.v + (this.o.react || 0) * 0.8; return { x: clamp((x + off[0] - r.sx * k) / 3, -1, 1), z: -clamp((n + off[1] - r.sn * k) / 3, -1, 1) }; } // it knows how long the body takes to answer
  step() { const r = this.run, o = this.plan(r); if (!this.o.react) return o; this.queue.push(o); return this.queue.length > this.o.react / DT ? this.queue.shift() : none(); }
  plan(r) {
    const L = r.level, out = none(), o = this.o, late = o.react || 0; this.n++; if (this.n % 60 === 1 && o.wobble) this.off = [(this.rnd() * 2 - 1) * o.wobble, (this.rnd() * 2 - 1) * o.wobble];
    const D = L.decks.find(d => r.f > d.af - 1 && r.f < d.bf + 1 && r.y > d.y(r.f) - 5 && r.y < d.y(r.f) + 25 && !r.glide); // on a roof, or hopping over it
    if (D) {
      this.goal = null; const at = r.f - D.af, slow = C.settle / r.v + late * 0.8; let x = along(D.line, at + 8 + r.v * (0.1 + late), 1), firm = false;
      if (r.state === 'run') {
        this.k = 0; this.jumped = r.kicks; this.slip ??= o.wobble ? (this.rnd() - 0.5) * 0.14 : 0; const j = D.jumps.find(j => j.f > r.f + 0.5);
        if (j && j.kind === 'hole' && j.f - r.f < r.v * (0.12 + late)) { x = j.way[0][0] * 30; firm = true; }
        if (j && j.kind === 'over') out.slide = j.f - r.f < r.v * (0.22 + late + this.slip); else if (j && j.f - r.f < r.v * ((j.kind === 'hole' ? 0.07 : j.kind === 'gap' ? 0.06 : 0.2) + late + this.slip)) this.tap(j);
      } else { // over a hole: to the wall, along it, off it when it is time, to the other one
        this.slip = undefined; const hole = D.jumps.find(j => j.kind === 'hole' && r.f > j.f - 16 && r.f < j.to + 2); if (r.kicks > (this.jumped ?? 0)) { this.jumped = r.kicks; this.k++; }
        const step = hole?.way[this.k]; if (step) { const [side, secs] = step, soon = (L.half(r.f, side) - 0.9 - side * r.x) / Math.max(2, side * r.sx); if (!(r.ranOn === side && !r.wr)) { x = side * 30; firm = true; } if (secs !== undefined && (r.wr?.side === side ? r.wr.t >= secs - late : late > secs && soon < late - secs && soon > 0)) this.tap(hole.f + this.k * 0.1); }
        else if (hole && this.k && r.dir > 0 && hole.to - r.f > 6 + r.v * late) { x = (r.x > 0 ? -1 : 1) * 30; if (r.ranOn) x = -r.ranOn * 30; firm = true; } // coming down too soon after the last jump: over to the other wall, as anyone would
      }
      out.x = clamp((x + (firm ? 0 : this.off[0]) - r.x - r.sx * slow) / 2.5, -1, 1); out.act = this.n - this.tapN < 9; if (o.good && r.state === 'air' && !r.wr && r.landsIn() < 0.12) out.act = true; return out;
    }
    this.slip = undefined; if (r.state !== 'air') { this.goal = null; return out; } if (o.good && r.glide && r.landsIn() < 0.12) out.act = true; // one tap, held until the feet are down
    if (this.n % 12 === 1 || !this.goal) this.goal = this.choose(r); return Object.assign(out, this.aim(r, this.goal, this.off));
  }
  tap(key) { if (this.key === key && this.n - this.tapN < 30 + (this.o.react || 0) / DT) return; this.key = key; this.tapN = this.n; } // one short tap for one thing, and once more if nothing came of it
  test(r, g) { // flies a copy for a moment, with every way a shaky hand can be off
    const w = (this.o.wobble || 0) * 0.8, N = Math.round((this.o.look ?? 1.15) / DT); let bad = 0, close = 0; for (const q of w ? [[-w, -w], [w, w], [w, -w], [-w, w]] : [[0, 0]]) { const c = r.clone(); let i = 0; for (; i < N && c.state === 'air'; i++) { c.step({ ...this.aim(c, g, q), act: false }); c.events.length = 0; } if (c.state === 'fail') bad += 1000 - i * 3; else if (c.scrapeCd > 0) bad += 10; close += c.nears - r.nears; } return { bad, close };
  }
  choose(r) {
    if (r.cp !== this.cp) { this.cp = r.cp; this.crashes = r.fails; } const daring = this.o.daring && r.fails - this.crashes < 2, // two crashes in the same stretch, and it takes the easy way there, as anyone would
      line = { line: true }, a = this.test(r, line); if (!daring && !a.bad) return line; let best = line, bs = a.bad - (daring ? a.close * 40 : 0); const G = glideOf(r), glide = G && (r.f > G.f0 || r.glide), s = shaftOf(r), P = s && s.at(r.y - r.v * 0.45), c = P ? P.c : r.f; // the part of the shaft it will be in
    for (const x of [-21, -14, -7, 0, 7, 14, 21]) for (const h of glide ? [-14, -7, 0, 7, 14] : [-23, -15, -7, 0, 7, 15, 23]) { const g = glide ? { x, h } : { x: x * (P ? P.w / W : 1), f: c + h * (P ? P.h / H : 1) }, q = this.test(r, g), v = q.bad - (daring ? q.close * 40 : 0) + Math.abs(g.x - r.x) * 0.3 + (glide ? Math.abs(h) : s ? Math.abs(g.f - r.f) : 0) * 0.3; if (v < bs) { bs = v; best = g; } } return best;
  }
}
export function play(run, o = {}, max = 120) { const p = new Pilot(run, o), log = []; while (run.state !== 'done' && run.time < max && !(o.until && o.until(run))) { const i = p.step(); run.step(i); if (o.see) o.see(run, i); for (const e of run.events) log.push({ t: run.time, f: run.f, y: run.y, x: run.x, v: run.v, ...e }); run.events.length = 0; if (run.fails > (o.fails ?? 25)) break; } return log; }
