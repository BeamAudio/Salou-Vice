// Frentes de restaurante: marquesina, toldo, puerta acristalada, pizarra, maceteros y terraza con mesas puestas.
// La Morera: comedor acristalado y terraza con sombrillas (Guia Michelin). Theatre Town: local tematico de
// musica. Pizza Sapri: pizzeria con terraza. De sus fachadas no hay foto libre, asi que el dibujo es una interpretacion.
import * as THREE from 'three';
import { Piezas, rotulo } from './piezas.js';

const TIPO = { italiana: ['#22412f', '#e9dfc4'], mediterranea: ['#1d3c55', '#ece4d0'], bar: ['#2f2b28', '#e3cfa0'], cafe: ['#4a3425', '#efe3c8'], asiatica: ['#4a1f22', '#e6c98e'], marisco: ['#1b4450', '#eef0e8'], rapida: ['#8a2f1c', '#f6e3b4'] }, VARIOS = [['#3b2a24', '#e8d6a8'], ['#22342f', '#e4d5a6'], ['#1f3346', '#ece7da'], ['#3f3a32', '#ead9b0']];
const ESPECIAL = {
  'Pizza Sapri': { w: 9, fondo: '#a9281e', letra: '#fff6e2', toldo: ['#1f7a3e', '#f4f0e4', '#c8202a'], mesas: 6, lema: 'PIZZA SAPRI', mantel: '#c8202a' },
  'Theatre Town': { w: 9, fondo: '#1a0c12', letra: '#ffd36a', bombillas: 1, mesas: 5, lema: 'THEATRE TOWN', mantel: '#20161c', carteles: 1 },
  'La Morera de Pablo & Ester': { w: 10, fondo: '#1f3327', letra: '#e6d3a3', sombrillas: '#efe8da', cristal: 1, mesas: 6, lema: 'LA MORERA', mantel: '#f4f0e6' },
};
let _bombGeo, _bombMat, _vidrioMat;
export function frente(r, q, W, M, mapa) {
  const e = ESPECIAL[r.n]; let D; const s = [...r.n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), par = TIPO[r.tipo] && s % 3 ? TIPO[r.tipo] : VARIOS[s % 4];
  D = e || { w: 5, fondo: par[0], letra: par[1], toldo: s % 2 ? [par[0]] : null, sombrillas: s % 2 ? null : '#efe8da', mesas: 2 + s % 2, lema: r.n.replace(/^(restaurante?|bar) /i, '').slice(0, 24).toUpperCase(), mantel: '#f6f3ea' };
  const G = new THREE.Group(), P = new Piezas(), o = { x: q.pared.x, z: q.pared.z }, fx = -Math.sin(q.h), fz = -Math.cos(q.h); G.position.set(o.x, W.groundY(o.x + fx * 1.2, o.z + fz * 1.2), o.z); G.rotation.y = Math.atan2(fx, fz); G.userData.y = G.position.y; G.name = r.n;
  const at = (x, z) => { const X = o.x + fz * x + fx * z, Z = o.z - fx * x + fz * z; return [X, Z]; };
  // el frente no es mas ancho que la pared que tiene detras, ni se mete en otro edificio
  if (!D.cristal) { const pared = x => M.inBuilding(...at(x, -.6)) >= 0 && M.inBuilding(...at(x, .7)) < 0; let m = D.w / 2; while (m > 1.5 && !(pared(m - .15) && pared(.15 - m))) m -= .25; if (m < D.w / 2) D = { ...D, w: m * 2 }; }
  const w = D.w / 2;
  // si el edificio tiene un saliente delante de la pared, el frente entero se adelanta hasta librarlo
  { let sale = 0; for (let z = .1; z < 3.5; z += .2) for (let x = .2 - w; x <= w - .2; x += .5) if (M.inBuilding(...at(x, z)) >= 0) sale = z + .2; if (sale) { const [X, Z] = at(0, sale); o.x = X; o.z = Z; G.position.x = X; G.position.z = Z; } }
  // sitio libre en la acera: ni calzada ni otro edificio
  const vale = (x, z) => { const [X, Z] = at(x, z); return M.inBuilding(X, Z) < 0 && !M.insideRoad(X, Z, null, .25) && Math.abs(W.groundY(X, Z) - G.userData.y) < .35; };
  P.caja(D.w, 3.2, .12, D.cristal ? '#39423c' : '#2b2724', 0, 1.6, .07).caja(D.w + .2, .95, .2, D.fondo, 0, 3.55, .12).caja(D.w + .3, .1, .3, D.letra, 0, 4.06, .14); // bastidor y marquesina
  const nv = Math.round(D.w / 1.35); for (let i = 0; i < nv; i++) { const x = -w + (i + .5) * D.w / nv, puerta = i === (nv >> 1); P.caja(D.w / nv - .14, puerta ? 2.7 : 2.3, .05, puerta ? '#5d7480' : '#8fa9b4', x, puerta ? 1.38 : 1.75, .15).caja(D.w / nv - .5, .9, .02, '#e9c27a', x, 1.9, .185); if (!puerta) P.caja(D.w / nv - .1, .5, .16, D.fondo, x, .28, .14); else P.caja(.05, .5, .1, '#d8c27a', x + .4, 1.25, .22); }
  const c = rotulo(D.lema, { w: D.w - .6, h: .72, fondo: D.fondo, color: D.letra, luz: false }); c.position.set(0, 3.55, .24); G.add(c);
  if (D.toldo) { const n = Math.round(D.w / .45); for (let i = 0; i < n; i++) { const x = -w + (i + .5) * D.w / n, col = D.toldo[i % D.toldo.length]; P.caja(D.w / n, .04, 2.1, col, x, 2.78, 1.15, 0, .2).caja(D.w / n, .24, .03, col, x, 2.45, 2.18); } for (const k of [-1, 1]) P.barra([k * w, 3, .15], [k * w, 2.57, 2.15], .025, '#c9ccd0'); }
  if (D.bombillas) { P.caja(D.w + .4, .5, 1.5, '#a5161f', 0, 3.2, .85).caja(D.w + .5, .08, 1.6, '#e8c04a', 0, 3.47, .87).caja(D.w + .5, .08, 1.6, '#e8c04a', 0, 2.93, .87); const b = []; for (let i = 0; i < 20; i++) for (const y of [3.34, 3.06]) b.push([-w + i * D.w / 19, y, 1.66]); const I = new THREE.InstancedMesh(_bombGeo ||= new THREE.SphereGeometry(.055, 4, 3), _bombMat ||= new THREE.MeshBasicMaterial({ color: '#ffe39a', toneMapped: false }), b.length), m = new THREE.Matrix4(); b.forEach((v, i) => I.setMatrixAt(i, m.makeTranslation(...v))); I.userData.shared = true; G.add(I); const t = rotulo('THEATRE TOWN', { w: 6.4, h: .9, fondo: '#a5161f', color: '#ffe39a', fuente: '900', luz: true, shared: true }); t.position.set(0, 4.75, .5); G.add(t); P.caja(6.7, 1.15, .2, '#e8c04a', 0, 4.75, .36); }
  if (D.carteles) ['ROCK', 'SOUL', 'JAZZ', 'POP'].forEach((t, i) => { const a = rotulo(t, { w: .8, h: 1.15, fondo: ['#1c4d6b', '#7a3a12', '#3a1e63', '#1f5a3a'][i], color: '#ffe9b8', borde: '#e8c04a', shared: true }); a.position.set([-3.7, -2.5, 2.5, 3.7][i], 1.75, .22); G.add(a); });
  if (D.cristal) { for (let i = 0; i < 9; i++) P.caja(.09, 2.9, .09, '#e9e4d6', -w + i * D.w / 8, 1.45, 1.9); P.caja(D.w, .1, 1.9, '#e9e4d6', 0, 2.95, 1); const v = new THREE.Mesh(new THREE.PlaneGeometry(D.w, 2.8), _vidrioMat ||= new THREE.MeshLambertMaterial({ color: '#bcd6dc', transparent: true, opacity: .28, depthWrite: false })); v.position.set(0, 1.45, 1.9); v.userData.shared = true; G.add(v); }
  // faroles a los lados de la puerta y, sobre la marquesina, un filete dorado
  for (const k of [-1, 1]) P.caja(.06, .06, .22, '#1c1b19', k * (w - .22), 2.5, .2).caja(.2, .3, .2, '#ffd98a', k * (w - .22), 2.3, .3).caja(.26, .05, .26, '#1c1b19', k * (w - .22), 2.48, .3).caja(.22, .04, .22, '#1c1b19', k * (w - .22), 2.13, .3);
  P.caja(D.w + .24, .035, .04, '#c9a45a', 0, 3.1, .25).caja(D.w + .24, .035, .04, '#c9a45a', 0, 4.0, .25);
  let n = 0; for (let fila = 0; fila < 3 && n < D.mesas; fila++) for (let i = 0; i < Math.floor(D.w / 2) && n < D.mesas; i++) { // mesas puestas, con sus sillas
    const x = -w + 1 + i * 2.05, z = (D.cristal ? 3.1 : 1.55) + fila * 1.95; if (Math.abs(x) < .8 && fila === 0 || ![-.7, .7].every(k => vale(x + k, z)) || !vale(x, z + .5)) continue; n++;
    P.cil(.035, .72, '#8d9196', x, .36, z, 5).cil(.24, .03, '#8d9196', x, .02, z, 6).caja(.74, .03, .74, D.mantel, x, .735, z).cil(.1, .012, '#f8f8f4', x - .18, .757, z, 6).cil(.1, .012, '#f8f8f4', x + .18, .757, z, 6).cil(.025, .12, '#cfe3e8', x, .81, z + .15, 5);
    P.caja(1.75, .04, 1.35, '#8a6844', x, .015, z); for (const t of [-.5, 0, .5]) P.caja(1.75, .005, .015, '#6c5034', x, .038, z + t * .9); // tarima
    P.cil(.02, .16, '#2f4a2a', x + .05, .83, z - .18, 5).cil(.016, .02, '#ffd98a', x - .06, .77, z - .16, 4).caja(.14, .006, .2, '#7d1f2b', x - .18, .752, z + .18).caja(.14, .006, .2, '#7d1f2b', x + .18, .752, z + .18); // botella, vela y servilletas
    if (D.sombrillas && n % 2 === 1) P.cil(.025, 2.4, '#b9bcc0', x, 1.2, z - .02, 5).geo(new THREE.ConeGeometry(1.25, .42, 6), D.sombrillas, x, 2.5, z);
    for (const k of [-1, 1]) P.caja(.4, .04, .4, '#b58a58', x + k * .62, .45, z).caja(.04, .45, .4, '#b58a58', x + k * .82, .68, z).caja(.36, .44, .36, '#6f5434', x + k * .62, .22, z);
  }
  // jardineras de madera con seto recortado y flores a cada lado de la puerta
  for (const k of [-1, 1]) if (vale(k * (w - .55), .75)) { P.caja(1.0, .42, .4, '#5a4230', k * (w - .55), .21, .72).caja(1.04, .05, .44, '#c9a45a', k * (w - .55), .43, .72).caja(.92, .36, .32, '#35602f', k * (w - .55), .63, .72); for (let i = 0; i < 4; i++) P.caja(.07, .07, .07, i % 2 ? '#f4f1ea' : '#c9485b', k * (w - .55) - .32 + i * .21, .83, .74); }
  if (vale(1.3, 1.1)) { const z = rotulo('MENÚ\nDEL DÍA', { w: .55, h: .8, fondo: '#1f2422', color: '#f4f0e0', shared: true }); z.position.set(1.35, .62, 1.05); z.rotation.x = -.16; G.add(z); P.caja(.6, .9, .03, '#8a6238', 1.35, .6, 1, 0, -.16); }
  const m = P.malla(false); m.frustumCulled = true; G.add(m); return G;
}
