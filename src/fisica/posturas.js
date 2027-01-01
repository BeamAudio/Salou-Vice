// Las posturas de quien esta lejos salen del mismo andar por reglas que usan los de cerca (paso.js): se hace andar a un
// cuerpo de prueba una vez, al cargar, y se guarda un ciclo de quieto, andando y corriendo. No hay animaciones grabadas.
import { creaAndante } from './paso.js';

export const ANDA = 1.35, CORRE = 4.2;
const DT = 1 / 120;

// un fotograma: cada parte respecto al punto del suelo donde esta la persona
const toma = (g, z) => Object.fromEntries(Object.entries(g.cuerpos).map(([n, c]) => [n, { p: { x: c.p.x, y: c.p.y, z: c.p.z - z }, q: { ...c.q } }]));
const mezcla = (a, b, k) => Object.fromEntries(Object.keys(a).map(n => {
  const A = a[n], B = b[n], s = A.q.x * B.q.x + A.q.y * B.q.y + A.q.z * B.q.z + A.q.w * B.q.w < 0 ? -1 : 1, q = {}; let l = 0;
  for (const e of ['x', 'y', 'z', 'w']) { q[e] = A.q[e] * (1 - k) + B.q[e] * k * s; l += q[e] * q[e]; } l = Math.sqrt(l); for (const e in q) q[e] /= l;
  return [n, { p: { x: A.p.x + (B.p.x - A.p.x) * k, y: A.p.y + (B.p.y - A.p.y) * k, z: A.p.z + (B.p.z - A.p.z) * k }, q }];
}));

function ciclo(v, N) {
  const g = creaAndante(0); let z = 0, antes = 0; const F = [], cruces = [];
  for (let i = 0; i < 9 / DT; i++) {
    z += v * DT; g.actualiza(DT, { x: 0, z, h: 0, v }, () => 0); if (i * DT < 4) continue;
    F.push(toma(g, z)); const d = g.cuerpos.piernaI.p.z - g.cuerpos.piernaD.p.z; if (antes < 0 && d >= 0) cruces.push(F.length - 1); antes = d; // la pierna izquierda adelanta a la derecha
  }
  // un ciclo entero, repartido en N posturas; las ultimas se funden con el principio para que el bucle no de tirones
  const a = cruces[0], n = (cruces[cruces.length - 1] - a) / (cruces.length - 1), en = u => { const s = a + u * n, i = Math.floor(s); return mezcla(F[i], F[i + 1] || F[i], s - i); };
  const L = Array.from({ length: N }, (_, k) => { const u = k / N, p = en(u), w = Math.max(0, (u - .85) / .15); return w ? mezcla(p, en(u - 1 + 1e-9 < 0 && a + (u - 1) * n < 0 ? 0 : u - 1), w) : p; });
  return { posturas: L, avance: v * n * DT };
}

let hechas = null;
// { quieto, anda, corre }: { posturas: [{ parte: { p, q } }], avance: metros por ciclo }
export function posturas() {
  if (hechas) return hechas;
  const g = creaAndante(0), Q = []; for (let i = 0; i < 8 / DT; i++) { g.actualiza(DT, { x: 0, z: 0, h: 0, v: 0 }, () => 0); if (i * DT >= 2 && i % 60 === 0) Q.push(toma(g, 0)); }
  return hechas = { quieto: { posturas: Q, avance: 0 }, anda: ciclo(ANDA, 24), corre: ciclo(CORRE, 20) };
}
