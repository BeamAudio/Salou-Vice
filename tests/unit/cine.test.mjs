import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaCine } from '../../src/juego/cine.js';
import { creaHistoria } from '../../src/juego/historia.js';
function monta({ muro = null } = {}) {
  const p = { x: 0, y: 0, z: 0, h: 0, v: 0, mode: 'foot' }, M = { H: () => 1, inBuilding: (x, z) => muro?.(x, z) ? 1 : -1, nearRoad: (x, z) => ({ x, z, dx: 1, dz: 0, e: { hw: 3, cls: 5 } }) }, W = { groundY: () => 1 }, sim = { peds: [], reloj: 0 }, dichas = [];
  const cine = creaCine({ M, W, p, sim, habla: { di: (c, t) => dichas.push(t), calla() {} } }), E = {}, dest = { q: null }, paneles = []; let est = 0;
  const h = creaHistoria({ cine: () => cine, E, sim, M, p, gps: { get dest() { return dest.q; }, pon(x, z, n) { dest.q = { x, z, n }; }, quita() { dest.q = null; } }, geo: (a, b) => [(b - 1.13) * 83000, (41.075 - a) * 111000], panel: (...a) => paneles.push(a), toast() {}, cobra: n => E.dinero = (E.dinero || 0) + n, guarda() {}, delito: n => est = n, estrellas: () => est, hogar: { x: 3, z: 0 }, comer: [{ lx: 40, lz: 5 }], discos: [{ x: 60, z: 9, h: 0 }] });
  const camara = { position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } }, fov: 50, lookAt(x, y, z) { this.m = [x, y, z]; }, updateProjectionMatrix() {} };
  return { p, M, sim, cine, E, h, paneles, dichas, camara, dest, pon: n => est = n, corre: (s, cada) => { for (let i = 0; i < s * 30 && cine.activa; i++) { cine.paso(1 / 30); cine.camara(camara, i / 30); cada?.(camara); } } };
}
test('quien empieza juega la historia entera, escena a escena, y no puede dejarla', async () => {
  const g = monta(); let fin = false; g.h.prologo(() => fin = true); assert.ok(g.cine.activa && g.p.enCine); let malos = 0; g.corre(120, c => { if (![c.position.x, c.position.y, c.position.z, ...c.m].every(Number.isFinite) || c.position.y < 1.2) malos++; }); assert.equal(malos, 0); assert.ok(!g.cine.activa, 'el prologo acaba solo'); assert.equal(g.E.historia.paso, 1); await new Promise(r => setTimeout(r, 260)); g.corre(20); assert.ok(fin); assert.ok(g.dichas.length >= 3, 'Marta habla con su voz');
  assert.ok(g.h.frena()); g.h.abre(); assert.ok(!JSON.stringify(g.paneles.at(-1)).includes('Dejarla'));
  for (let n = 1; n < 9; n++) { assert.equal(g.E.historia.paso, n); if (n === 7) { g.h.paso(.1); g.pon(0); g.h.paso(.1); assert.ok(g.cine.activa); g.corre(30); continue; }
    const q = g.dest.q; g.p.x = q.x + 2; g.p.z = q.z; g.p.mode = n === 5 ? 'car' : 'foot'; g.h.paso(.1); if (n !== 5) { let ir = null; g.h.contexto((d, r, t, f) => ir = f, o => Math.hypot(o.x - g.p.x, o.z - g.p.z)); assert.ok(ir, 'se puede hablar en el capitulo ' + n); ir(); } assert.ok(g.cine.activa, 'hay escena en el capitulo ' + n); g.cine.salta(); await new Promise(r => setTimeout(r, 270)); g.cine.salta(); }
  assert.ok(g.E.historia.hecha && !g.E.historia.obligada && !g.h.frena()); assert.equal(g.E.dinero, 480); console.log('# dinero', g.E.dinero);
});
test('con la policia detras no hay escena, y la camara no se mete en las paredes', () => {
  const g = monta({ muro: (x, z) => z > 2 }); const a = { x: 0, z: 0, h: 0 }, b = { x: 0, z: 1.5, h: Math.PI }; for (const [n, ...r] of [['hombro', a, b], ['hombro', b, a], ['cara', a, b], ['dos', a, b], ['orbita', a, 5]]) { const f = g.cine.PLANOS[n](...r); for (let u = 0; u <= 1; u += .1) { const o = f(u); assert.ok(o.c.z < 2.2, n + ' ' + o.c.z); } }
});
