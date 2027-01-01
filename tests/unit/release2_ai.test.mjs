import test from 'node:test';
import assert from 'node:assert/strict';
import { pasoPeatones } from '../../src/peatones.js';

const mockM = {
  collide: () => false,
  inBuilding: () => -1,
  nearRoad: () => null,
};

test('separacion espacial hash separa peatones cercanos sin solapes y es determinista', () => {
  const mk = () => ({
    M: mockM,
    p: { x: 0, z: 0 },
    traffic: [],
    red: { rodados: () => [], color: () => null },
    peds: [
      { x: 0.0, z: 0.0, h: 0, v: 0, phase: 0, look: 1 },
      { x: 0.15, z: 0.05, h: 0, v: 0, phase: 0, look: 2 },
      { x: 0.08, z: -0.12, h: 0, v: 0, phase: 0, look: 3 },
      { x: 5.0, z: 5.0, h: 0, v: 0, phase: 0, look: 4 },
    ],
  });
  const a = mk(), b = mk();
  for (let i = 0; i < 12; i++) { pasoPeatones(a, 0.05, i * 0.05); pasoPeatones(b, 0.05, i * 0.05); }
  // determinista bit a bit
  assert.deepEqual(a.peds.map(q => [q.x, q.z]), b.peds.map(q => [q.x, q.z]));
  // los tres juntos se han separado entre si; el lejano no se mueve
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
    const d = Math.hypot(a.peds[i].x - a.peds[j].x, a.peds[i].z - a.peds[j].z);
    assert.ok(d > 0.45, `peatones ${i} y ${j} demasiado cerca: ${d}`);
  }
  assert.equal(a.peds[3].x, 5.0);
  assert.equal(a.peds[3].z, 5.0);
});
