import { persona } from './caracter.js';
import { posturas } from './fisica/posturas.js';
import { PARTES } from './fisica/muneco.js';
import { rota, mulq, conj, suma, resta } from './fisica/mat.js';
// Personas realistas (Microsoft Rocketbox, licencia MIT) con esqueleto en GPU: una textura de huesos para todas
import * as THREE from 'three';
import { gunzipSync } from 'fflate';
import { bytes, b64 } from './bin.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './models.js';
const TAU = Math.PI * 2, _c = new THREE.Color();
const rand = (look, k) => { const s = Math.sin(look * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
const pick = (l, r) => l[r * l.length | 0];
const SWIM = ['#d8364a', '#1f6fc2', '#f0b429', '#1c8f6a', '#1d2330', '#e8e6df', '#8a3fae', '#ef6a32'];
const CAPS = ['#16181d', '#b3202c', '#e9e6de', '#1f3d75', '#6a5138', '#2f5a3c'];
const BAGS = ['#17181b', '#5f4126', '#26354f', '#7d1f26', '#c9c2b0'];
// avance por zancada -> radianes de fase por metro
// (unos 1,25 m por ciclo andando y 2,71 corriendo: lo que avanzan las posturas calculadas de src/fisica/posturas.js)
export const stride = v => 5.08 + (2.32 - 5.08) * Math.max(0, Math.min(1, (v - 2.2) / 1.6));
function unpack(txt) {
  const raw = gunzipSync(bytes(txt)), n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
  return { meta: JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), buf, o: 4 + n };
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4(), _t = new THREE.Matrix4();
export const UNIFORME = 1e6;
export class Crowd {
  constructor(scene, max, uUltra = { value: .75 }) {
    const { meta, buf, o } = unpack(document.getElementById('people').textContent), tex = JSON.parse(document.getElementById('faces').textContent);
    const B = this.B = meta.bones.length; this.max = max; this.n = 0; this.todos = []; this.bi = Object.fromEntries(meta.bones.map((b, i) => [b.replace('Bip01_', ''), i]));
    this.uUltra = uUltra; this.texs = []; this.mats = []; this.loDist = (typeof window !== 'undefined' && window.SV_Q === 0) ? 8 : 16;
    const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    const aniso = (typeof window !== 'undefined' && window.SV_Q === 0) ? (touch ? 2 : 4) : 4;
    this.data = new Float32Array(B * 3 * 4 * max);
    this.tex = new THREE.DataTexture(this.data, B * 3, max, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const HEAD = `uniform highp sampler2D bones; attribute vec4 joints, wts; attribute float row;
      vec4 bt(int c){ return texelFetch(bones, ivec2(c, int(row+0.5)), 0); }
      mat4 boneM(){ vec4 a=vec4(0.),b=a,c=a; for(int i=0;i<4;i++){ float w=wts[i]; if(w<0.01) continue; int j=int(joints[i]+0.5)*3; a+=w*bt(j); b+=w*bt(j+1); c+=w*bt(j+2); }
        return mat4(a.x,b.x,c.x,0., a.y,b.y,c.y,0., a.z,b.z,c.z,0., a.w,b.w,c.w,1.); }\n`;
    this.kinds = meta.people.map(p => {
      const g = new THREE.BufferGeometry(), at = (T, off, n) => new T(buf, o + off, n);
      const q = at(Int16Array, p.p, p.v * 3), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] / 10000;
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(at(Int8Array, p.n, p.v * 4), 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(at(Uint16Array, p.u, p.v * 2), 2, true)); g.setAttribute('joints', new THREE.BufferAttribute(at(Uint8Array, p.j, p.v * 4), 4)); g.setAttribute('wts', new THREE.BufferAttribute(at(Uint8Array, p.w, p.v * 4), 4, true));
      const rows = () => new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage), g2 = new THREE.BufferGeometry(); for (const a in g.attributes) g2.setAttribute(a, g.attributes[a]);
      g.setIndex(new THREE.BufferAttribute(at(Uint16Array, p.x, p.i), 1)); g2.setIndex(new THREE.BufferAttribute(at(Uint16Array, p.xl, p.il), 1));
      const row = rows(), row2 = rows(); g.setAttribute('row', row); g2.setAttribute('row', row2);
      const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = aniso; this.texs.push(t);
      const maxP = (typeof window !== 'undefined' && window.SV_Q === 3 && !touch) ? 768 : 512;
      const im = new Image(); im.onload = () => {
        if (Math.max(im.width, im.height) > maxP) {
          const k = maxP / Math.max(im.width, im.height), cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k));
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); t.image = cv;
        } else t.image = im;
        t.needsUpdate = true; mesh.visible = lo.visible = true;
      }; im.src = 'data:image/webp;base64,' + b64(tex[p.name]);
      const mat = new THREE.MeshLambertMaterial({ map: t, alphaTest: .35, alphaToCoverage: !touch && !(typeof window !== 'undefined' && window.SV_Q === 0), side: THREE.DoubleSide }), dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      this.mats.push(mat);
      mat.onBeforeCompile = s => {
        s.uniforms.bones = { value: this.tex }; s.uniforms.uUltra = this.uUltra; s.uniforms.uPiel = { value: meta.bones.map(b => /Head|Neck|Hand|Finger/.test(b) ? 1 : 0) };
        const J = b => p.joints[this.bi[b]]?.[1] ?? 1; s.uniforms.uCota = { value: new THREE.Vector4(J('Pelvis'), J('R_UpperArm'), J('R_Calf'), J('R_Foot')) };
        s.vertexShader = `uniform float uPiel[${B}]; varying float vPiel; varying vec3 vBase;\n` + HEAD + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vBase=position; vPiel=0.; for(int i=0;i<4;i++) vPiel+=wts[i]*uPiel[int(joints[i]+.5)];').replace('#include <beginnormal_vertex>', 'mat4 bM=boneM(); vec3 objectNormal = mat3(bM)*normal; if(dot(objectNormal,objectNormal)<0.01) objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>', 'vec3 transformed = (bM*vec4(position,1.)).xyz;');
        // la ropa (tonos que no son piel) admite tinte: la misma persona no se repite igual
        s.fragmentShader = 'uniform float uUltra; varying float vPiel; varying vec3 vBase; uniform vec4 uCota;\n' + s.fragmentShader.replace('#include <color_fragment>', `
          if(vColor.r>1.5){ // uniforme pintado sobre la ropa: camisa, franja del pecho, cinturon, pantalon y botas
int u=int(vColor.r-.5); float y=vBase.y, lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)), pecho=uCota.y-.10; bool franja=abs(vBase.x)<.26 && y>pecho-.045 && y<pecho+.045, arriba=y>=pecho+.045; float dam=mod(floor(vBase.x/.045)+floor((y-pecho)/.03),2.);
            vec3 c=vec3(.016,.034,.10); // camisa
            if(u==1){ if(franja) c=dam<.5?vec3(.80,.80,.76):vec3(.02,.09,.42); }                                   // Salou: marino, damero azul y blanco
            else if(u==2){ c=vec3(.012,.018,.05); if(franja) c=abs(y-pecho)<.014?vec3(.75,.75,.72):vec3(.42,.02,.03); } // Mossos: franja roja con linea clara
            else if(u==3){ c=vec3(.20,.38,.62); if(franja) c=dam<.5?vec3(.85,.62,.04):vec3(.016,.05,.20); }        // Cambrils: camisa celeste, damero azul y amarillo
            else if(u==4){ if(arriba) c=vec3(.58,.72,.03); if(franja) c=dam<.5?vec3(.80,.80,.76):vec3(.016,.034,.10); } // Vila-seca: hombros de alta visibilidad
            else { c=vec3(.011,.013,.022); if(franja) c=dam<.5?vec3(.80,.80,.76):vec3(.38,.02,.05); }              // Reus: negro, damero blanco y granate
            if(y<uCota.x+.02) c=u==5?vec3(.011,.013,.022):vec3(.012,.016,.035); if(abs(y-uCota.x-.045)<.028) c=vec3(.006); if(y<mix(uCota.w,uCota.z,.45)) c=vec3(.008);
            diffuseColor.rgb=mix(c*(.75+lu*1.1), diffuseColor.rgb, smoothstep(.35,.65,vPiel));
          } else {
          float cm = vMapUv.x<0.5 && vMapUv.y<0.667 ? smoothstep(-0.035,0.02,diffuseColor.b-diffuseColor.g) : 0.0;
          ${p.use ? 'cm *= 1.0; float lm = dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb*(0.35+lm*1.6), cm);' : 'diffuseColor.rgb *= mix(vec3(1.), vColor.rgb, cm);'} }`)
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
          if(uUltra>0.05){ vec3 _pv=normalize(vViewPosition), _pl=directionalLights[0].direction, _ph=normalize(_pl+_pv);
            float _pfr=pow(clamp(1.-max(dot(normal,_pv),0.),0.,1.),3.5);
            float _pnd=max(dot(normal,_pl),0.);
            float _psp=pow(max(dot(normal,_ph),0.), mix(18., 28., smoothstep(.35,.65,vPiel))) * mix(0.06, 0.09, smoothstep(.35,.65,vPiel)) * _pnd;
            reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(1.06,0.78,0.62) * (0.12 * smoothstep(.35,.65,vPiel) * (1.-_pnd) * max(dot(normal,-_pl)*.5+.5,0.));
            totalEmissiveRadiance += min(directionalLights[0].color * (_psp + _pfr * 0.055), vec3(1.2)); }
#endif`);
      };
      mat.customProgramCacheKey = () => 'gente-v3-' + p.use;
      dep.onBeforeCompile = s => { s.uniforms.bones = { value: this.tex }; s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', 'mat4 bM=boneM(); vec3 transformed = (bM*vec4(position,1.)).xyz;'); };
      dep.customProgramCacheKey = () => 'gente-sombra';
      const mk = (q, sh) => { const m = new THREE.InstancedMesh(q, mat, max); m.setColorAt(0, _c.set('#fff')); m.customDepthMaterial = dep; m.frustumCulled = false; m.castShadow = sh; m.receiveShadow = true; m.visible = false; m.count = 0; scene.add(m); this.todos.push(m); return m; };
      const mesh = mk(g, !(typeof window !== 'undefined' && window.SV_Q === 0)), lo = mk(g2, false);
      const K = { ...p, mesh, row, lo, row2 }; this.posturasDe(K); K.sit = this.sitPose(K); K.poses = { moto: this.ridePose(K, 'moto'), vespa: this.ridePose(K, 'vespa'), silla: this.ridePose(K, 'silla'), patin: this.ridePose(K, 'patin'), bici: this.ridePose(K, 'bici') }; for (let i = 0; i < 8; i++) K.poses['bici' + i] = this.ridePose(K, 'bici', i / 8); return K;
    });
    this.street = this.kinds.filter(k => !k.use); this.beach = this.kinds.filter(k => k.use);
    // accesorios: gorra con marca inventada y riñonera
    const lam = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), W = '#ffffff';
    const dome = new THREE.SphereGeometry(.108, 10, 6, 0, TAU, 0, Math.PI * .5); dome.scale(.93, .92, 1.1);
    const brim = new THREE.CylinderGeometry(.088, .092, .008, 9, 1, false, -Math.PI / 2, Math.PI); brim.scale(1, 1, 1.05);
    const cap = mergeGeometries([part(dome, W, 0, 0, 0), part(brim, W, 0, -.002, .085, .16), part(new THREE.SphereGeometry(.009, 5, 4), W, 0, .1, 0)]);
    const logo = mergeGeometries([part(new THREE.BoxGeometry(.05, .026, .004), '#e8d9a6', 0, .045, .106, -.42), part(new THREE.BoxGeometry(.034, .005, .006), '#1c1c1c', 0, .05, .106, -.42), part(new THREE.BoxGeometry(.022, .005, .006), '#8d1f2a', 0, .04, .109, -.42)]);
    const bagBody = new THREE.SphereGeometry(.1, 8, 6); bagBody.scale(1.15, .62, .5);
    const strap = new THREE.TorusGeometry(.15, .013, 4, 12); strap.scale(1.02, .82, 1.6);
    const bag = mergeGeometries([part(bagBody, W, 0, 0, .15), part(new THREE.BoxGeometry(.15, .005, .006), '#c4c7cc', 0, .022, .197), part(new THREE.BoxGeometry(.012, .02, .008), '#c4c7cc', .06, .014, .195), part(strap, '#1b1b1d', 0, .012, .01, Math.PI / 2)]);
    // casco: obligatorio en moto y en vespa
    const casco = new THREE.SphereGeometry(.138, 10, 6, 0, TAU, 0, Math.PI * .72); casco.scale(.96, 1.02, 1.1);
    const visor = new THREE.SphereGeometry(.141, 8, 4, Math.PI * .08, Math.PI * .84, Math.PI * .36, Math.PI * .2); visor.scale(.96, 1.02, 1.11);
    const helmet = mergeGeometries([part(casco, W, 0, 0, 0), part(visor, '#10141a', 0, 0, 0)]);
    const espalda = new THREE.PlaneGeometry(.27, .118); espalda.rotateY(Math.PI); espalda.translate(0, .05, -.158); const poli = espalda;
    const movilG = mergeGeometries([part(new THREE.BoxGeometry(.012, .14, .07), '#15161a', 0, 0, 0), part(new THREE.BoxGeometry(.004, .12, .06), '#5fd0ff', -.009, 0, 0)]), movil = movilG;
    const hierro = '#1b1d21', madera = '#6b4426';
    const pistola = mergeGeometries([part(new THREE.BoxGeometry(.034, .2, .045), hierro, 0, -.06, .012), part(new THREE.BoxGeometry(.03, .045, .105), '#2a2c31', 0, .012, -.05), part(new THREE.BoxGeometry(.012, .02, .012), '#8a8f96', 0, -.15, .04)]);
    const escopeta = mergeGeometries([part(new THREE.BoxGeometry(.03, .62, .03), hierro, .012, -.27, .03), part(new THREE.BoxGeometry(.03, .62, .03), hierro, -.018, -.27, .03), part(new THREE.BoxGeometry(.05, .22, .05), madera, 0, -.16, -.005), part(new THREE.BoxGeometry(.045, .3, .075), madera, 0, .2, -.015), part(new THREE.BoxGeometry(.03, .04, .09), madera, 0, .01, -.05)]);
    const cigarro = mergeGeometries([part(new THREE.BoxGeometry(.009, .075, .009), '#f4f1ea', 0, -.035, 0), part(new THREE.BoxGeometry(.011, .012, .011), '#ff6a1f', 0, -.078, 0)]);
    // peinados y barbas para barberia (bajo numero de triangulos, sin shaders extra)
    const domeH = (sy = .86, r = .106, y = .04) => { const d = new THREE.SphereGeometry(r, 8, 5, 0, TAU, 0, Math.PI * .48); d.scale(.96, sy, 1.08); d.translate(0, y, -.004); return d; };
    const pelo_rapado = part(domeH(.78, .103, .042), W, 0, 0, 0);
    const pelo_degradado = mergeGeometries([part(domeH(.86, .106, .046), W, 0, 0, 0), part(new THREE.BoxGeometry(.16, .055, .16), W, 0, .09, .01)]);
    const pelo_pompadour = mergeGeometries([part(domeH(.85, .106, .042), W, 0, 0, 0), part(new THREE.BoxGeometry(.13, .08, .15), W, 0, .125, .045, -.28)]);
    const pelo_largo = mergeGeometries([part(domeH(.88, .109, .04), W, 0, 0, 0), part(new THREE.BoxGeometry(.19, .24, .08), W, 0, -.04, -.078), part(new THREE.BoxGeometry(.045, .21, .09), W, -.09, -.035, -.02), part(new THREE.BoxGeometry(.045, .21, .09), W, .09, -.035, -.02)]);
    const pelo_rizado = mergeGeometries([part(new THREE.IcosahedronGeometry(.078, 0), W, 0, .105, 0), part(new THREE.IcosahedronGeometry(.065, 0), W, -.068, .085, .01), part(new THREE.IcosahedronGeometry(.065, 0), W, .068, .085, .01), part(new THREE.IcosahedronGeometry(.068, 0), W, 0, .08, -.065)]);
    const pelo_trenzados = mergeGeometries([part(domeH(.85, .106, .042), W, 0, 0, 0), part(new THREE.BoxGeometry(.04, .24, .04), W, -.06, -.05, -.085), part(new THREE.BoxGeometry(.04, .25, .04), W, 0, -.055, -.092), part(new THREE.BoxGeometry(.04, .24, .04), W, .06, -.05, -.085)]);
    const pelo_mohicano = mergeGeometries([part(domeH(.68, .101, .038), W, 0, 0, 0), part(new THREE.BoxGeometry(.048, .10, .19), W, 0, .135, -.005, -.08)]);
    const barba_corta = part(new THREE.BoxGeometry(.135, .055, .06), W, 0, -.045, .082);
    const barba_completa = mergeGeometries([part(new THREE.BoxGeometry(.14, .09, .075), W, 0, -.062, .08), part(new THREE.BoxGeometry(.032, .085, .08), W, -.075, -.025, .035), part(new THREE.BoxGeometry(.032, .085, .08), W, .075, -.025, .035)]);
    const barba_bigote = part(new THREE.BoxGeometry(.11, .026, .032), W, 0, -.018, .108);
    this.acc = {}; for (const [k, g] of Object.entries({ cap, logo, bag, helmet, movil, pistola, escopeta, cigarro, pelo_rapado, pelo_degradado, pelo_pompadour, pelo_largo, pelo_rizado, pelo_trenzados, pelo_mohicano, barba_corta, barba_completa, barba_bigote, poli1: poli, poli2: poli, poli3: poli, poli4: poli, poli5: poli })) { const m = this.acc[k] = new THREE.InstancedMesh(g, lam, max); m.setColorAt(0, _c.set('#fff')); m.frustumCulled = false; m.castShadow = false; m.visible = false; m.count = 0; scene.add(m); this.todos.push(m); }
    ['POLICIA|SALOU', 'MOSSOS|D’ESQUADRA', 'POLICIA|CAMBRILS', 'POLICIA|VILA-SECA', 'POLICIA|REUS'].forEach((txt, i) => { // letras de la espalda, sin escudos
      const c = document.createElement('canvas'); c.width = 256; c.height = 112; const g = c.getContext('2d'); g.fillStyle = ['#0c1834', '#0a1024', '#5d86b4', '#8ea61c', '#0c0d12'][i]; g.fillRect(0, 0, 256, 112); g.fillStyle = i === 3 ? '#0c1834' : '#f2f4f6'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const [l1, l2] = txt.split('|'); g.font = '900 54px system-ui,sans-serif'; g.fillText(l1, 128, 36, 244); g.font = '800 38px system-ui,sans-serif'; g.fillText(l2, 128, 84, 236); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; this.texs.push(t); this.acc['poli' + (i + 1)].material = new THREE.MeshLambertMaterial({ map: t });
    });
    this.m1 = new THREE.Matrix4(); this.m2 = new THREE.Matrix4(); this.m3 = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.looks = new Map();
  }
  setQuality(q, touch) {
    this.loDist = q === 0 ? 8 : q === 1 ? 16 : q === 2 ? 30 : 44;
    const atc = !touch && q > 0;
    for (const m of this.mats) if (m.alphaToCoverage !== atc) { m.alphaToCoverage = atc; m.needsUpdate = true; }
    for (const K of this.kinds) K.mesh.castShadow = q > 0;
  }
  mueve(scene) { for (const m of this.todos) scene.add(m); } // las mismas personas, en otra escena (un interior)
  // gira en el espacio del cuerpo una rama del esqueleto alrededor de su articulacion
  turn(K, A, o, bones, jb, rot) {
    const j = K.joints[jb], q = o + jb * 12, x = A[q] * j[0] + A[q + 1] * j[1] + A[q + 2] * j[2] + A[q + 3], y = A[q + 4] * j[0] + A[q + 5] * j[1] + A[q + 6] * j[2] + A[q + 7], z = A[q + 8] * j[0] + A[q + 9] * j[1] + A[q + 10] * j[2] + A[q + 11];
    const R = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationFromEuler(rot)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)).elements;
    for (const b of bones) { const s = o + b * 12, M = A.slice(s, s + 12); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) A[s + r * 4 + c] = R[r] * M[c] + R[4 + r] * M[4 + c] + R[8 + r] * M[8 + c] + (c === 3 ? R[12 + r] : 0); }
  }
  // las posturas de quieto, andar y correr, calculadas por reglas (src/fisica/posturas.js) y llevadas a este esqueleto
  posturasDe(K) {
    const P = posturas(), L = this.B * 12, E = [['idle', P.quieto], ['walk', P.anda], ['run', P.corre]], total = E.reduce((s, [, c]) => s + c.posturas.length, 0);
    K.anim = new Float32Array(total * L); K.clips = {}; let f = 0;
    for (const [n, c] of E) { K.clips[n] = { f, N: c.posturas.length, dur: 4 }; for (const q of c.posturas) this.viste(K, n_ => q[n_], K.anim, f++ * L, 0, 0, 0); }
  }
  // coloca los huesos de K segun las partes de un cuerpo, respecto a (cx, cy, cz)
  viste(K, parte, D, o, cx, cy, cz) {
    for (const [nombre, b] of Object.entries(this.bi)) {
      const h = this.hueso(K, nombre, b), c = (/Foot|Toe/.test(nombre) && parte('pie' + h.parte.slice(-1))) || parte(h.parte), p = c.p || c.translation(), q = c.q || c.rotation();
      _q.set(q.x, q.y, q.z, q.w); _v.set(h.art[0], h.art[1], h.art[2]).applyQuaternion(_q); _v.x += p.x - cx; _v.y += p.y - cy; _v.z += p.z - cz;
      _q.multiply(h.q);
      const j = K.joints[b]; _m.compose(_v, _q, _u).multiply(_t.makeTranslation(-j[0], -j[1], -j[2]));
      const e = _m.elements; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) D[o + b * 12 + r * 4 + k] = e[k * 4 + r];
    }
  }
  sitPose(K) {
    const A = K.anim.slice(K.clips.idle.f * this.B * 12, (K.clips.idle.f + 1) * this.B * 12), i = this.bi, E = (x, y = 0, z = 0) => new THREE.Euler(x, y, z);
    const arm = s => [i[s + '_UpperArm'], i[s + '_Forearm'], i[s + '_Hand']], leg = s => [i[s + '_Thigh'], i[s + '_Calf'], i[s + '_Foot'], i[s + '_Toe0']];
    const all = [...Array(this.B).keys()], L = [...leg('L'), ...leg('R')], up = all.filter(b => !L.includes(b) && b !== i.Pelvis && b !== i.Bip01);
    this.turn(K, A, 0, up, i.Spine, E(-.42));
    for (const [s, d] of [['L', 1], ['R', -1]]) { this.turn(K, A, 0, leg(s), i[s + '_Thigh'], E(-1.78, d * .16)); this.turn(K, A, 0, leg(s).slice(1), i[s + '_Calf'], E(d > 0 ? .95 : .45)); this.turn(K, A, 0, arm(s), i[s + '_UpperArm'], E(.62, 0, d * .22)); }
    this.turn(K, A, 0, [i.Head], i.Head, E(.3));
    const j = K.joints[i.Pelvis], q = i.Pelvis * 12, y = A[q + 4] * j[0] + A[q + 5] * j[1] + A[q + 6] * j[2] + A[q + 7]; for (let b = 0; b < this.B; b++) A[b * 12 + 7] -= y - .13;
    return A;
  }
  // postura al manillar: sentado echado hacia delante (moto), erguido (vespa) o de pie (patinete)
  ridePose(K, tipo, vuelta = 0) {
    const f = K.clips.idle.f * this.B * 12, A = K.anim.slice(f, f + this.B * 12), i = this.bi, E = (x, y = 0, z = 0) => new THREE.Euler(x, y, z);
    const arm = s => [i[s + '_UpperArm'], i[s + '_Forearm'], i[s + '_Hand']], leg = s => [i[s + '_Thigh'], i[s + '_Calf'], i[s + '_Foot'], i[s + '_Toe0']];
    const all = [...Array(this.B).keys()], L = [...leg('L'), ...leg('R')], up = all.filter(b => !L.includes(b) && b !== i.Pelvis && b !== i.Bip01);
    const P = { silla: { tronco: -.06, muslo: -1.5, ab: .12, rodilla: 1.45, pie: 0, brazo: -.55, codo: -.7, y: .56, z: -.12 }, moto: { tronco: .38, muslo: -1.34, ab: .24, rodilla: 1.55, pie: -.2, brazo: -1.12, codo: -.25, y: .98, z: -.26 }, vespa: { tronco: .08, muslo: -1.5, ab: .1, rodilla: 1.32, pie: .1, brazo: -.82, codo: -.45, y: .9, z: -.34 }, patin: { tronco: .08, muslo: 0, ab: .03, rodilla: 0, pie: 0, brazo: -.78, codo: -.4, y: 0, z: -.07 }, bici: { tronco: .42, muslo: -.85, ab: .05, rodilla: 1.05, pie: .1, brazo: -1.02, codo: -.3, y: 1.0, z: -.27 } }[tipo];
    this.turn(K, A, 0, up, i.Spine, E(P.tronco));
    for (const [s, d] of [['L', 1], ['R', -1]]) {
      const pedal = tipo === 'bici' ? Math.cos(vuelta * TAU + (d > 0 ? 0 : Math.PI)) : 0; // una pierna arriba y la otra abajo
      if (P.muslo) { this.turn(K, A, 0, leg(s), i[s + '_Thigh'], E(P.muslo - .48 * pedal, d * P.ab)); this.turn(K, A, 0, leg(s).slice(1), i[s + '_Calf'], E(P.rodilla + .68 * pedal)); this.turn(K, A, 0, leg(s).slice(2), i[s + '_Foot'], E(P.pie)); } else this.turn(K, A, 0, leg(s), i[s + '_Thigh'], E(d > 0 ? -.14 : .1));
      this.turn(K, A, 0, arm(s), i[s + '_UpperArm'], E(P.brazo, 0, -d * .05)); this.turn(K, A, 0, arm(s).slice(1), i[s + '_Forearm'], E(P.codo));
    }
    this.turn(K, A, 0, [i.Head], i.Head, E(-P.tronco * .7));
    const j = K.joints[i.Pelvis], q = i.Pelvis * 12, y = A[q + 4] * j[0] + A[q + 5] * j[1] + A[q + 6] * j[2] + A[q + 7];
    const dy = tipo === 'patin' ? .18 : P.y - y; for (let b = 0; b < this.B; b++) { A[b * 12 + 7] += dy; A[b * 12 + 11] += P.z; }
    return A;
  }
  begin(ex = 0, ez = 0) { this.ex = ex; this.ez = ez; this.n = 0; for (const k of this.kinds) k.mesh.count = k.lo.count = 0; for (const k in this.acc) this.acc[k].count = 0; }
  traits(look, beach, estilo = null) {
    if (estilo) {
      const base = this.traits(estilo.uniforme ? UNIFORME * estilo.uniforme + look : (estilo.look ?? look), beach);
      return {
        ...base,
        tint: estilo.uniforme ? base.tint : (estilo.ropa || base.tint),
        cap: estilo.gorra !== undefined ? (estilo.gorra || null) : base.cap,
        logo: estilo.gorra ? false : base.logo,
        bag: estilo.bolso !== undefined ? (estilo.bolso || null) : base.bag,
        pelo: estilo.pelo && estilo.pelo !== 'natural' ? 'pelo_' + estilo.pelo : null,
        colorPelo: estilo.colorPelo || '#4f3422',
        barba: estilo.barba && estilo.barba !== 'ninguna' ? 'barba_' + estilo.barba : null,
      };
    }
    const id = look * 2 + beach; let T = this.looks.get(id); if (T) return T;
    if (look >= UNIFORME) { // agentes: 1 Salou, 2 Mossos, 3 Cambrils, 4 Vila-seca, 5 Reus (por UNIFORME); el color fuera de rango avisa al material
      const n = Math.floor(look / UNIFORME), l = this.street.filter(k => k.cap), L = l.length ? l : this.street, K = L[look % L.length];
      T = { K, tint: new THREE.Color(1 + n, 0, 0), h: .99 + rand(look, 3) * .08, cap: ['#0e1730', '#0e1730', '#0b1020', '#14284e', '#0e1730', '#0c0d12'][n], logo: false, bag: null, t: rand(look, 9) * 40, poli: 'poli' + n }; this.looks.set(id, T); return T;
    }
    const r = k => rand(look, k), l = beach ? this.beach : this.street, K = l[look % l.length];
    // la ropa, el pelo y lo que lleva encima dicen como es (src/caracter.js)
    const P = persona(look);
    T = { K, tint: K.use ? pick(SWIM, r(2)) : P.ropa, h: P.talla, cap: K.cap && P.gorra ? pick(CAPS, r(5)) : null, logo: r(6) < .75, bag: !beach && P.bolso ? pick(BAGS, r(8)) : null, pelo: P.peinado && look !== this.mio && !(K.cap && P.gorra) ? 'pelo_' + P.peinado : null, colorPelo: P.pelo, t: r(9) * 40 };
    this.looks.set(id, T); return T;
  }
  mix(out, o, A, f, w, first) { // suma ponderada de dos fotogramas contiguos
    const L = this.B * 12, i = Math.floor(f.x), a = (f.f + i % f.N) * L, b = (f.f + (i + 1) % f.N) * L, k = f.x - i, u = (1 - k) * w, v = k * w;
    if (first) for (let q = 0; q < L; q++) out[o + q] = A[a + q] * u + A[b + q] * v; else for (let q = 0; q < L; q++) out[o + q] += A[a + q] * u + A[b + q] * v;
  }
  place(k, b, T, inst, x, y, z, color) {
    const m = this.acc[k], D = this.data, s = this.cur + b * 12, j = T.K.joints[b];
    this.m2.set(D[s], D[s + 1], D[s + 2], D[s + 3], D[s + 4], D[s + 5], D[s + 6], D[s + 7], D[s + 8], D[s + 9], D[s + 10], D[s + 11], 0, 0, 0, 1);
    this.m3.multiplyMatrices(inst, this.m2).multiply(this.m2.makeTranslation((b === this.bi.R_Hand || b === this.bi.L_Hand ? j[0] : 0) + x, j[1] + y, j[2] + z)); m.setMatrixAt(m.count, this.m3); m.setColorAt(m.count++, _c.set(color));
  }
  // v en m/s; aim: apunta con el brazo derecho
  add(x, y, z, h, phase, v, look, fallen = 0, sit = 0, beach = 0, aim = 0, roll = 0, baila = null, movil = false, arma = '', nada = false, estilo = null) {
    if (this.n >= this.max) return; const T = this.traits(look, beach ? 1 : 0, estilo), K = T.K, row = this.n++, o = this.cur = row * this.B * 12, D = this.data, t = performance.now() / 1000 + T.t;
    const monta = typeof sit === 'string';
    if (sit && !fallen) D.set(monta ? K.poses[sit] : K.sit, o);
    else {
      const w = fallen ? 0 : Math.min(1, v / .7), r = Math.max(0, Math.min(1, (v - 2.3) / 1.5)), C = K.clips, ph = ((phase / TAU) % 1 + 1) % 1, f = (c, u) => ({ f: c.f, N: c.N, x: u * c.N });
      let first = true; if (w < 1) { const p = (t / C.idle.dur) % 2, e = C.idle; this.mix(D, o, K.anim, { f: e.f, N: e.N, x: (p < 1 ? p : 2 - p) * (e.N - 1.001) }, 1 - w, first); first = false; }
      if (w > 0 && r < 1) { this.mix(D, o, K.anim, f(C.walk, ph), w * (1 - r), first); first = false; }
      if (w > 0 && r > 0) this.mix(D, o, K.anim, f(C.run, ph), w * r, first);
    }
    const i = this.bi; if (aim && !fallen) this.turn(K, D, o, [i.R_UpperArm, i.R_Forearm, i.R_Hand], i.R_UpperArm, new THREE.Euler(-1.35, .1, 0));
    if (aim && !fallen && (arma === 'pistola' || arma === 'escopeta')) { // la otra mano acompaña: dos manos al arma
      const s = Math.sign(K.joints[i.R_Hand][0]) || 1;
      this.turn(K, D, o, [i.L_UpperArm, i.L_Forearm, i.L_Hand], i.L_UpperArm, new THREE.Euler(-1.2, s * (arma === 'escopeta' ? .45 : .55), 0));
      this.turn(K, D, o, [i.L_Forearm, i.L_Hand], i.L_Forearm, new THREE.Euler(arma === 'escopeta' ? -.15 : -.3, s * .25, 0));
    }
    if (this.manos && !fallen) for (const [l, d] of [['L', 1], ['R', -1]]) { this.turn(K, D, o, [i[l + '_UpperArm'], i[l + '_Forearm'], i[l + '_Hand']], i[l + '_UpperArm'], new THREE.Euler(-2.7, 0, d * .35)); } // manos arriba
    if (movil && !fallen) { // codo doblado y mano a la oreja
      const E = (x, y, z) => new THREE.Euler(x, y, z);
      this.turn(K, D, o, [i.R_UpperArm, i.R_Forearm, i.R_Hand], i.R_UpperArm, E(-.5, 0, -.35));
      this.turn(K, D, o, [i.R_Forearm, i.R_Hand], i.R_Forearm, E(-2.15, 0, .35));
    }
    if (baila !== null) { // brazos al ritmo (baila = pulsos de la musica)
      const a = Math.sin(baila * Math.PI), b = Math.sin(baila * Math.PI + 2.1), E = (x, y, z) => new THREE.Euler(x, y, z);
      for (const [l, q, d] of [['L', a, 1], ['R', b, -1]]) { this.turn(K, D, o, [i[l + '_UpperArm'], i[l + '_Forearm'], i[l + '_Hand']], i[l + '_UpperArm'], E(-.75 - q * .65, 0, d * (.25 + q * .15))); this.turn(K, D, o, [i[l + '_Forearm'], i[l + '_Hand']], i[l + '_Forearm'], E(-1.05 - q * .45, 0, 0)); }
      y += Math.abs(a) * .05; h += Math.sin(baila * Math.PI * .5) * .3;
    }
    if (nada) { // crol: los brazos giran enteros alternos y las piernas baten; parado, manos que reman
      const E = (x, y = 0, z = 0) => new THREE.Euler(x, y, z), avanza = v > .4, c = avanza ? phase * .9 : t * 2.4;
      for (const [l, d] of [['L', 1], ['R', -1]]) {
        const giro = avanza ? -((c + (d > 0 ? 0 : Math.PI)) % TAU) : -.9 + Math.sin(c + (d > 0 ? 0 : Math.PI)) * .35;
        this.turn(K, D, o, [i[l + '_UpperArm'], i[l + '_Forearm'], i[l + '_Hand']], i[l + '_UpperArm'], E(giro, 0, -d * (avanza ? .15 : .7)));
        this.turn(K, D, o, [i[l + '_Thigh'], i[l + '_Calf'], i[l + '_Foot'], i[l + '_Toe0']], i[l + '_Thigh'], E(Math.sin(c * (avanza ? 3 : 1.6) + (d > 0 ? 0 : Math.PI)) * .35));
      }
      this.turn(K, D, o, [i.Head], i.Head, E(avanza ? -.85 : 0));
    }
    const s = monta ? .98 : T.h, M = this.m1.makeRotationY(h); if (roll) M.multiply(this.m2.makeRotationZ(roll)); M.scale(this.v.set(s, s, s)); M.setPosition(x, y + (fallen ? .14 : 0), z);
    if (fallen) { this.m2.makeRotationX(-Math.PI / 2 * fallen); M.multiply(this.m2); }
    if (nada) { // tumbado boca abajo girando por el pecho (parado, casi vertical), a ras de agua
      M.multiply(this.m2.makeTranslation(0, 1.15, 0)).multiply(this.m2.makeRotationX(v > .4 ? 1.22 : .22)).multiply(this.m2.makeTranslation(0, -1.15, 0));
      M.elements[13] += (v > .4 ? 0 : -.22) + Math.sin(t * 2.4) * .03;
    }
    const far = Math.abs(x - this.ex) + Math.abs(z - this.ez) > this.loDist, m = far ? K.lo : K.mesh, c = m.count++; m.setMatrixAt(c, M); m.setColorAt(c, _c.set(T.tint)); (far ? K.row2 : K.row).array[c] = row;
    const casco = sit === 'moto' || sit === 'vespa';
    if (casco) this.place('helmet', i.Head, T, M, 0, .075, .012, CAPS[look % CAPS.length]);
    else if (T.cap) { this.place('cap', i.Head, T, M, 0, .115, .018, T.cap); if (T.logo) this.place('logo', i.Head, T, M, 0, .115, .018, '#ffffff'); }
    else if (T.pelo && this.acc[T.pelo]) this.place(T.pelo, i.Head, T, M, 0, .06, 0, T.colorPelo);
    if (T.barba && this.acc[T.barba] && !fallen) this.place(T.barba, i.Head, T, M, 0, .04, 0, T.colorPelo);
    if (T.poli && !fallen) this.place(T.poli, i.Spine2 ?? i.Spine1 ?? i.Spine, T, M, 0, 0, 0, '#ffffff');
    if ((arma === 'pistola' || arma === 'escopeta') && !fallen) this.place(arma, i.R_Hand, T, M, 0, -.075, .015, '#ffffff');
    if (arma === 'cigarro' && !fallen) this.place('cigarro', i.R_Hand, T, M, 0, -.09, .02, '#ffffff');
    if (movil && !fallen && arma !== 'cigarro') this.place('movil', i.Head, T, M, -.095, .045, .02, '#ffffff');
    if (T.bag && !sit) this.place('bag', i.Pelvis, T, M, 0, .06, 0, T.bag);
  }
  // dibuja un muneco fisico: cada hueso sigue a la parte del cuerpo que le toca, sin animacion
  muneco(m, look, beach = 0, estilo = null, props = null) {
    if (this.n >= this.max) return;
    const T = this.traits(look, beach ? 1 : 0, estilo), K = T.K, row = this.n++, o = this.cur = row * this.B * 12, D = this.data, c = m.posicion();
    // el cuerpo fisico no tiene pies: se toma el tobillo de quien lo guia, pero colgado de la pierna de verdad (si no, al
    // tropezar o caer los pies se quedaban clavados en el suelo)
    const pie = {}; if (m.guia) for (const s of ['I', 'D']) { const g = m.guia.cuerpos['pierna' + s], f = m.guia.cuerpos['pie' + s], b = m.cuerpos['pierna' + s]; if (!g || !f || !b) continue; const q = mulq(b.rotation(), conj(g.q)); pie['pie' + s] = { p: suma(b.translation(), rota(q, resta(f.p, g.p))), q: mulq(q, f.q) }; }
    this.viste(K, n => pie[n] || m.cuerpos[n], D, o, c.x, c.y, c.z);
    const mesh = K.mesh, i = mesh.count++; mesh.setMatrixAt(i, _m.makeTranslation(c.x, c.y, c.z)); mesh.setColorAt(i, _c.set(T.tint)); K.row.array[i] = row;
    const bi = this.bi; _m.makeTranslation(c.x, c.y, c.z);
    if (props?.sinCabeza) { const a = o + bi.Head * 12, q = (m.cuerpos.pecho.p || m.cuerpos.pecho.translation()); D.fill(0, a, a + 12); D[a + 3] = q.x - c.x; D[a + 7] = q.y - c.y + .12; D[a + 11] = q.z - c.z; return; } // visto desde dentro: sin cabeza, que taparia la camara
    if (T.cap) { this.place('cap', bi.Head, T, _m, 0, .115, .018, T.cap); if (T.logo) this.place('logo', bi.Head, T, _m, 0, .115, .018, '#ffffff'); }
    else if (T.pelo && this.acc[T.pelo]) this.place(T.pelo, bi.Head, T, _m, 0, .06, 0, T.colorPelo);
    if (T.barba && this.acc[T.barba]) this.place(T.barba, bi.Head, T, _m, 0, .04, 0, T.colorPelo);
    if (T.poli) this.place(T.poli, bi.Spine2 ?? bi.Spine1 ?? bi.Spine, T, _m, 0, 0, 0, '#ffffff');
    if (T.bag) this.place('bag', bi.Pelvis, T, _m, 0, .06, 0, T.bag);
    if (props && !props.caido) {
      if (props.arma === 'pistola' || props.arma === 'escopeta') this.place(props.arma, bi.R_Hand, T, _m, 0, -.075, .015, '#ffffff');
      if (props.cigarro) this.place('cigarro', bi.R_Hand, T, _m, 0, -.09, .02, '#ffffff');
      else if (props.movil) this.place('movil', bi.Head, T, _m, -.095, .045, .02, '#ffffff');
    }
  }
  // a que parte pertenece cada hueso, donde esta su articulacion respecto al centro de la parte y como girar su postura base
  hueso(K, nombre, b) {
    const tabla = K.huesos || (K.huesos = {}); if (tabla[nombre]) return tabla[nombre];
    const lado = K.joints[b][0] >= 0 ? 'I' : 'D', n = nombre.replace(/^[LR]_/, '');
    const parte = n === 'Head' ? 'cabeza' : n === 'UpperArm' ? 'brazo' + lado : n === 'Forearm' || /Hand|Finger/.test(n) ? 'ante' + lado
      : n === 'Thigh' ? 'muslo' + lado : /Calf|Foot|Toe/.test(n) ? 'pierna' + lado : /Spine|Neck|Clavicle/.test(n) ? 'pecho' : 'pelvis';
    const [, centro, , , , art = centro] = PARTES[parte];
    const hijo = { UpperArm: 'Forearm', Forearm: 'Hand', Thigh: 'Calf', Calf: 'Foot' }[n], q = new THREE.Quaternion();
    const padreDir = { Hand: 'Forearm' }[n];
    const de = hijo ? [nombre, nombre.replace(n, hijo)] : padreDir ? [nombre.replace(n, padreDir), nombre] : null;
    if (de && this.bi[de[0]] != null && this.bi[de[1]] != null) { // la postura base de los brazos y piernas del modelo se lleva a colgar hacia abajo
      const a = K.joints[this.bi[de[0]]], z = K.joints[this.bi[de[1]]];
      q.setFromUnitVectors(_v.set(z[0] - a[0], z[1] - a[1], z[2] - a[2]).normalize(), _w.set(0, -1, 0));
    }
    const j = K.joints[b], base = parte === 'pelvis' || parte === 'pecho' || parte === 'cabeza';
    // tronco y cabeza: cada articulacion en su sitio relativo al centro; extremidades: en la articulacion fisica
    let en = [art[0] - centro[0], art[1] - centro[1], art[2] - centro[2]];
    if (base) en = [j[0] - centro[0], j[1] - centro[1], j[2] - centro[2]];
    else if (/Hand|Finger|Foot|Toe/.test(n)) { const largo = /Hand|Finger/.test(n) ? -.14 : -.2; en = [0, largo, /Toe/.test(n) ? .12 : 0]; }
    return (tabla[nombre] = { parte, art: en, q });
  }
  end() {
    if (this.n > 0) this.tex.needsUpdate = true;
    for (const K of this.kinds) for (const [m, r] of [[K.mesh, K.row], [K.lo, K.row2]]) {
      const on = m.count > 0 && !!m.material.map?.image;
      m.visible = on;
      if (m.count > 0) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = r.needsUpdate = true;
    }
    for (const k in this.acc) {
      const m = this.acc[k];
      m.visible = m.count > 0;
      if (m.count > 0) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }
}
