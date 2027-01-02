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
  return corrige(M, new Map([...mejor].map(([k, [d, y]]) => [k, [y, d <= LLANO ? 1 : (TALUD - d) / (TALUD - LLANO)]])));
}

// allana lo de dentro de un poligono a un plano (conserva la pendiente general y quita los bultos), con talud alrededor
export function aplanaZona(M, poli, talud = 24) {
  const dentro = (x, z) => { let d = false; for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) { const [ax, az] = poli[i], [bx, bz] = poli[j]; if (az > z !== bz > z && x < ax + (z - az) / (bz - az) * (bx - ax)) d = !d; } return d; };
  const lejos = (x, z) => { let m = 1e9; for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) { const [ax, az] = poli[j], ux = poli[i][0] - ax, uz = poli[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return m; };
  const xs = poli.map(p => p[0]), zs = poli.map(p => p[1]), nodos = [];
  for (let a = Math.floor((Math.min(...xs) - talud - M.X0) / M.G); a <= Math.ceil((Math.max(...xs) + talud - M.X0) / M.G); a++)
    for (let b = Math.floor((Math.min(...zs) - talud - M.Z0) / M.G); b <= Math.ceil((Math.max(...zs) + talud - M.Z0) / M.G); b++) {
      if (a < 0 || b < 0 || a >= M.gw || b >= M.gh) continue;
      const x = M.X0 + a * M.G, z = M.Z0 + b * M.G, esta = dentro(x, z), d = esta ? 0 : lejos(x, z);
      if (d < talud) nodos.push({ k: b * M.gw + a, x, z, esta, d });
    }
  // plano por minimos cuadrados sobre los nodos de dentro
  const I = nodos.filter(n => n.esta), media = f => I.reduce((s, n) => s + f(n), 0) / I.length;
  const mx = media(n => n.x), mz = media(n => n.z), my = media(n => M.hg[n.k]);
  const xx = media(n => (n.x - mx) ** 2), zz = media(n => (n.z - mz) ** 2), xz = media(n => (n.x - mx) * (n.z - mz)), xy = media(n => (n.x - mx) * (M.hg[n.k] - my)), zy = media(n => (n.z - mz) * (M.hg[n.k] - my));
  const det = xx * zz - xz * xz || 1, px = (xy * zz - zy * xz) / det, pz = (zy * xx - xy * xz) / det;
  // el primer anillo (una celda) tambien queda en el plano: si no, los triangulos del borde se levantan dentro
  return corrige(M, new Map(nodos.map(n => [n.k, [my + px * (n.x - mx) + pz * (n.z - mz), n.d <= M.G ? 1 : (talud - n.d) / (talud - M.G)]])));
}

function corrige(M, cambios) {
  // la correccion se guarda aparte y se suma a la vez a la malla que se dibuja y a la altura que consulta el juego
  // (el puerto ya trabaja con una copia de la malla, asi que no basta con tocar una de las dos)
  const delta = new Float32Array(M.gw * M.gh);
  for (const [k, [y, peso]] of cambios) {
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
  return cambios.size;
}

// ¿esta (x, z) a menos de r metros del recorrido? Con rejilla de 32 m: se pregunta miles de veces (hierba y arboles)
export function cercaDe(puntos, r) {
  const L = 32, R = new Map(), K = (i, j) => i * 100003 + j;
  for (let i = 2; i < puntos.length; i += 2) {
    const ax = puntos[i - 2], az = puntos[i - 1], bx = puntos[i], bz = puntos[i + 1], s = [ax, az, bx - ax, bz - az];
    for (let u = Math.floor((Math.min(ax, bx) - r) / L); u <= Math.floor((Math.max(ax, bx) + r) / L); u++)
      for (let v = Math.floor((Math.min(az, bz) - r) / L); v <= Math.floor((Math.max(az, bz) + r) / L); v++) { let l = R.get(K(u, v)); if (!l) R.set(K(u, v), l = []); l.push(s); }
  }
  return (x, z) => {
    for (const [ax, az, ux, uz] of R.get(K(Math.floor(x / L), Math.floor(z / L))) || []) {
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
      if (Math.hypot(x - ax - ux * t, z - az - uz * t) < r) return true;
    }
    return false;
  };
}
// ¿esta (x, z) dentro del recinto de algun anden del tranvia? (ancho lateral ±ancho m, largo ±largo m)
export function zonaParadasTram(puntos, paradas, ancho = 6.8, largo = 18.5) {
  const seg = []; let tot = 0;
  for (let i = 2; i < puntos.length; i += 2) {
    const ax = puntos[i - 2], az = puntos[i - 1], dx = puntos[i] - ax, dz = puntos[i + 1] - az, l = Math.hypot(dx, dz) || 1;
    seg.push([tot, tot + l, ax, az, dx / l, dz / l]); tot += l;
  }
  const en = d => {
    const s = Math.max(0, Math.min(tot, d));
    for (const [a, b, ax, az, dx, dz] of seg) if (s <= b) return { x: ax + dx * (s - a), z: az + dz * (s - a), dx, dz };
    const u = seg[seg.length - 1]; return u ? { x: u[2] + u[4] * (u[1] - u[0]), z: u[3] + u[5] * (u[1] - u[0]), dx: u[4], dz: u[5] } : { x: 0, z: 0, dx: 0, dz: 1 };
  };
  const cajas = (paradas || []).map(([, d]) => en(d));
  const rad = Math.hypot(ancho, largo) + 1;
  return (x, z) => {
    for (let i = 0; i < cajas.length; i++) {
      const c = cajas[i], rx = x - c.x, rz = z - c.z;
      if (Math.abs(rx) > rad || Math.abs(rz) > rad) continue;
      if (Math.abs(rx * c.dx + rz * c.dz) < largo && Math.abs(-rx * c.dz + rz * c.dx) < ancho) return true;
    }
    return false;
  };
}


// ningun edificio sobre la via: los que la pisan (huellas mal situadas en los datos) se quitan. Su planta se encoge a un
// punto fuera del mapa, asi no se dibujan, no chocan ni cuentan como edificio
export function despejaVia(M, puntos, margen = 2.5) {
  const B = M.bld, veces = new Map();
  for (let i = 2; i < puntos.length; i += 2) {
    const ax = puntos[i - 2], az = puntos[i - 1], l = Math.hypot(puntos[i] - ax, puntos[i + 1] - az) || 1, dx = (puntos[i] - ax) / l, dz = (puntos[i + 1] - az) / l;
    for (let s = 0; s < l; s += 2) for (const o of [-margen, -margen / 2, 0, margen / 2, margen]) { const b = M.inBuilding(ax + dx * s - dz * o, az + dz * s + dx * o); if (b >= 0 && b < B.N) veces.set(b, (veces.get(b) || 0) + 1); }
  }
  for (const b of veces.keys()) {
    for (let k = B.off[b]; k < B.off[b + 1]; k++) { B.xy[2 * k] = M.X0 - 500; B.xy[2 * k + 1] = M.Z0 - 500; }
    M.hito.set(b, { fuera: true });
  }
  return veces.size;
}
