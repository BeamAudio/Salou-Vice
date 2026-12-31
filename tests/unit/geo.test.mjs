import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargaMapa } from '../lib/mapa.mjs';
import { azar } from '../lib/azar.mjs';
import { aceleraMapa } from '../../src/geo.js';

const M = aceleraMapa(await cargaMapa());

test('la version en WebAssembly esta activa', () => {
  assert.equal(M.wasm, true);
});

test('edificios: WebAssembly y JavaScript dan la misma respuesta', () => {
  const r = azar(3);
  let dentro = 0;
  for (let k = 0; k < 20000; k++) {
    const i = Math.floor(r() * M.bld.N), a = M.bld.off[i], v = a + Math.floor(r() * (M.bld.off[i + 1] - a));
    const x = M.bld.xy[2 * v] + (r() - .5) * 30, z = M.bld.xy[2 * v + 1] + (r() - .5) * 30;
    const js = M.enJS.inBuilding(x, z), wa = M.inBuilding(x, z);
    assert.equal(wa, js, `punto ${x}, ${z}`);
    if (js >= 0) dentro++;
  }
  assert.ok(dentro > 1000, `aciertos ${dentro}`);
});

test('calzada: WebAssembly y JavaScript coinciden', () => {
  const r = azar(5);
  let sobre = 0;
  for (let k = 0; k < 20000; k++) {
    const e = M.E[Math.floor(r() * M.E.length)], s = Math.floor(r() * e.np);
    const x = e.p[2 * s] + (r() - .5) * 24, z = e.p[2 * s + 1] + (r() - .5) * 24;
    const ang = r() * Math.PI * 2, dx = Math.cos(ang), dz = Math.sin(ang), cruce = r() < .3;
    const propia = r() < .5 ? null : e;
    const js = M.enJS.insideRoad(x, z, propia, .3, dx, dz, cruce);
    const wa = M.insideRoad(x, z, propia, .3, dx, dz, cruce);
    assert.equal(wa, js, `punto ${x}, ${z}`);
    if (js) sobre++;
  }
  assert.ok(sobre > 1000, `aciertos ${sobre}`);
});
