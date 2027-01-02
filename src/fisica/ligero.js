// Muneco ligero: quince puntos con masa unidos por huesos que no se estiran (Verlet). Lo llevan todos los que no tienen el cuerpo
// rigido completo: los lejanos, quien va sentado, en moto o bailando. La guia dice adonde quiere ir cada articulacion; los musculos
// tiran con fuerza limitada, y la inercia, el peso y los tirones del vehiculo hacen el resto. Sin fuerza en los musculos, se desploma.
// Trabaja en un marco que viaja con la cadera de la guia: asi a 120 km/h no tiembla, y lo que se nota son los acelerones.
import { rota, mulq, conj, qy, suma, resta, por, largo, cruz } from './mat.js';

const N = ['cad', 'cue', 'cab', 'hoI', 'hoD', 'coI', 'coD', 'maI', 'maD', 'caI', 'caD', 'roI', 'roD', 'toI', 'toD'], I = Object.fromEntries(N.map((n, i) => [n, i]));
const MASA = [10.5, 16, 5.8, 3.8, 3.8, 2.0, 2.0, 1.3, 1.3, 6.5, 6.5, 4.8, 4.8, 2.8, 2.8];
// musculo de cada punto: [rapidez rad/s, amortiguamiento, aceleracion maxima]
const M = [[22, 1, 90], [17, .8, 75], [15, .7, 80], [17, .75, 90], [17, .75, 90], [14, .55, 110], [14, .55, 110], [13, .5, 130], [13, .5, 130], [22, 1, 90], [22, 1, 90], [24, .9, 220], [24, .9, 220], [30, .95, 320], [30, .95, 320]];
const HUESOS = [['cad', 'cue'], ['cue', 'cab'], ['cue', 'hoI'], ['cue', 'hoD'], ['hoI', 'hoD'], ['hoI', 'coI'], ['hoD', 'coD'], ['coI', 'maI'], ['coD', 'maD'], ['cad', 'caI'], ['cad', 'caD'], ['caI', 'caD'], ['caI', 'roI'], ['caD', 'roD'], ['roI', 'toI'], ['roD', 'toD'], ['cad', 'hoI'], ['cad', 'hoD'], ['cue', 'caI'], ['cue', 'caD'], ['hoI', 'caI'], ['hoD', 'caD'], ['hoI', 'caD'], ['hoD', 'caI']].map(([a, b]) => [I[a], I[b]]);
const RADIO = [.12, .1, .1, .07, .07, .05, .05, .05, .05, .1, .1, .07, .07, .06, .06];
const unit = v => { const l = largo(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const baja = d => { const w = 1 - d.y, l = Math.hypot(d.z, d.x, w); return l < 1e-6 ? { x: 1, y: 0, z: 0, w: 0 } : { x: -d.z / l, y: 0, z: d.x / l, w: w / l }; };
// orientacion con x = lado, y = arriba (ortogonal a lado)
const marco = (lado, arriba) => { const x = unit(lado), z = unit(cruz(x, arriba)), y = cruz(z, x), t = x.x + y.y + z.z; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = { w: s / 4, x: (y.z - z.y) / s, y: (z.x - x.z) / s, z: (x.y - y.x) / s }; } else if (x.x > y.y && x.x > z.z) { const s = Math.sqrt(1 + x.x - y.y - z.z) * 2; q = { w: (y.z - z.y) / s, x: s / 4, y: (y.x + x.y) / s, z: (z.x + x.z) / s }; } else if (y.y > z.z) { const s = Math.sqrt(1 + y.y - x.x - z.z) * 2; q = { w: (z.x - x.z) / s, x: (y.x + x.y) / s, y: s / 4, z: (z.y + y.z) / s }; } else { const s = Math.sqrt(1 + z.z - x.x - y.y) * 2; q = { w: (x.y - y.x) / s, x: (z.x + x.z) / s, y: (z.y + y.z) / s, z: s / 4 }; } return q; };
const d3 = (q, x, y, z) => rota(q, { x, y, z }), P = c => c.p || c.translation(), Q = c => c.q || c.rotation();

export function creaLigero() {
  const X = new Float64Array(45), V = new Float64Array(45), T = new Float64Array(45), TV = new Float64Array(45), TA = new Float64Array(45), L = new Float64Array(HUESOS.length); let raiz = null, vr = { x: 0, y: 0, z: 0 }, tono = 1, suelto = false, muerto = false, tCaido = 0, sueloY = 0, nace = false, medido = false;
  const cuerpos = {}; for (const n of ['pelvis', 'pecho', 'cabeza', 'brazoI', 'brazoD', 'anteI', 'anteD', 'musloI', 'musloD', 'piernaI', 'piernaD', 'pieI', 'pieD']) cuerpos[n] = { p: { x: 0, y: 0, z: 0 }, q: { x: 0, y: 0, z: 0, w: 1 }, translation() { return this.p; }, rotation() { return this.q; } };
  const pieRel = { I: { x: 0, y: 0, z: 0, w: 1 }, D: { x: 0, y: 0, z: 0, w: 1 } }; let yawC = 0, cabRel = { x: 0, y: 0, z: 0, w: 1 };
  const pon = (i, v, r) => { T[3 * i] = v.x - r.x; T[3 * i + 1] = v.y - r.y; T[3 * i + 2] = v.z - r.z; };
  // las articulaciones que quiere la guia, respecto a su cadera
  function metas(G) {
    const pe = G.pelvis, pc = G.pecho, r = P(pe), qp = Q(pe), qc = Q(pc), c = P(pc); pon(0, r, r); pon(1, suma(c, d3(qc, 0, .16, 0)), r); pon(2, P(G.cabeza), r);
    for (const [s, k] of [['I', 1], ['D', -1]]) { const d = s === 'I' ? 0 : 1, b = G['brazo' + s], a = G['ante' + s], m = G['muslo' + s], g = G['pierna' + s]; pon(3 + d, suma(P(b), d3(Q(b), 0, .155, 0)), r); pon(5 + d, suma(P(b), d3(Q(b), 0, -.155, 0)), r); pon(7 + d, suma(P(a), d3(Q(a), 0, -.15, 0)), r); pon(9 + d, suma(P(m), d3(Q(m), 0, .21, 0)), r); pon(11 + d, suma(P(m), d3(Q(m), 0, -.21, 0)), r); pon(13 + d, suma(P(g), d3(Q(g), 0, -.2, 0)), r); if (G['pie' + s]) { const e = mulq(conj(Q(g)), Q(G['pie' + s])); pieRel[s] = e; } }
    cabRel = mulq(conj(qc), Q(G.cabeza)); const f = rota(qp, { x: 0, y: 0, z: 1 }); yawC = Math.atan2(f.x, f.z); return r;
  }
  // acota las longitudes medidas al rango anatomico real para no congelar extremidades estiradas o sentadas
  const RANGO_H = [[.42, .56], [.16, .26], [.20, .30], [.20, .30], [.38, .54], [.27, .35], [.27, .35], [.25, .34], [.25, .34], [.08, .16], [.08, .16], [.16, .28], [.37, .46], [.37, .46], [.36, .45], [.36, .45]];
  const mide = () => { for (let k = 0; k < HUESOS.length; k++) { const [a, b] = HUESOS[k], raw = Math.hypot(T[3 * a] - T[3 * b], T[3 * a + 1] - T[3 * b + 1], T[3 * a + 2] - T[3 * b + 2]); const r = RANGO_H[k]; L[k] = r ? Math.max(r[0], Math.min(r[1], raw)) : raw; } medido = true; };
  // evita que codos y rodillas se doblen en sentido contrario respecto al frente del cuerpo
  const corrigeBisagra = (ia, ib, ic, fx, fy, fz, dir) => {
    const ux = X[3 * ib] - X[3 * ia], uy = X[3 * ib + 1] - X[3 * ia + 1], uz = X[3 * ib + 2] - X[3 * ia + 2];
    const vx = X[3 * ic] - X[3 * ib], vy = X[3 * ic + 1] - X[3 * ib + 1], vz = X[3 * ic + 2] - X[3 * ib + 2];
    const lu = Math.hypot(ux, uy, uz) || 1, lv = Math.hypot(vx, vy, vz) || 1;
    // componente del segmento distal proyectada sobre el plano del frente del segmento proximal
    const d1 = (ux * fx + uy * fy + uz * fz) / lu;
    const d2 = (vx * fx + vy * fy + vz * fz) / lv;
    const bad = (d2 - d1) * dir;
    if (bad < -.16) {
      const k = Math.min(.22, -(bad + .16) * .45) * lv * dir;
      X[3 * ic] += fx * k; X[3 * ic + 1] += fy * k; X[3 * ic + 2] += fz * k;
    }
  };
  function integra(h, acel, suelo) {
    const k = tono * tono;
    for (let i = 0; i < 15; i++) {
      const [w0, z, am] = M[i], w = w0 * Math.sqrt(k), den = 1 + 2 * z * w * h + w * w * h * h; let ax = 0, ay = 0, az = 0;
      if (k > .004 && (!suelto || tCaido < .32)) { ax = (w * w * (T[3 * i] - X[3 * i] - V[3 * i] * h) + 2 * z * w * (TV[3 * i] - V[3 * i])) / den; ay = (w * w * (T[3 * i + 1] - X[3 * i + 1] - V[3 * i + 1] * h) + 2 * z * w * (TV[3 * i + 1] - V[3 * i + 1])) / den; az = (w * w * (T[3 * i + 2] - X[3 * i + 2] - V[3 * i + 2] * h) + 2 * z * w * (TV[3 * i + 2] - V[3 * i + 2])) / den; const l = Math.hypot(ax, ay, az), t = am * Math.max(.05, k); if (l > t) { ax *= t / l; ay *= t / l; az *= t / l; } }
      const pesa = suelto ? 9.81 * (1 - Math.min(1, k * 1.4)) : 0, tira = suelto ? 0 : i < 3 ? (i ? .75 : .12) : i < 9 ? .9 : .1; // el tronco y los brazos acusan el tiron; la cadera va en el asiento o sobre los pies
      V[3 * i] += (ax - acel.x * tira) * h; V[3 * i + 1] += (ay - acel.y * tira - pesa) * h; V[3 * i + 2] += (az - acel.z * tira) * h;
    }
    const O = integra.o ||= new Float64Array(45); O.set(X); for (let j = 0; j < 45; j++) X[j] += V[j] * h;
    for (let v = 0; v < (suelto ? 7 : 3); v++) {
      for (let q = 0; q < HUESOS.length; q++) { const [a, b] = HUESOS[q], dx = X[3 * b] - X[3 * a], dy = X[3 * b + 1] - X[3 * a + 1], dz = X[3 * b + 2] - X[3 * a + 2], d = Math.hypot(dx, dy, dz) || 1e-6, wa = 1 / MASA[a], wb = 1 / MASA[b], f = (d - L[q]) / d / (wa + wb) * (q > 15 ? .55 : 1); X[3 * a] += dx * f * wa; X[3 * a + 1] += dy * f * wa; X[3 * a + 2] += dz * f * wa; X[3 * b] -= dx * f * wb; X[3 * b + 1] -= dy * f * wb; X[3 * b + 2] -= dz * f * wb; }
      if (suelto) {
        // limites anatomicos en rodillas (doblan atras) y codos (doblan delante) + separacion brazo/torso y piernas
        const sx = X[9] - X[12], sy = X[10] - X[13], sz = X[11] - X[14];
        const ux = X[3] - X[0], uy = X[4] - X[1], uz = X[5] - X[2];
        let fx = sy * uz - sz * uy, fy = sz * ux - sx * uz, fz = sx * uy - sy * ux;
        const fl = Math.hypot(fx, fy, fz);
        if (fl > 1e-4) {
          fx /= fl; fy /= fl; fz /= fl;
          corrigeBisagra(9, 11, 13, fx, fy, fz, -1); // rodilla izquierda
          corrigeBisagra(10, 12, 14, fx, fy, fz, -1); // rodilla derecha
          corrigeBisagra(3, 5, 7, fx, fy, fz, 1);     // codo izquierdo
          corrigeBisagra(4, 6, 8, fx, fy, fz, 1);     // codo derecho
        }
        for (const [a, b, minD] of [[11, 12, .16], [13, 14, .14], [5, 1, .19], [6, 1, .19], [7, 0, .16], [8, 0, .16]]) {
          const dx = X[3 * b] - X[3 * a], dy = X[3 * b + 1] - X[3 * a + 1], dz = X[3 * b + 2] - X[3 * a + 2], d = Math.hypot(dx, dy, dz);
          if (d < minD && d > 1e-4) { const f = (minD - d) * .42 / d; X[3 * a] -= dx * f; X[3 * a + 1] -= dy * f; X[3 * a + 2] -= dz * f; X[3 * b] += dx * f; X[3 * b + 1] += dy * f; X[3 * b + 2] += dz * f; }
        }
        for (let i = 0; i < 15; i++) { const y = sueloEn(i, suelo) + RADIO[i]; if (X[3 * i + 1] < y) { const pen = y - X[3 * i + 1]; X[3 * i + 1] = y; const frS = pen > .015 ? .66 : .48; X[3 * i] += (O[3 * i] - X[3 * i]) * frS; X[3 * i + 2] += (O[3 * i + 2] - X[3 * i + 2]) * frS; } }
      }
    }
    const fr = suelto ? Math.exp(-h * (tCaido < .6 ? .45 : tCaido > 1.4 ? 2.8 : 1.15)) : Math.exp(-h * .5); for (let j = 0; j < 45; j++) V[j] = (X[j] - O[j]) / h * fr;
  }
  const sueloEn = (i, suelo) => (suelo ? suelo(raiz.x + X[3 * i], raiz.z + X[3 * i + 2]) : sueloY) - raiz.y;
  const de = i => ({ x: raiz.x + X[3 * i], y: raiz.y + X[3 * i + 1], z: raiz.z + X[3 * i + 2] });
  function viste() {
    const H = N.map((_, i) => de(i)), yaw = qy(yawC), sale = (n, p, q) => { const c = cuerpos[n]; c.p = p; c.q = q; }, up = resta(H[1], H[0]);
    const tr = marco(resta(H[3], H[4]), up); sale('pelvis', H[0], marco(resta(H[9], H[10]), up)); sale('pecho', suma(H[1], d3(tr, 0, -.16, 0)), tr);
    const cabUp = resta(H[2], H[1]); sale('cabeza', H[2], suelto && largo(cabUp) > .08 ? marco(resta(H[3], H[4]), cabUp) : mulq(tr, cabRel));
    for (const [s, d] of [['I', 0], ['D', 1]]) { const hu = (n, a, b) => { const u = unit(resta(H[b], H[a])), q = mulq(baja(u), yaw); sale(n + s, por(suma(H[a], H[b]), .5), q); return q; }; hu('brazo', 3 + d, 5 + d); hu('ante', 5 + d, 7 + d); hu('muslo', 9 + d, 11 + d); const g = hu('pierna', 11 + d, 13 + d), qf = mulq(g, pieRel[s]); sale('pie' + s, suma(H[13 + d], rota(qf, { x: 0, y: .2, z: 0 })), qf); }
    return cuerpos;
  }
  return {
    ligero: true, cuerpos, get suelto() { return suelto; }, get recuperado() { return !suelto && tono > .95; }, posicion: () => cuerpos.pelvis.p, translation() { return cuerpos.pelvis.p; },
    // G: cuerpos de la guia. dt: lo que ha pasado desde la ultima vez (los lejanos se calculan menos veces). suelo(x, z)
    paso(dt, G, suelo = null) {
      if (G && !suelto) {
        const r = metas(G); if (!medido) mide();
        if (!raiz || Math.hypot(r.x - raiz.x, r.y - raiz.y, r.z - raiz.z) > 2.5 + dt * 45) { raiz = { ...r }; X.set(T); V.fill(0); TV.fill(0); TA.set(T); vr = { x: 0, y: 0, z: 0 }; nace = true; return viste(); }
        if (dt <= 1e-5) return viste(); const h = Math.max(dt, 1e-3), v = { x: (r.x - raiz.x) / h, y: (r.y - raiz.y) / h, z: (r.z - raiz.z) / h }, lim = a => Math.max(-22, Math.min(22, a)), aten = h > .04 ? .35 : 1, ac = nace ? { x: 0, y: 0, z: 0 } : { x: lim((v.x - vr.x) / Math.max(h, .03)) * aten, y: lim((v.y - vr.y) / Math.max(h, .03)) * .5 * aten, z: lim((v.z - vr.z) / Math.max(h, .03)) * aten }; nace = false;
        // la velocidad de la raiz se suaviza: un fotograma largo no es un frenazo
        const sm = Math.min(1, h * 14); vr = { x: vr.x + (v.x - vr.x) * sm, y: vr.y + (v.y - vr.y) * sm, z: vr.z + (v.z - vr.z) * sm }; for (let j = 0; j < 45; j++) { TV[j] = Math.max(-9, Math.min(9, (T[j] - TA[j]) / h)); TA[j] = T[j]; } raiz = { ...r }; tono = Math.min(1, tono + dt * 1.1);
        const n = Math.min(4, Math.max(1, Math.ceil(dt / .02))); for (let i = 0; i < n; i++) integra(Math.min(.025, dt / n), ac, suelo); return viste();
      }
      if (!raiz) { if (!G) return cuerpos; raiz = { ...metas(G) }; if (!medido) mide(); X.set(T); V.fill(0); }
      tCaido += dt; tono = muerto ? .02 : Math.max(.04, tono - dt * 2.5); if (G) { const r = metas(G); for (let j = 0; j < 45; j++) T[j] += [r.x - raiz.x, r.y - raiz.y, r.z - raiz.z][j % 3]; } TV.fill(0); const n = Math.min(4, Math.max(1, Math.ceil(dt / .017))); for (let i = 0; i < n; i++) integra(Math.min(.02, dt / n), { x: 0, y: 0, z: 0 }, suelo); return viste();
    },
    // se desploma con la velocidad que llevara (m/s); mata: no vuelve a tener fuerza
    cae(vx = 0, vy = 0, vz = 0, y = null) { if (suelto) return; suelto = true; tCaido = 0; tono = .32; if (y !== null) sueloY = y; for (let i = 0; i < 15; i++) { const a = X[3 * i + 1] > .2 ? .7 : 1.15; V[3 * i] += vx * a; V[3 * i + 1] += vy; V[3 * i + 2] += vz * a; } },
    levanta() { if (!suelto) return; suelto = false; tono = .45; const c = raiz && { x: raiz.x, y: raiz.y, z: raiz.z }; raiz = c; }, mata() { muerto = true; },
    empuja(x, y, z, i = 1) { V[3 * i] += x; V[3 * i + 1] += y; V[3 * i + 2] += z; tono = Math.min(tono, .5); },
  };
}
// un cuerpo ligero por guia, calculado como mucho una vez por fotograma; cada: uno de cada cuantos fotogramas (lejos, menos)
export function encarnado(guia, dt, { cada = 1, turno = 0, suelo = null } = {}) {
  const o = guia._lig ||= { m: creaLigero(), t: 0, n: turno % 8, ult: null }; o.t += dt; if (o.ult && ++o.n % cada) { const a = o.ult, b = guia.posicion?.() || P(guia.cuerpos.pelvis), d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; if (d.x || d.y || d.z) { for (const n in o.m.cuerpos) { const c = o.m.cuerpos[n]; c.p = suma(c.p, d); } o.ult = { x: b.x, y: b.y, z: b.z }; } return o.m; }
  o.m.paso(Math.min(.12, o.t), guia.cuerpos, suelo); o.t = 0; const b = P(guia.cuerpos.pelvis); o.ult = { x: b.x, y: b.y, z: b.z }; return o.m;
}
