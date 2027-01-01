// Rocas de las calas y de los acantilados del cabo de Salou: caliza ocre en bloques y lajas. El terreno son triangulos de 16 m
// y sin ellas la costa se ve plana. Salen donde el terreno real cae al agua con altura detras; en una playa abierta, no.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from '../map.js';
const PASO = 5;

// bloque erosionado: esfera recortada por planos de fractura, con grietas y ruido a varias escalas y normales suavizadas; base
// mojada y oscura, grietas hondas y lomos gastados por el sol. El grano de la piedra lo pone el material
const ruido = (x, y, z) => Math.sin(x * 2.1 + y * 1.3) * Math.cos(z * 2.4 - y * 1.7) * .5 + Math.sin(x * 4.7 - z * 3.9 + y * 2.2) * .28 + Math.sin(x * 9.1 + z * 8.3) * Math.cos(y * 7.7) * .16;
export function geoRoca(semilla, laja = false) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('uv').deleteAttribute('normal')), P = g.attributes.position, n = P.count, col = new Float32Array(n * 3), hondo = new Float32Array(n), planos = [], r = k => hash(semilla * 17.3 + k * 5.1), v = new THREE.Vector3();
  for (let k = 0; k < 10; k++) planos.push([new THREE.Vector3(r(k) * 2 - 1, (r(k + 20) * 2 - 1) * .8, r(k + 40) * 2 - 1).normalize(), .55 + r(k + 60) * .32]);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i); for (const [q, d] of planos) { const s = v.dot(q); if (s > d) v.addScaledVector(q, (d - s) * .88); }
    const a = ruido(v.x + semilla * 3, v.y, v.z - semilla), grieta = Math.max(0, 1 - Math.abs(ruido(v.x * .8 - semilla, v.y * 1.4, v.z * .8)) * 9); hondo[i] = grieta; v.multiplyScalar(1 + a * .13 - grieta * .07);
    if (laja) { const e = v.y * 3.2; v.y = (Math.floor(e) + Math.min(1, (e - Math.floor(e)) * 2.4)) / 3.2 * .52; v.x *= 1.35; } P.setXYZ(i, v.x, v.y * .8 + .18, v.z);
  }
  g.computeVertexNormals(); const N = g.attributes.normal, c = new THREE.Color(), claro = new THREE.Color('#c9ad85'), ocre = new THREE.Color('#9a7450'), gris = new THREE.Color('#8d8272'), moja = new THREE.Color('#3f372d');
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), m = ruido(x * 1.9, y * 2.3 + semilla, z * 1.9); c.copy(ocre).lerp(gris, Math.max(0, Math.min(1, .45 + m * .9))).lerp(claro, Math.max(0, N.getY(i)) * .6).multiplyScalar((1 - hondo[i] * .42) * (.9 + .16 * hash(i * 1.7))).lerp(moja, Math.max(0, Math.min(1, (.16 - y) * 1.9))); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
export const ROCAS = ['roca0', 'roca1', 'roca2', 'laja0', 'laja1'];

// ¿hay costa de roca aqui? devuelve 0..1 segun lo que sube el terreno detras, o 0
export function costaRoca(M, x, z) {
  const h = M.H(x, z); if (h < -1.4 || h > 9) return 0; let agua = false, alto = h;
  for (let a = 0; a < 8; a++) { const s = Math.sin(a * .7854), c = Math.cos(a * .7854); if (!agua && M.H(x + s * 15, z + c * 15) < -.3) agua = true; alto = Math.max(alto, M.H(x + s * 34, z + c * 34)); }
  return agua && alto > 3.6 ? Math.min(1, (alto - 3) / 7) : 0;
}
export function rocas(W, k, X, Z, near, put, solidos) {
  const M = W.M, { G, gw, gh, hg } = M; let mar = false, tierra = false;
  for (let i = 0; i <= 16 && !(mar && tierra); i++) for (let j = 0; j <= 16; j++) { const a = Math.round((X - M.X0) / G) + i, b = Math.round((Z - M.Z0) / G) + j; if (a < 0 || b < 0 || a >= gw || b >= gh) continue; const h = hg[b * gw + a]; if (h < -.2) mar = true; else if (h > 3) tierra = true; }
  if (!mar || !tierra) return 0; let n = 0;
  for (let u = 0; u < 256; u += PASO) for (let w = 0; w < 256; w += PASO) {
    const r = hash(X * .13 + u * 1.7 + (Z + w) * 2.3), r2 = hash(r * 91 + u), x = X + u + r * PASO, z = Z + w + r2 * PASO, f = costaRoca(M, x, z); if (!f) continue;
    const arena = M.C(x, z) === 1, h = M.H(x, z), pend = Math.hypot(M.H(x + 3, z) - M.H(x - 3, z), M.H(x, z + 3) - M.H(x, z - 3)) / 6; if (r2 > (arena && pend < .22 ? .07 : .42 + f * .4)) continue;
    if (M.inBuilding(x, z) >= 0 || M.nearRoad(x, z, 5, e => e.cls !== 14)) continue;
    const r3 = hash(r2 * 57 + w), s = (h < .3 ? .8 : 1) * (.7 + r3 * r3 * 2.6 + pend * 1.8) * (arena ? .6 : 1); if (!near && s < 1.3) continue;
    const tipo = ROCAS[pend > .45 && r3 > .3 ? 3 + (r * 7 | 0) % 2 : (r * 19 | 0) % 3]; put(tipo, x, h - s * .34, z, r3 * 6.28, s * (1 + r * .4), s * (.75 + r2 * .5), s); if (h > -.6) solidos.push([x, z, s * .78]); n++;
  }
  return n;
}
