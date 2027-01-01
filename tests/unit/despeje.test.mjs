import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cargaMapa, ruta } from '../lib/mapa.mjs';
import { mide } from '../../tools/bake_despeje.mjs';
import { despeja } from '../../src/world/despeje.js';
import { PISTA, PISTITA } from '../../src/ocio/karting.js';

const lista = JSON.parse(fs.readFileSync(ruta('src/despeje.json'), 'utf8'));

test('la lista de edificios despejados esta al dia con lo hecho a mano (node tools/bake_despeje.mjs)', async () => {
  assert.deepEqual(lista, (await mide()).fuera);
});

test('tras despejar no queda ningun edificio en los circuitos de karting', async () => {
  const M = await cargaMapa();
  const pisados = () => [...PISTA.S, ...PISTITA.S].flatMap(q => [-2.5, 0, 2.5].map(o => M.inBuilding(q.x - q.dz * o, q.z + q.dx * o))).filter(b => b >= 0).length;
  assert.ok(pisados() > 0, 'sin despejar hay un edificio en la pista');
  despeja(M, lista);
  assert.equal(pisados(), 0);
});
