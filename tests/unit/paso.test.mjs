import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaAndante, zancadaCarrera, rodilla, MUSLO, PIERNA, TOBILLO } from '../../src/fisica/paso.js';

const plano = () => 0, DT = 1 / 60;
function anda(v, seg, giro = 0) {
  const a = creaAndante(); let x = 0, z = 0, h = 0, desliz = 0, pasos = [0, 0], antes = null, masAlto = 0, dobles = 0;
  for (let i = 0; i < seg * 60; i++) {
    h += giro * DT; x += Math.sin(h) * v * DT; z += Math.cos(h) * v * DT;
    a.actualiza(DT, { x, z, h, v }, plano);
    const p = a.pies.map(q => ({ ...q }));
    if (antes) for (let k = 0; k < 2; k++) {
      if (p[k].t >= 1 && antes[k].t >= 1) desliz = Math.max(desliz, Math.hypot(p[k].x - antes[k].x, p[k].z - antes[k].z));
      if (p[k].t < 1 && antes[k].t >= 1) pasos[k]++;
      masAlto = Math.max(masAlto, p[k].y);
    }
    if (p[0].t < 1 && p[1].t < 1) dobles++;
    antes = p;
  }
  return { a, desliz, pasos, masAlto, dobles, x, z };
}

test('un pie apoyado no resbala, y los dos pies se turnan', () => {
  const r = anda(1.4, 10);
  assert.equal(r.desliz, 0);
  assert.ok(r.pasos[0] >= 5 && Math.abs(r.pasos[0] - r.pasos[1]) <= 1, `pasos ${r.pasos}`);
  assert.equal(r.dobles, 0, 'andando siempre hay un pie en el suelo');
  assert.ok(r.masAlto > .04 && r.masAlto < .25, `levanta ${r.masAlto}`);
});
test('los pies siguen al cuerpo tambien girando y corriendo', () => {
  for (const [v, giro] of [[1.2, .8], [5.5, 0], [3, -1.5]]) {
    const r = anda(v, 8, giro);
    assert.equal(r.desliz, 0);
    for (const p of r.a.pies) assert.ok(Math.hypot(p.x - r.x, p.z - r.z) < 1.3, `pie a ${Math.hypot(p.x - r.x, p.z - r.z)} con v=${v}`);
    const c = r.a.cuerpos.pelvis.translation();
    assert.ok(c.y > .7 && c.y < 1.05, `pelvis ${c.y}`);
  }
});
test('parado no da pasos; la rodilla respeta los largos y dobla hacia delante', () => {
  const r = anda(0, 3);
  assert.deepEqual(r.pasos, [0, 0]);
  const H = { x: 0, y: .9, z: 0 }, A = { x: 0, y: .2, z: .1 }, K = rodilla(H, A, { x: 0, y: 0, z: 1 });
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  assert.ok(Math.abs(d(H, K) - MUSLO) < 1e-6 && Math.abs(d(K, A) - PIERNA) < 1e-6);
  assert.ok(K.z > .1, `rodilla en z=${K.z}`);
});
test('corriendo hay vuelo, las piernas alcanzan y el pie de apoyo no resbala', () => {
  for (const v of [3.6, 6.5, 10.5]) {
    const a = creaAndante(); let z = 0, vuelo = 0;
    for (let i = 0; i < 300; i++) {
      z += v * DT; a.actualiza(DT, { x: 0, z, h: 0, v }, plano); if (i < 60) continue;
      let enElAire = 0;
      for (const lado of ['I', 'D']) {
        const muslo = a.cuerpos['muslo' + lado].translation(), pierna = a.cuerpos['pierna' + lado].translation();
        // los centros de muslo y pierna no pueden separarse mas que media pierna estirada
        assert.ok(Math.hypot(muslo.y - pierna.y, muslo.z - pierna.z) <= (MUSLO + PIERNA) / 2 + 1e-6);
        const tobillo = 2 * pierna.y - (muslo.y + pierna.y) / 2; if (tobillo > TOBILLO + .02) enElAire++;
      }
      if (enElAire === 2) vuelo++;
    }
    assert.ok(vuelo > 40, `vuelo ${vuelo} con v=${v}`);
    // el cuerpo avanza v*dt y el pie de apoyo retrocede lo mismo: en el mundo no se mueve
    const g = zancadaCarrera(v, 0), du = .001, h = zancadaCarrera(v, du);
    assert.ok(Math.abs(h.s - g.s + v * du / g.ciclos) < 1e-6);
    // y el ciclo es continuo al despegar y al aterrizar
    for (const u of [g.D, 1]) assert.ok(Math.abs(zancadaCarrera(v, u - 1e-5).s - zancadaCarrera(v, u + 1e-5).s) < 1e-3);
  }
});
