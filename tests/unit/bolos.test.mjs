import { test } from 'node:test';
import assert from 'node:assert/strict';
import { puntua, estadoBolos, coloca, paso } from '../../src/ocio/bolos.js';
test('puntuacion: partida perfecta, todo semiplenos y abierta', () => {
  assert.equal(puntua(Array(12).fill(10)).total, 300); assert.equal(puntua(Array(21).fill(5)).total, 150); assert.equal(puntua(Array(20).fill(4)).total, 80);
});
test('la partida acaba cuando toca', () => {
  assert.ok(!estadoBolos(Array(11).fill(10)).fin); assert.ok(estadoBolos(Array(12).fill(10)).fin); assert.ok(estadoBolos(Array(20).fill(4)).fin); assert.ok(!estadoBolos(Array(20).fill(5)).fin);
  assert.deepEqual(estadoBolos([10, 3]), { turno: 1, bola: 1, fin: false, enPie: 7 });
});
function tira(x, vx, vz, efecto = 0) { const b = { x, z: 0, vx, vz, efecto, viva: true }, P = coloca(); for (let i = 0; i < 3000 && paso(b, P, 1 / 240); i++); return P.filter(q => q.caido).length; }
test('una bola al canal no tira nada y al bolsillo tira muchos', () => {
  assert.equal(tira(0, .6, 8), 0); assert.ok(tira(.07, 0, 8) >= 6, 'bolsillo: ' + tira(.07, 0, 8));
  const todos = [-.3, -.2, -.1, -.05, .05, .1, .2, .3].map(x => tira(x, 0, 8)); assert.ok(new Set(todos).size >= 3, 'el sitio importa: ' + todos);
});
