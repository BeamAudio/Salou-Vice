// Barcos amarrados de los puertos de Cambrils y Salou: sitio, rumbo, eslora y manga medidos en la foto aerea
import * as THREE from 'three';
import B from './barcos.json';
const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// casco por secciones: t a lo largo (-.5 popa, .5 proa), w media manga, y cubierta
const SEC = [[-.5, .44, .15], [-.2, .5, .155], [.1, .48, .165], [.32, .32, .185], [.5, .015, .21]];
class Malla {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  q(a, b, c, d, col) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, k = this.p.length / 3; for (const e of [a, b, c, d]) { this.p.push(...e); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...col); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  caja(z0, z1, w0, w1, y0, y1, k, col, techo) { // k: cuanto se estrecha arriba y se inclina el parabrisas
    const h = w1, a = [[-w0, y0, z0], [w0, y0, z0], [h, y0, z1], [-h, y0, z1]], b = [[-w0 * k, y1, z0 + (z1 - z0) * .04], [w0 * k, y1, z0 + (z1 - z0) * .04], [h * k, y1, z1 - (z1 - z0) * .28], [-h * k, y1, z1 - (z1 - z0) * .28]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.q(a[j], a[i], b[i], b[j], col); } this.q(b[3], b[2], b[1], b[0], techo || col);
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
function modelo(t) { // unidades: eslora 1, manga 1; y en fracciones de eslora
  const G = new Malla(), bl = C(t === 3 ? '#e9e6dc' : '#f3f4f3'), raya = C(t === 3 ? '#2d6b52' : t === 1 ? '#23406e' : '#39434d'), cub = C(t === 1 || t === 3 ? '#b9a283' : '#dcd8cc'), cr = C('#1c2a36'), al = C('#cfd4d8');
  for (let i = 0; i < 4; i++) { const a = SEC[i], b = SEC[i + 1]; for (const s of [-1, 1]) {
    const P = (S, k, y) => [s * S[1] * k, y, S[0] - (y < .02 ? .03 : 0)], f = (p, q, r, u, c) => s > 0 ? G.q(p, q, r, u, c) : G.q(u, r, q, p, c);
    f(P(b, .72, -.05), P(a, .72, -.05), P(a, .92, .05), P(b, .92, .05), raya); f(P(b, .92, .05), P(a, .92, .05), P(a, 1, a[2]), P(b, 1, b[2]), bl);
  } G.q([-a[1], a[2] - .012, a[0]], [-b[1], b[2] - .012, b[0]], [b[1], b[2] - .012, b[0]], [a[1], a[2] - .012, a[0]], cub); }
  G.q([.44, .15, -.5], [-.44, .15, -.5], [-.32, -.05, -.5], [.32, -.05, -.5], bl);
  if (t === 0) { G.caja(-.12, .16, .34, .26, .14, .24, .9, cr, bl); G.caja(-.42, -.3, .36, .36, .13, .19, 1, C('#d9cfb8')); G.caja(-.56, -.49, .12, .12, .02, .2, .9, C('#23272b')); } // lancha abierta
  if (t === 1) { // velero: cabina baja, palo, botavara con la vela recogida y obenques
    G.caja(-.12, .24, .3, .16, .14, .215, .85, bl); G.caja(-.06, .16, .31, .2, .165, .19, .97, cr); G.caja(-.44, -.16, .26, .26, .1, .165, 1, C('#8d6f4c'));
    G.caja(.055, .07, .02, .02, .15, 1.75, 1, al, al); G.caja(-.36, .06, .035, .035, .29, .33, 1, C('#e8e6da')); G.caja(.054, .06, .3, .3, .98, .985, 1, al);
    for (const s of [-1, 1]) G.q([s * .47, .16, .05], [s * .47, .16, .044], [0, 1.7, .06], [0, 1.7, .066], al); G.q([.01, .2, .49], [-.01, .2, .49], [0, 1.7, .07], [0, 1.7, .066], al); G.q([-.01, .2, .49], [.01, .2, .49], [0, 1.7, .066], [0, 1.7, .07], al);
  }
  if (t === 2) { // crucero a motor con puente alto y toldilla
    G.caja(-.26, .24, .42, .26, .14, .235, .92, bl); G.caja(-.24, .2, .43, .29, .175, .215, .96, cr); G.caja(-.3, .06, .37, .33, .235, .27, .97, bl); G.caja(-.12, .07, .3, .27, .27, .305, .92, cr); G.caja(-.34, -.02, .36, .33, .355, .366, 1, bl);
    for (const s of [-1, 1]) for (const z of [-.3, -.05]) G.caja(z, z + .012, .02, .02, .26, .356, 1, al); G.caja(-.2, -.16, .03, .03, .366, .43, 1, al); G.caja(-.58, -.5, .38, .38, .03, .045, 1, C('#a98457'));
  }
  if (t === 3) { // barca de pesca: puente a proa, arco y tambor de red a popa
    G.caja(.02, .24, .3, .24, .15, .32, .94, bl); G.caja(.04, .235, .31, .25, .235, .285, .97, cr); G.caja(-.42, -.38, .34, .34, .15, .34, .9, C('#c9762c')); G.caja(-.34, -.2, .2, .2, .14, .2, .9, C('#2f7a55')); G.caja(.12, .135, .02, .02, .32, .62, 1, al); G.caja(-.06, .13, .012, .012, .5, .51, 1, al);
  }
  return G.geo();
}
const H = i => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); };
export const libres = B.filter((b, i) => b[3] > 55 && b[3] < 85 && b[5] < 3 && i % 14 === 3); // estos los puede coger cualquiera
export function barcos(scene) {
  const fijos = B.filter(b => !libres.includes(b)), out = [], mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const cam of [true, false]) for (let t = 0; t < 4; t++) {
    const L = fijos.map((b, i) => [b, i]).filter(([b, i]) => b[0] < -30000 === cam && tipo(b, i) === t); if (!L.length) continue;
    const m = new THREE.InstancedMesh(modelo(t), mat, L.length), o = new THREE.Object3D(), c = new THREE.Color();
    L.forEach(([b, i], k) => { const l = b[3] / 10, w = Math.min(b[4] / 10, l * .42); o.position.set(b[0] / 10, 0, b[1] / 10); o.rotation.y = b[2] / 100 + (H(i) - .5) * .05; o.scale.set(w, l * (l < 7 ? .95 : .72), l); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.set(b[5] === 1 ? '#cfdaf0' : b[5] === 2 ? '#f5e3da' : H(i + 7) < .12 ? '#b9c6d6' : H(i + 7) < .2 ? '#e6dcc4' : '#ffffff')); });
    m.computeBoundingSphere(); m.matrixAutoUpdate = false; scene.add(m); out.push({ m, x: cam ? -6550 : -740, z: cam ? 1360 : 310 });
  }
  return (x, z, t) => { for (const b of out) if (b.m.visible = Math.hypot(x - b.x, z - b.z) < 1300) { b.m.matrix.elements[13] = b.m.matrixWorld.elements[13] = Math.sin(t * .9) * .035; } };
}
function tipo(b, i) { const l = b[3] / 10; return b[5] === 3 ? 3 : l < 6.6 ? 0 : l > 6.8 && l < 14 && H(i) < .36 && b[4] < l * 3.6 ? 1 : 2; }
