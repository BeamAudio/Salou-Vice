// Luz de las farolas: un mapa alrededor del jugador (1,5 m por celda) con cuanta luz cae y a que altura esta la farola.
// Los materiales lo leen una vez por pixel (ver horneado.js): ilumina suelo, paredes, coches y gente sin luces de escena.
import * as THREE from 'three';
import { CLIMA } from './tiempo.js';

const N = 160, CELDA = 1.5, LADO = N * CELDA, RADIO = 13;
export function creaFarolas(W) {
  const datos = new Uint8Array(N * N * 4), luz = new Float32Array(N * N), alto = new Float32Array(N * N), fuerte = new Float32Array(N * N);
  const tex = new THREE.DataTexture(datos, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  CLIMA.uFarolas.value = tex;
  let tx = 1e9, tz = 1e9, n = -1;
  return function (x, z, noche) {
    CLIMA.uFarolasO.value.w = noche > .04 ? noche : 0;
    if (noche <= .04) return;
    let total = 0; for (const c of W.chunks.values()) total += c.group.userData.luces?.length || 0;
    if (total === n && Math.abs(x - tx) < 24 && Math.abs(z - tz) < 24) return;
    n = total; tx = x; tz = z;
    const x0 = Math.round((x - LADO / 2) / CELDA) * CELDA, z0 = Math.round((z - LADO / 2) / CELDA) * CELDA, base = Math.floor(W.M.H(x, z)) - 24;
    luz.fill(0); alto.fill(0); fuerte.fill(0);
    const r = Math.ceil(RADIO / CELDA);
    for (const c of W.chunks.values()) for (const [lx, ly, lz] of c.group.userData.luces || []) {
      const ci = Math.round((lx - x0) / CELDA - .5), cj = Math.round((lz - z0) / CELDA - .5);
      if (ci < -r || cj < -r || ci >= N + r || cj >= N + r) continue;
      for (let j = Math.max(0, cj - r); j <= Math.min(N - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(N - 1, ci + r); i++) {
        const dx = x0 + (i + .5) * CELDA - lx, dz = z0 + (j + .5) * CELDA - lz, d2 = dx * dx + dz * dz; if (d2 >= RADIO * RADIO) continue;
        // cae como una lampara a unos 5 m de alto: nucleo claro y penumbra larga
        const v = (1 - d2 / (RADIO * RADIO)) ** 2 * 22 / (22 + d2), k = j * N + i;
        luz[k] += v; if (v > fuerte[k]) { fuerte[k] = v; alto[k] = ly; }
      }
    }
    for (let k = 0; k < N * N; k++) { datos[4 * k] = 255 * Math.min(1, luz[k]); datos[4 * k + 1] = Math.max(0, Math.min(255, (alto[k] - base) * 4)); }
    tex.needsUpdate = true; CLIMA.uFarolasO.value.set(x0, z0, LADO, noche); CLIMA.uFarolasB.value = base;
  };
}
