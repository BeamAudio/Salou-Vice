// Arranque del motor: recursos sueltos por red, mundo generado en un hilo aparte y bucle de dibujo.
import { creaTexturas, cargaModelo, cargaCielo } from './recursos.js';
import { creaDibujo } from './dibujo.js';
import { creaCamara } from './camara.js';

const $ = id => document.getElementById(id), D = 'datos/';
const aviso = t => { $('aviso').textContent = t; $('aviso').hidden = !t; };

// materiales de la obra: textura de origen, color, metros por repeticion
const OBRA = {
  asfalto: ['asphalt_02', [.75, .75, .78], 3], solar: ['concrete_pavement', [.62, .57, .48], 4], acera: ['concrete_pavement', [1.05, 1, .93], 2],
  bordillo: ['concrete_pavement', [.9, .9, .88], 1], hormigon: ['concrete_pavement', [1.1, 1.06, 1], 2.5], tierra: ['concrete_pavement', [.3, .2, .12], 1],
  blanco: ['painted_plaster_wall', [1.18, 1.17, 1.13], 3], crema: ['painted_plaster_wall', [1.14, 1.02, .8], 3], arena: ['painted_plaster_wall', [1, .84, .6], 3],
  salmon: ['painted_plaster_wall', [1.08, .74, .56], 3], teja_muro: ['painted_plaster_wall', [.86, .48, .32], 3], tejado: ['roof_tiles_14', [1.15, .95, .85], 3], azotea: ['concrete_pavement', [.8, .5, .38], 1.5],
};
const LISOS = {
  pintura: { tinte: [.72, .72, .68, 1], rugosidad: .6 }, marco: { tinte: [.16, .17, .18, 1], rugosidad: .45, metal: 1 }, metal: { tinte: [.09, .1, .11, 1], rugosidad: .4, metal: 1 },
  cristal: { tinte: [.018, .026, .032, 1], cristal: 1 }, marco_blanco: { tinte: [.62, .62, .6, 1], rugosidad: .5 }, persiana: { tinte: [.6, .58, .52, 1], rugosidad: .7 }, persiana_verde: { tinte: [.045, .14, .09, 1], rugosidad: .6 }, aire: { tinte: [.62, .63, .62, 1], rugosidad: .5 },
  toldo_verde: { tinte: [.025, .2, .1, 1], rugosidad: .85 }, toldo_azul: { tinte: [.025, .12, .36, 1], rugosidad: .85 }, toldo_naranja: { tinte: [.75, .24, .025, 1], rugosidad: .85 }, toldo_granate: { tinte: [.3, .025, .035, 1], rugosidad: .85 }, vidrio: { tinte: [.36, .46, .47, 1], rugosidad: .12 }, toldo_ocre: { tinte: [.62, .3, .07, 1], rugosidad: .85 },
  toldo_claro: { tinte: [.72, .68, .55, 1], rugosidad: .85 },
  rotulo1: { tinte: [.5, .04, .03, 1], rugosidad: .4 }, rotulo2: { tinte: [.02, .1, .34, 1], rugosidad: .4 }, rotulo3: { tinte: [.72, .5, .03, 1], rugosidad: .4 }, rotulo4: { tinte: [.7, .68, .62, 1], rugosidad: .4 },
};
const MODELOS = {
  datilera: { distancias: [9, 17, 500], impostor: true }, canaria: { distancias: [9, 17, 500], impostor: true }, washingtonia: { distancias: [9, 17, 500], impostor: true },
  pino: { distancias: [9, 16, 500], impostor: true }, platano: { distancias: [9, 16, 500], impostor: true }, olivo: { distancias: [10, 18, 300], impostor: true },
  adelfa: { distancias: [10, 20, 160], impostor: true }, shrub_02: { distancias: [12, 22, 160], impostor: true },
  shrub_03: { distancias: [14, 34, 70], sombras: 1 }, grass_medium_02: { distancias: [16, 36, 70], sombras: 0 }, street_lamp_02: { distancias: [12, 35, 300] },
  painted_wooden_bench: { distancias: [20, 60, 150] }, fire_hydrant: { distancias: [10, 30, 90] }, planter_box_01: { distancias: [12, 30, 120] },
};
const VEGETAL = new Set(['datilera', 'canaria', 'washingtonia', 'pino', 'platano', 'olivo', 'adelfa', 'shrub_02', 'shrub_03', 'grass_medium_02']);

async function arranca() {
  const adaptador = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adaptador) return aviso('Este navegador no tiene WebGPU. Usa Chrome o Edge recientes (o Safari 26); el juego normal sigue en la página principal.');
  const gpu = await adaptador.requestDevice();
  gpu.lost.then(() => aviso('La gráfica se ha reiniciado. Recarga la página.'));
  gpu.addEventListener('uncapturederror', e => { console.error(e.error.message); aviso('Error de gráficos: ' + e.error.message.slice(0, 300)); });
  aviso('Cargando cielo y materiales…');
  const tex = creaTexturas(gpu), cielo = await cargaCielo(gpu, D + 'cielo.hdr'), lienzo = $('lienzo'), dibujo = creaDibujo(gpu, lienzo, cielo, tex.mips);
  const blanco = tex.lisa(255, 255, 255), plano = tex.lisa(128, 128, 255), armLiso = tex.lisa(255, 255, 255);

  const calle = await (await fetch(D + 'calle.json')).json();
  const mundo = new Promise((ok, mal) => { const w = new Worker('mundo.js'); w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = e => mal(new Error(e.message)); w.postMessage(calle); });

  const materiales = {}, texturas = new Map();
  const pide = (nombre, color) => { let t = texturas.get(nombre); if (!t) texturas.set(nombre, t = tex.carga(`${D}tex/${nombre}.webp`, color)); return t; };
  await Promise.all(Object.entries(OBRA).map(async ([n, [base, tinte, metros]]) => {
    materiales[n] = dibujo.material({ color: await pide(base + '_c', true), normal: await pide(base + '_n'), arm: await pide(base + '_a'), tinte: [...tinte, 1], uv: 1 / metros });
  }));
  for (const [n, o] of Object.entries(LISOS)) materiales[n] = dibujo.material({ color: blanco, normal: plano, arm: armLiso, liso: 1, ...o });

  aviso('Cargando modelos…');
  const modelos = await Promise.all(Object.keys(MODELOS).map(async n => {
    const m = await cargaModelo(`${D}${n}.bin`);
    const mats = await Promise.all(m.materiales.map(async x => {
      const hoja = x.recorte, vegetal = VEGETAL.has(n), cristal = x.nombre.endsWith('_glass'), bombilla = x.nombre.endsWith('_bulb');
      return dibujo.material({ color: x.c ? await pide(x.nombre + '_c', true) : blanco, normal: x.n ? await pide(x.nombre + '_n') : plano, arm: x.a ? await pide(x.nombre + '_a') : armLiso,
        liso: x.n ? 0 : 1, metal: x.a && !vegetal ? 1 : 0, recorte: hoja ? .4 : 0, translucido: hoja ? 1 : vegetal ? .001 : 0, viento: hoja ? (n === 'grass_medium_02' ? 1.6 : .8) : 0,
        cristal: cristal ? 1 : 0, tinte: cristal ? [.25, .28, .3, 1] : bombilla ? [2, 1.8, 1.4, 1] : hoja ? [1.15, 1.2, 1, 1] : [1, 1, 1, 1] });
    }));
    return [n, m, mats];
  }));

  aviso('Construyendo la calle…');
  const { estaticas, instancias } = await mundo;
  for (const e of estaticas) dibujo.fija(e.v, e.i, materiales[e.mat], e.min, e.max, !['asfalto', 'solar', 'acera', 'pintura'].includes(e.mat));
  let total = 0;
  for (const [n, m, mats] of modelos) if (instancias[n]) { dibujo.modelo(m, mats, instancias[n], MODELOS[n]); total += instancias[n].length / 8; }
  aviso('');

  const camara = creaCamara(lienzo, calle.rumbo);
  let antes = performance.now(), cuadros = 0, desde = antes, escala = Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.25 : 1.5);
  const bucle = ahora => {
    const dt = Math.min(.05, (ahora - antes) / 1000); antes = ahora;
    camara.paso(dt);
    dibujo.tamano(Math.max(1, Math.round(innerWidth * escala)), Math.max(1, Math.round(innerHeight * escala)));
    dibujo.pinta(camara, ahora / 1000);
    cuadros++;
    if (ahora - desde > 1000) {
      const fps = cuadros * 1000 / (ahora - desde);
      $('datos').textContent = `${calle.nombre} · ${Math.round(fps)} fps · ${total.toLocaleString('es')} objetos`;
      // si no llega a fluido, baja la resolucion interna
      if (fps < 40 && escala > .7) escala = Math.max(.7, escala * .88); else if (fps > 58 && escala < devicePixelRatio) escala = Math.min(devicePixelRatio, escala * 1.05);
      cuadros = 0; desde = ahora;
    }
    requestAnimationFrame(bucle);
  };
  window.__motor = { camara, instancias, estaticas: estaticas.length };
  requestAnimationFrame(bucle);
}
arranca().catch(e => { console.error(e); aviso('No se pudo cargar: ' + e.message); });
