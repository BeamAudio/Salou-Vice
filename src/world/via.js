// La via del tranvia tiene rasante propia: un rail no sigue cada bulto del terreno. Se calcula un perfil suave con
// pendiente limitada y se explana el terreno a su paso (se corrigen los nodos de la malla de alturas cercanos).
const PASO = 8, VENTANA = 8, PENDIENTE = .045, LLANO = 17, TALUD = 30, TOPE = 4;

export function rasante(H, puntos) {
  // puntos equiespaciados a lo largo del recorrido
  const P = [[puntos[0], puntos[1]]];
  let resto = 0;
  for (let i = 2; i < puntos.length; i += 2) {
    const ax = puntos[i - 2], az = puntos[i - 1], dx = puntos[i] - ax, dz = puntos[i + 1] - az, L = Math.hypot(dx, dz);
    let s = PASO - resto;
    for (; s <= L; s += PASO) P.push([ax + dx * s / L, az + dz * s / L]);
    resto = L - (s - PASO);
  }
  const h0 = P.map(p => H(p[0], p[1]));
  let h = h0.slice();
  for (let v = 0; v < 3; v++) h = h.map((_, i) => { let t = 0, n = 0; for (let k = -VENTANA; k <= VENTANA; k++) { const j = Math.max(0, Math.min(h.length - 1, i + k)), w = VENTANA + 1 - Math.abs(k); t += h[j] * w; n += w; } return t / n; });
  for (let i = 1; i < h.length; i++) h[i] = Math.max(h[i - 1] - PENDIENTE * PASO, Math.min(h[i - 1] + PENDIENTE * PASO, h[i]));
  return { P, h };
}

// corrige M.hg junto a la via; debe llamarse antes de construir nada que use las alturas
export function aplanaVia(M, puntos) {
  const { P, h } = rasante(M.H, puntos), mejor = new Map();
  for (let i = 0; i < P.length; i++) {
    const [x, z] = P[i], ci = Math.round((x - M.X0) / M.G), cj = Math.round((z - M.Z0) / M.G), r = Math.ceil(TALUD / M.G);
    for (let a = ci - r; a <= ci + r; a++) for (let b = cj - r; b <= cj + r; b++) {
      if (a < 0 || b < 0 || a >= M.gw || b >= M.gh) continue;
      const d = Math.hypot(M.X0 + a * M.G - x, M.Z0 + b * M.G - z), k = b * M.gw + a;
      if (d < TALUD && (!mejor.has(k) || d < mejor.get(k)[0])) mejor.set(k, [d, h[i]]);
    }
  }
  // la correccion se guarda aparte y se suma a la vez a la malla que se dibuja y a la altura que consulta el juego
  // (el puerto ya trabaja con una copia de la malla, asi que no basta con tocar una de las dos)
  const delta = new Float32Array(M.gw * M.gh);
  for (const [k, [d, y]] of mejor) {
    const peso = d <= LLANO ? 1 : (TALUD - d) / (TALUD - LLANO);
    delta[k] = Math.max(-TOPE, Math.min(TOPE, y - M.hg[k])) * peso;
    M.hg[k] += delta[k];
  }
  const { X0, Z0, G, gw, gh } = M, h0 = M.H;
  M.H = (x, z) => {
    let fx = (x - X0) / G, fz = (z - Z0) / G;
    fx = fx < 0 ? 0 : fx > gw - 1.001 ? gw - 1.001 : fx; fz = fz < 0 ? 0 : fz > gh - 1.001 ? gh - 1.001 : fz;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * gw + i;
    const d = tx + tz <= 1 ? delta[k] + (delta[k + 1] - delta[k]) * tx + (delta[k + gw] - delta[k]) * tz
      : delta[k + gw + 1] + (delta[k + gw] - delta[k + gw + 1]) * (1 - tx) + (delta[k + 1] - delta[k + gw + 1]) * (1 - tz);
    return h0(x, z) + d;
  };
  return mejor.size;
}

// ¿esta (x, z) a menos de r metros del recorrido?
export function cercaDe(puntos, r) {
  return (x, z) => {
    for (let i = 2; i < puntos.length; i += 2) {
      const ax = puntos[i - 2], az = puntos[i - 1], ux = puntos[i] - ax, uz = puntos[i + 1] - az;
      if (Math.abs(ax - x) > 60 || Math.abs(az - z) > 60) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
      if (Math.hypot(x - ax - ux * t, z - az - uz * t) < r) return true;
    }
    return false;
  };
}
