import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaMente, caracter } from '../../src/mente.js';
import { azar } from '../../src/core/semilla.js';

const mundo = (muro = () => false) => { azar.fija(1); const sim = { M: { inBuilding: (x, z) => muro(x, z) ? 1 : -1, nearRoad: () => null }, p: { x: 500, z: 500, mode: 'foot', v: 0 }, peds: [] }; return sim; };
const gente = (sim, n, x, z) => { for (let i = 0; i < n; i++) sim.peds.push({ x: x + (i % 8) * 2, z: z + (i / 8 | 0) * 2, h: Math.PI, look: 100 + i * 7, v: 1.2, phase: 0, ped: true }); return sim.peds; };
const corre = (m, seg) => { for (let t = 0; t < seg; t += .05) m.paso(.05); };

test('un disparo cercano: casi todos huyen y lejos de el; la gente lejana ni se entera', () => {
  const sim = mundo(), L = gente(sim, 40, 0, 20), lejos = gente(sim, 1, 0, 300).at(-1), m = creaMente(sim);
  m.pasa('disparo', 7, 0, true); corre(m, 1);
  const huyen = L.slice(0, 40).filter(c => c.susto > 0); assert.ok(huyen.length > 28, `huyen ${huyen.length}`); assert.ok(huyen.filter(c => Math.cos(c.huye - Math.atan2(c.x - 7, c.z)) > .2).length > huyen.length * .9); assert.ok(!(lejos.susto > 0));
});
test('un atropello reparte papeles: unos huyen, otros ayudan, otros miran', () => {
  const sim = mundo(), L = gente(sim, 60, 0, 8), m = creaMente(sim); m.pasa('atropello', 7, 0, true); m.pasa('derribado', 7, 0); corre(m, 1);
  const r = { huyen: L.filter(c => c.susto > 0).length, ayudan: L.filter(c => c.mente.ayuda).length, miran: L.filter(c => c.mente.curiosea || c.quieto > 0).length }; console.log(JSON.stringify(r)); assert.ok(r.huyen > 0 && r.ayudan > 0 && r.miran > 0);
});
test('un edificio tapa la vista: quien esta detras no ve el arma', () => {
  const sim = mundo((x, z) => z > 3 && z < 6.5), L = gente(sim, 8, 0, 10), m = creaMente(sim); m.pasa('arma', 7, 0, true); corre(m, 1); assert.equal(L.filter(c => c.susto > 0 || c.quieto > 0).length, 0);
});
test('se acuerda del jugador y se aparta al verlo otra vez; quien no lo ha visto hacer nada, no', () => {
  const sim = mundo(), [a] = gente(sim, 1, 0, 10), m = creaMente(sim); a.look = 101; m.pasa('disparo', 0, 0, true); corre(m, 2); assert.ok(a.mente.recuerda > .5); a.susto = 0; a.mente.miedo = 0;
  const [, b] = gente(sim, 1, 3, 10); sim.p.x = 0; sim.p.z = 2; corre(m, 1); assert.ok(a.susto > 0); assert.ok(!(b.susto > 0));
});
test('el caracter es siempre el mismo y varia entre personas', () => { assert.deepEqual(caracter(77), caracter(77)); const v = Array.from({ length: 50 }, (_, i) => caracter(i * 13 + 1).valor); assert.ok(Math.max(...v) - Math.min(...v) > .6); });
