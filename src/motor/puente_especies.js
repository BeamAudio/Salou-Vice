// Arboles detallados para el motor nuevo: los modelos horneados (troncos con corteza escaneada y copas hoja a hoja)
// sustituyen a los arboles sencillos del juego. Se cargan de motor/datos/; si no estan, se quedan los del juego.
import * as THREE from 'three';
import { cargaModelo } from './recursos.js';

const D = 'motor/datos/';
const DE = { palm: 'datilera', pine: 'pino', pinon: 'pino', platan: 'platano', tree: 'platano', arbolon: 'platano', ficus: 'platano', magnolia: 'platano', olivo: 'olivo', adelfa: 'adelfa' };

export function creaEspecies() {
  const hechas = new Map(), pedidas = new Set(), texturas = new Map(), altos = new WeakMap();
  const imagen = (nombre, color) => {
    let t = texturas.get(nombre);
    if (!t) {
      texturas.set(nombre, t = new THREE.Texture()); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = `${D}tex/${nombre}.webp`;
    }
    return t;
  };
  async function carga(sp) {
    const m = await cargaModelo(`${D}${sp}.bin`);
    const mats = m.materiales.map(x => {
      const mat = new THREE.MeshLambertMaterial({ map: imagen(x.nombre + '_c', true), side: x.recorte ? THREE.DoubleSide : THREE.FrontSide, alphaTest: x.recorte ? .4 : 0, color: x.recorte ? 0xf4f8ea : 0xffffff });
      mat.userData.motor = { traslucido: x.recorte ? 1 : 0, rugoso: .85 };
      return mat;
    });
    const niveles = m.lods.map(partes => {
      const pos = [], nor = [], uv = [], idx = []; const grupos = []; let base = 0, mas = [];
      for (const p of partes) {
        let alto = 0; const usados = new Map();
        const ini = idx.length;
        for (let k = p.primero; k < p.primero + p.n; k++) {
          const v = m.indices[k] + p.base; let n = usados.get(v);
          if (n === undefined) { usados.set(v, n = base++); const a = v * 8; pos.push(m.vertices[a], m.vertices[a + 1], m.vertices[a + 2]); nor.push(m.vertices[a + 3], m.vertices[a + 4], m.vertices[a + 5]); uv.push(m.vertices[a + 6], m.vertices[a + 7]); }
          idx.push(n);
        }
        grupos.push([ini, idx.length - ini, p.m]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1));
      for (const [a, n, k] of grupos) g.addGroup(a, n, k);
      g.computeBoundingSphere();
      return g;
    });
    hechas.set(sp, { niveles, mats, alto: m.alto });
  }
  // sustituto de una malla de arbol del juego: null si no toca, 'calla' si es otra parte del mismo arbol
  return (o, camara) => {
    const u = o.geometry.userData, sp = u.especie && DE[u.especie]; if (!sp || !o.isInstancedMesh) return null;
    const e = hechas.get(sp);
    if (!e) { if (!pedidas.has(sp)) { pedidas.add(sp); carga(sp).catch(err => console.warn('arbol', sp, err.message)); } return null; }
    if (u.parte) return 'calla';
    let falso = altos.get(o);
    if (!o.boundingSphere) o.computeBoundingSphere();
    const s = o.boundingSphere, cerca = s.center.distanceTo(camara.position) - s.radius < 25;
    if (!falso) {
      falso = { isInstancedMesh: true, geometry: null, material: e.mats, matrixWorld: o.matrixWorld, frustumCulled: false, castShadow: true, renderOrder: 0, escalaModelo: u.alto / e.alto, origen: o };
      altos.set(o, falso);
    }
    falso.geometry = e.niveles[cerca ? 0 : 1]; falso.count = o.count; falso.instanceMatrix = o.instanceMatrix; falso.castShadow = o.castShadow;
    falso.boundingSphere = o.boundingSphere;
    return falso;
  };
}
