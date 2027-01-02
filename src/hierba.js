// Hierba real alrededor del jugador: matas instanciadas compactadas en una rejilla que se recicla al andar
import * as THREE from 'three';
import { hash } from './map.js';
const dentro = (x, z, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
// azar de dos entradas sin rayas (hash de una combinacion lineal dejaba las matas en filas) y ruido suave
const azar2 = (i, j, k) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const suave2 = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), A = azar2(i, j, 7), B = azar2(i + 1, j, 7), C = azar2(i, j + 1, 7), D = azar2(i + 1, j + 1, 7); return A + (B - A) * a + (C - A) * b + (A - B - C + D) * a * b; };
export class Hierba {
  constructor(scene, M, W, N = 64, paso = .48) {
    this.M = M; this.W = W; this.N = N; this.s = paso; this.q = []; this.ci = null;
    // dos versiones en la misma malla: hoja de un triangulo (movil) y hoja curvada (graficos altos)
    const p = [], c = [], n = []; for (const v of [0, 1]) { const M_ = v ? 11 : 8; for (let i = 0; i < M_; i++) { const a = i * 2.39996 + v, r = .02 + .17 * Math.sqrt((i + .5) / M_), w = .008 + (i % 3) * .0022, h = .55 + hash(i * 3.3) * .45, l = .1 + hash(i * 7.1) * .3, X = Math.cos(a), Z = Math.sin(a), cx = X * r, cz = Z * r;
      const q = [[cx - Z * w, 0, cz + X * w], [cx + Z * w, 0, cz - X * w], [cx + X * l * .35 + Z * w * .75, h * .66, cz + Z * l * .35 - X * w * .75], [cx + X * l * .35 - Z * w * .75, h * .66, cz + Z * l * .35 + X * w * .75], [cx + X * l, h * .96, cz + Z * l]];
      for (const k of v ? [0, 1, 2, 0, 2, 3, 3, 2, 4] : [0, 1, 4]) { const y = q[k][1]; p.push(...q[k]); const t = .38 + .95 * y; c.push(t * (1 + .10 * y), t, t * (1 - .12 * y)); n.push(X * .18, 1, Z * .18); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), U = this.U = { uP: { value: new THREE.Vector3() }, uT: { value: 0 }, uR: { value: N * paso / 2 } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'uniform vec3 uP; uniform float uT, uR;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 iP=instanceMatrix[3].xyz; float fd=1.0-smoothstep(uR*0.62,uR*0.97,distance(iP.xz,uP.xz)); transformed*=fd; float vi=sin(uT*1.9+iP.x*0.7+iP.z*0.5)*0.5+sin(uT*3.1+iP.x*2.1)*0.22; transformed.x+=vi*position.y*position.y*0.16; transformed.z+=vi*position.y*position.y*0.09;`)
        .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n transformedNormal=normalize((viewMatrix*vec4(normal.x,1.0,normal.z,0.0)).xyz);');
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    };
    m.customProgramCacheKey = () => 'hierba-cerca';
    const max = N * N;
    this.I = new THREE.InstancedMesh(g, m, max); this.I.frustumCulled = false; this.I.receiveShadow = false;
    this.I.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.I.count = 0;
    this.slot = new Int32Array(max).fill(-1);
    this.cellOf = new Int32Array(max).fill(-1);
    this.nOn = 0; this.mapa = new Uint8Array(max * 4); this.cambio = false; // color y altura por casilla
    this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); this.k = new THREE.Vector3();
    scene.add(this.I);
  }
  duro(x, z) { const M = this.M, ci = Math.floor((x - M.X0) / 256), cj = Math.floor((z - M.Z0) / 256); let L = this.Lk === ci * 1000 + cj ? this.L : null; if (!L) { L = this.L = []; this.Lk = ci * 1000 + cj; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const A of M.cA.get(this.ck(x + a * 256, z + b * 256)) || []) if (A.k !== 4 && A.k !== 5 && A.k !== 6 && A.k !== 8 && A.a < 60000) { const X = A.r[0].map(p => p[0]), Z = A.r[0].map(p => p[1]); L.push([Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z), A.r]); } } return L.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3] && dentro(x, z, b[4][0]) && !b[4].slice(1).some(h => dentro(x, z, h))); }
  ck(x, z) { return this.W.ck(x, z); }
  quita(k) {
    const s = this.slot[k];
    if (s < 0) return;
    const last = --this.nOn;
    if (s !== last) {
      const ma = this.I.instanceMatrix.array, ca = this.I.instanceColor.array;
      ma.copyWithin(s * 16, last * 16, last * 16 + 16);
      ca.copyWithin(s * 3, last * 3, last * 3 + 3);
      const kl = this.cellOf[last];
      this.slot[kl] = s;
      this.cellOf[s] = kl;
    }
    this.slot[k] = -1;
    this.cellOf[last] = -1;
  }
  celda(i, j) {
    const N = this.N, M = this.M, k = ((i % N) + N) % N + (((j % N) + N) % N) * N, r = azar2(i, j, 1), r2 = azar2(i, j, 2), r3 = azar2(i, j, 3), x = (i - .45 + r * 1.9) * this.s, z = (j - .45 + r2 * 1.9) * this.s, c = M.C(x + (suave2(x / 2.6, z / 2.6) - .5) * 5 + (r3 - .5) * 2, z + (suave2(z / 2.6, x / 2.6) - .5) * 5 + (r - .5) * 2), I = this.I;
    let pr = 0, h = 0, G = null;
    if (c === 2 || c === 10) { pr = .95; h = .07 + r3 * .07; G = [.27 + r * .07, .44 + r2 * .07, .10]; } else if (c === 3) { pr = .6; h = .07 + r3 * .16; G = r < .5 ? [.42, .46, .2] : [.47, .47, .22]; } else if (c === 12) { pr = .8; h = .09 + r3 * .24; G = r < .4 ? [.36, .44, .18] : [.49, .48, .23]; }
    else if (c === 15) { pr = .5; h = .05 + r3 * .12; G = r < .6 ? [.33, .46, .15] : [.46, .47, .22]; } else if (c === 0 || c === 13) { pr = .85; h = .05 + r3 * .17; G = r < .35 ? [.38, .46, .18] : [.52, .49, .24]; } else if (c === 4 || c === 5) { pr = .25; h = .08 + r3 * .18; G = [.4, .46, .2]; }
    h = .035 + h * .32;
    const v = suave2(x / 4.3, z / 4.3);
    let ok = r3 < pr * (c === 2 || c === 10 ? 1 : .35 + v * 1.3);
    if (ok && M.sinVia?.(x, z)) ok = false;
    if (ok) { const e = M.nearRoad(x, z, 12); if (e && e.d < e.e.hw + (M.urban(x, z) ? this.W.sidewalkW(e.e.cls) + (this.W.sidewalkW(e.e.cls) ? .45 : .15) : .15)) ok = false; if (ok && (M.inBuilding(x, z) >= 0 || M.H(x, z) < .5 || this.duro(x, z))) ok = false; if (ok) for (const p of M.cZ.get(this.ck(x, z)) || []) if (Math.hypot(p.x - x, p.z - z) < Math.max(p.w, p.h) / 2 + 1.6) { ok = false; break; } }
    { const q = k * 4, A = this.mapa; this.cambio = true; if (!ok) A[q + 3] = 0; else { A[q] = Math.sqrt(G[0]) * 255; A[q + 1] = Math.sqrt(G[1]) * 255; A[q + 2] = Math.sqrt(G[2]) * 255; A[q + 3] = Math.min(255, 120 + h * 950); } }
    if (!ok) { this.quita(k); return; }
    let s = this.slot[k];
    if (s < 0) { s = this.nOn++; this.slot[k] = s; this.cellOf[s] = k; }
    const w = .7 + r * .3; this.e.set((r - .5) * .3, r2 * 6.28, 0); this.m.makeRotationFromEuler(this.e); this.k.set(w * (this.ew || 1), h * (this.eh || 1), w * (this.ew || 1)); this.m.scale(this.k); this.m.setPosition(x, M.H(x, z) + .02, z);
    I.setMatrixAt(s, this.m); const a = I.instanceColor.array; a[s * 3] = G[0]; a[s * 3 + 1] = G[1]; a[s * 3 + 2] = G[2];
  }
  update(x, y, z, t, on, fino) {
    this.I.geometry.setDrawRange(fino ? 24 : 0, fino ? 99 : 24);
    const maxAlt = this.maxAlt || 28;
    this.I.visible = on && y - this.M.H(x, z) < maxAlt && this.nOn >= 0; if (!this.I.visible) return;
    const N = this.N, h = N >> 1, ci = Math.floor(x / this.s), cj = Math.floor(z / this.s); this.U.uP.value.set(x, y, z); this.U.uT.value = t % 1000;
    if (this.ci === null || Math.abs(ci - this.ci) >= N || Math.abs(cj - this.cj) >= N) { this.q.length = 0; for (let i = ci - h; i < ci + h; i++) for (let j = cj - h; j < cj + h; j++) this.q.push(i, j); this.ci = ci; this.cj = cj; }
    else { while (this.ci !== ci) { const d = Math.sign(ci - this.ci); this.ci += d; const i = d > 0 ? this.ci + h - 1 : this.ci - h; for (let j = this.cj - h; j < this.cj + h; j++) this.q.push(i, j); } while (this.cj !== cj) { const d = Math.sign(cj - this.cj); this.cj += d; const j = d > 0 ? this.cj + h - 1 : this.cj - h; for (let i = this.ci - h; i < this.ci + h; i++) this.q.push(i, j); } }
    if (!this.q.length) { this.I.count = this.nOn; return; }
    if (this.q.length > N * N * 4) this.q.splice(0, this.q.length - N * N * 4);
    let n = this.presupuesto || 600, dirty = false;
    while (n-- && this.q.length) { const j = this.q.pop(), i = this.q.pop(); if (Math.abs(i - ci) <= h && Math.abs(j - cj) <= h) { this.celda(i, j); dirty = true; } }
    if (dirty) { this.I.instanceMatrix.needsUpdate = true; this.I.instanceColor.needsUpdate = true; }
    this.I.count = this.nOn;
  }
}

// ---- hierba lejana: matas impostoras de alta densidad (3 planos cruzados en estrella, textura 256px con espigas y oclusion)
let _texImpostor = null;
function textura() {
  if (_texImpostor) return _texImpostor;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  // base tupida oscura para fundirse suavemente con el terreno sin bordes flotantes
  const baseG = g.createLinearGradient(0, S, 0, S * .66);
  baseG.addColorStop(0, 'rgba(64,68,52,0.88)'); baseG.addColorStop(1, 'rgba(92,98,74,0)');
  g.fillStyle = baseG; g.fillRect(18, S * .68, S - 36, S * .32);
  for (let i = 0; i < 190; i++) {
    const x = 14 + hash(i * 1.73) * (S - 28), alto = 62 + hash(i * 3.17) * 182, caida = (hash(i * 5.31) - .5) * 76, ancho = 2.6 + hash(i * 7.93) * 4.2, v = 132 + hash(i * 9.13) * 106 | 0;
    const seca = hash(i * 13.7) > .82;
    const gr = g.createLinearGradient(0, S, 0, S - alto);
    gr.addColorStop(0, `rgb(${v * .42 | 0},${v * .44 | 0},${v * .38 | 0})`);
    gr.addColorStop(.55, seca ? `rgb(${Math.min(255, v * 1.15 | 0)},${v * .98 | 0},${v * .68 | 0})` : `rgb(${v * .96 | 0},${Math.min(255, v * 1.06 | 0)},${v * .88 | 0})`);
    gr.addColorStop(1, seca ? `rgb(${Math.min(255, v * 1.32 | 0)},${Math.min(255, v * 1.18 | 0)},${v * .82 | 0})` : `rgb(${Math.min(255, v * 1.24 | 0)},${Math.min(255, v * 1.22 | 0)},${v})`);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - ancho, S);
    g.quadraticCurveTo(x - ancho * .35 + caida * .32, S - alto * .62, x + caida, S - alto);
    g.quadraticCurveTo(x + ancho * .45 + caida * .32, S - alto * .58, x + ancho, S);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = (typeof window !== 'undefined' && window.SV_Q === 0) ? 1 : 4;
  return (_texImpostor = t);
}

function geoImpostor(angulos) {
  const g = new THREE.BufferGeometry(), p = [], uv = [], idx = [];
  for (const a of angulos) {
    const k = p.length / 3, x = Math.cos(a) * .5, z = Math.sin(a) * .5;
    p.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
  return g;
}

export class HierbaLejos extends Hierba {
  constructor(scene, M, W, N = 84, paso = 1.75, { planos = [0, Math.PI / 2], dIn0 = 7.5, dIn1 = 13.5, ew = 1.9, eh = 1.35, maxAlt = 48, presupuesto = 420, clave = 'hierba-lejos-v2' } = {}) {
    super(scene, M, W, N, paso);
    this.ew = ew; this.eh = eh; this.maxAlt = maxAlt; this.presupuesto = presupuesto;
    const g = geoImpostor(planos);
    const m = new THREE.MeshLambertMaterial({ map: textura(), alphaTest: .24, side: THREE.DoubleSide }), U = this.U;
    U.uIn = { value: new THREE.Vector2(dIn0, dIn1) };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'uniform vec3 uP; uniform vec2 uIn; uniform float uT, uR;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 iP=instanceMatrix[3].xyz; float d=distance(iP.xz,uP.xz);
        float k=smoothstep(uIn.x,uIn.y,d)*(1.0-smoothstep(uR*0.72,uR*0.98,d));
        transformed.y*=k; transformed.xz*=mix(0.65,1.0,k);
        float vi=sin(uT*1.65+iP.x*0.55+iP.z*0.38)*0.095*position.y*k;
        transformed.x+=vi; transformed.z+=vi*0.45;`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);');
    };
    m.customProgramCacheKey = () => clave;
    this.I.geometry.dispose(); this.I.geometry = g; this.I.material = m; this.I.receiveShadow = false;
  }
  update(x, y, z, t, on) {
    super.update(x, y, z, t, on, true);
    this.I.geometry.setDrawRange(0, Infinity);
  }
}

// anillo de pradera lejano (~190 m de radio): impostores anchos de bajo coste para que parques y taludes no se queden calvos a lo lejos
export class HierbaHorizonte extends HierbaLejos {
  constructor(scene, M, W) {
    super(scene, M, W, 56, 6.8, { planos: [0, Math.PI / 2], dIn0: 66, dIn1: 90, ew: 4.1, eh: 1.72, maxAlt: 78, presupuesto: 180, clave: 'hierba-horizonte-v1' });
  }
}
