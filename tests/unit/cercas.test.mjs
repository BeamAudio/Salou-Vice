import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cercas } from '../../src/world/cercas.js';
test('una valla para al que anda, por los dos lados, y deja pasar por encima', () => {
  const c = new Cercas(); c.pon([0, 0], [30, 0], 0, 1.2);
  for (const s of [1, -1]) { const q = { x: 12, y: 0, z: s * 3 }; for (let i = 0; i < 200; i++) { q.z -= s * .07; c.choca(q, .35); } assert.ok(q.z * s > .4, 'se queda fuera: ' + q.z); }
  const q = { x: 12, y: 1.5, z: .05 }; assert.ok(!c.choca(q, .35));
  assert.ok(!c.choca({ x: 12, y: 0, z: .1 }, .35, () => true), 'delante de una puerta se pasa');
});
