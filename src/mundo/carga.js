// Carga por bloques: que se construye, que se suelta y con cuanto detalle. Son metodos de World (this).
import { creaCiudadLejana } from '../lejos.js';
import * as THREE from 'three';
import { b64 } from '../bin.js';
import { carGeo } from '../flota.js';
import { key } from '../map.js';
import { zona } from '../casas.js';
import { Rusas } from '../rusas.js';
import { _tc, ZERO } from './base.js';

export const CARGA = {
  drop(ch) {
    for (const p of ch.parked) this.undetail(p);
    if (ch.viejo) { this.drop(ch.viejo); ch.viejo = null; }
    if (ch.cola) { ch.group.add(...ch.cola); ch.cola = null; }
    this.scene.remove(ch.group);
    ch.group.traverse(o => { if (o.userData.rot) { this.rotM.delete(o.userData.rot); o.userData.rot.map.dispose(); o.userData.rot.dispose(); } if (o.isInstancedMesh) o.dispose(); else if ((o.isMesh || o.isPoints) && o.geometry !== this.signGeo) o.geometry.dispose(); });
  },
  // ----------------------------------------------------------------- ortofoto: suelo y cubiertas con la foto aerea real
  orthoLoad(a, b, res) {
    const M = this.M, S = 352, x0 = M.X0 + a * 256 - 48, z0 = M.Z0 + b * 256 - 48, baked = window.SV_TILES, z = baked ? 17 : res > 1000 ? 19 : res > 500 ? 18 : 17, n = 2 ** z;
    const lon = x => M.lon0 + x / M.kx, lat = v => M.lat0 - v / M.ky;
    const tx = lo => (lo + 180) / 360 * n, ty = la => (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n;
    const c = document.createElement('canvas'); c.width = c.height = res; const g = c.getContext('2d');
    g.fillStyle = '#a89c84'; g.fillRect(0, 0, res, res);
    const jobs = [];
    for (let i = Math.floor(tx(lon(x0))); i <= Math.floor(tx(lon(x0 + S))); i++) for (let j = Math.floor(ty(lat(z0))); j <= Math.floor(ty(lat(z0 + S))); j++) {
      jobs.push(new Promise(ok => {
        const tm = setTimeout(() => ok(0), 15000), done = v => { clearTimeout(tm); ok(v); };
        const im = new Image(); im.crossOrigin = 'anonymous';
        im.onerror = () => done(0);
        im.onload = () => {
          const lo0 = i / n * 360 - 180, lo1 = (i + 1) / n * 360 - 180, la = q => Math.atan(Math.sinh(Math.PI * (1 - 2 * q / n))) * 180 / Math.PI;
          const px = ((lo0 - M.lon0) * M.kx - x0) / S * res, px1 = ((lo1 - M.lon0) * M.kx - x0) / S * res, py = (-(la(j) - M.lat0) * M.ky - z0) / S * res, py1 = (-(la(j + 1) - M.lat0) * M.ky - z0) / S * res;
          g.drawImage(im, px, py, px1 - px + .6, py1 - py + .6); done(1);
        };
        if (baked) { const q = baked[i + '/' + j]; if (q) im.src = 'data:image/jpeg;base64,' + b64(q); else done(0); }
        else im.src = this.ortho.replace('{z}', z).replace('{x}', i).replace('{y}', j);
      }));
    }
    return Promise.all(jobs).then(r => {
      const good = r.filter(Boolean).length;
      if (good) this.orthoOk = true; else if (!baked && !this.orthoOk && (this.orthoBad = (this.orthoBad || 0) + 1) > 5) this.ortho = null; // sin red o bloqueado: suelo dibujado
      if (good < r.length * (baked ? 1 : .8)) return null;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = Math.min(this.R <= 1 ? 2 : 4, this.aniso || 4);
      const m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 });
      m.onBeforeCompile = s => {
        s.uniforms.oTex = { value: t }; s.uniforms.oOrg = { value: new THREE.Vector2(x0, z0) };
        s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
        Object.assign(s.uniforms, this.uG);
        s.fragmentShader = 'uniform sampler2D oTex; uniform vec2 oOrg;\n' + this.groundGL() + s.fragmentShader.replace('#include <map_fragment>', `vec3 _wN=vec3(0.); float _specK=.2;\n#include <map_fragment>
          vec3 ph = texture2D(oTex,(vW.xz-oOrg)/352.0).rgb; float lm = dot(ph,vec3(.3,.59,.11));
          ph = mix(vec3(lm),ph,1.12)*0.74; float nr = 1.0-smoothstep(26.0,110.0,length(vViewPosition));
          if(nr>0.0){ vec3 pb = texture2D(oTex,(vW.xz-oOrg)/352.0,4.5).rgb; float gn = smoothstep(0.0,0.05,pb.g-max(pb.r,pb.b)); vec3 d = ground(gn, _wN, _specK); float dl = dot(d,vec3(.3,.59,.11)); d = mix(d, d*(ph/max(dl,0.05)), 0.22); ph = mix(ph,d,nr*0.94); _wN*=nr; }
          diffuseColor.rgb = ph;`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if(dot(_wN,_wN)>1e-5){ vec3 _nn=normal+mat3(viewMatrix)*(_wN*(.25+.75*uUltra)); float _nl=length(_nn); if(_nl>1e-4) normal=_nn/_nl; }`);
      };
      m.customProgramCacheKey = () => 'orto-nm';
      const rm = new THREE.MeshLambertMaterial(); rm.onBeforeCompile = s => {
        s.uniforms.oTex = { value: t }; s.uniforms.oOrg = { value: new THREE.Vector2(x0, z0) }; s.uniforms.ntex = this.uG.ntex;
        s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = 'uniform sampler2D oTex,ntex; uniform vec2 oOrg; varying vec3 vW;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = texture2D(oTex,(vW.xz-oOrg)/352.0).rgb*0.78*(0.7+0.4*texture2D(ntex,vW.xz/2.1).r);');
      }; rm.customProgramCacheKey = () => 'orto-tejado';
      return { m, t, r: rm };
    });
  },
  orthoStep(cx, cz) {
    if (!this.ortho) return;
    const R = this.R, lowQ = R <= 1 || this.modesta;
    for (let ring = 0; ring <= R && this.orthoBusy < 2; ring++) for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring || this.orthoBusy >= 2) continue;
      const a = cx + i, b = cz + j, k = key(a, b), res = ring === 0 && !window.SV_TILES ? (R >= 3 && !this.modesta ? 1024 : 512) : ring <= 1 ? (lowQ ? 384 : 512) : 256;
      let e = this.orthoC.get(k);
      if (!e) this.orthoC.set(k, e = { a, b, res: 0 });
      if (e.res >= res || e.loading) continue;
      e.loading = true; this.orthoBusy++;
      this.orthoLoad(a, b, res).then(r => {
        e.loading = false; this.orthoBusy--; e.res = res;
        if (!r) return; if (this.orthoC.get(k) !== e) { r.t.dispose(); r.m.dispose(); r.r.dispose(); return; }
        this.initTexture?.(r.t); e.m?.dispose(); e.r?.dispose(); e.t?.dispose(); e.m = r.m; e.r = r.r; e.t = r.t;
      });
    }
    for (const [k, e] of this.orthoC) {
      const far = Math.max(Math.abs(e.a - cx), Math.abs(e.b - cz)) > R;
      const t = this.terr.get(k), c = this.chunks.get(k);
      if (t?.m) t.m.material = !far && e.m ? e.m : this.m.terr;
      if (c?.roof) c.roof.material = !far && e.r ? e.r : this.m.roof;
      if (far) { e.m?.dispose(); e.r?.dispose(); e.t?.dispose(); this.orthoC.delete(k); }
    }
  },
  // carga incremental alrededor del jugador; devuelve cuantos faltan
  update(x, z, budget, high, vuelo, cam = null) {
    this.enfria();
    (this.rusas ||= new Rusas(this.scene, this.M, this.m.col, this.R > 2)).update(x, z, Date.now() / 1000);
    this.uT.value = performance.now() / 1000 % 1000;
    const M = this.M, cx = Math.floor((x - M.X0) / 256), cz = Math.floor((z - M.Z0) / 256), R = this.R + (high ? 2 : 0);
    // volando alto se ve la zona como en la foto aerea: huellas y alturas reales sobre la ortofoto, sin el detalle de calle
    this.aire = this.alto > (this.aire ? 110 : 140); const low = this.R <= 1;
    const TR = vuelo ? 12 : R + (low ? 2 : 3); // en avion, terreno y ciudad lejana hasta el horizonte
    const need = [];
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const a = cx + i, b = cz + j; if (a < 0 || b < 0 || a >= M.NCX || b >= M.NCZ) continue;
      const ring = Math.max(Math.abs(i), Math.abs(j)), c = this.chunks.get(key(a, b));
      let lod;
      if (low) {
        const dc = Math.hypot(M.X0 + (a + .5) * 256 - x, M.Z0 + (b + .5) * 256 - z);
        lod = dc < (c && c.lod === 0 ? 250 : 210) ? 0 : 1;
      } else {
        // histeresis: un bloque cercano conserva su detalle hasta el anillo 2, asi no se reconstruye al ir y venir por el borde
        lod = ring <= 1 || (c && c.lod === 0 && ring === 2) ? 0 : 1;
      }
      if (!c || c.lod !== lod) need.push([i * i + j * j, a, b, lod]);
    }
    need.sort((p, q) => p[0] - q[0]);
    let fr = null;
    if (cam && !this.aire) {
      fr = this._fr ||= new THREE.Frustum();
      const pm = this._pm ||= new THREE.Matrix4();
      pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      fr.setFromProjectionMatrix(pm);
    }
    const bx = this._bx ||= new THREE.Box3(), sr = (this.sombraR || 60) + 48;
    for (const c of this.chunks.values()) {
      if (this.aire) { c.group.visible = false; continue; }
      if (!fr || c.cola) { c.group.visible = true; continue; }
      const x0 = M.X0 + c.cx * 256, z0 = M.Z0 + c.cz * 256;
      const dx = Math.max(0, Math.abs(x - (x0 + 128)) - 128), dz = Math.max(0, Math.abs(z - (z0 + 128)) - 128);
      if (dx * dx + dz * dz < sr * sr) { c.group.visible = true; continue; }
      bx.min.set(x0 - 44, -12, z0 - 44); bx.max.set(x0 + 300, 145, z0 + 300);
      c.group.visible = fr.intersectsBox(bx);
    }
    for (const t of this.terr.values()) if (t.m) t.m.visible = !this.aire;
    if (this.farTerr) this.farTerr.visible = !this.aire;
    if (this.aire) need.length = 0;
    if (!this.sube(budget >= 999 ? Infinity : 24000)) this.trabaja(need, budget >= 999 ? Infinity : budget);
    for (const [k, c] of this.chunks) if (Math.abs(c.cx - cx) > R + 1 || Math.abs(c.cz - cz) > R + 1) { this.drop(c); this.chunks.delete(k); }
    let tm = 0;
    const IR = R; // teselas detalladas solo cerca: el anillo exterior va en una sola malla farTerr
    for (let i = -IR; i <= IR; i++) for (let j = -IR; j <= IR; j++) {
      const a = cx + i, b = cz + j, k = key(a, b); if (this.terr.has(k)) continue;
      if (tm++ > 0 && budget < 999) break;
      this.terr.set(k, { m: this.terrain(a, b), a, b });
    }
    const ftKey = cx + ',' + cz + ',' + IR + ',' + TR;
    if (!this.aire && this.farTerrKey !== ftKey) {
      this.farTerrKey = ftKey;
      if (this.farTerr) { this.scene.remove(this.farTerr); this.farTerr.geometry.dispose(); this.farTerr = null; }
      const pos = [], nor = [], idx = [], step = 4, N = 16 / step;
      const h = (i, j) => M.hg[Math.max(0, Math.min(M.gh - 1, j)) * M.gw + Math.max(0, Math.min(M.gw - 1, i))];
      let base = 0;
      for (let di = -TR; di <= TR; di++) for (let dj = -TR; dj <= TR; dj++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) <= IR) continue;
        const a = cx + di, b = cz + dj, i0 = a * 16, j0 = b * 16;
        if (i0 + 16 >= M.gw || j0 + 16 >= M.gh || i0 < 0 || j0 < 0) continue;
        for (let jj = 0; jj <= N; jj++) for (let ii = 0; ii <= N; ii++) {
          const gi = i0 + ii * step, gj = j0 + jj * step;
          pos.push(M.X0 + gi * M.G, h(gi, gj), M.Z0 + gj * M.G);
          const nx = h(gi - step, gj) - h(gi + step, gj), nz = h(gi, gj - step) - h(gi, gj + step), l = Math.hypot(nx, 32 * step, nz);
          nor.push(nx / l, (32 * step) / l, nz / l);
        }
        const row = N + 1;
        for (let jj = 0; jj < N; jj++) for (let ii = 0; ii < N; ii++) {
          const q = base + jj * row + ii; idx.push(q, q + row, q + 1, q + 1, q + row, q + row + 1);
        }
        base += row * row;
      }
      if (pos.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setIndex(idx); g.computeBoundingSphere();
        this.farTerr = new THREE.Mesh(g, this.m.terr);
        this.farTerr.receiveShadow = false; this.farTerr.matrixAutoUpdate = false;
        this.scene.add(this.farTerr);
      }
    }
    this.orthoStep(cx, cz); this.detailParked(x, z); this.detalle(x, z);
    (this.lejos ||= creaCiudadLejana(this.scene, M, this.uMo)).paso(cx, cz, this.aire ? 12 : TR, this.chunks, this.aire, low);
    for (const [k, t] of this.terr) if (Math.abs(t.a - cx) > IR + 1 || Math.abs(t.b - cz) > IR + 1) { if (t.m) { this.scene.remove(t.m); t.m.geometry.dispose(); } this.terr.delete(k); }
    return this.trabajos.size;
  },
  // con el recorte por camara, una malla no sube a la grafica hasta que se mira hacia ella y el giro da un tiron:
  // se dibuja un fotograma sin recortar nada mas entrar en la escena
  calienta(o) { o.traverse(q => { if (q.geometry && q.frustumCulled) { q.frustumCulled = false; (this.calientes ||= []).push(q); } const m = q.userData.rot?.map; if (m) this.initTexture?.(m); }); },
  enfria() { for (const q of this.calientes || []) q.frustumCulled = true; this.calientes = []; },
  // entrega a la escena las mallas pendientes, hasta un tope de vertices; true si ha entregado algo
  sube(tope) {
    for (const ch of this.chunks.values()) {
      if (!ch.cola) continue;
      let n = 0; while (ch.cola.length && n < tope) { const o = ch.cola.pop(); ch.group.add(o); this.calienta(o); o.traverse(q => { if (q.geometry && !q.isInstancedMesh) n += q.geometry.attributes.position?.count || 0; else n += 300; }); }
      if (!ch.cola.length) { ch.cola = null; if (ch.viejo) { this.drop(ch.viejo); ch.viejo = null; } }
      if (tope !== Infinity) return true;
    }
    return false;
  },
  // true cuando el fotograma ya ha gastado su presupuesto: el generador de construccion cede aqui
  toca() { return performance.now() > this.plazo; },
  // reparte la construccion entre fotogramas: lo que ya no se pide se cancela; lo nuevo sigue el orden de distancia
  trabaja(need, ms) {
    const vivos = new Map();
    for (const [, a, b, lod] of need) {
      const k = key(a, b);
      let t = this.trabajos.get(k);
      if (!t || t.lod !== lod) t = { a, b, lod, k, gen: this.buildGen(a, b, lod) };
      vivos.set(k, t);
    }
    this.trabajos = vivos;
    const fin = performance.now() + ms;
    for (const t of vivos.values()) {
      if (performance.now() >= fin) break;
      this.plazo = fin;
      const r = t.gen.next();
      if (!r.done) break; // sigue en el fotograma siguiente, donde se quedo
      const old = this.chunks.get(t.k), ch = r.value;
      // enviar un bloque entero a la grafica de golpe da un tiron: sus mallas entran unas pocas por fotograma,
      // y mientras tanto se sigue viendo el bloque anterior
      if (ms !== Infinity) { ch.cola = [...ch.group.children]; ch.group.remove(...ch.cola); ch.viejo = old; } else { if (old) this.drop(old); this.calienta(ch.group); }
      this.chunks.set(t.k, ch); vivos.delete(t.k);
      if (ms !== Infinity) break;
    }
  },
  // rejas de las pistas deportivas: van con el terreno, que se reconstruye; cada tramo se apunta una vez
  cercaFija(p, q, y, h) { const k = `${p[0].toFixed(1)},${p[1].toFixed(1)},${q[0].toFixed(1)},${q[1].toFixed(1)}`; if (!this.yaFija.has(k)) { this.yaFija.add(k); this.fijas.pon(p, q, y, h, .1); } },
  // una valla no corta una calle, la via del tranvia ni tapa la puerta de un sitio en el que se entra
  cercaLibre(x, z) { return this.M.insideRoad(x, z, null, .2) || !!(this.M.sinVallaVia?.(x, z) || this.M.sinVia?.(x, z)) || !!this.M.puertas?.some(q => Math.abs(q.x - x) < 2.6 && Math.abs(q.z - z) < 2.6); },
  detalle(x, z) {
    if ((this.deT = (this.deT || 0) + 1) % 8 !== 1) return;
    // un solo recorrido por bloque: recorta coches aparcados, sombras, detalle fino y LOD de arboles/mobiliario
    const lejosC = [54, 110, 145, 220][this.R - 1] || 110;
    const lejosB = [88, 190, 240, 480][this.R - 1] || 190;
    const cerca = this.sombraR || 60;
    const f = [.35, .75, .95][this.R - 1] || .8, fK = f * this.lodK;
    const X0 = this.M.X0, Z0 = this.M.Z0;
    for (const c of this.chunks.values()) {
      const dx = Math.max(0, Math.abs(x - (X0 + c.cx * 256 + 128)) - 128);
      const dz = Math.max(0, Math.abs(z - (Z0 + c.cz * 256 + 128)) - 128);
      const d = Math.hypot(dx, dz), verC = d < lejosC, verF = d < lejosB, som = d < cerca;
      for (let i = 0; i < c.group.children.length; i++) {
        const o = c.group.children[i];
        if (o.userData.aparcados) o.visible = verC;
        if (o.userData.fino) o.visible = verF;
        if (o.isMesh && !o.isInstancedMesh) { o.userData.som ??= o.castShadow; o.castShadow = o.userData.som && som; }
      }
      for (let i = 0; i < c.lods.length; i++) {
        const l = c.lods[i], dl = Math.hypot(l.x - x, l.z - z) - l.r, n = dl < l.d * fK;
        const tres = n && (!l.mid || dl < 20 * fK);
        l.hi.visible = tres;
        if (l.mid) l.mid.visible = n && !tres;
        if (l.lo) { const lejos = !!l.far && dl > 100 * fK; l.lo.visible = !n && !lejos && dl < l.max; if (l.far) l.far.visible = lejos && dl < l.max; }
      }
    }
  },
  near(x, z) {
    const M = this.M, cx = Math.floor((x - M.X0) / 256), cz = Math.floor((z - M.Z0) / 256), r = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = this.chunks.get(key(cx + i, cz + j)); if (c) { c.pasa ||= (u, v) => this.cercaLibre(u, v); r.push(c); } }
    return r;
  },
  // los aparcados se dibujan simples; los mas cercanos completos y hasta 44 a medio detalle, una sola malla por tipo
  detailParked(x, z) {
    if ((this.dpT = (this.dpT || 0) + 1) % 12) return;
    const slim = this.R <= 1 || (this.modesta && this.R <= 2), conSombra = this.R > 1;
    const rad = this.R <= 1 ? 38 : (slim ? 50 : 60), maxMid = this.R <= 1 ? 12 : (slim ? 22 : 40), maxHi = this.R <= 1 ? 0 : (slim ? 2 : 5);
    const l = []; for (const c of this.near(x, z)) for (const p of c.parked) { const d = Math.hypot(p.x - x, p.z - z); if (d < rad) l.push([d, p]); }
    l.sort((a, b) => a[0] - b[0]); const now = new Map(), was = this.dp || (this.dp = new Set());
    l.slice(0, maxMid).forEach(([d, p], i) => now.set(p, i < maxHi && d < 14 ? 0 : 1));
    for (const p of was) if (!now.has(p)) this.undetail(p, true);
    const mid = this.mid || (this.mid = {}); for (const t in mid) { mid[t].count = 0; mid[t].castShadow = conSombra; }
    for (const [p, q] of now) {
      if (!was.has(p)) { was.add(p); p.mesh.setMatrixAt(p.idx, ZERO); p.mesh.instanceMatrix.needsUpdate = true; }
      if (q) { if (p.hi) { this.scene.remove(p.hi); p.hi = null; } let m = mid[p.type]; if (!m) { m = mid[p.type] = new THREE.InstancedMesh(carGeo(p.type, '#ffffff', 1), this.m.car, 44); m.count = 0; m.castShadow = conSombra; m.frustumCulled = false; this.scene.add(m); } m.setMatrixAt(m.count, p.m); m.setColorAt(m.count++, _tc.set(p.color)); }
      else if (!p.hi) { p.hi = new THREE.Mesh(carGeo(p.type, p.color, 0), this.m.car); p.hi.matrixAutoUpdate = false; p.hi.matrix.copy(p.m); p.hi.castShadow = conSombra; this.scene.add(p.hi); }
    }
    for (const t in mid) { mid[t].visible = mid[t].count > 0; mid[t].instanceMatrix.needsUpdate = true; if (mid[t].instanceColor) mid[t].instanceColor.needsUpdate = true; }
  },
  undetail(p, back) { if (p.hi) { this.scene.remove(p.hi); p.hi = null; } this.dp?.delete(p); if (back) { p.mesh.setMatrixAt(p.idx, p.m); p.mesh.instanceMatrix.needsUpdate = true; } },
  takeParked(c, p) {
    this.undetail(p); this.dpT = 11;
    c.parked.splice(c.parked.indexOf(p), 1);
    p.mesh.setMatrixAt(p.idx, ZERO); p.mesh.instanceMatrix.needsUpdate = true;
  },
};
