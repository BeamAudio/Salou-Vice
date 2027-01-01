// Modelos propios: barcos, mobiliario urbano y personas (los vehiculos estan en flota.js)
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MODELOS, geoRoca } from './world/rocas.js';
import * as THREE from 'three';
import { mueblesEje } from './ejes.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
export function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  g.deleteAttribute('uv');
  _c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[3 * i] = _c.r; a[3 * i + 1] = _c.g; a[3 * i + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3(1, 1, 1);
const CUBO = (() => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); return { p: g.attributes.position.array, n: g.attributes.normal.array }; })();
// igual que part(new THREE.BoxGeometry(w, h, d), ...), sin objetos intermedios: los frentes y salas llevan cientos
export function partCaja(w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const N = 36, p = new Float32Array(N * 3), n = new Float32Array(N * 3), c = new Float32Array(N * 3), E = _m.compose(_v3.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s3).elements;
  _c.set(color);
  for (let i = 0; i < N; i++) {
    const k = 3 * i, a = CUBO.p[k] * w, b = CUBO.p[k + 1] * h, e = CUBO.p[k + 2] * d, u = CUBO.n[k], v = CUBO.n[k + 1], t = CUBO.n[k + 2];
    for (let j = 0; j < 3; j++) { p[k + j] = E[j] * a + E[4 + j] * b + E[8 + j] * e + E[12 + j]; n[k + j] = E[j] * u + E[4 + j] * v + E[8 + j] * t; }
    c[k] = _c.r; c[k + 1] = _c.g; c[k + 2] = _c.b;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const merge = l => { const g = mergeGeometries(l); g.computeBoundingSphere(); return g; };
const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cyl = (a, b, h, s = 10) => new THREE.CylinderGeometry(a, b, h, s);
const Ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const Cone = (r, h, s = 10) => new THREE.ConeGeometry(r, h, s);
function extr(pts, depth, bevel = .07) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
  g.translate(0, 0, -(depth / 2 - bevel)); return g;
}
function hull(len, w, h, color) {
  return part(extr([[-len / 2, -w / 2], [len * .18, -w / 2], [len / 2, 0], [len * .18, w / 2], [-len / 2, w / 2]], h, .15), color, 0, h / 2 - .35, 0, -Math.PI / 2);
}
export const BOATS = ['lancha', 'velero', 'golondrina', 'moto'];
const boatCache = {};
export function boatGeo(type) {
  if (boatCache[type]) return boatCache[type];
  const L = [];
  if (type === 'lancha') L.push(part(Box(.42, .42, .5), '#e9e4d8', -.1, .96, 0), part(Box(.1, .5, .5), '#e9e4d8', -.36, 1.3, 0), part(Box(.46, .4, 1.6), '#e9e4d8', -1.6, .95, 0), part(Box(.1, .45, 1.6), '#e9e4d8', -1.86, 1.25, 0), hull(6, 2.3, 1, '#f4f6f8'), hull(6.05, 2.36, .22, '#c3362b'), part(Box(2.6, .1, 1.7), '#b08a5a', -1, .7, 0), part(Box(.12, .55, 1.6), '#2b4a63', .7, .95, 0, 0, 0, -.5), part(Box(.6, .6, .5), '#2a2d31', -3.1, .5, 0));
  if (type === 'velero') L.push(part(Box(.5, .3, 2), '#b08a5a', -2.8, 1.22, 0), hull(8, 2.6, 1.1, '#f7f7f4'), hull(8.05, 2.66, .2, '#1f4f7d'), part(Box(2.4, .5, 1.5), '#e6e2d8', -1, 1, 0), part(Cyl(.07, .09, 10), '#c8ccd0', .4, 5.6, 0), part(Cone(1.6, 8, 3), '#fbfaf2', -.75, 6, 0, 0, 0, 0, 1, 1, .04), part(Box(3.4, .1, .1), '#c8ccd0', -1.2, 1.9, 0));
  if (type === 'golondrina') { L.push(hull(18, 5.6, 2, '#1d5c8f'), hull(18.1, 5.7, .35, '#f2f2ee'), part(Box(11, .15, 4.8), '#d8d4c8', -2, 1.7, 0), part(Box(11.5, .2, 5), '#f4f4f0', -2, 4, 0), part(Box(2.6, 2, 3.4), '#f4f4f0', 3.6, 2.6, 0), part(Box(.1, .9, 3), '#27404f', 4.95, 3, 0)); for (let x = -7; x <= 3; x += 2) for (const z of [-2.3, 2.3]) L.push(part(Cyl(.07, .07, 2.3, 6), '#ddd', x, 2.9, z)); }
  if (type === 'moto') L.push(hull(2.8, 1.1, .7, '#e3511f'), part(Box(1.3, .35, .45), '#202327', -.4, .55, 0), part(Box(.25, .6, .25), '#e3511f', .5, .75, 0), part(Box(.1, .1, .8), '#202327', .5, 1.05, 0));
  const g = merge(L); g.rotateY(-Math.PI / 2); return boatCache[type] = g;
}
export function props() {
  const P = {};
  // mobiliario tecnico de la acera, con sus cantos, tapas y tornillos
  const caja = (w, h, d, c, x, y, z, b = .02) => part(new RoundedBoxGeometry(w, h, d, 2, b), c, x, y, z);
  P.cuadroluz = merge([caja(1.02, .12, .44, '#8f8d86', 0, .06, 0), caja(.96, 1.22, .38, '#a9aca6', 0, .73, 0, .03), caja(1.02, .05, .44, '#999c96', 0, 1.36, 0), ...[-.235, .235].map(x => part(Box(.44, 1.08, .012), '#b3b6b0', x, .74, .193)), part(Box(.008, 1.1, .016), '#5c5f5a', 0, .74, .197), ...[0, 1, 2, 3, 4].flatMap(j => [-.235, .235].map(x => part(Box(.30, .014, .016), '#6f726c', x, .32 + j * .035, .2))), part(Cyl(.018, .018, .03, 8), '#3a3c3a', .05, .8, .205, Math.PI / 2), part(Box(.13, .11, .004), '#e5b91d', -.235, 1.12, .202)]);
  P.parquim = merge([caja(.34, .08, .30, '#55595c', 0, .04, 0), caja(.28, 1.35, .22, '#1d5b93', 0, .75, 0, .04), part(Box(.30, .30, .05), '#e9ebea', 0, 1.60, 0), part(Box(.22, .2, .012), '#1d5b93', 0, 1.60, .03), part(Box(.06, .14, .016), '#ffffff', -.02, 1.60, .036), part(Box(.2, .15, .012), '#22292c', 0, 1.22, .115), part(Box(.09, .03, .014), '#c9ced0', 0, 1.03, .115), part(Box(.16, .1, .02), '#15181a', 0, .78, .112), ...[0, 1, 2].map(j => part(Cyl(.013, .013, .012, 8), ['#2fa84f', '#d8d8d4', '#c8332b'][j], -.06 + j * .06, 1.10, .116, Math.PI / 2)), part(Box(.3, .03, .3), '#12334f', 0, 1.77, -.02, -.25)]);
  P.aparcabici = merge([0, 1, 2].flatMap(j => { const x = (j - 1) * .75, L = new THREE.TorusGeometry(.32, .024, 6, 12, Math.PI); return [part(L, '#aeb4b7', x, .48, 0, 0, Math.PI / 2), part(Cyl(.024, .024, .48, 6), '#aeb4b7', x, .24, .32), part(Cyl(.024, .024, .48, 6), '#aeb4b7', x, .24, -.32), part(Cyl(.055, .055, .012, 8), '#8a9093', x, .006, .32), part(Cyl(.055, .055, .012, 8), '#8a9093', x, .006, -.32)]; }));
  P.sumidero = merge([part(Box(.72, .016, .32), '#3a3c3d', 0, 0, 0), ...Array.from({ length: 11 }, (_, j) => part(Box(.022, .012, .25), '#0e0f10', -.3 + j * .06, .009, 0))]);
  P.arqueta = merge([part(Box(.44, .012, .44), '#7c7a74', 0, 0, 0), part(Box(.36, .014, .36), '#5f5e5a', 0, .002, 0), part(Box(.07, .016, .02), '#2b2b2a', 0, .004, .13), part(Box(.07, .016, .02), '#2b2b2a', 0, .004, -.13)]);
  P.cubo = merge([part(new THREE.LatheGeometry([[.0, 0], [.20, 0], [.215, .03], [.25, .82], [.27, .83], [.27, .87], [.245, .88], [.2, .93], [0, .97]].map(([x, y]) => new THREE.Vector2(x, y)), 14), '#3c5a48', 0, 0, 0), part(new THREE.TorusGeometry(.256, .012, 5, 14), '#26382e', 0, .6, 0, Math.PI / 2), part(Box(.2, .07, .05), '#15181a', 0, .9, .215, -.35)]);
  for (const [n, s, l, f] of MODELOS) P[n] = geoRoca(s, !!l, f);
  { // palmera
    const L = []; let x = 0;
    for (let i = 0; i < 6; i++) { x = (i / 6) ** 2 * .7; L.push(part(Cyl(.16 - i * .008, .19 - i * .008, 1.26, 5), i % 2 ? '#8a6a48' : '#7a5c3e', x, .6 + i * 1.2, 0, 0, 0, -i * .032)); }
    const frond = new THREE.PlaneGeometry(3.3, .95, 5, 1), p = frond.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 1.65, v = p.getY(i); p.setXYZ(i, u, Math.sin(u / 3.3 * 2.6) * .7 - (u / 3.3) ** 2 * 1.2 - Math.abs(v) * .25, v * (1 - u / 3.6) * ((Math.round(u * 2.4) % 2) ? 1 : .55)); }
    frond.computeVertexNormals();
    for (let i = 0; i < 9; i++) L.push(part(frond, i % 2 ? '#3f7d32' : '#58953a', x, 7.3 + (i % 3) * .16, 0, 0, i * 6.283 / 9, (i % 3) * .22 - .05));
    L.push(part(Ico(.38, 0), '#8c7a2e', x, 7.2, 0)); P.palm = merge(L);
  }
  P.tree = merge([part(Cyl(.14, .2, 2.6, 5), '#6b4f37', 0, 1.3, 0), part(Ico(1.5, 0), '#4f8438', 0, 3.5, 0), part(Ico(1.1, 0), '#5d9441', .9, 3.1, .4), part(Ico(1, 0), '#467a32', -.7, 3.0, -.6), part(Ico(.9, 0), '#68a048', -.2, 4.4, .3)]);
  P.pine = merge([part(Cyl(.14, .26, 5, 5), '#7b5136', 0, 2.5, 0, 0, 0, .05), part(Ico(2.2, 0), '#3c6b33', -.2, 5.6, 0, 0, 0, 0, 1.2, .5, 1.2), part(Ico(1.5, 0), '#487a39', 1, 6.1, .5, 0, 0, 0, 1.1, .55, 1.1), part(Ico(1.2, 0), '#355f2d', -1.2, 5.2, -.7, 0, 0, 0, 1, .6, 1)]);
  P.bush = merge([part(Ico(.7, 0), '#5c7f3a', 0, .45, 0, 0, 0, 0, 1.2, .8, 1), part(Ico(.45, 0), '#6d8f45', .6, .35, .3)]);
  const T3 = (r, t, s = 4, n = 10, a = 6.283) => new THREE.TorusGeometry(r, t, s, n, a), Sph = (r, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b), Lat = (p, n = 8) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n);
  // farolas: calle (LED), avenida (doble brazo), paseo maritimo (plato), casco antiguo (farol fernandino), parque (globo) y aplique de pared
  P.lamp = merge([part(Lat([[.13, 0], [.13, .12], [.085, .2], [.075, 1], [.055, 5.7], [0, 5.72]], 6), '#5a636b'), part(Cyl(.032, .032, 1.05, 4), '#5a636b', .5, 5.68, 0, 0, 0, Math.PI / 2 + .08), part(Box(.64, .08, .24), '#454d54', 1.15, 5.68, 0), part(Box(.5, .012, .17), '#fff6da', 1.15, 5.635, 0), part(Box(.12, .3, .02), '#6b747b', 0, .75, .078)]);
  P.lampalta = merge([part(Lat([[.2, 0], [.2, .15], [.13, .25], [.11, 2], [.07, 9], [0, 9.02]], 6), '#8b949b'), ...[-1, 1].flatMap(k => [part(Cyl(.04, .04, 1.7, 4), '#8b949b', k * .8, 9.05, 0, 0, 0, k * (Math.PI / 2 + .16)), part(Box(.76, .1, .28), '#5c656c', k * 1.8, 9.16, 0, 0, k < 0 ? Math.PI : 0), part(Box(.62, .012, .22), '#fff6da', k * 1.8, 9.105, 0)])]);
  P.plato = merge([part(Lat([[.16, 0], [.16, .3], [.07, .42], [.06, 4.3], [0, 4.32]], 6), '#e9ebea'), part(Lat([[0, 4.2], [.1, 4.2], [.11, 4.5], [0, 4.52]], 6), '#fff3cf'), part(Lat([[0, 4.86], [.62, 4.74], [.66, 4.77], [.1, 4.92], [0, 4.93]], 8), '#eef0ee'), ...[0, 1, 2].map(i => part(Cyl(.012, .012, .42, 4), '#c9cdcc', Math.cos(i * 2.09) * .3, 4.63, Math.sin(i * 2.09) * .3, Math.sin(i * 2.09) * .5, 0, -Math.cos(i * 2.09) * .5))]);
  P.fernan = merge([part(Lat([[.2, 0], [.18, .18], [.11, .45], [.085, .85], [.05, 1.0], [.045, 3.1]], 6), '#1e2422'), part(Cyl(.2, .11, .5, 6), '#fff0c4', 0, 3.38, 0), part(Cyl(.215, .215, .03, 6), '#1e2422', 0, 3.63, 0), part(Cyl(.12, .115, .04, 6), '#1e2422', 0, 3.12, 0), part(Cone(.24, .22, 6), '#1e2422', 0, 3.75, 0), part(Box(.06, .06, .06), '#1e2422', 0, 3.9, 0)]);
  P.globo = merge([part(Lat([[.13, 0], [.13, .25], [.05, .35], [.045, 3.3], [.09, 3.36], [0, 3.38]], 6), '#2c4238'), part(Sph(.24, 7, 5), '#fff6e2', 0, 3.58, 0), part(Cyl(.1, .13, .08, 6), '#2c4238', 0, 3.38, 0)]);
  P.aplique = merge([part(Box(.05, .3, .12), '#1e2422', 0, 3.6, 0), part(Cyl(.014, .014, .62, 4), '#1e2422', .3, 3.72, 0, 0, 0, Math.PI / 2), part(Cyl(.16, .09, .38, 6), '#fff0c4', .6, 3.47, 0), part(Cone(.19, .16, 6), '#1e2422', .6, 3.73, 0)]);
  // banco urbano: listones de madera sobre dos patas de fundicion con reposabrazos
  P.bench = merge([...[0, 1, 2, 3, 4].map(i => part(Box(1.86, .032, .07), i % 2 ? '#8d5f34' : '#9b6a3a', 0, .455, -.17 + i * .086)), ...[0, 1, 2, 3].map(i => part(Box(1.86, .068, .028), i % 2 ? '#8d5f34' : '#9b6a3a', 0, .58 + i * .088, -.235 - i * .03, -.33)),
    ...[-.8, .8].flatMap(x => [part(Box(.055, .46, .07), '#26292b', x, .23, .17, -.12), part(Box(.055, .92, .07), '#26292b', x, .46, -.25, -.2), part(Box(.055, .055, .46), '#26292b', x, .42, -.02), part(Box(.06, .045, .44), '#26292b', x, .68, .0), part(Box(.05, .24, .05), '#26292b', x, .56, .19), part(Box(.09, .02, .16), '#26292b', x, .01, .21)])]);
  P.bancop = merge([part(extr([[-1, 0], [1, 0], [1.04, .45], [-1.04, .45]], .55, .02), '#d9d3c4')]);
  // macetero redondo oscuro, como los del paseo de Jaume I
  P.jardinera = merge([part(Cyl(.52, .34, .5, 10), '#3b3f42', 0, .25, 0), part(Cyl(.54, .51, .048, 10), '#2e3235', 0, .49, 0), part(Cyl(.48, .48, .02, 9), '#4a3a2c', 0, .508, 0)]);
  // papelera abatible entre dos postes, como las de las aceras de la costa
  P.bin = merge([...[-.25, .25].flatMap(x => [part(Cyl(.028, .028, 1.06, 5), '#30363a', x, .53, 0), part(Box(.064, .055, .064), '#30363a', x, 1.08, 0)]), part(Cyl(.2, .165, .6, 8), '#3f4a4f', 0, .6, 0), ...[.34, .89].map(y => part(Cyl(y > .8 ? .212 : .19, y > .8 ? .212 : .19, .03, 8), '#262b2e', 0, y, 0)),
    ...[0, 1, 2, 3, 4, 5].map(i => part(Box(.028, .5, .012), '#59666c', Math.cos(i * 1.0472) * .188, .6, Math.sin(i * 1.0472) * .188, 0, -i * 1.0472 + 1.571, 0)), part(Cyl(.17, .17, .015, 7), '#101213', 0, .906, 0), part(Box(.16, .1, .005), '#f2c21a', 0, .68, .2)]);
  // pilona de fundicion con bola
  P.bollard = merge([part(Cyl(.085, .1, .08, 6), '#1f2325', 0, .04, 0), part(Cyl(.048, .062, .8, 6), '#1f2325', 0, .46, 0), part(Cyl(.066, .066, .035, 6), '#1f2325', 0, .82, 0), part(Ico(.075, 0), '#1f2325', 0, .93, 0)]);
  // tramo de valla peatonal de 2 m: dos postes, pasamanos y barrotes
  P.valla = merge([...[-.96, .96].flatMap(x => [part(Box(.06, 1.06, .06), '#1d3b33', x, .53, 0), part(Box(.076, .065, .076), '#1d3b33', x, 1.09, 0)]), ...[.16, .88, 1.0].map(y => part(Box(1.9, .04, .035), '#1d3b33', 0, y, 0)), ...Array.from({ length: 8 }, (_, i) => part(Box(.026, .72, .024), '#1d3b33', -.78 + i * .223, .52, 0))]);
  // senal de paso de peatones
  P.senpaso = merge([part(Cyl(.032, .032, 2.3, 5), '#9ba2a6', 0, 1.15, 0), part(Box(.62, .62, .03), '#1557a8', 0, 2.55, 0), ...[-1, 1].flatMap(k => [part(new THREE.CircleGeometry(.25, 3, Math.PI / 2), '#f4f5f3', 0, 2.51, k * .018, 0, k < 0 ? Math.PI : 0), part(Box(.04, .17, .004), '#14181b', 0, 2.52, k * .022), part(Box(.055, .055, .02), '#14181b', 0, 2.64, k * .022), part(Box(.18, .025, .004), '#14181b', 0, 2.4, k * .022)])]);
  P.recy = merge([['#2f7d43', -2.3], ['#2f6fae', -.78], ['#e3b81f', .74], ['#7b5a3c', 2.26]].flatMap(([c, x]) => [part(extr([[-.68, .16], [.68, .16], [.72, 1.35], [.5, 1.62], [-.5, 1.62], [-.72, 1.35]], 1.15, .03), c, x, 0, 0), part(Box(1.15, .09, .03), '#1c1f20', x, 1.3, .6), part(Box(.5, .34, .02), '#f1f2ee', x, .85, .605), part(Box(1.2, .14, .9), '#26292b', x, .09, 0)]));
  P.cont = merge([part(extr([[-.85, .2], [.85, .2], [.92, 1.2], [-.92, 1.2]], 1.05, .03), '#59646b'), part(extr([[-.55, 1.2], [.55, 1.2], [.5, 1.3], [0, 1.45], [-.5, 1.3]], 1.85, .025), '#3e474d', 0, 0, 0, 0, Math.PI / 2), ...[[-.7, .4], [.7, .4], [-.7, -.4], [.7, -.4]].map(([x, z]) => part(Cyl(.1, .1, .07, 6), '#1c1f20', x, .1, z, Math.PI / 2))]);
  P.hydrant = merge([part(Cyl(.09, .11, .7, 6), '#b8241f', 0, .35, 0), part(Cyl(.05, .05, .32, 5), '#b8241f', 0, .45, 0, 0, 0, Math.PI / 2), part(Cone(.1, .12, 6), '#b8241f', 0, .76, 0)]);
  P.tap = merge([part(extr([[-.16, 0], [.16, 0], [.13, 1], [-.13, 1]], .26, 0), '#3b4a44'), part(Cyl(.2, .18, .08, 7), '#aeb4b5', 0, .86, .18), part(Cyl(.015, .015, .16, 5), '#c9cdcd', 0, .98, .17, 1.1), part(Box(.42, .04, .42), '#8f8a7e', 0, .02, .2)]);
  P.bike = merge([-1.2, -.4, .4, 1.2].flatMap(x => [part(T3(.36, .024, 3, 7, 3.14), '#aeb4b8', x, .5, 0, 0, Math.PI / 2), part(Cyl(.024, .024, .5, 4), '#aeb4b8', x, .25, .36), part(Cyl(.024, .024, .5, 4), '#aeb4b8', x, .25, -.36)]).concat([[-1.05, '#b8302a'], [.55, '#1f5f8a']].flatMap(([x, c]) => [part(T3(.33, .022, 3, 8), '#1c1e20', x, .34, .52, 0, Math.PI / 2), part(T3(.33, .022, 3, 8), '#1c1e20', x, .34, -.52, 0, Math.PI / 2), part(Cyl(.018, .018, .7, 4), c, x, .55, .1, .95), part(Cyl(.018, .018, .6, 4), c, x, .55, -.15, -.35), part(Cyl(.016, .016, .55, 4), c, x, .78, .08, 1.57), part(Box(.12, .04, .24), '#222', x, .92, -.24), part(Cyl(.012, .012, .5, 4), '#999', x, .98, .4, 0, 0, 1.57)])));
  P.bici = merge([0, 1, 2, 3, 4].flatMap(i => [part(Box(.12, .75, .3), '#c4302b', i * .75 - 1.5, .38, .75), part(T3(.33, .024, 3, 7), '#1c1e20', i * .75 - 1.5, .34, .4, 0, Math.PI / 2), part(T3(.33, .024, 3, 7), '#1c1e20', i * .75 - 1.5, .34, -.62, 0, Math.PI / 2), part(Cyl(.03, .03, .8, 4), '#e9e9e6', i * .75 - 1.5, .55, -.1, .95), part(Box(.14, .05, .26), '#222', i * .75 - 1.5, .92, -.36), part(Cyl(.014, .014, .52, 4), '#777', i * .75 - 1.5, 1, .3, 0, 0, 1.57)]));
  P.moto = merge([0, 1, 2].flatMap(i => { const x = i * .95 - .95, c = ['#c9302a', '#26323c', '#e9e8e2'][i]; return [part(T3(.25, .07, 4, 8), '#17191a', x, .3, .6, 0, Math.PI / 2), part(T3(.25, .07, 4, 8), '#17191a', x, .3, -.58, 0, Math.PI / 2), part(extr([[-.55, .35], [.1, .3], [.32, .95], [.2, 1], [.02, .45], [-.12, .62], [-.62, .72]], .3, .02), c, x, 0, 0, 0, -Math.PI / 2), part(Box(.26, .1, .62), '#1c1c1e', x, .78, -.3), part(Cyl(.016, .016, .62, 4), '#222', x, 1.02, .36, 0, 0, 1.57), part(Sph(.08, 5, 4), '#f4f1df', x, .88, .46), part(Cyl(.025, .02, .45, 4), '#888', x, .45, .55, -.35)]; }));
  P.wc = merge([part(extr([[-1.3, 0], [1.3, 0], [1.3, 2.4], [-1.3, 2.4]], 1.9, 0), '#7f8b8f'), part(Box(2.9, .12, 2.2), '#4a5357', 0, 2.52, 0), part(Box(.95, 2.05, .04), '#3d5866', -.4, 1.03, .96), part(Box(.4, .4, .03), '#2262a5', .75, 1.6, .965)]);
  P.post_box = merge([part(Cyl(.24, .24, 1.25, 7), '#f0b400', 0, .62, 0), part(Cone(.26, .18, 7), '#f0b400', 0, 1.33, 0), part(Box(.26, .05, .03), '#22303c', 0, 1.02, .22), part(Box(.24, .16, .02), '#20406f', 0, .75, .23)]);
  P.vend = merge([part(Box(.95, 1.85, .8), '#c62f2a', 0, .93, 0), part(Box(.62, 1.3, .02), '#dfeef2', -.1, 1.1, .41), ...[0, 1, 2, 3].map(i => part(Box(.56, .14, .02), ['#e0a21f', '#2d7a4a', '#c9402f', '#2f6fae'][i], -.1, .62 + i * .32, .422)), part(Box(.16, .4, .03), '#222', .36, 1.15, .41)]);
  P.info = merge([part(Cyl(.04, .04, 2.3, 5), '#4a5257', -.6, 1.15, 0), part(Cyl(.04, .04, 2.3, 5), '#4a5257', .6, 1.15, 0), part(Box(1.3, 1.1, .06), '#22557d', 0, 1.6, 0), part(Box(1.16, .74, .02), '#e9ead9', 0, 1.5, .035), part(Box(1.16, .74, .02), '#e9ead9', 0, 1.5, -.035), part(Box(.5, .3, .02), '#9ec08a', -.15, 1.55, .046), part(Box(.7, .1, .02), '#6fa3c4', 0, 1.3, .046), part(Box(1.45, .06, .3), '#4a5257', 0, 2.25, 0)]);
  P.charge = merge([part(extr([[-.2, 0], [.2, 0], [.2, 1.5], [.1, 1.62], [-.2, 1.62]], .3, 0), '#e8ebea'), part(Box(.26, .18, .02), '#1b2d33', 0, 1.35, .155), part(Box(.1, .2, .06), '#1f8a5a', 0, .95, .17), part(T3(.17, .018, 3, 6, 4), '#1c1e20', .12, .72, .2, 0, 0, 2.6)]);
  mueblesEje(P, { part, merge, Box, Cyl, Lat, Sph, T3, extr });
  const senal = l => merge([part(Cyl(.03, .03, 2.6, 4), '#a9b0b4', 0, 1.3, 0), ...l]);
  const pol = (n, r, a = 0) => new THREE.CylinderGeometry(r, r, .02, n).rotateY(a).rotateX(Math.PI / 2);
  P.ceda = senal([part(pol(3, .5), '#c62a25', 0, 2.35, .04), part(pol(3, .32), '#f6f6f2', 0, 2.35, .055), part(pol(3, .5), '#9aa1a5', 0, 2.35, .02)]);
  P.stop = senal([part(pol(8, .42, Math.PI / 8), '#f6f6f2', 0, 2.35, .035), part(pol(8, .39, Math.PI / 8), '#c62a25', 0, 2.35, .045), ...[-.21, -.07, .07, .21].map(x => part(Box(.09, .22, .012), '#f6f6f2', x, 2.35, .058)), part(pol(8, .42, Math.PI / 8), '#9aa1a5', 0, 2.35, .02)]);
  P.paso = senal([part(Box(.6, .6, .02), '#1d5fae', 0, 2.3, .04), part(pol(3, .3, Math.PI), '#f6f6f2', 0, 2.26, .055), part(Cyl(.04, .04, .02, 5), '#1a1a1a', .02, 2.42, .07, Math.PI / 2), part(Box(.05, .2, .012), '#1a1a1a', 0, 2.28, .07, 0, 0, .15), part(Box(.04, .18, .012), '#1a1a1a', -.05, 2.13, .07, 0, 0, -.4), part(Box(.04, .18, .012), '#1a1a1a', .06, 2.13, .07, 0, 0, .4), part(Box(.6, .6, .012), '#9aa1a5', 0, 2.3, .02)]);
  P.noapar = senal([part(pol(8, .3), '#c62a25', 0, 2.3, .035), part(pol(8, .24), '#1d5fae', 0, 2.3, .048), part(Box(.5, .06, .012), '#c62a25', 0, 2.3, .062, 0, 0, -.78), part(pol(8, .3), '#9aa1a5', 0, 2.3, .02)]);
  P.block = merge([part(extr([[-.6, 0], [.6, 0], [.5, .55], [-.5, .55]], .6, 0), '#bdb8ac')]);
  P.jersey = merge([part(extr([[-.3, 0], [.3, 0], [.12, .35], [.09, .85], [-.09, .85], [-.12, .35]], 2, 0), '#c4c1b8', 0, 0, 0, 0, Math.PI / 2)]);
  P.atm = merge([part(Box(.8, 1.9, .35), '#24557f', 0, .95, 0), part(Box(.42, .32, .02), '#9fd3e6', 0, 1.35, .185), part(Box(.4, .1, .06), '#c9cdcd', 0, 1.05, .19)]);
  P.hito = merge([part(Box(.4, .6, .06), '#f3f3ee', 0, .8, 0), part(Box(.4, .16, .065), '#e0b01f', 0, 1.02, 0), part(Cyl(.03, .03, .6, 4), '#999', 0, .25, 0)]);
  P.pole = merge([part(Cyl(.12, .2, 9, 5), '#8f7a62', 0, 4.5, 0), part(Box(1.7, .1, .1), '#8a8f92', 0, 8.5, 0), ...[-.75, 0, .75].map(x => part(Cyl(.04, .06, .22, 5), '#6b4a3a', x, 8.66, 0))]);
  P.antenon = merge([part(Cyl(.12, .5, 30, 5), '#c9ccce', 0, 15, 0), ...[0, 1, 2].map(i => part(Box(.3, 2.2, .14), '#e9e9e6', Math.sin(i * 2.09) * .6, 28, Math.cos(i * 2.09) * .6, 0, i * 2.09))]);
  P.mirador = merge([part(Cyl(.05, .07, 1.2, 5), '#59636b', 0, .6, 0), part(Box(.2, .16, .34), '#3a6f8f', 0, 1.3, 0), part(Cyl(.05, .05, .1, 5), '#111', .05, 1.32, .2, Math.PI / 2), part(Cyl(.05, .05, .1, 5), '#111', -.05, 1.32, .2, Math.PI / 2)]);
  P.mesa = merge([part(Cyl(.36, .36, .03, 7), '#e9e4d8', 0, .74, 0), part(Cyl(.03, .03, .72, 4), '#8b9094', 0, .37, 0), part(Cyl(.22, .24, .03, 6), '#8b9094', 0, .02, 0), ...[0, 1, 2].flatMap(i => { const a = i * 2.09 + .4, x = Math.sin(a) * .72, z = Math.cos(a) * .72; return [part(Box(.42, .03, .42), '#a88a5c', x, .45, z, 0, a), part(Box(.4, .4, .025), '#b0925f', Math.sin(a) * .92, .7, Math.cos(a) * .92, .12, a), ...[[-.17, .17], [.17, -.17]].map(([p, q]) => part(Box(.032, .45, .032), '#8b9094', x + p * Math.cos(a) + q * Math.sin(a), .22, z - p * Math.sin(a) + q * Math.cos(a), 0, a))]; })]);
  P.sombra = merge([part(Cyl(.025, .025, 2.5, 4), '#d9d6cd', 0, 1.25, 0), part(Cyl(.3, .3, .07, 6), '#8f8a7e', 0, .04, 0), part(new THREE.ConeGeometry(1.5, .5, 6, 1, true), '#efe6d2', 0, 2.45, 0), part(new THREE.CylinderGeometry(1.5, 1.5, .16, 6, 1, true), '#e0d5bc', 0, 2.13, 0)]);
  P.cruz = merge([part(Box(.06, .62, .2), '#17a05a'), part(Box(.06, .2, .62), '#17a05a'), part(Box(.05, .05, .5), '#777', 0, 0, -.3)]);
  P.chim = merge([part(Box(.62, 1.7, .5), '#d8c9b2', 0, .2, 0), part(Box(.76, .08, .64), '#b06a4a', 0, 1.09, 0), part(Box(.12, .24, .5), '#b06a4a', -.25, 1.24, 0), part(Box(.12, .24, .5), '#b06a4a', .25, 1.24, 0), part(Box(.72, .06, .6), '#b06a4a', 0, 1.39, 0)]);
  // juegos infantiles
  P.columpio = merge([...[-1.7, 1.7].flatMap(x => [part(Cyl(.05, .05, 2.6, 5), '#c9402f', x, 1.2, .5, -.4), part(Cyl(.05, .05, 2.6, 5), '#c9402f', x, 1.2, -.5, .4)]), part(Cyl(.05, .05, 3.6, 5), '#e2b32a', 0, 2.38, 0, 0, 0, Math.PI / 2), ...[-.75, .75].flatMap(x => [part(Box(.5, .05, .2), '#22272b', x, .5, 0), part(Cyl(.01, .01, 1.85, 4), '#888', x - .22, 1.43, 0), part(Cyl(.01, .01, 1.85, 4), '#888', x + .22, 1.43, 0)])]);
  P.tobogan = merge([...[[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]].map(([x, z]) => part(Cyl(.06, .06, 3, 5), '#8a5a34', x, 1.5, z)), part(Box(1.3, .08, 1.3), '#c98a4a', 0, 1.4, 0), part(Cone(1.15, .8, 4), '#2f6fae', 0, 3.3, 0, 0, Math.PI / 4), part(Box(.55, .05, 2.8), '#e2b32a', 0, .82, 1.9, .5), part(Box(.05, .22, 2.8), '#c9402f', -.28, .92, 1.9, .5), part(Box(.05, .22, 2.8), '#c9402f', .28, .92, 1.9, .5), part(Box(.05, .7, 1.2), '#3f8f5a', -.62, 1.85, 0), part(Box(.05, .7, 1.2), '#3f8f5a', .62, 1.85, 0), ...[0, 1, 2, 3].map(i => part(Cyl(.025, .025, 1, 4), '#c9402f', 0, .3 + i * .32, -.72 - (3 - i) * .12, 0, 0, Math.PI / 2))]);
  P.muelle = merge([part(T3(.14, .03, 3, 8), '#333', 0, .12, 0, Math.PI / 2), part(T3(.14, .03, 3, 8), '#333', 0, .24, 0, Math.PI / 2), part(extr([[-.5, .35], [.4, .35], [.62, .8], [.45, 1.05], [.25, .7], [-.35, .72], [-.6, .9]], .28, .02), '#3f8f5a'), part(Cyl(.02, .02, .5, 4), '#e2b32a', .22, .85, 0, Math.PI / 2)]);
  P.flor = merge(Array.from({ length: 9 }, (_, i) => { const x = Math.sin(i * 2.4) * (.06 + .028 * i), z = Math.cos(i * 2.4) * (.06 + .028 * i), h = .12 + (i * 37 % 11) * .012, col = ['#d8334d', '#f0c23a', '#e9e6ee', '#b04a9a', '#e8743a'][i % 5], inc = ((i % 3) - 1) * .25;
    return [part(Cyl(.004, .006, h, 4), '#55803a', x, h / 2, z), part(Cone(.05, .1, 5), '#4a7330', x, .04, z), ...[0, 1, 2, 3, 4].map(k => { const a = k * 1.2566 + i; return part(new THREE.CircleGeometry(.024, 5), col, x + Math.cos(a) * .024, h + .006, z + Math.sin(a) * .024, -Math.PI / 2 + inc); }), part(Ico(.011, 0), '#f2d233', x, h + .012, z)]; }).flat());
  P.tumbona = merge([part(Box(.62, .05, 1.25), '#f3f1ea', 0, .32, .25), part(Box(.62, .05, .75), '#f3f1ea', 0, .52, -.62, .6), ...[[-.27, .75], [.27, .75], [-.27, -.3], [.27, -.3]].map(([x, z]) => part(Box(.04, .32, .04), '#b9bdbd', x, .16, z)), part(Box(.5, .03, 1.1), '#5fa8c4', 0, .355, .25)]);
  P.escala = merge([...[-.24, .24].flatMap(x => [part(T3(.22, .02, 3, 6, 3.14), '#d3d8da', x, .62, 0, 0, Math.PI / 2), part(Cyl(.02, .02, .7, 4), '#d3d8da', x, .28, .22), part(Cyl(.02, .02, .7, 4), '#d3d8da', x, .28, -.22)])]);
  P.chorro = merge([part(new THREE.LatheGeometry([[.03, 0], [.02, 1.2], [.05, 1.55], [.02, 1.75], [0, 1.78]].map(q => new THREE.Vector2(...q)), 5), '#d9eef4')]);
  P.setal = merge([part(Cyl(.035, .035, 2.4, 4), '#3d4347', 0, 1.2, 0), part(Box(.5, .75, .06), '#f3f2ec', 0, 2.1, 0), part(Box(.4, .12, .065), '#2f7d43', 0, 2.36, 0)]);
  P.signal = merge([part(Cyl(.07, .09, 3.4, 5), '#444b52', 0, 1.7, 0), part(Box(.32, .95, .3), '#1d2024', 0, 3.7, 0), part(Box(.16, .16, .08), '#ff3b30', 0, 4, .15), part(Box(.16, .16, .08), '#5a4a10', 0, 3.7, .15), part(Box(.16, .16, .08), '#104a25', 0, 3.4, .15)]);
  P.busstop = merge([part(Box(3, .1, 1.3), '#2f6f9c', 0, 2.5, 0), part(Box(2.9, 1.6, .05), '#a9cbd8', 0, 1.35, -.6), part(Box(.09, 2.5, .09), '#555', -1.4, 1.25, -.6), part(Box(.09, 2.5, .09), '#555', 1.4, 1.25, -.6), part(Box(2, .07, .4), '#8a6b48', 0, .55, -.35), part(Box(.9, 1.3, .12), '#e8a13a', 1.45, 1.2, 0, 0, Math.PI / 2, 0)]);
  P.fountain = merge([part(Lat([[2.6, 0], [2.6, .5], [2.45, .58], [2.3, .5], [2.3, .3], [0, .3]], 10), '#cfc7b6'), part(Cyl(2.3, 2.3, .02, 10), '#5aa9bd', 0, .44, 0), part(Lat([[.42, .3], [.3, .6], [.2, 1.3], [.34, 1.5], [1, 1.72], [1.05, 1.8], [.9, 1.76], [0, 1.7]], 8), '#cfc7b6'), part(Lat([[.12, 1.7], [.1, 2.3], [.42, 2.45], [.44, 2.5], [0, 2.44]], 8), '#cfc7b6'), part(Lat([[.05, 2.4], [.08, 2.9], [.02, 3.2], [0, 3.2]], 5), '#dff1f5'), ...[0, 1, 2, 3, 4, 5].map(i => part(Cyl(.012, .03, 1.3, 4), '#dff1f5', Math.sin(i * 1.047) * 1.2, 1.12, Math.cos(i * 1.047) * 1.2, Math.cos(i * 1.047) * -.25, 0, Math.sin(i * 1.047) * .25))]);
  P.art = merge([part(Box(1.2, 1, 1.2), '#bdb4a2', 0, .5, 0), part(Ico(.55, 0), '#8a5a3a', 0, 1.6, 0, .4, .6, 0), part(T3(.7, .12, 4, 8), '#a86f45', 0, 2.3, 0)]);
  P.pylon = merge([part(Cyl(.3, 1.8, 26, 4), '#9aa1a8', 0, 13, 0), part(Box(9, .25, .25), '#9aa1a8', 0, 24, 0), part(Box(6, .25, .25), '#9aa1a8', 0, 21, 0)]);
  const um = [part(Cyl(.035, .035, 2.1, 4), '#eee', 0, 1.05, 0), part(Box(.8, .03, 1.8), '#e8564a', 1, .04, .2), part(Box(.8, .035, .35), '#f6f2e8', 1, .045, .5)];
  for (let i = 0; i < 6; i++) um.push(part(new THREE.ConeGeometry(1.25, .5, 2, 1, true, i * Math.PI / 3, Math.PI / 3), i % 2 ? '#ffffff' : '#ffb21f', 0, 2.1, 0));
  P.umbrella = merge(um);
  P.ac = merge([part(Box(.9, .55, .6), '#d9dcdd', 0, .28, 0), part(Cyl(.2, .2, .04, 6), '#555', 0, .3, .31, Math.PI / 2)]);
  P.antenna = merge([part(Cyl(.025, .025, 2.4, 4), '#777', 0, 1.2, 0), part(Box(1, .04, .04), '#777', 0, 2.3, 0), part(Box(.7, .04, .04), '#777', 0, 2.0, 0)]);
  P.solar = merge([part(Box(1.5, .06, 1), '#14233d', 0, .55, 0, .5), part(Box(1.56, .03, 1.06), '#c9ced3', 0, .52, 0, .5), part(Box(.06, .5, .06), '#999', -.6, .25, -.2), part(Box(.06, .5, .06), '#999', .6, .25, -.2)]);
  P.tank = merge([part(Cyl(.6, .6, 1.1, 6), '#e9e6dc', 0, .75, 0), part(Cone(.64, .3, 6), '#cfccc2', 0, 1.45, 0), part(Box(1, .2, 1), '#8a867d', 0, .1, 0)]);
  // alcorque: tierra y bordillo alrededor del tronco (sin caras ocultas inferiores para ahorrar triangulos)
  P.alcorque = (() => {
    const q = (w, d, x, y, z, col, rx = -Math.PI / 2, ry = 0) => part(new THREE.PlaneGeometry(w, d), col, x, y, z, rx, ry, 0);
    return merge([
      q(1.1, 1.1, 0, .026, 0, '#4a3526'),
      ...[-1, 1].flatMap(k => [
        q(1.24, .08, 0, .055, k * .59, '#9b968c'),
        q(.08, 1.1, k * .59, .055, 0, '#9b968c'),
        q(1.24, .05, 0, .03, k * .63, '#847f75', 0, k > 0 ? 0 : Math.PI),
        q(1.26, .05, k * .63, .03, 0, '#847f75', 0, k > 0 ? Math.PI / 2 : -Math.PI / 2),
      ]),
    ]);
  })();
  P.post = merge([part(Cyl(.045, .045, 3, 5), '#59636b', 0, 1.5, 0)]);
  return P;
}
// pintura de los barcos: clase de acabado por vertice
export function boatMat(uNight) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .3, roughness: .38 });
  m.onBeforeCompile = s => {
    s.uniforms.night = uNight; s.vertexShader = 'attribute float gl; varying float vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG=gl;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n if(gl<0.5||gl>1.5) vColor.rgb=color.rgb;\n#endif');
    s.fragmentShader = 'uniform float night; varying float vG;\n' + s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      int G=int(vG+0.5); if(G==1){roughnessFactor=0.2;metalnessFactor=0.22;} else if(G==2){roughnessFactor=0.04;metalnessFactor=0.0;} else if(G==3){roughnessFactor=0.28;metalnessFactor=0.85;} else if(G==4){roughnessFactor=0.85;metalnessFactor=0.0;} else if(G==5||G==6){roughnessFactor=0.1;metalnessFactor=0.1;} else if(G==7){roughnessFactor=0.12;metalnessFactor=0.05;} else if(G==8){roughnessFactor=0.5;metalnessFactor=0.0;}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n int Ge=int(vG+0.5); if(Ge==5) totalEmissiveRadiance+=vec3(1.0,0.95,0.82)*(0.06+night*1.9); if(Ge==6) totalEmissiveRadiance+=vec3(0.9,0.02,0.03)*(0.06+night*1.1);');
  };
  m.customProgramCacheKey = () => 'boat-mat';
  return m;
}
