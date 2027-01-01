// Postproceso optimizado: oclusion ambiental ligera, Dual-Kawase bloom anti-NaN, exposicion estable, ACES/Natural/Vice
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';
export function createPost(renderer) {
  const ok = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const V = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const mk = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  // sanitiza HalfFloat (elimina NaN/Inf para evitar bloques negros en bloom/adaptacion)
  const SAFE = 'vec3 safe3(vec3 c){ return clamp(mix(c, vec3(0.), vec3(isnan(c.r),isnan(c.g),isnan(c.b))), vec3(0.), vec3(24.)); }\n';
  // Dual-Kawase bloom: 1 pasada bright + 2 bajadas + 2 subidas (mucho mas ancho y suave que 8 pasadas gaussianas)
  const bright = mk(SAFE + `uniform sampler2D t; uniform vec2 d; uniform float th; varying vec2 u;
    void main(){
      vec3 c=(safe3(texture2D(t,u+d).rgb)+safe3(texture2D(t,u-d).rgb)+safe3(texture2D(t,u+d*vec2(1,-1)).rgb)+safe3(texture2D(t,u+d*vec2(-1,1)).rgb))*.25;
      float l=max(c.r,max(c.g,c.b));
      float k=smoothstep(th, th+0.45, l)*max(l-th,0.)/max(l,1e-3);
      gl_FragColor=vec4(min(c*k,vec3(3.5)),1.);
    }`, { t: { value: null }, d: { value: new THREE.Vector2() }, th: { value: 1.0 } });
  const kdown = mk(SAFE + `uniform sampler2D t; uniform vec2 d; varying vec2 u;
    void main(){
      vec3 c=safe3(texture2D(t,u).rgb)*4.0;
      c+=safe3(texture2D(t,u+d*vec2(-1.,-1.)).rgb);
      c+=safe3(texture2D(t,u+d*vec2(1.,-1.)).rgb);
      c+=safe3(texture2D(t,u+d*vec2(-1.,1.)).rgb);
      c+=safe3(texture2D(t,u+d*vec2(1.,1.)).rgb);
      gl_FragColor=vec4(c/8.0,1.);
    }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  const kup = mk(SAFE + `uniform sampler2D t; uniform vec2 d; varying vec2 u;
    void main(){
      vec3 c=safe3(texture2D(t,u+vec2(-d.x*2.,0.)).rgb);
      c+=safe3(texture2D(t,u+vec2(d.x*2.,0.)).rgb);
      c+=safe3(texture2D(t,u+vec2(0.,-d.y*2.)).rgb);
      c+=safe3(texture2D(t,u+vec2(0.,d.y*2.)).rgb);
      c+=safe3(texture2D(t,u+vec2(-d.x,-d.y)).rgb)*2.;
      c+=safe3(texture2D(t,u+vec2(d.x,-d.y)).rgb)*2.;
      c+=safe3(texture2D(t,u+vec2(-d.x,d.y)).rgb)*2.;
      c+=safe3(texture2D(t,u+vec2(d.x,d.y)).rgb)*2.;
      gl_FragColor=vec4(c/12.0,1.);
    }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  // sombra de contacto rapida a media resolucion (6-12 muestras)
  const ao = mk(`uniform sampler2D dt; uniform vec4 P; uniform vec2 px; uniform float N; varying vec2 u;
    float lz(vec2 q){ return P.w/(texture2D(dt,q).r*2.-1.+P.z); } vec3 vp(vec2 q){ float d=lz(q); return vec3((q*2.-1.)*P.xy*d,-d); }
    void main(){ vec3 p=vp(u); float d=-p.z; if(d>72.){ gl_FragColor=vec4(1.,1.,0.,1.); return; }
      vec3 a=vp(u+vec2(px.x,0.))-p, b=p-vp(u-vec2(px.x,0.)), c=vp(u+vec2(0.,px.y))-p, e=p-vp(u-vec2(0.,px.y));
      vec3 cr=cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(e.z)?c:e); float cl=length(cr); vec3 n=cl>1e-5?cr/cl:vec3(0.,0.,1.);
      float g=fract(52.9829189*fract(dot(floor(u/px),vec2(.06711056,.00583715))))*6.2832, r=min(.95/(d*P.y*2.),.14), r2=min(4.6/(d*P.y*2.),.34), o=0., o2=0.;
      for(float i=0.;i<14.;i++){ if(i>=N) break; float t=(i+.6)/N, k=g+i*2.39996; vec3 v=vp(u+vec2(cos(k)*P.y/P.x,sin(k))*r*t)-p; float l=dot(v,v); o+=max(dot(v,n)-.01*d-.012,0.)/(l+.06)*smoothstep(3.2,.35,l); vec3 v2=vp(u+vec2(cos(k+1.1)*P.y/P.x,sin(k+1.1))*r2*t)-p; float l2=dot(v2,v2), lv=sqrt(l2)+1e-4; o2+=max(dot(v2,n)/lv-.10,0.)*smoothstep(26.,1.2,l2); }
      gl_FragColor=vec4(mix(clamp(1.-o/N*2.4,0.,1.)*clamp(1.-o2/N*1.25,.30,1.),1.,smoothstep(38.,72.,d)),d/72.,0.,1.); }`, { dt: { value: null }, P: { value: new THREE.Vector4() }, px: { value: new THREE.Vector2() }, N: { value: 6 } });
  // desenfoque separable bilateral (5 muestras en vez de 16 en cuadro)
  const aob = mk(`uniform sampler2D t; uniform vec2 d; varying vec2 u;
    void main(){ vec2 c=texture2D(t,u).rg; float s=c.r*0.30, w=0.30;
      for(int i=-2;i<=2;i++){ if(i==0) continue; vec2 q=texture2D(t,u+d*float(i)*1.2).rg; float k=exp(-abs(q.g-c.g)*72.*3.5/(1.+c.g*14.))*(abs(i)==1?0.24:0.11); s+=q.r*k; w+=k; }
      gl_FragColor=vec4(s/w,c.g,0.,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  // adaptacion de exposicion estable (16 muestras en vez de 256)
  const med = mk(SAFE + `uniform sampler2D t; varying vec2 u; void main(){ vec3 c=safe3(texture2D(t,u).rgb); gl_FragColor=vec4(log(max(dot(c,vec3(.2126,.7152,.0722)),.015)),0.,0.,1.); }`, { t: { value: null } });
  const adapta = mk(`uniform sampler2D t, antes; uniform float k; void main(){ float s=0., w=0.;
      for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec2 q=(vec2(i,j)+.5)/4.; float p=1.-.55*length(q-.5); float v=texture2D(t,q).r; if(!isnan(v)&&!isinf(v)){ s+=clamp(v,-5.,4.)*p; w+=p; } }
      float obj=w>0.?s/w:-1.8; float a=texture2D(antes,vec2(.5)).r;
      if(isnan(a)||isinf(a)||a<-50.) gl_FragColor=vec4(obj,0.,0.,1.); else gl_FragColor=vec4(mix(a,obj,k),0.,0.,1.); }`, { t: { value: null }, antes: { value: null }, k: { value: .06 } });
  // lluvia y reflejos en suelo mojado (solo corre cuando hay humedad o lluvia)
  const reflejo = mk(SAFE + `uniform sampler2D t, dt; uniform mat4 proj, iproj, mundo, vista; uniform vec2 px; uniform float uMojado, uRel, lluvia, luz; uniform vec3 niebla, uViento; uniform float uN, crece, uMar; uniform sampler2D uCharco; uniform vec4 uCharcoO; varying vec2 u;
    float H(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float N(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y); }
    vec3 ver(vec2 q){ float z=texture2D(dt,q).r; vec4 v=iproj*vec4(q*2.-1., z*2.-1., 1.); return v.xyz/v.w; }
    vec2 onda(vec2 p){ vec2 g=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(2.3+float(k)*.9)+float(k)*7.3, c=floor(q); vec2 d=fract(q)-.5-(vec2(H(c),H(c+3.1))-.5)*.4; float s=fract(uRel*1.4+H(c+9.)), r=length(d), x=(r-s*.55)*28.; g+=d/max(r,.01)*cos(x)*exp(-x*x*.12)*(1.-s)*(1.-s); } return g; }
    void main(){
      vec4 sal=vec4(0.); vec3 p=ver(u); float z=texture2D(dt,u).r, dist=z>.99999?400.:length(p);
      vec3 w=(mundo*vec4(p,1.)).xyz, cam=mundo[3].xyz;
      if(uMar>0. && z<.99999 && w.y<.34 && w.y>-.9 && dist<260.){ // el mar refleja la costa, los barcos y las rocas que se ven en pantalla
        vec3 a=ver(u+vec2(px.x*2.,0.))-p, e=ver(u+vec2(0.,px.y*2.))-p, cr=cross(a,e); float cl=length(cr); vec3 nw=cl>1e-6?normalize(mat3(mundo)*(cr/cl)):vec3(0.,1.,0.); if(nw.y<.5) nw=vec3(0.,1.,0.);
        vec3 n2=normalize(mat3(vista)*normalize(mix(vec3(0.,1.,0.),nw,.35)+vec3(N(w.xz*2.3)-.5,0.,N(w.zx*2.3+9.)-.5)*.05)), V=normalize(p), R=reflect(V,n2); float fr=.02+.98*pow(clamp(1.-max(dot(-V,n2),0.),0.,1.),5.);
        if(fr>.03){ float paso=.35+dist*.030, s=paso*(.4+H(u*731.)*.8), ant=0.; bool toca=false; vec2 q=u;
          for(int i=0;i<22;i++){ vec3 r=p+R*s; if(r.z>-.3) break; vec4 h=proj*vec4(r,1.); q=h.xy/h.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break; float dz=ver(q).z-r.z; if(dz>0.&&dz<paso*2.5+.6&&texture2D(dt,q).r<.99999){ toca=true; break; } ant=s; s+=paso; paso*=1.24; }
          if(toca){ float lo=ant, hi=s; for(int i=0;i<4;i++){ float m=(lo+hi)*.5; vec3 r=p+R*m; vec4 h=proj*vec4(r,1.); q=h.xy/h.w*.5+.5; if(ver(q).z>r.z) hi=m; else lo=m; } float bo=smoothstep(0.,.08,min(min(q.x,1.-q.x),min(q.y,1.-q.y))); sal=vec4(safe3(texture2D(t,q).rgb),fr*.82*bo*(1.-smoothstep(180.,260.,dist))); } }
      } else if(uMojado>.02 && z<.99999 && dist<65.){
        vec3 a=ver(u+vec2(px.x,0.))-p, b=p-ver(u-vec2(px.x,0.)), e=ver(u+vec2(0.,px.y))-p, f=p-ver(u-vec2(0.,px.y));
        vec3 cr=cross(abs(a.z)<abs(b.z)?a:b, abs(e.z)<abs(f.z)?e:f); float cl=length(cr);
        vec3 nw=cl>1e-5?normalize(mat3(mundo)*(cr/cl)):vec3(0.,1.,0.);
        if(nw.y>.88){
          vec2 cq=(w.xz-uCharcoO.xy)/uCharcoO.z; float sitio=uCharcoO.w*texture2D(uCharco,cq).r*step(0.,min(cq.x,cq.y))*step(max(cq.x,cq.y),1.);
          float charco=smoothstep(.30,.55,sitio*(.55+.9*N(w.xz*.9)));
          vec2 o=charco>.01 && dist<28. ? onda(w.xz)*(1.-dist/28.) : vec2(0.);
          vec3 n2=normalize(mat3(vista)*normalize(vec3(o.x*.16+(N(w.xz*9.)-.5)*.05*(1.-charco), 1., o.y*.16+(N(w.zx*9.+5.)-.5)*.05*(1.-charco))));
          vec3 V=normalize(p), R=reflect(V,n2); float fr=.03+.97*pow(clamp(1.-max(dot(-V,n2),0.),0.,1.),4.);
          float k=clamp(fr*(.06+1.1*charco),0.,.78)*uMojado*(1.-smoothstep(42.,65.,dist));
          if(k>.015){
            float paso=.16+dist*.014, s=paso*(.5+H(u*731.)), ant=0.; bool toca=false; vec2 q=u;
            for(int i=0;i<24;i++){ if(float(i)>=uN) break; vec3 r=p+R*s; if(r.z>-.3) break; vec4 h=proj*vec4(r,1.); q=h.xy/h.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break;
              float dz=ver(q).z - r.z; if(dz>0. && dz<paso*2.+.4 && texture2D(dt,q).r<.99999){ toca=true; break; } ant=s; s+=paso; paso*=crece; }
            vec3 cielo=niebla*mix(.55,1.2,clamp(reflect(normalize(w-cam),vec3(0.,1.,0.)).y*2.,0.,1.));
            if(toca){ float lo=ant, hi=s; for(int i=0;i<4;i++){ float m=(lo+hi)*.5; vec3 r=p+R*m; vec4 h=proj*vec4(r,1.); q=h.xy/h.w*.5+.5; if(ver(q).z>r.z) hi=m; else lo=m; }
              float borde=smoothstep(0.,.07,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
              vec2 v=vec2(px.x,px.y)*(1.-charco)*4.; vec3 ref=(safe3(texture2D(t,q).rgb)*2.+safe3(texture2D(t,q+v).rgb)+safe3(texture2D(t,q-v).rgb))*.25;
              sal=vec4(mix(cielo,ref,borde), k); }
            else sal=vec4(cielo, k*.55);
          }
        }
      }
      gl_FragColor=sal; }`, { uMar: { value: 0 }, t: { value: null }, dt: { value: null }, proj: { value: new THREE.Matrix4() }, iproj: { value: new THREE.Matrix4() }, mundo: { value: new THREE.Matrix4() }, vista: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, uMojado: CLIMA.uMojado, uRel: CLIMA.uRel, uViento: CLIMA.uViento, lluvia: { value: 0 }, luz: { value: 1 }, niebla: { value: new THREE.Color() }, uN: { value: 24 }, crece: { value: 1.18 }, uCharco: CLIMA.uCharco, uCharcoO: CLIMA.uCharcoO });
  const mojada = mk(SAFE + `uniform sampler2D t, dt; uniform mat4 proj, iproj, mundo, vista; uniform vec2 px; uniform float uMojado, uRel, lluvia, luz; uniform vec3 niebla, uViento; uniform sampler2D refl; uniform vec2 rpx; uniform float uMar; varying vec2 u;
    uniform float uLente, uLimpia; float h1(float n){ return fract(sin(n*127.1)*43758.5453); } vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
    // gotas quietas que nacen, crecen y se secan
    vec3 quietas(vec2 q, float e, float dens){ vec2 g=q*e, c=floor(g); vec3 n=h3(c+e); if(n.z>dens) return vec3(0.); vec2 d=fract(g)-.5-(n.xy-.5)*.6; float vida=fract(uRel*(.035+.04*n.x)+n.y), r=(.10+.20*n.x*n.x)*smoothstep(0.,.06,vida)*(1.-smoothstep(.75,1.,vida)); d.y*=.86; float l=length(d)/max(r,1e-3); return l>1.?vec3(0.):vec3(d/max(r,1e-3)*l,1.-smoothstep(.82,1.,l)); }
    // gotas que resbalan a tirones y dejan un reguero de gotitas
    vec3 resbala(vec2 q, float e, float dens){ vec2 a=vec2(e,e*.28); float col=floor(q.x*a.x), t0=uRel*(.10+.10*h1(col))+h1(col+3.)*9.; q.y+=t0; vec2 g=q*a, c=floor(g); vec3 n=h3(c+e*3.1); if(n.z>dens) return vec3(0.); vec2 f=fract(g)-vec2(.5,0.); float s=fract(uRel*.22+n.x), y=1.-(s+sin(s*6.283+sin(s*12.))*.08)*.8-.1, x=(n.x-.5)*.5+sin(q.y*34.+n.y*6.)*.05; vec2 d=(f-vec2(x,y))*vec2(1.,a.x/a.y)*.8; float l=length(d)/.14; vec3 o=l>1.?vec3(0.):vec3(d/.14*l,1.-smoothstep(.8,1.,l)); float rastro=step(y,f.y)*smoothstep(1.,y,f.y); vec2 m=vec2(f.x-x,(fract(q.y*a.y*9.)-.5)/9.*a.x/a.y*.8); float k=length(m)/(.055*rastro+1e-3); if(k<1.&&o.z<=0.) o=vec3(m/.055,(1.-smoothstep(.7,1.,k))*.8); return o; }
    // cuanto hace que paso la escobilla por aqui (segundos)
    float pasada(vec2 q, vec2 eje, out float hoja){ vec2 d=q-eje; float r=length(d), an=clamp((3.0-atan(d.y,d.x))/2.55,0.,1.), T=1.25, f=mod(uRel,T), s=.5-.5*cos(6.28318*f/T), t1=acos(clamp(1.-2.*an,-1.,1.))/6.28318*T, t2=T-t1; hoja=(1.-smoothstep(.0025,.0060,abs(an-s)*2.55*r))*step(r,.80)*step(.16,r); if(r>.93||r<.10||an<=0.||an>=1.) return 9.; return f>=t2?f-t2:f>=t1?f-t1:f+T-t2; }
    float H(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float N2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y); }
    vec3 ver(vec2 q){ float z=texture2D(dt,q).r; vec4 v=iproj*vec4(q*2.-1., z*2.-1., 1.); return v.xyz/v.w; }
    void main(){
      vec2 u1=u; float brillo=0., escoba=0.;
      if(uLente>.01 && (uLimpia<.5 || length(ver(u))>1.9 && u.x>.30)){ float as=px.y/px.x; vec2 q=vec2(u.x*as,u.y); float fuerza=1.; if(uLimpia>.5){ float h0, h9; float s0=min(pasada(q,vec2(as*.23,-.10),h0),pasada(q,vec2(as*.60,-.10),h9)); fuerza=smoothstep(.0,.85,s0); escoba=max(h0,h9); }
        vec3 o=quietas(q,uLimpia>.5?17.:9.,uLente*.55); if(o.z<=0.) o=quietas(q+.37,uLimpia>.5?31.:15.,uLente*.60); if(o.z<=0.&&uLente>.3) o=resbala(q,uLimpia>.5?9.:6.,uLente*.62);
        o.z*=fuerza; u1=clamp(u-o.xy*o.z*vec2(.055/as,.055)*(uLimpia>.5?.8:1.),.002,.998); brillo=o.z*(pow(max(0.,dot(normalize(vec3(-o.xy,.9)),normalize(vec3(-.45,.65,.6)))),22.)*.55-.13*length(o.xy)*length(o.xy)); }
      vec3 c=safe3(texture2D(t,u1).rgb), p=ver(u); float z=texture2D(dt,u).r, dist=z>.99999?400.:length(p);
      vec3 cam=mundo[3].xyz;
      if(z<.99999 && (uMojado>.02 && dist<65. || uMar>0. && dist<260. && (mundo*vec4(p,1.)).y<.34)){
        vec2 f=u/rpx-.5, b=floor(f); f-=b; vec4 s=vec4(0.); float q=0.;
        for(int i=0;i<4;i++){ vec2 o=vec2(mod(float(i),2.),floor(float(i)*.5)), v=(b+o+.5)*rpx; float e=abs(ver(v).z-p.z)/(1.+dist*.06), g=(o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y)/(.02+e*e*4.); s+=texture2D(refl,v)*g; q+=g; }
        s/=max(q,1e-4); c=mix(c,s.rgb,s.a);
      }
      if(lluvia>.02){
        vec3 dirC=normalize(mat3(mundo)*normalize(p)); float cort=N2(vec2(atan(dirC.x,dirC.z)*5.+uRel*.05*uViento.x,dirC.y*2.2-uRel*.16))*.65+N2(vec2(atan(dirC.x,dirC.z)*13.-uRel*.11,dirC.y*5.-uRel*.45))*.35; // cortinas que barre el viento
        float ext=1.-exp(-dist*lluvia*(.0026+.0052*cort)); c=mix(c, niebla*1.04, ext*(z>.99999?.55:1.));
        vec3 dir=normalize(mat3(mundo)*normalize(p)); float llano=max(length(dir.xz),.25), ang=atan(dir.x,dir.z), sube=dir.y/llano;
        float m=0.;
        for(int i=0;i<4;i++){ float D=2.6*pow(1.9,float(i)); if(D/llano>dist) break;
          float y=cam.y+sube*D, x=ang*D + y*uViento.x*uViento.y*.35;
          vec2 g=vec2(x*5.2, (y+uRel*(9.+float(i)*.45))*.72); float col=floor(g.x); g.y+=H(vec2(col,float(i)))*17.;
          float cel=floor(g.y), f=fract(g.y), r=H(vec2(col,cel)+float(i)*13.);
          if(r<lluvia*.48){ float ancho=abs(fract(g.x)-.5-(H(vec2(cel,col))-.5)*.6); m+=smoothstep(.12,0.,ancho)*smoothstep(0.,.35,f)*(1.-smoothstep(.5,.75,f))*(1.-float(i)*.13); } }
        c+=niebla*1.3*m*.030*(1.-smoothstep(.5,.95,abs(dir.y)));
      }
      c+=max(c,niebla*.5)*brillo; c=mix(c,vec3(.012),escoba*.92);
      gl_FragColor=vec4(max(c,vec3(0.)),1.); }`, { uLente: { value: 0 }, uLimpia: { value: 0 }, uMar: { value: 0 }, t: { value: null }, dt: { value: null }, proj: { value: new THREE.Matrix4() }, iproj: { value: new THREE.Matrix4() }, mundo: { value: new THREE.Matrix4() }, vista: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, uMojado: CLIMA.uMojado, uRel: CLIMA.uRel, uViento: CLIMA.uViento, lluvia: { value: 0 }, luz: { value: 1 }, niebla: { value: new THREE.Color() }, refl: { value: null }, rpx: { value: new THREE.Vector2() } });
  // LUT 3D (16x16x16 empaquetada en 256x16): look de camara de finales de los 90 / 2000s (estilo GTA IV)
  function buildCameraLUT() {
    const N = 16, data = new Uint8Array(N * N * N * 4);
    const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
    const sCurve = v => { const s = v * v * (3 - 2 * v); return v + (s - v) * .28; };
    const toeKnee = v => {
      // negro analogico ligeramente levantado y hombro suave en altas luces (sin quemar blancos)
      const lifted = 0.024 + v * 0.968;
      const comp = lifted > 0.76 ? 0.76 + (1 - Math.exp(-(lifted - 0.76) * 3.1)) * 0.24 : lifted;
      return clamp01(sCurve(comp));
    };
    for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
      let R = r / (N - 1), G = g / (N - 1), B = b / (N - 1);
      // matriz de diafonia fotografica (suaviza primarios RGB digitales)
      const mr = 0.90 * R + 0.08 * G + 0.02 * B;
      const mg = 0.04 * R + 0.92 * G + 0.04 * B;
      const mb = 0.02 * R + 0.09 * G + 0.89 * B;
      R = toeKnee(mr); G = toeKnee(mg); B = toeKnee(mb);
      // croma contenido estilo pelicula/DV 2000s: cielo menos electrico, verdes algo oliva
      const l = R * 0.2126 + G * 0.7152 + B * 0.0722;
      const satEnv = 0.76 + 0.08 * (1 - Math.abs(l * 2 - 1));
      R = l + (R - l) * satEnv; G = l + (G - l) * satEnv; B = l + (B - l) * satEnv;
      const skyMask = clamp01((B - Math.max(R, G)) * 3.2);
      R += skyMask * 0.014; G += skyMask * 0.008; B -= skyMask * 0.026;
      const foliageMask = clamp01((G - Math.max(R, B)) * 3.0);
      R += foliageMask * 0.022; G -= foliageMask * 0.010; B -= foliageMask * 0.014;
      // split toning: sombras pizarra-oliva, medios crema calidos, altas luces tungsten/marfil
      const wSh = Math.pow(1 - l, 2.2);
      const wMid = Math.exp(-Math.pow((l - 0.5) / 0.28, 2));
      const wHi = Math.max(0, Math.min(1, (l - 0.54) / 0.46));
      R += -0.010 * wSh + 0.010 * wMid + 0.018 * wHi;
      G +=  0.005 * wSh + 0.004 * wMid + 0.009 * wHi;
      B +=  0.017 * wSh - 0.008 * wMid - 0.017 * wHi;
      const idx = (g * (N * N) + b * N + r) * 4;
      data[idx] = Math.round(clamp01(R) * 255);
      data[idx + 1] = Math.round(clamp01(G) * 255);
      data[idx + 2] = Math.round(clamp01(B) * 255);
      data[idx + 3] = 255;
    }
    const t = new THREE.DataTexture(data, N * N, N, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  }
  const lutTex = buildCameraLUT();
  const fin = mk(SAFE + `uniform sampler2D t,bl,oc,ojo,lut; uniform float uLut, alto, aoK, bloom, expo, sharp, vice, fxaa, night, uTime, uCa; uniform vec3 tint; uniform sampler2D dt; uniform vec3 sol, solCol; uniform vec2 px; varying vec2 u;
    float fhash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 pbrNeutral(vec3 color){
      const float sc = 0.76, desat = 0.15;
      float x = min(color.r, min(color.g, color.b));
      float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
      color -= off;
      float peak = max(color.r, max(color.g, color.b));
      if(peak < sc) return max(color, vec3(0.));
      const float d = 1.0 - sc;
      float np = 1.0 - d * d / (peak + d - sc);
      color *= np / peak;
      float g = 1.0 - 1.0 / (desat * (peak - np) + 1.0);
      return mix(color, vec3(np), g);
    }
    vec3 lin2srgb(vec3 c){
      c = clamp(c, 0., 1.);
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
    }
    vec3 applyLut(vec3 c){
      c = clamp(c, 0., 1.);
      float blue = c.b * 15.0;
      float s0 = floor(blue), s1 = min(15.0, s0 + 1.0), f = blue - s0;
      float u0 = (s0 * 16.0 + 0.5 + c.r * 15.0) / 256.0;
      float u1 = (s1 * 16.0 + 0.5 + c.r * 15.0) / 256.0;
      float v = (0.5 + c.g * 15.0) / 16.0;
      return mix(texture2D(lut, vec2(u0, v)).rgb, texture2D(lut, vec2(u1, v)).rgb, f);
    }
    void main(){ float o=mix(1.,texture2D(oc,u).r,aoK); vec3 c0=safe3(texture2D(t,u).rgb);
      if(fxaa>0.){
        vec2 h=px*.6; vec3 W=vec3(.299,.587,.114);
        vec3 a=safe3(texture2D(t,u-h).rgb), b=safe3(texture2D(t,u+vec2(h.x,-h.y)).rgb), e=safe3(texture2D(t,u+vec2(-h.x,h.y)).rgb), f=safe3(texture2D(t,u+h).rgb);
        float la=dot(a/(1.+a),W), lb=dot(b/(1.+b),W), le=dot(e/(1.+e),W), lf=dot(f/(1.+f),W), lm=dot(c0/(1.+c0),W);
        float lo=min(lm,min(min(la,lb),min(le,lf))), hi=max(lm,max(max(la,lb),max(le,lf)));
        if(hi-lo>max(.03,hi*.11)){ vec2 d=vec2((le+lf)-(la+lb), (la+le)-(lb+lf)); d=clamp(d/(min(abs(d.x),abs(d.y))+(la+lb+le+lf)*.03+.008),-5.,5.)*px;
          vec3 m=(safe3(texture2D(t,u-d/6.).rgb)+safe3(texture2D(t,u+d/6.).rgb))*.5, n=m*.5+(safe3(texture2D(t,u-d*.5).rgb)+safe3(texture2D(t,u+d*.5).rgb))*.25; float ln=dot(n/(1.+n),W); c0=(ln<lo||ln>hi)?m:n; } }
      vec2 qc=u-.5; float r2=dot(qc,qc);
      if(uCa>0. && r2>.04){
        vec2 off=qc*px*uCa*smoothstep(.04,.35,r2);
        c0.r=mix(c0.r, safe3(texture2D(t,clamp(u+off,0.,1.)).rgb).r, .65);
        c0.b=mix(c0.b, safe3(texture2D(t,clamp(u-off,0.,1.)).rgb).b, .65);
      }
      if(sharp>0.){
        vec3 cn=safe3(texture2D(t,u+vec2(px.x,0.)).rgb), cs=safe3(texture2D(t,u-vec2(px.x,0.)).rgb), ce=safe3(texture2D(t,u+vec2(0.,px.y)).rgb), cw=safe3(texture2D(t,u-vec2(0.,px.y)).rgb);
        vec3 mn=min(c0,min(min(cn,cs),min(ce,cw))), mx=max(c0,max(max(cn,cs),max(ce,cw)));
        float amp=clamp(min(dot(mn,vec3(.333)),2.-dot(mx,vec3(.333)))/max(dot(mx,vec3(.333)),1e-3),0.,1.);
        vec3 avg=(cn+cs+ce+cw)*.25;
        c0=clamp(c0+(c0-avg)*sharp*sqrt(amp),mn*.92,mx*1.08); }
      vec3 glow=safe3(texture2D(bl,u).rgb);
      float cam2k = vice < 0.5 ? 1.0 : 0.0;
      vec3 halation = glow * vec3(1.22, 0.86, 0.66) * (0.12 + night * 0.10) * cam2k;
      vec3 c=c0*mix(vec3(o*.90,o*.93,o),vec3(1.),o) + glow*bloom*(vice>2.5?1.22:1.) + halation;
      if(sol.z>0.){ vec2 q=u, st=(sol.xy-u)/20.; float acc=0., w=1.; q+=st*fract(sin(dot(u,vec2(12.9898,78.233)))*43758.5453); for(int i=0;i<20;i++){ q+=st; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) acc+=step(.99999,texture2D(dt,q).r)*w; w*=.92; }
        c+=solCol*acc/10.*sol.z*(1.-smoothstep(.2,1.05,distance(u,sol.xy))); }
      float lum=exp(clamp(texture2D(ojo,vec2(.5)).r,-4.5,3.5));
      float ex=clamp(pow(.18/max(lum,.02),.48),.84,alto);
      c=pbrNeutral(c*expo*ex*tint);
      vec3 g=lin2srgb(c);
      float l=dot(g,vec3(.2126,.7152,.0722));
      float sat=max(g.r,max(g.g,g.b))-min(g.r,min(g.g,g.b));
      float vig=0.12;
      if(vice<0.5){
        // 0: Camara 2000 (LUT 3D 90s/early-2000s + halacion optica + grano fino de sensor/pelicula)
        g=mix(g, applyLut(g), uLut);
        float gr=(fhash(floor(u/px) + fract(uTime*13.37)*197.0) - 0.5);
        float l2=dot(g,vec3(.2126,.7152,.0722));
        g += gr * (0.020 + 0.014 * night) * (0.30 + 0.70 * (1.0 - l2 * 0.82));
        vig=0.23;
      } else if(vice<1.5){
        // 1: Natural (vibrancia sutil, sin aplastar sombras ni quemar fachadas)
        g=mix(vec3(l),g,1.0+0.09*(1.0-sat)*(1.0-night*0.45));
        g=mix(g,g*g*(3.-2.*g),.04);
        vig=0.12;
      } else if(vice<2.5){
        // 2: Calido (cine mediterraneo discreto)
        g=mix(vec3(l),g,1.0+0.09*(1.0-sat)*(1.0-night*0.45));
        float l2=dot(g,vec3(.2126,.7152,.0722));
        g=mix(vec3(l2),g,1.0+0.04*(1.0-sat));
        g+=vec3(-.008,.002,.014)*(1.-l2)*(1.-l2)+vec3(.024,.008,-.018)*smoothstep(.45,1.,l2);
        g=mix(g,g*g*(3.-2.*g),.05); vig=0.15;
      } else {
        // 3: Vice (estilizado opcional, sin saturacion doble)
        g=mix(vec3(l),g,1.0+0.09*(1.0-sat)*(1.0-night*0.45));
        float l2=dot(g,vec3(.2126,.7152,.0722)); vec3 h=mix(vec3(l2),g,1.14);
        h+=vec3(-.020,.020,.048)*(1.-l2)*(1.-l2)+vec3(.062,.016,.004)*smoothstep(.44,1.,l2)+vec3(.012,-.005,.018)*(1.-abs(l2*2.-1.));
        g=clamp(h,0.,1.); vig=0.22;
      }
      g*=1.-r2*vig; gl_FragColor=vec4(clamp(g,0.,1.),1.); }`, { t: { value: null }, lut: { value: lutTex }, uLut: { value: .88 }, ojo: { value: null }, alto: { value: 1.32 }, bl: { value: null }, oc: { value: null }, aoK: { value: 1 }, fxaa: { value: 1 }, sharp: { value: 0 }, vice: { value: 0 }, night: { value: 0 }, uTime: { value: 0 }, uCa: { value: 0 }, dt: { value: null }, sol: { value: new THREE.Vector3() }, solCol: { value: new THREE.Color(1, .88, .68) }, px: { value: new THREE.Vector2() }, bloom: { value: .24 }, expo: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) } });
  let rt, wt, rf, b1, b2, b3, o1, o2, lm, a1, a2, t0 = 0;
  const size = new THREE.Vector2(), v = new THREE.Vector3();
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  return {
    ok, enabled: ok,
    enEscena(fn) { const a = renderer.getRenderTarget(); renderer.setRenderTarget(this.enabled ? rt : null); try { return fn(); } finally { renderer.setRenderTarget(a); } },
    materiales: [bright, kdown, kup, ao, aob, med, adapta, reflejo, mojada, fin], escenaPase: scene, camPase: cam, quad,
    set vice(v) { fin.uniforms.vice.value = v; }, get vice() { return fin.uniforms.vice.value; },
    resize() {
      renderer.getDrawingBufferSize(size); const w = size.x | 0, h = size.y | 0;
      for (const t of [rt, wt, rf, b1, b2, b3, o1, o2, lm, a1, a2]) { t?.depthTexture?.dispose(); t?.dispose(); }
      if (!this.enabled) { rt = wt = rf = b1 = b2 = b3 = o1 = o2 = lm = a1 = a2 = null; return; }
      const nSamp = Math.min(this.muestras ?? 0, renderer.capabilities.maxSamples);
      const rtOpt = { type: THREE.HalfFloatType }; if (nSamp > 0) rtOpt.samples = nSamp;
      rt = new THREE.WebGLRenderTarget(w, h, rtOpt); rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      const k = this.aoFina && this.oclusion && w * h < 4.2e6 ? 0 : 1; o1 = new THREE.WebGLRenderTarget(Math.max(1, w >> k), Math.max(1, h >> k), { depthBuffer: false }); o2 = o1.clone();
      b1 = new THREE.WebGLRenderTarget(Math.max(1, w >> 2), Math.max(1, h >> 2), { type: THREE.HalfFloatType, depthBuffer: false });
      b2 = new THREE.WebGLRenderTarget(Math.max(1, w >> 3), Math.max(1, h >> 3), { type: THREE.HalfFloatType, depthBuffer: false });
      b3 = new THREE.WebGLRenderTarget(Math.max(1, w >> 4), Math.max(1, h >> 4), { type: THREE.HalfFloatType, depthBuffer: false });
      const chico = n => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false });
      wt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
      const mr = this.finoLluvia ? 1 : 2; rf = new THREE.WebGLRenderTarget(Math.ceil(w / mr), Math.ceil(h / mr), { type: THREE.HalfFloatType, depthBuffer: false });
      lm = chico(16); a1 = chico(1); a2 = chico(1); this.nuevo = true;
    },
    render(main, camera, night, golden, T = 0) {
      if (!this.enabled) { renderer.setRenderTarget(null); renderer.render(main, camera); return; }
      renderer.setRenderTarget(rt); renderer.render(main, camera);
      let escena = rt.texture;
      if ((CLIMA.uMojado.value > .02 || CLIMA.lluvia > .02 || this.mar) && main.fog) {
        const L = mojada.uniforms; L.t.value = rt.texture; L.dt.value = rt.depthTexture; L.proj.value.copy(camera.projectionMatrix); L.iproj.value.copy(camera.projectionMatrixInverse);
        L.mundo.value.copy(camera.matrixWorld); L.vista.value.copy(camera.matrixWorldInverse); L.px.value.set(1 / size.x, 1 / size.y); L.lluvia.value = CLIMA.lluvia; L.luz.value = 1 - night * .75; L.niebla.value.copy(main.fog.color);
        L.uMar.value = reflejo.uniforms.uMar.value = this.mar ? 1 : 0; L.uLente.value = this.lente || 0; L.uLimpia.value = this.limpia ? 1 : 0;
        if (CLIMA.uMojado.value > .02 || this.mar) {
          const Q = reflejo.uniforms; for (const k of ['t', 'dt', 'proj', 'iproj', 'mundo', 'vista', 'px', 'lluvia', 'luz', 'niebla']) Q[k].value = L[k].value;
          Q.uN.value = this.finoLluvia ? 24 : 12; Q.crece.value = this.finoLluvia ? 1.18 : 1.32; pass(reflejo, rf); L.refl.value = rf.texture; L.rpx.value.set(1 / rf.width, 1 / rf.height);
        }
        pass(mojada, wt); escena = wt.texture;
      }
      // Dual-Kawase bloom: suave, amplio y sin cajas negras (5 pasadas en vez de 9)
      bright.uniforms.t.value = escena; bright.uniforms.d.value.set(1 / size.x, 1 / size.y); bright.uniforms.th.value = 1.08 - night * .24; pass(bright, b1);
      kdown.uniforms.t.value = b1.texture; kdown.uniforms.d.value.set(1 / b1.width, 1 / b1.height); pass(kdown, b2);
      kdown.uniforms.t.value = b2.texture; kdown.uniforms.d.value.set(1 / b2.width, 1 / b2.height); pass(kdown, b3);
      kup.uniforms.t.value = b3.texture; kup.uniforms.d.value.set(.75 / b2.width, .75 / b2.height); pass(kup, b2);
      kup.uniforms.t.value = b2.texture; kup.uniforms.d.value.set(.75 / b1.width, .75 / b1.height); pass(kup, b1);
      // autoexposicion rapida y estable
      const ahora = performance.now() / 1000, dt = Math.min(.25, ahora - t0); t0 = ahora;
      if (this.nuevo) { this.nuevo = false; renderer.setRenderTarget(a1); const col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(); renderer.setClearColor(new THREE.Color(-100, 0, 0), 1); renderer.clear(); renderer.setClearColor(col, al); }
      med.uniforms.t.value = escena; pass(med, lm);
      adapta.uniforms.t.value = lm.texture; adapta.uniforms.antes.value = a1.texture; adapta.uniforms.k.value = 1 - Math.exp(-dt * 1.8); pass(adapta, a2); [a1, a2] = [a2, a1];
      // oclusion ambiental separable (solo si esta activada)
      const F = fin.uniforms;
      if (this.oclusion !== false) {
        const e = camera.projectionMatrix.elements, A = ao.uniforms; A.dt.value = rt.depthTexture; A.P.value.set(1 / e[0], 1 / e[5], e[10], e[14]); A.px.value.set(1 / o1.width, 1 / o1.height); A.N.value = this.ultra ? 13 : this.fino ? 9 : 6; pass(ao, o1);
        aob.uniforms.t.value = o1.texture; aob.uniforms.d.value.set(A.px.value.x, 0); pass(aob, o2);
        aob.uniforms.t.value = o2.texture; aob.uniforms.d.value.set(0, A.px.value.y); pass(aob, o1);
        F.oc.value = o1.texture; F.aoK.value = 1 - night * .35;
      } else {
        F.oc.value = o1.texture; F.aoK.value = 0;
      }
      const cam2k = F.vice.value < 0.5;
      F.ojo.value = a1.texture; F.alto.value = (this.ultra ? 1.62 : 1.45) - night * .2; F.uLut.value = this.ultra ? .42 : .7; // en ultra manda la luz, no el filtro de camara
      F.uTime.value = (T || ahora) % 1000;
      F.uCa.value = cam2k && (this.fino || this.ultra) ? 1.1 : 0;
      F.fxaa.value = (this.muestras ?? 0) < 4 ? 1 : 0; F.t.value = escena; F.bl.value = b1.texture; F.bloom.value = (cam2k ? .20 : .22) + night * .26; F.expo.value = 1.0 + night * .06; F.night.value = night;
      F.tint.value.set(1 + golden * .032, 1 + golden * .006, 1 - golden * .036 + night * .03); F.sharp.value = Math.max(this.ultra ? .28 : 0, this.sharp || 0); F.px.value.set(1 / size.x, 1 / size.y); F.dt.value = rt.depthTexture; F.sol.value.z = 0;
      if (this.ultra && this.rayos && this.sol && night < .5) { v.copy(this.sol).multiplyScalar(2000).add(camera.position).project(camera); if (v.z < 1 && Math.abs(v.x) < 1.6 && Math.abs(v.y) < 1.6) F.sol.value.set(v.x * .5 + .5, v.y * .5 + .5, (.14 + golden * .24) * (1 - night * 2)); }
      pass(fin, null);
    }
  };
}
