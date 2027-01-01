import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cargaMapa, ruta } from '../lib/mapa.mjs';
import { mide } from '../../tools/bake_despeje.mjs';
import { despeja } from '../../src/world/despeje.js';
import { RECORRIDOS, recintoKarting } from '../../src/world/libre.js';
import { aplanaZona } from '../../src/world/via.js';
import { PISTA, PISTITA } from '../../src/ocio/karting.js';

const lista = JSON.parse(fs.readFileSync(ruta('src/despeje.json'), 'utf8'));

test('la lista de edificios despejados esta al dia con lo hecho a mano (node tools/bake_despeje.mjs)', async () => {
  const m = await mide();
  assert.deepEqual(lista, m.fuera);
  assert.deepEqual(JSON.parse(fs.readFileSync(ruta('src/caminos.json'), 'utf8')), m.caminos);
});

test('tras despejar no queda ningun edificio en los circuitos de karting', async () => {
  const M = await cargaMapa();
  const pisados = () => [...PISTA.S, ...PISTITA.S].flatMap(q => [-2.5, 0, 2.5].map(o => M.inBuilding(q.x - q.dz * o, q.z + q.dx * o))).filter(b => b >= 0).length;
  assert.ok(pisados() > 0, 'sin despejar hay un edificio en la pista');
  despeja(M, lista);
  assert.equal(pisados(), 0);
});

test('sobre los recorridos no queda ningun edificio y el karting esta allanado', async () => {
  const M = await cargaMapa();
  const ladeo = () => Math.max(...[...PISTA.S, ...PISTITA.S].map(q => Math.abs(M.H(q.x - q.dz * 3, q.z + q.dx * 3) - M.H(q.x + q.dz * 3, q.z - q.dx * 3))));
  despeja(M, lista);
  for (const [p] of RECORRIDOS()) for (let i = 2; i < p.length; i += 2) assert.equal(M.inBuilding(p[i], p[i + 1]), -1, `edificio en ${p[i]}, ${p[i + 1]}`);
  aplanaZona(M, recintoKarting());
  assert.ok(ladeo() < .25, `ladeo ${ladeo()}`);
});
