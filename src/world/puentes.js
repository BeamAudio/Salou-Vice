// Puentes: el modelo del terreno (LiDAR) no los tiene, asi que la calzada caeria al fondo del barranco.
// La altura sale de la propia red de calles, como una lamina tensa: cada calle se muestrea cada 3 m y las muestras
// se unen por la calle (tambien en los cruces). Sobre el vano cuelgan libres entre sus vecinas; en los accesos
// (70 m) descansan sobre el terreno o por encima; mas lejos son el terreno. Asi no puede haber escalones, y las
// calles que solo se cruzan a distinta altura no se deforman entre si porque no estan unidas.
// calzadas y vias, y las sendas que van encima de un puente (aceras, carril bici); las demas sendas no se levantan. Un puente que no salva al menos HONDO metros no se toca
const PASO = 3, ACCESO = 45, TREN = 16, HONDO = 1.2;
const lleva = e => e.cls <= 9 || e.cls === TREN;

export function creaPuentes(lista, M) {
  const H = M.H, clave = (i, j) => i * 100003 + j;
  const mete = (rej, a, b, c, d, margen, lado, v) => {
    for (let i = Math.floor((Math.min(a, c) - margen) / lado); i <= Math.floor((Math.max(a, c) + margen) / lado); i++)
      for (let j = Math.floor((Math.min(b, d) - margen) / lado); j <= Math.floor((Math.max(b, d) + margen) / lado); j++) { const k = clave(i, j); let l = rej.get(k); if (!l) rej.set(k, l = []); l.push(v); }
  };
  // tramos de calle y de via para saber sobre cuales va cada puente
  const tramos = new Map();
  for (const e of M.E) for (let k = 0; k + 1 < e.np; k++) mete(tramos, e.p[2 * k], e.p[2 * k + 1], e.p[2 * k + 2], e.p[2 * k + 3], 4, 32, [e, k]);
  const marcas = new Map(); // calle -> [distancias a lo largo que estan sobre un puente]
  for (const [, ...p] of lista) for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], L = Math.hypot(bx - ax, bz - az); if (L < .1) continue;
    const dx = (bx - ax) / L, dz = (bz - az) / L;
    for (let s = 0; s <= L; s += PASO) {
      const x = ax + dx * s, z = az + dz * s;
      let mejor = null, md = 3.5;
      const sendas = []; // sendas paralelas que van sobre el mismo tablero
      for (const [e, k] of tramos.get(clave(Math.floor(x / 32), Math.floor(z / 32))) || []) {
        const x0 = e.p[2 * k], z0 = e.p[2 * k + 1], ux = e.p[2 * k + 2] - x0, uz = e.p[2 * k + 3] - z0, l = Math.hypot(ux, uz); if (l < .1) continue;
        if (Math.abs(ux * dx + uz * dz) / l < .9) continue;
        const t = Math.max(0, Math.min(1, ((x - x0) * ux + (z - z0) * uz) / (l * l))), d = Math.hypot(x - x0 - ux * t, z - z0 - uz * t);
        if (!lleva(e)) { if (d < 9) sendas.push([e, e.cum[k] + l * t]); continue; }
        if (d < md) { md = d; mejor = [e, e.cum[k] + l * t]; }
      }
      for (const [e, a] of sendas) { let l = marcas.get(e); if (!l) marcas.set(e, l = []); l.push(a); }
      if (mejor) { let l = marcas.get(mejor[0]); if (!l) marcas.set(mejor[0], l = []); l.push(mejor[1]); }
    }
  }
  // grafo de muestras: nace en las calles marcadas y se extiende ACCESO metros por las calles unidas
  const enNudo = new Map();
  // una senda sobre un puente necesita tambien las que la continuan, para bajar suave y no en escalon
  const conSenda = new Set();
  for (const e of marcas.keys()) if (!lleva(e)) { conSenda.add(e.a); conSenda.add(e.b); }
  for (const e of M.E) if (lleva(e) || marcas.has(e) || conSenda.has(e.a) || conSenda.has(e.b)) for (const n of [e.a, e.b]) { const k = (e.cls === TREN ? 't' : '') + n; let l = enNudo.get(k); if (!l) enNudo.set(k, l = []); l.push(e); }
  const X = [], Z = [], vecinos = [], vano = [], cadenas = new Map(), idNudo = new Map();
  const nueva = (x, z) => { X.push(x); Z.push(z); vecinos.push([]); vano.push(false); return X.length - 1; };
  const une = (a, b) => { const d = Math.max(.5, Math.hypot(X[a] - X[b], Z[a] - Z[b])); vecinos[a].push([b, 1 / d]); vecinos[b].push([a, 1 / d]); };
  const cadena = e => {
    let c = cadenas.get(e); if (c) return c;
    const n = Math.max(1, Math.round(e.len / PASO)), tren = e.cls === TREN ? 't' : '';
    c = [];
    for (let i = 0; i <= n; i++) {
      const s = e.len * i / n, q = M.at(e, s), k = i === 0 ? tren + e.a : i === n ? tren + e.b : null;
      let id = k === null ? undefined : idNudo.get(k);
      if (id === undefined) { id = nueva(q.x, q.z); if (k !== null) idNudo.set(k, id); }
      if (i) une(c[i - 1].id, id);
      c.push({ id, s });
    }
    for (const m of marcas.get(e) || []) { const i = Math.max(0, Math.min(n, Math.round(m / e.len * n))); vano[c[i].id] = true; }
    cadenas.set(e, c);
    return c;
  };
  // distancia a un vano (Dijkstra pequeño por las calles): solo lo que esta a menos de ACCESO puede levantarse
  const dist = new Map(), cola = [];
  const visita = (e, desdeNudo, d) => {
    const k = (e.cls === TREN ? 't' : '') + desdeNudo;
    if (d >= ACCESO || (dist.get(k) ?? 1e9) <= d) return;
    dist.set(k, d); cola.push([desdeNudo, e.cls === TREN, d]);
  };
  for (const e of marcas.keys()) { cadena(e); for (const n of [e.a, e.b]) visita(e, n, Math.min(...marcas.get(e).map(m => (n === e.a ? m : e.len - m)))); }
  while (cola.length) {
    const [n, tren, d] = cola.shift();
    for (const e of enNudo.get((tren ? 't' : '') + n) || []) { cadena(e); visita(e, e.a === n ? e.b : e.a, d + e.len); }
  }
  const N = X.length, suelo = Float64Array.from({ length: N }, (_, i) => H(X[i], Z[i]));
  // libres: sobre el vano o a menos de ACCESO de el; el resto queda clavado al terreno
  const marcadas = [];
  for (let i = 0; i < N; i++) if (vano[i]) marcadas.push([i, 0]);
  const lejos = new Float64Array(N).fill(1e9);
  for (const [i] of marcadas) lejos[i] = 0;
  for (let q = 0; q < marcadas.length; q++) {
    const [i, d] = marcadas[q];
    for (const [j, w] of vecinos[i]) { const nd = d + 1 / w; if (nd < ACCESO && nd < lejos[j]) { lejos[j] = nd; marcadas.push([j, nd]); } }
  }
  const h = Float64Array.from(suelo), libres = [];
  for (let i = 0; i < N; i++) if (lejos[i] < ACCESO && vecinos[i].length > 1) libres.push(i);
  // relajacion (sobrerrelajada): cada muestra tiende a la media de sus vecinas sin hundirse en el terreno
  for (let v = 0; v < 700; v++) for (const i of libres) {
    let s = 0, p = 0;
    for (const [j, w] of vecinos[i]) { s += h[j] * w; p += w; }
    let y = h[i] + 1.85 * (s / p - h[i]);
    if (!vano[i] && y < suelo[i]) y = suelo[i];
    h[i] = y;
  }
  // los grupos levantados que apenas salvan desnivel se quedan en el terreno: no hay puente que dibujar
  const visto = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (visto[i] || h[i] - suelo[i] < .03) continue;
    const grupo = [i]; visto[i] = 1; let alto = 0;
    for (let q = 0; q < grupo.length; q++) {
      const a = grupo[q]; alto = Math.max(alto, h[a] - suelo[a]);
      for (const [b] of vecinos[a]) if (!visto[b] && h[b] - suelo[b] >= .03) { visto[b] = 1; grupo.push(b); }
    }
    if (alto < HONDO) for (const a of grupo) h[a] = suelo[a];
  }
  // consulta: tramos levantados en una rejilla
  const rejilla = new Map();
  for (const [e, c] of cadenas) for (let k = 0; k + 1 < c.length; k++) {
    const a = c[k].id, b = c[k + 1].id;
    if (h[a] - suelo[a] < .03 && h[b] - suelo[b] < .03) continue;
    const t = { ax: X[a], az: Z[a], bx: X[b], bz: Z[b], ha: h[a], hb: h[b], ancho: e.hw + 2, vano: vano[a] || vano[b] };
    mete(rejilla, t.ax, t.az, t.bx, t.bz, t.ancho, 32, t);
  }
  // altura de la calle e a s metros de su inicio (la propia, sin confundirla con otra vecina)
  const eje = (e, s) => {
    const c = cadenas.get(e); if (!c) return null;
    const u = Math.max(0, Math.min(c.length - 1.001, s / e.len * (c.length - 1))), i = u | 0, a = c[i].id, b = c[i + 1].id;
    if (h[a] - suelo[a] < .03 && h[b] - suelo[b] < .03) return null;
    return h[a] + (h[b] - h[a]) * (u - i);
  };
  // altura de la calzada levantada en (x, z) o null. (dx, dz): direccion de quien pregunta; si se da, tiene que ir a lo largo
  const enPunto = (x, z, dx, dz) => {
    const l = rejilla.get(clave(Math.floor(x / 32), Math.floor(z / 32)));
    if (!l) return null;
    let y = null, cerca = 1e9;
    for (const s of l) {
      const ux = s.bx - s.ax, uz = s.bz - s.az, l2 = ux * ux + uz * uz || 1e-6;
      const t = ((x - s.ax) * ux + (z - s.az) * uz) / l2;
      if (t < -0.05 || t > 1.05) continue;
      const k = Math.min(1, Math.max(0, t)), d = Math.hypot(x - s.ax - ux * k, z - s.az - uz * k);
      if (d > s.ancho || d >= cerca) continue; // con dos calzadas vecinas manda la mas proxima
      if (dx != null && Math.abs(ux * dx + uz * dz) < 0.85 * Math.sqrt(l2) * Math.hypot(dx, dz)) continue;
      cerca = d; y = s.ha + (s.hb - s.ha) * k;
    }
    return y !== null && y > H(x, z) + 0.02 ? y : null;
  };
  enPunto.eje = eje;
  return enPunto;
}
