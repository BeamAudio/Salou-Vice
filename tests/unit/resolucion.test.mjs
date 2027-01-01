import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaResolucion, topePixeles, graficaModesta, ESCALAS } from '../../src/core/resolucion.js';

// simula una grafica cuyo tiempo por fotograma depende de los pixeles dibujados
function juega(ms, seg, r = creaResolucion()) {
  const cambios = [];
  for (let t = 0; t < seg;) { const dt = Math.max(1 / 60, ms(r.escala) / 1000); t += dt; if (r.mide(dt)) cambios.push([+t.toFixed(1), r.escala]); }
  return { r, cambios };
}
test('una grafica justa encuentra su escala y deja de cambiar', () => {
  const { cambios } = juega(e => 24 * e * e, 600);
  assert.ok(cambios.length >= 1 && cambios.length <= 9, JSON.stringify(cambios));
  assert.ok(cambios.filter(([t]) => t > 30).length <= 6, 'apenas cambia despues de los primeros 30 s: ' + JSON.stringify(cambios));
});
test('los parones sueltos no bajan la resolucion', () => {
  const r = creaResolucion(); let n = 0;
  for (let i = 0; i < 6000; i++) if (r.mide(i % 120 === 0 ? .2 : 1 / 60)) n++;
  assert.equal(n, 0); assert.equal(r.paso, 0);
});
test('si el limite no es la grafica, no se pierde nitidez para nada', () => {
  const { r } = juega(() => 33, 60);
  assert.equal(r.paso, 0); assert.ok(r.fijo);
});
test('tope de pixeles y deteccion de graficas modestas', () => {
  assert.equal(topePixeles(800, 400, 2, 9e6), 2);
  const d = topePixeles(1920, 1080, 2, 1.6e6); assert.ok(Math.abs(1920 * 1080 * d * d - 1.6e6) < 10);
  for (const g of ['ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)', 'Mali-G52', 'Adreno (TM) 506', 'NVIDIA GeForce MX150']) assert.ok(graficaModesta(g), g);
  for (const g of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', 'Adreno (TM) 740', 'Apple M2', 'AMD Radeon RX 6600', 'Mali-G715']) assert.ok(!graficaModesta(g), g);
  assert.equal(ESCALAS[0], 1);
});
