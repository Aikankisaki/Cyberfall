// The wall-running prototype: drawing, controls, sliders. The rules are in run.js, the shaft in world.js.
import * as THREE from 'three';
import { HAZARD } from '../config.js';
import { moveOffset } from '../sim.js';
import { makeWorld, SIDES, NORMAL } from './world.js';
import { Run, DT, SLIDERS, FIX, defaults } from './run.js';

THREE.ColorManagement.enabled = false;
const $ = id => document.getElementById(id), world = makeWorld(), D = world.depth, KEY = 'lmd.prototype2';
const FOG = 0x1b2432, OBJECT = 0x7dffd9;

// ---- sliders, remembered between visits
const tune = defaults(); try { const o = JSON.parse(localStorage.getItem('lmd.prototype')) || {}; delete o.airSteer; const s = JSON.parse(localStorage.getItem(KEY)) || o; /* old settings carry over, except air steering, which now means something else */ for (const k in tune) if (Number.isFinite(s[k])) tune[k] = Math.max(SLIDERS[k].min, Math.min(SLIDERS[k].max, s[k])); } catch (e) { /* private mode */ }
const rows = {};
for (const [k, s] of Object.entries(SLIDERS)) {
  const l = document.createElement('label'); l.innerHTML = `<span>${s.label}<output></output></span><input type="range" id="s-${k}" min="${s.min}" max="${s.max}" step="${s.step}"><small>${s.note}</small>`; $('rows').append(l);
  const i = l.querySelector('input'), show = () => { i.value = tune[k]; l.querySelector('output').textContent = `${+tune[k].toFixed(2)} ${s.unit}`; }; rows[k] = show; show();
  i.addEventListener('input', () => { tune[k] = +i.value; show(); save(); }); i.addEventListener('change', () => i.blur()); // hand the arrow keys back to the runner
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tune)); } catch (e) { /* private mode */ } };
const reset = document.createElement('button'); reset.id = 'reset'; reset.textContent = 'Reset to defaults'; reset.onclick = () => { Object.assign(tune, defaults()); for (const k in rows) rows[k](); save(); reset.blur(); }; $('rows').append(reset);
$('fold').onclick = () => { const shut = $('panel').classList.toggle('shut'); $('fold').textContent = shut ? 'Show' : 'Hide'; $('fold').blur(); };

// ---- controls: keys, or drag to steer and a jump button on a touch screen
const keys = new Set(), touch = { id: null, x0: 0, y0: 0, x: 0, y: 0 }; let jumpHeld = false;
const isTouch = () => { if (!document.body.classList.contains('touch')) { document.body.classList.add('touch'); if (innerWidth < 900 && !$('panel').classList.contains('shut')) $('fold').click(); } };
if (matchMedia('(pointer: coarse)').matches) isTouch();
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (!$('card').hidden && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); begin(); return; } if (e.code === 'KeyR') { begin(); return; } keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); jumpHeld = false; touch.id = null; });
$('c').addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') { jumpHeld = true; return; } isTouch(); if (touch.id === null) Object.assign(touch, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }); });
addEventListener('pointermove', e => { if (e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === touch.id) touch.id = null; if (e.pointerType !== 'touch') jumpHeld = false; });
$('jump').addEventListener('pointerdown', e => { e.preventDefault(); jumpHeld = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('jump').addEventListener(n, () => { jumpHeld = false; });
const read = () => {
  const h = (...c) => (c.some(k => keys.has(k)) ? 1 : 0); let x = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA'), y = h('ArrowUp', 'KeyW') - h('ArrowDown', 'KeyS');
  if (touch.id !== null) { const R = 55; let dx = touch.x - touch.x0, dy = touch.y - touch.y0; const m = Math.hypot(dx, dy); if (m > R) { touch.x0 += dx * (1 - R / m); touch.y0 += dy * (1 - R / m); dx *= R / m; dy *= R / m; } x = dx / R; y = -dy / R; }
  return { x, y, jump: keys.has('Space') || jumpHeld };
};

// ---- drawing. One plain material: flat color, a little light by direction, faint lines every 10 m so speed can be seen
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setClearColor(FOG);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(75, 1, 0.2, 2600);
const plain = (color, o = {}) => new THREE.ShaderMaterial({
  side: o.side ?? THREE.FrontSide, uniforms: { col: { value: new THREE.Color(color) }, fog: { value: new THREE.Color(FOG) }, far: { value: o.far ?? 520 }, grid: { value: o.grid ?? 0 } },
  vertexShader: `varying vec3 w, n; void main() { mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
    m = m * instanceMatrix;
    #endif
    vec4 p = m * vec4(position, 1.); w = p.xyz; n = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `uniform vec3 col, fog; uniform float far, grid; varying vec3 w, n;
    float line(float a) { float f = max(fwidth(a), 1e-4), q = abs(fract(a - .5) - .5) / f; return (1. - min(q / 1.4, 1.)) * min(1., .35 / f); }
    void main() { vec3 N = normalize(n), a = abs(N), c = col * (.8 + .16 * N.y + .13 * N.x + .07 * N.z);
      if (grid > 0.) { float u = a.x > a.z ? w.z : w.x, v = w.y; if (a.y > .8) { u = w.x; v = w.z; } c *= 1. - grid * max(line(u / 10.), line(v / 10.)); }
      gl_FragColor = vec4(mix(fog, c, exp(-length(w - cameraPosition) / far)), 1.); }` });
const GREY = plain(0xa3a8ae, { grid: 0.34, side: THREE.DoubleSide }), RED = plain(HAZARD, { far: 800 });
{ // the shaft: four walls through every depth where any of them bends
  const ds = [...new Set(SIDES.flatMap(s => world.faces[s].map(k => k[0])))].filter(d => d < D).sort((a, b) => a - b); ds.push(D); const p = [], n = [];
  const corner = (d, k) => [world.face(k === 0 || k === 3 ? 'W' : 'E', d), -d, world.face(k < 2 ? 'N' : 'S', d)];
  for (let i = 0; i < ds.length - 1; i++) for (const [s, a, b] of [['N', 0, 1], ['E', 1, 2], ['S', 2, 3], ['W', 3, 0]]) {
    const A = corner(ds[i], a), B = corner(ds[i], b), C = corner(ds[i + 1], b), E = corner(ds[i + 1], a), N = NORMAL[s]; for (const q of [A, B, C, A, C, E]) { p.push(...q); n.push(N[0], 0, N[1]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); const m = new THREE.Mesh(g, GREY); m.frustumCulled = false; scene.add(m);
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), T = new THREE.Vector3(), BOX = new THREE.BoxGeometry(2, 2, 2), Y = new THREE.Vector3(0, 1, 0);
const many = (geo, mat, list, place) => { const m = new THREE.InstancedMesh(geo, mat, list.length); m.frustumCulled = false; list.forEach((c, i) => m.setMatrixAt(i, place(c))); scene.add(m); return m; };
const boxAt = (x, y, z, hx, hy, hz, yaw = 0) => M.compose(V.set(x, y, z), Q.setFromAxisAngle(Y, yaw), S.set(hx, hy, hz)), asBox = c => boxAt(c.x, c.y, c.z, c.hx, c.hy, c.hz);
many(BOX, GREY, world.boxes, asBox);
many(BOX, RED, world.reds.filter(c => !c.k && !c.mv), asBox);
const cars = world.reds.filter(c => c.mv), carMesh = many(BOX, RED, cars, asBox), carAt = (c, t) => { const o = moveOffset(c, t); return boxAt(c.x + o * c.mx, c.y, c.z + o * c.mz, c.hx, c.hy, c.hz); };
const TUBE = new THREE.CylinderGeometry(1, 1, 2, 24), LIE = { x: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), z: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2) };
many(TUBE, RED, world.reds.filter(c => c.k === 1), c => M.compose(V.set(c.x, c.y, c.z), LIE[c.ax ? 'x' : 'z'], S.set(c.r, c.hl, c.r)));
const fans = world.reds.filter(c => c.k === 2), blades = fans.flatMap(c => Array.from({ length: c.n }, (_, i) => [c, i])), bladeAt = ([c, i], t) => { const a = c.sp * t + c.ph + i * Math.PI * 2 / c.n, r = c.r / 2; return boxAt(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r, r, 0.7, c.bw, -a); };
const bladeMesh = many(BOX, RED, blades, b => bladeAt(b, 0)); many(TUBE, RED, fans, c => M.compose(V.set(c.x, c.y, c.z), Q.identity(), S.set(c.hub, 0.9, c.hub)));
// the street
const end = world.path(D, {}); many(BOX, plain(0x3a4048, { far: 900 }), [0], () => boxAt(end.x, -D - 1, end.z, 160, 1, 160)); many(BOX, plain(0xffffff, { far: 900 }), Array.from({ length: 21 }, (_, i) => i - 10), i => boxAt(end.x + i * 7, -D + 0.02, end.z, 2, 0.05, 0.35));

const hero = new THREE.Group(), body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 0.9, 6, 16), plain(0xffffff, { far: 9e9 })), pack = new THREE.Mesh(BOX, plain(0x3f6fe0, { far: 9e9 })); pack.scale.set(0.3, 0.36, 0.2); pack.position.set(0, 0.15, 0.55); hero.add(body, pack); scene.add(hero);
const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), flat(0x000000, 0.4)); shadow.material.polygonOffset = true; shadow.material.polygonOffsetFactor = -2; scene.add(shadow);
const object = new THREE.Group(), gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.7), new THREE.MeshBasicMaterial({ color: OBJECT })), halo = new THREE.Mesh(new THREE.SphereGeometry(3, 20, 14), flat(OBJECT, 0.22)), tail = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.7, 26, 10, 1, true).translate(0, 14, 0), flat(OBJECT, 0.35)); object.add(gem, halo, tail); object.visible = FIX.chase; scene.add(object); $('mark').hidden = !FIX.chase;

const size = () => { R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; }; addEventListener('resize', size); size();

// ---- the loop
let run = new Run(world, tune), playing = false, acc = 0, last = 0, lean = 0, fov = 75, lift = 0, hang = 0; const old = { x: 0, y: 0, z: 0, up: 0, ox: 0, oy: 0, oz: 0 }; const keep = () => { for (const k in old) old[k] = run[k]; }; keep();
const card = (title, text, button) => { $('card').hidden = false; $('card').querySelector('h1').textContent = title; $('card').querySelector('p').textContent = text; $('go').textContent = button; };
function begin() { run = new Run(world, tune); keep(); acc = 0; lean = lift = hang = 0; playing = true; $('card').hidden = true; run.hold = true; $('go').blur(); } // the press that starts a run is not a jump
$('go').onclick = begin;
card('Wall-running prototype', `${FIX.chase ? 'Catch the bright object before it reaches the street.' : 'Get down to the street.'}\n\nLeft / right: steer. Space or click: jump off the wall. In the air, up moves you away from the wall you left, down moves you back to it. R: restart.\nTouch: drag to steer, JUMP button to jump.\n\nWalls slow you down. Falling speeds you up. Landing gives a short boost. Red sends you back up.`, 'Run');

function tick(dt, input) {
  if (playing) {
    acc += dt; while (acc >= DT) { keep(); run.step(input || read()); acc -= DT; if (run.up - old.up > 3.2) old.up += Math.PI * 2; else if (old.up - run.up > 3.2) old.up -= Math.PI * 2; }
    for (const e of run.events) {
      if (e.type === 'land') lift = -0.5;
      if (e.type === 'done') { playing = false; card('You reached the street', `${run.time.toFixed(1)} s. Crashes: ${run.crashes}.`, 'Again'); }
      if (e.type === 'won') { playing = false; card('Caught it!', `${run.time.toFixed(1)} s, ${Math.round(D - run.depth)} m above the street. Crashes: ${run.crashes}.`, 'Again'); }
      if (e.type === 'lost') { playing = false; card('Missed it', run.why === 'first' ? 'You reached the street before the object did. When you are ahead of it, stay on a wall: running slows you down.' : `The object hit the street while you were ${Math.round(run.gap)} m away. Crashes: ${run.crashes}.`, 'Again'); }
    }
    run.events.length = 0;
  }
  draw(dt);
}
function draw(dt) {
  const k = playing ? acc / DT : 1, mix = n => old[n] + (run[n] - old[n]) * k, x = mix('x'), y = mix('y'), z = mix('z'), up = mix('up'), ox = mix('ox'), oy = mix('oy'), oz = mix('oz'), t = run.t - (1 - k) * DT, d = -y;
  const ux = Math.cos(up), uz = Math.sin(up), rx = -uz, rz = ux, ground = run.state === 'run'; // u: up on the screen, r: right on the screen
  // camera: behind and a little above the runner, looking down the wall. Up on the screen is away from the wall
  const rise = run.state === 'air' ? Math.max(-2.2, Math.min(2.2, (run.vx * ux + run.vz * uz) * 0.13)) : 0; hang += (rise - hang) * (1 - Math.exp(-dt * 5)); // the camera trails a jump, so you see the runner leave the wall and come back to it
  let cx = x + ux * (3.6 - hang), cz = z + uz * (3.6 - hang); const cy = y + 8.5, cd = -cy, m = 0.7;
  cx = Math.max(world.face('W', cd) + m, Math.min(world.face('E', cd) - m, cx)); cz = Math.max(world.face('N', cd) + m, Math.min(world.face('S', cd) - m, cz));
  for (const b of world.boxes) if (Math.abs(cy - b.y) < b.hy) { const qx = Math.abs(cx - b.x) - b.hx - m, qz = Math.abs(cz - b.z) - b.hz - m; if (qx < 0 && qz < 0) { if (qx > qz) cx -= qx * Math.sign(cx - b.x); else cz -= qz * Math.sign(cz - b.z); } }
  cam.position.set(cx, cy, cz); cam.up.set(ux, 0, uz); cam.lookAt(T.set(x + ux * (0.9 - hang), y - 24, z + uz * (0.9 - hang)));
  const wide = (cam.aspect < 1 ? 86 : 72) + Math.max(0, run.v - 45) * 0.28 + run.boost * 0.6; fov += (wide - fov) * (1 - Math.exp(-dt * (run.boost > 0 ? 10 : 4))); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // runner
  const side = run.vx * rx + run.vz * rz; lean += (Math.max(-0.5, Math.min(0.5, side * 0.018)) - lean) * (1 - Math.exp(-dt * 12)); lift += (0 - lift) * (1 - Math.exp(-dt * 10));
  const bob = ground && playing ? Math.abs(Math.sin(t * 13)) * 0.16 : 0, h = bob + lift * 0.4; hero.position.set(x + ux * h, y, z + uz * h); M.makeBasis(V.set(rx, 0, rz), T.set(ux, 0, uz), S.set(0, 1, 0)); hero.quaternion.setFromRotationMatrix(M); hero.rotateZ(-lean); hero.rotateX(ground ? -0.3 : -0.75); // local z points back up the wall
  // shadow on the wall that is the floor right now: how high am I?
  { const o = run.on || run.left, n = o ? NORMAL[o.side] : [ux, uz], f = o ? run.surface(o, y) : 0, gap = o ? (n[0] ? (x - f) * n[0] : (z - f) * n[1]) : 99, b = o && o.box; shadow.visible = gap < 40 && (!b || (Math.abs(y - b.y) < b.hy && Math.abs(n[0] ? z - b.z : x - b.x) < (n[0] ? b.hz : b.hx))); if (shadow.visible) { shadow.position.set(n[0] ? f + n[0] * 0.06 : x, y, n[1] ? f + n[1] * 0.06 : z); shadow.lookAt(shadow.position.x + n[0], y, shadow.position.z + n[1]); shadow.scale.setScalar(0.8 + gap * 0.06); shadow.material.opacity = 0.45 / (1 + gap * 0.06); } }
  // object
  object.position.set(ox, oy, oz); gem.rotation.set(t, t * 1.7, 0); { const s = Math.max(1, cam.position.distanceTo(object.position) / 170); gem.scale.setScalar(s); halo.scale.setScalar(s * (1 + 0.1 * Math.sin(t * 9))); }
  cars.forEach((c, i) => carMesh.setMatrixAt(i, carAt(c, t))); carMesh.instanceMatrix.needsUpdate = true; blades.forEach((b, i) => bladeMesh.setMatrixAt(i, bladeAt(b, t))); bladeMesh.instanceMatrix.needsUpdate = true;
  R.render(scene, cam);
  // words
  $('info').className = run.boost > 0 ? 'boost' : ''; const street = Math.max(0, Math.round(D - d));
  if (!FIX.chase) { $('dist').firstChild.textContent = `${street} m`; $('dist').lastChild.textContent = 'to the street'; $('info').textContent = `${Math.round(run.speed)} m/s`; return; }
  const gap = Math.round(run.gap), behind = run.ahead < -3; $('dist').className = behind ? 'behind' : ''; $('dist').firstChild.textContent = `${gap} m`; $('dist').lastChild.textContent = behind ? 'object is behind you: run on a wall to slow down' : 'to the object'; $('info').textContent = `${Math.round(run.speed)} m/s · street ${street} m`;
  V.copy(object.position).applyMatrix4(cam.matrixWorldInverse); const back = V.z > -0.5; V.applyMatrix4(cam.projectionMatrix); let px = back ? -V.x : V.x, py = back ? -V.y : V.y; const far = Math.max(Math.abs(px), Math.abs(py)), edge = back || far > 0.92; if (edge) { const q = 0.92 / Math.max(0.01, far); px *= q; py *= q; }
  $('mark').className = edge ? 'edge' : ''; $('mark').style.transform = `translate(${(px / 2 + 0.5) * innerWidth}px,${(0.5 - py / 2) * innerHeight}px)`;
}
const API = window.__proto = { manual: false, get run() { return run; }, tune, begin, tick, read, info: R.info, FIX };
requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (!API.manual) tick(dt); });
