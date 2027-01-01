// Donde se queda el agua de verdad: en la cuneta junto al bordillo (la calzada esta abombada y el agua baja a los lados)
// y en las hondonadas del pavimento. Nunca en cuesta, ni en tierra o cesped (se la traga). Mapa de 2 m alrededor del jugador.
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';

const N = 128, CELDA = 2, LADO = N * CELDA;
export function creaCharcos(M) {
  const datos = new Uint8Array(N * N * 4), tex = new THREE.DataTexture(datos, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  CLIMA.uCharco.value = tex;
  const H = M.H, tmp = new Uint8Array(N * N);
  let x0 = 0, z0 = 0, fila = -1, tx = 0, tz = 0, hecho = false;
  const ruido = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
  function celda(x, z) {
    const h = H(x, z), e = 4, hx = H(x + e, z), hX = H(x - e, z), hz = H(x, z + e), hZ = H(x, z - e);
    const cuesta = Math.hypot(hx - hX, hz - hZ) / (2 * e); if (cuesta > .045) return 0;
    const r = M.nearRoad(x, z, 14, q => q.cls < 10); if (!r || r.d > r.e.hw + .6) return 0;
    const hondo = (hx + hX + hz + hZ) / 4 - h, cuneta = Math.max(0, 1 - Math.abs(r.d - (r.e.hw - .45)) / .9);
    const bache = ruido(Math.floor(x / 6), Math.floor(z / 6)) > .9 ? .6 : 0; // algun bache suelto
    let v = Math.max(cuneta * (.35 + .45 * ruido(Math.floor(x / 9), Math.floor(z / 9))), Math.min(1, Math.max(0, hondo - .015) * 14), bache * (r.d < r.e.hw - .8 ? 1 : 0));
    return v * (1 - cuesta / .045 * .7);
  }
  return {
    // unas filas por fotograma; la textura se cambia entera cuando esta lista
    paso(x, z) {
      if (CLIMA.uMojado.value < .02) return;
      if (fila < 0 && (!hecho || Math.abs(x - tx) > 48 || Math.abs(z - tz) > 48)) { tx = x; tz = z; x0 = Math.round((x - LADO / 2) / CELDA) * CELDA; z0 = Math.round((z - LADO / 2) / CELDA) * CELDA; fila = 0; }
      if (fila < 0) return;
      const fin = performance.now() + 1.2; for (; fila < N && performance.now() < fin; fila++) for (let i = 0; i < N; i++) tmp[fila * N + i] = 255 * celda(x0 + (i + .5) * CELDA, z0 + (fila + .5) * CELDA);
      if (fila >= N) { for (let i = 0; i < N * N; i++) datos[i * 4] = tmp[i]; tex.needsUpdate = true; CLIMA.uCharcoO.value.set(x0, z0, LADO, 1); fila = -1; hecho = true; }
    },
  };
}
