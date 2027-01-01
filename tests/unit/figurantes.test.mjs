// La gente suelta tiene cuerpo procedural y cae si la atropellas
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { objetivo, creaFigurantes } from '../../src/figurantes.js';
import { creaPosado } from '../../src/fisica/subirse.js';

test('cada postura coloca un cuerpo entero y sin saltos', () => {
  for (const modo of ['parado', 'baila', 'nada', 'ahoga', 'celebra', 'toalla', 'silla', 'llama']) {
    const c = creaPosado(); let antes = null;
    for (let t = 0; t < 6; t += 1 / 30) { c.posa(objetivo(modo, t, 1.3), { x: 5, y: 2, z: -3, h: .7 }); const a = c.cuerpos.anteI.p, k = c.cuerpos.cabeza.p; assert.ok(Number.isFinite(a.x + a.y + a.z + k.x), modo); assert.ok(k.y > 2 - .1 && k.y < 4.2, modo + ' cabeza ' + k.y); if (antes) assert.ok(Math.hypot(a.x - antes.x, a.y - antes.y, a.z - antes.z) < .3, modo); antes = { ...a }; }
  }
});
test('quien este tirado no se dibuja dos veces; cerca se dibuja con cuerpo y lejos barato', () => {
  const dib = []; const C = { muneco: m => dib.push('cuerpo'), add: () => dib.push('lejos') };
  const sim = { p: { x: 0, z: 0 }, M: { H: () => 0 }, dtAndar: 1 / 30, reloj: 1, figura: o => !!o.tirado };
  const cuerpoDe = creaFigurantes(sim);
  cuerpoDe({}, C, 3, 3, 0, 12, { modo: 'anda', v: 2 }); cuerpoDe({}, C, 200, 0, 0, 12, {}); cuerpoDe({ tirado: 1 }, C, 3, 3, 0, 12, {});
  assert.deepEqual(dib, ['cuerpo', 'lejos']);
});
