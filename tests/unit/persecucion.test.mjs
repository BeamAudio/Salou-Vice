// Persecuciones enteras sin navegador: el modulo real de policia sobre el mapa real
import { creaAgarre } from '../../src/agarre.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cargaMapa } from '../lib/mapa.mjs';
import { creaRed } from '../../src/red.js';
import { azar } from '../../src/core/semilla.js';

// lo minimo de pagina que pide el buscador de rutas para dibujar su columna de luz
globalThis.document = { createElement: () => ({ getContext: () => ({ createLinearGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
const { Gps } = await import('../../src/gps.js');
const { creaPersecucion, creaFicha } = await import('../../src/persecucion.js');
const M = await cargaMapa();

function partida(semilla) {
  azar.fija(semilla);
  const inicio = M.nearRoad(333, -200, 300, e => e.cls >= 4 && e.cls <= 7 && e.len > 40);
  const p = { x: inicio.x, z: inicio.z, y: 0, h: 0, v: 0, vx: 0, vz: 0, mode: 'foot', look: 3, hp: 100 };
  const escena = { add() {}, remove() {} }, E = {}, estado = { estrellas: 0, multas: 0, oculto: false };
  const sim = { red: creaRed(M), traffic: [], peds: [], fis: null, reloj: 0, mesh: () => new THREE.Object3D() };
  sim.p = p; sim.exit = () => { p.mode = 'foot'; p.veh = null; }; sim.agarre = creaAgarre(sim); sim.agarre.al.reducido = () => { estado.estrellas = 0; estado.multas++; pers.calma(); };
  const ficha = creaFicha(E, p, () => {});
  let pers;
  const delito = (n, o = {}) => {
    let dato = o.avisado;
    if (!dato) { const r = pers.delito(n, o); if (!r.ya) return r; dato = r.dato; }
    estado.estrellas = Math.min(3, estado.estrellas + n); pers.avisa({ x: dato.x, z: dato.z, h: dato.h });
  };
  pers = creaPersecucion({ scene: escena, M, W: { groundY: () => 0 }, sim, p, gps: new Gps(M, escena), patrulla: () => () => {}, geoVeh: () => null, toast() {}, ficha, delito, multa: () => { estado.multas++; estado.estrellas = 0; pers.calma(); }, control: () => {} });
  const corre = (segundos, hasta) => {
    const dt = 1 / 20; let cercaMin = 1e9;
    for (let i = 0; i < segundos * 20; i++) {
      const r = pers.paso(dt, sim.reloj += dt, { estrellas: estado.estrellas, dentro: estado.oculto, noche: false });
      sim.agarre.paso(dt, {});
      cercaMin = Math.min(cercaMin, r.cerca);
      if (estado.estrellas && r.escapado) { estado.escapado = sim.reloj; estado.estrellas = 0; pers.calma(); }
      for (const c of pers.coches) assert.ok(Number.isFinite(c.x + c.z + c.h), 'patrulla con posicion no valida');
      if (hasta?.()) return { seg: i * dt, cercaMin };
    }
    return { seg: segundos, cercaMin };
  };
  return { p, pers, delito, estado, corre };
}

test('robo visto y quieto en la calle: llega una patrulla y acaba en detencion', () => {
  for (const semilla of [1, 2, 3]) {
    const g = partida(semilla);
    g.corre(20);
    g.delito(2, { visto: true });
    const r = g.corre(300, () => g.estado.multas > 0);
    console.log(`semilla ${semilla}: detenido a los ${r.seg.toFixed(0)} s, patrulla mas cercana ${r.cercaMin.toFixed(1)} m`);
    assert.equal(g.estado.multas, 1, 'no hubo detencion en 5 minutos');
  }
});

test('huyendo y escondido: la policia busca, no detiene y al final desiste', () => {
  const g = partida(4);
  g.corre(10);
  g.delito(2, { visto: true });
  g.corre(3);
  g.p.x += 900; g.p.z -= 300; g.estado.oculto = true;
  const r = g.corre(360, () => g.estado.escapado);
  assert.ok(g.estado.escapado && g.estado.multas === 0, 'no desistio');
  console.log(`desisten a los ${r.seg.toFixed(0)} s`);
});

test('delito sin testigos ni agentes cerca: nadie se entera', () => {
  const g = partida(5);
  for (const c of g.pers.coches) if (Math.hypot(c.x - g.p.x, c.z - g.p.z) < 300) { c.x += 2000; }
  const r = g.delito(1, {});
  assert.equal(r.ya, false);
  g.corre(60);
  assert.equal(g.estado.estrellas, 0);
});
