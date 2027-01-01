import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirige, RADIO_MIN } from '../../src/world/direccion.js';

test('un coche sigue un circulo sin cortar ni derrapar, y parado no gira', () => {
  const R = 14, c = { x: R, z: 0, h: 0 };
  let peor = 0;
  for (let i = 0; i < 900; i++) {
    const a = Math.atan2(c.z, c.x) + 6 / R, antes = { ...c };
    dirige(c, { x: R * Math.cos(a), z: R * Math.sin(a) }, 7, 1 / 60);
    // avanza hacia donde mira
    const dx = c.x - antes.x, dz = c.z - antes.z; assert.ok(Math.abs(dx * Math.cos(c.h) - dz * Math.sin(c.h)) < 1e-9);
    assert.ok(Math.abs(c.h - antes.h) <= 7 / 60 / RADIO_MIN + 1e-9);
    if (i > 120) peor = Math.max(peor, Math.abs(Math.hypot(c.x, c.z) - R));
  }
  assert.ok(peor < .6, `se separa ${peor}`);
  const q = { x: 0, z: 0, h: 0 }; dirige(q, { x: 10, z: 0 }, 0, 1);
  assert.deepEqual(q, { x: 0, z: 0, h: 0 });
});
