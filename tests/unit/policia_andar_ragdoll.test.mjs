// Regresion: policia volviendo a su patrulla sin girar sobre si misma, andar natural sin pies clavados y ragdoll robusto
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import R from '@dimforge/rapier3d-compat';
import { cargaMapa } from '../lib/mapa.mjs';
import { creaRed } from '../../src/red.js';
import { creaAgarre } from '../../src/agarre.js';
import { azar } from '../../src/core/semilla.js';
import { creaMotor } from '../../src/fisica/motor.js';
import { creaAndante, MUSLO, PIERNA } from '../../src/fisica/paso.js';
import { creaLigero, encarnado } from '../../src/fisica/ligero.js';
import { PARTES, LIMITES, aVector } from '../../src/fisica/muneco.js';
import { conj, mulq, rota, suma, por } from '../../src/fisica/mat.js';

await R.init();
globalThis.document ||= { createElement: () => ({ getContext: () => ({ createLinearGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
const { Gps } = await import('../../src/gps.js');
const { creaPersecucion, creaFicha } = await import('../../src/persecucion.js');
const M = await cargaMapa();

const normAng = a => { let d = (a + Math.PI) % (Math.PI * 2); if (d < 0) d += Math.PI * 2; return d - Math.PI; };

test('policia: los agentes vuelven a su patrulla desde el lado opuesto sin girar sobre si mismos', () => {
  azar.fija(42);
  const inicio = M.nearRoad(333, -200, 300, e => e.cls >= 4 && e.cls <= 7 && e.len > 40);
  const p = { x: inicio.x, z: inicio.z, y: 0, h: 0, v: 0, vx: 0, vz: 0, mode: 'foot', look: 3, hp: 100 };
  const escena = { add() {}, remove() {} }, E = {};
  const fis = creaMotor(R, { H: () => 0, X0: 0, Z0: 0, bld: { N: 0, off: [0], xy: [] }, cB: new Map() });
  const sim = { red: creaRed(M), traffic: [], peds: [], fis, reloj: 0, mesh: () => new THREE.Object3D(), hazHueco() {}, p };
  sim.exit = () => { p.mode = 'foot'; p.veh = null; };
  sim.agarre = creaAgarre(sim);
  const pers = creaPersecucion({
    scene: escena, M, W: { groundY: () => 0 }, sim, p, gps: new Gps(M, escena),
    patrulla: () => () => {}, geoVeh: () => new THREE.Object3D(), toast() {}, ficha: creaFicha(E, p, () => {}),
    delito: () => ({ ya: false }), multa: () => {}, control: () => {},
  });

  // colocar una patrulla cerca, forzar detencion y bajada de los dos agentes
  const c = pers.coches[0];
  c.x = inicio.x; c.z = inicio.z; c.h = 0.4; c.v = 0; c.e = inicio.e; c.s = inicio.s;
  p.x = c.x + 12; p.z = c.z + 6;
  pers.avisa({ x: p.x, z: p.z, h: 0 });
  const dt = 1 / 30;
  for (let i = 0; i < 150 && pers.agentes.length < 2; i++) {
    fis.paso(dt, []);
    pers.paso(dt, sim.reloj += dt, { estrellas: 2, dentro: false, noche: false });
  }
  assert.ok(pers.agentes.length >= 1, 'los agentes deben bajar de la patrulla');

  // situar a cada agente en el lado opuesto a su puerta (el caso que antes bloqueaba con giros infinitos)
  const parX = c.x, parZ = c.z;
  const cx = Math.cos(c.h), sx = Math.sin(c.h);
  const giroAcum = new Map();
  for (const a of pers.agentes) {
    const ladoOp = a.plaza ? 2.4 : -2.4;
    a.x = c.x + cx * ladoOp + sx * 1.1;
    a.z = c.z - sx * ladoOp + cx * 1.1;
    a.h = c.h + Math.PI;
    a.v = 0;
    giroAcum.set(a, { h: a.h, total: 0 });
  }
  // quitar estrellas y ordenar volver al coche
  p.x += 200;
  pers.calma();
  let subidosEn = null;
  for (let i = 0; i < 20 * 30; i++) {
    fis.paso(dt, []);
    pers.paso(dt, sim.reloj += dt, { estrellas: 0, dentro: false, noche: false });
    for (const a of pers.agentes) {
      const g = giroAcum.get(a);
      if (g) { g.total += Math.abs(normAng(a.h - g.h)); g.h = a.h; }
    }
    if (pers.agentes.length === 0 && c.bajados === 0) { subidosEn = (i + 1) * dt; break; }
  }
  assert.ok(subidosEn !== null && subidosEn < 16, `los agentes no subieron a tiempo (restan ${pers.agentes.length}, bajados=${c.bajados})`);
  assert.ok(Math.hypot(c.x - parX, c.z - parZ) < 1.0, 'la patrulla no debe desplazarse mientras espera a sus agentes');
  for (const g of giroAcum.values()) {
    assert.ok(g.total < 16, `giro excesivo volviendo al coche: ${g.total.toFixed(1)} rad`);
  }
});

test('andar natural: pies no se quedan atras clavados ni se despegan las piernas en giros y bordillos', () => {
  const dt = 1 / 60;
  const suelo = (x, z) => (z > 6 && z < 14 ? 0.14 : 0);
  let maxDistPie = 0, maxAlarga = 0, maxDesliz = 0, maxElev = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const g = creaAndante(seed);
    const e = { x: 0, z: 0, h: 0, v: 0 };
    const prevPie = [null, null];
    for (let i = 0; i < 8 * 60; i++) {
      const t = i * dt;
      // arranque desde parado -> paseo -> giro de 90 deg -> paso ligero sobre bordillo -> parada
      e.v = t < 0.6 ? 0 : t < 3.0 ? 1.35 : t < 5.2 ? 2.4 : t < 6.8 ? 1.1 : 0;
      if (t > 2.2 && t < 3.1) e.h += 1.6 * dt;
      e.x += Math.sin(e.h) * e.v * dt;
      e.z += Math.cos(e.h) * e.v * dt;
      g.actualiza(dt, e, suelo);
      for (let pi = 0; pi < 2; pi++) {
        const p = g.pies[pi];
        const dist = Math.hypot(p.x - e.x, p.z - e.z);
        if (dist > maxDistPie) maxDistPie = dist;
        if (p.t < 1) maxElev = Math.max(maxElev, p.y - suelo(p.x, p.z));
        if (p.t >= 1 && prevPie[pi] && prevPie[pi].t >= 1) {
          const sl = Math.hypot(p.x - prevPie[pi].x, p.z - prevPie[pi].z);
          if (sl > maxDesliz) maxDesliz = sl;
        }
        prevPie[pi] = { x: p.x, z: p.z, t: p.t };
      }
      // verificar que la distancia cadera-tobillo nunca supera MUSLO + PIERNA (sin pantorrillas separadas)
      const C = g.cuerpos;
      for (const s of ['I', 'D']) {
        const m = C['muslo' + s], k = C['pierna' + s];
        const H = suma(m.p, rota(m.q, { x: 0, y: MUSLO * .5, z: 0 }));
        const A = suma(k.p, rota(k.q, { x: 0, y: -PIERNA * .5, z: 0 }));
        const d = Math.hypot(H.x - A.x, H.y - A.y, H.z - A.z);
        if (d > maxAlarga) maxAlarga = d;
      }
    }
  }
  assert.ok(maxDistPie < 0.68, `pie se quedo demasiado atras: ${maxDistPie.toFixed(3)} m`);
  assert.ok(maxAlarga <= MUSLO + PIERNA + 0.008, `pierna estirada mas alla de su largo: ${maxAlarga.toFixed(3)} m`);
  assert.ok(maxDesliz < 0.002, `pie apoyado resbalo ${maxDesliz.toFixed(4)} m`);
  assert.ok(maxElev > 0.03 && maxElev < 0.16, `altura de paso poco natural: ${maxElev.toFixed(3)} m`);
});

test('ragdoll mejorado: golpe fuerte derriba, tras levantarse no recae al huir y respeta suelo y limites', () => {
  const dt = 1 / 60;
  const mundo = H => ({ H, X0: 0, Z0: 0, bld: { N: 0, off: [0], xy: [] }, cB: new Map() });

  // 1) Puñetazo fuerte derriba de verdad y se recupera solo
  {
    const suelo = () => 0, F = creaMotor(R, mundo(suelo)), g = creaAndante(7), e = { x: 0, z: 0, h: 0, v: 0 };
    g.actualiza(dt, e, suelo);
    const m = F.muneco({ x: 0, y: 0, z: 0, h: 0, guia: g, desde: g });
    for (let i = 0; i < 30; i++) { g.actualiza(dt, e, suelo); F.paso(dt, []); }
    m.golpea('pecho', { x: 0, y: 15, z: 180 }, { fuerte: true });
    let minH = 9, upAt = null;
    for (let i = 0; i < 9 * 60; i++) {
      F.paso(dt, []);
      minH = Math.min(minH, m.posicion().y);
      if (!m.guiado && m.recuperado) { upAt = (i + 1) * dt; break; }
    }
    assert.ok(minH < 0.42, `puñetazo fuerte debe tumbar (minH=${minH.toFixed(2)})`);
    assert.ok(upAt !== null && upAt < 8.0, `no se levanto tras puñetazo (upAt=${upAt})`);
  }

  // 2) Tras atropello y recuperacion, salir huyendo a 4.4 m/s NO vuelve a desplomar al NPC
  {
    const suelo = () => 0, F = creaMotor(R, mundo(suelo)), g = creaAndante(7), e = { x: 0, z: 0, h: 0, v: 0 };
    g.actualiza(dt, e, suelo);
    const m = F.muneco({ x: 0, y: 0, z: 0, h: 0, guia: g, desde: g });
    m.atropella(0, 12, 0.55);
    for (let i = 0; i < 9 * 60 && !m.recuperado; i++) F.paso(dt, []);
    assert.ok(m.recuperado, 'debe recuperarse tras el atropello');
    const p0 = m.posicion();
    e.x = p0.x; e.z = p0.z; e.v = 4.4;
    g.actualiza(dt, e, suelo);
    m.encarna(g, true);
    let minY = 9;
    for (let i = 0; i < 3 * 60; i++) {
      e.z += e.v * dt;
      if (i % 2 === 0 && m.guiado) g.actualiza(dt * 2, e, suelo);
      F.paso(dt, []);
      minY = Math.min(minY, m.posicion().y);
    }
    assert.equal(m.guiado, true, 'el NPC se desplomo otra vez nada mas levantarse a huir');
    assert.ok(minY > 0.72, `pelvis demasiado baja al huir tras levantarse (${minY.toFixed(2)} m)`);
  }

  // 3) Atropello en pendiente del 12 %: no se hunde en el terreno y se recupera sin atascarse
  {
    const suelo = (x, z) => z * 0.12, F = creaMotor(R, mundo(suelo)), g = creaAndante(3), e = { x: 0, z: 0, h: 0, v: 0 };
    g.actualiza(dt, e, suelo);
    const m = F.muneco({ x: 0, y: 0, z: 0, h: 0, guia: g, desde: g });
    m.atropella(0, 11, 0.44);
    let maxPen = 0, maxOut = 0, upAt = null;
    for (let i = 0; i < 9 * 60; i++) {
      F.paso(dt, []);
      for (const [n, [padre, , medio, radio]] of Object.entries(PARTES)) {
        const b = m.cuerpos[n], p = b.translation(), ax = rota(b.rotation(), { x: 0, y: 1, z: 0 });
        for (const s of [-1, 1]) {
          const pt = suma(p, por(ax, s * medio));
          maxPen = Math.max(maxPen, suelo(pt.x, pt.z) - (pt.y - radio));
        }
        if (padre && LIMITES[n]) {
          const v3 = aVector(mulq(conj(m.cuerpos[padre].rotation()), b.rotation())), L = LIMITES[n];
          for (let a = 0; a < 3; a++) maxOut = Math.max(maxOut, Math.max(0, L[a][0] - v3[a], v3[a] - L[a][1]));
        }
      }
      if (!m.guiado && m.recuperado) { upAt = (i + 1) * dt; break; }
    }
    assert.ok(upAt !== null && upAt < 8.5, `no se levanto en pendiente (${upAt})`);
    assert.ok(maxPen < 0.08, `hundimiento excesivo en pendiente: ${(maxPen * 100).toFixed(1)} cm`);
    assert.ok(maxOut < 1.35, `articulacion fuera de limites: ${maxOut.toFixed(2)} rad`);
  }

  // 4) Ragdoll ligero con pasos espaciados (cada=4) sobre bordillo: estable al andar, caer y levantarse
  {
    const suelo = (x, z) => (z > 2 ? 0.14 : 0);
    const g = creaAndante(5), e = { x: 0, z: 0, h: 0, v: 1.4 };
    let lig;
    for (let i = 0; i < 120; i++) {
      e.z += e.v * dt;
      g.actualiza(dt, e, suelo);
      lig = encarnado(g, dt, { cada: 4, turno: i, suelo });
    }
    assert.ok(Math.abs(lig.cuerpos.pelvis.p.y - (suelo(e.x, e.z) + 0.94)) < 0.18, 'pelvis del ligero fuera de altura en bordillo');
    lig.cae(0, 0, 3, suelo(e.x, e.z));
    for (let i = 0; i < 90; i++) lig.paso(dt, g.cuerpos, suelo);
    assert.ok(lig.cuerpos.pecho.p.y >= suelo(lig.cuerpos.pecho.p.x, lig.cuerpos.pecho.p.z) + 0.06, 'pecho del ligero hundido bajo el suelo');
    lig.levanta();
    for (let i = 0; i < 90; i++) lig.paso(dt, g.cuerpos, suelo);
    assert.ok(lig.recuperado, 'el ragdoll ligero debe recuperarse tras levantarse');
  }
});
