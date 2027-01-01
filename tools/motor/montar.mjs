// Monta el motor en dist/motor/: la pagina, dos scripts y los datos sueltos.
import * as esbuild from 'esbuild';
import fs from 'node:fs';

fs.rmSync('dist/motor', { recursive: true, force: true });
fs.mkdirSync('dist/motor', { recursive: true });
for (const [entrada, salida] of [['src/motor/main.js', 'motor.js'], ['src/motor/mundo.worker.js', 'mundo.js']])
  await esbuild.build({ entryPoints: [entrada], bundle: true, minify: true, format: 'iife', target: 'es2022', outfile: 'dist/motor/' + salida });
fs.copyFileSync('src/motor/index.html', 'dist/motor/index.html');
fs.cpSync('motor/datos', 'dist/motor/datos', { recursive: true });
const mb = fs.readdirSync('dist/motor', { recursive: true }).reduce((s, f) => { const e = fs.statSync('dist/motor/' + f); return s + (e.isFile() ? e.size : 0); }, 0) / 1e6;
console.log('dist/motor', mb.toFixed(1), 'MB');
