// Compila por adelantado los programas de la grafica. Sin esto, la primera vez que aparece un material nuevo (un autobus,
// un tejado, la lluvia) el juego se para mientras el navegador lo compila.
import * as THREE from 'three';

export async function precalienta({ renderer, scene, camera, W, post }) {
  const g = new THREE.BufferGeometry(), n = 3, cero = k => new THREE.Float32BufferAttribute(new Float32Array(n * k), k);
  g.setAttribute('position', cero(3)); g.setAttribute('normal', cero(3)); g.setAttribute('uv', cero(2)); g.setAttribute('color', cero(3));
  const caja = new THREE.Group(), mats = new Set([...Object.values(W.m).flat(2), ...Object.values(W.propM || {})].filter(m => m?.isMaterial && !m.isSpriteMaterial && !m.isPointsMaterial));
  const sombra = m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; caja.add(m); };
  for (const m of mats) {
    sombra(new THREE.Mesh(g, m));
    const i = new THREE.InstancedMesh(g, m, 1); sombra(i);
    const c = new THREE.InstancedMesh(g, m, 1); c.setColorAt(0, new THREE.Color('#fff')); sombra(c);
  }
  scene.add(caja);
  const ocultos = []; scene.traverse(o => { if (!o.visible) { ocultos.push(o); o.visible = true; } });
  try {
    await post.enEscena(() => renderer.compileAsync(scene, camera));
    if (post.enabled) { const a = post.quad.material; const t = post.materiales.map(m => { post.quad.material = m; return post.enEscena(() => renderer.compileAsync(post.escenaPase, post.camPase)); }); post.quad.material = a; await Promise.all(t); }
  } finally {
    for (const o of ocultos) o.visible = false;
    scene.remove(caja); caja.traverse(o => o.isInstancedMesh && o.dispose()); g.dispose();
  }
}
