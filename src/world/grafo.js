// Camino minimo (Dijkstra) sobre cualquier grafo con costes. No depende de la pantalla ni del mapa.
// vecinos(nodo) devuelve pares [otro nodo, coste]; los costes deben ser positivos.

// monticulo binario de minimos: prioridad y valor
function creaMonticulo() {
  const p = [], v = [];
  const sube = i => { while (i > 0) { const j = (i - 1) >> 1; if (p[j] <= p[i]) break; [p[i], p[j]] = [p[j], p[i]]; [v[i], v[j]] = [v[j], v[i]]; i = j; } };
  const baja = i => {
    for (;;) {
      const l = 2 * i + 1, r = l + 1; let m = i;
      if (l < p.length && p[l] < p[m]) m = l;
      if (r < p.length && p[r] < p[m]) m = r;
      if (m === i) break;
      [p[i], p[m]] = [p[m], p[i]]; [v[i], v[m]] = [v[m], v[i]]; i = m;
    }
  };
  return {
    get tamano() { return p.length; },
    mete(prio, valor) { p.push(prio); v.push(valor); sube(p.length - 1); },
    saca() {
      const prio = p[0], valor = v[0], ultimo = p.pop(), ultimoV = v.pop();
      if (p.length) { p[0] = ultimo; v[0] = ultimoV; baja(0); }
      return [prio, valor];
    },
  };
}

// devuelve { nodos: [origen ... destino], coste } o null si no hay camino
// "falta" (opcional): metros en linea recta desde un nodo hasta el destino. Con ella la busqueda va hacia alli en vez de
// en todas direcciones (A*); el camino sigue siendo el mejor siempre que ningun tramo cueste menos que su largo.
export function caminoMinimo(vecinos, origen, destino, { maxNodos = Infinity, falta = null } = {}) {
  if (origen === destino) return { nodos: [origen], coste: 0 };
  const dist = new Map([[origen, 0]]), previo = new Map(), cola = creaMonticulo();
  const hecho = new Set();
  cola.mete(0, origen);
  let visitados = 0;
  while (cola.tamano) {
    const n = cola.saca()[1];
    if (hecho.has(n)) continue;
    const d = dist.get(n);
    hecho.add(n);
    if (n === destino) break;
    if (++visitados > maxNodos) return null;
    for (const [m, c] of vecinos(n)) {
      const nd = d + c;
      if (nd < (dist.has(m) ? dist.get(m) : Infinity)) { dist.set(m, nd); previo.set(m, n); cola.mete(falta ? nd + falta(m) : nd, m); }
    }
  }
  if (!hecho.has(destino)) return null;
  const nodos = [destino];
  for (let n = destino; n !== origen; n = previo.get(n)) nodos.push(previo.get(n));
  return { nodos: nodos.reverse(), coste: dist.get(destino) };
}
