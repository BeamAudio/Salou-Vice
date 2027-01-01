// Puente entre el juego y el motor nuevo: el juego sigue llevando el mundo, la IA y las reglas, y monta su escena como
// siempre; aqui se recorre esa escena en cada fotograma y se dibuja con WebGPU.
import * as THREE from 'three';
import { VARIANTES, SOMBRA_CIELO, REVELADO, MIPS } from './puente_wgsl.js';
import { CLIMA } from '../tiempo.js';
import { creaEspecies } from './puente_especies.js';

const HDR = 'rgba16float', FONDO = 'depth32float', MUESTRAS = 4, LADO = 2048, FLOTANTES = 19, CASCADA = [18, 100];
const B = GPUBufferUsage, T = GPUTextureUsage;

export function creaPuente(lienzoJuego) {
  const puente = { listo: false, fallo: null, dibujos: 0 };
  arranca(puente, lienzoJuego).catch(e => { puente.fallo = e.message; console.warn('motor nuevo:', e); });
  return puente;
}

async function arranca(puente, lienzoJuego) {
  const adaptador = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adaptador) throw new Error('sin WebGPU');
  const gpu = await adaptador.requestDevice({ requiredLimits: { maxBufferSize: adaptador.limits.maxBufferSize, maxStorageBufferBindingSize: adaptador.limits.maxStorageBufferBindingSize } });
  const lienzo = document.createElement('canvas');
  lienzo.id = 'gpu'; lienzo.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  const ctx = lienzo.getContext('webgpu'), formato = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device: gpu, format: formato, alphaMode: 'opaque' });

  const V = GPUShaderStage.VERTEX, F = GPUShaderStage.FRAGMENT;
  const disp = l => gpu.createBindGroupLayout({ entries: l.map(([binding, visibility, tipo]) => ({ binding, visibility, ...tipo })) });
  const U = { buffer: {} }, TEX = { texture: {} }, ARR = { texture: { viewDimension: '2d-array' } }, CARGA = { texture: { sampleType: 'unfilterable-float' } }, S = { sampler: {} };
  const dCuadro = disp([[0, V | F, U], [1, F, { texture: { sampleType: 'depth', viewDimension: '2d-array' } }], [2, F, { sampler: { type: 'comparison' } }], [3, F, TEX], [4, F, S]]);
  const dLuz = disp([[0, V | F, U]]);
  const dMat = {
    std: disp([[0, V | F, U], [1, F, S], [2, F, TEX], [3, F, TEX]]),
    fachada: disp([[0, V | F, U], [1, F, S], [2, F, ARR], [3, F, ARR], [4, F, TEX], [5, F, U]]),
    suelo: disp([[0, V | F, U], [1, F, S], [2, F, ARR], [3, F, ARR], [4, F, TEX]]),
    terreno: disp([[0, V | F, U], [1, F, S], [2, F, ARR], [3, F, ARR], [4, F, TEX], [5, F, CARGA], [6, F, TEX]]),
    piso: disp([[0, V | F, U], [1, F, S], [2, F, TEX], [3, F, TEX]]),
    gente: disp([[0, V | F, U], [1, F, S], [2, F, TEX], [3, V, CARGA], [4, V | F, U]]),
    coche: disp([[0, V | F, U], [1, F, S], [2, F, U]]),
    mar: disp([[0, V | F, U], [1, F, S]]),
  };
  const dInst = disp([[0, V, { buffer: { type: 'read-only-storage' } }]]);
  const modulos = {};
  for (const k in VARIANTES) modulos[k] = gpu.createShaderModule({ label: k, code: VARIANTES[k] });

  const vertices = [{ arrayStride: FLOTANTES * 4, attributes: [[0, 0, 3], [1, 3, 3], [2, 6, 2], [3, 8, 3], [4, 11, 4], [5, 15, 4]].map(([shaderLocation, o, n]) => ({ shaderLocation, offset: o * 4, format: 'float32x' + n })) }];
  const tuberias = new Map();
  function tuberia(o, sombra) {
    const clave = `${o.v}|${o.cara}|${o.mezcla}|${o.escribe}|${o.sesgo}|${o.recorte}|${sombra}`;
    let p = tuberias.get(clave); if (p) return p;
    const module = modulos[o.v];
    const blend = o.mezcla === 2 ? { color: { srcFactor: 'src-alpha', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } }
      : o.mezcla === 1 ? { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } } : undefined;
    p = gpu.createRenderPipeline({
      label: clave,
      layout: gpu.createPipelineLayout({ bindGroupLayouts: [sombra ? dLuz : dCuadro, dMat[o.v], dInst] }),
      vertex: { module: sombra ? sombraMod[o.v] : module, entryPoint: 'vs', buffers: vertices },
      fragment: sombra ? (o.recorte ? { module: sombraMod[o.v], entryPoint: 'fsSombra', targets: [] } : undefined) : { module, entryPoint: 'fs', targets: [{ format: HDR, blend }] },
      primitive: { topology: 'triangle-list', cullMode: sombra ? 'none' : o.cara },
      depthStencil: { format: FONDO, depthWriteEnabled: sombra || o.escribe, depthCompare: 'less-equal', depthBias: sombra ? 2 : -o.sesgo * 2, depthBiasSlopeScale: sombra ? 2.5 : -o.sesgo },
      multisample: sombra ? {} : { count: MUESTRAS, alphaToCoverageEnabled: o.recorte && !o.mezcla },
    });
    tuberias.set(clave, p); return p;
  }
  // en las sombras la camara es el sol: la misma geometria con la matriz de la cascada en lugar de la del ojo
  const sombraMod = {};
  for (const k of ['std', 'fachada', 'suelo', 'terreno', 'gente', 'coche', 'piso']) sombraMod[k] = gpu.createShaderModule({ label: 'sombra-' + k, code: VARIANTES[k].replace('s.p = c.vp * w;', 's.p = c.s0 * w;') });

  const uCuadro = gpu.createBuffer({ size: 4 * (64 + 14 * 4 + 64), usage: B.UNIFORM | B.COPY_DST });
  const uLuz = [0, 1].map(() => gpu.createBuffer({ size: uCuadro.size, usage: B.UNIFORM | B.COPY_DST }));
  const mapaSombra = gpu.createTexture({ size: [LADO, LADO, 2], format: FONDO, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING });
  const capas = [0, 1].map(i => mapaSombra.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }));
  const compara = gpu.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' });
  const lineal = gpu.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const gLuz = uLuz.map(b => gpu.createBindGroup({ layout: dLuz, entries: [{ binding: 0, resource: { buffer: b } }] }));

  // ------------------------------------------------------------ texturas
  const tuberiasMip = new Map();
  function mipmaps(t, capasT) {
    let p = tuberiasMip.get(t.format);
    if (!p) { const m = gpu.createShaderModule({ code: MIPS }); tuberiasMip.set(t.format, p = gpu.createRenderPipeline({ layout: 'auto', vertex: { module: m }, fragment: { module: m, targets: [{ format: t.format }] } })); }
    const enc = gpu.createCommandEncoder();
    for (let l = 0; l < capasT; l++) for (let n = 1; n < t.mipLevelCount; n++) {
      const vista = nivel => t.createView({ dimension: '2d', baseMipLevel: nivel, mipLevelCount: 1, baseArrayLayer: l, arrayLayerCount: 1 });
      const paso = enc.beginRenderPass({ colorAttachments: [{ view: vista(n), loadOp: 'clear', storeOp: 'store' }] });
      paso.setPipeline(p); paso.setBindGroup(0, gpu.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: vista(n - 1) }, { binding: 1, resource: lineal }] })); paso.draw(3); paso.end();
    }
    gpu.queue.submit([enc.finish()]);
  }
  const blanca = (capasT = 1) => {
    const t = gpu.createTexture({ size: [1, 1, capasT], format: 'rgba8unorm', usage: T.TEXTURE_BINDING | T.COPY_DST });
    for (let l = 0; l < capasT; l++) gpu.queue.writeTexture({ texture: t, origin: [0, 0, l] }, new Uint8Array([255, 255, 255, 255]), { bytesPerRow: 4 }, [1, 1]);
    return t;
  };
  const vacias = { plana: blanca().createView(), arreglo: blanca().createView({ dimension: '2d-array' }) };
  const texturas = new Map();
  let renderizador = null;
  function textura(t, arreglo = false) {
    if (!t) return arreglo ? vacias.arreglo : vacias.plana;
    let e = texturas.get(t);
    if (e && e.version === t.version) return e.vista;
    const im = t.image, esArreglo = !!t.isDataArrayTexture, esDatos = !!(t.isDataTexture || esArreglo);
    const rt = t.userData.rt; // textura pintada por el renderizador antiguo (arboles lejanos): se lee una vez
    let w = rt ? rt.width : im?.width, h = rt ? rt.height : im?.height;
    if (!w || !h || (!esDatos && !rt && im.complete === false)) return e ? e.vista : arreglo ? vacias.arreglo : vacias.plana;
    const capasT = esArreglo ? im.depth : 1;
    const flotante = t.type === THREE.FloatType, unCanal = t.format === THREE.RedFormat, srgb = t.colorSpace === THREE.SRGBColorSpace;
    const format = flotante ? 'rgba32float' : unCanal ? 'r8unorm' : srgb ? 'rgba8unorm-srgb' : 'rgba8unorm';
    const conMips = !flotante && !unCanal && (esArreglo || !esDatos) && Math.max(w, h) > 4;
    const firma = `${w}x${h}x${capasT}|${format}`;
    if (!e || e.firma !== firma) {
      e?.t.destroy();
      const nueva = gpu.createTexture({ size: [w, h, capasT], format, mipLevelCount: conMips ? 1 + Math.floor(Math.log2(Math.max(w, h))) : 1, usage: T.TEXTURE_BINDING | T.COPY_DST | T.RENDER_ATTACHMENT * (!flotante) });
      e = { t: nueva, firma, vista: nueva.createView({ dimension: esArreglo ? '2d-array' : '2d' }), gen: (e?.gen || 0) + 1 };
      if (!texturas.has(t)) t.addEventListener('dispose', () => { texturas.get(t)?.t.destroy(); texturas.delete(t); });
      texturas.set(t, e);
    }
    e.version = t.version;
    if (rt) {
      const px = new Uint8Array(w * h * 4); renderizador.readRenderTargetPixels(rt, 0, 0, w, h, px);
      gpu.queue.writeTexture({ texture: e.t }, px, { bytesPerRow: w * 4 }, [w, h]);
    } else if (esDatos) {
      const porTexel = flotante ? 16 : unCanal ? 1 : 4;
      gpu.queue.writeTexture({ texture: e.t }, im.data, { bytesPerRow: w * porTexel, rowsPerImage: h }, [w, h, capasT]);
    } else {
      gpu.queue.copyExternalImageToTexture({ source: im, flipY: t.flipY }, { texture: e.t, premultipliedAlpha: false }, [w, h]);
    }
    if (conMips) mipmaps(e.t, capasT);
    return e.vista;
  }
  const muestras = new Map();
  const muestra = t => {
    const u = t && t.wrapS === THREE.RepeatWrapping ? 'repeat' : 'clamp-to-edge', v = t && t.wrapT === THREE.RepeatWrapping ? 'repeat' : 'clamp-to-edge', k = u + v;
    let s = muestras.get(k);
    if (!s) muestras.set(k, s = gpu.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: u, addressModeV: v, maxAnisotropy: 8 }));
    return s;
  };
  const repite = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping };

  const escaneos = new Map();
  function escaneada(nombre, color) {
    let t = escaneos.get(nombre);
    if (!t) {
      escaneos.set(nombre, t = new THREE.Texture()); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false;
      const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = `motor/datos/tex/${nombre}.webp`;
    }
    return t;
  }
  // ------------------------------------------------------------ materiales
  const materiales = new WeakMap();
  const ubo = datos => { const b = gpu.createBuffer({ size: datos.byteLength, usage: B.UNIFORM | B.COPY_DST }); gpu.queue.writeBuffer(b, 0, datos); return b; };
  let mosaico = null;
  function material(m) {
    let e = materiales.get(m);
    if (e && e.cuadro === cuadro) return e;
    if (!e) {
      const info = m.userData.motor || {}, clave = m.customProgramCacheKey?.() || '';
      let v = info.tipo || 'std';
      if (v === 'impostor') v = 'std';
      let piso = null;
      if (clave.startsWith('foto-nm-asph')) { v = 'piso'; piso = ['asphalt_02', 3.5]; }
      e = { v, clave, piso, info, u: new Float32Array(20), b: gpu.createBuffer({ size: 80, usage: B.UNIFORM | B.COPY_DST }), previo: new Float32Array(20), vistas: [], grupo: null, lejana: clave === 'lejana' };
      if (v === 'fachada') {
        const h = new Float32Array(72 * 4 + 36 * 4);
        info.huecos.r.forEach((q, i) => h.set([q.x, q.y, q.z, q.w], i * 4)); info.huecos.d.forEach((d, i) => { h[288 + i * 4] = d; });
        e.extra = ubo(h);
      } else if (v === 'gente') {
        const h = new Float32Array(100);
        info.piel.forEach((x, i) => { h[i] = x; }); h.set(info.cota.toArray(), 96);
        e.extra = ubo(h);
      } else if (v === 'coche') {
        const h = new Float32Array(96);
        info.tabla.forEach((q, i) => { h[i * 4] = q[0]; h[i * 4 + 1] = q[1]; });
        e.extra = ubo(h);
      }
      materiales.set(m, e);
    }
    e.cuadro = cuadro;
    const u = e.u, info = e.info;
    const col = m.color, em = m.emissive, ei = m.emissiveIntensity ?? 1, mapa = m.map;
    const sinLuz = m.isMeshBasicMaterial || m.isSpriteMaterial || m.isLineBasicMaterial || m.isPointsMaterial;
    // el asfalto y las aceras se aclaran en su sombreador original: aqui igual
    const k = e.piso ? 1.35 : e.clave.startsWith('foto-nm-pave') ? 1.14 : 1;
    u[0] = col ? col.r * k : 1; u[1] = col ? col.g * k : 1; u[2] = col ? col.b * k : 1; u[3] = m.transparent ? m.opacity : 1;
    u[4] = em ? em.r * ei : 0; u[5] = em ? em.g * ei : 0; u[6] = em ? em.b * ei : 0; u[7] = m.alphaTest || 0;
    if (mapa) { u[8] = mapa.repeat.x; u[9] = mapa.repeat.y; u[10] = mapa.offset.x; u[11] = mapa.offset.y; } else { u[8] = u[9] = 1; u[10] = u[11] = 0; }
    u[12] = mapa ? 1 : 0; u[13] = m.vertexColors || e.v === 'coche' ? 1 : 0;
    u[14] = e.v === 'gente' ? (info.banador ? 1 : 0) : info.traslucido || (m.alphaTest > 0 && m.side === THREE.DoubleSide && !sinLuz) ? 1 : 0;
    u[15] = sinLuz ? 1 : m.emissiveMap ? 2 : 0;
    u[16] = m.roughness ?? info.rugoso ?? .9; u[17] = m.metalness ?? 0; u[18] = e.lejana ? 1 : 0; u[19] = m.fog === false ? 0 : 1;
    if (u.some((x, i) => x !== e.previo[i])) { gpu.queue.writeBuffer(e.b, 0, u); e.previo.set(u); }
    let vistas;
    if (e.v === 'std') vistas = [muestra(info.tipo === 'impostor' ? null : mapa), textura(mapa), textura(mosaico)];
    else if (e.v === 'fachada') vistas = [muestra(repite), textura(info.tex, true), textura(info.norm, true), textura(info.ruido), e.extra];
    else if (e.v === 'suelo') vistas = [muestra(repite), textura(info.tex, true), textura(info.norm, true), textura(info.ruido)];
    else if (e.v === 'terreno') vistas = [muestra(repite), textura(info.tex, true), textura(info.norm, true), textura(info.ruido), textura(info.clases), textura(mosaico)];
    else if (e.v === 'piso') { u[8] = u[9] = 1 / e.piso[1]; gpu.queue.writeBuffer(e.b, 0, u); vistas = [muestra(repite), textura(escaneada(e.piso[0] + '_c', true)), textura(escaneada(e.piso[0] + '_n'))]; }
    else if (e.v === 'gente') vistas = [muestra(null), textura(mapa), textura(info.huesos), e.extra];
    else if (e.v === 'coche') vistas = [muestra(null), e.extra];
    else vistas = [muestra(null)];
    if (!e.grupo || vistas.some((x, i) => x !== e.vistas[i])) {
      e.vistas = vistas;
      e.grupo = gpu.createBindGroup({ layout: dMat[e.v], entries: [{ binding: 0, resource: { buffer: e.b } }, ...vistas.map((x, i) => ({ binding: i + 1, resource: x instanceof GPUBuffer ? { buffer: x } : x }))] });
    }
    const mezcla = m.blending === THREE.AdditiveBlending ? 2 : m.transparent ? 1 : 0;
    e.opciones = { v: e.v, cara: m.side === THREE.DoubleSide || e.v === 'coche' ? 'none' : m.side === THREE.BackSide ? 'front' : 'back', mezcla, escribe: m.depthWrite !== false,
      sesgo: m.polygonOffset ? Math.max(-8, Math.min(8, -m.polygonOffsetFactor)) : 0, recorte: (m.alphaTest > 0 || e.v === 'gente') };
    return e;
  }

  // ------------------------------------------------------------ geometrias
  const geometrias = new Map();
  function geometria(g, forma) {
    let e = geometrias.get(g);
    const A = g.attributes;
    let version = g.index ? g.index.version : 0;
    for (const k in A) if (!A[k].isInstancedBufferAttribute) version += A[k].version * 31;
    if (e && e.version === version && e.forma === forma) return e;
    const pos = A.position; if (!pos) return null;
    const n = pos.count, d = new Float32Array(n * FLOTANTES);
    const pon = (at, o, cuantos) => {
      if (!at) return;
      const k = Math.min(cuantos, at.itemSize);
      if (!at.isInterleavedBufferAttribute && at.array instanceof Float32Array && !at.normalized) { const a = at.array, s = at.itemSize; for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) d[i * FLOTANTES + o + c] = a[i * s + c]; return; }
      const lee = [at.getX, at.getY, at.getZ, at.getW];
      for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) d[i * FLOTANTES + o + c] = lee[c].call(at, i);
    };
    pon(pos, 0, 3); pon(A.normal, 3, 3); pon(A.uv, 6, 2);
    if (!A.normal) for (let i = 0; i < n; i++) d[i * FLOTANTES + 4] = 1;
    if (forma === 'fachada') { pon(A.tint, 8, 3); pon(A.fuv, 11, 2); pon(A.lay, 13, 3); }
    else {
      if (A.color) pon(A.color, 8, 3); else for (let i = 0; i < n; i++) d.fill(1, i * FLOTANTES + 8, i * FLOTANTES + 11);
      if (forma === 'suelo') pon(A.capa, 11, 1);
      else if (forma === 'gente') { pon(A.joints, 11, 4); pon(A.wts, 15, 4); }
      else if (forma === 'coche') { pon(A.gl, 11, 1); if (A.ao) pon(A.ao, 12, 1); else for (let i = 0; i < n; i++) d[i * FLOTANTES + 12] = 1; }
    }
    const indices = g.index ? (g.index.array instanceof Uint32Array ? g.index.array : Uint32Array.from(g.index.array)) : null;
    const escribe = (viejo, datos, uso) => {
      if (viejo && viejo.size >= datos.byteLength) { gpu.queue.writeBuffer(viejo, 0, datos); return viejo; }
      viejo?.destroy();
      const b = gpu.createBuffer({ size: Math.max(16, datos.byteLength), usage: uso | B.COPY_DST }); gpu.queue.writeBuffer(b, 0, datos); return b;
    };
    if (!e) {
      e = {};
      geometrias.set(g, e);
      const suelta = () => { const x = geometrias.get(g); x?.vb.destroy(); x?.ib?.destroy(); geometrias.delete(g); g.removeEventListener('dispose', suelta); };
      g.addEventListener('dispose', suelta);
    }
    e.version = version; e.forma = forma; e.n = n;
    e.vb = escribe(e.vb, d, B.VERTEX); e.ib = indices ? escribe(e.ib, indices, B.INDEX) : null; e.ni = indices ? indices.length : 0;
    return e;
  }

  // ------------------------------------------------------------ instancias
  const instancias = new WeakMap();
  const grupoInst = b => gpu.createBindGroup({ layout: dInst, entries: [{ binding: 0, resource: { buffer: b } }] });
  const limpia = new FinalizationRegistry(b => b.destroy());
  function deInstancias(o) {
    let e = instancias.get(o);
    const fila = o.geometry.attributes.row, col = o.instanceColor;
    const esc = o.escalaModelo || 1, firma = `${esc}|${o.instanceMatrix.version}|${col?.version || 0}|${fila?.version || 0}|${o.count}`;
    const mw = o.matrixWorld.elements;
    if (e && e.firma === firma && mw.every((x, i) => x === e.mw[i])) return e;
    const n = o.count;
    if (!e || e.cabe < n) {
      e?.b.destroy();
      const cabe = Math.max(n, o.instanceMatrix.count, 1), b = gpu.createBuffer({ size: cabe * 80, usage: B.STORAGE | B.COPY_DST });
      e = { b, cabe, datos: new Float32Array(cabe * 20), grupo: grupoInst(b), mw: new Float32Array(16) };
      instancias.set(o, e); limpia.register(o, b);
    }
    const d = e.datos, a = o.instanceMatrix.array, identidad = mw[0] === 1 && mw[5] === 1 && mw[10] === 1 && !mw[12] && !mw[13] && !mw[14] && !mw[1] && !mw[2] && !mw[4];
    for (let i = 0; i < n; i++) {
      const k = i * 20, s = i * 16;
      if (identidad) for (let c = 0; c < 16; c++) d[k + c] = a[s + c];
      else for (let col4 = 0; col4 < 4; col4++) for (let r = 0; r < 4; r++) d[k + col4 * 4 + r] = mw[r] * a[s + col4 * 4] + mw[4 + r] * a[s + col4 * 4 + 1] + mw[8 + r] * a[s + col4 * 4 + 2] + mw[12 + r] * a[s + col4 * 4 + 3];
      if (esc !== 1) for (let j = 0; j < 12; j++) d[k + j] *= esc;
      if (col) { d[k + 16] = col.array[i * 3]; d[k + 17] = col.array[i * 3 + 1]; d[k + 18] = col.array[i * 3 + 2]; } else d[k + 16] = d[k + 17] = d[k + 18] = 1;
      d[k + 19] = fila ? fila.array[i] : 0;
    }
    if (n) gpu.queue.writeBuffer(e.b, 0, d, 0, n * 20);
    e.firma = firma; e.mw.set(mw);
    return e;
  }
  let sueltos = { cabe: 0, n: 0 };
  function hueco(matriz) {
    if (sueltos.n >= sueltos.cabe) return -1;
    const k = sueltos.n * 20;
    sueltos.datos.set(matriz.elements, k); sueltos.datos.fill(1, k + 16, k + 19); sueltos.datos[k + 19] = 0;
    return sueltos.n++;
  }
  function reservaSueltos(cabe) {
    sueltos.b?.destroy();
    const b = gpu.createBuffer({ size: cabe * 80, usage: B.STORAGE | B.COPY_DST });
    sueltos = { b, cabe, n: 0, datos: new Float32Array(cabe * 20), grupo: grupoInst(b) };
  }
  reservaSueltos(4096);

  // ------------------------------------------------------------ recorrido de la escena
  const planos = Array.from({ length: 3 }, () => new THREE.Frustum()), esfera = new THREE.Sphere(), m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3();
  const spriteGeo = new THREE.PlaneGeometry(1, 1);
  const opacos = [], claros = [], sombras = [[], []], puntos = [];
  let sol = null, hemis = [], cuadro = 0;

  function visita(o, camara) {
    if (!o.visible) return;
    if (o.isLight) {
      if (o.isDirectionalLight) { if (!sol || o.intensity > sol.intensity) sol = o; }
      else if (o.isHemisphereLight) hemis.push(o);
      else if (o.isPointLight && o.intensity > 0 && puntos.length < 8) puntos.push(o);
    } else if (o.isMesh) anade(o, camara);
    else if (o.isSprite) anadeSprite(o, camara);
    const h = o.children;
    for (let i = 0; i < h.length; i++) visita(h[i], camara);
  }
  const especie = creaEspecies();
  function anade(o, camara) {
    const otra = especie(o, camara);
    if (otra === 'calla') return;
    if (otra) { if (o.count) malla(otra, camara, o); return; }
    malla(o, camara, o);
  }
  // o: lo que se dibuja; real: la malla del juego de la que salen el recorte y las instancias
  function malla(o, camara, real) {
    const g = o.geometry, varios = Array.isArray(o.material), lista = varios ? o.material : [o.material];
    const tipo0 = lista[0]?.userData.motor?.tipo;
    if (tipo0 === 'cielo') return;
    if (!varios && lista[0]?.isShaderMaterial && tipo0 !== 'mar') return;
    if (o.isInstancedMesh && !o.count) return;
    // recorte contra la camara y las dos cascadas
    let dentro = 7, dist = 0;
    if (real.frustumCulled) {
      let s;
      if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); s = o.boundingSphere; }
      else { if (!g.boundingSphere) g.computeBoundingSphere(); s = g.boundingSphere; }
      esfera.copy(s).applyMatrix4(o.matrixWorld);
      if (o.origen) esfera.radius += 4;
      dentro = (planos[0].intersectsSphere(esfera) ? 1 : 0) | (planos[1].intersectsSphere(esfera) ? 2 : 0) | (planos[2].intersectsSphere(esfera) ? 4 : 0);
      if (!dentro) return;
      dist = camara.position.distanceToSquared(esfera.center);
    }
    let inst = null, primero = 0, cuantos = 1;
    for (let i = 0; i < lista.length; i++) {
      const m = lista[i];
      if (!m || !m.visible || (m.isShaderMaterial && m.userData.motor?.tipo !== 'mar')) continue;
      const e = material(m), geo = geometria(g, e.v === 'std' || e.v === 'mar' || e.v === 'terreno' || e.v === 'piso' ? 'std' : e.v);
      if (!geo) continue;
      if (!inst) {
        if (o.isInstancedMesh) { const x = deInstancias(o); inst = x.grupo; cuantos = o.count; }
        else { primero = hueco(o.matrixWorld); if (primero < 0) return; inst = sueltos.grupo; }
      }
      const total = geo.ib ? geo.ni : geo.n, tramos = varios && g.groups.length ? g.groups.filter(x => x.materialIndex === i) : [{ start: g.drawRange.start, count: g.drawRange.count }];
      for (const t of tramos) {
        const desde = t.start || 0, n = Math.min(t.count === Infinity ? total : t.count, total - desde);
        if (n <= 0) continue;
        const d = { e, geo, inst, primero, cuantos, desde, n, orden: o.renderOrder, dist };
        if (dentro & 1) (e.opciones.mezcla ? claros : opacos).push(d);
        if (o.castShadow && !e.opciones.mezcla && e.v !== 'mar') { if (dentro & 2) sombras[0].push(d); if (dentro & 4) sombras[1].push(d); }
      }
    }
  }
  // los carteles que miran siempre a la camara (nombres, destellos) son un cuadro girado hacia ella
  function anadeSprite(o, camara) {
    const m = o.material;
    if (!m.visible || m.opacity <= 0) return;
    o.matrixWorld.decompose(v3, q4, s3);
    const d2 = camara.position.distanceToSquared(v3);
    if (d2 > 160 * 160) return;
    if (m.sizeAttenuation === false) s3.multiplyScalar(Math.sqrt(d2));
    m4.compose(v3, camara.quaternion, s3);
    const primero = hueco(m4); if (primero < 0) return;
    const e = material(m), geo = geometria(spriteGeo, 'std');
    e.opciones.cara = 'none';
    claros.push({ e, geo, inst: sueltos.grupo, primero, cuantos: 1, desde: 0, n: geo.ni, orden: o.renderOrder + 1, dist: d2 });
  }

  // ------------------------------------------------------------ fotograma
  let lienzos = null, gCuadro = null, farolasVista = null;
  function tamano(w, h) {
    if (lienzos && lienzos.w === w && lienzos.h === h) return;
    lienzos?.todas.forEach(t => t.destroy());
    lienzo.width = w; lienzo.height = h;
    const crea = (format, sampleCount, usage) => gpu.createTexture({ size: [w, h], format, sampleCount, usage });
    const ms = crea(HDR, MUESTRAS, T.RENDER_ATTACHMENT), res = crea(HDR, 1, T.RENDER_ATTACHMENT | T.TEXTURE_BINDING), z = crea(FONDO, MUESTRAS, T.RENDER_ATTACHMENT | T.TEXTURE_BINDING);
    lienzos = { w, h, todas: [ms, res, z], ms: ms.createView(), res: res.createView(), z: z.createView() };
    lienzos.rev = gpu.createBindGroup({ layout: tRev.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uCuadro } }, { binding: 1, resource: lienzos.res }, { binding: 2, resource: lienzos.z }] });
  }
  const mRev = gpu.createShaderModule({ code: REVELADO });
  const tRev = gpu.createRenderPipeline({ layout: 'auto', vertex: { module: mRev }, fragment: { module: mRev, targets: [{ format: formato }] } });
  const mCielo = gpu.createShaderModule({ code: SOMBRA_CIELO });
  const tCielo = gpu.createRenderPipeline({ layout: gpu.createPipelineLayout({ bindGroupLayouts: [dCuadro] }), vertex: { module: mCielo }, fragment: { module: mCielo, targets: [{ format: HDR }] },
    depthStencil: { format: FONDO, depthWriteEnabled: false, depthCompare: 'less-equal' }, multisample: { count: MUESTRAS } });

  const datos = new Float32Array(uCuadro.size / 4);
  const luzCam = new THREE.OrthographicCamera(), aWebGPU = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, .5, .5, 0, 0, 0, 1);
  const vp = new THREE.Matrix4(), ivp = new THREE.Matrix4(), dirSol = new THREE.Vector3(), dir = new THREE.Vector3(), arriba = new THREE.Vector3(0, 1, 0);
  const vs = [new THREE.Matrix4(), new THREE.Matrix4()];
  function cascada(i, camara) {
    const lado = CASCADA[i], centro = v3.set(camara.position.x + dir.x * lado * .7, Math.max(0, camara.position.y - 30), camara.position.z + dir.z * lado * .7);
    // el centro se ajusta a la rejilla de texeles para que las sombras no tiemblen al andar
    luzCam.position.copy(dirSol).multiplyScalar(220); luzCam.up.copy(arriba); luzCam.lookAt(0, 0, 0); luzCam.updateMatrixWorld();
    const e = luzCam.matrixWorld.elements, paso = lado * 2 / LADO;
    const x = Math.round((e[0] * centro.x + e[1] * centro.y + e[2] * centro.z) / paso) * paso, y = Math.round((e[4] * centro.x + e[5] * centro.y + e[6] * centro.z) / paso) * paso;
    const z = e[8] * centro.x + e[9] * centro.y + e[10] * centro.z;
    luzCam.position.set(e[0] * x + e[4] * y + e[8] * (z + 220), e[1] * x + e[5] * y + e[9] * (z + 220), e[2] * x + e[6] * y + e[10] * (z + 220));
    luzCam.updateMatrixWorld();
    luzCam.left = -lado; luzCam.right = lado; luzCam.top = lado; luzCam.bottom = -lado; luzCam.near = 1; luzCam.far = 520; luzCam.updateProjectionMatrix();
    vs[i].multiplyMatrices(aWebGPU, luzCam.projectionMatrix).multiply(luzCam.matrixWorld.clone().invert());
  }
  const color = (c, k, i) => { datos[i] = c.r * k; datos[i + 1] = c.g * k; datos[i + 2] = c.b * k; };

  puente.pinta = (escena, camara, info) => {
    cuadro++;
    renderizador = info.renderer; mosaico = info.mosaico;
    if (!lienzo.isConnected) { lienzoJuego.parentNode.insertBefore(lienzo, lienzoJuego); lienzoJuego.style.opacity = '0'; }
    lienzo.style.display = '';
    const pr = Math.min(info.escala, 2);
    tamano(Math.max(1, Math.round(innerWidth * pr)), Math.max(1, Math.round(innerHeight * pr)));
    escena.updateMatrixWorld(); camara.updateMatrixWorld();
    vp.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse.copy(camara.matrixWorld).invert());
    planos[0].setFromProjectionMatrix(vp);
    const vpg = m4.clone().multiplyMatrices(aWebGPU, vp); ivp.copy(vpg).invert();
    camara.getWorldDirection(dir);

    // primero las luces, que fijan las cascadas; luego las mallas
    sol = null; hemis = []; puntos.length = 0;
    const luces = o => { if (!o.visible) return; if (o.isDirectionalLight && (!sol || o.intensity > sol.intensity)) sol = o; for (const h of o.children) if (h.isDirectionalLight || h.isGroup) luces(h); };
    for (const h of escena.children) luces(h);
    if (sol) dirSol.setFromMatrixPosition(sol.matrixWorld).sub(v3.setFromMatrixPosition(sol.target.matrixWorld)).normalize(); else dirSol.set(.3, .8, .4).normalize();
    cascada(0, camara); cascada(1, camara);
    planos[1].setFromProjectionMatrix(vs[0]); planos[2].setFromProjectionMatrix(vs[1]);

    opacos.length = claros.length = sombras[0].length = sombras[1].length = 0;
    if (sueltos.n >= sueltos.cabe) reservaSueltos(sueltos.cabe * 2);
    sueltos.n = 0;
    visita(escena, camara);
    if (sueltos.n) gpu.queue.writeBuffer(sueltos.b, 0, sueltos.datos, 0, sueltos.n * 20);

    // datos del fotograma
    datos.fill(0);
    datos.set(vpg.elements, 0); datos.set(ivp.elements, 16); datos.set(vs[0].elements, 32); datos.set(vs[1].elements, 48);
    const C = info.cielo, noche = C ? C.night : .6, fog = escena.fog;
    datos.set([camara.position.x, camara.position.y, camara.position.z, info.tiempo], 64);
    datos.set([dirSol.x, dirSol.y, dirSol.z, noche], 68);
    if (sol) color(sol.color, sol.intensity, 72);
    datos[75] = CLIMA.uMojado.value;
    for (const h of hemis) { // el cielo rellena las sombras algo mas que en el juego antiguo
 datos[76] += h.color.r * h.intensity; datos[77] += h.color.g * h.intensity; datos[78] += h.color.b * h.intensity; datos[80] += h.groundColor.r * h.intensity; datos[81] += h.groundColor.g * h.intensity; datos[82] += h.groundColor.b * h.intensity; }
    for (let k = 76; k < 83; k++) if (k !== 79) datos[k] *= info.interior ? 1 : 1.35;
    datos[79] = 1.04; datos[83] = CASCADA[0];
    const fondo = fog ? fog.color : escena.background?.isColor ? escena.background : null;
    if (fondo) color(fondo, 1, 84);
    datos[87] = fog ? fog.near : 1e7; datos[88] = fog ? fog.far : 2e7; datos[89] = CLIMA.uNubes.value;
    if (info.interior) { color(escena.background?.isColor ? escena.background : new THREE.Color('#05060a'), 1, 92); color(escena.background?.isColor ? escena.background : new THREE.Color('#05060a'), 1, 96); }
    else if (C) { color(C.U.zen.value, 1, 92); color(C.U.hor.value, 1, 96); color(C.U.sunCol.value, 1, 100); }
    const fo = CLIMA.uFarolasO.value;
    datos.set([fo.x, fo.y, fo.z, info.interior ? 0 : fo.w], 104);
    if (info.mapa) {
      const M = info.mapa, mr = info.mosaicoR;
      if (mr) datos.set([mr.x, mr.y, mr.z, mr.w], 108);
      datos.set([M.X0, M.Z0, M.R, info.hayMosaico], 112);
      datos.set([M.rw, M.rh, CLIMA.uFarolasB.value, puntos.length], 116);
    } else datos[119] = puntos.length;
    puntos.forEach((p, k) => { v3.setFromMatrixPosition(p.matrixWorld); datos.set([v3.x, v3.y, v3.z, p.distance || 12], 120 + k * 4); color(p.color, p.intensity, 152 + k * 4); });
    gpu.queue.writeBuffer(uCuadro, 0, datos);
    for (let i = 0; i < 2; i++) { datos.set(vs[i].elements, 32); gpu.queue.writeBuffer(uLuz[i], 0, datos); }

    const vista = textura(CLIMA.uFarolas.value);
    if (!gCuadro || vista !== farolasVista) {
      farolasVista = vista;
      gCuadro = gpu.createBindGroup({ layout: dCuadro, entries: [{ binding: 0, resource: { buffer: uCuadro } }, { binding: 1, resource: mapaSombra.createView({ dimension: '2d-array' }) }, { binding: 2, resource: compara }, { binding: 3, resource: vista }, { binding: 4, resource: lineal }] });
    }

    opacos.sort((a, b) => a.orden - b.orden || a.dist - b.dist);
    claros.sort((a, b) => a.orden - b.orden || b.dist - a.dist);
    let llamadas = 0;
    const dibuja = (paso, lista, sombra) => {
      let tub = null, mat = null, geo = null, inst = null;
      for (const d of lista) {
        const t = tuberia(d.e.opciones, sombra);
        if (t !== tub) paso.setPipeline(tub = t);
        if (d.e.grupo !== mat) paso.setBindGroup(1, mat = d.e.grupo);
        if (d.inst !== inst) paso.setBindGroup(2, inst = d.inst);
        if (d.geo !== geo) { geo = d.geo; paso.setVertexBuffer(0, geo.vb); if (geo.ib) paso.setIndexBuffer(geo.ib, 'uint32'); }
        if (geo.ib) paso.drawIndexed(d.n, d.cuantos, d.desde, 0, d.primero); else paso.draw(d.n, d.cuantos, d.desde, d.primero);
        llamadas++;
      }
    };
    const enc = gpu.createCommandEncoder();
    for (const i of [0, 1]) {
      const p = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: capas[i], depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } });
      p.setBindGroup(0, gLuz[i]); if (!info.interior) dibuja(p, sombras[i], true); p.end();
    }
    const p = enc.beginRenderPass({ colorAttachments: [{ view: lienzos.ms, resolveTarget: lienzos.res, loadOp: 'clear', storeOp: 'discard', clearValue: fondo ? [fondo.r, fondo.g, fondo.b, 1] : [0, 0, 0, 1] }],
      depthStencilAttachment: { view: lienzos.z, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } });
    p.setBindGroup(0, gCuadro);
    dibuja(p, opacos, false);
    if (!info.interior) { p.setPipeline(tCielo); p.draw(3); }
    dibuja(p, claros, false);
    p.end();
    const r = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] });
    r.setPipeline(tRev); r.setBindGroup(0, lienzos.rev); r.draw(3); r.end();
    gpu.queue.submit([enc.finish()]);
    puente.dibujos = llamadas;
  };
  gpu.lost.then(() => { puente.listo = false; lienzo.remove(); lienzoJuego.style.opacity = ''; });
  gpu.addEventListener('uncapturederror', e => { puente.errores = (puente.errores || 0) + 1; if (puente.errores < 5) console.error('motor nuevo:', e.error.message); });
  puente.listo = true;
}
