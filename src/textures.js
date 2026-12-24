// Every picture in the game is painted here: building fronts, invented shop signs, hologram icons, noise.
import * as THREE from 'three';
const h = (x, y, s = 0) => { let n = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(s + 7, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
// r = glass, g = light on, b = warm light, a = wall shade
const FRONTS = [
  (x, y) => { const c = x >> 5, f = y >> 5, u = x & 31, v = y & 31, g = u > 2 && v > 5; return [g ? 1 : 0, g && h(c, f, 1) < 0.34 ? 0.35 + 0.65 * h(c, f, 2) : 0, h(c, f, 3), v < 2 ? 0.55 : v < 5 ? 1 : 0.92]; },
  (x, y) => { const c = x >> 4, f = y >> 6, u = x & 15, v = y & 63, g = u > 4 && u < 13 && v > 8; return [g ? 1 : 0, g && h(c, f, 4) < 0.26 ? 0.4 + 0.6 * h(c, f, 5) : 0, h(c, f, 6), v < 4 ? 0.6 : u < 2 ? 0.7 : 1]; },
  (x, y) => { const c = x >> 5, f = y >> 5, u = x & 31, v = y & 31, k = h(c, f, 7), w = 7 + (k * 6 | 0), g = u > w - 2 && u < 31 - w + 4 && v > 9 && v < 26, ac = u > 20 && v < 7 && k > 0.6; return [g ? 0.7 : 0, g && h(c, f, 8) < 0.42 ? 0.3 + 0.7 * h(c, f, 9) : 0, h(c, f, 10), v < 2 ? 0.4 : ac ? 0.45 : 0.75 + 0.25 * h(x >> 3, y >> 5, 11)]; },
  (x, y) => { const f = y >> 5, v = y & 31, c = x >> 6, g = v > 12 && v < 27 && (x & 63) > 2; return [g ? 0.8 : 0, g && h(c, f, 12) < 0.55 ? 0.35 + 0.65 * h(x >> 4, f, 13) : 0, h(c, f, 14) * 0.7, v < 3 ? 0.4 : 0.85]; },
  (x, y) => { const c = x >> 6, f = y >> 6, u = x & 63, v = y & 63, g = h(c, f, 15) < 0.2 && u > 18 && u < 46 && v > 24 && v < 40; return [g ? 0.5 : 0, g && h(c, f, 16) < 0.7 ? 0.8 : 0, h(c, f, 17) * 0.4, (u < 2 || v < 2 ? 0.35 : 0.7 + 0.3 * h(x >> 2, 3, 18)) * (0.8 + 0.2 * h(x >> 3, y >> 4, 19))]; },
  (x, y) => { const u = x & 31, r = Math.sin((u / 31) * Math.PI), v = y & 127, b = v < 6; const l = h(x >> 5, y >> 7, 20) < 0.3 && v > 60 && v < 66 && u > 12 && u < 20; return [0.15, l ? 1 : 0, 0.1, b ? 0.5 : 0.3 + 0.7 * r]; },
];
export function frontTexture() {
  const S = 256, n = FRONTS.length, d = new Uint8Array(S * S * 4 * n); let o = 0;
  for (let l = 0; l < n; l++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const p = FRONTS[l](x, y); d[o++] = p[0] * 255; d[o++] = p[1] * 255; d[o++] = p[2] * 255; d[o++] = p[3] * 255; }
  const t = new THREE.DataArrayTexture(d, S, S, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const WIDE = ['NOODLE QUASAR', 'VOLT & VINE', 'ORBIT SOAP', 'KIBO TEA', 'MOTH BANK', 'PLUM NINE', 'GLASS EEL', 'SLEEPWELL PODS', 'HALF MOON GIN', 'OSTRA LINES', 'TINY THUNDER', 'PAPER WHALE', 'DR. LANTERN', 'FOG & SONS', 'QUILL MOTORS', 'LAST MILE CO.'];
const TALL = ['NOVO', 'KIBO', 'MOTH', 'EEL', 'PLUM', 'GIN', 'PODS', 'VINE', 'HUSK', 'TONIC', 'ZINC', 'OPAL', 'YETI', 'LUX', 'BYTE', 'FIZZ'];
const FACE = '"Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';
function glyph(c, x, y, s, k) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = h(k, i, 1) * 3 | 0, b = h(k, i, 2) * 3 | 0, e = h(k, i, 3) * 3 | 0, f = h(k, i, 4) * 3 | 0; c.moveTo(x + a * s / 2, y + b * s / 2); if (h(k, i, 5) < 0.3) c.arc(x + s / 2, y + s / 2, s * 0.32, 0, 4); else c.lineTo(x + e * s / 2, y + f * s / 2); } c.stroke(); }
export function signAtlas() { // white art on black: the shader adds the color
  const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, S, S); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineCap = 'round'; c.lineJoin = 'round';
  WIDE.forEach((t, i) => { // 16 wide signs, 512x256
    const x = (i % 4) * 512, y = (i >> 2) * 256; c.save(); c.beginPath(); c.rect(x + 4, y + 4, 504, 248); c.clip(); const inv = i % 3 === 1;
    c.fillStyle = inv ? '#cfcfcf' : '#181818'; c.fillRect(x + 8, y + 8, 496, 240); c.strokeStyle = c.fillStyle = inv ? '#0c0c0c' : '#fff'; c.lineWidth = 7; c.strokeRect(x + 20, y + 20, 472, 216);
    let z = 92; c.font = `900 ${z}px ${FACE}`; const words = t.split(' '), two = words.length > 1 && t.length > 9, lines = two ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [t];
    for (const l of lines) while (c.measureText(l).width > 430) c.font = `900 ${--z}px ${FACE}`;
    lines.forEach((l, j) => c.fillText(l, x + 256, y + (two ? 82 + j * 88 : i % 2 ? 105 : 128))); if (!two && i % 2) { c.lineWidth = 6; for (let g = 0; g < 7; g++) glyph(c, x + 76 + g * 54, y + 178, 30, i * 20 + g); } c.restore();
  });
  TALL.forEach((t, i) => { // 16 tall signs, 128x512
    const x = i * 128, y = 1024; c.save(); c.beginPath(); c.rect(x + 2, y + 2, 124, 508); c.clip(); const inv = i % 4 === 2; c.fillStyle = inv ? '#c8c8c8' : '#141414'; c.fillRect(x + 4, y + 4, 120, 504); c.strokeStyle = c.fillStyle = inv ? '#0a0a0a' : '#fff'; c.lineWidth = 6; c.strokeRect(x + 11, y + 11, 106, 490);
    if (i % 3 === 0) { c.lineWidth = 9; for (let g = 0; g < 5; g++) glyph(c, x + 32, y + 40 + g * 92, 64, i * 31 + g); } else { const n = t.length, st = 460 / n; c.font = `900 ${Math.min(100, st * 0.9)}px ${FACE}`; [...t].forEach((q, j) => c.fillText(q, x + 64, y + 30 + st * (j + 0.5))); } c.restore();
  });
  for (let i = 0; i < 8; i++) { // 8 round icons, 256x256
    const X = i * 256 + 128, Y = 1536 + 128; c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(X, Y, 116, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(X, Y, 100, 0, 7); c.stroke(); c.lineWidth = 11; c.beginPath();
    if (i === 0) { c.ellipse(X - 10, Y, 58, 30, 0, 0, 7); c.moveTo(X + 45, Y); c.lineTo(X + 78, Y - 30); c.lineTo(X + 78, Y + 30); c.closePath(); }
    if (i === 1) { c.moveTo(X + 14, Y - 72); c.lineTo(X - 38, Y + 10); c.lineTo(X + 4, Y + 10); c.lineTo(X - 14, Y + 74); c.lineTo(X + 40, Y - 14); c.lineTo(X - 2, Y - 14); c.closePath(); }
    if (i === 2) { c.moveTo(X - 50, Y - 40); c.lineTo(X + 34, Y - 40); c.lineTo(X + 24, Y + 50); c.lineTo(X - 40, Y + 50); c.closePath(); c.moveTo(X + 34, Y - 24); c.arc(X + 38, Y, 24, -1.5, 1.6); }
    if (i === 3) for (let k = 0; k <= 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 34 : 78; c[k ? 'lineTo' : 'moveTo'](X + Math.cos(a) * r, Y + Math.sin(a) * r); }
    if (i === 4) { c.arc(X, Y, 42, 0, 7); c.moveTo(X + 84, Y - 20); c.ellipse(X, Y, 86, 22, -0.25, 0, 6.28); }
    if (i === 5) { c.moveTo(X, Y + 66); c.bezierCurveTo(X - 110, Y - 10, X - 40, Y - 88, X, Y - 32); c.bezierCurveTo(X + 40, Y - 88, X + 110, Y - 10, X, Y + 66); }
    if (i === 6) for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(a - 0.5) * 70, Y + Math.sin(a - 0.5) * 70, X + Math.cos(a) * 80, Y + Math.sin(a) * 80); c.quadraticCurveTo(X + Math.cos(a + 0.5) * 70, Y + Math.sin(a + 0.5) * 70, X, Y); }
    if (i === 7) { c.moveTo(X, Y + 60); c.lineTo(X - 62, Y - 40); c.lineTo(X + 62, Y - 40); c.closePath(); c.moveTo(X - 30, Y - 10); c.lineTo(X + 30, Y - 10); }
    c.stroke();
  }
  c.fillStyle = '#fff'; c.font = `900 150px ${FACE}`; c.fillText('LAST MILE', 512, 1920); // roof lettering
  c.fillStyle = '#cfcfcf'; c.fillRect(1032, 1800, 1008, 240); c.fillStyle = '#0a0a0a'; c.font = `900 120px ${FACE}`; c.fillText('OSTRAVANE', 1536, 1925);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
export const wideUV = i => [(i % 4) * 0.25, 1 - ((i >> 2) + 1) * 0.125, 0.25, 0.125];
export const tallUV = i => [i * 0.0625, 0.25, 0.0625, 0.25];
export const iconUV = i => [i * 0.125, 0.125, 0.125, 0.125];
export const ROOF_UV = [[0, 0, 0.5, 0.125], [0.504, 0.004, 0.492, 0.117]];
export function noiseTexture() { // seamless clouds
  const S = 256, d = new Uint8Array(S * S * 4), val = (x, y, p, s) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (i, j) => h((X + i) % p, (Y + j) % p, s); return (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b; };
  const worley = (x, y, p, s) => { const X = Math.floor(x), Y = Math.floor(y); let m = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = (X + i + p) % p, b = (Y + j + p) % p, dx = X + i + h(a, b, s) - x, dy = Y + j + h(a, b, s + 1) - y; m = Math.min(m, dx * dx + dy * dy); } return 1 - Math.min(1, Math.sqrt(m)); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, a = 0.57, p = 6; for (let o = 0; o < 4; o++) { v += a * worley(x / S * p, y / S * p, p, 50 + o * 2); a *= 0.5; p *= 2; } d[(y * S + x) * 4 + 3] = Math.min(255, v * 265); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 3; c++) { let v = 0, a = 0.5, p = 4 << (c > 1 ? 1 : 0); for (let o = 0; o < 5; o++) { v += a * val(x / S * p, y / S * p, p, c * 9 + o); a *= 0.5; p *= 2; } d[(y * S + x) * 4 + c] = Math.min(255, v * 263); }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
