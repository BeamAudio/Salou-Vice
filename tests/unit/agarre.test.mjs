import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaAgarre } from '../../src/agarre.js';

const mundo = (mas = {}) => { const p = { x: 0, z: 0, h: 0, v: 0, mode: 'foot', ...mas }, sim = { p, exit() { p.mode = 'foot'; p.veh = null; } }, A = creaAgarre(sim), r = []; for (const k of ['reducido', 'suelto', 'sacado']) A.al[k] = () => r.push(k); return { p, A, r }; };
const pulsa = (A, seg, cada) => { for (let i = 0; i * .05 < seg && A.activo; i++) A.paso(.05, { jump: cada && i % cada < 1 }); };

test('si no haces nada, te reducen', () => { const { p, A, r } = mundo(), q = { x: .8, z: 0 }; assert.ok(A.intenta(q, 'policia')); assert.ok(p.sujeto); pulsa(A, 5, 0); assert.deepEqual(r, ['reducido']); assert.ok(!p.sujeto && !q.sujeta); });
test('pulsando deprisa te sueltas y quien te agarraba cae; dejar la tecla pulsada no sirve', () => {
  const { A, r } = mundo(), q = { x: .8, z: 0 }; A.intenta(q, 'policia'); pulsa(A, 5, 4); assert.deepEqual(r, ['suelto']); assert.ok(q.down && q.golpe);
  const m = mundo(); m.A.intenta({ x: .8, z: 0 }, 'policia'); pulsa(m.A, 5, 1); assert.deepEqual(m.r, ['reducido']);
});
test('en el coche parado te sacan; si arrancas a tiempo, no', () => {
  const a = mundo({ mode: 'car', veh: { type: 'sedan' } }); assert.ok(a.A.intenta({ x: 1.5, z: 0 }, 'vecino')); pulsa(a.A, 4, 0); assert.deepEqual(a.r, ['sacado']); assert.equal(a.p.mode, 'foot'); assert.ok(a.p.derribado > 0);
  const b = mundo({ mode: 'car', veh: { type: 'sedan' } }); b.A.intenta({ x: 1.5, z: 0 }, 'policia'); b.p.v = 5; pulsa(b.A, 4, 0); assert.deepEqual(b.r, []); assert.equal(b.p.mode, 'car');
});
test('nadie agarra de lejos, ni a quien esta en el suelo, ni dos a la vez', () => { const { p, A } = mundo(); assert.ok(!A.intenta({ x: 3, z: 0 }, 'vecino')); p.derribado = 1; assert.ok(!A.intenta({ x: .5, z: 0 }, 'vecino')); p.derribado = 0; assert.ok(A.intenta({ x: .5, z: 0 }, 'vecino')); assert.ok(!A.intenta({ x: -.5, z: 0 }, 'vecino')); });
