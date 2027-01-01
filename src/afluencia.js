// Cuanta gente hay en cada sitio y a cada hora. La zona sale de los datos reales: comercios por manzana, calles peatonales y
// comerciales, y arena. Un barrio de chalets a las cinco de la tarde esta casi vacio; el carrer de Barcelona, lleno.
const LADO = 48;
const tramo = (L, h) => { for (let i = 1; i < L.length; i++) if (h <= L[i][0]) { const [a, x] = L[i - 1], [b, y] = L[i]; return x + (y - x) * (h - a) / (b - a); } return L[L.length - 1][1]; };
export const HORAS = { // tanto por uno segun la hora (0..24)
  comercio: [[0, .55], [2, .25], [5, .05], [8, .25], [11, .8], [13, .95], [15, .6], [17, .8], [20, 1.25], [22.5, 1.2], [24, .55]],
  playa: [[0, .03], [8, .05], [10, .5], [12, 1.1], [14, 1], [16, 1.25], [18.5, .9], [20.5, .25], [24, .03]],
  barrio: [[0, .12], [5, .04], [8, .6], [9.5, .45], [13.5, .6], [16, .35], [19, .7], [21.5, .5], [24, .12]],
};
export function creaAfluencia(M) {
  let R = null; const clave = (x, z) => Math.floor(x / LADO) * 100003 + Math.floor(z / LADO);
  function rejilla() {
    R = new Map(); const mas = (x, z, v) => { const k = clave(x, z); R.set(k, (R.get(k) || 0) + v); };
    for (const [i, L] of M.shops || []) if (M.bc) mas(M.bc[2 * i], M.bc[2 * i + 1], L.length);
    for (const e of M.E || []) { const v = e.eje?.gente ? 1.2 : e.eje?.tiendas || e.eje?.peatonal ? .8 : 0; if (v) for (let s = 0; s < e.len; s += 16) { const q = M.at(e, s); mas(q.x, q.z, v); } }
  }
  // comercios alrededor, suavizado a unos 75 m
  function comercio(x, z) { if (!R) rejilla(); let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += (R.get(clave(x + a * LADO, z + b * LADO)) || 0) * (a || b ? .5 : 1); return Math.min(1, s / 26); } // hace falta mucha tienda junta para que sea zona de gentio
  const costa = (x, z) => { for (let a = 0; a < 6; a++) if (M.playa(x + Math.sin(a * 1.047) * 45, z + Math.cos(a * 1.047) * 45)) return 1; return 0; };
  return { comercio, costa,
    // 0.05 (nadie) .. 1.6 (lleno)
    en(x, z, h = 13) { const c = comercio(x, z), p = costa(x, z); return Math.max(.05, Math.min(1.6, Math.max(c * 1.25 * tramo(HORAS.comercio, h) + (1 - c) * .17 * tramo(HORAS.barrio, h), p * tramo(HORAS.playa, h)))); } };
}
