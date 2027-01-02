// Prototype 4: drawing, controls, sound. The rules are in run.js, the level in level.js, the camera in view.js. Look, runner, sounds and lens effects come from the earlier prototypes (src/leap/main.js).
import * as THREE from 'three';
import { HAZARD } from '../config.js';
import { moveOffset } from '../sim.js';
import { Fx } from '../fx.js';
import { Post } from '../post.js';
import { Sound } from '../audio.js';
import { U } from '../shaders.js';
import { makeLevel, LEVELS, W, EDGE, RIM, rise, reach } from './level.js';
import { partsOf } from './parts.js';
import { Plunge } from './run.js';
import { PlungeView } from './view.js';
import { DT, C, RAD } from './rules.js';

const $ = id => document.getElementById(id), KEY = 'lmd.plunge', BEST = [, KEY + '.best13', KEY + '.best2.1'] /* one name per level, and a new number whenever its course changes */;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
// ---- options. red and mute have their own names since before there were options
const opts = { volume: 1, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, flip: false, reach: 58, left: false, quality: 'auto', level: 1, part: 0, ...load(KEY + '.opts', {}) }; let calm = opts.calm, paused = false;

// ---- controls: steering, one button, and a slide on the roofs. The wings open by themselves
const keys = new Set(), touch = { id: null, x0: 0, x: 0, y0: 0, y: 0 }, hold = { act: false, slide: false };
const touching = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touching();
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Escape|KeyO|KeyP)$/.test(e.code) && !e.repeat) return paused ? close() : pause(true); if (paused) return; /* the keys belong to the panel now */ if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  if (e.code === 'KeyM') return $('mute').click(); if (e.code === 'KeyH') return $('tint').click(); if (e.code === 'KeyR') return begin();
  if (!$('card').hidden) { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); begin(); } return; } keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); hold.act = hold.slide = false; touch.id = null; });
$('c').addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; touching(); if (touch.id === null) Object.assign(touch, { id: e.pointerId, x0: e.clientX, x: e.clientX, y0: e.clientY, y: e.clientY }); });
addEventListener('pointermove', e => { if (e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === touch.id) touch.id = null; });
for (const k of ['act', 'slide']) { const on = v => { hold[k] = v; $(k).classList.toggle('held', v); }; $(k).addEventListener('pointerdown', e => { e.preventDefault(); on(true); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(k).addEventListener(n, () => on(false)); }
const read = () => { // the same all the way: up is always towards the top of the screen
  const h = (...c) => c.some(k => keys.has(k)); let x = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA'), z = h('ArrowDown', 'KeyS') - h('ArrowUp', 'KeyW');
  if (touch.id !== null) { const R = opts.reach; let dx = touch.x - touch.x0, dy = touch.y - touch.y0; const m = Math.hypot(dx, dy); if (m > R) { touch.x0 += dx * (1 - R / m); touch.y0 += dy * (1 - R / m); dx *= R / m; dy *= R / m; } x = dx / R; z = dy / R; }
  if (opts.flip) z = -z;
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
      if (grid != 0.) { vec2 g = a.y > .7 ? w.xz : a.x > a.z ? w.zy : w.xy; c *= 1. - grid * max(line(g.x / cell), line(g.y / cell)); }
      #ifdef HARD
      if (dot(w - body, way) < -1.2 && away < 16. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > smoothstep(8., 16., away)) discard; // behind the runner and close to the camera: it can no longer hit you, so it thins out instead of filling the picture
      vec3 e = (1. - abs(at)) * size; float m = max(min(e.x, e.y), min(max(e.x, e.y), e.z)); c = mix(c, rim, .8 * (1. - smoothstep(.45, 1., m / max(.22, fwidth(m) * 1.4)))); // an outline on every edge, so two things behind each other never look like one
      #endif
      gl_FragColor = vec4(mix(haze, c, exp(-pow(away / far, 1.4))), 1.); }` });
const WALLS = plain(0xc3c8ce, { grid: 0.32, tint: true, both: true }), CITY = plain(0x7f868f, { grid: 0.25, far: 1100 }), HARD = plain(0x23272d, { hard: true, rim: 0xdfe5ea, far: 800 }), PALE = plain(0xf4f7fa, { glow: 0.8, far: 1300 }), BOX = new THREE.BoxGeometry(2, 2, 2), TUBE = new THREE.CylinderGeometry(1, 1, 2, 18).rotateZ(Math.PI / 2), TUBEZ = new THREE.CylinderGeometry(1, 1, 2, 18).rotateX(Math.PI / 2);
const BIG = plain(0x23272d, { hard: true, far: 800, grid: -1.1, cell: 8 }); for (const k of ['col', 'rim', 'glow']) BIG.uniforms[k] = HARD.uniforms[k]; // the huge blocks: the same dark, with faint lines for their floors, so you see how big they are
const tint = on => { HARD.uniforms.col.value.set(on ? HAZARD : 0x23272d); HARD.uniforms.rim.value.set(on ? 0x4a0d02 : 0xdfe5ea); HARD.uniforms.glow.value = on ? 0.4 : 0; $('tint').className = on ? 'on' : ''; $('tint').title = on ? 'Obstacles: red' : 'Obstacles: grey'; $('tint').setAttribute('aria-label', $('tint').title); };
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: HAZE }, b: { value: SKY } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying vec3 d; void main(){ float y=normalize(d).y; gl_FragColor=vec4(mix(a*(1.+.2*smoothstep(.12,.0,abs(y))),b,smoothstep(.02,.7,y)),1.); }' })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const fx = new Fx(scene); fx.guide.visible = fx.wing.visible = false;
const q0 = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), at = (x, y, z, a, b, c) => M.compose(V.set(x, y, z), q0, S.set(a, b, c));
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const ARROW = plain(0x9aa3ad, { glow: 1, far: 900, both: true }), FAINT = plain(0xe6ebf0, { glow: 0.9, far: 700, both: true }), LOW = plain(0xb9c0c9, { grid: 0.2, far: 1100 }), STREET = plain(0xdfe6ec, { glow: 0.5, far: 1300 }), signs = [], traffic = [], towns = [];
const WIDE = W; let L, world = null, cars, carMesh;
const AIR = [, [[0.43, 0.47, 0.52], [0.16, 0.20, 0.27]], [[0.53, 0.485, 0.45], [0.22, 0.215, 0.27]]]; // the color of the haze and of the sky above, by level: a cool morning, a warmer evening. Everything else stays grey
function build(num) { // ---- the level: pale walls, dark obstacles. The one before it is thrown away
  if (world) { scene.remove(world); world.traverse(m => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); }); } world = new THREE.Group(); scene.add(world); signs.length = traffic.length = towns.length = 0; L = makeLevel(num); HAZE.setRGB(...AIR[num][0]); SKY.setRGB(...AIR[num][1]);
  const many = (geo, mat, list, place) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; m.frustumCulled = false; list.forEach((c, i) => m.setMatrixAt(i, place(c))); world.add(m); return m; }, box = c => at(c.x, c.y, c.z, c.hx, c.hy, c.hz), r = rng(5);
  const p = [], n = [], k = [], quad = (a, b, c, d, N, t) => { for (const q of [a, b, c, a, c, d]) { p.push(...q); n.push(...N); k.push(t); } };
  const tone = () => 0.8 + r() * 0.34, across = (q, a, b, x0, x1, t, up = 0) => { const P = u => [q.af + q.tf * u + q.nf * up, q.ay + q.ty * u + q.ny * up], [f0, y0] = P(a), [f1, y1] = P(b); quad([x0, y0, -f0], [x1, y0, -f0], [x1, y1, -f1], [x0, y1, -f1], [0, q.ny, -q.nf], t); };
  for (const q of L.surf) {
    const W = q.w || WIDE; if (q.kind === 'floor') { across(q, 0, q.len, -W, W, 0.2); continue; } // the blocked bottom: dark
    if (q.kind === 'roof' || q.lip) continue; // the roofs are drawn below
    for (let a = 0; a < q.len;) { const b = Math.min(q.len, a + 34 + r() * 26), x = -W + 2 * W * (0.25 + 0.5 * r()); across(q, a, b, q.side < 0 ? -EDGE : -W, x, tone() * (q.ny > 0.3 ? 0.86 : 1)); across(q, a, b, x, q.side > 0 ? EDGE : W, tone() * (q.ny > 0.3 ? 0.86 : 1)); a = b; }
  }
  const side = (f0, f1, y0, y1, W = WIDE, sides = [-1, 1]) => { for (const s of sides) quad([s * W, y0(f0), -f0], [s * W, y0(f1), -f1], [s * W, y1(f1), -f1], [s * W, y1(f0), -f0], [-s, 0, 0], tone()); }, flat = v => () => v;
  for (const S of L.shafts) for (const q of S.parts) { const top = q.top, low = q.floor, first = q === S.parts[0]; for (let y = first ? top - 3 : top; y > low;) { const e = Math.max(low, y - 34 - r() * 26), m = q.f0 + (14 + r() * 26) * (q.f1 - q.f0) / 52, up = first && y > top - 131, end = up ? q.f1 + S.mouth : q.f1; side(up ? S.edge : q.f0, m, flat(e), flat(y), q.w); side(m, end, flat(e), flat(y), q.w); y = e; } }
  for (const g of L.gaps) for (let f = g.f0; f < g.end - 0.1;) { const e = Math.min(f < g.open ? g.open : g.end, f + 18 + r() * 14); side(f, e, u => g.low(u) - 1, f < g.open - 0.1 ? u => g.high(u) + 1 : flat(g.low(g.end) + 95 + r() * 40), WIDE, [-g.side]); f = e; }
  for (const g of L.gaps) for (const [y, a, b] of [[g.low, g.f0, g.end], [g.high, g.f0, g.open]]) { const s = g.side, X = s * EDGE, h = y === g.low ? 1.1 : -1.1; for (const [d, n] of [[0.8, -s], [0, s]]) quad([X - s * d, y(a), -a], [X - s * d, y(b), -b], [X - s * d, y(b) + h, -b], [X - s * d, y(a) + h, -a], [n, 0, 0], 1.25); quad([X - s * 0.8, y(a) + h, -a], [X, y(a) + h, -a], [X, y(b) + h, -b], [X - s * 0.8, y(b) + h, -b], [0, Math.sign(h), 0], 1.3); } // the open side: a pale rail along the edge of the floor and of the ceiling
  { // the only two signs: arrows down on a beam you slide under, and thin arrows along the buildings beside a hole that is too wide for a leap. A shade lighter than what they are on, no words
    const sign = (mp, mn, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(mn, 3)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; world.add(m); return m; }, wp = [], wn = [];
    for (const D of L.decks) for (const j of D.jumps) {
      if (j.kind === 'over') { const mp = [], mn = []; const e = j.w ? Math.floor((j.w - 1) / 4) * 4 : 22, h = D.y(j.f); for (let x = -e; x <= e; x += 4) { mp.push(x - 0.6, h + 2.9, -(j.f - 0.84), x, h + 1.95, -(j.f - 0.84), x + 0.6, h + 2.9, -(j.f - 0.84)); for (let i = 0; i < 3; i++) mn.push(0, 0, 1); } signs.push({ f: j.f, mesh: sign(mp, mn, ARROW) }); }
      if (j.kind === 'hole') for (const s of [-1, 1]) for (let f = j.f + 3; f < j.to - 4; f += 6) if (L.half(f, s) < C.lane && L.half(f + 2, s) < C.lane) for (const u of [-1, 1]) { const X = s * (L.half(f, s) - 0.06), y = D.y(f) + 2.4, q = [[X, y + u * 0.8, -f], [X, y, -f - 0.8], [X, y, -f - 1.15], [X, y + u * 0.8, -f - 0.35]]; for (const i of [0, 1, 2, 0, 2, 3]) { wp.push(...q[i]); wn.push(-s, 0, 0); } }
    }
    sign(wp, wn, FAINT);
  }
  const surface = (p, n, k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(k, 1)); const m = new THREE.Mesh(g, WALLS); m.frustumCulled = false; world.add(m); return m; };
  for (const D of L.opens) { // ---- the downhill roofs: buildings with open sides, single buildings where the wall jumps are, and a city with a street far below. Each has its own, only drawn near it
    const p = [], n = [], k = [], quad = (a, b, c, d, N, t) => { for (const q of [a, b, c, a, c, d]) { p.push(...q); n.push(...N); k.push(t); } }, own = m => { m.userData.y = D.by; towns.push(m); return m; }, last = D.end > D.bf, r = rng(11 + D.n * 5 - 5), tone = () => 0.84 + r() * 0.26, SY = D.by - 135, up = [0, 1, 0], P = D.pieces, lanes = L.narrow.filter(q => q.n === D.n), S = !last && L.shafts[D.n], W = S ? S.parts[0].w : WIDE, more = W - WIDE /* everything beside the roof stands this much further out, around a wider pit */, box4 = (x0, x1, f0, f1, y0, y1, t) => { quad([x0, y0, -f0], [x1, y0, -f0], [x1, y1, -f0], [x0, y1, -f0], [0, 0, 1], t); for (const [x, s] of [[x0, -1], [x1, 1]]) quad([x, y0, -f0], [x, y0, -f1], [x, y1, -f1], [x, y1, -f0], [s, 0, 0], t * 0.92); quad([x0, y1, -f0], [x1, y1, -f0], [x1, y1, -f1], [x0, y1, -f1], up, t); };
    P.forEach((q, i) => {
      const N = [0, q.ny, -q.nf], Y = f => rise(q, f), X = f => reach(q, f), top = (a, b, t, h = 0) => quad([-X(a), Y(a) + h, -a], [X(a), Y(a) + h, -a], [X(b), Y(b) + h, -b], [-X(b), Y(b) + h, -b], N, t); top(q.af, q.bf, 0.92);
      const from = !i || P[i - 1].bf < q.af - 0.1, to = !P[i + 1] || P[i + 1].af > q.bf + 0.1; if (to) top(q.bf - 5, q.bf - 1, 1.15, 0.05); if (from) quad([-q.h0, SY, -q.af], [q.h0, SY, -q.af], [q.h0, q.ay, -q.af], [-q.h0, q.ay, -q.af], [0, 0, 1], 0.42); // the front of the building you jump to: dark, so the gap shows from far away
      for (const s of [-1, 1]) { const A = [q.af, q.bf]; quad([s * X(A[0]), SY, -A[0]], [s * X(A[1]), SY, -A[1]], [s * X(A[1]), Y(A[1]), -A[1]], [s * X(A[0]), Y(A[0]), -A[0]], [s, 0, 0], tone()); // its side, and a low rail along the edge
        const lane = lanes.find(l => l.s === s && l.a0 > q.af && l.a0 < q.bf), e = lane ? lane.a0 : q.bf, g = 0.55; for (const [d, n] of [[0.45, -s], [0, s]]) quad([s * (X(q.af) - d), Y(q.af), -q.af], [s * (X(e) - d), Y(e), -e], [s * (X(e) - d), Y(e) + g, -e], [s * (X(q.af) - d), Y(q.af) + g, -q.af], [n, 0, 0], 1.02); quad([s * (X(q.af) - 0.45), Y(q.af) + g, -q.af], [s * X(q.af), Y(q.af) + g, -q.af], [s * X(e), Y(e) + g, -e], [s * (X(e) - 0.45), Y(e) + g, -e], up, 1.2); }
    });
    for (const lane of lanes) { const s = lane.s, h = D.y(lane.a1) + 34, o = lane.out, w = lane.hw, t = tone(); quad([s * o, SY, -lane.a0], [s * w, SY, -lane.a1], [s * w, h, -lane.a1], [s * o, h, -lane.a0], [-s * 0.88, 0, 0.47], t); for (let f = lane.a1; f < lane.b1 - 0.1;) { const e = Math.min(lane.b1, f + 26); quad([s * w, SY, -f], [s * w, SY, -e], [s * w, h, -e], [s * w, h, -f], [-s, 0, 0], tone()); f = e; } quad([s * o, SY, -lane.a0], [s * 30, SY, -lane.a0], [s * 30, h, -lane.a0], [s * o, h, -lane.a0], [0, 0, 1], t * 0.97); quad([s * 30, SY, -lane.a0], [s * 30, SY, -lane.b1], [s * 30, h, -lane.b1], [s * 30, h, -lane.a0], [s, 0, 0], t); }
    const far = S && S.f1 + S.mouth; if (S) for (const [a0, a1, f0, f1, h] of [[-62, -WIDE, D.bf, far + 34, 3], [WIDE, 62, D.bf, far + 34, 3], [-WIDE, WIDE, far, far + 34, RIM], [-56, -40, D.bf + 12, D.bf + 34, -3], [-50, -34, far - 26, far - 8, -1.5], [38, 54, D.bf + 44, D.bf + 70, -3], [42, 58, D.bf + 4, D.bf + 18, -1]]) box4(a0 + Math.sign(a0) * more, a1 + Math.sign(a1) * more, f0, f1, SY, D.by - h, tone()); // the shaft is a pit between lower buildings: from the edge you look over them at the city, and down into it
    { const a = D.af - 260, b = D.bf + 1500, flat = (x0, x1, f0, f1, t, h = 0) => quad([x0, SY + h, -f0], [x1, SY + h, -f0], [x1, SY + h, -f1], [x0, SY + h, -f1], up, t); flat(-900, -W - 1, a, b, 0.3); flat(W + 1, 900, a, b, 0.3); flat(-W - 1, W + 1, a, last ? b : D.bf, 0.3); if (S) flat(-W - 1, W + 1, far + 34, b, 0.3); // the ground, the lanes of the avenue on both sides, and the streets across it under the gaps
      for (const s of [-1, 1]) for (const x of [36 + more, 44 + more, 52 + more]) for (let f = a; f < b; f += 26) flat(s * x - 0.8, s * x + 0.8, f, f + 12, 1.1, 0.5); for (const j of D.jumps) if (j.to) for (const x of [-1, 1]) flat(-900, 900, (j.f + j.to) / 2 + x * 9 - 0.7, (j.f + j.to) / 2 + x * 9 + 0.7, 0.95, 0.4); }
    { const city = [], blocks = [], put = (x, f, hx, hz, h, list = city) => list.push([x, SY + h, f, hx, hz]); // low blocks in a grid of streets, so you look down on them, a tower now and then that rushes past, and the skyline behind
      for (const s of [-1, 1]) { for (let f = D.af - 150; f < D.bf + 700; f += 62) { if (D.jumps.some(g => g.to && Math.abs(f - (g.f + g.to) / 2) < 31)) continue; for (let j = 0; j < 5; j++) put(s * (80 + more + j * 60), f, 20 + r() * 3, 21 + r() * 3, 14 + r() ** 2 * 44, blocks); }
        for (let f = D.af - 40 + (s > 0 ? 70 : 0); f < D.end + 60; f += 128 + r() * 30) put(s * (76 + more + r() * 10), f, 9 + r() * 4, 9 + r() * 4, D.y(Math.min(D.bf, Math.max(D.af, f))) - SY + 25 + r() * 60);
        for (let j = 0; j < 5; j++) for (let f = D.af - 100; f < D.bf + 1700; f += 58) { if (r() < 0.25) continue; const x = 410 + j * 75 + r() * 40; put(s * x, f, 16 + r() * 13, 16 + r() * 10, 110 + r() ** 2 * (170 + j * 45)); }
        for (let f = D.bf + 760; f < D.bf + 1900; f += 60) for (let x = 70; x < 400; x += 62) if (r() > 0.2) put(s * (x + r() * 20), f, 17 + r() * 9, 17 + r() * 9, 90 + r() ** 2 * 300); }
      for (const [mat, list] of [[LOW, blocks], [CITY, city]]) own(many(BOX, mat, list, ([x, y, f, hx, hz]) => at(x, (y + SY) / 2, -f, hx, (y - SY) / 2, hz))); }
    { const g = L.gaps.find(g => g.n === D.n); if (g) { // the open side of the glide that ends here: the building goes on down to the street, and the city begins right beside it, with a few towers at your height that rush past
      const s = g.side, X = s * EDGE, q = rng(40 + D.n), low = [], high = [], put = (list, x, f, hx, hz, h) => list.push([s * x, SY + h, f, hx, hz]); for (let f = g.f0; f < g.end - 0.1;) { const e = Math.min(g.end, f + 24); quad([X, SY, -f], [X, SY, -e], [X, g.low(e), -e], [X, g.low(f), -f], [s, 0, 0], tone()); f = e; }
      for (let f = D.af - 336; f < D.af - 160; f += 62) for (let j = 0; j < 5; j++) put(low, 80 + j * 60, f, 20 + q() * 3, 21 + q() * 3, 14 + q() ** 2 * 44); for (let f = g.f0 + 40, i = 0; f < g.end + 10; f += 44, i++) put(high, [78, 128, 96, 150][i % 4] + q() * 8, f, 8 + q() * 4, 8 + q() * 4, g.low(Math.min(f, g.end)) - SY + [30, 75, -5, 50][i % 4]);
      for (const [mat, list] of [[LOW, low], [CITY, high]]) own(many(BOX, mat, list, ([x, y, f, hx, hz]) => at(x, (y + SY) / 2, -f, hx, (y - SY) / 2, hz))); } }
    for (const s of [-1, 1]) { const one = []; for (let i = 0; i < 9; i++) one.push([s * ([32, 40, 48][i % 3] + more), i * 20 + r() * 9]); const m = many(BOX, STREET, Array.from({ length: 11 }, (_, k) => one.map(([x, f]) => [x, f + D.af - 200 + k * 180])).flat(), ([x, f]) => at(x, SY + 1.6, -f, 1.6, 1.4, 3.6)); m.userData = { way: s }; traffic.push(own(m)); }
    own(surface(p, n, k));
    if (last) { const G = L.goal, w = G.hw, h = (G.high - G.low) / 2, y = (G.high + G.low) / 2; own(many(BOX, PALE, [[0, G.high + 0.6, w + 1.2, 0.6, 0.6], [0, G.low - 0.6, w + 1.2, 0.6, 0.6], [-w - 0.6, y, 0.6, h, 0.6], [w + 0.6, y, 0.6, h, 0.6], ...[-1, 1].map(s => [s * (w + 0.6), (SY + G.low) / 2, 0.25, (G.low - SY) / 2, 0.25])], ([x, h, a, b, c]) => at(x, h, -G.f, a, b, c))); } // the finish: a frame in the air on two thin masts. Too low, and you fall past it to the street
  }
  surface(p, n, k);
  const still = L.reds.filter(c => !c.mv); many(BOX, HARD, still.filter(c => !c.k && !c.big), box); many(BOX, BIG, still.filter(c => c.big), box); many(TUBE, HARD, still.filter(c => c.k === 1 && c.ax), c => at(c.x, c.y, c.z, c.hl, c.r, c.r)); many(TUBEZ, HARD, still.filter(c => c.k === 1 && !c.ax), c => at(c.x, c.y, c.z, c.r, c.r, c.hl)); cars = L.reds.filter(c => c.mv); carMesh = many(BOX, HARD, cars, box);
}

opts.level = Math.max(1, Math.min(LEVELS, opts.level | 0)); build(opts.level);

// ---- the runner: the same one as in the other prototypes, now with wings between arms, body and legs. It turns round its middle. RUNNER is its own color: nothing else on the page may use it. Every part has a thin dark outline, about two pixels wide at any distance
const RUNNER = 0xffd800, LINE = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { px: { value: 0.002 } }, vertexShader: 'attribute vec3 out3; uniform float px; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); p.xyz += mat3(modelViewMatrix) * out3 * px * -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'void main() { gl_FragColor = vec4(.035, .045, .06, 1.); }' }), LINE2 = LINE.clone(); LINE2.side = THREE.DoubleSide; LINE2.polygonOffset = true; LINE2.polygonOffsetFactor = LINE2.polygonOffsetUnits = 3; LINE2.uniforms = LINE.uniforms;
const outline = geo => { geo.computeBoundingBox(); const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, m = geo.boundingBox.getCenter(new THREE.Vector3()), flat = geo.userData.flat, v = new THREE.Vector3(), o = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(m); if (flat) v.setZ(0).normalize().multiplyScalar(1.6); else if (/Box/.test(geo.type)) v.set(Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)); else v.fromBufferAttribute(n, i); o.push(v.x, v.y, v.z); } g.setAttribute('out3', new THREE.Float32BufferAttribute(o, 3)); return new THREE.Mesh(g, flat ? LINE2 : LINE); };
const hero = new THREE.Group(), man = new THREE.Group(), skin = plain(RUNNER, { glow: 0.9, far: 1e9 }), blue = skin, cloth = plain(RUNNER, { glow: 0.85, far: 1e9, both: true }), part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y - C.mid, z); m.add(outline(geo)); man.add(m); return m; };
part(new THREE.CapsuleGeometry(0.27, 0.42, 4, 12), skin, 0, 1.12, 0); part(new THREE.SphereGeometry(0.19, 14, 10), skin, 0, 1.68, -0.04); part(new THREE.BoxGeometry(0.42, 0.46, 0.22), blue, 0, 1.2, 0.3); const limb = (w, l) => new THREE.BoxGeometry(w, l, w).translate(0, -l / 2, 0), legs = [-0.14, 0.14].map(x => part(limb(0.18, 0.82), blue, x, 0.82, 0)), arms = [-0.36, 0.36].map(x => part(limb(0.13, 0.62), skin, x, 1.42, 0));
const sheet = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); g.userData.flat = true; return g; }, sail = [-1, 1].map(s => part(sheet([[s * 0.2, 1.46, 0], [s * 1.02, 1.3, 0], [s * 0.42, 0.1, 0], [s * 0.2, 1.46, 0], [s * 0.42, 0.1, 0], [s * 0.14, 0.8, 0]]), cloth, 0, 0, 0.02)), tail = part(sheet([[0, 0.85, 0], [-0.42, 0.08, 0], [0.42, 0.08, 0]]), cloth, 0, 0, 0.02);
hero.add(man); scene.add(hero);
const wallX = new THREE.Vector3(), wallY = new THREE.Vector3(), wallZ = new THREE.Vector3(), wallQ = new THREE.Quaternion();
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.5, depthWrite: false })); scene.add(shadow);

// ---- quality: drops by itself when the picture is slow
const TIERS = [[0.66, 0, false], [1, 0, true], [1.5, 2, true], [2, 4, true]]; let tier = 3, slowT = 0, slowN = 0;
const size = () => { const [pr, ms, glow] = TIERS[tier]; G.setPixelRatio(pr < 1 ? pr : Math.min(devicePixelRatio || 1, pr)); G.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; post.size(G.domElement.width, G.domElement.height, ms, glow); }; addEventListener('resize', size); size();

// ---- the loop
const snd = new Sound(); snd.muted = load(KEY + '.mute', false); let red = load(KEY + '.red', false); const spot = () => partsOf(L)[opts.part] || partsOf(L)[0], fresh = () => { const r = new Plunge(L), p = spot(); if (p.cp) { r.cp = p.cp; r.place(L.cps[p.cp]); } r.from = p.cp ? p.name : ''; return r; }; // from: a run that did not start at the start never counts as a best time
let run = fresh(), playing = false, over = 0, acc = 0, last = 0, shake = 0, kick = 0, flash = 0, flashC = [1, 1, 1], slow = 0, edge = [0, 0, 0], gain = 0, stride = 0, tilt = -Math.PI * 0.9, lean = 0, stick = 0, low = 0, squash = 0, open = 0; const view = new PlungeView(run), old = {}, mark = () => { old.x = run.x; old.y = run.y; old.f = run.f; }; mark();
const card = (title, text, button) => { $('card').hidden = false; choices(); $('card').querySelector('h1').textContent = title; $('card').querySelector('p').textContent = text; $('go').textContent = button; };
function begin() { if (over > 0) return; run = fresh(); mark(); view.reset(run); acc = shake = kick = flash = slow = gain = 0; playing = true; $('card').hidden = true; $('go').blur(); snd.wake(); volume(); snd.start(1); }
$('go').onclick = begin;
const fingers = document.body.classList.contains('touch');
card('4. Plunge, glide, run', `Run, leap, fall, glide. The wings open and close by themselves.\n\n${fingers ? 'Drag: steer\n▲ leap, or jump off a wall\n▼ slide under a beam' : 'Arrows or WASD: steer\nSpace: leap, or jump off a wall\nDown (or Shift): slide under a beam'}\n\nEvery pale wall carries you for a second: leap against it, keep steering into it, and jump off before the dark blocks. Wide holes need the walls. At the very end, leap through the gate.\nDark things end the run. Passing close to them makes you faster.${fingers ? '' : '\n\nR: again. Esc: options and pause. M: sound. H: red obstacles.'}`, 'Run');
const buzz = ms => { if (document.body.classList.contains('touch')) try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch (x) { /* no buzz here */ } };
function events() {
  const n = calm ? 0.35 : 1, S0 = { mult: 2 }, t = snd.ac ? snd.ac.currentTime : 0, noise = (...a) => { if (snd.ac) snd.hiss(t, ...a); }, thump = (...a) => { if (snd.ac) snd.tone(t, ...a); }, list = run.events; run.events = [];
  for (const e of list) {
    if (e.type === 'near') { snd.event({ ...e, chain: 1 + e.tier }, S0); gain = 0.25 + 0.15 * e.tier; shake = Math.max(shake, 0.14 + 0.14 * e.tier); kick = Math.max(kick, 2 + 3 * e.tier); edge = [e.side, -e.sideZ || 0, 0.5 + 0.35 * e.tier]; if (e.tier === 2) { slow = 0.16; buzz(18); } }
    if (e.type === 'open') snd.event(e, S0);
    if (e.type === 'leap') { noise(0.2, 0.4, 'bandpass', 500, 1700, 0.9); kick = Math.max(kick, 4); }
    if (e.type === 'wallrun') { noise(0.6, 0.4, 'bandpass', 700, 1100, 0.7); shake = Math.max(shake, 0.2); edge = [e.side, -(e.fwd || 0), 0.5]; }
    if (e.type === 'wind') { noise(0.7, 0.4, 'bandpass', 380, 900, 0.6); edge = [e.side, 0, 0.35]; }
    if (e.type === 'off') noise(0.22, 0.35, 'bandpass', 900, 350, 0.8);
    if (e.type === 'vault') { thump(140, 0.15, 0.5, 'sine', 60); shake = Math.max(shake, 0.4); buzz(15); }
    if (e.type === 'clean' || e.type === 'kick' && run.deck || e.type === 'land' && e.good) gain = 0.45; // the speed number lights up, as for a close call
    if (e.type === 'clean') { snd.event({ type: 'surge' }, S0); kick = Math.max(kick, 5); }
    if (e.type === 'slide') noise(0.5, 0.45, 'lowpass', 900, 250, 0.7);
    if (e.type === 'kick') { noise(0.16, 0.45, 'bandpass', 500, 1500, 0.9); thump(110, 0.18, 0.4, 'sine', 45); kick = Math.max(kick, 7); shake = Math.max(shake, 0.35); edge = [e.side, e.up || 0, 1]; }
    if (e.type === 'scrape') { snd.event(e, S0); shake = Math.max(shake, 0.45); }
    if (e.type === 'land') { const k = e.again ? 0.3 : 1; squash = k; view.hit(0.9 * k); shake = Math.max(shake, 0.6 * k); thump(110, 0.4, 0.8 * k, 'sine', 28); noise(0.28, 0.8 * k, 'lowpass', 1000, 90, 0.8); buzz(Math.round(30 * k)); if (e.good) { snd.event({ type: 'surge' }, S0); kick = Math.max(kick, 8); } }
    if (e.type === 'fail') { snd.event({ type: 'crash' }, S0); shake = 0.9; flash = 0.5 * n; flashC = [1, 1, 1]; }
    if (e.type === 'restart') { mark(); view.reset(run); shake = 0; flash = 0.3 * n; flashC = [0.4, 1, 0.8]; }
    if (e.type === 'done') { snd.event({ type: 'land' }, S0); playing = false; over = 0.7; snd.hush(true); const name = BEST[opts.level], best = load(name, 0), won = !run.from && (!best || e.time < best); if (won) keep(name, +e.time.toFixed(2)); const some = (k, one, more = one + 's') => `${k || 'no'} ${k === 1 ? one : more}`, words = `${some(run.nears, 'close call')}, ${some(run.kicks, 'wall jump')}, ${some(run.wallRuns, 'wall run')}, ${some(run.perfects, 'perfect landing')}, ${some(run.fails, 'restart')}, top speed ${Math.round(run.best)} m/s.`;
      setTimeout(() => card(`${e.time.toFixed(1)} seconds`, words[0].toUpperCase() + words.slice(1) + (run.from ? `\nStarted at ${run.from}, so it is not a best time.` : won ? '\nYour best time.' : `\nYour best: ${best.toFixed(1)} s.`), 'Again'), API.manual ? 0 : 700); }
  }
}
function tick(dt, input) {
  if (paused) return draw(0);
  if (over > 0) over -= dt; if (slow > 0) slow -= dt;
  if (playing || run.state === 'done') { acc += slow > 0 && !calm && !API.manual ? dt * 0.5 : dt; const inp = input || read(); while (acc >= DT) { mark(); run.step(inp); acc -= DT; if (run.events.some(e => e.type === 'restart')) { mark(); break; } } events(); }
  draw(dt);
}
function draw(dt) {
  const k = playing || run.state === 'done' ? Math.min(1, acc / DT) : 1, x = old.x + (run.x - old.x) * k, y = old.y + (run.y - old.y) * k, f = old.f + (run.f - old.f) * k, t = run.t, hug = run.wr ? { nx: -run.wr.side, nf: 0, ny: 0.7 } : run.state === 'air' ? run.cling : null, on = run.state === 'run' || !!hug, ease = q => 1 - Math.exp(-dt * q), fast = Math.max(0, Math.min(1.5, (run.v - 42) / 56));
  shake = Math.max(0, shake - dt * 2.6); kick = Math.max(0, kick - dt * 22); flash = Math.max(0, flash - dt * 1.9); squash = Math.max(0, squash - dt * 3.2); edge[2] = Math.max(0, edge[2] - dt * 2.4); open += (run.w - open) * ease(20);
  if (run.state !== 'fail') view.update(dt, run, x, y, f, cam.aspect, calm, kick);
  const am = calm ? 0 : shake * 0.5 + 0.04 * fast * fast + 0.04 * run.skim, n = w => Math.sin(t * w) * Math.sin(t * w * 0.37 + 1.3), D = view.D, u = view.U;
  cam.position.set(view.px + n(61) * am * 0.35, view.py + n(73) * am * 0.35, -view.pf); cam.up.set(u[0], u[1], -u[2]); cam.lookAt(V.set(cam.position.x + D[0], cam.position.y + D[1], cam.position.z - D[2])); if (am) cam.rotateZ(n(47) * am * 0.02); cam.fov = view.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // the runner: upright on a roof, head first along the path in the air, all of it one turn round its middle
  stride += on && playing ? dt * (9 + run.v * 0.14) : 0; const sw = run.sliding ? 0.25 : on ? Math.sin(stride) * 0.95 : 0; low += ((run.sliding ? 1 : 0) - low) * ease(22); tilt += ((run.sliding ? 1.25 - run.dir : on ? -0.28 - run.dir * 0.4 : -(Math.PI / 2 + run.dir * 0.82 - 0.12 * open + view.bow)) - tilt) * ease(on ? 16 : 9); lean += (-run.sx * 0.02 - lean) * ease(12); stick += ((hug ? 1 : 0) - stick) * ease(hug ? 18 : 9);
  hero.position.set(x, y + (on ? Math.abs(Math.sin(stride)) * 0.08 * (1 - low) - (C.mid - C.low) * low : 0), -f); hero.rotation.set(tilt, 0, lean);
  if (hug) { wallZ.set(0, Math.sin(run.dir), Math.cos(run.dir)); wallY.set(hug.nx, hug.ny, -hug.nf).addScaledVector(wallZ, -wallZ.dot(wallY)).normalize(); wallQ.setFromRotationMatrix(M.makeBasis(wallX.crossVectors(wallY, wallZ), wallY, wallZ)); } if (stick > 0.01) hero.quaternion.slerp(wallQ, stick); // feet on the wall, head away from it, running the way you go
  man.scale.set(1 + squash * 0.25, 1 - squash * 0.3, 1 + squash * 0.25);
  legs[0].rotation.set(on ? sw : 0.1, 0, on ? 0 : -0.06 - 0.32 * open); legs[1].rotation.set(on ? -sw : -0.05, 0, on ? 0 : 0.06 + 0.32 * open); arms[0].rotation.set(on ? -sw : 0.1, 0, on ? -0.15 : -0.3 - 1.1 * open); arms[1].rotation.set(on ? sw : 0.1, 0, on ? 0.15 : 0.3 + 1.1 * open);
  for (const s of [...sail, tail]) { s.visible = open > 0.03; s.scale.x = Math.max(0.05, open); }
  { const r = L.roofs.find(q => f > q.af && f < q.bf && y > rise(q, f)); shadow.visible = !!r && Math.abs(x) < reach(r, f) && y - rise(r, f) < 70; if (shadow.visible) { const g = rise(r, f), h = Math.max(0, y - C.mid - g); shadow.rotation.x = -(r.slope || 0); shadow.position.set(x, g + 0.07, -f); shadow.scale.setScalar(1 + h * 0.05); shadow.material.opacity = 0.55 / (1 + h * 0.05); } }
  for (const q of signs) q.mesh.visible = q.f > f - 0.6 && q.f < f + 420; // gone once you are under it: it would hide you
  for (const m of towns) m.visible = Math.abs(y - m.userData.y) < 450; for (const m of traffic) m.position.z = m.userData.way * -(t * 17 % 180); LINE.uniforms.px.value = 2 * Math.tan(cam.fov * RAD / 2) / innerHeight * Math.max(1.6, innerHeight / 420);
  BODY.value.set(x, y, -f); WAY.value.set(0, -Math.sin(run.dir), -Math.cos(run.dir)); cars.forEach((c, i) => { const m = moveOffset(c, t); carMesh.setMatrixAt(i, at(c.x + m * c.mx, c.y, c.z + m * c.mz, c.hx, c.hy, c.hz)); }); carMesh.instanceMatrix.needsUpdate = true;
  { const Q = fx.streak.material.uniforms, e = cam.matrixWorld.elements, c = Math.cos(run.dir), s = Math.sin(run.dir); U.uT.value = t; U.uCamR.value.set(e[0], e[1], e[2]); U.uCamU.value.set(e[4], e[5], e[6]); U.uCamF.value.set(-e[8], -e[9], -e[10]); U.uStream.value = 0; Q.uBox.value.set(46, 46 + 24 * s, 90 - 40 * s); Q.uCenter.value.set(x, y - 24 * s, -f - 24 * c); Q.uVel.value.set(run.sx, run.vy, -run.vf); Q.uLen.value = 0.4 + run.v * 0.028; Q.uAlpha.value = run.state === 'fail' || !playing ? 0 : (0.06 + 0.34 * fast) * (calm ? 0.5 : 1); Q.uTint.value.setRGB(1, 1, 1); }
  { // beside the runner, only when it is time: an arrow up for a leap or a landing, down for a slide. Nothing about walls: they always work
    const a = playing ? run.action : '', name = a === 'slide' ? (run.inZone ? 'down' : '') : a === 'leap' || a === 'land' ? 'up' : ''; if (name) { const p = view.at(x, y, f, cam.aspect) || [0, 0], h = innerHeight, w = innerWidth; $('does').style.transform = `translate(${Math.max(8, Math.min(w - 30, (p[0] + 1) / 2 * w + Math.max(34, h * 0.075))).toFixed(1)}px,${Math.max(8, Math.min(h - 30, (1 - p[1]) / 2 * h)).toFixed(1)}px)`; } $('does').className = name; }
  const P = post.final.uniforms; P.T.value = t % 10; P.asp.value = cam.aspect; P.ex.value = 1; P.speed.value = calm || tier < 2 ? 0 : fast * 0.55; P.stream.value = 0; P.bloom.value = 0.3; P.ca.value = calm ? 0 : 0.001 + 0.02 * shake; P.sat.value = 1; P.flash.value.set(...flashC, flash); { const g = hug && (run.wr ? 1 - run.wr.t / C.wallRun : 1 - run.grip / C.wallRun); if (g > 0 && edge[2] < 0.5 * g) edge = [-hug.nx, run.wr ? 0 : hug.ny || -hug.nf, 0.5 * g]; } /* the light on the side of the wall runs out with your grip */ if (run.skim * 0.25 > edge[2] && run.skim > 0.1) edge = [run.skimSide, 0, run.skim * 0.25]; P.side.value.set(edge[0], edge[1], edge[2] * (calm ? 0.5 : 1));
  if (!API.blind) { G.info.reset(); post.render(scene, cam); }
  snd.update({ vy: run.state === 'fail' ? 0 : run.v, s: 0.25, w: run.w, state: run.state === 'done' ? 'landed' : run.state === 'fail' ? 'crash' : 'dive', wall: { t: 0, m: 0 }, skimming: run.sliding ? 0.45 : hug ? Math.max(0.4, run.skim) : run.skim, skimSide: run.skimSide }, playing && !paused);
  $('time').textContent = run.time.toFixed(1); $('speed').textContent = Math.round(run.v); gain -= dt; $('speed').className = gain > 0 ? 'up' : ''; $('bar').style.transform = `scaleX(${Math.max(0, Math.min(1, (f - y) / (L.finish - L.low)))})`;
}
tint(red); $('tint').onclick = () => { red = !red; tint(red); keep(KEY + '.red', red); $('tint').blur(); show(); };
const muted = () => { $('mute').className = snd.muted ? 'off' : ''; $('mute').title = snd.muted ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-label', $('mute').title); }; muted(); $('mute').onclick = () => { snd.setMute(!snd.muted); volume(); keep(KEY + '.mute', snd.muted); muted(); $('mute').blur(); };
// ---- the options panel. Open, it pauses the game. "Start at" runs any part of either level at once, and R and "Again" stay with that part
const TIER = { high: 3, medium: 2, low: 0 };
function volume() { if (snd.ac) snd.ramp(snd.master.gain, snd.muted ? 0 : 0.8 * opts.volume, 0.03); }
const apply = k => { calm = opts.calm; document.body.classList.toggle('left', opts.left); if (k === 'quality') { tier = TIER[opts.quality] ?? 3; slowT = slowN = 0; size(); } volume(); }; apply('quality');
const choose = (level, part) => { if (level !== opts.level) { build(level); opts.level = level; } opts.part = part; keep(KEY + '.opts', opts); run = fresh(); mark(); view.reset(run); };
function pause(on) { if (on === paused || on && over > 0) return; paused = on; $('opts').hidden = !on; keys.clear(); hold.act = hold.slide = false; touch.id = null; if (on) show(); else if (playing && !calm) slow = 0.8; /* back in at half speed, to find your bearings */ snd.hush(on || !playing); $('gear').blur(); if (on) $('close').focus({ preventScroll: true }); else document.activeElement?.blur(); }
const PICK = { red: [['Grey', false], ['Red', true]], calm: [['Full', false], ['Calm', true]], flip: [['Normal', false], ['Swapped', true]], quality: [['Auto', 'auto'], ['High', 'high'], ['Medium', 'medium'], ['Low', 'low']], reach: [['Short', 40], ['Normal', 58], ['Long', 80]], left: [['Right', false], ['Left', true]] };
function buttons(at, list) { at.replaceChildren(...list.map(([name, on, click]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', on); b.onclick = click; return b; })); }
function levels(at, after) { buttons(at, Array.from({ length: LEVELS }, (_, i) => [`Level ${i + 1}`, opts.level === i + 1, () => { if (opts.level !== i + 1) choose(i + 1, 0); after(); }])); }
function choices() { levels($('levels'), () => { choices(); document.activeElement?.blur(); }); $('from').textContent = run.from && !playing ? `Starts at ${spot().name}. Change it in the options.` : ''; } // on the card: which level, and whether it starts somewhere else than at the start
let shown = opts.level; // the level whose parts the panel lists. Only tapping a part changes anything
function show() { if (!paused) return; if (show.opened !== true) { shown = opts.level; show.opened = true; } const list = shown === opts.level ? partsOf(L) : partsOf(makeLevel(shown));
  buttons($('o-levels'), Array.from({ length: LEVELS }, (_, i) => [`Level ${i + 1}`, shown === i + 1, () => { shown = i + 1; show(); }])); buttons($('o-parts'), list.map((q, i) => [i ? q.name : 'Roof 1 (whole level)', shown === opts.level && i === opts.part, () => { over = 0; choose(shown, i); close(); begin(); }]));
  for (const k in PICK) buttons($('o-' + k), PICK[k].map(([name, v]) => [name, (k === 'red' ? red : opts[k]) === v, () => { if (k === 'red') { if (red !== v) $('tint').click(); return; } opts[k] = v; keep(KEY + '.opts', opts); apply(k); show(); }])); $('o-volume').value = Math.round(opts.volume * 100); $('close').textContent = playing ? 'Continue' : 'Back'; }
const close = () => { show.opened = false; pause(false); if (!$('card').hidden) choices(); };
$('gear').onclick = () => paused ? close() : pause(true); $('close').onclick = close; $('again').onclick = () => { over = 0; close(); begin(); }; $('o-volume').oninput = e => { opts.volume = e.target.value / 100; if (snd.muted && opts.volume) $('mute').click(); keep(KEY + '.opts', opts); volume(); };
document.addEventListener('visibilitychange', () => { if (snd.ac) snd.hush(document.hidden || !playing || paused); });

const API = window.__plunge = { manual: false, blind: false, get run() { return run; }, get level() { return L; }, get playing() { return playing; }, get paused() { return paused; }, get parts() { return partsOf(L); }, opts, choose, begin, tick, read, view, cam, info: G.info, snd, hero };
requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0; last = now; if (API.manual) return; tick(Math.min(0.1, raw)); if (raw < 0.5) { slowT += raw; if (++slowN >= 45) { if (opts.quality === 'auto' && !paused && slowT / slowN > 0.024 && tier > 0) { tier--; size(); } slowT = slowN = 0; } } });
