// Puertas recortadas y coreografia de subir y bajar
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ruta } from '../lib/mapa.mjs';
import { lee, decodifica } from '../../src/veh.js';
import { corta, contorno } from '../../src/puertas.js';
import { PLAZAS, MEDIDA, objetivos, creaPosado } from '../../src/fisica/subirse.js';

const cab = lee(new Uint8Array(fs.readFileSync(ruta('data/veh.bin.gz'))));
const area = (d, k0 = 0, k1 = d.ix.length) => { let s = 0; for (let i = k0; i < k1; i += 3) { const [a, b, c] = [0, 1, 2].map(j => d.ix[i + j] * 3), p = d.pos, u = [0, 1, 2].map(k => p[b + k] - p[a + k]), v = [0, 1, 2].map(k => p[c + k] - p[a + k]); s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return s; };

test('cada puerta sale entera, con cristal, y entre las dos piezas no se pierde chapa', () => {
  for (const t of ['sedan', 'hatch', 'suv', 'van', 'sport']) for (const k of [0, 1, 2, 3]) {
    const C = contorno(t, k); if (!C) continue; const d = decodifica(cab[t].lod[0]), t0 = performance.now(), { resto, puerta, bisagra } = corta(d, C, k % 2 ? -1 : 1), ms = performance.now() - t0;
    const total = area(d), a = area(puerta), b = area(resto); assert.ok(puerta.g[1] > 4, `${t} ${k} sin cristal`); assert.ok(a > .9 && a < 5, `${t} ${k} area ${a}`); assert.ok(a + b >= total - .01 && a + b < total + 3, `${t} ${k} ${total} ${a + b}`);
    assert.ok(Math.sign(bisagra[0]) === (k % 2 ? -1 : 1)); if (k < 2) console.log(t, k, 'triangulos', puerta.ix.length / 3, 'm2', a.toFixed(2), 'bisagra', bisagra.map(v => v.toFixed(2)).join(), Math.round(ms) + ' ms');
  }
});
test('subir es continuo, acaba sentado dentro y con la puerta cerrada, y nadie atraviesa el techo', () => {
  const techo = { sedan: 1.43, hatch: 1.43, suv: 1.70, sport: 1.24, van: 2.2 };
  for (const t in PLAZAS) PLAZAS[t].plazas.forEach((q, k) => {
    const c = creaPosado(); let antes = null, salto = 0, abre = 0;
    for (let i = 0; i <= 120; i++) { const o = objetivos(t, k, i / 120); c.posa(o, { x: 0, y: 0, z: 0, h: 0 }); abre = Math.max(abre, o.puerta); const a = Object.fromEntries(Object.entries(c.cuerpos).map(([n, b]) => [n, b.p])); for (const n in a) { assert.ok(Number.isFinite(a[n].x + a[n].y + a[n].z), `${t} ${k} ${n}`); if (antes) salto = Math.max(salto, Math.hypot(a[n].x - antes[n].x, a[n].y - antes[n].y, a[n].z - antes[n].z)); } antes = a; }
    assert.ok(salto < .13, `${t} plaza ${k} salto ${salto.toFixed(3)}`); assert.ok(Math.hypot(antes.pelvis.x - q[0], antes.pelvis.y - q[1], antes.pelvis.z - q[2]) < .01);
    if (PLAZAS[t].coche) { assert.equal(objetivos(t, k, 1).puerta, 0); assert.ok(abre > .98); assert.ok(antes.cabeza.y + .12 < techo[t], `${t} ${k} cabeza ${antes.cabeza.y + .12}`); for (const n of ['pecho', 'cabeza', 'musloI', 'musloD', 'piernaI', 'piernaD', 'anteI', 'anteD']) assert.ok(Math.abs(antes[n].x) < MEDIDA[t][0] - .1, `${t} ${k} ${n} fuera ${antes[n].x}`); }
  });
});
test('una puerta golpeada se balancea, no atraviesa la carroceria ni se pasa de su tope, y acaba en calma', async () => {
  const { bisagra } = await import('../../src/sueltas.js'); const d = { a: .12, w: 6 }; let max = 0, tope = 0;
  for (let i = 0; i < 600; i++) { const g = bisagra(d, 1, 0, i < 60 ? -12 : 0, 8, 1 / 60); max = Math.max(max, d.a); tope = Math.max(tope, g); assert.ok(d.a >= .05 && d.a <= 1.15); }
  assert.ok(max > .6, 'un frenazo la abre'); assert.ok(Math.abs(d.w) < .6); assert.ok(tope > 0);
});
