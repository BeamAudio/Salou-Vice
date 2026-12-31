import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumen } from '../../src/medidor.js';

test('resumen: media y percentil 95 de una lista de tiempos', () => {
  const r = resumen([10, 10, 10, 10, 10, 10, 10, 10, 10, 50]);
  assert.equal(r.n, 10);
  assert.equal(r.media, 14); // nueve tiempos de 10 ms y uno de 50 ms
  assert.equal(r.p95, 50);
});

test('resumen: ignora valores que no son numeros', () => {
  const r = resumen([16, NaN, 16, Infinity, 16]);
  assert.equal(r.n, 3);
  assert.equal(r.media, 16);
});

test('resumen: una lista vacia da ceros', () => {
  assert.deepEqual(resumen([]), { media: 0, p95: 0, n: 0 });
});
