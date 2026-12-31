import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { creaPuentes } from '../../src/world/puentes.js';
import { cargaMapa, ruta } from '../lib/mapa.mjs';

// barranco de 8 m; el mapa marca el puente de 30 a 70, pero el terreno ya baja desde 20 y vuelve a subir en 80
const H = x => (x <= 20 || x >= 80 ? 10 : x < 30 ? 10 - (x - 20) * .8 : x > 70 ? 10 - (80 - x) * .8 : 2);
const calle = (i, a, b, x0, x1) => ({ i, a, b, cls: 5, hw: 3.5, np: 2, p: [x0, 0, x1, 0], cum: [0, x1 - x0], len: x1 - x0 });
const falso = { H, E: [calle(0, 1, 2, -100, 45), calle(1, 2, 3, 45, 200)], at: (e, s) => ({ x: e.p[0] + s, z: 0 }) };
const P = creaPuentes([[5, 30, 0, 70, 0]], falso);
const alto = x => P(x, 0, 1, 0) ?? H(x);

test('salva el barranco y sus accesos sin bache ni escalon, tambien a traves de un cruce', () => {
  for (let x = -20; x <= 120; x += .5) assert.ok(Math.abs(alto(x) - 10) < .15, `x=${x}: ${alto(x)}`);
});
test('lo que cruza por debajo no sube; fuera del puente no hay tablero', () => {
  assert.equal(P(50, 0, 0, 1), null);
  assert.equal(P(50, 20, 1, 0), null);
});
test('en el mapa real las calzadas sobre puentes no dan saltos', async () => {
  const M = await cargaMapa(), lista = JSON.parse(fs.readFileSync(ruta('data/puentes.json'), 'utf8'));
  let t0 = Date.now(); const Q = creaPuentes(lista, M); const ms = Date.now() - t0;
  let calles = 0, peor = 0, saltos = 0, pasos = 0;
  for (const e of M.E) {
    if (e.cls > 8) continue;
    let antes = null, tocado = false;
    for (let s = 0; s <= e.len; s += 2) {
      const q = M.at(e, s), t = Q.eje(e, s), y = Math.max(t ?? -1e9, M.H(q.x, q.z));
      if (antes && (t != null || antes.t != null)) {
        // el salto que no viene del terreno: cuanto cambia la altura de la calzada mas de lo que ya cambiaba el suelo
        const salto = Math.abs(y - antes.y) - Math.abs(M.H(q.x, q.z) - antes.h); pasos++; peor = Math.max(peor, salto); if (salto > .5) saltos++;
      }
      tocado ||= t != null;
      antes = { y, t, h: M.H(q.x, q.z) };
    }
    if (tocado) calles++;
  }
  console.log(`preparado en ${ms} ms; calles levantadas ${calles}, pasos de 2 m ${pasos}, saltos de mas de 0,5 m: ${saltos} (peor ${peor.toFixed(2)})`);
  assert.ok(calles > 100);
  assert.ok(saltos / pasos < .002, `saltos ${saltos} de ${pasos}`);
});
