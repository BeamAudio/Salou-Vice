// Detalle del suelo calculado en el sombreador (no pesa nada en el archivo). Todo va en metros del mundo (vW) y se desvanece
// segun lo que ocupa un pixel, para que de lejos no parpadee.
export const SUELO_GL = `
float sH(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float sN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sH(i),sH(i+vec2(1,0)),f.x),mix(sH(i+vec2(0,1)),sH(i+1.),f.x),f.y); }
float sVis(vec2 q){ vec2 w=fwidth(q); return 1.-smoothstep(.16,.62,max(w.x,w.y)); }
// junta: 0 en la raya, 1 dentro de la pieza
float sJunta(vec2 q, float ancho){ vec2 d=.5-abs(fract(q)-.5), w=fwidth(q); return smoothstep(ancho, ancho+max(w.x,w.y)+.001, min(d.x,d.y)); }
// pendiente de bisel analitica en los bordes de cada loseta (mundo XZ, sin ruido dFdx)
vec2 sBisel(vec2 q, float ancho){ vec2 f=fract(q)-.5, a=abs(f);
  vec2 b=sign(f)*smoothstep(.5-ancho*2.3,.5-ancho*.75,a)*(1.-smoothstep(.5-ancho*.75,.5,a));
  return b*sVis(q); }
// piedrecitas, hojas o flores sueltas: una por celda como mucho, con su forma y su tono. devuelve (cobertura, azar)
vec2 sSueltos(vec2 p, float escala, float densidad, float largo){ vec2 q=p*escala, c=floor(q); float h=sH(c); if(h>densidad) return vec2(0.);
  vec2 d=fract(q)-.5-(vec2(sH(c+3.7),sH(c+9.1))-.5)*.5; float a=sH(c+1.3)*6.283; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; d.x/=largo; float r=.10+.12*sH(c+5.);
  return vec2((1.-smoothstep(r*.7,r,length(d)))*sVis(q), sH(c+7.)); }
`;

// pavimento de acera: cuatro despieces distintos segun la manzana, cada pieza con bisel real, tono, juntas, manchas y chicles
const ACERA = `if(distance(cameraPosition,vW)<92.){ float _ad=distance(cameraPosition,vW), _af=1.-smoothstep(48.,92.,_ad); vec2 p=vW.xz; float zona=sH(floor(p/96.));
  vec2 q; vec3 t1,t2; float an=.035;
  if(zona<.28){ q=p/.4; t1=vec3(1.06,1.03,.98); t2=vec3(.90,.88,.86); }
  else if(zona<.52){ q=p/vec2(.24,.12); q.x+=.5*step(1.,mod(q.y,2.)); t1=vec3(1.18,.86,.70); t2=vec3(.98,.70,.58); an=.045; }
  else if(zona<.76){ q=p/vec2(.60,.40); q.x+=.5*step(1.,mod(q.y,2.)); t1=vec3(1.07,1.06,1.04); t2=vec3(.88,.89,.92); an=.032; }
  else { q=mat2(.707,-.707,.707,.707)*p/.33; t1=vec3(1.14,1.04,.86); t2=vec3(.92,.80,.66); }
  float v=sVis(q)*_af, h=sH(floor(q)+zona*71.), j=sJunta(q,an); vec3 pieza=mix(t1,t2,step(.62,h))*(.9+.2*sH(floor(q)+3.));
  diffuseColor.rgb*=mix((t1+t2)*.5,pieza,v); diffuseColor.rgb*=mix(vec3(1.),mix(mix(vec3(.54),vec3(.44,.52,.40),smoothstep(.56,.86,sN(p*.42))),vec3(1.),j),v);
  if(_ad<38.){
    vec2 bv=sBisel(q,an); if(zona>=.76) bv=mat2(.707,.707,-.707,.707)*bv;
    _wN += vec3(-bv.x, 0., -bv.y)*.68;
    _specK *= mix(.32, .80 + .58*h, j);
    diffuseColor.rgb*=1.+(sN(p*38.)-.5)*.26*sVis(p*38.)+(sN(p*72.)-.5)*.14*sVis(p*72.);
    vec2 ch=sSueltos(p,3.1,.035,1.); diffuseColor.rgb*=1.-.45*ch.x;
    diffuseColor.rgb*=1.-.20*smoothstep(.58,.9,sN(p*.55)+.25*sN(p*3.))*v; } }`;
// paseo: mosaico de ondas en crema, terracota y azul, hecho de teselas con bisel real
const PASEO = `if(distance(cameraPosition,vW)<135.){ float _pd=distance(cameraPosition,vW), _pf=1.-smoothstep(75.,135.,_pd); vec2 p=vW.xz; vec2 q=p/.12; float v=sVis(q)*_pf;
  float onda=(p.x*.35+p.y*.94)*1.25+sin((p.x*.94-p.y*.35)*.9)*1.35, b=fract(onda/3.), w=fwidth(onda/3.)+.002;
  vec3 c=mix(vec3(1.08,1.02,.90),vec3(1.16,.72,.54),smoothstep(.34-w,.34+w,b)); c=mix(c,vec3(.70,.86,1.04),smoothstep(.67-w,.67+w,b)); c=mix(c,vec3(1.08,1.02,.90),smoothstep(1.-w,1.,b));
  diffuseColor.rgb*=mix(vec3(1.),c,(1.-smoothstep(.3,.8,w))*_pf);
  if(_pd<38.){ float j=sJunta(q,.07), h=sH(floor(q)); diffuseColor.rgb*=mix(1.,mix(.56,1.,j)*(.88+.24*h),v);
    vec2 bv=sBisel(q,.07); _wN += vec3(-bv.x, 0., -bv.y)*.76;
    _specK *= mix(.28, .82 + .65*h, j); } }`;
const TIERRA = `if(distance(cameraPosition,vW)<90.){ float _td=distance(cameraPosition,vW), _tf=1.-smoothstep(46.,90.,_td); vec2 p=vW.xz; float n0=sN(p*1.4), n2=sN(p*.38);
  diffuseColor.rgb*=1.+(n0-.5)*.28*_tf;
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,1.04,.86),smoothstep(.45,.82,n2)*.38*_tf);
  if(_td<42.){ float n1=sN(p*19.); diffuseColor.rgb*=1.+(n1-.5)*.30*sVis(p*19.);
    float cr=1.-smoothstep(.012,.034,abs(sN(p*2.6+vec2(sN(p*5.1),sN(p*4.7))*.35)-.5));
    diffuseColor.rgb*=1.-cr*.22*sVis(p*2.6);
    vec2 a=sSueltos(p,11.,.56,1.4), b=sSueltos(p+7.3,3.8,.24,1.3);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(a.y<.45?.58:1.48),a.x);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.56,.52,.44),vec3(.34,.29,.23),b.y),b.x*.9);
    _wN += vec3(sN(p*7.+.18)-sN(p*7.-.18), 0., sN(p*7.+vec2(0.,.18))-sN(p*7.-vec2(0.,.18)))*-.62 + vec3(sN(p*22.+.08)-sN(p*22.-.08),0.,sN(p*22.+vec2(0.,.08))-sN(p*22.-vec2(0.,.08)))*(-.32*sVis(p*22.));
    _specK *= mix(.26, .62, b.x); } }`;
// asfalto: arido, grietas selladas con betun brillante, manchas de aceite y tapas de registro con relieve real
const GRANO = `if(distance(cameraPosition,vW)<80.){ float _gd=distance(cameraPosition,vW), _gf=1.-smoothstep(40.,80.,_gd); vec2 p=vW.xz;
  diffuseColor.rgb*=1.-.22*smoothstep(.68,.95,sN(p*.9)*.7+sN(p*4.)*.3)*_gf;
  if(_gd<38.){ vec2 a=sSueltos(p,26.,.55,1.2), b=sSueltos(p+3.1,11.,.16,1.);
    diffuseColor.rgb*=1.+a.x*(a.y-.45)*.92+b.x*(b.y-.4)*.72;
    _specK += a.x*step(.68,a.y)*.32;
    float gw=sVis(p*1.8); if(gw>.01){ float cn=abs(sN(p*.75+vec2(sN(p*2.1),sN(p*1.9))*.45)-.5);
      float gr=1.-smoothstep(.008,.024,cn), gMask=smoothstep(.42,.66,sN(p*.14));
      diffuseColor.rgb=mix(diffuseColor.rgb, diffuseColor.rgb*.52, gr*gMask*gw*.85);
      _specK += gr*gMask*gw*0.95; }
    vec2 c=floor(p/14.), d=p-(c+.3+.4*vec2(sH(c),sH(c+5.)))*14.; float r=length(d), w=fwidth(r)+.002;
    if(sH(c+11.)<.22 && r<.42){ float tapa=1.-smoothstep(.33-w,.33+w,r), aro=tapa*smoothstep(.27-w,.27+w,r);
      float estria=step(.5,fract(d.x*14.))*step(.5,fract(d.y*14.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.08,.075)*(1.+.52*estria*sVis(d*14.)+.75*aro),tapa);
      vec2 nr=d/max(r,1e-4); float borde=tapa*smoothstep(.25,.30,r)*(1.-smoothstep(.31,.34,r));
      _wN += vec3(-nr.x,0.,-nr.y)*(borde*1.4) + vec3(cos(d.x*88.)*tapa,0.,cos(d.y*88.)*tapa)*0.22*sVis(d*14.);
      _specK = mix(_specK, 1.85, tapa); } } }`;

export const PATRON = { pave: ACERA, prom: PASEO, dirt: TIERRA, asph: GRANO };

// detalle de cerca para el terreno segun lo que sea (pesos cw[]: 0 tierra, 1 arena, 2 cesped, 3 losa, 4 bosque, 5 grava)
export const TERRENO_DET = `
        { vec2 p=vW.xz; float cerca=1.-smoothstep(24.,56.,distance(cameraPosition,vW));
          if(cerca>0.){
            b*=1.+(sN(p*17.)-.5)*.28*sVis(p*17.)*cerca;
            if(cw[0]>.02){ float dM=sN(p*.42); b=mix(b,b*vec3(1.16,1.03,.82),smoothstep(.4,.8,dM)*cw[0]*.48);
              float cr=1.-smoothstep(.012,.034,abs(sN(p*2.4+vec2(sN(p*4.9),sN(p*4.3))*.35)-.5)); b*=1.-cr*.20*cw[0]*cerca*sVis(p*2.4);
              vec2 a=sSueltos(p,9.5,.55,1.45), c=sSueltos(p+5.7,3.1,.22,1.25); b=mix(b,b*(a.y<.45?.56:1.52),a.x*cw[0]*cerca); b=mix(b,mix(vec3(.56,.52,.44),vec3(.32,.27,.21),c.y),c.x*cw[0]*cerca*.92);
              _wN += vec3(sN(p*7.5+.18)-sN(p*7.5-.18),0.,sN(p*7.5+vec2(0.,.18))-sN(p*7.5-vec2(0.,.18)))*(-.58*cw[0]*cerca); }
            if(cw[1]>.02){ float ph=(p.x*.8+p.y*.6)*11.+sN(p*.8)*7., r=sin(ph)+.35*sin(ph*2.2+sN(p*2.1)*3.), dr=cos(ph)+.77*cos(ph*2.2+sN(p*2.1)*3.); b*=1.+r*.11*cw[1]*cerca*sVis(p*3.); vec2 a=sSueltos(p,6.,.13,1.4); b=mix(b,a.y<.55?vec3(.88,.84,.78):vec3(.44,.32,.23),a.x*cw[1]*cerca);
              _wN += vec3(.8,0.,.6)*(-dr*.36*cw[1]*cerca*sVis(p*3.)); }
            if(cw[2]>.02){ float m=sN(p*.35); b*=mix(vec3(1.),mix(vec3(1.18,1.08,.68),vec3(.78,1.08,.86),smoothstep(.3,.7,m)),cw[2]*.62);
              vec2 f=sSueltos(p,5.,.16*smoothstep(.42,.74,sN(p*.21)),1.); vec3 fc=f.y<.4?vec3(.96,.95,.90):f.y<.75?vec3(.98,.80,.12):vec3(.74,.38,.78); b=mix(b,fc,f.x*cw[2]*cerca);
              _wN += vec3(sN(p*11.+.25)-sN(p*11.-.25),0.,sN(p*11.+vec2(0.,.25))-sN(p*11.-vec2(0.,.25)))*(-.42*cw[2]*cerca*sVis(p*11.)); }
            if(cw[3]>.02){ vec2 q=p/.5; float j=sJunta(q,.03); b*=mix(1.,mix(.60,1.,j)*(.9+.2*sH(floor(q))),sVis(q)*cw[3]);
              vec2 bv=sBisel(q,.03); _wN += vec3(-bv.x,0.,-bv.y)*(.64*cw[3]*cerca); _specK = mix(_specK, .95*j+.3, cw[3]); }
            if(cw[4]>.02){ vec2 a=sSueltos(p,6.,.75,2.4), c=sSueltos(p+2.9,4.,.5,2.8); b=mix(b,mix(vec3(.34,.18,.07),vec3(.52,.40,.15),a.y),a.x*cw[4]*cerca); b=mix(b,vec3(.20,.14,.08),c.x*cw[4]*cerca*.8);
              _wN += vec3(sN(p*9.+.2)-sN(p*9.-.2),0.,sN(p*9.+vec2(0.,.2))-sN(p*9.-vec2(0.,.2)))*(-.38*cw[4]*cerca*sVis(p*9.)); }
            if(cw[5]>.02){ vec2 a=sSueltos(p,13.,.8,1.2); b=mix(b,b*(.55+a.y),a.x*cw[5]*cerca); }
          } }
`;
