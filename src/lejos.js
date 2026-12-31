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
  if (txt && txt.length > 100) { const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.needsUpdate = true; uMos.value = t; uHay.value = 1; el.textContent = ''; }; im.src = 'data:image/jpeg;base64,' + b64(txt); }
  return { uMos, uMosR, uHay };
}

// ---- impostores: una foto de cada especie, en un plano que siempre mira a la camara
export function creaImpostores(renderer, veg, prop) {
  const hechos = new Map(), luzU = { value: new THREE.Color(1, 1, 1) };
  function foto(t, partes) {
    const escena = new THREE.Scene(), g = new THREE.Group();
    for (const [geo, m] of partes) g.add(new THREE.Mesh(geo, m ? veg.mats[m] : prop));
    escena.add(g, new THREE.HemisphereLight('#dfeaff', '#6a6048', 1.5)); const sol = new THREE.DirectionalLight('#fff2dc', 2.2); sol.position.set(.5, .8, 1); escena.add(sol);
    const b = new THREE.Box3().setFromObject(g), ancho = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z) * 2, alto = b.max.y;
    const cam = new THREE.OrthographicCamera(-ancho / 2, ancho / 2, alto, 0, .1, 100); cam.position.set(0, 0, 40);
    const rt = new THREE.WebGLRenderTarget(256, 256, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const antes = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), tono = renderer.toneMapping;
    const horno = HORNO.hArea.value.w; HORNO.hArea.value.w = 0; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.setClearColor('#35451f', 0); renderer.clear(); renderer.render(escena, cam);
    renderer.setRenderTarget(antes); renderer.setClearColor(color, a); renderer.toneMapping = tono; HORNO.hArea.value.w = horno;
    const geo = new THREE.PlaneGeometry(ancho, alto).translate(0, alto / 2, 0);
    const m = new THREE.MeshBasicMaterial({ map: rt.texture, alphaTest: .42, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.uLuz = luzU;
      // el plano gira sobre su eje para mirar a la camara, conservando el tamaño de cada arbol
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec4 base=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); vec2 haciaC=normalize(cameraPosition.xz-base.xz);
        float ex=length(instanceMatrix[0].xyz), ey=length(instanceMatrix[1].xyz);
        vec4 wp=vec4(base.xyz+vec3(haciaC.y,0.,-haciaC.x)*position.x*ex+vec3(0.,position.y*ey,0.),1.);
        vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`);
      s.fragmentShader = 'uniform vec3 uLuz;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=uLuz;');
    };
    m.customProgramCacheKey = () => 'impostor';
    return { geo, m };
  }
  return { luz: luzU, de(t, partes) {
    let h = hechos.get(t); if (h) return h;
    // sin las texturas de las hojas cargadas la foto saldria vacia: hasta entonces, el modelo
    if (partes.some(([, m]) => { const im = m && veg.mats[m].map?.image; return m && veg.mats[m].map && !(im && (im.getContext || im.complete && im.width)); })) return null;
    hechos.set(t, h = foto(t, partes)); return h;
  } };
}

// ---- ciudad lejana
const MUROS = ['#d9cdb4', '#e6ddcd', '#c9b18f', '#d8c3a5', '#cfd3d6', '#e2d2bd', '#b98e74', '#efe9dd'].map(c => new THREE.Color(c)), TEJADOS = ['#a5573a', '#8f8a82', '#b4654a', '#9a9288'].map(c => new THREE.Color(c));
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
  function construye(L) {
    const pos = [], nor = [], col = [];
    const v = (x, y, z, nx, ny, nz, c) => { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c.r, c.g, c.b); };
    for (const i of L) {
      const P = []; for (let k = B.off[i]; k < B.off[i + 1]; k++) P.push(new THREE.Vector2(B.xy[2 * k], B.xy[2 * k + 1]));
      let area = 0; for (let k = 0, j = P.length - 1; k < P.length; j = k++) area += P[j].x * P[k].y - P[k].x * P[j].y; if (area < 0) P.reverse();
      const top = M.bTop(i), y0 = M.H(P[0].x, P[0].y) - 1; if (!(top > y0 + 1.5) || Math.abs(area) < 40) continue;
      const K = M.look && i < M.look.N && M.look.r[i] + M.look.g[i] + M.look.b[i] > 0;
      const t = K ? new THREE.Color().setRGB(M.look.r[i] / 255, M.look.g[i] / 255, M.look.b[i] / 255, THREE.SRGBColorSpace) : TEJADOS[hash(i * 9.1) * TEJADOS.length | 0];
      const c = MUROS[hash(i * 3.7) * MUROS.length | 0].clone().lerp(t, .25);
      for (let k = 0; k < P.length; k++) {
        const a = P[k], b = P[(k + 1) % P.length], dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
        v(a.x, y0, a.y, nx, 0, nz, c); v(a.x, top, a.y, nx, 0, nz, c); v(b.x, top, b.y, nx, 0, nz, c); v(a.x, y0, a.y, nx, 0, nz, c); v(b.x, top, b.y, nx, 0, nz, c); v(b.x, y0, b.y, nx, 0, nz, c);
      }
      for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(P, [])) for (const q of [P[a], P[d], P[b]]) v(q.x, top, q.y, 0, 1, 0, t);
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
      const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.needsUpdate = true;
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
    // cerca: los trozos con detalle que ya estan cargados; radio en trozos
    paso(cx, cz, radio, cerca, aire) {
      const tapa = k => !aire && cerca.has(k), porVez = aire ? 6 : 2;
      if (aire && !base && U.uHay.value) scene.add(base = suelo());
      if (base) base.visible = aire;
      fotos(cx, cz, aire);
      let hechos = 0;
      for (let i = -radio; i <= radio; i++) for (let j = -radio; j <= radio; j++) {
        const a = cx + i, b = cz + j, k = key(a, b), L = grupos.get(k); if (!L) continue;
        if (!tapa(k) && !mallas.has(k) && hechos < porVez) { const m = construye(L); mallas.set(k, { m, a, b }); if (m) scene.add(m); hechos++; }
      }
      for (const [k, q] of mallas) {
        if (Math.abs(q.a - cx) > radio + 1 || Math.abs(q.b - cz) > radio + 1) { if (q.m) { scene.remove(q.m); q.m.geometry.dispose(); } mallas.delete(k); }
        else if (q.m) q.m.visible = !tapa(k) && Math.abs(q.a - cx) <= radio && Math.abs(q.b - cz) <= radio;
      }
    },
  };
}
