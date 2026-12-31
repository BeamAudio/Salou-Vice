// Sustituye las consultas mas usadas del mapa por las de WebAssembly. Si el navegador no puede, se quedan las de JS.
import { GEO } from './geo_wasm.js';
import { RAIL } from './map.js';

export function aceleraMapa(M) {
  try {
    const bytes = Uint8Array.from(atob(GEO), c => c.charCodeAt(0));
    const w = new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports;
    let libre = w.__heap_base.value;
    const pon = arr => {
      libre = (libre + 7) & ~7; const fin = libre + arr.byteLength;
      if (fin > w.memory.buffer.byteLength) w.memory.grow(Math.ceil((fin - w.memory.buffer.byteLength) / 65536));
      new arr.constructor(w.memory.buffer, libre, arr.length).set(arr); const p = libre; libre = fin; return p;
    };
    // rejilla densa: para cada celda, donde empieza su lista
    const rejilla = (lado, x0, z0, nx, nz, n, caja) => {
      const ini = new Uint32Array(nx * nz + 1);
      const recorre = f => { for (let i = 0; i < n; i++) { const c = caja(i); if (!c) continue; for (let b = Math.max(0, Math.floor((c[1] - z0) / lado)); b <= Math.min(nz - 1, Math.floor((c[3] - z0) / lado)); b++) for (let a = Math.max(0, Math.floor((c[0] - x0) / lado)); a <= Math.min(nx - 1, Math.floor((c[2] - x0) / lado)); a++) f(b * nx + a, i); } };
      recorre(k => ini[k + 1]++); for (let k = 0; k < nx * nz; k++) ini[k + 1] += ini[k];
      const lista = new Uint32Array(ini[nx * nz]), pos = ini.slice(); recorre((k, i) => { lista[pos[k]++] = i; });
      return [ini, lista];
    };
    // las rejillas abarcan todo lo que hay: algunas carreteras siguen mas alla del borde del mapa
    let ax = M.X0, az = M.Z0, bx = M.X0 + 62 * 256, bz = M.Z0 + 56 * 256;
    const abarca = (x, z) => { if (x < ax) ax = x; if (x > bx) bx = x; if (z < az) az = z; if (z > bz) bz = z; };
    for (const e of M.E) for (let k = 0; k < e.np; k++) abarca(e.p[2 * k], e.p[2 * k + 1]);
    for (let k = 0; k < M.bld.off[M.bld.N]; k++) abarca(M.bld.xy[2 * k], M.bld.xy[2 * k + 1]);
    const x0 = ax - 64, z0 = az - 64, ancho = bx - ax + 192, alto = bz - az + 192;
    {
      const B = M.bld, nx = Math.ceil(ancho / 24), nz = Math.ceil(alto / 24), o = [Math.floor(x0 / 24) * 24, Math.floor(z0 / 24) * 24];
      const [ini, lista] = rejilla(24, o[0], o[1], nx, nz, B.N, i => {
        let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = B.off[i]; k < B.off[i + 1]; k++) { const x = B.xy[2 * k], z = B.xy[2 * k + 1]; if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; }
        return c < a ? null : [a, b, c, d];
      });
      w.edificios(pon(Uint32Array.from(B.off)), pon(Float32Array.from(B.xy)), pon(ini), pon(lista), o[0], o[1], nx, nz);
    }
    {
      const xy = [], eje = [], hw = new Float64Array(M.E.length), cls = new Uint32Array(M.E.length);
      M.E.forEach((e, i) => { hw[i] = e.hw; cls[i] = e.cls; if (e.cls === RAIL) return; for (let k = 0; k < e.np - 1; k++) { xy.push(e.p[2 * k], e.p[2 * k + 1], e.p[2 * k + 2], e.p[2 * k + 3]); eje.push(i); } });
      const nx = Math.ceil(ancho / 32), nz = Math.ceil(alto / 32), o = [Math.floor(x0 / 32) * 32, Math.floor(z0 / 32) * 32];
      // como en JS: cada tramo cuenta en las celdas a menos de 8 m; las vias del tren no entran (cls > 11)
      const [ini, lista] = rejilla(32, o[0], o[1], nx, nz, eje.length, i => [Math.min(xy[4 * i], xy[4 * i + 2]) - 8, Math.min(xy[4 * i + 1], xy[4 * i + 3]) - 8, Math.max(xy[4 * i], xy[4 * i + 2]) + 8, Math.max(xy[4 * i + 1], xy[4 * i + 3]) + 8]);
      w.calles(pon(Float32Array.from(xy)), pon(Uint32Array.from(eje)), pon(hw), pon(cls), pon(ini), pon(lista), o[0], o[1], nx, nz);
    }
    const indice = new Map(M.E.map((e, i) => [e, i]));
    M.enJS = { inBuilding: M.inBuilding, insideRoad: M.insideRoad };
    M.inBuilding = w.dentro;
    M.insideRoad = (x, z, own, margin, dx = 0, dz = 0, crossOnly = false) => {
      const i = own ? indice.get(own) : -1; if (i === undefined) return M.enJS.insideRoad(x, z, own, margin, dx, dz, crossOnly);
      return w.enCalzada(x, z, i, margin, dx, dz, crossOnly ? 1 : 0) !== 0;
    };
    M.wasm = true;
  } catch (e) { console.warn('sin WebAssembly: ' + e.message); }
  return M;
}
