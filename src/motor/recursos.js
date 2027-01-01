// Carga de recursos sueltos: texturas (con sus mipmaps), modelos horneados y el cielo HDR.
import { MIPS } from './sombreadores.js';

const pide = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; };

export function creaTexturas(gpu) {
  const muestra = gpu.createSampler({ magFilter: 'linear', minFilter: 'linear' }), tuberias = new Map();
  const tuberia = format => {
    let p = tuberias.get(format);
    if (!p) { const m = gpu.createShaderModule({ code: MIPS }); tuberias.set(format, p = gpu.createRenderPipeline({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [{ format }] } })); }
    return p;
  };
  function mips(t) {
    const p = tuberia(t.format), enc = gpu.createCommandEncoder();
    for (let n = 1; n < t.mipLevelCount; n++) {
      const paso = enc.beginRenderPass({ colorAttachments: [{ view: t.createView({ baseMipLevel: n, mipLevelCount: 1 }), loadOp: 'clear', storeOp: 'store' }] });
      paso.setPipeline(p); paso.setBindGroup(0, gpu.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: t.createView({ baseMipLevel: n - 1, mipLevelCount: 1 }) }, { binding: 1, resource: muestra }] }));
      paso.draw(3); paso.end();
    }
    gpu.queue.submit([enc.finish()]);
  }
  const lisa = (r, g, b, a = 255, format = 'rgba8unorm') => {
    const t = gpu.createTexture({ size: [1, 1], format, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    gpu.queue.writeTexture({ texture: t }, new Uint8Array([r, g, b, a]), { bytesPerRow: 4 }, [1, 1]); return t;
  };
  async function carga(url, color) {
    const im = await createImageBitmap(await (await pide(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const t = gpu.createTexture({ size: [im.width, im.height], format: color ? 'rgba8unorm-srgb' : 'rgba8unorm', mipLevelCount: 1 + Math.floor(Math.log2(Math.max(im.width, im.height))), usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    gpu.queue.copyExternalImageToTexture({ source: im }, { texture: t, premultipliedAlpha: false }, [im.width, im.height]);
    mips(t); im.close(); return t;
  }
  return { carga, lisa, mips };
}

export async function cargaModelo(url) {
  const b = await (await pide(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  return { ...cab, vertices: new Float32Array(b, 4 + n, cab.nv * 8), indices: new Uint32Array(b, 4 + n + cab.nv * 32, cab.ni) };
}

// ---- cielo: Radiance HDR -> textura, direccion y color del sol, y armonicos esfericos para la luz ambiente
function leeHDR(buf) {
  const u = new Uint8Array(buf); let p = 0;
  const linea = () => { let s = ''; while (u[p] !== 10) s += String.fromCharCode(u[p++]); p++; return s; };
  while (linea() !== '');
  const [, h, , w] = linea().split(' '), W = +w, H = +h, out = new Float32Array(W * H * 3), fila = new Uint8Array(W * 4);
  for (let y = 0; y < H; y++) {
    p += 4;
    for (let c = 0; c < 4; c++) for (let x = 0; x < W;) {
      let n = u[p++];
      if (n > 128) { n -= 128; const v = u[p++]; while (n--) fila[x++ * 4 + c] = v; } else while (n--) fila[x++ * 4 + c] = u[p++];
    }
    for (let x = 0; x < W; x++) { const e = fila[x * 4 + 3], f = e ? 2 ** (e - 136) : 0; for (let c = 0; c < 3; c++) out[(y * W + x) * 3 + c] = fila[x * 4 + c] * f; }
  }
  return { W, H, d: out };
}
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
const medio = v => { f32[0] = v; const x = u32[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | e << 10 | x >>> 13 & 1023; };

export async function cargaCielo(gpu, url) {
  let { W, H, d } = leeHDR(await (await pide(url)).arrayBuffer());
  let mejor = -1, sx = 0, sy = 0;
  for (let y = 0; y < H / 2; y++) for (let x = 0; x < W; x++) { const l = d[(y * W + x) * 3] + d[(y * W + x) * 3 + 1] + d[(y * W + x) * 3 + 2]; if (l > mejor) { mejor = l; sx = x; sy = y; } }
  const ang = (x, y) => { const f = (x / W - .5) * 2 * Math.PI, t = y / H * Math.PI; return [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)]; };
  const sol = ang(sx + .5, sy + .5);
  // el disco del sol ya lo pone la luz directa: en el cielo se recorta para no contarlo dos veces
  for (let i = 0; i < d.length; i++) d[i] = Math.min(d[i], 9);
  const sh = Array.from({ length: 9 }, () => [0, 0, 0]);
  for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
    const [X, Y, Z] = ang(x + .5, y + .5), dw = Math.sin((y + .5) / H * Math.PI) * (Math.PI / H * 4) * (2 * Math.PI / W * 4), i = (y * W + x) * 3;
    const base = [1, Y, Z, X, X * Y, Y * Z, 3 * Z * Z - 1, X * Z, X * X - Y * Y];
    // bajo el horizonte, la luz rebotada del suelo en vez de la del HDR
    const c = Y < 0 ? [.32, .28, .23] : [d[i], d[i + 1], d[i + 2]];
    base.forEach((b, k) => { for (let j = 0; j < 3; j++) sh[k][j] += c[j] * b * dw; });
  }
  // constantes de irradiancia (Ramamoorthi) ya divididas por pi
  const K = [.282095 ** 2, .488603 ** 2 * 2 / 3, .488603 ** 2 * 2 / 3, .488603 ** 2 * 2 / 3, .858086 ** 2 / 4, .858086 ** 2 / 4, .247708 ** 2 / 4, .858086 ** 2 / 4, .429043 ** 2 / 4];
  sh.forEach((c, k) => { for (let j = 0; j < 3; j++) c[j] *= K[k]; });
  const niveles = 7, t = gpu.createTexture({ size: [W, H], format: 'rgba16float', mipLevelCount: niveles, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  for (let n = 0, w = W, h = H, a = d; n < niveles; n++) {
    const m = new Uint16Array(w * h * 4); for (let i = 0; i < w * h; i++) { for (let c = 0; c < 3; c++) m[i * 4 + c] = medio(a[i * 3 + c]); m[i * 4 + 3] = medio(1); }
    gpu.queue.writeTexture({ texture: t, mipLevel: n }, m, { bytesPerRow: w * 8 }, [w, h]);
    const w2 = w >> 1, h2 = h >> 1, b = new Float32Array(w2 * h2 * 3);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) for (let c = 0; c < 3; c++) b[(y * w2 + x) * 3 + c] = (a[(2 * y * w + 2 * x) * 3 + c] + a[(2 * y * w + 2 * x + 1) * 3 + c] + a[((2 * y + 1) * w + 2 * x) * 3 + c] + a[((2 * y + 1) * w + 2 * x + 1) * 3 + c]) / 4;
    a = b; w = w2; h = h2;
  }
  return { textura: t, sol, sh, niveles };
}
