import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaAfluencia } from '../../src/afluencia.js';
import { costaRoca } from '../../src/world/rocas.js';
import { cargaMapa } from '../lib/mapa.mjs';

test('la gente se junta donde hay comercio, en la playa a mediodia, y de madrugada no hay casi nadie', () => {
  const shops = new Map(), bc = []; for (let i = 0; i < 12; i++) { shops.set(i, [1, 2]); bc.push(i * 8, 0); }
  const A = creaAfluencia({ shops, bc, E: [], playa: (x, z) => z > 900 });
  assert.ok(A.en(40, 0, 20) > A.en(600, 0, 20) * 2.5); assert.ok(A.en(0, 950, 13) > .9); assert.ok(A.en(0, 950, 3) < .15); assert.ok(A.en(40, 0, 5) < .2); assert.ok(A.en(600, 0, 15) < .3);
});
test('hay roca en las calas del cabo y no en la platja de Llevant', async () => {
  const M = await cargaMapa(); const cuenta = (x0, z0, r) => { let n = 0; for (let x = x0 - r; x < x0 + r; x += 6) for (let z = z0 - r; z < z0 + r; z += 6) if (costaRoca(M, x, z)) n++; return n; };
  assert.ok(cuenta(2600, 2400, 120) > 60); assert.ok(cuenta(-139, 355, 150) < 15, 'llevant ' + cuenta(-139, 355, 150));
});
