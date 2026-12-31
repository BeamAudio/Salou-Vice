import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargaMapa } from '../lib/mapa.mjs';

const M = await cargaMapa();

test('carga los edificios, las calles y los cruces de toda la region', () => {
  assert.ok(M.bld.N > 60000, `edificios ${M.bld.N}`);
  assert.ok(M.E.length > 30000, `calles ${M.E.length}`);
  assert.ok(M.nodes.size > 1000, `cruces ${M.nodes.size}`);
});

test('todas las coordenadas son numeros finitos', () => {
  for (let k = 0; k < M.bld.xy.length; k++) assert.ok(Number.isFinite(M.bld.xy[k]), `vertice ${k}`);
  for (const e of M.E) for (let k = 0; k < e.np * 2; k++) assert.ok(Number.isFinite(e.p[k]), `calle ${e.i}`);
});

test('cada edificio tiene al menos tres vertices', () => {
  for (let i = 0; i < M.bld.N; i++) assert.ok(M.bld.off[i + 1] - M.bld.off[i] >= 3, `edificio ${i}`);
});

test('cada calle tiene anchura y clase validas', () => {
  for (const e of M.E) {
    assert.ok(e.hw > 0 && e.hw < 30, `anchura ${e.hw} en la calle ${e.i}`);
    assert.ok(e.cls >= 0 && e.cls <= 16, `clase ${e.cls} en la calle ${e.i}`);
  }
});
