// Genera las especies de la calle en Salou (palmeras datilera, canaria y washingtonia, pino pinonero, platano, olivo y
// adelfa) en el mismo formato que los modelos escaneados. Troncos con corteza escaneada; hojas con textura pintada.
// Uso: node tools/motor/plantas.mjs motor/datos
import fs from 'node:fs';
import path from 'node:path';

const salida = process.argv[2], TAU = Math.PI * 2;
let sem = 5; const azar = () => (sem = (sem * 48271) % 2147483647) / 2147483647, entre = (a, b) => a + (b - a) * azar();
const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norma = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const parte = () => ({ v: [], i: [] });
const vert = (p, x, n, u, v) => (p.v.push(...x, ...n, u, v), p.v.length / 8 - 1);
const tri = (p, a, b, c) => p.i.push(a, b, c);
// tubo a lo largo de una linea de puntos con radios; uvs en metros para que la corteza no se estire
function tubo(p, puntos, radios, lados, porVuelta = 1) {
  let largo = 0, antes = null;
  for (let k = 0; k < puntos.length; k++) {
    const eje = norma(suma(puntos[Math.min(k + 1, puntos.length - 1)], puntos[Math.max(k - 1, 0)], -1));
    const a = norma(cruz(Math.abs(eje[1]) > .95 ? [1, 0, 0] : [0, 1, 0], eje)), b = cruz(eje, a);
    if (k) largo += Math.hypot(...suma(puntos[k], puntos[k - 1], -1));
    const aro = [];
    for (let s = 0; s <= lados; s++) { const t = s / lados * TAU, n = suma([a[0] * Math.cos(t), a[1] * Math.cos(t), a[2] * Math.cos(t)], b, Math.sin(t)); aro.push(vert(p, suma(puntos[k], n, radios[k]), n, s / lados * porVuelta, largo / 1.2)); }
    if (antes) for (let s = 0; s < lados; s++) { tri(p, antes[s], antes[s + 1], aro[s + 1]); tri(p, antes[s], aro[s + 1], aro[s]); }
    antes = aro;
  }
}
// hoja de palma pinnada: raquis curvo con foliolos a los dos lados
function palma(madera, hojas, base, rumbo, alza, largo, caida, pares, ancho) {
  const eje = [Math.cos(rumbo), 0, Math.sin(rumbo)], lado = [-eje[2], 0, eje[0]];
  const en = t => suma(suma(base, eje, largo * t * Math.cos(alza * (1 - t * .6))), [0, 1, 0], largo * (t * Math.sin(alza) - caida * t * t));
  const pts = Array.from({ length: 7 }, (_, k) => en(k / 6));
  tubo(madera, pts, pts.map((_, k) => .05 * (1 - k / 7.5)), 4);
  for (let k = 0; k < pares; k++) {
    const t = .1 + .9 * k / pares, p = en(t), dir = norma(suma(en(Math.min(1, t + .04)), p, -1));
    for (const s of [1, -1]) {
      const l = largo * .24 * Math.sin(Math.PI * Math.min(.95, t * .85 + .1)) * entre(.85, 1.15);
      const d = norma(suma(suma([lado[0] * s, .25, lado[2] * s], dir, .8), [0, -1, 0], entre(.1, .45)));
      const punta = suma(suma(p, d, l), [0, -1, 0], l * .18), medio = suma(p, d, l * .45), w = norma(cruz(d, [0, 1, 0]));
      const n = norma(suma(cruz(w, d), [0, 1, 0], .9)), a = vert(hojas, p, n, .5, 0), b = vert(hojas, suma(medio, w, ancho / 2), n, 1, .45), c = vert(hojas, suma(medio, w, -ancho / 2), n, 0, .45), e = vert(hojas, punta, n, .5, 1);
      tri(hojas, a, b, e); tri(hojas, a, e, c);
    }
  }
}
// hoja de abanico (washingtonia): peciolo y un semicirculo de segmentos con las puntas caidas
function abanico(madera, hojas, base, rumbo, alza, peciolo, radio, segmentos) {
  const eje = norma([Math.cos(rumbo) * Math.cos(alza), Math.sin(alza), Math.sin(rumbo) * Math.cos(alza)]), lado = norma(cruz([0, 1, 0], eje)), arr = cruz(eje, lado);
  const centro = suma(base, eje, peciolo);
  tubo(madera, [base, centro], [.035, .025], 4);
  for (let k = 0; k < segmentos; k++) {
    const a = (k / (segmentos - 1) - .5) * 4.2, d = norma(suma(suma([0, 0, 0], eje, Math.cos(a)), lado, Math.sin(a))), w = norma(cruz(arr, d)), ancho = radio * 4.2 / segmentos * .6, l = radio * entre(.85, 1.1);
    const m = suma(centro, d, l * .65), punta = suma(suma(centro, d, l), [0, -1, 0], l * entre(.2, .45)), n = norma(suma(arr, [0, 1, 0], .6));
    const c = vert(hojas, centro, n, .5, 0), i = vert(hojas, suma(suma(m, w, ancho / 2), arr, .05), n, 1, .65), j = vert(hojas, suma(suma(m, w, -ancho / 2), arr, .05), n, 0, .65), e = vert(hojas, punta, n, .5, 1);
    tri(hojas, c, i, e); tri(hojas, c, e, j);
  }
}
// una mata de hoja: dos tarjetas cruzadas con la normal hacia fuera de la copa, para que la luz la redondee
function mata(hojas, p, lado, fuera) {
  const a = norma([entre(-1, 1), entre(-.6, .6), entre(-1, 1)]), b = norma(cruz(a, [entre(-.4, .4), 1, entre(-.4, .4)])), c = cruz(a, b);
  for (const [u, v] of [[a, b], [c, b]]) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => { const x = suma(suma(p, u, s * lado / 2), v, t * lado / 2); return vert(hojas, x, norma(suma(fuera, [0, 1, 0], .5)), s * .5 + .5, t * .5 + .5); });
    tri(hojas, q[0], q[1], q[2]); tri(hojas, q[0], q[2], q[3]);
  }
}
function copa(hojas, centro, rx, ry, n, lado, relleno = .55) {
  for (let k = 0; k < n; k++) {
    const u = azar() * TAU, w = entre(-1, 1), r = Math.sqrt(1 - w * w), q = relleno + (1 - relleno) * Math.sqrt(azar()), d = [Math.cos(u) * r, w, Math.sin(u) * r];
    mata(hojas, [centro[0] + d[0] * rx * q, centro[1] + d[1] * ry * q, centro[2] + d[2] * rx * q], lado * entre(.75, 1.25), d);
  }
}
function tronco(p, alto, r0, r1, inclina, lados, porVuelta) {
  const g = azar() * TAU, pts = Array.from({ length: 8 }, (_, k) => { const t = k / 7; return [Math.cos(g) * inclina * t * t, alto * t, Math.sin(g) * inclina * t * t]; });
  tubo(p, pts, pts.map((_, k) => r0 + (r1 - r0) * k / 7 + (k === 0 ? r0 * .25 : 0)), lados, porVuelta);
  return pts[7];
}
function ramas(p, base, n, largo, sube, radio, lados) {
  return Array.from({ length: n }, (_, k) => {
    const g = k / n * TAU + entre(-.4, .4), l = largo * entre(.75, 1.2), fin = [base[0] + Math.cos(g) * l, base[1] + sube * entre(.7, 1.3), base[2] + Math.sin(g) * l];
    const medio = [base[0] + Math.cos(g) * l * .4, base[1] + (fin[1] - base[1]) * .7, base[2] + Math.sin(g) * l * .4];
    tubo(p, [base, medio, fin], [radio, radio * .65, radio * .3], lados); return fin;
  });
}

// cada especie: nivel 0 (cerca) y 1 (media distancia); de lejos el motor pone un impostor
const ESPECIES = {
  datilera: { materiales: ['palm_tree_bark', 'foliolo_datilera', 'foliolo_seco'], hace(n) {
    const [t, h, s] = [parte(), parte(), parte()], q = n ? .5 : 1, top = tronco(t, 6.6, .24, .2, .5, n ? 7 : 12, 2);
    for (let k = 0; k < 26; k++) palma(t, k < 22 ? h : s, suma(top, [0, 1, 0], .1), k * 2.4, k < 22 ? entre(0, 1.25) : entre(-.7, -.3), entre(2.9, 3.6), k < 22 ? entre(.25, .55) : .5, Math.round(34 * q), .085 / q);
    return [t, h, s];
  } },
  canaria: { materiales: ['palm_tree_bark', 'foliolo_canaria', 'foliolo_seco'], hace(n) {
    const [t, h, s] = [parte(), parte(), parte()], q = n ? .5 : 1, top = tronco(t, 4.2, .42, .4, .15, n ? 9 : 16, 3);
    tubo(t, [top, suma(top, [0, 1, 0], .45), suma(top, [0, 1, 0], .9)], [.4, .62, .3], n ? 9 : 16, 3);
    for (let k = 0; k < 44; k++) palma(t, k < 38 ? h : s, suma(top, [0, 1, 0], .8), k * 2.4, k < 38 ? entre(-.1, 1.3) : entre(-.8, -.3), entre(3, 4), k < 38 ? entre(.3, .6) : .5, Math.round(30 * q), .09 / q);
    return [t, h, s];
  } },
  washingtonia: { materiales: ['palm_bark', 'foliolo_washingtonia', 'foliolo_seco'], hace(n) {
    const [t, h, s] = [parte(), parte(), parte()], top = tronco(t, 8.4, .19, .13, .35, n ? 7 : 12, 2);
    for (let k = 0; k < 24; k++) abanico(t, h, top, k * 2.4, entre(-.15, 1.3), entre(.7, 1.1), entre(.95, 1.25), n ? 13 : 24);
    for (let k = 0; k < 14; k++) abanico(t, s, suma(top, [0, 1, 0], -entre(.2, 1.1)), k * 2.4, entre(-1.35, -1), .5, entre(.7, .9), n ? 9 : 14);
    return [t, h, s];
  } },
  pino: { materiales: ['pine_bark', 'ramillete_pino'], hace(n) {
    const [t, h] = [parte(), parte()], top = tronco(t, 4.6, .27, .17, .9, n ? 7 : 11, 2), fin = ramas(t, top, 7, 2.6, 2, .12, n ? 4 : 6);
    for (const f of fin) copa(h, suma(f, [0, 1, 0], .25), 1.35, .6, n ? 20 : 60, n ? 1 : .68);
    copa(h, suma(top, [0, 1, 0], 2.4), 1.9, .8, n ? 30 : 95, n ? 1.1 : .7);
    return [t, h];
  } },
  platano: { materiales: ['bark_platanus', 'ramillete_platano'], hace(n) {
    const [t, h] = [parte(), parte()], top = tronco(t, 3.1, .22, .17, .15, n ? 8 : 12, 2), fin = ramas(t, top, 6, 1.7, 2, .11, n ? 4 : 6);
    for (const f of fin) copa(h, f, 1.25, 1.05, n ? 24 : 70, n ? 1 : .66);
    copa(h, suma(top, [0, 1, 0], 2.5), 1.7, 1.4, n ? 34 : 100, n ? 1.05 : .68);
    return [t, h];
  } },
  olivo: { materiales: ['bark_willow', 'ramillete_olivo'], hace(n) {
    const [t, h] = [parte(), parte()], top = tronco(t, 1.3, .3, .2, .35, n ? 7 : 11, 2), fin = ramas(t, top, 4, .8, 1, .11, n ? 4 : 6);
    for (const f of fin) copa(h, f, .85, .7, n ? 22 : 66, n ? .68 : .44);
    copa(h, suma(top, [0, 1, 0], 1.3), 1.1, .85, n ? 24 : 70, n ? .7 : .46);
    return [t, h];
  } },
  adelfa: { materiales: ['bark_willow', 'ramillete_adelfa'], hace(n) {
    const [t, h] = [parte(), parte()];
    for (let k = 0; k < 6; k++) tubo(t, [[0, 0, 0], [Math.cos(k) * .3, .7, Math.sin(k) * .3], [Math.cos(k) * .5, 1.2, Math.sin(k) * .5]], [.03, .022, .01], 4);
    copa(h, [0, .95, 0], .8, .75, n ? 28 : 85, n ? .62 : .42, .35);
    return [t, h];
  } },
};

for (const [nombre, E] of Object.entries(ESPECIES)) {
  const materiales = E.materiales.map(x => { const hoja = !/bark/.test(x); return { nombre: x, c: true, n: !hoja, a: !hoja, recorte: hoja }; });
  const verts = [], inds = []; let nv = 0, ni = 0, alto = 0, ancho = 0, suelo = 0;
  const lods = [0, 1].map(n => { sem = 5 + nombre.length * 131; return E.hace(n).map((p, m) => {
    for (let k = 0; k < p.v.length; k += 8) { alto = Math.max(alto, p.v[k + 1]); ancho = Math.max(ancho, Math.hypot(p.v[k], p.v[k + 2])); suelo = Math.min(suelo, p.v[k + 1]); }
    const q = { m, base: nv, primero: ni, n: p.i.length }; verts.push(Float32Array.from(p.v)); inds.push(Uint32Array.from(p.i)); nv += p.v.length / 8; ni += p.i.length; return q;
  }); });
  const cab = Buffer.from(JSON.stringify({ alto, radio: Math.hypot(ancho, alto / 2), materiales, lods, nv, ni }));
  const relleno = Buffer.alloc((4 - (4 + cab.length) % 4) % 4, 32), n = Buffer.alloc(4); n.writeUInt32LE(cab.length + relleno.length);
  const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  fs.writeFileSync(path.join(salida, nombre + '.bin'), Buffer.concat([n, cab, relleno, ...verts.map(bytes), ...inds.map(bytes)]));
  console.log(nombre, 'triangulos', lods.map(l => l.reduce((s, q) => s + q.n / 3, 0)), 'alto', alto.toFixed(1), 'radio', ancho.toFixed(1));
}
