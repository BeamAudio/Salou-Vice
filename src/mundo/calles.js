// Dibujo de calles, aceras, bordes y escaparates. Son metodos de World (this).
import { CARCOL, CARTYPES } from '../flota.js';
import { hash, key } from '../map.js';
import { casco } from '../casas.js';
import { muro, verja, seto, farola } from '../calle.js';
import { GB, flat, col, CURB, TAPA, REVOCO, PIED, LADRI, dentroP, AMAR } from './base.js';

export const CALLES = {
  line(gb, ax, az, bx, bz, w, dy) {
    const M = this.M, l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * w / 2, nz = (bx - ax) / l * w / 2;
    const ya = M.H(ax, az) + dy, yb = M.H(bx, bz) + dy;
    flat(gb, [[ax + nx, ya, az + nz], [ax - nx, ya, az - nz], [bx - nx, yb, bz - nz], [bx + nx, yb, bz + nz]], p => [[p[0] / 2, p[2] / 2]]);
  },
  // lo que sostiene una calzada levantada, solo en los bordes de fuera: talud de hierba en los accesos,
  // ¿hay otra calzada pegada a este borde, a su misma altura? (nx, nz): hacia fuera
  tocaOtra(e, x, z, nx, nz, y) {
    const M = this.M, alto = r => Math.max(M.puente?.eje(r.e, r.s) ?? -1e9, M.H(r.x, r.z)); let r = M.nearRoad(x + nx * .3, z + nz * .3, 10, o => o !== e && o.cls !== 10); if (r && r.d <= r.e.hw + .25 && Math.abs(alto(r) - y) < .9) return true;
    r = M.nearRoad(x, z, 8, o => o !== e && o.cls <= 9); return !!r && r.d < Math.max(1.3, r.e.hw * .7) && Math.abs(alto(r) - y) < 1.3; // nunca en medio de otra calzada
  },
  // y en el vano canto y pretil de hormigon, barandilla, estribos y pilares
  obraPuente(G, e, Q, tablero, pw = 0, sw = 0, urb = false) {
    const M = this.M, METAL = [.16, .18, .2], METAL_ = [.5, .53, .56];
    const conAcera = urb && sw > 0 && e.cls < 10;
    const bordeDe = lado => e.hw + (lado > 0 ? pw : 0) + (conAcera ? sw : 0) + .22;
    // cara con textura: cuatro esquinas, normal hacia fuera y coordenadas en metros
    const cara = (g, v, nx, ny, nz, uv, extra = []) => {
      const id = v.map((p, k) => g.v(p[0], p[1], p[2], nx, ny, nz, uv[k], ...extra));
      const [a, b, c] = v, cx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), cz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (cx * nx + cy * ny + cz * nz >= 0) { g.tri(id[0], id[1], id[2]); g.tri(id[0], id[2], id[3]); } else { g.tri(id[0], id[2], id[1]); g.tri(id[0], id[3], id[2]); }
    };
    const muro = (p, q, y0p, y0q, y1p, y1q, nx, nz, s0, s1) => cara(G.obra, [[p[0], y0p, p[1]], [q[0], y0q, q[1]], [q[0], y1q, q[1]], [p[0], y1p, p[1]]], nx, 0, nz, [[s0 / 4, y0p / 4], [s1 / 4, y0q / 4], [s1 / 4, y1q / 4], [s0 / 4, y1p / 4]]);
    // estribo (tapa) que cierra la caja de hormigon al entrar o salir del vano
    const estribo = (q, y, dx, dz) => {
      const bI = bordeDe(-1), bD = bordeDe(1), y0 = Math.min(y - 1.15, M.H(q.x, q.z) - .6);
      const pI = [q.x - q.mx * bI, q.z - q.mz * bI], pD = [q.x + q.mx * bD, q.z + q.mz * bD];
      muro(pI, pD, y0, y0, y + .05, y + .05, dx, dz, 0, bI + bD);
    };
    let recorrido = 0, prevVano = false;
    for (let i = 0; i + 1 < Q.length; i++) {
      const a = Q[i], b = Q[i + 1], ta = tablero(a), tb = tablero(b);
      if (ta == null && tb == null) { prevVano = false; continue; }
      const ya = Math.max(ta ?? -1e9, M.H(a.x, a.z)), yb = Math.max(tb ?? -1e9, M.H(b.x, b.z)), sobra = Math.max(ya - M.H(a.x, a.z), yb - M.H(b.x, b.z));
      if (sobra < .15) { prevVano = false; continue; }
      const esVano = sobra >= 3.5;
      if (esVano && !prevVano && (i > 0 || a.s < .1)) estribo(a, ya, -a.dx, -a.dz);
      else if (!esVano && prevVano) estribo(a, ya, a.dx, a.dz);
      prevVano = esVano;
      recorrido += b.s - a.s;
      for (const lado of [-1, 1]) {
        const bL = bordeDe(lado), nax = a.mx * lado, naz = a.mz * lado, nbx = b.mx * lado, nbz = b.mz * lado;
        const xa = a.x + nax * bL, za = a.z + naz * bL, xb = b.x + nbx * bL, zb = b.z + nbz * bL;
        const nmx = (nax + nbx) * .5, nmz = (naz + nbz) * .5, nml = Math.hypot(nmx, nmz) || 1;
        // solo se abre donde otra calzada a la misma altura toca esta (un ramal que entra, un cruce); si queda un hueco, pretil
        if (this.tocaOtra(e, xa, za, nax, naz, ya) || this.tocaOtra(e, xb, zb, nbx, nbz, yb) || this.tocaOtra(e, (xa + xb) / 2, (za + zb) / 2, nmx / nml, nmz / nml, (ya + yb) / 2)) continue;
        const nx = nmx / nml, nz = nmz / nml;
        if (!esVano) { // talud: baja en pendiente hasta el terreno
          const da = Math.max(0, ya - M.H(xa, za)) * 1.4 + .3, db = Math.max(0, yb - M.H(xb, zb)) * 1.4 + .3;
          const pa = [xa + nax * da, za + naz * da], pb = [xb + nbx * db, zb + nbz * db];
          cara(G.talud, [[pa[0], M.H(pa[0], pa[1]) - .2, pa[1]], [pb[0], M.H(pb[0], pb[1]) - .2, pb[1]], [xb, yb + .02, zb], [xa, ya + .02, za]], nx * .55, .83, nz * .55,
            [[pa[0] / 4, pa[1] / 4], [pb[0] / 4, pb[1] / 4], [xb / 4, zb / 4], [xa / 4, za / 4]]);
          if (sobra > 1) { // quitamiedos de acero: bionda y postes
            cara(G.col, [[xa, ya + .42, za], [xb, yb + .42, zb], [xb, yb + .74, zb], [xa, ya + .74, za]], -nx, 0, -nz, [METAL_, METAL_, METAL_, METAL_]);
            cara(G.col, [[xa + nax * .06, ya + .42, za + naz * .06], [xb + nbx * .06, yb + .42, zb + nbz * .06], [xb + nbx * .06, yb + .74, zb + nbz * .06], [xa + nax * .06, ya + .74, za + naz * .06]], nx, 0, nz, [METAL_, METAL_, METAL_, METAL_]);
            const u = [b.dx * .06, b.dz * .06];
            cara(G.col, [[xa - u[0], ya - .1, za - u[1]], [xa + u[0], ya - .1, za + u[1]], [xa + u[0], ya + .72, za + u[1]], [xa - u[0], ya + .72, za - u[1]]], -nx, 0, -nz, [METAL_, METAL_, METAL_, METAL_]);
            if (i + 2 === Q.length) cara(G.col, [[xb - u[0], yb - .1, zb - u[1]], [xb + u[0], yb - .1, zb + u[1]], [xb + u[0], yb + .72, zb + u[1]], [xb - u[0], yb + .72, zb - u[1]]], -nx, 0, -nz, [METAL_, METAL_, METAL_, METAL_]);
            G.cercas?.pon([xa, za], [xb, zb], Math.min(ya, yb), .8 + Math.abs(ya - yb), .2, true);
          }
          continue;
        }
        const p = [xa, za], q = [xb, zb], pi = [xa - nax * .3, za - naz * .3], qi = [xb - nbx * .3, zb - nbz * .3];
        muro(p, q, ya - 1.1, yb - 1.1, ya + .65, yb + .65, nx, nz, a.s, b.s); // canto y pretil, con normales por extremo (sin torsiones en curva)
        muro(pi, qi, ya, yb, ya + .65, yb + .65, -nx, -nz, a.s, b.s);
        cara(G.obra, [[p[0], ya + .65, p[1]], [q[0], yb + .65, q[1]], [qi[0], yb + .65, qi[1]], [pi[0], ya + .65, pi[1]]], 0, 1, 0, [[a.s / 4, 0], [b.s / 4, 0], [b.s / 4, .08], [a.s / 4, .08]]);
        G.cercas?.pon([(p[0] + pi[0]) / 2, (p[1] + pi[1]) / 2], [(q[0] + qi[0]) / 2, (q[1] + qi[1]) / 2], Math.min(ya, yb), 1.1 + Math.abs(ya - yb), .3, true); // para a pie y en coche
        // barandilla: pasamanos y un montante en cada paso
        const mx = [p[0] - nax * .15, p[1] - naz * .15], nx1 = [q[0] - nbx * .15, q[1] - nbz * .15];
        cara(G.col, [[mx[0], ya + 1.02, mx[1]], [nx1[0], yb + 1.02, nx1[1]], [nx1[0], yb + 1.1, nx1[1]], [mx[0], ya + 1.1, mx[1]]], nx, 0, nz, [METAL, METAL, METAL, METAL]);
        const t = [b.dx * .04, b.dz * .04];
        cara(G.col, [[mx[0] - t[0], ya + .65, mx[1] - t[1]], [mx[0] + t[0], ya + .65, mx[1] + t[1]], [mx[0] + t[0], ya + 1.05, mx[1] + t[1]], [mx[0] - t[0], ya + 1.05, mx[1] - t[1]]], nx, 0, nz, [METAL, METAL, METAL, METAL]);
        // cara de abajo del tablero cubriendo todo el ancho (incluidos aparcamientos y aceras)
        cara(G.obra, [[xa, ya - 1.1, za], [xb, yb - 1.1, zb], [b.x, yb - 1.1, b.z], [a.x, ya - 1.1, a.z]], 0, -1, 0, [[a.s / 4, 0], [b.s / 4, 0], [b.s / 4, bL / 4], [a.s / 4, bL / 4]]);
      }
      // pilares bajo los vanos altos, verificando centro y ambos extremos para no invadir calles, carriles bici ni vias
      const bajoCoche = e.cls >= 10 && (() => {
        const par = M.nearRoad((a.x + b.x) / 2, (a.z + b.z) / 2, 10, o => o.cls <= 9);
        if (!par) return false;
        const py = M.puente?.eje(par.e, par.s);
        return py != null && Math.abs(py - (ya + yb) / 2) < 1.8;
      })();
      if (esVano && recorrido > 18 && !bajoCoche) {
        const ux = b.mx * Math.min(2.4, e.hw * .6), uz = b.mz * Math.min(2.4, e.hw * .6);
        const obstruido = [0, -.8, .8].some(f => {
          const px = b.x + ux * f, pz = b.z + uz * f;
          return M.insideRoad(px, pz, e, 1.1) || M.enCarrilBici?.(px, pz, 1.4) || M.enVia?.(px, pz);
        });
        if (!obstruido) {
          recorrido = 0;
          const h = M.H(b.x, b.z) - 1.2, vx = b.dx * .55, vz = b.dz * .55;
          const fuste = (k, y0, y1) => {
            const P = [[b.x - ux * k - vx, b.z - uz * k - vz], [b.x + ux * k - vx, b.z + uz * k - vz], [b.x + ux * k + vx, b.z + uz * k + vz], [b.x - ux * k + vx, b.z - uz * k + vz]];
            for (let n = 0; n < 4; n++) { const p0 = P[n], p1 = P[(n + 1) % 4], mx = (p0[0] + p1[0]) / 2 - b.x, mz = (p0[1] + p1[1]) / 2 - b.z, l = Math.hypot(mx, mz) || 1; muro(p0, p1, y0, y0, y1, y1, mx / l, mz / l, 0, Math.hypot(p1[0] - p0[0], p1[1] - p0[1])); }
          };
          fuste(.75, h, yb - 1.6); fuste(1.35, yb - 1.6, yb - 1.1); // fuste y capitel
        }
      }
      if (esVano && i + 2 === Q.length && b.s > e.len - .1) estribo(b, yb, b.dx, b.dz);
    }
  },
  road(G, { e, s0, s1 }, near, put, parked, group, signed) {
    const M = this.M, c = e.cls, hw = e.hw;
    const n = Math.max(1, Math.ceil((s1 - s0) / (near ? 5.5 : 12))), S = [];
    for (let i = 0; i <= n; i++) S.push(s0 + (s1 - s0) * i / n);
    for (let k = 1; k < e.np - 1; k++) if (e.cum[k] > s0 + .3 && e.cum[k] < s1 - .3) S.push(e.cum[k]);
    S.sort((a, b) => a - b);
    // donde el terreno hace cresta entre dos puntos, se parte el tramo (2 pasadas cerca, 1 lejos): evita que la tierra asome sin disparar triangulos
    const pasadas = near ? 2 : 1, minSeg = near ? 2.0 : 5.0, umbCresta = near ? .036 : .10;
    for (let v = 0; v < pasadas; v++) for (let i = S.length - 2; i >= 0; i--) { const a = S[i], b = S[i + 1]; if (b - a < minSeg) continue; const p = M.at(e, a), m = M.at(e, (a + b) / 2), q = M.at(e, b); if ([0, hw, -hw, hw + 2, -hw - 2].some(o => { const h = u => M.H(u.x + u.mx * o, u.z + u.mz * o); return Math.abs(h(m) - (h(p) + h(q)) / 2) > umbCresta; })) S.splice(i + 1, 0, (a + b) / 2); }
    const Q = S.map(s => ({ ...M.at(e, s), s }));
    // sobre un puente la calzada usa la altura de su propia calle (src/world/puentes.js), no la del fondo del barranco
    // algunas marcas piden puntos sin distancia a lo largo: entonces se busca el tablero por posicion
    const tablero = q => (q.s === undefined ? M.puente?.(q.x, q.z, q.dx, q.dz) : M.puente?.eje(e, q.s)) ?? null;
    const alto = (q, x, z) => { const t = tablero(q); return t == null ? M.H(x, z) : Math.max(t, M.H(x, z)); };
    const K = (e.i & 3) * .004; // las losas de calles distintas que se pisan en una esquina, a alturas algo distintas
    const pt = (q, o, dy) => { const x = q.x + q.mx * o, z = q.z + q.mz * o; return [x, alto(q, x, z) + dy, z, q.s, o]; };
    const pw = c >= 10 ? 0 : this.parkW(e);
    const sw = c >= 10 ? 0 : this.sidewalkW(c), mid0 = M.at(e, (s0 + s1) / 2), urb0 = sw && M.urban(mid0.x, mid0.z);
    if (c !== 10) this.obraPuente(G, e, Q, tablero, pw, sw, urb0);
    // las calzadas anchas se parten tambien a lo ancho: asi el terreno no asoma por el centro
    const ribbon = (gb, o0, o1, dy, sc) => {
      const n = Math.max(1, Math.ceil((o1 - o0) / (near ? 4.5 : 9)));
      for (let i = 0; i < Q.length - 1; i++) for (let k = 0; k < n; k++) {
        const a = o0 + (o1 - o0) * k / n, b = o0 + (o1 - o0) * (k + 1) / n;
        flat(gb, [pt(Q[i], a, dy), pt(Q[i], b, dy), pt(Q[i + 1], b, dy), pt(Q[i + 1], a, dy)], gb === G.asph ? p => [[p[0] / sc, p[2] / sc]] : p => [[p[3] / sc, p[4] / sc]]); // el asfalto, en metros del mundo: donde se pisan dos calles coinciden punto por punto
      }
    };
    const disc = (gb, s, r, dy, sc) => { const q = M.at(e, s), br = M.puente?.eje(e, s) ?? -1e9, l = []; for (let a = 0; a < 8; a++) { const x = q.x + Math.cos(a * .7854) * r, z = q.z + Math.sin(a * .7854) * r; l.push([x, Math.max(br, M.H(x, z)) + dy, z]); } flat(gb, l, p => [[p[0] / sc, p[2] / sc]]); };
    // distancia real del borde de la calle a la fachada
    const fachada = (q, side, o0, max) => { for (let d = .2; d <= max; d += .4) if (M.inBuilding(q.x + q.mx * side * (o0 + d), q.z + q.mz * side * (o0 + d)) >= 0) return d; return -1; };
    if (e.eje && e.eje.peatonal) {
      const W2 = Q.map(q => [-1, 1].map(sd => { const f = near ? fachada(q, sd, hw - 1.6, 5) : 1.6; return hw - 1.6 + (f < 0 ? 1.6 : f + .3); }));
      for (let i = 0; i < Q.length - 1; i++) {
        const wMax = Math.max(W2[i][0] + W2[i][1], W2[i + 1][0] + W2[i + 1][1]), ns = Math.max(1, Math.ceil(wMax / (near ? 3.2 : 6)));
        for (let k = 0; k < ns; k++) {
          const t0 = k / ns, t1 = (k + 1) / ns;
          const o00 = -W2[i][0] + (W2[i][0] + W2[i][1]) * t0, o01 = -W2[i][0] + (W2[i][0] + W2[i][1]) * t1;
          const o10 = -W2[i + 1][0] + (W2[i + 1][0] + W2[i + 1][1]) * t0, o11 = -W2[i + 1][0] + (W2[i + 1][0] + W2[i + 1][1]) * t1;
          flat(G.rosa, [pt(Q[i], o00, .072 + K), pt(Q[i], o01, .072 + K), pt(Q[i + 1], o11, .072 + K), pt(Q[i + 1], o10, .072 + K)], p => [[p[4], p[3]]]);
        }
      }
      if (!near) return; this.escaparate(G, e, s0, s1, put, [hw - 1.2, hw - 1.2]);
      for (let t = Math.ceil(s0 / 15) * 15; t < s1; t += 15) { const sd = (t / 15 | 0) % 2 ? 1 : -1, q = M.at(e, t), x = q.x + q.mx * sd * 2.5, z = q.z + q.mz * sd * 2.5; if (M.inBuilding(x, z) >= 0 || M.insideRoad(x, z, e, 1) || G.evita.some(v => Math.hypot(v[0] - x, v[1] - z) < 1)) continue; put(e.eje.farola, x, alto({ ...q, s: t }, x, z) + .06, z, Math.atan2(q.mz * sd, -q.mx * sd)); G.sol.push([x, z, .3]); if (hash(t + e.i) < .5) for (const d of [1.7, 2.5]) put('sillon', x + q.dx * d, alto({ ...q, s: t }, x, z) + .06, z + q.dz * d, Math.atan2(-q.mx * sd, -q.mz * sd)); }
      return;
    }
    if (c >= 10) {
      const mid = M.at(e, (s0 + s1) / 2);
      let gb = G.pave, sc = 1.6, dy = .046 + K;
      if (c === 10 || c === 14) { gb = G.dirt; sc = 4; dy = .036 + K * .5; } else if (c === 11 && M.H(mid.x, mid.z) < 7) { gb = G.prom; sc = 6; dy = .054 + K; }
      if (c === 13) {
        const v = col('#a4503f');
        for (let i = 0; i < Q.length - 1; i++) flat(G.pint, [pt(Q[i], -hw, .072), pt(Q[i], hw, .072), pt(Q[i + 1], hw, .072), pt(Q[i + 1], -hw, .072)], () => [v]);
        // linea blanca discontinua central en carriles bici urbanos (sobre G.mark para cero z-fighting)
        for (let t = Math.floor(s0 / 4.5) * 4.5; t < s1; t += 4.5) {
          const a = Math.max(s0, t), b = Math.min(s1, t + 1.8); if (b - a < .25) continue;
          const p0 = M.at(e, a), p1 = M.at(e, b);
          flat(G.mark, [pt({ ...p0, s: a }, -.04, .081), pt({ ...p0, s: a }, .04, .081), pt({ ...p1, s: b }, .04, .081), pt({ ...p1, s: b }, -.04, .081)], p => [[p[0] / 2, p[2] / 2]]);
        }
        return;
      }
      // dentro de una plaza ya pavimentada no se pinta otra losa encima
      const plz = this.plz || (this.plz = [...new Set([...M.cA.values()].flat())].filter(A => A.k === 3 && A.s !== 3).map(A => { const R = A.r[0]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of R) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return { a, b, c, d, R, H: A.r.slice(1) }; }));
      const enPlaza = q => plz.some(P => q.x > P.a && q.x < P.c && q.z > P.b && q.z < P.d && dentroP(q.x, q.z, P.R) && !P.H.some(h => dentroP(q.x, q.z, h)));
      if (gb === G.dirt) ribbon(gb, -hw, hw, dy, sc); else { const en = Q.map(enPlaza); for (let i = 0; i < Q.length - 1; i++) if (!en[i] || !en[i + 1]) flat(gb, [pt(Q[i], -hw, dy), pt(Q[i], hw, dy), pt(Q[i + 1], hw, dy), pt(Q[i + 1], -hw, dy)], p => [[p[3] / sc, p[4] / sc]]); }
      if (c === 11 && /Carles Bu[iï]gas/.test(M.names[e.name])) {
        const losa = col('#b9aaa4'), canal = col('#45464c'), banda = (a, b, y, tono) => { for (let i = 0; i < Q.length - 1; i++) flat(G.pint, [pt(Q[i], a, y), pt(Q[i], b, y), pt(Q[i + 1], b, y), pt(Q[i + 1], a, y)], () => [tono]); };
        banda(-6, 6, .066, losa); banda(-1.75, -1.45, .071, canal); banda(3.05, 3.3, .071, canal);
        if (near) for (let s = Math.ceil(s0 / 11) * 11; s < s1; s += 11) {
          const q = M.at(e, s), qs = { ...q, s }, n = s / 11 | 0, sd = n % 2 ? 1 : -1, pon = o => [q.x + q.mx * sd * o, q.z + q.mz * sd * o], libre = ([x, z]) => M.inBuilding(x, z) < 0;
          if (n % 2 === 0) { const [x, z] = pon(4.4); if (libre([x, z])) { put('lampalta', x, alto(qs, x, z) + .06, z, Math.atan2(q.mz, -q.mx) + (sd < 0 ? Math.PI : 0), .72); G.sol.push([x, z, .15]); } }
          else { const [x, z] = pon(5.2); if (libre([x, z])) { put('bench', x, alto(qs, x, z) + .06, z, Math.atan2(-q.mx * sd, -q.mz * sd)); G.sol.push([x, z, .5]); } }
        }
        return;
      }
      // franjas transversales de piedra/bronce en paseos maritimos reales
      if (near && c === 11 && gb === G.prom && e.len > 28) {
        const piedra = col('#c8bda8'), bronce = col('#7e6b52');
        for (let s = Math.ceil(s0 / 16) * 16; s < s1 - .8; s += 16) {
          const p0 = M.at(e, s), p1 = M.at(e, s + .55);
          if (enPlaza(p0)) continue;
          flat(G.pint, [pt({ ...p0, s }, -hw + .25, dy + .012), pt({ ...p0, s }, hw - .25, dy + .012), pt({ ...p1, s: s + .55 }, hw - .25, dy + .012), pt({ ...p1, s: s + .55 }, -hw + .25, dy + .012)], () => [((s / 16) | 0) % 2 ? piedra : bronce]);
        }
      }
      if (near && c === 11 && e.len > 30) for (let s = Math.ceil(s0 / 21) * 21; s < s1; s += 21) { const q = M.at(e, s), qs = { ...q, s }, x = q.x + q.mx * (hw - .5), z = q.z + q.mz * (hw - .5); if (M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, e, 1)) { const hy = alto(qs, x, z) + .05; put(farola(M, x, z, 11), x, hy, z, s); if (hash(e.i + s) < .4) put('bench', x + q.dx * 3, hy, z + q.dz * 3, Math.atan2(-q.mx, -q.mz)); } }
      return;
    }
    ribbon(G.asph, -hw, hw + pw, .06, 6);
    if (s0 < .1) disc(G.asph, 0, hw, .058, 6);
    if (s1 > e.len - .1) disc(G.asph, e.len, hw, .058, 6);
    // aceras con bordillo
    const mid = mid0, urb = urb0;
    const viejo = casco(mid.x, mid.z);
    if (urb) for (const side of [-1, 1]) {
      const in_ = side > 0 ? hw + pw : hw;
      // la acera llega hasta la fachada real; si hay jardin privado, hasta su valla
      const an = Q.map(q => { if (!near) return sw; for (let d = .3; d <= (e.eje ? 9 : 6.6); d += .45) if (M.inBuilding(q.x + q.mx * side * (in_ + d), q.z + q.mz * side * (in_ + d)) >= 0) return -d; return sw; });
      const lindes = [];
      for (let i = 0; i < Q.length - 1; i++) {
        const a = Q[i], b = Q[i + 1], wa = Math.abs(an[i]), wb = Math.abs(an[i + 1]), mw = (wa + wb) / 2, mx = (a.x + b.x) / 2 + a.mx * side * (in_ + mw / 2), mz = (a.z + b.z) / 2 + a.mz * side * (in_ + mw / 2);
        if (M.insideRoad(mx, mz, e, Math.min(sw, mw) / 2 - .1) || M.insideRoad(a.x + a.mx * side * (in_ + .4), a.z + a.mz * side * (in_ + .4), e, .1)) continue;
        const A = pt(a, side * in_, .2 + K), B = pt(b, side * in_, .2 + K);
        const ros = e.eje && e.eje.acera && M.rosas.some(r => Math.hypot(r[0] - mx, r[1] - mz) < 11.5);
        const ns = near ? Math.max(1, Math.ceil(Math.max(wa, wb) / 3.2)) : 1;
        for (let k = 0; k < ns; k++) {
          const t0 = k / ns, t1 = (k + 1) / ns;
          const Lq = [pt(a, side * (in_ + wa * t0), .2 + K), pt(a, side * (in_ + wa * t1), .2 + K), pt(b, side * (in_ + wb * t1), .2 + K), pt(b, side * (in_ + wb * t0), .2 + K)];
          if (e.eje && e.eje.acera) flat(ros ? G.rosa : G.losa, Lq, p => [ros ? [0, p[3]] : [Math.abs(p[4]) - in_, p[3]]]);
          else flat(G.pave, Lq, p => [[p[3] / 1.6, p[4] / 1.6]]);
        }
        // bordillo de piezas de un metro y rigola de hormigon a su pie, con sus juntas
        flat(G.bord, [pt(a, side * in_, .204 + K), pt(a, side * (in_ + .18), .204 + K), pt(b, side * (in_ + .18), .204 + K), pt(b, side * in_, .204 + K)], p => [[p[3], (Math.abs(p[4]) - in_) / .18], [0]]);
        if (!pw || side < 0 || near) flat(G.bord, [pt(a, side * (in_ - .24), .069), pt(a, side * in_, .069), pt(b, side * in_, .069), pt(b, side * (in_ - .24), .069)], p => [[p[3], (in_ - Math.abs(p[4])) / .24], [1]]);
        const nx = -a.mx * side, nz = -a.mz * side;
        { const gb = G.bord, v4 = (P, dy, s, v) => gb.v(P[0], P[1] + dy, P[2], nx, 0, nz, [s, v], [2]); gb.quad(v4(A, -.16, a.s, 1), v4(B, -.16, b.s, 1), v4(B, 0, b.s, 0), v4(A, 0, a.s, 0)); }
        if (near && an[i] > 0 && an[i + 1] > 0 && !viejo && c >= 3 && tablero(Q[i]) == null) lindes[i] = this.finca(a, b, side, in_ + sw, e);
      }
      this.cierraFincas(G, Q, lindes, side, in_ + sw, put, e, s0 < .2, s1 > e.len - .2);
    }
    if (e.eje && e.eje.linea) for (const sd of [-1, 1]) for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], o = sd * (hw - .28); if (M.insideRoad(a.x + a.mx * o, a.z + a.mz * o, e, .6) || M.insideRoad(b.x + b.mx * o, b.z + b.mz * o, e, .6)) continue; flat(G.pint, [pt(a, o - .06, .082), pt(a, o + .06, .082), pt(b, o + .06, .082), pt(b, o - .06, .082)], () => [AMAR]); }
    // marcas viales
    const dash = (o, w, len, per) => {
      for (let t = Math.floor(s0 / per) * per; t < s1; t += per) {
        const a = Math.max(s0, t), b = Math.min(s1, t + len); if (b - a < .3) continue;
        for (let u = a; u < b - .01; u += 4) {
          const u1 = Math.min(b, u + 4), p = { ...M.at(e, u), s: u }, q = { ...M.at(e, u1), s: u1 };
          if (M.insideRoad(p.x + p.mx * o, p.z + p.mz * o, e, .3, p.dx, p.dz, true)) continue;
          flat(G.mark, [pt(p, o - w / 2, .08), pt(p, o + w / 2, .08), pt(q, o + w / 2, .08), pt(q, o - w / 2, .08)], v => [[v[0] / 2, v[2] / 2]]);
        }
      }
    };
    if (e.eje && !e.one) dash(0, .1, 2, 5.5); if (c <= 4) { if (!e.one) dash(0, .13, c <= 2 ? 6 : 3, c <= 2 ? 8 : 7); else if (hw > 3.6) dash(0, .12, 3, 8); }
    if (e.anillo !== undefined && hw > 3.2) dash(0, .11, 2.2, 4.8);
    if (c <= 3) { dash(hw - .3, .14, 40, 40); dash(-hw + .3, .14, 40, 40); }
    if (near && e.eje?.resalto && c >= 3 && c <= 6) for (const rq of this.pasosDe(e)) {
      if (rq.s < s0 + 2 || rq.s > s1 - 2 || rq.s < 4 || rq.s > e.len - 4) continue;
      for (const sd of [-1, 1]) {
        const rs = rq.s + sd * 2.1; if (rs < 1 || rs > e.len - 1) continue;
        const rp = { ...M.at(e, rs), s: rs }, yR = alto(rp, rp.x, rp.z) + .086;
        for (let ox = -hw + .55; ox < hw - .55; ox += .95) {
          const tx = rp.x + rp.mx * ox, tz = rp.z + rp.mz * ox;
          flat(G.mark, [
            [tx - rp.mx * .22 - rp.dx * .25, yR, tz - rp.mz * .22 - rp.dz * .25],
            [tx + rp.mx * .22 - rp.dx * .25, yR, tz + rp.mz * .22 - rp.dz * .25],
            [tx + rp.dx * .55 * -sd, yR, tz + rp.dz * .55 * -sd],
          ], v => [[v[0], v[2]]]);
        }
      }
    }
    if (pw) { dash(hw, .1, 40, 40); if (near) for (let t = Math.ceil(s0 / 5.2) * 5.2; t < s1; t += 5.2) { const p = { ...M.at(e, t), s: t }; if (M.insideRoad(p.x + p.mx * (hw + 1), p.z + p.mz * (hw + 1), e, 1.2)) continue; flat(G.mark, [pt(p, hw, .08), pt(p, hw + pw - .1, .08), [...pt(p, hw + pw - .1, .08).map((v, j) => j === 0 ? v + p.dx * .1 : j === 2 ? v + p.dz * .1 : v)], [...pt(p, hw, .08).map((v, j) => j === 0 ? v + p.dx * .1 : j === 2 ? v + p.dz * .1 : v)]], v => [[v[0] / 2, v[2] / 2]]); } }
    if (e.one && c >= 3 && near) for (let t = Math.ceil((s0 - 12) / 45) * 45 + 12; t < s1; t += 45) {
      if (t < s0) continue; const p = { ...M.at(e, t), s: t }, yA = alto(p, p.x, p.z) + .085;
      const q = (a, b) => [p.x + p.dx * a - p.dz * b, yA, p.z + p.dz * a + p.dx * b];
      flat(G.mark, [q(-1.6, -.09), q(-1.6, .09), q(.3, .09), q(.3, -.09)], v => [[v[0], v[2]]]); flat(G.mark, [q(.3, -.42), q(.3, .42), q(1.3, 0)], v => [[v[0], v[2]]]);
    }
    // parada de autobus: su caja amarilla pintada junto al bordillo
    if (near) for (const q of M.paradasBus?.get(e.i) || []) {
      const d = q.dir, o1 = d * (hw + q.banda - .12), o0 = d * (hw + q.banda - 2.75), a = q.s - 9, b = q.s + 9; if (q.s < s0 || q.s >= s1 || b - a > e.len) continue;
      const banda = (u0, u1, w0, w1) => { const p0 = M.at(e, u0), p1 = M.at(e, u1); flat(G.pint, [pt(p0, w0, .084), pt(p0, w1, .084), pt(p1, w1, .084), pt(p1, w0, .084)], () => [AMAR]); };
      for (let u = Math.max(.2, a); u < Math.min(e.len, b) - .1; u += 3) { const v = Math.min(u + 3, b, e.len); banda(u, v, o0, o0 + d * .12); banda(u, v, o1 - d * .12, o1); }
      for (const u of [Math.max(.2, a), Math.min(e.len - .2, b) - .12]) banda(u, u + .12, Math.min(o0, o1), Math.max(o0, o1));
    }
    if (!urb) return;
    // coches aparcados
    if (pw) for (let t = Math.ceil((s0 - 2.6) / 5.2) * 5.2 + 2.6; t < s1; t += 5.2) {
      if (t < s0 || hash(e.i * 13.7 + t) > .8) continue;
      const p = M.at(e, t), o = hw + pw / 2, x = p.x + p.mx * o, z = p.z + p.mz * o;
      if (t < 5 || t > e.len - 5 || M.insideRoad(x, z, e, 2) || M.inBuilding(x, z) >= 0) continue;
      if (M.paradasBus?.get(e.i)?.some(q => q.dir > 0 && Math.abs(q.s - t) < 15)) continue; // apartadero del autobus
      parked.push({ x, z, y: M.H(x, z) + .06, h: Math.atan2(p.dx, p.dz), type: CARTYPES[hash(t + e.i) * 4.04 | 0], color: CARCOL[hash(t * 3 + e.i) ** 1.35 * CARCOL.length | 0] });
    }
    if (!near) return;
    // farolas segun el barrio, papeleras, contenedores y senales
    const EJ = e.eje, tipo = EJ ? EJ.farola : farola(M, mid.x, mid.z, c), cada = EJ ? 19 : tipo === 'lampalta' ? 32 : tipo === 'fernan' ? 18 : 25;
    if (sw) for (let t = Math.ceil(s0 / cada) * cada; t < s1; t += cada) {
      const side = (t / cada | 0) % 2 ? 1 : -1, p = M.at(e, t), o = side * (hw + (side > 0 ? pw : 0) + .5), x = p.x + p.mx * o, z = p.z + p.mz * o, H = M.H(x, z) + .2, ry = Math.atan2(p.mz * side, -p.mx * side);
      if (M.insideRoad(x, z, e, .5) || M.inBuilding(x, z) >= 0) continue; const v = hash(t + e.i);
      G.sol.push([x, z, .12]); put(tipo, x, H, z, tipo === 'lampalta' ? Math.atan2(p.mz, -p.mx) : ry);
      if (EJ) { if (v < .5) { put(EJ.bin, x + p.dx * 1.1, H, z + p.dz * 1.1, 0); G.sol.push([x + p.dx * 1.1, z + p.dz * 1.1, .28]); } continue; }
      if (v < .16) put('bin', x + p.dx * 1.5, H, z + p.dz * 1.5, ry - Math.PI / 2); else if (v < .24 && c < 7) put('cont', x + p.dx * 3, H, z + p.dz * 3, ry + Math.PI / 2); else if (v < .3) put('noapar', x + p.dx * 4, H, z + p.dz * 4, Math.atan2(-p.dx * side, -p.dz * side)); else if (v < .38 && c < 6) put('bench', x + p.dx * 5 + p.mx * side * .5, H, z + p.dz * 5 + p.mz * side * .5, ry - Math.PI / 2);
      if (v > .5) { const m = M.at(e, Math.min(s1, t + 7)), y = M.H(m.x, m.z) + .068, d = []; for (let q = 0; q < 10; q++) d.push([m.x + m.mx * .9 + Math.cos(q * .628) * .33, y, m.z + m.mz * .9 + Math.sin(q * .628) * .33]); flat(G.pint, d, () => [TAPA]); }
      else if (v > .36 && c < 7 && this.R > 1) { const gx = x - p.mx * side * .32, gz = z - p.mz * side * .32, gy = M.H(gx, gz) + .069, P_ = (u, w, dy = 0) => [gx + p.dx * u + p.mx * side * w, gy + dy, gz + p.dz * u + p.mz * side * w]; flat(G.pint, [P_(-.34, -.2), P_(.34, -.2), P_(.34, .2), P_(-.34, .2)], () => [[.22, .24, .26]]); for (let r = -.24; r <= .25; r += .12) flat(G.pint, [P_(r - .03, -.16, .002), P_(r + .03, -.16, .002), P_(r + .03, .16, .002), P_(r - .03, .16, .002)], () => [[.06, .07, .08]]); }
    }
    // en las avenidas, a los dos lados de cada paso de peatones: su senal y una valla seguida que lleva a la gente hasta el
    if (near && sw && !EJ && c >= 2 && c <= 5) for (const q of this.pasosDe(e)) if (q.s >= s0 && q.s < s1) for (const side of [-1, 1]) {
      const o = side * (hw + (side > 0 ? pw : 0) + .34), sitio = s => { const m = M.at(e, s), x = m.x + m.mx * o, z = m.z + m.mz * o; return s > 6 && s < e.len - 6 && M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, e, .3) && !(M.sinVallaVia?.(x, z) || M.sinVia?.(x, z)) && !M.paradasBus?.get(e.i)?.some(b => b.dir === side && Math.abs(b.s - s) < 11) && !M.nearDoor?.(x, z) ? [x, z, Math.atan2(m.mx * side, m.mz * side), m] : null; };
      { const m = sitio(q.s - side * 2.6); if (m) { put('senpaso', m[0], M.H(m[0], m[1]) + .2, m[1], Math.atan2(-m[3].dx * side, -m[3].dz * side)); G.sol.push([m[0], m[1], .08]); } }
      if (hash(e.i * 7.7 + q.s) > .45) continue;
      for (const d of [-1, 1]) for (let k = 0; k < 4; k++) { const m = sitio(q.s + d * (3.2 + 1 + k * 1.92)); if (!m) break; put('valla', m[0], M.H(m[0], m[1]) + .2, m[1], m[2]); for (const u of [-.7, 0, .7]) G.sol.push([m[0] + m[3].dx * u, m[1] + m[3].dz * u, .18]); }
    }
    // mobiliario menudo a lo largo de la acera: motos, bicis, papeleras, vados, bolardos en las esquinas
    if (EJ) this.escaparate(G, e, s0, s1, put, [hw, hw]);
    if (sw && !EJ && c >= 3 && c <= 7) for (const side of [-1, 1]) for (let t = Math.ceil((s0 - 4) / 11) * 11 + 4; t < s1; t += 11) {
      if (t < s0 || t < 3 || t > e.len - 3) continue; const v = hash(t * 1.91 + e.i * 5.3 + side), p = M.at(e, t), pk = side > 0 ? pw : 0, P = o => [p.x + p.mx * side * o, p.z + p.mz * side * o], ry = Math.atan2(p.mz * side, -p.mx * side);
      const pon = (n, o, yy, a) => { const [x, z] = P(o); const l = n === 'moto' || n === 'bici'; if (M.inBuilding(x, z) >= 0 || M.insideRoad(x, z, e, .3) || G.evita.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + (l ? 1.6 : 0))) return; put(n, x, M.H(x, z) + yy, z, a); for (const d of l ? [-1.1, 0, 1.1] : [0]) G.sol.push([x + p.dx * d, z + p.dz * d, l ? .55 : n === 'bin' || n === 'charge' ? .25 : .08]); };
      if (Math.min(t, e.len - t) < 13) { if (v < .55) for (const d of [-1.7, 0, 1.7]) { const q = M.at(e, t + d), o = hw + pk + .38, x = q.x + q.mx * side * o, z = q.z + q.mz * side * o; if (M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, e, .3)) { put('bollard', x, M.H(x, z) + .2, z); G.sol.push([x, z, .08]); } } }
      else if (v < .22) pon('bin', hw + pk + .55, .2, ry - Math.PI / 2); else if (v < .29) pon('noapar', hw + pk + .45, .2, Math.atan2(-p.dx * side, -p.dz * side)); else if (v < .34 && c < 6) pon('charge', hw + pk + .6, .2, ry - Math.PI / 2); else if (v < .38 && c < 6) pon('buzon', hw + pk + .55, .2, ry - Math.PI / 2); else if (v < .425) pon('armario', hw + pk + .72, .2, ry + Math.PI / 2); else if (v < .465 && c < 6) pon('biciaparc', hw + pk + .65, .2, ry); else if (v < .51 && c < 6) pon('maceta', hw + pk + .62, .2, ry);
    }
    // placas con el nombre de la calle junto a los cruces
    const name = M.names[e.name];
    if (name && !signed.has(e.name) && e.len > 18 && (M.nodes.get(e.a) || []).length > 2 && s0 < .1) {
      const p = M.at(e, 9), o = hw + pw + .7, x = p.x + p.mx * o, z = p.z + p.mz * o;
      if (!M.insideRoad(x, z, e, .4) && M.inBuilding(x, z) < 0) { signed.add(e.name); const y = M.H(x, z) + .2; put('post', x, y, z, 0, .9, .82); group.add(this.signMesh(name, x, y + 2.55, z, Math.atan2(-p.dx, -p.dz) + .5)); }
    }
  },
  // vida de calle comercial: expositores, percheros, paradas y toldos delante de los escaparates; jardineras y bolas en los cruces rosas
  escaparate(G, e, s0, s1, put, base) {
    const M = this.M, pea = !!e.eje.peatonal, alto = pea ? .06 : .2, libre = (x, z, r) => M.inBuilding(x, z) < 0 && !M.insideRoad(x, z, e, .4) && !G.evita.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + r), pon = (n, x, z, a, r) => { if (!libre(x, z, r)) return false; put(n, x, M.H(x, z) + alto, z, a); G.evita.push([x, z, r + .15]); G.sol.push([x, z, r * .8]); return true; };
    for (const side of [-1, 1]) for (let t = Math.ceil(s0 / 4.3) * 4.3; t < s1; t += 4.3) {
      if (t < 1.5 || t > e.len - 1.5) continue; const p = M.at(e, t), v = hash(t * 2.31 + e.i * 7.7 + side), in_ = base[side > 0 ? 1 : 0]; let f = -1; for (let d = .4; d < 9; d += .3) if (M.inBuilding(p.x + p.mx * side * (in_ + d), p.z + p.mz * side * (in_ + d)) >= 0) { f = d; break; }
      const P = (o, l = 0) => [p.x + p.mx * side * o + p.dx * l, p.z + p.mz * side * o + p.dz * l], ry = Math.atan2(-p.mx * side, -p.mz * side), cruce = M.rosas.find(r => Math.hypot(r[0] - p.x, r[1] - p.z) < 13);
      if (cruce && !pea) { const d = Math.hypot(cruce[0] - p.x, cruce[1] - p.z); if (d > 4.4) { if (v < .55) { const q = P(in_ + 1.1); if (pon('macetero', ...q, ry, .7)) put('bush', q[0], M.H(...q) + alto + .75, q[1], v * 40, .72, 1.25); } else for (const l of [-1.3, .7]) { const q = P(in_ + .5, l); pon('bola', ...q, 0, .28); } } continue; }
      if (f < 2.2) continue; const muro_ = in_ + f;
      { const bi = M.inBuilding(p.x + p.mx * side * (muro_ + .3), p.z + p.mz * side * (muro_ + .3)); if (bi < 0 || !M.shops.has(bi)) continue; } // expositores y terrazas, solo donde hay un comercio de verdad
      if (v < .14) pon('expo', ...P(muro_ - .75, v * 6), v * 30, .35); else if (v < .24) pon('postales', ...P(muro_ - .7, v * 3), v * 30, .35); else if (v < .33) pon('perchero', ...P(muro_ - .8), ry, .5); else if (v < .39) pon('surf', ...P(muro_ - .75), ry + .2, .45); else if (v < .45) pon('fruta', ...P(muro_ - .75), ry, .55); else if (v < .50) pon('vitrina', ...P(muro_ - .75), ry, .5); else if (v < .54) pon('flotas', ...P(muro_ - .9), ry, .6); else if (v < .575) pon('pizarra', ...P(muro_ - .95), ry + .15, .35); else if (v < .60) pon('maceta', ...P(muro_ - .65), ry, .35); else if (v < .625) pon('barril', ...P(muro_ - .75), ry, .4); else if (v < .65) pon('cono', ...P(muro_ - .7), ry, .35); else if (v < .68) pon('reclamo', ...P(muro_ - 1.1), ry + 1.57, .35);
      else if (v < .73 && f > 3.6) { if (pon('marco', ...P(in_ + 1.15), Math.atan2(p.mz * side, -p.mx * side) + Math.PI, .9)) pon('perchero', ...P(in_ + 1.9), ry + 1.57, .3); } else if (v < .77 && f > 4) pon('parada', ...P(in_ + 1.4), Math.atan2(p.mx * side, p.mz * side), 1.2); else if (v < .83 && pea) { const q = P(in_ - .3); if (pon('mesa', ...q, v * 9, .8)) put('sombra', q[0], M.H(...q) + alto, q[1], 0); }
    }
  },
  // valla de parcela en las calles de casas y bloques con jardin
  gbSuelo() { return new GB([['capa', 1], ['color', 3]]); },
  // pasos de peatones de una calle (metros desde su principio)
  pasosDe(e) {
    if (!this.pasosE) { this.pasosE = new Map(); for (const p of this.M.points) if (p.t === 3) { const r = this.M.nearRoad(p.x, p.z, 6, e => e.cls < 9); if (r) { let l = this.pasosE.get(r.e.i); if (!l) this.pasosE.set(r.e.i, l = []); if (!l.some(q => Math.abs(q.s - r.s) < 8)) l.push({ s: r.s }); } } }
    return this.pasosE.get(e.i) || [];
  },
  // ¿hay una finca con jardin detras de este trozo de acera? Devuelve su edificio, -1 si no hay nada que cerrar y -2 si
  // aqui no puede ir una tapia (calzada, arena, plaza, tienda, monumento, via del tranvia)
  finca(a, b, side, off, e) {
    const M = this.M, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, P = d => [mx + a.mx * side * (off + d), mz + a.mz * side * (off + d)], m = P(.1);
    const viaBl = q => !!(M.sinVallaVia?.(q[0], q[1]) || M.sinVia?.(q[0], q[1]));
    if (M.C(...P(1.6)) === 1 || M.insideRoad(m[0], m[1], e, .7) || M.insideRoad(...P(1.4), e, .2) || viaBl(m) || viaBl(P(1.4))) return -2;
    const [px, pz] = P(2); for (const A of M.cA.get(key(Math.floor((px - M.X0) / 256), Math.floor((pz - M.Z0) / 256))) || []) if ((A.k === 3 || A.k === 11) && dentroP(px, pz, A.r[0])) return -2;
    let bi = -1; for (const d of [1.5, 3, 5, 7, 9, 12, 15]) { const q = P(d); if (viaBl(q) || (d < 9 && M.insideRoad(q[0], q[1], e, 0))) return -2; if ((bi = M.inBuilding(q[0], q[1])) >= 0) break; }
    if (bi < 0) return -1;
    if (M.hito.has(bi) || M.shops.has(bi) || M.clubs?.has(bi)) return -2;
    this.hl ||= [...M.cH.values()].flat(); for (const h of this.hl) if (Math.hypot(h.o[0] - mx, h.o[1] - mz) < 24) return -2;
    return bi;
  },
  // levanta las tapias por tramos seguidos: cada uno con un solo estilo, su puerta, y cerrado contra el edificio en los extremos
  cierraFincas(G, Q, L, side, off, put, e, ini, fin) {
    const M = this.M, n = Q.length - 1, en = (q, d) => [q.x + q.mx * side * (off + d), q.z + q.mz * side * (off + d)];
    for (let i = 1; i < n - 1; i++) if (L[i] === -1 && L[i - 1] >= 0 && L[i + 1] >= 0) L[i] = L[i - 1]; // un hueco suelto entre dos trozos de la misma finca
    // metros desde la acera hasta la pared, o 0 si por ahi no se puede cerrar
    const hasta = q => { for (let d = .4; d < 17; d += .4) { const p = en(q, d); if (M.sinVallaVia?.(p[0], p[1]) || M.sinVia?.(p[0], p[1])) return 0; if (M.inBuilding(p[0], p[1]) >= 0) return d; if (M.insideRoad(p[0], p[1], e, .3)) return 0; } return 0; };
    for (let i = 0; i < n; i++) {
      if (!(L[i] >= 0)) continue;
      let j = i; while (j + 1 < n && L[j + 1] >= 0) j++;
      // por donde el tramo sigue en la zona de al lado no se cierra; en los demas extremos se recorta hasta poder cerrar
      const sigueA = i === 0 && !ini, sigueB = j === n - 1 && !fin; let a = i, b = j + 1, da = 0, db = 0;
      if (!sigueA) while (a < b && !(da = hasta(Q[a]))) a++;
      if (!sigueB) while (b > a && !(db = hasta(Q[b]))) b--;
      i = j; let largo = 0; for (let k = a; k < b; k++) largo += Math.hypot(Q[k + 1].x - Q[k].x, Q[k + 1].z - Q[k].z);
      if (b <= a || largo < 4 && !sigueA && !sigueB) continue;
      const bi = L[a] >= 0 ? L[a] : L[j], h = hash(e.i * 1.7 + side), c1 = REVOCO[hash(e.i * 5.3 + side) * REVOCO.length | 0], alta = M.bld.a[bi] !== 2 && h >= .32;
      const tapia = (A, B, seto_) => {
        if (!alta) { muro(M, G, A, B, .6, c1); verja(M, G, A, B, .64, .95, h < .2 ? 0 : 1); }
        else if (h < .54) muro(M, G, A, B, 1.55 + h * .5, c1); else if (h < .66) { muro(M, G, A, B, .85, PIED, 33, .3); verja(M, G, A, B, .9, .9, 0); }
        else if (h < .74) muro(M, G, A, B, 1.35, LADRI, 34); else if (h < .9) muro(M, G, A, B, .45, c1); else { muro(M, G, A, B, .95, c1); verja(M, G, A, B, 1, .7, 0); }
        if (seto_ && (h < .26 || h >= .74 && h < .9)) seto(M, put, ...seto_, alta ? 1.75 : 1.45);
      };
      const puerta = a + ((b - a) * .5 | 0);
      for (let k = a; k < b; k++) {
        const A = en(Q[k], .1), B = en(Q[k + 1], .1);
        if (k === puerta && b - a > 2) { muro(M, G, A, [A[0] + (B[0] - A[0]) * .06, A[1] + (B[1] - A[1]) * .06], 1.9, c1, 12, .34); verja(M, G, A, B, .08, 1.65, h < .5 ? 0 : 1); } // la entrada
        else tapia(A, B, [en(Q[k], .5), en(Q[k + 1], .5)]);
      }
      if (!sigueA) tapia(en(Q[a], .1), en(Q[a], da)); if (!sigueB) tapia(en(Q[b], .1), en(Q[b], db));
    }
  },
};
