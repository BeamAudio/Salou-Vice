// Hierba volumetrica: capas finas sobre el terreno donde cada brizna es una columna que se afina hacia arriba. No se ven planos ni
// matas sueltas: es un manto con grosor, que cubre, se mece y se aclara en la punta. Donde crece (y con que color y altura) lo
// dice la rejilla de la hierba (src/hierba.js), que ya sabe esquivar calzadas, aceras y edificios.
import * as THREE from 'three';
export function creaCesped3D({ scene, M, hierba, capas = 14 }) {
  const { N, s: paso } = hierba, lado = N * paso, { gw, gh, hg, X0, Z0, G } = M;
  const alto = new THREE.DataTexture(hg instanceof Float32Array ? hg : Float32Array.from(hg), gw, gh, THREE.RedFormat, THREE.FloatType); alto.minFilter = alto.magFilter = THREE.NearestFilter; alto.needsUpdate = true;
  const mapa = new THREE.DataTexture(hierba.mapa, N, N, THREE.RGBAFormat); mapa.minFilter = mapa.magFilter = THREE.LinearFilter; mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping; mapa.needsUpdate = true;
  const geo = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(lado, lado, 72, 72).rotateX(-Math.PI / 2); geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('normal', base.attributes.normal); geo.instanceCount = capas;
  geo.setAttribute('capa', new THREE.InstancedBufferAttribute(Float32Array.from({ length: capas }, (_, i) => (i + 1) / capas), 1));
  const U = { uAlto: { value: alto }, uAltoO: { value: new THREE.Vector4(X0, Z0, G, 0) }, uMapa: { value: mapa }, uLado: { value: lado }, uP: { value: new THREE.Vector3() }, uT: { value: 0 } };
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = `attribute float capa; uniform sampler2D uAlto; uniform vec4 uAltoO; uniform vec3 uP; varying float vC; varying vec3 vG;
      float suelo(vec2 p){ vec2 f=clamp((p-uAltoO.xy)/uAltoO.z,vec2(0.),vec2(textureSize(uAlto,0))-1.01); ivec2 i=ivec2(f); vec2 r=f-vec2(i); float a=texelFetch(uAlto,i,0).r,b=texelFetch(uAlto,i+ivec2(1,0),0).r,c=texelFetch(uAlto,i+ivec2(0,1),0).r,d=texelFetch(uAlto,i+ivec2(1,1),0).r; return r.x+r.y<=1.?a+(b-a)*r.x+(c-a)*r.y:d+(c-d)*(1.-r.x)+(b-d)*(1.-r.y); }\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec2 _p=position.xz+uP.xz; float _h=suelo(_p); vec3 objectNormal=normalize(vec3(suelo(_p-vec2(1.,0.))-suelo(_p+vec2(1.,0.)),2.,suelo(_p-vec2(0.,1.))-suelo(_p+vec2(0.,1.))));')
      .replace('#include <begin_vertex>', 'vC=capa; vec3 transformed=vec3(_p.x,_h+capa*.17+.004,_p.y); vG=transformed;');
    s.fragmentShader = `uniform sampler2D uMapa; uniform float uLado, uT; uniform vec3 uP; varying float vC; varying vec3 vG;
      float hz(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+1.),f.x),f.y); }\n` + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 q=vG.xz; float d=distance(q,uP.xz), r=uLado*.5; vec4 mp=texture2D(uMapa,q/uLado); float hay=smoothstep(.25,.75,mp.a)*(1.-smoothstep(r*.72,r*.97,d)); if(hay<.02) discard;
      float m1=vn(q*.13), m2=vn(q*.41+7.), m3=vn(q*1.15+3.); // cesped de verdad: rodales secos, mas frescos, pisados y calvas
      float pisado=smoothstep(.62,.80,vn(q*.19+31.)*.72+m3*.28), seco=smoothstep(.50,.76,m1*.62+m2*.38), calva=smoothstep(.76,.86,vn(q*.33+57.)*.75+m3*.25);
      float largo=(.28+.72*mp.a)*hay*(.72+.55*m2)*(1.-.68*pisado)*(1.-.9*calva); // altura de la mata aqui, sobre 17 cm
      vec2 viento=vec2(sin(uT*1.7+q.x*.6+q.y*.4),cos(uT*1.3+q.y*.7))*.010*vC*vC+vec2(sin(uT*4.1+q.x*3.),0.)*.003*vC*vC;
      float tinta=0., cubre=0., pelo=0.; float gr=smoothstep(7.,22.,d);
      for(int k=0;k<2;k++){ float e=mix(k==0?92.:61.,k==0?44.:30.,gr); vec2 g=(q+viento*(k==0?1.:1.5))*e+float(k)*17.3, c=floor(g), f=fract(g)-.5; float h=hz(c), a=hz(c+7.7)*6.283; vec2 cae=vec2(cos(a),sin(a))*(h*.5+.15)*vC*vC*.55; f-=(vec2(hz(c+1.3),hz(c+4.1))-.5)*.5; f-=cae; float punta=(.35+.65*h)*largo, gro=.40*(1.-vC/max(punta,1e-3)*.86); if(vC<punta&&length(f)<gro){ cubre=1.; tinta=h; pelo=vC/max(punta,.05); } }
      if(cubre<.5) discard; vec3 col=mp.rgb*mp.rgb*1.35; col*=mix(.34,1.28,pow(pelo,.8))*(.82+.36*tinta); col=mix(col,vec3(.50,.44,.20)*mix(.5,1.1,pelo),step(.88,tinta)*.7); col=mix(col,col*vec3(1.34,1.08,.55),seco*.85); col*=.78+.42*vn(q*.24+11.); col=mix(col,col*vec3(.82,1.02,.88),smoothstep(.62,.8,vn(q*.6+77.))*.6);
      col=mix(col,vec3(.24,.18,.10)*(.8+.5*m3),pisado*.55+calva*.4);
      if(tinta>.9935&&pelo>.78&&seco<.4) col=mix(vec3(.72,.72,.66),vec3(.66,.54,.12),step(.997,tinta)); // margaritas y dientes de leon
      diffuseColor.rgb=col;`);
  };
  m.customProgramCacheKey = () => 'cesped3d-v2';
  const malla = new THREE.Mesh(geo, m); malla.frustumCulled = false; malla.receiveShadow = true; malla.visible = false; scene.add(malla);
  return { malla, update(x, y, z, t, on) { malla.visible = on && y - M.H(x, z) < 14; if (!malla.visible) return; U.uP.value.set(Math.round(x), y, Math.round(z)); U.uT.value = t % 1000; if (hierba.cambio) { mapa.needsUpdate = true; hierba.cambio = false; } } };
}
