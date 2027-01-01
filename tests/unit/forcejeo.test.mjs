// Placajes y manos que agarran, con la fisica de verdad
import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { creaMotor } from '../../src/fisica/motor.js';
import { creaForcejeo } from '../../src/forcejeo.js';
import { creaAgarre } from '../../src/agarre.js';
import { creaAndante } from '../../src/fisica/paso.js';
import { fueraDe, bordillo } from '../../src/peatones.js';

await RAPIER.init();
const mapa = { H: () => 0, bld: { xy: [], off: [0] }, cB: new Map(), X0: -500, Z0: -500 };
function escena() {
  const F = creaMotor(RAPIER, mapa), p = { x: 0, z: 0, y: 0, h: 0, mode: 'foot', hp: 100, derribado: 0 }, sim = { p, fis: F, cuerpos_: [] }; sim.agarre = creaAgarre(sim); const f = sim.forcejeo = creaForcejeo(sim), q = { x: 0, z: 2.4, h: Math.PI };
  // lo que hace sim.js con quien cae
  const paso = mando => { if (q.down && !q.muneco) { q.muneco = F.muneco({ x: q.x, z: q.z, h: q.h, vel: { x: 0, y: 0, z: 0 } }); q.muneco.abalanza(q.golpe.x, q.golpe.z); q.golpe = null; } if (p.derribado > 0 && !p.muneco) { p.muneco = F.muneco({ x: p.x, z: p.z, h: p.h, vel: { x: p.golpe.x, y: .6, z: p.golpe.z } }); } F.paso(1 / 60, []); f.paso(1 / 60, mando); if (p.muneco) { const c = p.muneco.posicion(); p.x = c.x; p.z = c.z; } if (q.muneco) { const c = q.muneco.posicion(); q.x = c.x; q.z = c.z; } };
  return { F, p, q, f, sim, paso };
}
test('se abalanza, te alcanza, caeis los dos y queda agarrado con las manos hasta que te sueltas', () => {
  const { p, q, f, sim, paso } = escena(); let suelto = 0, aviso = 0; sim.agarre.al.suelto = () => suelto++; sim.agarre.al.aviso = () => aviso++;
  assert.ok(f.lanza(q, 'vecino')); for (let i = 0; i < 70 && f.activo?.fase !== 'suelo'; i++) paso({}); assert.equal(f.activo?.fase, 'suelo', 'no ha llegado'); assert.equal(aviso, 1);
  let lejos = 0; for (let i = 0; i < 60; i++) { paso({}); if (i > 15) { const a = q.muneco.cuerpos.anteI.translation(), b = p.muneco.cuerpos.pecho.translation(); lejos = Math.max(lejos, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); } } assert.equal(f.activo.uniones.length, 2); assert.ok(lejos < .62, 'la mano se separa ' + lejos.toFixed(2));
  for (let i = 0; i < 120 && f.activo; i++) paso({ jump: i % 4 < 2 }); assert.equal(suelto, 1); assert.equal(f.activo, null);
});
test('si te apartas, falla y se va al suelo solo', () => {
  const { p, q, f, paso } = escena(); assert.ok(f.lanza(q, 'policia')); p.x = 3; for (let i = 0; i < 120; i++) paso({}); assert.equal(f.activo, null); assert.ok(!p.muneco); assert.ok(q.muneco.cuerpos.pecho.translation().y < .7, 'sigue de pie');
});
test('de pie, las dos manos llegan al pecho de quien tiene sujeto', () => {
  const a = creaAndante(3); for (let i = 0; i < 60; i++) a.actualiza(1 / 60, { x: 0, z: 0, h: 0, v: 0, agarra: true, agarraEn: [0, 1.27, .5] }, () => 0);
  for (const n of ['anteI', 'anteD']) { const c = a.cuerpos[n], q = c.q, v = { x: 0, y: -.15, z: 0 }, tx = 2 * (q.y * v.z - q.z * v.y), ty = 2 * (q.z * v.x - q.x * v.z), tz = 2 * (q.x * v.y - q.y * v.x), m = [c.p.x + v.x + q.w * tx + q.y * tz - q.z * ty, c.p.y + v.y + q.w * ty + q.z * tx - q.x * tz, c.p.z + v.z + q.w * tz + q.x * ty - q.y * tx]; assert.ok(Math.hypot(m[0], m[2] - .5) < .22 && Math.abs(m[1] - 1.27) < .15, n + ' ' + m.map(v => v.toFixed(2))); }
});
test('quien anda sabe donde esta su acera y se para en el bordillo, no en el centro del cruce', () => {
  const e = { cls: 5, hw: 3, len: 80 }, o = { cls: 4, hw: 4 }, M = { at: (_, s) => ({ x: 0, z: s, mx: 1, mz: 0 }), nodes: new Map([[7, [e, o]]]) }, sim = { M, W: { parkW: () => 0 } };
  assert.ok(Math.abs(fueraDe(sim, { e, dir: 1, s: 10, side: 1 }, 1, 10).falta - 2.35) < 1e-9); assert.equal(fueraDe(sim, { e, dir: 1, s: 10, side: 1 }, 4, 10).falta, 0); assert.ok(bordillo(sim, e, 7) > 4.5); assert.ok(bordillo(sim, e, 9) < 1.5);
});
