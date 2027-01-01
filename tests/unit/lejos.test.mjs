import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cajaLejana } from '../../src/lejos.js';

const area = P => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
test('la caja lejana tiene cuatro esquinas, el area de la planta y su sitio', () => {
  const giro = p => p.clone().rotateAround(new THREE.Vector2(), .6).add(new THREE.Vector2(100, -50));
  const L = [[0, 0], [20, 0], [20, 5], [5, 5], [5, 15], [0, 15]].map(([x, y]) => giro(new THREE.Vector2(x, y)));
  const C = cajaLejana(L);
  assert.equal(C.length, 4);
  assert.ok(Math.abs(area(C) - area(L)) < 1e-6);
  const c = C.reduce((s, p) => s.add(p), new THREE.Vector2()).divideScalar(4);
  assert.ok(c.distanceTo(giro(new THREE.Vector2(10, 7.5))) < 1e-6);
});
