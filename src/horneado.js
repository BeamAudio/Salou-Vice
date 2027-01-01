// Luz horneada con trazado de rayos: un mapa de alturas (profundidad) de los edificios de alrededor y, a partir de el,
// una textura con la oclusion del cielo y hasta que altura llega la sombra del sol. La usan todos los materiales con luz
// (suelo, fachadas, arboles, coches, gente). Se rehace al moverse o al girar el sol, por tiras para no dar tirones.
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';

export const HORNO = { hLuz: { value: null }, hArea: { value: new THREE.Vector4(0, 0, 1, 0) }, uShadowTaps: { value: 4 }, uCalidad: { value: 0 } };
{ const t = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); t.needsUpdate = true; HORNO.hLuz.value = t; }

// todos los materiales reciben los uniforms, tengan o no su propio onBeforeCompile
const nada = function () {};
Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', {
  configurable: true,
  get() { const f = this._obc || nada; return this._con || (this._con = function (s, r) { s.uniforms.hLuz = HORNO.hLuz; s.uniforms.hArea = HORNO.hArea; s.uniforms.uShadowTaps = HORNO.uShadowTaps; s.uniforms.uCalidad = HORNO.uCalidad; s.uniforms.uMojado = CLIMA.uMojado; s.uniforms.uRel = CLIMA.uRel; s.uniforms.uCharco = CLIMA.uCharco; s.uniforms.uCharcoO = CLIMA.uCharcoO; s.uniforms.uFarolas = CLIMA.uFarolas; s.uniforms.uFarolasO = CLIMA.uFarolasO; s.uniforms.uFarolasB = CLIMA.uFarolasB; f.call(this, s, r); }); },
  set(f) { this._obc = f; this._con = null; },
});
THREE.Material.prototype.customProgramCacheKey = function () { return this._obc ? this._obc.toString() : 'plain'; };
// rotated Vogel disk PCF shadow filter tiered by quality (4 Med, 8 High, 12 Ultra)
{
  const p5 = /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \) \* radius, shadowCoord\.z \) \)[\s\S]*?\) \* 0\.2;/;
  if (p5.test(THREE.ShaderChunk.shadowmap_pars_fragment)) {
    THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
      p5,
      'float _sh = 0.0, _taps = max(1.0, uShadowTaps); int _nt = int(_taps + 0.5); for ( int _i = 0; _i < 12; _i ++ ) { if ( _i >= _nt ) break; _sh += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( _i, _nt, phi ) * radius, shadowCoord.z ) ); } shadow = _sh / _taps;'
    );
  }
}
THREE.ShaderChunk.lights_pars_begin += `
uniform sampler2D hLuz, uCharco, uFarolas; uniform vec4 hArea, uCharcoO, uFarolasO; uniform float uMojado, uRel, uFarolasB, uShadowTaps, uCalidad;
float mjH(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float mjN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mjH(i),mjH(i+vec2(1,0)),f.x),mix(mjH(i+vec2(0,1)),mjH(i+1.),f.x),f.y); }
// pendiente de la onda que deja cada gota al caer en un charco
vec2 mjOnda(vec2 p){ vec2 g=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(2.3+float(k)*.9)+float(k)*7.3, c=floor(q); vec2 d=fract(q)-.5-(vec2(mjH(c),mjH(c+3.1))-.5)*.4; float t=fract(uRel*1.4+mjH(c+9.)), r=length(d), x=(r-t*.55)*28.;
    g+=d/max(r,.01)*cos(x)*exp(-x*x*.12)*(1.-t)*(1.-t); } return g; }
`;
THREE.ShaderChunk.aomap_fragment += `
#if defined( RE_Direct )
#if defined( LAMBERT ) && NUM_DIR_LIGHTS > 0 && ! defined( USE_ALPHATEST )
  // capa especular fisica (GGX) sobre los materiales mates: rugosidad propia, sol con su sombra y cielo reflejado
  if(uCalidad>1.5){
#ifdef RUGO
    float _ru = RUGO;
#else
    float _ru = .84;
#endif
    float _lu = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722)); _ru = clamp(_ru - uMojado*.34 + (.22-_lu)*.10, .16, 1.);
    vec3 _V = normalize(vViewPosition), _Lg = directionalLights[0].direction, _Hg = normalize(_V + _Lg); float _nl = max(dot(normal,_Lg),0.), _nv = max(dot(normal,_V),.03), _nh = max(dot(normal,_Hg),0.), _vh = max(dot(_V,_Hg),0.);
    vec3 _sinS = diffuseColor.rgb * directionalLights[0].color * (_nl*.31831); float _vis = clamp(dot(reflectedLight.directDiffuse,vec3(1.))/max(dot(_sinS,vec3(1.)),1e-4),0.,1.);
    float _a = _ru*_ru, _a2 = _a*_a, _dd = _nh*_nh*(_a2-1.)+1., _D = _a2/(3.14159*_dd*_dd), _k = (_ru+1.)*(_ru+1.)*.125, _G = 1./((_nl*(1.-_k)+_k)*(_nv*(1.-_k)+_k)*4.), _F = .04+.96*pow(1.-_vh,5.);
    reflectedLight.directSpecular += directionalLights[0].color * min(_D*_G*_F*_nl*_vis, 6.);
    vec3 _Rw = reflect(-_V, normal) * mat3(viewMatrix); float _Fa = .04 + (max(1.-_ru,.04)-.04)*pow(1.-_nv,5.), _ar = smoothstep(-.35,.6,_Rw.y);
#ifdef USE_FOG
    vec3 _ci = mix(vec3(.10,.095,.085), mix(fogColor*1.05, fogColor*vec3(.55,.74,1.10), clamp(_Rw.y,0.,1.)), _ar);
#else
    vec3 _ci = vec3(.35,.42,.52)*_ar;
#endif
    reflectedLight.indirectSpecular += _ci * _Fa * (1.-.72*_ru) * 1.3;
  }
#endif
  if((uMojado>.01 && uCalidad>0.5) || uFarolasO.w>0. || hArea.w>0.){
    vec3 _hp = cameraPosition - vViewPosition * mat3(viewMatrix);
    vec3 _hnRaw = geometryNormal * mat3(viewMatrix);
    float _hnl = length(_hnRaw);
    vec3 _hn = _hnl > 1e-4 ? _hnRaw / _hnl : vec3(0., 1., 0.);
    if(uMojado>.01 && uCalidad>0.5){
      float cielo = smoothstep(.75,.97,_hn.y);
      reflectedLight.directDiffuse *= 1.0 - uMojado*(.12+.18*cielo); reflectedLight.indirectDiffuse *= 1.0 - uMojado*(.12+.18*cielo);
      if(cielo>0.){
        vec2 cq = (_hp.xz-uCharcoO.xy)/uCharcoO.z; float sitio = uCharcoO.w*texture2D(uCharco,cq).r*step(0.,min(cq.x,cq.y))*step(max(cq.x,cq.y),1.);
        float forma = sitio*(.45+.7*mjN(_hp.xz*.8)+.4*mjN(_hp.xz*2.9)) * uMojado*cielo, aa = fwidth(forma)+.004;
        float cerco = smoothstep(.16,.34,forma), charco = smoothstep(.36-aa,.40+aa,forma), lejos = 1.0-smoothstep(12.,36.,length(vViewPosition));
        vec2 onda = charco>0. && lejos>0. && uMojado>.8 ? mjOnda(_hp.xz)*lejos*.6 : vec2(0.);
        vec3 V = normalize(_hp-cameraPosition), Nw = normalize(vec3(onda.x*.2,1.,onda.y*.2)), rf = reflect(V,Nw);
        float fr = .03+.97*pow(clamp(1.0-max(dot(-V,Nw),0.),0.,1.),4.);
#ifdef USE_FOG
        vec3 cieloR = fogColor;
#else
        vec3 cieloR = vec3(.45,.5,.58);
#endif
        float oscuro = 1.0 - .30*cerco - .30*charco; reflectedLight.directDiffuse *= oscuro; reflectedLight.indirectDiffuse *= oscuro;
        float alto = clamp(rf.y,0.,1.), linea = .10+.22*mjN(vec2(atan(rf.z,rf.x)*9.,3.));
        vec3 cielito = cieloR*mix(vec3(1.15), vec3(.62,.78,1.18), smoothstep(.1,.8,alto));
        vec3 ref = mix(cieloR*vec3(.34,.31,.29), cielito, smoothstep(linea-.02,linea+.02,alto));
        if(uFarolasO.w>0. && charco>0.){ vec2 gq = (_hp.xz + rf.xz/max(rf.y,.18)*4.5 - uFarolasO.xy)/uFarolasO.z; float g = texture2D(uFarolas,gq).r;
          ref += vec3(1.0,.72,.38)*g*g*uFarolasO.w*2.6; }
        float k = clamp(fr*.06*uMojado*cielo + charco*clamp(.16+fr*1.1,0.,.92), 0., 0.94);
        reflectedLight.directDiffuse *= 1.0-k; reflectedLight.indirectDiffuse *= 1.0-k;
        totalEmissiveRadiance += min(ref*(k + charco*(abs(onda.x)+abs(onda.y))*.10), vec3(6.));
      }
    }
    if(uFarolasO.w>0.){
      vec2 fq = (_hp.xz + _hn.xz*1.2 - uFarolasO.xy)/uFarolasO.z;
      float fb = step(0.,min(fq.x,fq.y))*step(max(fq.x,fq.y),1.)*(1.-smoothstep(.38,.5,max(abs(fq.x-.5),abs(fq.y-.5))));
      if(fb>0.){ vec2 f = texture2D(uFarolas, fq).rg; float encima = _hp.y - (uFarolasB + f.g*63.75);
        float v = f.r*fb*(1.-smoothstep(-.4,2.8,encima))*(.5+.5*max(_hn.y,0.));
        totalEmissiveRadiance += min(diffuseColor.rgb*vec3(1.0,.74,.40)*v*uFarolasO.w*2.35, vec3(5.));
      }
    }
    if(hArea.w>0.){
      vec2 hq = (_hp.xz + _hn.xz*1.5 - hArea.xy)/hArea.z;
      float hb = hArea.w*smoothstep(0.0, 0.07, min(min(hq.x,hq.y), min(1.0-hq.x,1.0-hq.y)));
      if(hb>0.){
        vec3 h = texture2D(hLuz, hq).rgb;
        float sol = smoothstep(-0.5, 0.5, _hp.y - h.g + 0.3), alto = clamp((_hp.y - h.b)/11.0, 0.0, 1.0), ao = mix(h.r, 1.0, alto*abs(1.0-_hn.y));
        reflectedLight.directDiffuse *= mix(1.0, sol, hb); reflectedLight.directSpecular *= mix(1.0, sol, hb); reflectedLight.indirectSpecular *= mix(1.0, ao*ao*ao, hb); // en una calle estrecha no se refleja el cielo entero
        vec3 coolShade = mix(vec3(0.90, 0.94, 1.02), vec3(1.0), sol);
        reflectedLight.indirectDiffuse *= mix(vec3(1.0), coolShade * (0.23 + 0.77 * ao * ao), hb);
#if NUM_DIR_LIGHTS > 0
        float sueloAlSol = smoothstep(-0.5, 0.5, h.b - h.g + 1.3), deLado = clamp(1.0 - _hn.y, 0.0, 1.0);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(1.0,.87,.70) * ((uCalidad > 1.5 ? .17 : .09) * sueloAlSol * deLado * exp(-max(_hp.y - h.b, 0.0)/(uCalidad > 1.5 ? 11.0 : 7.0)) * hb);
#ifndef USE_ALPHATEST
        if(uCalidad > 2.5){ // ultra: cielo azul que entra por arriba, fachadas al sol que tinen la calle y brillo rasante
          vec3 V = normalize(cameraPosition - _hp); float cara = max(dot(_hn, V), 0.0), d = length(vViewPosition), haySol = max(directionalLights[0].color.g, .0);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.42,.54,.78) * haySol * (.045 * max(_hn.y, 0.0) * ao * (1.0 - sol) * hb);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(1.0,.84,.64) * (.055 * (1.0 - sol) * (1.0 - h.r) * hb);
          float fr = pow(1.0 - cara, 5.0) * (1.0 - smoothstep(40.0, 120.0, d)); vec3 hv = normalize(V + normalize(directionalLights[0].direction * mat3(viewMatrix)));
          totalEmissiveRadiance += min(vec3(.50,.66,.92) * haySol * fr * .045 * ao + directionalLights[0].color * pow(max(dot(_hn, hv), 0.0), 42.0) * .035 * sol, vec3(1.5)); }
#endif
#endif
      }
    }
  }
#endif`;

THREE.ShaderLib.lambert.fragmentShader = THREE.ShaderLib.lambert.fragmentShader.replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', 'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;');
if (!THREE.ShaderLib.lambert.fragmentShader.includes('indirectSpecular')) console.warn('lambert sin especular');

export function creaHornero(renderer, M, tactil) {
  const cam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), esc = new THREE.Scene(); esc.add(quad); quad.frustumCulled = false;
  // cubiertas de cada edificio vistas desde arriba: su altura es el mapa de profundidad
  const roofs = new THREE.Scene(), arriba = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1), porTrozo = new Map(), lista = new Map();
  const matAlto = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { area: { value: new THREE.Vector3() } },
    vertexShader: 'uniform vec3 area; varying float y; void main(){ y=position.y; gl_Position=vec4((position.x-area.x)/area.z*2.-1., (position.z-area.y)/area.z*2.-1., 0., 1.); }',
    fragmentShader: 'varying float y; void main(){ gl_FragColor=vec4(y,0.,0.,1.); }' });
  const B = M.bld;
  for (let i = 0; i < B.N; i++) { const k = B.off[i]; if (B.off[i + 1] - k < 3) continue; const id = Math.floor(B.xy[2 * k] / 256) + ',' + Math.floor(B.xy[2 * k + 1] / 256); let l = lista.get(id); if (!l) lista.set(id, l = []); l.push(i); }
  function malla(id) {
    let m = porTrozo.get(id); if (m !== undefined) return m;
    const pos = [];
    for (const i of lista.get(id) || []) {
      const P = []; for (let k = B.off[i]; k < B.off[i + 1]; k++) P.push(new THREE.Vector2(B.xy[2 * k], B.xy[2 * k + 1]));
      const top = M.bTop(i); if (!(top > 0)) continue;
      for (const t of THREE.ShapeUtils.triangulateShape(P, [])) for (const j of t) pos.push(P[j].x, top, P[j].y);
    }
    if (!pos.length) m = null; else { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m = new THREE.Mesh(g, matAlto); m.frustumCulled = false; }
    porTrozo.set(id, m); return m;
  }
  const horno = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { alt: { value: null }, suelo: { value: null }, lado: { value: 1 }, sdir: { value: new THREE.Vector2() }, tanE: { value: 1 } },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform sampler2D alt, suelo; uniform float lado, tanE; uniform vec2 sdir; varying vec2 u;
      float H(vec2 q){ return max(texture2D(alt,q).r, texture2D(suelo,q).r); }
      void main(){
        float h0=H(u), g=texture2D(suelo,u).r, jit=fract(sin(dot(u,vec2(12.9898,78.233)))*43758.5453);
        float occ=0.;
        for(int i=0;i<8;i++){ float a=(float(i)+jit)*0.785398; vec2 d=vec2(cos(a),sin(a))/lado; float m=0., r=1.5;
          for(int j=0;j<5;j++){ m=max(m,(H(u+d*r)-h0)/r); r*=1.88; }
          occ+=m/sqrt(1.+m*m); }
        float sh=-1000., t=1.1+jit*1.0;
        for(int i=0;i<36;i++){ sh=max(sh, H(u+sdir*(t/lado)) - t*tanE); t+=1.4+t*0.075; }
        gl_FragColor=vec4(clamp(1.-occ/8.*1.18,0.,1.), sh, g, 1.);
      }` });
  const rt = (n, f = THREE.LinearFilter) => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, minFilter: f, magFilter: f, depthBuffer: false });
  let N = 0, alturas, salidas, suelo, trabajo = null, hecho = null;
  function prepara(n) {
    N = n; alturas?.dispose(); salidas?.forEach(s => s.dispose()); alturas = rt(n); salidas = [rt(n), rt(n)]; hecho = null; trabajo = null; HORNO.hArea.value.w = 0;
  }
  const SG = 193, datos = new Float32Array(SG * SG * 4);
  suelo = new THREE.DataTexture(datos, SG, SG, THREE.RGBAFormat, THREE.FloatType); suelo.internalFormat = 'RGBA16F';
  function empieza(cx, cz, lado, sun) {
    const x0 = cx - lado / 2, z0 = cz - lado / 2;
    for (let j = 0; j < SG; j++) for (let i = 0; i < SG; i++) datos[4 * (j * SG + i)] = M.H(x0 + (i + .5) / SG * lado, z0 + (j + .5) / SG * lado);
    suelo.needsUpdate = true;
    roofs.clear();
    for (let i = Math.floor(x0 / 256) - 1; i <= Math.floor((x0 + lado) / 256); i++) for (let j = Math.floor(z0 / 256) - 1; j <= Math.floor((z0 + lado) / 256); j++) { const m = malla(i + ',' + j); if (m) roofs.add(m); }
    matAlto.uniforms.area.value.set(x0, z0, lado);
    const antes = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha();
    renderer.setRenderTarget(alturas); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(roofs, arriba); renderer.setClearColor(color, a); renderer.setRenderTarget(antes);
    const l = Math.hypot(sun.x, sun.z) || 1e-3, u = horno.uniforms;
    u.alt.value = alturas.texture; u.suelo.value = suelo; u.lado.value = lado; u.sdir.value.set(sun.x / l, sun.z / l); u.tanE.value = Math.max(.08, sun.y / l);
    trabajo = { x0, z0, lado, cx, cz, sun: sun.clone(), tira: 0 };
  }
  function tira(tiras) {
    const t = trabajo, out = salidas[0], alto = Math.ceil(N / tiras), antes = renderer.getRenderTarget(), auto = renderer.autoClear;
    out.scissor.set(0, t.tira * alto, N, alto); out.scissorTest = true; quad.material = horno;
    renderer.autoClear = false; renderer.setRenderTarget(out); renderer.render(esc, cam); renderer.setRenderTarget(antes); renderer.autoClear = auto;
    if (++t.tira >= tiras) { salidas.reverse(); HORNO.hLuz.value = salidas[1].texture; HORNO.hArea.value.set(t.x0, t.z0, t.lado, 1); hecho = t; trabajo = null; }
  }
  return {
    // q: nivel grafico; aire: volando
    paso(x, z, sun, q, aire, noche) {
      const n = tactil || q < 2 ? 512 : q > 2 ? 1536 : 1024, lado = aire ? 3072 : n === 512 ? 512 : n === 1024 ? 768 : 896;
      if (q < 1) { HORNO.hArea.value.w = 0; hecho = trabajo = null; return; }
      if (n !== N) prepara(n);
      if (trabajo) tira(n > 1024 ? 16 : 8);
      else if (!hecho || hecho.lado !== lado || Math.hypot(x - hecho.cx, z - hecho.cz) > lado / 8 || hecho.sun.angleTo(sun) > .025) empieza(Math.round(x / 16) * 16, Math.round(z / 16) * 16, lado, sun);
      if (hecho) HORNO.hArea.value.w = 1 - noche * .65;
    },
    apaga() { HORNO.hArea.value.w = 0; },
    salida: () => salidas[1],
  };
}
