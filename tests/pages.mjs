// Loads the game the way GitHub Pages will: only the committed files, under /<repo>/, over http, nothing else reachable.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright'), rev = process.argv[2] || 'HEAD', git = (...a) => execFileSync('git', a, { maxBuffer: 1e8 });
const files = new Set(git('ls-tree', '-r', '--name-only', rev).toString().trim().split('\n')), served = []; let bad = 0; const ok = (p, t) => { console.log(`${p ? 'PASS' : 'FAIL'} ${t}`); if (!p) bad++; };
ok(files.has('index.html') && files.has('.nojekyll'), `index.html and .nojekyll are in the top folder of commit ${git('rev-parse', '--short', rev).toString().trim()}`);
const type = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', md: 'text/markdown' };
const srv = createServer((q, s) => { const u = new URL(q.url, 'http://x').pathname; if (u === '/Cyberfall') { s.writeHead(301, { location: '/Cyberfall/' }); served.push('301 ' + u); return s.end(); }
  const f = u.startsWith('/Cyberfall/') ? u.slice(11) || 'index.html' : null; if (f && files.has(f)) { served.push('200 ' + u); s.writeHead(200, { 'content-type': type[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); s.end(git('show', `${rev}:${f}`)); } else { served.push('404 ' + u); s.writeHead(404); s.end(); } });
await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for (const [w, h, phone] of [[1280, 720, 0], [844, 390, 1]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, ...(phone ? { hasTouch: true, isMobile: true } : {}) }), p = await c.newPage(), errs = [], out = []; served.length = 0;
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) out.push(r.url()); });
  const r = await p.goto(base + '/Cyberfall'); ok(r.status() === 200 && p.url() === base + '/Cyberfall/', `${w}x${h}: ${p.url().replace(base, 'https://<owner>.github.io')} answers ${r.status()}`);
  await p.waitForSelector('#go'); await (phone ? p.tap('#go') : p.click('#go')); await p.waitForFunction(() => document.querySelector('#score') && +document.querySelector('#score').textContent.replace(/,/g, '') > 0, null, { timeout: 60000 });
  await p.waitForTimeout(3000); ok(true, `${w}x${h}: dive started and is scoring (${await p.textContent('#score')})`); ok(!errs.length, `${w}x${h}: ${errs.length} console errors ${errs.join(' | ')}`);
  ok(!out.length, `${w}x${h}: ${out.length} requests to other sites`); ok(!served.some(x => x.startsWith('404') && !x.includes('favicon')), `${w}x${h}: files asked for: ${served.join(', ')}`); await c.close();
}
await b.close(); srv.close(); console.log(bad ? `${bad} FAILED` : 'pages OK'); process.exit(bad ? 1 : 0);
