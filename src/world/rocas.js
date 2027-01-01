// Rocas de las calas y de los acantilados del cabo de Salou: caliza ocre en bloques y lajas. El terreno son triangulos de 16 m
// y sin ellas la costa se ve plana. Salen donde el terreno real cae al agua con altura detras; en una playa abierta, no.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from '../map.js';
const PASO = 6;

// bloque erosionado: esfera recortada por planos de fractura, con grietas y ruido a varias escalas y normales suavizadas; base
// mojada y oscura, grietas hondas y lomos gastados por el sol. El grano de la piedra lo pone el material
const ruido = (x, y, z) => Math.sin(x * 2.1 + y * 1.3) * Math.cos(z * 2.4 - y * 1.7) * .5 + Math.sin(x * 4.7 - z * 3.9 + y * 2.2) * .28 + Math.sin(x * 9.1 + z * 8.3) * Math.cos(y * 7.7) * .16;
export function geoRoca(semilla, laja = false, fino = 3) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, fino).deleteAttribute('uv').deleteAttribute('normal')), P = g.attributes.position, n = P.count, col = new Float32Array(n * 3), hondo = new Float32Array(n), planos = [], r = k => hash(semilla * 17.3 + k * 5.1), v = new THREE.Vector3();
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
// [nombre, semilla, laja, finura]: las grandes con mas detalle; cantos y guijarros, ligeros
export const MODELOS = [['roca0', 1, 0, 3], ['roca1', 2, 0, 3], ['roca2', 3, 0, 3], ['laja0', 4, 1, 3], ['laja1', 5, 1, 3], ['canto0', 6, 0, 2], ['canto1', 7, 0, 2], ['canto2', 8, 1, 2], ['guija0', 9, 0, 1], ['guija1', 10, 0, 1]];
export const ROCAS = MODELOS.map(m => m[0]);
// piedra de verdad: estratos, grietas y liquen segun la posicion en el mundo, con su relieve; donde toca el suelo se ensucia de
// arena y queda en sombra, asi no parece posada encima
export function materialRoca(ruidoT, uUltra) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.oN = { value: ruidoT }; s.uniforms.uUltra = uUltra;
    s.vertexShader = 'varying vec3 vW, vNw; varying float vAlto;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 _w=modelMatrix*instanceMatrix*vec4(transformed,1.); vNw=normalize(mat3(instanceMatrix)*normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
        vAlto=_w.y-(modelMatrix*instanceMatrix)[3].y-length(instanceMatrix[1].xyz)*.30;
      #else
        vec4 _w=modelMatrix*vec4(transformed,1.); vNw=normal; vAlto=transformed.y;
      #endif
      vW=_w.xyz;`);
    s.fragmentShader = `uniform sampler2D oN; uniform float uUltra; varying vec3 vW, vNw; varying float vAlto;
      float tri(vec3 p, vec3 b){ return texture2D(oN,p.zy).r*b.x+texture2D(oN,p.xz).r*b.y+texture2D(oN,p.xy).r*b.z; }
      float piedra(vec3 p, vec3 b){ float g=tri(p*.11,b), m=tri(p*.47,b), f=tri(p*1.9,b), e=sin((p.y*5.2+g*7.)*1.)*.5+.5; return g*.5+m*.55+f*.40+e*.16-pow(1.-min(abs(tri(p*.19+.3,b)-.72)*14.,1.),2.)*.55; }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 _b=abs(vNw); _b/=max(_b.x+_b.y+_b.z,1e-3); float _d=distance(cameraPosition,vW), _h0=piedra(vW,_b);
        diffuseColor.rgb*=.34+_h0*.62; float _g=tri(vW*.23+.7,_b); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.80,.86,.92),smoothstep(.70,.82,_g)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.27,.12),smoothstep(.80,.92,tri(vW*.9,_b))*smoothstep(.2,.8,vNw.y)*.45);
        float _m=smoothstep(.55,.05,vW.y+(_g-.7)*.8); diffuseColor.rgb*=mix(vec3(1.),vec3(.40,.42,.40),_m); // linea de marea: mojada y con algas
        float _s=1.-smoothstep(0.,.34,vAlto+(_h0-.9)*.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.35,.24)*(.7+_g*.4),_s*.75*(1.-_m)); diffuseColor.rgb*=.50+.50*smoothstep(-.15,.75,vAlto);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(uUltra>.05 && _d<70.){ float _e=.035+_d*.0012; vec3 _gr=vec3(piedra(vW+vec3(_e,0.,0.),_b),piedra(vW+vec3(0.,_e,0.),_b),piedra(vW+vec3(0.,0.,_e),_b))-_h0; vec3 _wn=normalize(vNw-(_gr-vNw*dot(_gr,vNw))/_e*.085*(1.-smoothstep(35.,70.,_d))); normal=normalize((viewMatrix*vec4(_wn,0.)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'roca-v1'; return m;
}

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
    const arena = M.C(x, z) === 1, h = M.H(x, z), gx = (M.H(x + 2.5, z) - M.H(x - 2.5, z)) / 5, gz = (M.H(x, z + 2.5) - M.H(x, z - 2.5)) / 5, pend = Math.hypot(gx, gz); if (r2 > (arena && pend < .22 ? .05 : .30 + f * .30)) continue;
    if (M.inBuilding(x, z) >= 0 || M.nearRoad(x, z, 5, e => e.cls !== 14)) continue;
    const r3 = hash(r2 * 57 + w), s = (h < .3 ? .85 : 1) * (.7 + r3 * r3 * 2.7 + pend * 1.9) * (arena ? .6 : 1); if (!near && s < 1.5) continue;
    // asentada: se apoya en el punto mas bajo que pisa, hundida casi un tercio, e inclinada como la ladera
    const posa = (tipo, px, pz, e, a, k, hunde) => { let bajo = 1e9; for (let q = 0; q < 6; q++) bajo = Math.min(bajo, M.H(px + Math.sin(q * 1.047) * e * .75, pz + Math.cos(q * 1.047) * e * .75)); const medio = M.H(px, pz); put(tipo, px, Math.min(medio, bajo + e * .35) - e * hunde, pz, a, e * (1 + r * .45), e * k, e, -gx * .7, -gz * .7); };
    const laja = pend > .4 && r3 > .25, g = s > 1.7; posa(laja ? (g ? 'laja' + (r * 7 | 0) % 2 : 'canto2') : (g ? 'roca' + (r * 19 | 0) % 3 : 'canto' + (r * 19 | 0) % 2), x, z, s, r3 * 6.28, .8 + r2 * .8, .34); if (h > -.6) solidos.push([x, z, s * .8]); n++;
    // al pie, piedras menores caidas de la grande
    if (near) for (let q = 0, m = g ? 4 : 2; q < m; q++) { const a = (r + q * .37) * 6.28, t = s * (.95 + hash(r * 31 + q) * .7), e = s * (.10 + .20 * hash(r2 * 43 + q)); posa(e > .42 ? 'canto' + q % 2 : 'guija' + q % 2, x + Math.sin(a) * t, z + Math.cos(a) * t, Math.max(.14, e), a * 3, .75, .30); }
  }
  return n;
}
