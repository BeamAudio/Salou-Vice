// node tools/veh/ver.mjs modelo.bin.gz nombre salida.png [json de opciones]
import { build } from 'esbuild'; import fs from 'fs'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [bin, nom, out, opt = '{}'] = process.argv.slice(2);
const js = (await build({ entryPoints: [new URL('./visor.js', import.meta.url).pathname], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error') err.push(m.text().slice(0, 300)); });
await p.setContent('<body style="margin:0"><canvas id=c></canvas></body>'); await p.addScriptTag({ content: js });
const r = await p.evaluate(([b64, n, o]) => window.ver(b64, n, o), [fs.readFileSync(bin).toString('base64'), nom, JSON.parse(opt)]);
await p.screenshot({ path: out }); console.log(JSON.stringify(r), err.join('\n')); await b.close();
