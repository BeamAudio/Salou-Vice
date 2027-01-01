import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cargaMapa, ruta } from '../lib/mapa.mjs';
import { mide } from '../../tools/bake_despeje.mjs';
import { despeja } from '../../src/world/despeje.js';

const lista = JSON.parse(fs.readFileSync(ruta('src/despeje.json'), 'utf8'));

test('la lista de edificios despejados esta al dia con lo hecho a mano (node tools/bake_despeje.mjs)', async () => {
  assert.deepEqual(lista, (await mide()).fuera);
});

test('tras despejar no queda ningun edificio en los circuitos de karting', async () => {
  const M = await cargaMapa(), pistas = [[[-959, -1714]]];
  assert.ok(M.inBuilding(...pistas[0][0]) >= 0, 'el edificio que pisaba la pista existe en el mapa');
  despeja(M, lista);
  assert.equal(M.inBuilding(...pistas[0][0]), -1);
});
