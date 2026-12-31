import { test } from 'node:test';
import assert from 'node:assert/strict';
import { volante, ayuda } from '../../src/teclado.js';

const corre = (desde, pedido, seg) => { let v = desde; for (let i = 0; i < seg * 60; i++) v = volante(v, pedido, 1 / 60); return v; };
test('volante: tarda en llegar al tope y vuelve antes al centro', () => {
  assert.ok(corre(0, 1, .1) < .35);
  assert.equal(corre(0, 1, .5), 1);
  assert.equal(corre(1, 0, .2), 0);
  assert.equal(corre(1, -1, .7), -1);
});
test('ayuda de teclas segun el modo', () => {
  assert.match(ayuda('car'), /freno de mano/);
  assert.match(ayuda('foot'), /esprintar/);
  assert.match(ayuda('rusa'), /esprintar/);
});
