import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limiteDe, crucero } from '../../src/limite.js';
test('limites: 30 en calle, 50 en avenida, 120 en autopista', () => {
  assert.equal(limiteDe(5, true), 30); assert.equal(limiteDe(3, true), 50); assert.equal(limiteDe(0, false), 120);
});
test('el crucero acelera si va lento, suelta al llegar y frena si se pasa', () => {
  assert.ok(crucero(0, 14).gas > .5); assert.equal(crucero(14.5, 14).gas, 0); assert.equal(crucero(14.5, 14).freno, 0); assert.ok(crucero(22, 14).freno > 0);
});
