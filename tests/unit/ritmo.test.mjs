import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaRitmo } from '../../src/core/ritmo.js';

// pantalla de "hz" y un equipo que tarda "ms(fotograma)" en dibujar: los avisos llegan en el siguiente refresco libre
function corre(r, hz, seg, ms = () => 2, apurado = true) {
  const T = 1000 / hz, dts = []; let t = 0, ult = null, k = 0;
  while (t < seg * 1000) {
    if (r.toca(t)) { if (ult !== null) dts.push(t - ult); ult = t; r.revisa(apurado); t += Math.max(1, Math.ceil(ms(k++) / T - 1e-6)) * T; } else t += T;
  }
  return dts;
}
const iguales = (d, v) => d.slice(200).every(x => Math.abs(x - v) < .6);

test('limite de 30: fotogramas identicos en pantallas de 60, 120 y 144 Hz', () => {
  for (const [hz, v] of [[60, 1000 / 30], [59.94, 1000 / 29.97], [120, 1000 / 30], [144, 1000 / 28.8]]) { const d = corre(creaRitmo({ limite: '30' }), hz, 20); assert.ok(iguales(d, v), `${hz} Hz: ${d.slice(-5)}`); }
});
test('limite de 60 en 144 Hz: uno de cada tres, sin alternar', () => assert.ok(iguales(corre(creaRitmo({ limite: '60' }), 144, 20), 1000 / 48)));
test('sin limite dibuja en todos los refrescos', () => assert.ok(iguales(corre(creaRitmo({ limite: 'pantalla' }), 144, 10), 1000 / 144)));
test('una grafica integrada que tarda entre 14 y 28 ms da 30 fps clavados', () => {
  const d = corre(creaRitmo({ modesta: true }), 60, 40, k => 14 + (k * 7919 % 15)); assert.ok(iguales(d, 1000 / 30));
});
test('en automatico, quien no sostiene 60 pasa a 30 y se queda', () => {
  const r = creaRitmo(), d = corre(r, 60, 60, k => 12 + (k * 7919 % 15)); assert.ok(d.slice(-900).every(x => Math.abs(x - 1000 / 30) < .6)); assert.equal(Math.round(r.fps), 30);
});
test('en automatico, un equipo sobrado sigue a 60 aunque haya parones sueltos', () => {
  const r = creaRitmo(); corre(r, 60, 120, k => k % 300 === 0 ? 90 : 6); assert.equal(Math.round(r.fps), 60);
});
