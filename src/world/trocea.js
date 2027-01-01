// Parte una malla muy extensa en teselas de "lado" metros, cada una con su esfera envolvente, para que la camara
// pueda saltarse las que no ve. Los triangulos van a la tesela de su primer vertice; no se pierde ninguno.
import * as THREE from 'three';

export function trocea(m, lado) {
  const g = m.geometry, P = g.attributes.position, ix = g.index.array, teselas = new Map();
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i], k = Math.floor(P.getX(a) / lado) * 100003 + Math.floor(P.getZ(a) / lado);
    let t = teselas.get(k); if (!t) teselas.set(k, t = []); t.push(a, ix[i + 1], ix[i + 2]);
  }
  if (teselas.size < 2) return [m];
  const nombres = Object.keys(g.attributes), r = [];
  for (const tri of teselas.values()) {
    const nuevo = new Map(), indice = tri.map(v => { let n = nuevo.get(v); if (n === undefined) nuevo.set(v, n = nuevo.size); return n; }), q = new THREE.BufferGeometry();
    for (const nom of nombres) {
      const A = g.attributes[nom], s = A.itemSize, datos = new A.array.constructor(nuevo.size * s);
      for (const [v, n] of nuevo) for (let c = 0; c < s; c++) datos[n * s + c] = A.array[v * s + c];
      q.setAttribute(nom, new THREE.BufferAttribute(datos, s, A.normalized));
    }
    q.setIndex(indice); q.computeBoundingSphere();
    const t = new THREE.Mesh(q, m.material); t.castShadow = m.castShadow; t.receiveShadow = m.receiveShadow; t.matrixAutoUpdate = m.matrixAutoUpdate; t.userData = { ...m.userData }; r.push(t);
  }
  g.dispose();
  return r;
}
