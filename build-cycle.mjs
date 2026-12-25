// Bundles src/cycle into cycle.html. Never touches index.html or runner.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/cycle/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), out = readFileSync('src/cycle/page.html', 'utf8').replace('/*JS*/', () => js);
writeFileSync('cycle.html', out); console.log('cycle.html', (out.length / 1024).toFixed(0) + ' KB');
