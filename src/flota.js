// Flota de vehiculos modelados (tools/veh): geometrias compartidas por color, ruedas sueltas y material
import * as THREE from 'three';
import { geoKart } from './ocio/kart.js';
import { mate, Piezas } from './ocio/piezas.js';
export const matKart = mate;
import { lee, decodifica, junta, geometria, material, CLASES } from './veh.js';
import { corta, contorno } from './puertas.js';

export const CARTYPES = ['sedan', 'hatch', 'suv', 'van', 'sport'];
export const BIKETYPES = ['moto', 'vespa', 'patin', 'bici'];
export const PLANETYPES = ['small', 'big'];
export const CARCOL = ['#e4e6e6', '#22262b', '#8f979e', '#b9bec2', '#f0f0ec', '#a5151d', '#1b4f8a', '#4b5157', '#6b2f2a', '#2f5d50'];
export const esMoto = t => BIKETYPES.includes(t);
// velocidad punta (m/s), aceleracion, radio de choque, medio largo
export const FISICA = {
  sedan: [50, 13, 1.05, 1.5], hatch: [44, 12, 1.0, 1.35], suv: [44, 12, 1.1, 1.5], van: [34, 9, 1.15, 1.7], sport: [64, 17, 1.05, 1.45],
  bus: [27, 6, 1.35, 4.6], moto: [52, 16, .45, .7], kart: [19, 6, .6, .8], vespa: [27, 9, .42, .65], patin: [7, 3.5, .35, .45], bici: [8, 3, .35, .8],
};
const ALIAS = { small: 'avioneta', big: 'avion' };
let CAB; const cab = () => CAB || (CAB = lee(document.getElementById('veh').textContent));
const DEC = new Map(); const dec = (n, lod) => { const k = n + '.' + lod; let d = DEC.get(k); if (!d) DEC.set(k, d = decodifica(cab()[n].lod[Math.min(lod, cab()[n].lod.length - 1)])); return d; };
export const meta = t => cab()[ALIAS[t] || t];
// posiciones de las ruedas en coordenadas del juego: [x, z, espejo, delantera]
export function ejes(type) {
  const M = meta(type); if (!M.wb) return [];
  const [zf, zr] = M.eje, L = [];
  for (const [z, e, f] of [[M.wb, zf, 1], [-M.wb, zr, 0]]) for (const s of e ? [-1, 1] : [0]) L.push([s * e, z, s > 0, f]);
  return L;
}
const FORMAS = new Map();
function forma(n, lod, ruedas) {
  const k = n + '.' + lod + (ruedas ? '' : '.solo'); let d = FORMAS.get(k); if (d) return d;
  const partes = [{ d: dec(n, lod) }];
  if (ruedas && cab()['r_' + n]) { const r = dec('r_' + n, lod); for (const [x, z, esp] of ejes(n)) partes.push({ d: r, x, y: meta(n).r, z, esp }); }
  d = junta(partes); FORMAS.set(k, d); return d;
}
const BASE = new Map(), GEOS = new Map();
function pinta(d, color, color2, gl = d.gl) { // solo cambia el atributo de color: lo demas se comparte
  const n = d.gl.length, col = new Uint8Array(n * 3), P = new THREE.Color(color), P2 = new THREE.Color(color2), tabla = CLASES.map((c, i) => i === 16 ? P2 : c && c[0] ? new THREE.Color(c[0]) : P);
  let sem = 0; for (const ch of n + color + color2) sem = (sem * 31 + ch.charCodeAt(0)) % 89;
  for (let i = 0; i < n; i++) { const c = tabla[gl[i]] || P; col[i * 3] = c.r * 255; col[i * 3 + 1] = c.g * 255; col[i * 3 + 2] = gl[i] === 8 ? 150 + sem : c.b * 255; }
  return new THREE.BufferAttribute(col, 3, true);
}
export function geoVeh(type, color = '#e4e6e6', lod = 0, color2 = '#20242a', ruedas = true) {
  const n = ALIAS[type] || type, k = n + color + color2 + lod + ruedas; let g = GEOS.get(k); if (g) return g;
  const bk = n + lod + ruedas; let b = BASE.get(bk);
  if (!b) BASE.set(bk, b = geometria(forma(n, lod, ruedas), color, color2));
  g = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'gl', 'ao', 'uvp']) g.setAttribute(a, b.attributes[a]);
  g.setAttribute('color', pinta(forma(n, lod, ruedas), color, color2, b.attributes.gl.array)); g.setIndex(b.index); for (const q of b.groups) g.addGroup(q.start, q.count, q.materialIndex);
  g.boundingBox = b.boundingBox; g.boundingSphere = b.boundingSphere; GEOS.set(k, g); return g;
}
// bicicleta de ciudad: cuadro, horquilla, manillar, guardabarros, cesta y ruedas con radios
const BICIS = new Map();
export function geoBici(color = '#1f5f8a', lod = 0) {
  const k = color + (lod > 0); let g = BICIS.get(k); if (g) return g;
  const P = new Piezas(), R = .34, n = lod ? 10 : 22, t = lod ? 4 : 7, negro = '#17191b', gris = '#a9aeb2', E = [0, .28, -.04], S = [0, .84, -.22], D = [0, .8, .36];
  for (const z of [-.52, .54]) {
    P.geo(new THREE.TorusGeometry(R, .02, lod ? 4 : 6, n), negro, 0, R, z, 0, Math.PI / 2);
    if (!lod) { P.geo(new THREE.TorusGeometry(R - .022, .008, 4, n), gris, 0, R, z, 0, Math.PI / 2); for (let i = 0; i < 9; i++) { const a = i * Math.PI / 9; P.barra([0, R + Math.sin(a) * (R - .02), z + Math.cos(a) * (R - .02)], [0, R - Math.sin(a) * (R - .02), z - Math.cos(a) * (R - .02)], .0025, gris, 3); } P.barra([-.05, R, z], [.05, R, z], .018, gris, 6); }
  }
  P.barra(E, S, .017, color, t).barra(E, D, .02, color, t).barra([0, .76, -.19], [0, .79, .34], .016, color, t).barra(D, [0, .7, .39], .022, color, t);
  for (const x of [-.045, .045]) P.barra([x, .28, -.06], [x, R, -.52], .01, color, t).barra([x * .6, .76, -.2], [x, R, -.52], .009, color, t).barra([x, .68, .4], [x, R, .54], .012, color, t);
  P.barra(S, [0, .92, -.25], .012, gris, t).caja(.14, .05, .25, '#221d1a', 0, .945, -.25).barra(D, [0, 1.0, .33], .013, gris, t).barra([-.27, 1.02, .24], [0, 1.0, .33], .011, gris, t).barra([.27, 1.02, .24], [0, 1.0, .33], .011, gris, t);
  for (const x of [-.27, .27]) P.barra([x, 1.02, .24], [x * 1.02, 1.01, .14], .017, negro, t);
  if (!lod) P.geo(new THREE.CylinderGeometry(.085, .085, .012, 14), gris, .05, .28, -.04, 0, 0, Math.PI / 2).caja(.05, .03, .02, '#c8201c', 0, .62, -.5).caja(.05, .05, .04, '#f4f0dc', 0, .86, .43).caja(.3, .18, .2, '#6a5a44', 0, .8, .56);
  g = P.junta(); g.computeBoundingSphere(); g.computeBoundingBox(); BICIS.set(k, g); return g;
}
// el coche con varias de sus puertas como piezas sueltas (0 y 1 delante, 2 y 3 detras; las pares, a la izquierda).
// juego: bits de las puertas abiertas a la vez. Se recorta una vez por modelo y se guarda.
const CORTES = new Map(), CON_PUERTA = new Map();
function recorta(type, juego, ruedas) {
  const k0 = type + juego + ruedas; let c = CORTES.get(k0); if (c) return c;
  let resto = forma(type, 0, ruedas); const hojas = {}; for (let k = 0; k < 4; k++) if (juego >> k & 1) { const r = corta(resto, contorno(type, k), k % 2 ? -1 : 1); resto = r.resto; hojas[k] = r; }
  CORTES.set(k0, c = { resto, hojas }); return c;
}
function geoPieza(clave, hace) {
  let g = CON_PUERTA.get(clave); if (g) { CON_PUERTA.delete(clave); CON_PUERTA.set(clave, g); return g; }
  if (CON_PUERTA.size > 40) { const [a, b] = CON_PUERTA.entries().next().value; b.dispose(); CON_PUERTA.delete(a); } // si algo la usa aun, se vuelve a subir sola
  CON_PUERTA.set(clave, g = hace()); return g;
}
export const preparaPuertas = type => { if (contorno(type, 0)) { recorta(type, 1, true); recorta(type, 1, false); } };
// taxi: coche blanco con el rotulo luminoso en el techo, verde cuando va libre
export const BLANCO_TAXI = '#f4f5f2';
let geoTaxi = null, matTaxi = null;
export function ponTaxi(mesh, type = 'sedan', libre = true) {
  if (!geoTaxi) {
    geoTaxi = new THREE.BoxGeometry(.62, .17, .2); const uv = geoTaxi.attributes.uv; for (let i = 0; i < uv.count; i++) { const cara = i >> 2; if (cara < 4) uv.setXY(i, .01, .02); }
    matTaxi = [0, 1].map(k => { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const g = c.getContext('2d'); g.fillStyle = '#f7f3dc'; g.fillRect(0, 0, 256, 72); g.fillStyle = k ? '#18b04a' : '#c0281e'; g.fillRect(0, 0, 34, 72); g.fillStyle = '#14181c'; g.font = '800 58px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', 144, 39); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .45 }); });
  }
  let r = mesh.userData.taxi; if (!r) { r = mesh.userData.taxi = new THREE.Mesh(geoTaxi, matTaxi[1]); r.position.set(0, (meta(type).H || 1.46) + .06, -.25); mesh.add(r); } r.material = matTaxi[libre ? 1 : 0]; return r;
}
export function quitaTaxi(mesh) { const r = mesh.userData.taxi; if (r) { mesh.remove(r); mesh.userData.taxi = null; } }
// pone la puerta k de esta malla a un angulo (0 cerrada, 1 abierta); cerradas todas, el coche vuelve a ser de una pieza
export function ponPuerta(mesh, type, color, k, a, ruedas = true) {
  let P = mesh.userData.puertas; if (k < 0 || !contorno(type, k)) return;
  const esta = P && P.juego >> k & 1;
  if (a > 0 !== !!esta) {
    if (!P) P = mesh.userData.puertas = { juego: 0, hojas: {}, antes: mesh.geometry };
    P.juego ^= 1 << k;
    if (a > 0) { const c = recorta(type, 1 << k, ruedas).hojas[k], hoja = new THREE.Mesh(geoPieza(type + color + 'p' + k, () => geometria(c.puerta, color)), mesh.material); hoja.position.set(c.bisagra[0], 0, c.bisagra[1]); hoja.castShadow = true; mesh.add(hoja); P.hojas[k] = hoja; } else { mesh.remove(P.hojas[k]); delete P.hojas[k]; }
    if (!P.juego) { mesh.geometry = P.antes; mesh.userData.puertas = null; return; }
    mesh.geometry = geoPieza(type + color + 'c' + P.juego + ruedas, () => geometria(recorta(type, P.juego, ruedas).resto, color));
  }
  if (a > 0) { const h = P.hojas[k]; h.material = mesh.material; h.rotation.y = -(k % 2 ? -1 : 1) * 1.1 * a; }
}
export function cierraPuertas(mesh) { const P = mesh.userData.puertas; if (!P) return; for (const k in P.hojas) mesh.remove(P.hojas[k]); mesh.geometry = P.antes; mesh.userData.puertas = null; }
export const carGeo = (type, color, lod = 0, color2) => type === 'bici' ? geoBici(color || undefined, lod) : type === 'kart' ? geoKart(color || undefined, true) : geoVeh(meta(type) ? type : 'sedan', color || '#e4e6e6', lod, color2);
export const materiales = (uNight, uUltra) => [material(uNight, false, false, uUltra), material(uNight, true, false, uUltra)];
export const materialesDentro = (uNight, uUltra) => [material(uNight, false, true, uUltra), material(uNight, true, false, uUltra)];
// pieza suelta (rueda o helice) para que gire
export function pieza(nombre, lod = 0) { return geoVeh(nombre, '#888888', lod); }
