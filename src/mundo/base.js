// Utilidades y constantes comunes del dibujo de la ciudad
import * as THREE from 'three';
import { seto } from '../calle.js';
// Construccion del mundo por chunks: terreno, calles, aceras, edificios y mobiliario

export const _tc = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export class GB {
  constructor(attrs) { this.attrs = attrs; this.p = []; this.n = []; this.x = attrs.map(() => []); this.i = []; this.c = 0; }
  v(x, y, z, nx, ny, nz, ...e) { this.p.push(x, y, z); this.n.push(nx, ny, nz); for (let a = 0; a < this.x.length; a++) { const d = e[a]; for (let k = 0; k < d.length; k++) this.x[a].push(d[k]); } return this.c++; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  tri(a, b, c) { this.i.push(a, b, c); }
  mesh(mat, opt = {}) {
    if (!this.c) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    this.attrs.forEach(([name, sz], a) => g.setAttribute(name, new THREE.Float32BufferAttribute(this.x[a], sz)));
    g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.receiveShadow = opt.r !== false; m.castShadow = !!opt.c; return m;
  }
}
// superficie horizontal (cualquier orden de vertices): pts=[[x,y,z],...]
export function flat(gb, pts, extra) {
  const ids = pts.map(p => gb.v(p[0], p[1], p[2], 0, 1, 0, ...extra(p)));
  for (let k = 1; k < pts.length - 1; k++) {
    const a = pts[0], b = pts[k], c = pts[k + 1];
    if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) >= 0) gb.tri(ids[0], ids[k], ids[k + 1]); else gb.tri(ids[0], ids[k + 1], ids[k]);
  }
}
export const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const CURB = col('#d9d6cd'), ROJO = col('#a3493c'), TAPA = col('#4a4a48');
export const REVOCO = ['#f5f1e6', '#efe4cb', '#e8d4ae', '#faf8f2', '#dfcdaa', '#e3c3a0'].map(col), PIED = col('#cdb994'), LADRI = col('#b06a4a');
export const LUZ = { disco: [[.48, 4.25]], tripode: [[.42, 4.7]], lamp: [[1.15, 5.4]], lampalta: [[1.8, 8.9], [-1.8, 8.9]], plato: [[0, 4.4]], fernan: [[0, 3.4]], globo: [[0, 3.58]] };
export const SOMBRA = new Set(['cuadroluz', 'parquim', 'aparcabici', 'cubo', 'roca0', 'roca1', 'roca2', 'laja0', 'laja1', 'canto0', 'canto1', 'canto2', 'disco', 'tripode', 'marco', 'parada', 'macetero', 'expo', 'perchero', 'flotas', 'papnegra', 'lamp', 'lampalta', 'plato', 'fernan', 'globo', 'bench', 'busstop', 'valla', 'senpaso', 'fountain', 'art', 'umbrella', 'tobogan', 'columpio', 'sombra', 'recy', 'cont', 'wc', 'tank', 'chim', 'solar']);
export const RANGO = { sumidero: 55, arqueta: 45, parquim: 90, aparcabici: 90, cubo: 90, cuadroluz: 110, roca0: 700, roca1: 700, roca2: 700, laja0: 900, laja1: 900, canto0: 260, canto1: 260, canto2: 260, guija0: 55, guija1: 55, disco: 240, tripode: 240, marco: 150, parada: 150, macetero: 130, lamp: 300, lampalta: 420, plato: 220, fernan: 200, globo: 200, pylon: 900, pole: 500, antenon: 900, busstop: 240, fountain: 240, art: 220, umbrella: 240, chim: 220, ac: 180, solar: 220, tank: 220, antenna: 160, signal: 210, recy: 170, seto: 110, wc: 200, valla: 100, senpaso: 160, alcorque: 65, bin: 75, papnegra: 75, bollard: 65, flor: 60, pizarra: 65, reclamo: 65, vitrina: 65, cono: 65, barril: 75, maceta: 75, fruta: 75, expo: 75, postales: 75, perchero: 75, flotas: 75, sillon: 70, hydrant: 65, post_box: 75, buzon: 75, charge: 80, noapar: 80, biciaparc: 75, armario: 80, bench: 95, bancop: 95, mesa: 95, jardinera: 95, moto: 95, bici: 95, bike: 95, sombra: 115, vend: 90, info: 90, barbero: 65 };

export const dentroP = (x, z, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
export const AMAR = col('#d6a62a'), BORDA = col('#b9b2a2'), TIERRA = [.62, .52, .42];
export const ASF = `{ vec2 m=vMapUv*6.; float ll=abs(abs(m.y)-1.05), ro=1.-smoothstep(.12,.75,ll); vec2 q=vec2(m.x/5.3,m.y/1.9), iq=floor(q), fq=fract(q); float hp=fract(sin(dot(iq,vec2(41.7,289.1)))*4375.8); diffuseColor.rgb=mix(texture2D(map,vMapUv,9.).rgb,diffuseColor.rgb,.52);
  diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.5)*vec3(1.70,1.71,1.72)+.018; diffuseColor.rgb*=1.+.09*ro;
  if(hp>.9){ vec2 b=abs(fq-.5); float d=max(b.x-.36,b.y-.34); diffuseColor.rgb*=mix(.74+.2*fract(hp*31.),1.,smoothstep(0.,.012,d)); diffuseColor.rgb*=1.-.35*(1.-smoothstep(.006,.02,abs(d))); }
  float gr=abs(texture2D(oN,vW.xz/13.).r-texture2D(oN,vW.zx/11.+.37).r); diffuseColor.rgb*=1.-.28*(1.-smoothstep(.0,.012,gr))*step(.72,texture2D(oN,vW.xz/53.).r); }`;
export function inPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > z) !== (p[j].y > z) && x < (p[j].x - p[i].x) * (z - p[i].y) / (p[j].y - p[i].y) + p[i].x) c = !c;
  return c;
}
