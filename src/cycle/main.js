// Run, drop, run: drawing, controls, sliders, sound. Copied from the rooftop runner's page (src/runner/main.js) and extended with the drop. The rules are in run.js, the level in level.js, the camera in view.js.
import * as THREE from 'three';
import { HAZARD, NEAR, TUNE } from '../config.js';
import { moveOffset } from '../sim.js';
import { Fx } from '../fx.js';
import { Post } from '../post.js';
import { Sound } from '../audio.js';
import { U } from '../shaders.js';
import { makeLevel } from './level.js';
import { FUNNEL } from './shaft.js';
import { Cycle } from './run.js';
import { CycleView } from './view.js';
import { DT, SLIDERS, defaults, C } from './rules.js';
import { checkCycle, SPEEDS } from './check.js';

const $ = id => document.getElementById(id), KEY = 'lmd.cycle', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; /* private mode */ } };
// your runner values: whatever you moved in the rooftop runner in this browser counts here too. What you move here is kept apart and never changes the runner
const clean = s => Object.fromEntries(Object.entries(SLIDERS).filter(([k]) => Number.isFinite(s?.[k])).map(([k, q]) => [k, Math.max(q.min, Math.min(q.max, s[k]))]));
const runner = load('lmd.runner3', null) || (() => { const s = { ...load('lmd.runner2', {}) }, was = { run: 40, jump: 4, gravity: 25, wall: 0.8, air: 13 }; delete s.boost; for (const k in was) if (s[k] === was[k]) delete s[k]; return s; })(), yours = clean(runner), own = load(KEY, {}), base = { ...defaults(), ...yours };
const tune = { ...base, ...clean(own) }, mine = new Set(Object.keys(clean(own))); let locked = own.locked ?? runner.locked === true;

// ---- controls
const keys = new Set(), touch = { id: null, x0: 0, x: 0, y0: 0, y: 0 }, hold = { jump: false, dive: false };
const touching = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touching();
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  if (e.target.id === 'text') return; if (e.code === 'KeyT') return $('fold').click(); if (e.code === 'KeyF') return begin(true); if (!$('card').hidden) { if (e.target.closest?.('#panel') && e.code !== 'KeyR') return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') { if (e.target.id === 'fall' && e.code !== 'KeyR') return; e.preventDefault(); begin(e.code === 'KeyR' ? fromEdge : false); } return; }
  if (e.code === 'KeyR') return begin(); if (e.code === 'KeyM') return $('mute').click(); keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); hold.jump = hold.dive = false; touch.id = null; });
$('c').addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; touching(); if (touch.id === null) Object.assign(touch, { id: e.pointerId, x0: e.clientX, x: e.clientX, y0: e.clientY, y: e.clientY }); });
addEventListener('pointermove', e => { if (e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === touch.id) touch.id = null; });
for (const k of ['jump', 'dive']) { $(k).addEventListener('pointerdown', e => { e.preventDefault(); hold[k] = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(k).addEventListener(n, () => { hold[k] = false; }); }
const read = () => { // the same keys, or the same thumb, for running and falling. In the drop up and down steer too, exactly as in the freefall game (src/input.js)
  const h = (...c) => c.some(k => keys.has(k)), drop = run.state === 'drop'; let x = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA'), z = drop ? h('ArrowDown', 'KeyS') - h('ArrowUp', 'KeyW') : 0;
  if (touch.id !== null && drop) { const W = 58; let dx = touch.x - touch.x0, dy = touch.y - touch.y0; const m = Math.hypot(dx, dy); if (m > W) { touch.x0 += dx * (1 - W / m); touch.y0 += dy * (1 - W / m); dx *= W / m; dy *= W / m; } x = dx / W; z = dy / W; }
  else if (touch.id !== null) { const W = 50; let d = touch.x - touch.x0; if (Math.abs(d) > W) { touch.x0 += d - Math.sign(d) * W; d = Math.sign(d) * W; } x = d / W; touch.y0 = touch.y; } // on the roofs up and down mean nothing, so at the leap your thumb starts from the middle
  return { x, z, jump: h('Space') || !drop && h('ArrowUp', 'KeyW') || hold.jump, dive: h('ShiftLeft', 'ShiftRight') || !drop && h('ArrowDown', 'KeyS') || hold.dive };
};

// ---- drawing
const G = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); G.outputColorSpace = THREE.LinearSRGBColorSpace; G.info.autoReset = false; G.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, 0.3, 6000), post = new Post(G), V = new THREE.Vector3(), view = new CycleView();
const HAZE = new THREE.Color(0.40, 0.48, 0.57), SKY = new THREE.Color(0.10, 0.17, 0.30);
const plain = (color, o = {}) => new THREE.ShaderMaterial({
  uniforms: { col: { value: new THREE.Color(color) }, haze: { value: HAZE }, far: { value: o.far ?? 1100 }, grid: { value: o.grid ?? 0 }, cell: { value: o.cell ?? 10 }, fade: { value: 1 }, glow: { value: o.glow ?? 0 } }, defines: { ...(o.tint ? { TINT: 1 } : {}), ...(o.edges ? { EDGES: 1 } : {}) },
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
  fragmentShader: `uniform vec3 col, haze; uniform float far, grid, glow, cell, fade; varying vec3 w, n, at, size; varying float k;
    float line(float a) { float f = max(fwidth(a), 1e-4), q = abs(fract(a - .5) - .5) / f; return (1. - min(q / 1.5, 1.)) * min(1., .3 / f); }
    void main() { if (fade < .999 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5) > fade) discard; vec3 N = normalize(n), a = abs(N); float l = .42 + .5 * max(0., N.y) + .16 * N.x + .14 * max(0., N.z); vec3 c = col * k * mix(l, 1., glow);
      if (grid > 0.) { vec2 g = a.y > .7 ? w.xz : a.x > a.z ? w.zy : w.xy; c *= 1. - grid * max(line(g.x / cell), line(g.y / cell)); }
      #ifdef EDGES
      vec3 e = (1. - abs(at)) * size; float m = max(min(e.x, e.y), min(max(e.x, e.y), e.z)); c *= 1. - .6 * smoothstep(1., .5, m / max(.16, fwidth(m) * 1.5)); // dark edges, so two red things behind each other never look like one
      #endif
      gl_FragColor = vec4(mix(haze, c, exp(-pow(length(w - cameraPosition) / far, 1.3))), 1.); }` });
const ROOF = plain(0xb9bec4, { grid: 0.4, tint: true, far: 1500 }), CITY = plain(0x7f868f, { grid: 0.25 }), WALL = plain(0xe6eaee, { grid: 0.45, far: 1500 }), HOUSE = plain(0xa3aab2, { grid: 0.5, cell: 5, tint: true, far: 1300 }), PALE = plain(0xf4f7fa, { glow: 0.8, far: 1500 }), RED = plain(HAZARD, { far: 750, glow: 0.45, edges: true }), BOX = new THREE.BoxGeometry(2, 2, 2), TUBE = new THREE.CylinderGeometry(1, 1, 2, 18).rotateZ(Math.PI / 2);
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: HAZE }, b: { value: SKY } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying vec3 d; void main(){ float y=normalize(d).y; gl_FragColor=vec4(mix(a*(1.+.25*smoothstep(.12,.0,abs(y))),b,smoothstep(.02,.6,y)),1.); }' })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const fx = new Fx(scene); fx.guide.visible = fx.wing.visible = false;
const q0 = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), at = (x, y, z, a, b, c) => M.compose(V.set(x, y, z), q0, S.set(a, b, c));
const TUBEZ = new THREE.CylinderGeometry(1, 1, 2, 18).rotateX(Math.PI / 2), E = new THREE.Euler(), q1 = new THREE.Quaternion(), turned = (x, y, z, rx, ry, a, b, c) => M.compose(V.set(x, y, z), q1.setFromEuler(E.set(rx, ry, 0)), S.set(a, b, c));
let L, world, cars, carMesh, blades, bladeMesh;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function build() { // the level as grey blocks and red obstacles, with a grey city around it
  if (world) { scene.remove(world); world.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.geometry !== BOX && o.geometry !== TUBE && o.geometry !== TUBEZ) o.geometry.dispose(); }); }
  L = makeLevel(tune); world = new THREE.Group(); const many = (geo, mat, list, place) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; m.frustumCulled = false; list.forEach((c, i) => m.setMatrixAt(i, place(c))); world.add(m); return m; }, box = c => at(c.x, c.y, c.z, c.hx, c.hy, c.hz);
  let p = [], n = [], k = []; const quad = (a, b, c, d, N, t) => { for (const q of [a, b, c, a, c, d]) { p.push(...q); n.push(...N); k.push(t); } };
  const D = L.drop, F = D.face, street = L.street;
  { // the landing face: pale, wide, with lines across that crowd together where it curves
    const w = C.faceHalf, n = 48, pt = i => D.at(i <= 8 ? F.straight * i / 8 : F.straight + (F.length - F.straight) * (i - 8) / (n - 8));
    for (let i = 0; i < n; i++) { const a = pt(i), e = pt(i + 1), m = (a.down + e.down) / 2, N = [0, Math.cos(m), -Math.sin(m)], strip = (x0, x1, t, up) => { const o = N[1] * up, q = N[2] * up; quad([x0, a.y + o, -a.f + q], [x1, a.y + o, -a.f + q], [x1, e.y + o, -e.f + q], [x0, e.y + o, -e.f + q], N, t); };
      strip(-w, w, 1.45 + 1.5 * Math.sin(m) ** 2, 0); for (const s of [-1, 1]) { strip(Math.min(s * w, s * (w - 1.2)), Math.max(s * w, s * (w - 1.2)), 2.2, 0.05); const x = s * w, lo = [[x, street, -a.f], [x, street, -e.f]], hi = [[x, e.y, -e.f], [x, a.y, -a.f]]; if (s < 0) quad(lo[1], lo[0], hi[1], hi[0], [-1, 0, 0], 0.75); else quad(lo[0], lo[1], hi[0], hi[1], [1, 0, 0], 0.75); } }
  }
  L.roofs.forEach((r, i) => {
    const w = r.hw, b = L.street, a = -r.f0, e = -r.f1, before = L.roofs[i - 1]?.f1 === r.f0 || r.f0 === D.end, leap = r.f1 === L.edge, after = L.roofs[i + 1]?.f0 === r.f1, N = [0, Math.sqrt(1 - r.sin * r.sin), -r.sin], h = f => r.y0 + (r.y1 - r.y0) * f / (r.f1 - r.f0), top = (x0, x1, f0, f1, t, up = 0) => quad([x0, h(f0) + up, a - f0], [x1, h(f0) + up, a - f0], [x1, h(f1) + up, a - f1], [x0, h(f1) + up, a - f1], N, t), len = r.f1 - r.f0;
    top(-w, w, 0, len, r.sin ? 0.86 : 1); if (!after) top(-w, w, len - (leap ? 5 : 2.5), len, leap ? 2.4 : 1.7, 0.04); if (!before) top(-w, w, 0, 1, 1.5, 0.04); for (const s of [-1, 1]) top(Math.min(s * w, s * (w - 0.4)), Math.max(s * w, s * (w - 0.4)), 0, len, 1.5, 0.03); // pale lines along the edges, a wide one where you jump
    quad([-w, b, a], [w, b, a], [w, r.y0, a], [-w, r.y0, a], [0, 0, 1], 0.75); quad([w, b, e], [-w, b, e], [-w, r.y1, e], [w, r.y1, e], [0, 0, -1], 0.75); quad([-w, b, e], [-w, b, a], [-w, r.y0, a], [-w, r.y1, e], [-1, 0, 0], 0.75); quad([w, b, a], [w, b, e], [w, r.y1, e], [w, r.y0, a], [1, 0, 0], 0.75);
  });
  const flush = mat => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(k, 1)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; world.add(m); p = []; n = []; k = []; }; flush(ROOF);
  { // the shaft: the freefall game's four walls of buildings, a mouth that leads in, and at the end walls that lean towards the landing curve
    const P = (x, d, z) => [x, D.Y(d), z - D.f0], tone = rng(5), face = (a, b, c, e, N, t) => { const u = [0, 1, 2].map(i => b[i] - a[i]), w = [0, 1, 2].map(i => c[i] - a[i]), o = (u[1] * w[2] - u[2] * w[1]) * N[0] + (u[2] * w[0] - u[0] * w[2]) * N[1] + (u[0] * w[1] - u[1] * w[0]) * N[2]; if (o >= 0) quad(a, b, c, e, N, t); else quad(e, c, b, a, N, t); };
    for (const c of D.greys) { const t = 0.62 + tone() * 0.4, d0 = -c.y - c.hy, d1 = -c.y + c.hy; for (const q of [-1, 1]) { const x = c.x + q * c.hx, z = c.z + q * c.hz; face(P(x, d1, c.z - c.hz), P(x, d1, c.z + c.hz), P(x, d0, c.z + c.hz), P(x, d0, c.z - c.hz), [q, 0, 0], t); face(P(c.x - c.hx, d1, z), P(c.x + c.hx, d1, z), P(c.x + c.hx, d0, z), P(c.x - c.hx, d0, z), [0, 0, q], t * 0.92); } face(P(c.x - c.hx, d0, c.z - c.hz), P(c.x + c.hx, d0, c.z - c.hz), P(c.x + c.hx, d0, c.z + c.hz), P(c.x - c.hx, d0, c.z + c.hz), [0, 1, 0], t); }
    const lean = (d0, d1, t, back) => { const [x0, n0, b0] = D.walls(d0), [x1, n1, b1] = D.walls(d1), y = d1 - d0, up = gone => gone / Math.hypot(gone, y), side = gone => y / Math.hypot(gone, y);
      for (const s of [-1, 1]) face(P(s * x1, d1, n1), P(s * x1, d1, b1), P(s * x0, d0, b0), P(s * x0, d0, n0), [-s * side(x0 - x1), up(x0 - x1), 0], t); face(P(-x1, d1, n1), P(x1, d1, n1), P(x0, d0, n0), P(-x0, d0, n0), [0, up(n1 - n0), side(n1 - n0)], t * 1.05); if (back && b0 > b1 + 0.1) face(P(-x1, d1, b1), P(x1, d1, b1), P(x0, d0, b0), P(-x0, d0, b0), [0, up(b0 - b1), -side(b0 - b1)], t); };
    { const [xa, , b] = D.walls(70), z = C.hall + 0.25; if (b < C.hall + 0.1) face(P(-xa, 172, z), P(xa, 172, z), P(xa, 70, z), P(-xa, 70, z), [0, 0, -1], 0.75); face(P(-C.hall, C.contact, z), P(C.hall, C.contact, z), P(C.hall, FUNNEL, z), P(-C.hall, FUNNEL, z), [0, 0, -1], 0.75); } // the side you came from, behind the tower you leapt from and behind the landing face
    lean(70, 170, 0.95, true); for (let i = 0; i < 4; i++) { const a = D.funnel[0], e = C.contact; lean(a + (e - a) * i / 4, a + (e - a) * (i + 1) / 4, 0.85, false); } lean(C.contact, D.funnel[1], 0.85, false);
    { const [, z0, b0] = D.walls(70), d = 70; for (const s of [-1, 1]) face(P(s * 56, d, z0 - 14), P(s * 74, d, z0 - 14), P(s * 74, d, b0), P(s * 56, d, b0), [0, 1, 0], 0.8); face(P(-56, d, z0 - 14), P(56, d, z0 - 14), P(56, d, z0), P(-56, d, z0), [0, 1, 0], 0.8); // the roofs round the mouth, and the outside of the shaft
      const [xe, ne] = D.walls(D.funnel[1]), e = D.funnel[1]; face(P(-74, e, z0 - 14), P(74, e, z0 - 14), P(74, d, z0 - 14), P(-74, d, z0 - 14), [0, 0, -1], 0.6); for (const s of [-1, 1]) { face(P(s * 74, e, z0 - 14), P(s * 74, e, b0), P(s * 74, d, b0), P(s * 74, d, z0 - 14), [s, 0, 0], 0.6); face(P(s * xe, e, z0 - 14), P(s * 74, e, z0 - 14), P(s * 74, e, C.hall), P(s * xe, e, C.hall), [0, -1, 0], 0.5); } face(P(-xe, e, z0 - 14), P(xe, e, z0 - 14), P(xe, e, ne), P(-xe, e, ne), [0, -1, 0], 0.5); }
    flush(HOUSE);
  }
  many(BOX, WALL, L.walls, w => at(w.face + w.side * 9, (w.y0 - 60 + w.y1) / 2, -(w.f0 + w.f1) / 2, 9, (w.y1 - w.y0 + 60) / 2, (w.f1 - w.f0) / 2));
  const here = c => ({ ...c, y: c.y + D.y0, z: c.z - D.f0 }), reds = [...L.reds, ...D.reds.map(here)], fan = reds.filter(c => c.k === 2); // the shaft has its own coordinates
  many(BOX, RED, [...reds.filter(c => !c.k && !c.mv), ...D.inner.map(here).map(c => ({ ...c, y: c.y + c.hy - 0.2, hx: c.hx + 0.1, hz: c.hz + 0.1, hy: 0.3 }))], box); many(TUBE, RED, reds.filter(c => c.k === 1 && c.ax), c => at(c.x, c.y, c.z, c.hl, c.r, c.r)); many(TUBEZ, RED, [...reds.filter(c => c.k === 1 && !c.ax), ...fan.map(c => ({ ...c, r: c.hub, up: 1 }))], c => c.up ? turned(c.x, c.y, c.z, Math.PI / 2, 0, c.r, c.r, 0.7) : at(c.x, c.y, c.z, c.r, c.r, c.hl)); cars = reds.filter(c => c.mv); carMesh = many(BOX, RED, cars, box);
  blades = fan.flatMap(c => Array.from({ length: c.n }, (_, i) => ({ c, i }))); bladeMesh = many(BOX, RED, blades, ({ c }) => at(c.x, c.y, c.z, c.r / 2, 0.7, c.bw));
  many(BOX, PALE, D.v.solid.filter(q => q.col === 0xffd23c), q => turned(q.x, q.y + D.y0, q.z - D.f0, 0, q.yaw, q.hx, q.hy, q.hz)); // the game's marks round narrow gaps, pale instead of gold
  const r = rng(7), blocks = [], end = D.end + 40, path = f => { for (const q of L.roofs) if (f < q.f1) return q.y0; return L.bottom; }; // before the edge the city is as high as the first run; past it everything stays far below, so the sky ahead is open
  const free = (x, f, hx, hz) => Math.abs(x) - hx > 80 || f + hz < L.edge - 4 && Math.abs(x) - hx > 20 || f - hz > end && Math.abs(x) - hx > C.faceHalf + 6;
  for (let f = -500; f < L.length + 2600; f += 62) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const hx = 13 + r() * 16, hz = 14 + r() * 15, x = s * (62 + j * 82 + r() * 40), high = f < L.edge - 40, top = (high ? path(f) : L.bottom) + (j ? (r() - 0.62) * (70 + j * 35) : -20 - r() * 130); if (r() < (j ? 0.25 : 0.4) || !free(x, f, hx, hz)) continue; blocks.push([x, f, hx, hz, top]); }
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const hx = 14 + r() * 16, hz = 14 + r() * 16, x = s * (125 + r() * 260), f = L.edge - 40 + r() * 420; blocks.push([x, f, hx, hz, L.top - 90 - r() * r() * 800]); } // towers of every height beside the drop
  for (let f = -500; f < L.length + 2600; f += 48) for (let x = -375; x <= 400; x += 50) { const h = [x + (r() - 0.5) * 12, f, 12 + r() * 8, 12 + r() * 8, L.street + 6 + r() * r() * 60]; blocks.push(h); } // low houses along the street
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
const snd = new Sound(); snd.muted = load(KEY + '.mute', false); let run = new Cycle(L, tune), playing = false, over = 0, acc = 0, last = 0, shake = 0, kick = 0, flash = 0, flashC = [1, 1, 1], slow = 0, edge = [0, 0, 0], sayT = 0, stride = 0, tilt = 0, lean = 0, squash = 0, dive = 0; const old = { x: 0, y: 0, f: 0 }, mark = () => { old.x = run.x; old.y = run.y; old.f = run.f; }; mark(); view.reset(run);
const card = (title, text, button) => { $('card').hidden = false; $('card').querySelector('h1').textContent = title; $('card').querySelector('p').textContent = text; $('go').textContent = button; };
const say = (html, cls, t) => { $('combo').innerHTML = html; $('combo').className = cls; sayT = t; };
let fromEdge = false;
function begin(edgeToo = fromEdge) { if (over > 0) return; fromEdge = edgeToo === true; run = new Cycle(L, tune); if (fromEdge) { run.cp = L.leapCp; run.place(L.cps[L.leapCp]); } mark(); view.reset(run); acc = shake = kick = flash = slow = sayT = 0; playing = true; $('card').hidden = true; $('go').blur(); $('fall').blur(); $('fold').blur(); snd.wake(); snd.start(1); }
$('go').onclick = () => begin(false); $('fall').onclick = () => begin(true); // starts just before the edge, for testing the drop
const using = Object.keys(yours).length ? '\n\nYour rooftop runner values are in use.' : '';
card('2. Run, drop, run', 'Run off the last roof, fall down the shaft, land on the big curve and run on to the green gate.\n\nOn the roofs. Arrows or WASD: steer, up jumps, down slides. Space jumps, Shift slides.\nIn the drop. The same keys steer all four ways. Space next to a grey wall kicks off it; held in open air it opens the wings: slower, sharper turns.\n\nR: again. F: start at the drop. T: sliders. M: sound.' + using, 'Run');
if (document.body.classList.contains('touch')) $('card').querySelector('p').textContent = 'Run off the last roof, fall down the shaft, land on the big curve and run on to the green gate.\n\nDrag anywhere to steer: left and right on the roofs, all four ways in the drop.\nJUMP jumps. In the drop the same button kicks off a grey wall you are next to; held in open air it opens the wings: slower, sharper turns.\nDIVE slides under red bars.' + using;

function events() {
  const n = calm ? 0.35 : 1, S0 = { mult: run.sim ? run.sim.mult : 1 + 4 * Math.max(0, (run.v - 40) / 50) }, t = snd.ac ? snd.ac.currentTime : 0, noise = (...a) => { if (snd.ac) snd.hiss(t, ...a); };
  const list = run.events; run.events = []; for (const e of list) { // taken off first, so one bad event can never come back every frame
    if (e.type === 'near') { // the same words, sound, shake, zoom, light at the edge and short slow motion as in the freefall game
      snd.event(e, S0); say(`${NEAR[e.tier][3]}${e.chain > 1 ? `<i>${e.chain} in a row</i>` : ''}${e.dv >= 0.5 ? `<b>+${+e.dv.toFixed(1)} m/s</b>` : ''}`, 't' + e.tier, 1.1); shake = Math.max(shake, 0.14 + 0.14 * e.tier); kick = Math.max(kick, 2 + 3 * e.tier); edge = [e.side, -e.sideZ || 0, 0.5 + 0.35 * e.tier]; if (e.tier === 2) { slow = 0.16; if (document.body.classList.contains('touch')) try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(18); } catch (x) { /* no buzz here */ } }
    }
    if (e.type === 'scrape') { snd.event(e, S0); shake = Math.max(shake, 0.45); if (e.z !== undefined) fx.burst(run.t, e.x, e.y + L.drop.y0, e.z - L.drop.f0, run.vy, 14, 0xfff3c0, 0.09, 8, 0.4); }
    if (e.type === 'thread') { snd.event(e, S0); flash = 0.16 * n; flashC = [1, 0.9, 0.5]; shake = Math.max(shake, 0.3); say('Threaded<b>+' + (0.16 * TUNE.dive * TUNE.boost).toFixed(1) + ' m/s</b>', 't1', 1.1); } if (e.type === 'beacon') { snd.event(e, S0); } if (e.type === 'open' || e.type === 'close') snd.event(e, S0); // all as in the freefall game
    if (e.type === 'leap') noise(0.7, 0.45, 'bandpass', 300, 1500, 0.8, 0, 0.3); if (e.type === 'surge') { snd.event(e, S0); flash = 0.14 * n; flashC = [0.4, 1, 0.8]; shake = Math.max(shake, 0.35); } if (e.type === 'skimmed') { snd.event({ ...e, type: 'wall' }, S0); kick = Math.max(kick, 2 + 2 * e.step); }
    if (e.type === 'touch') { noise(0.12, 0.45, 'lowpass', 900, 300, 0.8, e.side); shake = Math.max(shake, 0.15); edge = [e.side, -e.sideZ, 0.8]; }
    if (e.type === 'kick' && e.drop) { snd.event({ type: 'surge' }, S0); kick = Math.max(kick, 9); shake = Math.max(shake, 0.4); edge = [e.side, -e.sideZ, 1]; if (e.dv) say(`Kick<b>+${+e.dv.toFixed(1)} m/s</b>`, 't1', 1.1); }
    if (e.type === 'face') { squash = 0.6; noise(0.3, 0.7, 'lowpass', 700, 140, 0.8); shake = Math.max(shake, 0.45); } if (e.type === 'landed') { snd.event({ type: 'surge' }, S0); say(`Landed at ${Math.round(e.v)} m/s`, 't1', 1.3); }
    if (e.type === 'fail') { snd.event({ type: 'crash' }, S0); shake = 0.9; flash = 0.55 * n; flashC = [1, 1, 1]; say(e.why[0].toUpperCase() + e.why.slice(1), 'lost', 0.9); }
    if (e.type === 'restart') { mark(); view.reset(run); shake = 0; flash = 0.35 * n; flashC = [0.4, 1, 0.8]; }
    if (e.type === 'jump' || e.type === 'kick') noise(0.16, 0.3, 'bandpass', 500, 1500, 0.9); if (e.type === 'wall') { noise(0.12, 0.4, 'lowpass', 900, 300, 0.8, e.side); shake = Math.max(shake, 0.15); }
    if (e.type === 'land') { squash = Math.min(1, 0.35 + e.fell * 0.02); noise(0.14, Math.min(0.9, 0.3 + e.fell * 0.01), 'lowpass', 700, 140, 0.8); shake = Math.max(shake, Math.min(0.9, e.fell * 0.012)); if (e.kind === 'boost') { snd.event({ type: 'surge' }, S0); kick = Math.max(kick, 8); flash = 0.1 * n; flashC = [0.4, 1, 0.8]; if (tune.boost) say(`Slope landing<b>+${+tune.boost.toFixed(1)} m/s</b>`, 't1', 1.1); } if (e.kind === 'heavy') say('Hard landing', 'lost', 0.9); }
    if (e.type === 'done') { snd.event({ type: 'land' }, S0); playing = false; over = 0.7; snd.hush(true); const std = Object.entries(base).every(([k, v]) => tune[k] === v), best = load(KEY + '.best', 0), won = std && !fromEdge && (!best || e.time < best); if (won) keep(KEY + '.best', +e.time.toFixed(2)); setTimeout(() => card(`${e.time.toFixed(1)} seconds${fromEdge ? ' from the drop' : ''}`, `${run.fails ? `${run.fails} restart${run.fails > 1 ? 's' : ''}` : 'No restarts'}, ${run.nears} close calls, top speed ${Math.round(run.best)} m/s.${won ? '\nYour best time.' : best ? `\nBest with your runner values: ${best.toFixed(1)} s.` : ''}`, fromEdge ? 'From the start' : 'Again'), API.manual ? 0 : 700); }
  }
}
function tick(dt, input) {
  if (over > 0) over -= dt;
  if (playing || run.state === 'done') { if (slow > 0) slow -= dt; acc += slow > 0 && !calm && !API.manual ? dt * 0.5 : dt; const inp = input || read(); while (acc >= DT) { mark(); run.step(inp); acc -= DT; if (run.events.some(e => e.type === 'restart')) { mark(); break; } } events(); }
  draw(dt);
}
const done01 = (f, y) => { const D = L.drop, all = L.finish - D.end + L.edge + D.height; return (f < L.edge ? f : f < D.end && run.state !== 'run' ? L.edge + Math.max(0, L.top - y) : L.edge + D.height + f - D.end) / all; }; // the drop counts by its height
function draw(dt) {
  const k = playing ? Math.min(1, acc / DT) : 1, x = old.x + (run.x - old.x) * k, y = old.y + (run.y - old.y) * k, f = old.f + (run.f - old.f) * k, t = run.t, air = run.state === 'air' || run.state === 'drop', drop = run.state === 'drop', slide = run.state === 'slide', ease = r => 1 - Math.exp(-dt * r), eyes = drop && run.tip >= 1, sp = drop ? Math.max(0, (run.v - 40) / 44) : Math.max(0, ((slide ? run.v : Math.hypot(run.v, run.vy)) - 40) / 50);
  shake = Math.max(0, shake - dt * 2.6); kick = Math.max(0, kick - dt * 22); flash = Math.max(0, flash - dt * 1.9); squash = Math.max(0, squash - dt * 4); edge[2] = Math.max(0, edge[2] - dt * 2.4);
  if (run.state !== 'fail') view.update(dt, run, x, y, f, cam.aspect, calm, kick); else view.fov += dt * 10;
  dive += ((drop ? run.tip : 0) - dive) * ease(8); const am = calm ? 0 : shake * 0.55 * (drop ? TUNE.shake : 1) + (drop ? 0.05 * sp * sp : 0) + (drop ? 0.05 : 0.04) * run.skim, n = w => Math.sin(t * w) * Math.sin(t * w * 0.37 + 1.3);
  cam.position.set(view.px + n(61) * am * 0.4, view.py + n(73) * am * 0.4, -view.pf); cam.up.set(view.U[0], view.U[1], -view.U[2]); cam.lookAt(V.set(cam.position.x + view.dx, cam.position.y + view.dy, cam.position.z - view.df)); if (am) cam.rotateZ(n(47) * am * 0.02); cam.fov = view.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  skin.uniforms.fade.value = blue.uniforms.fade.value = Math.max(0, Math.min(1, (view.gone - 1.6) / 3)); hero.visible = !eyes && view.gone > 1.7; // in the drop you look out of your own eyes, as in the freefall game
  // the runner
  stride += (run.state === 'run' || run.state === 'wall') && playing ? dt * (9 + run.v * 0.14) : 0; const sw = air ? 0.5 : Math.sin(stride) * 0.95, low = run.sliding; tilt += ((slide ? 0.75 - run.down : low ? 1.25 : drop ? -0.35 - 1.2 * run.tip : air ? (run.vy > 0 ? -0.1 : -0.35) : -0.28) - tilt) * ease(low ? 22 : 12); lean += ((run.state === 'wall' ? run.wall.side * 0.45 : -run.vx * 0.016) - lean) * ease(12);
  hero.position.set(x, y + (low && !slide ? 0.22 : air ? 0 : Math.abs(Math.sin(stride)) * 0.08), -f); hero.rotation.set(tilt, 0, lean); hero.scale.set(1 + squash * 0.2, 1 - squash * 0.3, 1 + squash * 0.2); { const k = slide ? 1 : dive; hero.position.y += k * C.mid * (1 - Math.cos(tilt)); hero.position.z -= k * C.mid * Math.sin(tilt); } /* falling and sliding you turn round your middle, not your feet */ legs[0].rotation.x = low ? 0.1 : drop ? 0.25 : sw; legs[1].rotation.x = low ? -0.25 : drop ? 0.1 : -sw; arms[0].rotation.x = -sw; arms[1].rotation.x = sw; arms[0].rotation.z = drop ? -1.1 : -0.15; arms[1].rotation.z = drop ? 1.1 : 0.15;
  { const g = run.ground(f, x), r = run.roofAt(f); shadow.visible = g !== null && y - g < 130; if (shadow.visible) { const h = Math.max(0, y - g); shadow.position.set(x, g + 0.05, -f); shadow.rotation.x = -Math.asin(r.sin); shadow.scale.setScalar(1 + h * 0.05); shadow.material.opacity = 0.55 / (1 + h * 0.05); } }
  blades.forEach(({ c, i }, j) => { const a = c.sp * t + c.ph + i * Math.PI * 2 / c.n; bladeMesh.setMatrixAt(j, turned(c.x + Math.cos(a) * c.r / 2, c.y, c.z + Math.sin(a) * c.r / 2, 0, -a, c.r / 2, 0.7, c.bw)); }); bladeMesh.instanceMatrix.needsUpdate = true;
  cars.forEach((c, i) => carMesh.setMatrixAt(i, at(c.x + moveOffset(c, t) * c.mx, c.y, c.z + moveOffset(c, t) * c.mz, c.hx, c.hy, c.hz))); carMesh.instanceMatrix.needsUpdate = true;
  const sim = drop ? run.sim : null, s = sim ? sim.s : Math.min(1, sp * sp), Q = fx.streak.material.uniforms, up = drop ? 1 : slide ? Math.sin(run.down) : 0; U.uT.value = t; Q.uBox.value.set(44, up > 0.7 ? 90 : 44, up > 0.7 ? 44 : 90);
  { const e = cam.matrixWorld.elements; U.uCamR.value.set(e[0], e[1], e[2]); U.uCamU.value.set(e[4], e[5], e[6]); U.uCamF.value.set(-e[8], -e[9], -e[10]); U.uStream.value = sim ? s : 0; }
  if (eyes) Q.uVel.value.set(sim.vx, sim.vy, sim.vz); else Q.uVel.value.set(run.vx, run.vy, -(drop ? run.v * Math.cos(view.steep * Math.PI / 180) : slide ? run.v * Math.cos(run.down) : run.v)); if (up > 0.7) Q.uCenter.value.set(x, y - 24, -f); else Q.uCenter.value.set(view.px, view.py, -view.pf - 26); // falling: the freefall game's streaks
  Q.uLen.value = 0.4 + (drop || slide ? run.v : Math.hypot(run.v, run.vy)) * 0.028; Q.uAlpha.value = run.state === 'fail' || !playing ? 0 : (sim ? 0.1 + 0.32 * sp + 0.5 * s + 0.25 * run.skim : 0.05 + 0.3 * sp) * (calm ? 0.5 : 1); Q.uTint.value.setRGB(1 - 0.55 * s, 1, 1 - 0.18 * s);
  { // the freefall game's target ring and wings, by its own code. The ring counts in the shaft's coordinates
    const g = eyes ? fx.aim(sim, dt, cam.aspect, cam) : null, q = post.final.uniforms, w = eyes ? sim.w : 0, W = fx.wing.material.uniforms; if (!g) { fx.guide.visible = false; fx.gi = null; q.ring.value.z = 0; U.uLens.value.z = 0; }
    else { const Y = L.drop.y0 - g[0], Z = g[2] - L.drop.f0; fx.guide.material.uniforms.uAt.value.set(g[1], Y, Z); U.uAim.value.set(g[1], Y, Z); const v = V.set(g[1], Y, Z).applyMatrix4(cam.matrixWorldInverse), deep = Math.max(0.1, -v.z); v.applyMatrix4(cam.projectionMatrix); q.ring.value.set(v.x / 2 + 0.5, v.y / 2 + 0.5, Math.max(g[3] * cam.projectionMatrix.elements[5] / deep, cam.aspect < 1 ? 0.055 : 0.088) * 0.62 * fx.size); }
    fx.wing.visible = w > 0.01; W.uOpen.value = w * w * (3 - 2 * w); W.uSway.value = view.fall ? view.fall.roll : 0; const flare = w > 0.5 ? Math.min(1, Math.max(0, run.v - TUNE.wing - 2) / 26) : 0; W.uFlare.value += (flare - W.uFlare.value) * ease(9); if (w > 0.5 && W.uFlare.value > 0.3) shake = Math.max(shake, 0.22 * W.uFlare.value);
    const near = eyes && run.touched; $('jump').textContent = !drop ? 'JUMP' : near ? 'KICK' : 'WINGS'; $('dive').style.opacity = drop ? 0.25 : 1;
  }
  const P = post.final.uniforms; P.T.value = t % 10; P.asp.value = cam.aspect; P.ex.value = 1; P.speed.value = calm || tier < 2 ? 0 : sim ? sp * (0.35 + 0.65 * s) : sp * 0.55; P.stream.value = sim ? s : s * 0.7; P.bloom.value = 0.35; P.ca.value = calm ? 0 : sim ? 0.003 + 0.004 * s + 0.02 * shake : 0.002 + 0.02 * shake; P.flash.value.set(...flashC, flash); if (run.state === 'wall' && edge[2] < 0.3) edge = [run.wall.side, 0, 0.3]; if (eyes) { const k = sim.wall.t > 0.15 && sim.skimming > 0.1 ? sim.skimming * (0.2 + 0.12 * sim.wallStep) : 0; if (k > edge[2]) edge = [sim.skimSide, -sim.skimZ, k]; } P.side.value.set(edge[0], edge[1], edge[2] * (calm ? 0.5 : 1));
  if (!API.blind) { G.info.reset(); post.render(scene, cam); }
  if (sim) snd.update(sim, playing); else snd.update({ vy: run.state === 'fail' ? 0 : slide ? run.v : Math.hypot(run.v * 0.75, run.vy), s: s, w: 0, state: run.state === 'done' ? 'landed' : run.state === 'fail' ? 'crash' : 'dive', wall: { t: 0, m: 0 }, skimming: run.sliding ? 0.45 : run.skim, skimSide: run.skimSide }, playing);
  $('time').textContent = run.time.toFixed(1); $('speed').firstChild.textContent = Math.round(run.v); sayT -= dt; $('combo').style.opacity = Math.max(0, Math.min(1, sayT / 0.3)); $('bar').style.transform = `scaleX(${Math.max(0, Math.min(1, done01(f, y)))})`;
}

// ---- sliders, hidden until asked for. Letting go of one re-spaces every gap and landing for the new numbers and puts you back at the last checkpoint
const rows = {}, SIZE = ['run', 'jump', 'gravity'], checked = { text: '', cls: '', job: null, timer: 0 };
const save = () => { const o = { locked }; for (const k in tune) if (mine.has(k)) o[k] = tune[k]; return keep(KEY, o); }; // what you moved here; the rest follows your rooftop runner
const apply = () => { save(); build(); run.level = L; run.cp = Math.min(run.cp, L.cps.length - 1); run.done = new Uint8Array(L.reds.length); run.place(L.cps[run.cp]); run.held = true; mark(); view.reset(run); check(); };
const tell = (text, cls = '') => { checked.text = text; checked.cls = cls; $('check').textContent = text; $('check').className = cls; $('check').hidden = !text; };
function check() { // play the whole cycle at the slowest and the fastest speed with your values, a little at a time so the game keeps running
  clearTimeout(checked.timer); tell('Checking the whole cycle…'); const job = checkCycle({ ...tune }); let ended = performance.now();
  const some = () => { const now = performance.now(), until = now + (playing ? Math.max(5, Math.min(40, (now - ended) * 0.3)) : 40); /* playing: a small share of each frame, on slow devices too */ let r; do r = job.next(); while (!r.done && performance.now() < until); ended = performance.now(); if (!r.done) { checked.timer = setTimeout(some, playing ? 12 : 0); return; } const c = r.value, t = c.tightest; checked.result = c;
    if (c.ok) return tell(`Checked. The whole cycle can be finished at the slowest speed (${c.slow.time.toFixed(1)} s, drop ${c.slow.drop.toFixed(1)} s) and the fastest (${c.fast.time.toFixed(1)} s, drop ${c.fast.drop.toFixed(1)} s). The drop is ${Math.round(L.drop.height)} m high. Tightest: ${t.j.name}, ${t.width.toFixed(2)} s to press.`, 'good');
    const bad = []; for (const who of ['slow', 'fast']) { const q = c[who]; if (!q.done) bad.push(`it cannot be finished at the ${SPEEDS[who]} speed: ${q.fails[0] ? `${q.fails[0].why}, ${q.fails[0].at}` : 'it takes too long'}`); else if (q.fails.length) bad.push(`at the ${SPEEDS[who]} speed it took a restart: ${q.fails[0].why}, ${q.fails[0].at}`); } for (const p of c.tight) bad.push(`${p.j.name} is too tight at the ${SPEEDS[p.who]} speed (${p.width.toFixed(2)} s to press)`);
    tell(`Problem: ${bad.slice(0, 3).join('; ')}.`, 'bad'); }; some();
}
const lockUi = () => { $('lock').textContent = locked ? 'Unlock' : 'Lock these three'; $('panel').classList.toggle('locked', locked); for (const k of SIZE) $('s-' + k).disabled = locked; $('reset').textContent = locked ? 'Reset the others' : 'Reset to runner values'; };
for (const [k, s] of Object.entries(SLIDERS)) {
  const l = document.createElement('label'); l.innerHTML = `<span>${s.label}<output></output></span><input type="range" id="s-${k}" min="${s.min}" max="${s.max}" step="${s.step}"><small>${s.note}</small>`; $(k === 'tip' ? 'leap' : SIZE.includes(k) ? 'size' : 'rest').append(l); const i = l.querySelector('input'), show = () => { i.value = tune[k]; l.querySelector('output').textContent = `${+tune[k].toFixed(2)} ${s.unit}`; }; rows[k] = show; show();
  i.addEventListener('input', () => { tune[k] = +i.value; mine.add(k); show(); save(); }); i.addEventListener('change', () => { apply(); i.blur(); });
}
$('lock').onclick = () => { locked = !locked; lockUi(); save(); $('lock').blur(); }; // the level was resized when you let go of the slider, so this does not interrupt the run
$('reset').onclick = () => { const std = base; for (const k in tune) if (!locked || !SIZE.includes(k)) { tune[k] = std[k]; mine.delete(k); rows[k](); } apply(); $('reset').blur(); };
const asText = () => ['Run, drop, run settings', ...Object.entries(SLIDERS).map(([k, s]) => `${s.label}: ${+tune[k].toFixed(2)} ${s.unit}${locked && SIZE.includes(k) ? ' (locked)' : ''}${tune[k] === s.def ? '' : ` (standard ${s.def})`}`), ...(checked.text ? [checked.text] : [])].join('\n');
$('copy').onclick = async () => { // the newer way first, then the old one; if a browser allows neither, show the text to copy by hand
  const text = asText(), box = $('text'); let done = false; try { await navigator.clipboard.writeText(text); done = true; } catch (e) { /* not allowed here */ }
  box.value = text; if (!done) { box.hidden = false; box.focus(); box.select(); try { done = document.execCommand('copy'); } catch (e) { /* not allowed either */ } }
  box.hidden = done; $('copy').textContent = done ? 'Copied' : 'Copy the text below'; if (done) $('copy').blur(); clearTimeout($('copy').t); $('copy').t = setTimeout(() => { $('copy').textContent = 'Copy settings'; }, 1800);
};
lockUi(); $('nosave').hidden = save(); check();
$('fold').onclick = () => { $('panel').classList.toggle('shut'); $('fold').textContent = $('panel').classList.contains('shut') ? 'Sliders' : 'Hide'; $('fold').blur(); };
const muted = () => { $('mute').textContent = snd.muted ? 'Sound off' : 'Sound on'; }; muted(); $('mute').onclick = () => { snd.setMute(!snd.muted); keep(KEY + '.mute', snd.muted); muted(); $('mute').blur(); };
document.addEventListener('visibilitychange', () => { if (snd.ac) snd.hush(document.hidden || !playing); });

const API = window.__cycle = { manual: false, blind: false, get run() { return run; }, get level() { return L; }, get playing() { return playing; }, get locked() { return locked; }, get checked() { return checked; }, asText, tune, begin, get fromEdge() { return fromEdge; }, tick, read, view, cam, info: G.info, snd };
requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0; last = now; if (API.manual) return; tick(Math.min(0.1, raw)); if (raw < 0.5) { slowT += raw; if (++slowN >= 45) { if (slowT / slowN > 0.024 && tier > 0) { tier--; size(); } slowT = slowN = 0; } } });
