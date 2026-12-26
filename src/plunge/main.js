// Prototype 4: drawing, controls, sound. The rules are in run.js, the level in level.js, the camera in view.js. Look, runner, sounds and lens effects come from the earlier prototypes (src/leap/main.js).
import * as THREE from 'three';
import { HAZARD, NEAR } from '../config.js';
import { moveOffset } from '../sim.js';
import { Fx } from '../fx.js';
import { Post } from '../post.js';
import { Sound } from '../audio.js';
import { U } from '../shaders.js';
import { makeLevel, W } from './level.js';
import { Plunge } from './run.js';
import { PlungeView } from './view.js';
import { DT, C, RAD } from './rules.js';

const $ = id => document.getElementById(id), KEY = 'lmd.plunge', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };

// ---- controls: steering, one button, and a slide on the roofs. The wings open by themselves
const keys = new Set(), touch = { id: null, x0: 0, x: 0, y0: 0, y: 0 }, hold = { act: false, slide: false };
const touching = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touching();
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  if (e.code === 'KeyM') return $('mute').click(); if (e.code === 'KeyH') return $('tint').click(); if (e.code === 'KeyR') return begin();
  if (!$('card').hidden) { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); begin(); } return; } keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); hold.act = hold.slide = false; touch.id = null; });
$('c').addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; touching(); if (touch.id === null) Object.assign(touch, { id: e.pointerId, x0: e.clientX, x: e.clientX, y0: e.clientY, y: e.clientY }); });
addEventListener('pointermove', e => { if (e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === touch.id) touch.id = null; });
for (const k of ['act', 'slide']) { const on = v => { hold[k] = v; $(k).classList.toggle('held', v); }; $(k).addEventListener('pointerdown', e => { e.preventDefault(); on(true); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(k).addEventListener(n, () => on(false)); }
const read = () => { // the same all the way: up is always towards the top of the screen
  const h = (...c) => c.some(k => keys.has(k)); let x = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA'), z = h('ArrowDown', 'KeyS') - h('ArrowUp', 'KeyW');
  if (touch.id !== null) { const R = 58; let dx = touch.x - touch.x0, dy = touch.y - touch.y0; const m = Math.hypot(dx, dy); if (m > R) { touch.x0 += dx * (1 - R / m); touch.y0 += dy * (1 - R / m); dx *= R / m; dy *= R / m; } x = dx / R; z = dy / R; }
  const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; } return { x, z, act: h('Space', 'KeyK') || hold.act, slide: h('ArrowDown', 'KeyS', 'ShiftLeft', 'ShiftRight') || hold.slide };
};

// ---- drawing
const G = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); G.outputColorSpace = THREE.LinearSRGBColorSpace; G.info.autoReset = false; G.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, 0.3, 6000), post = new Post(G), V = new THREE.Vector3(), HAZE = new THREE.Color(0.43, 0.47, 0.52), SKY = new THREE.Color(0.16, 0.20, 0.27), BODY = { value: new THREE.Vector3() }, WAY = { value: new THREE.Vector3(0, -1, 0) };
const plain = (color, o = {}) => new THREE.ShaderMaterial({
  side: o.both ? THREE.DoubleSide : THREE.FrontSide, uniforms: { col: { value: new THREE.Color(color) }, haze: { value: HAZE }, far: { value: o.far ?? 900 }, grid: { value: o.grid ?? 0 }, cell: { value: o.cell ?? 10 }, glow: { value: o.glow ?? 0 }, rim: { value: new THREE.Color(o.rim ?? 0) }, body: BODY, way: WAY }, defines: { ...(o.tint ? { TINT: 1 } : {}), ...(o.hard ? { HARD: 1 } : {}) },
  vertexShader: `varying vec3 w, n, at, size; varying float k;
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
    at = position; size = vec3(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz)); vec4 p = m * vec4(position, 1.); w = p.xyz; n = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `uniform vec3 col, haze, rim, body, way; uniform float far, grid, glow, cell; varying vec3 w, n, at, size; varying float k;
    float line(float a) { float f = max(fwidth(a), 1e-4), q = abs(fract(a - .5) - .5) / f; return (1. - min(q / 1.5, 1.)) * min(1., .3 / f); }
    void main() { vec3 N = normalize(n), a = abs(N); float l = .5 + .42 * max(0., N.y) + .12 * N.x + .16 * max(0., N.z), away = length(w - cameraPosition); vec3 c = col * k * mix(l, 1., glow);
      if (grid > 0.) { vec2 g = a.y > .7 ? w.xz : a.x > a.z ? w.zy : w.xy; c *= 1. - grid * max(line(g.x / cell), line(g.y / cell)); }
      #ifdef HARD
      if (dot(w - body, way) < -1.2 && away < 16. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > smoothstep(8., 16., away)) discard; // behind the runner and close to the camera: it can no longer hit you, so it thins out instead of filling the picture
      vec3 e = (1. - abs(at)) * size; float m = max(min(e.x, e.y), min(max(e.x, e.y), e.z)); c = mix(c, rim, .8 * (1. - smoothstep(.45, 1., m / max(.22, fwidth(m) * 1.4)))); // an outline on every edge, so two things behind each other never look like one
      #endif
      gl_FragColor = vec4(mix(haze, c, exp(-pow(away / far, 1.4))), 1.); }` });
const WALLS = plain(0xc3c8ce, { grid: 0.32, tint: true, both: true }), CITY = plain(0x7f868f, { grid: 0.25, far: 1100 }), HARD = plain(0x23272d, { hard: true, rim: 0xdfe5ea, far: 800 }), PALE = plain(0xf4f7fa, { glow: 0.8, far: 1300 }), BOX = new THREE.BoxGeometry(2, 2, 2), TUBE = new THREE.CylinderGeometry(1, 1, 2, 18).rotateZ(Math.PI / 2), TUBEZ = new THREE.CylinderGeometry(1, 1, 2, 18).rotateX(Math.PI / 2);
const tint = on => { HARD.uniforms.col.value.set(on ? HAZARD : 0x23272d); HARD.uniforms.rim.value.set(on ? 0x4a0d02 : 0xdfe5ea); HARD.uniforms.glow.value = on ? 0.4 : 0; $('tint').textContent = on ? 'Obstacles: red' : 'Obstacles: grey'; };
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: HAZE }, b: { value: SKY } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying vec3 d; void main(){ float y=normalize(d).y; gl_FragColor=vec4(mix(a*(1.+.2*smoothstep(.12,.0,abs(y))),b,smoothstep(.02,.7,y)),1.); }' })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const fx = new Fx(scene); fx.guide.visible = fx.wing.visible = false;
const q0 = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), at = (x, y, z, a, b, c) => M.compose(V.set(x, y, z), q0, S.set(a, b, c));
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const PALE2 = plain(0xf4f7fa, { glow: 0.8, far: 1300, both: true }), signs = [];
const L = makeLevel(); let cars, carMesh;
{ // ---- the level: pale walls, dark obstacles
  const many = (geo, mat, list, place) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; m.frustumCulled = false; list.forEach((c, i) => m.setMatrixAt(i, place(c))); scene.add(m); return m; }, box = c => at(c.x, c.y, c.z, c.hx, c.hy, c.hz), r = rng(5);
  const p = [], n = [], k = [], quad = (a, b, c, d, N, t) => { for (const q of [a, b, c, a, c, d]) { p.push(...q); n.push(...N); k.push(t); } };
  const tone = () => 0.8 + r() * 0.34, across = (q, a, b, x0, x1, t, up = 0) => { const P = u => [q.af + q.tf * u + q.nf * up, q.ay + q.ty * u + q.ny * up], [f0, y0] = P(a), [f1, y1] = P(b); quad([x0, y0, -f0], [x1, y0, -f0], [x1, y1, -f1], [x0, y1, -f1], [0, q.ny, -q.nf], t); };
  for (const q of L.surf) {
    if (q.kind === 'floor') { across(q, 0, q.len, -W, W, 0.2); if (q.hole) continue; const m = (a, b, x0, x1, x2, x3) => quad([x0, q.ay + 0.4, -(q.af + a)], [x1, q.ay + 0.4, -(q.af + a)], [x3, q.ay + 0.4, -(q.af + b)], [x2, q.ay + 0.4, -(q.af + b)], [0, 1, 0], 1.5); // the blocked bottom: dark, with an arrow to the way out
      m(7, 28, -4, 4, -4, 4); m(28, 46, -13, 13, 0, 0); continue; }
    if (q.lip) { across(q, 0, q.len, -W, W, 0.2); continue; } // the faces inside a hole are dark, so you see it from far away
    if (q.kind === 'roof') { across(q, 0, q.len, -W, W, 0.9); for (const x of [-W, W - 0.6]) across(q, 0, q.len, x, x + 0.6, 1.4, 0.04); for (let a = 12; a < q.len - 6; a += 12) across(q, a, a + 4, -0.3, 0.3, 1.35, 0.04); across(q, q.len - 9, q.len - 2, -W, W, 1.45, 0.05); continue; }
    for (let a = 0; a < q.len;) { const b = Math.min(q.len, a + 34 + r() * 26), x = -W + 2 * W * (0.25 + 0.5 * r()); across(q, a, b, -W, x, tone() * (q.ny > 0.3 ? 0.86 : 1)); across(q, a, b, x, W, tone() * (q.ny > 0.3 ? 0.86 : 1)); a = b; }
  }
  const side = (f0, f1, y0, y1) => { for (const s of [-1, 1]) quad([s * W, y0(f0), -f0], [s * W, y0(f1), -f1], [s * W, y1(f1), -f1], [s * W, y1(f0), -f0], [-s, 0, 0], tone()); }, flat = v => () => v;
  for (const q of L.shafts) { const top = q.top, low = q.floor; for (let y = top; y > low;) { const e = Math.max(low, y - 34 - r() * 26), m = q.f0 + 14 + r() * 26, end = y > q.top - 131 ? q.f1 + q.mouth : q.f1; side(q.f0, m, flat(e), flat(y)); side(m, end, flat(e), flat(y)); y = e; } }
  for (const g of L.gaps) for (let f = g.f0; f < g.end - 0.1;) { const e = Math.min(f < g.open ? g.open : g.end, f + 18 + r() * 14); side(f, e, u => g.low(u) - 1, f < g.open - 0.1 ? u => g.high(u) + 1 : flat(g.low(g.end) + 95 + r() * 40)); f = e; }
  for (const D of L.decks) { // along the roofs, closing in where the lane is narrow, and down into the holes
    const S = L.shafts.find(s => Math.abs(s.f0 - D.bf) < 1), end = S ? S.f1 + S.mouth : D.bf, X = u => L.half(Math.min(u, end)), cuts = [D.n ? D.af : -40, D.bf, end, ...L.narrow.filter(q => q.a1 > D.af && q.a1 < D.bf).flatMap(q => [q.a0, q.a1, q.b1, q.b0])].sort((p, q) => p - q);
    for (let i = 1; i < cuts.length; i++) for (let f = cuts[i - 1]; f < cuts[i] - 0.1;) { const e = Math.min(cuts[i], f + 24 + r() * 22), g = cuts[i] - e < 6 ? cuts[i] : e, top = D.ay + 95 + r() * 50, low = D.ay - (g > D.bf + 0.1 ? 1 : 12); for (const s of [-1, 1]) { const x0 = X(f + 1e-3), x1 = X(g - 1e-3), l = Math.hypot(g - f, x1 - x0); quad([s * x0, low, -f], [s * x1, low, -g], [s * x1, top, -g], [s * x0, top, -f], [-s * (g - f) / l, 0, -(x1 - x0) / l], tone()); } f = g; }
  }
  for (const g of L.dives) { const top = L.decks[g.n - 1].ay + 100, S = L.shafts.find(s => Math.abs(s.f0 - g.end) < 1); for (const [a, b, low] of [[g.f0, g.end, u => g.low(u) - 1], [S.f0, S.f1 + S.mouth, flat(S.top - 1)]]) for (let f = a; f < b - 0.1;) { const e = Math.min(b, f + 22 + r() * 20); side(f, e, low, flat(top + r() * 40)); f = e; } } // the glide off a roof runs between the same buildings, open above until its ceiling starts
  { // markers. Before a beam the floor is striped where a slide works, and the beam says so. Along a wall you can run on: two rails with arrows between them
    const wide = L.half, mp = [], mn = [], mark = (a, b, c, d, N) => { for (const q of [a, b, c, a, c, d]) { mp.push(...q); mn.push(...N); } };
    for (const D of L.decks) for (const j of D.jumps) if (j.kind === 'over') { for (let a = 20; a >= 4; a -= 4) for (let x = -W; x < W - 1; x += 6) for (const [x0, x1, u, v] of [[x, x + 3, 0, 2], [x + 3, x + 6, 2, 0]]) mark([x0, D.ay + 0.06, a - u - j.f], [x1, D.ay + 0.06, a - v - j.f], [x1, D.ay + 0.06, a - v - 1.3 - j.f], [x0, D.ay + 0.06, a - u - 1.3 - j.f], [0, 1, 0]); signs.push([D.ay + 2.45, j.f - 0.84]); }
    for (const T of L.tracks) { const X = f => T.side * (wide(f) - 0.08), N = [-T.side, 0, 0], a = T.f0 + 4, b = T.f1 - 1; for (const h of [1.2, 5.8]) mark([X(a), T.y + h, -a], [X(b), T.y + h, -b], [X(b), T.y + h + 0.12, -b], [X(a), T.y + h + 0.12, -a], N); for (let f = a + 1; f < b - 3; f += 4) for (const s of [-1, 1]) mark([X(f), T.y + 3.5 + s * 1.7, -f], [X(f), T.y + 3.5, -f - 1.8], [X(f), T.y + 3.5, -f - 3], [X(f), T.y + 3.5 + s * 1.7, -f - 1.2], N); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(mn, 3)); const m = new THREE.Mesh(g, PALE2); m.frustumCulled = false; scene.add(m);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 176; const k = c.getContext('2d'); k.fillStyle = '#23272d'; k.fillRect(0, 0, 1024, 176); k.fillStyle = '#fff'; k.font = '900 150px "Arial Narrow",Arial,sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('SLIDE', 512, 94); for (const x of [150, 874]) { k.beginPath(); k.moveTo(x - 80, 34); k.lineTo(x + 80, 34); k.lineTo(x, 146); k.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; const geo = new THREE.PlaneGeometry(11.4, 1.96), mat = new THREE.MeshBasicMaterial({ map: tex }); for (const q of signs) { const im = q.mesh = new THREE.InstancedMesh(geo, mat, 4); im.frustumCulled = false; [-18, -6, 6, 18].forEach((x, i) => im.setMatrixAt(i, at(x, q[0], -q[1], 1, 1, 1))); scene.add(im); }
  }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(k, 1)); const m = new THREE.Mesh(g, WALLS); m.frustumCulled = false; scene.add(m); }
  // pale signs: a frame round every way out and arrows on the wall above it, and a gate at the finish
  const marks = []; for (const g of L.gaps) { const top = g.floor + g.gap; marks.push([0, top + 0.8, g.f0 - 0.3, W, 0.8, 0.3]); for (let i = 1; i < 5; i++) for (const s of [-1, 1]) for (let j = 0; j < 5; j++) marks.push([s * (1 + j * 1.7), top + i * 15 + j * 1.7, g.f0 - 0.2, 0.95, 1.3, 0.2]); }
  for (const D of L.decks) for (const j of D.jumps) if (j.kind === 'hole') j.kicks.forEach((side, i) => { for (const u of [0, 4]) for (let k = -4; k <= 4; k++) marks.push([side * (L.half(j.f) - 0.12), D.ay + 5 + u + i * 5 - Math.abs(k) * 0.8, j.f + 10 + i * 19 + k * 0.8, 0.12, 0.75, 0.42]); }); // arrows on the walls to jump off
  many(BOX, PALE, marks, ([x, y, f, a, b, c]) => at(x, y, -f, a, b, c)); { const y = L.decks.at(-1).ay; many(BOX, PALE, [[0, y + 0.1, W, 0.1, 1.2], [0, y + 16, W, 0.6, 0.6], [-W + 0.5, y + 8, 0.5, 8, 0.6], [W - 0.5, y + 8, 0.5, 8, 0.6]], ([x, h, a, b, c]) => at(x, h, -L.finish, a, b, c)); }
  const still = L.reds.filter(c => !c.mv); many(BOX, HARD, still.filter(c => !c.k), box); many(TUBE, HARD, still.filter(c => c.k === 1 && c.ax), c => at(c.x, c.y, c.z, c.hl, c.r, c.r)); many(TUBEZ, HARD, still.filter(c => c.k === 1 && !c.ax), c => at(c.x, c.y, c.z, c.r, c.r, c.hl)); cars = L.reds.filter(c => c.mv); carMesh = many(BOX, HARD, cars, box);
  const city = []; for (const q of L.decks) for (let f = q.af - 200; f < q.bf + 1300; f += 58) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { if (r() < 0.25) continue; const hx = 13 + r() * 14; city.push([s * (W + 34 + j * 66 + r() * 30), q.ay + (r() - 0.45) * (90 + j * 30), f, hx, 13 + r() * 13]); }
  many(BOX, CITY, city, ([x, y, f, hx, hz]) => at(x, y - 300, -f, hx, 300, hz));
}

// ---- the runner: the same one as in the other prototypes, now with wings between arms, body and legs. It turns round its middle
const hero = new THREE.Group(), man = new THREE.Group(), skin = plain(0xffffff, { glow: 0.35, far: 1e9 }), blue = plain(0x3f6fe0, { glow: 0.35, far: 1e9 }), cloth = plain(0x6f97f2, { glow: 0.45, far: 1e9, both: true }), part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y - C.mid, z); man.add(m); return m; };
part(new THREE.CapsuleGeometry(0.27, 0.42, 4, 12), skin, 0, 1.12, 0); part(new THREE.SphereGeometry(0.19, 14, 10), skin, 0, 1.68, -0.04); part(new THREE.BoxGeometry(0.42, 0.46, 0.22), blue, 0, 1.2, 0.3); const limb = (w, l) => new THREE.BoxGeometry(w, l, w).translate(0, -l / 2, 0), legs = [-0.14, 0.14].map(x => part(limb(0.18, 0.82), blue, x, 0.82, 0)), arms = [-0.36, 0.36].map(x => part(limb(0.13, 0.62), skin, x, 1.42, 0));
const sheet = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return g; }, sail = [-1, 1].map(s => part(sheet([[s * 0.2, 1.46, 0], [s * 1.02, 1.3, 0], [s * 0.42, 0.1, 0], [s * 0.2, 1.46, 0], [s * 0.42, 0.1, 0], [s * 0.14, 0.8, 0]]), cloth, 0, 0, 0.02)), tail = part(sheet([[0, 0.85, 0], [-0.42, 0.08, 0], [0.42, 0.08, 0]]), cloth, 0, 0, 0.02);
hero.add(man); scene.add(hero);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.5, depthWrite: false })); scene.add(shadow);

// ---- quality: drops by itself when the picture is slow
const TIERS = [[0.66, 0, false], [1, 0, true], [1.5, 2, true], [2, 4, true]]; let tier = 3, slowT = 0, slowN = 0;
const size = () => { const [pr, ms, glow] = TIERS[tier]; G.setPixelRatio(pr < 1 ? pr : Math.min(devicePixelRatio || 1, pr)); G.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; post.size(G.domElement.width, G.domElement.height, ms, glow); }; addEventListener('resize', size); size();

// ---- the loop
const snd = new Sound(); snd.muted = load(KEY + '.mute', false); let red = load(KEY + '.red', false); let run = new Plunge(L), playing = false, over = 0, acc = 0, last = 0, shake = 0, kick = 0, flash = 0, flashC = [1, 1, 1], slow = 0, edge = [0, 0, 0], sayT = 0, stride = 0, tilt = -Math.PI * 0.9, lean = 0, low = 0, squash = 0, open = 0; const view = new PlungeView(run), old = {}, mark = () => { old.x = run.x; old.y = run.y; old.f = run.f; }; mark();
const card = (title, text, button) => { $('card').hidden = false; $('card').querySelector('h1').textContent = title; $('card').querySelector('p').textContent = text; $('go').textContent = button; };
const say = (html, cls, t) => { $('combo').innerHTML = html; $('combo').className = cls; sayT = t; };
function begin() { if (over > 0) return; run = new Plunge(L); mark(); view.reset(run); acc = shake = kick = flash = slow = sayT = 0; playing = true; $('card').hidden = true; $('go').blur(); snd.wake(); snd.start(1); }
$('go').onclick = begin;
const fingers = document.body.classList.contains('touch');
card('4. Plunge, glide, run', `Run over the roof, leap into the shaft, fall. When the shaft is blocked your wings open by themselves and carry you out to the next roof. You are heavy: start every turn early.\n\n${fingers ? 'Drag anywhere: steer.\nACTION: leap, or jump off a wall next to you in the air.\nSLIDE: slide.' : 'Arrows or WASD: steer.\nSpace (or K): leap, or jump off a wall next to you in the air.\nDown (or S, Shift) on a roof: slide.'}\n\nStriped floor: slide now, there is a beam.\nUp arrows on a wall: leap towards it and tap again as you reach it, it throws you across.\nRails on a wall: leap towards it and you run along it, over the hole.\n\nPale walls are safe to touch, dark things are not. Tap just before you touch a roof after a glide and you keep your speed.${fingers ? '' : '\n\nR: again. M: sound. H: red or grey obstacles.'}`, 'Run');
const buzz = ms => { if (document.body.classList.contains('touch')) try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch (x) { /* no buzz here */ } };
function events() {
  const n = calm ? 0.35 : 1, S0 = { mult: 2 }, t = snd.ac ? snd.ac.currentTime : 0, noise = (...a) => { if (snd.ac) snd.hiss(t, ...a); }, thump = (...a) => { if (snd.ac) snd.tone(t, ...a); }, list = run.events; run.events = [];
  for (const e of list) {
    if (e.type === 'near') { snd.event({ ...e, chain: 1 + e.tier }, S0); say(NEAR[e.tier][3], 't' + e.tier, 0.9); shake = Math.max(shake, 0.14 + 0.14 * e.tier); kick = Math.max(kick, 2 + 3 * e.tier); edge = [e.side, -e.sideZ || 0, 0.5 + 0.35 * e.tier]; if (e.tier === 2) { slow = 0.16; buzz(18); } }
    if (e.type === 'open') snd.event(e, S0);
    if (e.type === 'leap') { noise(0.2, 0.4, 'bandpass', 500, 1700, 0.9); kick = Math.max(kick, 4); }
    if (e.type === 'shut') noise(0.18, 0.4, 'bandpass', 1500, 500, 0.8);
    if (e.type === 'wallrun') { noise(0.6, 0.4, 'bandpass', 700, 1100, 0.7); shake = Math.max(shake, 0.2); edge = [e.side, 0, 0.8]; say('Wall run', 't1', 0.7); }
    if (e.type === 'slide') noise(0.5, 0.45, 'lowpass', 900, 250, 0.7);
    if (e.type === 'kick') { noise(0.16, 0.45, 'bandpass', 500, 1500, 0.9); thump(110, 0.18, 0.4, 'sine', 45); kick = Math.max(kick, 7); shake = Math.max(shake, 0.35); edge = [e.side, e.up || 0, 1]; say(e.leap ? 'Wall jump' : 'Kick', 't1', 0.7); }
    if (e.type === 'scrape') { snd.event(e, S0); shake = Math.max(shake, 0.45); }
    if (e.type === 'land') { const k = e.again ? 0.3 : 1; squash = k; view.hit(0.9 * k); shake = Math.max(shake, 0.6 * k); thump(110, 0.4, 0.8 * k, 'sine', 28); noise(0.28, 0.8 * k, 'lowpass', 1000, 90, 0.8); buzz(Math.round(30 * k)); if (e.good) { snd.event({ type: 'surge' }, S0); kick = Math.max(kick, 8); } if (!e.again) say(`${e.good ? 'Perfect landing<i>speed kept</i>' : `Landing<i>−${Math.round(e.was - e.v)} m/s</i>`}`, e.good ? 't2' : 't1', 1.3); }
    if (e.type === 'fail') { snd.event({ type: 'crash' }, S0); shake = 0.9; flash = 0.5 * n; flashC = [1, 1, 1]; say(e.why[0].toUpperCase() + e.why.slice(1), 'lost', 1); }
    if (e.type === 'restart') { mark(); view.reset(run); shake = 0; flash = 0.3 * n; flashC = [0.4, 1, 0.8]; }
    if (e.type === 'done') { snd.event({ type: 'land' }, S0); playing = false; over = 0.7; snd.hush(true); const best = load(KEY + '.best4', 0), won = !best || e.time < best; if (won) keep(KEY + '.best4', +e.time.toFixed(2)); const some = (k, one, more = one + 's') => `${k || 'no'} ${k === 1 ? one : more}`, words = `${some(run.nears, 'close call')}, ${some(run.kicks, 'wall jump')}, ${some(run.wallRuns, 'wall run')}, ${some(run.perfects, 'perfect landing')}, ${some(run.fails, 'restart')}, top speed ${Math.round(run.best)} m/s.`;
      setTimeout(() => card(`${e.time.toFixed(1)} seconds`, words[0].toUpperCase() + words.slice(1) + (won ? '\nYour best time.' : `\nYour best: ${best.toFixed(1)} s.`), 'Again'), API.manual ? 0 : 700); }
  }
}
function tick(dt, input) {
  if (over > 0) over -= dt; if (slow > 0) slow -= dt;
  if (playing || run.state === 'done') { acc += slow > 0 && !calm && !API.manual ? dt * 0.5 : dt; const inp = input || read(); while (acc >= DT) { mark(); run.step(inp); acc -= DT; if (run.events.some(e => e.type === 'restart')) { mark(); break; } } events(); }
  draw(dt);
}
function draw(dt) {
  const k = playing || run.state === 'done' ? Math.min(1, acc / DT) : 1, x = old.x + (run.x - old.x) * k, y = old.y + (run.y - old.y) * k, f = old.f + (run.f - old.f) * k, t = run.t, on = run.state === 'run' || run.state === 'done' || !!run.wr, ease = q => 1 - Math.exp(-dt * q), fast = Math.max(0, Math.min(1.3, (run.v - 42) / 56));
  shake = Math.max(0, shake - dt * 2.6); kick = Math.max(0, kick - dt * 22); flash = Math.max(0, flash - dt * 1.9); squash = Math.max(0, squash - dt * 3.2); edge[2] = Math.max(0, edge[2] - dt * 2.4); open += (run.w - open) * ease(20);
  if (run.state !== 'fail') view.update(dt, run, x, y, f, cam.aspect, calm, kick);
  const am = calm ? 0 : shake * 0.5 + 0.04 * fast * fast + 0.04 * run.skim, n = w => Math.sin(t * w) * Math.sin(t * w * 0.37 + 1.3), D = view.D, u = view.U;
  cam.position.set(view.px + n(61) * am * 0.35, view.py + n(73) * am * 0.35, -view.pf); cam.up.set(u[0], u[1], -u[2]); cam.lookAt(V.set(cam.position.x + D[0], cam.position.y + D[1], cam.position.z - D[2])); if (am) cam.rotateZ(n(47) * am * 0.02); cam.fov = view.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // the runner: upright on a roof, head first along the path in the air, all of it one turn round its middle
  stride += on && (playing || run.state === 'done') ? dt * (run.state === 'done' ? run.v * 0.35 : 9 + run.v * 0.14) : 0; const sw = run.sliding ? 0.25 : on ? Math.sin(stride) * 0.95 : 0; low += ((run.sliding ? 1 : 0) - low) * ease(22); tilt += ((run.sliding ? 1.25 : on ? -0.28 : -(Math.PI / 2 + run.dir * 0.82 - 0.12 * open)) - tilt) * ease(on ? 16 : 9); lean += ((run.wr ? run.wr.T.side * 0.6 : -run.sx * 0.02) - lean) * ease(12);
  hero.position.set(x, y + (on ? Math.abs(Math.sin(stride)) * 0.08 * (1 - low) - (C.mid - C.low) * low : 0), -f); hero.rotation.set(tilt, 0, lean); man.scale.set(1 + squash * 0.25, 1 - squash * 0.3, 1 + squash * 0.25);
  legs[0].rotation.set(on ? sw : 0.1, 0, on ? 0 : -0.06 - 0.32 * open); legs[1].rotation.set(on ? -sw : -0.05, 0, on ? 0 : 0.06 + 0.32 * open); arms[0].rotation.set(on ? -sw : 0.1, 0, on ? -0.15 : -0.3 - 1.1 * open); arms[1].rotation.set(on ? sw : 0.1, 0, on ? 0.15 : 0.3 + 1.1 * open);
  for (const s of [...sail, tail]) { s.visible = open > 0.03; s.scale.x = Math.max(0.05, open); }
  { const r = L.roofs.find(q => f > q.af && f < q.bf && y > q.ay); shadow.visible = !!r && y - r.ay < 70; if (shadow.visible) { const h = Math.max(0, y - C.mid - r.ay); shadow.position.set(x, r.ay + 0.07, -f); shadow.scale.setScalar(1 + h * 0.05); shadow.material.opacity = 0.55 / (1 + h * 0.05); } }
  for (const q of signs) q.mesh.visible = q[1] > f - 0.2 && q[1] < f + 420; // gone once you are under it: it would hide you
  BODY.value.set(x, y, -f); WAY.value.set(0, -Math.sin(run.dir), -Math.cos(run.dir)); cars.forEach((c, i) => { const m = moveOffset(c, t); carMesh.setMatrixAt(i, at(c.x + m * c.mx, c.y, c.z + m * c.mz, c.hx, c.hy, c.hz)); }); carMesh.instanceMatrix.needsUpdate = true;
  { const Q = fx.streak.material.uniforms, e = cam.matrixWorld.elements, c = Math.cos(run.dir), s = Math.sin(run.dir); U.uT.value = t; U.uCamR.value.set(e[0], e[1], e[2]); U.uCamU.value.set(e[4], e[5], e[6]); U.uCamF.value.set(-e[8], -e[9], -e[10]); U.uStream.value = 0; Q.uBox.value.set(46, 46 + 24 * s, 90 - 40 * s); Q.uCenter.value.set(x, y - 24 * s, -f - 24 * c); Q.uVel.value.set(run.sx, run.vy, -run.vf); Q.uLen.value = 0.4 + run.v * 0.028; Q.uAlpha.value = run.state === 'fail' || !playing ? 0 : (0.06 + 0.34 * fast) * (calm ? 0.5 : 1); Q.uTint.value.setRGB(1, 1, 1); }
  { // beside the runner: what a tap would do now
    const p = view.at(x, y, f, cam.aspect) || [0, 0], h = innerHeight, w = innerWidth, name = playing ? run.action.toUpperCase() : ''; $('does').style.transform = `translate(${Math.max(8, Math.min(w - 90, (p[0] + 1) / 2 * w + Math.max(40, h * 0.09))).toFixed(1)}px,${Math.max(8, Math.min(h - 30, (1 - p[1]) / 2 * h)).toFixed(1)}px)`;
    if ($('does').textContent !== name) { $('does').textContent = name; $('does').className = $('act').className = ''; $('act').textContent = name === 'SLIDE' ? 'ACTION' : name || 'ACTION'; } const soon = name === 'KICK' || name === 'SLIDE' && run.inZone; $('does').className = soon ? 'now' : ''; $('act').className = `pad${name === 'KICK' ? ' now' : ''}${hold.act ? ' held' : ''}`; $('slide').className = `pad${name === 'SLIDE' && soon ? ' now' : ''}${hold.slide ? ' held' : ''}`; }
  const P = post.final.uniforms; P.T.value = t % 10; P.asp.value = cam.aspect; P.ex.value = 1; P.speed.value = calm || tier < 2 ? 0 : fast * 0.55; P.stream.value = 0; P.bloom.value = 0.3; P.ca.value = calm ? 0 : 0.001 + 0.02 * shake; P.sat.value = 1; P.flash.value.set(...flashC, flash); if (run.skim * 0.25 > edge[2] && run.skim > 0.1) edge = [run.skimSide, 0, run.skim * 0.25]; P.side.value.set(edge[0], edge[1], edge[2] * (calm ? 0.5 : 1));
  if (!API.blind) { G.info.reset(); post.render(scene, cam); }
  snd.update({ vy: run.state === 'fail' ? 0 : run.v, s: 0.25, w: run.w, state: run.state === 'done' ? 'landed' : run.state === 'fail' ? 'crash' : 'dive', wall: { t: 0, m: 0 }, skimming: run.sliding ? 0.45 : run.skim, skimSide: run.skimSide }, playing);
  $('time').textContent = run.time.toFixed(1); $('speed').firstChild.textContent = Math.round(run.v); sayT -= dt; $('combo').style.opacity = Math.max(0, Math.min(1, sayT / 0.3)); $('bar').style.transform = `scaleX(${Math.max(0, Math.min(1, (f - y) / (L.finish - L.low)))})`;
}
tint(red); $('tint').onclick = () => { red = !red; tint(red); keep(KEY + '.red', red); $('tint').blur(); };
const muted = () => { $('mute').textContent = snd.muted ? 'Sound off' : 'Sound on'; }; muted(); $('mute').onclick = () => { snd.setMute(!snd.muted); keep(KEY + '.mute', snd.muted); muted(); $('mute').blur(); };
document.addEventListener('visibilitychange', () => { if (snd.ac) snd.hush(document.hidden || !playing); });

const API = window.__plunge = { manual: false, blind: false, get run() { return run; }, level: L, get playing() { return playing; }, begin, tick, read, view, cam, info: G.info, snd };
requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0; last = now; if (API.manual) return; tick(Math.min(0.1, raw)); if (raw < 0.5) { slowT += raw; if (++slowN >= 45) { if (slowT / slowN > 0.024 && tier > 0) { tier--; size(); } slowT = slowN = 0; } } });
