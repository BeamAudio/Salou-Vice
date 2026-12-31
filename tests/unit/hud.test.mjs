import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diferencia, aguja } from '../../src/hud.js';

test('hud: diferencia de dinero entre dos textos', () => {
  assert.equal(diferencia('120 €', '70 €'), -50);
  assert.equal(diferencia('50 €', '95 €'), 45);
  assert.equal(diferencia(null, '50 €'), null);
  assert.equal(diferencia('50 €', '50 €'), null);
});
test('hud: la aguja va de -120 a 120 grados', () => {
  assert.equal(aguja(0), -120); assert.equal(aguja(120), 0); assert.equal(aguja(999), 120);
});
