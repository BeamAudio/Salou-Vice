// Plazas de cada vehiculo y como se sube y se baja de ellas, sin animaciones: se decide donde van la cadera, los pies, las
// manos y la puerta en cada momento, y los brazos y las piernas se resuelven solos. Es funcion solo del avance u (0 = de
// pie junto a la puerta, 1 = sentado), asi que bajar es lo mismo al reves y otro jugador lo ve igual con solo saber u.
// Coordenadas del vehiculo: x a su izquierda, y hacia arriba, z hacia delante.
import { rota, mulq, qy, suma, resta, por, punto, largo } from './mat.js';

const coche = (x, y, z, zt, yt, piso, volante, n = 5) => ({ coche: true, piso, volante, reclina: .24,
  plazas: [[x, y, z, 0], [-x, y, z, 1], ...(n > 2 ? [[-x - .05, yt, zt, 3], [x + .05, yt, zt, 2], ...(n > 4 ? [[0, yt + .02, zt, 3]] : [])] : [])] }); // [x, y, z de la cadera, puerta]
export const PLAZAS = {
  sedan: coche(.37, .54, -.17, -1.0, .50, .30, [.93, .32]), hatch: coche(.36, .54, -.19, -.95, .50, .30, [.93, .32]), suv: coche(.38, .71, -.16, -1.0, .70, .42, [1.10, .35]),
  sport: { ...coche(.36, .35, -.42, 0, 0, .22, [.79, .16], 2), reclina: .42 }, van: { ...coche(.40, 1.05, .88, 0, 0, .55, [1.21, 1.3], 2), reclina: .1 },
  moto: { plazas: [[0, .98, -.26, -1], [0, 1.05, -.62, -1]], manos: [.29, 1.02, .34], pies: [.19, .40, -.24] }, vespa: { plazas: [[0, .9, -.34, -1], [0, .96, -.66, -1]], manos: [.27, .98, .2], pies: [.15, .34, .06] },
  // barcos (b_): plazas en los bancos; las cuatro primeras cifras, como en los coches
  b_lancha: { barco: true, piso: .75, plazas: [[0, 1.28, -.05, -1], [-.5, 1.26, -1.55, -1], [.5, 1.26, -1.55, -1], [0, 1.26, -1.6, -1]], volante: [1.42, .5] },
  b_velero: { barco: true, piso: 1.05, plazas: [[.65, 1.48, -2.75, -1], [-.65, 1.48, -2.75, -1], [0, 1.48, -2.8, -1], [.45, 1.36, -.9, -1], [-.45, 1.36, -.9, -1]], volante: [1.5, -2.2] },
  b_moto: { barco: true, piso: .35, plazas: [[0, .86, -.4, -1], [0, .9, -.85, -1]], manos: [.33, 1.06, .42], pies: [.3, .42, .1] },
  bici: { plazas: [[0, 1.0, -.27, -1]], manos: [.27, 1.02, .2], pies: [.11, .36, -.02] },
};
export const MEDIDA = { sedan: [.94, 2.3], hatch: [.92, 2.05], suv: [.98, 2.2], sport: [1, 2.15], van: [1.04, 2.5], moto: [.3, 1.05], vespa: [.3, .9], bici: [.25, .9], b_lancha: [1.15, 3], b_velero: [1.3, 4], b_moto: [.55, 1.4] };
export const clase = v => !v ? null : v.kind === 'boat' ? 'b_' + v.type : v.type; // nombre de la tabla para un vehiculo
export const claseQ = q => q.m === 1 ? q.vt : q.m === 2 ? 'b_' + q.vt : null; // y para el de otro jugador // medio ancho y medio largo
export const DURA = t => PLAZAS[t]?.coche ? 1.9 : PLAZAS[t]?.barco ? 1.5 : 1.15;
export const ojos = (t, k) => { const P = PLAZAS[t], q = P?.plazas[k]; return q && [q[0], q[1] + .65, q[2] - (P.coche ? .16 : -.12)]; };

const unit = v => { const l = largo(v) || 1; return por(v, 1 / l); };
const enX = a => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) }), enZ = a => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });
const baja = d => { const w = 1 - d.y, l = Math.hypot(d.z, d.x, w); return l < 1e-6 ? { x: 1, y: 0, z: 0, w: 0 } : { x: -d.z / l, y: 0, z: d.x / l, w: w / l }; }; // lleva "abajo" hasta d
const tramo = (u, a, b) => { const t = Math.max(0, Math.min(1, (u - a) / (b - a))); return t * t * (3 - 2 * t); };
const va = (a, b, k) => a + (b - a) * k, va3 = (a, b, k) => a.map((v, i) => va(v, b[i], k)), V = ([x, y, z]) => ({ x, y, z });
// pasa por un punto intermedio (curva): para que un pie salve el umbral o la cadera rodee el pilar
const curva = (a, m, b, k) => va3(va3(a, m, k), va3(m, b, k), k);

// dos huesos entre a y b doblando hacia "polo"; devuelve la articulacion y el extremo que de verdad alcanza
function dobla(a, b, l1, l2, polo) {
  const v = resta(b, a), d = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min(l1 + l2 - 1e-3, largo(v))), u = unit(v), cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sen = Math.sqrt(Math.max(0, 1 - cos * cos)), n = unit(resta(polo, por(u, punto(polo, u))));
  return [suma(a, suma(por(u, l1 * cos), por(n, l1 * sen))), suma(a, por(u, d))];
}

// objetivos de cada parte en coordenadas del vehiculo; puerta: 0 cerrada, 1 abierta del todo
export function objetivos(tipo, plaza, u, giro = 0, desde = null) {
  const P = PLAZAS[tipo], [sx, sy, sz, pta] = P.plazas[plaza], [W] = MEDIDA[tipo];
  if (P.barco) { // desde el muelle o desde el agua se salta la borda y se sienta; desde: donde estan los pies, en el barco
    const [dx, dy, dz] = desde || [(sx < 0 ? -1 : 1) * (W + .7), .6, sz], k = tramo(u, .12, .78), lado = Math.sign(dx) || 1, cad = curva([dx, dy + .95, dz], [dx * .45 + sx * .55, Math.max(dy + 1, sy) + .75, (dz + sz) / 2], [sx, sy, sz], k), rumbo = Math.atan2(sx - dx, sz - dz), sale = tramo(u, .5, .85);
    const fin = P.pies ? [[P.pies[0], P.pies[1], P.pies[2] + sz + .4], [-P.pies[0], P.pies[1], P.pies[2] + sz + .4]] : [[sx + .13, P.piso + .1, sz + .46], [sx - .13, P.piso + .1, sz + .46]];
    const pie = (i, a, b) => curva([dx + Math.cos(rumbo) * (i ? -.1 : .1), dy + .1, dz - Math.sin(rumbo) * (i ? -.1 : .1)], [(dx + sx) / 2, Math.max(dy, P.piso) + .75, (dz + sz) / 2], fin[i], tramo(u, a, b));
    const g = giro * .5, man = P.manos ? (plaza ? l => [l * .2, sy + .2, sz + .42] : l => [l * P.manos[0], P.manos[1], P.manos[2] - l * g * .2]) : plaza ? l => [sx + l * .13, sy + .2, sz + .36] : l => [sx + l * .17, P.volante[0], P.volante[1] - l * g * .1];
    const aire = Math.sin(Math.PI * k), br = l => [cad[0] + Math.cos(rumbo * (1 - sale)) * l * (.35 + aire * .25), cad[1] + .05 + aire * .55, cad[2] - Math.sin(rumbo * (1 - sale)) * l * .35 + .15], m = tramo(u, .78, 1);
    return { cad, yaw: va(rumbo, 0, sale), inclina: aire * .35 + Math.sin(Math.PI * tramo(u, 0, .2)) * .3 + (P.manos && !plaza ? .22 * m : 0), ladeo: lado * aire * .1, pies: [pie(0, .2, .8), pie(1, .1, .68)], manos: [va3(br(1), man(1), m), va3(br(-1), man(-1), m)], puerta: 0 };
  }
  if (!P.coche) { // moto, vespa o bici: se agarra el manillar, pasa la pierna derecha por encima del asiento y se sienta
    const k = tramo(u, .25, .95), s = 1, cad = curva([s * .5, .95, sz], [s * .3, sy + .16, sz], [sx, sy, sz], k), pi = P.pies, atras = plaza ? -.2 : 0, man = plaza ? [.17, P.plazas[0][1] + .12, P.plazas[0][2] + .04] : P.manos;
    const izq = va3([s * .55, .1, sz + .02], [pi[0], pi[1], pi[2] + atras], tramo(u, .8, 1)), der = curva([s * .38, .1, sz - .02], [s * .1, 1.5, sz - .55], [-pi[0], pi[1], pi[2] + atras], tramo(u, .25, .88)), m = tramo(u, 0, .25);
    return { cad, yaw: va(-.5, 0, k), inclina: va(0, plaza ? .1 : tipo === 'moto' ? .38 : tipo === 'bici' ? .4 : .08, k) + Math.sin(Math.PI * k) * .18, ladeo: Math.sin(Math.PI * k) * .18, pies: [izq, der], manos: [va3([s * .6, .85, sz + .1], [man[0], man[1], man[2]], m), va3([s * .2, .85, sz + .2], [-man[0], man[1], man[2]], m)], puerta: 0 };
  }
  const s = pta % 2 ? -1 : 1, conduce = plaza === 0, suelo = .1, piso = P.piso + .1, zf = sz + (plaza < 2 ? .72 : .44);
  const fuera = [s * (W + .5), .95, sz + .1], hueco = [s * (W + .2), .92, sz + .06], cad = u < .42 ? va3(fuera, hueco, tramo(u, .2, .42)) : curva(hueco, [s * .62, sy + .30, sz + .1], [sx, sy, sz], tramo(u, .42, .76));
  const dentro = tramo(u, .32, .58), fueraK = tramo(u, .62, .87), sien = tramo(u, .76, .95);
  const pInt = curva([s * (W + .42), suelo, sz + .18], [s * .72, piso + .28, sz + .42], [sx - s * .09, piso, zf], dentro), pExt = curva([s * (W + .56), suelo, sz - .02], [s * .86, piso + .30, sz + .4], [sx + s * .09, piso, zf], fueraK);
  const puerta = Math.min(tramo(u, .1, .32), 1 - tramo(u, .80, .95));
  // manos: la de fuera abre y cierra la puerta; las dos acaban en el volante, o en las piernas quien no conduce
  const g = giro * .9, vol = (l) => { const [vy, vz] = P.volante, a = Math.PI / 2 - l * 1.15 + g; return [sx + Math.cos(a) * .18, vy - .025 + Math.sin(a) * .15, vz - .03 - Math.sin(a) * .07]; }, rega = l => [sx + l * .11, sy + .2, sz + .32];
  const pone = l => conduce ? vol(l) : rega(l), tira = [s * (W + .1 + puerta * .5), sy + .32, sz + .2 - puerta * .25], ext = va3(va3([s * (W + .32), .85, sz + .1], [s * (W + .04), P.piso + .55, sz + .12], tramo(u, 0, .1)), tira, tramo(u, .1, .2));
  const mExt = va3(va3(ext, [s * .72, sy + .5, sz + .4], tramo(u, .36, .5)), tira, tramo(u, .74, .84)), mInt = va3([s * (W + .3), .85, sz + .3], [sx, sy + .5, sz + .42], tramo(u, .38, .6));
  const A = va3(mInt, pone(-s), sien), B = va3(mExt, pone(s), tramo(u, .89, 1));
  return { cad, yaw: va(-s * 1.25, 0, tramo(u, .26, .5)), inclina: va(Math.sin(Math.PI * tramo(u, .36, .8)) * .75, -P.reclina, tramo(u, .6, .84)), ladeo: s * Math.sin(Math.PI * tramo(u, .4, .78)) * .28, pies: s > 0 ? [pExt, pInt] : [pInt, pExt], manos: s > 0 ? [B, A] : [A, B], puerta };
}

// un cuerpo que se coloca resolviendo sus miembros; se dibuja igual que el muneco y que el que anda
export function creaPosado() {
  const cuerpos = {}; let centro = { x: 0, y: 0, z: 0 };
  const pon = (n, p, q) => { const c = cuerpos[n] ||= { p, q, translation() { return this.p; }, rotation() { return this.q; } }; c.p = p; c.q = q; };
  function posa(o, { x, y, z, h, q = null, mira = 0, respira = 0 }) { // q: giro completo del vehiculo, si va inclinado
    const Q = q || qy(h), mundo = v => suma({ x, y, z }, rota(Q, v)), giro = mulq(Q, qy(o.yaw)), cad = V(o.cad), tr = mulq(qy(o.yaw), mulq(enX(o.inclina), enZ(o.ladeo))), de = (b, q, v) => suma(b, rota(q, V(v)));
    const pecho = de(cad, tr, [0, .34 + respira, 0]), cab = de(pecho, tr, [0, .37, 0]), ba = (n, a, b, yaw) => pon(n, mundo(por(suma(a, b), .5)), mulq(Q, mulq(baja(unit(resta(b, a))), qy(yaw))));
    pon('pelvis', mundo(cad), mulq(Q, mulq(qy(o.yaw), enX(o.inclina * .5)))); pon('pecho', mundo(pecho), mulq(Q, tr)); pon('cabeza', mundo(cab), mulq(giro, mulq(qy(mira), enX(o.inclina * .25))));
    ['I', 'D'].forEach((n, i) => {
      const l = i ? -1 : 1, frente = rota(qy(o.yaw), { x: l * .12, y: .25, z: 1 }), H = de(cad, qy(o.yaw), [l * .1, -.05, 0]), [K, A] = dobla(H, V(o.pies[i]), .42, .40, frente); ba('muslo' + n, H, K, o.yaw); ba('pierna' + n, K, A, o.yaw);
      const qp = mulq(Q, qy(o.yaw)); pon('pie' + n, suma(mundo(A), rota(qp, { x: 0, y: .2, z: 0 })), qp);
      const S = de(pecho, tr, [l * .23, .14, 0]), [C, M] = dobla(S, V(o.manos[i]), .31, .29, rota(qy(o.yaw), { x: l * .45, y: -.55, z: -1 })); ba('brazo' + n, S, C, o.yaw); const a = unit(resta(M, C)); pon('ante' + n, mundo(suma(C, por(a, .15))), mulq(Q, mulq(baja(a), qy(o.yaw))));
    });
    centro = cuerpos.pelvis.p; return o;
  }
  return { posa, cuerpos, posicion: () => centro };
}
