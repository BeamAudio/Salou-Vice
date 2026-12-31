// Carga el mapa real (data/map.bin.gz) en Node, igual que la pagina, sin navegador
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const ruta = p => path.join(RAIZ, p);

export async function cargaMapa() {
  const { b91 } = await import(pathToFileURL(ruta('tools/b91.mjs')).href);
  const { loadMap } = await import(pathToFileURL(ruta('src/map.js')).href);
  return loadMap(b91(fs.readFileSync(ruta('data/map.bin.gz'))), {});
}
