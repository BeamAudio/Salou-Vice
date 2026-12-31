// Presupuesto de tamano: el juego sigue siendo un solo HTML y no puede crecer sin que se note
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIMITE = 28e6; // bytes (subido de 22 a 28 MB para meter el motor de fisica Rapier)
const archivo = path.join(raiz, 'dist/index.html');

if (!fs.existsSync(archivo)) {
  console.error('falta dist/index.html: ejecuta npm run build');
  process.exit(1);
}
const bytes = fs.statSync(archivo).size;
console.log(`dist/index.html ${(bytes / 1e6).toFixed(2)} MB (limite ${LIMITE / 1e6} MB)`);
if (bytes > LIMITE) {
  console.error('se pasa del presupuesto de tamano');
  process.exit(1);
}
