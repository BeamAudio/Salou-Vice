// Lo que se ve lejos, barato: los arboles como recortes planos (impostores) sacados de su propio modelo, y los edificios
// como bloques con ventanas pintadas hasta donde llega el terreno. Con esto se ve mas lejos gastando menos.
import * as THREE from 'three';
import { hash, key } from './map.js';
import { b64 } from './bin.js';
import { HORNO } from './horneado.js';

// la foto aerea de toda la zona (PNOA del IGN) en una sola textura, compartida por el suelo y las cubiertas lejanas
export function mosaico(M) {
  const uMos = { value: new THREE.Texture() }, uMosR = { value: new THREE.Vector4(M.X0, M.Z0, 62 * 256, 56 * 256) }, uHay = { value: 0 };
  const el = document.getElementById('mosaico'), txt = el?.textContent.trim();
  if (txt && txt.length > 100) { const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory || 8) <= 4 ? 1 : 4; t.needsUpdate = true; uMos.value = t; uHay.value = 1; el.textContent = ''; }; im.src = 'data:image/jpeg;base64,' + b64(txt); }
  return { uMos, uMosR, uHay };
}

// ---- impostores octaedricos: de cada especie, 6x6 fotos repartidas por la media esfera (octaedro aplanado).
const N = 6;
export function creaImpostores(renderer, veg, prop, sol = { value: new THREE.Vector3(.4, .7, .5) }, fino = false) {
  const hechos = new Map(), luzU = { value: new THREE.Color(1, 1, 1) };
  const LADO = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory || 8) <= 4 ? 64 : fino ? 176 : 112;
  let frameTag = -1, bakedThisTick = 0;
  function foto(t, partes) {
    const escena = new THREE.Scene(), g = new THREE.Group();
    for (const [geo, m] of partes) g.add(new THREE.Mesh(geo, m ? veg.mats[m] : prop));
    escena.add(g, new THREE.HemisphereLight('#dfeaff', '#6a6048', 1.5)); const foco = new THREE.DirectionalLight('#fff2dc', 2.2); foco.position.set(.5, .8, 1); escena.add(foco);
    const b = new THREE.Box3().setFromObject(g), cy = (b.max.y + Math.max(0, b.min.y)) / 2, R = Math.hypot(Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z), b.max.y - cy);
    const cam = new THREE.OrthographicCamera(-R, R, R, -R, .1, 200), lado = LADO * N;
    const rt = new THREE.WebGLRenderTarget(lado, lado, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const antes = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), tono = renderer.toneMapping;
    const horno = HORNO.hArea.value.w; HORNO.hArea.value.w = 0; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor('#35451f', 0);
    renderer.initRenderTarget(rt); rt.scissorTest = true; rt.texture.generateMipmaps = false;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const ex = i / (N - 1) * 2 - 1, ey = j / (N - 1) * 2 - 1, x = (ex + ey) / 2, z = (ex - ey) / 2, d = new THREE.Vector3(x, Math.max(0, 1 - Math.abs(x) - Math.abs(z)), z).normalize();
      cam.position.set(d.x * 60, cy + d.y * 60, d.z * 60); cam.up.set(0, d.y > .999 ? 0 : 1, d.y > .999 ? -1 : 0); cam.lookAt(0, cy, 0);
      rt.viewport.set(i * LADO, j * LADO, LADO, LADO); rt.scissor.set(i * LADO, j * LADO, LADO, LADO);
      if (i === N - 1 && j === N - 1) rt.texture.generateMipmaps = true;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(escena, cam);
    }
    renderer.setRenderTarget(antes); renderer.setClearColor(color, a); renderer.toneMapping = tono; HORNO.hArea.value.w = horno;
    const geo = new THREE.PlaneGeometry(2, 2);
    const m = new THREE.MeshBasicMaterial({ map: rt.texture, alphaTest: .38 });
    m.onBeforeCompile = s => {
      s.uniforms.uLuz = luzU; s.uniforms.uSol = sol; s.uniforms.uLadoI = { value: LADO }; s.uniforms.uCy = { value: cy }; s.uniforms.uR = { value: R };
      s.vertexShader = 'uniform float uCy, uR; varying vec2 vQ; varying vec2 vG; varying vec3 vDer, vArr, vD; varying float vAz;\n' + s.vertexShader.replace('#include <project_vertex>', `vec4 base=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float ex=length(instanceMatrix[0].xyz), ey=length(instanceMatrix[1].xyz); vec2 giro=vec2(instanceMatrix[0].x,instanceMatrix[0].z)/ex;
        vec3 w=cameraPosition-(base.xyz+vec3(0.,uCy*ey,0.));
        vec3 d=normalize(vec3((w.x*giro.x+w.z*giro.y)/ex, w.y/ey, (-w.x*giro.y+w.z*giro.x)/ex)); d.y=max(d.y,0.); d=normalize(d);
        vec2 t=d.xz/(abs(d.x)+d.y+abs(d.z)); vG=(vec2(t.x+t.y,t.x-t.y)*.5+.5)*${N - 1}.;
        vec3 der=normalize(cross(vec3(0.,1.,0.),d)+vec3(1e-4,0.,0.)), arr=cross(d,der);
        vec3 l=(der*position.x+arr*position.y)*uR; l=vec3(l.x*ex, l.y*ey, l.z*ex);
        vec4 wp=vec4(base.xyz+vec3(l.x*giro.x-l.z*giro.y, uCy*ey+l.y, l.x*giro.y+l.z*giro.x),1.);
        vQ=position.xy*.5+.5; vDer=vec3(der.x*giro.x-der.z*giro.y,der.y,der.x*giro.y+der.z*giro.x); vArr=vec3(arr.x*giro.x-arr.z*giro.y,arr.y,arr.x*giro.y+arr.z*giro.x); vD=vec3(d.x*giro.x-d.z*giro.y,d.y,d.x*giro.y+d.z*giro.x); vAz=fract(sin(dot(floor(base.xz),vec2(12.98,78.23)))*43758.5);
        vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`);
      s.fragmentShader = 'uniform vec3 uLuz, uSol; uniform float uLadoI; varying vec2 vQ; varying vec2 vG; varying vec3 vDer, vArr, vD; varying float vAz;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 i0=min(floor(vG),vec2(${N - 2}.)), f=vG-i0; bool arriba=f.x+f.y>1.;
        vec2 fa=arriba?i0+1.:i0; vec3 p=arriba?vec3(f.x+f.y-1.,1.-f.y,1.-f.x):vec3(1.-f.x-f.y,f.x,f.y);
        vec2 q=clamp(vQ,.008,.992);
        vec4 A=texture2D(map,(fa+q)/${N}.), B=texture2D(map,(i0+vec2(1.,0.)+q)/${N}.), C=texture2D(map,(i0+vec2(0.,1.)+q)/${N}.);
        vec3 k=p*vec3(A.a,B.a,C.a); float al=k.x+k.y+k.z;
        // al encoger, los mapas de bits pequenos pierden hojas y el bosque clarea: se compensa para que la copa siga llena
        float nivel=log2(max(fwidth(vQ.x)*uLadoI,1.)); al*=1.+nivel*.42;
        // volumen: la copa se ilumina como una masa redonda, con la cara de sombra mas fria y cada arbol de un tono
        vec2 c0=vQ*2.-1.; vec3 nn=normalize(vDer*c0.x+(vArr*.55+vec3(0.,.45,0.))*c0.y+vD*sqrt(max(0.,1.-dot(c0,c0)*.8))); float so=dot(nn,uSol); vec3 tono=mix(vec3(.56,.66,.74),vec3(1.20,1.13,.98),smoothstep(-.35,.75,so))*mix(.80,1.14,vAz)*mix(vec3(1.06,1.,.84),vec3(.92,1.,1.02),fract(vAz*7.3)); tono*=.74+.26*smoothstep(-.9,.3,c0.y);
        diffuseColor*=vec4((A.rgb*k.x+B.rgb*k.y+C.rgb*k.z)/max(al/(1.+nivel*.42),1e-4)*uLuz*tono, al);`);
    };
    m.customProgramCacheKey = () => 'octa7';
    return { geo, m };
  }
  return { luz: luzU, de(t, partes) {
    let h = hechos.get(t); if (h) return h;
    if (partes.some(([, m]) => { const im = m && veg.mats[m].map?.image; return m && veg.mats[m].map && !(im && (im.getContext || im.complete && im.width)); })) return null;
    const f = renderer.info?.render?.frame ?? 0;
    if (f !== frameTag) { frameTag = f; bakedThisTick = 0; }
    if (bakedThisTick >= 1) return null;
    bakedThisTick++;
    hechos.set(t, h = foto(t, partes)); return h;
  } };
}

// ---- ciudad lejana
const MUROS = ['#d9cdb4', '#e6ddcd', '#c9b18f', '#d8c3a5', '#cfd3d6', '#e2d2bd', '#b98e74', '#efe9dd'].map(c => new THREE.Color(c)), TEJADOS = ['#a5573a', '#8f8a82', '#b4654a', '#9a9288'].map(c => new THREE.Color(c));
// la caja que sustituye a un edificio lejano: el rectangulo orientado segun su pared mas larga, con el area de la planta
// (si no, los edificios en L o en U engordarian)
export function cajaLejana(P) {
  let ux = 1, uz = 0, max = 0, area = 0;
  for (let k = 0, j = P.length - 1; k < P.length; j = k++) { const dx = P[k].x - P[j].x, dz = P[k].y - P[j].y, l = Math.hypot(dx, dz); area += P[j].x * P[k].y - P[k].x * P[j].y; if (l > max) { max = l; ux = dx / l; uz = dz / l; } }
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (const p of P) { const a = p.x * ux + p.y * uz, b = p.y * ux - p.x * uz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
  const f = Math.sqrt(Math.min(1, Math.abs(area) / 2 / ((a1 - a0) * (b1 - b0) || 1))), am = (a0 + a1) / 2, bm = (b0 + b1) / 2, A = (a1 - a0) / 2 * f, B = (b1 - b0) / 2 * f;
  return [[-A, -B], [A, -B], [A, B], [-A, B]].map(([a, b]) => new THREE.Vector2((am + a) * ux - (bm + b) * uz, (am + a) * uz + (bm + b) * ux));
}

export function creaCiudadLejana(scene, M, U) {
  const B = M.bld, grupos = new Map(), mallas = new Map();
  for (let i = 0; i < B.N; i++) {
    const k0 = B.off[i]; if (B.off[i + 1] - k0 < 3) continue;
    const a = Math.floor((B.xy[2 * k0] - M.X0) / 256), b = Math.floor((B.xy[2 * k0 + 1] - M.Z0) / 256), k = key(a, b);
    let l = grupos.get(k); if (!l) grupos.set(k, l = []); l.push(i);
  }
  const nuevoMat = U => {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vL; varying vec3 vN2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL=position; vN2=normal;');
    s.fragmentShader = 'uniform sampler2D uMos; uniform vec4 uMosR; uniform float uHay; varying vec3 vL; varying vec3 vN2;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if(abs(vN2.y)<.5){ float u=vL.x*vN2.z-vL.z*vN2.x; float v=step(.42,fract(vL.y/3.0))*step(.35,fract(u/2.7)); diffuseColor.rgb*=1.0-v*.42; }
      else if(uHay>.5) diffuseColor.rgb=texture2D(uMos,(vL.xz-uMosR.xy)/uMosR.zw).rgb*.82;`);
  };
  mat.customProgramCacheKey = () => 'lejana';
  return mat;
  };
  const mat = nuevoMat(U);
  function construye(L, simple) {
    const pos = [], nor = [], col = [];
    const v = (x, y, z, nx, ny, nz, c) => { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c.r, c.g, c.b); };
    for (const i of L) {
      let P = []; for (let k = B.off[i]; k < B.off[i + 1]; k++) P.push(new THREE.Vector2(B.xy[2 * k], B.xy[2 * k + 1]));
      if (simple) P = cajaLejana(P);
      let area = 0; for (let k = 0, j = P.length - 1; k < P.length; j = k++) area += P[j].x * P[k].y - P[k].x * P[j].y; if (area < 0) P.reverse();
      const top = M.bTop(i), y0 = M.H(P[0].x, P[0].y) - 1; if (!(top > y0 + 1.5) || Math.abs(area) < (simple ? 120 : 40)) continue; // el area va doblada: de lejos, las casetas sobran
      const K = M.look && i < M.look.N && M.look.r[i] + M.look.g[i] + M.look.b[i] > 0;
      const t = K ? new THREE.Color().setRGB(M.look.r[i] / 255, M.look.g[i] / 255, M.look.b[i] / 255, THREE.SRGBColorSpace) : TEJADOS[hash(i * 9.1) * TEJADOS.length | 0];
      const c = MUROS[hash(i * 3.7) * MUROS.length | 0].clone().lerp(t, .25);
      for (let k = 0; k < P.length; k++) {
        const a = P[k], b = P[(k + 1) % P.length], dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
        v(a.x, y0, a.y, nx, 0, nz, c); v(a.x, top, a.y, nx, 0, nz, c); v(b.x, top, b.y, nx, 0, nz, c); v(a.x, y0, a.y, nx, 0, nz, c); v(b.x, top, b.y, nx, 0, nz, c); v(b.x, y0, b.y, nx, 0, nz, c);
      }
      for (const [a, b, d] of simple ? [[0, 1, 2], [0, 2, 3]] : THREE.ShapeUtils.triangulateShape(P, [])) for (const q of [P[a], P[d], P[b]]) v(q.x, top, q.y, 0, 1, 0, t);
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; return m;
  }
  let base = null;
  function suelo() {
    const W = 62 * 256, H = 56 * 256, nx = 372, nz = 336, g = new THREE.PlaneGeometry(W, H, nx, nz).rotateX(-Math.PI / 2).translate(M.X0 + W / 2, 0, M.Z0 + H / 2), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = M.H(x, z); p.setY(i, h > .3 ? Math.max(.15, h - .5) : -1.5); uv.setXY(i, (x - M.X0) / W, (z - M.Z0) / H); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: U.uMos.value, color: '#d0d0d0' })); m.matrixAutoUpdate = false; return m;
  }
  // volando: teselas de 2 km de la ortofoto del IGN a 1 m por pixel, pedidas segun se avanza
  const LADO = 2048, piezas = new Map(); let pidiendo = 0;
  function pide(i, j) {
    const x0 = M.X0 + i * LADO, z0 = M.Z0 + j * LADO, lon = x => (M.lon0 + x / M.kx).toFixed(6), lat = z => (M.lat0 - z / M.ky).toFixed(6), px = matchMedia('(pointer:coarse)').matches ? 1024 : 2048;
    const q = { i, j, lista: false }, im = new Image(); piezas.set(i + ',' + j, q); pidiendo++; im.crossOrigin = 'anonymous';
    im.onerror = () => { pidiendo--; };
    im.onload = () => {
      pidiendo--; if (piezas.get(i + ',' + j) !== q) return;
      const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = matchMedia('(pointer:coarse)').matches ? 1 : 4; t.needsUpdate = true;
      const g = new THREE.PlaneGeometry(LADO, LADO, 64, 64).rotateX(-Math.PI / 2).translate(x0 + LADO / 2, 0, z0 + LADO / 2), p = g.attributes.position, uv = g.attributes.uv;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), h = M.H(x, z); p.setY(k, h > .3 ? Math.max(.35, h - .25) : -1.5); uv.setXY(k, (x - x0) / LADO, (z - z0) / LADO); }
      g.computeVertexNormals();
      q.t = t; q.suelo = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, color: '#dddddd' })); q.suelo.matrixAutoUpdate = false; scene.add(q.suelo);
      q.tejados = nuevoMat({ uMos: { value: t }, uMosR: { value: new THREE.Vector4(x0, z0, LADO, LADO) }, uHay: { value: 1 } }); q.lista = true;
    };
    im.src = `https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=CRS:84&BBOX=${lon(x0)},${lat(z0 + LADO)},${lon(x0 + LADO)},${lat(z0)}&WIDTH=${px}&HEIGHT=${px}&FORMAT=image/jpeg`;
  }
  function fotos(cx, cz, aire) {
    const x = (cx + .5) * 256, z = (cz + .5) * 256, ci = Math.floor(x / LADO), cj = Math.floor(z / LADO);
    if (aire && window.SV_ORTHO && pidiendo < 2) {
      const falta = [];
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) if (i >= 0 && j >= 0 && i < 8 && j < 7 && !piezas.has(i + ',' + j)) falta.push([Math.hypot((i + .5) * LADO - x, (j + .5) * LADO - z), i, j]);
      if (falta.length) { falta.sort((a, b) => a[0] - b[0]); pide(falta[0][1], falta[0][2]); }
    }
    for (const [k, q] of piezas) {
      if (Math.abs(q.i - ci) > 2 || Math.abs(q.j - cj) > 2) { if (q.lista) { scene.remove(q.suelo); q.suelo.geometry.dispose(); q.suelo.material.dispose(); q.tejados.dispose(); q.t.dispose(); } piezas.delete(k); }
      else if (q.lista) q.suelo.visible = aire;
    }
    for (const q of mallas.values()) if (q.m) { const p = aire && piezas.get((q.a >> 3) + ',' + (q.b >> 3)); q.m.material = p && p.lista ? p.tejados : mat; }
  }
  return {
    mallas,
    mat,
    // cerca: los trozos con detalle que ya estan cargados; radio en trozos
    paso(cx, cz, radio, cerca, aire, low = false) {
      // la de lejos solo se quita cuando la de cerca ya se ve: recien construida llega vacia y sube a trozos
      const tapa = k => { const ch = !aire && cerca.get(k); return !!ch && !(ch.cola && !ch.viejo); }, porVez = aire ? 6 : 2;
      if (aire && !base && U.uHay.value) scene.add(base = suelo());
      if (base) base.visible = aire;
      fotos(cx, cz, aire);
      // teselas de 256 m, de cerca a lejos; en bajos desde el anillo 2 van las cajas. Al acercarse, la detallada se
      // construye antes de quitar la otra, asi no queda ningun hueco
      let hechos = 0;
      for (let d = 0; d <= radio && hechos < porVez; d++) for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j += Math.abs(i) === d ? 1 : 2 * d || 1) {
        const a = cx + i, b = cz + j, k = key(a, b), L = grupos.get(k); if (!L || hechos >= porVez) continue; // tambien bajo las de cerca (ocultas): listas para cuando aquellas se vayan
        const q = mallas.get(k), simple = low ? d > 1 : d > (q && !q.simple ? 4 : 3); // con holgura, para no rehacer en la frontera
        if (q && q.simple === simple) continue;
        const m = construye(L, simple); if (q?.m) { scene.remove(q.m); q.m.geometry.dispose(); }
        mallas.set(k, { m, a, b, simple }); if (m) scene.add(m); hechos++;
      }
      for (const [k, q] of mallas) {
        if (Math.abs(q.a - cx) > radio + 1 || Math.abs(q.b - cz) > radio + 1) { if (q.m) { scene.remove(q.m); q.m.geometry.dispose(); } mallas.delete(k); }
        else if (q.m) q.m.visible = !tapa(k) && Math.abs(q.a - cx) <= radio && Math.abs(q.b - cz) <= radio;
      }
    },
  };
}
