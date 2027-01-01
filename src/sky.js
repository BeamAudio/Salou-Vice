// Cielo, sol, mar y ciclo de dia y noche
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';
const K = [ // hora, cenit, horizonte, sol, intensidad, cielo, suelo, intensidad, noche
  [0, '#050a1e', '#1a2744', '#9db4e8', .45, '#44568a', '#a8703c', 1.35, 1],
  [5.6, '#111b44', '#4a416c', '#9db0e0', .4, '#46548a', '#a06a3c', 1.3, 1],
  [7, '#4270bd', '#ffbb8c', '#ffc287', 1.8, '#bccbee', '#8a705a', 1.15, .12],
  [10, '#1f62c4', '#b9d8ee', '#fff1dc', 3.7, '#c4dcff', '#a08f78', 1.32, 0],
  [15.5, '#2a66bc', '#d3d6cc', '#ffe6bd', 3.6, '#cadcf6', '#a68c68', 1.24, 0],
  [17.2, '#3068b8', '#e3cba4', '#ffd394', 3.2, '#ccd8f2', '#a7895f', 1.18, 0],
  [19, '#4c66a8', '#f3b78e', '#ffb273', 2.9, '#c2bcd6', '#93755f', 1.15, .06],
  [20.2, '#26346e', '#b9707a', '#d08a80', .8, '#6f70aa', '#9a6a48', 1.2, .7],
  [21.4, '#050a1e', '#1a2744', '#9db4e8', .45, '#44568a', '#a8703c', 1.35, 1],
  [24, '#050a1e', '#1a2744', '#9db4e8', .45, '#44568a', '#a8703c', 1.35, 1],
].map(k => k.map(v => typeof v === 'string' ? new THREE.Color(v) : v));
// reloj comun a todos los jugadores: 30 min reales = 1 dia, con la noche mas corta
export function autoHour() {
  const u = (Date.now() / 1000 / 1800 + .3) % 1, seg = [[0, 8], [.6, 18], [.77, 20.6], [.9, 29], [1, 32]];
  let i = 0; while (u > seg[i + 1][0]) i++;
  return (seg[i][1] + (seg[i + 1][1] - seg[i][1]) * (u - seg[i][0]) / (seg[i + 1][0] - seg[i][0])) % 24;
}
export function createSky(scene, renderer) {
  const sunDir = new THREE.Vector3(.4, .7, .5).normalize();
  const U = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sun: { value: sunDir }, night: { value: 0 }, t: { value: 0 } };
  const sun = new THREE.DirectionalLight(0xffffff, 2.5), hemi = new THREE.HemisphereLight();
  sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 450 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .45; scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.Fog(0xbcd9ee, 150, 800);
  const uNubesA = { value: null }, uNubesB = { value: null }, uFunde = { value: 0 };
  // ---- nubes "volumetricas" falsas: se recorre una capa de nube en 3D desde el suelo, con luz y sombra propias, pero en una
  // textura pequena (azimut x altura) que se rehace por franjas: cuesta muy poco y se ve con volumen
  // se pinta por franjas en una tercera textura con el MISMO instante para todas, y el cielo funde de la anterior a la ultima:
  // asi no hay costuras ni saltos, que era lo que se veia moverse mal
  const NW = 640, NH = 224, NF = 24, nubes = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(NW, NH, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
  const uCicloT = { value: 0 }, uDeriva = { value: new THREE.Vector2(13, 7) }; let tAntes = 0;
  const deriva = t => { const dt = Math.max(0, Math.min(2, t - tAntes)), v = CLIMA.uViento.value, vel = .006 + Math.min(1, v.x) * .012; tAntes = t; uDeriva.value.x += v.y * vel * dt; uDeriva.value.y += v.z * vel * dt; };
  const nubesMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { sun: U.sun, sunCol: U.sunCol, hor: U.hor, zen: U.zen, night: U.night, t: uCicloT, uDeriva, uNubes: CLIMA.uNubes },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform vec3 sun,sunCol,hor,zen; uniform float night,t,uNubes; uniform vec2 uDeriva; varying vec2 u;
    float h(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
    float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float forma(vec3 p, int o){ float s=0., a=.55; for(int i=0;i<5;i++){ if(i>=o) break; float v=n(p); s+=a*(i>1?1.-abs(v*2.-1.):v); p=p*2.31+vec3(3.1,1.7,5.3); a*=.5; } return s; }
    // densidad en un punto de la capa: base plana, cima redondeada
    float dens(vec3 p, int o){ float alt=clamp((p.y-1.)/.62,0.,1.); vec2 xz=p.xz+uDeriva;
      float mapa=n(vec3(xz*.55,t*.004))*.68+n(vec3(xz*1.35+9.,t*.006))*.32; float hay=smoothstep(.80-.55*uNubes,.98-.5*uNubes,mapa);
      if(hay<=0.) return 0.;
      float cima=.25+.75*hay; float perfil=smoothstep(0.,.09,alt)*smoothstep(cima,cima*.45,alt);
      float bultos=forma(vec3(xz.x,p.y+t*.0025,xz.y)*vec3(3.1,3.6,3.1),o);
      return clamp((hay*perfil*1.7-(1.-bultos)*.85)*2.4,0.,1.); }
    void main(){
      float az=(u.x-.5)*6.2831853, y=max(u.y*u.y,.012); vec3 d=normalize(vec3(cos(az)*sqrt(1.-y*y), y, sin(az)*sqrt(1.-y*y)));
      float t0=1./d.y, t1=min(1.62/d.y, t0+3.5), paso=(t1-t0)/24., s=t0+paso*(.25+.5*h(vec3(gl_FragCoord.xy,1.)));
      vec3 luz=normalize(vec3(sun.x, max(sun.y,.12), sun.z)); float cara=pow(max(dot(d,sun),0.),6.);
      vec3 alta=sunCol*.55+vec3(.62,.64,.68), baja=mix(zen,hor,.55)*.62+vec3(.06,.07,.10);
      vec3 col=vec3(0.); float a=0.;
      for(int i=0;i<24;i++){ vec3 p=d*s; float r=dens(p,5);
        if(r>.01){ float tapa=0.; for(int k=1;k<=3;k++) tapa+=dens(p+luz*.09*float(k*k)*.6,3); float L=exp(-tapa*1.7), alt=clamp((p.y-1.)/.62,0.,1.);
          vec3 c=mix(baja*(.75+.5*alt), alta, L) + sunCol*cara*exp(-tapa*.6)*.9;
          c=mix(c, vec3(.30,.33,.39), smoothstep(.55,1.,uNubes)*.75)*(1.-night*.85);
          float q=1.-exp(-r*paso*11.); col+=c*q*(1.-a); a+=q*(1.-a); if(a>.97) break; }
        s+=paso; }
      // lejos, las nubes se funden con la calima del horizonte
      float lejos=exp(-y*13.); col=mix(col, hor*a, lejos*.8); a*=1.-lejos*.25;
      gl_FragColor=vec4(col,a); }` });
  const nubesEscena = new THREE.Scene(), nubesCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), nubesMat); q.frustumCulled = false; nubesEscena.add(q); }
  let franja = 0, ciclo = 0, hechas = false;
  function franjaEn(rt, k) {
    rt.scissorTest = k >= 0; if (k >= 0) rt.scissor.set(Math.floor(k * NW / NF), 0, Math.ceil(NW / NF), NH);
    renderer.setRenderTarget(rt); renderer.render(nubesEscena, nubesCam);
  }
  function pintaNubes() {
    const antes = renderer.getRenderTarget(), tono = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    // sin pintado inicial de golpe (era un paron): las nubes van apareciendo franja a franja
    if (!hechas) { tAntes = U.t.value; for (const rt of nubes) { renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); } hechas = true; }
    {
      if (franja === 0) { uCicloT.value = U.t.value; deriva(U.t.value); } // todas las franjas de una vuelta, del mismo instante
      franjaEn(nubes[(ciclo + 2) % 3], franja);
      if (++franja >= NF) { franja = 0; ciclo = (ciclo + 1) % 3; }
    }
    uNubesA.value = nubes[ciclo % 3].texture; uNubesB.value = nubes[(ciclo + 1) % 3].texture; uFunde.value = franja / NF;
    renderer.setRenderTarget(antes); renderer.toneMapping = tono;
  }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, uNubes: CLIMA.uNubes, uViento: CLIMA.uViento, uNubesTex: uNubesB, uNubesAnt: uNubesA, uFunde },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 sun,hor,zen,sunCol; uniform float t,night,uNubes; uniform vec3 uViento; uniform sampler2D uNubesTex, uNubesAnt; uniform float uFunde; varying vec3 d;
    float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    float fbm(vec2 p, int o){ float s=0., a=.5, t=0.; mat2 R=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ if(i>=o) break; s+=a*n(p); t+=a; a*=.52; p=R*p+1.7; } return s/t; }
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float s=max(dot(v,sun),0.), dia=1.-night;
      // atmosfera: degradado, calima del horizonte mas calida hacia el sol, y halo
      vec3 c=mix(hor, zen, pow(y,0.42));
      c=mix(c, mix(hor*1.06+0.02, sunCol*.8+hor*.3, pow(s,3.)*.7), exp(-y*11.)*.65);
      c+=sunCol*(pow(s,8.)*0.16+pow(s,64.)*0.30)*dia;
      float tapa=smoothstep(.45,1.,uNubes);
      // nubes: ya calculadas por direccion en una textura (color premultiplicado y cobertura)
      vec2 dir=normalize(v.xz+vec2(1e-5)); vec2 nu=vec2(atan(dir.y,dir.x)/6.2831853+.5, sqrt(y)); vec4 nb=mix(texture2D(uNubesAnt,nu), texture2D(uNubesTex,nu), uFunde);
      float cl=nb.a*smoothstep(.0,.06,v.y);
      c=mix(c, vec3(.30,.33,.39)*(1.-night*.75), tapa*.55);
      c=c*(1.-cl)+nb.rgb*smoothstep(.0,.06,v.y);
      c+=sunCol*(smoothstep(.99955,.99975,dot(v,sun))*9.0+pow(s,900.)*1.5)*(1.-cl*0.9)*(1.-tapa)*dia;
      vec2 sp=v.xz/(v.y+0.4)*230.; c+=vec3(step(0.9965,h(floor(sp)))*night*smoothstep(0.05,0.3,v.y)*(1.-cl)*(0.4+0.6*h(floor(sp)+3.)));
      c+=(h(gl_FragCoord.xy)-.5)/255.; // sin bandas en el degradado
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  sky.renderOrder = 900; /* se pinta despues de lo solido: solo donde de verdad se ve */ sky.frustumCulled = false; scene.add(sky);
  const WU = { ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), ...U };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, fog: true, uniforms: WU,
    vertexShader: `varying vec3 w;
    #include <fog_pars_vertex>
    void main(){ vec4 wp=modelMatrix*vec4(position,1.); w=wp.xyz; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `uniform float t,night; uniform vec3 sun,sunCol,hor,zen; varying vec3 w;
    #include <fog_pars_fragment>
    vec2 wv(vec2 p, vec2 d, float f, float s){ return d*cos(dot(p,d)*f+t*s)*f; }
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){ vec2 p=w.xz;
      vec2 g=wv(p,vec2(.8,.6),.21,1.3)*.4+wv(p,vec2(-.3,.95),.47,1.9)*.18+wv(p,vec2(.95,-.3),1.1,2.6)*.06;
      vec2 q=p*.9+t*vec2(.55,.35); g+=vec2(n(q)-n(q+vec2(.6,0.)), n(q)-n(q+vec2(0.,.6)))*.22;
      float far=clamp(length(cameraPosition-w)/650.,0.,1.);
      vec3 no=normalize(vec3(-g.x*(1.-far),1.,-g.y*(1.-far)));
      vec3 v=normalize(cameraPosition-w);
      float fr=pow(1.-max(dot(no,v),0.),4.);
      vec3 r=reflect(-v,no);
      vec3 refl=mix(hor, zen, pow(max(r.y,0.),0.5));
      vec3 c=mix(vec3(0.003,0.15,0.2)*(1.-night*0.85), refl, fr*0.82+0.06);
      c+=sunCol*pow(max(dot(r,sun),0.),260.)*(3.2-night*2.4);
      gl_FragColor=vec4(c, mix(0.76,0.98,clamp(fr*2.+far,0.,1.)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`
  }));
  sea.frustumCulled = false; scene.add(sea);
  // entorno para los reflejos de la carroceria
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 d; void main(){ float y=normalize(d).y; vec3 c = y>0. ? mix(vec3(1.1,1.0,.86), vec3(.16,.34,.72), pow(y,.45)) : mix(vec3(.5,.42,.32), vec3(.06,.055,.05), min(1.,-y*4.)); c+=vec3(1.5)*smoothstep(.93,1.,dot(normalize(d),normalize(vec3(.4,.7,.5)))); gl_FragColor=vec4(c,1.); }'
  })));
  const env = new THREE.PMREMGenerator(renderer).fromScene(es, 0, .1, 100).texture;
  const out = { sun, sunDir, hemi, env, night: 0, hour: 12 };
  out.set = hour => {
    let i = 0; while (i < K.length - 2 && hour >= K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], f = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0])));
    U.zen.value.lerpColors(a[1], b[1], f); U.hor.value.lerpColors(a[2], b[2], f); U.sunCol.value.lerpColors(a[3], b[3], f);
    const dia = 1 - (a[8] + (b[8] - a[8]) * f);
    sun.color.copy(U.sunCol.value); sun.intensity = (a[4] + (b[4] - a[4]) * f) * (1 + .22 * dia);
    hemi.color.lerpColors(a[5], b[5], f); hemi.groundColor.lerpColors(a[6], b[6], f); hemi.intensity = (a[7] + (b[7] - a[7]) * f) * (1 - .24 * dia);
    out.night = U.night.value = a[8] + (b[8] - a[8]) * f; out.hour = hour;
    scene.fog.color.copy(U.hor.value);
    const d = (hour - 6.3) / 14;
    if (d > -.01 && d < 1.01) { const an = Math.PI * Math.max(0, Math.min(1, d)); sunDir.set(Math.cos(an) * .85, Math.sin(an) * .8 + .13, .3 + Math.sin(an) * .35).normalize(); }
    else sunDir.set(-.35, .75, .45).normalize();
  };
  out.follow = (camera, T) => { pintaNubes(); sky.position.copy(camera.position); sea.position.set(camera.position.x, 0, camera.position.z); U.t.value = T; };
  return out;
}
