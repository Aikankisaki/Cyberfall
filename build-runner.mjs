// Bundles src/runner into prototype-1.html. Never touches index.html (that is build.mjs).
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/runner/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), out = readFileSync('src/runner/page.html', 'utf8').replace('/*JS*/', () => js);
writeFileSync('prototype-1.html', out); console.log('prototype-1.html', (out.length / 1024).toFixed(0) + ' KB');
