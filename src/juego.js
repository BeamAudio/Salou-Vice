import { creaLugares } from './juego/lugares.js';
import { creaViajes } from './juego/viajes.js';
import { creaJusticia } from './juego/justicia.js';
import { creaOcio } from './juego/ocio.js';
import { creaHistoria } from './juego/historia.js';
import { creaAventura } from './juego/aventura.js';
import { elige, estado, foto as fotoPartida, cobroHospital, esGrave } from './partida.js';
import { azar } from './core/semilla.js';
import { ahoraS } from './core/reloj.js';
import { proximaLlegada, espera, reloj_, FREQ_TRAM } from './tranvia_horario.js';
import { estadoPesquisa } from './pesquisa.js';
import { creaNoticias } from './noticias.js';
import { creaFama } from './fama.js';
import { creaDelitosNpc } from './delitos_npc.js';
import { creaVidaCiudad } from './vida_ciudad.js';
import { ROPA, GORRAS, BOLSOS, normalizaEstilo, estiloServicio } from './personaje.js';
// La partida: casa, dinero, energia, locales reales, transporte, trabajos, garaje y policia
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PUEBLO, hhmm } from './pueblo.js';
import { casa, disco, tiendaInterior, andaDentro, miraDentro, neon, lienzo } from './interior.js';
import { marcaTienda } from './casas.js';
import { key } from './map.js';
import { fachadaTropical, salaPrincipal, salaHouse } from './tropical.js';
import { fachadaFlash, salaFlash } from './flash.js';
import { fachadaKiss, KISS_PUERTA } from './kiss.js';
import { fachadas } from './fachadas.js';
import { salaEnjoy, salaKiss, salaCage } from './salas.js';

import { creaMusica } from './musica.js';
import { geoVeh, CARCOL, esMoto } from './flota.js';
import { patrulla } from './policia.js';
import { creaPersecucion, creaFicha, municipio } from './persecucion.js';
import { toque } from './toque.js';
import { creaNube } from './nube.js';
import { creaLey } from './ley.js';
import { creaEconomia } from './economia.js';
import { fotofachadas, AUTORES } from './fotofachada.js';
import { part } from './models.js';
import { angDiff } from './sim.js';
import { creaDentro, baile } from './dentro.js';
import { creaAndante } from './fisica/paso.js';
import { creaPosado } from './fisica/subirse.js';
import { stride } from './people.js';
import { metros } from './gps.js';
import { PROPIAS, TIENDA, COCINA, CARTA, BEBIDAS } from './juego_datos.js';
const $ = id => document.getElementById(id), rnd = () => azar.flujo('juego')(), TAU = Math.PI * 2;
export function creaJuego(x) {
  const { scene, camera, M, W, sim, p, gps, transito, toast, store, geo, vista } = x;
  // lo que comparten los modulos de src/juego/: se lee y se escribe a traves de jg, siempre el valor actual
  const jg = { get x() { return x; }, get scene() { return scene; }, get M() { return M; }, get W() { return W; }, get sim() { return sim; }, get p() { return p; }, get gps() { return gps; }, get transito() { return transito; }, get toast() { return toast; }, get geo() { return geo; }, get vista() { return vista; }, get E() { return E; }, get guarda() { return guarda; }, get juegoEnMarcha() { return juegoEnMarcha; }, set juegoEnMarcha(v) { juegoEnMarcha = v; }, get ley() { return ley; }, get cobra() { return cobra; }, get paga() { return paga; }, get panel() { return panel; }, get funde() { return funde; }, get POLI() { return POLI; }, get mossos() { return mossos; }, get comisaria() { return comisaria; }, get centro() { return centro; }, get cercana() { return cercana; }, get discos() { return discos; }, get comer() { return comer; }, get pu() { return pu; }, get puerta() { return puerta; }, get marcaIcono() { return marcaIcono; }, get vida() { return vida; }, get noticias() { return noticias; }, get dentro() { return dentro; }, set dentro(v) { dentro = v; }, get sal() { return sal; }, get enLaPuerta() { return enLaPuerta; }, get encargo() { return encargo; }, get eco() { return eco; }, get esperaTram() { return esperaTram; }, set esperaTram(v) { esperaTram = v; }, get esperando() { return esperando; }, set esperando(v) { esperando = v; }, get modoPrevio() { return modoPrevio; }, set modoPrevio(v) { modoPrevio = v; }, get baja() { return baja; }, get curro() { return curro; }, set curro(v) { curro = v; }, get carrera() { return carrera; }, set carrera(v) { carrera = v; }, get estrellas() { return estrellas; }, set estrellas(v) { estrellas = v; }, get preso() { return preso; }, set preso(v) { preso = v; }, get sirena() { return sirena; }, set sirena(v) { sirena = v; } };
  // ------------------------------------------------------------ partida guardada
  // una partida guardada nunca se pierde por una actualizacion: hay copia, y si no se puede leer no se pisa sin guardarla antes.
  // Los campos nuevos han de tener valor por defecto y los viejos no cambian de significado (v = version del formato).
  const crudo = store.get('sv_juego'), carga = elige(crudo, store.get('sv_juego_copia')), g = carga.g;
  if (carga.copiar) store.set('sv_juego_copia', carga.copiar); if (carga.apartar) store.set('sv_juego_rota', carga.apartar);
  const E = estado(g);
  let persoRaw = E.perso;
  if (!persoRaw) { try { persoRaw = JSON.parse(store.get('sv_perso') || 'null'); } catch {} }
  E.perso = normalizaEstilo(persoRaw || x.persoInicial || { look: Number.isInteger(g.l) ? g.l : p.look });
  p.look = E.perso.look;
  const aplicaEstilo = (base, servicio = null) => {
    const est = normalizaEstilo(base || E.perso);
    E.perso = est;
    p.look = est.look;
    p.estilo = estiloServicio(est, servicio);
  };
  const guardaEstilo = (base) => {
    const serv = typeof vida !== 'undefined' ? vida.servicio?.tipo || null : null;
    aplicaEstilo(base, serv);
    store.set('sv_perso', JSON.stringify(E.perso));
    x.alGuardarEstilo?.(E.perso);
    guarda();
  };
  aplicaEstilo(E.perso, null);
  const foto = () => fotoPartida(E, p.look);
  let ultimo = '';
  const guarda = () => { const d = foto(); ultimo = JSON.stringify(d); d.t = Date.now(); store.set('sv_juego', JSON.stringify(d)); nube.pon(d); };
  // en claude.ai la partida se guarda ademas en la base de datos de la pagina, privada de cada jugador: sigue en otro movil
  const nube = creaNube(d => {
    if ((d.t || 0) <= (g.t || 0)) return;
    E.dinero = d.d ?? E.dinero; E.energia = d.e ?? E.energia; E.garaje = Array.isArray(d.g) ? [...d.g] : E.garaje; E.fichado = d.f || undefined; E.puntos = d.p ?? E.puntos; E.deuda = d.u ?? E.deuda; E.antecedentes = d.a ?? E.antecedentes; if (d.c) Object.assign(E.eco, d.c); if (Number.isInteger(d.l)) p.look = d.l;
    ultimo = JSON.stringify(foto()); store.set('sv_juego', JSON.stringify(d)); setTimeout(() => toast('Progreso recuperado'), 500);
  }, () => g.t ? { ...foto(), t: g.t } : null);
  // se vuelve a aparecer donde se dejo: la posicion se guarda cada pocos segundos, siempre en tierra
  const anota = () => { if (!juegoEnMarcha) return; const q = dentro ? { x: dentro.lugar.x, z: dentro.lugar.z, h: dentro.lugar.h } : p; if (!dentro && (p.mode === 'boat' || p.mode === 'plane' || M.H(q.x, q.z) < -.2)) return; E.pos = [Math.round(q.x), Math.round(q.z), +(q.h || 0).toFixed(2)]; };
  let juegoEnMarcha = false;
  setInterval(() => { anota(); if (JSON.stringify(foto()) !== ultimo) guarda(); }, 10000);
  addEventListener('pagehide', () => { anota(); guarda(); });
  const ley = creaLey(E, () => guarda(), m => toast(m));
  let aventura = null; // nivel, eventos y retos (juego/aventura.js)
  const cobra = (n, motivo) => { aventura?.suma('cobrado', n); E.dinero += ley.ingreso(n); guarda(); toast('+' + n + ' € · ' + motivo); };
  const paga = n => { if (E.dinero < n) { toast('No te llega: cuesta ' + n + ' €'); return false; } E.dinero -= n; guarda(); return true; };

  // ------------------------------------------------------------ ventanas
  function panel(titulo, sub, filas) {
    document.exitPointerLock?.();
    $('pt').textContent = titulo; $('ps').textContent = sub || ''; const l = $('pl'); l.textContent = '';
    for (const f of filas.filter(Boolean)) {
      const fila = document.createElement('div'); fila.className = 'fila';
      for (const [t, fn, no] of Array.isArray(f[0]) ? f : [f]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.disabled = !!no; b.onclick = () => { cierra(); fn?.(); }; fila.append(b); }
      l.append(fila);
    }
    $('panel').classList.remove('hide');
    $('pbox').scrollTop = 0;
  }
  const cierra = () => $('panel').classList.add('hide');
  $('pc').onclick = cierra;
  $('panel').onclick = e => { if (e.target === $('panel')) cierra(); };
  let fundiendo = false;
  function funde(fn) { if (fundiendo) return; fundiendo = true; const f = $('fade'); f.classList.add('on'); setTimeout(() => { fundiendo = false; fn(); setTimeout(() => f.classList.remove('on'), 90); }, 260); }

  const modLugares = creaLugares(jg);
  const { hogar, hogares, POLI, mossos, puestos, tropical, flash, kiss, discos, comer, globos, repasaFrentes } = modLugares;
  function puerta(...a) { return modLugares.puerta(...a); }
  function marca(...a) { return modLugares.marca(...a); }
  function portal(...a) { return modLugares.portal(...a); }
  function comisaria(...a) { return modLugares.comisaria(...a); }
  function centro(...a) { return modLugares.centro(...a); }
  function cercana(...a) { return modLugares.cercana(...a); }
  function pu(...a) { return modLugares.pu(...a); }
































  const EMISORAS = ['Costa House FM', 'Salou Techno', 'Cambrils Chill', 'Reus Electro'];
  let radio = Number.isInteger(x.radioInicial) ? Math.max(-1, Math.min(EMISORAS.length - 1, x.radioInicial)) : -1;
  let cercanos = [];
  function repasaLocales() {
    cercanos = comer.filter(r => Math.abs(r.lx - p.x) < 90 && Math.abs(r.lz - p.z) < 90).sort((a, b) => Math.hypot(a.lx - p.x, a.lz - p.z) - Math.hypot(b.lx - p.x, b.lz - p.z));
    repasaFrentes(cercanos);
    globos.forEach((s, i) => { const r = cercanos[i]; s.visible = !!r; if (r) { const q = pu(r); s.position.set(q.x, W.groundY(q.x, q.z) + 2.9, q.z); } });
  }

  // ------------------------------------------------------------ interiores
  let dentro = null; const salas = new Map(); let musica = null, estilo = 0;
  const sonido = () => { const ac = x.ac(); if (ac && !musica) musica = creaMusica(ac); return musica; };
  const abierta = () => { const h = x.hora(); return h >= 21 || h < 6.5; };
  function local_(clave, lugar, tipo) {
    let S = salas.get(clave);
    if (!S) {
      if (tipo === 'tienda') {
        if (salas.size > 16) {
          for (const k of salas.keys()) if (k.startsWith('tienda:')) { salas.delete(k); break; }
        }
        S = tiendaInterior(lugar);
      } else {
        S = tipo === 'ocio' ? ocio.sala(lugar) : tipo === 'casa' ? casa() : clave === 'main' ? salaPrincipal(x.calidad()) : clave === 'house' ? salaHouse(x.calidad()) : PROPIAS[clave]?.(x.calidad()) ?? disco(lugar.n, lugar.i + 1, x.calidad());
      }
      salas.set(clave, S);
    }
    return S;
  }
  function cambiaSala(clave) { // de una sala a otra del mismo local
    funde(() => {
      if (!dentro) return; const S = local_(clave, dentro.lugar, 'disco'), e = S.desde;
      dentro.vivos?.cierra(); dentro.vivos = null; dentro.sala = S; dentro.q = { x: e.x, z: e.z, h: e.h, v: 0, phase: 0 }; dentro.baila = false; estilo = S.estilo; sim.crowd.mueve(S.s); vista.yaw = e.h; vista.pitch = .2;
    });
  }
  let veto = 0; const yoPose = creaPosado(); let yoAnda = null; const otros = new Map();
  function entra(lugar, tipo) {
    if (tipo === 'disco' && Date.now() < veto) return toast('El portero no te deja entrar todavía');
    funde(() => {
      const clave = tipo === 'casa' ? 'casa' : tipo === 'tienda' ? ('tienda:' + (lugar.id || 0) + ':' + lugar.n) : lugar.n === 'Tropical Salou' ? 'main' : lugar.n;
      const S = local_(clave, lugar, tipo);
      dentro = { sala: S, tipo, lugar, q: { x: S.entrada.x, z: S.entrada.z, h: S.entrada.h, v: 0, phase: 0 }, baila: false };
      if (tipo === 'disco') estilo = S.estilo ?? lugar.i;
      sim.crowd.mueve(S.s); vista.yaw = S.entrada.h; vista.pitch = .2; p.v = 0; gps.faro.visible = false; document.body.classList.add('dentro');
    });
  }
  function sal() {
    if (!dentro) return;
    const q = dentro.lugar; dentro.vivos?.cierra(); sim.disco = null; sim.crowd.mueve(scene); dentro = null; document.body.classList.remove('dentro');
    enLaPuerta(q); vista.pitch = .18; gps.faro.visible = !!gps.dest;
  }
  function enLaPuerta(q) { // en la acera junto a la puerta, mirando calle abajo: ni pegado a ella ni con la camara dentro
    p.x = q.x - Math.sin(q.h) * .6; p.z = q.z - Math.cos(q.h) * .6;
    p.h = q.h + Math.PI / 2; if (M.inBuilding(p.x - Math.sin(p.h) * 2.5, p.z - Math.cos(p.h) * 2.5) >= 0) p.h += Math.PI;
    p.y = W.groundY(p.x, p.z); p.v = 0; p.vy = 0; vista.yaw = p.h;
  }
  // busca cualquier comercio real del mapa (data/look.bin.gz) cuya puerta/escaparate este a menos de 4.2 m
  function tiendaCercana(px, pz) {
    const B = M.bld, ci = Math.floor((px - M.X0) / 256), cj = Math.floor((pz - M.Z0) / 256);
    let best = null, bd = 4.2;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const list = M.cB.get(key(ci + di, cj + dj)); if (!list) continue;
      for (let idx = 0; idx < list.length; idx++) {
        const bi = list[idx];
        const sh = M.shops.get(bi); if (!sh || !sh.length) continue;
        if (Math.abs(M.bc[2 * bi] - px) > 55 || Math.abs(M.bc[2 * bi + 1] - pz) > 55) continue;
        const o = B.off[bi], n = B.off[bi + 1] - o;
        for (let si = 0; si < sh.length; si++) {
          const s = sh[si]; if (!s.n || s.k >= n) continue;
          const k0 = o + s.k, k1 = o + (s.k + 1) % n;
          const ax = B.xy[2 * k0], az = B.xy[2 * k0 + 1], bx_ = B.xy[2 * k1], bz_ = B.xy[2 * k1 + 1];
          const dx = bx_ - ax, dz = bz_ - az, len = Math.hypot(dx, dz); if (len < 2.2) continue;
          const bays = Math.max(1, Math.round(len / 3.2)), bw = len / bays;
          if (s.b >= bays) continue;
          const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
          const sx = ax + ux * (s.b + .5) * bw + nx * 1.15, sz = az + uz * (s.b + .5) * bw + nz * 1.15;
          const d = Math.hypot(sx - px, sz - pz);
          if (d < bd) {
            bd = d;
            const mk = marcaTienda(s.n, s.c);
            best = {
              id: bi * 17 + s.k * 5 + s.b, n: s.n, c: s.c, tipo: mk.tipo || 'general',
              bg: mk.bg || '#1b4965', fg: mk.fg || '#ffffff', x: sx, z: sz, h: Math.atan2(-nx, -nz), d,
            };
          }
        }
      }
    }
    return best;
  }
  function duerme() { funde(() => { E.energia = 100; p.hp = 100; guarda(); toast('Has descansado. Partida guardada'); }); } // la hora es la misma para todos: dormir no la mueve
  function armario() {
    const est = normalizaEstilo(E.perso);
    panel('Armario', 'Personaliza tu ropa y aspecto (cambiar de ropa despista a la policía)', [
      ['Color de ropa', () => panel('Armario · Ropa', 'Se guarda automáticamente', ROPA.map(([hex, nom]) => [
        `${nom}${est.ropa === hex ? ' ✓' : ''}`,
        () => { guardaEstilo({ ...est, ropa: hex }); ficha.borra(); toast('Ropa: ' + nom); armario(); },
      ]))],
      ['Gorra', () => panel('Armario · Gorra', 'Elige tu gorra', GORRAS.map(([hex, nom]) => [
        `${nom}${est.gorra === hex ? ' ✓' : ''}`,
        () => { guardaEstilo({ ...est, gorra: hex }); toast('Gorra: ' + nom); armario(); },
      ]))],
      ['Bolso / riñonera', () => panel('Armario · Bolso', 'Elige complemento', BOLSOS.map(([hex, nom]) => [
        `${nom}${est.bolso === hex ? ' ✓' : ''}`,
        () => { guardaEstilo({ ...est, bolso: hex }); toast('Bolso: ' + nom); armario(); },
      ]))],
      ['Cambiar personaje base', () => {
        const next = (est.look + 1) % 32;
        guardaEstilo({ ...est, look: next });
        ficha.borra();
        toast('Personaje #' + (next + 1));
        armario();
      }],
    ]);
  }
  function toma([nombre, precio, salud, energia, alcohol]) { if (!paga(precio)) return; if (alcohol) ley.bebe(alcohol); funde(() => { p.hp = Math.min(100, p.hp + salud); E.energia = Math.min(100, E.energia + energia); guarda(); toast(nombre + ' · ¡buen provecho!'); }); }
  function usaTienda(sub) {
    const L = dentro?.lugar || {}, t = L.tipo || 'general', nom = L.n || 'Comercio';
    if (sub === 'prensa') return vida.abreNoticias();
    if (t === 'estanco') return vida.abreEstanco({ n: nom, dir: L.dir || 'Salou' });
    if (t === 'barberia') return vida.abreBarberia({ n: nom, dir: L.dir || 'Salou' });
    if (t === 'super') {
      return panel(nom, `Supermercado · Tienes ${E.dinero} €`, [
        ['Agua fría · 1 € (+14 energía)', () => toma(['Agua fría', 1, 4, 14])],
        ['Fruta fresca · 3 € (+16 salud, +22 energía)', () => toma(['Fruta fresca', 3, 16, 22])],
        ['Bocadillo recién hecho · 4 € (+26 salud, +36 energía)', () => toma(['Bocadillo', 4, 26, 36])],
        ['Bebida isotónica · 2 € (+28 energía)', () => toma(['Bebida isotónica', 2, 6, 28])],
        ['Compra semanal para casa · 18 € (+45 salud, +60 energía)', () => toma(['Compra semanal', 18, 45, 60])],
      ]);
    }
    if (t === 'farmacia') {
      return panel(nom, `Farmacia · Salud ${Math.round(p.hp)}% · Tienes ${E.dinero} €`, [
        ['Analgésicos · 8 € (+30 salud)', () => toma(['Analgésicos', 8, 30, 8])],
        ['Botiquín completo · 18 € (+70 salud)', () => toma(['Botiquín completo', 18, 70, 12])],
        ['Complejo vitamínico · 9 € (+45 energía)', () => toma(['Vitaminas', 9, 10, 45])],
      ]);
    }
    if (t === 'banco') {
      const m = eco.eco.mercado?.indices || {};
      const resumen = Object.entries(m).slice(0, 3).map(([b, v]) => `${b} ${Math.round((v - 1) * 100)}%`).join(' · ');
      return panel(nom, `${sub === 'cajero' ? 'Cajero automático' : 'Oficina bancaria'} · Saldo disponible: ${E.dinero} €${E.deuda ? ` · Deuda: ${E.deuda} €` : ''}`, [
        E.deuda > 0 && [`Pagar deuda pendiente · ${E.deuda} €`, () => { if (paga(E.deuda)) { E.deuda = 0; guarda(); toast('Deuda liquidada'); } }],
        ['Consultar prensa económica (Diari de Salou)', () => vida.abreNoticias()],
        resumen && [`Índices inmobiliarios: ${resumen}`, () => toast('Consulta las inmobiliarias para comprar o vender pisos')],
      ].filter(Boolean));
    }
    if (t === 'panaderia' || t === 'helado' || t === 'restaurante') {
      return panel(nom, `Mostrador · Tienes ${E.dinero} €`, [
        ['Café con leche · 2 € (+22 energía)', () => toma(['Café con leche', 2, 5, 22])],
        t === 'helado' ? ['Helado artesanal 2 bolas · 4 € (+18 salud, +25 energía)', () => toma(['Helado artesanal', 4, 18, 25])] : ['Croissant / ensaimada · 3 € (+16 salud, +24 energía)', () => toma(['Bollería del día', 3, 16, 24])],
        ['Menú mediterráneo · 12 € (+45 salud, +55 energía)', () => toma(['Menú mediterráneo', 12, 45, 55])],
        ['Refresco frío · 3 € (+18 energía)', () => toma(['Refresco', 3, 4, 18])],
      ]);
    }
    if (t === 'moda') {
      return panel(nom, `Tienda de moda · Tienes ${E.dinero} €`, [
        ['Probarse y cambiar de ropa (15 €)', () => { if (paga(15)) armario(); }],
        ['Ver tendencias y prensa local', () => vida.abreNoticias()],
      ]);
    }
    if (t === 'inmobiliaria') {
      return panel(nom, `Agencia inmobiliaria · Tienes ${E.dinero} €`, [
        ['Ver estado del mercado en el Diari de Salou', () => vida.abreNoticias()],
        ['Consultar tus propiedades', () => toast(`Tienes ${eco.eco.casas?.length || 1} vivienda(s) registrada(s)`)],
      ]);
    }
    return panel(nom, `Comercio local · Tienes ${E.dinero} €`, [
      ['Agua y tentempié · 3 € (+15 salud, +22 energía)', () => toma(['Tentempié', 3, 15, 22])],
      ['Comprar prensa: Diari de Salou · 1 €', () => { if (paga(1)) vida.abreNoticias(); }],
    ]);
  }
  function usaSitio(id) {
    if (id === 'salir') funde(sal);
    else if (id.startsWith('tienda:')) usaTienda(id.slice(7));
    else if (id.startsWith('ocio:')) ocio.usa(id.slice(5));
    else if (id.startsWith('sala:')) cambiaSala(id.slice(5));
    else if (id === 'cama') panel('Cama', 'Dormir recupera salud y energía y guarda la partida', [['Dormir', () => duerme()]]);
    else if (id === 'armario') armario();
    else if (id === 'nevera') panel('Nevera', '', [['Bocadillo · 4 €', () => toma(['Bocadillo', 4, 25, 35])], ['Vaso de agua · gratis', () => toma(['Agua', 0, 0, 8])]]);
    else if (id === 'sofa') { E.energia = Math.min(100, E.energia + 8); toast('Un rato de tele en el sofá'); }
    else if (id === 'barra') panel('Barra', 'Precios del juego', BEBIDAS.map(b => [b[0] + ' · ' + b[1] + ' €', () => toma(b)]));
    else if (id === 'dj') { estilo++; toast('El DJ cambia de música'); }
  }

  // ------------------------------------------------------------ paneles de la calle
  // un encargo de cualquier empleo: ir a un punto y volver a cobrar
  function encargo(titulo, paga_, origen, hecho, desde = 200, hasta = 900) {
    if (curro) return toast('Termina antes el trabajo que tienes');
    const d = puntoCalle(origen.x, origen.z, desde, hasta); if (!d) return toast('Ahora no hay encargos');
    curro = { tipo: 'encargo', fase: 0, ...d, origen, paga: paga_, hecho, titulo }; gps.pon(d.x, d.z, d.n, p); toast(titulo + ' · en ' + d.n);
  }
  // cartel de SE VENDE plantado junto al portal; devuelve como quitarlo
  let telaVenta = null, paloVentaGeo = null, paloVentaMat = null, planoVentaGeo = null;
  function cartelVenta(q) {
    telaVenta ||= new THREE.MeshLambertMaterial({ map: lienzo(256, 176, c => { c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, 256, 176); c.fillStyle = '#c8281e'; c.fillRect(0, 0, 256, 104); c.fillStyle = '#fff'; c.font = '900 58px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SE VENDE', 128, 54, 236); c.fillStyle = '#1d2a36'; c.font = '700 30px system-ui,sans-serif'; c.fillText('ES VEN · À VENDRE', 128, 138, 236); }), side: THREE.DoubleSide });
    planoVentaGeo ||= new THREE.PlaneGeometry(1.1, .75);
    paloVentaGeo ||= new THREE.BoxGeometry(.06, 1.7, .06);
    paloVentaMat ||= new THREE.MeshLambertMaterial({ color: '#6b5138' });
    const s = new THREE.Group(), t = new THREE.Mesh(planoVentaGeo, telaVenta), k = new THREE.Mesh(paloVentaGeo, paloVentaMat); t.position.y = 1.55; t.position.z = .04; k.position.y = .85; s.add(t, k);
    s.position.set(q.x + Math.cos(q.h) * 1.3, W.groundY(q.x, q.z), q.z - Math.sin(q.h) * 1.3); s.rotation.y = q.h; scene.add(s);
    return () => { scene.remove(s); };
  }
  const iconoCache = new Map(), iconosMundo = [];
  function marcaIcono(q, color, letra) {
    const key = color + '|' + letra;
    let mat = iconoCache.get(key);
    if (!mat) {
      const t = lienzo(96, 96, c => { c.fillStyle = color; c.beginPath(); c.arc(48, 48, 42, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.font = '700 44px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letra, 48, 52); });
      mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false });
      iconoCache.set(key, mat);
    }
    const s = new THREE.Sprite(mat); s.position.set(q.x, W.groundY(q.x, q.z) + 3.4, q.z); s.scale.set(.75, .75, 1); scene.add(s);
    iconosMundo.push(s);
    return s;
  }
  const noticias = creaNoticias(E, { toast: m => toast(m), guarda: () => guarda(), hora: () => x.hora() });
  const fama = sim.fama = creaFama(E, p, { publica: (cat, txt, cuerpo) => noticias.publica(cat, txt, { sev: 2, cuerpo, firma: 'Redacción de Sucesos' }), calle: () => { const r = M.nearRoad(p.x, p.z, 45, e => !!e.name); return r ? M.names[r.e.name] : 'Salou'; } });
  const delitos = sim.delitos = creaDelitosNpc({ sim, M, noticias, dice: (c, t) => x.dice?.(c, t), hora: () => x.hora() });
  const eco = creaEconomia({ E, sim, p, M, W, panel, toast: m => toast(m), guarda: () => guarda(), puerta, marcaIcono, ley, hogar, hogares, portal: h => { portal(h, '#6b4428'); marca('casa', h, 3.5, 1); },
    encargo, reparar: v => x.repara(v), botar: t => botar(t), gps, entra: c => entra(c, 'casa'), cartel: c => cartelVenta(c), estrena: () => { aventura?.suma('casa'); aventura?.gana(150); x.rotulo?.('CASA NUEVA', 'Ya tienes las llaves', 'azul'); }, noticias, politica: () => noticias.politica() });
  jg.entraTienda = s => entra(s, 'tienda');
  const vida = creaVidaCiudad({ jg, delitos, noticias, aplicaEstilo, guardaEstilo });
  function botar(t) { // el barco comprado, en el agua mas cercana al puerto de Cambrils o de Salou
    const [cx, cz] = geo(p.x < -3000 ? 41.0640 : 41.0715, p.x < -3000 ? 1.0620 : 1.1290);
    for (let r = 10; r < 500; r += 12) for (let a = 0; a < 6.28; a += .4) { const bx = cx + Math.cos(a) * r, bz = cz + Math.sin(a) * r; if (M.H(bx, bz) < -1.5) { const v = sim.vehicle('boat', t, '', bx, bz, 0); v.propio = 'b:' + t; gps.pon(bx, bz, 'Tu barco', p); return; } }
  }
  const ocio = creaOcio({ scene, M, W, sim, p, E, toast, cobra, paga, panel, toma, marcaIcono, funde, vista, guarda: () => guarda(), entraEn: (l, t) => entra(l, t), get eco() { return eco; } });
  function casaFuera(h = cercana()) {
    if (!eco.abierta(h)) return;
    panel('Tu casa · ' + h.calle, '', [['Entrar', () => entra(h, 'casa')], ['Garaje (' + E.garaje.length + ')', garaje]]);
  }
  function garaje() {
    if (!E.garaje.length) return panel('Garaje', 'Aún no tienes vehículos propios. Gana dinero trabajando y cómpralos en un concesionario (están marcados en la calle).', []);
    panel('Garaje', 'El vehículo aparece junto a tu portal', E.garaje.map(t => t.startsWith('b:') ? ['Tu barco (' + t.slice(2) + '): llamar al puerto', () => botar(t.slice(2))] : ['Sacar ' + (TIENDA.find(v => v[0] === t)?.[1] || t) + (eco.eco.sinSeguro.includes(t) ? ' · sin seguro' : ''), () => eco.eco.sinSeguro.includes(t) ? toast('Paga el seguro antes de usarlo (acaba el mes con dinero)') : saca(t)]));
  }
  const fuera = new Map();
  function saca(t) {
    const viejo = fuera.get(t); if (viejo && viejo !== p.veh) { const i = sim.loose.indexOf(viejo); if (i >= 0) { sim.loose.splice(i, 1); scene.remove(viejo.mesh); } }
    const h = cercana(), nx = Math.sin(h.h), nz = Math.cos(h.h), k = E.garaje.indexOf(t);
    let vx = h.x, vz = h.z;
    for (const [a, b] of [[2.6, 2.2], [-2.6, 2.2], [5, 2.4], [-5, 2.4], [0, 3], [7.5, 2.4]].slice(k % 4)) { const cx = h.x - nx * b + nz * a, cz = h.z - nz * b - nx * a; if (M.inBuilding(cx, cz) < 0 && !sim.loose.some(v => Math.hypot(v.x - cx, v.z - cz) < 2.4)) { vx = cx; vz = cz; break; } }
    const v = sim.vehicle('car', t, CARCOL[(p.look + k) % CARCOL.length], vx, vz, h.h + Math.PI / 2); v.propio = t; v.gas = eco.eco.gas[t] ?? 100; if (eco.eco.veh[t]) x.dana(v, eco.eco.veh[t]); fuera.set(t, v); toast('Lo tienes en la puerta');
  }
  function restaurante(r) {
    panel(r.n, COCINA[r.tipo] + (r.dir ? ' · ' + r.dir : '') + ' · Local de los datos abiertos: puede haber cambiado o cerrado. Precios del juego.', [
      ...CARTA[r.tipo].map(c => [c[0] + ' · ' + c[1] + ' €', () => toma(c)]),
      ['Trabajar: repartir un pedido', () => reparto(r.n), !!curro],
      ['Trabajar de camarero: servir una mesa', () => encargo('Camarero: sirve la mesa de fuera', Math.round(9 * eco.temporada()), { ...pu(r), n: r.n }, () => {}, 9, 40), !!curro]]);
  }
  function discoFuera(d) {
    const nota = d.v ? 'Aparece en guías de ocio de 2026' : 'Solo consta en datos abiertos: puede que ya no exista';
    if (!abierta()) return panel(d.n, nota + '. En el juego abre de 21:00 a 6:30: vuelve cuando se haga de noche.', []);
    panel(d.n, nota, [['Entrar · 10 €', () => { if (paga(10)) entra(d, 'disco'); }], ['Trabajar de relaciones: repartir pases', () => encargo('Relaciones: lleva los pases', Math.round(20 * eco.temporada()), { x: d.x, z: d.z, n: d.n }, () => {}, 60, 250), !!curro]]);
  }
  // robar el tranvia: lo llevas tu, sin sueldo, y es un delito grave a la vista de todos
  function robaTram(j, k) {
    conduceTram(j, k, true);
    setTimeout(() => { delito(2, { visto: true, clave: 'delito2' }); toast('¡Has robado el tranvía!'); }, 500);
  }
  function paradaBus(q) {
    const P = transito.proximos(q), filas = P.map(r => {
      const txt = r.v.linea.ref + ' → ' + r.v.destino + (r.hora === null ? '' : ' · ' + hhmm(r.hora) + (r.minutos < 90 ? ' (' + Math.max(0, r.minutos) + ' min)' : ''));
      return [[txt + ' · subir 2 €', () => coge(q, r)], ['Conducirla', () => conduceBus(r.v, r.k), !!curro]];
    });
    panel('Parada ' + q.n, 'Horario real de un laborable de junio de 2026 (Generalitat). Al subir, el autobús llega enseguida para no hacerte esperar.', filas.length ? filas : [['No salen líneas desde aquí']]);
  }
  let esperaTram = null;
  function parada(a) {
    const k = transito.andenes.indexOf(a), n = transito.andenes.length, ahora = ahoraS(), horas = [];
    const filas = [0, 1].map(j => {
      const D = transito.sentidos[j], kk = j ? n - 1 - k : k; if (kk >= n - 1) return null;
      const falta = proximaLlegada(ahora, D.t, j, kk, FREQ_TRAM), llega = falta < 45, cuando = new Date((ahora + falta) * 1000);
      const minutos = cuando.getHours() * 60 + cuando.getMinutes();
      horas.push(`hacia ${D.destino} ${hhmm(minutos)} (${llega ? 'entrando al andén' : falta < 60 ? 'en ' + Math.ceil(falta) + ' s' : 'en ' + Math.ceil(falta / 60) + ' min'})`);
      return [[`${llega ? 'Subir' : 'Esperar en el andén'} hacia ${D.destino} · 2 €`, () => { if (llega) return coge(a, { j, k: kk }); esperaTram = { a, j, k: kk, hora: ahora + falta, destino: D.destino }; toast('Espera en el andén: llega en ' + reloj_(falta)); }], llega ? ['Robar el tranvía', () => robaTram(j, kk), !!curro] : ['Esperarlo para robarlo', () => { esperaTram = { a, j, k: kk, hora: ahora + falta, destino: D.destino, roba: true }; toast('Espera en el andén: llega en ' + reloj_(falta)); }, !!curro]];
    });
    panel('TramCamp · ' + a.n, 'Próximas salidas: ' + horas.join(' · ') + '. Puedes verlo acercarse desde el andén y subes al llegar.', filas);
  }

  // ------------------------------------------------------------ viajes
  let esperando = null, modoPrevio = 2;
  const modViajes = creaViajes(jg);
  function coge(...a) { return modViajes.coge(...a); }
  function sube(...a) { return modViajes.sube(...a); }
  function baja(...a) { return modViajes.baja(...a); }
  function pideBajar(...a) { return modViajes.pideBajar(...a); }
  function puntoCalle(...a) { return modViajes.puntoCalle(...a); }
  function reparto(...a) { return modViajes.reparto(...a); }
  function conduceBus(...a) { return modViajes.conduceBus(...a); }
  function conduceTram(...a) { return modViajes.conduceTram(...a); }
  function pasoCurro(...a) { return modViajes.pasoCurro(...a); }
  function textoCurro(...a) { return modViajes.textoCurro(...a); }
  function pasoTaxi(...a) { return modViajes.pasoTaxi(...a); }
  function trabajos(...a) { return modViajes.trabajos(...a); }
  function ayuda(...a) { return modViajes.ayuda(...a); }





  // ------------------------------------------------------------ trabajos
  let curro = null;










  // taxi como pasajero: recorre la ruta del GPS de verdad y se paga al llegar o al bajar
  let carrera = null;






  // ------------------------------------------------------------ policia
  let estrellas = 0, preso = 0, sirena = null;
  const modJusticia = creaJusticia(jg);
  const { ficha, pers, polis } = modJusticia;
  function delito(...a) { return modJusticia.delito(...a); }
  function pasoPolicia(...a) { return modJusticia.pasoPolicia(...a); }
  function multa(...a) { return modJusticia.multa(...a); }
  function detenerLimite(...a) { return modJusticia.detenerLimite(...a); }
  function interrumpe(...a) { return modJusticia.interrumpe(...a); }
  function aCasa(...a) { return modJusticia.aCasa(...a); }
  function alHospital(...a) { return modJusticia.alHospital(...a); }


















  // ------------------------------------------------------------ boton de accion
  function contexto() {
    if (dentro) {
      const S = dentro.sala, q = dentro.q;
      for (const s of S.sitios) if (Math.hypot(q.x - s.x, q.z - s.z) < s.r) return [s.n, () => usaSitio(s.id)];
      if (S.pista && q.x > S.pista[0] && q.x < S.pista[2] && q.z > S.pista[1] && q.z < S.pista[3]) return [dentro.baila ? 'Parar' : 'Bailar', () => { dentro.baila = !dentro.baila; }];
      return null;
    }
    const via = transito.via;
    if (via && !via.esperando) return [via.manual ? 'Dejar turno' : via.pide ? 'Parada pedida' : via.v < 1 ? 'Bajar' : 'Pedir parada', pideBajar];
    let mejor = null, md = 1e9; const prueba = (d, max, et, fn) => { if (d < max && d < md) { md = d; mejor = [et, fn]; } }, a = q => Math.hypot(q.x - p.x, q.z - p.z);
    if (p.mode === 'car' && aventura.carreraEnCoche) { aventura.contexto(prueba); return mejor; }
    if (p.mode === 'car' && !p.down && vida.aTiro()) { vida.contexto(prueba, a); return mejor; } // de servicio, dar el alto sin bajarse
    if (p.mode !== 'foot' || p.down) return null;
    for (const h of hogares) prueba(a(h), 3, 'Tu casa', () => casaFuera(h));
    eco.contexto(prueba, a); ocio.contexto(prueba, a); historia.contexto(prueba, a); vida.contexto(prueba, a); modJusticia.conAgente(prueba); aventura.contexto(prueba);
    for (const d of discos) if (Math.abs(d.x - p.x) < 5 && Math.abs(d.z - p.z) < 5) prueba(a(d), 4, 'Discoteca', () => discoFuera(d));
    for (const r of cercanos.slice(0, 8)) prueba(a(pu(r)) + .4, 3.6, 'Restaurante', () => restaurante(r));
    const sh = tiendaCercana(p.x, p.z);
    if (sh) prueba(sh.d + .5, 4.1, `Entrar · ${sh.n.slice(0, 22)}`, () => entra(sh, 'tienda'));
    for (const q of transito.paradas) if (Math.abs(q.x - p.x) < 5 && Math.abs(q.z - p.z) < 5) prueba(a(q), 3.6, 'Parada bus', () => paradaBus(q));
    for (const t of transito.andenes) if (Math.abs(t.x - p.x) < 20 && Math.abs(t.z - p.z) < 20) { const dx = p.x - t.x, dz = p.z - t.z, fx = Math.sin(t.h), fz = Math.cos(t.h); if (Math.abs(dx * fx + dz * fz) < 17 && Math.abs(dx * fz - dz * fx) < 7) prueba(2, 3, 'Tranvía', () => parada(t)); }
    // interacciones realistas con la gente de la calle: ayudar a quien ha caido o saludar/hablar
    let caido = null, caidoD = 2.4, cercano = null, cercanoD = 2.15;
    for (let i = 0; i < sim.peds.length; i++) {
      const c = sim.peds[i];
      if (Math.abs(c.x - p.x) > 2.6 || Math.abs(c.z - p.z) > 2.6) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (c.down && !c.muerto && d < caidoD) { caidoD = d; caido = c; }
      else if (!c.down && !(c.susto > 0) && !c.disputa && !c.sujeta && !c.delito && d < cercanoD) { cercanoD = d; cercano = c; }
    }
    if (caido) prueba(caidoD + .2, 2.5, 'Ayudar a levantarse', () => { sim.mente?.ayudaCaido?.(caido); toast('Has ayudado a levantarse al peatón'); });
    else if (cercano) prueba(cercanoD + 1.1, 3.3, 'Hablar', () => { sim.mente?.saluda?.(cercano, { servicio: vida.servicio?.tipo || null, hora: x.hora() }); });
    return mejor;
  }
  let actual = null;
  toque('bAct', () => actual?.[1]());
  $('bJobs').onclick = () => { $('menu').classList.add('hide'); if (!historia.frena()) trabajos(); };
  const btnNews = $('bNews'); if (btnNews) btnNews.onclick = () => { $('menu').classList.add('hide'); vida.abreNoticias(); };
  const historia = creaHistoria({ cine: () => jg.cine, E, sim, M, p, gps, geo, panel, toast: m => toast(m), cobra, guarda: () => guarda(), delito, estrellas: () => estrellas, hogar, comer, discos });
  jg.delito = (...a) => delito(...a); aventura = creaAventura(jg, x.net); jg.soltado = () => aventura.suma('suelta');
  { const b = $('bProg'); if (b) b.onclick = () => { $('menu').classList.add('hide'); if (!historia.frena()) aventura.abre(); }; }
  $('bStory').onclick = () => { $('menu').classList.add('hide'); historia.abre(); };

  // ------------------------------------------------------------ cada fotograma
  let lento = 0, locales = 0, avisoCansado = 0;
  let ahora = 0;
  sim.extras = C => { if (!dentro) { pers.dibuja(C); vida.dibuja(C, ahora); transito.dibujaGente?.(C, ahora, p, vista.modo === 2); } if (!dentro && Math.hypot(p.x - 801, p.z - 497) < 90) tropical.gente(C, ahora * 2, W.uNight.value, sim); if (curro?.tipo === 'taxi' && curro.fase === 0 && !dentro) sim.cuerpoDe(curro, C, curro.x, curro.z, Math.atan2(p.x - curro.x, p.z - curro.z), curro.look, { y: W.groundY(curro.x, curro.z), modo: Math.hypot(p.x - curro.x, p.z - curro.z) < 60 ? 'llama' : 'parado' }); };

  return {
    hogar, hogares, discos, comer, E, vida, noticias, delitos, aplicaEstilo, guardaEstilo, aventura,
    get dentro() { return dentro; }, get estrellas() { return estrellas; }, get viajando() { return !!transito.via && !transito.via.esperando; },
    // radio del coche: apagada o una de las emisoras (musica original, sintetizada)
    cambiaRadio() { radio = radio + 1 >= EMISORAS.length ? -1 : radio + 1; toast(radio < 0 ? 'Radio apagada' : '📻 ' + EMISORAS[radio]); return radio; }, get radio() { return radio < 0 ? '' : EMISORAS[radio]; },
    multaRadar(n) { E.dinero = Math.max(0, E.dinero - n); guarda(); },
    get patrullas() { return pers.coches; }, get pers() { return pers; },
    historia, set cine(c) { jg.cine = c; }, get cine() { return jg.cine; }, ley, eco, ocio, sitiosControl: () => pers.sitiosDelTurno(Math.floor(Date.now() / 270000)).map(s => s.nombre + " " + Math.round(s.x) + "," + Math.round(s.z)), get agentes() { return pers.agentes; }, get llamadas() { return pers.pendientes; }, get policiaMapa() { return [...new Set([...pers.coches, ...polis])]; }, pasoPolicia: (dt, T) => pasoPolicia(dt, T), get controles() { return pers.controles; }, get controlesAvisados() { return pers.controlesAvisados(); }, get salidas() { return pers.salidas; }, delito, interrumpe, aCasa, alHospital, puestos, comisaria, centro, multa, detenerLimite, trabajos, ayuda, guarda, accion: () => actual?.[1](),
    // antes de la fisica: energia y viajes; devuelve true si el jugador va en transporte o esta dentro
    paso(dt, T, inp) {
      if (ocio.paso(dt, T)) return true;
      if (carrera) { pasoTaxi(dt); return true; }
      const corre = p.mode === 'foot' && inp.run && p.v > 3;
      E.energia = Math.max(0, E.energia - dt * (jg.fondo || 1) * (corre ? .3 : p.mode === 'foot' && p.v > .3 ? .07 : .02));
      // sin energia se sigue pudiendo correr, pero menos; y se dice cada vez que se intenta, para que no parezca un fallo
      inp.cansado = E.energia <= 0;
      if (inp.cansado && inp.run && p.mode === 'foot' && (avisoCansado -= dt) < 0) { avisoCansado = 8; toast('Sin energía: corres menos. Come algo o duerme en casa'); }
      const via = transito.via;
      if (via) {
        const r = transito.avanza(dt, inp);
        if (via.esperando) {
          if (r.suceso === 'llega') { const q = esperando; esperando = null; if (q && p.mode === 'foot' && !dentro && Math.hypot(p.x - q.x, p.z - q.z) < 25) { via.esperando = false; sube(false); } else { transito.deja(); toast('Se te ha escapado'); } }
        } else {
          p.x = r.x; p.z = r.z; p.y = r.y; p.h = r.h; p.v = via.v; p.pitch = p.roll = 0;
          if (r.suceso === 'parada') { if (via.manual) { if (curro) { curro.paradas++; cobra(via.tipo === 'bus' ? 5 : 9, 'parada servida'); } else toast(via.nombres[Math.min(via.k, via.nombres.length - 1)]); } else if (via.pide) baja(); else toast(via.nombres[Math.min(via.k, via.nombres.length - 1)]); }
          else if (r.suceso === 'pasada') toast('Te has saltado la parada');
          else if (r.suceso === 'fin') { const manual = via.manual, n = curro?.paradas || 0; baja(); if (manual) { curro = null; if (n > 2) cobra(25, 'línea completada'); else toast('Fin de línea'); } else toast('Fin de línea'); }
          if (transito.via) return true;
        }
      }
      pasoCurro(dt);
      return !!dentro;
    },
    despues(dt, T) {
      if ((locales -= dt) < 0) {
        locales = .8; repasaLocales();
        for (let i = 0; i < iconosMundo.length; i++) { const s = iconosMundo[i], dx = s.position.x - p.x, dz = s.position.z - p.z; s.visible = dx * dx + dz * dz < 160 * 160; }
      }
      ahora = T; if (!dentro && Math.hypot(p.x - 801, p.z - 497) < 400) tropical.anima(T, W.uNight.value, Math.hypot(p.x - 801, p.z - 497) < 180 ? null : { distanceToSquared: () => 1e9 }); if (!dentro && Math.hypot(p.x - 486, p.z + 58) < 400) flash.anima(T, W.uNight.value); if (!dentro && Math.hypot(p.x - 612, p.z - 461) < 400) kiss.anima(T, W.uNight.value); if (!dentro) for (const d of discos) if (d.frente && Math.abs(d.x - p.x) < 400 && Math.abs(d.z - p.z) < 400) d.frente.anima(W.uNight.value);
      pasoPolicia(dt, T); noticias.paso(dt); fama.paso(); if (!dentro) { delitos.paso(dt); historia.paso(dt); } vida.paso(dt, T); if (!dentro) aventura.paso(dt, T);
      const m = sonido();
      if (m) {
        if (dentro?.tipo === 'disco') m.pon(estilo, 1, false);
        else if (p.mode === 'car' && radio >= 0) m.pon(radio, .6, false); // la radio del coche
        else { let d = 1e9, k = 0; if (!dentro && abierta()) for (const q of discos) { const u = Math.hypot(q.x - p.x, q.z - p.z); if (u < d) { d = u; k = q.i; } } if (d < 40) m.pon(k, (1 - d / 40) * .8, true); else m.calla(); }
        m.tick();
      }
      if ((lento -= dt) < 0) {
        lento = .15; actual = contexto(); const b = $('bAct'); b.classList.toggle('hide', !actual); if (actual) b.textContent = actual[0];
        let t = textoCurro() || vida.textoServicio() || aventura.texto() || historia.texto();
        if (esperaTram) {
          const falta = esperaTram.hora - ahoraS(), que = espera(falta, Math.hypot(p.x - esperaTram.a.x, p.z - esperaTram.a.z));
          if (que === 'esperar') t = `Tranvía a ${esperaTram.destino} en ${reloj_(falta)} · espera en el andén`;
          else { const q = esperaTram; esperaTram = null; if (que === 'subir' && p.mode === 'foot' && !dentro) { if (q.roba) robaTram(q.j, q.k); else coge(q.a, { j: q.j, k: q.k }); } else toast('Te has ido del andén'); }
        }
        const o = $('obj'); o.classList.toggle('hide', !t || !!dentro); if (t) $('objT').textContent = t;
        const q = estadoPesquisa({ estrellas, llamadas: pers.pendientes, unidades: pers.coches, fichado: ficha.conocido() }), e = $('pesq'); e.textContent = q; e.classList.toggle('hide', !q);
        $('money').textContent = E.dinero + ' €'; $('stars').textContent = '★'.repeat(estrellas); $('en').style.width = E.energia + '%';
      }
    },
    // ---------------------------------------- dentro de un local
    pinta(dt, T, inp, pares) {
      const S = dentro.sala, q = dentro.q;
      // empujones y agarrones te mueven; mientras te zarandean no andas
      if (q.empuje) { q.x += q.empuje[0] * dt; q.z += q.empuje[1] * dt; if (!(q.aturdido > 0)) q.empuje = null; } q.aturdido = Math.max(0, (q.aturdido || 0) - dt);
      andaDentro(S, q, dt, q.aturdido > 0 ? { ...inp, x: 0, y: 0 } : inp, vista.yaw, angDiff);
      if (q.v > .3) dentro.baila = false;
      const golpe = musica && dentro.tipo === 'disco' ? musica.golpe(T) : T * 2; S.anima(dt, T, golpe);
      if (dentro.tipo === 'disco' && !dentro.vivos && sim.R && S.gente.length) dentro.vivos = creaDentro(sim.R, S, { hora: sim.hora ?? 23, avisa: m => toast(m), echar: m => { dentro.echado = m; }, dice: (g, m) => toast('«' + m + '»') });
      dentro.vivos?.paso(Math.min(dt, .05), q, golpe, inp); sim.disco = dentro.vivos?.agarre || null;
      const C = sim.crowd; C.begin(q.x, q.z);
      if (vista.modo !== 2) {
        if (dentro.baila && q.v < .3) { yoPose.posa(baile(1, golpe, 0), { x: q.x, y: 0, z: q.z, h: q.h }); C.muneco(yoPose, p.look, 0, p.estilo || null); }
        else { yoAnda ||= creaAndante(p.look || 1); yoAnda.actualiza(Math.min(dt, .05), { x: q.x, z: q.z, h: q.h, v: q.v, susto: sim.disco ? 1 : 0 }, () => 0); C.muneco(yoAnda, p.look, 0, p.estilo || null); }
      }
      if (dentro.vivos) dentro.vivos.dibuja(C); else for (const n of S.gente) { const g = n._g ||= n.baila ? creaPosado() : creaAndante(n.look || 1); if (n.baila) g.posa(baile((n.look || 0) % 4, golpe, n.fase || 0), { x: n.x, y: n.y || 0, z: n.z, h: n.h }); else g.actualiza(Math.min(dt, .05), { x: n.x, z: n.z, h: n.h, v: 0 }, () => n.y || 0); C.muneco(g, n.look, 0); }
      for (const o of pares) if (o.dentro === S.clave) { // otros jugadores: tambien andan y bailan con su cuerpo
        let c = otros.get(o); if (!c) otros.set(o, c = { anda: creaAndante(o.look || 1), pose: creaPosado() });
        if (o.baila && (o.iv || 0) < .3) { c.pose.posa(baile(1, golpe, .5), { x: o.ix, y: 0, z: o.iz, h: o.ih }); C.muneco(c.pose, o.look, 0, o.estilo || null); }
        else { c.anda.actualiza(Math.min(dt, .05), { x: o.ix, z: o.iz, h: o.ih, v: o.iv || 0 }, () => 0); C.muneco(c.anda, o.look, 0, o.estilo || null); }
      }
      C.end(); miraDentro(S, camera, q, vista.yaw, vista.pitch, vista.modo === 2);
      if (dentro.echado) { const m = dentro.echado, esc = S.s; veto = Date.now() + 60000; dentro.echado = null; toast(m); sal(); return esc; }
      return S.s;
    },
    red() { return { ...aventura.red(), ...(dentro ? { in: dentro.sala.clave.slice(0, 40), ix: +dentro.q.x.toFixed(2), iz: +dentro.q.z.toFixed(2), ih: +dentro.q.h.toFixed(2), bl: dentro.baila ? 1 : 0 } : null) }; },
    // ---------------------------------------- mapas
    mapaMundo(g_, m) { transito.dibujaMapa(g_, m); },
    mapaIconos(g_, at, m, px, texto, W_, H_) {
      const punto = (q, col, r, nombre) => { const [i, j] = at(q.x, q.z); if (i < -20 || j < -20 || i > W_ + 20 || j > H_ + 20) return; g_.fillStyle = col; g_.strokeStyle = '#fff'; g_.lineWidth = 1.5 * px; g_.beginPath(); g_.arc(i, j, r * px, 0, 7); g_.fill(); g_.stroke(); if (nombre) texto(nombre, i, j + (r + 8) * px, 11, col); };
      if (m > 1.1) for (const r of comer) punto({ x: r.lx, z: r.lz }, '#1d8f5a', 4, m > 3.2 ? r.n : '');
      if (m > .09) for (const d of discos) punto(d, '#8a2fc0', 5, m > .7 ? d.n : '');
      if (m > .7) for (const a of transito.andenes) { const [i, j] = at(a.x, a.z); texto(a.n, i, j - 11 * px, 11, '#0d6a53'); }
      for (const h of hogares) punto(h, '#e0762a', 8, 'Tu casa');
      for (const c of polis) if (Math.hypot(c.x - p.x, c.z - p.z) < 250) punto(c, ['patrulla', 'control', 'base'].includes(c.modo) ? '#2f7bff' : Date.now() % 500 < 250 ? '#2f7bff' : '#ff3040', 4.5, '');
      // controles policiales avisados por conductores (estilo Waze)
      for (const k of pers.controlesAvisados()) {
        const [i, j] = at(k.x, k.z); if (i < -30 || j < -30 || i > W_ + 30 || j > H_ + 30) continue;
        const r = 10 * px;
        g_.fillStyle = '#1b5cf2'; g_.strokeStyle = '#fff'; g_.lineWidth = 2.2 * px;
        g_.beginPath(); g_.arc(i, j, r, 0, Math.PI * 2); g_.fill(); g_.stroke();
        // insignia de gorra policial blanca dentro del pin Waze
        g_.fillStyle = '#fff';
        g_.beginPath(); g_.moveTo(i - r * .55, j - r * .05); g_.lineTo(i, j - r * .55); g_.lineTo(i + r * .55, j - r * .05); g_.lineTo(i + r * .38, j + r * .36); g_.lineTo(i - r * .38, j + r * .36); g_.closePath(); g_.fill();
        g_.fillStyle = '#ffd13b'; g_.beginPath(); g_.arc(i, j - r * .12, r * .17, 0, Math.PI * 2); g_.fill();
        texto(m > .4 ? `Control policial (${k.votos || 1})` : 'Control', i, j + (r + 9) * px, 11, '#1242b8');
      }
      ocio.mapa(punto, m);
      vida.mapa(punto, m); aventura.mapa(punto);
      for (const q of puestos) punto(q, q.tipo === 'policia' ? '#1d4fd0' : '#d8323c', 7, m > .5 ? q.n : '');
    },
  };
}
