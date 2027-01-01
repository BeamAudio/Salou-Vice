// Karting Salou (C-14): los dos circuitos calcados de la ortofoto del ICGC, con sus pianos, neumaticos, cesped y banderas.
import * as THREE from 'three';
import { Piezas, rotulo, recorrido, cinta, dentroDe, mate } from './piezas.js';
import { geoKart } from './kart.js';

const px = L => L.map(([a, b]) => [-1100 + a * .3, -1920 + b * .3]); // de la foto (0,3 m por punto) al mundo
const GRANDE = px([[480, 660], [455, 625], [462, 588], [490, 560], [523, 515], [560, 465], [592, 438], [604, 400], [609, 340], [608, 285], [598, 248], [574, 232], [550, 246], [542, 275], [555, 315], [573, 346], [574, 380], [553, 402], [524, 402], [503, 380], [497, 335], [503, 280], [508, 230], [532, 192], [548, 158], [538, 120], [505, 92], [482, 58], [497, 18], [543, -4], [590, 15], [602, 62], [611, 112], [622, 160], [640, 232], [660, 290], [675, 342], [685, 400], [694, 458], [684, 502], [650, 525], [600, 530], [560, 547], [545, 582], [551, 622], [580, 650], [620, 655], [650, 630], [666, 596], [700, 580], [735, 602], [744, 655], [748, 700], [728, 727], [690, 719], [600, 693]]);
const CHICO = px([[400, 730], [442, 722], [500, 735], [540, 760], [545, 800], [520, 850], [480, 900], [440, 925], [380, 918], [310, 890], [292, 855], [310, 820], [345, 808], [375, 830], [400, 864], [435, 862], [452, 830], [445, 800], [410, 782], [390, 755]]);
export const KARTING = { x: -928, z: -1716, entrada: { x: -931.5, z: -1719.5 }, ancho: 3.7 };
export const PISTA = recorrido(GRANDE, 2), PISTITA = recorrido(CHICO, 2);
export const enKarting = (x, z, m = 2) => x > -1030 && x < -865 && z > -1930 && z < -1630 && (PISTA.cerca(x, z).d < KARTING.ancho + m || PISTITA.cerca(x, z).d < 3 + m);
// velocidad que admite la curva (m/s), mirando un poco por delante
export const rapidez = (R, s, v, agarre = 15) => { let m = 19; for (let d = 0; d < 6 + v * 1.1; d += 2) { const k = Math.abs(R.en(s + d).k); m = Math.min(m, Math.sqrt(Math.sqrt(agarre / Math.max(k, .002)) ** 2 + 2 * 7 * d)); } return m; };

export function creaKarting(scene, M, W) {
  const G = new THREE.Group(), H = M.H; scene.add(G);
  const pol = f => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
  const asf = new THREE.MeshLambertMaterial({ map: W.m.asph.map, color: '#8d8a86', ...pol(-2) }), blanco = new THREE.MeshLambertMaterial({ color: '#f2f0ea', ...pol(-4) });
  const piano = new THREE.MeshLambertMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#c8202a'; g.fillRect(0, 0, 4, 32); g.fillStyle = '#f2f0ea'; g.fillRect(0, 32, 4, 32); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })(), ...pol(-4) });
  // cesped de las isletas: lo que queda dentro de cada circuito
  const p = [], uv = [], ix = []; for (const R of [PISTA, PISTITA]) { const P = R.S.filter((_, i) => i % 2 === 0).map(q => [q.x, q.z]); for (let x = -1030; x < -865; x += 3) for (let z = -1930; z < -1630; z += 3) if (dentroDe(x + 1.5, z + 1.5, P)) { const k = p.length / 3; for (const [a, b] of [[0, 0], [3, 0], [3, 3], [0, 3]]) { p.push(x + a, H(x + a, z + b) + .03, z + b); uv.push((x + a) / 4, (z + b) / 4); } ix.push(k, k + 2, k + 1, k, k + 3, k + 2); } }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(ix); gg.computeVertexNormals();
  const ces = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ map: W.m.talud.map, color: '#b9d49a', ...pol(-1) })); ces.receiveShadow = true; G.add(ces);
  const ruedas = []; 
  for (const [R, hw] of [[PISTA, KARTING.ancho], [PISTITA, 3]]) {
    G.add(cinta(H, R, -hw, hw, .07, asf, { cols: 4 }));
    for (const s of [-1, 1]) {
      G.add(cinta(H, R, s * (hw - .16), s * (hw - .04), .085, blanco, { cols: 1 }));
      G.add(cinta(H, R, s * hw, s * (hw + .75), .1, piano, { cols: 1, uv: 2, filtro: q => q.k * s > .012 || Math.abs(q.k) > .03 }));
      // neumaticos por fuera, donde no estorban a otro tramo
      for (let d = 0; d < R.largo; d += .78) { const q = R.en(d), o = s * (hw + 1.9), x = q.x - q.dz * o, z = q.z + q.dx * o; if (PISTA.cerca(x, z).d < KARTING.ancho + 1.5 || PISTITA.cerca(x, z).d < 4.3 || Math.abs(q.k) < .006 && s * 1 > 0 && R === PISTITA || M.inBuilding(x, z) >= 0) continue; ruedas.push([x, H(x, z), z, Math.floor(d / 1.56) % 2]); }
    }
  }
  const N = new THREE.InstancedMesh(new THREE.CylinderGeometry(.34, .34, .74, 8), new THREE.MeshLambertMaterial(), ruedas.length), o = new THREE.Object3D(), c = new THREE.Color();
  ruedas.forEach(([x, y, z, r], i) => { o.position.set(x, y + .37, z); o.updateMatrix(); N.setMatrixAt(i, o.matrix); N.setColorAt(i, c.set(r ? '#c4242c' : '#e8e6e0')); }); N.computeBoundingSphere(); N.receiveShadow = true; G.add(N);
  // linea de meta con parrilla, portico, torre de tiempos, garaje de karts y banderas de la carretera
  const meta = PISTA.en(PISTA.largo - 12), L = new Piezas(), y0 = H(meta.x, meta.z), nx = -meta.dz, nz = meta.dx, an = Math.atan2(meta.dx, meta.dz);
  for (let i = -6; i < 6; i++) for (let j = 0; j < 3; j++) { const u = (i + .5) * .6, v = j * .6, x = meta.x + nx * u + meta.dx * v, z = meta.z + nz * u + meta.dz * v; L.caja(.6, .015, .6, (i + j) % 2 ? '#15161a' : '#f4f2ec', x, H(x, z) + .095, z, an); }
  for (const s of [-1, 1]) L.caja(.3, 4.6, .3, '#c8202a', meta.x + nx * s * 5, y0 + 2.2, meta.z + nz * s * 5, an); L.caja(10.3, .9, .35, '#16181d', meta.x, y0 + 4.5, meta.z, an);
  const cart = rotulo('KARTING SALOU', { w: 8, h: .8, fondo: '#16181d', color: '#ffd23c' }); cart.position.set(meta.x - meta.dx * .2, y0 + 4.5, meta.z - meta.dz * .2); cart.rotation.y = an + Math.PI; G.add(cart);
  for (let k = 0; k < 6; k++) { const q = PISTA.en(PISTA.largo - 17 - k * 3.4), s = k % 2 ? 1.5 : -1.5, x = q.x - q.dz * s, z = q.z + q.dx * s, a = Math.atan2(q.dx, q.dz); L.caja(1.5, .012, .1, '#f4f2ec', x + q.dx * 1.1, H(x, z) + .1, z + q.dz * 1.1, a); for (const t of [-.7, .7]) L.caja(.1, .012, .9, '#f4f2ec', x - q.dz * t + q.dx * .7, H(x, z) + .1, z + q.dx * t + q.dz * .7, a); }
  const T = KARTING.entrada, ty = H(T.x, T.z); L.caja(3, 2.6, 2.4, '#e9e6df', T.x - 1, ty + 1.3, T.z + 2.6, -1.25).caja(3.5, .18, 3, '#c8202a', T.x - 1, ty + 2.7, T.z + 2.6, -1.25).caja(2.2, .9, .06, '#20242a', T.x - .8, ty + 1.6, T.z + 1.35, -1.25 + Math.PI / 2);
  for (let i = 0; i < 4; i++) { const x = -893 + i * 5.5, z = -1672 + i * -.5, y = H(x, z); L.cil(.07, 9, '#e6e8ea', x, y + 4.5, z, 8); const b = rotulo(i === 3 ? ' ' : 'KARTING\nSALOU', { w: 2.6, h: 1.5, fondo: i === 3 ? '#f0c020' : '#172036', color: '#f2c230' }); b.position.set(x + 1.35, y + 8.1, z); G.add(b); }
  for (let i = 0; i < 7; i++) { const g = new THREE.Mesh(geoKart(['#d8232a', '#1f5fc0', '#f0b81c', '#2f9b57', '#e8e8e4', '#e0701c', '#7a3fc0'][i]), mate()); const x = -943.5 + i * 1.75, z = -1719.2 + i * .62; g.position.set(x, H(x, z) + .03, z); g.rotation.y = .35; g.castShadow = true; G.add(g); }
  G.add(L.malla());
  return { grupo: G, visible(x, z) { G.visible = Math.hypot(x + 945, z + 1770) < 700; } };
}
