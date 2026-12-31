import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaAceras } from '../../src/world/aceras.js';
import { andable } from '../../src/world/rutas.js';
import { cargaMapa } from '../lib/mapa.mjs';
import { azar } from '../lib/azar.mjs';

const M = await cargaMapa(), A = creaAceras(M);

test('en un cruce, doblar la esquina no cruza calzada y cada calle tiene su paso', () => {
  const n = [...M.nodes.keys()].find(k => M.nodes.get(k).filter(e => andable(e) && e.cls < 11 && e.len > 30).length === 4);
  const g = A.cruce(n);
  let esquinas = 0, pasos = 0;
  for (const [de, l] of g) for (const [a, , cruza] of l) {
    if (cruza) { pasos++; assert.equal(de.split(':')[0], a.split(':')[0], 'un paso cruza una sola calle'); }
    else if (de.split(':')[0] !== a.split(':')[0]) esquinas++;
  }
  assert.ok(esquinas >= 8 && pasos >= 8, `esquinas ${esquinas}, pasos ${pasos}`);
});

test('rutas por las aceras: tramos encadenados, pocos cruces y siempre por un paso', () => {
  const r = azar(5), lista = M.E.filter(e => andable(e) && e.cls < 11 && e.len > 20);
  let hechas = 0, total = 0, cruces = 0;
  for (let k = 0; k < 200 && hechas < 30; k++) {
    const e = lista[Math.floor(r() * lista.length)], cerca = lista.filter(o => { const d = Math.hypot(o.p[0] - e.p[0], o.p[1] - e.p[1]); return d > 120 && d < 450; });
    if (!cerca.length) continue;
    const destino = cerca[Math.floor(r() * cerca.length)].a;
    const P = A.ruta(e.b, e, 1, destino, { maxNodos: 6000 });
    if (!P || P.length < 3) continue;
    hechas++; total += P.length;
    let nodo = e.b, lado = 1, calle = e;
    for (const p of P) {
      const desde = p.dir > 0 ? p.e.a : p.e.b;
      assert.equal(desde, nodo, 'el siguiente tramo sale de donde acaba el anterior');
      if (p.cruza) cruces++;
      else assert.ok(p.e === calle ? p.side === lado : true, 'no cambia de acera sin paso');
      nodo = p.dir > 0 ? p.e.b : p.e.a; lado = p.side; calle = p.e;
    }
  }
  console.log(`rutas ${hechas}, tramos ${total}, cruces ${cruces}`);
  assert.ok(hechas >= 10); assert.ok(cruces < total, 'no cruza en cada esquina');
});
