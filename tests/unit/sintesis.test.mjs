import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fonemas, sintetiza, numero } from '../../src/habla_sintesis.js';
import { ahoraMs, sincroniza, oyeHora, horaDeLaWeb, fuenteHora } from '../../src/core/reloj.js';
const f = w => fonemas(w).map(o => o.t ? o.f.toUpperCase() + "'" : o.f).join('');
test('de letras a fonemas, con su acento', () => { for (const [w, r] of [['casa', "kA'sa"], ['policía', "poliZI'a"], ['quiero', "kjE'ro"], ['guitarra', "gitA'Ra"], ['llama', "yA'ma"], ['noche', "nO'Ce"], ['salou', "salO'w"], ['ciudad', "ZjuDA'D"], ['perro', "pE'Ro"], ['ahora', "aO'ra"], ['jefe', "xE'fe"]]) assert.equal(f(w), r, w); assert.equal(numero(112), 'ciento doce'); assert.equal(numero(2026), 'dos mil veintiséis'.replace('veintiséis', 'veintiseis')); });
// tono medio por autocorrelacion en un trozo
const tono = (x, a, b, fs = 22050) => { let m = 0, k = 0; for (let l = fs / 400 | 0; l < fs / 70; l++) { let s = 0; for (let i = a; i < b - l; i++) s += x[i] * x[i + l]; if (s > m) { m = s; k = l; } } return fs / k; };
test('suena con voz: duracion humana, tono de cada cual, y la pregunta acaba arriba', () => {
  const h = { f0: 115, tracto: 1, aire: .1, canta: 1 }, m = { f0: 205, tracto: 1.16, aire: .15, canta: 1 }, x = sintetiza('buenas tardes señora', h), y = sintetiza('buenas tardes señora', m), d = x.length / 22050; assert.ok(d > .9 && d < 2.4, `${d}`); assert.ok(x.every(Number.isFinite)); const a = tono(x, 5000, 9000), b = tono(y, 5000, 9000); console.log('# duracion', d.toFixed(2), 'tonos', a | 0, b | 0); assert.ok(a > 95 && a < 165 && b > 170 && b < 290);
  const fin = (t, o) => { const q = sintetiza(t, h, o), n = q.length - 1400; return tono(q, n - 2600, n); }, p = fin('has visto la playa', { pregunta: true }), s = fin('has visto la playa', {}); console.log('# final: pregunta', p | 0, 'afirmacion', s | 0); assert.ok(p > s * 1.15);
});
test('la hora se acuerda entre jugadores y manda la del servidor', async () => {
  oyeHora('b', 'z', Date.now() + 60000, 0); assert.ok(Math.abs(ahoraMs() - Date.now()) < 50, 'el de identificador mayor no manda'); oyeHora('b', 'a', Date.now() + 60000, 0); assert.ok(Math.abs(ahoraMs() - Date.now() - 60000) < 50); oyeHora('b', 'z', Date.now() + 9000, 2); assert.ok(Math.abs(ahoraMs() - Date.now() - 9000) < 50);
  const antes = globalThis.fetch; globalThis.fetch = async () => ({ headers: new Map([['date', new Date(Date.now() - 30000).toUTCString()]]) }); assert.ok(await horaDeLaWeb('https://ejemplo.test/juego')); globalThis.fetch = antes; assert.ok(Math.abs(ahoraMs() - Date.now() + 30000) < 1100); assert.equal(fuenteHora(), 2); oyeHora('b', 'a', Date.now() + 60000, 2); assert.ok(Math.abs(ahoraMs() - Date.now() + 30000) < 1100); sincroniza(Date.now());
});
