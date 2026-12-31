import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interceptar, sector, embestida } from '../../src/tacticas.js';

test('cortar el paso: cuanto mas deprisa huye, mas adelante; parado, por donde miraba', () => {
  const pat = { x: 0, z: -80 }, a = interceptar({ x: 0, z: 0, h: 0, vx: 0, vz: 8 }, pat), b = interceptar({ x: 0, z: 0, h: 0, vx: 0, vz: 20 }, pat);
  assert.ok(a.z > 50 && b.z > a.z + 40, `${a.z} ${b.z}`);
  assert.equal(interceptar({ x: 0, z: 0, h: 0 }, pat).z, 110);
});
test('buscar: las patrullas se reparten y el radio crece', () => {
  const v = { x: 0, z: 0, h: 0 }, p = [0, 1, 2, 3].map(i => sector(v, 20, i));
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(Math.hypot(p[i].x - p[j].x, p[i].z - p[j].z) > 100);
  assert.ok(Math.hypot(sector(v, 60, 0).x, sector(v, 60, 0).z) > Math.hypot(p[0].x, p[0].z));
});
test('embestida: apunta detras, del lado por el que viene la patrulla', () => {
  const j = { x: 0, z: 0, h: 0 };
  const d = embestida(j, { x: 3, z: -4 }), i = embestida(j, { x: -3, z: -4 });
  assert.ok(d.z < -1 && i.z < -1 && Math.sign(d.x) !== Math.sign(i.x));
});
