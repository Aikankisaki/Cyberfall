// Contact sheet: node tests/sheet.mjs out.jpg cols width file...
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { basename } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'); const [out, cols, w, ...files] = process.argv.slice(2);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: cols * (+w + 4), height: 100 } });
await p.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:4px">${files.map(f => `<div style="font:12px sans-serif;color:#fff"><img width="${w}" src="data:image/png;base64,${readFileSync(f).toString('base64')}"><br>${basename(f)}</div>`).join('')}`);
await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 82 }); await b.close();
