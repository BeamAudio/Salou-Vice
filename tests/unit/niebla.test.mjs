import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaNiebla } from '../../src/niebla.js';
import { rodea } from '../../src/agente_mente.js';
import { foto, estado } from '../../src/partida.js';
test('la niebla se despeja al pasar, las zonas se desbloquean al llegar y se guarda', () => {
  const E = {}, Z = [['Salou', 0, 0, 900], ['Cambrils', -6000, 1000, 1200]], D = []; let N = creaNiebla(E, Z, { alDescubrir: (...a) => D.push(a) }); assert.ok(!N.descubierto(0, 0)); N.paso(700, 0); assert.ok(N.descubierto(700, 0) && !N.descubierto(-500, 0)); assert.equal(D.length, 0); N.paso(300, 0); assert.deepEqual(D, [['Salou', 1, 2]]); assert.ok(N.descubierto(-700, 0) && !N.descubierto(-6000, 1000));
  const E2 = estado(JSON.parse(JSON.stringify(foto(E, 1)))); N = creaNiebla(E2, Z); assert.ok(N.abierta('Salou') && N.descubierto(-700, 0) && !N.abierta('Cambrils')); assert.ok(JSON.stringify(E2.mapa).length < 4000); creaNiebla(estado({}), Z);
});
test('a pie se rodea un coche para llegar a la puerta del otro lado, sin chocar con el', () => {
  const M = { inBuilding: () => -1 }, c = { x: 0, z: 0, h: 0 }; for (const [x, z] of [[-4, 0], [-3, 3], [0, 6], [0, -6], [-2, -1]]) { const q = { x, z }; let t = 0, pisa = 0; for (; t < 12 && Math.hypot(q.x - 1.55, q.z) > .5; t += 1 / 60) { const a = rodea(M, q, 1.55, 0, [c]); q.x += Math.sin(a) * 3 / 60; q.z += Math.cos(a) * 3 / 60; if (Math.abs(q.x) < 1.05 && Math.abs(q.z) < 2.4) pisa++; } assert.ok(t < 8, `desde ${x},${z}: ${t.toFixed(1)} s`); assert.equal(pisa, 0); }
});
