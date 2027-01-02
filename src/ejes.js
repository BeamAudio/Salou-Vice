// Calles reconstruidas a mano a partir de fotos hechas a pie (KartaView, CC BY-SA, solo como referencia visual) y del LiDAR del ICGC
import * as THREE from 'three';
import { photoNormal, canvasNormal } from './tex.js';
const SALOU = [-1100, -700, -420, 420];
export const EJES = {
  'Carrer de Barcelona': { hw: 3.5, park: 0, acera: 1, linea: 1, farola: 'disco', bin: 'papnegra', arbol: 'platan', tiendas: 1, gente: 1 },
  'Carrer de Ponent': { peatonal: 1, hw: 4.2, farola: 'tripode', arbol: 'magnolia', tiendas: 1, gente: 1 },
  'Carrer de València': { peatonal: 1, hw: 3.6, farola: 'tripode', arbol: 'magnolia', tiendas: 1 },
  "Carrer de l'Església": { peatonal: 1, hw: 3.2, farola: 'tripode', tiendas: 1 },
  // ejes reales verificados en data/map.bin.gz (conservan su anchura real e.hw salvo si se indica)
  'Avinguda de Carles Buïgas': { zona: [450, 380, 1350, 800], acera: 1, linea: 1, resalto: 1, farola: 'disco', bin: 'papnegra', arbol: 'platan', tiendas: 1, gente: 1 },
  'Passeig de Jaume I': { zona: [-700, 80, 420, 420], acera: 1, resalto: 1, farola: 'lampalta', bin: 'papnegra', arbol: 'palm', tiendas: 1, gente: 1 },
  'Passeig de Miramar': { zona: [-2020, 80, -660, 280], acera: 1, resalto: 1, farola: 'disco', bin: 'papnegra', arbol: 'palm', tiendas: 1, gente: 1 },
  "Avinguda del Principat d'Andorra": { zona: [300, -50, 420, 400], acera: 1, linea: 1, resalto: 1, farola: 'disco', bin: 'papnegra', arbol: 'platan', tiendas: 1, gente: 1 },
  'Avinguda de Pompeu Fabra': { zona: [660, 0, 1300, 680], acera: 1, resalto: 1, farola: 'disco', bin: 'papnegra', arbol: 'platan', tiendas: 1 },
  'Carrer de Madrid': { zona: [-120, 10, -50, 180], acera: 1, resalto: 1, farola: 'disco', bin: 'papnegra', arbol: 'platan', tiendas: 1 },
  'Carrer de Brussel·les': { zona: [360, 370, 900, 1080], acera: 1, resalto: 1, farola: 'disco', bin: 'papnegra', arbol: 'platan', tiendas: 1, gente: 1 },
  'Carrer de Saragossa': { zona: [300, -60, 790, 420], acera: 1, resalto: 1, farola: 'disco', bin: 'papnegra', arbol: 'platan', tiendas: 1, gente: 1 },
  'Passeig de Pau Casals': { zona: [3100, -1260, 3740, 1220], acera: 1, resalto: 1, farola: 'lampalta', bin: 'papnegra', arbol: 'palm', tiendas: 1, gente: 1 },
  'Avinguda de la Diputació': { zona: [-6350, 220, -1950, 1380], acera: 1, resalto: 1, farola: 'disco', bin: 'bin', arbol: 'palm' },
  'Passeig Miramar': { zona: [-6920, 1120, -6300, 1380], acera: 1, resalto: 1, farola: 'fernan', bin: 'papnegra', arbol: 'palm', tiendas: 1, gente: 1 },
};
export function ejes(M) {
  for (const e of M.E) {
    const d = EJES[M.names[e.name]]; e.eje = null; if (!d) continue;
    const x = e.p[0], z = e.p[1], Z = d.zona || SALOU;
    if (x < Z[0] || z < Z[1] || x > Z[2] || z > Z[3] || !!d.peatonal !== (e.cls === 11)) continue;
    if (!d.peatonal && e.cls >= 9) continue; // mantiene paseos y carriles bici con su geometria propia
    e.eje = d; if (d.hw) e.hw = d.hw; if (d.park === 0) e.park = 0;
  }
  // cruces de pavimento rosa: donde la calle comercial se encuentra con una peatonal
  M.rosas = []; for (const e of M.E) if (e.eje && e.eje.peatonal) for (const [n, s] of [[e.a, 0], [e.b, e.len]]) if ((M.nodes.get(n) || []).some(f => f.eje && !f.eje.peatonal)) { const q = M.at(e, s); M.rosas.push([q.x, q.z]); }
}
// fachadas conocidas: punto dentro del edificio, material, color, barandilla, tipo de vano
export const FACH = [
  { p: [-713, -36], mat: 0, tint: '#efe3c8', st: 1, rk: 1, P: 'TW' },                 // esquina de Mundo Marino y Macson: revoco crema con visera blanca
  { p: [-708, 4], mat: 0, tint: '#ece4d2', st: 1, rk: 1, P: 'WTW' },                  // Oriol P.
  { p: [-702, 21], mat: 0, tint: '#e9d9b8', st: 1, rk: 0, P: 'WTW' },
  { p: [-688, -74], mat: 1, tint: '#d9bf95', st: 1, rk: 1, P: 'WWTW' },               // ladrillo beige de la esquina del estanco
  { p: [-674, -28], mat: 0, tint: '#eceeee', st: 1, rk: 2, P: 'T', baranda: '#5d6f86' }, // bloque blanco con petos azul pizarra
  { p: [-742, 9], mat: 0, tint: '#f1ede2', st: 2, rk: 2, P: 'T' },                    // Hotel President
  { p: [-755, -31], mat: 0, tint: '#e2b765', st: 3, rk: 0, P: 'F' },                  // casa ocre de balcones de forja
  { p: [-766, 16], mat: 0, tint: '#ecd9c0', st: 1, rk: 1, P: 'WT' }, { p: [-782, -15], mat: 0, tint: '#f7f6f1', st: 1, rk: 0, P: 'WTW' }
];
// ---------------------------------------------------------------- pavimentos dibujados al detalle en el propio material (no ocupan archivo)
const RUIDO = 'float hh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }\n';
export function pavimento(tipo, nt, off, uUltra = { value: .75 }) {
  const nMap = photoNormal('pave', 2.2, 8);
  const m = new THREE.MeshLambertMaterial({ ...off, normalMap: nMap, normalScale: new THREE.Vector2(.85, .85) }); m.defines = { USE_UV: '' };
  m.onBeforeCompile = s => {
    s.uniforms.oN = { value: nt }; s.uniforms.uUltra = uUltra;
    s.vertexShader = 'varying vec3 vW; varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz; vP=uv;');
    s.fragmentShader = 'uniform sampler2D oN; uniform float uUltra; varying vec3 vW; varying vec2 vP;\n' + RUIDO + s.fragmentShader.replace('#include <map_fragment>', `vec3 _wN=vec3(0.); float _specK=1.;\n#include <map_fragment>
      float fw=max(length(fwidth(vP)),1e-4), nit=1.-smoothstep(.02,.10,fw); vec3 c; float m1=texture2D(oN,vW.xz/3.1).r-.74, m2=texture2D(oN,vW.zx/19.).r-.74, m3=texture2D(oN,vW.xz*1.7).r-.74;
      ${tipo === 'losa' ? `
      // loseta gris azulada de 40x20 con ranura central y dos hileras de piezas crema
      vec2 t=vec2(vP.y/.4,vP.x/.2); t.x+=.5*mod(floor(t.y),2.); vec2 it=floor(t), f=fract(t); float h=hh(it);
      float fila=floor(vP.x/.2), crema=(fila==5.||fila==11.||fila==17.)?step(mod(floor(vP.y/.4),2.),.5):0.;
      if(crema>.5){ f=vec2(fract(vP.y/.4),f.y); }
      vec3 az=mix(vec3(.215,.238,.258),vec3(.305,.328,.345),h); c=mix(az,vec3(.80,.745,.615)*(.92+.14*h),crema);
      vec2 b=min(f,1.-f)*vec2(.4,.2); float j=smoothstep(.0035,.0035+max(.004,fw),min(b.x,b.y)), r=smoothstep(.002,.002+max(.004,fw),abs(f.y-.5)*.2);
      c*=mix(1.,mix(.50,1.,j)*mix(.76,1.,mix(1.,r,1.-crema)),nit); c*=mix(.93,1.,nit);
      vec2 bf=f-.5, ba=abs(bf); vec2 bv=sign(bf)*smoothstep(.42,.48,ba)*(1.-smoothstep(.48,.50,ba));
      _wN += vec3(-bv.x, 0., -bv.y)*.48*nit; _specK = mix(.30, .85+.55*h, j*mix(1.,r,1.-crema));` : `
      // calzada peatonal: piezas rosadas de junta clara y ondulada; a los lados, losa gris con un borde sinuoso
      float an=vP.x, s=vP.y; float bo=vPmax*.60+vPmax*.24*sin(s*.21)+.35*sin(s*.53+1.7); float dentro=smoothstep(-.02,.02,bo-abs(an+.6*sin(s*.13)));
      vec2 q=vW.xz/.42; q+=.13*vec2(sin(q.y*3.1),sin(q.x*2.7)); q.x*=1.1547; q.y+=mod(floor(q.x),2.)*.5; vec2 iq=floor(q), fq=abs(fract(q)-.5); float hx=abs(max(fq.x*1.5+fq.y,fq.y*2.)-1.); float h=hh(iq);
      vec3 ro=mix(vec3(.545,.285,.245),vec3(.640,.375,.330),h); float oc=smoothstep(.55,.75,sin(s*.083+2.1))*step(0.,an); ro=mix(ro,mix(vec3(.70,.49,.24),vec3(.78,.58,.33),h),oc);
      float hj=1.-smoothstep(.02,.05+fw,hx); ro=mix(ro,ro*1.32+.05,hj*nit*.75);
      vec2 g=vec2(s/.6,an/.4); g.x+=.5*mod(floor(g.y),2.); vec2 fg=fract(g); vec2 bg=min(fg,1.-fg)*vec2(.6,.4); vec3 gr=mix(vec3(.50,.49,.455),vec3(.60,.585,.545),hh(floor(g)));
      gr*=mix(1.,mix(.58,1.,smoothstep(.003,.003+max(.004,fw),min(bg.x,bg.y))),nit); c=mix(gr,ro,dentro);
      float hbv=smoothstep(.015,.055,hx)*(1.-smoothstep(.055,.10,hx))*nit*dentro;
      vec2 qs=sign(fract(q)-.5); _wN += vec3(-qs.x,0.,-qs.y)*hbv*.55; _specK = mix(.85, .35, hj*dentro) + .35*h;`}
      c*=1.+.30*m1+.42*m2+.22*m3*nit; float chi=step(.985,hh(floor(vW.xz/.17)))*smoothstep(.075,.03,length(fract(vW.xz/.17)-.5)*.17)*nit; c=mix(c,c*.62,chi*.7);
      diffuseColor.rgb=c;`).replaceAll('vPmax', '4.0')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(uUltra>0.05 && dot(_wN,_wN)>1e-5){ vec3 _nn=normal+mat3(viewMatrix)*_wN; float _nl=length(_nn); if(_nl>1e-4) normal=_nn/_nl; }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
      if(uUltra>0.05){ vec3 _v=normalize(vViewPosition), _l=directionalLights[0].direction, _h=normalize(_l+_v);
        float _fr=pow(clamp(1.-max(dot(normal,_v),0.),0.,1.),4.);
        totalEmissiveRadiance += min(directionalLights[0].color * pow(max(dot(normal,_h),0.),30.) * max(dot(normal,_l),0.) * ${tipo === 'rosa' ? '0.22' : '0.18'} * (0.45 + 0.55*_fr) * clamp(_specK,0.,2.2), vec3(4.)); }
#endif`);
  };
  m.customProgramCacheKey = () => 'pav-nm-' + tipo; return m;
}
// corteza de platano de sombra: placas crema, verdosas y grises
export function cortezaPlatano() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); let sd = 7; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#a39a80'; g.fillRect(0, 0, S, S); const C = ['#c9c0a2', '#8a8a70', '#b3a988', '#77735f', '#d8d0b6', '#94906f', '#a8a07f'];
  for (let i = 0; i < 260; i++) { const x = R() * S, y = R() * S, a = 5 + R() * 15, b = 7 + R() * 24, r = R() * .7 - .35; g.fillStyle = C[R() * C.length | 0]; for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.beginPath(); g.ellipse(x + dx, y + dy, a * .5, b * .5, r, 0, 6.3); g.fill(); } }
  for (let i = 0; i < 900; i++) { g.fillStyle = R() < .5 ? 'rgba(70,64,48,.35)' : 'rgba(235,228,205,.3)'; g.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 4); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.norm = canvasNormal(cv, 2.4, 4); return t;
}
// ---------------------------------------------------------------- mobiliario de esta calle, copiado de las fotos
export function mueblesEje(P, { part, merge, Box, Cyl, Lat, Sph, T3, extr }) {
  P.disco = merge([part(Lat([[.13, 0], [.13, .1], [.085, .16], [.08, 1], [.07, 4.25], [0, 4.27]], 6), '#33383b'), part(Cyl(.092, .092, .05, 6), '#b08a3a', 0, 1.35, 0), part(Cyl(.022, .022, .5, 4), '#33383b', .2, 4.32, 0, 0, 0, Math.PI / 2 + .1), part(Lat([[0, 4.3], [.34, 4.33], [.36, 4.37], [.2, 4.45], [0, 4.48]], 8), '#3b4144', .48, 0, 0), part(Cyl(.24, .24, .012, 8), '#fff3cf', .48, 4.312, 0)]);
  P.tripode = merge([...[[-.16, .1], [.16, .1], [0, -.16]].map(([x, z]) => part(Box(.07, 5.4, .1), '#6d675d', x, 2.7, z)), part(Box(.5, .75, .38), '#6a4a38', 0, .38, 0), part(Box(.42, .5, .06), '#4f4a43', 0, 4.1, .12), part(Box(.5, .05, .36), '#6d675d', 0, 5.35, 0), part(Lat([[0, 0], [.27, .03], [.24, .14], [0, .2]], 8), '#b9bcb8', .42, 4.75, .1), part(Cyl(.2, .2, .012, 8), '#fff3cf', .42, 4.755, .1)]);
  P.papnegra = merge([part(Lat([[.24, 0], [.25, .04], [.27, .86], [.275, .9]], 8), '#26292a'), ...Array.from({ length: 6 }, (_, i) => part(Box(.026, .78, .02), '#3b3f40', Math.sin(i * 1.0472) * .265, .45, Math.cos(i * 1.0472) * .265, 0, i * 1.0472)), part(T3(.262, .022, 3, 8), '#a8843a', 0, .9, 0, Math.PI / 2), part(Cyl(.2, .2, .01, 7), '#0e0f0f', 0, .87, 0)]);
  P.bola = merge([part(Sph(.27, 7, 5), '#b5b0a5', 0, .27, 0), part(Cyl(.16, .18, .05, 6), '#9c978c', 0, .025, 0)]);
  P.macetero = merge([part(extr([[-.5, 0], [.5, 0], [.62, .82], [-.62, .82]], 1.12, .03), '#bdb8ad'), part(Box(1.06, .02, .98), '#43362a', 0, .83, 0)]);
  P.aro = merge([part(new THREE.CylinderGeometry(.78, .78, .3, 10, 1, true), '#77726a', 0, .12, 0, 0, 0, .12), part(Cyl(.75, .75, .02, 10), '#4d3f30', 0, .16, 0, 0, 0, .12)]);
  const esc = (x, z) => [part(Box(.05, 2.7, .05), '#e9e8e2', x - .18, 1.35, z), part(Box(.05, 2.7, .05), '#e9e8e2', x + .18, 1.35, z), ...[0, 1, 2, 3, 4, 5].map(i => part(Box(.34, .035, .035), '#e9e8e2', x, .3 + i * .45, z))];
  P.marco = merge([...esc(0, -1.35), ...esc(0, 1.35), part(Box(.06, .06, 2.8), '#e9e8e2', -.18, 2.68, 0), part(Box(.06, .06, 2.8), '#e9e8e2', .18, 2.68, 0), part(Box(1.5, .04, 2.9), '#d9cfb4', .55, 2.62, 0, 0, 0, -.16)]);
  const giro = (c, cc) => [part(Cyl(.22, .26, .12, 6), '#efece4', 0, .06, 0), part(Cyl(.02, .02, 1.75, 4), '#cfcabd', 0, .95, 0), ...[0, 1, 2, 3].flatMap(k => Array.from({ length: 5 }, (_, i) => { const a = i * 1.257 + k * .35; return part(Box(.1, .24, .05), cc[(i * 3 + k * 5) % cc.length], Math.sin(a) * .25, .42 + k * .38, Math.cos(a) * .25, 0, a); })), part(Cyl(.3, .3, .03, 7), c, 0, 1.86, 0)];
  P.expo = merge(giro('#7fc4b4', ['#7fc4b4', '#f2efe6', '#e98a7a', '#3a5a78', '#d9b36a', '#c9dfe0']));
  P.postales = merge([...giro('#c9302a', ['#4f8fc0', '#e8b84a', '#f3f1ea', '#c9402f', '#3f7f5a', '#e6d9b8'])]);
  const ropa = ['#2f4a6d', '#d8c9b0', '#b8434a', '#4d7f86', '#e6b7bb', '#22262a', '#93a96b', '#e9e4d6', '#c98a3c', '#5b4a7a'];
  P.perchero = merge([...[-.75, .75].flatMap(x => [part(Cyl(.018, .018, 1.55, 4), '#b9bdbf', x, .78, 0), part(Box(.04, .03, .55), '#b9bdbf', x, .03, 0)]), part(Cyl(.016, .016, 1.52, 4), '#b9bdbf', 0, 1.55, 0, 0, 0, Math.PI / 2), ...ropa.slice(0, 8).map((c, i) => part(Box(.06, .82 + i % 3 * .1, .42), c, -.64 + i * .18, 1.08 - i % 3 * .05, 0, 0, (i % 4 - 1.5) * .12))]);
  P.flotas = merge([part(Box(.9, .08, .9), '#8a6b48', 0, .1, 0), part(Cyl(.025, .025, 2.1, 4), '#d5d0c4', 0, 1.1, 0), ...[['#e8564a', .55, .35, .3], ['#37a3c9', .3, -.35, 1.6], ['#f2c53c', -.3, .3, 2.9], ['#e98bb4', -.35, -.32, 4.2], ['#6cc08a', .1, .45, 5.3], ['#f1efe8', .05, -.45, .9]].map(([c, x, z, a], i) => part(T3(.27, .085, 3, 8), c, x * .55, .55 + i * .27, z * .8, 0, a)), ...[0, 1, 2, 3].map(i => part(Cyl(.018, .018, 1.1, 4), ['#e8564a', '#f2c53c', '#37a3c9', '#6cc08a'][i], -.35 + i * .2, .65, .5, .12))]);
  P.parada = merge([...[[-1.1, -.7], [1.1, -.7], [-1.1, .7], [1.1, .7]].map(([x, z]) => part(Box(.07, 2.3, .07), '#5d4026', x, 1.15, z)), ...[0, 1, 2, 3, 4].map(i => part(Box(2.2, .14, .03), i % 2 ? '#6f4d30' : '#7c5838', 0, .22 + i * .17, -.7)), part(Box(2.2, .06, .75), '#8a6540', 0, .86, -.25), part(Box(2.6, .05, 2), '#e9d9a6', 0, 2.42, .15, .2), part(Box(2.6, .2, .03), '#dcc98f', 0, 2.12, 1.13), ...Array.from({ length: 10 }, (_, i) => part(Box(.16, .2 + i % 3 * .07, .22), ropa[i % 10], -.92 + i * .205, 1.02, -.2 + (i % 2) * .16)), ...Array.from({ length: 7 }, (_, i) => part(Box(.24, .32, .06), ['#a9743f', '#7a4c2c', '#c9a06a'][i % 3], -.88 + i * .29, 1.75, -.62))]);
  P.cono = merge([part(new THREE.ConeGeometry(.24, .95, 7), '#cf9450', 0, .72, 0, Math.PI), part(Cyl(.3, .32, .16, 7), '#6b5138', 0, .08, 0), part(Sph(.27, 7, 5), '#4f9fd0', 0, 1.32, 0), part(Sph(.24, 6, 4), '#f0cf52', .14, 1.6, .05), part(Sph(.22, 6, 4), '#eda0b8', -.13, 1.6, -.03)]);
  P.sillon = merge([part(Box(.5, .04, .46), '#23272a', 0, .44, 0), part(Box(.5, .42, .035), '#23272a', 0, .7, -.22, -.12), ...[[-.22, .2], [.22, .2], [-.22, -.2], [.22, -.2]].map(([x, z]) => part(Box(.035, .44, .035), '#2d3235', x, .22, z)), ...[-.25, .25].map(x => part(Box(.035, .035, .44), '#23272a', x, .64, 0))]);
  P.reclamo = merge([part(Box(.6, 1, .03), '#22282b', 0, .52, .14, -.2), part(Box(.6, 1, .03), '#22282b', 0, .52, -.14, .2), part(Box(.5, .8, .012), '#e8e1cf', 0, .54, .165, -.2), part(Box(.4, .12, .014), '#b5482f', 0, .8, .115, -.2)]);
  P.pizarra = merge([part(Box(.54, .92, .03), '#6f4c2f', 0, .46, .13, -.18), part(Box(.54, .92, .03), '#6f4c2f', 0, .46, -.13, .18), part(Box(.44, .70, .012), '#1d2226', 0, .50, .148, -.18), part(Box(.38, .09, .014), '#e2a32e', 0, .74, .11, -.18), ...[0, 1, 2, 3].map(i => part(Box(.32, .022, .014), '#ece7d8', 0, .60 - i * .10, .145 + i * .018, -.18))]);
  P.surf = merge([part(Box(1.1, .06, .48), '#7a5838', 0, .03, 0), part(Box(.06, .95, .06), '#7a5838', -.48, .50, -.16), part(Box(.06, .95, .06), '#7a5838', .48, .50, -.16), part(Box(1.04, .06, .06), '#7a5838', 0, .94, -.16), ...[[-.3, '#e65242', .04], [0, '#2ba8b8', -.03], [.3, '#f2be35', .05]].flatMap(([x, c, rx]) => [part(extr([[-.16, 0], [.16, 0], [.20, .85], [.12, 1.55], [0, 1.76], [-.12, 1.55], [-.20, .85]], .055, .01), c, x, .06, .02, rx), part(Box(.04, 1.4, .065), '#f7f5ee', x, .86, .02, rx)])]);
  const frIco = new THREE.IcosahedronGeometry(.085, 0);
  P.fruta = merge([part(Box(1.25, .42, .56), '#7c5636', 0, .21, 0), part(Box(1.22, .08, .26), '#8f643e', 0, .50, -.12, .25), part(Box(1.22, .08, .26), '#8f643e', 0, .74, -.18, .25), ...[[-.42, '#e87a1e', .47, .12], [-.14, '#f0cc2e', .47, .12], [.14, '#cc2e28', .47, .12], [.42, '#5a9c3a', .47, .12], [-.35, '#d6456a', .75, -.12], [0, '#f2ede0', .75, -.12], [.35, '#e88b26', .75, -.12]].flatMap(([x, c, y, z]) => [-.07, .07].map(dx => part(frIco, c, x + dx, y, z)))]);
  P.barril = merge([part(Lat([[0, 0], [.25, 0], [.31, .45], [.26, .95], [0, .96]], 8), '#7a4d2c'), part(Cyl(.29, .29, .04, 8), '#24272a', 0, .22, 0), part(Cyl(.315, .315, .04, 8), '#24272a', 0, .48, 0), part(Cyl(.28, .28, .04, 8), '#24272a', 0, .76, 0), part(Cyl(.33, .33, .035, 8), '#94613b', 0, .97, 0)]);
  P.barbero = merge([part(Cyl(.06, .06, .12, 6), '#c9cfd4', 0, 1.38, 0), part(Cyl(.05, .05, .52, 6), '#f5f4ef', 0, 1.68, 0), ...[0, 1, 2, 3].map(i => part(Box(.105, .07, .105), i % 2 ? '#c92b2b' : '#1e54a8', 0, 1.48 + i * .12, 0, .15, i * .5, .15)), part(Sph(.065, 6, 4), '#c9cfd4', 0, 1.98, 0)]);
  P.vitrina = merge([part(Cyl(.04, .05, 1.05, 5), '#2a2f33', 0, .52, 0), part(Cyl(.2, .22, .03, 6), '#2a2f33', 0, .02, 0), part(Box(.56, .42, .06), '#22262a', 0, 1.10, 0, -.32), part(Box(.48, .34, .02), '#fff2cf', 0, 1.11, .03, -.32)]);
  P.maceta = merge([part(Lat([[.15, 0], [.22, .38], [.24, .42], [0, .40]], 7), '#b35c3c'), part(Cyl(.2, .2, .04, 6), '#433326', 0, .40, 0), part(Sph(.25, 6, 4), '#4a7234', 0, .64, 0, 0, 0, 0, 1, 1.25, 1), part(Sph(.16, 5, 4), '#5f8a42', .12, .72, .08)]);
  P.buzon = merge([part(Cyl(.19, .21, .08, 7), '#2d3135', 0, .04, 0), part(Cyl(.17, .17, .98, 7), '#f2be1a', 0, .56, 0), part(Sph(.17, 7, 5), '#17488a', 0, 1.05, 0), part(Box(.24, .06, .08), '#17488a', 0, .92, .15), part(Box(.18, .025, .03), '#15181b', 0, .92, .195), part(Box(.16, .22, .02), '#f7f5ed', 0, .62, .17)]);
  P.armario = merge([part(Box(.82, .08, .38), '#4b4e50', 0, .04, 0), part(Box(.76, 1.12, .32), '#9da2a4', 0, .64, 0), part(Box(.8, .06, .35), '#858a8c', 0, 1.22, 0), ...[0, 1, 2].map(i => part(Box(.24, .03, .02), '#52575a', -.16, .32 + i * .07, .165)), part(Box(.09, .09, .015), '#e8b923', .18, .92, .165)]);
  P.biciaparc = merge([part(Box(1.5, .03, .18), '#585d60', 0, .015, 0), ...[-.52, 0, .52].flatMap(x => [part(Cyl(.024, .024, .72, 5), '#b8bfc4', x, .36, -.22), part(Cyl(.024, .024, .72, 5), '#b8bfc4', x, .36, .22), part(Box(.048, .048, .48), '#b8bfc4', x, .72, 0)])]);
}
