// Compila por adelantado los programas de la grafica. Sin esto, la primera vez que aparece un material nuevo (un autobus,
// un tejado, la lluvia, una discoteca o un coche en la distancia) el juego se para mientras el navegador lo compila.
import * as THREE from 'three';

export async function precalienta({ renderer, scene, camera, W, post, crowd, sun }) {
  const g = new THREE.BufferGeometry(), n = 3;
  const cero = k => new THREE.Float32BufferAttribute(new Float32Array(n * k), k);
  g.setAttribute('position', cero(3)); g.setAttribute('normal', cero(3)); g.setAttribute('uv', cero(2)); g.setAttribute('color', cero(3));
  // atributos usados por veh.js (car/cabina) y people.js (gente)
  const gc = g.clone();
  gc.setAttribute('gl', cero(1)); gc.setAttribute('ao', cero(1)); gc.setAttribute('uvp', cero(2));
  const gp = g.clone();
  gp.setAttribute('joints', cero(4)); gp.setAttribute('wts', cero(4)); gp.setAttribute('row', new THREE.InstancedBufferAttribute(new Float32Array(1), 1));
  const dTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); dTex.needsUpdate = true;

  const caja = new THREE.Group(), tempMats = [];
  const baseMats = new Set([...Object.values(W.m).flat(2), ...Object.values(W.propM || {})].filter(m => m?.isMaterial && !m.isSpriteMaterial && !m.isPointsMaterial));
  if (W.lejos?.mat) baseMats.add(W.lejos.mat);
  const addMesh = (geo, m, inst = false, cs = true) => {
    let o;
    if (inst) { o = new THREE.InstancedMesh(geo, m, 1); o.setColorAt(0, new THREE.Color(1, 1, 1)); }
    else o = new THREE.Mesh(geo, m);
    o.castShadow = cs; o.receiveShadow = true; o.frustumCulled = false; caja.add(o);
    return o;
  };
  for (const m of baseMats) {
    const isVeh = (Array.isArray(W.m.car) && W.m.car.includes(m)) || (Array.isArray(W.m.cabina) && W.m.cabina.includes(m)) || m === W.m.boat;
    const geo = isVeh ? gc : g;
    addMesh(geo, m, false, true);
    if (isVeh || m === W.m.prop) addMesh(geo, m, true, true);
  }
  // variantes comunes creadas al vuelo por rotulos, fotofachada y fachadas de locales
  const mkTmp = m => { tempMats.push(m); return m; };
  for (const side of [THREE.FrontSide, THREE.DoubleSide]) {
    for (const transparent of [false, true]) {
      for (const map of [null, dTex]) {
        if (transparent && !map) addMesh(g, mkTmp(new THREE.MeshBasicMaterial({ transparent, side })), false, false);
        else {
          addMesh(g, mkTmp(new THREE.MeshBasicMaterial({ map, transparent, side, toneMapped: false })), false, false);
          if (map) addMesh(g, mkTmp(new THREE.MeshBasicMaterial({ map, transparent, side, toneMapped: true })), false, false);
        }
        addMesh(g, mkTmp(new THREE.MeshLambertMaterial({ map, transparent, side })), false, !transparent);
        if (!transparent && map) addMesh(g, mkTmp(new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, side })), false, false);
      }
      if (!transparent) addMesh(g, mkTmp(new THREE.MeshLambertMaterial({ vertexColors: true, side })), false, true);
    }
    addMesh(g, mkTmp(new THREE.MeshBasicMaterial({ side, toneMapped: false })), false, false);
    addMesh(g, mkTmp(new THREE.MeshBasicMaterial({ side, toneMapped: false })), true, false);
    addMesh(g, mkTmp(new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222, side })), false, false);
  }
  // variantes depth para sombras (Mesh / InstancedMesh x Front / Double x con/sin map)
  for (const inst of [false, true]) {
    for (const side of [THREE.FrontSide, THREE.DoubleSide]) {
      addMesh(g, mkTmp(new THREE.MeshLambertMaterial({ side })), inst, true);
      addMesh(g, mkTmp(new THREE.MeshLambertMaterial({ map: dTex, alphaTest: .35, side })), inst, true);
    }
  }
  // gente y su sombra customDepthMaterial (InstancedMesh)
  if (crowd?.mats?.length) {
    const dep = crowd.todos?.[0]?.customDepthMaterial;
    const seen = new Set();
    for (const m of crowd.mats) {
      const k = m.customProgramCacheKey?.() || m.uuid;
      if (seen.has(k)) continue;
      seen.add(k);
      const o = addMesh(gp, m, true, !!dep);
      if (dep) o.customDepthMaterial = dep;
    }
  }
  // coloca el grupo de triangulos degenerados dentro del frustum de sombra para forzar compilacion de DepthMaterial
  if (sun?.target) caja.position.copy(sun.target.position);
  scene.add(caja);
  const ocultos = []; scene.traverse(o => { if (!o.visible) { ocultos.push(o); o.visible = true; } });
  try {
    await post.enEscena(() => renderer.compileAsync(scene, camera));
    // compileAsync no compila pases de sombra en todos los casos (depth/customDepthMaterial); un pase rapido al arrancar evita parones en Carles Buigas
    if (sun?.castShadow) {
      const prevAuto = renderer.shadowMap.autoUpdate;
      const prevTarget = renderer.getRenderTarget();
      const rt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      await post.enEscena(() => {
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        renderer.setRenderTarget(prevTarget);
      });
      renderer.shadowMap.autoUpdate = prevAuto;
      rt.dispose();
    }
    if (post.enabled) {
      const a = post.quad.material;
      const t = post.materiales.map(m => { post.quad.material = m; return post.enEscena(() => renderer.compileAsync(post.escenaPase, post.camPase)); });
      post.quad.material = a; await Promise.all(t);
    }
  } finally {
    for (const o of ocultos) o.visible = false;
    scene.remove(caja);
    caja.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
    for (const m of tempMats) m.dispose();
    dTex.dispose(); g.dispose(); gc.dispose(); gp.dispose();
  }
}
