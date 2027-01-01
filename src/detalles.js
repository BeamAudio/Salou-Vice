// Detalle del suelo repartido por procedimiento alrededor del jugador: hojas secas y piedrecitas. Siempre salen en el mismo
// sitio (la semilla es la casilla), a corros, y son instancias: dos llamadas de dibujo y unos miles de triangulos.
import * as THREE from 'three';

const azar = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const PASO = 1.1, RADIO = 22, MAX = 700;

export function creaDetalles(scene, M, W) {
  const hoja = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.07, .045, .012, 0, 0, 0, .07, -.045, .012, 0], 3));
  hoja.setIndex([0, 2, 1, 0, 3, 2]); hoja.computeVertexNormals();
  const piedra = new THREE.TetrahedronGeometry(.035).scale(1, .55, 1);
  const malla = (g, tono) => { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), MAX); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return { m, tono: tono.map(c => new THREE.Color(c)) }; };
  const hojas = malla(hoja, ['#5d4a26', '#4f3720', '#6b5c34', '#454c28', '#4a2f20']), piedras = malla(piedra, ['#8d877c', '#a8a196', '#6d6a64']);
  const o = new THREE.Object3D();
  let ux = 1e9, uz = 1e9;
  function pon(c, x, y, z, i, j, k) {
    const n = c.m.count; if (n >= MAX) return;
    o.position.set(x, y + .012, z); o.rotation.set((azar(i, j, k) - .5) * .35, azar(i, j, k + 1) * 6.283, (azar(i, j, k + 2) - .5) * .35); o.scale.setScalar(.45 + azar(i, j, k + 3) * .6); o.updateMatrix();
    c.m.setMatrixAt(n, o.matrix); c.m.setColorAt(n, c.tono[azar(i, j, k + 4) * c.tono.length | 0]); c.m.count++;
  }
  return (x, z, ver) => {
    hojas.m.visible = piedras.m.visible = ver;
    if (!ver || Math.hypot(x - ux, z - uz) < 5) return;
    ux = x; uz = z; hojas.m.count = piedras.m.count = 0;
    const i0 = Math.round(x / PASO), j0 = Math.round(z / PASO), n = Math.ceil(RADIO / PASO);
    for (let r = 0; r <= n; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { // de dentro afuera: si no caben, faltan los de lejos
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      const i = i0 + a, j = j0 + b, corro = azar(Math.floor(i / 4), Math.floor(j / 4), 9), v = azar(i, j, 0);
      if (v > (corro > .72 ? .75 : .16)) continue;
      const px = (i + azar(i, j, 1) - .5) * PASO, pz = (j + azar(i, j, 2) - .5) * PASO;
      if (M.inBuilding(px, pz) >= 0 || M.H(px, pz) < .4) continue;
      const y = W.groundY(px, pz), c = azar(i, j, 3) < (corro > .72 ? .8 : .35) ? hojas : piedras;
      pon(c, px, y, pz, i, j, 11);
      if (corro > .72) for (let k = 0; k < 2; k++) pon(c, px + (azar(i, j, 20 + k) - .5) * .5, y, pz + (azar(i, j, 30 + k) - .5) * .5, i, j, 40 + k * 7);
    }
    for (const c of [hojas, piedras]) { c.m.instanceMatrix.needsUpdate = true; if (c.m.instanceColor) c.m.instanceColor.needsUpdate = true; }
  };
}
