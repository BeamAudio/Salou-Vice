// Red peatonal: cada lado de cada calle es una acera. En cada cruce las aceras vecinas se unen doblando la esquina
// (sin pisar la calzada) y los dos lados de una misma calle se unen por un paso de peatones (con su coste de espera).
import { caminoMinimo } from './grafo.js';
import { andable, recta } from './rutas.js';
import { aceraMala } from '../pisar.js';

const PASO = 14; // metros de mas que "cuesta" cruzar: esperar y mirar

export function creaAceras(M) {
  const nudos = new Map();
  // enlaces dentro de un cruce: "tramo:lado" -> [[otra, coste, cruza]]
  function cruce(n) {
    let g = nudos.get(n); if (g) return g;
    nudos.set(n, g = new Map());
    const L = [];
    for (const e of M.nodes.get(n) || []) {
      if (!andable(e)) continue;
      const desdeA = e.a === n, q = M.at(e, desdeA ? Math.min(2, e.len / 2) : Math.max(e.len - 2, e.len / 2));
      const ux = desdeA ? q.dx : -q.dx, uz = desdeA ? q.dz : -q.dz;
      // lado de la calle que mira hacia donde crece el angulo (el otro es el contrario)
      const s = q.mx * uz - q.mz * ux >= 0 ? 1 : -1;
      L.push({ i: e.i, a: Math.atan2(ux, uz), s, hw: e.hw, peatonal: e.cls >= 11 });
    }
    L.sort((p, q) => p.a - q.a);
    const une = (p, q, coste, cruza) => {
      if (!g.has(p)) g.set(p, []); if (!g.has(q)) g.set(q, []);
      g.get(p).push([q, coste, cruza]); g.get(q).push([p, coste, cruza]);
    };
    L.forEach((t, k) => {
      const v = L[(k + 1) % L.length];
      une(`${t.i}:${t.s}`, `${v.i}:${-v.s}`, t.hw + v.hw, false); // la esquina entre las dos calles
      une(`${t.i}:1`, `${t.i}:-1`, t.hw * 2 + (t.peatonal ? 0 : PASO), !t.peatonal);
    });
    return g;
  }
  // camino por las aceras desde el final del tramo e (nodo n, lado lado) hasta el cruce destino.
  // Devuelve los tramos a andar: { e, dir, side, cruza } (cruza: antes de entrar hay que cruzar la calzada)
  function ruta(n, e, lado, destino, { maxNodos = 2500 } = {}) {
    const vecinos = k => {
      if (k === 'meta') return [];
      const [nodo, i, s] = k.split('|'), nd = nodos.get(nodo), t = M.E[+i], out = [];
      if (nd === destino) out.push(['meta', .01]);
      // a lo largo de la acera
      const otro = t.a === nd ? t.b : t.a;
      nodos.set(String(otro), otro);
      out.push([`${otro}|${i}|${s}`, t.len * (aceraMala(M, t, +s) ? 6 : 1)]);
      // dentro del cruce
      for (const [destinoLado, coste] of cruce(nd).get(`${i}:${s}`) || []) out.push([`${nodo}|${destinoLado.replace(':', '|')}`, coste + .1]);
      return out;
    };
    const nodos = new Map([[String(n), n]]), lejos = recta(M, destino);
    const r = caminoMinimo(vecinos, `${n}|${e.i}|${lado}`, 'meta', { maxNodos, falta: k => k === 'meta' ? 0 : lejos(nodos.get(k.slice(0, k.indexOf('|')))) });
    if (!r) return null;
    const pasos = [];
    let cruza = false;
    for (let k = 0; k + 2 < r.nodos.length; k++) {
      const [na, ia, sa] = r.nodos[k].split('|'), [nb, ib, sb] = r.nodos[k + 1].split('|');
      if (na === nb) { // cambio de acera en el cruce
        if (cruce(nodos.get(na)).get(`${ia}:${sa}`).some(([q, , c]) => c && q === `${ib}:${sb}`)) cruza = true;
        continue;
      }
      const t = M.E[+ia];
      pasos.push({ e: t, dir: t.a === nodos.get(na) && String(t.a) === na ? 1 : -1, side: +sa, cruza });
      cruza = false;
    }
    return pasos;
  }
  return { ruta, cruce, indice: e => e.i };
}
