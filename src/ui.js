const $ = id => document.getElementById(id);
export class Ui {
  constructor(G) { this.G = G; $('ui').innerHTML = '<div id="hud"></div><div id="start"><h1>LAST MILE DOWN</h1><button id="go">START</button></div>'; $('go').onclick = async () => { await G.input.askTilt(); G.start(0); }; this.m = ''; this.t = 0; }
  show(s) { $('start').style.display = s === 'title' ? '' : 'none'; $('hud').style.display = s === 'hud' ? '' : 'none'; }
  event(e) { if (e.pts) { this.m = e.type.toUpperCase() + ' +' + Math.round(e.pts); this.t = 1; } }
  hud(s, dt) { this.t -= dt; $('hud').textContent = `${Math.round(s.score)}  x${s.mult.toFixed(1)}\n${Math.round(-s.vy)} m/s  ${Math.round(s.depth)} m  crashes ${s.crashes}\n${this.t > 0 ? this.m : ''}`; }
  results() {}
}
