import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ola, creaOndas, OLAS } from '../../src/agua.js';
import { cajaRayo, ajusta, alcance } from '../../src/camara.js';
import { solapa, creaAccidentes } from '../../src/accidentes.js';

test('el oleaje es suave, no pasa de su amplitud y se apaga en la orilla', () => {
  const tope = OLAS.reduce((s, o) => s + o[3], 0); let max = 0, salto = 0;
  for (let t = 0; t < 40; t += .5) for (let x = 0; x < 200; x += 7) { const y = ola(x, x * .7, t, 30), z = ola(x + .1, x * .7, t, 30); max = Math.max(max, Math.abs(y)); salto = Math.max(salto, Math.abs(y - z)); assert.ok(Math.abs(ola(x, 5, t, .05)) < .08); }
  assert.ok(max > .15 && max <= tope + .06, 'max ' + max); assert.ok(salto < .06, 'salto ' + salto);
});
test('una perturbacion se propaga como ola, no crece y acaba en calma', () => {
  const o = creaOndas(64, .4); o.toca(0, 0, .8, .05); for (let i = 0; i < 18; i++) o.paso(); const e = o.h.reduce((s, v) => s + Math.abs(v), 0), lejos = Math.abs(o.en(2.4, 0)) + Math.abs(o.en(2.8, 0)) + Math.abs(o.en(3.2, 0)); assert.ok(lejos > 1e-4); assert.ok(e < 40);
  for (let i = 0; i < 900; i++) o.paso(); assert.equal(o.viva, 0);
});
test('la camara se para antes del coche y de la pared, y vuelve poco a poco', () => {
  assert.ok(Math.abs(cajaRayo(0, 1, 0, 0, 0, 1, 0, 5, 0, 1, 2, 0, 1.5) - 3) < 1e-9); assert.equal(cajaRayo(0, 3, 0, 0, 0, 1, 0, 5, 0, 1, 2, 0, 1.5), Infinity);
  const M = { H: () => 0, inBuilding: (x, z) => z > 6 ? 1 : -1, bTop: () => 10 }, W = { near: () => [] }, sim = { traffic: [{ x: 0, z: 4, h: 0, type: 'sedan', mesh: { position: { y: 0 } } }], loose: [] };
  const d = alcance({ M, W, sim }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, 8); assert.ok(d > 1 && d < 1.7, 'coche ' + d); const e = alcance({ M, W, sim: { traffic: [], loose: [] } }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, 8); assert.ok(e > 5 && e < 6.1, 'pared ' + e);
  assert.equal(ajusta(5, 2, .016), 2); assert.ok(ajusta(2, 5, .016) < 2.3);
});
test('dos coches del trafico chocan, se bajan los conductores, discuten y se van', () => {
  assert.ok(solapa({ x: 0, z: 0, h: 0, type: 'sedan' }, { x: 0, z: 4, h: 0, type: 'sedan' })); assert.equal(solapa({ x: 0, z: 0, h: 0, type: 'sedan' }, { x: 2.5, z: 0, h: 0, type: 'sedan' }), null);
  const c = (id, z, v) => ({ id, x: 0, z, h: 0, s: 50, v, type: 'sedan', look: id }), a = c(1, 0, 9), b = c(2, 4.2, 0), dichos = [], sim = { p: { x: 0, z: 0 }, traffic: [a, b], peds: [], reloj: 0, dice: (q, t) => dichos.push(t), cuerpos_: [] }, A = creaAccidentes(sim); let maxP = 0;
  for (let i = 0; i < 60 * 80; i++) { sim.reloj += 1 / 60; A.paso(1 / 60); maxP = Math.max(maxP, sim.peds.length); for (const q of sim.peds) if (q.down) { q.cae = (q.cae || 0) + 1; if (q.cae > 200) q.down = false; } }
  assert.equal(maxP, 2); assert.ok(dichos.length >= 2); assert.equal(sim.peds.length, 0, 'vuelven al coche'); assert.equal(A.partes.length, 0); assert.ok(!a.vacio && !b.vacio && a.averiado < 1);
});
