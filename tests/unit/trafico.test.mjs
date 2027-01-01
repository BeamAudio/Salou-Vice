// Escenario de trafico sin navegador: una rotonda real con muchos coches durante 10 minutos de juego
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargaMapa } from '../lib/mapa.mjs';
import { creaRed } from '../../src/red.js';
import { creaTrafico } from '../../src/trafico.js';
import { CARRIL } from '../../src/carril.js';
import { azar } from '../../src/core/semilla.js';
import { DRIVE } from '../../src/map.js';

const M = await cargaMapa();

function escenario(semilla, coches, segundos) {
  azar.fija(semilla);
  const red = creaRed(M), r = azar.flujo('escenario');
  // la rotonda mas cercana al centro de Salou
  let centro = null, mejor = 1e9;
  for (const e of red.rotonda.keys()) { const d = Math.hypot(e.p[0] - 333, e.p[1] + 200); if (d < mejor) { mejor = d; centro = { x: e.p[0], z: e.p[1] }; } }
  const cerca = M.E.filter(e => e.cls < DRIVE && Math.hypot(e.p[0] - centro.x, e.p[1] - centro.z) < 220 && e.len > 8);
  const sim = Object.assign(Object.create(CARRIL), { M, red, traffic: [], obstaculos: [], saltos: 0, hora: 13, vida: null, p: { x: centro.x + 500, z: centro.z, mode: 'foot', h: 0, v: 0 }, peatonEn: () => false, claxon() {} });
  const nace = () => {
    const e = cerca[Math.floor(r() * cerca.length)], dir = e.one || r() < .5 ? 1 : -1, s = r() * e.len;
    const c = { e, dir, s: dir > 0 ? s : e.len - s, side: 1, v: 5, type: 'sedan', look: Math.floor(r() * 999) };
    Object.assign(c, sim.target(c));
    if (sim.traffic.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 10)) return;
    c.ruta = sim.rutaAleatoria(c); sim.traffic.push(c);
  };
  const trafico = creaTrafico(M, red), dt = 1 / 20;
  let peorParado = 0, solapes = 0, muestras = 0, recorrido = 0, t = 0;
  for (let i = 0; i < segundos * 20; i++) {
    for (let k = 0; k < 3 && sim.traffic.length < coches; k++) nace();
    trafico.paso(sim, dt, t += dt); { const q = sim.porRutar?.shift(); if (q && !q.dead) sim.ponRuta(q); }
    for (const c of sim.traffic) {
      recorrido += c.v * dt; sim.gobierna(c, sim.target(c), dt); // lo mismo que hace el juego
      if (Math.hypot(c.x - centro.x, c.z - centro.z) > 350) c.dead = true;
      c.quieto = c.v < .3 ? (c.quieto || 0) + dt : 0; peorParado = Math.max(peorParado, c.quieto);
    }
    for (let j = sim.traffic.length - 1; j >= 0; j--) if (sim.traffic[j].dead) sim.traffic.splice(j, 1);
    if (i % 20 === 0) {
      const L = sim.traffic;
      for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) if (Math.hypot(L[a].x - L[b].x, L[a].z - L[b].z) < 1.6 && L[a].e === L[b].e && L[a].dir === L[b].dir) solapes++;
      muestras += L.length;
    }
  }
  return { peorParado, solapes: solapes / muestras, media: recorrido / segundos / coches };
}

for (const [coches, semilla] of [[10, 1], [22, 2], [34, 3]]) test(`rotonda con ${coches} coches: ninguno atascado mas de 60 s, apenas se pisan y se circula`, () => {
  const r = escenario(semilla, coches, 600);
  console.log(`coches ${coches}: parado max ${r.peorParado.toFixed(0)} s, solapes ${(r.solapes * 100).toFixed(2)}%, velocidad media ${(r.media * 3.6).toFixed(0)} km/h`);
  assert.ok(r.peorParado <= 60, `parado ${r.peorParado}`);
  assert.ok(r.solapes < .01, `solapes ${r.solapes}`);
  assert.ok(r.media > 2, `media ${r.media}`);
});

test('las rotondas del mapa son de sentido unico y giran como en España', () => {
  const anillos = new Map(); for (const e of M.E) if (e.anillo !== undefined) { if (!anillos.has(e.anillo)) anillos.set(e.anillo, []); anillos.get(e.anillo).push(e); }
  assert.ok(anillos.size > 300, `solo ${anillos.size}`);
  for (const l of anillos.values()) {
    let a = 0; for (const e of l) for (let k = 0; k + 1 < e.np; k++) a += (e.p[2 * k] - l[0].p[0]) * (e.p[2 * k + 3] - l[0].p[1]) - (e.p[2 * k + 2] - l[0].p[0]) * (e.p[2 * k + 1] - l[0].p[1]);
    assert.ok(a < 0 && l.every(e => e.one), 'rotonda al reves');
  }
});

test('los coches siguen su ruta, no dan la vuelta en mitad de la calle ni van contra direccion', () => {
  azar.fija(7); const red = creaRed(M), r = azar.flujo('escenario'), x0 = 333, z0 = -200;
  const cerca = M.E.filter(e => e.cls < 8 && Math.hypot(e.p[0] - x0, e.p[1] - z0) < 320 && e.len > 20);
  const sim = Object.assign(Object.create(CARRIL), { M, red, traffic: [], obstaculos: [], saltos: 0, hora: 13, vida: null, p: { x: x0 + 2000, z: z0, mode: 'foot', h: 0, v: 0 }, peatonEn: () => false });
  for (let k = 0; k < 400 && sim.traffic.length < 30; k++) {
    const e = cerca[Math.floor(r() * cerca.length)], dir = e.one || r() < .5 ? 1 : -1, c = { e, dir, s: e.len * .3, side: 1, v: 5, type: 'sedan', look: 1 };
    Object.assign(c, sim.target(c)); if (sim.traffic.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 10)) continue;
    c.x0 = c.x; c.z0 = c.z; sim.traffic.push(c);
  }
  const trafico = creaTrafico(M, red), dt = 1 / 20; let t = 0, cruces = 0, fuera = 0, vueltas = 0, contra = 0, lejos = 0;
  for (let i = 0; i < 180 * 20; i++) {
    const antes = sim.traffic.map(c => [c.e, c.dir, c.ruta]);
    trafico.paso(sim, dt, t += dt); { const q = sim.porRutar?.shift(); if (q && !q.dead) sim.ponRuta(q); }
    sim.traffic.forEach((c, k) => {
      const [e, d, ruta] = antes[k]; if (e.one && c.dir < 0 && c.e === e || c.e.one && c.dir < 0) contra++;
      if (c.e === e && c.dir !== d) { const n = d > 0 ? e.b : e.a; if (M.nodes.get(n).filter(o => o.cls < DRIVE).length > 1) vueltas++; }
      if (c.e !== e && ruta?.length > 1) { cruces++; const n = c.dir > 0 ? c.e.b : c.e.a; if (n !== ruta[1]) fuera++; }
      sim.gobierna(c, sim.target(c), dt); lejos = Math.max(lejos, Math.hypot(c.x - c.x0, c.z - c.z0)); c.max = Math.max(c.max || 0, Math.hypot(c.x - c.x0, c.z - c.z0));
    });
    sim.traffic = sim.traffic.filter(c => !c.dead);
  }
  const media = sim.traffic.reduce((s, c) => s + c.max, 0) / sim.traffic.length;
  console.log(`cruces con ruta ${cruces}, fuera de ella ${fuera}, vueltas ${vueltas}, contra direccion ${contra}, alejamiento medio ${media.toFixed(0)} m, quedan ${sim.traffic.length}`);
  assert.equal(contra, 0); assert.equal(vueltas, 0); assert.ok(cruces > 200); assert.ok(fuera <= cruces * .03, `fuera ${fuera}/${cruces}`); assert.ok(media > 250, `media ${media}`);
});
