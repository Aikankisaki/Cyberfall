// Every way to steer ends up as {x, z, wings}. x: right is +. z: toward the bottom of the screen is +.
const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const TILT = { dead: 2, full: 20, smooth: 0.035 }; // degrees, degrees, seconds

export function gravity(beta, gamma, angle) { // which way is down, in screen axes
  const b = beta * D, g = gamma * D, a = angle * D, x = Math.cos(b) * Math.sin(g), y = -Math.sin(b), z = -Math.cos(b) * Math.cos(g);
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
}
export function tiltFrom(n, g) { // degrees right / up away from the neutral hand position n
  let ex = [1 - n[0] * n[0], -n[0] * n[1], -n[0] * n[2]], l = Math.hypot(...ex);
  if (l < 0.05) { ex = [0, 0, 1]; l = 1; } ex = ex.map(v => v / l);
  const ey = [ex[1] * n[2] - ex[2] * n[1], ex[2] * n[0] - ex[0] * n[2], ex[0] * n[1] - ex[1] * n[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const w = -0 + Math.max(0.0001, dot(g, n));
  return [Math.atan2(dot(g, ex), w) / D, Math.atan2(dot(g, ey), w) / D];
}

export class Input {
  constructor(el, opts) {
    this.el = el; this.opts = opts; this.keys = new Set(); this.mode = 'mouse'; this.out = { x: 0, z: 0, wings: false };
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false }; this.touch = null; this.fingers = new Set(); this.wingBtn = false;
    this.tilt = { on: false, seen: false, g: null, n: null, x: 0, y: 0 }; this.enabled = false;
    addEventListener('keydown', e => { if (/^(Arrow|Space)/.test(e.code) && this.enabled) e.preventDefault(); if (this.steerKey(e.code)) this.mode = 'keys'; this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; this.fingers.clear(); this.touch = null; this.wingBtn = false; });
    addEventListener('pointermove', e => { if (e.pointerType === 'touch') { if (this.touch && this.touch.id === e.pointerId) { this.touch.x = e.clientX; this.touch.y = e.clientY; } return; } if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) this.mode = 'mouse'; this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    el.addEventListener('pointerdown', e => { if (!this.enabled) return; if (e.pointerType === 'touch') this.down(e); else { this.mouse.down = true; this.mouse.x = e.clientX; this.mouse.y = e.clientY; } });
    const up = e => { if (e.pointerType !== 'touch') { this.mouse.down = false; return; } this.fingers.delete(e.pointerId); if (this.touch && this.touch.id === e.pointerId) this.touch = null; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    this.watch();
    this.onOri = e => { if (e.beta === null || e.gamma === null) return; const t = this.tilt; t.g = gravity(e.beta, e.gamma, this.angle()); if (!t.seen) { t.seen = true; if (!t.n) this.calibrate(); this.onTilt && this.onTilt(); } };
  }
  watch() { if (screen.orientation) screen.orientation.addEventListener('change', () => { this.tilt.n = null; this.tilt.seen = false; }); }
  steerKey(c) { return /^Arrow|^Key[WASD]$/.test(c); }
  angle() { return (screen.orientation && screen.orientation.angle) || +window.orientation || 0; }
  down(e) {
    this.touched = true;
    if (this.useTilt()) { this.mode = 'tilt'; this.fingers.add(e.pointerId); return; }
    this.mode = 'touch';
    if (!this.touch) this.touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; else this.fingers.add(e.pointerId);
  }
  useTilt() { return this.opts.tilt && this.tilt.seen; }
  // must be called from a tap: iPhones only show the permission question then
  async askTilt() {
    try {
      const E = window.DeviceOrientationEvent; if (!E) return 'none';
      if (!this.tilt.on) { this.tilt.on = true; addEventListener('deviceorientation', this.onOri); }
      if (E.requestPermission) { const r = await E.requestPermission(); if (r !== 'granted') return 'denied'; }
      return 'asked';
    } catch (e) { return 'denied'; }
  }
  calibrate() { const t = this.tilt; if (t.g) { t.n = [...t.g]; t.x = t.y = 0; return true; } return false; }
  steerTilt() { const t = this.tilt, f = TILT.full / (this.opts.sens || 1), m = Math.hypot(t.x, t.y), k = m > TILT.dead ? Math.min(1 / m, (m - TILT.dead) / (f - TILT.dead) / m) : 0; return [t.x * k * (this.opts.invX ? -1 : 1), -t.y * k * (this.opts.invY ? -1 : 1)]; }
  read(dt) {
    const o = this.out, K = this.keys, t = this.tilt; let x = 0, z = 0, w = K.has('Space');
    if (this.useTilt() && (this.mode === 'tilt' || this.mode === 'touch' || !this.touched && this.mode !== 'keys')) this.mode = 'tilt';
    if (t.g && t.n) { const [a, b] = tiltFrom(t.n, t.g), k = 1 - Math.exp(-dt / TILT.smooth); t.x += (a - t.x) * k; t.y += (b - t.y) * k; }
    if (this.mode === 'keys') {
      x = (K.has('ArrowRight') || K.has('KeyD') ? 1 : 0) - (K.has('ArrowLeft') || K.has('KeyA') ? 1 : 0);
      z = (K.has('ArrowDown') || K.has('KeyS') ? 1 : 0) - (K.has('ArrowUp') || K.has('KeyW') ? 1 : 0);
    } else if (this.mode === 'mouse') {
      const r = Math.min(innerWidth, innerHeight) * 0.36; x = (this.mouse.x - innerWidth / 2) / r; z = (this.mouse.y - innerHeight / 2) / r;
      const m = Math.hypot(x, z); if (m < 0.06) x = z = 0;
    } else if (this.mode === 'touch' && this.touch) {
      const q = this.touch, R = 58; let dx = q.x - q.x0, dy = q.y - q.y0; const m = Math.hypot(dx, dy);
      if (m > R) { q.x0 += dx * (1 - R / m); q.y0 += dy * (1 - R / m); dx *= R / m; dy *= R / m; } x = dx / R; z = dy / R;
    } else if (this.mode === 'tilt') {
      [x, z] = this.steerTilt();
    }
    const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
    o.x = clamp(x, -1, 1); o.z = clamp(z, -1, 1); o.wings = w || this.mouse.down || this.fingers.size > 0 || this.wingBtn; return o;
  }
}
