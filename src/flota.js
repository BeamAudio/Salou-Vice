// Flota de vehiculos modelados (tools/veh): geometrias compartidas por color, ruedas sueltas y material
import * as THREE from 'three';
import { geoKart } from './ocio/kart.js';
import { mate } from './ocio/piezas.js';
export const matKart = mate;
import { lee, decodifica, junta, geometria, material, CLASES } from './veh.js';

export const CARTYPES = ['sedan', 'hatch', 'suv', 'van', 'sport'];
export const BIKETYPES = ['moto', 'vespa', 'patin'];
export const PLANETYPES = ['small', 'big'];
export const CARCOL = ['#e4e6e6', '#22262b', '#8f979e', '#b9bec2', '#f0f0ec', '#a5151d', '#1b4f8a', '#4b5157', '#6b2f2a', '#2f5d50'];
export const esMoto = t => BIKETYPES.includes(t);
// velocidad punta (m/s), aceleracion, radio de choque, medio largo
export const FISICA = {
  sedan: [50, 13, 1.05, 1.5], hatch: [44, 12, 1.0, 1.35], suv: [44, 12, 1.1, 1.5], van: [34, 9, 1.15, 1.7], sport: [64, 17, 1.05, 1.45],
  bus: [27, 6, 1.35, 4.6], moto: [52, 16, .45, .7], kart: [19, 6, .6, .8], vespa: [27, 9, .42, .65], patin: [7, 3.5, .35, .45],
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
function pinta(d, color, color2) { // solo cambia el atributo de color: lo demas se comparte
  const n = d.gl.length, col = new Uint8Array(n * 3), P = new THREE.Color(color), P2 = new THREE.Color(color2), tabla = CLASES.map((c, i) => i === 16 ? P2 : c && c[0] ? new THREE.Color(c[0]) : P);
  let sem = 0; for (const ch of n + color + color2) sem = (sem * 31 + ch.charCodeAt(0)) % 89;
  for (let i = 0; i < n; i++) { const c = tabla[d.gl[i]] || P; col[i * 3] = c.r * 255; col[i * 3 + 1] = c.g * 255; col[i * 3 + 2] = d.gl[i] === 8 ? 150 + sem : c.b * 255; }
  return new THREE.BufferAttribute(col, 3, true);
}
export function geoVeh(type, color = '#e4e6e6', lod = 0, color2 = '#20242a', ruedas = true) {
  const n = ALIAS[type] || type, k = n + color + color2 + lod + ruedas; let g = GEOS.get(k); if (g) return g;
  const bk = n + lod + ruedas; let b = BASE.get(bk);
  if (!b) BASE.set(bk, b = geometria(forma(n, lod, ruedas), color, color2));
  g = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'gl', 'ao', 'uvp']) g.setAttribute(a, b.attributes[a]);
  g.setAttribute('color', pinta(forma(n, lod, ruedas), color, color2)); g.setIndex(b.index); for (const q of b.groups) g.addGroup(q.start, q.count, q.materialIndex);
  g.boundingBox = b.boundingBox; g.boundingSphere = b.boundingSphere; GEOS.set(k, g); return g;
}
export const carGeo = (type, color, lod = 0, color2) => type === 'kart' ? geoKart(color || undefined, true) : geoVeh(meta(type) ? type : 'sedan', color || '#e4e6e6', lod, color2);
export const materiales = (uNight, uUltra) => [material(uNight, false, false, uUltra), material(uNight, true, false, uUltra)];
export const materialesDentro = (uNight, uUltra) => [material(uNight, false, true, uUltra), material(uNight, true, false, uUltra)];
// pieza suelta (rueda o helice) para que gire
export function pieza(nombre, lod = 0) { return geoVeh(nombre, '#888888', lod); }
