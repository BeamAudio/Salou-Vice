// El mapa empieza cubierto de niebla. Se despeja por donde pasas y, al llegar a una zona, se desbloquea entera. Se guarda con la partida.
export const CAJA = { x0: -8200, z0: -9300, x1: 4800, z1: 3300, lado: 100 };
const W = Math.ceil((CAJA.x1 - CAJA.x0) / CAJA.lado), H = Math.ceil((CAJA.z1 - CAJA.z0) / CAJA.lado);
const aTexto = b => { let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s); }, deTexto = t => { const b = new Uint8Array(Math.ceil(W * H / 8)); try { const s = atob(t || ''); for (let i = 0; i < Math.min(s.length, b.length); i++) b[i] = s.charCodeAt(i); } catch { /* partida vieja o dañada: niebla entera */ } return b; };
// zonas: [nombre, x, z, radio]
// dePartida: la partida, o una funcion que la da (aun no existe al crear el mapa, y la nube la puede cambiar a mitad)
export function creaNiebla(dePartida, zonas, { alDescubrir = () => {} } = {}) {
  const lee = typeof dePartida === 'function' ? dePartida : () => dePartida; let S = null, bits = new Uint8Array(Math.ceil(W * H / 8)), abiertas = new Set(), cambio = 1, lienzo = null, pintado = 0, ux = 1e9, uz = 1e9;
  function alDia() { const E = lee(); if (!E) return false; if (S && E.mapa === S) return true; S = E.mapa ||= { b: '', z: [] }; bits = deTexto(S.b); abiertas = new Set(S.z); cambio++; for (const z of zonas) if (abiertas.has(z[0])) despeja(z[1], z[2], z[3]); return true; }
  const vista = (i, j) => i >= 0 && j >= 0 && i < W && j < H && !!(bits[(j * W + i) >> 3] >> ((j * W + i) & 7) & 1);
  function despeja(x, z, r) {
    let n = 0; const c = CAJA.lado, a0 = Math.floor((x - r - CAJA.x0) / c), a1 = Math.floor((x + r - CAJA.x0) / c), b0 = Math.floor((z - r - CAJA.z0) / c), b1 = Math.floor((z + r - CAJA.z0) / c);
    for (let j = Math.max(0, b0); j <= Math.min(H - 1, b1); j++) for (let i = Math.max(0, a0); i <= Math.min(W - 1, a1); i++) { if (vista(i, j) || Math.hypot(CAJA.x0 + (i + .5) * c - x, CAJA.z0 + (j + .5) * c - z) > r) continue; const k = j * W + i; bits[k >> 3] |= 1 << (k & 7); n++; }
    if (n) { cambio++; if (S) S.b = aTexto(bits); } return n;
  }
  // textura de la niebla: un pixel por casilla, con jirones, que se estira suavizada
  function textura() {
    if (pintado === cambio && lienzo) return lienzo; lienzo ||= document.createElement('canvas'); const k = 4; lienzo.width = W * k; lienzo.height = H * k; const g = lienzo.getContext('2d'), chico = document.createElement('canvas'); chico.width = W; chico.height = H; const q = chico.getContext('2d'), D = q.createImageData(W, H);
    const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = (h(i >> 2, j >> 2) * 2 + h(i >> 1, j >> 1)) / 3, t = 176 + n * 34, o = (j * W + i) * 4; D.data[o] = t - 8; D.data[o + 1] = t; D.data[o + 2] = t + 8; D.data[o + 3] = vista(i, j) ? 0 : 255; }
    q.putImageData(D, 0, 0); g.imageSmoothingEnabled = true; g.filter = 'blur(3px)'; g.clearRect(0, 0, W * k, H * k); g.drawImage(chico, 0, 0, W * k, H * k); g.filter = 'none'; pintado = cambio; return lienzo;
  }
  return {
    zonas, despeja, get abiertas() { alDia(); return abiertas.size; }, get total() { return zonas.length; }, abierta: n => (alDia(), abiertas.has(n)), descubierto: (x, z) => !alDia() || x < CAJA.x0 || z < CAJA.z0 || x >= CAJA.x1 || z >= CAJA.z1 || vista(Math.floor((x - CAJA.x0) / CAJA.lado), Math.floor((z - CAJA.z0) / CAJA.lado)),
    paso(x, z, alto = 0) {
      if (!alDia() || Math.hypot(x - ux, z - uz) < 25) return; ux = x; uz = z; despeja(x, z, 230 + Math.min(500, alto * 2.2));
      for (const q of zonas) if (!abiertas.has(q[0]) && Math.hypot(q[1] - x, q[2] - z) < q[3] * .55) { abiertas.add(q[0]); S.z = [...abiertas]; despeja(q[1], q[2], q[3]); alDescubrir(q[0], abiertas.size, zonas.length); }
    },
    // dibuja la niebla; at convierte metros en pixeles (null: el lienzo ya esta en metros)
    dibuja(g, a, b, ancho, alto) { if (!alDia()) return; g.imageSmoothingEnabled = true; g.drawImage(textura(), a, b, ancho, alto); },
  };
}
