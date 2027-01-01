// Puertas de verdad: se recortan de la malla del coche por su junta (el mismo contorno con que se modelo, tools/veh/modelos.py)
// y quedan como una pieza aparte, con su chapa, su cristal y su tapizado, que gira sobre la bisagra de delante.
const DEL = { // contorno de la puerta delantera [z, y], de abajo a delante y hacia arriba
  hatch: [[-.17, .26], [.86, .285], [.877, .6], [.83, .86], [.797, .972], [.425, 1.268], [.13, 1.378], [-.20, 1.385]], sedan: [[-.22, .26], [.90, .285], [.917, .6], [.87, .86], [.833, .968], [.447, 1.263], [.09, 1.38], [-.26, 1.389]],
  suv: [[-.17, .44], [.90, .465], [.922, .8], [.88, 1.02], [.84, 1.158], [.447, 1.532], [.105, 1.653], [-.22, 1.661]], sport: [[-.60, .235], [.72, .23], [.747, .52], [.68, .80], [.62, .858], [.328, 1.126], [.025, 1.209], [-.30, 1.212], [-.60, 1.183], [-.675, .94], [-.682, .66]],
  van: [[.50, .42], [1.80, .44], [1.822, .9], [1.72, 1.24], [1.56, 1.345], [1.115, 1.818], [.905, 1.918], [.50, 1.91]],
};
const TRAS = { hatch: [[-.76, .28], [-.17, .26], [-.20, 1.385], [-.58, 1.393], [-1.13, 1.362], [-1.035, .97]], sedan: [[-.87, .28], [-.22, .26], [-.26, 1.389], [-.5, 1.393], [-.87, 1.343], [-1.145, 1.0], [-1.11, .82]], suv: [[-.85, .455], [-.17, .44], [-.22, 1.661], [-.9, 1.664], [-1.30, 1.63], [-1.165, 1.17], [-1.1, 1.0]] };
export const contorno = (tipo, k) => k < 2 ? DEL[tipo] : TRAS[tipo];

// d: malla descodificada; devuelve { resto, puerta, bisagra: [x, z] }. lado: 1 izquierda, -1 derecha
export function corta(d, C, lado) {
  const nV = d.gl.length, P = [], N = [], G = [], A = [], U = []; // vertices nuevos, en los cortes
  const X = i => i < nV ? d.pos[i * 3] : P[(i - nV) * 3], Y = i => i < nV ? d.pos[i * 3 + 1] : P[(i - nV) * 3 + 1], Z = i => i < nV ? d.pos[i * 3 + 2] : P[(i - nV) * 3 + 2];
  const nor = (i, c) => i < nV ? d.nor[i * 4 + c] : N[(i - nV) * 4 + c], uv = (i, c) => i < nV ? d.uv[i * 2 + c] : U[(i - nV) * 2 + c], gl = i => i < nV ? d.gl[i] : G[i - nV], ao = i => i < nV ? d.ao[i] : A[i - nV];
  const nuevo = (a, b, t) => { P.push(X(a) + (X(b) - X(a)) * t, Y(a) + (Y(b) - Y(a)) * t, Z(a) + (Z(b) - Z(a)) * t); for (let c = 0; c < 4; c++) N.push(nor(a, c) + (nor(b, c) - nor(a, c)) * t); for (let c = 0; c < 2; c++) U.push(uv(a, c) + (uv(b, c) - uv(a, c)) * t); G.push(gl(a)); A.push(ao(a) + (ao(b) - ao(a)) * t); return nV + G.length - 1; };
  // semiplanos del contorno: positivo = dentro
  let area = 0; C.forEach(([z, y], i) => { const [z2, y2] = C[(i + 1) % C.length]; area += z * y2 - z2 * y; }); const sg = Math.sign(area);
  const E = C.map(([z, y], i) => { const [z2, y2] = C[(i + 1) % C.length], l = Math.hypot(z2 - z, y2 - y); return [-(y2 - y) / l * sg, (z2 - z) / l * sg, z, y]; });
  const zMin = Math.min(...C.map(c => c[0])), zMax = Math.max(...C.map(c => c[0])), yMin = Math.min(...C.map(c => c[1])), yMax = Math.max(...C.map(c => c[1])), op = d.g[0];
  const fuera = [[], []], dentro = [[], []]; // indices por material: opaco y cristal
  for (let t = 0; t < d.ix.length / 3; t++) {
    const a = d.ix[t * 3], b = d.ix[t * 3 + 1], c = d.ix[t * 3 + 2], m = t < op ? 0 : 1, x = (X(a) + X(b) + X(c)) / 3 * lado, g = d.gl[a], yc = (Y(a) + Y(b) + Y(c)) / 3;
    // de la chapa para dentro solo el forro (11): asientos, salpicadero y volante se quedan en el coche
    const suya = x > .5 && g !== 12 && (g === 11 || x > (yc > yMin + (yMax - yMin) * .62 ? .5 : .68)) && Math.max(Z(a), Z(b), Z(c)) > zMin && Math.min(Z(a), Z(b), Z(c)) < zMax && Math.max(Y(a), Y(b), Y(c)) > yMin && Math.min(Y(a), Y(b), Y(c)) < yMax;
    if (!suya) { fuera[m].push(a, b, c); continue; }
    let pol = [a, b, c];
    for (const [nz, ny, z0, y0] of E) {
      const D = pol.map(i => (Z(i) - z0) * nz + (Y(i) - y0) * ny); if (D.every(v => v > -1e-6)) continue; if (D.every(v => v < 1e-6)) { for (let i = 1; i + 1 < pol.length; i++) fuera[m].push(pol[0], pol[i], pol[i + 1]); pol = []; break; }
      const si = [], no = []; pol.forEach((i, k) => { const j = pol[(k + 1) % pol.length], di = D[k], dj = D[(k + 1) % pol.length]; (di >= 0 ? si : no).push(i); if (di >= 0 !== dj >= 0) { const v = nuevo(i, j, di / (di - dj)); si.push(v); no.push(v); } });
      for (let i = 1; i + 1 < no.length; i++) fuera[m].push(no[0], no[i], no[i + 1]); pol = si; if (pol.length < 3) break;
    }
    for (let i = 1; i + 1 < pol.length; i++) dentro[m].push(pol[0], pol[i], pol[i + 1]);
  }
  // el canto: una tira oscura alrededor entre la chapa y el tapizado, en la puerta y en el marco
  const borde = new Set(dentro[0]), chapa = (z, y) => { let mx = 0, md = 1e9; for (const i of borde) { const q = Math.abs(Z(i) - z) + Math.abs(Y(i) - y); if (q < .12 && X(i) * lado > mx) mx = X(i) * lado; if (q < md) { md = q; if (!mx) mx = X(i) * lado; } } return mx; };
  const canto = []; for (let i = 0; i < C.length; i++) { const [z1, y1] = C[i], [z2, y2] = C[(i + 1) % C.length], n = Math.max(1, Math.round(Math.hypot(z2 - z1, y2 - y1) / .16)); for (let k = 0; k < n; k++) canto.push([z1 + (z2 - z1) * k / n, y1 + (y2 - y1) * k / n]); }
  const X0 = canto.map(([z, y]) => chapa(z, y)), v0 = nV + G.length; canto.forEach(([z, y], i) => { const [az, ay] = canto[(i + 1) % canto.length], l = Math.hypot(az - z, ay - y) || 1, n = [0, (az - z) / l * -sg, (ay - y) / l * sg]; for (const x of [X0[i] - .004, X0[i] - .062]) { P.push(x * lado, y, z); N.push(0, n[1] * 127, n[2] * 127, 0); U.push(0, 0); G.push(4); A.push(150); } });
  const tira = []; canto.forEach((_, i) => { const a = v0 + i * 2, b = v0 + (i + 1) % canto.length * 2; tira.push(a, b, b + 1, a, b + 1, a + 1, a, b + 1, b, a, a + 1, b + 1); });
  const forro = new Map(), metido = (i, cl, dx) => { const c = i + ',' + cl; let v = forro.get(c); if (v === undefined) { P.push(X(i) - lado * dx, Y(i), Z(i)); for (let k = 0; k < 4; k++) N.push(-nor(i, k)); U.push(0, 0); G.push(cl); A.push(190); v = nV + G.length - 1; forro.set(c, v); } return v; };
  const capa = (L, clases, cl, dx) => { const o = []; for (let i = 0; i < L.length; i += 3) { const [a, b, c] = [L[i], L[i + 1], L[i + 2]]; if (!clases.includes(gl(a)) || Math.abs(nor(a, 0)) < 40) continue; o.push(metido(a, cl, dx), metido(c, cl, dx), metido(b, cl, dx)); } return o; };
  const ventana = capa(dentro[1], [2], 2, .004); dentro[0].push(...capa(dentro[0], [1, 15], 11, .05), ...capa(dentro[0], [7, 4], 4, .03)); dentro[1].push(...ventana);
  const arma = L => { const de = new Map(), lista = [], ix = []; for (const i of [...L[0], ...tira, ...L[1]]) { let k = de.get(i); if (k === undefined) { de.set(i, k = lista.length); lista.push(i); } ix.push(k); } const n = lista.length, o = { pos: new Float32Array(n * 3), nor: new Int8Array(n * 4), gl: new Uint8Array(n), ao: new Uint8Array(n), uv: new Uint8Array(n * 2), ix: n > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), g: [(L[0].length + tira.length) / 3, L[1].length / 3] };
    lista.forEach((i, k) => { o.pos[k * 3] = X(i); o.pos[k * 3 + 1] = Y(i); o.pos[k * 3 + 2] = Z(i); for (let c = 0; c < 4; c++) o.nor[k * 4 + c] = nor(i, c); o.gl[k] = gl(i); o.ao[k] = ao(i); o.uv[k * 2] = uv(i, 0); o.uv[k * 2 + 1] = uv(i, 1); }); return o; };
  const zb = zMax - .02, puerta = arma(dentro), bisagra = [lado * (chapa(zb, yMin + .3) - .05), zb];
  for (let i = 0; i < puerta.pos.length; i += 3) { puerta.pos[i] -= bisagra[0]; puerta.pos[i + 2] -= bisagra[1]; } // gira sobre su bisagra
  return { resto: arma(fuera), puerta, bisagra };
}
