// Title, menus, in-dive display, options and the tuning panel. Plain HTML over the canvas.
import { TUNE, NEAR } from './config.js';
import { getLevel } from './levels.js';
import { TILT } from './input.js';
export const DIVES = [
  { name: 'Crown', note: 'Clean towers above the clouds, at dawn.', parcel: 'One live orchid. Keep upright.', stars: [20000, 48000] },
  { name: 'Neon Market', note: 'Signs, bridges and traffic that will not stop.', parcel: 'Forty dumplings, still hot.', stars: [22000, 50000] },
  { name: 'Undercity', note: 'Pipes, fans, steam and flooded streets.', parcel: 'A pump valve. They are waiting.', stars: [20000, 60000] },
];
const SLIDERS = [['dive', 'Fall speed', 40, 85], ['boost', 'Slipstream extra speed', 0, 0.7], ['steer', 'Steering strength', 14, 40], ['weight', 'Steering weight', 0.03, 0.4], ['wing', 'Speed with wings open', 18, 45], ['wingSteer', 'Turning with wings open', 18, 48], ['skim', 'How close counts as skimming', 1.5, 7], ['view', 'View width', 55, 100], ['viewSpeed', 'View widens with speed', 0, 40], ['bank', 'Lean into turns', 0, 2], ['look', 'Look where you steer', 0, 1], ['shake', 'Shake', 0, 2.5]];
const $ = (s, r = document) => r.querySelector(s), fmt = n => Math.round(n).toLocaleString('en-US');
const starRow = n => `<span class="stars" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

export class Ui {
  constructor(G) {
    this.G = G; const root = this.root = $('#ui'); this.last = {};
    root.innerHTML = `
<div id="hud" hidden>
  <div class="tl"><div id="score">0</div><div class="slip"><b id="mult">x1.0</b><span><i id="bar"></i></span></div></div>
  <div class="track"><i id="prog"></i><em id="pct"></em></div>
  <div id="speed"></div><div id="arrow"></div><div id="pops"></div><div id="low"><div id="combo"></div><div id="hint"></div></div><div id="banner"></div><div id="place"></div>
  <button id="wingb">WINGS</button>
  <div class="tr"><button id="b-tune" title="Tuning (T)" aria-label="Tuning"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#fff" stroke-width="2"><path d="M2 5h16M2 10h16M2 15h16"/><g fill="#fff"><circle cx="7" cy="5" r="2"/><circle cx="13" cy="10" r="2"/><circle cx="6" cy="15" r="2"/></g></svg></button><button id="b-mute" title="Sound (M)" aria-label="Sound"></button><button id="b-pause" title="Pause (Esc)" aria-label="Pause"><s></s></button></div>
</div>
<section id="title" class="scr"><div class="logo"><h1><span>Last</span><span>Mile</span><span>Down</span></h1></div>
  <div class="side"><button class="big" id="go">Start</button><button id="t-dives">Choose a dive</button><button id="t-tilt">Enable tilt</button><button id="t-opt">Options</button><p id="t-msg"></p></div></section>
<section id="dives" class="scr" hidden><h2>Choose a dive</h2><div class="cards"></div><button class="back">Back</button></section>
<section id="paused" class="scr mid" hidden><h2>Paused</h2><button class="big" id="p-go">Resume</button><button id="p-cal">Calibrate tilt</button><button id="p-again">Restart dive</button><button id="p-opt">Options</button><button id="p-quit">Quit to title</button><p id="p-msg"></p></section>
<section id="results" class="scr" hidden><div class="slipcard"></div><div class="side"><button class="big" id="r-next">Next dive</button><button id="r-again">Dive again</button><button id="r-dives">Choose a dive</button></div></section>
<section id="options" class="scr" hidden><h2>Options</h2><div class="opts">
  <div class="row"><span>Tilt steering</span><button id="o-tilt">Enable tilt</button><button id="o-cal">Calibrate</button><div class="dot"><i></i></div></div><p id="o-msg">Hold the phone the way you like, then press Calibrate.</p>
  <label class="row"><span>Tilt sensitivity</span><input type="range" id="o-sens" min="0.5" max="2" step="0.05"></label>
  <label class="row"><span>Swap left and right</span><input type="checkbox" id="o-invX"></label><label class="row"><span>Swap up and down</span><input type="checkbox" id="o-invY"></label>
  <label class="row"><span>Reduced motion</span><input type="checkbox" id="o-calm"></label><label class="row"><span>Sound off</span><input type="checkbox" id="o-mute"></label>
  <label class="row"><span>Picture quality</span><select id="o-quality"><option value="auto">Automatic</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option><option value="lowest">Lowest</option></select></label>
</div><button class="back">Back</button></section>
<section id="tune" class="scr" hidden><h2>Tuning</h2><div class="opts sl">${SLIDERS.map(([k, n, a, b]) => `<label class="row"><span>${n}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${(b - a) / 100}"><output></output></label>`).join('')}</div><div class="btns"><button id="u-copy">Copy settings</button><button id="u-reset">Reset</button><button class="big" id="u-close">Close</button></div><p id="u-msg"></p></section>`;
    this.el = {}; for (const e of root.querySelectorAll('[id]')) this.el[e.id] = e;
    const E = this.el, on = (id, f) => E[id].addEventListener('click', e => { e.currentTarget.blur(); G.snd.wake(); G.snd.ui(); f(e); });
    on('go', async () => { await this.tilt('t-msg', true); G.start(this.nextDive()); });
    on('t-dives', () => this.show('dives')); on('t-tilt', () => this.tilt('t-msg')); on('t-opt', () => this.show('options'));
    on('b-pause', () => this.pause()); on('b-mute', () => this.mute()); on('b-tune', () => this.toggleTune());
    on('p-go', () => this.resume()); on('p-again', () => G.start(G.level)); on('p-opt', () => this.show('options')); on('p-quit', () => this.quit());
    on('p-cal', () => { E['p-msg'].textContent = G.input.calibrate() ? 'Set. This hand position now means straight down.' : 'Tilt is not on. Turn it on in Options.'; });
    on('r-next', () => G.level < 2 ? G.start(G.level + 1) : this.quit()); on('r-again', () => G.start(G.level)); on('r-dives', () => this.show('dives'));
    on('o-tilt', () => this.tilt('o-msg')); on('o-cal', () => { E['o-msg'].textContent = G.input.calibrate() ? 'Set. This hand position now means straight down.' : 'No tilt yet. Press Enable tilt first.'; });
    for (const b of root.querySelectorAll('.back')) b.addEventListener('click', () => { G.snd.ui(); this.show(G.mode === 'pause' ? 'paused' : 'title'); });
    const save = () => G.store.set('opts', G.opts); E['o-sens'].oninput = e => { G.opts.sens = +e.target.value; save(); };
    for (const k of ['invX', 'invY', 'calm']) E['o-' + k].onchange = e => { G.opts[k] = e.target.checked; save(); }; E['o-mute'].onchange = () => this.mute(); E['o-quality'].onchange = e => { G.opts.quality = e.target.value; save(); G.applyQuality(); };
    for (const r of root.querySelectorAll('#tune input')) r.oninput = () => { G.tune[r.dataset.k] = +r.value; this.tuneText(); G.store.set('tune', G.tune); };
    on('u-reset', () => { Object.assign(G.tune, TUNE); G.store.set('tune', {}); this.tuneText(true); }); on('u-close', () => this.toggleTune());
    on('u-copy', async () => { const t = JSON.stringify(Object.fromEntries(SLIDERS.map(([k]) => [k, +G.tune[k].toFixed(3)])), null, 1); this.copied = t; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (e2) { /* shown below */ } a.remove(); } E['u-msg'].textContent = ok ? 'Copied. Paste it anywhere.' : t; });
    const W = E.wingb, set = v => e => { e.preventDefault(); e.stopPropagation(); G.input.wingBtn = v; W.classList.toggle('on', v); }; W.addEventListener('pointerdown', set(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) W.addEventListener(n, set(false));
    addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'KeyT') this.toggleTune(); if (e.code === 'KeyM') this.mute(); if (e.code === 'Escape' || e.code === 'KeyP') { if (this.cur === 'tune') this.toggleTune(); else if (G.mode === 'play') this.pause(); else if (G.mode === 'pause') this.resume(); else if (this.cur === 'options' || this.cur === 'dives') this.show('title'); } if (e.code === 'Enter' && document.activeElement === document.body) { const b = $(`#${this.cur} .big`); if (b) b.click(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); G.snd.hush(true); } else if (G.mode !== 'pause') G.snd.hush(false); });
    addEventListener('blur', () => { if (!G.manual) this.pause(); });
    G.input.onTilt = () => { for (const k of ['t-msg', 'o-msg']) E[k].textContent = 'Tilt is on.'; };
    this.muteIcon();
  }
  best() { return this.G.store.get('best', [0, 0, 0]); } stars() { return this.G.store.get('stars', [0, 0, 0]); }
  nextDive() { const i = this.stars().findIndex(s => !s); return i < 0 ? 0 : i; }
  async tilt(where, quiet) {
    const G = this.G, m = this.el[where], r = await G.input.askTilt(); if (G.input.tilt.seen) { m.textContent = 'Tilt is on.'; return; }
    if (r === 'denied') { m.textContent = 'Tilt was refused. Drag a finger to steer instead.'; return; } if (quiet) return;
    m.textContent = 'Looking for a tilt sensor'; setTimeout(() => { m.textContent = G.input.tilt.seen ? 'Tilt is on.' : location.protocol === 'https:' || location.hostname === 'localhost' ? 'No tilt sensor here. Drag, mouse or arrow keys steer instead.' : 'Phones only share tilt on https pages. Drag, mouse or arrow keys steer instead.'; }, 1200);
  }
  show(s) {
    const G = this.G, E = this.el; this.cur = s; for (const e of this.root.children) e.hidden = e.id !== s && !(e.id === 'hud' && (s === 'hud' || G.mode === 'pause' && s !== 'results')); E.hud.classList.toggle('dim', s !== 'hud');
    if (s === 'dives') { const b = this.best(), st = this.stars(); $('.cards').innerHTML = DIVES.map((d, i) => `<button class="card c${i}" data-i="${i}"><small>Dive ${i + 1} · ${getLevel(i).depth.toLocaleString('en-US')} m</small><strong>${d.name}</strong><span>${d.note}</span>${starRow(st[i])}<em>${b[i] ? 'Best ' + fmt(b[i]) : 'Not delivered yet'}</em></button>`).join(''); for (const c of this.root.querySelectorAll('.card')) c.onclick = async () => { G.snd.wake(); G.snd.ui(); await G.input.askTilt(); G.start(+c.dataset.i); }; }
    if (s === 'options') { E['o-sens'].value = G.opts.sens; for (const k of ['invX', 'invY', 'calm', 'mute']) E['o-' + k].checked = G.opts[k]; E['o-quality'].value = G.opts.quality; }
    if (s === 'tune') this.tuneText(true); if (s === 'paused') E['p-msg'].textContent = '';
    if (s === 'title') { E.go.textContent = this.stars().some(Boolean) ? 'Start dive ' + (this.nextDive() + 1) : 'Start'; }
    if (s === 'hud') { this.last = {}; E.pops.innerHTML = ''; E.hint.textContent = ''; }
  }
  tuneText(set) { for (const r of this.root.querySelectorAll('#tune input')) { if (set) r.value = this.G.tune[r.dataset.k]; const v = this.G.tune[r.dataset.k]; r.nextElementSibling.textContent = v < 5 ? v.toFixed(2) : Math.round(v); } }
  toggleTune() { const G = this.G; if (this.cur === 'tune') { this.show(this.before); if (G.mode === 'pause' && this.before === 'hud') this.resume(); return; } this.before = this.cur; if (G.mode === 'play') { G.mode = 'pause'; G.input.enabled = false; G.snd.hush(true); } this.show('tune'); }
  pause() { const G = this.G; if (G.mode !== 'play') return; G.mode = 'pause'; G.input.enabled = false; G.snd.hush(true); this.show('paused'); }
  resume() { const G = this.G; if (G.mode !== 'pause') return; G.mode = 'play'; G.input.enabled = true; G.snd.hush(false); this.show('hud'); }
  quit() { this.G.snd.stop(); this.G.demo(); this.show('title'); }
  mute() { const G = this.G; G.opts.mute = !G.opts.mute; G.store.set('opts', G.opts); G.snd.setMute(G.opts.mute); this.el['o-mute'].checked = G.opts.mute; this.muteIcon(); }
  muteIcon() { this.el['b-mute'].classList.toggle('off', this.G.opts.mute); }
  begin(i) { const d = DIVES[i], b = this.el.banner; b.innerHTML = `<small>Dive ${i + 1}</small><strong>${d.name}</strong><span>${d.parcel}</span>`; this.banT = 0; this.teach = i === 0 && !this.stars()[0]; this.said = {}; this.hintT = 0; this.plT = 9; this.el.place.style.opacity = 0; }
  pop(text, cls, pts) { const p = document.createElement('div'); p.className = cls; p.innerHTML = `${text}${pts ? `<b>+${fmt(pts)}</b>` : ''}`; const h = this.el.pops; h.prepend(p); while (h.children.length > 3) h.lastChild.remove(); p.age = 0; }
  event(e) {
    if (e.type === 'thread') this.pop('Threaded', 'gold', e.pts); if (e.type === 'smash') this.pop(e.kind === 'glass' ? 'Glass' : 'Hologram', 'ice', e.pts);
    if (e.type === 'near') this.combo(`${NEAR[e.tier][3]}${e.chain > 1 ? `<i>${e.chain} in a row</i>` : ''}`, e.pts, 't' + e.tier, 1.1); if (e.type === 'wall') this.combo(`${e.full ? 'Full wall run' : 'Wall run'}<i>${e.full ? 'now switch walls' : Math.round(e.m) + ' m'}</i>`, e.pts, 't2', e.full ? 1.8 : 1.3); if (e.type === 'lost') this.combo('Wall run lost', 0, 'lost', 0.9);
    if (e.type === 'scrape') this.pop('Scraped', 'dull'); if (e.type === 'clip') this.pop('Clipped the gate', 'dull'); if (e.type === 'surge') this.pop('Slipstream', 'surge');
    if (e.type === 'crash' && e.idle && !e.why) { this.said.idle = 0; this.hint('idle', this.steerText + ' to get past', 5); }
    if (e.type === 'crash') { this.pop(e.why === 'fast' ? 'Too fast. Open your wings to land' : e.why === 'miss' ? 'Missed the pad' : 'Crashed', 'white'); }
    if (e.type === 'land') this.pop('Delivered', 'white', e.pts);
  }
  combo(t, pts, cls, hold) { const c = this.el.combo; c.innerHTML = `${t}${pts ? `<b>+${fmt(pts)}</b>` : ''}`; c.className = cls; this.comT = hold; this.comA = 0; }
  hint(k, t, dur = 3.6) { if (this.said[k]) return; this.said[k] = 1; this.el.hint.textContent = t; this.hintT = dur; }
  hud(s, dt) {
    for (const p of [...this.el.pops.children]) { p.age += dt; if (p.age > 1.1) { p.remove(); continue; } const a = p.age; p.style.opacity = a < 0.1 ? a * 10 : a > 0.75 ? (1.1 - a) / 0.35 : 1; p.style.transform = `scale(${this.G.opts.calm ? 1 : 1 + 0.35 * Math.max(0, 1 - a / 0.12)})`; }
    { const c = this.el.combo, w = s.wall, live = w.t > 0.5 && s.state === 'dive'; this.comT = (this.comT || 0) - dt; this.comA = (this.comA || 0) + dt; // near misses and wall runs, under the middle of the view
      if (this.comT <= 0 && live) { const t = `Wall ${'x' + s.wallStep.toFixed(1)}<b>${fmt(Math.floor(w.pot / 10) * 10)}</b>`; if (t !== this.comW) { this.comW = t; c.innerHTML = t; c.className = 'live'; } } else this.comW = '';
      const o = this.comT > 0 ? Math.min(1, this.comT * 5) : live ? 0.95 : 0; c.style.opacity = o; c.style.transform = `scale(${this.G.opts.calm || this.comT <= 0 ? 1 : 1 + 0.4 * Math.max(0, 1 - this.comA / 0.13)})`; }
    { const E = this.el, q = this.G.post.final.uniforms.ring.value, H = innerHeight, r = q.z / 1.24 * H + 10, y = (1 - q.y) * H, b = E.low.getBoundingClientRect(), top = b.top - (this.lift || 0), bot = b.bottom - (this.lift || 0), busy = q.z > 0 && (E.combo.style.opacity > 0.05 || this.hintT > 0), hw = Math.max(E.combo.offsetWidth, E.hint.offsetWidth) / 2;
      const want = busy && y + r > top && y - r < bot && Math.abs(q.x - 0.5) * innerWidth < r + hw ? y - r - bot : 0; this.lift = Math.abs(want - (this.lift || 0)) < 1 || !busy ? want : (this.lift || 0) + (want - (this.lift || 0)) * (1 - Math.exp(-dt * 14)); E.low.style.transform = this.lift ? `translateY(${this.lift.toFixed(1)}px)` : ''; } // the text steps aside when the target ring is down there
    if (this.banT < 2) { this.banT += dt; const a = this.banT; this.el.banner.style.opacity = Math.max(0, Math.min(1, a * 4, (1.9 - a) * 2.5)); }
    for (const [d, n] of s.level.places) if (s.depth > d && s.depth < d + 60 && !this.said[n]) { this.said[n] = 1; this.el.place.textContent = n; this.plT = 0; } if (this.plT < 2.6) { this.plT += dt; const a = this.plT; this.el.place.style.opacity = Math.max(0, Math.min(1, a * 4, (2.5 - a) * 2)); }
    const E = this.el, L = this.last, set = (k, v, f) => { if (L[k] !== v) { L[k] = v; f(v); } }, G = this.G, dep = s.level.depth, left = dep - s.depth, mode = G.input.mode;
    set('sc', fmt(s.score), v => { E.score.textContent = v; }); set('mu', s.mult.toFixed(1), v => { E.mult.textContent = 'x' + v; }); set('st', Math.round(s.s * 100), v => { E.bar.style.transform = `scaleX(${v / 100})`; E.hud.style.setProperty('--s', v / 100); });
    set('pr', Math.round(s.depth / dep * 300), v => { E.prog.style.transform = `translateY(${v / 3}%)`; }); set('pc', Math.max(0, Math.round(left / 10) * 10), v => { E.pct.textContent = v.toLocaleString('en-US') + ' m'; }); set('sp', Math.round(Math.abs(s.vy) * 3.6 / 5) * 5, v => { E.speed.textContent = v + ' km/h'; });
    set('wb', mode === 'touch' || (G.input.touched && !G.input.useTilt()), v => { E.wingb.style.display = v ? 'block' : ''; });
    // arrow to the target ring, only while the ring is not fully in view
    const aim = G.aim, dx = aim ? aim[1] - s.x : 0, dz = aim ? aim[2] - s.z : 0, vw = G.fx.view, h = aim ? Math.max(12, aim[0] - s.depth) : 1, far = aim && vw && s.state === 'dive' && !G.fx.onScreen(s, aim, 0.95);
    set('ar', far ? Math.round(Math.atan2(dz / h - vw.z, dx / h - vw.x) * 57.3 / 3) * 3 : null, v => { E.arrow.style.opacity = v === null ? 0 : 1; if (v !== null) E.arrow.style.transform = `translate(-50%,-50%) rotate(${v}deg) translateX(min(24vw,24vh))`; });
    const steer = mode === 'tilt' ? 'Tilt to steer' : mode === 'touch' || G.input.touched || matchMedia('(pointer:coarse)').matches ? 'Drag a finger to steer' : 'Steer with the mouse or arrow keys', hold = mode === 'tilt' ? 'Touch and hold' : mode === 'touch' || G.input.touched ? 'Hold WINGS' : 'Hold space';
    this.steerText = steer; const run = s.level.runs[0]; if (this.teach) { if (s.time > 0.2) this.hint('a', steer + ' through the mint rings', 3.2); if (s.depth > 215) this.hint('b', hold + ' to open wings: slower, sharper turns', 3.2); if (s.depth > 430) this.hint('c', 'Red edges are hazards', 2.6); if (s.depth > run.d0 - 70) this.hint('r', 'Hug the marked wall. The points grow until you leave it'); if (s.depth > run.d1 + 160) this.hint('d', 'Near misses in a row pay more. Touch nothing'); if (s.depth > run.d1 + 480) this.hint('e', 'Thread the gold gates. Smash glass and holograms'); }
    const land = left < 260 && left > 4 && s.state === 'dive' && s.w < 0.5; set('ld', land, v => { E.hint.classList.toggle('land', v); if (v) { E.hint.textContent = hold + ' to land on the white pad'; this.hintT = 9; } else if (left < 260) this.hintT = 0; });
    if (this.hintT > 0) this.hintT -= dt; set('ho', this.hintT > 0, v => { E.hint.classList.toggle('show', v); });
  }
  preview() { if (this.cur !== 'options') return; const t = this.G.input.tilt, i = $('.dot i'); if (t.g && t.n) { this.G.input.read(1 / 60); const o = this.G.input.steerTilt(); i.style.transform = `translate(${o[0] * 16}px,${o[1] * 16}px)`; $('.dot').classList.add('on'); } }
  results(s) {
    const i = this.G.level, d = DIVES[i], n = 1 + (s.score >= d.stars[0]) + (s.score >= d.stars[1]), best = this.best(), st = this.stars(), rec = s.score > best[i]; if (!this.G.bot || this.G.manual) { best[i] = Math.max(best[i], Math.round(s.score)); st[i] = Math.max(st[i], n); this.G.store.set('best', best); this.G.store.set('stars', st); }
    const row = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`, p = s.parts;
    $('.slipcard').innerHTML = `<small>Delivered in ${s.time.toFixed(1)} s</small><strong>${d.name}</strong>${starRow(n)}<div class="tot">${fmt(s.score)}${rec ? '<em>New best</em>' : ''}</div><dl>${row('Falling', fmt(p.depth))}${row('Wall runs and skimming', fmt(p.skim))}${row(`Near misses ${s.counts.near}${s.bestChain > 2 ? `, best ${s.bestChain} in a row` : ''}`, fmt(p.near))}${row(`Smashed ${s.counts.smash}`, fmt(p.smash))}${row(`Gaps threaded ${s.counts.thread}`, fmt(p.thread))}${row('Landing', fmt(p.land))}${row('Crashes', s.crashes)}</dl><p>${n < 3 ? `${n + 1} stars at ${fmt(d.stars[n - 1])}. Hug the walls, slip past red edges, and thread the gold gates.` : 'Three stars. The city has nothing left to teach you here.'}</p>`;
    this.el['r-next'].textContent = i < 2 ? 'Next dive' : 'Finish'; this.G.snd.hush(false); this.show('results');
  }
}
