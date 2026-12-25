// Bundles src/leap into leap.html. Never touches index.html, runner.html or cycle.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/leap/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), out = readFileSync('src/leap/page.html', 'utf8').replace('/*JS*/', () => js);
writeFileSync('leap.html', out); console.log('leap.html', (out.length / 1024).toFixed(0) + ' KB');
