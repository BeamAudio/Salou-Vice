import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elige, estado, foto, cobroHospital, esGrave } from '../../src/partida.js';

const vieja = JSON.stringify({ d: 1234, p: 9, l: 3, g: ['moto'], c: { casas: [] }, q: [300, -215, 1] });

test('una partida antigua se carga entera y se guarda sin perder campos', () => {
  const { g, copiar, apartar } = elige(vieja, null), E = estado(g), f = foto(E, g.l);
  assert.equal(copiar, vieja); assert.equal(apartar, null);
  assert.deepEqual([f.v, f.d, f.p, f.l, f.g, f.q], [1, 1234, 9, 3, ['moto'], [300, -215, 1]]);
});
test('partida rota: usa la copia y aparta la rota; sin copia empieza de cero sin borrar nada', () => {
  const a = elige('{roto', vieja);
  assert.equal(a.g.d, 1234); assert.equal(a.apartar, '{roto');
  const b = elige('{roto', null);
  assert.equal(estado(b.g).dinero, 50); assert.equal(b.apartar, '{roto');
});
test('hospital y comisaria', () => {
  assert.equal(cobroHospital(100), 30); assert.equal(cobroHospital(12), 12); assert.equal(cobroHospital(-5), 0);
  assert.equal(esGrave(['delito1']), false); assert.equal(esGrave(['delito1', 'delito2']), true); assert.equal(esGrave(['semaforo']), false);
});
