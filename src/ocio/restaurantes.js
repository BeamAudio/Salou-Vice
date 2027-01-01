// Frentes de restaurante: marquesina, toldo, puerta acristalada, pizarra, maceteros y terraza con mesas puestas.
// La Morera: comedor acristalado y terraza a la sombra de una gran morera (Guia Michelin). Theatre Town: local tematico de
// musica. Pizza Sapri: pizzeria con terraza. De sus fachadas no hay foto libre, asi que el dibujo es una interpretacion.
import * as THREE from 'three';
import { Piezas, rotulo } from './piezas.js';

const TIPO = { italiana: ['#1f6b3a', '#f4f0e4'], mediterranea: ['#1f5f93', '#f4f0e4'], bar: ['#5a2f6b', '#f0e6c8'], cafe: ['#6b4226', '#f4ead8'], asiatica: ['#a31f2b', '#f2d9a0'], marisco: ['#0f6f8f', '#f4f4ee'], rapida: ['#c8401c', '#ffe9b0'] }, VARIOS = [['#7a2a22', '#f6e8c9'], ['#23403a', '#e9d9a8'], ['#174a63', '#ffffff'], ['#8a5a1c', '#fff3d8']];
const ESPECIAL = {
  'Pizza Sapri': { w: 9, fondo: '#a9281e', letra: '#fff6e2', toldo: ['#1f7a3e', '#f4f0e4', '#c8202a'], mesas: 6, lema: 'PIZZA SAPRI', mantel: '#c8202a' },
  'Theatre Town': { w: 9, fondo: '#1a0c12', letra: '#ffd36a', bombillas: 1, mesas: 5, lema: 'THEATRE TOWN', mantel: '#20161c', carteles: 1 },
  'La Morera de Pablo & Ester': { w: 10, fondo: '#2f4634', letra: '#f2ead6', morera: 1, cristal: 1, mesas: 6, lema: 'LA MORERA', mantel: '#f4f0e6' },
};
export function frente(r, q, W, M, mapa) {
  const e = ESPECIAL[r.n], s = [...r.n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), par = TIPO[r.tipo] && s % 3 ? TIPO[r.tipo] : VARIOS[s % 4], D = e || { w: 5, fondo: par[0], letra: par[1], toldo: s % 2 ? [par[0], par[1]] : [par[0]], mesas: 2 + s % 2, lema: r.n.replace(/^(restaurante?|bar) /i, '').slice(0, 24).toUpperCase(), mantel: s % 3 ? '#f4f0e6' : par[0] };
  const G = new THREE.Group(), P = new Piezas(), o = q.pared, fx = -Math.sin(q.h), fz = -Math.cos(q.h); G.position.set(o.x, W.groundY(o.x + fx * 1.2, o.z + fz * 1.2), o.z); G.rotation.y = Math.atan2(fx, fz); G.userData.y = G.position.y;
  const w = D.w / 2, at = (x, z) => { const X = o.x + fz * x + fx * z, Z = o.z - fx * x + fz * z; return [X, Z]; };
  // sitio libre en la acera: ni calzada ni otro edificio
  const vale = (x, z) => { const [X, Z] = at(x, z); return M.inBuilding(X, Z) < 0 && !M.insideRoad(X, Z, null, .25) && Math.abs(W.groundY(X, Z) - G.userData.y) < .35; };
  P.caja(D.w, 3.2, .12, D.cristal ? '#39423c' : '#2b2724', 0, 1.6, .07).caja(D.w + .2, .95, .2, D.fondo, 0, 3.55, .12).caja(D.w + .3, .1, .3, D.letra, 0, 4.06, .14); // bastidor y marquesina
  const nv = Math.round(D.w / 1.35); for (let i = 0; i < nv; i++) { const x = -w + (i + .5) * D.w / nv, puerta = i === (nv >> 1); P.caja(D.w / nv - .14, puerta ? 2.7 : 2.3, .05, puerta ? '#5d7480' : '#8fa9b4', x, puerta ? 1.38 : 1.75, .15).caja(D.w / nv - .5, .9, .02, '#e9c27a', x, 1.9, .185); if (!puerta) P.caja(D.w / nv - .1, .5, .16, D.fondo, x, .28, .14); else P.caja(.05, .5, .1, '#d8c27a', x + .4, 1.25, .22); }
  const c = rotulo(D.lema, { w: D.w - .6, h: .72, fondo: D.fondo, color: D.letra, luz: false }); c.position.set(0, 3.55, .24); G.add(c);
  if (D.toldo) { const n = Math.round(D.w / .45); for (let i = 0; i < n; i++) { const x = -w + (i + .5) * D.w / n, col = D.toldo[i % D.toldo.length]; P.caja(D.w / n, .04, 2.1, col, x, 2.78, 1.15, 0, .2).caja(D.w / n, .24, .03, col, x, 2.45, 2.18); } for (const k of [-1, 1]) P.barra([k * w, 3, .15], [k * w, 2.57, 2.15], .025, '#c9ccd0'); }
  if (D.bombillas) { P.caja(D.w + .4, .5, 1.5, '#a5161f', 0, 3.2, .85).caja(D.w + .5, .08, 1.6, '#e8c04a', 0, 3.47, .87).caja(D.w + .5, .08, 1.6, '#e8c04a', 0, 2.93, .87); const b = []; for (let i = 0; i < 26; i++) for (const y of [3.34, 3.06]) b.push([-w + i * D.w / 25, y, 1.66]); const I = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffe39a', toneMapped: false }), b.length), m = new THREE.Matrix4(); b.forEach((v, i) => I.setMatrixAt(i, m.makeTranslation(...v))); G.add(I); const t = rotulo('THEATRE TOWN', { w: 6.4, h: .9, fondo: '#a5161f', color: '#ffe39a', fuente: '900', luz: true }); t.position.set(0, 4.75, .5); G.add(t); P.caja(6.7, 1.15, .2, '#e8c04a', 0, 4.75, .36); }
  if (D.carteles) ['ROCK', 'SOUL', 'JAZZ', 'POP'].forEach((t, i) => { const a = rotulo(t, { w: .8, h: 1.15, fondo: ['#1c4d6b', '#7a3a12', '#3a1e63', '#1f5a3a'][i], color: '#ffe9b8', borde: '#e8c04a' }); a.position.set([-3.7, -2.5, 2.5, 3.7][i], 1.75, .22); G.add(a); });
  if (D.cristal) { for (let i = 0; i < 9; i++) P.caja(.09, 2.9, .09, '#e9e4d6', -w + i * D.w / 8, 1.45, 1.9); P.caja(D.w, .1, 1.9, '#e9e4d6', 0, 2.95, 1); const v = new THREE.Mesh(new THREE.PlaneGeometry(D.w, 2.8), new THREE.MeshPhongMaterial({ color: '#bcd6dc', transparent: true, opacity: .28, specular: '#fff', shininess: 90, depthWrite: false })); v.position.set(0, 1.45, 1.9); G.add(v); }
  if (D.morera && (vale(-2.5, 4.2) || vale(2.5, 4.2))) { const x = vale(-2.5, 4.2) ? -2.5 : 2.5; P.barra([x, -.3, 4.2], [x + .15, 2.2, 4.1], .24, '#6a523c', 9); for (let i = 0; i < 7; i++) { const a = i * .9; P.barra([x + .15, 2.1, 4.1], [x + Math.cos(a) * 1.9, 3.5, 4.1 + Math.sin(a) * 1.9], .09, '#6a523c', 5).geo(new THREE.IcosahedronGeometry(1.35, 1), ['#4f7d33', '#5d8f3c', '#456f2c'][i % 3], x + Math.cos(a) * 1.9, 3.8 + (i % 2) * .35, 4.1 + Math.sin(a) * 1.9); } P.geo(new THREE.IcosahedronGeometry(1.7, 1), '#558537', x, 4.5, 4.1); }
  let n = 0; for (let fila = 0; fila < 3 && n < D.mesas; fila++) for (let i = 0; i < Math.floor(D.w / 2) && n < D.mesas; i++) { // mesas puestas, con sus sillas
    const x = -w + 1 + i * 2.05, z = (D.cristal ? 3.1 : 1.55) + fila * 1.95; if (Math.abs(x) < .8 && fila === 0 || ![-.7, .7].every(k => vale(x + k, z)) || !vale(x, z + .5)) continue; n++;
    P.cil(.035, .72, '#8d9196', x, .36, z, 6).cil(.24, .03, '#8d9196', x, .02, z, 10).caja(.74, .03, .74, D.mantel, x, .735, z).cil(.1, .012, '#f8f8f4', x - .18, .757, z, 10).cil(.1, .012, '#f8f8f4', x + .18, .757, z, 10).cil(.025, .12, '#cfe3e8', x, .81, z + .15, 6);
    for (const k of [-1, 1]) P.caja(.4, .04, .4, '#b58a58', x + k * .62, .45, z).caja(.04, .45, .4, '#b58a58', x + k * .82, .68, z).caja(.36, .44, .36, '#6f5434', x + k * .62, .22, z);
  }
  for (const k of [-1, 1]) if (vale(k * (w - .3), .8)) P.caja(.5, .5, .5, '#4a4038', k * (w - .3), .25, .75).geo(new THREE.IcosahedronGeometry(.38, 1), '#4f7d3a', k * (w - .3), .82, .75);
  if (vale(1.3, 1.1)) { const z = rotulo('MENÚ\nDEL DÍA', { w: .55, h: .8, fondo: '#1f2422', color: '#f4f0e0' }); z.position.set(1.35, .62, 1.05); z.rotation.x = -.16; G.add(z); P.caja(.6, .9, .03, '#8a6238', 1.35, .6, 1, 0, -.16); }
  const m = P.malla(false); m.frustumCulled = true; G.add(m); return G;
}
