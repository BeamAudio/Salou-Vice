import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { b91 } from './tools/b91.mjs';
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const pueblo = () => gzipSync(JSON.stringify({ bus: json('data/bus.json'), tram: json('data/tram.json'), puentes: json('data/puentes.json'), lugares: json('data/lugares.json') }), { level: 9 });
const opciones = { entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', charset: 'utf8', legalComments: 'inline' };
const r = await esbuild.build(opciones);
// la copia con fotos aereas dentro lleva las fachadas en menor resolucion, para que quepan mas teselas
const ligero = { name: 'fotos-ligeras', setup(b) { b.onResolve({ filter: /fotos_datos\.js$/ }, a => ({ path: a.resolveDir + '/fotos_datos_lite.js' })); } };
const rl = fs.existsSync('src/fotos_datos_lite.js') ? await esbuild.build({ ...opciones, plugins: [ligero] }) : r;
const monta = (bundle, mosaico) => fs.readFileSync('src/index.html', 'utf8')
  .replace('/*PORTADA*/', () => fs.readFileSync('data/portada.jpg').toString('base64'))
  .replace('/*MOSAICO*/', () => b91(fs.readFileSync('data/' + mosaico)))
  .replace('/*MAP*/', () => b91(fs.readFileSync('data/map.bin.gz')))
  .replace('/*LOOK*/', () => b91(fs.readFileSync('data/look.bin.gz')))
  .replace('/*VEG*/', () => b91(fs.readFileSync('data/veg.bin.gz')))
  .replace('/*DET*/', () => b91(fs.readFileSync('data/det.bin.gz')))
  .replace('/*SUELO*/', () => b91(fs.readFileSync('data/suelo.bin.gz')))
  .replace('/*RASA*/', () => b91(fs.readFileSync('data/rasante.bin.gz')))
  .replace('/*VEH*/', () => b91(fs.readFileSync('data/veh.bin.gz')))
  .replace('/*PEOPLE*/', () => b91(fs.readFileSync('data/people.bin.gz')))
  .replace('/*PUEBLO*/', () => b91(pueblo()))
  .replace('/*TEXS*/', () => JSON.stringify(Object.fromEntries(fs.readdirSync('data/tex').map(f => [f.slice(0, -5), b91(fs.readFileSync('data/tex/' + f))]))))
  .replace('/*FACES*/', () => JSON.stringify(Object.fromEntries(fs.readdirSync('data/people').map(f => [f.slice(0, -5), b91(fs.readFileSync('data/people/' + f))]))))
  .replace('/*BUNDLE*/', () => bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
const html = monta(r, 'mosaico.jpg'), htmlLigero = monta(rl, 'mosaico_peq.jpg');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
fs.writeFileSync('dist/ligero.html', htmlLigero); // base de la version compacta (tools/compacto.mjs)
// archivos PWA (manifiesto, iconos y service worker sellado con la huella del build)
const pwaVer = createHash('sha256').update(html).digest('hex').slice(0, 12);
if (fs.existsSync('src/pwa/manifest.webmanifest')) fs.copyFileSync('src/pwa/manifest.webmanifest', 'dist/manifest.webmanifest');
if (fs.existsSync('src/pwa/sw.js')) fs.writeFileSync('dist/sw.js', fs.readFileSync('src/pwa/sw.js', 'utf8').replace('/*PWA_VER*/', pwaVer));
if (fs.existsSync('data/pwa')) {
  fs.mkdirSync('dist/icons', { recursive: true });
  for (const f of fs.readdirSync('data/pwa')) if (f.endsWith('.png')) fs.copyFileSync('data/pwa/' + f, 'dist/icons/' + f);
}
console.log('dist/index.html', (html.length / 1e6).toFixed(2), 'MB', 'pwa:' + pwaVer);
// variante para sitios que bloquean descargas externas: fotos aereas de las zonas urbanas dentro del archivo
if (fs.existsSync('data/tiles.json')) {
  // las teselas vienen ordenadas de mas a menos edificios: entran las que caben en 16 MiB
  const T = JSON.parse(fs.readFileSync('data/tiles.json', 'utf8')), L = {}; let left = 16.72e6 - Buffer.byteLength(htmlLigero), n = 0;
  for (const k in T) { const t = b91(Buffer.from(T[k], 'base64')); left -= t.length + k.length + 6; if (left < 0) break; L[k] = t; n++; }
  const p = htmlLigero.replace(/window\.SV_ORTHO='[^']*'/, () => "window.SV_ORTHO='';window.SV_TILES=" + JSON.stringify(L).replace(/</g, '\\u003c')); console.log('fotos aereas dentro:', n, 'de', Object.keys(T).length);
  fs.mkdirSync('dist/preview', { recursive: true }); fs.writeFileSync('dist/preview/index.html', p); console.log('dist/preview/index.html', (Buffer.byteLength(p) / 1e6).toFixed(2), 'MB');
}
