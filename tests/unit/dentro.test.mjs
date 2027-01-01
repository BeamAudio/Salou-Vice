// La gente de la discoteca: decide, reacciona, cae y el portero echa
import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import { creaDentro, baile, llenado } from '../../src/dentro.js';
import { creaPosado } from '../../src/fisica/subirse.js';

await RAPIER.init();
const sala = () => ({ ancho: 16, fondo: 12, entrada: { x: 0, z: 4.5 }, muros: [[-1.5, -6, 1.5, -4.6]], pista: [-5, -3.5, 5, 3.5], sitios: [{ id: 'barra', x: 6, z: 0 }],
  gente: [...Array(12)].map((_, i) => ({ x: -4 + (i % 4) * 2.4, z: -2 + Math.floor(i / 4) * 2, h: 0, look: 100 + i * 31, fase: i / 12, baila: true })) });

test('hay mas gente a las 2 que a las 9 de la noche, y el baile mueve cuerpos completos sin saltos', () => {
  assert.ok(llenado(2) > llenado(21) + .3); const c = creaPosado(); let antes = null;
  for (let t = 0; t < 8; t += 1 / 30) { c.posa(baile(1, t * 2, .3), { x: 0, y: 0, z: 0, h: 0 }); const a = c.cuerpos.anteD.p; assert.ok(Number.isFinite(a.x + a.y + a.z)); if (antes) assert.ok(Math.hypot(a.x - antes.x, a.y - antes.y, a.z - antes.z) < .25); antes = { ...a }; }
});
test('cada uno decide por su cuenta: van cambiando de actividad y nadie atraviesa las paredes', () => {
  const S = sala(), D = creaDentro(RAPIER, S, { hora: 2 }), q = { x: 0, z: 5, h: 0, v: 0 }, vistos = new Set();
  for (let i = 0; i < 60 * 40; i++) { D.paso(1 / 30, q, i / 15); for (const g of D.gente) if (!g.fuera) { vistos.add(g.estado); assert.ok(Math.abs(g.x) <= 8 && Math.abs(g.z) <= 6.01, g.estado); } }
  assert.ok(vistos.has('baila') && vistos.has('anda') && vistos.size >= 4, [...vistos].join()); D.cierra();
});
test('arrollar a la gente la tira, los demas reaccionan y el portero te coge y te echa', () => {
  let echado = '', avisos = 0; const S = sala(), D = creaDentro(RAPIER, S, { hora: 2, avisa: () => avisos++, echar: m => echado = m }), q = { x: 0, z: 5, h: 0, v: 0 };
  for (let i = 0; i < 60; i++) D.paso(1 / 30, q, i / 15);
  let caidos = 0; for (let k = 0; k < 60 * 30 && !echado; k++) { const g = D.gente.find(g => !g.fuera && !g.portero && g.estado !== 'caido' && g.pausa <= 0); if (g && !D.agarre) { q.x = g.x + .2; q.z = g.z; q.v = 3.4; } else q.v = 0; D.paso(1 / 30, q, k / 15, {}); caidos = Math.max(caidos, D.gente.filter(g => g.estado === 'caido').length); }
  assert.ok(caidos >= 1, 'nadie cae'); assert.ok(echado, 'el portero no te echa'); assert.ok(avisos >= 1); D.cierra();
});
