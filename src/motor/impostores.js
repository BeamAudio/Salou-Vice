// Impostores octaedricos horneados al cargar, en la propia grafica: color y normal de cada especie vista desde
// 8x8 direcciones. La luz se calcula al pintar, asi que cambian con el sol igual que las mallas.
import { FOTO, IMPOSTOR_SOMBRA, IMPOSTOR_SUPERFICIE } from './sombreadores.js';
import { mult, ortografica, mirar } from './mates.js';

const N = 8, TESELA = 192, LADO = N * TESELA, NIVELES = 8;

export function creaImpostores(gpu, { dCuadro, dLuz, dInst, geometria, cielo, formatoColor, fondo, muestras }) {
  const F = GPUShaderStage.FRAGMENT, V = GPUShaderStage.VERTEX;
  const dImp = gpu.createBindGroupLayout({ entries: [{ binding: 0, visibility: V, buffer: {} }, { binding: 1, visibility: F, texture: {} }, { binding: 2, visibility: F, texture: {} }, { binding: 3, visibility: F, sampler: {} }] });
  const muestra = gpu.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 4 });
  const modulo = code => gpu.createShaderModule({ code });
  const mSup = modulo(IMPOSTOR_SUPERFICIE), mSom = modulo(IMPOSTOR_SOMBRA), mFoto = modulo(FOTO);
  const superficie = gpu.createRenderPipeline({ layout: gpu.createPipelineLayout({ bindGroupLayouts: [dCuadro, dImp, dInst] }), vertex: { module: mSup }, fragment: { module: mSup, targets: [{ format: formatoColor }] }, depthStencil: { format: fondo, depthWriteEnabled: true, depthCompare: 'less' }, multisample: { count: muestras, alphaToCoverageEnabled: true } });
  const sombra = gpu.createRenderPipeline({ layout: gpu.createPipelineLayout({ bindGroupLayouts: [dLuz, dImp, dInst] }), vertex: { module: mSom }, fragment: { module: mSom, targets: [] }, depthStencil: { format: fondo, depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.5 } });

  const dVista = gpu.createBindGroupLayout({ entries: [{ binding: 0, visibility: V, buffer: { hasDynamicOffset: true } }] });
  let tFoto = null;
  function tuberiaFoto(dMat) {
    return tFoto ||= gpu.createRenderPipeline({ layout: gpu.createPipelineLayout({ bindGroupLayouts: [dVista, dMat] }), vertex: { module: mFoto, buffers: geometria }, fragment: { module: mFoto, targets: [{ format: 'rgba8unorm-srgb' }, { format: 'rgba8unorm' }] }, primitive: { cullMode: 'none' }, depthStencil: { format: fondo, depthWriteEnabled: true, depthCompare: 'less' } });
  }

  function fotografia(m, vb, ib, mats) {
    // esfera que envuelve el modelo, centrada a media altura
    let r = 0; const cy = m.alto / 2;
    for (let k = 0; k < m.vertices.length; k += 8) r = Math.max(r, Math.hypot(m.vertices[k], m.vertices[k + 1] - cy, m.vertices[k + 2]));
    const textura = format => gpu.createTexture({ size: [LADO, LADO], format, mipLevelCount: NIVELES, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    const color = textura('rgba8unorm-srgb'), normal = textura('rgba8unorm'), z = gpu.createTexture({ size: [LADO, LADO], format: fondo, usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const vistas = gpu.createBuffer({ size: 256 * N * N, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const ex = i / (N - 1) * 2 - 1, ey = j / (N - 1) * 2 - 1, x = (ex + ey) / 2, zz = (ex - ey) / 2, y = Math.max(0, 1 - Math.abs(x) - Math.abs(zz)), l = Math.hypot(x, y, zz), d = [x / l, y / l, zz / l];
      const vista = mirar([d[0] * r * 3, cy + d[1] * r * 3, d[2] * r * 3], [0, cy, 0], d[1] > .999 ? [0, 0, -1] : [0, 1, 0]);
      gpu.queue.writeBuffer(vistas, 256 * (j * N + i), mult(ortografica(r, .1, r * 6), vista));
    }
    const enc = gpu.createCommandEncoder(), nivel0 = t => t.createView({ baseMipLevel: 0, mipLevelCount: 1 });
    const p = enc.beginRenderPass({ colorAttachments: [color, normal].map(t => ({ view: nivel0(t), clearValue: [0, 0, 0, 0], loadOp: 'clear', storeOp: 'store' })), depthStencilAttachment: { view: z.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' } });
    const grupo = gpu.createBindGroup({ layout: dVista, entries: [{ binding: 0, resource: { buffer: vistas, size: 64 } }] });
    p.setPipeline(tuberiaFoto(mats.disposicion)); p.setVertexBuffer(0, vb); p.setIndexBuffer(ib, 'uint32');
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      p.setViewport(i * TESELA, j * TESELA, TESELA, TESELA, 0, 1); p.setScissorRect(i * TESELA, j * TESELA, TESELA, TESELA);
      p.setBindGroup(0, grupo, [256 * (j * N + i)]);
      for (const q of m.lods[0]) { p.setBindGroup(1, mats[q.m].grupo); p.drawIndexed(q.n, 1, q.primero, q.base); }
    }
    p.end(); gpu.queue.submit([enc.finish()]);
    mats.mips(color); mats.mips(normal); z.destroy();
    const u = gpu.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    gpu.queue.writeBuffer(u, 0, new Float32Array([cy, r, 0, 0, ...cielo.sol, 0]));
    return gpu.createBindGroup({ layout: dImp, entries: [{ binding: 0, resource: { buffer: u } }, { binding: 1, resource: color.createView() }, { binding: 2, resource: normal.createView() }, { binding: 3, resource: muestra }] });
  }
  return { fotografia, superficie, sombra };
}
