// Edificios genericos que pisan algo hecho a mano (circuitos, parque, atracciones, hitos, puentes): construye esas piezas
// sin navegador, las compara triangulo a triangulo con cada planta del mapa y escribe src/despeje.json y src/caminos.json.
//   node tools/bake_despeje.mjs
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function mide() {
  const r = await esbuild.build({ entryPoints: [path.join(RAIZ, 'tools/despeje_escena.js')], bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'despeje-')), f = path.join(dir, 'escena.mjs');
  fs.writeFileSync(f, r.outputFiles[0].text);
  try { return (await import(pathToFileURL(f).href)).mide(RAIZ); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { fuera, porSitio, caminos } = await mide();
  fs.writeFileSync(path.join(RAIZ, 'src/caminos.json'), JSON.stringify(caminos) + '\n');
  fs.writeFileSync(path.join(RAIZ, 'src/despeje.json'), JSON.stringify(fuera) + '\n');
  console.log(porSitio, 'total', fuera.length);
}
