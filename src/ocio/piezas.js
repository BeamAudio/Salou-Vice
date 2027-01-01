// Piezas comunes de los sitios de ocio: un acumulador de cajas y cilindros de color que acaba en una sola malla.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part, partCaja } from '../models.js';

export const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cil = (r, h, n = 12, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n), Plano = (w, h) => new THREE.PlaneGeometry(w, h);
let MAT; export const mate = () => MAT ||= new THREE.MeshLambertMaterial({ vertexColors: true });

export class Piezas {
  static Esfera = THREE.SphereGeometry;
  constructor() { this.L = []; }
  caja(w, h, d, c, x, y, z, ry = 0, rx = 0, rz = 0) { this.L.push(partCaja(w, h, d, c, x, y, z, rx, ry, rz)); return this; }
  cil(r, h, c, x, y, z, n = 8, r2 = r, rx = 0, rz = 0) { this.L.push(part(Cil(r, h, n, r2), c, x, y, z, rx, 0, rz)); return this; }
  geo(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { this.L.push(part(g, c, x, y, z, rx, ry, rz)); return this; }
  // barra entre dos puntos
  barra(a, b, r, c, n = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); if (L < .01) return this; const g = Cil(r, L, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); this.L.push(part(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)); return this; }
  junta() { const g = mergeGeometries(this.L); for (const q of this.L) q.dispose(); this.L = []; return g; }
  malla(sombra = true) { const m = new THREE.Mesh(this.junta(), mate()); m.castShadow = sombra; m.receiveShadow = true; return m; }
}
const _rotCache = new Map();
// rotulo: panel con texto, para carteles y marquesinas
export function rotulo(texto, { w, h, fondo = '#14233c', color = '#fff', fuente = '800', luz = false, borde, shared = false }) {
  const key = shared ? `${texto}|${fondo}|${color}|${fuente}|${luz ? 1 : 0}|${borde || ''}` : null;
  let mat = key ? _rotCache.get(key) : null;
  if (!mat) {
    const cw = Math.min(256, Math.max(96, Math.round(w * 48))), ch = Math.max(32, Math.round(cw * h / w));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
    g.fillStyle = fondo; g.fillRect(0, 0, cw, ch); if (borde) { g.strokeStyle = borde; g.lineWidth = Math.max(3, Math.round(cw * 10 / 512)); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, cw - g.lineWidth, ch - g.lineWidth); }
    const l = texto.split('\n'); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${fuente} ${ch / l.length * .68}px system-ui,sans-serif`;
    l.forEach((t, i) => g.fillText(t, cw / 2, ch * (i + .54) / l.length, cw * .93));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1;
    mat = luz ? new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }) : new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide });
    if (key) _rotCache.set(key, mat);
  }
  const mesh = new THREE.Mesh(Plano(w, h), mat);
  if (key) mesh.userData.shared = true;
  return mesh;
}
// recorrido cerrado por puntos [x, z]: muestras cada "paso" metros con tangente, normal y curvatura
export function recorrido(P, paso = 2, suave = .5) {
  const cv = new THREE.CatmullRomCurve3(P.map(q => new THREE.Vector3(q[0], 0, q[1])), true, 'catmullrom', suave), largo = cv.getLength(), n = Math.round(largo / paso), pts = cv.getSpacedPoints(n).slice(0, n), S = [];
  for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; S.push({ x: pts[i].x, z: pts[i].z, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, s: i * largo / n }); }
  for (let i = 0; i < n; i++) { const a = S[(i + n - 2) % n], b = S[(i + 2) % n]; S[i].k = (a.dx * b.dz - a.dz * b.dx) / (4 * paso); }
  const en = s => { const u = ((s / largo % 1 + 1) % 1) * n, i = Math.floor(u) % n, f = u - Math.floor(u), a = S[i], b = S[(i + 1) % n]; return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, dx: a.dx + (b.dx - a.dx) * f, dz: a.dz + (b.dz - a.dz) * f, k: a.k }; };
  const cerca = (x, z, s0) => { let m = 1e9, r = 0; if (s0 === undefined) { for (let i = 0; i < n; i++) { const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < m) { m = d; r = i; } } } else { const c = Math.round(s0 / largo * n); for (let k = -12; k <= 12; k++) { const i = ((c + k) % n + n) % n, d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < m) { m = d; r = i; } } }
    const q = S[r]; return { s: q.s + (x - q.x) * q.dx + (z - q.z) * q.dz, d: Math.sqrt(m), lado: (x - q.x) * -q.dz + (z - q.z) * q.dx, q }; };
  return { S, n, largo, en, cerca };
}
// cinta pegada al terreno a lo largo de un recorrido, entre dos desplazamientos laterales
export function cinta(H, R, a, b, alto, mat, { cols = 3, uv = 4, filtro } = {}) {
  const p = [], t = [], ix = [], n = R.n;
  for (let i = 0; i <= n; i++) { const q = R.S[i % n]; for (let j = 0; j <= cols; j++) { const o = a + (b - a) * j / cols, x = q.x - q.dz * o, z = q.z + q.dx * o; p.push(x, H(x, z) + alto, z); t.push(o / uv, i * R.largo / n / uv); } }
  for (let i = 0; i < n; i++) if (!filtro || filtro(R.S[i], i)) for (let j = 0; j < cols; j++) { const k = i * (cols + 1) + j; ix.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals();
  const ny = g.attributes.normal; let s = 0; for (let i = 0; i < ny.count; i += 7) s += ny.getY(i); if (s < 0) { for (let i = 0; i < ix.length; i += 3) { const k = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = k; } g.setIndex(ix); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
export const dentroDe = (x, z, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
