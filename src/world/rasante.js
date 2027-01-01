// Rasante de las calles: el LiDAR trae bultos y hoyos (coches, muros, terraplenes) que dejan la calzada ondulada. Se suaviza
// la altura a lo largo de la propia red de calles y se explana el terreno a su paso. Se llama antes de construir nada.
import { borde } from '../puerto.js';
const PASO = 8;

export function aplanaCalles(M, excluir = () => false, { vueltas: VUELTAS = 150, llano: LLANO = 20, talud: TALUD = 40, tope: TOPE = 5, ata = .004, pases = 3 } = {}) {
  const antes = M.H;
  // muestras a lo largo de cada calle; los cruces comparten muestra
  const X = [], Z = [], h0 = [], vec = [], cruce = new Map();
  const nueva = (x, z) => { X.push(x); Z.push(z); h0.push(antes(x, z)); vec.push([]); return X.length - 1; };
  const enlaza = (a, b) => { vec[a].push(b); vec[b].push(a); };
  const enCruce = (nd, x, z) => { let k = cruce.get(nd); if (k === undefined) cruce.set(nd, k = nueva(x, z)); return k; };
  for (const e of M.E) {
    if (e.cls >= 10 || e.len < 2) continue;
    const n = Math.max(1, Math.round(e.len / PASO));
    let antesN = enCruce(e.a, e.p[0], e.p[1]), k = 1;
    for (let i = 1; i < n; i++) {
      const s = e.len * i / n; while (k < e.np - 1 && e.cum[k] < s) k++;
      const t = (s - e.cum[k - 1]) / (e.cum[k] - e.cum[k - 1] || 1), v = nueva(e.p[2 * k - 2] + (e.p[2 * k] - e.p[2 * k - 2]) * t, e.p[2 * k - 1] + (e.p[2 * k + 1] - e.p[2 * k - 1]) * t);
      enlaza(antesN, v); antesN = v;
    }
    enlaza(antesN, enCruce(e.b, e.p[2 * e.np - 2], e.p[2 * e.np - 1]));
  }
  let h = Float32Array.from(h0), sig = new Float32Array(h.length);
  for (let v = 0; v < VUELTAS; v++) {
    for (let i = 0; i < h.length; i++) {
      const l = vec[i]; if (!l.length) { sig[i] = h[i]; continue; }
      let s = 0; for (const j of l) s += h[j];
      const y = (h[i] + s / l.length) / 2 * (1 - ata) + h0[i] * ata; // atada al terreno para que no se vaya
      sig[i] = Math.max(h0[i] - TOPE, Math.min(h0[i] + TOPE, y));
    }
    [h, sig] = [sig, h];
  }
  // cada nodo de la malla cercano a una calle toma la media de las rasantes de alrededor
  const { X0, Z0, G, gw, gh } = M, suma = new Map(), r = Math.ceil(TALUD / G);
  for (let i = 0; i < h.length; i++) {
    if (h0[i] < .6) continue; // no arrastrar carreteras con muestras de mar/darsena
    const ci = Math.round((X[i] - X0) / G), cj = Math.round((Z[i] - Z0) / G);
    for (let a = ci - r; a <= ci + r; a++) for (let b = cj - r; b <= cj + r; b++) {
      if (a < 0 || b < 0 || a >= gw || b >= gh) continue;
      const d = Math.hypot(X0 + a * G - X[i], Z0 + b * G - Z[i]); if (d >= TALUD) continue;
      const w = (1 - d / TALUD) ** 2, k = b * gw + a; let q = suma.get(k);
      if (!q) suma.set(k, q = [0, 0, 1e9, 1e9, -1e9]);
      q[0] += h[i] * w; q[1] += w; q[2] = Math.min(q[2], d);
      if (d <= 16) { q[3] = Math.min(q[3], h[i]); q[4] = Math.max(q[4], h[i]); }
    }
  }
  const delta = new Float32Array(gw * gh), tocado = new Uint8Array(gw * gh); let n = 0;
  for (const [k, [s, w, d, bajo, alto]] of suma) {
    const a = k % gw, b = k / gw | 0, x = X0 + a * G, z = Z0 + b * G;
    const hBase = antes(x, z);
    // donde se cruzan calles a distinta altura (pasos elevados o inferiores), puertos, orilla y tranvia no se toca
    if ((alto >= bajo && alto - bajo > 4.5) || hBase < .6 || M.hg[k] < .6 || borde(x, z) < 34 || excluir(x, z)) continue;
    const peso = d <= LLANO ? 1 : (TALUD - d) / (TALUD - LLANO);
    delta[k] = Math.max(-TOPE, Math.min(TOPE, s / w - hBase)) * peso;
    M.hg[k] += delta[k]; tocado[k] = 1; n++;
  }
  // y un repaso sobre la propia malla: cada nodo tocado se iguala con sus vecinos tocados (nunca hacia agua o nodos saltados)
  for (let v = 0; v < pases; v++) {
    const nuevo = [];
    for (const [k] of suma) { if (!tocado[k]) continue; const a = k % gw, b = k / gw | 0; if (a < 1 || b < 1 || a > gw - 2 || b > gh - 2) continue;
      let s = (antes(X0 + a * G, Z0 + b * G) + delta[k]) * 4, w = 4;
      for (const j of [k - 1, k + 1, k - gw, k + gw]) if (tocado[j]) { const ja = j % gw, jb = j / gw | 0; s += antes(X0 + ja * G, Z0 + jb * G) + delta[j]; w++; }
      nuevo.push([k, s / w - (antes(X0 + a * G, Z0 + b * G) + delta[k])]); }
    for (const [k, d] of nuevo) { delta[k] += d; M.hg[k] += d; }
  }
  M.H = (x, z) => {
    let fx = (x - X0) / G, fz = (z - Z0) / G;
    fx = fx < 0 ? 0 : fx > gw - 1.001 ? gw - 1.001 : fx; fz = fz < 0 ? 0 : fz > gh - 1.001 ? gh - 1.001 : fz;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * gw + i;
    return antes(x, z) + (tx + tz <= 1 ? delta[k] + (delta[k + 1] - delta[k]) * tx + (delta[k + gw] - delta[k]) * tz
      : delta[k + gw + 1] + (delta[k + gw] - delta[k + gw + 1]) * (1 - tx) + (delta[k + 1] - delta[k + gw + 1]) * (1 - tz));
  };
  return n;
}

// La rasante ya calculada para todo el mapa (tools/bake_rasante.mjs): diferencia de altura de cada nodo, en centimetros.
// Se suma a la vez a la malla que se dibuja y a la altura que consulta el juego.
export function ponRasante(M, crudo) {
  const antes = M.H, { X0, Z0, G, gw, gh } = M, N = gw * gh, delta = new Float32Array(N); let acc = 0, n = 0;
  for (let k = 0; k < N; k++) { const u = crudo[k] | crudo[N + k] << 8; if (u) acc = (acc + (u & 1 ? -((u + 1) >> 1) : u >> 1)) << 16 >> 16; if (acc) { delta[k] = acc / 100; M.hg[k] += delta[k]; n++; } }
  M.H = (x, z) => {
    let fx = (x - X0) / G, fz = (z - Z0) / G;
    fx = fx < 0 ? 0 : fx > gw - 1.001 ? gw - 1.001 : fx; fz = fz < 0 ? 0 : fz > gh - 1.001 ? gh - 1.001 : fz;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * gw + i;
    return antes(x, z) + (tx + tz <= 1 ? delta[k] + (delta[k + 1] - delta[k]) * tx + (delta[k + gw] - delta[k]) * tz
      : delta[k + gw + 1] + (delta[k + gw] - delta[k + gw + 1]) * (1 - tx) + (delta[k + 1] - delta[k + gw + 1]) * (1 - tz));
  };
  return n;
}
