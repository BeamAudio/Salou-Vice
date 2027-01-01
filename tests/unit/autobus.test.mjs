import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marchaBus } from '../../src/world/autobus.js';

test('el autobus para en todas sus paradas, sin saltos, y espera si le cortan el paso', () => {
  const S = [0, 120, 400, 430, 900], a = { s: 0, v: 0, k: 0, espera: 0 }, paradas = [];
  let t = 0, antes = 0;
  while (a.k < S.length && t < 600) {
    const corte = t > 20 && t < 30, quieto = marchaBus(a, S, t * 8, corte, .05); t += .05;
    assert.ok(a.s - antes <= 13 * .05 + 1e-9, 'sin saltos'); antes = a.s;
    if (corte && t > 23) assert.equal(a.v, 0);
    if (quieto && paradas[paradas.length - 1] !== Math.round(a.s)) paradas.push(Math.round(a.s));
  }
  assert.deepEqual(paradas, S);
});
