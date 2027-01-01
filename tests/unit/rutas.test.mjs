import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caminoMinimo } from '../../src/world/grafo.js';
import { cargaMapa } from '../lib/mapa.mjs';
import { azar } from '../lib/azar.mjs';
import { rutaCoche, vecinosCoche, avanzaRuta } from '../../src/world/rutas.js';

// grafo pequeno a mano: el camino barato da la vuelta
const grafo = { a: [['b', 1], ['c', 4]], b: [['c', 2], ['d', 6]], c: [['d', 3]], d: [], e: [] };
const vec = n => grafo[n] || [];

test('camino minimo: elige el camino barato, no el directo', () => {
  const r = caminoMinimo(vec, 'a', 'd');
  assert.deepEqual(r.nodos, ['a', 'b', 'c', 'd']);
  assert.equal(r.coste, 6);
});

test('camino minimo: sin camino devuelve null; el mismo punto da coste 0', () => {
  assert.equal(caminoMinimo(vec, 'd', 'a'), null);
  assert.deepEqual(caminoMinimo(vec, 'a', 'a'), { nodos: ['a'], coste: 0 });
});

test('camino minimo: un limite de nodos corta la busqueda', () => {
  assert.equal(caminoMinimo(vec, 'a', 'd', { maxNodos: 1 }), null);
});

const M = await cargaMapa();

test('rutas en la red de calles: caminos reales entre cruces, con costes que suman', () => {
  const r = azar(11), nodos = [...M.nodes.keys()];
  let encontrados = 0;
  for (let k = 0; k < 25; k++) {
    const a = nodos[Math.floor(r() * nodos.length)], b = nodos[Math.floor(r() * nodos.length)];
    const ruta = rutaCoche(M, a, b);
    if (!ruta) continue;
    encontrados++;
    const vec = vecinosCoche(M);
    let suma = 0;
    for (let i = 0; i + 1 < ruta.nodos.length; i++) {
      // puede haber varios tramos entre los mismos cruces: cuenta el mas corto, como la busqueda
      const pasos = vec(ruta.nodos[i]).filter(([m]) => m === ruta.nodos[i + 1]);
      assert.ok(pasos.length, `tramo no permitido entre ${ruta.nodos[i]} y ${ruta.nodos[i + 1]}`);
      suma += Math.min(...pasos.map(([, c]) => c));
    }
    assert.ok(Math.abs(suma - ruta.coste) < 1e-6, `coste ${suma} y ${ruta.coste}`);
  }
  assert.ok(encontrados >= 10, `rutas encontradas: ${encontrados}`);
});

test('rutas: un sentido unico no se recorre al reves', () => {
  const e = [...M.E].find(x => x.one && x.a !== x.b);
  assert.ok(e, 'hay sentidos unicos en el mapa');
  const atras = vecinosCoche(M)(e.b).filter(([m, c]) => m === e.a && c === e.len);
  assert.equal(atras.length, 0, 'no se puede volver por el tramo de sentido unico');
});

test('avanzaRuta: al cruzar el nodo, la ruta sigue por el siguiente', () => {
  assert.deepEqual(avanzaRuta(['a', 'b', 'c'], 'a'), ['b', 'c']);
  assert.deepEqual(avanzaRuta(['a', 'b', 'c'], 'b'), ['c']);
});

test('avanzaRuta: al llegar al final o salirse de la ruta se olvida', () => {
  assert.equal(avanzaRuta(['a', 'b'], 'b'), null);
  assert.equal(avanzaRuta(['a', 'b'], 'z'), null);
  assert.equal(avanzaRuta(null, 'a'), null);
});

test('rutas a pie: solo por calles andables y apenas atraviesan edificios', async () => {
  const { rutaPie, andable } = await import('../../src/world/rutas.js');
  const r = azar(23), nodos = [...M.nodes.keys()].filter(n => M.nodes.get(n).some(andable));
  let hechas = 0, puntos = 0, dentro = 0;
  for (let k = 0; k < 120 && hechas < 30; k++) {
    const a = nodos[Math.floor(r() * nodos.length)], b = nodos[Math.floor(r() * nodos.length)];
    const ruta = rutaPie(M, a, b, { maxNodos: 4000 });
    if (!ruta || ruta.nodos.length < 3) continue;
    hechas++;
    for (let i = 0; i + 1 < ruta.nodos.length; i++) {
      const e = M.nodes.get(ruta.nodos[i]).find(x => andable(x) && (x.a === ruta.nodos[i + 1] || x.b === ruta.nodos[i + 1]));
      assert.ok(e, 'tramo andable');
      for (let s = 1; s < e.len; s += 4) { const q = M.at(e, s); puntos++; if (M.inBuilding(q.x, q.z) >= 0) dentro++; }
    }
  }
  assert.ok(hechas >= 10, `rutas ${hechas}`);
  assert.ok(dentro / puntos < .02, `dentro de edificios: ${(100 * dentro / puntos).toFixed(2)}%`);
});

test('rutas guiadas hacia el destino: mismo coste que la busqueda completa y muchas menos esquinas miradas', async () => {
  const { caminoMinimo } = await import('../../src/world/grafo.js'), { recta } = await import('../../src/world/rutas.js');
  const E = M.E.filter(e => e.cls < 8 && Math.hypot(e.p[0] - 333, e.p[1] + 200) < 900); let a = 0, b = 0;
  for (let k = 0; k < 25; k++) {
    const o = E[k * 37 % E.length].b, d = E[k * 101 % E.length].b; if (o === d) continue;
    const cuenta = f => { let n = 0; const v = vecinosCoche(M); const r = caminoMinimo(q => { n++; return v(q); }, o, d, f); return [r, n]; };
    const [r1, n1] = cuenta({}), [r2, n2] = cuenta({ falta: recta(M, d) }); a += n1; b += n2;
    assert.equal(!!r1, !!r2); if (r1) assert.ok(Math.abs(r1.coste - r2.coste) < .01 * r1.coste + .5, `${r1.coste} ${r2.coste}`);
  }
  console.log(`esquinas miradas: ${a} antes, ${b} ahora`); assert.ok(b < a * .6);
});
