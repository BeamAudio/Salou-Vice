/* Variante WebGPU: el juego sigue importando 'three' y esta capa le da el renderer nuevo.
   WebGPU se inicia de forma asincrona: hasta que esta listo no se dibuja nada. */
export * from 'three/webgpu';
import { WebGPURenderer, RenderTarget } from 'three/webgpu';
export { RenderTarget as WebGLRenderTarget };
export class WebGLRenderer extends WebGPURenderer {
  constructor(o) {
    super({ ...o, forceWebGL: /[?&]webgl\b/.test(location.search) }); this.listo = false;
    this.capabilities = { getMaxAnisotropy: () => 16, maxSamples: 4, isWebGL2: true }; this.extensions = { has: () => true, get: () => null };
    this.init().then(() => { this.listo = true; });
  }
  getContext() { return null; }
  render(e, c) { if (this.listo) super.render(e, c); }
  clear(...a) { if (this.listo) super.clear(...a); }
}
