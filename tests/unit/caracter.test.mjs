import { test } from 'node:test';
import assert from 'node:assert/strict';
import { persona } from '../../src/caracter.js';
import { creaAndante } from '../../src/fisica/paso.js';
test('cada persona es distinta y siempre la misma', () => {
  const A = {}, R = new Set(), firmas = new Set(); for (let l = 1; l <= 3000; l++) { const P = persona(l); A[P.andar] = (A[P.andar] || 0) + 1; R.add(P.ropa); firmas.add(JSON.stringify(P)); } console.log('# andares', A, 'colores', R.size);
  assert.equal(firmas.size, 3000); assert.ok(Object.keys(A).length === 8 && Object.values(A).every(n => n > 60)); assert.ok(R.size > 20); assert.deepEqual(persona(77), persona(77));
});
test('andan de maneras que se distinguen a simple vista, sin romper la pierna', () => {
  const de = k => { for (let l = 1; ; l++) if (persona(l).andar === k) return l; }, M = {};
  for (const k of ['chulo', 'mayor', 'timido', 'elegante', 'energico']) { const g = creaAndante(de(k)); let z = 0, tr = 0, ancho = 0, n = 0; for (let i = 0; i < 480; i++) { z += 1.2 / 60; g.actualiza(1 / 60, { x: 0, z, h: 0, v: 1.2 }, () => 0); if (i > 120) { const c = g.cuerpos, p = c.pecho.p, q = c.pelvis.p; tr += Math.atan2(p.z - q.z, p.y - q.y); ancho += Math.abs(c.pieI.p.x - c.pieD.p.x); n++; for (const b of Object.values(c)) assert.ok(Number.isFinite(b.p.y) && b.p.y > -.1 && b.p.y < 2.2); } } M[k] = [+(tr / n).toFixed(3), +(ancho / n).toFixed(3)]; }
  console.log('# inclinacion del tronco y separacion de pies', M); assert.ok(M.mayor[0] > M.chulo[0] + .06); assert.ok(M.chulo[1] > M.elegante[1] + .04);
});
