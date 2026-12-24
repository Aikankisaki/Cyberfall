// The real GitHub Pages site in the installed Chrome. node tests/live.mjs https://<owner>.github.io/<repo>/
import { createRequire } from 'node:module'; import { createHash } from 'node:crypto'; import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), url = process.argv[2]; let bad = 0; const ok = (p, t) => { console.log(`${p ? 'PASS' : 'FAIL'} ${t}`); if (!p) bad++; };
const sha = b => createHash('sha256').update(b).digest('hex'), server = process.env.HTTPS_PROXY;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', ...(server ? { proxy: { server } } : {}) }); console.log('Chrome', b.version(), url);
for (const [w, h, phone] of [[1280, 720, 0], [844, 390, 1]]) {
  const n = `${w}x${h}`, c = await b.newContext({ viewport: { width: w, height: h }, permissions: ['accelerometer', 'gyroscope', 'magnetometer'], ...(phone ? { hasTouch: true, isMobile: true } : {}) }), p = await c.newPage(), errs = [], reqs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (!/^(data|blob):/.test(r.url())) reqs.push(`${r.status()} ${r.url()}`); });
  const r = await p.goto(url, { timeout: 60000 }), body = await r.body(); ok(r.status() === 200, `${n}: site answers ${r.status()}, served by ${r.headers().server}`);
  ok(sha(body) === sha(readFileSync('index.html')), `${n}: it is exactly the tested index.html (${sha(body).slice(0, 12)})`); ok(await p.evaluate(() => isSecureContext), `${n}: secure page, so a phone may share tilt`);
  await p.waitForSelector('#go'); await p.waitForTimeout(1500);
  if (phone) { const cdp = await c.newCDPSession(p); await cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: 0, gamma: -38 }); await p.tap('#t-tilt'); await p.waitForTimeout(1500); const m = await p.textContent('#t-msg'); ok(m === 'Tilt is on.', `${n}: Enable tilt -> "${m}" (simulated sensor)`); await p.tap('#go'); } else await p.click('#go');
  const score = () => p.evaluate(() => +document.querySelector('#score').textContent.replace(/,/g, '')); await p.waitForFunction(() => +document.querySelector('#score').textContent.replace(/,/g, '') > 0, null, { timeout: 60000 }); const a = await score(); await p.waitForTimeout(3000); const z = await score(); ok(z > a, `${n}: a dive starts and the score climbs (${a} -> ${z})`);
  for (const l of [1, 2, 3]) { await p.goto(`${url}?test=1&level=${l}&bot=cautious`); await p.waitForFunction('window.__game'); const e = await p.evaluate(l => { const g = __game; g.manual = true; g.start(l - 1); for (let t = 0; t < 100 && g.sim.state !== 'landed'; t += 1) g.go(1); return { s: g.sim.state, t: g.sim.time.toFixed(1), score: Math.round(g.sim.score) }; }, l); ok(e.s === 'landed', `${n}: level ${l} flown to the landing pad (${e.t} s, score ${e.score}, fast-forwarded)`); }
  ok(!errs.length, `${n}: ${errs.length} console errors ${errs.join(' | ')}`); ok(reqs.every(x => x.includes(url)), `${n}: nothing loaded from other sites (${[...new Set(reqs.map(x => x.split('?')[0]))].join(', ')})`); await c.close();
}
await b.close(); console.log(bad ? `${bad} FAILED` : 'live site OK'); process.exit(bad ? 1 : 0);
