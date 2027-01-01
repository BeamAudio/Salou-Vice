// Las paradas de autobus se arriman al bordillo y los recorridos no se salen de la calzada
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cargaMapa, ruta } from '../lib/mapa.mjs';
import { situaParadas, trazaLinea, ANCHO } from '../../src/world/lineas.js';
import { hash } from '../../src/map.js';

test('el autobus para pegado al bordillo, no en mitad de la calle ni subido a la acera', async () => {
  const M = await cargaMapa(), B = JSON.parse(fs.readFileSync(ruta('data/bus.json'))), P = B.paradas.map(([x, z, n]) => ({ x, z, n }));
  const parkW = e => e.park ??= e.cls >= 4 && e.cls <= 6 && e.len > 25 && hash(e.i) < .86 ? 2.1 : 0; situaParadas(M, P, parkW);
  let bien = 0, n = 0, fuera = 0, tot = 0;
  for (const l of B.lineas.slice(0, 24)) for (const v of l.v) {
    const { cam, S } = trazaLinea(M, v.p.map(q => q / 10), v.s, P);
    for (const s of S) { const c = cam.en(s), r = M.nearRoad(c.x, c.z, 15, e => e.cls < 8); if (!r) continue; const sg = Math.sign(r.dx * c.dx + r.dz * c.dz) || 1, off = ((c.x - r.x) * -r.dz + (c.z - r.z) * r.dx) * sg, h = r.e.hw + (sg > 0 ? parkW(r.e) : 0) - off - ANCHO / 2; n++; if (h > 0 && h < .6) bien++; }
    for (let u = 0; u < cam.L; u += 25) { tot++; const p = cam.en(u), r = M.nearRoad(p.x, p.z, 30, e => e.cls < 9); if (!r || r.d > r.e.hw + (r.e.park || 0)) fuera++; }
  }
  console.log(`arrimadas ${bien} de ${n}, fuera de calzada ${(fuera / tot * 100).toFixed(1)} %`); assert.ok(bien > n * .88); assert.ok(fuera < tot * .07);
});
