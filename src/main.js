import * as THREE from 'three';
import { DT, TUNE } from './config.js';
import { getLevel } from './levels.js';
import { Sim } from './sim.js';
import { Bot } from './bot.js';
import { Input } from './input.js';
import { City } from './city.js';
import { Fx } from './fx.js';
import { Post } from './post.js';
import { U } from './shaders.js';
import { Ui } from './ui.js';
import { Sound } from './audio.js';

const q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('lmd.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('lmd.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
const opts = Object.assign({ tilt: true, sens: 1, invX: false, invY: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, mute: false, quality: 'auto' }, store.get('opts', {}));
const tune = Object.assign({}, TUNE, store.get('tune', {}));
if (q.get('q')) opts.quality = q.get('q');

const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
R.outputColorSpace = THREE.LinearSRGBColorSpace; R.info.autoReset = false; R.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(74, 1, 0.25, 2600), fx = new Fx(scene), post = new Post(R), V = new THREE.Vector3(), F = new THREE.Vector3();
const G = { opts, tune, store, R, scene, cam, post, fx, input: new Input($('c'), opts), snd: new Sound(), mode: 'title', level: 0, sim: null, bot: null, city: null, draws: 0, tris: 0, maxDraws: 0, maxTris: 0, manual: false, tier: 3 };
let acc = 0, last = 0, roll = 0, shake = 0, flash = 0, fov = 74, prev = [0, 0, 0], slowT = 0, slowN = 0, look = new THREE.Vector3(0, -1, 0), flashC = [1, 1, 1], landT = 0, kick = 0, slow = 0, edge = [0, 0, 0]; const T0 = () => tune.wing + 2;

const TIERS = [{ pr: 0.66, ms: 0, glow: false }, { pr: 1, ms: 0, glow: true }, { pr: 1.5, ms: 2, glow: true }, { pr: 2, ms: 4, glow: true }];
G.resize = () => {
  const t = TIERS[G.tier], pr = Math.min(devicePixelRatio || 1, t.pr) * (t.pr < 1 ? 1 : 1), p = t.pr < 1 ? t.pr : pr; R.setPixelRatio(p); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; post.size(R.domElement.width, R.domElement.height, t.ms, t.glow); fx.streak.geometry.instanceCount = G.tier ? 420 : 200;
};
G.setTier = n => { G.tier = Math.max(0, Math.min(3, n)); G.resize(); };
addEventListener('resize', () => G.resize());

G.load = i => { if (G.city && G.level === i) { G.city.reset(); return; } if (G.city) { scene.remove(G.city.group); G.city.dispose(); } G.level = i; G.city = new City(getLevel(i)); scene.add(G.city.group); };
G.start = (i = G.level, bot = q.get('bot')) => {
  G.load(i); const L = getLevel(i); G.sim = new Sim(L, tune, 5 + (bot ? 0 : Math.random() * 40)); G.bot = bot ? new Bot(G.sim, bot, +(q.get('seed') || 1)) : null; G.mode = 'play'; G.input.enabled = true; acc = 0; roll = shake = flash = kick = slow = 0; prev = [G.sim.x, G.sim.y, G.sim.z]; look.set(0, -0.25, -1); fov = 60; G.input.touch = null; G.input.fingers.clear(); G.input.mouse.down = false; if (!G.quietStart) { G.ui.show('hud'); G.ui.begin(i); G.snd.muted = opts.mute; G.snd.start(i); } G.quietStart = false;
};
G.demo = () => { G.quietStart = true; G.start(G.level, 'risky'); G.mode = 'title'; G.input.enabled = false; };

function events(s, dt) {
  const calm = opts.calm ? 0.35 : 1;
  for (const e of s.events) {
    if (G.mode === 'play') { G.ui.event(e, s); }
    G.snd.event(e, s, G.mode === 'title');
    if (e.type === 'smash') { G.city.off(e.id); fx.burst(s.t, e.x, e.y, e.z, s.vy, 44, e.kind === 'glass' ? 0xbdf3ff : 0xa88bff, 0.26, 17, 0.6); shake = Math.max(shake, 0.4); flash = 0.12 * calm; flashC = [0.8, 0.97, 1]; }
    if (e.type === 'beacon') G.city.off(e.id, true);
    if (e.type === 'thread') { flash = 0.16 * calm; flashC = [1, 0.9, 0.5]; shake = Math.max(shake, 0.3); }
    if (e.type === 'surge') { flash = 0.14 * calm; flashC = [0.4, 1, 0.8]; shake = Math.max(shake, 0.35); }
    if (e.type === 'clip') { shake = Math.max(shake, 0.7); fx.burst(s.t, e.x, e.y, e.z, s.vy, 24, 0xffd23c, 0.22, 14, 0.5); }
    if (e.type === 'near') { shake = Math.max(shake, 0.14 + 0.14 * e.tier); kick = Math.max(kick, 2 + 3 * e.tier); edge = [e.side, -e.sideZ, 0.5 + 0.35 * e.tier]; if (e.tier === 2) { slow = 0.16; if (G.input.mode === 'touch' || G.input.touched || G.input.mode === 'tilt') try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(18); } catch (x) { /* no buzz here */ } } }
    if (e.type === 'wall') { kick = Math.max(kick, 2 + 2 * e.step); }
    if (e.type === 'scrape') { shake = Math.max(shake, 0.45); fx.burst(s.t, e.x, e.y, e.z, s.vy, 14, 0xfff3c0, 0.09, 8, 0.4); }
    if (e.type === 'crash') { shake = 1.1; flash = 0.5 * calm; flashC = [1, 1, 1]; fx.burst(s.t, e.x, e.y + 2, e.z, 4, 36, 0xffffff, 0.22, 16, 0.6); }
    if (e.type === 'respawn') { prev = [s.x, s.y, s.z]; flash = 0.18 * calm; flashC = [0.4, 1, 0.8]; }
    if (e.type === 'land') { shake = 0.9; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; fx.burst(s.t, s.x + Math.cos(a) * 3, s.y + 1.2, s.z + Math.sin(a) * 3, 3, 1, 0xdfeaff, 0.35, 15, 1.1); } G.finish(s); }
  }
  s.events.length = 0;
}
G.finish = s => { if (G.mode !== 'play') return; G.mode = 'done'; G.input.enabled = false; setTimeout(() => G.mode === 'done' && G.ui.results(s), G.manual ? 0 : 3000); };

G.frame = (dt, draw = true) => {
  const s = G.sim; if (!s) return;
  const run = G.mode === 'play' || G.mode === 'title' || G.mode === 'done';
  const inp = G.input.read(dt); G.ui.preview();
  if (run) {
    if (slow > 0) slow -= dt; acc += slow > 0 && !opts.calm && G.mode === 'play' && !G.manual ? dt * 0.5 : dt; // a razor-close pass stretches for a blink
    while (acc >= DT) { prev[0] = s.x; prev[1] = s.y; prev[2] = s.z; s.step(G.bot ? G.bot.input() : inp); acc -= DT; if (s.events.some(e => e.type === 'respawn')) prev = [s.x, s.y, s.z]; }
    events(s, dt);
    if (G.mode === 'title' && s.state === 'landed') G.demo();
  }
  const k = acc / DT, calm = opts.calm, x = prev[0] + (s.x - prev[0]) * k, y = prev[1] + (s.y - prev[1]) * k, z = prev[2] + (s.z - prev[2]) * k, v = Math.abs(s.vy), sp = Math.max(0, (v - 40) / 44), T = s.t - (1 - k) * DT;
  shake = Math.max(0, shake - dt * 2.6); kick = Math.max(0, kick - dt * 22); flash = Math.max(0, flash - dt * 1.9);
  const am = (shake * 0.55 + (s.state === 'dive' ? 0.05 * sp * sp + 0.05 * s.skimming : 0)) * tune.shake * (calm ? 0 : 1), n = f => Math.sin(T * f) * Math.sin(T * f * 0.37 + 1.3);
  let up = 0; if (s.state === 'crash') up = 9 * Math.min(1, s.timer / 0.1) * (1 - Math.min(1, Math.max(0, s.timer - 0.12) / 0.4)); // recoil so you see what you hit
  if (s.state === 'landed') { landT += dt; const e = 1 - Math.exp(-Math.max(0, landT - 0.9) * 1.5); up = 0.6 + Math.min(1, landT / 0.35) * 2.6 + e * (G.level ? 7 : 20); } else landT = 0;
  fx.parcel.visible = s.state === 'landed'; if (landT) { const q = Math.min(1, landT / 0.4), c = Math.sin(Math.min(1, Math.max(0, landT - 0.4) / 0.25) * Math.PI) * 0.25; fx.parcel.position.set(s.x, s.y - 0.42 + 2.2 * (1 - q * q) + c, s.z - 1.9); fx.parcel.rotation.y = 0.5 + q * 0.5; }
  fx.crack.visible = s.state === 'crash' && s.timer < 0.3; if (fx.crack.visible) { fx.crack.position.set(s.from[0], s.from[1] - 0.6, s.from[2]); fx.crack.scale.setScalar(0.5 + Math.min(1, s.timer / 0.08) * 0.7); }
  cam.position.set(x + n(61) * am * 0.4, y + up, z + n(73) * am * 0.4);
  // look where you are going, bank into turns, open the view with speed
  if (s.state === 'landed' && landT < 0.9) F.set(0, -1, -0.45); else if (s.state === 'landed') { if (G.level) F.set(0.35, 0.95, -0.5); else F.set(0.72, -0.06, 0.66); } else F.set(s.vx * tune.look, -Math.max(34, v), s.vz * tune.look);
  F.normalize(); look.lerp(F, 1 - Math.exp(-dt * (s.time < 1.6 ? 2.6 : s.state === 'landed' ? 2.2 : 14))).normalize();
  roll += ((s.state === 'dive' ? s.vx / 26 * 0.3 * tune.bank * (calm ? 0.25 : 1) * (1 + 0.35 * s.w) : 0) - roll) * (1 - Math.exp(-dt * 8.5));
  cam.up.set(Math.sin(roll), 0.001, -Math.cos(roll)); if (look.y > 0.5) cam.up.set(0, 0.6, 0.8); else if (s.state === 'landed' && look.y > -0.6) cam.up.set(0, 1, 0); else if (look.y > -0.8) cam.up.set(Math.sin(roll) * 0.4, 1, -0.6); V.copy(cam.position).add(look); cam.lookAt(V); if (am) cam.rotateZ(n(47) * am * 0.02);
  const base = tune.view * (cam.aspect < 1 ? 1.18 : cam.aspect > 1.9 ? 0.92 : 1), want = base + (s.state === 'crash' ? 0 : (sp - 0.5) * tune.viewSpeed * (calm ? 0.3 : 1)) - s.w * 4 + (calm ? 0 : kick); fov += (want - fov) * (1 - Math.exp(-dt * 5)); cam.fov = Math.max(40, Math.min(125, fov)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const e = cam.matrixWorld.elements; U.uCamR.value.set(e[0], e[1], e[2]); U.uCamU.value.set(e[4], e[5], e[6]); U.uCamF.value.set(-e[8], -e[9], -e[10]); U.uStream.value = s.s;
  const th = Math.tan(cam.fov * Math.PI / 360); G.city.sky.material.uniforms.uTan.value.set(th * cam.aspect, th); G.city.update(s, T, cam.position.y, dt);
  const S = fx.streak.material.uniforms; S.uVel.value.set(s.vx, s.vy, s.vz); S.uCenter.value.set(x, y - 24, z); S.uLen.value = 0.4 + v * 0.028; S.uAlpha.value = s.state === 'dive' ? (0.1 + 0.32 * sp + 0.5 * s.s + 0.25 * s.skimming) * (calm ? 0.5 : 1) : 0; S.uTint.value.setRGB(1 - 0.55 * s.s, 1, 1 - 0.18 * s.s);
  G.aim = fx.aim(s, dt, cam.aspect, cam); fx.holos(s, G.city, dt); fx.gates(s, dt);
  { const q = post.final.uniforms, g = G.aim; q.asp.value = cam.aspect; if (g) { cam.updateMatrixWorld(); const v = fx.rv || (fx.rv = new THREE.Vector3()), w = Math.max(0.1, v.set(g[1], -g[0], g[2]).applyMatrix4(cam.matrixWorldInverse).z * -1); v.applyMatrix4(cam.projectionMatrix); q.ring.value.set(v.x / 2 + 0.5, v.y / 2 + 0.5, Math.max(g[3] * cam.projectionMatrix.elements[5] / w, cam.aspect < 1 ? 0.055 : 0.088) * 0.62 * fx.size); const p = cam.projectionMatrix.elements; U.uLens.value.set(v.x / p[0], v.y / p[5], q.ring.value.z / 0.62 / p[5], -g[0]); } else { q.ring.value.z = 0; U.uLens.value.z = 0; } }
  fx.wing.visible = s.w > 0.01; fx.wing.material.uniforms.uOpen.value = s.w * s.w * (3 - 2 * s.w); const wu = fx.wing.material.uniforms; wu.uSway.value = roll; const wantF = s.w > 0.5 && s.state === 'dive' ? Math.min(1, Math.max(0, v - T0(s)) / 26 + (s.level.depth - s.depth < 45 ? 0.8 : 0)) : 0; wu.uFlare.value += (wantF - wu.uFlare.value) * (1 - Math.exp(-dt * 9)); if (wu.uFlare.value > 0.3) shake = Math.max(shake, 0.22 * wu.uFlare.value);
  const P = post.final.uniforms; P.ex.value = G.city.exposure; P.T.value = T % 10; P.speed.value = calm || G.tier < 2 ? 0 : sp * (0.35 + 0.65 * s.s); P.stream.value = s.s; edge[2] = Math.max(0, edge[2] - dt * 2.4); { const k = s.wall.t > 0.15 && s.skimming > 0.1 ? s.skimming * (0.2 + 0.12 * s.wallStep) : 0; if (k > edge[2]) edge = [s.skimSide, -s.skimZ, k]; P.side.value.set(edge[0], edge[1], s.state === 'dive' ? edge[2] * (calm ? 0.5 : 1) : 0); } P.ca.value = calm ? 0 : 0.003 + 0.004 * s.s + 0.02 * shake; P.rew.value = s.state === 'crash' && s.timer > 0.12 ? 1 : 0; P.flash.value.set(...flashC, flash); P.bloom.value = getLevel(G.level).style.bloom ?? 0.8;
  if (draw) { R.info.reset(); post.render(scene, cam); } G.draws = R.info.render.calls; G.tris = R.info.render.triangles; if (G.mode !== 'title') { G.maxDraws = Math.max(G.maxDraws, G.draws); G.maxTris = Math.max(G.maxTris, G.tris); }
  if (G.mode === 'play' || G.mode === 'done') G.ui.hud(s, dt); G.snd.update(s, G.mode === 'play' || G.mode === 'done', dt);
};
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0; last = now; if (G.manual) return; G.frame(Math.min(0.1, raw));
  if (opts.quality === 'auto' && raw < 0.5) { slowT += raw; if (++slowN >= 45) { const avg = slowT / slowN; if (avg > 0.024 && G.tier > 0) { G.setTier(G.tier - 1); G.lowered = (G.lowered || 0) + 1; } slowT = slowN = 0; } }
}
G.go = sec => { while (sec > 1e-6) { const d = Math.min(sec, 1 / 30); sec -= d; G.frame(d, sec <= 1e-6); } const gl = R.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); };
G.applyQuality = () => G.setTier({ auto: 3, high: 3, medium: 2, low: 1, lowest: 0 }[opts.quality] ?? 3);
G.ui = new Ui(G); G.applyQuality(); G.level = 0; G.load(+(q.get('level') || 1) - 1); G.demo(); G.ui.show('title'); requestAnimationFrame(loop); window.__game = G;
