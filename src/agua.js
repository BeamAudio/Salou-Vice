// El mar: oleaje de Gerstner (la misma formula mueve la malla y los barcos), ondas que dejan barcos y nadadores (ecuacion de
// ondas en una rejilla que sigue al jugador), profundidad real del fondo, espuma en crestas y orilla, y reflejo del cielo.
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';

// direccion, longitud de onda (m), amplitud (m): mar de verano, con marejadilla de fondo
export const OLAS = [[.80, .60, 41, .17], [.55, .835, 24, .105], [.954, -.30, 14.5, .065], [.20, .98, 8.6, .040], [-.55, .835, 5.3, .023], [.75, -.66, 3.2, .013]];
const G = 9.81, W = OLAS.map(([dx, dz, L, A]) => { const k = 2 * Math.PI / L; return { dx, dz, k, A, w: Math.sqrt(G * k), q: .62 / (k * A * OLAS.length) }; });
const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// altura de la superficie en (x, z): hondo = metros de agua; fuerza = mar de fondo segun el viento
export function ola(x, z, t, hondo = 20, fuerza = 1) {
  const a = suave(.1, 5, hondo) * fuerza; let px = x, pz = z;
  for (let i = 0; i < 2; i++) { let ox = 0, oz = 0; for (const o of W) { const c = Math.cos(o.k * (o.dx * px + o.dz * pz) - o.w * t) * o.q * o.A * a; ox += o.dx * c; oz += o.dz * c; } px = x - ox; pz = z - oz; }
  let y = 0; for (const o of W) y += Math.sin(o.k * (o.dx * px + o.dz * pz) - o.w * t) * o.A * a; return y + rompe(hondo, x, z, t) + Math.sin(t * .55) * .05 * suave(3, 0, hondo);
}
// la ola que llega a la orilla: avanza hacia donde hay menos fondo
const rompe = (d, x, z, t) => d <= 0 || d > 3.2 ? 0 : Math.max(0, Math.sin(d * 2.6 + t * 1.15 + Math.sin(x * .05) * 1.4 + Math.cos(z * .043) * 1.3)) ** 5 * .17 * suave(0, .5, d) * suave(3.2, 1.6, d);

// ondas locales: rejilla de n x n casillas de lado metros centrada en el jugador
export function creaOndas(n = 128, lado = .4) {
  let h = new Float32Array(n * n), v = new Float32Array(n * n), a = new Float32Array(n * n); let cx = 0, cz = 0, viva = 0; const c2 = .22;
  return { n, lado, get h() { return h; }, get centro() { return [cx, cz]; }, get viva() { return viva; },
    centra(x, z) { const i = Math.round((x - cx) / lado), j = Math.round((z - cz) / lado); if (Math.abs(i) < 8 && Math.abs(j) < 8) return; cx += i * lado; cz += j * lado;
      for (const T of [h, v]) { a.fill(0); for (let b = Math.max(0, -j); b < Math.min(n, n - j); b++) for (let c = Math.max(0, -i); c < Math.min(n, n - i); c++) a[b * n + c] = T[(b + j) * n + c + i]; T.set(a); } },
    toca(x, z, r, f) { const u = (x - cx) / lado + n / 2, w = (z - cz) / lado + n / 2, R = Math.max(1, r / lado); if (u < 2 || w < 2 || u > n - 3 || w > n - 3) return; viva = 1;
      for (let j = Math.max(1, Math.floor(w - R)); j <= Math.min(n - 2, w + R); j++) for (let i = Math.max(1, Math.floor(u - R)); i <= Math.min(n - 2, u + R); i++) { const d = Math.hypot(i - u, j - w) / R; if (d < 1) v[j * n + i] += f * (1 - d * d) ** 2; } },
    paso() { if (!viva) return; let m = 0; for (let j = 1; j < n - 1; j++) for (let i = 1, k = j * n + 1; i < n - 1; i++, k++) v[k] = (v[k] + (h[k - 1] + h[k + 1] + h[k - n] + h[k + n] - 4 * h[k]) * c2) * .985; for (let j = 1; j < n - 1; j++) for (let i = 1, k = j * n + 1; i < n - 1; i++, k++) { const b = Math.min(i, j, n - 1 - i, n - 1 - j); h[k] = (h[k] + v[k]) * (b < 10 ? .9 + b * .0098 : .998); const q = Math.abs(h[k]); if (q > m) m = q; if (q > .6) h[k] = Math.sign(h[k]) * .6; } if (m < .0015) { viva = 0; h.fill(0); v.fill(0); } },
    en(x, z) { const u = Math.round((x - cx) / lado + n / 2), w = Math.round((z - cz) / lado + n / 2); return u < 1 || w < 1 || u > n - 2 || w > n - 2 ? 0 : h[w * n + u]; } };
}

const GL_OLA = `
  const int NO=${W.length};
  vec4 oD[${W.length}]; vec2 oQ[${W.length}];
  void olas(){ ${W.map((o, i) => `oD[${i}]=vec4(${o.dx.toFixed(4)},${o.dz.toFixed(4)},${o.k.toFixed(5)},${o.A.toFixed(4)}); oQ[${i}]=vec2(${o.w.toFixed(5)},${o.q.toFixed(4)});`).join(' ')} }
  uniform sampler2D uFondo; uniform vec4 uFondoO; uniform float t, uFuerza;
  // metros de agua, con la misma interpolacion por triangulos que el terreno
  float hondo(vec2 p){ vec2 f=clamp((p-uFondoO.xy)/uFondoO.z,vec2(0.),vec2(textureSize(uFondo,0))-1.01); ivec2 i=ivec2(f); vec2 r=f-vec2(i);
    float a=texelFetch(uFondo,i,0).r, b=texelFetch(uFondo,i+ivec2(1,0),0).r, c=texelFetch(uFondo,i+ivec2(0,1),0).r, d=texelFetch(uFondo,i+ivec2(1,1),0).r;
    return r.x+r.y<=1. ? a+(b-a)*r.x+(c-a)*r.y : d+(c-d)*(1.-r.x)+(b-d)*(1.-r.y); }
  float rompe(float d, vec2 p){ if(d<=0.||d>3.2) return 0.; return pow(max(0.,sin(d*2.6+t*1.15+sin(p.x*.05)*1.4+cos(p.y*.043)*1.3)),5.)*.17*smoothstep(0.,.5,d)*(1.-smoothstep(1.6,3.2,d)); }`;

export function creaMar({ scene, M, env, modesta = false }) {
  const { gw, gh, hg, X0, Z0 } = M, half = new Uint16Array(gw * gh); for (let k = 0; k < half.length; k++) half[k] = THREE.DataUtils.toHalfFloat(Math.max(-60, Math.min(60, hg[k] > 12 ? -hg[k] : -M.H(X0 + k % gw * M.G, Z0 + (k / gw | 0) * M.G)))); // con las darsenas del puerto ya excavadas
  const fondo = new THREE.DataTexture(half, gw, gh, THREE.RedFormat, THREE.HalfFloatType); fondo.minFilter = fondo.magFilter = THREE.NearestFilter; fondo.needsUpdate = true;
  const ondas = creaOndas(modesta ? 96 : 128, .4), oh = new Uint16Array(ondas.n * ondas.n), tOndas = new THREE.DataTexture(oh, ondas.n, ondas.n, THREE.RedFormat, THREE.HalfFloatType); tOndas.minFilter = tOndas.magFilter = THREE.LinearFilter; tOndas.needsUpdate = true;
  // malla polar: muy fina junto a la camara y cada vez mas abierta hacia el horizonte
  const anillos = modesta ? 92 : 150, gajos = modesta ? 96 : 160, pos = [0, 0, 0], ix = []; for (let a = 1; a <= anillos; a++) { const r = .35 * a + 4600 * (a / anillos) ** 7; for (let g = 0; g < gajos; g++) { const q = (g + (a % 2) * .5) / gajos * 6.28318; pos.push(Math.sin(q) * r, 0, Math.cos(q) * r); } }
  for (let g = 0; g < gajos; g++) ix.push(0, 1 + g, 1 + (g + 1) % gajos); for (let a = 1; a < anillos; a++) for (let g = 0; g < gajos; g++) { const p = 1 + (a - 1) * gajos + g, q = 1 + (a - 1) * gajos + (g + 1) % gajos, r = p + gajos, s = q + gajos; if (a % 2) ix.push(p, r, q, q, r, s); else ix.push(p, r, s, p, s, q); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix);
  const U = { ...env.U, t: { value: 0 }, uFondo: { value: fondo }, uFondoO: { value: new THREE.Vector4(X0, Z0, M.G, 0) }, uFuerza: { value: 1 }, uOndas: { value: tOndas }, uOndasO: { value: new THREE.Vector4(0, 0, ondas.n * ondas.lado, 0) }, uFino: { value: modesta ? 0 : 1 }, uNubesCubre: CLIMA.uNubes };
  const mat = new THREE.ShaderMaterial({ transparent: true, fog: true, depthWrite: true, uniforms: U,
    vertexShader: `${GL_OLA} varying vec3 w; varying vec2 p0; varying float vA;
    #include <fog_pars_vertex>
    void main(){ olas(); vec2 p=(modelMatrix*vec4(position,1.)).xz; p0=p; float d=hondo(p), lejos=length(position.xz), a=smoothstep(.1,5.,d)*uFuerza*(1.-smoothstep(260.,900.,lejos)); vA=a; vec3 q=vec3(p.x,0.,p.y);
      for(int i=0;i<NO;i++){ float f=oD[i].z*dot(oD[i].xy,p)-oQ[i].x*t; q.xz+=oD[i].xy*(cos(f)*oQ[i].y*oD[i].w*a); q.y+=sin(f)*oD[i].w*a; }
      q.y+=rompe(d,p)+sin(t*.55)*.05*(1.-smoothstep(0.,3.,d)); w=q; vec4 mvPosition=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `${GL_OLA} uniform float night,uFino,uNubesCubre,uFunde; uniform vec3 sun,sunCol,hor,zen; uniform sampler2D uOndas,uNubesTex,uNubesAnt; uniform vec4 uOndasO; varying vec3 w; varying vec2 p0; varying float vA;
    #include <fog_pars_fragment>
    float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
    // pendiente de un campo de ruido que se mueve
    vec2 riz(vec2 p, float e){ float a=n(p); return vec2(a-n(p+vec2(e,0.)), a-n(p+vec2(0.,e)))/e; }
    vec3 cielo(vec3 r, float dist){ float y=max(r.y,0.), s=max(dot(r,sun),0.); vec3 c=mix(hor,zen,pow(y,.46)); c=mix(c,mix(hor*1.05,sunCol*.9+hor*.24,pow(s,2.5)*.78),exp(-y*9.)*(.3+.6*pow(s,3.))*.6); c+=sunCol*(pow(s,10.)*.16)*(1.-night);
      c=mix(c,vec3(.28,.32,.38)*(1.-night*.78),smoothstep(.45,1.,uNubesCubre)*.52); vec2 d=normalize(r.xz+vec2(1e-5)), nu=vec2(atan(d.y,d.x)/6.2831853+.5,sqrt(y)); vec4 nb=mix(textureLod(uNubesAnt,nu,0.),textureLod(uNubesTex,nu,0.),uFunde); float k=smoothstep(.02,.14,y); return c*(1.-nb.a*k*.85)+nb.rgb*k*.85; }
    void main(){ olas(); vec2 p=p0; float d=hondo(w.xz), dist=length(cameraPosition-w); if(d<-.35) discard; vec3 V=(cameraPosition-w)/dist;
      // normal: derivadas del oleaje, rizos de viento a tres escalas y ondas locales; lo que no cabe en un pixel pasa a rugosidad
      vec2 g=vec2(0.); float jac=1.; for(int i=0;i<NO;i++){ float k=oD[i].z, f=k*dot(oD[i].xy,p)-oQ[i].x*t, cabe=1.-smoothstep(.08,.35,dist*k/700.); g+=oD[i].xy*(k*oD[i].w*cos(f)*vA*cabe); jac-=oQ[i].y*k*oD[i].w*sin(f)*vA; }
      float v1=1.-smoothstep(50.,190.,dist), v2=1.-smoothstep(16.,70.,dist), v3=(1.-smoothstep(5.,24.,dist))*uFino, calma=.35+.65*smoothstep(0.,2.5,d);
      g+=(riz(w.xz*.55+t*vec2(.34,.22),.25)*.060*v1+riz(w.xz*.83-t*vec2(.21,.37),.25)*.050*v1+riz(w.xz*2.3+t*vec2(.55,-.31),.2)*.050*v2+riz(w.xz*6.1-t*vec2(.7,.52),.2)*.032*v3)*calma*(.6+.5*uFuerza);
      float est=0.; vec2 ou=(w.xz-uOndasO.xy)/uOndasO.z+.5; if(uOndasO.w>0.&&min(ou.x,ou.y)>.01&&max(ou.x,ou.y)<.99){ float e=1./${ondas.n}.; float a=texture2D(uOndas,ou).r, b=texture2D(uOndas,ou+vec2(e,0.)).r, c=texture2D(uOndas,ou+vec2(0.,e)).r; g+=vec2(b-a,c-a)*2.2; est=abs(a)+length(vec2(b-a,c-a))*1.4; }
      vec3 N=normalize(vec3(-g.x,1.,-g.y)); float nv=max(dot(N,V),.02), F=.02+.98*pow(1.-nv,5.)*(1.-.35*smoothstep(60.,900.,dist));
      vec3 R=reflect(-V,N); R.y=abs(R.y)+.01; R=normalize(R); vec3 refl=cielo(R,dist);
      // cuerpo de agua: fondo de arena visto a traves, que pierde primero el rojo, mas la luz que devuelve el agua
      float dia=(1.-night*.93), alto=max(sun.y,0.), luz=dia*(.35+.9*alto), camino=max(d,0.)/max(.25+.75*V.y,.25)*1.25;
      vec2 cq=w.xz-V.xz*min(d,6.)*.6; float ca=0.; if(d<7.&&dist<90.){ float a1=n(cq*.95+t*vec2(.31,.22)), a2=n(cq*1.13-t*vec2(.25,.29)); ca=pow(1.-min(abs(a1-a2)*3.6,1.),6.)*exp(-max(d,0.)*.35)*(1.-dist/90.)*dia*alto; }
      vec3 arena=vec3(.60,.53,.40)*(.82+.25*n(cq*.35))*mix(1.,.55,smoothstep(.55,.75,n(cq*.06+3.))*smoothstep(1.5,4.,d))*luz+vec3(.9,.95,.8)*ca*.55;
      vec3 abs_=exp(-vec3(.46,.115,.085)*camino), agua=arena*abs_+vec3(.010,.105,.145)*luz*(1.-exp(-camino*.16))+vec3(.012,.16,.15)*luz*(exp(-camino*.05)-exp(-camino*.5))*.75;
      float cresta=clamp(w.y*1.6,0.,1.); agua+=vec3(.02,.21,.18)*luz*cresta*pow(max(dot(-V,sun)*.5+.5,0.),3.)*.9;
      vec3 c=mix(agua,refl,F);
      // destello del sol con el reparto de un agua rizada
      float ru=mix(.055,.20,smoothstep(20.,700.,dist)); vec3 H=normalize(V+sun); float nh=max(dot(N,H),0.), al=ru*ru, D=al/(3.14159*pow(nh*nh*(al-1.)+1.,2.)); c+=sunCol*min(D*(.02+.98*pow(1.-max(dot(H,V),0.),5.))*.9,14.)*dia*(1.-.9*smoothstep(.5,1.,uNubesCubre))*step(0.,sun.y);
      // espuma: crestas que se cierran, la ola que rompe, el filo de la orilla y las estelas; con su dibujo de encaje
      float enc=n(w.xz*1.7+t*.12)*.55+n(w.xz*4.9-t*.2)*.3+n(w.xz*12.)*.15*uFino, br=rompe(d,w.xz)/.17, orilla=(1.-smoothstep(.0,.34+.16*sin(t*.55+n(w.xz*.12)*5.),d));
      float banda=smoothstep(.55,1.,sin(d*7.-t*.9+n(w.xz*.35)*5.)*.5+.5)*(1.-smoothstep(.3,1.5,d))*.55;
      float es=smoothstep(.34,.0,jac-.45+.25*(1.-uFuerza*.6))*.7+br*.95+orilla*.95+banda+smoothstep(.05,.30,est)*.9; float enc2=enc+(n(w.xz*23.)*.5+n(w.xz*41.+t*.3)*.5-.5)*.42*(1.-smoothstep(8.,45.,dist)); es=smoothstep(.40,.40+mix(.20,.52,smoothstep(8.,110.,dist)),es*(.40+enc2*1.05))*step(-.3,d)*(1.-smoothstep(250.,900.,dist)*.8);
      c=mix(c,vec3(.93,.96,.97)*(luz*.95+.05),clamp(es,0.,.92));
      float alfa=max(clamp(1.-exp(-camino*2.6),0.,1.),max(F*.9,es*.95))*smoothstep(-.34,.06,d+es*.2);
      gl_FragColor=vec4(clamp(c,vec3(0.),vec3(14.)),alfa);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }` });
  const mar = new THREE.Mesh(geo, mat); mar.frustumCulled = false; scene.remove(env.sea); scene.add(mar);
  let T = 0, acum = 0; const hondoEn = (x, z) => -M.H(x, z);
  const api = { mesh: mar, ondas, hondo: hondoEn,
    altura: (x, z) => { const d = hondoEn(x, z); return d <= -.3 ? -9 : ola(x, z, T, d, U.uFuerza.value) + (ondas.viva ? ondas.en(x, z) : 0); },
    toca: (x, z, r, f) => ondas.toca(x, z, r, f),
    cerca(x, z) { for (let b = 0; b < 8; b++) for (const r of [0, 60, 140]) if (hondoEn(x + Math.sin(b * .785) * r, z + Math.cos(b * .785) * r) > .3) return true; return false; },
    // un paso fijo de las ondas: barcos, nadador y lluvia las provocan
    fisica(dt, sim, t) {
      T = t; const p = sim.p; if ((acum += dt) < 1 / 30) return; acum %= 1 / 30;
      let cerca = false; for (let a = 0; a < 8 && !cerca; a++) for (const r of [0, 22, 45]) if (hondoEn(p.x + Math.sin(a * .785) * r, p.z + Math.cos(a * .785) * r) > .2) { cerca = true; break; } U.uOndasO.value.w = cerca ? 1 : 0; if (!cerca) return;
      ondas.centra(p.x, p.z);
      const casco = (x, z, h, v, k) => { const s = Math.sin(h), c = Math.cos(h), f = Math.min(.05, Math.abs(v) * .0045) * k; if (Math.abs(v) > .4) { ondas.toca(x + s * 2.4 * k, z + c * 2.4 * k, .9 * k, f); for (const l of [-.8, .8]) ondas.toca(x - s * 2.2 * k + c * l * k, z - c * 2.2 * k - s * l * k, .7 * k, -f * .9); } };
      if (p.mode === 'boat') casco(p.x, p.z, p.h, p.v, 1); for (const b of sim.boats) if (Math.abs(b.x - p.x) + Math.abs(b.z - p.z) < 60) casco(b.x, b.z, b.h, b.v, b.type === 'golondrina' ? 2.2 : 1); for (const { q } of sim.ajenos.values()) if (q.m === 2) casco(q.x, q.z, q.h, q.s, 1);
      if (p.swim) ondas.toca(p.x, p.z, .8, .004 + Math.min(.02, p.v * .008) * Math.sin(T * 7)); else if (p.mode === 'foot' && p.v > .5 && hondoEn(p.x, p.z) > .05) ondas.toca(p.x, p.z, .6, .010 * Math.sin(T * 9));
      if (CLIMA.lluvia > .2) for (let i = 0; i < 5; i++) ondas.toca(p.x + (Math.random() - .5) * 44, p.z + (Math.random() - .5) * 44, .5, -.012);
      ondas.paso();
    },
    dibuja(camara, t) {
      const paso = 2; mar.position.set(Math.round(camara.position.x / paso) * paso, 0, Math.round(camara.position.z / paso) * paso); U.uFuerza.value += ((.75 + (CLIMA.lluvia || 0) * .9) - U.uFuerza.value) * .01; U.t.value = T;
      if (ondas.viva && U.uOndasO.value.w) { const h = ondas.h; for (let i = 0; i < h.length; i++) oh[i] = h[i] ? THREE.DataUtils.toHalfFloat(h[i]) : 0; tOndas.needsUpdate = true; U.uOndasO.value.x = ondas.centro[0]; U.uOndasO.value.y = ondas.centro[1]; }
    } };
  return api;
}
