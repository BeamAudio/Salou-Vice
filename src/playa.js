// La playa de dia: gente en el agua, voley y puestos de socorrista (las sombrillas y la gente en la arena las pone world.js y sim.js)
import * as THREE from 'three';

const azar = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const ROJO = new THREE.Color('#e8554e');

export function creaPlaya(scene, M, sim, deporte) {
  const MAX = 90, inst = (g, mat) => { const m = new THREE.InstancedMesh(g, mat, MAX); m.count = 0; m.frustumCulled = false; scene.add(m); return m; };
  const tela = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const torre = inst(new THREE.BoxGeometry(1.4, 1.2, 1.4).translate(0, 2.4, 0), new THREE.MeshLambertMaterial({ color: '#f0ece0' })), patas = inst(new THREE.CylinderGeometry(.55, .95, 1.8, 4, 1, true).translate(0, .9, 0), tela);
  const redes = inst(new THREE.PlaneGeometry(8, .9).rotateY(Math.PI / 2).translate(0, 1.9, 0), new THREE.MeshBasicMaterial({ color: '#f4f4f0', wireframe: true }));
  const postes = inst(new THREE.CylinderGeometry(.05, .05, 2.4, 6).translate(0, 1.2, 0), new THREE.MeshLambertMaterial({ color: '#d9d9d4' }));
  const o = new THREE.Object3D(), banistas = []; let px = 1e9, pz = 1e9, dia = null;
  const pon = (m, x, z, ry, color, y = M.H(x, z)) => { if (m.count >= MAX) return; o.position.set(x, y + .06, z); o.rotation.set(0, ry, 0); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); if (color) m.setColorAt(m.count, color); m.count++; };

  function rehaz(p, hay) {
    for (const m of [torre, patas, redes, postes]) m.count = 0; banistas.length = 0; deporte.extra.length = 0;
    if (hay) {
      let voley = 0, torres = [];
      // una rejilla fija de sitios: los mismos cada vez que se vuelve
      for (let i = Math.floor((p.x - 110) / 5); i <= (p.x + 110) / 5; i++) for (let j = Math.floor((p.z - 110) / 5); j <= (p.z + 110) / 5; j++) {
        const x = i * 5 + azar(i, j) * 3, z = j * 5 + azar(j, i) * 3; if (!M.playa(x, z) || M.inBuilding(x, z) >= 0) continue;
        const v = azar(i + 9, j + 4);
        if (voley < 2 && v > .978 && deporte.extra.every(e => Math.hypot(e.x - x, e.z - z) > 55) && [[-7, 0], [7, 0], [0, -4], [0, 4]].every(([a, b]) => M.playa(x + a, z + b))) { voley++; deporte.extra.push({ tipo: 'voley', x, z, ux: 1, uz: 0, l: 16, w: 8 }); pon(redes, x, z, 0); pon(postes, x, z - 4.1, 0); pon(postes, x, z + 4.1, 0); continue; }
        if (torres.length < 2 && v < .02 && torres.every(t => Math.hypot(t[0] - x, t[1] - z) > 80)) { torres.push([x, z]); pon(torre, x, z, 0); pon(patas, x, z, .785, ROJO); continue; }
        // banistas donde el agua empieza
        if (banistas.length < 36 && azar(i + 1, j + 8) < .22) for (let a = 0; a < 6.28; a += .8) { const bx = x + Math.cos(a) * 16, bz = z + Math.sin(a) * 16; if (M.H(bx, bz) < -.35 && M.H(bx, bz) > -2.2) { banistas.push({ x: bx, z: bz, h: azar(i, a) * 6.28, look: (azar(j, i) * 9999) | 0, f: azar(i, i + j) * 9 }); break; } }
      }
    }
    for (const m of [torre, patas, redes, postes]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  return {
    paso(p) {
      const h = sim.hora ?? 13, hay = h >= 8.5 && h < 21.5;
      if (hay !== dia || Math.hypot(p.x - px, p.z - pz) > 45) { px = p.x; pz = p.z; dia = hay; rehaz(p, hay); }
    },
    dibuja(C, t) { // en el agua, meciendose con el oleaje real
      for (const b of banistas) {
        const x = b.x + Math.sin(t * .4 + b.f) * 1.2, z = b.z + Math.cos(t * .33 + b.f) * 1.2;
        const ola = sim.mar?.altura ? Math.max(-.6, sim.mar.altura(x, z)) - 1.15 : -1.15 + Math.sin(t * 1.7 + b.f) * .1;
        sim.cuerpoDe(b, C, x, z, b.h + Math.sin(t * .2 + b.f), b.look, { y: ola, modo: 'nada', beach: 1 });
      }
    },
  };
}
