// Vectores y cuaterniones minimos
export const rota = (q, v) => {
  const tx = 2 * (q.y * v.z - q.z * v.y), ty = 2 * (q.z * v.x - q.x * v.z), tz = 2 * (q.x * v.y - q.y * v.x);
  return { x: v.x + q.w * tx + q.y * tz - q.z * ty, y: v.y + q.w * ty + q.z * tx - q.x * tz, z: v.z + q.w * tz + q.x * ty - q.y * tx };
};
export const conj = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
export const mulq = (a, b) => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
});
export const suma = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const resta = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const por = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const punto = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cruz = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const largo = a => Math.hypot(a.x, a.y, a.z);
export const qy = h => ({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) });
