import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaControlFps } from '../../src/core/calidad.js';

// simula "segundos" de juego a una frecuencia fija y devuelve la lista de cambios con su instante
function corre(fps, segundos, control, inicio = 0) {
  const dt = 1 / fps, cambios = [];
  for (let i = 0; i < Math.round(segundos * fps); i++) {
    const ev = control.paso(dt);
    if (ev) cambios.push([+(inicio + (i + 1) * dt).toFixed(2), ev]);
  }
  return cambios;
}

test('a 60 fps nunca baja la calidad (solo puede subirla, cada 12 s)', () => {
  const cambios = corre(60, 60, creaControlFps());
  assert.ok(cambios.every(([, ev]) => ev === 1), JSON.stringify(cambios));
});

test('a 40 fps baja un escalon a los 3 s, y no encadena cambios seguidos', () => {
  const cambios = corre(40, 30, creaControlFps());
  assert.ok(cambios.length >= 4 && cambios.length <= 9, `cambios: ${cambios.length}`);
  assert.equal(cambios[0][1], -1);
  assert.ok(cambios[0][0] > 3 && cambios[0][0] < 5, `primer cambio a ${cambios[0][0]} s`);
  for (let i = 1; i < cambios.length; i++) assert.ok(cambios[i][0] - cambios[i - 1][0] > 3, 'separados de al menos 3 s');
});

test('si mejora a 60 fps, sube un escalon tras unos 12 s estables', () => {
  const control = creaControlFps();
  const baja = corre(40, 4, control);
  assert.equal(baja[0][1], -1);
  const sube = corre(60, 20, control, 4);
  assert.equal(sube.length, 1);
  assert.equal(sube[0][1], 1);
  const espera = sube[0][0] - 4;
  assert.ok(espera > 12 && espera < 14, `subio a los ${espera} s`);
});

test('a 56 fps se queda como esta (zona neutra, sin cambios)', () => {
  assert.deepEqual(corre(56, 60, creaControlFps()), []);
});
