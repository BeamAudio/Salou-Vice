// Fallos corregidos que no deben volver: playas tierra adentro, pausas descontadas dos veces, infractores y vivienda
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargaMapa } from '../lib/mapa.mjs';
import { PLAYAS, torreEn, rescateEn } from '../../src/world/playas.js';
import { creaDelitosNpc } from '../../src/delitos_npc.js';
import { creaMente } from '../../src/mente.js';
import { pasoPeatones } from '../../src/peatones.js';
import { azar } from '../../src/core/semilla.js';

const M = await cargaMapa();
test('en cada playa hay arena para la torre, agua para el rescate y una orilla a la que llegar', () => {
  for (const [n, x, z] of PLAYAS) {
    const t = torreEn(M, x, z); assert.ok(t && M.playa(...t), n);
    for (const a of [0, .3, .7, 1]) { const r = rescateEn(M, x, z, a); assert.ok(r, n); assert.ok(M.H(r.x, r.z) < -1 && M.H(r.x, r.z) > -3.5, `${n} fondo ${M.H(r.x, r.z)}`); assert.ok(M.H(r.sx, r.sz) > 0, `${n} orilla ${M.H(r.sx, r.sz)}`); assert.ok(Math.hypot(r.x - r.sx, r.z - r.sz) < 130); }
  }
});
test('las pausas de un peaton no se descuentan en su paso (lo hace vida.js, que ademas lo levanta)', () => {
  const c = { x: 0, z: 0, h: 0, look: 5, quieto: 1, phase: 0 }, sim = { M, peds: [c], traffic: [], p: { x: 900, z: 900, mode: 'foot' }, red: { rodados: () => [] } };
  for (let i = 0; i < 10; i++) pasoPeatones(sim, .05, i * .05); assert.equal(c.quieto, 1);
});
test('al dejar de ser infractor, el conductor vuelve a conducir como antes', () => {
  azar.fija(2); const v = { x: 40, z: 0, v: 9, type: 'sedan', con: { v: .9, ambar: undefined, saltaRojo: undefined } }, sim = { p: { x: 0, z: 0 }, peds: [], traffic: [v] };
  const d = creaDelitosNpc({ sim, M: { nearRoad: () => null, names: [] } }); assert.ok(d.generaCoche()); assert.ok(v.con.v > 1.4);
  for (let i = 0; i < 70; i++) { d.activos.length && d.paso(1); if (!d.activos.length) break; } assert.equal(v.con.v, .9); assert.ok(!v.con.saltaRojo);
});
test('tirar basura no es una emergencia: nadie acude a socorrer', () => {
  azar.fija(1); const peds = Array.from({ length: 40 }, (_, i) => ({ x: i % 8, z: 6 + (i / 8 | 0), h: Math.PI, look: 100 + i * 7, phase: 0, v: 1 })), m = creaMente({ M: { inBuilding: () => -1, nearRoad: () => null }, p: { x: 500, z: 500, mode: 'foot', v: 0 }, peds });
  m.pasa('molestia', 4, 0); for (let t = 0; t < 1; t += .05) m.paso(.05); assert.equal(peds.filter(c => c.mente.ayuda || c.susto > 0).length, 0);
});
