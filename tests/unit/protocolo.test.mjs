import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lee, VERSION } from '../../src/protocolo.js';

test('mensajes: sin version (juego antiguo) o de la misma version se aceptan', () => {
  assert.equal(lee({ x: 1 }), 'ok');
  assert.equal(lee({ pv: VERSION, algo_nuevo: 1 }), 'ok');
});
test('mensajes: una version posterior se descarta; lo que no es un objeto tambien', () => {
  assert.equal(lee({ pv: VERSION + 1 }), 'mas-nuevo');
  assert.equal(lee(null), 'basura');
  assert.equal(lee('x'), 'basura');
});
