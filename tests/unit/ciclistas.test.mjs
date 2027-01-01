// Ciclistas por el carril bici y la calzada, y coches que adelantan a lo que va despacio o esta parado
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargaMapa } from '../lib/mapa.mjs';
import { creaRed } from '../../src/red.js';
import { creaTrafico } from '../../src/trafico.js';
import { CARRIL } from '../../src/carril.js';
import { azar } from '../../src/core/semilla.js';

const M = await cargaMapa(), red = creaRed(M);
const mundo = (p, mas = {}) => Object.assign(Object.create(CARRIL), { M, red, traffic: [], obstaculos: [], saltos: 0, hora: 13, vida: null, p: { x: p.x + 3000, z: p.z, mode: 'foot', h: 0, v: 0 }, peatonEn: () => false, ...mas });
const pon = (sim, c) => { Object.assign(c, { side: 1, look: 1, color: '#fff' }); Object.assign(c, sim.target(c)); c.x0 = c.x; c.z0 = c.z; sim.traffic.push(c); return c; };
const corre = (sim, seg, cada = () => {}) => { const T = creaTrafico(M, red), dt = 1 / 20; for (let i = 0, t = 0; i < seg * 20; i++) { T.paso(sim, dt, t += dt); const q = sim.porRutar?.shift(); if (q && !q.dead) sim.ponRuta(q); for (const c of sim.traffic) { const g = sim.target(c); if (c.esquiva) { const o = Math.min(1, c.esquiva, 6 - c.esquiva) * 2.8; g.x += Math.cos(g.h) * o; g.z -= Math.sin(g.h) * o; } sim.gobierna(c, g, dt); } cada(t); sim.muertos = (sim.muertos || 0) + sim.traffic.filter(c => c.dead).length; sim.traffic = sim.traffic.filter(c => !c.dead); } };

test('las bicis circulan por carril bici y calles, sin autovias, y llegan lejos', () => {
  azar.fija(5); const sim = mundo({ x: 333, z: -200 });
  const E = M.E.filter(e => e.cls === 10 && e.len > 20 && Math.hypot(e.p[0] - 333, e.p[1] + 200) < 900);
  for (let k = 0; k < 12; k++) pon(sim, { e: E[k * 7 % E.length], dir: 1, s: 5, v: 4, type: 'bici' });
  let mal = 0, carril = 0, n = 0; corre(sim, 150, () => { for (const c of sim.traffic) { n++; if (c.e.cls < 3) mal++; if (c.e.cls === 10) carril++; } });
  const media = sim.traffic.reduce((s, c) => s + Math.hypot(c.x - c.x0, c.z - c.z0), 0) / sim.traffic.length;
  console.log(`tramos ${E.length}, quedan ${sim.traffic.length} de 12, en carril bici ${(carril / n * 100).toFixed(0)} %, alejamiento ${media.toFixed(0)} m`);
  assert.equal(mal, 0); assert.ok(sim.traffic.length >= 9, `quedan ${sim.traffic.length}`); assert.ok(media > 120);
});

// una calle larga de doble sentido y sin nada mas
const larga = M.E.filter(e => !e.one && e.cls >= 4 && e.cls <= 5 && e.len > 170 && !(red.pasos.get(e.i) || []).length).sort((a, b) => b.len - a.len)[0];
test('un coche adelanta al autobus parado si no viene nadie, y espera si viene', () => {
  for (const viene of [false, true]) {
    azar.fija(3); const sim = mundo({ x: larga.p[0], z: larga.p[1] }), bus = M.at(larga, 80), h = Math.atan2(bus.dx, bus.dz), o = Math.max(.3, larga.hw - 1.5);
    sim.obstaculos = [{ x: bus.x + bus.mx * o, z: bus.z + bus.mz * o, h, L: 4.4, w: 1.4, parado: true, bus: true }];
    const c = pon(sim, { e: larga, dir: 1, s: 20, v: 8, type: 'sedan' }); if (viene) for (let k = 0; k < 6; k++) pon(sim, { e: larga, dir: -1, s: larga.len - 150 - k * 14, v: 8, type: 'sedan' });
    let pasa = null, choque = 1e9; corre(sim, 30, t => { if (pasa === null && (c.e !== larga || c.s > 92)) pasa = t; for (const q of sim.traffic) if (q !== c && q.dir < 0 && q.e === larga) choque = Math.min(choque, Math.hypot(q.x - c.x, q.z - c.z)); });
    console.log(viene ? 'con trafico de frente' : 'sin nadie', 'pasa a los', pasa?.toFixed(1), 's; separacion minima', choque === 1e9 ? '-' : choque.toFixed(1));
    assert.ok(pasa !== null && pasa < (viene ? 28 : 16)); if (viene) assert.ok(choque > 1.7, `choque ${choque}`);
  }
});
test('un coche no se queda detras de una bici: la adelanta', () => {
  azar.fija(4); const sim = mundo({ x: larga.p[0], z: larga.p[1] }); const b = pon(sim, { e: larga, dir: 1, s: 30, v: 4, type: 'bici' }), c = pon(sim, { e: larga, dir: 1, s: 10, v: 8, type: 'sedan' });
  let pasa = null; corre(sim, 20, t => { if (pasa === null && c.e === b.e && c.s > b.s + 3) pasa = t; }); console.log('adelanta a los', pasa, 's'); assert.ok(pasa !== null);
});
