// Matrices 4x4 por columnas, con el rango de profundidad 0..1 de WebGPU.
export function mult(a, b, r = new Float32Array(16)) {
  for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) r[c * 4 + f] = a[f] * b[c * 4] + a[4 + f] * b[c * 4 + 1] + a[8 + f] * b[c * 4 + 2] + a[12 + f] * b[c * 4 + 3];
  return r;
}
export function perspectiva(fov, aspecto, cerca, lejos) {
  const t = 1 / Math.tan(fov / 2);
  return new Float32Array([t / aspecto, 0, 0, 0, 0, t, 0, 0, 0, 0, lejos / (cerca - lejos), -1, 0, 0, cerca * lejos / (cerca - lejos), 0]);
}
export function ortografica(lado, cerca, lejos) {
  return new Float32Array([1 / lado, 0, 0, 0, 0, 1 / lado, 0, 0, 0, 0, 1 / (cerca - lejos), 0, 0, 0, cerca / (cerca - lejos), 1]);
}
const norma = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function mirar(ojo, a, arriba = [0, 1, 0]) {
  const z = norma([ojo[0] - a[0], ojo[1] - a[1], ojo[2] - a[2]]), x = norma(cruz(arriba, z)), y = cruz(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -punto(x, ojo), -punto(y, ojo), -punto(z, ojo), 1]);
}
export function inversa(m) {
  const r = new Float32Array(16), [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  r.set([a11 * b11 - a12 * b10 + a13 * b09, a02 * b10 - a01 * b11 - a03 * b09, a31 * b05 - a32 * b04 + a33 * b03, a22 * b04 - a21 * b05 - a23 * b03,
    a12 * b08 - a10 * b11 - a13 * b07, a00 * b11 - a02 * b08 + a03 * b07, a32 * b02 - a30 * b05 - a33 * b01, a20 * b05 - a22 * b02 + a23 * b01,
    a10 * b10 - a11 * b08 + a13 * b06, a01 * b08 - a00 * b10 - a03 * b06, a30 * b04 - a31 * b02 + a33 * b00, a21 * b02 - a20 * b04 - a23 * b00,
    a11 * b07 - a10 * b09 - a12 * b06, a00 * b09 - a01 * b07 + a02 * b06, a31 * b01 - a30 * b03 - a32 * b00, a20 * b03 - a21 * b01 + a22 * b00].map(x => x * d));
  return r;
}
// los seis planos del volumen visible, normalizados y mirando hacia dentro
export function planos(m) {
  const f = i => [m[i], m[4 + i], m[8 + i], m[12 + i]], [x, y, z, w] = [f(0), f(1), f(2), f(3)];
  return [w.map((v, i) => v + x[i]), w.map((v, i) => v - x[i]), w.map((v, i) => v + y[i]), w.map((v, i) => v - y[i]), z, w.map((v, i) => v - z[i])]
    .map(p => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return p.map(v => v / l); });
}
export const cajaVisible = (P, min, max) => P.every(p => p[0] * (p[0] > 0 ? max[0] : min[0]) + p[1] * (p[1] > 0 ? max[1] : min[1]) + p[2] * (p[2] > 0 ? max[2] : min[2]) + p[3] >= 0);
