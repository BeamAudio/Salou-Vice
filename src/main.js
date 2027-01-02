import { gunzipSync } from 'fflate';
import { bytes } from './bin.js';
import { aplanaVia, aplanaZona, cercaDe, despejaVia, zonaParadasTram } from './world/via.js';
import { creaLimites } from './world/limites.js';
import { preparaPatrullas } from './policia.js';
import { creaOcupado, recintoKarting } from './world/libre.js';
import CAMINOS from './caminos.json';
import { ponRasante } from './world/rasante.js';
import { despeja } from './world/despeje.js';
import EDIFICIOS_FUERA from './despeje.json';
import { VERSION } from './protocolo.js';
import { creaHud } from './hud.js';
import { volante, ayuda } from './teclado.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { creaMotor } from './fisica/motor.js';
import { creaPuentes } from './world/puentes.js';
import { PUEBLO } from './pueblo.js';
import { ahoraS, creaReloj, ahoraMs, fuenteHora } from './core/reloj.js';
import { creaNucleo } from './core/nucleo.js';
import { creaArmas, ORDEN } from './armas.js';
import { creaCharcos } from './charcos.js';
import { creaFarolas } from './farolas.js';
import { creaRadares } from './radares.js';
import { creaCanis } from './canis.js';
import { precalienta } from './precalienta.js';
import { creaResolucion, topePixeles, graficaModesta } from './core/resolucion.js';
import { creaRitmo, LIMITES } from './core/ritmo.js';
import * as THREE from 'three';
import { creaMedidor } from './medidor.js';
import { creaMar } from './agua.js';
import { MAR } from './fisica/otros.js';
import { alcance as alcanceCamara, ajusta } from './camara.js';
import { PLAZAS, ojos } from './fisica/subirse.js';
import { aceleraMapa } from './geo.js';
import { toque } from './toque.js';
import { loadMap, key } from './map.js';
import { World } from './world.js';
import { Hierba, HierbaLejos, HierbaHorizonte } from './hierba.js';
import { iniciaPwa } from './pwa.js';
import { creaCesped3D } from './mundo/cesped3d.js';
import { creaDetalles } from './detalles.js';
import { creaImpostores } from './lejos.js';
import { creaHornero, HORNO } from './horneado.js';
import { creaTiempo, CLIMA } from './tiempo.js';
import { creaHabla } from './habla.js';
import { creaCine } from './juego/cine.js';
import { creaNiebla, CAJA } from './niebla.js';
import { barcos } from './barcos.js';
import { Sim, angDiff } from './sim.js';
import { createNet } from './net.js';
import { creaMundoRed } from './mundo_red.js';
import { creaVoz } from './voz.js';
import { ROPA, GORRAS, BOLSOS, PELOS, COLORES_PELO, BARBAS, PRESETS_PERSONAJE, estiloAleatorio, etiquetaLista, normalizaEstilo } from './personaje.js';
import { creaAjustes } from './ajustes.js';
import { stride } from './people.js';
import { createSky, autoHour } from './sky.js';
import { ambiente } from './sonido.js';
import { createPost } from './post.js';
import { createChatter } from './chatter.js';
import { Gps, metros } from './gps.js';
import { creaMapa } from './mapa.js';
import { esMoto, CARTYPES, BIKETYPES } from './flota.js';
import { creaTransito } from './transito.js';
import { creaJuego } from './juego.js';
import { creaSiniestros } from './siniestros.js';

const $ = id => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
const hot = window.claude?.hot;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const M = loadMap($('map').textContent, { look: $('look').textContent, veg: $('veg').textContent, det: $('det').textContent, suelo: $('suelo').textContent });
aceleraMapa(M);
despeja(M, EDIFICIOS_FUERA); // antes de que nadie mire las plantas (ni el terreno ni el WASM de choques)
aplanaZona(M, recintoKarting()); // el karting y el circuito de la Maranello, sobre suelo llano
aplanaVia(M, CAMINOS['Maranello Grand Race']);
const tramPts = PUEBLO.tram.p.map(n => n / 10);
aplanaVia(M, tramPts); // rasante de la via, antes de construir nada
ponRasante(M, gunzipSync(bytes($('rasa').textContent))); // y la de las calles, calculada para todo el mapa (tools/bake_rasante.mjs)
M.enVia = cercaDe(tramPts, 6);
M.ocupado = creaOcupado();
M.sinVia = cercaDe(tramPts, 4.8); // aqui no crece nada ni se pone mobiliario
{
  const cercaValla = cercaDe(tramPts, 5.4);
  const enAnden = zonaParadasTram(tramPts, PUEBLO.tram.paradas, 6.8, 18.5);
  M.sinVallaVia = (x, z) => cercaValla(x, z) || enAnden(x, z);
}
despejaVia(M, tramPts);
M.puente = creaPuentes(PUEBLO.puentes, M, tramPts); // calzadas sobre puentes, a partir de la red de calles
const geo = (lat, lon) => [(lon - M.lon0) * M.kx, -(lat - M.lat0) * M.ky];
const PLACES = [['Salou', ...geo(41.0768, 1.13165)], ['Cambrils', ...geo(41.0668, 1.0605)], ['Vilafortuny', ...geo(41.0700, 1.0945)], ['Cap Salou', ...geo(41.0622, 1.1690)], ['La Pineda', ...geo(41.0772, 1.1830)], ['Aeroport de Reus', 0, 0], ['PortAventura', 1826, -1350]];

// ------------------------------------------------------------------ escena
// potencia del aparato: FLOJO = movil con 4 GB o menos (un Galaxy S9, por ejemplo); MINIMO = 2 GB o menos, o 4 nucleos o menos.
// Los navegadores que no dicen su memoria (iPhone, ordenadores con Firefox) se quedan con los ajustes normales.
const RAM = navigator.deviceMemory, MINIMO = touch && RAM !== undefined && (RAM <= 2 || (navigator.hardwareConcurrency || 8) <= 4), FLOJO = touch && RAM !== undefined && RAM <= 4;
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: !touch && store.get('sv_q2') === '0', powerPreference: 'high-performance' });
renderer.debug.checkShaderErrors = typeof location !== 'undefined' && location.search.includes('debug=1');
const GPU = (() => { try { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { return ''; } })(), MODESTA = graficaModesta(GPU);
const SIN_GPU = /swiftshader|llvmpipe|basic render|software/i.test(GPU);
const porDefecto = MINIMO ? 0 : touch || MODESTA ? 1 : 2;
const ajustes = creaAjustes(store, { quality: porDefecto });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, .25, 6000);
const env = createSky(scene, renderer), post = createPost(renderer);
let charcos = null, farolas = null, radares = null, canis = null;
const sun = env.sun, sunDir = env.sunDir;
const initialQ = ajustes.get('quality');
window.SV_TEX = [touch || MINIMO ? 384 : 512, (touch || MODESTA) ? 512 : 768, 768, 1024][initialQ] || 768;
window.SV_Q = initialQ;

let chatter = null;
const W = new World(scene, M); W.modesta = MODESTA; W.imp = creaImpostores(renderer, W.veg, W.m.prop, W.uSun, !touch && !MODESTA && initialQ >= 2);
const hierba = new Hierba(scene, M, W), matas = new HierbaLejos(scene, M, W), pradera = new HierbaHorizonte(scene, M, W), detalles = creaDetalles(scene, M, W), puertos = barcos(scene);
for (const m of [...W.m.car, ...W.m.cabina]) m.envMap = env.env; W.m.boat.envMap = env.env; W.uSun.value = sunDir; W.initTexture = t => renderer.initTexture(t);
W.ortho = window.SV_ORTHO || (window.SV_TILES ? 'dentro' : null);
const sim = new Sim(scene, M, W);
PLACES[5][1] = sim.apron ? sim.apron.x : geo(41.1474, 1.1672)[0];
PLACES[5][2] = sim.apron ? sim.apron.z + 42 : geo(41.1474, 1.1672)[1];
const p = sim.p;
const transito = creaTransito({ scene, M, W, sim, onTimbre: () => timbreTram() });
sim.obstaculos = transito.obstaculos;

// ------------------------------------------------------------------ calidad
let quality = initialQ;
// la resolucion se adapta sola; la calidad elegida no cambia nunca por su cuenta (cambiarla obliga a recompilar y da un tiron)
const resol = creaResolucion({ paso0: +(store.get('sv_esc') ?? 0) });
// cuantos fotogramas se dibujan: siempre uno de cada N refrescos de la pantalla, a intervalos iguales (core/ritmo.js)
sim.maxCuerpos = MINIMO ? 3 : touch ? 6 : MODESTA ? 8 : 12; sim.maxCochesFis = MINIMO ? 3 : touch ? 5 : MODESTA ? 6 : 10; sim.radioCoches = MINIMO ? 16 : touch ? 24 : 34;
const ritmo = creaRitmo({ limite: ajustes.get('fps'), modesta: MODESTA || MINIMO || FLOJO }); resol.objetivo = ritmo.fps;
let ligero = false; // con la resolucion al minimo se recortan adornos que no recompilan nada
const PIXELES = touch ? [.35e6, .70e6, 1.2e6, 1.8e6] : MODESTA ? [.70e6, 1.0e6, 1.45e6, 2.0e6] : [1.25e6, 1.85e6, 2.65e6, 3.7e6];
let medioEsc = 1, lentoT = 0, rapidoT = 0;
function ponEscala() {
  const b = Math.min(quality, 2), ultra = quality === 3, dpr = ultra ? Math.min(2, devicePixelRatio) : Math.min(devicePixelRatio, touch ? (MINIMO ? [.78, .96, 1.2][b] : [.88, 1.1, 1.38][b]) : [1, 1.5, 2][b]);
  const suelo = quality === 0 ? (touch ? .58 : .70) : (MODESTA && quality === 1 ? .65 : 0);
  const esc = quality === 1 && !MINIMO ? Math.min(topePixeles(innerWidth, innerHeight, dpr, PIXELES[quality]), Math.min(devicePixelRatio, 2)) * Math.max(.72, medioEsc) : Math.round(topePixeles(innerWidth, innerHeight, dpr, PIXELES[quality]) * Math.max(suelo, resol.escala) * 50) / 50;
  renderer.setPixelRatio(esc);
  ligero = resol.paso >= 3;
  // sin MSAA HalfFloat salvo en Ultra nativo (mucho menos ancho de banda); FXAA + nitidez CAS lo compensan
  post.muestras = (touch || quality <= 2) ? 0 : (MODESTA || innerWidth * innerHeight * esc * esc > 3.0e6 || resol.paso > 0 ? 0 : 2);
  post.sharp = esc < dpr * .96 ? Math.min(.48, (1 - esc / Math.max(dpr, 1)) * 1.05) : 0;
  post.fino = quality > 1 && resol.paso < 2 && !touch && !MODESTA; post.finoLluvia = quality === 3 || quality === 2 && !MODESTA && !touch && resol.paso === 0;
  resize();
}
let fotograma = 0;
let hornero, tiempo;
const gfx = ajustes.get('gfx');
let cesped = null, manto = null;
let pintaAjustesInicio = () => {};
let pintaFpsMenu = () => {};
{ // limite de fotogramas; la sincronizacion con la pantalla (vsync) va siempre puesta
  const bt = document.createElement('button');
  pintaFpsMenu = () => bt.textContent = 'Límite: ' + { auto: `automático (${Math.round(ritmo.fps)} fps)`, 30: '30 fps', 60: '60 fps', pantalla: 'el de la pantalla' }[ritmo.modo]; pintaFpsMenu();
  bt.onclick = () => { ritmo.pon(LIMITES[(LIMITES.indexOf(ritmo.modo) + 1) % LIMITES.length]); ajustes.set('fps', ritmo.modo); resol.objetivo = ritmo.fps; resol.reinicia(); ponEscala(); pintaFpsMenu(); pintaAjustesInicio(); }; $('gfx').append(bt);
  $('qual').addEventListener('click', pintaFpsMenu);
}
const refrescaGfxMenu = [];
for (const [k, t] of [['sombras', 'Sombras 4K'], ['oclusion', 'Oclusión ambiental'], ['rayos', 'Rayos de sol'], ['hierba', 'Hierba densa'], ['relieve', 'Relieve de texturas']]) {
  const bt = document.createElement('button'), pinta = () => bt.textContent = t + ': ' + (gfx[k] ? 'sí' : 'no'); pinta();
  refrescaGfxMenu.push(pinta);
  bt.onclick = () => { gfx[k] = !gfx[k]; ajustes.set('gfx', gfx); pinta(); setQuality(quality); }; $('gfx').append(bt);
}
// hasta donde dibuja la camara, ajustado a la niebla para no dibujar lo invisible
function alcance(volando, fogFar) { const lim = volando ? 9000 : quality === 0 ? 1100 : quality === 1 ? 1850 : quality === 2 ? 2600 : 3800; const f = volando ? 9000 : fogFar ? Math.max(850, Math.min(lim, Math.round(fogFar * 1.18))) : lim; if (Math.abs(camera.far - f) > 40) { camera.far = f; camera.updateProjectionMatrix(); } }
function setQuality(q, manual) {
  if (touch) q = Math.min(q, 2);
  quality = q; window.SV_Q = q; const b = Math.min(q, 2), ultra = q === 3; if (manual) { ajustes.set('quality', q); resol.reinicia(); store.set('sv_esc', 0); }
  sim.bajo = q === 0; // en bajos, ningun coche ajeno con el modelo completo (40.000 triangulos cada uno)
  for (const v of [...sim.traffic, ...sim.loose]) if (v.mesh?.userData?.blob) v.mesh.userData.blob.visible = !!sim.bajo;
  W.R = [1, 2, 3][b]; // la vida de la calle no depende de la calidad grafica, solo del tipo de aparato
  sim.maxCars = MINIMO ? 24 : touch ? 30 : 56; sim.maxPeds = MINIMO ? 36 : touch ? 50 : 140;
  sun.castShadow = q > 0;
  if (ultra) { W.R = 4; sim.maxCars = 64; sim.maxPeds = 165; }
  HORNO.uCalidad.value = q; HORNO.uShadowTaps.value = q >= 3 ? ((touch || MODESTA) ? 4 : 6) : 4;
  W.ensureNormals?.(q > 0);
  if (sim.crowd?.setQuality) sim.crowd.setQuality(q, touch);
  if (W.setTreeShadowMode) W.setTreeShadowMode(q);
  const buena = !touch && !MODESTA, caja = ultra ? 68 : q === 2 ? (buena ? 48 : 40) : q === 1 ? (buena ? 42 : 36) : 32, sc = sun.shadow.camera, lado = (ultra && buena && gfx.sombras) ? 4096 : [1024, (touch || MODESTA) ? 1024 : 2048, (touch || MODESTA) ? 1024 : 2048][b];
  Object.assign(sc, { left: -caja, right: caja, top: caja, bottom: -caja }); sc.updateProjectionMatrix(); sun.shadow.bias = -.00025; sun.shadow.normalBias = ultra ? .048 : q > 0 ? .060 : .24; sun.shadow.radius = ultra ? 3.0 : q > 0 ? 2.6 : 2.2;
  if (sun.shadow.mapSize.x !== lado) { sun.shadow.mapSize.set(lado, lado); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  W.sombraR = caja * 1.65; W.uUltra.value = gfx.relieve && q > 0 ? (ultra ? 1 : q === 2 ? .9 : .85) : 0; if (env.uUltra) env.uUltra.value = W.uUltra.value; W.lodK = ultra ? 1.3 : q === 2 ? (buena ? .95 : .88) : q === 1 ? .9 : .82; sim.lodK = ultra ? 1.4 : q === 2 ? (buena ? 1.15 : 1.05) : .95;
  // alcance de la fisica: en alto y ultra, mas gente y mas coches con cuerpo y desde mas lejos
  sim.alcanceF = MINIMO ? .8 : q >= 2 ? (buena ? (ultra ? 1.9 : 1.6) : 1.2) : 1; sim.maxCuerpos = MINIMO ? 3 : touch ? (q >= 2 ? 8 : 6) : MODESTA ? (q >= 2 ? 10 : 8) : ultra ? 20 : q === 2 ? 16 : 12; sim.maxCochesFis = MINIMO ? 3 : touch ? (q >= 2 ? 6 : 5) : MODESTA ? 7 : ultra ? 16 : q === 2 ? 13 : 10; sim.radioCoches = (MINIMO ? 16 : touch ? 24 : 34) * (q >= 2 ? (buena ? 1.6 : 1.2) : 1);
  post.ultra = ultra; post.aoFina = buena && ultra; post.oclusion = gfx.oclusion && (q >= 2 || (q === 1 && !touch)); post.rayos = gfx.rayos; post.sol = sunDir;
  { const an = Math.min(q === 0 ? 2 : q === 1 ? 2 : q === 2 ? 4 : (touch ? 4 : 8), renderer.capabilities.getMaxAnisotropy());
    const texList = [...Object.values(W.m).flat().flatMap(m => [m?.map, m?.normalMap]), ...Object.values(W.veg?.mats || {}).flatMap(m => [m?.map, m?.normalMap]), W.gT, W.gN, W.fT, W.fN];
    for (const t of texList) if (t && t.anisotropy !== an) { t.anisotropy = an; t.needsUpdate = true; }
    const anCrowd = Math.min(an, 4);
    for (const t of (sim.crowd?.texs || [])) if (t && t.anisotropy !== anCrowd) { t.anisotropy = anCrowd; t.needsUpdate = true; }
    W.aniso = an;
  }
  post.enabled = post.ok && q > (FLOJO ? 1 : 0); renderer.toneMapping = post.enabled ? THREE.NoToneMapping : THREE.NeutralToneMapping;
  alcance(false);
  $('qual').textContent = 'Gráficos: ' + ['bajos', 'medios', 'altos', 'ultra'][quality];
  ponEscala();
  pintaAjustesInicio();
}
let fovBase = 50;
function resize() { renderer.setSize(innerWidth, innerHeight, false); post.resize(); camera.aspect = innerWidth / innerHeight; camera.fov = fovBase = innerHeight > innerWidth ? 66 : 50; camera.updateProjectionMatrix(); }
addEventListener('resize', ponEscala);

// ------------------------------------------------------------------ entrada
const inp = { x: 0, y: 0, gas: false, brake: false, jump: false, run: false };
const keys = {};
const giraCam = { x: 0, y: 0, vx: 0, vy: 0 }; // lo que falta por girar de lo que han pedido el raton o el dedo
function suavizaCam(dt) { const k = 1 - Math.exp(-dt * 21), g = giraCam, j = 1 - Math.exp(-dt * 34); g.vx += (g.x * k - g.vx) * j; g.vy += (g.y * k - g.vy) * j; g.x -= g.vx; g.y -= g.vy; camYaw -= g.vx; camPitch = Math.max(-.5, Math.min(1.3, camPitch + g.vy)); }
let camYaw = 0, camPitch = .18, camMode = ajustes.get('cam'), lastDrag = 0, playing = false;
let previewYaw = .28, previewClose = false, previewDrag = null, previewIdle = 0;
const stick = $('stick'), knob = $('knob');
let jid = null, jx = 0, jy = 0, jsx = 0, jsy = 0, look = new Map();
$('c').addEventListener('pointerdown', e => {
  if (!playing) return;
  $('c').setPointerCapture?.(e.pointerId);
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .42 && jid === null) {
    jid = e.pointerId; jsx = e.clientX; jsy = e.clientY;
    stick.style.left = jsx + 'px'; stick.style.top = jsy + 'px'; stick.classList.add('on'); knob.style.transform = '';
  } else look.set(e.pointerId, [e.clientX, e.clientY]);
});
addEventListener('pointermove', e => {
  if (e.pointerId === jid) {
    let dx = e.clientX - jsx, dy = e.clientY - jsy; const l = Math.hypot(dx, dy), m = 56;
    if (l > m) { dx *= m / l; dy *= m / l; }
    jx = dx / m; jy = -dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (look.has(e.pointerId)) {
    const [x, y] = look.get(e.pointerId); look.set(e.pointerId, [e.clientX, e.clientY]);
    giraCam.x += (e.clientX - x) * .005; giraCam.y += (e.clientY - y) * .004; lastDrag = performance.now();
  }
});
const up = e => { if (e.pointerId === jid) { jid = null; jx = jy = 0; stick.classList.remove('on'); } look.delete(e.pointerId); };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
function hold(id, fn) {
  const el = $(id), set = v => { fn(v); el.classList.toggle('down', v); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture?.(e.pointerId); } catch {} set(true); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => set(false));
}
const btn = {};
hold('bGas', v => btn.gas = v); hold('bBrake', v => btn.brake = v); hold('bJump', v => btn.jump = v); hold('bDrift', v => btn.drift = v);
toque('bRun', () => { btn.run = !btn.run; $('bRun').classList.toggle('on', btn.run); $('bRun').textContent = btn.run ? 'Andar' : 'Correr'; });
hold('bFire', v => btn.fire = v); hold('bHorn', v => { btn.horn = v; horn(v); });
toque('bUse', () => use());
toque('bCam', () => cycleCam());
toque('bMap', () => toggleMap());
$('mini').addEventListener('click', () => toggleMap());
toque('bMenu', () => $('menu').classList.toggle('hide'));
const COLOR_MODES = ['cámara 2000', 'natural', 'cálido', 'Vice'];
const ponColor = v => { const m = (v | 0) % COLOR_MODES.length; post.vice = m; $('colorBtn').textContent = 'Color: ' + COLOR_MODES[m]; };
ponColor(ajustes.get('color'));
$('colorBtn').addEventListener('click', () => { const m = (post.vice + 1) % COLOR_MODES.length; ajustes.set('color', m); ponColor(m); pintaAjustesInicio(); });
$('medidorBtn').addEventListener('click', () => { med.alterna(); ajustes.set('medidor', med.activo); $('medidorBtn').textContent = 'Medidor: ' + (med.activo ? 'encendido' : 'apagado'); pintaAjustesInicio(); });
$('bStuck').addEventListener('click', () => { $('menu').classList.add('hide'); if (p.mode !== 'foot' && p.mode !== 'car') return toast('Solo a pie o en coche'); if (juego.dentro || juego.viajando || juego.estrellas) return toast('Ahora no puedes');
  const r = M.nearRoad(p.x, p.z, 15, e => e.cls < 10); if (!r) return toast('No hay calle cerca'); p.x = r.x; p.z = r.z; p.y = W.groundY(r.x, r.z); p.v = p.vx = p.vz = 0; });
$('qual').addEventListener('click', () => setQuality((quality + 1) % (touch ? 3 : 4), true));
const habla = creaHabla({ ac: () => ac, p, mujer: c => !!sim.crowd?.traits?.(c.look || 1, c.beach ? 1 : 0, c.estilo || null)?.K?.fem, activa: ajustes.get('habla') }); sim.vocal = (c, s) => habla.sonido(c, s);
const cine = creaCine({ M, W, p, sim, habla });
const ponHabla = () => { $('hablaBtn').textContent = 'Voces de la gente: ' + (habla.activa ? 'sí' : 'no'); };
$('hablaBtn').addEventListener('click', () => { habla.activa = !habla.activa; ajustes.set('habla', habla.activa); ponHabla(); pintaAjustesInicio(); }); ponHabla();
const PHRASES = ['¡Hola!', 'Sígueme', '¡Carrera!', 'Vamos a la playa', 'Nos vemos en el puerto', '¡Ups, perdón!'];
for (const [i, t] of PHRASES.entries()) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { me.mc++; me.msg = i; toast('Tú: ' + t); $('menu').classList.add('hide'); }; $('chat').append(b); }
addEventListener('keydown', e => {
  if (!playing || e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (e.code === 'KeyE' || e.code === 'Enter') use();
  if (e.code === 'KeyQ') juego.accion();
  if (e.code === 'KeyC') cycleCam();
  if (e.code === 'KeyT' && !e.repeat && p.mode === 'foot' && !juego.dentro) armas.abre();
  if (e.code === 'KeyX' && !e.repeat) armas.guarda();
  if (e.code === 'KeyL' && !e.repeat) ponCrucero();
  if (e.code === 'KeyN' && !e.repeat && p.mode === 'car') { audio(); ajustes.set('radio', juego.cambiaRadio()); }
  if (/^Digit[1-5]$/.test(e.code) && $('panel').classList.contains('hide')) { armas.elige(ORDEN[+e.code[5] - 1]); armas.cierra(); }
  if (e.code === 'KeyR' && !e.repeat && sim.enderezar()) toast('Coche enderezado');
  if (e.code === 'Tab') { e.preventDefault(); toggleMap(); }
  if (e.code === 'Escape' && !e.repeat) escape();
  if (e.code === 'F1') { e.preventDefault(); ajustes.set('teclas', !ajustes.get('teclas')); }
  if (e.code.startsWith('Alt')) e.preventDefault();
  if (e.code === 'KeyM') toggleMap();
  if (e.code === 'F3') { e.preventDefault(); med.alterna(); ajustes.set('medidor', med.activo); $('medidorBtn').textContent = 'Medidor: ' + (med.activo ? 'encendido' : 'apagado'); pintaAjustesInicio(); }
  if (e.code === 'KeyH' && !e.repeat) horn(true);
  if (e.code === 'KeyV' && !e.repeat) voz.ponPtt(true);
  if (e.code === 'KeyJ' && !e.repeat) juego.vida?.abreNoticias();
  if (e.code === 'KeyK' && !e.repeat) juego.aventura?.abre();
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
// Mayus tambien por el estado de la tecla que da el navegador: hay teclados que no mandan ShiftLeft/ShiftRight
let mayus = false; for (const t of ['keydown', 'keyup', 'mousedown']) addEventListener(t, e => { mayus = e.shiftKey; }, true); addEventListener('blur', () => { mayus = false; });
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyT') armas.suelta(); if (e.code === 'KeyH') horn(false); if (e.code === 'KeyV') voz.ponPtt(false); });
// ---- PC: raton capturado (clic en la pantalla; Esc lo suelta) y mando
const botonLimite = document.createElement('button'); botonLimite.id = 'limite'; botonLimite.type = 'button'; botonLimite.className = 'hide'; document.body.append(botonLimite); let limiteVisto = '';
const ponCrucero = () => { if (p.mode !== 'car' || !sim.limite) return; sim.crucero = !sim.crucero; toast(sim.crucero ? 'Crucero al límite de la vía. Frena para quitarlo' : 'Crucero quitado'); };
botonLimite.addEventListener('click', () => { ponCrucero(); botonLimite.blur(); });
const botonRadio = document.createElement('button'); botonRadio.id = 'radio'; botonRadio.type = 'button'; botonRadio.className = 'hide'; document.body.append(botonRadio); let radioVista = null;
botonRadio.addEventListener('click', () => { audio(); ajustes.set('radio', juego.cambiaRadio()); botonRadio.blur(); });
const armas = creaArmas({ touch, alCambiar: k => { raton = false; btn.fire = false; if (k !== 'manos' && k !== 'paraguas') sim.susto?.(p.x, p.z, 9); } });
let raton = false, padFire = false; const padAntes = [];
// con raton y teclado no hacen falta los botones tactiles: se quitan y se enseñan las teclas
let timon = 0, zoom = ajustes.get('zoom'), modoAyuda = '';
if (!touch) document.body.classList.add('pc');
addEventListener('wheel', e => { if (!playing || !$('panel').classList.contains('hide') || !$('menu').classList.contains('hide') || e.target !== renderer.domElement) return; zoom = Math.max(.6, Math.min(2.4, zoom * (e.deltaY > 0 ? 1.12 : .89))); ajustes.set('zoom', zoom); }, { passive: true });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; raton = false; voz.ponPtt(false); }); // al cambiar de ventana no se queda una tecla pulsada
const lienzoJuego = renderer.domElement;
// Escape cierra lo que haya abierto y, si no hay nada, abre o cierra el menu
const abierto = id => !$(id).classList.contains('hide');
function escape() {
  if (!playing) return;
  const d = $('diario'); if (d && !d.classList.contains('hide')) return d.classList.add('hide');
  if (abierto('panel')) return $('pc').click();
  if (abierto('bigmap')) return toggleMap();
  $('menu').classList.toggle('hide'); if (abierto('menu')) document.exitPointerLock?.();
}
// con el raton capturado el navegador se queda la tecla Escape: si se pierde la captura sin haber abierto nada, es eso
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing && !document.hidden && document.hasFocus() && !abierto('panel') && !abierto('bigmap')) $('menu').classList.remove('hide'); });
lienzoJuego.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || !playing) return; if (document.pointerLockElement !== lienzoJuego) { const pide = o => lienzoJuego.requestPointerLock?.(o); try { pide({ unadjustedMovement: true })?.catch?.(() => pide()?.catch?.(() => {})); } catch { pide(); } } else if (e.button === 0) { if (armas.abierta) armas.suelta(); else raton = true; } });
addEventListener('pointerup', e => { if (e.pointerType === 'mouse') raton = false; });
addEventListener('mousemove', e => { if (document.pointerLockElement !== lienzoJuego) return; if (armas.abierta) return armas.raton(e.movementX, e.movementY); giraCam.x += e.movementX * .0028; giraCam.y += e.movementY * .0022; lastDrag = performance.now(); });
function mando(dt) {
  padFire = false;
  const g = [...(navigator.getGamepads?.() || [])].find(g => g?.connected && g.mapping === 'standard'); if (!g) return;
  const eje = i => Math.abs(g.axes[i]) > .16 ? g.axes[i] : 0, pulsa = i => g.buttons[i]?.pressed, nuevo = i => pulsa(i) && !padAntes[i];
  if (eje(0) || eje(1)) { inp.x = eje(0); inp.y = -eje(1); }
  if (eje(2) || eje(3)) { camYaw -= eje(2) * dt * 2.8; camPitch = Math.max(-.5, Math.min(1.3, camPitch + eje(3) * dt * 1.8)); lastDrag = performance.now(); }
  inp.gas = inp.gas || pulsa(7); inp.brake = inp.brake || pulsa(6); inp.jump = inp.jump || pulsa(0); inp.run = inp.run || pulsa(1); padFire = pulsa(5);
  if (nuevo(2)) use(); if (nuevo(3)) juego.accion(); if (nuevo(4)) cycleCam(); if (nuevo(12)) armas.guarda(); if (nuevo(15)) armas.elige(ORDEN[(ORDEN.indexOf(armas.actual) + 1) % ORDEN.length]); if (nuevo(8)) toggleMap(); if (nuevo(9)) $('menu').classList.toggle('hide');
  g.buttons.forEach((b, i) => padAntes[i] = b.pressed);
}
function cycleCam() { if (ride) { ride.cam ^= 1; return; } camMode = (camMode + 1) % 3; ajustes.set('cam', camMode); toast(['Cámara al hombro', 'Cámara lejana', 'A pie de calle'][camMode]); if (camMode === 2) { camPitch = 0; camYaw = p.h; } else camPitch = .18; pintaAjustesInicio(); }
let ride = null; const rM = new THREE.Matrix4(), rM2 = new THREE.Matrix4(), rA = new THREE.Vector3(), rB = new THREE.Vector3(), rC = new THREE.Vector3(), rQ = new THREE.Quaternion(), rE = new THREE.Euler(0, 0, 0, 'YXZ');
const reloj = ahoraS;
function bajaRusa() { const r = ride; ride = null; p.x = r.x; p.z = r.z; p.y = r.y; p.v = 0; camYaw = r.yaw; camPitch = .18; }
const mar = creaMar({ scene, M, env, modesta: MODESTA || touch }); sim.mar = mar; MAR.y = mar.altura;
sim.meDan = (c, V, ux, uz) => { if (p.down || p.mode !== 'foot' || p.enCine) return; sonidoGolpe(V); damage(Math.round(Math.min(10, V * 1.3)), c.jugador || '', c.jugador ? c.name : 'Un vecino'); if (c.jugador && !(p.avisaGolpe > T)) { p.avisaGolpe = T + 8; toast(c.name + ' te ha pegado'); } p.encaja = (p.encajaT > T ? p.encaja || 0 : 0) + V; p.encajaT = T + 4; if (p.cuerpo?.guiado && p.encaja < 19) { p.cuerpo.golpea('cabeza', { x: ux * V * 1.5, y: 0, z: uz * V * 1.5 }, { fuerte: false }); p.cuerpo.golpea('pecho', { x: ux * V * 3, y: 0, z: uz * V * 3 }, { fuerte: false }); p.ivx = (p.ivx || 0) + ux * V * .07; p.ivz = (p.ivz || 0) + uz * V * .07; } else { p.encaja = 0; p.derribado = 1.4; p.golpe = { x: ux * 1.2, z: uz * 1.2, salto: 1 }; } };
sim.avisa = t => toast(t); sim.alSubir = () => { camYaw = p.h; };
function use() {
  if (!playing || p.sujeto) return;
  if (p.subida) { if (p.subida.anda) sim.subida.corta(); return; } // aun andando hacia la puerta: se cancela
  if (p.mode === 'copiloto') return void sim.exit(false);
  if (ride) return bajaRusa();
  // de servicio, detener va antes que subirse a un coche
  if (juego.dentro || juego.viajando || juego.vida?.aTiro() || (!p.veh && !sim.findVehicle())) { if (juego.accion() !== undefined || juego.dentro || juego.viajando) return; }
  if (!p.veh && !sim.findVehicle()) { const c = W.rusas && W.rusas.cerca(p.x, p.z); if (c) { ride = { ...W.rusas.sube1(c, reloj()), x: p.x, y: p.y, z: p.z, yaw: camYaw, cam: 0 }; camYaw = 0; camPitch = 0; audio(); toast('¡Agárrate! ' + c.n.split(' - ')[0]); return; } }
  if (p.veh) { if (!sim.exit(false)) toast('Frena para bajar'); }
  else if (sim.enter()) { if (p.veh) camYaw = p.h; audio(); if (p.mode === 'plane') toast('Gas para acelerar. A más de 110 km/h, tira hacia atrás para despegar'); }
}

// ------------------------------------------------------------------ sonido
let calleS = null, ac, engine, egain, hornNodes;
function audio() {
  if (ac) { ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    engine = ac.createOscillator(); engine.type = 'sawtooth'; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    egain = ac.createGain(); egain.gain.value = 0; engine.connect(f).connect(egain).connect(ac.destination); engine.start(); calleS = ambiente(ac, M);
  } catch {}
}
function horn(on) {
  if (!ac) return;
  if (on && !hornNodes && p.veh) { const g = ac.createGain(); g.gain.value = .08; g.connect(ac.destination); hornNodes = [392, 494].map(f => { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(); return o; }); }
  if (!on && hornNodes) { hornNodes.forEach(o => o.stop()); hornNodes = null; }
}
function bang() {
  if (!ac) return;
  const n = ac.sampleRate * .12, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = .25; s.buffer = b; s.connect(g).connect(ac.destination); s.start();
}
function timbreTram() { // doble campanilla metalica clasica de tranvia urbano
  if (!ac || ac.state !== 'running') return;
  const t0 = ac.currentTime;
  for (const off of [0, .24]) {
    for (const [f, a] of [[1046.5, .055], [2093, .025], [3150, .012]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t0 + off); g.gain.linearRampToValueAtTime(a, t0 + off + .008); g.gain.exponentialRampToValueAtTime(.0001, t0 + off + .42);
      o.connect(g).connect(ac.destination); o.start(t0 + off); o.stop(t0 + off + .44);
    }
  }
}
function alertaWaze() { // aviso suave de dos tonos tipo Waze para controles y radares
  if (!ac || ac.state !== 'running') return;
  const t0 = ac.currentTime;
  for (const [off, f] of [[0, 740], [.13, 987.8]]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t0 + off); g.gain.linearRampToValueAtTime(.06, t0 + off + .012); g.gain.exponentialRampToValueAtTime(.0001, t0 + off + .22);
    o.connect(g).connect(ac.destination); o.start(t0 + off); o.stop(t0 + off + .24);
  }
}

// ------------------------------------------------------------------ multijugador
const me = { sh: 0, tg: '', mc: 0, msg: 0, dn: 0, kb: '', kills: 0 };
let voz = null;
const pintaVozUI = (st = {}) => {
  const b = $('bVoz'), bt = $('vozBtn'), act = st.activo ?? (voz ? voz.activo : ajustes.get('voz')), on = !!st.ptt, red = st.red ?? (voz ? voz.soportaRed() : false);
  if (b) {
    b.classList.toggle('on', on && act && red);
    b.classList.toggle('off', !act || !red);
    b.setAttribute('aria-pressed', String(on && act && red));
    const lbl = b.querySelector('span');
    if (lbl) lbl.textContent = !act ? 'Voz off' : on ? (st.estado === 'pidiendo' ? 'Micrófono…' : 'Hablando') : 'Hablar';
  }
  if (bt) bt.textContent = 'Voz: ' + (act ? 'sí' : 'no');
};
let net_t = 0; const net = createNet((m, aviso) => { if (aviso) return toast('Hay una versión nueva del juego: recarga la página'); $('net').textContent = m === 'solo' ? 'Sin conexión: juegas solo' : 'En línea'; $('net').classList.remove('fin'); clearTimeout(net_t); net_t = setTimeout(() => $('net').classList.add('fin'), 9000); voz?.notifica(); });
voz = creaVoz({
  net,
  getAc: solo => { if (!solo) audio(); return ac; },
  p,
  getPos: () => juego.dentro ? camera.position : p,
  getYaw: () => camYaw,
  getDentro: () => juego.dentro?.sala.clave || '',
  toast,
  alEstado: pintaVozUI,
  activoInicial: ajustes.get('voz'),
});
{
  const b = $('bVoz'), bt = $('vozBtn');
  let pttPtr = null;
  const suelta = () => { pttPtr = null; voz.ponPtt(false); };
  b.addEventListener('pointerdown', e => { if (!playing) return; e.preventDefault(); e.stopPropagation(); pttPtr = e.pointerId; b.setPointerCapture?.(e.pointerId); voz.ponPtt(true); });
  b.addEventListener('pointerup', e => { if (pttPtr === e.pointerId || pttPtr !== null) suelta(); });
  b.addEventListener('pointercancel', suelta);
  b.addEventListener('lostpointercapture', () => { if (pttPtr !== null) suelta(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
  bt.addEventListener('click', () => { const next = !voz.activo; ajustes.set('voz', next); voz.ponActivo(next); pintaAjustesInicio(); toast(next ? 'Chat de voz activado' : 'Chat de voz silenciado'); });
  pintaVozUI();
}
const remote = new Map();   // id -> {mesh, tag, ...}
function pintaTag(c, name, hablando) {
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  g.font = '600 30px sans-serif';
  const extra = hablando ? 30 : 0, w = Math.min(250, g.measureText(name).width + 26 + extra);
  g.fillStyle = hablando ? 'rgba(20,120,72,.92)' : 'rgba(8,40,66,.8)';
  g.beginPath(); g.roundRect((256 - w) / 2, 6, w, 44, 22); g.fill();
  if (hablando) {
    g.strokeStyle = '#7dffb3'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#7dffb3'; g.beginPath(); g.arc((256 - w) / 2 + 20, 28, 7, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(name, 128 + extra * .42, 38, 232 - extra);
}
function tagSprite(name) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 56;
  pintaTag(c, name, false);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(3.2, .7, 1); s.userData.canvas = c; s.userData.name = name; s.userData.talk = false;
  scene.add(s); return s;
}
function dropRemote(r) { if (r.mesh) scene.remove(r.mesh); r.tag.removeFromParent(); r.tag.material.map.dispose(); r.tag.material.dispose(); }
const clean = s => String(s ?? '').replace(/[^\p{L}\p{N} _.\-]/gu, '').slice(0, 14) || 'Jugador';
function updateRemote(dt) {
  net.prune();
  const list = [];
  for (const [id, q] of net.peers) {
    const s = q.to; let r = remote.get(id);
    if (!r) { remote.set(id, r = { tag: tagSprite(clean(s.n)), sh: s.sh | 0, go: Array.isArray(s.go) ? [s.go[0] | 0, s.go[1] | 0] : [0, 0], mc: s.mc | 0, dn: s.dn | 0 }); toast(clean(s.n) + ' ha entrado'); }
    const k = Math.min(1, dt * 9), far = Math.hypot(s.x - q.x, s.z - q.z) > 60;
    q.x += (s.x - q.x) * (far ? 1 : k); q.y += ((+s.y || 0) - q.y) * (far ? 1 : k); q.z += (s.z - q.z) * (far ? 1 : k); q.h += angDiff(+s.h || 0, q.h) * k;
    q.m = s.m | 0; q.s = Math.abs(+s.s || 0); q.hp = +s.hp; q.look = s.lk | 0; q.estilo = s.es && typeof s.es === 'object' ? { ...normalizaEstilo(s.es), ...(s.es.uniforme === 1 ? { uniforme: 1 } : {}) } : null; q.phase += q.s * dt * stride(q.s); q.aim = Math.max(0, (q.aim || 0) - dt); q.name = clean(s.n); q.lv = Math.max(1, Math.min(99, s.lv | 0)); q.st = Math.max(0, Math.min(5, s.st | 0));
    q.dentro = String(s.in || '').slice(0, 40);
    if (q.dentro) { const ix = +s.ix || 0, iz = +s.iz || 0, d = Math.hypot(ix - (q.ix ?? ix), iz - (q.iz ?? iz)); q.ix = (q.ix ?? ix) + (ix - (q.ix ?? ix)) * k; q.iz = (q.iz ?? iz) + (iz - (q.iz ?? iz)) * k; q.ih = (q.ih || 0) + angDiff(+s.ih || 0, q.ih || 0) * k; q.iv = Math.min(3, d * 6); q.iphase = (q.iphase || 0) + q.iv * dt * stride(q.iv); q.baila = !!s.bl; q.m = 0; }
    const aqui = !!q.dentro && juego.dentro?.sala.clave === q.dentro, escena = aqui ? juego.dentro.sala.s : scene; if (r.tag.parent !== escena) escena.add(r.tag);
    if (r.tag.userData.talk !== !!q.hablando || r.tag.userData.lv !== q.lv || r.tag.userData.st !== q.st) { r.tag.userData.talk = !!q.hablando; r.tag.userData.lv = q.lv; r.tag.userData.st = q.st; pintaTag(r.tag.userData.canvas, q.name + ' · ' + q.lv + (q.st ? ' ' + '★'.repeat(q.st) : ''), !!q.hablando); r.tag.material.map.needsUpdate = true; }
    const kind = q.m && s.vt !== 'tram' ? ['car', 'boat', 'plane'][q.m - 1] : null;
    const vt = kind === 'car' ? ([...CARTYPES, ...BIKETYPES, 'bus', 'kart'].includes(s.vt) ? s.vt : 'sedan') : kind === 'boat' ? (['lancha', 'velero', 'golondrina', 'moto'].includes(s.vt) ? s.vt : 'lancha') : 'small';
    const sig = kind ? kind + vt + s.vc : '';
    if (r.sig !== sig) {
      if (r.mesh) scene.remove(r.mesh); r.mesh = null; r.sig = sig;
      if (kind) { const v = sim.vehicle(kind, vt, /^#[0-9a-f]{6}$/i.test(s.vc) ? s.vc : '#1b5fa8', q.x, q.z, q.h); sim.loose.pop(); r.mesh = v.mesh; }
    }
    if (r.mesh) { r.mesh.position.set(q.x, q.y, q.z); r.mesh.rotation.set(+s.pt || 0, q.h, +s.rl || 0); }
    q.cae = s.cd === 1; q.vt = vt; q.rl = +s.rl || 0; q.vc = sig && /^#[0-9a-f]{6}$/i.test(s.vc) ? s.vc : '#1b5fa8';
    // de pasajero en el coche de alguien, y avance al subir o bajar
    q.pa = Array.isArray(s.pa) && typeof s.pa[0] === 'string' && s.pa[1] > 0 && s.pa[1] < 5 && q.m === 0 && !q.dentro ? [s.pa[0], s.pa[1] | 0] : null;
    if (Number.isFinite(s.sb)) { const u = Math.max(0, Math.min(1, s.sb)); q.sb = q.sb === undefined ? u : q.sb + (u - q.sb) * Math.min(1, dt * 12); } else q.sb = undefined;
    sim.ajenos.set(id, { q, mesh: kind === 'car' || kind === 'boat' ? r.mesh : null });
    siniestros.compartido.recibe(id, s, kind === 'car' ? r.mesh : null);
    if (aqui) { r.tag.position.set(q.ix, 2.25, q.iz); r.tag.scale.set(1.3, .29, 1); r.tag.visible = true; }
    else { r.tag.position.set(q.x, q.y + (q.m && !(q.m === 1 && esMoto(vt)) ? (vt === 'bus' ? 4.3 : 3.2) : 2.5), q.z); r.tag.scale.set(3.2, .7, 1); r.tag.visible = !q.dentro && Math.hypot(q.x - p.x, q.z - p.z) < 350; }
    if ((s.sh | 0) !== r.sh) { r.sh = s.sh | 0; q.aim = .7; tracer(q.x, q.y + 1.3, q.z, q.h); if (Math.hypot(q.x - p.x, q.z - p.z) < 90) bang(); if (s.tg === net.myId && p.hp > 0) damage(20, id, q.name); }
    // puñetazos de otro jugador: se ve su cuerpo lanzarlos y, si eres tu a quien ha alcanzado, los encajas con el tuyo
    if (Array.isArray(s.go) && s.go.every((v, i) => i === 2 ? typeof v === 'string' : Number.isFinite(v))) { const [n, da, quien, V, ux, uz] = s.go; q.jugador = id;
      if (n !== r.go[0]) { r.go[0] = n; const a = quien === net.myId ? p : sim.ajenos.get(quien)?.q; if (Math.hypot(q.x - p.x, q.z - p.z) < 60) sim.pega(q, a || null, { h: q.h }); }
      if (da !== r.go[1]) { const veces = Math.min(2, Math.max(1, da - r.go[1])); r.go[1] = da; if (quien === net.myId && p.hp > 0 && Math.hypot(s.x - p.x, s.z - p.z) < 5) { const l = Math.hypot(ux, uz) || 1; for (let i = 0; i < veces; i++) sim.meDan(q, Math.max(1, Math.min(8, V)), ux / l, uz / l); } } }
    if ((s.mc | 0) !== r.mc) { r.mc = s.mc | 0; if (PHRASES[s.msg | 0]) toast(q.name + ': ' + PHRASES[s.msg | 0]); }
    if ((s.dn | 0) !== r.dn) { r.dn = s.dn | 0; if (s.kb === net.myId) { me.kills++; toast('Has tumbado a ' + q.name); } }
    list.push(q);
  }
  for (const [id, r] of remote) if (!net.peers.has(id)) { siniestros.compartido.olvida(id); dropRemote(r); remote.delete(id); const o = sim.ajenos.get(id)?.q; if (o?.muneco) { sim.fis?.quitaMuneco(o.muneco); o.muneco = null; } sim.ajenos.delete(id); }
  sim.miId = net.myId; if (p.mode === 'copiloto') { sim.pasoCopiloto(); const a = p.va && sim.ajenos.get(p.va.id)?.mesh; if (a) a.material = camMode === 2 && PLAZAS[p.va.tipo]?.coche ? W.m.cabina : W.m.car; }
  return list;
}
let sendT = 0;
function sendState(dt) {
  if ((sendT -= dt) > 0) return; sendT = .1;
  const n2 = v => Math.round(v * 100) / 100;
  const b = p.subida && !p.subida.anda ? p.subida : null, suyo = b && b.plaza === 0 ? b.v : null, V = p.veh || suyo, o = suyo || p; // subiendo al tuyo, los demas ven ya el coche con la puerta moviendose
  const va = p.va ? [p.va.id, p.va.plaza] : b && !suyo ? [b.v.id, b.plaza] : null;
  net.send({ pv: VERSION, ts: Math.round(ahoraMs()), tf: fuenteHora(), n: myName, lk: p.look, ...(p.muneco ? { cd: 1 } : {}), ...(b ? { sb: n2(b.u) } : {}), ...(va ? { pa: va } : {}), m: suyo ? (suyo.kind === 'boat' ? 2 : 1) : Math.max(0, ['foot', 'car', 'boat', 'plane'].indexOf(p.mode)), vt: V?.type === 'tramc' ? 'tram' : V?.type || '', vc: V?.color || '', x: n2(o.x), y: n2(o.y ?? p.y), z: n2(o.z), h: n2(o.h), pt: n2(p.pitch), rl: n2(p.roll), s: n2(p.v), hp: p.hp | 0, sh: me.sh, tg: me.tg, ...(me.go ? { go: me.go } : {}), mc: me.mc, msg: me.msg, dn: me.dn, kb: me.kb, k: me.kills, ...(p.estilo ? { es: p.estilo } : {}), ...(voz.estaHablando() ? { vz: 1 } : {}), ...juego.red(), ...siniestros.compartido.estado(), ...(juego.estrellas ? { st: juego.estrellas } : {}) });
}

// ------------------------------------------------------------------ combate
const tracers = [];
const tmat = new THREE.LineBasicMaterial({ color: 0xffe08a });
function tracer(x, y, z, h, len = 40) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x + Math.sin(h) * .6, y, z + Math.cos(h) * .6), new THREE.Vector3(x + Math.sin(h) * len, y, z + Math.cos(h) * len)]);
  const l = new THREE.Line(g, tmat); scene.add(l); tracers.push({ l, t: .07 });
}
let cool = 0;
const sonidoGolpe = V => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, ac.currentTime); o.frequency.exponentialRampToValueAtTime(48, ac.currentTime + .09); g.gain.setValueAtTime(Math.min(.35, V * .035), ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .12); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .13); };
function fire() {
  if (p.mode !== 'foot' || ride || cool > 0 || p.hp <= 0 || p.swim || p.sujeto || juego.dentro || armas.abierta) return;
  const A = armas.datos; if (!A.alcance) return; // con las manos vacias un clic no hace nada
  const cuerpo = armas.actual === 'punos'; cool = A.pausa; audio(); if (!cuerpo) { bang(); sim.susto(p.x, p.z); }
  const aim = camYaw; let best = null, bd = A.alcance, tgt = '';
  const test = (x, z, obj, id) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < bd && d > .5 && Math.abs(angDiff(Math.atan2(dx, dz), aim)) < Math.max(A.abre || .5, (cuerpo ? 1 : 1.2) / d)) { bd = d; best = obj; tgt = id || ''; } };
  for (const c of [...sim.peds, ...sim.agentes]) if (!c.down && !c.muneco) test(c.x, c.z, c);
  for (const [id, q] of net.peers) if (q.m === 0 && !q.dentro && q.hp > 0) test(q.x, q.z, q, id);
  const h = best ? Math.atan2(best.x - p.x, best.z - p.z) : aim;
  if (cuerpo) p.h += angDiff(h, p.h) * .6; else p.h = h;
  if (cuerpo) { // un puñetazo: lo lanza el cuerpo; lo que pase depende de a que velocidad llega el puño
    const suyo = tgt ? { x: best.x, z: best.z, y: best.y, cuerpo: best.cuerpo } : best;
    const da = (V, ux, uz) => { sonidoGolpe(V); if (!best) return; if (tgt) { me.go = [me.go?.[0] | 0, (me.go?.[1] | 0) + 1, tgt, Math.round(V * 10) / 10, Math.round(ux * 100) / 100, Math.round(uz * 100) / 100]; best.cuerpo?.golpea?.('cabeza', { x: ux * V * 1.2, y: 0, z: uz * V * 1.2 }, { fuerte: false }); sendT = 0; return; } sim.recibe(best, V, ux, uz, true); sim.mente.pasa('golpe', best.x, best.z, true); if (!best.ladron) juego.delito(best.agente ? 2 : 1, best.agente ? { visto: true } : {}); };
    const lanza = sim.pega(p, suyo, { alDar: da, h }); if (lanza || !p.cuerpo) { me.go = [(me.go?.[0] | 0) + 1, me.go?.[1] | 0, tgt || '', me.go?.[3] || 0, me.go?.[4] || 0, me.go?.[5] || 0]; sendT = 0; }
    if (!lanza && !p.cuerpo && best) da(7, Math.sin(h), Math.cos(h)); // sin motor de fisica
    return;
  }
  p.aim = 1.6; if (best) p.alza = Math.max(-.5, Math.min(.5, Math.atan2(((best.y ?? W.groundY(best.x, best.z)) + 1.2) - (p.y + 1.4), Math.max(1, bd)))); else p.alza = 0;
  p.cuerpo?.apunta?.(h, { alza: p.alza, largo: armas.actual === 'escopeta' }); setTimeout(() => p.cuerpo?.retroceso?.(h, armas.actual === 'escopeta' ? 9 : 3.4), 16);
  me.sh++; me.tg = tgt;
  for (let i = 0; i < A.tiros; i++) { const o = A.tiros > 1 ? (i / (A.tiros - 1) - .5) * A.abre : 0; tracer(p.x, p.y + 1.35, p.z, h + o, best ? bd : A.alcance * .75); }
  if (best && !tgt) { best.down = true; best.muerto = true; best.gone = 0; best.fueJugador = true; best.golpe = { x: Math.sin(h) * 3.6, z: Math.cos(h) * 3.6, up: 4, parte: 'pecho', fuerte: true }; juego.delito(best.agente ? 3 : 2, best.agente ? { visto: true } : { ruido: true }); } else juego.delito(1, { ruido: true });
  siniestros.disparo(p.x, p.y + 1.35, p.z, h, best ? bd : A.alcance * .75);
}
function damage(n, by, name) { if (p.enCine) return;
  p.hp -= n; $('hurt').classList.add('on'); setTimeout(() => $('hurt').classList.remove('on'), 160);
  if (p.hp <= 0) { me.dn++; me.kb = by; toast(name + ' te ha tumbado'); p.down = true; setTimeout(respawn, 2600); }
}
let marcador = null; // HUD (src/hud.js)
function respawn() { p.down = false; p.derribado = 0; p.hp = 100; juego.alHospital(); }

// ------------------------------------------------------------------ interfaz
let toastT;
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }
iniciaPwa({ toast, botones: [$('bInstall'), $('bInstallMenu')] });
const mini = $('mini'), mg = mini.getContext('2d');
function minimap(peers) {
  const S = mini.width, R = p.mode === 'plane' ? 700 : p.mode === 'foot' ? 110 : 190, k = S / 2 / R;
  mg.save(); mg.clearRect(0, 0, S, S); mg.beginPath(); mg.arc(S / 2, S / 2, S / 2, 0, 7); mg.clip();
  mg.fillStyle = '#e9e1cd'; mg.fillRect(0, 0, S, S);
  mg.translate(S / 2, S / 2); mg.rotate(camYaw - Math.PI); mg.scale(k, k); mg.translate(-p.x, -p.z);
  const st = R / 9;
  mg.fillStyle = '#6fbcd6';
  for (let x = Math.floor((p.x - R * 1.5) / st) * st; x < p.x + R * 1.5; x += st) for (let z = Math.floor((p.z - R * 1.5) / st) * st; z < p.z + R * 1.5; z += st) if (M.H(x + st / 2, z + st / 2) < -.3) mg.fillRect(x, z, st + 1, st + 1);
  const done = new Set(); mg.lineCap = 'round';
  const r = Math.ceil(R * 1.4 / 32), ci = Math.floor(p.x / 32), cj = Math.floor(p.z / 32);
  mg.beginPath(); const big = new Path2D();
  for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const s of M.roadGrid.get(key(i, j)) || []) {
    if (done.has(s) || (p.mode === 'plane' && s.e.cls > 4) || s.e.cls > 11) continue; done.add(s);
    const path = s.e.cls <= 4 ? big : mg; path.moveTo(s.ax, s.az); path.lineTo(s.bx, s.bz);
  }
  mg.strokeStyle = '#8d8a84'; mg.lineWidth = 5; mg.stroke(); mg.strokeStyle = '#e08a2e'; mg.lineWidth = 9; mg.stroke(big); juego.mapaMundo(mg, k); limites.dibujaMapa(mg, k, true); niebla.dibuja(mg, CAJA.x0, CAJA.z0, CAJA.x1 - CAJA.x0, CAJA.z1 - CAJA.z0);
  mg.fillStyle = '#e0762a'; for (const h of juego.hogares) { mg.beginPath(); mg.arc(h.x, h.z, 6 / k, 0, 7); mg.fill(); } gps.traza(mg, 7, '#7a2fd0', '#fff');
  if (gps.dest) { mg.fillStyle = '#7a2fd0'; mg.beginPath(); mg.arc(gps.dest.x, gps.dest.z, 7 / k, 0, 7); mg.fill(); }
  for (const q of peers) { mg.fillStyle = '#d62d4f'; mg.beginPath(); mg.arc(q.x, q.z, 5 / k, 0, 7); mg.fill(); }
  // policia: coches (cuadrado que parpadea azul), agentes, controles avisados estilo Waze y radares avisados
  { const azul = performance.now() % 600 < 300 ? '#1d4fd8' : '#39a0ff'; mg.strokeStyle = '#fff'; mg.lineWidth = 1.5 / k;
    // las patrullas a menos de 900 m se ven siempre: las de fuera del radar, en su borde y mas pequenas
    for (const c of juego.policiaMapa || []) { let dx = c.x - p.x, dz = c.z - p.z; const d = Math.hypot(dx, dz); if (d > 900) continue; const fuera = d > R * .88, l = fuera ? 5 / k : 7 / k; if (fuera) { dx *= R * .88 / d; dz *= R * .88 / d; }
      mg.fillStyle = azul; mg.lineWidth = 2 / k; mg.fillRect(p.x + dx - l, p.z + dz - l, 2 * l, 2 * l); mg.strokeRect(p.x + dx - l, p.z + dz - l, 2 * l, 2 * l); }
    for (const a of juego.agentes || []) { mg.fillStyle = '#1d4fd8'; mg.beginPath(); mg.arc(a.x, a.z, 3.5 / k, 0, 7); mg.fill(); mg.stroke(); }
    // controles policiales reportados por conductores (estilo Waze, visibles hasta 500 m en el borde)
    for (const ctl of juego.controlesAvisados || []) {
      let dx = ctl.x - p.x, dz = ctl.z - p.z; const d = Math.hypot(dx, dz); if (d > 500) continue;
      const fuera = d > R * .88, rad = (fuera ? 6.5 : 8.5) / k; if (fuera) { dx *= R * .88 / d; dz *= R * .88 / d; }
      const cx = p.x + dx, cz = p.z + dz;
      mg.fillStyle = '#1b5cf2'; mg.strokeStyle = '#fff'; mg.lineWidth = 2 / k;
      mg.beginPath(); mg.arc(cx, cz, rad, 0, 7); mg.fill(); mg.stroke();
      mg.fillStyle = '#ffd13b'; mg.beginPath(); mg.arc(cx, cz, rad * .36, 0, 7); mg.fill();
    }
    for (const r of radares?.avisados() || []) { if (Math.abs(r.x - p.x) > R * 1.5 || Math.abs(r.z - p.z) > R * 1.5) continue; mg.fillStyle = '#e8342b'; mg.beginPath(); mg.arc(r.x, r.z, 7 / k, 0, 7); mg.fill(); mg.stroke(); mg.fillStyle = '#fff'; mg.fillRect(r.x - 3.5 / k, r.z - 2 / k, 7 / k, 4.5 / k); mg.fillStyle = '#111'; mg.beginPath(); mg.arc(r.x, r.z + .2 / k, 1.6 / k, 0, 7); mg.fill(); } }
  mg.restore();
  mg.save(); mg.translate(S / 2, S / 2); mg.rotate(angDiff(camYaw, p.h)); mg.fillStyle = '#0b5c8c'; mg.strokeStyle = '#fff'; mg.lineWidth = 2.5;
  mg.beginPath(); mg.moveTo(0, -11); mg.lineTo(8, 9); mg.lineTo(0, 4); mg.lineTo(-8, 9); mg.closePath(); mg.stroke(); mg.fill(); mg.restore();
}
// un solo mapa continuo: el GPS lleva por carretera de cualquier punto a cualquier otro
const gps = new Gps(M, scene);
const limites = creaLimites({ scene, M, W, sim, toast, onDetener: () => { if (ride || !playing) return; juego.detenerLimite(); } });
var siniestros = creaSiniestros({ scene, M, W, sim, p, gps, ac: () => ac, delito: (n, o) => juego.delito(n, o), toast: m => toast(m),
  herir: (x, z, r, n) => { if (n !== undefined || (p.mode === 'foot' || p.veh) && Math.hypot(p.x - x, p.z - z) < r) damage(n ?? 60, net.myId, 'El golpe'); } });
const RADIO = { Salou: 950, Cambrils: 1250, Vilafortuny: 950, 'Cap Salou': 1050, 'La Pineda': 950, 'Aeroport de Reus': 1500, PortAventura: 950 };
const niebla = creaNiebla(() => juego?.E, [...PLACES.map(q => [q[0], q[1], q[2], RADIO[q[0]] || 900]), ['Vila-seca', ...geo(41.1106, 1.1450), 1150]], { alDescubrir: (n, k, t) => { if (!playing) return; marcador?.rotulo('ZONA DESCUBIERTA', `${n} · ${k} de ${t}`, 'azul'); juego.aventura?.gana?.(40); } });
const mapa = creaMapa({ niebla, M, W, p, gps, net, PLACES, mundo: (g, m) => { juego.mapaMundo(g, m); limites.dibujaMapa(g, m, false); for (const c of juego.policiaMapa || []) { g.fillStyle = '#1d4fd8'; g.strokeStyle = '#fff'; g.lineWidth = 2 / m; g.fillRect(c.x - 5 / m, c.z - 5 / m, 10 / m, 10 / m); g.strokeRect(c.x - 5 / m, c.z - 5 / m, 10 / m, 10 / m); } for (const r of radares?.avisados() || []) { g.fillStyle = '#e8342b'; g.strokeStyle = '#fff'; g.lineWidth = 2 / m; g.beginPath(); g.arc(r.x, r.z, 7 / m, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(r.x - 3.5 / m, r.z - 2.2 / m, 7 / m, 4.4 / m); } }, iconos: (...a) => juego.mapaIconos(...a), alIr() { toast(p.mode === 'foot' ? 'Ruta marcada: sigue la línea morada' : 'Ruta marcada en el GPS'); } });
const toggleMap = () => mapa.abre();
$('menuClose')?.addEventListener('click', () => $('menu').classList.add('hide'));
$('gpsX').addEventListener('click', () => { gps.quita(); $('gps').classList.add('hide'); });
let guiaT = 0;
sim.patrullas = () => juego?.patrullas || [];
sim.dice = (c, t) => chatter?.dice(c, t);
sim.sirenas = () => [...(sim.mundo?.sirenas() || []), ...(juego?.patrullas || []).filter(c => ['persigue', 'aviso', 'corta', 'bloqueo', 'atiende'].includes(c.modo)), ...siniestros.servicios.activos.filter(a => a.fase === 'va' || a.fase === 'trabaja').map(a => ({ x: a.px, z: a.pz, h: a.h, modo: a.fase === 'va' ? 'aviso' : 'atiende' }))];
const juego = creaJuego({ repara: v => siniestros.dano.repara(v), dana: (v, n) => { v.dano = 0; siniestros.dano.golpe(v, Math.min(1, n), 0, 1); v.dano = n; }, scene, camera, M, W, sim, p, gps, transito, toast, store, geo,
  radioInicial: ajustes.get('radio'), persoInicial: ajustes.get('perso'), alGuardarEstilo: est => ajustes.set('perso', est),
  vista: { get yaw() { return camYaw; }, set yaw(v) { camYaw = v; }, get pitch() { return camPitch; }, set pitch(v) { camPitch = v; }, get modo() { return camMode; }, set modo(v) { camMode = v; } },
  alertaControl: (tipo, k, d) => { alertaWaze(); toast(tipo === 'marcado' ? '👮 Control sin avisar: marcado en el mapa para otros conductores' : `👮 Waze · Control policial avisado a ${Math.max(50, Math.round(d / 50) * 50)} m (${k.votos || 1} conductores)`); },
  net, rotulo: (...a) => marcador?.rotulo(...a), dice: (q, t) => chatter?.dice(q, t), ac: () => ac, hora: () => env.hour, calidad: () => quality, viaja: (vx, vz) => { ride = null; sim.teleport(vx, vz); post.resetAdaptation?.(); } });
{ const extrasJuego = sim.extras; sim.extras = C => { extrasJuego?.(C); if (playing && !juego.dentro) limites.dibujaGente(C, p); }; }
function guia() {
  const ya = performance.now(), dt = Math.min(1, (ya - guiaT) / 1000); guiaT = ya; const r = gps.paso(p, dt), e = $('gps'); e.classList.toggle('hide', !r || !!r.fin); if (!r) return; if (r.fin) { toast('Has llegado: ' + r.fin); gps.quita(); return; }
  const g = r.giro, a = g ? g.g : r.g || 0; $('gpsF').style.transform = `rotate(${Math.max(-115, Math.min(115, -a * 57.3)).toFixed(0)}deg)`;
  $('gpsT').textContent = r.nueva ? 'Recalculando la ruta' : g ? (g.a < 25 ? 'Ahora' : 'A ' + metros(g.a)) + (g.calle ? ' · ' + g.calle : g.g > 0 ? ' · a la izquierda' : ' · a la derecha') : r.recto ? 'En línea recta' : 'Sigue recto hasta el final';
  $('gpsD').textContent = r.nombre + ' · ' + metros(r.queda ?? r.recto) + (r.seg > 45 && p.mode !== 'foot' ? ' · ' + Math.round(r.seg / 60) + ' min' : '');
}

let hudT = 0, street = '', stX = 1e9, stZ = 1e9, stHay = false;
function hud(dt, peers) {
  if ((hudT -= dt) > 0) return; hudT = .12;
  const m = juego.dentro ? 'dentro' : ride ? 'rusa' : p.mode;
  document.body.dataset.mode = m;
  const f = m === 'foot' ? sim.findVehicle() || (W.rusas && W.rusas.cerca(p.x, p.z)) : null; sim.prepara((f?.loose || f?.car || f?.parked)?.type);
  $('bUse').textContent = m === 'foot' ? (f && (f.O || f.T) ? f.n.split(' - ')[0] : 'Subir') : 'Bajar'; $('bUse').classList.toggle('hide', m === 'foot' && !f);
  if (Math.hypot(p.x - stX, p.z - stZ) > 2) { stX = p.x; stZ = p.z; const r = M.nearRoad(p.x, p.z, 25, e => e.name > 0); stHay = !!r; if (r) street = M.names[r.e.name]; }
  let zone = PLACES[0][0], zd = 1e9; for (const q of PLACES) { const d = Math.hypot(q[1] - p.x, q[2] - p.z); if (d < zd) { zd = d; zone = q[0]; } }
  $('street').textContent = juego.dentro ? juego.dentro.sala.nombre : stHay ? street : M.H(p.x, p.z) < -.3 ? 'Mar Mediterrani' : zone; $('zone').textContent = zone;
  $('speed').textContent = m === 'foot' || m === 'dentro' ? '' : m === 'rusa' ? Math.round(p.v * 3.6) + ' km/h · ' + Math.max(0, Math.round(p.y + 1.2 - M.H(p.x, p.z))) + ' m' : Math.round(Math.abs(p.v) * 3.6) + ' km/h' + (m === 'plane' ? ` · ${Math.round(p.y)} m · gas ${Math.round(p.thr * 100)}%` : '');
  const h = env.hour | 0, mn = (env.hour % 1) * 60 | 0; $('clock').textContent = String(h).padStart(2, '0') + ':' + String(mn - mn % 5).padStart(2, '0');
  $('hp').style.width = Math.max(0, p.hp) + '%'; document.body.dataset.sano = p.hp >= 100 ? 'si' : 'no';
  $('count').textContent = (peers.length + 1) + (peers.length ? ' jugadores' : ' jugador') + (me.kills ? ' · ' + me.kills + ' bajas' : '');
  guia(); minimap(peers);
}

// ------------------------------------------------------------------ bucle
let marT = 0, ojoY = 0, paso = 0, fovK = 0, camD = 99;
const camPos = new THREE.Vector3(), tgt = new THREE.Vector3();
let last = performance.now(), T = 0, popT = 0;
// ojos del conductor: [hacia la izquierda, altura, hacia delante]
const OJOS = { bici: [0, 1.66, .08], kart: [0, 1.0, -.25], sedan: [.37, 1.19, -.33], hatch: [.36, 1.2, -.3], suv: [.38, 1.39, -.3], van: [.4, 1.72, .8], sport: [.36, 1.02, -.56], bus: [.78, 2.1, 4.75], moto: [0, 1.48, -.12], vespa: [0, 1.46, -.18], patin: [0, 1.82, -.05], buspas: [-.75, 2.2, .7], tramc: [0, 2.25, 2.9], trampas: [-.8, 2.2, -.6] };
function cameraStep(dt) {
  if (!playing && !window.__foto) {
    // estudio 3D en vivo en la pantalla de inicio: encuadre limpio del personaje en #cpStage
    const ancho = innerWidth >= 820;
    const fovObj = ancho ? (previewClose ? 34 : 40) : (previewClose ? 40 : 48);
    if (Math.abs(camera.fov - fovObj) > .15) { camera.fov += (fovObj - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
    if (camera.near !== .2) { camera.near = .2; camera.updateProjectionMatrix(); }
    const dist = ancho ? (previewClose ? 1.42 : 2.75) : (previewClose ? 1.75 : 3.25);
    const ang = p.h + previewYaw;
    const rx = Math.cos(ang), rz = -Math.sin(ang); // derecha en pantalla
    const halfH = dist * Math.tan(camera.fov * Math.PI / 360);
    const halfW = halfH * camera.aspect;
    const formW = ancho ? Math.min(450, innerWidth * .46) + 26 : 0;
    const sideOff = ancho ? halfW * Math.min(.52, formW / Math.max(1, innerWidth)) : 0;
    const downOff = ancho ? 0 : halfH * (previewClose ? .62 : .58);
    const lookY = p.y + (previewClose ? 1.50 : 1.02) - downOff;
    const camY = p.y + (previewClose ? 1.54 : 1.24) - downOff * .92;
    const tx = p.x - rx * sideOff, tz = p.z - rz * sideOff;
    const cx = tx + Math.sin(ang) * dist, cz = tz + Math.cos(ang) * dist;
    camera.position.set(cx, Math.max(camY, M.H(cx, cz) + .35), cz);
    tgt.set(tx, lookY, tz);
    camera.lookAt(tgt);
    return;
  }
  if (ride) {
    rM.extractBasis(rA, rB, rC); const px = rM.elements;
    if (!ride.cam) { camera.position.set(px[12], px[13], px[14]); rM2.makeBasis(rA.negate(), rB, rC.negate()); rQ.setFromRotationMatrix(rM2); ride.q ? ride.q.slerp(rQ, 1 - Math.exp(-dt * 14)) : ride.q = rQ.clone(); rE.set(-camPitch, camYaw, 0); camera.quaternion.copy(ride.q).multiply(rQ.setFromEuler(rE)); }
    else if (ride.v.T) { const T = ride.v.T; camera.position.set(T.x + 38, px[13] + 5, T.z + 16); camera.lookAt(T.x, px[13], T.z); }
    else { const s = ride.s; W.rusas.pose(ride.v.O, s - 24, rM2, 5); camera.position.setFromMatrixPosition(rM2); camera.lookAt(px[12], px[13], px[14]); }
    return;
  }
  { const n = camMode === 2 || p.mode === 'foot' ? .25 : .6; if (camera.near !== n) { camera.near = n; camera.updateProjectionMatrix(); } } // mas lejos el plano cercano: el suelo lejano no parpadea
  const veh = p.mode !== 'foot', enTram = p.mode === 'car' && p.veh?.type === 'tramc';
  const conRaton = document.pointerLockElement === lienzoJuego; // con raton la camara es tuya: tarda mas en volver y vuelve despacio
  if (veh && performance.now() - lastDrag > (conRaton ? 3500 : 1600) && (Math.abs(p.v) > 1.5 || camMode === 2)) {
    const yawRate = enTram ? (camMode === 2 ? (conRaton ? 2.5 : 4.5) : conRaton ? 1.4 : 2.1) : (camMode === 2 ? (conRaton ? 3 : 9) : conRaton ? 1.8 : 3.2);
    camYaw += angDiff(p.h, camYaw) * Math.min(1, dt * yawRate);
    if (camMode !== 2) camPitch += ((p.mode === 'plane' ? .16 + p.pitch : enTram ? .22 : .16) - camPitch) * dt * 1.5;
  }
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  if (camMode === 2) {
    // en coche se mira desde el asiento del conductor, con su salpicadero y su volante
    const sube = p.muneco ? (q => [q.x, q.y + .1, q.z])(p.muneco.cuerpos.cabeza.translation()) : p.subida && sim.subida.vista(); if (sube) { camera.position.set(sube[0] + fx * .05, sube[1], sube[2] + fz * .05); tgt.set(camera.position.x + fx * Math.cos(camPitch), camera.position.y - Math.sin(camPitch), camera.position.z + fz * Math.cos(camPitch)); camera.lookAt(tgt); return; }
    const sit = p.mode === 'car' ? OJOS[p.veh.ojos || p.veh.type] || OJOS.sedan : p.mode === 'copiloto' ? ojos(p.va.tipo, p.va.plaza) : p.mode === 'boat' ? ojos('b_' + p.veh.type, 0) : null;
    const eye = p.mode === 'foot' ? 1.68 : sit ? sit[1] : p.mode === 'boat' ? 2.4 : 2.0;
    const fwd = sit ? sit[2] : p.mode === 'plane' ? 3.3 : 0;
    let bx = 0, by = 0; if (sit) bx = -sit[0]; ojoY += (p.y - ojoY) * Math.min(1, dt * (Math.abs(p.y - ojoY) > 1.2 ? 60 : 11));
    if (p.mode === 'foot') { // la cabeza sube y baja con cada paso, y un poco de lado a lado
      paso += ((p.swim || p.vy ? 0 : Math.min(1, p.v / 2)) - paso) * Math.min(1, dt * 6); const c = p.phase, k = paso * (p.v > 4 ? .8 : .5);
      by = -Math.abs(Math.sin(c)) * .045 * k + .02 * k + Math.sin(T * 1.3) * .004; bx = Math.sin(c) * .02 * k;
    }
    camera.position.set(p.x + Math.sin(p.h) * fwd - fz * bx, (p.mode === 'foot' ? ojoY : p.y) + eye + by, p.z + Math.cos(p.h) * fwd + fx * bx);
    tgt.set(camera.position.x + fx * Math.cos(camPitch), camera.position.y - Math.sin(camPitch), camera.position.z + fz * Math.cos(camPitch));
    camera.lookAt(tgt);
  } else {
    let dist = [3.3, 9][camMode] * zoom; const om = veh || camMode ? 0 : .42;
    if (enTram) dist = (camMode === 0 ? 11.5 : 17.5) * zoom;
    else {
      if (veh && !camMode) dist = 5.2; if (p.mode === 'copiloto') dist *= p.va.tipo.startsWith('b_') ? 2 : 1.35; if (p.mode === 'car') dist *= esMoto(p.veh.type) ? .85 : p.veh.type === 'bus' ? 2.3 : 1.35; if (p.mode === 'boat') dist = p.veh.type === 'golondrina' ? 28 : dist * 2; if (p.mode === 'plane') dist = dist * 2 + 6;
    }
    if (enTram) tgt.set(p.x - Math.sin(p.h) * 4.5, p.y + 2.55, p.z - Math.cos(p.h) * 4.5);
    else tgt.set(p.x - fz * om, p.y + (veh ? 1.7 : 1.6), p.z + fx * om);
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch) + (camMode ? .12 : .03);
    if (!enTram && M.inBuilding(tgt.x, tgt.z) >= 0) { tgt.x = p.x; tgt.z = p.z; }
    const largoC = Math.hypot(cp, sp), dirC = { x: -fx * cp / largoC, y: sp / largoC, z: -fz * cp / largoC }, propio = p.veh || (p.va && { mesh: sim.ajenos.get(p.va.id)?.mesh });
    const d = camD = ajusta(Math.min(camD, dist * largoC), alcanceCamara({ M, W, sim }, tgt, dirC, dist * largoC, { propio, aPie: !veh, enTram }), dt, enTram); // nada entre la camara y el jugador, ni la camara dentro de nada
    camPos.set(tgt.x + dirC.x * d, tgt.y + dirC.y * d, tgt.z + dirC.z * d);
    camPos.y = Math.max(camPos.y, Math.max(0, M.H(camPos.x, camPos.z)) + (enTram ? 1.2 : .5));
    camera.position.copy(camPos); camera.lookAt(tgt.x + fx * (enTram ? 4 : 2), tgt.y - (enTram ? .35 : 0), tgt.z + fz * (enTram ? 4 : 2));
  }
  if (playing && !window.__foto) {
    const sp = Math.min(1, Math.abs(p.v) / 24);
    const vib = p.mode === 'car' ? sp * .010 : p.mode === 'foot' ? .006 : .004;
    const bx = Math.sin(T * (veh ? 14.3 : 1.15)) * vib;
    const by = Math.sin(T * (veh ? 19.7 : 0.78) + 1.3) * vib * .8;
    camera.position.x -= fz * bx; camera.position.z += fx * bx; camera.position.y += by;
  }
}
if (SIN_GPU && !navigator.webdriver) setTimeout(() => toast('El navegador no usa tu tarjeta gráfica: activa la aceleración por hardware en sus ajustes'), 6000);
const med = creaMedidor(renderer, store, () => ({ calidad: quality, gpu: GPU }));
$('medidorBtn').textContent = 'Medidor: ' + (med.activo ? 'encendido' : 'apagado');
const cargaMs = () => 1.5 + quality * .75; // ms por fotograma para construir zonas nuevas: mas calidad, mas trabajo por fotograma
// ------------------------------------------------------------------ sistemas a paso fijo (ver src/core/nucleo.js)
// Se calculan 60 veces por segundo, sea cual sea la velocidad de la pantalla: el juego se comporta igual en cualquier equipo.
const nucleo = creaNucleo(), cronometro = creaReloj();
nucleo.registra({ name: 'mar', order: 58, step(h, t) { mar.fisica(h, sim, t); } });
let ocupado = false;
// donde estaba el jugador antes del ultimo paso: al dibujar se interpola (a 120 o 144 Hz no va a tirones)
const antes = { x: 0, y: 0, z: 0 };
nucleo.registra({ name: 'antes', order: 1, step() { antes.x = p.x; antes.y = p.y; antes.z = p.z; } });
nucleo.registra({ name: 'jugador', order: 20, step(h) {
  if (playing) mando(h);
  cool -= h;
  if (playing && (btn.fire || keys.KeyF || raton || padFire)) fire();
  if (ride) { const r = W.rusas.viaje(ride, reloj(), rM); if (!r || p.down) bajaRusa(); else { ride.s = r.s; const e = rM.elements; p.x = e[12]; p.y = e[13] - 1.2; p.z = e[14]; p.v = r.v; } }
} });
nucleo.registra({ name: 'juego', order: 30, step(h, t) { sim.hora = env.hour; ocupado = playing && !p.down && !ride && juego.paso(h, t, inp); } });
// autobuses y tranvias de linea: antes que el trafico, que los esquiva
nucleo.registra({ name: 'transito', order: 40, step(h) { transito.update(h, p); } });
nucleo.registra({ name: 'trafico', order: 50, step(h, t) {
  siniestros.antes();
  if (!p.down && !ride && !ocupado) sim.step(h, t, inp, camYaw);
  if (sim.atropellos) { nucleo.eventos.emite('atropello', sim.atropellos); sim.atropellos = 0; }
  if (sim.crash) { sim.crash = false; nucleo.eventos.emite('accidente'); }
  if (sim.bump) { sim.bump = false; nucleo.eventos.emite('golpe'); }
  if (sim.golpeYo) { const g = sim.golpeYo; sim.golpeYo = null; if (!sim.fis) { p.x += Math.sin(g.h) * Math.min(3, g.v * .22); p.z += Math.cos(g.h) * Math.min(3, g.v * .22); M.collide(p, .35); p.vy = 3; } damage(Math.round(g.v * 3.2), '', 'Un coche'); if (p.hp > 0) toast('¡Te han atropellado!'); navigator.vibrate?.(80); }
  if ((popT -= h) < 0) { popT = .17; sim.populate(); }
  sim.stepNPC(h, t);
} });
nucleo.registra({ name: 'limites', order: 55, step(h, t) { if (playing && !juego.dentro && !ride && !juego.viajando) limites.sujeta(p, h, t); } });
const golpesFis = [];
const superficieFis = (x, z) => {
  const c = M.C(x, z);
  if (c === 1) return 'arena';
  const r = M.nearRoad(x, z, 12, e => e.cls < 12);
  if (r) {
    if (r.d <= r.e.hw + .15 && r.e.cls < 11) return 'asfalto';
    if (r.d <= r.e.hw + (W.sidewalkW?.(r.e.cls) || 2.4) + .5 && (M.urban(x, z) || r.e.cls === 11)) return 'acera';
  }
  if (c === 2 || c === 3 || c === 10 || c === 12 || c === 15) return 'hierba';
  if (c === 6 || c === 7 || c === 14 || c === 16) return 'acera';
  return 'tierra';
};
const motorOpts = {
  superficie: superficieFis,
  mojado: () => Math.min(1, Math.max(CLIMA.lluvia || 0, CLIMA.uMojado?.value || 0)),
  onGolpe: ev => { if (golpesFis.length < 16) golpesFis.push(ev); },
};
function drenaGolpesFis() {
  if (!golpesFis.length) return;
  for (let i = 0; i < golpesFis.length; i++) {
    const g = golpesFis[i];
    if (g.parked?.ch && g.parked?.parked && g.mag > .22) {
      const a = g.a?.cuerpo?.linvel?.();
      sim.despiertaAparcado?.(g.parked.ch, g.parked.parked, a?.x || 0, a?.z || 0);
    }
    if (g.mag > .32 && g.a?.cuerpo) {
      const t = g.a.cuerpo.translation();
      siniestros.dano.chispas?.(t.x - (g.dx || 0) * .8, t.y + .15, t.z - (g.dz || 0) * .8, Math.min(8, Math.round(g.mag * 8)), g.dx || 0, g.dz || 0);
    }
  }
  golpesFis.length = 0;
}
// el mundo compartido: despues de simular lo propio se coloca lo que llevan los demas
const mundo = sim.mundo = creaMundoRed({ sim, net, W, M, scene, p, pers: juego.pers, estrellas: () => juego.estrellas, destroz: siniestros.destroz, servicios: siniestros.servicios, yaJuega: () => playing, dentro: () => !!juego.dentro });
nucleo.registra({ name: 'mundo', order: 55, step(h) { mundo.paso(h); } });
nucleo.registra({ name: 'fisica', order: 60, step(h) { sim.fis?.paso(h, sim.loose); drenaGolpesFis(); } });
nucleo.registra({ name: 'danos', order: 80, step(h, t) { siniestros.paso(h, t); if (p.hp > 0 && p.hp < 100 && juego.E.energia > 25) p.hp = Math.min(100, p.hp + h * .6); } });
nucleo.registra({ name: 'red', order: 100, step(h) { if (playing) { sendState(h); mundo.envia(h); if (!juego.dentro) niebla.paso(p.x, p.z, p.mode === 'plane' ? Math.max(0, p.y - M.H(p.x, p.z)) : 0); } } });
nucleo.eventos.on('atropello', n => juego.delito(n));
nucleo.eventos.on('accidente', () => { toast('¡Accidente!'); sim.exit(true); respawn(); });
nucleo.eventos.on('golpe', () => navigator.vibrate?.(40));
let ultimoCrudo = 16; // ms reales del ultimo fotograma
// objetivo: 60 fotogramas por segundo, cambiando solo la resolucion (src/core/resolucion.js)
function ajustaCalidad(dt) {
  if (!playing || document.hidden) return;
  if (resol.mide(dt)) { store.set('sv_esc', resol.paso); ponEscala(); }
  if (quality === 1 && dt < .12) { lentoT = dt * ritmo.fps > 1.33 ? lentoT + dt : Math.max(0, lentoT - dt); rapidoT = dt * ritmo.fps < 1.09 ? rapidoT + dt : 0;
    if (lentoT > 3 && medioEsc > .72) { medioEsc = Math.max(.72, medioEsc - .14); lentoT = 0; ponEscala(); } else if (rapidoT > 25 && medioEsc < 1) { medioEsc = Math.min(1, medioEsc + .14); rapidoT = 0; ponEscala(); } }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!ritmo.toca(now)) return;
  if (ritmo.revisa(resol.paso >= 2 || resol.fijo)) { resol.reinicia(); ponEscala(); }
  if (Math.abs(resol.objetivo - ritmo.fps) > 2) resol.objetivo = ritmo.fps;
  const crudo = now - last; med.empieza(); ultimoCrudo = crudo;
  try { quadro(now); fallos = 0; } catch (e) { repone(e); }
  med.fin(crudo);
}
// si algo falla a mitad de un fotograma la partida no se queda congelada: se suelta lo que estuviera a medias y se sigue
let fallos = 0;
function repone(e) {
  fallos++; const m = String(e?.message || e).slice(0, 160) + ' ' + String(e?.stack || '').split('\n').slice(1, 3).join(' ').replace(/https?:\S*\//g, '').slice(0, 200);
  if (fallos === 1) { console.error(e); store.set('sv_error', JSON.stringify({ t: Date.now(), m, modo: p.mode, sube: !!p.subida, con: p.va?.tipo || p.veh?.type || '' })); }
  const prueba = f => { try { f(); } catch { /* ya estaba roto */ } };
  if (fallos === 3) { prueba(() => cine.salta()); prueba(() => sim.subida.corta()); if (p.mode === 'copiloto') { p.mode = 'foot'; p.va = null; } p.subida = null; prueba(() => sim.agarre.suelta(0)); prueba(() => sim.forcejeo.suelta(0)); }
  if (fallos === 8 && sim.fis) { // el motor de fisica ha quedado inservible: se estrena otro y todo vuelve a tomar cuerpo
    const viejos = new Set([p, ...sim.peds, ...sim.agentes, ...[...sim.ajenos.values()].map(o => o.q)]); for (const c of viejos) { c.cuerpo = null; c.muneco = null; } for (const v of [...sim.loose, ...sim.traffic, ...(p.veh ? [p.veh] : []), ...(sim.patrullas?.() || [])]) { v.fis = null; v.vuela = null; } sim.cuerpos = []; sim.cuerpos_ = []; sim.munecos = []; sim.volando = []; sim._cajenos = []; sim.yo = null; p.derribado = 0;
    sim.fis = null; prueba(() => { sim.fis = creaMotor(RAPIER, M, (x, z) => W.near(x, z), (x, z, ya) => W.groundY(x, z, null, ya), motorOpts); });
  }
  if (fallos === 120) prueba(() => { juego.guarda(); sessionStorage.setItem('sv_vuelve', '1'); location.reload(); });
}
// la grafica del movil puede quedarse sin memoria: se guarda y se vuelve a entrar donde estabas
lienzoJuego.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!playing) return; store.set('sv_error', JSON.stringify({ t: Date.now(), m: 'webglcontextlost', modo: p.mode })); setTimeout(() => { try { juego.guarda(); sessionStorage.setItem('sv_vuelve', '1'); } catch { /* sin sitio */ } location.reload(); }, 400); });
function quadro(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), ky = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  suavizaCam(Math.min(.05, dt)); p.miraCam = camYaw;
  inp.x = kx || jx; inp.y = ky || jy;
  inp.gas = btn.gas || (p.mode === 'plane' && keys.ShiftLeft); inp.brake = btn.brake || (p.mode === 'plane' && keys.ControlLeft);
  inp.jump = btn.jump || btn.drift || keys.Space; inp.run = keys.ShiftLeft || keys.ShiftRight || mayus || btn.run;
  inp.trote = !touch && !(keys.AltLeft || keys.AltRight); // con teclado se trota; Alt para andar
  if (!touch) {
    timon = volante(timon, kx, dt); if (p.mode === 'car' && (kx || timon)) inp.x = timon;
    // dos ruedas con teclas: menos giro cuanto mas rapido y, si no se gira, sigue sola la calle
    if (p.mode === 'car' && esMoto(p.veh?.type)) {
      inp.x = timon / (1 + Math.abs(p.v) / 14);
      if (!kx && p.v > 2) { const r = M.nearRoad(p.x, p.z, 8, q => q.cls < 10), a = r && M.nearRoad(p.x + Math.sin(p.h) * 5, p.z + Math.cos(p.h) * 5, 8, q => q === r.e);
        if (a) { const d = angDiff(Math.atan2(a.x - r.x, a.z - r.z), p.h); if (Math.abs(d) < .6 && Math.hypot(a.x - r.x, a.z - r.z) > 2) inp.x = -Math.max(-.35, Math.min(.35, d * 1.1)); } }
    }
    const t = !ajustes.get('teclas') || !playing ? '' : p.mode;
    if (t !== modoAyuda) { modoAyuda = t; const e = $('teclas'); e.innerHTML = t ? ayuda(t) : ''; e.classList.toggle('hide', !t); }
  }
  if (!playing) { if (!previewDrag && performance.now() > previewIdle) previewYaw += dt * .18; inp.x = inp.y = 0; }
  if (cine.activa) { inp.x = inp.y = 0; inp.gas = inp.jump = inp.run = false; inp.brake = p.mode === 'car'; }
  cine.paso(dt);
  const tSim = med.tiempo();
  cronometro.avanza(dt, (h, t) => nucleo.paso(h, t));
  med.marca('sim', tSim);
  T = cronometro.tiempo; // el tiempo de juego es el de la simulacion: visual y logica usan el mismo
  W.update(p.x, p.z, cargaMs(), (p.mode === 'plane' || ride) && p.y > 60, p.mode === 'plane' && p.y > 25, camera); // presupuesto de milisegundos por fotograma
  const peers = updateRemote(dt);
  voz.update(dt, peers);
  { const a = sim.agarre.activo || (sim.forcejeo.activo?.fase === 'suelo' ? sim.forcejeo.activo : null) || sim.disco, e = $('forcejeo'); if (e.classList.contains('hide') !== !a) e.classList.toggle('hide', !a);
    if (a) { const t = a.enCoche ? '¡Te están sacando del coche! Acelera' : touch ? '¡Te agarran! Toca Saltar muchas veces' : '¡Te agarran! Pulsa Espacio muchas veces'; if (e.firstChild.textContent !== t) e.firstChild.textContent = t; e.lastChild.style.width = Math.round((a.enCoche ? 0 : Math.min(1, a.fuerza)) * 100) + '%'; } }
  if (juego.dentro) { // dentro de casa o de una discoteca se dibuja esa sala y no la calle
    const sala = juego.pinta(dt, T, inp, peers);
    if (egain) egain.gain.value = 0; if (calleS && playing) calleS.update(dt, { p, sim, yaw: camYaw, noche: env.night, dentro: true });
    hornero?.apaga(); tiempo?.calla(); post.render(sala, camera, .7, 0); juego.despues(dt, T); hud(dt, peers); return;
  }
  let real = null; if (playing && !ride && p.mode !== 'copiloto' && Math.hypot(p.x - antes.x, p.z - antes.z) < 3) { const a = cronometro.alfa; real = [p.x, p.y, p.z]; p.x = antes.x + (p.x - antes.x) * a; p.y = antes.y + (p.y - antes.y) * a; p.z = antes.z + (p.z - antes.z) * a; p.veh?.mesh.position.set(p.x, p.y, p.z); }
  if (playing) { const cd = sim._camDir || (sim._camDir = { x: 0, z: 1 }); cd.x = Math.sin(camYaw); cd.z = Math.cos(camYaw); }
  sim.drawPeople(peers, playing && (camMode === 2 || !!ride), camera.position, camera);
  p.armado = p.mode === 'foot' && armas.actual !== 'manos' && armas.actual !== 'paraguas'; p.arma = p.mode === 'foot' ? armas.actual : '';
  (chatter || (chatter = createChatter(camera, $('chatter'), habla))).update(dt, sim.peds, p, c => c.beach ? M.H(c.x, c.z) : W.groundY_(c), { hora: env.hour ?? 12, lluvia: (tiempo?.lluvia || 0) > .3, tormenta: (tiempo?.lluvia || 0) > .6, nubes: tiempo?.nubes || 0, playa: !!M.playa(p.x, p.z), memoria: look => sim.mente?.memoriaDe?.(look) });
  if (playing) { const k = p.mode === 'foot' ? (p.v > 5 && camMode !== 2 ? 3 : 0) : Math.min(5, Math.abs(p.v) * .16); /* abrir mucho el angulo hacia que el cielo pareciera moverse */ if (Math.abs(k - fovK) > .02) { fovK += (k - fovK) * Math.min(1, dt * 4); camera.fov = fovBase + fovK; camera.updateProjectionMatrix(); } }
  if (p.veh && p.mode === 'car' && !esMoto(p.veh.type) && p.veh.type !== 'kart') p.veh.mesh.material = camMode === 2 ? W.m.cabina : W.m.car;
  if (!cine.camara(camera, T)) cameraStep(dt); else fovK = 9; if (window.__foto) { const f = window.__foto; camera.position.set(f[0], f[1], f[2]); camera.lookAt(f[3], f[4], f[5]); if (camera.fov !== f[6]) { camera.fov = f[6]; camera.updateProjectionMatrix(); } }
  env.set(autoHour()); W.setNight(Math.max(env.night, (tiempo?.lluvia || 0) * .55)); for (let i = 0; i < 2; i++) W.m.car[i].envMapIntensity = W.m.cabina[i].envMapIntensity = (i ? 1.6 : 1.15) * (1 - env.night * .8); W.m.boat.envMapIntensity = 1 - env.night * .8;
  const high = Math.max(0, camera.position.y - 40);
  W.alto = camera.position.y - M.H(camera.position.x, camera.position.z);
  const volando = p.mode === 'plane' && p.y > 25;
  const fogFar = (W.aire || volando ? 13 : W.R + (quality === 0 ? 1.85 : 3.0)) * 256 + high * 5;
  alcance(volando, fogFar);
  (tiempo ||= creaTiempo(scene, M)).paso(env, dt, ac, camera);
  scene.fog.density = 1.9 / Math.max(120, fogFar * (1 - .74 * tiempo.lluvia));
  if (!post.enabled) renderer.toneMappingExposure = .84 + env.night * .14;
  W.imp.luz.value.setScalar((1 - .35 * tiempo.nubes) * Math.max(.14, 1 - env.night * .86));
  // las sombras solares solo se recalculan de dia (a medianoche el sol no proyecta nada y ahorra toda una pasada de escena)
  renderer.shadowMap.autoUpdate = false;
  const haySol = sun.castShadow && sun.intensity > .05;
  const cadaSombra = quality === 3 ? (resol.paso === 0 && !MODESTA ? 2 : 3) : (ligero || quality <= 1 || Math.abs(p.v || 0) < 1.5) ? 4 : 3;
  renderer.shadowMap.needsUpdate = haySol && (fotograma = (fotograma + 1) % cadaSombra) === 1;
  // sombras centradas delante del jugador, ancladas a texel
  const tex = 2 * sun.shadow.camera.right / sun.shadow.mapSize.x * 2;
  // alto rango dinamico: sol mucho mas fuerte que el cielo, y la exposicion se adapta (solo con postproceso)
  if (post.enabled) { sun.intensity *= 1 - .04 * (1 - env.night); env.hemi.intensity *= 1 + (quality >= 2 ? .95 : .82) * (1 - env.night * .75); } // luz del cielo y rebotada: la sombra no es negra
  const lejos = sun.shadow.camera.right * .55, sx = Math.round((p.x + Math.sin(camYaw) * lejos) / tex) * tex, sz = Math.round((p.z + Math.cos(camYaw) * lejos) / tex) * tex;
  sun.target.position.set(sx, p.y, sz); sun.position.set(sx + sunDir.x * 220, p.y + sunDir.y * 220, sz + sunDir.z * 220);
  puertos(camera.position.x, camera.position.z, T);
  (hornero ||= creaHornero(renderer, M, touch)).paso(p.x, p.z, sunDir, quality, W.aire, Math.min(1, env.night + .9 * (1 - CLIMA.sol)));
  const densa = quality === 3 && gfx.hierba;
  if (densa && !cesped) cesped = new Hierba(scene, M, W, 200, .3); // hasta 30 m alrededor, solo en ultra
  hierba.update(camera.position.x, camera.position.y, camera.position.z, T, !densa && quality > 0 && p.mode !== 'plane', quality > 0);
  { const van = densa && !touch && p.mode !== 'plane', H = cesped; if (van && H) { manto ||= new Map(); let q = manto.get(H); if (!q) manto.set(H, q = creaCesped3D({ scene, M, hierba: H, capas: MODESTA ? 6 : 8 })); for (const [k, o] of manto) o.update(camera.position.x, camera.position.y, camera.position.z, T, k === H); } else if (manto) for (const o of manto.values()) o.malla.visible = false; }
  cesped?.update(camera.position.x, camera.position.y, camera.position.z, T, densa && p.mode !== 'plane', true);
  matas.update(camera.position.x, camera.position.y, camera.position.z, T, quality > 0 && !ligero && p.mode !== 'plane'); // impostores cercanos-medios (~73 m)
  pradera.update(camera.position.x, camera.position.y, camera.position.z, T, quality >= 2 && !ligero && p.mode !== 'plane'); // anillo impostor de pradera lejana (~190 m)
  env.follow(camera, T, quality, MODESTA);
  detalles(camera.position.x, camera.position.z, quality > 0 && p.mode !== 'plane' && camera.position.y - M.H(camera.position.x, camera.position.z) < 25);
  (charcos ||= creaCharcos(M)).paso(p.x, p.z);
  if (playing && juego.patrullas) { sim.radares = radares ||= creaRadares({ scene, M, sim, material: W.m, toast, multa: n => juego.multaRadar(n) }); radares.paso(p, p.mode === 'car' && !juego.dentro); }
  (farolas ||= creaFarolas(W))(p.x, p.z, W.uNight.value);
  if (playing && sim.crowd?.street) { sim.canis = canis ||= creaCanis({ scene, M, sim, centro: geo(41.0700, 1.0945), glow: W.m.pool.map }); canis.paso(dt, p, T); }
  for (let i = tracers.length - 1; i >= 0; i--) if ((tracers[i].t -= dt) < 0) { scene.remove(tracers[i].l); tracers[i].l.geometry.dispose(); tracers.splice(i, 1); }
  if (egain) { const on = playing && (p.veh || ride) && p.veh?.type !== 'bici'; egain.gain.value = on ? (p.mode === 'plane' ? .05 : ride ? .015 + p.v * .001 : .025) : 0; if (on) { const t = p.veh?.type, electrico = t === 'patin' || t === 'tramc'; engine.type = electrico ? 'sine' : 'sawtooth'; if (electrico) egain.gain.value = .004 + Math.abs(p.v) * .001; engine.frequency.value = p.mode === 'plane' ? 60 + p.thr * 120 : electrico ? 320 + Math.abs(p.v) * 70 : (esMoto(t) ? 70 : 45) + (Math.abs(p.v) % (esMoto(t) ? 11 : 14)) * (esMoto(t) ? 9 : 6) + Math.abs(p.v) * 1.3; } }
  if (calleS && playing) calleS.update(dt, { p, sim, yaw: camYaw, noche: env.night, dentro: p.mode === 'car' || p.mode === 'plane' || !!ride });
  const tD = med.tiempo();
  mar.dibuja(camera, T); if ((marT -= dt) < 0) { marT = .5; post.mar = quality >= 2 && !touch && mar.cerca(camera.position.x, camera.position.z) && camera.position.y < 60; }
  { const dentroCoche = camMode === 2 && !ride && (p.mode === 'car' && !esMoto(p.veh.type) && p.veh.type !== 'kart' || p.mode === 'copiloto' && !p.va.tipo.startsWith('b_') && !esMoto(p.va.tipo)), quiere = quality === 0 ? 0 : tiempo.lluvia * (dentroCoche ? 1 : camera.position.y < 80 ? .34 : .5); post.limpia = dentroCoche && tiempo.lluvia > .08; post.lente = (post.lente || 0) + (quiere - (post.lente || 0)) * Math.min(1, dt * 1.5); }
  post.render(scene, camera, env.night, Math.max(0, 1 - Math.abs(env.hour - 18.6) / 2.6), T);
  med.marca('dibujo', tD);
  { const r = playing && p.mode === 'car' && !juego.dentro && p.veh?.type !== 'kart' ? juego.radio : null; if (r !== radioVista) { radioVista = r; botonRadio.classList.toggle('hide', r === null); botonRadio.textContent = '📻 ' + (r || 'Radio') + (touch ? '' : ' · N'); } }
  { const l = playing && p.mode === 'car' && !juego.dentro ? sim.limite : null, t = l ? l + (sim.crucero ? 'on' : '') : '';
    if (t !== limiteVisto) { limiteVisto = t; botonLimite.classList.toggle('hide', !l); botonLimite.classList.toggle('on', !!sim.crucero); if (l) botonLimite.innerHTML = `<b>${l}</b>${sim.crucero ? 'Crucero puesto' : 'Ir al límite'}${touch ? '' : ' · L'}`; } }
  if (real) [p.x, p.y, p.z] = real;
  if (playing) juego.despues(dt, T);
  hud(dt, peers);
  ajustaCalidad(Math.min(.25, ultimoCrudo / 1000));
}

// ------------------------------------------------------------------ inicio: Estudio 3D de personaje y ajustes persistentes
let myName = ajustes.get('name') || '';
$('name').value = myName;
$('name').addEventListener('input', () => { myName = clean($('name').value); ajustes.set('name', $('name').value.trim() ? myName : ''); });
{
  let filtroGen = 'all'; // 'all' | 'f' | 'm'
  const streetModels = () => sim.crowd?.street || [];
  const modelosFiltrados = () => {
    const list = streetModels();
    if (!list.length) return Array.from({ length: 20 }, (_, i) => i);
    const out = [];
    for (let i = 0; i < list.length; i++) {
      if (filtroGen === 'f' && !list[i].fem) continue;
      if (filtroGen === 'm' && list[i].fem) continue;
      out.push(i);
    }
    return out.length ? out : list.map((_, i) => i);
  };
  const setClose = v => {
    previewClose = !!v;
    const z = $('cpZoomBtn');
    if (z) { z.textContent = previewClose ? 'Cuerpo' : 'Rostro'; z.classList.toggle('on', previewClose); }
  };
  const guardaChar = est => { juego.guardaEstilo(est); ajustes.set('perso', juego.E.perso); pintaChar(); };

  // giradiscos 3D en vivo en #cpStage
  const stage = $('cpStage');
  if (stage) {
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      previewDrag = { id: e.pointerId, x: e.clientX };
      previewIdle = performance.now() + 7000;
      stage.setPointerCapture?.(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      if (!previewDrag || previewDrag.id !== e.pointerId) return;
      previewYaw += (e.clientX - previewDrag.x) * .011;
      previewDrag.x = e.clientX;
      previewIdle = performance.now() + 7000;
    });
    const finDrag = e => { if (previewDrag?.id === e.pointerId) previewDrag = null; };
    stage.addEventListener('pointerup', finDrag);
    stage.addEventListener('pointercancel', finDrag);
  }
  $('cpSpinL')?.addEventListener('click', () => { previewYaw -= .55; previewIdle = performance.now() + 7000; });
  $('cpSpinR')?.addEventListener('click', () => { previewYaw += .55; previewIdle = performance.now() + 7000; });
  $('cpZoomBtn')?.addEventListener('click', () => setClose(!previewClose));

  // pestañas del estudio
  const tabBtns = [...document.querySelectorAll('.cpTabs button[data-tab]')];
  const panes = [...document.querySelectorAll('.cpPane[data-pane]')];
  const abreTab = tab => {
    for (const b of tabBtns) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    for (const pn of panes) pn.hidden = pn.dataset.pane !== tab;
    if (tab === 'pelo') setClose(true);
    else if (tab === 'ropa' || tab === 'perfil') setClose(false);
    if (tab === 'ajustes') pintaAjustesInicio();
  };
  for (const b of tabBtns) b.addEventListener('click', () => abreTab(b.dataset.tab));

  // presets rápidos + aleatorio
  let randSem = (Date.now() ^ (p.look * 997)) & 0xffffff;
  const pintaPresets = est => {
    const box = $('cpPresets'); if (!box) return;
    box.textContent = '';
    for (const pr of PRESETS_PERSONAJE) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = pr.nombre;
      const eq = Object.keys(pr.estilo).every(k => est[k] === pr.estilo[k]);
      b.classList.toggle('on', eq);
      b.onclick = () => { filtroGen = 'all'; guardaChar(pr.estilo); };
      box.append(b);
    }
    const rndBtn = document.createElement('button');
    rndBtn.type = 'button'; rndBtn.id = 'cpRand'; rndBtn.textContent = '🎲 Aleatorio';
    rndBtn.onclick = () => {
      const pool = modelosFiltrados();
      const alt = estiloAleatorio(++randSem, Math.max(1, streetModels().length || 20));
      const look = pool[alt.look % pool.length];
      const esMujer = !!streetModels()[look]?.fem;
      guardaChar({ ...alt, look, barba: esMujer ? 'ninguna' : alt.barba });
    };
    box.append(rndBtn);
  };

  const pintaChar = () => {
    const est = normalizaEstilo(juego.E.perso);
    const list = streetModels(), total = Math.max(1, list.length || 20), idx = est.look % total;
    const pool = modelosFiltrados(), pos = Math.max(0, pool.indexOf(idx));
    const esMujer = !!list[idx]?.fem;
    $('cpGenAll')?.classList.toggle('on', filtroGen === 'all');
    $('cpGenF')?.classList.toggle('on', filtroGen === 'f');
    $('cpGenM')?.classList.toggle('on', filtroGen === 'm');
    const v = $('cpVal'), pv = $('cpPeloV'), gv = $('cpGorraV'), bv = $('cpBolsoV'), ro = $('cpRopa'), cp = $('cpColorPelo'), bb = $('cpBarbas'), res = $('cpResumen');
    if (v) v.textContent = (filtroGen === 'f' ? 'Mujer ' : filtroGen === 'm' ? 'Hombre ' : (esMujer ? 'Mujer #' : 'Hombre #')) + (filtroGen === 'all' ? `${idx + 1}/${total}` : `${pos + 1}/${pool.length}`);
    if (pv) pv.textContent = etiquetaLista(PELOS, est.pelo);
    if (gv) gv.textContent = etiquetaLista(GORRAS, est.gorra);
    if (bv) bv.textContent = etiquetaLista(BOLSOS, est.bolso);
    if (res) {
      const piezas = [etiquetaLista(PELOS, est.pelo), etiquetaLista(ROPA, est.ropa)];
      if (est.gorra) piezas.push('Gorra ' + etiquetaLista(GORRAS, est.gorra).toLowerCase());
      if (est.bolso) piezas.push('Bolso ' + etiquetaLista(BOLSOS, est.bolso).toLowerCase());
      if (est.barba !== 'ninguna') piezas.push(etiquetaLista(BARBAS, est.barba));
      res.textContent = piezas.join(' · ');
    }
    if (ro) {
      ro.textContent = '';
      for (const [hex, nom] of ROPA) {
        const sw = document.createElement('button');
        sw.type = 'button'; sw.className = 'cpSwMini' + (est.ropa === hex ? ' on' : '');
        sw.style.background = hex; sw.title = nom; sw.setAttribute('aria-label', nom);
        sw.onclick = () => guardaChar({ ...est, ropa: hex });
        ro.append(sw);
      }
    }
    if (cp) {
      cp.textContent = '';
      for (const [hex, nom] of COLORES_PELO) {
        const sw = document.createElement('button');
        sw.type = 'button'; sw.className = 'cpSwMini' + (est.colorPelo === hex ? ' on' : '');
        sw.style.background = hex; sw.title = nom; sw.setAttribute('aria-label', nom);
        sw.onclick = () => guardaChar({ ...est, colorPelo: hex });
        cp.append(sw);
      }
    }
    if (bb) {
      bb.textContent = '';
      for (const [id, nom] of BARBAS) {
        const bt = document.createElement('button');
        bt.type = 'button'; bt.textContent = nom; bt.classList.toggle('on', est.barba === id);
        bt.onclick = () => guardaChar({ ...est, barba: id });
        bb.append(bt);
      }
    }
    pintaPresets(est);
  };

  const stepLook = d => {
    const est = normalizaEstilo(juego.E.perso), list = streetModels(), total = Math.max(1, list.length || 20);
    const pool = modelosFiltrados(), cur = pool.indexOf(est.look % total);
    const next = pool[(Math.max(0, cur) + d + pool.length) % pool.length];
    const esMujer = !!list[next]?.fem;
    guardaChar({ ...est, look: next, barba: esMujer ? 'ninguna' : est.barba });
  };
  const ponFiltro = g => {
    filtroGen = g;
    const est = normalizaEstilo(juego.E.perso), list = streetModels(), total = Math.max(1, list.length || 20);
    const pool = modelosFiltrados();
    if (!pool.includes(est.look % total)) {
      const next = pool[0], esMujer = !!list[next]?.fem;
      guardaChar({ ...est, look: next, barba: esMujer ? 'ninguna' : est.barba });
    } else pintaChar();
  };
  const stepLista = (campo, L, d) => {
    const est = normalizaEstilo(juego.E.perso), i = Math.max(0, L.findIndex(x => x[0] === est[campo]));
    guardaChar({ ...est, [campo]: L[(i + d + L.length) % L.length][0] });
  };
  $('cpGenAll')?.addEventListener('click', () => ponFiltro('all'));
  $('cpGenF')?.addEventListener('click', () => ponFiltro('f'));
  $('cpGenM')?.addEventListener('click', () => ponFiltro('m'));
  $('cpPrev')?.addEventListener('click', () => stepLook(-1));
  $('cpNext')?.addEventListener('click', () => stepLook(1));
  $('cpPeloP')?.addEventListener('click', () => stepLista('pelo', PELOS, -1));
  $('cpPeloN')?.addEventListener('click', () => stepLista('pelo', PELOS, 1));
  $('cpGorraP')?.addEventListener('click', () => stepLista('gorra', GORRAS, -1));
  $('cpGorraN')?.addEventListener('click', () => stepLista('gorra', GORRAS, 1));
  $('cpBolsoP')?.addEventListener('click', () => stepLista('bolso', BOLSOS, -1));
  $('cpBolsoN')?.addEventListener('click', () => stepLista('bolso', BOLSOS, 1));

  // ajustes persistentes en la pestaña Ajustes del menú de inicio
  pintaAjustesInicio = () => {
    const box = $('cpAjustes'); if (!box) return;
    box.textContent = '';
    const qNom = ['Bajos', 'Medios', 'Altos', 'Ultra'][quality] || 'Medios';
    const camNom = ['Hombro', 'Lejana', '1ª pers.'][camMode] || '1ª pers.';
    const fpsNom = { auto: 'Auto', 30: '30 fps', 60: '60 fps', pantalla: 'Pantalla' }[ritmo.modo] || 'Auto';
    const items = [
      ['Gráficos: ' + qNom, quality >= 2, () => setQuality((quality + 1) % (touch ? 3 : 4), true)],
      ['Color: ' + COLOR_MODES[post.vice | 0], (post.vice | 0) > 0, () => { const m = ((post.vice | 0) + 1) % COLOR_MODES.length; ajustes.set('color', m); ponColor(m); pintaAjustesInicio(); }],
      ['Cámara: ' + camNom, camMode !== 2, () => { camMode = (camMode + 1) % 3; ajustes.set('cam', camMode); pintaAjustesInicio(); }],
      ['Límite: ' + fpsNom, ritmo.modo !== 'auto', () => { ritmo.pon(LIMITES[(LIMITES.indexOf(ritmo.modo) + 1) % LIMITES.length]); ajustes.set('fps', ritmo.modo); resol.objetivo = ritmo.fps; resol.reinicia(); ponEscala(); pintaFpsMenu(); pintaAjustesInicio(); }],
      ['Voces NPC: ' + (habla.activa ? 'sí' : 'no'), habla.activa, () => { habla.activa = !habla.activa; ajustes.set('habla', habla.activa); ponHabla(); pintaAjustesInicio(); }],
      ['Chat voz: ' + (voz.activo ? 'sí' : 'no'), voz.activo, () => { const next = !voz.activo; ajustes.set('voz', next); voz.ponActivo(next); pintaAjustesInicio(); }],
      ['Medidor FPS: ' + (med.activo ? 'sí' : 'no'), med.activo, () => { med.alterna(); ajustes.set('medidor', med.activo); $('medidorBtn').textContent = 'Medidor: ' + (med.activo ? 'encendido' : 'apagado'); pintaAjustesInicio(); }],
      ['Música menú: ' + (ajustes.get('jazz') ? 'sí' : 'no'), ajustes.get('jazz'), () => { $('jazz')?.click(); }],
    ];
    for (const [label, on, fn] of items) {
      const bt = document.createElement('button');
      bt.type = 'button'; bt.textContent = label; bt.classList.toggle('on', !!on);
      bt.onclick = fn;
      box.append(bt);
    }
  };
  $('jazz')?.addEventListener('click', () => {
    setTimeout(() => { ajustes.set('jazz', store.get('sv_jazz') !== '0'); pintaAjustesInicio(); }, 0);
  });
  $('cpResetSet')?.addEventListener('click', () => {
    const keepName = ajustes.get('name'), keepPerso = ajustes.get('perso'), keepSpawn = ajustes.get('spawn');
    ajustes.restablece();
    if (keepName) ajustes.set('name', keepName);
    ajustes.set('perso', keepPerso);
    if (keepSpawn) ajustes.set('spawn', keepSpawn);
    Object.assign(gfx, ajustes.get('gfx'));
    for (const fn of refrescaGfxMenu) fn();
    ritmo.pon(ajustes.get('fps')); resol.objetivo = ritmo.fps; resol.reinicia(); pintaFpsMenu();
    camMode = ajustes.get('cam'); zoom = ajustes.get('zoom');
    ponColor(ajustes.get('color'));
    habla.activa = ajustes.get('habla'); ponHabla();
    voz.ponActivo(ajustes.get('voz'));
    if (med.activo !== ajustes.get('medidor')) { med.alterna(); $('medidorBtn').textContent = 'Medidor: ' + (med.activo ? 'encendido' : 'apagado'); }
    setQuality(ajustes.get('quality'), true);
    pintaAjustesInicio();
    toast('Ajustes restablecidos a los valores recomendados');
  });
  pintaChar();
  pintaAjustesInicio();
}
// sin teletransportes: quien ya ha jugado aparece donde lo dejo; el punto de salida se elige solo la primera vez
const guardada = juego.E.pos;
// en cada casa (la tuya, la de cada pueblo y las que compres) se puede aparecer; quien ya jugaba, por defecto sigue donde estaba
const casas = juego.hogares.map(h => [h === juego.hogar ? 'Tu casa' : 'Casa en ' + (h.n === 'Salou' && h.calle ? h.calle : h.n), h.x, h.z, h]);
const SALIDAS = guardada ? [['guardada', guardada[0], guardada[1], null, 'Donde lo dejaste'], ...casas] : [...casas, ...PLACES];
if (guardada) $('lbl').textContent = '¿Dónde apareces?';
if (!guardada) { $('lbl').classList.add('hide'); $('spawns').classList.add('hide'); } // la primera vez se empieza donde empieza la historia
const spawnPref = guardada ? ajustes.get('spawn') : '';
let start = (spawnPref && SALIDAS.find(q => q[0] === spawnPref)) || SALIDAS[0] || ['guardada', guardada[0], guardada[1]];
const empieza = q => { if (q[3]) return juego.aCasa(q[3]); sim.teleport(q[1], q[2]); if (q[0] === 'guardada') { p.h = guardada[2] || 0; if (M.inBuilding(q[1], q[2]) < 0) { p.x = q[1]; p.z = q[2]; p.y = W.groundY(p.x, p.z); } } camYaw = p.h; };
for (const q of SALIDAS) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = q[4] || q[0]; b.setAttribute('aria-pressed', q === start);
  b.onclick = () => { start = q; ajustes.set('spawn', q[0]); for (const c of $('spawns').children) c.setAttribute('aria-pressed', c === b); empieza(q); W.update(p.x, p.z, 9); };
  $('spawns').append(b);
}
function play() {
  marcador ||= creaHud();
  const nuevo = !juego.E.pos && !juego.E.historia?.hecha && !juego.E.historia?.paso, ayuda1 = () => { if (!store.get('sv_visto')) { store.set('sv_visto', 1); juego.ayuda(); } }; juego.cine = cine;
  window.SV_JAZZ?.calla();
  myName = clean($('name').value || 'Jugador' + (p.look % 90 + 10)); ajustes.set('name', myName);
  $('start').classList.add('hide'); document.body.classList.add('playing'); playing = true; ojoY = p.y; camPitch = camMode === 2 ? 0 : .18; camYaw = p.h;
  fovK = 0; camera.fov = fovBase; camera.updateProjectionMatrix(); post.resetAdaptation?.();
  audio();
  if (nuevo) juego.historia.prologo(ayuda1); else setTimeout(ayuda1, 900); // quien llega por primera vez empieza por la historia
  if (touch) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
}
$('form').addEventListener('submit', e => { e.preventDefault(); play(); });
function boot(data) {
  // el motor de fisica tarda un momento en arrancar; hasta entonces coches y gente se mueven como antes
  RAPIER.init().then(() => { sim.R = RAPIER; sim.fis = creaMotor(RAPIER, M, (x, z) => W.near(x, z), (x, z, ya) => W.groundY(x, z, null, ya), motorOpts); }, e => console.warn('sin fisica: ' + e.message));
  if (data.pos) { sim.teleport(data.pos[0], data.pos[1]); me.kills = data.k | 0; camYaw = p.h; } else empieza(start);
  setQuality(quality); W.update(p.x, p.z, 999); sim.populate();
  const empiezaYa = () => { if (empiezaYa.ya) return; empiezaYa.ya = true; const c = $('carga'); $('loading').remove(); c.classList.add('fuera'); setTimeout(() => c.remove(), 700); $('go').disabled = false;
    { let v = null; try { v = sessionStorage.getItem('sv_vuelve'); sessionStorage.removeItem('sv_vuelve'); } catch { /* sin permiso */ } if (v) { $('name').value = myName; play(); } }
    if (data.playing) { $('name').value = data.n || myName; play(); }
    last = performance.now(); requestAnimationFrame(frame);
  };
  // los programas de la grafica se compilan durante la pantalla de carga, no a mitad de partida
  tiempo ||= creaTiempo(scene, M);
  farolas ||= creaFarolas(W);
  setTimeout(empiezaYa, 12000);
  preparaPatrullas(['Salou', 'Cambrils', 'Vila-seca', 'Reus']);
  precalienta({ renderer, scene, camera, W, post, crowd: sim.crowd, sun }).then(empiezaYa, empiezaYa);
}
hot?.snapshot?.(() => ({ pos: [p.x, p.z], k: me.kills, playing, n: myName }));
window.__sv = { mundo, ajustes, post, cine, limites, golpea: () => fire(), armas, CLIMA, get tiempo() { return tiempo; }, cronometro, nucleo, HORNO, get hornero() { return hornero; }, camera, siniestros, juego, transito, gps, mapa, sim, M, W, net, voz, p, renderer, travel: (x, z) => { ride = null; $('bigmap').classList.add('hide'); juego.interrumpe(); sim.teleport(x, z); camYaw = p.h; post.resetAdaptation?.(); }, play, cam: (y, pi, m) => { camYaw = y; camPitch = pi; if (m !== undefined) camMode = m; lastDrag = performance.now(); } };
setTimeout(() => hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {}), 30);
