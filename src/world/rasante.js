// Rasante de las calles: el LiDAR trae bultos y hoyos (coches, muros, terraplenes) que dejan la calzada ondulada. Se suaviza
// la altura a lo largo de la propia red de calles y se explana el terreno a su paso. Se llama antes de construir nada.
const PASO = 8;

export function aplanaCalles(M, excluir = () => false, { vueltas: VUELTAS = 150, llano: LLANO = 20, talud: TALUD = 40, tope: TOPE = 5, ata = .004, pases = 3 } = {}) {
  // muestras a lo largo de cada calle; los cruces comparten muestra
  const X = [], Z = [], h0 = [], vec = [], cruce = new Map();
  const nueva = (x, z) => { X.push(x); Z.push(z); h0.push(M.H(x, z)); vec.push([]); return X.length - 1; };
  const enlaza = (a, b) => { vec[a].push(b); vec[b].push(a); };
  const enCruce = (nd, x, z) => { let k = cruce.get(nd); if (k === undefined) cruce.set(nd, k = nueva(x, z)); return k; };
  for (const e of M.E) {
    if (e.cls >= 10 || e.len < 2) continue;
    const n = Math.max(1, Math.round(e.len / PASO));
    let antes = enCruce(e.a, e.p[0], e.p[1]), k = 1;
    for (let i = 1; i < n; i++) {
      const s = e.len * i / n; while (k < e.np - 1 && e.cum[k] < s) k++;
      const t = (s - e.cum[k - 1]) / (e.cum[k] - e.cum[k - 1] || 1), v = nueva(e.p[2 * k - 2] + (e.p[2 * k] - e.p[2 * k - 2]) * t, e.p[2 * k - 1] + (e.p[2 * k + 1] - e.p[2 * k - 1]) * t);
      enlaza(antes, v); antes = v;
    }
    enlaza(antes, enCruce(e.b, e.p[2 * e.np - 2], e.p[2 * e.np - 1]));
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
    const ci = Math.round((X[i] - X0) / G), cj = Math.round((Z[i] - Z0) / G);
    for (let a = ci - r; a <= ci + r; a++) for (let b = cj - r; b <= cj + r; b++) {
      if (a < 0 || b < 0 || a >= gw || b >= gh) continue;
      const d = Math.hypot(X0 + a * G - X[i], Z0 + b * G - Z[i]); if (d >= TALUD) continue;
      const w = (1 - d / TALUD) ** 2, k = b * gw + a; let q = suma.get(k);
      if (!q) suma.set(k, q = [0, 0, 1e9, 1e9, -1e9]);
      q[0] += h[i] * w; q[1] += w; q[2] = Math.min(q[2], d); q[3] = Math.min(q[3], h[i]); q[4] = Math.max(q[4], h[i]);
    }
  }
  const delta = new Float32Array(gw * gh); let n = 0;
  for (const [k, [s, w, d, bajo, alto]] of suma) {
    const a = k % gw, b = k / gw | 0, x = X0 + a * G, z = Z0 + b * G;
    // donde se cruzan calles a distinta altura (pasos elevados o inferiores), la orilla y el tranvia no se toca
    if (alto - bajo > 5 || M.hg[k] < .6 || excluir(x, z)) continue;
    const peso = d <= LLANO ? 1 : (TALUD - d) / (TALUD - LLANO);
    delta[k] = Math.max(-TOPE, Math.min(TOPE, s / w - M.hg[k])) * peso; M.hg[k] += delta[k]; n++;
  }
  // y un repaso sobre la propia malla: cada nodo tocado se iguala con sus vecinos tocados
  for (let v = 0; v < pases; v++) {
    const nuevo = [];
    for (const [k] of suma) { if (!delta[k]) continue; const a = k % gw, b = k / gw | 0; if (a < 1 || b < 1 || a > gw - 2 || b > gh - 2) continue;
      let s = M.hg[k] * 4, w = 4; for (const j of [k - 1, k + 1, k - gw, k + gw]) if (suma.has(j)) { s += M.hg[j]; w++; } nuevo.push([k, s / w - M.hg[k]]); }
    for (const [k, d] of nuevo) { delta[k] += d; M.hg[k] += d; }
  }
  const antes = M.H;
  M.H = (x, z) => {
    let fx = (x - X0) / G, fz = (z - Z0) / G;
    fx = fx < 0 ? 0 : fx > gw - 1.001 ? gw - 1.001 : fx; fz = fz < 0 ? 0 : fz > gh - 1.001 ? gh - 1.001 : fz;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * gw + i;
    return antes(x, z) + (tx + tz <= 1 ? delta[k] + (delta[k + 1] - delta[k]) * tx + (delta[k + gw] - delta[k]) * tz
      : delta[k + gw + 1] + (delta[k + gw] - delta[k + gw + 1]) * (1 - tx) + (delta[k + 1] - delta[k + gw + 1]) * (1 - tz));
  };
  return n;
}
