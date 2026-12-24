// Colors and dressing for each layer of the city. Dressing never sticks out more than 0.6 m unless it is a collider.
const inn = s => (s === 'N' || s === 'W' ? 1 : -1), NS = s => s === 'N' || s === 'S';
const put = (b, s, face, along, d, w, hh, out, o) => { const c = face + inn(s) * out / 2; NS(s) ? b.solid(along, d, c, w, hh, out / 2, o) : b.solid(c, d, along, out / 2, hh, w, o); };
const flat = (b, s, face, along, d, w, h, o) => { const c = face + inn(s) * 0.62; put(b, s, face, along, d, w / 2 + 0.25, h / 2 + 0.25, 0.55, { col: 0x0c0f18 }); NS(s) ? b.sign(along, d, c, s, w, h, o) : b.sign(c, d, along, s, w, h, o); };
const glowOn = (b, s, face, along, d, size, col, a) => { const c = face + inn(s) * 0.9; NS(s) ? b.glow(along, d, c, size, col, a) : b.glow(c, d, along, size, col, a); };
const ICE = 0xe6f6ff; // the landing pad has its own look: white light
function pad(b, D, under) {
  const { x, z, r } = b.pad, m = r + 1.2, ink = 0x2a3550;
  b.solid(x, D + 1, z, m, 1, m, { col: 0xdbe4f0, emi: 0.3, keep: 0.8 }); if (under) b.building(x, D + 2, D + 260, z, m + 5, m + 5, { edge: 0 });
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; for (const q of [r * 0.9, r * 0.45]) b.solid(x + Math.cos(a) * q, D - 0.03, z + Math.sin(a) * q, 0.45, 0.08, q * 0.075, { col: ink, yaw: -a }); }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; b.solid(x + Math.cos(a) * r * 0.68, D - 0.03, z + Math.sin(a) * r * 0.68, r * 0.16, 0.08, 0.5, { col: ink, yaw: -a }); }
  b.solid(x, D - 0.03, z, 1.1, 0.08, 1.1, { col: ink });
  for (const s of [-1, 1]) { b.solid(x + s * m, D + 0.2, z, 0.35, 0.8, m, { col: ICE, emi: 0.9, keep: 0.8 }); b.solid(x, D + 0.2, z + s * m, m, 0.8, 0.35, { col: ICE, emi: 0.9, keep: 0.8 }); }
  for (const p of [-1, 1]) for (const q of [-1, 1]) { b.glow(x + p * m, D - 5, z + q * m, 8, ICE, 1.3); b.solid(x + p * m, D - 2.5, z + q * m, 0.3, 2.5, 0.3, { col: ICE, emi: 0.8 }); }
}
const ambient = (b, every, far) => { b.rooms.forEach((R, i) => { b.R = R; b.o = R.d0; for (const s of 'NESW') if (!R.walls.includes(s)) { const q = s === 'N' || s === 'W' ? -1 : 1, X = NS(s); for (let y = 40; y < R.d1 - R.d0; y += every) b.lane(y, X ? 'x' : 'z', (X ? R.cz + q * R.hd : R.cx + q * R.hw) + q * b.r(far, far + 90), b.r(12, 26) * (b.r() < 0.5 ? -1 : 1), b.r(26, 50), { haz: 0 }); } }); };

const crown = {
  name: 'Crown', joint: 0xf1ede6, places: [[1110, 'The Halo'], [2420, 'Glass Atrium'], [3060, 'Cloud Veil'], [4640, 'The Terminal']], walls: [0xe9e4e0, 0xcfd6e6, 0xf3ece2, 0xb9c6da], layers: [0, 0, 1], metal: 0xb8c0d4, deck: 0x59647e, neon: [0xffd27a, 0xbfe9ff, 0xffffff], holo: [0xffffff, 0xbfd8ff, 0xc9b8ff], cars: [0xf4f6ff, 0xaec2e0, 0xe8dcc4], pipes: [0x9fb0c8], setback: 7, drop: 30,
  mood: [ // five beats: violet pre-dawn, rose, first gold, cloud veil, full morning
    [0, { far: 0xff9f8a, deep: 0x4a4aa8, sun: 0xffa89c, sunI: 1.5, amb: 0x5a62c0, ambI: 0.6, n1: 0xffecc0, n2: 0xbfe9ff, neon: 0, fog: 0.00095, win: 1.2, ex: 0.95 }],
    [0.22, { far: 0xffa0a8, deep: 0x7a58b0, sun: 0xffb09a, sunI: 1.9, amb: 0x7468c4, ambI: 0.5, n1: 0xffecc0, n2: 0xbfe9ff, neon: 0, fog: 0.0010, win: 0.95, ex: 0.9 }],
    [0.45, { far: 0xffbe70, deep: 0x8a78b8, sun: 0xffc684, sunI: 2.4, amb: 0x6a7cc8, ambI: 0.46, n1: 0xffecc0, n2: 0xbfe9ff, neon: 0, fog: 0.0011, win: 0.6, ex: 0.86 }],
    [0.64, { far: 0xf0e4ee, deep: 0xc4c0e0, sun: 0xfff0dc, sunI: 1.1, amb: 0xa4b0d8, ambI: 0.75, n1: 0xffecc0, n2: 0xbfe9ff, neon: 0, fog: 0.0016, win: 0.7, ex: 0.78 }],
    [0.76, { far: 0xbfe0ff, deep: 0x6f9ad8, sun: 0xffe2b0, sunI: 2.4, amb: 0x5c8cd0, ambI: 0.5, n1: 0xffecc0, n2: 0xbfe9ff, neon: 0, fog: 0.0009, win: 0.45, ex: 0.86 }],
    [1, { far: 0xd6ecff, deep: 0x9ab8e4, sun: 0xffeccc, sunI: 2.6, amb: 0x7aa0d8, ambI: 0.5, n1: 0xffecc0, n2: 0xbfe9ff, neon: 0, fog: 0.001, win: 0.4, ex: 0.82 }]],
  sky: { kind: 0, deck: 110, c: [0x8b86c6, 0xffe6cc, 0x5a68b0] }, steamCol: 0xffffff, win: [0xbfe4ff, 0xffd9a0],
  shapes: true,
  fill: { cell: 66, reach: 7, chance: 0.4, tops: 1700, pad: 40 },
  dress(b, bl, s, face, a, c, top, bot) {
    const m = (a + c) / 2, h = (c - a) / 2, gold = 0xffe9b4;
    for (let d = top + 3; d < bot; d += b.r(26, 40)) put(b, s, face, m, d, h + 0.2, 0.55, 0.5, { col: 0xf4f1ec });
    for (let q = a + b.r(3, 8); q < c - 2; q += b.r(8, 14)) put(b, s, face, q, (top + bot) / 2, 0.35, (bot - top) / 2, 0.4, { col: b.r() < 0.3 ? 0xf0e8d4 : 0xdfe3ee });
    if (b.r() < 0.6) put(b, s, face, b.r(a + 3, c - 3), (top + bot) / 2, 0.14, (bot - top) / 2 - 4, 0.5, { col: gold, emi: 0.8 });
    for (let i = 0; i < 4; i++) { const w = b.r(3, 7), q = b.r(a + w, c - w), d = b.r(top + 10, bot - 6); put(b, s, face, q, d, w, 0.5, 0.6, { col: 0xf7f3ea }); put(b, s, face, q, d - 1, w - 0.4, 0.8, 0.5, { col: b.pick([0x4f9a6a, 0x3f8560, 0x77b06a]) }); }
    if (b.r() < 0.35) flat(b, s, face, b.r(a + 9, c - 9), b.r(top + 30, bot - 20), 14, 7, { col: 0xeaf6ff, a: 0.8 });
  },
  towerDress(b, t, d0, d1) { roof(b, t, d0, [0x4f9a6a, 0xdfe3ee, 0xb8c0d4]); for (let d = d0 + 14; d < d1; d += 34) b.solid(t.x, d, t.z, t.hx + 0.35, 0.5, t.hz + 0.35, { col: 0xf4f1ec }); for (const p of [-1, 1]) for (const q of [-1, 1]) b.solid(t.x + p * t.hx, (d0 + d1) / 2 + 1, t.z + q * t.hz, 0.4, (d1 - d0) / 2 - 1, 0.4, { col: 0xf0e8d4 }); if (t.hx > 8) b.sign(t.x, d0 - 0.12, t.z, 'U', t.hx * 1.3, t.hx * 0.33, { kind: 'roof', art: 0, col: 0xffffff, a: 0.7 }); },
  farDress(b, t, d0, d1) { for (let d = d0 + 40; d < d1; d += b.r(90, 150)) b.solid(t.x, d, t.z, t.hx + 0.7, 1.4, t.hz + 0.7, { col: 0xf4f1ec }); if (b.r() < 0.5) { b.solid(t.x, d0 - 14, t.z, t.hx * 0.55, 14, t.hz * 0.55, { col: 0xdfe3ee }); b.solid(t.x, d0 - 46, t.z, 0.5, 20, 0.5, { col: 0xdfe3ee }); b.glow(t.x, d0 - 66, t.z, 6, 0xbfe9ff, 1); } },
  bridgeDress(b, axis, off, w, d, p, q) { deckDress(b, axis, off, w, d, p, q, 0xe9eefc, 0x4f9a6a, 0xfff0cf); },
  ledgeDress(b, s, along, wall, out, w, d) { const i = inn(s); for (let k = 0; k < w / 5; k++) { const a = along + b.r(-w / 2 + 3, w / 2 - 3), o = wall + i * b.r(2, out - 3.5), z = b.r(0.8, 1.7), c = b.pick([0x4f9a6a, 0x3f8560, 0x77b06a]); b.v.leaf.push({ x: NS(s) ? a : o, y: -(d - z * 0.8), z: NS(s) ? o : a, hx: z * 1.25, hy: z * 1.1, hz: z * 1.25, col: c, yaw: b.r(3) }); } glowOn(b, s, wall + i * (out - 2), along, d - 1.5, 6, 0xfff0cf, 0.8); const o = wall + i * (out * 0.4); if (out > 12) NS(s) ? b.solid(along + w * 0.24, d - 0.1, o, w * 0.13, 0.14, out * 0.2, { col: 0x37c8f0, emi: 0.35 }) : b.solid(o, d - 0.1, along + w * 0.24, out * 0.2, 0.14, w * 0.13, { col: 0x37c8f0, emi: 0.35 }); },
  finish(b, D) { pad(b, D, true); ambient(b, 90, 40);
    b.halo(1210, 6, 0, 92, 40, 3.2, 0xf4f1ec, 0); b.halo(1214, 6, 0, 88.5, 40, 0.5, 0xffd27a, 1.4); b.halo(1240, 6, 0, 104, 44, 1.6, 0xbfe9ff, 0.5); // the Halo, a ring station around the shaft
    for (const [q, w] of [[34, 1.2], [62, 2], [96, 3], [138, 4]]) { b.halo(D + 34, b.pad.x, b.pad.z, q, 32, w, 0xf4f1ec, 0.05); b.halo(D + 33, b.pad.x, b.pad.z, q - w - 0.5, 32, 0.45, 0xffd27a, 1.3); } // the terminal: you see it from far above
    for (let i = 0; i < 44; i++) { const a = b.r(6.28), q = b.r(46, 92); b.puff(4 + Math.cos(a) * q, b.r(3090, 3240), 16 + Math.sin(a) * q, b.r(24, 40), 0xffffff, 0.26); } /* cloud veil */ for (const R of b.rooms) for (let i = 0; i < 5; i++) { const a = b.r(6.28), q = Math.max(R.hw, R.hd) + b.r(30, 110); b.puff(R.cx + Math.cos(a) * q, b.r(R.d0, R.d1), R.cz + Math.sin(a) * q, b.r(26, 52), 0xfff0ea, 0.5); } for (let i = 0; i < 26; i++) { const a = b.r(6.28), q = b.r(26, 150); b.puff(b.pad.x + Math.cos(a) * q, D + b.r(20, 80), b.pad.z + Math.sin(a) * q, b.r(26, 50), 0xfff3ea, 0.75); } },
};
function roof(b, t, d, cols) { if (t.hx > 6) { const p = b.pick([-1, 1]), q = b.pick([-1, 1]); b.solid(t.x + p * t.hx * 0.5, d - 0.9, t.z + q * t.hz * 0.6, t.hx * 0.26, 0.9, t.hz * 0.2, { col: cols[0] }); b.solid(t.x + p * t.hx * 0.5, d - 1.85, t.z + q * t.hz * 0.6, t.hx * 0.2, 0.08, t.hz * 0.14, { col: cols[1] }); b.solid(t.x - p * t.hx * 0.62, d - 3, t.z + q * t.hz * 0.6, 0.14, 3, 0.14, { col: cols[1] }); b.glow(t.x - p * t.hx * 0.62, d - 6, t.z + q * t.hz * 0.6, 3, 0xffffff, 0.8); } for (let i = 0; i < 5; i++) { const x = b.r(-t.hx + 3, t.hx - 3), z = b.r(-t.hz + 3, t.hz - 3); if (Math.abs(z) < 3) continue; const s = b.r(0.6, 1.6); b.solid(t.x + x, d - s * 0.6, t.z + z, s, s * 0.6, s * b.r(0.7, 1.6), { col: b.pick(cols) }); } }
function deckDress(b, axis, off, w, d, p, q, line, plant, lamp) {
  const X = axis === 'x', at = (a, o, y, ha, hy, ho, c) => X ? b.solid(a, y, off + o, ha, hy, ho, c) : b.solid(off + o, y, a, ho, hy, ha, c);
  for (let a = p + 4; a < q - 3; a += 8) at(a, 0, d - 0.03, 1.8, 0.05, 0.16, { col: line, emi: 0.7 });
  for (let a = p + 8; a < q - 6; a += b.r(10, 18)) { const s = b.pick([-1, 1]), o = s * (w / 2 - 2.6); if (w > 7) at(a, o, d - 0.6, b.r(1, 2.2), 0.6, 0.7, { col: plant }); X ? b.glow(a + 4, d - 1.4, off - o, 4.5, lamp, 0.7) : b.glow(off - o, d - 1.4, a + 4, 4.5, lamp, 0.7); }
}

const zone = (b, cuts) => { let i = 0; while (i < cuts.length && b.R.n >= cuts[i]) i++; return i; }; // which named district this room is in
const CY = 0x3a9cff, MG = 0xff35e6, VI = 0x8a55ff, LI = 0xffe9c4, YE = 0xffe04a, BL = 0x3f7dff;
const neon = {
  name: 'Neon Market', joint: 0x6d7aa0, places: [[200, 'Signal Row'], [990, 'Lantern Steps'], [2060, 'Koi Gate'], [3130, 'Night Kitchens']], walls: [0x353c58, 0x453f60, 0x2c3d50, 0x4b4866], layers: [2, 2, 3], metal: 0x596684, deck: 0x232a40, neon: [CY, MG, VI, LI, YE, 0xffffff, CY, MG], holo: [0xffffff, 0xb9a0ff, VI], cars: [0x8fa3c4, 0x6f5fa8, 0x4c7f96, 0xd5dcec], pipes: [0x46546e], setback: 5, drop: 26, steamCol: 0xb9b2ff, win: [0x5f9dff, 0xd6ccff], bloom: 0.95,
  mood: [
    [0, { far: 0x6a62b0, deep: 0x2a2f80, sun: 0x9a90ff, sunI: 0.35, amb: 0x4c5cb0, ambI: 0.42, n1: BL, n2: VI, neon: 0.55, fog: 0.0016, win: 0.46, ex: 1.15 }],
    [0.35, { far: 0x5a2f86, deep: 0x6a1a80, sun: 0x9a90ff, sunI: 0.12, amb: 0x5048a0, ambI: 0.36, n1: MG, n2: BL, neon: 0.75, fog: 0.0019, win: 0.42, ex: 1.25 }],
    [0.7, { far: 0x1f5a86, deep: 0x0f4f80, sun: 0x9a90ff, sunI: 0.08, amb: 0x3d58a0, ambI: 0.36, n1: CY, n2: VI, neon: 0.8, fog: 0.0019, win: 0.42, ex: 1.25 }],
    [1, { far: 0x6a3a96, deep: 0x7a2a8a, sun: 0x9a90ff, sunI: 0.1, amb: 0x5a50a8, ambI: 0.4, n1: MG, n2: CY, neon: 0.85, fog: 0.0017, win: 0.42, ex: 1.25 }]],
  sky: { kind: 1, deck: 8, c: [0x141438, 0x55307c, CY] },
  fill: { cell: 74, reach: 4, chance: 0.6, tops: 300, pad: 34 },
  dress(b, bl, s, face, a, c, top, bot) {
    const m = (a + c) / 2, h = (c - a) / 2, z = zone(b, [4, 8, 12]);
    if (z === 2) { const w = Math.min(24, h * 1.7), d = b.r(top + 40, bot - 40); flat(b, s, face, m, d, w, w, { kind: 'icon', art: 0, col: b.pick([MG, CY, 0xffffff]) }); glowOn(b, s, face, m, d, w * 0.9, MG, 0.25); } // giant koi
    if (z === 3) for (let i = 0; i < 3; i++) { const q = b.r(a + 3, c - 3), d = b.r(top + 10, bot - 6), f = face + inn(s) * 2.5; put(b, s, face, q, d, 2.6, 1.6, 0.6, { col: 0xdfe8ff, emi: 0.8 }); put(b, s, face, q, d - 2.2, 3.2, 0.2, 0.6, { col: 0x6a4aa8 }); NS(s) ? b.puff(q, d, f, b.r(5, 8), 0xcfc4ff, 0.4, 20) : b.puff(f, d, q, b.r(5, 8), 0xcfc4ff, 0.4, 20); } // kitchen hatches, steaming
    for (let d = top + 4; d < bot; d += b.r(20, 32)) { put(b, s, face, m, d, h + 0.2, 0.4, 0.5, { col: 0x39415c }); if (b.r() < 0.5) put(b, s, face, m, d + 0.75, h, 0.12, 0.4, { col: b.pick(this.neon), emi: 0.9 }); }
    if (b.r() < 0.75) put(b, s, face, b.pick([a + 1, c - 1, m]), (top + bot) / 2, 0.13, (bot - top) / 2 - 3, 0.5, { col: b.pick([CY, MG, VI, LI]), emi: 1.1 });
    for (let d = top + b.r(6, 18); d < bot - 5; d += b.r(13, 24)) {
      const k = b.r();
      if (k < 0.55) { const w = b.r(7, 13), q = b.r(a + w / 2 + 1, c - w / 2 - 1), col = b.pick(this.neon); flat(b, s, face, q, d, w, w / 2, { col, a: 0.95 }); glowOn(b, s, face, q, d, w * 1.1, col, 0.22); }
      else if (k < 0.85) { const q = b.r(a + 3, c - 3); flat(b, s, face, q, d + 5, 3.4, 13.6, { col: b.pick(this.neon), kind: 'v' }); }
      else flat(b, s, face, b.r(a + 5, c - 5), d, 7, 7, { col: b.pick(this.neon), kind: 'icon', art: Math.floor(b.r(8)) });
    }
    for (let i = 0; i < 9; i++) { const q = b.r(a + 2, c - 2), d = b.r(top + 4, bot - 4); if (b.r() < 0.5) put(b, s, face, q, d, 0.9, 0.6, 0.55, { col: 0x7a86a4 }); else { put(b, s, face, q, d, b.r(2, 4), 0.18, 0.6, { col: b.pick([0x2f7f8a, 0x6a4aa8, 0x5a6a9a, 0x4a5a94]) }); glowOn(b, s, face, q, d + 0.8, 3, b.pick([YE, CY, MG]), 0.5); } }
  },
  towerDress(b, t, d0, d1) { roof(b, t, d0, [0x596684, 0x3a4460, 0x6a5a98]); for (let d = d0 + 8; d < d1; d += 21) { b.solid(t.x, d, t.z, t.hx + 0.35, 0.4, t.hz + 0.35, { col: 0x39415c }); b.solid(t.x, d + 0.8, t.z, t.hx + 0.3, 0.12, t.hz + 0.3, { col: b.pick([CY, MG, VI]), emi: 0.9 }); } for (let d = d0 + 18; d < d1 - 6; d += 30) for (const s of 'NESW') { const f = NS(s) ? t.z - inn(s) * -t.hz : t.x + inn(s) * t.hx; if (b.r() < 0.75) flat(b, s, NS(s) ? t.z + inn(s) * t.hz : f, (NS(s) ? t.x : t.z) + b.r(-2, 2), d, 9, 4.5, { col: b.pick(this.neon) }); } if (t.hx > 7) b.sign(t.x, d0 - 0.1, t.z, 'U', t.hx * 1.35, t.hx * 0.67, { col: b.pick([CY, MG, LI]), a: 0.8 }); },
  farDress(b, t, d0, d1) { for (let d = d0 + 30; d < d1; d += b.r(50, 90)) b.solid(t.x, d, t.z, t.hx + 0.6, 0.6, t.hz + 0.6, { col: b.pick([CY, MG, VI]), emi: 0.8 }); },
  bridgeDress(b, axis, off, w, d, p, q) {
    deckDress(b, axis, off, w, d, p, q, CY, 0x5a6a9a, 0xdfe8ff); const X = axis === 'x', S = (a, o, y, ha, hy, ho, c) => X ? b.solid(a, y, off + o, ha, hy, ho, c) : b.solid(off + o, y, a, ho, hy, ha, c);
    if (w > 9) for (let a = p + 14; a < q - 12; a += b.r(9, 15)) { const o = b.pick([-1, 1]) * (w / 2 - 3.2), col = b.pick([0x2f7f8a, 0x6a4aa8, 0x5a6a9a, 0x4a5a94]); S(a, o, d - 1.1, 2.2, 0.14, 1.3, { col }); S(a, o, d - 1.25, 2.2, 0.06, 0.3, { col: 0xdfe8ff }); X ? b.glow(a, d - 0.8, off + o, 5, MG, 0.4) : b.glow(off + o, d - 0.8, a, 5, MG, 0.4); }
    const m = (p + q) / 2 + b.r(-12, 12), y = d - 0.09; if (w > 9) X ? b.sign(m, y, off, 'U', 9, 4.5, { col: b.pick([CY, MG, LI, YE]) }) : b.sign(off, y, m, 'U', 8, 4, { col: b.pick([CY, MG, LI, YE]) });
  },
  ledgeDress(b, s, along, wall, out, w, d) { const i = inn(s); for (let k = 0; k < w / 6; k++) { const a = along - w / 2 + 3 + k * 6, o = wall + i * b.r(3, out - 4), col = b.pick([0x2f7f8a, 0x6a4aa8, 0x5a6a9a, 0x4a5a94]); NS(s) ? b.solid(a, d - 1.2, o, 1.9, 0.15, 1.4, { col }) : b.solid(o, d - 1.2, a, 1.4, 0.15, 1.9, { col }); NS(s) ? b.glow(a, d - 0.7, o, 4, YE, 0.6) : b.glow(o, d - 0.7, a, 4, YE, 0.6); } const c = wall + i * out / 2; NS(s) ? b.sign(along, d - 0.09, c, 'U', Math.min(out - 5, 11) * 1.4, Math.min(out - 5, 11) * 0.7, {}) : b.sign(c, d - 0.09, along, 'U', Math.min(out - 5, 13), Math.min(out - 5, 13) / 2, {}); },
  laneDress(b, X, off, d, half, open) { if (open) return; for (const q of [-1, 1]) { const R = b.R, e = (X ? R.cx + q * R.hw : R.cz + q * R.hd) + q * 0.1; X ? b.solid(e, d, off, 0.4, 3.4, 3.6, { col: 0x05070e }) : b.solid(off, d, e, 3.6, 3.4, 0.4, { col: 0x05070e }); for (const u of [-1, 1]) X ? b.solid(e - q * 0.3, d, off + u * 3.5, 0.35, 3.5, 0.2, { col: 0xffffff, emi: 1 }) : b.solid(off + u * 3.5, d, e - q * 0.3, 0.2, 3.5, 0.35, { col: 0xffffff, emi: 1 }); } },
  roomDress(b, R) { // lanterns on cables along the corners, a little steam
    for (let i = 0; i < (zone(b, [4, 8, 12]) === 1 ? 20 : 3); i++) { const p = b.pick([-1, 1]), q = b.pick([-1, 1]), d = b.r(R.d0 + 20, R.d1 - 10), L = 9, x = R.cx + p * (R.hw - 3), z = R.cz + q * (R.hd - 3); if (!R.walls.includes(p > 0 ? 'E' : 'W') || !R.walls.includes(q > 0 ? 'S' : 'N')) continue; b.solid(x, d, z, L * 0.72, 0.05, 0.05, { col: 0x222a3a, yaw: p * q > 0 ? Math.PI / 4 : -Math.PI / 4 }); for (let k = -2; k <= 2; k++) { const c = b.pick([YE, CY, MG]), t = k * 2.2; b.glow(x + t * 0.7, d + 0.5, z - p * q * t * 0.7, 2.4, c, 1); } }
    for (let i = 0; i < 3; i++) b.puff(R.cx + b.pick([-1, 1]) * (R.hw - 1), b.r(R.d0, R.d1), R.cz + b.r(-R.hd, R.hd), b.r(5, 9), 0x9a8cff, 0.35, 16);
  },
  finish(b, D) { pad(b, D, false); const p = b.pad; b.solid(p.x, D + 5, p.z, 60, 2, 60, { col: 0x2a2f4a }); for (let i = 0; i < 34; i++) { const a = b.r(6.28), q = b.r(16, 34); b.solid(p.x + Math.cos(a) * q, D + 2, p.z + Math.sin(a) * q, 1.7, 0.2, 1.2, { col: b.pick([0x2f7f8a, 0x6a4aa8, 0x3f8560]), yaw: b.r(3) }); b.glow(p.x + Math.cos(a) * q, D + 1.4, p.z + Math.sin(a) * q, 5, b.pick([YE, CY, MG]), 0.7); } ambient(b, 60, 40); },
};
const TE = 0x4ab8ff, PG = 0xd4e4ff, PK = 0xff6ad0; // no greens here: mint must stay the safe line's own color
const under = {
  name: 'Undercity', joint: 0x8296a4, places: [[190, 'Turbine Hall'], [1220, 'Drowned Street'], [2280, 'Steam Works'], [3340, 'The Cistern']], walls: [0x5b6d6c, 0x4a5c62, 0x66706a, 0x3f5054], layers: [4, 5, 4, 5], metal: 0x5f7476, deck: 0x2b3638, neon: [TE, PG, 0x6fb6ff], holo: [TE, 0x6fb6ff, PG], cars: [0x6d8288, 0x8a9a94], pipes: [0x51617a, 0x5f6c82, 0x4a5670, 0x66708a], setback: 4, drop: 18, steamCol: 0xc6e6e0, win: [0x8fd0ff, 0xe8eeff], bloom: 0.9,
  mood: [
    [0, { far: 0x4a78a0, deep: 0x0e2236, sun: 0x9fd0ff, sunI: 0.35, amb: 0x6d8fb4, ambI: 0.45, n1: 0x6fb6ff, n2: 0x8aa4ff, neon: 0.35, fog: 0.0021, win: 0.55, ex: 1.2 }],
    [0.23, { far: 0x4a78a0, deep: 0x0e2236, sun: 0x9fd0ff, sunI: 0.35, amb: 0x6d8fb4, ambI: 0.45, n1: 0x6fb6ff, n2: 0x8aa4ff, neon: 0.35, fog: 0.0021, win: 0.55, ex: 1.2 }],
    [0.27, { far: 0x5a4a9a, deep: 0x1c1846, sun: 0xc8a8ff, sunI: 0.25, amb: 0x7468b8, ambI: 0.42, n1: PK, n2: 0x7a7cff, neon: 0.55, fog: 0.0021, win: 0.55, ex: 1.25 }],
    [0.44, { far: 0x5a4a9a, deep: 0x1c1846, sun: 0xc8a8ff, sunI: 0.25, amb: 0x7468b8, ambI: 0.42, n1: PK, n2: 0x7a7cff, neon: 0.55, fog: 0.0021, win: 0.55, ex: 1.25 }],
    [0.48, { far: 0x9db0ba, deep: 0x3c4c58, sun: 0xe8f4ff, sunI: 0.45, amb: 0x93a6b2, ambI: 0.5, n1: 0x9fc4e0, n2: 0xc8d4e0, neon: 0.2, fog: 0.0032, win: 0.55, ex: 1.05 }],
    [0.65, { far: 0x9db0ba, deep: 0x3c4c58, sun: 0xe8f4ff, sunI: 0.45, amb: 0x93a6b2, ambI: 0.5, n1: 0x9fc4e0, n2: 0xc8d4e0, neon: 0.2, fog: 0.0032, win: 0.55, ex: 1.05 }],
    [0.69, { far: 0x2f7aa8, deep: 0x083044, sun: 0xa0e0ff, sunI: 0.3, amb: 0x4a86b0, ambI: 0.48, n1: 0x3fc8ff, n2: 0x4f7cff, neon: 0.55, fog: 0.002, win: 0.55, ex: 1.25 }],
    [1, { far: 0x2f7aa8, deep: 0x083044, sun: 0xa0e0ff, sunI: 0.3, amb: 0x4a86b0, ambI: 0.48, n1: 0x3fc8ff, n2: 0x4f7cff, neon: 0.55, fog: 0.002, win: 0.55, ex: 1.25 }]],
  sky: { kind: 2, deck: 4, clip: true, c: [0x0d3c5c, TE, 0x9a8cff] },
  fill: { cell: 80, reach: 3, chance: 0.3, tops: 200, pad: 34 },
  dress(b, bl, s, face, a, c, top, bot) {
    const m = (a + c) / 2, h = (c - a) / 2, mid = (top + bot) / 2, len = (bot - top) / 2, z = zone(b, [5, 9, 13]);
    if (z === 0) flat(b, s, face, m, b.r(top + 50, bot - 50), Math.min(19, h * 1.5), Math.min(19, h * 1.5), { kind: 'icon', art: 6, col: 0x9fc4e8, a: 0.5 }); // turbine covers
    if (z === 1) { for (let i = 0; i < 5; i++) { const w = b.r(8, 13), q = b.r(a + w / 2 + 1, c - w / 2 - 1), d = b.r(top + 12, bot - 12), col = b.pick([PK, TE, 0xffffff, 0x9a8cff]); flat(b, s, face, q, d, w, w / 2, { col, a: 0.85 }); put(b, s, face, q, d + w / 4 + 1.2, w / 2, 0.2, 0.6, { col: b.pick([0x6a4aa8, 0x2f7f8a, 0x8a4a80]) }); } } // drowned shopfronts
    if (z === 1 || z === 3) for (let i = 0; i < (z === 3 ? 2 : 1); i++) { const w = b.r(2, z === 3 ? 6 : 4), q = b.r(a + w, c - w), t = b.r(top, mid); put(b, s, face, q, (t + bot) / 2, w, (bot - t) / 2, 0.6, { col: 0x9fd8ff, flow: 1 }); } // water running down the walls
    if (z === 2) for (let i = 0; i < 3; i++) { const q = b.r(a + 2, c - 2); put(b, s, face, q, b.r(top + 20, bot - 20), 2.4, 3, 0.6, { col: 0xb8c4cc }); const f = face + inn(s) * 3; NS(s) ? b.puff(q, b.r(top, bot), f, b.r(7, 12), 0xe8f0f4, 0.4, 22) : b.puff(f, b.r(top, bot), q, b.r(7, 12), 0xe8f0f4, 0.4, 22); }
    for (let d = top + 5; d < bot; d += b.r(16, 26)) put(b, s, face, m, d, h + 0.2, 0.5, 0.55, { col: 0x323c44 });
    for (let i = 0; i < 4; i++) { const q = b.r(a + 1, c - 1), r = b.r(0.35, 0.6); const p = face + inn(s) * 0.05; NS(s) ? b.vpipe(q, p, r, top, bot) : b.vpipe(p, q, r, top, bot); }
    if (b.r() < 0.6) put(b, s, face, b.r(a + 2, c - 2), mid, 0.12, len - 3, 0.5, { col: b.pick([TE, 0x6fb6ff, PG]), emi: 0.9 });
    for (let d = top + b.r(4, 12); d < bot; d += b.r(18, 30)) { const q = b.r(a + 3, c - 3); put(b, s, face, q, d, 1.6, 0.2, 0.5, { col: 0x5f8fc8, emi: 0.4 }); glowOn(b, s, face, q, d + 0.6, 6, z === 1 ? b.pick([PK, TE]) : 0x5f8fc8, 0.2); }
    for (let i = 0; i < 6; i++) put(b, s, face, b.r(a + 2, c - 2), b.r(top + 4, bot - 4), b.r(0.8, 2.6), b.r(0.6, 2), 0.55, { col: b.pick([0x4a5c62, 0x6d7f7c, 0x37484a]) });
    if (b.r() < 0.45) flat(b, s, face, b.r(a + 6, c - 6), b.r(top + 15, bot - 15), 10, 5, { col: b.pick(this.neon), a: 0.75 });
  },
  towerDress(b, t, d0, d1) { roof(b, t, d0, [0x5f7476, 0x37484a]); for (let d = d0 + 9; d < d1; d += 17) b.solid(t.x, d, t.z, t.hx + 0.4, 0.5, t.hz + 0.4, { col: 0x323c44 }); for (const s of 'NESW') for (let d = d0 + 14; d < d1; d += 34) { const f = NS(s) ? t.z + inn(s) * t.hz : t.x + inn(s) * t.hx; glowOn(b, s, f, NS(s) ? t.x : t.z, d, 7, 0x5f8fc8, 0.3); put(b, s, f, NS(s) ? t.x : t.z, d, 1.4, 0.2, 0.5, { col: 0x5f8fc8, emi: 0.5 }); } },
  bridgeDress(b, axis, off, w, d, p, q) { const X = axis === 'x', S = (a, o, y, ha, hy, ho, c) => X ? b.solid(a, y, off + o, ha, hy, ho, c) : b.solid(off + o, y, a, ho, hy, ha, c); for (let a = p + 2; a < q; a += 3) S(a, 0, d - 0.03, 0.14, 0.06, w / 2 - 2.4, { col: 0x55686a }); for (let a = p + 10; a < q - 8; a += 14) { S(a, 0, d - 0.1, 0.9, 0.1, 0.3, { col: 0xf0fff4, emi: 1 }); X ? b.glow(a, d - 1, off, 5, 0xcff4ff, 0.6) : b.glow(off, d - 1, a, 5, 0xcff4ff, 0.6); } },
  ledgeDress(b, s, along, wall, out, w, d) { const i = inn(s); { const c = wall + i * (out / 2 - 1), l = wall + i * (out + 0.1), P = (x, dd, z, hx, hh, hz) => NS(s) ? b.solid(x, dd, z, hx, hh, hz, { col: 0x9fd8ff, flow: 1 }) : b.solid(z, dd, x, hz, hh, hx, { col: 0x9fd8ff, flow: 1 }); P(along, d - 0.12, c, w / 2 - 3, 0.1, out / 2 - 2.4); for (const q of [-0.28, 0.2]) P(along + w * q, d + 17, l, w * 0.1, 14, 0.08); } /* a flooded street, spilling over its edge */ for (let k = 0; k < 5; k++) { const a = along + b.r(-w / 2 + 3, w / 2 - 3), o = wall + i * b.r(2, out - 4), q = b.r(0.8, 1.8); NS(s) ? b.solid(a, d - q * 0.6, o, q, q * 0.6, q, { col: 0x5d6c86 }) : b.solid(o, d - q * 0.6, a, q, q * 0.6, q, { col: 0x55686a }); } for (let k = -1; k <= 1; k++) { const a = along + k * w * 0.3, o = wall + i * (out - 4); NS(s) ? b.glow(a, d - 1, o, 6, PG, 0.6) : b.glow(o, d - 1, a, 6, PG, 0.6); } },
  laneDress(...a) { neon.laneDress(...a); },
  roomDress(b, R) {
    for (const p of [-1, 1]) for (const q of [-1, 1]) if (b.r() < 0.7) b.vpipe(R.cx + p * (R.hw + 0.4), R.cz + q * (R.hd + 0.4), 1.9, R.d0, R.d1);
    for (let i = 0; i < 5; i++) { const p = b.pick([-1, 1]); b.r() < 0.5 ? b.puff(R.cx + p * (R.hw - 1), b.r(R.d0, R.d1), R.cz + b.r(-R.hd, R.hd), b.r(5, 10), 0xb6d8d2, 0.28, 18) : b.puff(R.cx + b.r(-R.hw, R.hw), b.r(R.d0, R.d1), R.cz + p * (R.hd - 1), b.r(5, 10), 0xb6d8d2, 0.28, 18); }
  },
  finish(b, D) { pad(b, D, false); const p = b.pad, R = b.rooms[b.rooms.length - 1]; for (let i = 0; i < 22; i++) { const a = b.r(6.28), q = b.r(15, 34), s = b.r(1, 2.6); b.solid(p.x + Math.cos(a) * q, D + 4, p.z + Math.sin(a) * q, s, b.r(0.4, 1.6), s, { col: b.pick([0x4a5c62, 0x6d7f7c]), yaw: b.r(3) }); if (i % 2) b.glow(p.x + Math.cos(a) * q, D + 2, p.z + Math.sin(a) * q, 7, b.pick([TE, 0x6fb6ff, PG]), 0.8); } for (let i = 0; i < 8; i++) b.puff(R.cx + b.r(-28, 28), D, R.cz + b.r(-28, 28), 9, 0xb6d8d2, 0.4, 14); },
};
export const STYLES = [crown, neon, under];
export { put, flat, glowOn, pad, ambient, roof, deckDress };
