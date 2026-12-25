// The rooftop runner prototype: drawing, controls, sliders, sound. The rules are in run.js, the level in level.js, the camera in view.js.
import * as THREE from 'three';
import { HAZARD, NEAR } from '../config.js';
import { moveOffset } from '../sim.js';
import { Fx } from '../fx.js';
import { Post } from '../post.js';
import { Sound } from '../audio.js';
import { U } from '../shaders.js';
import { makeLevel } from './level.js';
import { Run } from './run.js';
import { View } from './view.js';
import { DT, SLIDERS, defaults } from './rules.js';
import { checkLevel, SPEEDS } from './check.js';

const $ = id => document.getElementById(id), KEY = 'lmd.runner3', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; /* private mode */ } };
const tune = defaults(), mine = new Set(); let locked = false; { let s = load(KEY, null); if (!s) { s = load('lmd.runner2', {}); const was = { run: 40, jump: 4, gravity: 25, wall: 0.8, air: 13 }; delete s.boost; for (const k in was) if (s[k] === was[k]) delete s[k]; } /* sliders you moved in the version before carry over, except the boost, which was measured anew */ locked = s.locked === true; for (const k in tune) if (Number.isFinite(s[k])) mine.add(k), tune[k] = Math.max(SLIDERS[k].min, Math.min(SLIDERS[k].max, s[k])); }

// ---- controls
const keys = new Set(), touch = { id: null, x0: 0, x: 0 }, hold = { jump: false, dive: false };
const touching = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touching();
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  if (e.target.id === 'text') return; if (e.code === 'KeyT') return $('fold').click(); if (!$('card').hidden) { if (e.target.closest?.('#panel') && e.code !== 'KeyR') return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') { e.preventDefault(); begin(); } return; }
  if (e.code === 'KeyR') return begin(); if (e.code === 'KeyM') return $('mute').click(); keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); hold.jump = hold.dive = false; touch.id = null; });
$('c').addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; touching(); if (touch.id === null) Object.assign(touch, { id: e.pointerId, x0: e.clientX, x: e.clientX }); });
addEventListener('pointermove', e => { if (e.pointerId === touch.id) touch.x = e.clientX; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === touch.id) touch.id = null; });
for (const k of ['jump', 'dive']) { $(k).addEventListener('pointerdown', e => { e.preventDefault(); hold[k] = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(k).addEventListener(n, () => { hold[k] = false; }); }
const read = () => {
  const h = (...c) => c.some(k => keys.has(k)); let x = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA');
  if (touch.id !== null) { const W = 50; let d = touch.x - touch.x0; if (Math.abs(d) > W) { touch.x0 += d - Math.sign(d) * W; d = Math.sign(d) * W; } x = d / W; }
  return { x, jump: h('Space', 'ArrowUp', 'KeyW') || hold.jump, dive: h('ArrowDown', 'KeyS', 'ShiftLeft', 'ShiftRight') || hold.dive };
};

// ---- drawing
const G = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); G.outputColorSpace = THREE.LinearSRGBColorSpace; G.info.autoReset = false; G.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, 0.3, 6000), post = new Post(G), V = new THREE.Vector3(), view = new View();
const HAZE = new THREE.Color(0.40, 0.48, 0.57), SKY = new THREE.Color(0.10, 0.17, 0.30);
const plain = (color, o = {}) => new THREE.ShaderMaterial({
  uniforms: { col: { value: new THREE.Color(color) }, haze: { value: HAZE }, far: { value: o.far ?? 1100 }, grid: { value: o.grid ?? 0 }, glow: { value: o.glow ?? 0 } }, defines: o.tint ? { TINT: 1 } : {},
  vertexShader: `varying vec3 w, n; varying float k;
    #ifdef TINT
    attribute float tint;
    #endif
    void main() { mat4 m = modelMatrix; k = 1.;
    #ifdef TINT
    k = tint;
    #endif
    #ifdef USE_INSTANCING
    m = m * instanceMatrix;
    #endif
    vec4 p = m * vec4(position, 1.); w = p.xyz; n = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `uniform vec3 col, haze; uniform float far, grid, glow; varying vec3 w, n; varying float k;
    float line(float a) { float f = max(fwidth(a), 1e-4), q = abs(fract(a - .5) - .5) / f; return (1. - min(q / 1.5, 1.)) * min(1., .3 / f); }
    void main() { vec3 N = normalize(n), a = abs(N); float l = .42 + .5 * max(0., N.y) + .16 * N.x + .14 * max(0., N.z); vec3 c = col * k * mix(l, 1., glow);
      if (grid > 0.) { vec2 g = a.y > .7 ? w.xz : a.x > a.z ? w.zy : w.xy; c *= 1. - grid * max(line(g.x / 10.), line(g.y / 10.)); }
      gl_FragColor = vec4(mix(haze, c, exp(-pow(length(w - cameraPosition) / far, 1.3))), 1.); }` });
const ROOF = plain(0xb9bec4, { grid: 0.4, tint: true, far: 1500 }), CITY = plain(0x7f868f, { grid: 0.25 }), WALL = plain(0xe6eaee, { grid: 0.45, far: 1500 }), RED = plain(HAZARD, { far: 2200, glow: 0.45 }), BOX = new THREE.BoxGeometry(2, 2, 2), TUBE = new THREE.CylinderGeometry(1, 1, 2, 18).rotateZ(Math.PI / 2);
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: HAZE }, b: { value: SKY } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying vec3 d; void main(){ float y=normalize(d).y; gl_FragColor=vec4(mix(a*(1.+.25*smoothstep(.12,.0,abs(y))),b,smoothstep(.02,.6,y)),1.); }' })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const fx = new Fx(scene); fx.guide.visible = fx.wing.visible = false; fx.streak.material.uniforms.uBox.value.set(44, 44, 90);
const q0 = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), at = (x, y, z, a, b, c) => M.compose(V.set(x, y, z), q0, S.set(a, b, c));
let L, world, cars, carMesh;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function build() { // the level as grey blocks and red obstacles, with a grey city around it
  if (world) { scene.remove(world); world.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.geometry !== BOX && o.geometry !== TUBE) o.geometry.dispose(); }); }
  L = makeLevel(tune); world = new THREE.Group(); const many = (geo, mat, list, place) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; m.frustumCulled = false; list.forEach((c, i) => m.setMatrixAt(i, place(c))); world.add(m); return m; }, box = c => at(c.x, c.y, c.z, c.hx, c.hy, c.hz);
  const p = [], n = [], k = [], quad = (a, b, c, d, N, t) => { for (const q of [a, b, c, a, c, d]) { p.push(...q); n.push(...N); k.push(t); } };
  L.roofs.forEach((r, i) => {
    const w = r.hw, b = L.street, a = -r.f0, e = -r.f1, before = L.roofs[i - 1]?.f1 === r.f0, after = L.roofs[i + 1]?.f0 === r.f1, N = [0, Math.sqrt(1 - r.sin * r.sin), -r.sin], h = f => r.y0 + (r.y1 - r.y0) * f / (r.f1 - r.f0), top = (x0, x1, f0, f1, t, up = 0) => quad([x0, h(f0) + up, a - f0], [x1, h(f0) + up, a - f0], [x1, h(f1) + up, a - f1], [x0, h(f1) + up, a - f1], N, t), len = r.f1 - r.f0;
    top(-w, w, 0, len, r.sin ? 0.86 : 1); if (!after) top(-w, w, len - 2.5, len, 1.7, 0.04); if (!before) top(-w, w, 0, 1, 1.5, 0.04); for (const s of [-1, 1]) top(Math.min(s * w, s * (w - 0.4)), Math.max(s * w, s * (w - 0.4)), 0, len, 1.5, 0.03); // pale lines along the edges, a wide one where you jump
    quad([-w, b, a], [w, b, a], [w, r.y0, a], [-w, r.y0, a], [0, 0, 1], 0.75); quad([w, b, e], [-w, b, e], [-w, r.y1, e], [w, r.y1, e], [0, 0, -1], 0.75); quad([-w, b, e], [-w, b, a], [-w, r.y0, a], [-w, r.y1, e], [-1, 0, 0], 0.75); quad([w, b, a], [w, b, e], [w, r.y1, e], [w, r.y0, a], [1, 0, 0], 0.75);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(k, 1)); const roofs = new THREE.Mesh(g, ROOF); roofs.frustumCulled = false; world.add(roofs);
  many(BOX, WALL, L.walls, w => at(w.face + w.side * 9, (w.y0 - 60 + w.y1) / 2, -(w.f0 + w.f1) / 2, 9, (w.y1 - w.y0 + 60) / 2, (w.f1 - w.f0) / 2)); many(BOX, CITY, L.towers, box);
  many(BOX, RED, L.reds.filter(c => !c.k && !c.mv), box); many(TUBE, RED, L.reds.filter(c => c.k === 1), c => at(c.x, c.y, c.z, c.hl, c.r, c.r)); cars = L.reds.filter(c => c.mv); carMesh = many(BOX, RED, cars, box);
  const r = rng(7), blocks = [], path = f => { for (const q of L.roofs) if (f < q.f1) return q.y0; return L.bottom; };
  for (let f = -500; f < L.length + 2600; f += 62) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const hx = 13 + r() * 16, hz = 14 + r() * 15, x = s * (62 + j * 82 + r() * 40), top = path(f) + (j ? (r() - 0.62) * (70 + j * 35) : -20 - r() * 130); if (r() < (j ? 0.25 : 0.4)) continue; if (L.drops.some(d => f > d.f0 - 60 && f < d.f1 + 60) && Math.abs(x) - hx < 92) continue; blocks.push([x, f, hx, hz, top]); }
  for (let f = -500; f < L.length + 2600; f += 48) for (let x = -375; x <= 400; x += 50) blocks.push([x + (r() - 0.5) * 12, f, 12 + r() * 8, 12 + r() * 8, L.street + 6 + r() * r() * 60]); // low houses along the street
  many(BOX, CITY, blocks, ([x, f, hx, hz, top]) => at(x, (top + L.street) / 2, -f, hx, (top - L.street) / 2, hz)); many(BOX, plain(0x20262e, { far: 1500 }), [0], () => at(0, L.street - 1, -L.length / 2, 3000, 1, L.length / 2 + 5000));
  many(BOX, plain(0x7dffd9, { glow: 1, far: 4000 }), [-14, 14, 0], x => x ? at(x, L.bottom + 5, -L.finish, 0.4, 5, 0.4) : at(0, L.bottom + 10, -L.finish, 14.4, 0.5, 0.4)); // the finish
  scene.add(world);
}
const hero = new THREE.Group(), skin = plain(0xffffff, { glow: 0.35, far: 1e9 }), blue = plain(0x3f6fe0, { glow: 0.35, far: 1e9 }), part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); hero.add(m); return m; };
part(new THREE.CapsuleGeometry(0.27, 0.42, 4, 12), skin, 0, 1.12, 0); part(new THREE.SphereGeometry(0.19, 14, 10), skin, 0, 1.68, -0.04); part(new THREE.BoxGeometry(0.42, 0.46, 0.22), blue, 0, 1.2, 0.3); const limb = (w, l) => new THREE.BoxGeometry(w, l, w).translate(0, -l / 2, 0), legs = [-0.14, 0.14].map(x => part(limb(0.18, 0.82), blue, x, 0.82, 0)), arms = [-0.36, 0.36].map(x => part(limb(0.13, 0.62), skin, x, 1.42, 0)); scene.add(hero);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); scene.add(shadow);

// ---- quality: drops by itself when the picture is slow
const TIERS = [[0.66, 0, false], [1, 0, true], [1.5, 2, true], [2, 4, true]]; let tier = 3, slowT = 0, slowN = 0;
const size = () => { const [pr, ms, glow] = TIERS[tier]; G.setPixelRatio(pr < 1 ? pr : Math.min(devicePixelRatio || 1, pr)); G.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; post.size(G.domElement.width, G.domElement.height, ms, glow); }; addEventListener('resize', size); size(); build();

// ---- the loop
const snd = new Sound(); snd.muted = load(KEY + '.mute', false); let run = new Run(L, tune), playing = false, over = 0, acc = 0, last = 0, shake = 0, kick = 0, flash = 0, flashC = [1, 1, 1], slow = 0, edge = [0, 0, 0], sayT = 0, stride = 0, tilt = 0, lean = 0, squash = 0; const old = { x: 0, y: 0, f: 0 }, mark = () => { old.x = run.x; old.y = run.y; old.f = run.f; }; mark(); view.reset(run);
const card = (title, text, button) => { $('card').hidden = false; $('card').querySelector('h1').textContent = title; $('card').querySelector('p').textContent = text; $('go').textContent = button; };
const say = (html, cls, t) => { $('combo').innerHTML = html; $('combo').className = cls; sayT = t; };
function begin() { if (over > 0) return; run = new Run(L, tune); mark(); view.reset(run); acc = shake = kick = flash = slow = sayT = 0; playing = true; $('card').hidden = true; $('go').blur(); snd.wake(); snd.start(1); }
$('go').onclick = begin;
card('1. Rooftop runner', 'You run by yourself. Reach the green gate.\n\nLeft / right (or A / D): steer\nSpace or up: jump\nDown or Shift: dive. Fall faster in the air, slide on the ground\n\nJump near a pale wall and you run along it. Jump again to kick off to the other side.\nR: from the start. T: sliders. M: sound.', 'Run');
if (document.body.classList.contains('touch')) $('card').querySelector('p').textContent = 'You run by yourself. Reach the green gate.\n\nDrag left or right anywhere: steer\nJUMP: jump\nDIVE: fall faster in the air, slide on the ground\n\nJump near a pale wall and you run along it. Jump again to kick off to the other side.';

function events() {
  const n = calm ? 0.35 : 1, S0 = { mult: 1 + 4 * Math.max(0, (run.v - 40) / 50) }, t = snd.ac ? snd.ac.currentTime : 0, noise = (...a) => { if (snd.ac) snd.hiss(t, ...a); };
  const list = run.events; run.events = []; for (const e of list) { // taken off first, so one bad event can never come back every frame
    if (e.type === 'near') { // the same words, sound, shake, zoom, light at the edge and short slow motion as in the freefall game
      snd.event(e, S0); say(`${NEAR[e.tier][3]}${e.chain > 1 ? `<i>${e.chain} in a row</i>` : ''}${e.dv >= 0.5 ? `<b>+${+e.dv.toFixed(1)} m/s</b>` : ''}`, 't' + e.tier, 1.1); shake = Math.max(shake, 0.14 + 0.14 * e.tier); kick = Math.max(kick, 2 + 3 * e.tier); edge = [e.side, 0, 0.5 + 0.35 * e.tier]; if (e.tier === 2) { slow = 0.16; if (document.body.classList.contains('touch')) try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(18); } catch (x) { /* no buzz here */ } }
    }
    if (e.type === 'scrape') { snd.event(e, S0); shake = Math.max(shake, 0.45); }
    if (e.type === 'fail') { snd.event({ type: 'crash' }, S0); shake = 0.9; flash = 0.55 * n; flashC = [1, 1, 1]; say(e.why[0].toUpperCase() + e.why.slice(1), 'lost', 0.9); }
    if (e.type === 'restart') { mark(); view.reset(run); shake = 0; flash = 0.35 * n; flashC = [0.4, 1, 0.8]; }
    if (e.type === 'jump' || e.type === 'kick') noise(0.16, 0.3, 'bandpass', 500, 1500, 0.9); if (e.type === 'wall') { noise(0.12, 0.4, 'lowpass', 900, 300, 0.8, e.side); shake = Math.max(shake, 0.15); }
    if (e.type === 'land') { squash = Math.min(1, 0.35 + e.fell * 0.02); noise(0.14, Math.min(0.9, 0.3 + e.fell * 0.01), 'lowpass', 700, 140, 0.8); shake = Math.max(shake, Math.min(0.9, e.fell * 0.012)); if (e.kind === 'boost') { snd.event({ type: 'surge' }, S0); kick = Math.max(kick, 8); flash = 0.1 * n; flashC = [0.4, 1, 0.8]; if (tune.boost) say(`Slope landing<b>+${+tune.boost.toFixed(1)} m/s</b>`, 't1', 1.1); } if (e.kind === 'heavy') say('Hard landing', 'lost', 0.9); }
    if (e.type === 'done') { snd.event({ type: 'land' }, S0); playing = false; over = 0.7; snd.hush(true); const std = Object.entries(defaults()).every(([k, v]) => tune[k] === v), best = load(KEY + '.best', 0), won = std && (!best || e.time < best); if (won) keep(KEY + '.best', +e.time.toFixed(2)); setTimeout(() => card(`${e.time.toFixed(1)} seconds`, `${run.fails ? `${run.fails} restart${run.fails > 1 ? 's' : ''}` : 'No restarts'}, ${run.nears} close calls, top speed ${Math.round(run.best)} m/s.${won ? '\nYour best time.' : best ? `\nBest with the standard sliders: ${best.toFixed(1)} s.` : ''}`, 'Again'), API.manual ? 0 : 700); }
  }
}
function tick(dt, input) {
  if (over > 0) over -= dt;
  if (playing || run.state === 'done') { if (slow > 0) slow -= dt; acc += slow > 0 && !calm && !API.manual ? dt * 0.5 : dt; const inp = input || read(); while (acc >= DT) { mark(); run.step(inp); acc -= DT; if (run.events.some(e => e.type === 'restart')) { mark(); break; } } events(); }
  draw(dt);
}
function draw(dt) {
  const k = playing ? Math.min(1, acc / DT) : 1, x = old.x + (run.x - old.x) * k, y = old.y + (run.y - old.y) * k, f = old.f + (run.f - old.f) * k, t = run.t, air = run.state === 'air', drop = air && run.drop, ease = r => 1 - Math.exp(-dt * r), sp = Math.max(0, (Math.hypot(run.v, run.vy) - 40) / 50);
  shake = Math.max(0, shake - dt * 2.6); kick = Math.max(0, kick - dt * 22); flash = Math.max(0, flash - dt * 1.9); squash = Math.max(0, squash - dt * 4); edge[2] = Math.max(0, edge[2] - dt * 2.4);
  if (run.state !== 'fail') view.update(dt, run, x, y, f, cam.aspect, calm, kick); else view.fov += dt * 10;
  const am = calm ? 0 : shake * 0.55 + (drop ? 0.05 * sp * sp : 0) + 0.04 * run.skim, n = w => Math.sin(t * w) * Math.sin(t * w * 0.37 + 1.3);
  cam.position.set(view.px + n(61) * am * 0.4, view.py + n(73) * am * 0.4, -view.pf); cam.up.set(0, 1, 0); cam.lookAt(V.set(view.px + view.dx, view.py + view.dy, -view.pf - view.df)); cam.rotateZ(-view.roll + n(47) * am * 0.02); cam.fov = view.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // the runner
  stride += (run.state === 'run' || run.state === 'wall') && playing ? dt * (9 + run.v * 0.14) : 0; const sw = air ? 0.5 : Math.sin(stride) * 0.95, low = run.sliding; tilt += ((low ? 1.25 : drop ? -1.15 : air ? (run.vy > 0 ? -0.1 : -0.35) : -0.28) - tilt) * ease(low ? 22 : 12); lean += ((run.state === 'wall' ? run.wall.side * 0.45 : -run.vx * 0.016) - lean) * ease(12);
  hero.position.set(x, y + (drop ? 0.6 : 0) + (low ? 0.22 : air ? 0 : Math.abs(Math.sin(stride)) * 0.08), -f); hero.rotation.set(tilt, 0, lean); hero.scale.set(1 + squash * 0.2, 1 - squash * 0.3, 1 + squash * 0.2); legs[0].rotation.x = low ? 0.1 : drop ? 0.25 : sw; legs[1].rotation.x = low ? -0.25 : drop ? 0.1 : -sw; arms[0].rotation.x = -sw; arms[1].rotation.x = sw; arms[0].rotation.z = drop ? -1.1 : -0.15; arms[1].rotation.z = drop ? 1.1 : 0.15;
  { const g = run.ground(f, x), r = run.roofAt(f); shadow.visible = g !== null && y - g < 130; if (shadow.visible) { const h = Math.max(0, y - g); shadow.position.set(x, g + 0.05, -f); shadow.rotation.x = -Math.asin(r.sin); shadow.scale.setScalar(1 + h * 0.05); shadow.material.opacity = 0.55 / (1 + h * 0.05); } }
  cars.forEach((c, i) => carMesh.setMatrixAt(i, at(c.x + moveOffset(c, t), c.y, c.z, c.hx, c.hy, c.hz))); carMesh.instanceMatrix.needsUpdate = true;
  const s = Math.min(1, sp * sp), Q = fx.streak.material.uniforms; U.uT.value = t; Q.uVel.value.set(run.vx, run.vy, -run.v); Q.uCenter.value.set(view.px, view.py - (drop ? 14 : 0), -view.pf - 26); Q.uLen.value = 0.4 + Math.hypot(run.v, run.vy) * 0.028; Q.uAlpha.value = run.state === 'fail' || !playing ? 0 : (0.05 + 0.3 * sp + (drop ? 0.25 : 0)) * (calm ? 0.5 : 1); Q.uTint.value.setRGB(1 - 0.55 * s, 1, 1 - 0.18 * s);
  const P = post.final.uniforms; P.T.value = t % 10; P.asp.value = cam.aspect; P.ex.value = 1; P.speed.value = calm || tier < 2 ? 0 : sp * 0.55; P.stream.value = s * 0.7; P.bloom.value = 0.35; P.ca.value = calm ? 0 : 0.002 + 0.02 * shake; P.flash.value.set(...flashC, flash); if (run.state === 'wall' && edge[2] < 0.3) edge = [run.wall.side, 0, 0.3]; P.side.value.set(edge[0], edge[1], edge[2] * (calm ? 0.5 : 1));
  if (!API.blind) { G.info.reset(); post.render(scene, cam); }
  snd.update({ vy: run.state === 'fail' ? 0 : Math.hypot(run.v * 0.75, run.vy), s: s, w: 0, state: run.state === 'done' ? 'landed' : run.state === 'fail' ? 'crash' : 'dive', wall: { t: 0, m: 0 }, skimming: run.sliding ? 0.45 : run.skim, skimSide: run.skimSide }, playing);
  $('time').textContent = run.time.toFixed(1); $('speed').firstChild.textContent = Math.round(run.v); sayT -= dt; $('combo').style.opacity = Math.max(0, Math.min(1, sayT / 0.3)); $('bar').style.transform = `scaleX(${Math.max(0, Math.min(1, run.f / L.finish))})`;
}

// ---- sliders, hidden until asked for. Letting go of one re-spaces every gap and landing for the new numbers and puts you back at the last checkpoint
const rows = {}, SIZE = ['run', 'jump', 'gravity'], checked = { text: '', cls: '', job: null, timer: 0 };
const save = () => { const o = { locked }; for (const k in tune) if (mine.has(k) || locked && SIZE.includes(k)) o[k] = tune[k]; return keep(KEY, o); }; // what you set yourself or locked; the rest follows the standard
const apply = () => { save(); build(); run.level = L; run.cp = Math.min(run.cp, L.cps.length - 1); run.done = new Uint8Array(L.reds.length); run.place(L.cps[run.cp]); run.held = true; mark(); view.reset(run); check(); };
const tell = (text, cls = '') => { checked.text = text; checked.cls = cls; $('check').textContent = text; $('check').className = cls; $('check').hidden = !text; };
function check() { // locked: play the resized level at the slowest and the fastest speed, a little at a time so the game keeps running
  clearTimeout(checked.timer); if (!locked) return tell(''); tell('Checking the resized level…'); const job = checkLevel({ ...tune }); let ended = performance.now();
  const some = () => { const now = performance.now(), until = now + (playing ? Math.max(5, Math.min(40, (now - ended) * 0.3)) : 40); /* playing: a small share of each frame, on slow devices too */ let r; do r = job.next(); while (!r.done && performance.now() < until); ended = performance.now(); if (!r.done) { checked.timer = setTimeout(some, playing ? 12 : 0); return; } const c = r.value, t = c.tightest;
    if (c.ok) return tell(`Checked. It can be finished at the slowest speed (${c.slow.time.toFixed(1)} s) and the fastest (${c.fast.time.toFixed(1)} s). Tightest: ${t.j.name}, ${t.width.toFixed(2)} s to press.`, 'good');
    const bad = []; for (const who of ['slow', 'fast']) { const q = c[who]; if (!q.done) bad.push(`it cannot be finished at the ${SPEEDS[who]} speed: ${q.fails[0] ? `${q.fails[0].why}, ${q.fails[0].at}` : 'it takes too long'}`); else if (q.fails.length) bad.push(`at the ${SPEEDS[who]} speed it took a restart: ${q.fails[0].why}, ${q.fails[0].at}`); } for (const p of c.tight) bad.push(`${p.j.name} is too tight at the ${SPEEDS[p.who]} speed (${p.width.toFixed(2)} s to press)`);
    tell(`Problem: ${bad.slice(0, 3).join('; ')}.`, 'bad'); }; some();
}
const lockUi = () => { $('lock').textContent = locked ? 'Unlock' : 'Lock these three'; $('panel').classList.toggle('locked', locked); for (const k of SIZE) $('s-' + k).disabled = locked; $('reset').textContent = locked ? 'Reset the others' : 'Reset to standard'; };
for (const [k, s] of Object.entries(SLIDERS)) {
  const l = document.createElement('label'); l.innerHTML = `<span>${s.label}<output></output></span><input type="range" id="s-${k}" min="${s.min}" max="${s.max}" step="${s.step}"><small>${s.note}</small>`; $(SIZE.includes(k) ? 'size' : 'rest').append(l); const i = l.querySelector('input'), show = () => { i.value = tune[k]; l.querySelector('output').textContent = `${+tune[k].toFixed(2)} ${s.unit}`; }; rows[k] = show; show();
  i.addEventListener('input', () => { tune[k] = +i.value; mine.add(k); show(); save(); }); i.addEventListener('change', () => { apply(); i.blur(); });
}
$('lock').onclick = () => { locked = !locked; lockUi(); save(); check(); $('lock').blur(); }; // the level was resized when you let go of the slider, so this does not interrupt the run
$('reset').onclick = () => { const std = defaults(); for (const k in tune) if (!locked || !SIZE.includes(k)) { tune[k] = std[k]; mine.delete(k); rows[k](); } apply(); $('reset').blur(); };
const asText = () => ['Rooftop runner settings', ...Object.entries(SLIDERS).map(([k, s]) => `${s.label}: ${+tune[k].toFixed(2)} ${s.unit}${locked && SIZE.includes(k) ? ' (locked)' : ''}${tune[k] === s.def ? '' : ` (standard ${s.def})`}`), ...(checked.text ? [checked.text] : [])].join('\n');
$('copy').onclick = async () => { // the newer way first, then the old one; if a browser allows neither, show the text to copy by hand
  const text = asText(), box = $('text'); let done = false; try { await navigator.clipboard.writeText(text); done = true; } catch (e) { /* not allowed here */ }
  box.value = text; if (!done) { box.hidden = false; box.focus(); box.select(); try { done = document.execCommand('copy'); } catch (e) { /* not allowed either */ } }
  box.hidden = done; $('copy').textContent = done ? 'Copied' : 'Copy the text below'; if (done) $('copy').blur(); clearTimeout($('copy').t); $('copy').t = setTimeout(() => { $('copy').textContent = 'Copy settings'; }, 1800);
};
lockUi(); $('nosave').hidden = save(); if (locked) check();
$('fold').onclick = () => { $('panel').classList.toggle('shut'); $('fold').textContent = $('panel').classList.contains('shut') ? 'Sliders' : 'Hide'; $('fold').blur(); };
const muted = () => { $('mute').textContent = snd.muted ? 'Sound off' : 'Sound on'; }; muted(); $('mute').onclick = () => { snd.setMute(!snd.muted); keep(KEY + '.mute', snd.muted); muted(); $('mute').blur(); };
document.addEventListener('visibilitychange', () => { if (snd.ac) snd.hush(document.hidden || !playing); });

const API = window.__runner = { manual: false, blind: false, get run() { return run; }, get level() { return L; }, get playing() { return playing; }, get locked() { return locked; }, get checked() { return checked; }, asText, tune, begin, tick, read, view, cam, info: G.info, snd };
requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0; last = now; if (API.manual) return; tick(Math.min(0.1, raw)); if (raw < 0.5) { slowT += raw; if (++slowN >= 45) { if (slowT / slowN > 0.024 && tier > 0) { tier--; size(); } slowT = slowN = 0; } } });
