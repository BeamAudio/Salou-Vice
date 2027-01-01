import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { trocea } from '../../src/world/trocea.js';

test('trocea reparte los triangulos en teselas sin perder ni mover ninguno', () => {
  const pos = [], idx = [];
  for (let i = 0; i < 10; i++) { const x = i * 300; pos.push(x, 0, 0, x + 1, 0, 0, x, 0, 1); idx.push(i * 3, i * 3 + 1, i * 3 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const partes = trocea(new THREE.Mesh(g, new THREE.MeshBasicMaterial()), 512);
  assert.ok(partes.length > 1);
  const puntos = m => [...m.geometry.index.array].map(v => m.geometry.attributes.position.getX(v));
  assert.deepEqual(partes.flatMap(puntos).sort((a, b) => a - b), idx.map(v => pos[v * 3]).sort((a, b) => a - b));
  for (const m of partes) assert.ok(m.geometry.boundingSphere.radius < 512);
});
