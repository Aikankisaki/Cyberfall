import * as THREE from 'three';
import { DT, TUNE } from './config.js';
import { getLevel } from './levels.js';
import { Sim, moveOffset } from './sim.js';
import { Bot } from './bot.js';
import { Input } from './input.js';
import { plainCity } from './city.js';
const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), ui = $('ui');
ui.innerHTML = '<div id="hud"></div><div id="start"><h1>LAST MILE DOWN</h1><button id="go">START</button> <button id="tiltb">ENABLE TILT</button><p id="tmsg"></p><p>Steer: mouse, arrow keys, drag or tilt. Hold space, mouse or a second finger: wings.</p></div>';
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(74, 1, 0.3, 3000);
scene.background = new THREE.Color(0xb9c4dd); scene.fog = new THREE.Fog(0xb9c4dd, 60, 1100); scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a8, 2)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(1, 2, 0.6); scene.add(sun);
const L = getLevel(0), city = plainCity(L); scene.add(city.group);
const input = new Input($('c'), { tilt: true, sens: 1 }); let sim, bot, run = false, acc = 0, last = 0, roll = 0, prev = [0, 0, 0], msg = '', msgT = 0;
function start() { sim = new Sim(L, TUNE); bot = q.get('bot') ? new Bot(sim, q.get('bot')) : null; run = true; input.enabled = true; $('start').style.display = 'none'; prev = [sim.x, sim.y, sim.z]; }
$('tiltb').onclick = async () => { const r = await input.askTilt(); $('tmsg').textContent = r === 'denied' ? 'Tilt was refused. Drag a finger to steer instead.' : 'Checking for tilt...'; setTimeout(() => { if (r !== 'denied') $('tmsg').textContent = input.tilt.seen ? 'Tilt is on.' : 'No tilt sensor here. Drag, mouse or arrow keys steer instead.'; }, 900); };
$('go').onclick = async () => { await input.askTilt(); start(); };
const size = () => { R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; }; addEventListener('resize', size); size();
const F = new THREE.Vector3();
let manual = false;
function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.25, (now - last) / 1000 || 0); last = now; if (!manual) frame(dt); }
function frame(dt) {
  if (!run) { cam.position.set(20, 30, 40); cam.up.set(0, 0, -1); cam.lookAt(0, -400, 0); R.render(scene, cam); return; }
  acc += dt; const inp = input.read(dt);
  while (acc >= DT) { prev = [sim.x, sim.y, sim.z]; sim.step(bot ? bot.input() : inp); acc -= DT; }
  city.update(sim, moveOffset);
  for (const e of sim.events) { if (e.pts || e.type === 'crash' || e.type === 'scrape') { msg = e.type.toUpperCase() + (e.pts ? ' +' + Math.round(e.pts) : ''); msgT = 1; } } sim.events.length = 0; msgT -= dt;
  const k = acc / DT; cam.position.set(prev[0] + (sim.x - prev[0]) * k, prev[1] + (sim.y - prev[1]) * k, prev[2] + (sim.z - prev[2]) * k);
  const v = Math.abs(sim.vy); F.set(sim.vx * 0.6, -Math.max(30, v), sim.vz * 0.6).add(cam.position); roll += (sim.vx / 26 * 0.22 - roll) * (1 - Math.exp(-dt * 9));
  cam.up.set(Math.sin(roll), 0, -Math.cos(roll)); cam.lookAt(F); cam.fov = TUNE.view + (v - 62) / 22 * TUNE.viewSpeed; cam.updateProjectionMatrix();
  $('hud').textContent = `${Math.round(sim.score)}  x${sim.mult.toFixed(1)}\n${Math.round(v)} m/s   ${Math.round(sim.depth)} / ${L.depth} m   crashes ${sim.crashes}\n${msgT > 0 ? msg : ''}${sim.state === 'landed' ? '\nDELIVERED' : ''}`;
  R.render(scene, cam);
}
requestAnimationFrame(loop);
window.__game = { get sim() { return sim; }, input, R, start, set manual(v) { manual = v; }, frame, go(sec) { while (sec > 1e-6) { const d = Math.min(sec, 1 / 30); frame(d); sec -= d; } } };
