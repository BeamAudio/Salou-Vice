import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proximaLlegada, CADA } from '../../src/tranvia_horario.js';

const tiempos = [0, 2, 5.5];

test('la proxima llegada cae entre ahora y dentro de un intervalo', () => {
  for (let i = 0; i < 2000; i++) {
    const t = 1.7e9 + i * 37.3;
    for (let j = 0; j < 2; j++) for (let k = 0; k < tiempos.length; k++) {
      const f = proximaLlegada(t, tiempos, j, k);
      assert.ok(f >= 0 && f < CADA, `falta ${f}`);
    }
  }
});

test('en el andén de salida, un tranvia sale justo cuando toca', () => {
  // salida en t = 450 * n: en la parada 0 llega en el mismo instante
  const t = 450 * 4000;
  assert.ok(Math.abs(proximaLlegada(t, tiempos, 0, 0)) < 1e-6);
  assert.ok(Math.abs(proximaLlegada(t + 1, tiempos, 0, 0) - (CADA - 1)) < 1e-6);
});

test('el sentido 1 sale medio intervalo despues que el sentido 0', () => {
  const t = 450 * 4000;
  assert.ok(Math.abs(proximaLlegada(t, tiempos, 1, 0) - 225) < 1e-6);
});
