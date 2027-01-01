// Lo que el juego hace con el terreno antes de la rasante de las calles (main.js), para calcularla sobre el mismo terreno
import fs from 'node:fs';
import { ruta } from '../tests/lib/mapa.mjs';
import { aplanaVia, aplanaZona } from '../src/world/via.js';
const J = f => JSON.parse(fs.readFileSync(ruta(f), 'utf8'));
export async function previo(M) {
  const tram = J('data/tram.json').p.map(n => n / 10), puentes = J('data/puentes.json'), caminos = J('src/caminos.json');
  const { recintoKarting } = await import('../src/world/libre.js');
  aplanaZona(M, recintoKarting()); aplanaVia(M, caminos['Maranello Grand Race']); aplanaVia(M, tram);
  return { tram, puentes };
}
export function excluidos(tram, puentes) {
  const celdas = new Map(); for (let i = 2; i < tram.length; i += 2) { const ax = tram[i - 2], az = tram[i - 1], dx = tram[i] - ax, dz = tram[i + 1] - az, l = Math.hypot(dx, dz) || 1; for (let s = 0; s <= l; s += 4) { const x = ax + dx * s / l, z = az + dz * s / l, k = Math.floor(x / 32) + ',' + Math.floor(z / 32); let L = celdas.get(k); if (!L) celdas.set(k, L = []); L.push([x, z]); } }
  const cercaVia = (x, z, r) => { const a = Math.floor(x / 32), b = Math.floor(z / 32); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of celdas.get((a + i) + ',' + (b + j)) || []) if (Math.hypot(q[0] - x, q[1] - z) < r) return true; return false; };
  const puente = new Set(); for (const [, ...q] of puentes) for (let i = 2; i < q.length; i += 2) { const ax = q[i - 2], az = q[i - 1], l = Math.hypot(q[i] - ax, q[i + 1] - az) || 1; for (let s = 0; s <= l; s += 4) { const px = ax + (q[i] - ax) * s / l, pz = az + (q[i + 1] - az) * s / l; for (let a = Math.floor((px - 10) / 16); a <= Math.floor((px + 10) / 16); a++) for (let b = Math.floor((pz - 10) / 16); b <= Math.floor((pz + 10) / 16); b++) if (Math.hypot(a * 16 - px, b * 16 - pz) <= 10) puente.add(a + ',' + b); } }
  return { cercaVia, puente };
}
