// Detalle y basura urbana/costera repartida por procedimiento alrededor del jugador: hojas secas, piedrecitas, papeles
// arrugados, latas/vasos, botellas, colillas, cartones, ramitas y conchas en la playa. Todo instanciado (1 llamada por tipo).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const azar = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const PASO = 1.05, RADIO = 25;

function geoPapel() {
  const g = new THREE.PlaneGeometry(.12, .10, 2, 2);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, h = [0, .016, .003, .012, .026, .009, .004, .018, .002];
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (h[i] || 0));
  g.computeVertexNormals(); return g;
}
function geoHoja() {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([
    0, .004, -.075, .042, .015, -.01, 0, .018, 0, -.042, .015, -.01, 0, .005, .075,
  ], 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 2, 4, 1, 2, 3, 4]); g.computeVertexNormals(); return g;
}
function geoLata() {
  const g = new THREE.CylinderGeometry(.032, .029, .108, 7, 1);
  g.rotateZ(Math.PI / 2);
  g.translate(0, .029, 0);
  return g;
}
function geoBotella() {
  const b = new THREE.CylinderGeometry(.032, .032, .14, 7); b.translate(0, .07, 0);
  const n = new THREE.CylinderGeometry(.012, .030, .08, 7); n.translate(0, .18, 0);
  const g = mergeGeometries([b, n]); g.rotateZ(Math.PI / 2); g.translate(0, .03, 0); return g;
}
function geoColilla() {
  const a = new THREE.CylinderGeometry(.006, .006, .028, 5); a.rotateZ(Math.PI / 2);
  const p = a.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const filtro = p.getX(i) > .003;
    c[i * 3] = filtro ? .86 : .94; c[i * 3 + 1] = filtro ? .58 : .92; c[i * 3 + 2] = filtro ? .30 : .88;
  }
  a.setAttribute('color', new THREE.BufferAttribute(c, 3));
  a.translate(0, .007, 0); return a;
}
function geoRama() {
  const a = new THREE.CylinderGeometry(.006, .010, .18, 4); a.rotateZ(Math.PI / 2);
  const b = new THREE.CylinderGeometry(.004, .006, .11, 4); b.rotateZ(Math.PI / 2 + .42); b.translate(.08, .014, .015);
  const g = mergeGeometries([a, b]); g.translate(0, .009, 0); return g;
}
function geoConcha() {
  const g = new THREE.CircleGeometry(.042, 7, 0, Math.PI * 1.15);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 1; i < p.count; i++) p.setY(i, .010 - Math.hypot(p.getX(i), p.getZ(i)) * .16);
  g.computeVertexNormals(); return g;
}

export function creaDetalles(scene, M, W) {
  const mkBrillo = side => {
    const m = new THREE.MeshLambertMaterial({ color: '#ffffff', side });
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
        { vec3 _v=normalize(vViewPosition), _l=directionalLights[0].direction, _h=normalize(_l+_v);
          totalEmissiveRadiance += directionalLights[0].color * pow(max(dot(normal,_h),0.),36.) * max(dot(normal,_l),0.) * 0.28; }
#endif`);
    };
    m.customProgramCacheKey = () => 'litter-sheen';
    return m;
  };
  const matMate = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const matMateSolid = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.FrontSide });
  const matColSolid = new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, side: THREE.FrontSide });
  const matBrillo = mkBrillo(THREE.DoubleSide);
  const matBrilloSolid = mkBrillo(THREE.FrontSide);

  const piedraG = new THREE.DodecahedronGeometry(.032, 0).scale(1.1, .46, .85);
  const cartonG = new THREE.BoxGeometry(.16, .012, .12); cartonG.translate(0, .006, 0);
  const malla = (g, tono, max = 420, mat = matMate, dy = 0) => {
    const m = new THREE.InstancedMesh(g, mat, max);
    m.count = 0; m.frustumCulled = false; m.receiveShadow = false; m.castShadow = false; m.visible = false;
    scene.add(m);
    return { m, max, dy, tono: tono.map(c => new THREE.Color(c)) };
  };

  const hojas = malla(geoHoja(), ['#685228', '#563c22', '#786836', '#4a542b', '#87632a', '#685228', '#d47494', '#e4a4b8'], 700, matMate, .006);
  const piedras = malla(piedraG, ['#8d877c', '#a8a196', '#6d6a64', '#b8ad99'], 580, matMateSolid, .010);
  const papeles = malla(geoPapel(), ['#ece8dc', '#e2dac6', '#d8dee4', '#eee2c2', '#dcd6c8'], 320, matMate, .006);
  const latas = malla(geoLata(), ['#b82c2c', '#26589e', '#3f8446', '#c2c7cc', '#d6cbb8', '#c67828'], 180, matBrilloSolid, 0);
  const botellas = malla(geoBotella(), ['#69401a', '#2c5b30', '#a9c8d0', '#4f7a38'], 140, matBrilloSolid, 0);
  const colillas = malla(geoColilla(), ['#ffffff', '#f5f2eb'], 260, matColSolid, 0);
  const carton = malla(cartonG, ['#96744e', '#846442', '#7e3b38', '#365878', '#b58d3c'], 160, matMateSolid, 0);
  const ramas = malla(geoRama(), ['#5a442f', '#725d45', '#4c3826'], 260, matMateSolid, 0);
  const conchas = malla(geoConcha(), ['#ebe2d0', '#dfc6b4', '#c9baa5', '#4c5234'], 340, matBrillo, .005);
  const toallaG = geoPapel().clone(); toallaG.computeBoundingBox(); const _tb = toallaG.boundingBox; toallaG.center(); toallaG.scale(.86 / Math.max(.01, _tb.max.x - _tb.min.x), .02 / Math.max(.005, _tb.max.y - _tb.min.y), 1.65 / Math.max(.01, _tb.max.z - _tb.min.z));
  const hierbaG = geoHoja().clone(); hierbaG.computeBoundingBox(); const _hb = hierbaG.boundingBox; hierbaG.center(); hierbaG.scale(.07 / Math.max(.01, _hb.max.x - _hb.min.x), .05 / Math.max(.005, _hb.max.y - _hb.min.y), .07 / Math.max(.01, _hb.max.z - _hb.min.z)); hierbaG.rotateX(1.05);
  const toallas = malla(toallaG, ['#e04f3e', '#247ba0', '#f4b942', '#2a9d8f', '#e76f51', '#d94f8a', '#3d5a80'], 110, matMate, .012);
  const hierbajo = malla(hierbaG, ['#4f6e32', '#5f7d3a', '#6b8444', '#7a8a46', '#46612b'], 360, matMate, .02);
  const todos = [hojas, piedras, papeles, latas, botellas, colillas, carton, ramas, conchas, toallas, hierbajo];
  const idxOf = new Map(todos.map((c, i) => [c, i]));

  const o = new THREE.Object3D();
  let ux = 1e9, uz = 1e9, job = null;
  function pon(lists, c, x, y, z, i, j, k, escMin = .65, escVar = .55, tilt = .28) {
    const l = lists[idxOf.get(c)]; if (l.length >= c.max) return;
    l.push([x, y + c.dy, z, (azar(i, j, k) - .5) * tilt, azar(i, j, k + 1) * 6.283, (azar(i, j, k + 2) - .5) * tilt, escMin + azar(i, j, k + 3) * escVar, azar(i, j, k + 4) * c.tono.length | 0]);
  }
  function stepRing(lists, i0, j0, r) {
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      const i = i0 + a, j = j0 + b;
      const corro = azar(Math.floor(i / 4), Math.floor(j / 4), 9), v = azar(i, j, 0);
      const px = (i + azar(i, j, 1) - .5) * PASO, pz = (j + azar(i, j, 2) - .5) * PASO;
      if (M.inBuilding(px, pz) >= 0 || M.H(px, pz) < .42) continue;

      const playa = M.playa(px, pz) || M.C(px, pz) === 1;
      const rd = M.nearRoad(px, pz, 12);
      const dRd = rd ? rd.d : 99, hw = rd ? rd.e.hw : 3.5;
      const enCalzada = rd && rd.e.cls < 10 && dRd < hw - .55;
      const enBordillo = rd && Math.abs(dRd - hw) < .85;
      const enAcera = rd && dRd >= hw && dRd < hw + 3.2;
      const urbano = M.urban(px, pz);

      const prob = playa ? (corro > .68 ? .52 : .14) : enBordillo ? .78 : enAcera ? (corro > .7 ? .58 : .24) : enCalzada ? .05 : (corro > .72 ? .68 : .18);
      if (v > prob) continue;

      const y = W.groundY(px, pz);
      if (!playa && enBordillo && azar(i, j, 51) < .38) {
        pon(lists, hierbajo, px, y, pz, i, j, 53, .85, 1.45, .35);
        if (azar(i, j, 55) < .55) pon(lists, hierbajo, px + (azar(i, j, 57) - .5) * .12, y, pz + (azar(i, j, 59) - .5) * .12, i, j, 61, .7, 1.3, .45);
      }
      if (playa) {
        const pick = azar(i, j, 3);
        if (pick < .07 && azar(i, j, 47) < .45) pon(lists, toallas, px, y + .005, pz, i, j, 49, .9, 1.15, .04);
        else if (pick < .74) {
          pon(lists, conchas, px, y, pz, i, j, 11, .75, .75, .20);
          if (corro > .68) pon(lists, conchas, px + (azar(i, j, 20) - .5) * .45, y, pz + (azar(i, j, 30) - .5) * .45, i, j, 41, .6, .6, .2);
        } else if (pick < .88) pon(lists, ramas, px, y, pz, i, j, 15, .8, .8, .12);
        else if (pick < .95) pon(lists, botellas, px, y, pz, i, j, 19, .85, .3, .08);
        else pon(lists, latas, px, y, pz, i, j, 23, .85, .25, .08);
        continue;
      }

      const pick = azar(i, j, 3), sub = azar(i, j, 6);
      if (enCalzada) {
        if (pick < .7) pon(lists, hojas, px, y, pz, i, j, 11, .34, .3, .1);
        else pon(lists, piedras, px, y, pz, i, j, 17, .5, .5, .2);
        continue;
      }

      if ((enBordillo || (enAcera && urbano)) && sub < (enBordillo ? .46 : .28)) {
        // basura urbana realista en bordillos y aceras
        if (pick < .34) pon(lists, papeles, px, y, pz, i, j, 11, .75, .6, .16);
        else if (pick < .56) {
          pon(lists, colillas, px, y, pz, i, j, 13, .9, .35, .1);
          if (sub < .2) pon(lists, colillas, px + (azar(i, j, 25) - .5) * .3, y, pz + (azar(i, j, 35) - .5) * .3, i, j, 51, .85, .3, .1);
        }
        else if (pick < .74) pon(lists, latas, px, y, pz, i, j, 19, .85, .3, .08);
        else if (pick < .87) pon(lists, carton, px, y, pz, i, j, 21, .7, .6, .08);
        else pon(lists, botellas, px, y, pz, i, j, 27, .85, .25, .08);
      } else if (pick < (corro > .72 ? .72 : .42)) {
        pon(lists, hojas, px, y, pz, i, j, 11, .34, .4, .28);
        if (corro > .72) for (let k = 0; k < 2; k++) pon(lists, hojas, px + (azar(i, j, 20 + k) - .5) * .55, y, pz + (azar(i, j, 30 + k) - .5) * .55, i, j, 40 + k * 7, .32, .35, .28);
      } else if (pick < .82) {
        pon(lists, piedras, px, y, pz, i, j, 11, .45, .65, .35);
      } else {
        pon(lists, ramas, px, y, pz, i, j, 15, .65, .65, .15);
      }
    }
  }
  function flush(lists) {
    for (let t = 0; t < todos.length; t++) {
      const c = todos[t], l = lists[t]; c.m.count = l.length;
      for (let i = 0; i < l.length; i++) {
        const q = l[i]; o.position.set(q[0], q[1], q[2]); o.rotation.set(q[3], q[4], q[5]); o.scale.setScalar(q[6]); o.updateMatrix();
        c.m.setMatrixAt(i, o.matrix); c.m.setColorAt(i, c.tono[q[7]]);
      }
      c.m.visible = c.m.count > 0;
      if (c.m.count > 0) { c.m.instanceMatrix.needsUpdate = true; if (c.m.instanceColor) c.m.instanceColor.needsUpdate = true; }
    }
  }

  return (x, z, ver) => {
    if (!ver) { for (const c of todos) c.m.visible = false; return; }
    const n = Math.ceil(RADIO / PASO), first = ux === 1e9;
    if (!job && Math.hypot(x - ux, z - uz) >= 4.5) {
      ux = x; uz = z;
      job = { i0: Math.round(x / PASO), j0: Math.round(z / PASO), r: 0, lists: todos.map(() => []) };
    }
    if (job) {
      const budget = first ? n + 1 : 650; let done = 0;
      while (job.r <= n && (first || done < budget)) { stepRing(job.lists, job.i0, job.j0, job.r); done += job.r ? job.r * 8 : 1; job.r++; }
      if (job.r > n) { flush(job.lists); job = null; }
      else { for (const c of todos) c.m.visible = c.m.count > 0; }
    } else {
      for (const c of todos) c.m.visible = c.m.count > 0;
    }
  };
}
