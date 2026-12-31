import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoPesquisa } from '../../src/pesquisa.js';
import { espera, reloj_ } from '../../src/tranvia_horario.js';

test('pesquisa: sin delito no dice nada; con testigo llamando dice cuanto falta', () => {
  assert.equal(estadoPesquisa({}), '');
  assert.match(estadoPesquisa({ llamadas: [{ en: 12.2 }, { en: 25 }] }), /112 \(13 s\)/);
  assert.match(estadoPesquisa({ fichado: true }), /recuerda/);
});
test('pesquisa: distingue persecucion, busqueda y patrullas de camino', () => {
  assert.match(estadoPesquisa({ estrellas: 2, unidades: [{ modo: 'persigue', visto: true }] }), /una patrulla detrás/);
  assert.match(estadoPesquisa({ estrellas: 1, unidades: [{ modo: 'busca' }] }), /perdido de vista/);
  assert.match(estadoPesquisa({ estrellas: 3, unidades: [{ modo: 'aviso' }, { modo: 'bloqueo' }] }), /de camino.*cortan el paso/);
});
test('andén: espera, sube cuando llega y se anula si te vas', () => {
  assert.equal(espera(200, 4), 'esperar');
  assert.equal(espera(30, 4), 'subir');
  assert.equal(espera(30, 80), 'te-has-ido');
  assert.equal(reloj_(125), '2:05');
});
