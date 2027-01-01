// Vehiculos modelados por codigo (tools/veh): descompresion, niveles de detalle, ruedas y materiales
import * as THREE from 'three';
import { gunzipSync } from 'fflate';
import { bytes } from './bin.js';
// clases de acabado: color base, rugosidad, metal
export const CLASES = [null,
  [null, .16, .52], ['#142029', .03, .0], ['#d8dce0', .14, .95], ['#16181a', .82, .0], ['#eef3f7', .08, .1], ['#8e0b12', .1, .1], ['#07080a', .12, .1], ['#f4f4f0', .4, .0],
  ['#1c1e22', .78, .08], ['#c8cdd4', .20, .92], ['#2b2e35', .96, .0], ['#2a2d31', .9, .0], ['#dfe9f0', .02, .0], ['#80858c', .34, .85], ['#040404', .95, .0], [null, .20, .42],
  ['#d98a12', .12, .1], ['#5b3b26', .7, .0], ['#1a1c1f', .35, .3], ['#eceff0', .25, .3]];
export function lee(datos) { // texto base91 de la pagina, o los bytes tal cual
  const raw = gunzipSync(typeof datos === 'string' ? bytes(datos) : datos), n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))); let p = 4 + n;
  for (const nom in cab) for (const L of cab[nom].lod) L.s = L.f.map(l => raw.subarray(p, p += l));
  return cab;
}
function varints(b, n) { const o = new Uint32Array(n); for (let i = 0, p = 0; i < n; i++) { let v = 0, s = 0, c; do { c = b[p++]; v |= (c & 127) << s; s += 7; } while (c & 128); o[i] = v >>> 0; } return o; }
const unzz = v => v & 1 ? -((v + 1) >>> 1) : v >>> 1;
export function decodifica(L) {
  const n = L.n, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), gl = new Uint8Array(n), ao = new Uint8Array(n), uv = new Uint8Array(n * 2);
  for (let a = 0; a < 3; a++) { const d = varints(L.s[a], n); let q = 0; for (let i = 0; i < n; i++) { q += unzz(d[i]); pos[i * 3 + a] = L.o[a] + q * L.e; } }
  const ox = varints(L.s[3], n), oy = varints(L.s[4], n); let x = 0, y = 0;
  for (let i = 0; i < n; i++) { x += unzz(ox[i]); y += unzz(oy[i]); let nx = x / 127, ny = y / 127, nz = 1 - Math.abs(nx) - Math.abs(ny); if (nz < 0) { const t = (1 - Math.abs(ny)) * (nx >= 0 ? 1 : -1); ny = (1 - Math.abs(nx)) * (ny >= 0 ? 1 : -1); nx = t; } const l = Math.hypot(nx, ny, nz) || 1; nor[i * 4] = nx / l * 127; nor[i * 4 + 1] = ny / l * 127; nor[i * 4 + 2] = nz / l * 127; }
  gl.set(L.s[5]); const da = new Int8Array(L.s[6].buffer, L.s[6].byteOffset, n); for (let i = 0, q = 0; i < n; i++) { q += da[i]; ao[i] = q * 255 / 63; }
  if (L.uv) for (let i = 0; i < n; i++) { uv[i * 2] = L.s[7][i]; uv[i * 2 + 1] = L.s[8][i]; }
  const c = varints(L.s[L.s.length - 1], L.i), ix = n > 65535 ? new Uint32Array(L.i) : new Uint16Array(L.i); for (let i = 0, hw = 0; i < L.i; i++) { ix[i] = hw - c[i]; if (!c[i]) hw++; }
  return { pos, nor, gl, ao, uv, ix, g: L.g };
}
// junta copias (con desplazamiento y espejo) de mallas descodificadas
export function junta(partes) {
  let n = 0, m = 0; for (const p of partes) { n += p.d.gl.length; m += p.d.ix.length; }
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), gl = new Uint8Array(n), ao = new Uint8Array(n), uv = new Uint8Array(n * 2), ix = n > 65535 ? new Uint32Array(m) : new Uint16Array(m), tr = [];
  let v = 0, k = 0;
  for (const { d, x = 0, y = 0, z = 0, esp = false, s = 1 } of partes) {
    const N = d.gl.length, f = esp ? -1 : 1;
    for (let i = 0; i < N; i++) { pos[(v + i) * 3] = d.pos[i * 3] * f * s + x; pos[(v + i) * 3 + 1] = d.pos[i * 3 + 1] * s + y; pos[(v + i) * 3 + 2] = d.pos[i * 3 + 2] * s + z; nor[(v + i) * 4] = d.nor[i * 4] * f; nor[(v + i) * 4 + 1] = d.nor[i * 4 + 1]; nor[(v + i) * 4 + 2] = d.nor[i * 4 + 2]; }
    gl.set(d.gl, v); ao.set(d.ao, v); uv.set(d.uv, v * 2);
    const op = d.g[0] * 3;
    for (let i = 0; i < d.ix.length; i += 3) { const a = d.ix[i] + v, b = d.ix[i + 1] + v, c = d.ix[i + 2] + v, t = esp ? [a, c, b] : [a, b, c]; if (i < op) { ix[k++] = t[0]; ix[k++] = t[1]; ix[k++] = t[2]; } else tr.push(...t); }
    v += N;
  }
  const opacos = k; for (const t of tr) ix[k++] = t;
  return { pos, nor, gl, ao, uv, ix, g: [opacos / 3, tr.length / 3] };
}
const lin = c => new THREE.Color(c);
export function geometria(d, color, color2 = '#20242a') {
  let gl = d.gl; for (let i = 0; i < d.gl.length; i++) if (d.gl[i] === 3 && Math.abs(d.pos[i * 3]) > .84 && d.pos[i * 3 + 1] > .86 && d.pos[i * 3 + 1] < 1.7) { if (gl === d.gl) gl = d.gl.slice(); gl[i] = 2; } // la luna del retrovisor es espejo, no cromo blanco
  const g = new THREE.BufferGeometry(), n = gl.length, col = new Uint8Array(n * 3), P = lin(color), P2 = lin(color2), tabla = CLASES.map((c, i) => i === 1 ? P : i === 16 ? P2 : c ? lin(c[0]) : P);
  for (let i = 0; i < n; i++) { const c = tabla[gl[i]]; col[i * 3] = c.r * 255; col[i * 3 + 1] = c.g * 255; col[i * 3 + 2] = c.b * 255; }
  g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('gl', new THREE.BufferAttribute(gl, 1)); g.setAttribute('ao', new THREE.BufferAttribute(d.ao, 1, true)); g.setAttribute('uvp', new THREE.BufferAttribute(d.uv, 2, true));
  g.setIndex(new THREE.BufferAttribute(d.ix, 1)); g.addGroup(0, d.g[0] * 3, 0); if (d.g[1]) g.addGroup(d.g[0] * 3, d.g[1] * 3, 1);
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
// material de la carroceria: rugosidad y metal por clase, oclusion horneada, matricula dibujada, luces de noche
export function material(uNight, cristal = false, dentro = false, uUltra = { value: .75 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .3, roughness: .34, envMapIntensity: 1.28 });
  if (cristal) Object.assign(m, { transparent: true, depthWrite: false, envMapIntensity: 1.75 });
  if (dentro) m.side = THREE.DoubleSide;
  const tabla = CLASES.map(c => c ? new THREE.Vector2(c[1], c[2]) : new THREE.Vector2(.5, 0));
  m.onBeforeCompile = s => {
    s.uniforms.night = uNight; s.uniforms.uUltra = uUltra; s.uniforms.acab = { value: tabla };
    s.vertexShader = 'attribute float gl, ao; attribute vec2 uvp; varying float vG, vAo; varying vec2 vP; varying vec3 vObjP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG=gl; vAo=ao; vP=uvp; vObjP=position;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n if(gl<0.5||gl>1.5) vColor.rgb=color.rgb;\n#endif');
    s.fragmentShader = 'uniform float night, uUltra; uniform vec2 acab[21]; varying float vG, vAo; varying vec2 vP; varying vec3 vObjP;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      int G=int(vG+0.5);
      if(G==8){ // matricula inventada: banda azul, cuatro cifras y tres consonantes dibujadas con una fuente de 3x5
        vec2 q=vP; if(q.x<0.09) diffuseColor.rgb=vec3(0.012,0.06,0.32);
        else if(q.x>0.13 && q.x<0.945 && q.y>0.2 && q.y<0.8){ float u=(q.x-0.13)/0.102; int k=int(u); vec2 g=vec2(fract(u)/0.78, (0.8-q.y)/0.6);
          if(k!=4 && g.x<1.0){ int sem=int(vColor.b*255.0+0.5), n=(sem*37+k*13+(sem*k)%7*5); 
            int F[18]=int[18](31599,11415,29671,29647,23497,31183,31215,29257,31727,31695,27566,29263,27502,31204,23533,18727,29842,23469);
            int G3=F[k<4 ? n%10 : 10+n%8]; int b=14-(min(4,int(g.y*5.0))*3+min(2,int(g.x*3.0))); if(((G3>>b)&1)==1) diffuseColor.rgb=vec3(0.015); } } }
      else if(uUltra>0.05 && (G==1||G==16) && length(vViewPosition)<24.){
        float flk=fract(sin(dot(floor(vObjP*420.),vec3(12.9898,78.233,37.719)))*43758.5453);
        diffuseColor.rgb *= 0.96 + 0.08 * flk * (1.-smoothstep(8.,24.,length(vViewPosition)));
      }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor=acab[G].x; metalnessFactor=acab[G].y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(!gl_FrontFacing){ diffuseColor.rgb=vec3(0.012); roughnessFactor=0.95; metalnessFactor=0.0; }
      if(G==5) totalEmissiveRadiance+=vec3(1.0,0.89,0.68)*(0.10+night*2.15);
      if(G==6) totalEmissiveRadiance+=vec3(1.0,0.05,0.03)*(0.12+night*1.65);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float oc=clamp(vAo,0.14,1.0);
      reflectedLight.indirectDiffuse*=oc; reflectedLight.indirectSpecular*=mix(1.0,oc,0.88);
      reflectedLight.directDiffuse*=mix(1.0,oc,0.48); reflectedLight.directSpecular*=mix(1.0,oc,0.58);
#if NUM_DIR_LIGHTS > 0
      if(uUltra>0.05 && (G==1||G==2||G==9||G==12||G==13||G==16)){
        vec3 _vv=normalize(vViewPosition), _ll=directionalLights[0].direction, _hh=normalize(_ll+_vv);
        float _nv=clamp(abs(dot(normal,_vv)),0.,1.), _fr=0.04+0.96*pow(1.-_nv,4.);
        float _cc=pow(max(dot(normal,_hh),0.), G==12||G==13 ? 175. : 138.) * max(dot(normal,_ll),0.) * (G==1||G==16 ? 0.65 : 0.78);
        reflectedLight.directSpecular += min(directionalLights[0].color * _cc * (0.35 + 0.65*_fr) * oc, vec3(5.));
        reflectedLight.indirectSpecular += min(vec3(0.16,0.20,0.26) * _fr * (1.-night*0.72) * (G==1||G==16 ? 0.54 : 0.34) * oc, vec3(1.3));
      }
#endif`)
      .replace('#include <opaque_fragment>', cristal ? `#include <opaque_fragment>
      float fr=pow(clamp(1.0-abs(dot(normalize(vViewPosition),normal)),0.,1.),3.0); gl_FragColor.a = G==13 ? 0.16+fr*0.44 : clamp(0.46+fr*0.48,0.0,0.94);` : '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'veh-v3-' + cristal + dentro;
  return m;
}
