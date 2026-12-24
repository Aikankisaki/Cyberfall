// Drives the real game in the installed Chrome and saves pictures.
// node tests/play.mjs level=1 bot=cautious size=1280x720 at=5,12,20 frames=6 gap=0.2 out=dir [keys=ArrowLeft@2-3.5,Space@6-7] [q=high]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const a = Object.fromEntries(process.argv.slice(2).map(s => s.split(/=(.*)/s))), [w, h] = (a.size || '1280x720').split('x').map(Number);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h } }); let errs = 0; p.on('console', m => { if (m.type() === 'error') { errs++; console.log('console error:', m.text()); } }); p.on('pageerror', e => { errs++; console.log('page error:', e.message); });
const url = a.url || pathToFileURL(process.cwd() + '/index.html').href;
await p.goto(`${url}?test=1&level=${a.level || 1}${a.bot ? '&bot=' + a.bot : ''}${a.q ? '&q=' + a.q : ''}`); await p.waitForFunction('window.__game');
const out = a.out || 'tests/out/play'; mkdirSync(out, { recursive: true });
await p.evaluate(l => { __game.manual = true; __game.start(l); }, (a.level || 1) - 1);
const keys = (a.keys || '').split(',').filter(Boolean).map(k => { const [c, t] = k.split('@'), [s, e] = t.split('-').map(Number); return { c, s, e, on: false }; });
const at = (a.at || '3,10,20,30,45,60').split(',').map(Number), n = +(a.frames || 1), gap = +(a.gap || 0.2); let t = 0;
const to = async T => { while (t < T - 1e-6) { let nx = T; for (const k of keys) { if (!k.on && k.s <= t + 1e-6 && t < k.e) { await p.keyboard.down(k.c); k.on = true; } if (k.on && k.e <= t + 1e-6) { await p.keyboard.up(k.c); k.on = false; } for (const x of [k.s, k.e]) if (x > t + 1e-6 && x < nx) nx = x; } await p.evaluate(d => __game.go(d), nx - t); t = nx; } };
for (const T of at) for (let i = 0; i < n; i++) { await to(T + i * gap); const f = `${out}/L${a.level || 1}_${a.bot || 'keys'}_${T.toFixed(1).padStart(4, '0')}s${n > 1 ? '_f' + i : ''}.png`; await p.screenshot({ path: f }); }
console.log(JSON.stringify(await p.evaluate(() => { const s = __game.sim; return { state: s.state, time: +s.time.toFixed(1), depth: Math.round(s.depth), score: Math.round(s.score), crashes: s.crashes }; })), 'errors', errs, '->', out);
await b.close();
