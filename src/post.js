// Postproceso: resplandor, tono calido y contraste
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';
export function createPost(renderer) {
  const ok = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const V = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const mk = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const bright = mk(`uniform sampler2D t; uniform vec2 d; uniform float th; varying vec2 u;
    void main(){ vec3 c=(texture2D(t,u+d).rgb+texture2D(t,u-d).rgb+texture2D(t,u+d*vec2(1,-1)).rgb+texture2D(t,u+d*vec2(-1,1)).rgb)*.25;
      float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(min(c*max(l-th,0.)/max(l,1e-3),vec3(4.)),1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() }, th: { value: 1 } });
  const blur = mk(`uniform sampler2D t; uniform vec2 d; varying vec2 u;
    void main(){ vec3 c=texture2D(t,u).rgb*.227; c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316; c+=(texture2D(t,u+d*3.23).rgb+texture2D(t,u-d*3.23).rgb)*.07; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  // sombra de contacto: esquinas, bajos de coche, pie de fachada (a media resolucion, con la profundidad de la escena)
  const ao = mk(`uniform sampler2D dt; uniform vec4 P; uniform vec2 px; uniform float N; varying vec2 u;
    float lz(vec2 q){ return P.w/(texture2D(dt,q).r*2.-1.+P.z); } vec3 vp(vec2 q){ float d=lz(q); return vec3((q*2.-1.)*P.xy*d,-d); }
    void main(){ vec3 p=vp(u); float d=-p.z; if(d>85.){ gl_FragColor=vec4(1.); return; }
      vec3 a=vp(u+vec2(px.x,0.))-p, b=p-vp(u-vec2(px.x,0.)), c=vp(u+vec2(0.,px.y))-p, e=p-vp(u-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(e.z)?c:e));
      float g=fract(52.9829189*fract(dot(floor(u/px),vec2(.06711056,.00583715))))*6.2832, r=min(1.15/(d*P.y*2.),.2), o=0.;
      for(float i=0.;i<24.;i++){ if(i>=N) break; float t=(i+.6)/N, k=g+i*2.39996; vec3 v=vp(u+vec2(cos(k)*P.y/P.x,sin(k))*r*t)-p; float l=dot(v,v); o+=max(dot(v,n)-.012*d-.015,0.)/(l+.06)*smoothstep(2.6,.4,l); }
      gl_FragColor=vec4(mix(clamp(1.-o/N*1.75,0.,1.),1.,smoothstep(45.,85.,d)),d/85.,0.,1.); }`, { dt: { value: null }, P: { value: new THREE.Vector4() }, px: { value: new THREE.Vector2() }, N: { value: 8 } });
  const aob = mk(`uniform sampler2D t; uniform vec2 px; varying vec2 u; void main(){ vec2 c=texture2D(t,u).rg; float s=0.,w=0.; for(float i=-1.5;i<2.;i++) for(float j=-1.5;j<2.;j++){ vec2 q=texture2D(t,u+vec2(i,j)*px).rg; float k=1./(1.+abs(q.g-c.g)*85.*6./(1.+c.g*20.)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  // adaptacion del ojo: brillo medio de la escena (logaritmico) que se acomoda poco a poco
  const med = mk(`uniform sampler2D t; varying vec2 u; void main(){ vec3 c=texture2D(t,u).rgb; gl_FragColor=vec4(log(max(dot(c,vec3(.2126,.7152,.0722)),.004)),0.,0.,1.); }`, { t: { value: null } });
  const adapta = mk(`uniform sampler2D t, antes; uniform float k; void main(){ float s=0., w=0.; for(int i=0;i<16;i++) for(int j=0;j<16;j++){ vec2 q=(vec2(i,j)+.5)/16.; float p=1.-.6*length(q-.5); s+=texture2D(t,q).r*p; w+=p; }
      float a=texture2D(antes,vec2(.5)).r; gl_FragColor=vec4(a<-50.?s/w:mix(a,s/w,k),0.,0.,1.); }`, { t: { value: null }, antes: { value: null }, k: { value: .05 } });
  // lluvia: reflejos trazados en pantalla sobre el suelo mojado, cortinas de agua por capas de profundidad y neblina
  const reflejo = mk(`uniform sampler2D t, dt; uniform mat4 proj, iproj, mundo, vista; uniform vec2 px; uniform float uMojado, uRel, lluvia, luz; uniform vec3 niebla, uViento; uniform float uN, crece; uniform sampler2D uCharco; uniform vec4 uCharcoO; varying vec2 u;
    float H(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float N(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y); }
    vec3 ver(vec2 q){ float z=texture2D(dt,q).r; vec4 v=iproj*vec4(q*2.-1., z*2.-1., 1.); return v.xyz/v.w; }
    vec2 onda(vec2 p){ vec2 g=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(2.3+float(k)*.9)+float(k)*7.3, c=floor(q); vec2 d=fract(q)-.5-(vec2(H(c),H(c+3.1))-.5)*.4; float s=fract(uRel*1.4+H(c+9.)), r=length(d), x=(r-s*.55)*28.; g+=d/max(r,.01)*cos(x)*exp(-x*x*.12)*(1.-s)*(1.-s); } return g; }
    void main(){ // se traza a la resolucion que toque (mitad en medios): sale el color reflejado y cuanto pesa
      vec4 sal=vec4(0.); vec3 p=ver(u); float z=texture2D(dt,u).r, dist=z>.99999?400.:length(p);
      vec3 w=(mundo*vec4(p,1.)).xyz, cam=mundo[3].xyz;
      if(uMojado>.02 && z<.99999 && dist<70.){
        vec3 a=ver(u+vec2(px.x,0.))-p, b=p-ver(u-vec2(px.x,0.)), e=ver(u+vec2(0.,px.y))-p, f=p-ver(u-vec2(0.,px.y));
        vec3 nv=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(e.z)<abs(f.z)?e:f)), nw=normalize(mat3(mundo)*nv);
        if(nw.y>.88){
          vec2 cq=(w.xz-uCharcoO.xy)/uCharcoO.z; float sitio=uCharcoO.w*texture2D(uCharco,cq).r*step(0.,min(cq.x,cq.y))*step(max(cq.x,cq.y),1.);
          float charco=smoothstep(.30,.55,sitio*(.55+.9*N(w.xz*.9)));
          vec2 o=charco>.01 && dist<30. ? onda(w.xz)*(1.-dist/30.) : vec2(0.);
          vec3 n2=normalize(mat3(vista)*normalize(vec3(o.x*.16+(N(w.xz*9.)-.5)*.05*(1.-charco), 1., o.y*.16+(N(w.zx*9.+5.)-.5)*.05*(1.-charco))));
          vec3 V=normalize(p), R=reflect(V,n2); float fr=.03+.97*pow(1.-max(dot(-V,n2),0.),4.);
          float k=clamp(fr*(.06+1.1*charco),0.,.8)*uMojado*(1.-smoothstep(45.,70.,dist));
          if(k>.012){
            float paso=.12+dist*.012, s=paso*(.5+H(u*731.)), ant=0.; bool toca=false; vec2 q=u;
            for(int i=0;i<40;i++){ if(float(i)>=uN) break; vec3 r=p+R*s; if(r.z>-.3) break; vec4 h=proj*vec4(r,1.); q=h.xy/h.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break;
              float dz=ver(q).z - r.z; if(dz>0. && dz<paso*2.+.4 && texture2D(dt,q).r<.99999){ toca=true; break; } ant=s; s+=paso; paso*=crece; }
            vec3 cielo=niebla*mix(.55,1.2,clamp(reflect(normalize(w-cam),vec3(0.,1.,0.)).y*2.,0.,1.));
            if(toca){ float lo=ant, hi=s; for(int i=0;i<5;i++){ float m=(lo+hi)*.5; vec3 r=p+R*m; vec4 h=proj*vec4(r,1.); q=h.xy/h.w*.5+.5; if(ver(q).z>r.z) hi=m; else lo=m; }
              float borde=smoothstep(0.,.07,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
              vec2 v=vec2(px.x,px.y)*(1.-charco)*5.; vec3 ref=(texture2D(t,q).rgb*2.+texture2D(t,q+v).rgb+texture2D(t,q-v).rgb)*.25;
              sal=vec4(mix(cielo,ref,borde), k); }
            else sal=vec4(cielo, k*.6);
          }
        }
      }
      gl_FragColor=sal; }`, { t: { value: null }, dt: { value: null }, proj: { value: new THREE.Matrix4() }, iproj: { value: new THREE.Matrix4() }, mundo: { value: new THREE.Matrix4() }, vista: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, uMojado: CLIMA.uMojado, uRel: CLIMA.uRel, uViento: CLIMA.uViento, lluvia: { value: 0 }, luz: { value: 1 }, niebla: { value: new THREE.Color() }, uN: { value: 40 }, crece: { value: 1.09 }, uCharco: CLIMA.uCharco, uCharcoO: CLIMA.uCharcoO });
  const mojada = mk(`uniform sampler2D t, dt; uniform mat4 proj, iproj, mundo, vista; uniform vec2 px; uniform float uMojado, uRel, lluvia, luz; uniform vec3 niebla, uViento; uniform sampler2D refl; uniform vec2 rpx; varying vec2 u;
    float H(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float N(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y); }
    vec3 ver(vec2 q){ float z=texture2D(dt,q).r; vec4 v=iproj*vec4(q*2.-1., z*2.-1., 1.); return v.xyz/v.w; }
    vec2 onda(vec2 p){ vec2 g=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(2.3+float(k)*.9)+float(k)*7.3, c=floor(q); vec2 d=fract(q)-.5-(vec2(H(c),H(c+3.1))-.5)*.4; float s=fract(uRel*1.4+H(c+9.)), r=length(d), x=(r-s*.55)*28.; g+=d/max(r,.01)*cos(x)*exp(-x*x*.12)*(1.-s)*(1.-s); } return g; }
    void main(){
      vec3 c=texture2D(t,u).rgb, p=ver(u); float z=texture2D(dt,u).r, dist=z>.99999?400.:length(p);
      vec3 cam=mundo[3].xyz;
      if(uMojado>.02 && z<.99999 && dist<70.){ // amplia el reflejo sin que manche los bordes: pesan mas las muestras a la misma distancia
        vec2 f=u/rpx-.5, b=floor(f); f-=b; vec4 s=vec4(0.); float q=0.;
        for(int i=0;i<4;i++){ vec2 o=vec2(mod(float(i),2.),floor(float(i)*.5)), v=(b+o+.5)*rpx; float e=abs(ver(v).z-p.z)/(1.+dist*.06), g=(o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y)/(.02+e*e*4.); s+=texture2D(refl,v)*g; q+=g; }
        s/=max(q,1e-4); c=mix(c,s.rgb,s.a);
      }
      if(lluvia>.02){
        // neblina de agua: se pierde la vista a lo lejos
        float ext=1.-exp(-dist*lluvia*.0055); c=mix(c, niebla*1.05, ext*(z>.99999?.6:1.));
        // cortinas de lluvia: capas cilindricas alrededor de la camara; lo que esta delante las tapa
        vec3 dir=normalize(mat3(mundo)*normalize(p)); float llano=max(length(dir.xz),.25), ang=atan(dir.x,dir.z), sube=dir.y/llano;
        float m=0.;
        for(int i=0;i<6;i++){ float D=2.5*pow(1.75,float(i)); if(D*1./llano>dist) break;
          float y=cam.y+sube*D, x=ang*D + y*uViento.x*uViento.y*.35;
          vec2 g=vec2(x*5.5, (y+uRel*(9.+float(i)*.4))*.75); float col=floor(g.x); g.y+=H(vec2(col,float(i)))*17.;
          float cel=floor(g.y), f=fract(g.y), r=H(vec2(col,cel)+float(i)*13.);
          if(r<lluvia*.55){ float ancho=abs(fract(g.x)-.5-(H(vec2(cel,col))-.5)*.6); m+=smoothstep(.12,0.,ancho)*smoothstep(0.,.35,f)*(1.-smoothstep(.5,.75,f))*(1.-float(i)*.11); } }
        c+=vec3(.55,.62,.72)*luz*m*.072*(1.-smoothstep(.5,.95,abs(dir.y)));
      }
      gl_FragColor=vec4(c,1.); }`, { t: { value: null }, dt: { value: null }, proj: { value: new THREE.Matrix4() }, iproj: { value: new THREE.Matrix4() }, mundo: { value: new THREE.Matrix4() }, vista: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, uMojado: CLIMA.uMojado, uRel: CLIMA.uRel, uViento: CLIMA.uViento, lluvia: { value: 0 }, luz: { value: 1 }, niebla: { value: new THREE.Color() }, refl: { value: null }, rpx: { value: new THREE.Vector2() } });
  const fin = mk(`uniform sampler2D t,bl,bl2,oc,ojo; uniform float alto; uniform float aoK; uniform float bloom,expo,sharp,vice,fxaa; uniform vec3 tint; uniform sampler2D dt; uniform vec3 sol, solCol; uniform vec2 px; varying vec2 u;
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){ float o=mix(1.,texture2D(oc,u).r,aoK); vec3 c0=texture2D(t,u).rgb;
      if(fxaa>0.){ // suaviza los bordes que quedan (hojas, cables, resolucion reducida): mezcla a lo largo del borde
        vec2 h=px*.6; vec3 W=vec3(.299,.587,.114);
        vec3 a=texture2D(t,u-h).rgb, b=texture2D(t,u+vec2(h.x,-h.y)).rgb, e=texture2D(t,u+vec2(-h.x,h.y)).rgb, f=texture2D(t,u+h).rgb;
        float la=dot(a/(1.+a),W), lb=dot(b/(1.+b),W), le=dot(e/(1.+e),W), lf=dot(f/(1.+f),W), lm=dot(c0/(1.+c0),W);
        float lo=min(lm,min(min(la,lb),min(le,lf))), hi=max(lm,max(max(la,lb),max(le,lf)));
        if(hi-lo>max(.03,hi*.11)){ vec2 d=vec2((le+lf)-(la+lb), (la+le)-(lb+lf)); d=clamp(d/(min(abs(d.x),abs(d.y))+(la+lb+le+lf)*.03+.008),-6.,6.)*px;
          vec3 m=(texture2D(t,u-d/6.).rgb+texture2D(t,u+d/6.).rgb)*.5, n=m*.5+(texture2D(t,u-d*.5).rgb+texture2D(t,u+d*.5).rgb)*.25; float ln=dot(n/(1.+n),W); c0=(ln<lo||ln>hi)?m:n; } }
      if(sharp>0.){ vec3 n=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25; c0=clamp(c0+(c0-n)*sharp,c0*.7,c0*1.35); }
      vec3 c=c0*mix(vec3(o*.92,o*.95,o),vec3(1.),o) + (texture2D(bl,u).rgb+texture2D(bl2,u).rgb*1.3)*bloom*.6*(1.+.35*vice);
      if(sol.z>0.){ vec2 q=u, st=(sol.xy-u)/32.; float acc=0., w=1.; q+=st*fract(sin(dot(u,vec2(12.9898,78.233)))*43758.5453); for(int i=0;i<32;i++){ q+=st; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) acc+=step(.99999,texture2D(dt,q).r)*w; w*=.94; }
        c+=solCol*acc/14.*sol.z*(1.-smoothstep(.2,1.1,distance(u,sol.xy))); }
      float ex=clamp(pow(.155/exp(texture2D(ojo,vec2(.5)).r),.68),.72,alto);
      c=aces(c*expo*ex*tint);
      vec3 g=pow(c,vec3(1./2.2)); float l=dot(g,vec3(.299,.587,.114)); g=mix(vec3(l),g,1.1); g=mix(g,g*g*(3.-2.*g),.14);
      // color "Vice" (propio): sombras verde azulado, luces rosa anaranjado, medios magenta y mas saturacion, como un Miami de los 80
      if(vice>0.){ float v=dot(g,vec3(.299,.587,.114)); vec3 h=mix(vec3(v),g,1.24);
        h+=vec3(-.028,.026,.06)*(1.-v)*(1.-v)+vec3(.075,.004,.012)*smoothstep(.35,1.,v)+vec3(.042,-.018,.03)*(1.-abs(v*2.-1.));
        h.b=mix(h.b,h.b*.93+.03,smoothstep(.55,1.,v)); g=mix(g,clamp(h,0.,1.),vice); }
      vec2 q=u-.5; g*=1.-dot(q,q)*.36; gl_FragColor=vec4(g,1.); }`, { t: { value: null }, bl2: { value: null }, ojo: { value: null }, alto: { value: 1.6 }, bl: { value: null }, oc: { value: null }, aoK: { value: 1 }, fxaa: { value: 1 }, sharp: { value: 0 }, vice: { value: 0 }, dt: { value: null }, sol: { value: new THREE.Vector3() }, solCol: { value: new THREE.Color(1, .82, .55) }, px: { value: new THREE.Vector2() }, bloom: { value: .5 }, expo: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) } });
  let rt, wt, rf, b1, b2, o1, o2, c1, c2, lm, a1, a2, t0 = 0;
  const size = new THREE.Vector2(), v = new THREE.Vector3();
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  return {
    ok, enabled: ok,
    // ejecuta algo con el mismo destino con el que se dibuja la escena (los programas dependen de el)
    enEscena(fn) { const a = renderer.getRenderTarget(); renderer.setRenderTarget(this.enabled ? rt : null); try { return fn(); } finally { renderer.setRenderTarget(a); } },
    materiales: [bright, blur, ao, aob, med, adapta, reflejo, mojada, fin], escenaPase: scene, camPase: cam, quad,
    set vice(v) { fin.uniforms.vice.value = v; }, get vice() { return fin.uniforms.vice.value; },
    resize() {
      renderer.getDrawingBufferSize(size); const w = size.x | 0, h = size.y | 0;
      for (const t of [rt, wt, rf, b1, b2, o1, o2, c1, c2, lm, a1, a2]) { t?.depthTexture?.dispose(); t?.dispose(); }
      if (!this.enabled) { rt = wt = rf = b1 = b2 = o1 = o2 = c1 = c2 = lm = a1 = a2 = null; return; }
      rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Math.min(this.muestras ?? 4, renderer.capabilities.maxSamples) }); rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      const k = this.ultra && this.oclusion ? 0 : 1; o1 = new THREE.WebGLRenderTarget(w >> k, h >> k, { depthBuffer: false }); o2 = o1.clone();
      b1 = new THREE.WebGLRenderTarget(w >> 2, h >> 2, { type: THREE.HalfFloatType, depthBuffer: false });
      b2 = b1.clone(); c1 = new THREE.WebGLRenderTarget(w >> 4, h >> 4, { type: THREE.HalfFloatType, depthBuffer: false }); c2 = c1.clone();
      const chico = n => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false });
      wt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
      const mr = this.finoLluvia ? 1 : 2; rf = new THREE.WebGLRenderTarget(Math.ceil(w / mr), Math.ceil(h / mr), { type: THREE.HalfFloatType, depthBuffer: false });
      lm = chico(32); a1 = chico(1); a2 = chico(1); this.nuevo = true;
    },
    render(main, camera, night, golden) {
      if (!this.enabled) { renderer.setRenderTarget(null); renderer.render(main, camera); return; }
      renderer.setRenderTarget(rt); renderer.render(main, camera);
      let escena = rt.texture;
      if ((CLIMA.uMojado.value > .02 || CLIMA.lluvia > .02) && main.fog) {
        const L = mojada.uniforms; L.t.value = rt.texture; L.dt.value = rt.depthTexture; L.proj.value.copy(camera.projectionMatrix); L.iproj.value.copy(camera.projectionMatrixInverse);
        L.mundo.value.copy(camera.matrixWorld); L.vista.value.copy(camera.matrixWorldInverse); L.px.value.set(1 / size.x, 1 / size.y); L.lluvia.value = CLIMA.lluvia; L.luz.value = 1 - night * .75; L.niebla.value.copy(main.fog.color);
        if (CLIMA.uMojado.value > .02) { // en medios, menos pasos pero mas largos: el alcance es el mismo
          const Q = reflejo.uniforms; for (const k of ['t', 'dt', 'proj', 'iproj', 'mundo', 'vista', 'px', 'lluvia', 'luz', 'niebla']) Q[k].value = L[k].value;
          Q.uN.value = this.finoLluvia ? 40 : 16; Q.crece.value = this.finoLluvia ? 1.09 : 1.27; pass(reflejo, rf); L.refl.value = rf.texture; L.rpx.value.set(1 / rf.width, 1 / rf.height);
        }
        pass(mojada, wt); escena = wt.texture;
      }
      bright.uniforms.t.value = escena; bright.uniforms.d.value.set(1 / size.x, 1 / size.y); bright.uniforms.th.value = 1.05 - night * .6; pass(bright, b1);
      for (const k of [1, 2]) {
        blur.uniforms.t.value = b1.texture; blur.uniforms.d.value.set(k / b1.width, 0); pass(blur, b2);
        blur.uniforms.t.value = b2.texture; blur.uniforms.d.value.set(0, k / b1.height); pass(blur, b1);
      }
      // segundo resplandor, mucho mas ancho
      for (let k = 0; k < 2; k++) {
        blur.uniforms.t.value = k ? c1.texture : b1.texture; blur.uniforms.d.value.set(1.5 / c1.width, 0); pass(blur, c2);
        blur.uniforms.t.value = c2.texture; blur.uniforms.d.value.set(0, 1.5 / c1.height); pass(blur, c1);
      }
      const ahora = performance.now() / 1000, dt = Math.min(.25, ahora - t0); t0 = ahora;
      if (this.nuevo) { this.nuevo = false; renderer.setRenderTarget(a1); const col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(); renderer.setClearColor(new THREE.Color(-100, 0, 0), 1); renderer.clear(); renderer.setClearColor(col, al); }
      med.uniforms.t.value = escena; pass(med, lm);
      adapta.uniforms.t.value = lm.texture; adapta.uniforms.antes.value = a1.texture; adapta.uniforms.k.value = 1 - Math.exp(-dt * 1.6); pass(adapta, a2); [a1, a2] = [a2, a1];
      fin.uniforms.ojo.value = a1.texture; fin.uniforms.bl2.value = c1.texture; fin.uniforms.alto.value = 2.5 - night * 1.4;
      const e = camera.projectionMatrix.elements, A = ao.uniforms; A.dt.value = rt.depthTexture; A.P.value.set(1 / e[0], 1 / e[5], e[10], e[14]); A.px.value.set(1 / o1.width, 1 / o1.height); A.N.value = this.ultra && this.oclusion ? 24 : this.fino ? 12 : 8; pass(ao, o1);
      aob.uniforms.t.value = o1.texture; aob.uniforms.px.value.copy(A.px.value); pass(aob, o2);
      const F = fin.uniforms; F.fxaa.value = (this.muestras ?? 4) < 4 ? 1 : 0; F.oc.value = o2.texture; F.aoK.value = 1 - night * .35; F.t.value = escena; F.bl.value = b1.texture; F.bloom.value = .45 + night * .75; F.expo.value = .98 + night * .39;
      F.tint.value.set(1 + golden * .035, 1 - golden * .005, 1 - golden * .05 + night * .04); F.sharp.value = this.ultra ? .35 : 0; F.px.value.set(1 / size.x, 1 / size.y); F.dt.value = rt.depthTexture; F.sol.value.z = 0;
      if (this.ultra && this.rayos && this.sol && night < .5) { v.copy(this.sol).multiplyScalar(2000).add(camera.position).project(camera); if (v.z < 1 && Math.abs(v.x) < 1.6 && Math.abs(v.y) < 1.6) F.sol.value.set(v.x * .5 + .5, v.y * .5 + .5, (.16 + golden * .22) * (1 - night * 2)); }
      pass(fin, null);
    }
  };
}
