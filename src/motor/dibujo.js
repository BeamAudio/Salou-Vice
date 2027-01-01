// El motor de dibujo: WebGPU directo. Por fotograma: recorte en la grafica (camara y dos cascadas de sombra),
// sombras, escena en HDR con MSAA y revelado a pantalla. La CPU solo escribe matrices.
import { SOMBRA, SUPERFICIE, CIELO, REVELADO, RECORTE, FOTO, IMPOSTOR_SOMBRA, IMPOSTOR_SUPERFICIE } from './sombreadores.js';
import { mult, perspectiva, ortografica, mirar, inversa, planos, cajaVisible } from './mates.js';
import { creaImpostores } from './impostores.js';

const HDR = 'rgba16float', FONDO = 'depth32float', LADO_SOMBRA = 2048, MUESTRAS = 4;
const CASCADAS = [16, 75]; // medio lado en metros

export function creaDibujo(gpu, lienzo, cielo, mips) {
  const ctx = lienzo.getContext('webgpu'), formato = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device: gpu, format: formato, alphaMode: 'opaque' });
  const buffer = (datos, uso) => { const b = gpu.createBuffer({ size: Math.ceil(datos.byteLength / 4) * 4, usage: uso | GPUBufferUsage.COPY_DST }); gpu.queue.writeBuffer(b, 0, datos); return b; };
  const vacio = (size, uso) => gpu.createBuffer({ size, usage: uso | GPUBufferUsage.COPY_DST });
  const V = GPUShaderStage.VERTEX, F = GPUShaderStage.FRAGMENT, C = GPUShaderStage.COMPUTE;
  const disposicion = entries => gpu.createBindGroupLayout({ entries: entries.map(([binding, visibility, tipo]) => ({ binding, visibility, ...tipo })) });
  const U = { buffer: { type: 'uniform' } }, RO = { buffer: { type: 'read-only-storage' } }, RW = { buffer: { type: 'storage' } };

  const dCuadro = disposicion([[0, V | F, U], [1, F, { texture: { sampleType: 'depth', viewDimension: '2d-array' } }], [2, F, { sampler: { type: 'comparison' } }], [3, F, { texture: {} }], [4, F, { sampler: {} }]]);
  const dLuz = disposicion([[0, V, U]]);
  const dMat = disposicion([[0, V | F, U], [1, F, { texture: {} }], [2, F, { texture: {} }], [3, F, { texture: {} }], [4, F, { sampler: {} }]]);
  const dInst = disposicion([[0, V, RO], [1, V, RO]]);
  const geometria = [{ arrayStride: 32, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x2' }] }];
  const modulo = code => gpu.createShaderModule({ code });
  const mSup = modulo(SUPERFICIE), mSom = modulo(SOMBRA), mCielo = modulo(CIELO), mRev = modulo(REVELADO), mRec = modulo(RECORTE);
  const pl = (...l) => gpu.createPipelineLayout({ bindGroupLayouts: l });
  const superficie = (cullMode, recorte) => gpu.createRenderPipeline({ layout: pl(dCuadro, dMat, dInst), vertex: { module: mSup, buffers: geometria }, fragment: { module: mSup, targets: [{ format: HDR }] }, primitive: { cullMode }, depthStencil: { format: FONDO, depthWriteEnabled: true, depthCompare: 'less' }, multisample: { count: MUESTRAS, alphaToCoverageEnabled: recorte } });
  const sombra = (cullMode, recorte) => gpu.createRenderPipeline({ layout: pl(dLuz, dMat, dInst), vertex: { module: mSom, buffers: geometria }, ...(recorte ? { fragment: { module: mSom, targets: [] } } : {}), primitive: { cullMode }, depthStencil: { format: FONDO, depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 2.5 } });
  const tSup = [superficie('back', false), superficie('none', true)], tSom = [sombra('none', false), sombra('none', true)];
  const tCielo = gpu.createRenderPipeline({ layout: pl(dCuadro), vertex: { module: mCielo }, fragment: { module: mCielo, targets: [{ format: HDR }] }, depthStencil: { format: FONDO, depthWriteEnabled: false, depthCompare: 'less-equal' }, multisample: { count: MUESTRAS } });
  const dRev = disposicion([[0, F, U], [1, F, { texture: {} }], [2, F, { texture: { sampleType: 'depth', multisampled: true } }]]);
  const tRev = gpu.createRenderPipeline({ layout: pl(dRev), vertex: { module: mRev }, fragment: { module: mRev, targets: [{ format: formato }] } });
  const dRec = disposicion([[0, C, U], [1, C, RO], [2, C, RW], [3, C, RW], [4, C, RW], [5, C, RW], [6, C, RW], [7, C, U]]);
  const tRec = gpu.createComputePipeline({ layout: pl(dRec), compute: { module: mRec, entryPoint: 'recorta' } });
  const tEsc = gpu.createComputePipeline({ layout: pl(dRec), compute: { module: mRec, entryPoint: 'escribe' } });

  const muestra = gpu.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', maxAnisotropy: 8 });
  const muestraCielo = gpu.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat', addressModeV: 'clamp-to-edge' });
  const uCuadro = vacio(4 * (64 + 16 + 36), GPUBufferUsage.UNIFORM);
  const mapa = gpu.createTexture({ size: [LADO_SOMBRA, LADO_SOMBRA, 2], format: FONDO, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
  const capas = [0, 1].map(i => mapa.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }));
  const gCuadro = gpu.createBindGroup({ layout: dCuadro, entries: [{ binding: 0, resource: { buffer: uCuadro } }, { binding: 1, resource: mapa.createView({ dimension: '2d-array' }) }, { binding: 2, resource: gpu.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' }) }, { binding: 3, resource: cielo.textura.createView() }, { binding: 4, resource: muestraCielo }] });
  const uLuz = [0, 1].map(() => vacio(64, GPUBufferUsage.UNIFORM)), gLuz = uLuz.map(b => gpu.createBindGroup({ layout: dLuz, entries: [{ binding: 0, resource: { buffer: b } }] }));

  const impostores = creaImpostores(gpu, { dCuadro, dLuz, dInst, geometria, cielo, formatoColor: HDR, fondo: FONDO, muestras: MUESTRAS });

  function material({ color, normal, arm, tinte = [1, 1, 1, 1], uv = 1, rugosidad = 1, metal = 0, recorte = 0, translucido = 0, cristal = 0, viento = 0, liso = 0 }) {
    const u = buffer(new Float32Array([...tinte, uv, rugosidad, metal, recorte, translucido, cristal, viento, liso]), GPUBufferUsage.UNIFORM);
    return { recorte: recorte > 0 ? 1 : 0, mips: color.createView(), grupo: gpu.createBindGroup({ layout: dMat, entries: [{ binding: 0, resource: { buffer: u } }, { binding: 1, resource: color.createView() }, { binding: 2, resource: normal.createView() }, { binding: 3, resource: arm.createView() }, { binding: 4, resource: muestra }] }) };
  }

  // geometria fija: una instancia identidad y recorte por caja en la CPU
  const identidad = buffer(new Float32Array([0, 0, 0, 1, 1, 0, .5, 0]), GPUBufferUsage.STORAGE), cero = buffer(new Uint32Array(1), GPUBufferUsage.STORAGE);
  const gFija = gpu.createBindGroup({ layout: dInst, entries: [{ binding: 0, resource: { buffer: identidad } }, { binding: 1, resource: { buffer: cero } }] });
  const fijas = [];
  function fija(v, i, mat, min, max, sombrea = true) { fijas.push({ vb: buffer(v, GPUBufferUsage.VERTEX), ib: buffer(i, GPUBufferUsage.INDEX), n: i.length, mat, min, max, sombrea }); }

  // modelos instanciados: tres vistas (camara, cascada 0, cascada 1), cada una con sus listas y argumentos
  const modelos = [];
  function modelo(m, mats, instancias, { distancias = [9, 28, 200], sombras = 2, impostor = false } = {}) {
    const n = instancias.length / 8, ib = buffer(instancias, GPUBufferUsage.STORAGE);
    const vb = buffer(m.vertices, GPUBufferUsage.VERTEX), idx = buffer(m.indices, GPUBufferUsage.INDEX);
    mats.disposicion = dMat; mats.mips = mips;
    const dibujos = m.lods.flatMap((partes, nivel) => impostor && nivel === 2 ? [] : partes.map(p => ({ ...p, nivel, mat: mats[p.m] })));
    // de lejos, un cuadrado con las fotos del modelo en vez de su malla
    if (impostor) dibujos.push({ nivel: 2, n: 6, primero: 0, base: 0, imp: impostores.fotografia(m, vb, idx, mats) });
    const args = new Uint32Array(dibujos.length * 5); dibujos.forEach((d, k) => args.set([d.n, 0, d.primero, d.base, 0], k * 5));
    const tabla = new Uint32Array(4 + 32); tabla[0] = dibujos.length; dibujos.forEach((d, k) => { tabla[4 + k] = d.nivel; });
    const uTabla = buffer(tabla, GPUBufferUsage.UNIFORM);
    const vistas = [0, 1, 2].slice(0, 1 + sombras).map(() => {
      const uVista = vacio(128, GPUBufferUsage.UNIFORM), listas = [0, 1, 2].map(() => vacio(n * 4, GPUBufferUsage.STORAGE)), cuenta = vacio(12, GPUBufferUsage.STORAGE), a = buffer(args, GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT);
      return { uVista, cuenta, args: a,
        recorte: gpu.createBindGroup({ layout: dRec, entries: [uVista, ib, ...listas, cuenta, a, uTabla].map((b, binding) => ({ binding, resource: { buffer: b } })) }),
        inst: listas.map(l => gpu.createBindGroup({ layout: dInst, entries: [{ binding: 0, resource: { buffer: ib } }, { binding: 1, resource: { buffer: l } }] })) };
    });
    modelos.push({ vb, idx, dibujos, vistas, n, distancias, radio: m.radio });
  }

  let lienzos = null;
  function tamano(w, h) {
    if (lienzos && lienzos.w === w && lienzos.h === h) return;
    lienzos?.todas.forEach(t => t.destroy());
    lienzo.width = w; lienzo.height = h;
    const t = (format, sampleCount, usage) => gpu.createTexture({ size: [w, h], format, sampleCount, usage });
    const ms = t(HDR, MUESTRAS, GPUTextureUsage.RENDER_ATTACHMENT), res = t(HDR, 1, GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING), z = t(FONDO, MUESTRAS, GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING);
    lienzos = { w, h, todas: [ms, res, z], ms: ms.createView(), res: res.createView(), z: z.createView(), rev: gpu.createBindGroup({ layout: dRev, entries: [{ binding: 0, resource: { buffer: uCuadro } }, { binding: 1, resource: res.createView() }, { binding: 2, resource: z.createView() }] }) };
  }

  const datos = new Float32Array(64 + 16 + 36);
  const matrizSombra = (centro, lado) => {
    // el centro se ajusta a la rejilla de texeles para que las sombras no tiemblen al andar
    const vista = mirar([cielo.sol[0] * 120, cielo.sol[1] * 120, cielo.sol[2] * 120], [0, 0, 0]);
    const paso = lado * 2 / LADO_SOMBRA;
    const enLuz = [0, 1].map(f => Math.round((vista[f] * centro[0] + vista[4 + f] * centro[1] + vista[8 + f] * centro[2]) / paso) * paso);
    const z = vista[2] * centro[0] + vista[6] * centro[1] + vista[10] * centro[2];
    vista[12] -= enLuz[0]; vista[13] -= enLuz[1]; vista[14] -= z;
    return mult(ortografica(lado, 1, 260), vista);
  };

  function pinta(camara, tiempo) {
    const { w, h } = lienzos, ojo = camara.ojo, dir = camara.direccion;
    const vp = mult(perspectiva(1.05, w / h, .1, 900), mirar(ojo, [ojo[0] + dir[0], ojo[1] + dir[1], ojo[2] + dir[2]]));
    const sombras = CASCADAS.map(l => matrizSombra([ojo[0] + dir[0] * l * .7, 0, ojo[2] + dir[2] * l * .7], l));
    datos.set(vp, 0); datos.set(inversa(vp), 16); datos.set(sombras[0], 32); datos.set(sombras[1], 48);
    datos.set([...ojo, 0, ...cielo.sol, 0, 5.2, 4.7, 3.9, 0, CASCADAS[0], .9, tiempo, cielo.niveles - 1], 64);
    cielo.sh.forEach((c, k) => datos.set([...c, 0], 80 + k * 4));
    gpu.queue.writeBuffer(uCuadro, 0, datos);
    sombras.forEach((m, i) => gpu.queue.writeBuffer(uLuz[i], 0, m));
    const vistas = [planos(vp), planos(sombras[0]), planos(sombras[1])];
    const enc = gpu.createCommandEncoder();
    for (const m of modelos) m.vistas.forEach((v, i) => {
      const d = i === 0 ? m.distancias : i === 1 ? [0, 14, 60] : [0, 0, 160];
      gpu.queue.writeBuffer(v.uVista, 0, new Float32Array([...vistas[i].flat(), ...ojo, 0, ...d, m.radio]));
      enc.clearBuffer(v.cuenta);
    });
    const comp = enc.beginComputePass();
    comp.setPipeline(tRec); for (const m of modelos) for (const v of m.vistas) { comp.setBindGroup(0, v.recorte); comp.dispatchWorkgroups(Math.ceil(m.n / 64)); }
    comp.setPipeline(tEsc); for (const m of modelos) for (const v of m.vistas) { comp.setBindGroup(0, v.recorte); comp.dispatchWorkgroups(1); }
    comp.end();

    const escena = (paso, tuberias, vista, P) => {
      let actual = null;
      const usa = m => { const t = tuberias[m.recorte]; if (t !== actual) paso.setPipeline(actual = t); paso.setBindGroup(1, m.grupo); };
      paso.setBindGroup(2, gFija);
      for (const f of fijas) {
        if (vista > 0 && !f.sombrea || !cajaVisible(P, f.min, f.max)) continue;
        usa(f.mat); paso.setVertexBuffer(0, f.vb); paso.setIndexBuffer(f.ib, 'uint32'); paso.drawIndexed(f.n);
      }
      for (const m of modelos) {
        const v = m.vistas[vista]; if (!v) continue;
        paso.setVertexBuffer(0, m.vb); paso.setIndexBuffer(m.idx, 'uint32');
        m.dibujos.forEach((d, k) => {
          paso.setBindGroup(2, v.inst[d.nivel]);
          if (d.imp) { paso.setPipeline(actual = vista > 0 ? impostores.sombra : impostores.superficie); paso.setBindGroup(1, d.imp); paso.drawIndirect(v.args, k * 20); }
          else { usa(d.mat); paso.drawIndexedIndirect(v.args, k * 20); }
        });
      }
    };
    for (const i of [0, 1]) {
      const p = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: capas[i], depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } });
      p.setBindGroup(0, gLuz[i]); escena(p, tSom, i + 1, vistas[i + 1]); p.end();
    }
    const p = enc.beginRenderPass({ colorAttachments: [{ view: lienzos.ms, resolveTarget: lienzos.res, loadOp: 'clear', storeOp: 'discard' }], depthStencilAttachment: { view: lienzos.z, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } });
    p.setBindGroup(0, gCuadro); escena(p, tSup, 0, vistas[0]);
    p.setPipeline(tCielo); p.draw(3); p.end();
    const r = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] });
    r.setPipeline(tRev); r.setBindGroup(0, lienzos.rev); r.draw(3); r.end();
    gpu.queue.submit([enc.finish()]);
  }
  return { material, fija, modelo, tamano, pinta };
}
