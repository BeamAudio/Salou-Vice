// Pegar, apuntar y nadar son fuerzas sobre el cuerpo, no posturas
import { test } from 'node:test';
import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import { creaMotor } from '../../src/fisica/motor.js';
import { creaAndante } from '../../src/fisica/paso.js';
await R.init();
const dt = 1 / 60, mundo = H => ({ H, X0: 0, Z0: 0, bld: { N: 0, off: [0], xy: [] }, cB: new Map() });
const persona = F => { const g = creaAndante(7), e = { x: 0, z: 0, h: 0, v: 0 }; g.actualiza(dt, e, () => 0); return { g, e, m: F.muneco({ x: 0, z: 0, y: 0, h: 0, guia: g, desde: g }) }; };
const corre = (F, q, s, cada = () => {}) => { for (let i = 0; i < s * 60; i++) { if (i % 2 === 0 && q.m.guiado && !q.m.nadando) q.g.actualiza(dt * 2, q.e, () => 0); cada(i * dt); F.paso(dt, []); } };
test('el puño llega con velocidad de verdad y quien pega sigue en pie', () => {
  const F = creaMotor(R, mundo(() => 0)), q = persona(F); corre(F, q, 1); let v = null; q.m.pega({ meta: () => ({ x: 0, y: 1.6, z: .68 }), alDar: V => { v = V; } }); corre(F, q, 1.2);
  console.log('# puño a', v?.toFixed(1), 'm/s'); assert.ok(v > 3 && v < 16, `${v}`); assert.ok(q.m.guiado); assert.ok(!q.m.ocupado);
});
test('al aire tambien se pega, y no se cae', () => { const F = creaMotor(R, mundo(() => 0)), q = persona(F); corre(F, q, 1); let fallo = false; q.m.pega({ meta: () => ({ x: 0, y: 1.5, z: 3 }), falla: () => { fallo = true; } }); corre(F, q, 1.5); assert.ok(fallo && q.m.guiado); });
test('apunta con las manos delante; el disparo las levanta y vuelven', () => {
  const F = creaMotor(R, mundo(() => 0)), q = persona(F); corre(F, q, 1); corre(F, q, 1.2, () => q.m.apunta(0)); const a = q.m.punta('D'); assert.ok(a.z > .3 && a.y > 1.2, JSON.stringify(a));
  q.m.retroceso(0, 4); let sube = 0; corre(F, q, .25, () => { q.m.apunta(0); sube = Math.max(sube, q.m.punta('D').y - a.y); }); corre(F, q, .8, () => q.m.apunta(0)); const b = q.m.punta('D');
  console.log('# retroceso', (sube * 100).toFixed(0), 'cm'); assert.ok(sube > .02); assert.ok(Math.abs(b.y - a.y) < .06 && q.m.guiado);
});
for (const v of [0, 1, 2.2]) test(`nadando a ${v} m/s flota, respira y avanza con quien manda`, () => {
  const F = creaMotor(R, mundo(() => -4)), q = persona(F), n = { x: 0, z: 0, h: 0, v, sup: () => 0 }; let y = 0, k = 0, hondo = 0, mano = [9, -9]; for (const b of Object.values(q.m.cuerpos)) { const c = b.translation(); b.setTranslation({ x: c.x, y: c.y - 1.2, z: c.z }, true); }
  corre(F, q, 8, t => { n.z += v * dt; q.m.nada(n); if (t > 3) { const c = q.m.cuerpos.cabeza.translation(), M = q.m.punta('D'), p = q.m.cuerpos.pecho.translation(); y += c.y; k++; hondo = Math.min(hondo, c.y); mano = [Math.min(mano[0], M.z - p.z), Math.max(mano[1], M.z - p.z)]; } });
  const p = q.m.posicion(); console.log(`# a ${v}: cabeza ${(y / k).toFixed(2)} m (min ${hondo.toFixed(2)}), separada ${Math.hypot(p.x - n.x, p.z - n.z).toFixed(2)} m, mano de ${mano.map(a => a.toFixed(2))}`);
  assert.ok(y / k > -.25 && y / k < .6); assert.ok(Math.hypot(p.x - n.x, p.z - n.z) < 1.6); if (v) assert.ok(mano[1] - mano[0] > .45, 'bracea');
});
