import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { part, partCaja } from '../../src/models.js';

test('partCaja da la misma caja que part(BoxGeometry)', () => {
  const a = part(new THREE.BoxGeometry(1.2, .4, 2), '#8a6844', 1, 2, 3, .3, -.5, .2), b = partCaja(1.2, .4, 2, '#8a6844', 1, 2, 3, .3, -.5, .2);
  for (const k of ['position', 'normal', 'color']) a.attributes[k].array.forEach((v, i) => assert.ok(Math.abs(v - b.attributes[k].array[i]) < 1e-5, `${k} ${i}`));
});
