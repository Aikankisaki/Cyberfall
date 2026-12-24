import { build } from 'esbuild';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = existsSync('src/style.css') ? readFileSync('src/style.css', 'utf8') : '';
const page = readFileSync('src/page.html', 'utf8');
const out = page.replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
writeFileSync('index.html', out);
console.log('index.html', (out.length / 1024).toFixed(0) + ' KB');
