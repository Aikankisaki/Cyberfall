// One long leap: drawing, controls, sliders, sound. Started from the merged prototype's page (src/cycle/main.js). The rules are in run.js, the level in level.js, the camera in view.js.
import * as THREE from 'three';
import { HAZARD, NEAR } from '../config.js';
import { moveOffset } from '../sim.js';
import { Fx } from '../fx.js';
import { Post } from '../post.js';
import { Sound } from '../audio.js';
import { U } from '../shaders.js';
import { makeLevel } from './level.js';
import { Leap, topAt } from './run.js';
import { LeapView } from './view.js';
import { DT, SLIDERS, NEW, LOOKS, defaults, C, PAY, RAD, TOP } from './rules.js';
import { checkLeap, SPEEDS, SAY } from './check.js';

const $ = id => document.getElementById(id), KEY = 'lmd.leap', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; /* private mode */ } };
// whatever you moved in the rooftop runner in this browser counts here too. What you move here is kept apart and never changes the runner
const clean = s => Object.fromEntries(Object.entries(SLIDERS).filter(([k]) => Number.isFinite(s?.[k])).map(([k, q]) => [k, Math.max(q.min, Math.min(q.max, s[k]))]));
const runner = load('lmd.runner3', null) || {}, yours = clean(runner), own = load(KEY, {}), base = { ...defaults(), ...yours };
const tune = { ...base, ...clean(own) }, mine = new Set(Object.keys(clean(own))); let locked = own.locked ?? runner.locked === true;

// ---- controls
const keys = new Set(), touch = { id: null, x0: 0, x: 0, y0: 0, y: 0 }, hold = { jump: false, dive: false };
const touching = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touching();
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat || e.target.id === 'text') return;
  if (e.code === 'KeyT') return $('fold').click(); if (e.code === 'KeyF') return begin('edge'); if (e.code === 'KeyG') return begin('land');
  if (!$('card').hidden) { if (e.target.closest?.('#panel') && e.code !== 'KeyR') return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') { if (/^(fall|near)$/.test(e.target.id) && e.code !== 'KeyR') { if (e.code === 'Space') e.target.click(); return; } e.preventDefault(); begin(e.code === 'KeyR' ? from : 'start'); } return; }
  if (e.code === 'KeyR') return begin(); if (e.code === 'KeyM') return $('mute').click(); keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); hold.jump = hold.dive = false; touch.id = null; });
$('c').addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; touching(); if (touch.id === null) Object.assign(touch, { id: e.pointerId, x0: e.clientX, x: e.clientX, y0: e.clientY, y: e.clientY }); });
addEventListener('pointermove', e => { if (e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === touch.id) touch.id = null; });
for (const k of ['jump', 'dive']) { $(k).addEventListener('pointerdown', e => { e.preventDefault(); hold[k] = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(k).addEventListener(n, () => { hold[k] = false; }); }
const read = () => { // the same keys, or the same thumb, for running and flying. In the flight up and down change the angle
  const h = (...c) => c.some(k => keys.has(k)), fly = run.flying, down = h('ArrowDown', 'KeyS'), press = h('ShiftLeft', 'ShiftRight') || hold.dive; let x = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA'), z = fly ? down - h('ArrowUp', 'KeyW') : 0;
  if (touch.id !== null && fly) { const W = 58; let dx = touch.x - touch.x0, dy = touch.y - touch.y0; const m = Math.hypot(dx, dy); if (m > W) { touch.x0 += dx * (1 - W / m); touch.y0 += dy * (1 - W / m); dx *= W / m; dy *= W / m; } x = dx / W; z = dy / W; }
  else if (touch.id !== null) { const W = 50; let d = touch.x - touch.x0; if (Math.abs(d) > W) { touch.x0 += d - Math.sign(d) * W; d = Math.sign(d) * W; } x = d / W; touch.y0 = touch.y; } // on the roofs up and down mean nothing, so at the leap your thumb starts from the middle
  return { x, z, jump: h('Space') || !fly && h('ArrowUp', 'KeyW') || hold.jump, dive: press || !fly && down, press, down };
};

// ---- drawing
const G = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); G.outputColorSpace = THREE.LinearSRGBColorSpace; G.info.autoReset = false; G.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, 0.3, 6000), post = new Post(G), V = new THREE.Vector3(), view = new LeapView();
const HAZE = new THREE.Color(0.40, 0.48, 0.57), SKY = new THREE.Color(0.10, 0.17, 0.30);
const plain = (color, o = {}) => new THREE.ShaderMaterial({
  side: o.both ? THREE.DoubleSide : THREE.FrontSide, uniforms: { col: { value: new THREE.Color(color) }, haze: { value: HAZE }, far: { value: o.far ?? 1100 }, grid: { value: o.grid ?? 0 }, cell: { value: o.cell ?? 10 }, glow: { value: o.glow ?? 0 } }, defines: { ...(o.tint ? { TINT: 1 } : {}), ...(o.edges ? { EDGES: 1 } : {}) },
  vertexShader: `varying vec3 w, n, at, size; varying float k;
    #ifdef TINT
    attribute float tint;
    #endif
    #ifdef EDGES
    uniform float gone;
    #endif
    void main() { mat4 m = modelMatrix; k = 1.;
    #ifdef TINT
    k = tint;
    #endif
    #ifdef USE_INSTANCING
    m = m * instanceMatrix;
    #endif
    at = position; size = vec3(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz)); vec4 p = m * vec4(position, 1.); w = p.xyz; n = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * p;
    #ifdef EDGES
    if (m[3].z - size.z > gone) gl_Position = vec4(2., 2., 2., 1.); // a red thing you have passed in the flight: gone, or it would fill the picture while the camera behind you still has to pass it
    #endif
    }`,
  fragmentShader: `uniform vec3 col, haze; uniform float far, grid, glow, cell; varying vec3 w, n, at, size; varying float k;
    #ifdef EDGES
    uniform float over;
    #endif
    float line(float a) { float f = max(fwidth(a), 1e-4), q = abs(fract(a - .5) - .5) / f; return (1. - min(q / 1.5, 1.)) * min(1., .3 / f); }
    void main() { vec3 N = normalize(n), a = abs(N); float l = .42 + .5 * max(0., N.y) + .16 * N.x + .14 * max(0., N.z); vec3 c = col * k * mix(l, 1., glow);
      if (grid > 0.) { vec2 g = a.y > .7 ? w.xz : a.x > a.z ? w.zy : w.xy; c *= 1. - grid * max(line(g.x / cell), line(g.y / cell)); }
      #ifdef EDGES
      float near = length(w - cameraPosition); if (w.y > over && near < 15. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > smoothstep(7., 15., near)) discard; // red above the runner, close to the camera: they can no longer hit it, so it thins out instead of filling the picture
      vec3 e = (1. - abs(at)) * size; float m = max(min(e.x, e.y), min(max(e.x, e.y), e.z)); c *= 1. - .6 * smoothstep(1., .5, m / max(.16, fwidth(m) * 1.5)); // dark edges, so two red things behind each other never look like one
      #endif
      gl_FragColor = vec4(mix(haze, c, exp(-pow(length(w - cameraPosition) / far, 1.3))), 1.); }` });
const ROOF = plain(0xb9bec4, { grid: 0.4, tint: true, far: 1500 }), CITY = plain(0x7f868f, { grid: 0.25 }), WALL = plain(0xe6eaee, { grid: 0.45, far: 1500 }), HOUSE = plain(0x9aa1a9, { grid: 0.45, cell: 6, tint: true, far: 1000 }), PALE = plain(0xf4f7fa, { glow: 0.8, far: 1500 }), GREEN = plain(0x7dffd9, { glow: 1, far: 4000 }), GROUND = plain(0x20262e, { far: 1100 }), RED = plain(HAZARD, { far: 750, glow: 0.45, edges: true }), GONE = RED.uniforms.gone = { value: 1e9 }, OVER = RED.uniforms.over = { value: 1e9 }, BOX = new THREE.BoxGeometry(2, 2, 2), TUBE = new THREE.CylinderGeometry(1, 1, 2, 18).rotateZ(Math.PI / 2);
const PANE = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', fragmentShader: 'uniform float t; varying vec2 u; void main(){ vec2 g=abs(fract(u*vec2(3.,7.)-.5)-.5)/fwidth(u*vec2(3.,7.)); float l=1.-min(1.,min(g.x,g.y)/1.6), s=smoothstep(.10,.0,abs(fract(u.y*.7+u.x*.35-t*.22)-.5)); gl_FragColor=vec4(vec3(.55,.80,1.)*(.95+.6*l+.7*s),.6+.35*l+.3*s); }' }); // the only thing here you can see through
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: HAZE }, b: { value: SKY } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying vec3 d; void main(){ float y=normalize(d).y; gl_FragColor=vec4(mix(a*(1.+.25*smoothstep(.12,.0,abs(y))),b,smoothstep(.02,.6,y)),1.); }' })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const fx = new Fx(scene); fx.guide.visible = fx.wing.visible = false;
const q0 = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), E = new THREE.Euler(), q1 = new THREE.Quaternion(), at = (x, y, z, a, b, c) => M.compose(V.set(x, y, z), q0, S.set(a, b, c)), turned = (x, y, z, rx, ry, rz, a, b, c) => M.compose(V.set(x, y, z), q1.setFromEuler(E.set(rx, ry, rz)), S.set(a, b, c));
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let L, world, cars, carMesh, pane;
function build() { // the level as grey blocks and red obstacles, with a grey city around it
  if (world) { scene.remove(world); world.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.geometry !== BOX && o.geometry !== TUBE) o.geometry.dispose(); }); }
  L = makeLevel(tune); world = new THREE.Group(); const many = (geo, mat, list, place) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; m.frustumCulled = false; list.forEach((c, i) => m.setMatrixAt(i, place(c))); world.add(m); return m; }, box = c => at(c.x, c.y, c.z, c.hx, c.hy, c.hz);
  let p = [], n = [], k = []; const quad = (a, b, c, d, N, t) => { for (const q of [a, b, c, a, c, d]) { p.push(...q); n.push(...N); k.push(t); } }, flush = mat => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(k, 1)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; world.add(m); p = []; n = []; k = []; };
  const F = L.fly, W = F.W, G0 = L.glass, street = L.street;
  for (const r of L.roofs) {
    const b = street, a = -r.f0, e = -r.f1, joins = (f, y) => L.roofs.some(q => q !== r && !q.solid && Math.abs(q.f0 - f) < 0.01 && Math.abs(q.y0 - y) < 0.01), len = r.f1 - r.f0, N = [0, Math.sqrt(1 - r.sin * r.sin), -r.sin], h = f => topAt(r, r.f0 + f), leap = r.f1 === L.edge || r.land === 'touch', after = joins(r.f1, r.y1) || r.land === 'slope';
    const top = (x0, x1, f0, f1, t, up = 0) => quad([x0, h(f0) + up, a - f0], [x1, h(f0) + up, a - f0], [x1, h(f1) + up, a - f1], [x0, h(f1) + up, a - f1], N, t), s0 = r.solid ? 0.82 : 0.75;
    top(r.x0, r.x1, 0, len, r.land === 'slope' ? 1.55 : r.land === 'touch' ? 1.25 : r.land === 'wide' ? 0.74 : r.sin ? 0.86 : 1); if (!after) top(r.x0, r.x1, len - (leap ? 5 : 2.5), len, leap ? 2.4 : 1.7, 0.05); top(r.x0, r.x1, 0, 1, 1.5, 0.04);
    for (const s of [0, 1]) top(s ? r.x1 - 0.5 : r.x0, s ? r.x1 : r.x0 + 0.5, 0, len, r.land ? 2.2 : 1.5, 0.03); // pale lines along the edges, a wide one where you leap
    if (r.land === 'touch') for (let q = 12; q < len - 12; q += 12) { const m = (r.x0 + r.x1) / 2; for (const s of [-1, 1]) quad(...[[m, q + 5], [m, q + 7], [m + s * 5, q + 2], [m + s * 5, q]].map(([x, f]) => [x, h(f) + 0.05, a - f])[s < 0 ? 'slice' : 'reverse'](), N, 2); } // arrows: run on and leap again
    if (r.land === 'slope') for (let q = 6; q < len - 3; q += 9) top(r.x0 + 1.2, r.x1 - 1.2, q, q + 1.4, 2.2, 0.05);
    quad([r.x0, b, a], [r.x1, b, a], [r.x1, r.y0, a], [r.x0, r.y0, a], [0, 0, 1], s0); quad([r.x1, b, e], [r.x0, b, e], [r.x0, r.y1, e], [r.x1, r.y1, e], [0, 0, -1], s0); quad([r.x0, b, e], [r.x0, b, a], [r.x0, r.y0, a], [r.x0, r.y1, e], [-1, 0, 0], s0); quad([r.x1, b, a], [r.x1, b, e], [r.x1, r.y1, e], [r.x1, r.y0, a], [1, 0, 0], s0);
  }
  { const [x, f] = F.aim.wide, y = F.Y + 0.06, o = Math.min(7, (F.aim.glass[0] - F.aim.slope[0]) * 0.22), bar = (x0, x1, f0, f1) => quad([x0, y, -f0], [x1, y, -f0], [x1, y, -f1], [x0, y, -f1], [0, 1, 0], 2.1); bar(x - o, x - o + 1.4, f - o * 1.4, f + o * 1.4); bar(x + o - 1.4, x + o, f - o * 1.4, f + o * 1.4); bar(x - o + 1.4, x + o - 1.4, f - 0.9, f + 0.9); } // a big H on the wide roof
  flush(ROOF);
  const tower = (x0, x1, y0, y1, f0, f1, t) => { quad([x0, y0, -f1], [x0, y0, -f0], [x0, y1, -f0], [x0, y1, -f1], [-1, 0, 0], t); quad([x1, y0, -f0], [x1, y0, -f1], [x1, y1, -f1], [x1, y1, -f0], [1, 0, 0], t); quad([x0, y0, -f0], [x1, y0, -f0], [x1, y1, -f0], [x0, y1, -f0], [0, 0, 1], t); quad([x1, y0, -f1], [x0, y0, -f1], [x0, y1, -f1], [x1, y1, -f1], [0, 0, -1], t); quad([x0, y1, -f0], [x1, y1, -f0], [x1, y1, -f1], [x0, y1, -f1], [0, 1, 0], t * 1.1); };
  for (const c of L.canyon) tower(c.side < 0 ? -W - c.deep * 2 : W, c.side < 0 ? -W : W + c.deep * 2, street, c.top, c.f0, c.f1, c.tone); flush(HOUSE);
  many(BOX, WALL, L.walls, w => at(w.face + w.side * 9, (w.y0 - 60 + w.y1) / 2, -(w.f0 + w.f1) / 2, 9, (w.y1 - w.y0 + 60) / 2, (w.f1 - w.f0) / 2));
  many(BOX, RED, L.reds.filter(c => !c.k && !c.mv), box); many(TUBE, RED, L.reds.filter(c => c.k === 1), c => at(c.x, c.y, c.z, c.hl, c.r, c.r)); cars = L.reds.filter(c => c.mv); carMesh = many(BOX, RED, cars, box);
  { // the billboard: a pane in a pale frame, on two legs
    const g = new THREE.PlaneGeometry(G0.x1 - G0.x0, C.glassLong); pane = new THREE.Mesh(g, PANE); pane.rotation.x = G0.q - Math.PI / 2; pane.position.set(G0.mid[1], G0.mid[2], -G0.mid[0]); pane.renderOrder = 3; world.add(pane); const hw = (G0.x1 - G0.x0) / 2, s = Math.sin(G0.q), c = Math.cos(G0.q), l = C.glassLong / 2;
    many(BOX, PALE, [[-hw, 0, 0.3, l + 0.3], [hw, 0, 0.3, l + 0.3], [0, -l, hw, 0.3], [0, l, hw, 0.3]], ([x, u, a, b]) => turned(G0.mid[1] + x, G0.mid[2] + u * s, -G0.mid[0] - u * c, G0.q - Math.PI / 2, 0, 0, a, b, 0.3)); many(BOX, WALL, [-hw, hw], x => at(G0.mid[1] + x, (F.Y + G0.yt) / 2, -G0.ft - 0.4, 0.35, (G0.yt - F.Y) / 2, 0.35)); }
  const r = rng(7), blocks = [], path = f => { for (const q of L.roofs) if (f < q.f1) return q.y1; return L.bottom; }, line = f => Math.max(F.lineY(f), F.Y);
  for (let f = -500; f < L.length + 2600; f += 62) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const hx = 13 + r() * 16, hz = 14 + r() * 15, over = f > L.edge - 60 && f < F.f1 + 40, x = s * ((over ? W + 75 : 62) + j * 82 + r() * 40), top = f < L.edge - 40 ? path(f) + (j ? (r() - 0.62) * (70 + j * 35) : -20 - r() * 130) : over ? line(f) + (r() - 0.45) * 90 - j * 12 : L.bottom + (j ? (r() - 0.7) * (60 + j * 30) : -20 - r() * 45); if (r() < (j ? 0.25 : 0.35)) continue; blocks.push([x, f, hx, hz, Math.max(top, street + 5)]); }
  for (let f = -500; f < L.length + 2600; f += 48) for (let x = -375; x <= 400; x += 50) { if (Math.abs(x) - 22 < W && f > L.edge && f < F.f1) continue; blocks.push([x + (r() - 0.5) * 8, f, 12 + r() * 8, 12 + r() * 8, street + 6 + r() * r() * 50]); } // low houses. None in the canyon: there you see the street
  many(BOX, CITY, blocks, ([x, f, hx, hz, top]) => at(x, (top + street) / 2, -f, hx, (top - street) / 2, hz)); many(BOX, GROUND, [0], () => at(0, street - 1, -L.length / 2, 3000, 1, L.length / 2 + 5000));
  { const marks = []; for (let f = L.edge; f < F.from; f += 14) { marks.push([0, f, 0.35, 3.5, 0.05]); if (r() < 0.8) marks.push([(r() < 0.5 ? -1 : 1) * W * 0.42, f + r() * 8, 1, 2.2, 0.7]); } for (const s of [-1, 1]) marks.push([s * W * 0.8, (L.edge + F.from) / 2, 0.3, (F.from - L.edge) / 2, 0.05]); many(BOX, PALE, marks, ([x, f, a, b, h]) => at(x, street + h, -f, a, h, b)); } // the street: lines and grey cars
  many(BOX, GREEN, [-14, 14, 0], x => x ? at(x, L.bottom + 5, -L.finish, 0.4, 5, 0.4) : at(0, L.bottom + 10, -L.finish, 14.4, 0.5, 0.4)); // the finish
  scene.add(world);
}
const hero = new THREE.Group(), skin = plain(0xffffff, { glow: 0.35, far: 1e9 }), blue = plain(0x3f6fe0, { glow: 0.35, far: 1e9 }), part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); hero.add(m); return m; };
part(new THREE.CapsuleGeometry(0.27, 0.42, 4, 12), skin, 0, 1.12, 0); part(new THREE.SphereGeometry(0.19, 14, 10), skin, 0, 1.68, -0.04); part(new THREE.BoxGeometry(0.42, 0.46, 0.22), blue, 0, 1.2, 0.3); const limb = (w, l) => new THREE.BoxGeometry(w, l, w).translate(0, -l / 2, 0), legs = [-0.14, 0.14].map(x => part(limb(0.18, 0.82), blue, x, 0.82, 0)), arms = [-0.36, 0.36].map(x => part(limb(0.13, 0.62), skin, x, 1.42, 0)); scene.add(hero);
const flat = (geo, color, o) => new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...o }));
const shadow = flat(new THREE.CircleGeometry(0.7, 24), 0), ring = flat(new THREE.RingGeometry(0.86, 1, 48), 0xffffff, { depthTest: false, side: THREE.DoubleSide }), spot = flat(new THREE.RingGeometry(0.72, 1, 40), 0xffffff, { depthTest: false, side: THREE.DoubleSide }); ring.renderOrder = spot.renderOrder = 6; scene.add(shadow, ring, spot); // ring closes in on spot: they meet when you touch down

// ---- dust and broken glass
const bits = (n, mat) => { const m = new THREE.InstancedMesh(BOX, mat, n), list = Array.from({ length: n }, () => ({ t: 9, life: 1 })); m.frustumCulled = false; m.count = 0; scene.add(m); return { m, list, i: 0 }; }, dust = bits(130, plain(0xd9dee3, { glow: 0.55, far: 2000 })), shards = bits(170, plain(0xe3f1ff, { glow: 0.85, far: 2000 }));
const throwBits = (B, n, make) => { for (let j = 0; j < n; j++) { B.i = (B.i + 1) % B.list.length; Object.assign(B.list[B.i], { t: 0, a: Math.random() * 6, b: Math.random() * 6, w: (Math.random() - 0.5) * 16 }, make()); } }, R2 = () => Math.random() * 2 - 1;
const moveBits = (B, dt, drag, g) => { let n = 0; for (const p of B.list) { if (p.t >= p.life) continue; p.t += dt; if (B === dust && Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z) < 6) p.t = p.life; /* never in your face */ const e = Math.exp(-dt * drag); p.vx *= e; p.vz *= e; p.vy = p.vy * e - g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; } const k = Math.max(0, 1 - p.t / p.life), s = p.size * (B === dust ? (0.5 + 2.2 * p.t / p.life) * Math.sqrt(k) : Math.min(1, k * 3)); B.m.setMatrixAt(n++, turned(p.x, p.y, p.z, p.a + p.w * p.t, p.b, 0, s, B === dust ? s : s * 0.06, s * (B === dust ? 1 : 0.6))); } B.m.count = n; B.m.visible = n > 0; B.m.instanceMatrix.needsUpdate = true; };

// ---- quality: drops by itself when the picture is slow
const TIERS = [[0.66, 0, false], [1, 0, true], [1.5, 2, true], [2, 4, true]]; let tier = 3, slowT = 0, slowN = 0;
const size = () => { const [pr, ms, glow] = TIERS[tier]; G.setPixelRatio(pr < 1 ? pr : Math.min(devicePixelRatio || 1, pr)); G.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; post.size(G.domElement.width, G.domElement.height, ms, glow); }; addEventListener('resize', size); size(); build();

// ---- the loop
const snd = new Sound(); snd.muted = load(KEY + '.mute', false); let run = new Leap(L, tune), playing = false, over = 0, acc = 0, last = 0, shake = 0, kick = 0, flash = 0, flashC = [1, 1, 1], slow = 0, edge = [0, 0, 0], sayT = 0, stride = 0, tilt = 0, lean = 0, squash = 0, from = 'start'; const old = { x: 0, y: 0, f: 0 }, mark = () => { old.x = run.x; old.y = run.y; old.f = run.f; }; mark(); view.reset(run);
const card = (title, text, button) => { $('card').hidden = false; $('card').querySelector('h1').textContent = title; $('card').querySelector('p').textContent = text; $('go').textContent = button; };
const say = (html, cls, t) => { $('combo').innerHTML = html; $('combo').className = cls; sayT = t; };
function practise() { // four and a half seconds before the landing, with nothing in the way
  run.cp = L.leapCp; run.place(L.cps[L.leapCp]); const q = L.fly.at(C.length - 4.5 * 72); Object.assign(run, { f: q.f, y: q.y - C.mid, x: 0, v: 70, state: 'air' }); run.leap(); run.dir = L.fly.A; run.g = 8; run.leapAt = run.time; run.practice = true; for (const c of L.reds) if (-c.z < L.fly.from) run.done[c.id] = 1; mark(); view.reset(run); view.fly = 1; view.steep = run.dir;
}
function begin(where = from) { if (over > 0) return; from = where; run = new Leap(L, tune); if (from === 'edge') { run.cp = L.leapCp; run.place(L.cps[L.leapCp]); } mark(); view.reset(run); if (from === 'land') practise(); acc = shake = kick = flash = slow = sayT = 0; playing = true; $('card').hidden = true; for (const k of ['go', 'fall', 'near', 'fold']) $(k).blur(); snd.wake(); snd.start(1); }
$('go').onclick = () => begin('start'); $('fall').onclick = () => begin('edge'); $('near').onclick = () => begin('land');
const using = Object.keys(yours).length ? '\n\nYour rooftop runner values are in use.' : '';
const HOW = 'Run off the last roof, fly down the canyon, pick one of three landings and run on to the green gate.\n\nLandings: the wide roof (middle) costs speed, the narrow sloped roof (left) keeps it, the glass billboard (right) gives you more. Press DIVE when the white ring closes, just before you touch down: perfect landing. Too early or too late: you stumble.\n\n';
card('3. One long leap', HOW + (document.body.classList.contains('touch') ? 'Drag anywhere to steer. In the flight, drag down to fly steeper and faster, up to glide further.\nJUMP jumps, and kicks off a grey wall you fly next to. DIVE slides under red things.' : 'Arrows or WASD: steer. On the roofs up jumps, down slides. In the flight down is steeper and faster, up glides further.\nSpace: jump, and kick off a grey wall you fly next to. Shift: dive.\n\nR: again. F: start at the leap. G: practise landings. T: sliders. M: sound.') + using, 'Run');

const signed = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0) + ' m/s';
function events() {
  const n = calm ? 0.35 : 1, s01 = Math.min(1, Math.max(0, run.v - 60) / 26), S0 = { mult: 1 + 4 * s01 }, t = snd.ac ? snd.ac.currentTime : 0, noise = (...a) => { if (snd.ac) snd.hiss(t, ...a); }, thump = (...a) => { if (snd.ac) snd.tone(t, ...a); }, I = tune.impact;
  const list = run.events; run.events = []; for (const e of list) { // taken off first, so one bad event can never come back every frame
    if (e.type === 'near') { // the same words, sound, shake, zoom, light at the edge and short slow motion as in the freefall game, on the roofs and in the air
      snd.event(e, S0); say(`${NEAR[e.tier][3]}${e.chain > 1 ? `<i>${e.chain} in a row</i>` : ''}${e.dv >= 0.5 ? `<b>+${+e.dv.toFixed(1)} m/s</b>` : ''}`, 't' + e.tier, 1.1); shake = Math.max(shake, 0.14 + 0.14 * e.tier); kick = Math.max(kick, 2 + 3 * e.tier); edge = [e.side, -e.sideZ || 0, 0.5 + 0.35 * e.tier]; if (e.tier === 2) { slow = 0.16; buzz(18); }
    }
    if (e.type === 'scrape') { snd.event(e, S0); shake = Math.max(shake, 0.45); throwBits(dust, 14, () => ({ x: run.x + e.side * 0.8, y: run.y + C.mid + R2() * 0.5, z: -run.f + R2(), vx: -e.side * Math.random() * 6, vy: run.vy * 0.8 + R2() * 3, vz: -run.v * 0.5, size: 0.05 + Math.random() * 0.08, life: 0.35, floor: undefined })); }
    if (e.type === 'leap') noise(0.7, 0.45, 'bandpass', 300, 1500, 0.8, 0, 0.3);
    if (e.type === 'touch') { noise(0.12, 0.45, 'lowpass', 900, 300, 0.8, e.side); shake = Math.max(shake, 0.15); edge = [e.side, 0, 0.8]; }
    if (e.type === 'kick') { if (e.fly) { snd.event({ type: 'surge' }, S0); kick = Math.max(kick, 9); shake = Math.max(shake, 0.4); edge = [e.side, 0, 1]; } if (tune.boost) say(`Kick<b>+${+(tune.boost * PAY.kick).toFixed(1)} m/s</b>`, 't1', 1.1); }
    if (e.type === 'impact') { // the blow: freeze (in the rules), dip, shake, dust or glass, a heavy thump
      const glass = e.land === 'glass', k = e.small ? 0.3 * I : I, floor = glass ? L.fly.Y + 0.1 : e.y + 0.05; view.hit(k); shake = Math.max(shake, (e.how === 'early' ? 1.15 : 0.95) * Math.min(1.6, k)); squash = Math.min(1.4, 1.1 * k); flash = (glass ? 0.35 : 0.16) * n * Math.min(1.5, k); flashC = glass ? [0.85, 0.95, 1] : [1, 1, 1]; kick = Math.max(kick, glass || e.how === 'perfect' ? 10 : 0); if (k > 0) buzz(Math.round(40 * k));
      const loud = Math.min(1.2, 0.95 * k); if (k > 0) { thump(120, 0.55, loud, 'sine', 26); thump(64, 0.35, loud * 0.8, 'triangle', 30); noise(0.32, loud, 'lowpass', 1100, 90, 0.8); noise(0.07, loud * 0.7, 'highpass', 1800, 900, 0.6); if (snd.ac && !glass) snd.hiss(t + 0.06, 0.7, 0.3 * loud, 'bandpass', 900, 260, 0.6, 0, 0.12); }
      if (glass) { snd.event({ type: 'smash', kind: 'glass' }, S0); throwBits(shards, Math.round(60 + 90 * Math.min(1.2, I)), () => { const u = R2(), w = R2() * C.glassLong / 2; return { x: L.glass.mid[1] + u * 5, y: e.y + C.mid + w * 0.35, z: -e.f - w * 0.4, vx: R2() * 13, vy: 2 + R2() * 12, vz: -e.v * (0.55 + Math.random() * 0.6), size: 0.12 + Math.random() * 0.4, life: 0.9 + Math.random() * 0.8, floor }; }); }
      else throwBits(dust, Math.round(75 * k), () => { const a = Math.random() * 6.283, q = 6 + Math.random() * 13; return { x: e.x + Math.cos(a) * 0.6, y: e.y + 0.2, z: -e.f + Math.sin(a) * 0.6, vx: Math.cos(a) * q, vy: 1.5 + Math.random() * 6, vz: Math.sin(a) * q * 0.7 - e.v * (0.65 + Math.random() * 0.45), size: 0.1 + Math.random() * 0.2, life: 0.45 + Math.random() * 0.6, floor }; });
      if (e.how === 'perfect') snd.event({ type: 'surge' }, S0); const name = { wide: 'Wide roof', slope: 'Narrow roof', glass: 'Billboard', touch: 'Roof run' }[e.land], d = e.v - e.was, small = Math.abs(d) >= 0.5 ? signed(d) : 'speed kept';
      if (e.how === 'perfect') say(`Perfect landing<b>${e.v > TOP - 0.1 ? 'top speed' : `+${+(tune.boost * PAY.perfect).toFixed(1)} m/s`}</b>${e.land === 'wide' || e.land === 'glass' ? `<i>${name.toLowerCase()} ${signed(d - tune.boost * PAY.perfect)}</i>` : ''}`, 't2', 1.5); else if (e.how === 'early') say(`Too early, stumble<i>${small}</i>`, 'lost', 1.5); else say(`${name}<i>${small}</i>`, 't1', 1.5);
    }
    if (e.type === 'late') { say('Too late, stumble', 'lost', 1.2); shake = Math.max(shake, 0.6); noise(0.25, 0.6, 'bandpass', 700, 250, 1.5); }
    if (e.type === 'fail') { snd.event({ type: 'crash' }, S0); shake = 0.9; flash = 0.55 * n; flashC = [1, 1, 1]; say(e.why[0].toUpperCase() + e.why.slice(1), 'lost', 0.9); }
    if (e.type === 'restart') { if (from === 'land' && run.cp === L.leapCp) practise(); mark(); if (!run.flying) view.reset(run); shake = 0; flash = 0.35 * n; flashC = [0.4, 1, 0.8]; }
    if (e.type === 'jump' || e.type === 'kick') noise(0.16, 0.3, 'bandpass', 500, 1500, 0.9); if (e.type === 'wall') { noise(0.12, 0.4, 'lowpass', 900, 300, 0.8, e.side); shake = Math.max(shake, 0.15); }
    if (e.type === 'land') { const k = Math.min(1, 0.35 + e.fell * 0.02) * (0.4 + 0.6 * I); squash = k; view.hit(0.3 * k); noise(0.14, Math.min(0.9, 0.3 + e.fell * 0.01), 'lowpass', 700, 140, 0.8); thump(95, 0.2, 0.35 * k, 'sine', 40); throwBits(dust, Math.round(14 * k), () => ({ x: run.x + R2(), y: run.y + 0.1, z: -run.f, vx: R2() * 5, vy: 1 + Math.random() * 3, vz: -run.v * 0.7, size: 0.08 + Math.random() * 0.12, life: 0.4, floor: run.y })); const got = (e.perfect ? PAY.perfect : 0) + (e.kind === 'boost' ? PAY.slope : 0);
      if (got) { snd.event({ type: 'surge' }, S0); kick = Math.max(kick, 8); flash = 0.1 * n; flashC = [0.4, 1, 0.8]; if (tune.boost) say(`${e.perfect ? 'Perfect landing' : 'Slope landing'}<b>+${+(tune.boost * got).toFixed(1)} m/s</b>`, 't1', 1.1); } if (e.kind === 'heavy') say('Hard landing', 'lost', 0.9); }
    if (e.type === 'done') { snd.event({ type: 'land' }, S0); playing = false; over = 0.7; snd.hush(true); const whole = from === 'start', std = Object.entries(base).every(([k, v]) => LOOKS.includes(k) || tune[k] === v), best = load(KEY + '.best', 0), won = std && whole && (!best || e.time < best); if (won) keep(KEY + '.best', +e.time.toFixed(2)); const landed = { wide: 'the wide roof', slope: 'the narrow roof', glass: 'the billboard' }[run.landed];
      setTimeout(() => card(`${e.time.toFixed(1)} seconds${whole ? '' : from === 'edge' ? ' from the leap' : ' from the landing'}`, `Landed on ${landed}. ${run.perfects || 0} perfect landings, ${run.stumbles || 0} stumbles, ${run.fails ? `${run.fails} restart${run.fails > 1 ? 's' : ''}` : 'no restarts'}, ${run.nears} close calls, top speed ${Math.round(run.best)} m/s.${won ? '\nYour best time.' : best && whole ? `\nBest with your runner values: ${best.toFixed(1)} s.` : ''}`, whole ? 'Again' : 'From the start'), API.manual ? 0 : 700); }
  }
}
const buzz = ms => { if (document.body.classList.contains('touch')) try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch (x) { /* no buzz here */ } };
function tick(dt, input) {
  if (over > 0) over -= dt;
  if (playing || run.state === 'done') { if (slow > 0) slow -= dt; acc += slow > 0 && !calm && !API.manual ? dt * 0.5 : dt; const inp = input || read(); while (acc >= DT) { mark(); run.step(inp); acc -= DT; if (run.events.some(e => e.type === 'restart')) { mark(); break; } } events(); }
  draw(dt);
}
function draw(dt) {
  const still = run.freeze > 0, dv = still ? 0 : dt, k = playing ? Math.min(1, acc / DT) : 1, x = old.x + (run.x - old.x) * k, y = old.y + (run.y - old.y) * k, f = old.f + (run.f - old.f) * k, t = run.t, fly = run.flying, air = run.state === 'air' || fly, ease = r => 1 - Math.exp(-dv * r), s = Math.min(1, Math.max(0, fly ? run.g / C.span : ((run.v - 40) / 50) ** 2)), sp = Math.max(0, fly ? (run.v - 40) / 44 : (Math.hypot(run.v, run.vy) - 40) / 50);
  if (!still) shake = Math.max(0, shake - dt * 2.6); kick = Math.max(0, kick - dv * 22); flash = Math.max(0, flash - dt * 1.9); squash = Math.max(0, squash - dv * 3.2); edge[2] = Math.max(0, edge[2] - dt * 2.4);
  if (run.state !== 'fail') view.update(dv, run, x, y, f, cam.aspect, calm, kick, tune.cam); else view.fov += dt * 10;
  const am = calm ? 0 : shake * 0.55 + (fly ? 0.05 * sp * sp : 0) + 0.045 * run.skim, tt = performance.now() / 1000, n = w => { const q = still && !API.manual ? tt : t; return Math.sin(q * w) * Math.sin(q * w * 0.37 + 1.3); };
  cam.position.set(view.px + n(61) * am * 0.4, view.py + n(73) * am * 0.4, -view.pf); cam.up.set(0, 1, 0); cam.lookAt(V.set(cam.position.x + view.dx, cam.position.y + view.dy, cam.position.z - view.df)); cam.rotateZ(-view.roll + (am ? n(47) * am * 0.02 : 0)); cam.fov = view.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // the runner: the same one all the way. In the flight head first, lying along the way it flies
  stride += (run.state === 'run' || run.state === 'wall') && playing ? dv * (9 + run.v * 0.14) : 0; const trip = Math.max(0, run.wobble || 0), sw = air ? 0.5 : Math.sin(stride) * (0.95 + trip), low = run.sliding; tilt += ((fly ? -(Math.PI / 2 + run.dir * 0.9) : low ? 1.25 : air ? (run.vy > 0 ? -0.1 : -0.35) : -0.28 - trip * 0.9) - tilt) * ease(low ? 22 : fly ? 9 : 14); lean += ((run.state === 'wall' ? run.wall.side * 0.45 : -run.vx * (fly ? 0.022 : 0.016)) + trip * Math.sin(t * 24) * 0.6 - lean) * ease(12);
  hero.position.set(x, y + (low ? 0.22 : air ? 0 : Math.abs(Math.sin(stride)) * 0.08), -f); hero.rotation.set(tilt, 0, lean); hero.scale.set(1 + squash * 0.25, 1 - squash * 0.35, 1 + squash * 0.25); { const m = view.fly; hero.position.y += m * C.mid * (1 - Math.cos(tilt)); hero.position.z -= m * C.mid * Math.sin(tilt); } /* flying you turn round your middle, not your feet */
  legs[0].rotation.x = low ? 0.1 : fly ? 0.12 : sw; legs[1].rotation.x = low ? -0.25 : fly ? -0.05 : -sw; arms[0].rotation.x = fly ? 0.3 : -sw; arms[1].rotation.x = fly ? 0.3 : sw; arms[0].rotation.z = fly ? -0.75 : -0.15 - trip * 2; arms[1].rotation.z = fly ? 0.75 : 0.15 + trip * 2;
  { const g = fly ? null : run.ground(f, x), r = g === null ? null : run.roofAt(f); shadow.visible = !!r && y - g < 130; if (shadow.visible) { const h = Math.max(0, y - g); shadow.position.set(x, g + 0.05, -f); shadow.rotation.x = -Math.asin(r.sin); shadow.scale.setScalar(1 + h * 0.05); shadow.material.opacity = 0.55 / (1 + h * 0.05); } }
  { // where you will touch down, and when: the ring closes in on the spot, and both turn mint while a press counts as perfect
    const a = fly && playing ? run.ahead(2.2) : null, now = !!a && a.t <= C.perfect; ring.visible = spot.visible = !!a; $('dive').classList.toggle('now', now); if (a) { const far = Math.max(1.6, Math.hypot(a.f - f, a.y - y) * 0.022), up = Math.min(1, (2.2 - a.t) * 3); for (const [m, w] of [[spot, 1], [ring, 1 + 3.4 * Math.min(1, a.t / 1.4)]]) { m.position.set(a.x, a.y + 0.12, -a.f); m.rotation.set(-a.slope, 0, 0); m.scale.setScalar(far * w); m.material.color.set(now ? 0x5dffc8 : 0xffffff); m.material.opacity = 0.9 * up; } } }
  OVER.value = fly ? y + C.mid + 1.2 : 1e9; GONE.value = fly ? run.practice ? -L.fly.from : -f + 1 : 1e9; cars.forEach((c, i) => carMesh.setMatrixAt(i, at(c.x + moveOffset(c, t), c.y, c.z, c.hx, c.hy, c.hz))); carMesh.instanceMatrix.needsUpdate = true; pane.visible = !run.broke; PANE.uniforms.t.value = t % 100; moveBits(dust, dv, 2.6, 5); moveBits(shards, dv, 0.9, 22);
  const Q = fx.streak.material.uniforms; U.uT.value = t; Q.uBox.value.set(44, fly ? 70 : 44, fly ? 80 : 90);
  { const e = cam.matrixWorld.elements; U.uCamR.value.set(e[0], e[1], e[2]); U.uCamU.value.set(e[4], e[5], e[6]); U.uCamF.value.set(-e[8], -e[9], -e[10]); U.uStream.value = fly ? s : 0; }
  Q.uVel.value.set(run.vx, run.vy, -(fly ? run.v * Math.cos(run.dir) : run.v)); if (fly) Q.uCenter.value.set(x, y - 24 * Math.sin(run.dir), -f - 24 * Math.cos(run.dir)); else Q.uCenter.value.set(view.px, view.py, -view.pf - 26); // the freefall game's streaks, along the way you fly
  Q.uLen.value = 0.4 + (fly ? run.v : Math.hypot(run.v, run.vy)) * 0.028; Q.uAlpha.value = run.state === 'fail' || !playing || still ? 0 : (fly ? 0.1 + 0.32 * sp + 0.5 * s + 0.25 * run.skim : 0.05 + 0.3 * sp) * (calm ? 0.5 : 1); Q.uTint.value.setRGB(1 - 0.55 * s, 1, 1 - 0.18 * s);
  $('jump').textContent = fly && run.touched ? 'KICK' : 'JUMP'; $('jump').style.opacity = fly && !run.touched ? 0.35 : 1;
  const P = post.final.uniforms; P.T.value = t % 10; P.asp.value = cam.aspect; P.ex.value = 1; P.speed.value = calm || tier < 2 ? 0 : fly ? sp * (0.35 + 0.65 * s) : sp * 0.55; P.stream.value = fly ? s : s * 0.7; P.bloom.value = 0.35; P.ca.value = calm ? 0 : 0.002 + (fly ? 0.001 + 0.004 * s : 0) + 0.02 * shake; P.flash.value.set(...flashC, flash); if (run.state === 'wall' && edge[2] < 0.3) edge = [run.wall.side, 0, 0.3]; if (fly && run.skim > 0.1 && run.skim * 0.3 > edge[2]) edge = [run.skimSide, 0, run.skim * 0.3]; P.side.value.set(edge[0], edge[1], edge[2] * (calm ? 0.5 : 1));
  if (!API.blind) { G.info.reset(); post.render(scene, cam); }
  snd.update({ vy: run.state === 'fail' || still ? 0 : fly ? run.v : Math.hypot(run.v * 0.75, run.vy), s, w: 0, state: run.state === 'done' ? 'landed' : run.state === 'fail' ? 'crash' : 'dive', wall: { t: 0, m: 0 }, skimming: run.sliding ? 0.45 : run.skim, skimSide: run.skimSide }, playing);
  $('time').textContent = run.time.toFixed(1); $('speed').firstChild.textContent = Math.round(run.v); sayT -= dt; $('combo').style.opacity = Math.max(0, Math.min(1, sayT / 0.3)); $('bar').style.transform = `scaleX(${Math.max(0, Math.min(1, f / L.finish))})`;
}

// ---- sliders, hidden until asked for. Letting go of one that changes the level plans it again for the new numbers and puts you back at the last checkpoint
const rows = {}, SIZE = ['run', 'jump', 'gravity'], checked = { text: '', cls: '', job: null, timer: 0 };
const save = () => { const o = { locked }; for (const k in tune) if (mine.has(k)) o[k] = tune[k]; return keep(KEY, o); };
const apply = () => { save(); build(); run.level = L; run.cp = Math.min(run.cp, L.cps.length - 1); run.done = new Uint8Array(L.reds.length); run.place(L.cps[run.cp]); run.broke = 0; run.held = true; mark(); view.reset(run); if (from === 'land' && playing) practise(); check(); };
const tell = (text, cls = '') => { checked.text = text; checked.cls = cls; $('check').textContent = text; $('check').className = cls; $('check').hidden = !text; };
function check() { // play everything at the slowest and the fastest speed with your values, a little at a time so the game keeps running
  clearTimeout(checked.timer); tell('Checking the level and the three landings…'); const job = checkLeap({ ...tune }); let ended = performance.now();
  const some = () => { const now = performance.now(), until = now + (playing ? Math.max(5, Math.min(40, (now - ended) * 0.3)) : 40); let r; do r = job.next(); while (!r.done && performance.now() < until); ended = performance.now(); if (!r.done) { checked.timer = setTimeout(some, playing ? 12 : 0); return; } const c = r.value, t = c.tightest, of = w => c.runs.filter(q => q.who === w).map(q => q.flight.toFixed(1)); checked.result = c;
    if (c.ok) return tell(`Checked. All three landings can be reached at the slowest speed (flight ${of('slow')[0]} s) and the fastest (${of('fast')[0]} s), and the level can be finished from each. The flight drops ${Math.round(L.top - L.fly.Y)} m. Tightest jump: ${t.j.name}, ${t.width.toFixed(2)} s to press.`, 'good');
    const bad = []; for (const q of c.runs) { if (q.landed !== q.land) bad.push(`${SAY[q.land]} cannot be reached at the ${SPEEDS[q.who]} speed${q.fails[0] ? `: ${q.fails[0].why}` : ''}`); else if (q.fails.length) bad.push(`at the ${SPEEDS[q.who]} speed, by ${SAY[q.land]}, it took a restart: ${q.fails[0].why}, ${q.fails[0].at}`); } for (const p of c.tight) bad.push(`${p.j.name} is too tight at the ${SPEEDS[p.who]} speed (${p.width.toFixed(2)} s to press)`);
    tell(`Problem: ${bad.slice(0, 3).join('; ')}.`, 'bad'); }; some();
}
const lockUi = () => { $('lock').textContent = locked ? 'Unlock' : 'Lock these three'; $('panel').classList.toggle('locked', locked); for (const k of SIZE) $('s-' + k).disabled = locked; $('reset').textContent = locked ? 'Reset the others' : 'Reset to runner values'; };
for (const [k, s] of Object.entries(SLIDERS)) {
  const l = document.createElement('label'); l.innerHTML = `<span>${s.label}<output></output></span><input type="range" id="s-${k}" min="${s.min}" max="${s.max}" step="${s.step}"><small>${s.note}</small>`; $(NEW.includes(k) ? 'new' : SIZE.includes(k) ? 'size' : 'rest').append(l); const i = l.querySelector('input'), show = () => { i.value = tune[k]; l.querySelector('output').textContent = `${+tune[k].toFixed(2)}${s.unit === '°' ? '' : ' '}${s.unit}`; }; rows[k] = show; show();
  i.addEventListener('input', () => { tune[k] = +i.value; mine.add(k); show(); save(); }); i.addEventListener('change', () => { if (!LOOKS.includes(k)) apply(); i.blur(); });
}
$('lock').onclick = () => { locked = !locked; lockUi(); save(); $('lock').blur(); };
$('reset').onclick = () => { for (const k in tune) if (!locked || !SIZE.includes(k)) { tune[k] = base[k]; mine.delete(k); rows[k](); } apply(); $('reset').blur(); };
const asText = () => ['One long leap settings', ...Object.entries(SLIDERS).map(([k, s]) => `${s.label}: ${+tune[k].toFixed(2)} ${s.unit}${locked && SIZE.includes(k) ? ' (locked)' : ''}${tune[k] === s.def ? '' : ` (standard ${s.def})`}`), ...(checked.text ? [checked.text] : [])].join('\n');
$('copy').onclick = async () => { // the newer way first, then the old one; if a browser allows neither, show the text to copy by hand
  const text = asText(), box = $('text'); let done = false; try { await navigator.clipboard.writeText(text); done = true; } catch (e) { /* not allowed here */ }
  box.value = text; if (!done) { box.hidden = false; box.focus(); box.select(); try { done = document.execCommand('copy'); } catch (e) { /* not allowed either */ } }
  box.hidden = done; $('copy').textContent = done ? 'Copied' : 'Copy the text below'; if (done) $('copy').blur(); clearTimeout($('copy').t); $('copy').t = setTimeout(() => { $('copy').textContent = 'Copy settings'; }, 1800);
};
lockUi(); $('nosave').hidden = save(); check();
$('fold').onclick = () => { $('panel').classList.toggle('shut'); $('fold').textContent = $('panel').classList.contains('shut') ? 'Sliders' : 'Hide'; $('fold').blur(); };
const muted = () => { $('mute').textContent = snd.muted ? 'Sound off' : 'Sound on'; }; muted(); $('mute').onclick = () => { snd.setMute(!snd.muted); keep(KEY + '.mute', snd.muted); muted(); $('mute').blur(); };
document.addEventListener('visibilitychange', () => { if (snd.ac) snd.hush(document.hidden || !playing); });

const API = window.__leap = { manual: false, blind: false, get run() { return run; }, get level() { return L; }, get playing() { return playing; }, get checked() { return checked; }, get from() { return from; }, get bits() { return [dust.m.count, shards.m.count]; }, get shake() { return shake; }, asText, tune, begin, tick, read, view, cam, info: G.info, snd };
requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0; last = now; if (API.manual) return; tick(Math.min(0.1, raw)); if (raw < 0.5) { slowT += raw; if (++slowN >= 45) { if (slowT / slowN > 0.024 && tier > 0) { tier--; size(); } slowT = slowN = 0; } } });
