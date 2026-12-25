// A pilot for the wall-running prototype: tries a handful of plans on a copy of the run and follows the best one.
const DIRS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
export class Pilot {
  constructor(run, { look = 2.2, every = 14, catches = true } = {}) { this.run = run; this.look = look; this.every = every; this.catches = catches; this.n = 0; this.plan = { x: 0, y: 0, x2: 0, y2: 0, at: 99, turn: 99 }; this.t = 0; }
  input(p = this.plan, t = this.t) { const late = t > p.turn; return { x: late ? p.x2 : p.x, y: late ? p.y2 : p.y, jump: t >= p.at && t < p.at + 0.1 }; }
  score(p) {
    const r = this.run.copy(), N = Math.round(this.look * 120); let best = r.gap, air = 0;
    for (let i = 0; i < N; i++) { r.step(this.input(p, i / 120)); if (r.state === 'crash') return -3000 + i * 5; if (r.state === 'won' || r.state === 'done') return 5000 - i; if (r.state === 'lost') return -4000; if (r.state === 'air') air++; best = Math.min(best, r.gap); }
    const off = Math.hypot(r.x - r.ox, r.z - r.oz), a = r.ahead; if (!this.catches) return r.depth - this.run.depth + (r.state === 'run' ? 15 : 0);
    return a > 70 ? r.depth - this.run.depth + (r.state === 'run' ? 15 : 0) - off * 0.2 : -best * 3 - Math.abs(a) - off * 0.6 - Math.max(0, r.v - 60) * (a < 20 ? 1 : 0.3);
  }
  step() {
    if (this.n++ % this.every === 0) {
      let top = { ...this.plan, at: this.plan.at - this.t, turn: this.plan.turn - this.t }; if (top.at < -0.05) top.at = 99; let s = this.score(top) + 3; // stay with a plan unless another is clearly better
      const run = this.run.state === 'run', jumps = run ? [99, 0, 0.5, 1] : [99], turns = [99, 0.5];
      for (const [x, y] of run ? [[0, 0], [1, 0], [-1, 0], [0.4, 0], [-0.4, 0]] : DIRS) for (const at of jumps) for (const turn of turns) for (const [x2, y2] of turn === 99 ? [[0, 0]] : DIRS) { const p = { x, y, x2, y2, at, turn }, q = this.score(p); if (q > s) { s = q; top = p; } }
      this.plan = top; this.t = 0;
    }
    const i = this.input(); this.t += 1 / 120; return i;
  }
}
