import { materialPintura, materialBordillo } from './mundo/vial.js';
import { rocas, ROCAS, materialRoca } from './world/rocas.js';
import { trocea } from './world/trocea.js';
import { mosaico } from './lejos.js';
import * as THREE from 'three';
import { muelles } from './puerto.js';
import * as TX from './tex.js';
import { props } from './models.js';
import { vegetation } from './actors.js';
import { boatMat } from './models.js';
import { carGeo, materiales, materialesDentro, CARCOL, CARTYPES } from './flota.js';
import { key, hash, RAIL } from './map.js';
import { Obra } from './obra.js';
import { casa, zona } from './casas.js';
import { pasoRusas } from './rusas.js';
import { Cercas } from './world/cercas.js';
import { aguaParque } from './ocio/parque.js';
import { enKarting } from './ocio/karting.js';
import { pavimento, FACH } from './ejes.js';
import { detalleCalle, seto, farola, pista, dentro } from './calle.js';
import { adornaCalle, adornaZona, creaSitios } from './world/adorno.js';
import { GB, flat, inPoly, _tc, col, ROJO, LUZ, SOMBRA, RANGO, BORDA, TIERRA } from './mundo/base.js';
import { MATERIALES } from './mundo/materiales.js';
import { CALLES } from './mundo/calles.js';
import { CARGA } from './mundo/carga.js';

// lo unico que puede estar sobre la calzada: pasos, obras y mojones puestos a proposito
const MATAS = new Set(['bush', 'adelfa', 'lentisco', 'romero', 'palmito']);
const INCLINA = new THREE.Quaternion(), ARRIBA = new THREE.Vector3(0, 1, 0), NORMAL = new THREE.Vector3();
const EN_CALZADA = new Set(['sumidero', 'jersey', 'hito', 'bollard', 'block', 'chorro', 'aro']);
const CON_ALCORQUE = new Set(['palm', 'tree', 'ficus', 'platan', 'arbolon', 'pine', 'pinon', 'magnolia', 'olivo']);
const ARBOLES = new Set([...CON_ALCORQUE, 'washi', 'canaria', 'carrasco', 'encina', 'algarrobo']);
// la sombra de una copa se dibuja con algo menos de la mitad de sus hojas: en el suelo no se distingue y cuesta la mitad
const mediaCopa = (r, o, c, sc, g) => { g.setDrawRange(0, Math.floor(g.attributes.position.count / 6 * .45) * 6); }, copaEntera = (r, o, c, sc, g) => { g.setDrawRange(0, Infinity); };
export class World {
  constructor(scene, M) {
    // ¿este punto cae en una calzada o carril bici?
    M.calzada ||= (x, z, m = 0) => { for (const s of M.roadGrid.get(key(Math.floor(x / 32), Math.floor(z / 32))) || []) { if (s.e.cls > 8 && s.e.cls !== 10) continue; const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - s.ax - dx * t, z - s.az - dz * t) < s.e.hw + m) return true; } return false; };
    this.scene = scene; this.M = M; this.chunks = new Map(); this.terr = new Map(); this.R = 2; this.trabajos = new Map(); this.plazo = Infinity; this.paso = (r => (x, z) => r(x, z) || aguaParque(x, z) || enKarting(x, z))(pasoRusas()); this.fijas = new Cercas(); this.yaFija = new Set();
    this.uUltra = { value: 0 }; this.lodK = 1;
    this.P = props(); this.veg = vegetation(this.uUltra); this.signCache = new Map();
    this.uNight = { value: 0 }; this.uSun = { value: new THREE.Vector3(.4, .7, .5) }; this.rotM = new Set(); this.texSize = 384;
    this.ortho = null; this.orthoC = new Map(); this.orthoBusy = 0;
    const L = (o) => new THREE.MeshLambertMaterial(o);
    const off = (f) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
    const tono = (m, k) => { m.color.setScalar(k); return m; }; // suelos menos lavados a pleno sol
    const propMat = L({ vertexColors: true, side: THREE.DoubleSide }), nt = this.nt || (this.nt = TX.noiseTex());
    propMat.onBeforeCompile = s => {
      s.uniforms.uUltra = this.uUltra; s.uniforms.oN = { value: nt };
      s.vertexShader = 'varying vec3 vPropW; varying float vPropY;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vPropY = position.y;
        #ifdef USE_INSTANCING
          vPropW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
        #else
          vPropW = (modelMatrix * vec4(transformed, 1.)).xyz;
        #endif`);
      s.fragmentShader = 'uniform float uUltra; uniform sampler2D oN; varying vec3 vPropW; varying float vPropY;\n' + s.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float _pg = texture2D(oN, vPropW.xz * 0.28 + vPropW.y * 0.17).r - 0.72;
          float _contact = mix(0.68, 1.0, smoothstep(0.0, 0.42, vPropY));
          diffuseColor.rgb *= _contact * (1.0 + _pg * 0.22);
        }`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
        if(uUltra>0.05){ vec3 _v=normalize(vViewPosition), _l=directionalLights[0].direction, _h=normalize(_l+_v);
          float _fr=pow(clamp(1.-max(dot(normal,_v),0.),0.,1.),3.5);
          totalEmissiveRadiance += min(directionalLights[0].color * (pow(max(dot(normal,_h),0.),28.) * max(dot(normal,_l),0.) * 0.16 + _fr * 0.045), vec3(2.5)); }
#endif`);
    };
    propMat.customProgramCacheKey = () => 'prop-weather-v4';
    const colMat = L({ vertexColors: true, side: THREE.DoubleSide });
    colMat.onBeforeCompile = s => {
      s.uniforms.oN = { value: nt }; s.uniforms.uUltra = this.uUltra;
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'uniform sampler2D oN; uniform float uUltra; varying vec3 vW;\n' + s.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
        if(distance(cameraPosition,vW)<42.){
          float g1=texture2D(oN,vW.xz/2.4+vW.y*.37).r-.74, g2=texture2D(oN,vW.zx/9.5+vW.y*.13).r-.74;
          diffuseColor.rgb *= 1.0 + g1*.30 + g2*.20;
        }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(uUltra>0.05 && distance(cameraPosition,vW)<36.){
          float gx=texture2D(oN,(vW.xz+vec2(.04,0.))/1.6+vW.y*.4).r-texture2D(oN,(vW.xz-vec2(.04,0.))/1.6+vW.y*.4).r;
          float gz=texture2D(oN,(vW.xz+vec2(0.,.04))/1.6+vW.y*.4).r-texture2D(oN,(vW.xz-vec2(0.,.04))/1.6+vW.y*.4).r;
          vec3 _nn=normal+mat3(viewMatrix)*(vec3(-gx,0.,-gz)*1.2*uUltra*(1.-smoothstep(18.,36.,distance(cameraPosition,vW))));
          float _nl=length(_nn); if(_nl>1e-4) normal=_nn/_nl;
        }`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
        if(uUltra>0.05){ vec3 _v=normalize(vViewPosition), _l=directionalLights[0].direction, _h=normalize(_l+_v);
          totalEmissiveRadiance += min(directionalLights[0].color * pow(max(dot(normal,_h),0.),22.) * max(dot(normal,_l),0.) * 0.085, vec3(2.)); }
#endif`);
    };
    colMat.defines = { RUGO: '.93' }; propMat.defines = { RUGO: '.78' }; colMat.customProgramCacheKey = () => 'col-stone-v3';
    const shCv = document.createElement('canvas'); shCv.width = 64; shCv.height = 128;
    const sg = shCv.getContext('2d'), gr = sg.createRadialGradient(32, 64, 10, 32, 64, 58);
    gr.addColorStop(0, 'rgba(6,8,14,0.80)'); gr.addColorStop(0.55, 'rgba(6,8,14,0.48)'); gr.addColorStop(1, 'rgba(6,8,14,0)');
    sg.save(); sg.scale(0.55, 1); sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128); sg.restore();
    const shTex = new THREE.CanvasTexture(shCv); shTex.colorSpace = THREE.SRGBColorSpace;
    this.carShGeo = new THREE.PlaneGeometry(2.45, 5.0).rotateX(-Math.PI / 2);
    this.carShGeo.translate(0, .038, 0);
    const tShCv = document.createElement('canvas'); tShCv.width = tShCv.height = 64;
    const tg = tShCv.getContext('2d'), tgr = tg.createRadialGradient(32, 32, 4, 32, 32, 31);
    tgr.addColorStop(0, 'rgba(8,10,16,0.48)'); tgr.addColorStop(0.55, 'rgba(8,10,16,0.28)'); tgr.addColorStop(1, 'rgba(8,10,16,0)');
    tg.fillStyle = tgr; tg.fillRect(0, 0, 64, 64);
    const treeShTex = new THREE.CanvasTexture(tShCv); treeShTex.colorSpace = THREE.SRGBColorSpace;
    this.treeShGeo = new THREE.PlaneGeometry(5.6, 5.6).rotateX(-Math.PI / 2);
    this.treeShGeo.translate(0, .055, 0);
    this.treeShMat = new THREE.MeshBasicMaterial({ map: treeShTex, transparent: true, depthWrite: false, ...off(-4) });
    const horm = TX.hormigon(), cesp = TX.cesped();
    this.m = {
      asph: tono(Object.assign(this.photoMat('asph', .34), off(-2)), .5), pave: tono(Object.assign(this.photoMat('pave', .2), off(-1)), .8), prom: tono(Object.assign(this.photoMat('prom', .16), off(-1)), .82), dirt: Object.assign(this.photoMat('dirt', .2), off(1)), losa: pavimento('losa', nt, off(-1), this.uUltra), rosa: pavimento('rosa', nt, off(-1), this.uUltra),
      mark: materialPintura(nt, off(-4)), bord: materialBordillo(nt, off(-3)), roof: L({ map: TX.photo('roof', 4), normalMap: TX.photoNormal('roof', 3.0, 4), normalScale: new THREE.Vector2(1.15, 1.15), vertexColors: true }), tile: this.tejaMat(),
      col: colMat, obra: L({ map: horm, normalMap: horm.userData.norm, normalScale: new THREE.Vector2(1.1, 1.1) }), talud: L({ map: cesp, normalMap: cesp.userData.norm, normalScale: new THREE.Vector2(1.0, 1.0), side: THREE.DoubleSide }), rail: this.railMat(),
      pint: L({ vertexColors: true, ...off(-3) }), sue: this.sueloMat(), agua: this.aguaMat(),
      prop: propMat, roca: materialRoca(nt, this.uUltra), car: materiales(this.uNight || (this.uNight = { value: 0 }), this.uUltra), cabina: materialesDentro(this.uNight, this.uUltra), boat: boatMat(this.uNight),
      fac: this.facadeMat(), terr: this.terrainMat(),
      carSh: new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, ...off(-5) }),
      glow: new THREE.PointsMaterial({ map: TX.glow(), size: 2.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      pool: new THREE.MeshBasicMaterial({ map: TX.glow('rgba(255,215,140,.75)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...off(-6) }),
      beam: new THREE.MeshBasicMaterial({ map: TX.glow('rgba(255,245,215,.8)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...off(-6) }),
    };
    { // desgaste ligero del asfalto: rodadas y contraste de rugosidad entre huellas y aceite
      const m = this.m.asph, antes = m.onBeforeCompile, clave = m.customProgramCacheKey();
      m.onBeforeCompile = (s, r) => { antes.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 q=vMapUv*6.0;
          float n1=texture2D(oN,q*0.032).r, n2=texture2D(oN,q*0.17).r;
          diffuseColor.rgb *= 0.80 + 0.24*n1 + 0.08*(n2-0.5);
          if(abs(q.y)<16.){
            float c=abs(mod(q.y,3.2)-1.6);
            float rodada=1.-smoothstep(.18,.44,abs(c-.82));
            float aceite=(1.-smoothstep(.04,.42,c))*0.65;
            diffuseColor.rgb *= 1. + .16*rodada - .18*aceite;
            _specK *= 0.65 + 0.85*rodada - 0.35*aceite + 0.25*n1;
          }
        }`); };
      m.customProgramCacheKey = () => clave + 'desgaste3';
    }
    // lejos, el terreno es la foto aerea de verdad
    this.uMo = mosaico(M); {
      const m = this.m.terr, antes = m.onBeforeCompile, clave = m.customProgramCacheKey(), U = this.uMo;
      m.onBeforeCompile = (s, r) => { antes.call(m, s, r); Object.assign(s.uniforms, U);
        s.vertexShader = 'varying vec3 vMo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMo=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = 'uniform sampler2D uMos; uniform vec4 uMosR; uniform float uHay; varying vec3 vMo;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          if(uHay>.5) diffuseColor.rgb=mix(diffuseColor.rgb, texture2D(uMos,(vMo.xz-uMosR.xy)/uMosR.zw).rgb*.84, smoothstep(160.,360.,length(vViewPosition)));`); };
      m.customProgramCacheKey = () => clave + 'mosaico';
    }
    for (const k of ['losa', 'rosa']) if (this.m[k]) this.relieve(this.m[k], .012);
    this.fach = new Map(); for (const f of FACH) { const i = M.inBuilding(...f.p); if (i >= 0) this.fach.set(M.own[i], f); }
    this.poolGeo = new THREE.PlaneGeometry(18, 18).rotateX(-Math.PI / 2);
    this.treeShadowQ = typeof window !== 'undefined' && window.SV_Q !== undefined ? window.SV_Q : 2;
    this.setNight(0);
    this.buildGlobal();
  }
  ensureNormals(on = true) {
    if (on) { this.fN?.userData.load?.(); this.gN?.userData.load?.(); }
    const list = [this.m.asph, this.m.pave, this.m.prom, this.m.dirt, this.m.roof, this.m.tile, this.m.obra, this.m.talud, ...Object.values(this.veg?.mats || {})];
    for (const m of list) {
      if (!m) continue;
      if (m.userData.nm === undefined) m.userData.nm = m.normalMap || null;
      if (!m.userData.nm) continue;
      const target = on ? m.userData.nm : null;
      if (m.normalMap !== target) { m.normalMap = target; m.needsUpdate = true; }
    }
  }
  setTreeShadowMode(q) {
    this.treeShadowQ = q;
    for (const c of this.chunks.values()) c.group.traverse(o => {
      if (o.isInstancedMesh && o.userData.treePart) {
        o.castShadow = !!o.userData.origSh && (q >= 2 || (q === 1 && !o.userData.isLeaf));
      } else if (o.isInstancedMesh && o.userData.treeBlob) {
        o.visible = q === 0;
      }
    });
  }
  ck(x, z) { return key(Math.floor((x - this.M.X0) / 256), Math.floor((z - this.M.Z0) / 256)); }
  // h (rumbo) y ya (altura actual) deciden si se esta sobre un puente o pasando por debajo
  groundY(x, z, h, ya) {
    const M = this.M; let y = M.H(x, z);
    const t = M.puente?.(x, z, h == null || ya != null ? null : Math.sin(h), h == null || ya != null ? null : Math.cos(h), ya);
    if (t != null && (ya != null ? ya > t - 1.6 : h != null)) y = t;
    const r = M.nearRoad(x, z, 12, e => e.cls !== 10);
    if (r) {
      const e = r.e, sw = this.sidewalkW(e.cls);
      if (r.d < e.hw) y += .06; else if (sw && r.d < e.hw + sw + 2.1 && M.urban(x, z)) y += .2; else y += .02;
    }
    for (const d of this.decks) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && inPoly(x, z, d.p)) y = Math.max(y, d.y);
    return y;
  }
  groundY_(c) { const t = this.M.puente?.(c.x, c.z, Math.sin(c.h), Math.cos(c.h)); if (t != null) return t + .2; if (c.gy === undefined || Math.abs(c.x - c.gx) + Math.abs(c.z - c.gz) > 1) { c.gx = c.x; c.gz = c.z; c.gy = this.groundY(c.x, c.z) - this.M.H(c.x, c.z); } return this.M.H(c.x, c.z) + c.gy; }
  sidewalkW(c) { return c === 2 || c === 3 ? 2.8 : c === 4 ? 2.4 : c >= 5 && c <= 7 ? 1.7 : 0; }
  // suelo duro donde un arbol necesita alcorque: la acera (con su altura y la direccion de la calle) o una plaza; null si es jardin
  pavimento(x, z) {
    const M = this.M, r = M.nearRoad(x, z, 12, e => e.cls < 12 && e.cls !== 10);
    if (r && M.urban(x, z)) { const e = r.e, sw = this.sidewalkW(e.cls), lado = (x - r.x) * -r.dz + (z - r.z) * r.dx > 0; if (sw && r.d > e.hw - .5 && r.d < e.hw + (lado ? this.parkW(e) : 0) + sw + .1) return { y: .2, dx: r.dx, dz: r.dz }; if (e.cls === 11 && r.d < e.hw) return { y: .06, dx: r.dx, dz: r.dz }; }
    for (const A of M.cA.get(key(Math.floor((x - M.X0) / 256), Math.floor((z - M.Z0) / 256))) || []) if ((A.k === 3 || A.k === 11) && dentro(x, z, A.r[0])) return { y: A.k === 11 ? .2 : .05, dx: 0, dz: 1 };
    return null;
  }
  // ¿hay una pista deportiva en este punto (poligono real + 0.8m de margen)?
  enPista(x, z) {
    const P = this.M.pol;
    if (!this.cajas) {
      this.cajas = [];
      for (let i = 0; i < P.N; i++) if (P.a[i] === 7) {
        let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
        const pts = [];
        for (let k = P.off[i]; k < P.off[i + 1]; k++) {
          const px = P.xy[2 * k], pz = P.xy[2 * k + 1];
          pts.push([px, pz]);
          a = Math.min(a, px); c = Math.max(c, px);
          b = Math.min(b, pz); d = Math.max(d, pz);
        }
        this.cajas.push([a - .8, b - .8, c + .8, d + .8, pts]);
      }
    }
    for (const q of this.cajas) {
      if (x <= q[0] || z <= q[1] || x >= q[2] || z >= q[3]) continue;
      const pts = q[4];
      if (dentro(x, z, pts)) return true;
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
        const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l2 = dx * dx + dz * dz;
        const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((x - p0[0]) * dx + (z - p0[1]) * dz) / l2)) : 0;
        if ((x - (p0[0] + dx * t)) ** 2 + (z - (p0[1] + dz * t)) ** 2 < .64) return true;
      }
    }
    return false;
  }
  parkW(e) {
    if (e.park !== undefined) return e.park;
    let w = 0; const M = this.M;
    if (e.cls >= 4 && e.cls <= 6 && e.len > 25 && hash(e.i) < .86) {
      w = 2.1;
      for (let s = 3; s < e.len; s += 7) { const q = M.at(e, s); if (M.inBuilding(q.x + q.mx * (e.hw + 3), q.z + q.mz * (e.hw + 3)) >= 0 || !M.urban(q.x, q.z)) { w = 0; break; } }
    }
    return e.park = w;
  }
  // ----------------------------------------------------------------- terreno
  terrain(cx, cz) {
    const M = this.M, N = 16, pos = [], nor = [], idx = [], i0 = cx * N, j0 = cz * N;
    if (i0 + N >= M.gw || j0 + N >= M.gh || i0 < 0 || j0 < 0) return null;
    const h = (i, j) => M.hg[Math.max(0, Math.min(M.gh - 1, j)) * M.gw + Math.max(0, Math.min(M.gw - 1, i))];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const a = i0 + i, b = j0 + j; pos.push(M.X0 + a * M.G, h(a, b), M.Z0 + b * M.G);
      const nx = h(a - 1, b) - h(a + 1, b), nz = h(a, b - 1) - h(a, b + 1), l = Math.hypot(nx, 32, nz); nor.push(nx / l, 32 / l, nz / l);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * 17 + i; idx.push(a, a + 17, a + 1, a + 1, a + 17, a + 18); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, this.m.terr); m.receiveShadow = true; m.matrixAutoUpdate = false; this.scene.add(m); return m;
  }
  // ----------------------------------------------------------------- geometria fija (puerto, aeropuerto, piscinas, vias)
  buildGlobal() {
    const M = this.M, P = M.pol, col_ = new GB([['color', 3]]), mark = new GB([['uv', 2]]), asph = new GB([['uv', 2]]);
    const uvw = p => [[p[0] / 8, p[2] / 8]];
    this.decks = []; this.piers = []; this.aprons = []; this.runway = null;
    const C = c => { const v = col(c); return () => [v]; };
    for (let i = 0; i < P.N; i++) {
      const t = P.a[i], pts = [];
      for (let k = P.off[i]; k < P.off[i + 1]; k++) pts.push(new THREE.Vector2(P.xy[2 * k], P.xy[2 * k + 1]));
      const tris = THREE.ShapeUtils.triangulateShape(pts, []);
      let cx = 0, cz = 0; pts.forEach(p => { cx += p.x; cz += p.y; }); cx /= pts.length; cz /= pts.length;
      const base = M.H(cx, cz);
      const surf = (gb, yf, extra) => { for (const tr of tris) flat(gb, tr.map(k => [pts[k].x, yf(pts[k]), pts[k].y]), extra); };
      const skirt = (gb, y0, y1, c) => pts.forEach((a, k) => { const b = pts[(k + 1) % pts.length]; const v = col(c); const q = [[a.x, y0, a.y], [b.x, y0, b.y], [b.x, y1, b.y], [a.x, y1, a.y]].map(p => gb.v(p[0], p[1], p[2], 0, 1, 0, v)); gb.quad(...q); });
      if (t === 0) { surf(this.pisc || (this.pisc = new GB([])), () => base + .14, () => []); skirt(col_, base - .2, base + .22, '#f2eee4'); }
      else if (t === 1 || t === 2) {
        const y = t === 1 ? 1.25 : 2.2; surf(col_, () => y, C(t === 1 ? '#c9b893' : '#98948c')); skirt(col_, -2, y, t === 1 ? '#8f7b5c' : '#77736b');
        const xs = pts.map(p => p.x), zs = pts.map(p => p.y); this.decks.push({ p: pts, y, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
        if (t === 1) this.piers.push(pts);
      }
      else if (t === 3 || t === 4) { surf(asph, p => M.H(p.x, p.y) + (t === 3 ? .12 : .1), p => uvw(p)); }
      else if (t === 5) { surf(col_, p => M.H(p.x, p.y) + .07, C('#a9a8a2')); let a = 0; for (let k = 0; k < pts.length; k++) { const q = pts[(k + 1) % pts.length]; a += pts[k].x * q.y - q.x * pts[k].y; } this.aprons.push({ x: cx, z: cz, a: Math.abs(a / 2), p: pts }); }
      else if (t === 6) { surf(col_, p => M.H(p.x, p.y) + .1, C('#5d6266')); }
      else if (t === 7) pista(this, col_, mark, this.reja || (this.reja = new GB([['uv', 2]])), pts, i);
      if (t === 3) { // eje largo de la pista
        let best = 0, A, B; for (const a of pts) for (const b of pts) { const d = a.distanceToSquared(b); if (d > best) { best = d; A = a; B = b; } }
        if (!this.runway || best > this.runway.len ** 2) this.runway = { ax: A.x, az: A.y, bx: B.x, bz: B.y, len: Math.sqrt(best) };
      }
    }
    const rw = this.runway;
    if (rw) {
      if (rw.ax > rw.bx) [rw.ax, rw.az, rw.bx, rw.bz] = [rw.bx, rw.bz, rw.ax, rw.az];
      const dx = (rw.bx - rw.ax) / rw.len, dz = (rw.bz - rw.az) / rw.len; rw.dx = dx; rw.dz = dz;
      for (let s = 90; s < rw.len - 90; s += 55) this.line(mark, rw.ax + dx * s, rw.az + dz * s, rw.ax + dx * (s + 30), rw.az + dz * (s + 30), .9, .2);
      for (const s0 of [15, rw.len - 55]) for (let o = -16; o <= 16; o += 4) this.line(mark, rw.ax + dx * s0 - dz * o, rw.az + dz * s0 + dx * o, rw.ax + dx * (s0 + 40) - dz * o, rw.az + dz * (s0 + 40) + dx * o, 1.8, .2);
      for (const o of [-20, 20]) for (let s = 0; s < rw.len; s += 60) this.line(mark, rw.ax + dx * s - dz * o, rw.az + dz * s + dx * o, rw.ax + dx * Math.min(rw.len, s + 60) - dz * o, rw.az + dz * Math.min(rw.len, s + 60) + dx * o, .5, .2);
    }
    // vias de tren
    for (const e of M.E) {
      if (e.cls !== RAIL) continue;
      for (let s = 0; s < e.len; s += 8) {
        const a = M.at(e, s), b = M.at(e, Math.min(e.len, s + 8)), v = col('#7d746a'), r = col('#4a4d52');
        const tab = q => Math.max(M.H(q.x, q.z), M.puente?.(q.x, q.z, q.dx, q.dz) ?? -1e9); // puentes del tren
        const ya = tab(a), yb = tab(b);
        const strip = (o0, o1, dy, c) => flat(col_, [[a.x + a.mx * o0, ya + dy, a.z + a.mz * o0], [a.x + a.mx * o1, ya + dy, a.z + a.mz * o1], [b.x + b.mx * o1, yb + dy, b.z + b.mz * o1], [b.x + b.mx * o0, yb + dy, b.z + b.mz * o0]], () => [c]);
        strip(-1.7, 1.7, .08, v); strip(-.78, -.68, .2, r); strip(.68, .78, .2, r);
      }
    }
    const mu = new GB([]), cara = (gb, q, N, ...e) => { const [a, b, , d] = q, n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(); if (n.dot(new THREE.Vector3(...N)) < 0) { n.negate(); q.reverse(); } gb.quad(...q.map(p => gb.v(p[0], p[1], p[2], n.x, n.y, n.z, ...e))); };
    muelles(M, (a, b, c, d, k, N) => cara(col_, [a, b, c, d], N, col(k)), (...q) => cara(mu, q, [0, 1, 0]));
    // cada malla junta cosas de toda la comarca: entera no se podria recortar nunca, asi que va en teselas de 512 m
    for (const m of [mu.mesh(this.m.terr), this.pisc && this.pisc.mesh(this.m.agua), this.reja && this.reja.mesh(this.m.rail, { r: false }), this.cesp && this.cesp.mesh(this.m.sue), col_.mesh(this.m.col), asph.mesh(this.m.asph), mark.mesh(this.m.mark)]) if (m) this.scene.add(...trocea(m, 512));
  }
  signMesh(text, x, y, z, ry, w = 1.3) {
    let mat = this.signCache.get(text);
    if (!mat) this.signCache.set(text, mat = new THREE.MeshLambertMaterial({ map: TX.sign(text), side: THREE.DoubleSide }));
    const m = new THREE.Mesh(this.signGeo || (this.signGeo = new THREE.PlaneGeometry(1, .22)), mat);
    m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(w); m.receiveShadow = false; m.userData.fino = true; return m;
  }
  // ----------------------------------------------------------------- chunk
  // sincrono: para cuando la zona tiene que estar lista ya (aparicion, teletransporte)
  build(cx, cz, lod) { const g = this.buildGen(cx, cz, lod); this.plazo = Infinity; return g.next().value; }
  // la construccion se trocea: cede el control en cada punto de control si se ha agotado el presupuesto del fotograma
  *buildGen(cx, cz, lod) {
    const M = this.M, k = key(cx, cz), near = lod === 0, group = new THREE.Group(), X = M.X0 + cx * 256, Z = M.Z0 + cz * 256;
    const G = {
      fac: new GB([['fuv', 2], ['tint', 3], ['lay', 3]]), roof: new GB([['uv', 2], ['color', 3]]), tile: new GB([['uv', 2], ['color', 3]]), sue: new GB([['capa', 1], ['color', 3]]), pint: new GB([['color', 3]]),
      col: new GB([['color', 3]]), rail: new GB([['uv', 2]]), asph: new GB([['uv', 2]]), pave: new GB([['uv', 2]]), prom: new GB([['uv', 2]]), dirt: new GB([['uv', 2]]), mark: new GB([['uv', 2]]), losa: new GB([['uv', 2]]), rosa: new GB([['uv', 2]]), rot: [], agua: new GB([]),
    };
    G.obra = new GB([['uv', 2]]); G.bord = new GB([['uv', 2], ['tipo', 1]]); G.talud = new GB([['uv', 2]]); // obra de puentes
    const inst = {}, parked = [], solids = [], lods = [];
    const put = (type, x, y, z, ry = 0, s = 1, sy = s, sz = s, tx = 0, tz = 0) => {
      const esArbol = ARBOLES.has(type), mCal = esArbol ? .85 : .25, mBici = esArbol ? 1.25 : .35;
      if ((!EN_CALZADA.has(type) && (M.calzada(x, z, mCal) || M.enCarrilBici?.(x, z, mBici) || M.sinVia?.(x, z))) || (type === 'aro' && (M.calzada(x, z, .25) || M.enCarrilBici?.(x, z, .6))) || M.ocupado?.(x, z) || this.enPista(x, z)) { this.quitados = (this.quitados || 0) + 1; return false; }
      if (CON_ALCORQUE.has(type)) { const via = this.pavimento(x, z); if (via && !M.calzada(x, z, .55) && !M.enCarrilBici?.(x, z, .75)) put('alcorque', x, M.H(x, z) + via.y, z, Math.atan2(via.dx, via.dz), .76, 1, .76); }
      (inst[type] || (inst[type] = [])).push([x, y, z, ry, s, sy, sz, tx, tz]);
      return true;
    };
    // ---- calles
    const signed = new Set(); G.sol = solids; G.cercas = put.cercas = new Cercas(); G.evita = near ? [...(M.cP.get(k) || []).filter(p => p.t >= 3).map(p => [p.x, p.z, p.t === 5 ? 5.5 : p.t === 3 ? 4 : 2.2]), ...(M.cD.get(k) || []).map(d => [d[1], d[2], 2.6])] : [];
    if (near && M.cV) { const V = M.cV, q = cz * M.NCX + cx; for (let i = V.off[q]; i < V.off[q + 1]; i++) if (V.k[i] >> 4 !== 3) G.evita.push([X + V.x[i] + hash(i * 1.37), Z + V.z[i] + hash(i * 2.91), .75]); }
    for (const pc of M.cE.get(k) || []) { this.road(G, pc, near, put, parked, group, signed); if (this.toca()) yield; }
    rocas(this, k, X, Z, near, put, solids); if (this.toca()) yield; // calas y acantilados
    detalleCalle(this, G, k, near, put, parked, solids);
    if (this.toca()) yield;
    // ---- edificios
    // un bloque mide 256 m: sus edificios cercanos van en cuatro mallas, y la que queda fuera de la camara no se dibuja
    const cuartos = near ? Array.from({ length: 4 }, () => ({ ...G, fac: new GB([['fuv', 2], ['tint', 3], ['lay', 3]]), col: new GB([['color', 3]]), rail: new GB([['uv', 2]]) })) : null;
    for (const i of M.cB.get(k) || []) { casa(this, cuartos ? cuartos[(M.bc[2 * i] > X + 128 ? 1 : 0) + (M.bc[2 * i + 1] > Z + 128 ? 2 : 0)] : G, i, near, put); if (this.toca()) yield; }
    for (const h of M.cH.get(k) || []) { const c = Math.cos(0), ob = new Obra(G, h.o[0], h.o[1], h.F[0], h.F[1], M.H(h.o[0] - h.F[0] * 2, h.o[1] - h.F[1] * 2) + .12, near); h.f(ob); for (const [a, b, s, tipo = 'palm', ancho = .95] of h.palmas || []) { const x = h.o[0] + h.F[1] * a + h.F[0] * b, z = h.o[1] - h.F[0] * a + h.F[1] * b; if (put(tipo, x, M.H(x, z), z, hash(a * 7 + b) * 6.28, ancho, s) && near && ancho >= .9) solids.push([x, z, .3]); } for (const [a, b, c] of h.coches || []) { const x = h.o[0] + h.F[1] * a + h.F[0] * b, z = h.o[1] - h.F[0] * a + h.F[1] * b; parked.push({ x, z, y: M.H(x, z) + .06, h: Math.atan2(-h.F[0], -h.F[1]), type: CARTYPES[(a * 7 + 40) % 4 | 0], color: CARCOL[c % CARCOL.length] }); } }
    if (this.toca()) yield;
    // ---- puntos del mapa
    for (const p of M.cP.get(k) || []) {
      if (this.toca()) yield;
      const y = M.H(p.x, p.z);
      if (p.t <= 2) { if (!M.cV && M.inBuilding(p.x, p.z) < 0 && put(['tree', 'palm', 'pine'][p.t], p.x, y, p.z, hash(p.x) * 6, .8 + hash(p.z) * .45)) solids.push([p.x, p.z, .3]); }
      else if (p.t === 3) {
        const r = M.nearRoad(p.x, p.z, 7, e => e.cls < 10); if (!r) continue; const q = (a, b) => [r.x + r.dx * a - r.dz * b, 0, r.z + r.dz * a + r.dx * b], hw = r.e.hw, pw = this.parkW(r.e);
        if (zona(p.x, p.z) === 'salou') { const c = [q(-1.75, -hw), q(-1.75, hw + pw), q(1.75, hw + pw), q(1.75, -hw)]; c.forEach(v => v[1] = M.H(v[0], v[2]) + .072); flat(G.pint, c, () => [ROJO]); }
        for (let o = -hw + .35; o < hw + pw - .2; o += 1) { const c = [q(-1.7, o), q(-1.7, o + .5), q(1.7, o + .5), q(1.7, o)]; c.forEach(v => v[1] = M.H(v[0], v[2]) + .085); flat(G.mark, c, v => [[v[0] / 2, v[2] / 2]]); }
        if (r.e.cls <= 6) {
          const stop = (s0, s1, o0, o1) => { const c = [q(s0, o0), q(s0, o1), q(s1, o1), q(s1, o0)]; c.forEach(v => v[1] = M.H(v[0], v[2]) + .086); flat(G.mark, c, v => [[v[0] / 2, v[2] / 2]]); };
          stop(-3.3, -2.95, 0, hw - .2);
          if (!r.e.one) stop(2.95, 3.3, -hw + .2, 0);
        }
        if (near && r.e.cls < 8) for (const sg of [1, -1]) { const v = q(-2.1 * sg, sg * (hw + (sg > 0 ? pw : 0) + .5)); if (M.inBuilding(v[0], v[2]) < 0 && !M.insideRoad(v[0], v[2], r.e, .3)) put('paso', v[0], M.H(v[0], v[2]) + .2, v[2], Math.atan2(-r.dx * sg, -r.dz * sg)); }
      } else if (near) {
        const r = M.nearRoad(p.x, p.z, 12, e => e.cls < 10);
        const face = r ? Math.atan2(r.x - p.x, r.z - p.z) : hash(p.x) * 6;
        let x = p.x, z = p.z;
        if (r && r.d < r.e.hw + .8 && (p.t === 4 || p.t === 5 || p.t === 7)) { const nx = -r.dz, nz = r.dx, s = (x - r.x) * nx + (z - r.z) * nz >= 0 ? 1 : -1, d = r.e.hw + 1.1; x = r.x + nx * s * d; z = r.z + nz * s * d; }
        const t = { 4: 'signal', 5: 'busstop', 6: 'bench', 7: farola(M, x, z, r ? r.e.cls : 11), 8: 'fountain', 9: 'art', 12: 'pylon' }[p.t];
        if (t && M.inBuilding(x, z) < 0 && !this.enPista(x, z) && put(t, x, this.groundY(x, z), z, p.t === 7 ? face - Math.PI / 2 : face) && p.t !== 6) solids.push([x, z, p.t === 8 ? 2.5 : .25]);
      }
    }
    // ---- vegetacion real: cada copa vista en la foto aerea, con su radio
    if (M.cV) {
      const V = M.cV, q = cz * M.NCX + cx, pis = M.cZ.get(k);
      for (let i = V.off[q]; i < V.off[q + 1]; i++) {
        if (this.toca()) yield;
        const r = hash(i * 1.37), r2 = hash(i * 2.91); let x = X + V.x[i] + r, z = Z + V.z[i] + r2, T = V.k[i] >> 4, R = ((V.k[i] & 15) + 1) / 2; if (!near && T === 3 || T !== 3 && this.paso(x, z)) continue;
        // apartar de la calzada y del carril bici antes de plantar (y descartar si no cabe fuera)
        const e = M.nearRoad(x, z, 12, e => e.cls < 10); const s = e && (x - e.x) * -e.dz + (z - e.z) * e.dx < 0 ? -1 : 1, pk = e && s > 0 ? this.parkW(e.e) : 0;
        if (e && e.d < e.e.hw + pk + (T === 3 ? .5 : .95)) { if (T === 3) continue; const d = e.e.hw + pk + 1.05; if (d - e.d > 4.5) continue; x = e.x - e.dz * s * d; z = e.z + e.dx * s * d; if (M.insideRoad(x, z, e.e, .6)) continue; }
        const cb = M.enCarrilBici?.(x, z, T === 3 ? .5 : 1.3);
        if (cb) { if (T === 3 || cb.falta > 3.6) continue; x += cb.x * (cb.falta + .15); z += cb.z * (cb.falta + .15); if (M.enCarrilBici?.(x, z, 1.2) || M.calzada(x, z, .85)) continue; }
        if (T !== 3 && (M.calzada(x, z, .85) || M.sinVia?.(x, z) || this.enPista(x, z) || G.evita.some(v => v[2] >= 2 && Math.hypot(v[0] - x, v[1] - z) < v[2] + .4))) continue;
        if (M.libre.some(([a, b, d]) => Math.hypot(x - a, z - b) < d)) continue;
        if (M.inBuilding(x, z) >= 0 || pis && pis.some(p => { const u = (x - p.x) * Math.cos(p.a) + (z - p.z) * Math.sin(p.a), v = (z - p.z) * Math.cos(p.a) - (x - p.x) * Math.sin(p.a); return Math.abs(u) < p.w / 2 + .4 && Math.abs(v) < p.h / 2 + .4; })) continue; const y = M.H(x, z); const cc = M.C(x, z), duro = cc === 7 || cc === 14 || cc === 6 || cc === 16 || !!e && M.urban(x, z) && e.d < e.e.hw + pk + this.sidewalkW(e.e.cls); if (y < .3 || T !== 2 && M.C(x, z) === 11 && M.urban(x, z)) continue; const j = .92 + r * .16;
        const Hm = V.h.length ? V.h[i] / 4 : 0, alt = (h0, lo = .55, hi = 2.1) => Math.max(lo, Math.min(hi, Hm / h0)), pe = T !== 3 && T !== 1 && near ? M.nearRoad(x, z, 7, e => e.eje && e.eje.peatonal) : null; let aro = false;
        if (cc === 13 && T !== 3) continue; // en el recinto del aeropuerto lo alto son postes y aviones, no arboles
        if (T === 1 && near && e && e.e.eje && e.e.eje.linea) T = 0;
        let puesto = false;
        if (T === 1) { const c = Hm > 11 ? 'washi' : R > 2.9 && Hm < 9 ? 'canaria' : 'palm', s = c === 'canaria' ? R / 3.6 : c === 'washi' ? .95 + r * .2 : Math.max(.8, Math.min(1.3, R / 2.5)); puesto = put(c, x, y, z, r * 6.28, s * j, c === 'canaria' ? alt(7.2) : c === 'washi' ? alt(12) : alt(8.8, .4, 1.7)); }
        else if (pe) { puesto = put('magnolia', x, y, z, r * 6.28, Math.max(.75, R / 1.9), alt(5.2, .7, 1.7)); aro = puesto; }
        else if (T === 3 && duro) { if (r < .34 && e && e.d < e.e.hw + pk + 7 && !e.e.eje) { const a = Math.atan2(e.dx, e.dz) + Math.PI / 2, gy = this.groundY(x, z); if (gy - y < .5 && put('jardinera', x, gy, z, a)) { put(r2 < .5 ? 'adelfa' : 'bush', x, gy + .42, z, r * 6.28, .5, .55); if (near) solids.push([x, z, .6]); } } }
        else if (T === 3) { if (r2 < .2 && R > .9) put('adelfa', x, y, z, r * 6.28, R / 1.1, alt(1.7, .5, 1.6)); else put('bush', x, y, z, r * 6.28, R / .95, alt(1.05, .5, 1.9)); }
        else if (T === 2 && R > 3.4 && Hm > 7) puesto = put('pinon', x, y, z, r * 6.28, R / 5.3, alt(10.4)); else if (T === 2) puesto = put('pine', x, y, z, r * 6.28, Math.max(.45, R / 3.1), alt(7.4));
        else if (T === 4) puesto = put('olivo', x, y, z, r * 6.28, R / 1.95, alt(4, .6, 2));
        else if (Hm && Hm < 1.7) put('bush', x, y, z, r * 6.28, R / .95, alt(1.05, .8, 1.7)); else if (Hm && Hm < 2.9) puesto = put('ficus', x, y, z, r * 6.28, Math.max(.5, R / 1.35), alt(4.5, .4));
        else if (Hm > 4.6 && R < 4.2 && e && M.urban(x, z) && e.d < e.e.hw + pk + 4.6) puesto = put('platan', x, y, z, r * 6.28, Math.max(.72, R / 2.35), alt(8.2, .55, 1.9));
        else if (R < 1.5) puesto = put('ficus', x, y, z, r * 6.28, Math.max(.7, R / 1.35), alt(4.5)); else if (R > 3.1 || Hm > 9) puesto = put('arbolon', x, y, z, r * 6.28, Math.max(.5, R / 4.3), alt(9.1)); else puesto = put('tree', x, y, z, r * 6.28, R / 2.2, alt(5.6));
        if (aro) { put('aro', x, y + .05, z, r * 6.28); solids.push([x, z, .7]); }
        else if (near && puesto && T !== 3) { solids.push([x, z, .3]); if (duro && T !== 2 && !M.calzada(x, z, .7) && !M.enCarrilBici?.(x, z, .95)) { const gy = this.groundY(x, z), a = e ? Math.atan2(e.dx, e.dz) : 0, ca = Math.cos(a), sa = Math.sin(a), Q = (w, h) => [[-w, -w], [w, -w], [w, w], [-w, w]].map(([u, v]) => [x + u * ca + v * sa, gy + h, z - u * sa + v * ca]); if (gy - y < .3) { if (this.R <= 1) { flat(G.col, Q(.62, .012), () => [BORDA]); flat(G.sue, Q(.52, .02), () => [[0], TIERRA]); } else { const o = Q(.64, .062), b = Q(.64, 0), n = Q(.52, .062), d_ = Q(.52, .02), cT = BORDA, cS = BORDA.map(v => v * .8), V = (p, nx, ny, nz, c) => G.col.v(p[0], p[1], p[2], nx, ny, nz, c); for (let k = 0; k < 4; k++) { const k1 = (k + 1) & 3, u0 = o[k], u1 = o[k1], v0 = n[k], v1 = n[k1], w0 = b[k], w1 = b[k1], dx = u1[0] - u0[0], dz = u1[2] - u0[2], l = Math.hypot(dx, dz) || 1, snx = dz / l, snz = -dx / l; G.col.quad(V(u0, 0, 1, 0, cT), V(v0, 0, 1, 0, cT), V(v1, 0, 1, 0, cT), V(u1, 0, 1, 0, cT)); G.col.quad(V(w0, snx, .2, snz, cS), V(u0, snx, .2, snz, cS), V(u1, snx, .2, snz, cS), V(w1, snx, .2, snz, cS)); G.col.quad(V(v0, -snx, .2, -snz, cS), V(d_[k], -snx, .2, -snz, cS), V(d_[k1], -snx, .2, -snz, cS), V(v1, -snx, .2, -snz, cS)); } flat(G.sue, d_, () => [[0], TIERRA]); } } } }
      }
    }
    // ---- calles vestidas: arboles, mobiliario y verde donde el mapa no pone nada
    {
      const ya = G.evita.slice(); for (const t in inst) for (const v of inst[t]) ya.push([v[0], v[2], .8]);
      const sitios = creaSitios(ya), pon = (t, x, z, ry, s) => put(t, x, this.groundY(x, z), z, ry, s), solido = (x, z, r) => { if (!this.enPista(x, z) && !M.calzada(x, z, .25) && !M.enCarrilBici?.(x, z, .45) && !M.sinVia?.(x, z)) solids.push([x, z, r]); };
      for (const pc of M.cE.get(k) || []) { adornaCalle(M, pc, near, e => this.parkW(e), c => this.sidewalkW(c), sitios, pon, solido); if (this.toca()) yield; }
      for (const A of M.cA.get(k) || []) { adornaZona(M, A, near, sitios, pon, solido, dentro); if (this.toca()) yield; }
    }
    // ---- monte y campo sin detalle en la foto, y sombrillas de playa
    const pobre = this.R <= 1 || this.modesta && this.R <= 2, step = near ? (pobre ? 5 : 3.5) : pobre ? 10 : 7; // en graficas modestas, menos matas
    for (let a = 0; a < 256; a += step) for (let b = 0; b < 256; b += step) {
      if (this.toca()) yield;
      const r = hash((X + a) * 7.31 + (Z + b) * 3.17), x = X + a + r * step, z = Z + b + hash(r * 91) * step, c = M.C(x, z), r2 = hash(r * 57.3); if (c > 5 && c !== 10 && c !== 12) continue; if (c !== 1 && c !== 2 && c !== 3 && c !== 10 && c !== 12 && M.urban(x, z) || this.paso(x, z)) continue;
      let t = null, pr = 0;
      if (c === 3) { // pinar mediterraneo: carrascos y piñoneros, alguna encina y algarrobo, y debajo lentisco, romero y palmito. Por rodales
        const rodal = hash(Math.floor(x / 37) * 3.7 + Math.floor(z / 41) * 9.1), v = hash(r * 131 + r2 * 17); pr = near ? .86 : .62;
        t = v < .30 + rodal * .16 ? (rodal < .3 ? 'pinon' : rodal < .72 ? 'pine' : 'carrasco') : v < .52 ? (v * 100 % 1 < .5 ? 'carrasco' : rodal > .6 ? 'encina' : 'pine') : !near ? 'carrasco' : v < .74 ? 'lentisco' : v < .87 ? 'romero' : v < .94 ? 'palmito' : 'algarrobo'; } else if (c === 12) { t = r2 < .2 ? 'lentisco' : r2 < .34 ? 'romero' : r2 < .40 ? 'palmito' : r2 < .45 ? 'bush' : 'flor'; pr = .65; } else if (c === 5) { t = r2 < .45 ? 'olivo' : 'bush'; pr = .6; } else if (c === 2) { t = r2 < .1 ? 'pine' : r2 < .18 ? 'tree' : r2 < .3 ? 'bush' : 'flor'; pr = .42; }
      else if (c === 1 && near) { if (!M.playa(x, z) || this.enPista(x, z)) continue; t = 'umbrella'; pr = .2; } else if (c === 10) { t = r2 < .08 ? 'pine' : 'bush'; pr = .18; } else if (c === 4 || c === 0) { t = r2 < .03 ? 'pine' : r2 < .08 ? 'bush' : 'flor'; pr = .16; }
      if (!t || r2 > pr) continue; const y = M.H(x, z); if (y < .3 || M.nearRoad(x, z, 6.5) || M.inBuilding(x, z) >= 0) continue;
      { const e = t === 'umbrella' ? 1 : t === 'pinon' ? .55 + hash(r2 * 77) * .4 : .68 + hash(r2 * 77) * .62; put(t, x, y, z, r * 40, e, e * (t === 'umbrella' ? 1 : .88 + hash(r * 53) * .3)); }
    }
    if (this.toca()) yield;
    // ---- mallas
    const add = (m) => m && group.add(m);
    const roof = G.roof.mesh(this.m.roof); add(G.fac.mesh(this.m.fac, { c: near })); add(roof); add(G.tile.mesh(this.m.tile, { c: near })); add(G.sue.mesh(this.m.sue)); add(G.pint.mesh(this.m.pint)); add(G.agua.mesh(this.m.agua));
    add(G.col.mesh(this.m.col, { c: near })); { const rl = G.rail.mesh(this.m.rail, { r: false }); if (rl) { rl.userData.fino = true; add(rl); } } add(G.obra.mesh(this.m.obra, { c: near })); add(G.talud.mesh(this.m.talud)); add(G.asph.mesh(this.m.asph));
    add(G.pave.mesh(this.m.pave)); add(G.prom.mesh(this.m.prom)); add(G.dirt.mesh(this.m.dirt)); add(G.mark.mesh(this.m.mark)); add(G.bord.mesh(this.m.bord)); add(G.losa.mesh(this.m.losa)); add(G.rosa.mesh(this.m.rosa));
    for (const q of cuartos || []) {
      add(q.fac.mesh(this.m.fac, { c: near })); add(q.col.mesh(this.m.col, { c: near })); const rl = q.rail.mesh(this.m.rail, { r: false }); if (rl) { rl.userData.fino = true; add(rl); }
      if (this.toca()) yield;
    }
    if (G.rot.length) { // rotulos con el nombre real de cada local
      const { T, uv } = yield* TX.rotulos(G.rot, window.SV_TEX > 512 ? 40 : window.SV_TEX > 384 ? 32 : 24, () => this.toca()), g = new GB([['uv', 2]]); G.rot.forEach((r, i) => { const [a, b, c, d] = uv[i], n = r[4], P = r[3], q = [[a, b], [c, b], [c, d], [a, d]].map((w, j) => g.v(P[j][0], P[j][1], P[j][2], n[0], 0, n[1], w)); g.quad(...q); });
      const m = new THREE.MeshLambertMaterial({ map: T, emissive: 0xffffff, emissiveMap: T, emissiveIntensity: this.uNight.value * .75, side: THREE.FrontSide }), me = g.mesh(m); me.userData.rot = m; this.rotM.add(m); group.add(me);
    }
    const o = new THREE.Object3D(), VERDE = new Set(['plat', 'magn', 'leaf', 'deep', 'olive', 'pine', 'frond', 'h_platano', 'h_pino', 'h_olivo', 'h_adelfa', 'h_ficus', 'h_almez']);
    const manada = (geo, mat, l, sh, tono) => {
      const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((v, i) => { o.position.set(v[0], v[1], v[2]); o.rotation.set(0, v[3], 0); if (v[7] || v[8]) o.quaternion.premultiply(INCLINA.setFromUnitVectors(ARRIBA, NORMAL.set(v[7], 1, v[8]).normalize())); o.scale.set(v[4], v[5], v[6]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (tono) { const a = hash(v[0] * 3.3 + v[2]), b = hash(v[0] + v[2] * 5.1); im.setColorAt(i, _tc.setRGB(.84 + a * .26, .88 + b * .2, .80 + a * .18)); } });
      im.userData.t = l.t; im.castShadow = sh; im.receiveShadow = false; im.computeBoundingSphere(); return im;
    };
    const tandas = []; for (const t in inst) { const L = inst[t]; if (!this.veg[t] || L.length < 170) { tandas.push([t, L]); continue; } const C = new Map(), lado = L.length > 520 ? 64 : 128; for (const v of L) { const q = (v[0] - X) / lado | 0, u = (v[2] - Z) / lado | 0, c = q * 9 + u; let a = C.get(c); if (!a) C.set(c, a = []); a.push(v); } for (const a of C.values()) tandas.push([t, a]); }
    for (const [t, l] of tandas) {
      if (this.toca()) yield;
      l.t = t; const v = this.veg[t], box = new THREE.Box3(); for (const p of l) box.expandByPoint(o.position.set(p[0], p[1], p[2])); const c = box.getCenter(new THREE.Vector3()), r = box.getSize(o.position).length() / 2;
      if (v) {
        const mk = (L, sh) => { const g = new THREE.Group(); for (const [geo, m] of L) { const isLeaf = VERDE.has(m), q = this.treeShadowQ ?? 2, im = manada(geo, m ? this.veg.mats[m] : this.m.prop, l, !!sh && (q >= 2 || (q === 1 && !isLeaf)), isLeaf); im.userData.treePart = true; if (m?.startsWith('h_')) { im.onBeforeShadow = mediaCopa; im.onAfterShadow = copaEntera; } im.userData.isLeaf = isLeaf; im.userData.origSh = !!sh; g.add(im); } group.add(g); return g; };
        let far = null;
        if (this.imp && t !== 'seto') { const h = this.imp.de(t, v.hi); if (h) { far = manada(h.geo, h.m, l, false, true); group.add(far); } }
        if (!near) { if (!far) mk(v.lo, false); }
        else if (this.R <= 1) { const lo = mk(v.lo, false); if (far) far.visible = false;
          lods.push({ x: c.x, z: c.z, r, hi: lo, mid: null, lo, far, d: 45, max: MATAS.has(t) ? 180 : 1e9 }); }
        else { const lo = mk(v.lo, t === 'seto'), hi = mk(v.hi, !MATAS.has(t)); hi.visible = false; if (far) far.visible = false;
          lods.push({ x: c.x, z: c.z, r, hi, mid: null, lo, far, d: t === 'seto' ? 48 : MATAS.has(t) ? 34 : 50, max: MATAS.has(t) ? 240 : 1e9 }); }
      } else { const im = manada(this.P[t], ROCAS.includes(t) ? this.m.roca : this.m.prop, l, near && SOMBRA.has(t)); group.add(im); if (near) lods.push({ x: c.x, z: c.z, r, hi: im, d: RANGO[t] || 115 }); }
    }
    if (near && this.treeShGeo && this.treeShMat) {
      const ts = [];
      for (const t in inst) if (CON_ALCORQUE.has(t)) for (const v of inst[t]) ts.push([v[0], this.groundY(v[0], v[2]), v[2], Math.max(.65, Math.min(1.45, v[4] * .95))]);
      if (ts.length) {
        const shIm = new THREE.InstancedMesh(this.treeShGeo, this.treeShMat, ts.length);
        ts.forEach((v, i) => { o.position.set(v[0], v[1], v[2]); o.rotation.set(0, 0, 0); o.scale.set(v[3], 1, v[3]); o.updateMatrix(); shIm.setMatrixAt(i, o.matrix); });
        shIm.userData.treeBlob = true; shIm.visible = (this.treeShadowQ ?? 2) === 0; shIm.computeBoundingSphere(); group.add(shIm);
      }
    }
    if (this.toca()) yield;
    // luz de las farolas
    const L3 = []; for (const q in inst) { const z = LUZ[q.split('/')[0]]; if (z) for (const v of inst[q]) for (const [a, h] of z) L3.push([v[0] + a * Math.cos(v[3]), v[1] + h, v[2] - a * Math.sin(v[3])]); }
    if (L3.length) {
      const gp = new Float32Array(L3.length * 3), pool = new THREE.InstancedMesh(this.poolGeo, this.m.pool, L3.length);
      L3.forEach(([x, y, z], i) => { gp.set([x, y, z], i * 3); o.position.set(x, this.M.H(x, z) + .24, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); pool.setMatrixAt(i, o.matrix); });
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); pg.computeBoundingSphere();
      pool.computeBoundingSphere(); group.add(pool, new THREE.Points(pg, this.m.glow)); group.userData.luces = L3;
    }
    if (this.toca()) yield;
    // coches aparcados
    for (let i = parked.length - 1; i >= 0; i--) if (M.ocupado?.(parked[i].x, parked[i].z)) parked.splice(i, 1);
    if (parked.length) {
      const shIm = new THREE.InstancedMesh(this.carShGeo, this.m.carSh, parked.length);
      shIm.userData.aparcados = true;
      parked.forEach((p, i) => {
        const sc = p.type === 'van' ? 1.15 : p.type === 'suv' ? 1.06 : p.type === 'hatch' ? .9 : 1;
        o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.h, 0); o.scale.set(sc, 1, sc); o.updateMatrix();
        shIm.setMatrixAt(i, o.matrix);
      });
      shIm.computeBoundingSphere(); group.add(shIm);
    }
    const byGeo = new Map();
    for (const p of parked) { const id = p.type; if (!byGeo.has(id)) byGeo.set(id, []); byGeo.get(id).push(p); }
    for (const l of byGeo.values()) {
      const im = new THREE.InstancedMesh(carGeo(l[0].type, '#ffffff', 3), this.m.car, l.length);
      im.userData.aparcados = true; l.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.h, 0); o.scale.setScalar(1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, _tc.set(p.color)); p.mesh = im; p.idx = i; p.m = o.matrix.clone(); });
      im.computeBoundingSphere(); group.add(im); lods.push({ x: X + 128, z: Z + 128, r: 128, hi: im, d: 210 });
    }
    if (this.toca()) yield;
    // nada de esto se mueve: no se recalculan sus matrices en cada fotograma
    group.updateMatrixWorld(true); group.traverse(o => { o.matrixAutoUpdate = false; }); group.matrixWorldAutoUpdate = false;
    this.scene.add(group);
    return { group, lod, parked, solids: solids.filter(([x, z]) => !M.calzada(x, z, .18) && !M.sinVia?.(x, z) && !M.ocupado?.(x, z)), cercas: G.cercas, cx, cz, roof, lods };
  }
}
Object.assign(World.prototype, MATERIALES, CALLES, CARGA);
