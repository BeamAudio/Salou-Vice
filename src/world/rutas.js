// Rutas sobre la red de calles del mapa. Un tramo de sentido unico solo se recorre de su nodo "a" a su nodo "b".
import { caminoMinimo } from './grafo.js';

// vecinos para un coche: por el tramo, en su sentido; coste = longitud en metros
export function vecinosCoche(M) {
  return n => {
    const out = [];
    for (const e of M.nodes.get(n) || []) {
      if (e.a === n) out.push([e.b, e.len]);
      else if (e.b === n && !e.one) out.push([e.a, e.len]);
    }
    return out;
  };
}

export function rutaCoche(M, origen, destino, opts) {
  return caminoMinimo(vecinosCoche(M), origen, destino, opts);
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
