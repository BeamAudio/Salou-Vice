// Semaforos visibles: un poste y un foco por cada acceso regulado cerca del jugador, con el color que obedece el trafico
import * as THREE from 'three';

export function creaLuces(scene, M, red) {
  const accesos = [];
  for (const [n, c] of red.semaforo) for (const e of red.rodados(n)) {
    if (!c.fase.has(e.i + ':' + n)) continue;
    const dir = e.b === n ? 1 : -1; if (e.one && dir < 0) continue;
    let w = 2; for (const o of red.rodados(n)) if (o !== e && o.hw > w) w = o.hw;
    const d = Math.min(e.len * .5, w + 1.5), q = M.at(e, dir > 0 ? e.len - d : d);
    // a la derecha de quien llega
    // si ahi cae dentro de otra calzada o de una atraccion, se va apartando; sin sitio libre, ese acceso no lleva poste
    let x, z, libre = false;
    for (let o = e.hw + .45; !libre && o < e.hw + 5; o += .5) { x = q.x + q.mx * dir * o; z = q.z + q.mz * dir * o; libre = !M.calzada?.(x, z, 0) && !M.ocupado?.(x, z); }
    if (!libre) continue;
    accesos.push({ e, n, x, z, h: Math.atan2(-q.dx * dir, -q.dz * dir) });
  }
  const MAX = 64, poste = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .09, 3.4, 6).translate(0, 1.7, 0), new THREE.MeshLambertMaterial({ color: '#2b2f33' }), MAX),
    caja = new THREE.InstancedMesh(new THREE.BoxGeometry(.34, .9, .28).translate(0, 3.5, 0), poste.material, MAX),
    foco = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX);
  for (const m of [poste, caja, foco]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
  const COLOR = ['#2cff6a', '#ffb000', '#ff2d20'].map(c => new THREE.Color(c)), ALTO = [3.22, 3.5, 3.78], o = new THREE.Object3D();
  let cerca = [], px = 1e9, pz = 1e9;
  const rotos = [];
  // un poste derribado deja el cruce sin semaforo (vale la prioridad de siempre) hasta que lo arreglen
  paso.tumba = (x, z, t) => {
    const i = cerca.findIndex(a => !a.roto && Math.hypot(a.x - x, a.z - z) < 1.3); if (i < 0) return false;
    const a = cerca[i], c = red.semaforo.get(a.n); a.roto = true;
    if (c) { for (const n of c.nodos) red.semaforo.delete(n); rotos.push({ c, a, hasta: t + 600 }); } else a.hasta = t + 600;
    px = 1e9; return true;
  };
  return paso;
  function paso(p, t) {
    for (let i = rotos.length - 1; i >= 0; i--) if (t > rotos[i].hasta) { const r = rotos[i]; for (const n of r.c.nodos) red.semaforo.set(n, r.c); r.a.roto = false; rotos.splice(i, 1); px = 1e9; }
    if (Math.hypot(p.x - px, p.z - pz) > 40) {
      px = p.x; pz = p.z; cerca = accesos.filter(a => !a.roto && red.semaforo.has(a.n) && Math.hypot(a.x - px, a.z - pz) < 220).slice(0, MAX);
      cerca.forEach((a, i) => { a.y = M.H(a.x, a.z) + .1; o.position.set(a.x, a.y, a.z); o.rotation.set(0, a.h, 0); o.updateMatrix(); poste.setMatrixAt(i, o.matrix); caja.setMatrixAt(i, o.matrix); });
      for (const m of [poste, caja, foco]) m.count = cerca.length;
      poste.instanceMatrix.needsUpdate = caja.instanceMatrix.needsUpdate = true;
    }
    cerca.forEach((a, i) => {
      const k = red.color(a.e, a.n, t) ?? 1;
      o.position.set(a.x + Math.sin(a.h) * .16, a.y + ALTO[k], a.z + Math.cos(a.h) * .16); o.rotation.set(0, 0, 0); o.updateMatrix(); foco.setMatrixAt(i, o.matrix); foco.setColorAt(i, COLOR[k]);
    });
    foco.instanceMatrix.needsUpdate = true; if (foco.instanceColor) foco.instanceColor.needsUpdate = true;
  };
}
