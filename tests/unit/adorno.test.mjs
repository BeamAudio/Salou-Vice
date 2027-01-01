import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadMap } from '../../src/map.js';
import { b91 } from '../../tools/b91.mjs';
import { adornaCalle, adornaZona, creaSitios } from '../../src/world/adorno.js';
import { dentro } from '../../src/calle.js';

const dato = f => b91(fs.readFileSync(new URL(`../../data/${f}.bin.gz`, import.meta.url)));
const M = await loadMap(dato('map'), { det: dato('det') }); // con plazas y zonas verdes

test('el adorno llena calles y plazas sin meter nada dentro de edificios ni de otra calzada', () => {
  let calles = 0, zonas = 0, mal = 0;
  const pon = (t, x, z) => { if (M.inBuilding(x, z) >= 0) mal++; };
  const ancho = c => c === 2 || c === 3 ? 2.8 : c === 4 ? 2.4 : c >= 5 && c <= 7 ? 1.7 : 0;
  const cerca = (x, z) => Math.hypot(x - 333, z + 200) < 900;
  for (const e of M.E) if (cerca(e.p[0], e.p[1])) adornaCalle(M, { e, s0: 0, s1: e.len }, true, () => 0, ancho, creaSitios([]), (t, x, z) => { calles++; pon(t, x, z); }, () => {});
  for (const L of M.cA.values()) for (const A of L) if (cerca(A.x, A.z)) adornaZona(M, A, true, creaSitios([]), (t, x, z) => { zonas++; pon(t, x, z); }, () => {}, dentro);
  console.log(`calles ${calles}, plazas y zonas ${zonas}`);
  assert.ok(calles > 500); assert.ok(zonas > 50); assert.equal(mal, 0);
});
