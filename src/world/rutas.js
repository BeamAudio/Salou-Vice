// Rutas sobre la red de calles del mapa. Un tramo de sentido unico solo se recorre de su nodo "a" a su nodo "b".
import { caminoMinimo } from './grafo.js';

// por donde va una bicicleta: carril bici y calles, nunca autovias ni carreteras rapidas
export const ciclable = e => e.cls === 10 || e.cls >= 3 && e.cls < 9;

// distancia en linea recta de cualquier cruce a "destino"; un pelo menos, por los redondeos de la geometria
export function recta(M, destino) {
  const P = M.posNodo ||= new Map([...M.nodes].map(([n, [e]]) => { const k = e.a === n ? 0 : e.np - 1; return [n, [e.p[2 * k], e.p[2 * k + 1]]]; })), en = n => P.get(n);
  const [x, z] = en(destino);
  return n => { const q = en(n); return Math.hypot(q[0] - x, q[1] - z) * .995; };
}

// vecinos para un coche: por el tramo, en su sentido; coste = longitud en metros (con "trafico", las calles pequenas
// cuestan mas: se cruza la ciudad por las avenidas, no por los callejones)
export function vecinosCoche(M, { desde = null, salida = null, trafico = false, bici = false } = {}) {
  const peso = e => bici ? (e.cls === 10 ? .5 : e.cls <= 4 ? 3.2 : 2.1) : !trafico ? 1 : e.cls <= 4 ? 1 : e.cls <= 6 ? 1.35 : e.cls === 7 ? 2.2 : 3.5;
  return n => {
    const out = [];
    for (const e of M.nodes.get(n) || []) {
      if (bici ? !ciclable(e) : e.cls >= 9) continue; // peatonales, carriles bici y vias: por ahi no van coches (DRIVE en map.js)
      if (e === desde && n === salida) continue; // no se empieza dando la vuelta
      if (e.a === n) out.push([e.b, e.len * peso(e)]);
      else if (e.b === n && !e.one) out.push([e.a, e.len * peso(e)]);
    }
    return out;
  };
}

// "desde": el tramo por el que llega el coche al origen, para no proponerle media vuelta
export function rutaCoche(M, origen, destino, { desde, trafico = !!desde, bici = false, ...opts } = {}) {
  return caminoMinimo(vecinosCoche(M, { desde, salida: origen, trafico, bici }), origen, destino, { falta: recta(M, destino), ...opts });
}

// al cruzar el nodo, la ruta sigue desde el siguiente; si el coche se sale de ella, o llega al final, se olvida
export function avanzaRuta(ruta, nodo) {
  if (!ruta) return null;
  const i = ruta.indexOf(nodo);
  if (i < 0) return null;
  const resto = ruta.slice(i + 1);
  return resto.length ? resto : null;
}

// ---- a pie: en ambos sentidos, sin autovias ni carriles bici (clases < 3 y 10, como al caminar en sim.next)
export const andable = e => e.cls >= 3 && e.cls !== 10 && e.cls <= 15;
export function vecinosPie(M) {
  return n => {
    const out = [];
    for (const e of M.nodes.get(n) || []) {
      if (!andable(e)) continue;
      const coste = e.len * (e.cls <= 4 ? 1.35 : 1); // se evitan un poco las avenidas
      if (e.a === n) out.push([e.b, coste]);
      else if (e.b === n) out.push([e.a, coste]);
    }
    return out;
  };
}
export function rutaPie(M, origen, destino, opts) {
  return caminoMinimo(vecinosPie(M), origen, destino, opts);
}
