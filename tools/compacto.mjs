// Genera dist/salou-vice-10mb.html a partir de dist/ligero.html (fachadas en resolucion ligera): imagenes en AVIF y todo junto en un paquete xz.
// Uso: node build.mjs && node tools/compacto.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import * as esbuild from 'esbuild';
import { b91 } from './b91.mjs';

const AB = []; for (let c = 33; c < 127; c++) if (c !== 34 && c !== 60 && c !== 92) AB.push(String.fromCharCode(c));
function lee(s) {
  const out = []; let b = 0, n = 0, v = -1;
  for (const ch of s) { const d = AB.indexOf(ch); if (d < 0) continue; if (v < 0) { v = d; continue; } v += d * 91; b |= v << n; n += (v & 8191) > 88 ? 13 : 14; do { out.push(b & 255); b >>>= 8; n -= 8; } while (n > 7); v = -1; }
  if (v >= 0) out.push((b | v << n) & 255);
  return Buffer.from(out);
}
const avif = (buf, q) => execFileSync('python3', ['-I', 'tools/avif.py', String(q)], { input: buf, maxBuffer: 1 << 26 });

let html = fs.readFileSync('dist/ligero.html', 'utf8');
const partes = [];
for (const id of ['map', 'look', 'veg', 'det', 'suelo', 'veh', 'people', 'pueblo']) {
  const re = new RegExp(`(<script type="application/octet-stream" id="${id}">)([^<]*)(</script>)`);
  html = html.replace(re, (_, a, d, z) => { partes.push(['gz', id, '', gunzipSync(lee(d))]); return a + z; });
}
for (const id of ['texs', 'faces']) {
  const re = new RegExp(`(<script type="application/json" id="${id}">)([^<]*)(</script>)`);
  html = html.replace(re, (_, a, d, z) => { for (const [k, v] of Object.entries(JSON.parse(d))) partes.push(['img', id, k, avif(lee(v), k === 'facm' || k === 'leaf' || k === 'pine' ? 72 : id === 'faces' ? 55 : 49)]); return a + z; });
}
const ini = html.lastIndexOf('<script>', html.indexOf('</script>', html.indexOf('id="faces"') + 40) + 20), fin = html.lastIndexOf('</script>');
let codigo = html.slice(ini + 8, fin);
codigo = codigo.replace(/data:image\/jpeg;base64,([A-Za-z0-9+/=]{2000,})/g, (_, d) => 'data:image/avif;base64,' + avif(Buffer.from(d, 'base64'), 52).toString('base64'));
partes.push(['js', '', '', Buffer.from(codigo.replace(/<\\\/script/gi, '</script'))]);

const indice = Buffer.from(JSON.stringify(partes.map(([t, id, k, d]) => [t, id, k, d.length]))), largo = Buffer.alloc(4); largo.writeUInt32LE(indice.length);
const todo = Buffer.concat([largo, indice, ...partes.map(p => p[3])]);
const xz = execFileSync('xz', ['--check=crc32', '--lzma2=preset=9e,dict=1MiB', '-c'], { input: todo, maxBuffer: 1 << 28 });
const cargador = (await esbuild.build({ entryPoints: ['tools/cargador.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020' })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const texto = b91(xz), salida = html.slice(0, ini) + '<script type="application/octet-stream" id="paquete" data-n="' + texto.length + '">' + texto + '</script>\n<script>' + cargador + '</script>' + html.slice(fin + 9);
fs.writeFileSync('dist/salou-vice-10mb.html', salida);
console.log('dist/salou-vice-10mb.html', Buffer.byteLength(salida), 'bytes');
for (const [t, id, k, d] of partes) if (t !== 'img') console.log(' ', t, id, (d.length / 1e6).toFixed(2), 'MB sin comprimir');
