// WebGPU: de momento se dibuja directo, sin postproceso
export function createPost(renderer) {
  return { ok: false, enabled: false, resize() {}, render(scene, camera) { renderer.render(scene, camera); }, materiales: [], enEscena: fn => fn(), quad: {} };
}
