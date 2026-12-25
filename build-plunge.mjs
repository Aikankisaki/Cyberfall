// Bundles src/plunge into prototype-4.html. Never touches index.html or the other prototypes.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/plunge/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), out = readFileSync('src/plunge/page.html', 'utf8').replace('/*JS*/', () => js);
writeFileSync('prototype-4.html', out); console.log('prototype-4.html', (out.length / 1024).toFixed(0) + ' KB');
