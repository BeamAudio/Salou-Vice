// Por donde se pasa y no puede haber nada: los dos circuitos de karts, las montañas rusas y los recorridos de las
// atracciones. Aqui no crece vegetacion, no se pone mobiliario, no aparcan coches y no hay edificios genericos.
import { PISTA, PISTITA } from '../ocio/karting.js';
import RUSAS from '../rusas.json' with { type: 'json' };
import CAMINOS from '../caminos.json' with { type: 'json' }; // lo saca tools/bake_despeje.mjs de los paseos del parque
import { cercaDe } from './via.js';

const plano = R => R.S.flatMap(q => [q.x, q.z]);
export const RECORRIDOS = (caminos = CAMINOS) => [
  [plano(PISTA), 6], [plano(PISTITA), 5],
  ...Object.values(RUSAS).map(f => [[...f, f[0], f[1]].map(n => n / 10), 3.5]),
  ...Object.values(caminos).map(c => [c, 3]),
];
export function creaOcupado(caminos) {
  const L = RECORRIDOS(caminos).map(([p, r]) => cercaDe(p, r));
  return (x, z) => L.some(f => f(x, z));
}

// el recinto del karting: la envolvente convexa de los dos circuitos, con "margen" metros de mas
export function recintoKarting(margen = 6) {
  const P = [...PISTA.S, ...PISTITA.S].map(q => [q.x, q.z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const giro = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const media = L => { const h = []; for (const p of L) { while (h.length > 1 && giro(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const H = [...media(P), ...media(P.slice().reverse())];
  const cx = H.reduce((s, p) => s + p[0], 0) / H.length, cz = H.reduce((s, p) => s + p[1], 0) / H.length;
  return H.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz); return [x + (x - cx) / l * margen, z + (z - cz) / l * margen]; });
}
