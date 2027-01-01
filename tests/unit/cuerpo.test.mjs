// El cuerpo fisico permanente: anda siguiendo sus reglas, cede a un empujon, cae con un golpe y vuelve a andar
import { test } from 'node:test';
import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import { creaMotor } from '../../src/fisica/motor.js';
import { creaAndante } from '../../src/fisica/paso.js';

await R.init();
const M = { H: () => 0, X0: 0, Z0: 0, bld: { N: 0, off: [0], xy: [] }, cB: new Map() }, dt = 1 / 60;
const persona = (F, v, x = 0) => { const g = creaAndante(7), e = { x, z: 0, h: 0, v }; g.actualiza(dt, e, () => 0); return { g, e, m: F.muneco({ x, z: 0, y: 0, h: 0, guia: g, desde: g }) }; };
// el dibujo (y la guia) van a 30 por segundo; la fisica, a 60
const corre = (F, L, seg, cada = () => {}) => { for (let i = 0; i < seg * 60; i++) { if (i % 2 === 0) for (const q of L) if (q.m.guiado) { q.e.z += q.e.v * dt * 2; q.g.actualiza(dt * 2, q.e, () => 0); } F.paso(dt, []); cada(i * dt); } };
const error = q => { let s = 0, n = 0; for (const k in q.m.cuerpos) { const a = q.m.cuerpos[k].translation(), b = q.g.cuerpos[k].p; s += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); n++; } return s / n; };

test('quieto, andando y corriendo, el cuerpo va con sus pasos y no se cae solo', () => {
  for (const v of [0, 1.3, 2.8, 4.8]) {
    const F = creaMotor(R, M), q = persona(F, v); let peor = 0, suma = 0, n = 0; corre(F, [q], 6, t => { if (t > 1) { const e = error(q); peor = Math.max(peor, e); suma += e; n++; } });
    console.log(`a ${v} m/s: error medio ${(suma / n * 100).toFixed(1)} cm, peor ${(peor * 100).toFixed(1)} cm, guiado ${q.m.guiado}`);
    assert.ok(q.m.guiado, 'se ha caido solo'); assert.ok(suma / n < .08);
  }
});
test('un empujon lo desequilibra sin tumbarlo y vuelve a su paso', () => {
  const F = creaMotor(R, M), q = persona(F, 1.3); corre(F, [q], 1); q.m.golpea('pecho', { x: 90, y: 0, z: 0 }, { fuerte: false }); let peor = 0; corre(F, [q], .5, () => { peor = Math.max(peor, error(q)); }); corre(F, [q], 2);
  console.log(`empujon: se aparta ${(peor * 100).toFixed(0)} cm y queda a ${(error(q) * 100).toFixed(1)} cm`); assert.ok(q.m.guiado); assert.ok(peor > .05 && error(q) < .08);
});
test('un coche lo tumba, se levanta y sigue andando con el mismo cuerpo', () => {
  const F = creaMotor(R, M), q = persona(F, 0), c = F.coche('sedan', 0, -9, 0, 11); let cae = null; corre(F, [q], 2, t => { if (cae === null && !q.m.guiado) cae = t; });
  assert.ok(cae !== null, 'no cae'); F.quitaCoche(c); let pie = null; for (let t = 0; t < 14 && pie === null; t += dt) { F.paso(dt, []); if (q.m.recuperado) pie = t; }
  console.log(`cae a los ${cae.toFixed(2)} s y esta en pie ${pie?.toFixed(1)} s despues`); assert.ok(pie !== null, 'no se levanta');
  const p = q.m.posicion(); q.g = creaAndante(7); Object.assign(q.e, { x: p.x, z: p.z, h: q.m.rumbo(), v: 1.2 }); q.g.actualiza(dt, q.e, () => 0); q.m.encarna(q.g, true); q.e.h = 0; corre(F, [q], 3); assert.ok(q.m.guiado); assert.ok(error(q) < .1, `${error(q)}`);
});
test('coste', () => {
  const F = creaMotor(R, M), L = Array.from({ length: 10 }, (_, i) => persona(F, 1.2 + i * .1, i * 3)); corre(F, L, 1); const t0 = performance.now(); corre(F, L, 5); console.log(`10 cuerpos: ${((performance.now() - t0) / 300).toFixed(2)} ms por paso de fisica`);
});
test('las posturas de los lejanos salen del andar por reglas, con ritmo humano y sin saltos', async () => {
  const { posturas } = await import('../../src/fisica/posturas.js'), P = posturas(), TAU = Math.PI * 2;
  assert.ok(Math.abs(TAU / P.anda.avance - 5.08) < .15 && Math.abs(TAU / P.corre.avance - 2.32) < .1, `${P.anda.avance} ${P.corre.avance}: revisar stride en people.js`);
  for (const k of ['anda', 'corre']) { const L = P[k].posturas; L.forEach((a, i) => { const b = L[(i + 1) % L.length]; for (const n in a) assert.ok(Math.hypot(a[n].p.x - b[n].p.x, a[n].p.y - b[n].p.y, a[n].p.z - b[n].p.z) < .2, `${k} ${n} ${i}`); }); }
});
