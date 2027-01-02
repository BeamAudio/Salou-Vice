import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaLigero, encarnado } from '../../src/fisica/ligero.js';
import { creaAndante } from '../../src/fisica/paso.js';
import { creaPosado, objetivos } from '../../src/fisica/subirse.js';
const dt = 1 / 60, err = (m, g) => { let s = 0, n = 0; for (const k in g.cuerpos) { const a = m.cuerpos[k].p, b = g.cuerpos[k].p; s += Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); n++; } return s / n; };
const giro = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w)));
test('anda y corre pegado a sus pasos, con los huesos en su sitio y su orientacion', () => {
  for (const v of [0, 1.3, 4.8]) { const g = creaAndante(7), m = creaLigero(); let z = 0, e = 0, n = 0, gi = 0; for (let i = 0; i < 360; i++) { z += v * dt; g.actualiza(dt, { x: 0, z, h: .6, v }, () => 0); m.paso(dt, g.cuerpos); if (i > 90) { e += err(m, g); n++; for (const k of ['pelvis', 'pecho', 'musloI', 'anteD']) gi = Math.max(gi, giro(m.cuerpos[k].q, g.cuerpos[k].q)); } } console.log(`# a ${v}: ${(e / n * 100).toFixed(1)} cm, giro peor ${gi.toFixed(2)}`); assert.ok(e / n < .07); assert.ok(gi < .9); }
});
test('sentado en un coche, el frenazo lo echa hacia delante y vuelve', () => {
  const g = creaPosado(), m = creaLigero(); let z = 0, v = 20, ade = 0, fin = 0; for (let i = 0; i < 300; i++) { if (i > 120 && i < 180) v = Math.max(0, v - 9 * dt * 2); z += v * dt; g.posa(objetivos('sedan', 1, 1), { x: 0, y: 0, z, h: 0 }); m.paso(dt, g.cuerpos); const d = m.cuerpos.cabeza.p.z - g.cuerpos.cabeza.p.z; if (i > 120 && i < 190) ade = Math.max(ade, d); fin = d; } console.log('# cabeza adelante', (ade * 100).toFixed(1), 'cm; al final', (fin * 100).toFixed(1)); assert.ok(ade > .015 && ade < .35 && Math.abs(fin) < .03);
});
test('se desploma, queda en el suelo sin estirarse y se levanta', () => {
  const g = creaAndante(7), m = creaLigero(); g.actualiza(dt, { x: 0, z: 0, h: 0, v: 0 }, () => 0); for (let i = 0; i < 30; i++) m.paso(dt, g.cuerpos); m.cae(2, 1, 3, 0); let bajo = 1e9; for (let i = 0; i < 180; i++) { m.paso(dt, null); for (const k in m.cuerpos) bajo = Math.min(bajo, m.cuerpos[k].p.y); } const c = m.cuerpos, mu = Math.hypot(c.cabeza.p.x - c.pecho.p.x, c.cabeza.p.y - c.pecho.p.y, c.cabeza.p.z - c.pecho.p.z); console.log('# en el suelo: pecho a', c.pecho.p.y.toFixed(2)); assert.ok(c.pecho.p.y < .45 && bajo > -.25 && mu < .6 && Object.values(c).every(b => Number.isFinite(b.q.w)));
  m.levanta(); for (let i = 0; i < 180; i++) { g.actualiza(dt, { x: c.pelvis.p.x, z: c.pelvis.p.z, h: 0, v: 0 }, () => 0); m.paso(dt, g.cuerpos); } assert.ok(m.cuerpos.pecho.p.y > 1.2);
});
test('coste', () => { const L = Array.from({ length: 130 }, (_, i) => [creaAndante(i + 1), i]); for (let k = 0; k < 20; k++) for (const [g, i] of L) { g.actualiza(1 / 30, { x: i, z: k * .04, h: 0, v: 1.2 }, () => 0); encarnado(g, 1 / 30); } const t = performance.now(); for (let k = 20; k < 80; k++) for (const [g, i] of L) { g.actualiza(1 / 30, { x: i, z: k * .04, h: 0, v: 1.2 }, () => 0); encarnado(g, 1 / 30, { cada: 3, turno: i }); } console.log('# 130 personas:', ((performance.now() - t) / 60).toFixed(2), 'ms por fotograma'); });
