import { test } from 'node:test';
import assert from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import { creaCoche, conduce } from '../../src/fisica/coche.js';
import { creaMuneco, LIMITES, PARTES, aVector } from '../../src/fisica/muneco.js';
import { mulq, conj } from '../../src/fisica/mat.js';
import { creaMotor } from '../../src/fisica/motor.js';

await R.init();
const DT = 1 / 60, plano = () => 0;
const mundo = () => { const w = new R.World({ x: 0, y: -9.81, z: 0 }); w.timestep = DT; return w; };
const corre = (w, obj, seg, fn = () => {}) => { for (let i = 0; i < seg * 60; i++) { fn(i); if (obj.fuerzas) obj.fuerzas(DT, plano); else obj.paso(DT, plano); w.step(); } };

test('coche: en reposo se asienta sobre sus muelles sin moverse', () => {
  const w = mundo(), c = creaCoche(R, w, { x: 0, y: .3, z: 0 });
  corre(w, c, 3);
  const e = c.estado();
  assert.ok(Math.abs(e.y) < .25 && Math.abs(e.x) < .2 && Math.abs(e.z) < .2 && Math.abs(e.roll) < .02, JSON.stringify(e));
});
test('coche: acelera poco a poco y necesita distancia para frenar (tiene masa)', () => {
  const w = mundo(), c = creaCoche(R, w, { x: 0, y: 0, z: 0 });
  c.mandos.gas = 1; corre(w, c, 1); const v1 = c.estado().v; corre(w, c, 3); const v4 = c.estado().v;
  assert.ok(v1 > 2 && v1 < 9 && v4 > 14, `v1=${v1} v4=${v4}`);
  const z0 = c.estado().z; c.mandos.gas = 0; c.mandos.freno = 1; let seg = 0;
  while (c.estado().v > 1 && seg < 10) { corre(w, c, .1); seg += .1; }
  const d = c.estado().z - z0; assert.ok(d > 8 && d < 60, `frenada ${d} m`);
});
test('coche: al girar traza una curva, mas abierta cuanto mas deprisa, y balancea', () => {
  const radio = v => {
    const w = mundo(), c = creaCoche(R, w, { x: 0, y: 0, z: 0, v });
    let balanceo = 0;
    corre(w, c, 2.5, () => { c.mandos.giro = 1; c.mandos.gas = c.estado().v < v ? .6 : 0; balanceo = Math.max(balanceo, Math.abs(c.estado().roll)); });
    const e = c.estado(), giro = Math.abs(c.cuerpo.angvel().y);
    assert.ok(e.h > .3, `gira hacia +h: ${e.h}`); assert.ok(balanceo > .005 && balanceo < .25, `balanceo ${balanceo}`);
    return Math.abs(e.v) / giro;
  };
  const lento = radio(6), rapido = radio(20);
  assert.ok(rapido > lento * 1.5, `radio a 6: ${lento}, a 20: ${rapido}`);
});
test('coche: un choque entre dos mueve mas al ligero que al pesado', () => {
  const w = mundo(), a = creaCoche(R, w, { tipo: 'bus', x: 0, y: 0, z: 0, v: 10 }), b = creaCoche(R, w, { tipo: 'hatch', x: 0, y: 0, z: 11 });
  for (let i = 0; i < 90; i++) { a.fuerzas(DT, plano); b.fuerzas(DT, plano); w.step(); }
  assert.ok(b.estado().v > 4 && a.estado().v > 5, `bus ${a.estado().v}, utilitario ${b.estado().v}`);
});
test('conductor automatico: llega a un punto girando con su coche', () => {
  const w = mundo(), c = creaCoche(R, w, { x: 0, y: 0, z: 0 }), meta = { x: 25, z: 35 };
  let cerca = 1e9;
  corre(w, c, 9, () => { const e = conduce(c, meta, 8); cerca = Math.min(cerca, Math.hypot(e.x - meta.x, e.z - meta.z)); });
  assert.ok(cerca < 3, `se quedo a ${cerca}`);
});
test('muneco: un golpe fuerte lo tumba y despues se levanta solo', () => {
  const w = mundo(), m = creaMuneco(R, w, { x: 0, y: 0, z: 0 });
  m.golpea('pecho', { x: 0, y: 40, z: 260 });
  let minimo = 9, levantado = -1;
  corre(w, m, 14, i => { if (i > 5) minimo = Math.min(minimo, m.posicion().y); if (levantado < 0 && m.recuperado) levantado = i / 60; });
  console.log('pelvis minima', minimo.toFixed(2), 'levantado a los', levantado.toFixed(1), 's, z', m.posicion().z.toFixed(1));
  assert.ok(minimo < .45 && minimo > .08, `ha caido sobre el suelo, no dentro: ${minimo}`); assert.ok(levantado > 1, 'se ha levantado');
  for (const b of Object.values(m.cuerpos)) { const p = b.translation(); assert.ok(Number.isFinite(p.x + p.y + p.z) && p.y > -.3 && p.y < 3); }
});
test('muneco: en un golpe violento ninguna articulacion se dobla al reves', async () => {
  const R = (await import('@dimforge/rapier3d-compat')).default; await R.init();
  const w = new R.World({ x: 0, y: -9.81, z: 0 }), m = creaMuneco(R, w, { x: 0, y: 0, z: 0, vel: { x: 0, y: 1, z: 4 } });
  m.golpea('piernaI', { x: 30, y: 12, z: 45 }); m.golpea('cabeza', { x: -18, y: 0, z: -9 });
  let pasados = 0, medidos = 0, tarde = 0; const Q = n => m.cuerpos[n].rotation();
  for (let i = 0; i < 360; i++) { m.paso(1 / 60, () => 0); w.timestep = 1 / 60; w.step();
    for (const [n, L] of Object.entries(LIMITES)) { const padre = PARTES[n][0], v = aVector(mulq(conj(Q(padre)), Q(n))); const fuera = Math.max(...v.map((a, k) => Math.max(L[k][0] - a, a - L[k][1], 0))); if (i > 40) { medidos++; if (fuera > .6) pasados++; } if (i > 300) tarde = Math.max(tarde, fuera); } }
  assert.ok(Object.values(m.cuerpos).every(b => Number.isFinite(b.translation().y) && b.translation().y > -.3 && b.translation().y < 6), 'sigue sobre el suelo');
  console.log('fuera de limites', (pasados / medidos * 100).toFixed(1), '% del tiempo; en reposo', tarde.toFixed(2));
  assert.ok(pasados / medidos < .08 && tarde < .4, `se sale de los limites: ${(pasados / medidos * 100).toFixed(1)} % y en reposo ${tarde.toFixed(2)}`);
});

test('muneco: un empujon suave no lo tira', () => {
  const w = mundo(), m = creaMuneco(R, w, { x: 0, y: 0, z: 0 });
  corre(w, m, 1); m.golpea('pecho', { x: 0, y: 0, z: 15 });
  let minimo = 9; corre(w, m, 4, () => { minimo = Math.min(minimo, m.posicion().y); });
  assert.ok(minimo > .6, `pelvis ${minimo}`);
});

test('un arbol detiene el coche: los objetos del bloque son solidos', () => {
  const M = { H: () => 0, X0: 0, Z0: 0, cB: new Map(), bld: { off: [0], xy: [] } };
  const F = creaMotor(R, M, () => [{ solids: [[0, 15, .3]], parked: [] }]);
  const c = F.coche('sedan', 0, 0, 0, 8);
  for (let i = 0; i < 240; i++) { c.mandos.gas = 1; F.paso(DT); }
  assert.ok(c.estado().z < 13.5, `el coche llego a z=${c.estado().z}`);
});
test('un coche que nace en cuesta no bota', () => {
  const F = creaMotor(R, { H: (x, z) => z * .14 + x * .05, X0: 0, Z0: 0, bld: { N: 0, off: [0], xy: [] }, cB: new Map() }); let peor = 0;
  for (const [tipo, v] of [['sedan', 9], ['ambulancia', 9], ['van', 0]]) { const c = F.coche(tipo, 0, 0, .4, v); for (let i = 0; i < 60; i++) { F.conduce(c, { x: c.estado().x + Math.sin(.4) * 10, z: c.estado().z + Math.cos(.4) * 10 }, v); F.paso(1 / 60, []); const e = c.estado(), alto = e.y - F.suelo(e.x, e.z); peor = Math.max(peor, Math.abs(alto)); } F.quitaCoche(c); }
  console.log('# bote', (peor * 100).toFixed(1), 'cm'); assert.ok(peor < .09, `${peor}`);
});
test('el conductor toma curvas cerradas y da la vuelta en una calle estrecha sin irse', () => {
  const ruta = (r, ang) => { const P = []; for (let z = -40; z < 0; z += .5) P.push([0, z]); for (let a = 0; a <= ang; a += .5 / r) P.push([r - r * Math.cos(a), r * Math.sin(a)]); const [x, z] = P.at(-1); for (let s = .5; s < 45; s += .5) P.push([x + Math.sin(ang) * s, z + Math.cos(ang) * s]); return P; };
  for (const [r, ang] of [[4.5, Math.PI / 2], [4, 2.1], [5, Math.PI]]) for (const t of ['sedan', 'van', 'ambulancia']) {
    const F = creaMotor(R, { H: () => 0, X0: 0, Z0: 0, bld: { N: 0, off: [0], xy: [] }, cB: new Map() }), P = ruta(r, ang), c = F.coche(t, 0, -38, 0, 9); let k = 0, peor = 0;
    for (let i = 0; i < 2700 && k < P.length - 20; i++) { const e = c.estado(); let bd = 1e9; for (let j = Math.max(0, k - 4); j < Math.min(P.length, k + 16); j++) { const d = Math.hypot(P[j][0] - e.x, P[j][1] - e.z); if (d < bd) { bd = d; k = j; } } peor = Math.max(peor, bd); const m = Math.min(P.length - 1, k + Math.round((4 + Math.max(0, e.v) * .6) / .5)); F.conduce(c, { x: P[m][0], z: P[m][1] }, 9); F.paso(1 / 60, []); }
    assert.ok(k >= P.length - 20, `${t} no llega (radio ${r})`); assert.ok(peor < 2.5, `${t} se sale ${peor.toFixed(1)} m`);
  }
});
