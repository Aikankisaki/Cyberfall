// Every sound is made here from noise and simple tones. Nothing is loaded.
const N = n => 440 * Math.pow(2, (n - 69) / 12);
const SONGS = [
  { bpm: 96, root: 57, chords: [[0, 7, 12, 16], [-4, 8, 12, 15], [-7, 5, 9, 12], [-2, 5, 10, 14]], bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], arp: [0, 2, 1, 3, 2, 3, 1, 2], kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], wave: 'triangle' },
  { bpm: 122, root: 52, chords: [[0, 7, 12, 15], [0, 7, 10, 15], [-4, 3, 8, 12], [-2, 5, 10, 14]], bass: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1], arp: [0, 1, 2, 3, 2, 1, 3, 2], kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], wave: 'sawtooth' },
  { bpm: 108, root: 48, chords: [[0, 7, 12, 13], [0, 6, 12, 15], [-1, 6, 11, 14], [-5, 2, 7, 12]], bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0], arp: [0, 3, 0, 2, 0, 3, 1, 2], kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1], wave: 'square' },
];
export class Sound {
  constructor() { this.muted = false; this.quiet = false; }
  wake() { if (!this.ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { this.init(new A()); } catch (e) { return; } } if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}); }
  init(ac) {
    this.ac = ac; const g = v => { const n = ac.createGain(); n.gain.value = v; return n; };
    this.master = g(this.muted ? 0 : 0.8); const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; this.master.connect(c); c.connect(ac.destination);
    this.fx = g(0.9); this.music = g(0); this.air = g(0); for (const n of [this.fx, this.music, this.air]) n.connect(this.master);
    const len = ac.sampleRate * 2; this.noise = ac.createBuffer(2, len, ac.sampleRate); for (let k = 0; k < 2; k++) { const d = this.noise.getChannelData(k); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
    const loop = (type, f, q, out) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = g(0); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(v); v.connect(out); s.start(); return [b.frequency, v.gain]; };
    this.wind = loop('bandpass', 400, 0.5, this.air); this.low = loop('lowpass', 160, 0.7, this.air); this.skimP = ac.createStereoPanner(); this.skimP.connect(this.air); this.skim = loop('bandpass', 2400, 0.9, this.skimP);
    this.humG = g(0); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; this.humF = lp.frequency; this.hum = [0, 0.6, 7].map(d => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55; o.detune.value = d * 100; o.connect(lp); o.start(); return o; }); lp.connect(this.humG); this.humG.connect(this.air);
    const dl = ac.createDelay(1), fb = g(0.36), wet = g(0.3); dl.delayTime.value = 0.31; dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(this.music); this.echo = dl;
  }
  tone(t, f, dur, vol, type = 'sine', to = 0, out = this.fx, pan = 0) { const a = this.ac, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); if (pan) { const p = a.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out); o.start(t); o.stop(t + dur + 0.02); }
  hiss(t, dur, vol, type, f0, f1, q = 1, pan = 0, rise = 0.01, out = this.fx) { const a = this.ac, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), p = a.createStereoPanner(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); p.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(b); b.connect(g); g.connect(p); p.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  whoosh(side, q, t = this.ac.currentTime) { const p = Math.max(-1, Math.min(1, side * 1.15)); this.hiss(t, 0.34, 0.35 + 0.65 * q, 'bandpass', 700 + 900 * q, 260, 0.9, p, 0.05); this.hiss(t, 0.2, 0.2 * q, 'highpass', 3000, 1500, 0.5, p, 0.03); }
  event(e, s, silent) {
    if (!this.ac || silent) return; const t = this.ac.currentTime, up = s.mult / 5;
    if (e.type === 'near') { // each miss in a row climbs one note
      this.whoosh(e.side, e.q); const n = N(69 + [0, 2, 4, 7, 9, 12, 14, 16][Math.min(e.chain, 8) - 1]), p = Math.max(-1, Math.min(1, e.side)) * 0.5; this.tone(t + 0.04, n, 0.22, 0.09 + 0.04 * e.tier, 'triangle', 0, this.fx, p);
      if (e.tier) this.tone(t + 0.1, n * 1.5, 0.28, 0.08, 'triangle', 0, this.fx, p); if (e.tier === 2) { this.tone(t, 95, 0.28, 0.55, 'sine', 38); this.tone(t + 0.16, n * 2, 0.4, 0.09, 'triangle', 0, this.fx, p); } }
    if (e.type === 'wall') [0, 7, 12].slice(0, Math.max(2, Math.round(e.step))).forEach((n, i) => this.tone(t + i * 0.06, N(76 + n), 0.35, 0.12, 'triangle'));
    if (e.type === 'lost') this.tone(t, N(64), 0.3, 0.12, 'triangle', N(52));
    if (e.type === 'smash') { if (e.kind === 'glass') { this.hiss(t, 0.5, 0.75, 'highpass', 2600, 5200, 0.6); this.hiss(t, 0.12, 0.6, 'bandpass', 900, 400, 1); for (let i = 0; i < 9; i++) this.tone(t + Math.random() * 0.22, 2100 + Math.random() * 4200, 0.12 + Math.random() * 0.25, 0.07, 'sine', 0, this.fx, Math.random() * 2 - 1); } else { for (let i = 0; i < 4; i++) this.tone(t + i * 0.035, 520 * Math.pow(1.5, i), 0.2, 0.13, 'square', 260 * Math.pow(1.5, i)); this.hiss(t, 0.3, 0.3, 'bandpass', 3600, 700, 3); } }
    if (e.type === 'thread') [0, 4, 7, 12, 16].forEach((n, i) => this.tone(t + i * 0.055, N(72 + n + Math.round(up * 3)), 0.55, 0.16, 'triangle'));
    if (e.type === 'beacon') this.tone(t, N(81), 0.14, 0.05);
    if (e.type === 'surge') { this.tone(t, 180, 0.7, 0.2, 'sawtooth', 720); this.hiss(t, 0.8, 0.5, 'bandpass', 500, 4200, 1.2, 0, 0.3); [0, 7, 12].forEach((n, i) => this.tone(t + 0.1 + i * 0.05, N(76 + n), 0.5, 0.1, 'triangle')); }
    if (e.type === 'scrape' || e.type === 'clip') this.hiss(t, 0.22, 0.6, 'bandpass', 2600, 1100, 4, e.side);
    if (e.type === 'crash') { this.tone(t, 150, 0.4, 0.9, 'sine', 32); this.hiss(t, 0.3, 0.9, 'lowpass', 1600, 160, 0.7); this.hiss(t + 0.12, 0.42, 0.4, 'bandpass', 300, 3800, 2, 0, 0.38); }
    if (e.type === 'open') this.hiss(t, 0.26, 0.6, 'lowpass', 260, 1300, 0.8, 0, 0.05); if (e.type === 'close') this.hiss(t, 0.2, 0.28, 'bandpass', 1300, 380, 0.8);
    if (e.type === 'land') { [0, 7, 12, 16, 19, 24].forEach((n, i) => this.tone(t + i * 0.08, N(60 + n), 1.3, 0.15, 'triangle')); this.hiss(t, 0.5, 0.5, 'lowpass', 700, 120); }
  }
  ui() { if (this.ac) this.tone(this.ac.currentTime, 660, 0.07, 0.09, 'triangle', 880); }
  start(i) { if (!this.ac) return; this.song = SONGS[i]; this.stepN = 0; this.next = this.ac.currentTime + 0.1; this.quiet = false; this.ramp(this.music.gain, 0.5, 1); this.ramp(this.air.gain, 1, 0.2); }
  stop() { this.song = null; if (this.ac) { this.ramp(this.music.gain, 0, 0.3); this.ramp(this.air.gain, 0, 0.2); } }
  hush(v) { this.quiet = v; if (this.ac) { this.ramp(this.music.gain, v ? 0.12 : 0.5, 0.15); this.ramp(this.air.gain, v ? 0 : 1, 0.1); } }
  setMute(m) { this.muted = m; if (this.ac) this.ramp(this.master.gain, m ? 0 : 0.8, 0.03); }
  ramp(p, v, s) { p.setTargetAtTime(v, this.ac.currentTime, s / 3); }
  update(s, live) {
    if (!this.ac || !live || !this.song) return; const t = this.ac.currentTime, v = Math.abs(s.vy), k = Math.max(0, (v - 20) / 64), on = s.state === 'dive' ? 1 : s.state === 'landed' ? 0.12 : 0.4, T = (p, x) => p.setTargetAtTime(x, t, 0.05);
    T(this.wind[0], 260 + 900 * k * k + 500 * s.s); T(this.wind[1], (0.05 + 0.34 * k * k) * on * (1 - 0.35 * s.w)); T(this.low[0], 110 + 130 * k + 260 * s.w); T(this.low[1], (0.12 + 0.2 * k + 0.35 * s.w) * on);
    const wm = Math.floor(s.wall.m / 22); if (on === 1 && s.wall.t > 0.5 && wm > (this.wm || 0)) this.tone(t, N(64 + Math.min(24, wm)), 0.09, 0.07, 'triangle', 0, this.fx, Math.max(-1, Math.min(1, s.skimSide)) * 0.7); this.wm = wm; // ticks climb while you hug the wall
    T(this.skim[0], 1700 + 1900 * s.skimming); T(this.skim[1], 0.34 * s.skimming * on); T(this.skimP.pan, Math.max(-1, Math.min(1, s.skimSide)) * 0.95); T(this.humG.gain, 0.085 * s.s * s.s * on); T(this.humF, 260 + 1500 * s.s); this.hum.forEach(o => T(o.frequency, 55 + 28 * s.s));
    while (this.next < t + 0.15) { if (this.next > t - 0.1) this.beat(this.next, this.stepN, s.s); this.stepN++; this.next += 15 / this.song.bpm; }
  }
  beat(t, n, s) { // more layers join as Slipstream grows
    const S = this.song, i = n % 16, bar = Math.floor(n / 16), ch = S.chords[bar % 4], M = this.music, root = S.root;
    if (i === 0) for (const c of ch.slice(0, 3)) { const a = this.ac, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(), len = 240 / S.bpm; o.type = 'sawtooth'; o.frequency.value = N(root + c); o.detune.value = c % 2 ? 6 : -6; f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(700 + 1400 * s, t + len * 0.6); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.075, t + len * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.05); o.connect(f); f.connect(g); g.connect(M); o.start(t); o.stop(t + len * 1.1); }
    if (S.bass[i]) this.tone(t, N(root - 24 + ch[0]), 0.2, 0.34, S.wave === 'triangle' ? 'triangle' : 'sawtooth', 0, M);
    if (S.kick[i]) this.tone(t, 130, 0.2, 0.55, 'sine', 42, M);
    if (s > 0.2 && i % 4 === 2) this.hiss(t, 0.05, 0.16, 'highpass', 7000, 8000, 0.7, 0, 0.002, M);
    if (s > 0.55 && i % 2 === 1) this.hiss(t, 0.03, 0.09, 'highpass', 9000, 9000, 0.7, 0.3, 0.002, M);
    if (s > 0.4 && (i === 4 || i === 12)) this.hiss(t, 0.14, 0.26, 'bandpass', 1900, 1200, 0.8, 0, 0.002, M);
    if (i % 2 === 0 || s > 0.7) { const f = N(root + 12 + ch[S.arp[(i >> (s > 0.7 ? 0 : 1)) % 8]]); this.tone(t, f, 0.16, 0.05 + 0.05 * s, S.wave, 0, M); this.tone(t, f, 0.1, 0.05, 'triangle', 0, this.echo); }
  }
}
