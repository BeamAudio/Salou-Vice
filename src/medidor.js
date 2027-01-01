// Medidor de rendimiento, apagado por defecto. Se enciende con F3 o desde el menu.
// Muestra el tiempo por fotograma, los dibujos y triangulos de la tarjeta grafica, la memoria y el coste de la
// simulacion y del dibujo. El boton "Copiar informe" deja una linea JSON para enviarla. No envia nada por red.

const VENTANA = 300; // fotogramas que se tienen en cuenta para la media y el percentil 95
const CADA = 15;     // cada cuantos fotogramas se actualiza el texto

// media y percentil 95 de una lista de tiempos en milisegundos
export function resumen(valores) {
  const v = Array.from(valores).filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return { media: 0, p95: 0, n: 0 };
  const media = v.reduce((s, x) => s + x, 0) / v.length;
  return { media, p95: v[Math.min(v.length - 1, Math.floor(v.length * 0.95))], n: v.length };
}

// 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)' -> 'NVIDIA GeForce RTX 3060'
export const nombreGPU = g => { const m = /ANGLE \([^,]*, *(.+?)(?: Direct3D| \(0x|,|\)|$)/.exec(g || ''); return (m ? m[1] : g || 'desconocida').slice(0, 48); };

export function creaMedidor(renderer, store, extra = () => ({})) {
  const caja = document.createElement('div');
  caja.id = 'medidor';
  caja.className = 'hide';
  const texto = document.createElement('pre');
  texto.id = 'medidorT';
  const copia = document.createElement('button');
  copia.id = 'medidorCopia';
  copia.type = 'button';
  copia.textContent = 'Copiar informe';
  caja.append(texto, copia);
  document.body.append(caja);

  // los contadores se ponen a cero en cada fotograma; asi se suman los dibujos de todas las pasadas
  renderer.info.autoReset = false;

  const tiempos = new Float64Array(VENTANA);
  let cuenta = 0;               // fotogramas medidos desde que se encendio
  let activo = store.get('sv_medidor') === '1';
  let acum = {}, desde = 0;     // tiempo por apartado desde el ultimo texto
  let informe = null;

  const tiempo = () => (activo ? performance.now() : 0);
  const marca = (nombre, t0) => { if (activo) acum[nombre] = (acum[nombre] || 0) + performance.now() - t0; };
  const empieza = () => { renderer.info.reset(); };

  function pinta() {
    const r = resumen(tiempos.subarray(0, Math.min(cuenta, VENTANA)));
    const info = renderer.info, mem = performance.memory, x = extra();
    const medio = k => (acum[k] || 0) / Math.max(1, desde);
    const fps = r.media ? 1000 / r.media : 0;
    const sim = medio('sim'), dibujo = medio('dibujo');
    texto.textContent = [
      `FPS ${fps.toFixed(0)}   ${r.media.toFixed(1)} ms (p95 ${r.p95.toFixed(1)})`,
      `dibujos ${info.render.calls}   triangulos ${(info.render.triangles / 1000).toFixed(0)} mil`,
      `geometrias ${info.memory.geometries}   texturas ${info.memory.textures}`,
      `simulacion ${sim.toFixed(2)} ms   dibujo ${dibujo.toFixed(2)} ms`,
      mem ? `memoria JS ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : 'memoria JS: no disponible aqui',
      `grafica ${nombreGPU(x.gpu)}`,
      `calidad ${x.calidad ?? '-'}   ${innerWidth}x${innerHeight} @${devicePixelRatio}`,
    ].join('\n');
    informe = JSON.stringify({
      v: 1, navegador: navigator.userAgent, pantalla: [innerWidth, innerHeight, devicePixelRatio], ...x,
      fps: +fps.toFixed(1), media_ms: +r.media.toFixed(2), p95_ms: +r.p95.toFixed(2), muestras: Math.min(cuenta, VENTANA),
      dibujos: info.render.calls, triangulos: info.render.triangles, geometrias: info.memory.geometries, texturas: info.memory.textures,
      sim_ms: +sim.toFixed(2), dibujo_ms: +dibujo.toFixed(2), memoria_mb: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null,
    });
    acum = {}; desde = 0;
  }

  // crudo: milisegundos reales desde el fotograma anterior
  function fin(crudo) {
    if (!activo) return;
    tiempos[cuenta % VENTANA] = crudo;
    cuenta++; desde++;
    if (cuenta % CADA === 0 || cuenta === 1) pinta();
  }

  copia.addEventListener('click', async () => {
    const t = informe || 'Todavia no hay datos: deja el medidor encendido unos segundos.';
    try { await navigator.clipboard.writeText(t); copia.textContent = 'Copiado'; }
    catch { texto.textContent = t; }
    setTimeout(() => { copia.textContent = 'Copiar informe'; }, 1500);
  });

  const aplica = () => { caja.classList.toggle('hide', !activo); };
  aplica();

  return {
    empieza, fin, tiempo, marca,
    get activo() { return activo; },
    alterna() {
      activo = !activo;
      store.set('sv_medidor', activo ? '1' : '0');
      cuenta = 0; desde = 0; acum = {};
      aplica();
      return activo;
    },
  };
}
