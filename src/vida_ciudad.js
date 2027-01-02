// Vida urbana ampliada al maximo detalle: estancos 3D con quiosco de prensa, barberias 3D con poste giratorio,
// torres de socorrista 3D en las playas con rescates en el mar, patrulla policial con baliza sobre infractores
// y el periodico autentico «Diario de Salou» ligado al alcalde, las politicas y los sucesos reales.
import * as THREE from 'three';
import { lienzo } from './interior.js';
import { Piezas } from './ocio/piezas.js';
import { PELOS, COLORES_PELO, BARBAS, normalizaEstilo } from './personaje.js';
import { azar } from './core/semilla.js';
import { PLAYAS, torreEn, rescateEn } from './world/playas.js';

const rnd = () => azar.flujo('vida_ciudad')();

const ESTANCOS = [
  ['Estanco Tabacos Nº 1', 'Carles Buïgas, 18', 41.0748, 1.1456],
  ['Estanco Ponent', 'Passeig Miramar, 32', 41.0764, 1.1322],
  ['Estanco Cambrils', 'Carrer del Doctor Gimbernat, 12', 41.0672, 1.0615],
];

const BARBERIAS = [
  ['Barbería Carles', 'Av. de Carles Buïgas, 26', 41.0741, 1.1471],
  ['Peluquería Ponent', 'Carrer de Barcelona, 29', 41.0769, 1.1338],
  ['Barber Club Salou', 'Via Roma, 14', 41.0785, 1.1404],
  ['Barbería Port', 'Carrer del Port, 8', 41.0659, 1.0628],
];

const CAT_COLOR = {
  Sucesos: '#b91c1c',
  Policía: '#1d4ed8',
  Playas: '#0284c7',
  Inmobiliaria: '#15803d',
  Tráfico: '#b45309',
  Ayuntamiento: '#6d28d9',
  Civismo: '#475569',
  Sociedad: '#be185d',
};

export function creaVidaCiudad({ jg, delitos, noticias, aplicaEstilo, guardaEstilo }) {
  const { scene, M, W, sim, p, E, gps, panel, toast, cobra, paga, puerta, marcaIcono, guarda, eco } = jg;
  const estancos = ESTANCOS.map(([n, dir, lat, lon]) => {
    const q = { ...puerta(...jg.geo(lat, lon)), tipo: 'estanco', n, dir };
    marcaIcono(q, '#7d1b24', 'T');
    return q;
  });
  const barberias = BARBERIAS.map(([n, dir, lat, lon]) => {
    const q = { ...puerta(...jg.geo(lat, lon)), tipo: 'barberia', n, dir };
    marcaIcono(q, '#5b2ca8', '✂');
    return q;
  });

  // texturas compartidas (bajo consumo VRAM, alta nitidez visual)
  const poleTex = lienzo(64, 128, g => {
    g.fillStyle = '#f8f8f5'; g.fillRect(0, 0, 64, 128);
    for (let y = -64; y < 192; y += 32) {
      g.fillStyle = '#d4202c'; g.beginPath(); g.moveTo(0, y); g.lineTo(64, y + 32); g.lineTo(64, y + 44); g.lineTo(0, y + 12); g.fill();
      g.fillStyle = '#1b4fb8'; g.beginPath(); g.moveTo(0, y + 16); g.lineTo(64, y + 48); g.lineTo(64, y + 60); g.lineTo(0, y + 28); g.fill();
    }
  });
  poleTex.wrapS = poleTex.wrapT = THREE.RepeatWrapping;
  const toldoEst = lienzo(128, 32, g => { for (let x = 0; x < 128; x += 16) { g.fillStyle = (x / 16) % 2 ? '#f4e6c6' : '#6d121a'; g.fillRect(x, 0, 16, 32); } });
  const toldoBarb = lienzo(128, 32, g => { for (let x = 0; x < 128; x += 16) { g.fillStyle = (x / 16) % 2 ? '#f4f1ea' : '#142b52'; g.fillRect(x, 0, 16, 32); } });
  const estSignTex = lienzo(256, 64, g => {
    g.fillStyle = '#6d121a'; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#f0c43d'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58);
    g.fillStyle = '#f7d25c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 30px system-ui,sans-serif'; g.fillText('TABACOS', 128, 28, 232);
    g.fillStyle = '#f4e6c6'; g.font = '700 11px system-ui,sans-serif'; g.fillText('ESTANCO · PRENSA · RASCA', 128, 50, 232);
  });
  const barbSignTex = lienzo(256, 64, g => {
    g.fillStyle = '#142b52'; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#f4e6c6'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 28px Georgia,serif'; g.fillText('BARBERÍA', 128, 29, 232);
    g.fillStyle = '#9dd0ff'; g.font = '700 11px system-ui,sans-serif'; g.fillText('CORTE · DEGRADADO · BARBA', 128, 50, 232);
  });
  const diarioRackTex = lienzo(64, 80, g => {
    g.fillStyle = '#f5efe0'; g.fillRect(0, 0, 64, 80);
    g.fillStyle = '#6d121a'; g.fillRect(0, 0, 64, 14);
    g.fillStyle = '#181818'; g.fillRect(6, 20, 52, 6); g.fillRect(6, 30, 34, 4); g.fillRect(6, 40, 50, 28);
    g.fillStyle = '#fff'; g.font = '800 8px serif'; g.textAlign = 'center'; g.fillText('DIARIO', 32, 10);
  });

  const sharedMats = {
    red: new THREE.MeshLambertMaterial({ color: '#d4202c' }),
    pole: new THREE.MeshLambertMaterial({ map: poleTex }),
    estToldo: new THREE.MeshLambertMaterial({ map: toldoEst, side: THREE.DoubleSide }),
    barbToldo: new THREE.MeshLambertMaterial({ map: toldoBarb, side: THREE.DoubleSide }),
    estSign: new THREE.MeshBasicMaterial({ map: estSignTex, side: THREE.DoubleSide }),
    barbSign: new THREE.MeshBasicMaterial({ map: barbSignTex, side: THREE.DoubleSide }),
    diario: new THREE.MeshLambertMaterial({ map: diarioRackTex }),
    win: new THREE.MeshLambertMaterial({ color: '#ffe3a8', emissive: '#ffbf66', emissiveIntensity: .35 }),
    flag: new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide }),
  };
  const sharedGeos = {
    sign: new THREE.PlaneGeometry(2.8, .66),
    blade: new THREE.PlaneGeometry(.58, .48),
    toldo: new THREE.PlaneGeometry(2.9, 1.05),
    win: new THREE.PlaneGeometry(1.15, 1.55),
    paper: new THREE.PlaneGeometry(.52, .64),
    pole: new THREE.CylinderGeometry(.095, .095, .72, 10),
    flag: new THREE.PlaneGeometry(.9, .5),
  };

  // ---- fachadas 3D de estancos y barberias con toldos, quiosco y postes giratorios (piezas estaticas combinadas)
  const poles = [];
  for (const s of [...estancos, ...barberias]) {
    if (!s.pared) continue;
    const isEst = s.tipo === 'estanco';
    const gy = W.groundY(s.x, s.z);
    const G = new THREE.Group();
    G.position.set(s.pared.x - Math.sin(s.h) * .22, gy, s.pared.z - Math.cos(s.h) * .22);
    G.rotation.y = s.h + Math.PI;

    const P = new Piezas();
    P.caja(2.94, .78, .12, isEst ? '#c9a45a' : '#f2efe6', 0, 3.18, .08);
    P.caja(.08, .55, .62, isEst ? '#c9a45a' : '#1b1d22', 1.52, 3.15, .36);
    if (isEst) {
      P.caja(.68, .92, .26, '#7c5534', 1.08, .46, .42);
    } else {
      for (const yy of [-.39, .39]) P.geo(new THREE.SphereGeometry(.105, 8, 6), '#c9a45a', -1.38, 1.98 + yy, .28);
    }
    G.add(P.malla(false));

    // cartel principal + banderola perpendicular
    const sign = new THREE.Mesh(sharedGeos.sign, isEst ? sharedMats.estSign : sharedMats.barbSign);
    sign.position.set(0, 3.18, .16); G.add(sign);
    const bladeFace = new THREE.Mesh(sharedGeos.blade, isEst ? sharedMats.estSign : sharedMats.barbSign);
    bladeFace.rotation.y = Math.PI / 2; bladeFace.position.set(1.57, 3.15, .36); G.add(bladeFace);
    const bladeFace2 = new THREE.Mesh(sharedGeos.blade, isEst ? sharedMats.estSign : sharedMats.barbSign);
    bladeFace2.rotation.y = -Math.PI / 2; bladeFace2.position.set(1.47, 3.15, .36); G.add(bladeFace2);

    // toldo rayado y escaparate iluminado
    const toldo = new THREE.Mesh(sharedGeos.toldo, isEst ? sharedMats.estToldo : sharedMats.barbToldo);
    toldo.position.set(0, 2.55, .52); toldo.rotation.x = -Math.PI * .36; G.add(toldo);
    const win = new THREE.Mesh(sharedGeos.win, sharedMats.win);
    win.position.set(-.68, 1.38, .09); G.add(win);

    if (isEst) {
      const paper = new THREE.Mesh(sharedGeos.paper, sharedMats.diario);
      paper.position.set(1.08, .58, .56); paper.rotation.x = -.12; G.add(paper);
    } else {
      const cyl = new THREE.Mesh(sharedGeos.pole, sharedMats.pole);
      cyl.position.set(-1.38, 1.98, .28); G.add(cyl); poles.push(cyl);
    }
    scene.add(G);
  }

  // ---- torres de socorrista 3D en las playas reales de Salou (1 malla estatica + bandera compartida por torre)
  const banderas = [];
  for (const [, bx, bz] of PLAYAS) {
    const sitio = torreEn(M, bx, bz); if (!sitio) continue; // sin arena no hay torre
    const [tx, tz] = sitio;
    const gy = W.groundY(tx, tz);
    const T = new THREE.Group(); T.position.set(tx, gy, tz);
    const P = new Piezas();
    for (const sx of [-.9, .9]) for (const sz of [-.9, .9]) P.caja(.14, 2.5, .14, '#7c5534', sx, 1.25, sz);
    P.caja(2.3, .14, 2.3, '#7c5534', 0, 2.45, 0)
     .caja(1.65, 1.55, 1.65, '#f2efe6', 0, 3.28, 0)
     .caja(2.2, .16, 2.2, '#d4202c', 0, 4.1, 0)
     .geo(new THREE.TorusGeometry(.28, .07, 6, 12), '#d4202c', .88, 3.05, .3, 0, Math.PI / 2, 0)
     .cil(.035, 1.8, '#f2efe6', -.85, 5.0, -.85, 6);
    T.add(P.malla(true));
    const flag = new THREE.Mesh(sharedGeos.flag, sharedMats.flag);
    flag.position.set(-.4, 5.65, -.85); T.add(flag); banderas.push(flag);
    scene.add(T);
    marcaIcono({ x: tx, z: tz }, '#d92626', '✚');
  }

  // ---- estado de turnos activos (policia / socorrista)
  let servicio = null;
  let boyaRescate = null, marcadorPoli = null;

  const rango = (tipo, xp) => {
    const n = Math.floor((xp || 0) / 3);
    if (tipo === 'policia') return ['Agente', 'Oficial', 'Inspector', 'Subcomisario', 'Comisario'][Math.min(4, n)];
    return ['Auxiliar', 'Socorrista', 'Patrón de Playa', 'Coordinador'][Math.min(3, n)];
  };

  function limpiaMarcadores() {
    if (boyaRescate) { scene.remove(boyaRescate); boyaRescate = null; }
    if (marcadorPoli) { scene.remove(marcadorPoli); marcadorPoli = null; }
  }

  function terminaServicio(msg) {
    if (!servicio) return;
    const t = servicio.tipo;
    servicio = null;
    limpiaMarcadores();
    gps.quita();
    aplicaEstilo(normalizaEstilo(E.perso), null);
    toast(msg || `Fin de turno de ${t}`);
  }

  function empiezaPolicia() {
    if (servicio?.tipo === 'policia') return terminaServicio('Has dejado el turno de Policía Local');
    if (jg.estrellas > 0) return toast('No puedes entrar de servicio estando buscado');
    limpiaMarcadores();
    servicio = { tipo: 'policia', targetId: null, resueltas: 0, proxT: 2, txt: 'Patrullando Salou · espera avisos' };
    aplicaEstilo(normalizaEstilo(E.perso), 'policia');
    const xp = eco.eco.xp?.policia || 0;
    toast(`👮 Turno iniciado (${rango('policia', xp)}). Detén infractores con E`);
    asignaAvisoPolicia();
  }

  function asignaAvisoPolicia() {
    if (servicio?.tipo !== 'policia') return;
    const ev = delitos.masCercano(p.x, p.z, 320) || delitos.aseguraAlguno();
    if (!ev) {
      servicio.targetId = null;
      servicio.txt = 'Patrullando Salou · atento a incidentes en la calle';
      return;
    }
    servicio.targetId = ev.id;
    servicio.txt = `Patrulla: ${ev.desc} en ${ev.calle}`;
    gps.pon(ev.x, ev.z, ev.desc, p);
  }

  function buscaRescate() {
    const [nombre, px, pz] = PLAYAS[Math.floor(rnd() * PLAYAS.length)], r = rescateEn(M, px, pz, rnd());
    return r && { nombre, ...r, fase: 0, look: 100 + Math.floor(rnd() * 5000) };
  }

  function empiezaSocorrista() {
    if (servicio?.tipo === 'socorrista') return terminaServicio('Has dejado el turno de socorrista');
    limpiaMarcadores();
    const xp = eco.eco.xp?.socorrista || 0;
    servicio = { tipo: 'socorrista', rescate: null, resueltas: 0, proxT: 1.5, txt: 'Vigilando la orilla' };
    aplicaEstilo(normalizaEstilo(E.perso), 'socorrista');
    toast(`🛟 Turno de ${rango('socorrista', xp)}. Acude a los rescates marcados`);
    asignaRescate();
  }

  function asignaRescate() {
    if (servicio?.tipo !== 'socorrista') return;
    const r = buscaRescate(); if (!r) return; // se intenta otra vez al cabo de unos segundos
    servicio.rescate = r;
    servicio.txt = `Rescate en ${r.nombre}: nada hasta el bañista`;
    gps.pon(r.x, r.z, `Bañista en ${r.nombre}`, p);
    toast(`🛟 Alerta en ${r.nombre}: bañista en apuros`);
    if (!boyaRescate) {
      const G = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.55, .14, 8, 16), sharedMats.red);
      ring.rotation.x = Math.PI / 2; G.add(ring);
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 1.3, 6), new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false }));
      beacon.position.y = .65; G.add(beacon);
      boyaRescate = G;
      scene.add(G);
    }
  }

  // ---- estanco: tabaco, puro, mechero, rasca y gana, prensa y bono bus
  function abreEstanco(s) {
    E.inv ||= {};
    const rasca = () => {
      if (!paga(5)) return;
      const r = rnd();
      const premio = r < .02 ? 150 : r < .08 ? 50 : r < .22 ? 15 : r < .42 ? 5 : 0;
      if (premio > 0) {
        cobra(premio, 'rasca y gana');
        if (premio >= 50) noticias.registra('rasca_premio', { barrio: 'Salou', eur: premio }, { enfriar: 10 });
      } else toast('Sin premio esta vez. ¡Suerte a la próxima!');
    };
    const fuma = (nom, eur, seg, dmg, que) => {
      if (!paga(eur)) return;
      E.inv[que] = (E.inv[que] || 0) + 1;
      p.fuma = seg;
      p.hp = Math.max(20, p.hp - dmg);
      E.energia = Math.min(100, E.energia + 10);
      toast(`${nom} encendido`);
    };
    panel(s.n, `${s.dir} · Tienes ${E.dinero} €`, [
      ['Tabaco (cajetilla) · 6 €', () => fuma('Cigarro', 6, 45, 2, 'tabaco')],
      ['Puro habano · 12 €', () => fuma('Puro', 12, 70, 3, 'puro')],
      ['Mechero · 2 €', () => { if (paga(2)) { E.inv.mechero = (E.inv.mechero || 0) + 1; toast('Has comprado un mechero'); } }],
      ['Rasca y gana · 5 € (premios hasta 150 €)', rasca],
      ['Prensa: Diario de Salou · 1 €', () => { if (paga(1)) abreNoticias(); }],
      ['Bono bus 10 viajes · 10 €', () => { if (paga(10)) { E.inv.bonoBus = (E.inv.bonoBus || 0) + 10; toast('Bono bus recargado (+10 viajes)'); } }],
    ]);
  }

  // ---- barberia: pelo, color y barba persistentes
  function abreBarberia(s) {
    const est = normalizaEstilo(E.perso);
    panel(s.n, `${s.dir} · Pelo: ${PELOS.find(x => x[0] === est.pelo)?.[1]} · Tienes ${E.dinero} €`, [
      ['Cortes de pelo', () => panel(s.n + ' · Cortes', 'Se ve al instante en tu personaje', PELOS.map(([id, nom, eur]) => [
        `${nom}${est.pelo === id ? ' ✓' : ''}${eur ? ' · ' + eur + ' €' : ' · gratis'}`,
        () => {
          if (est.pelo !== id && eur > 0 && !paga(eur)) return;
          guardaEstilo({ ...est, pelo: id });
          noticias.registra('barberia', { barrio: 'Salou' }, { silencio: true, enfriar: 300 });
          toast('Nuevo corte: ' + nom);
          abreBarberia(s);
        },
      ]))],
      ['Color / tinte de pelo', () => panel(s.n + ' · Color', 'Elige el tono de tu pelo', COLORES_PELO.map(([hex, nom, eur]) => [
        `${nom}${est.colorPelo === hex ? ' ✓' : ''}${eur ? ' · ' + eur + ' €' : ' · gratis'}`,
        () => {
          if (est.colorPelo !== hex && eur > 0 && !paga(eur)) return;
          guardaEstilo({ ...est, colorPelo: hex });
          toast('Nuevo color: ' + nom);
          abreBarberia(s);
        },
      ]))],
      ['Barba / bigote', () => panel(s.n + ' · Barba', 'Personaliza tu estilo facial', BARBAS.map(([id, nom, eur]) => [
        `${nom}${est.barba === id ? ' ✓' : ''}${eur ? ' · ' + eur + ' €' : ' · gratis'}`,
        () => {
          if (est.barba !== id && !paga(eur)) return;
          guardaEstilo({ ...est, barba: id });
          toast('Estilo facial: ' + nom);
          abreBarberia(s);
        },
      ]))],
    ]);
  }

  // ---- fotografias editoriales generadas en lienzo para el periodico (cero peso extra en el bundle)
  const fotoCache = new Map();
  const PIE_FOTO = {
    policia: 'Dispositivo de la Policía Local en una avenida de Salou.',
    sucesos: 'Tramo urbano de Salou tras un aviso vecinal.',
    playa: 'Vista de la costa y puesto de salvamento en Llevant.',
    inmo: 'Edificios residenciales y terrazas junto al frente marítimo.',
    trafico: 'Circulación en los accesos principales del municipio.',
    alcalde: 'Fachada institucional y actividad diaria en el centro.',
    comercio: 'Comercios de proximidad en el eje de Carrer de Barcelona.',
    ciudad: 'Paseo marítimo y ambiente cotidiano en Salou.',
  };
  function fotoPrensa(tipo = 'ciudad') {
    if (fotoCache.has(tipo)) return fotoCache.get(tipo);
    const W_ = 480, H_ = 270, cv = document.createElement('canvas');
    cv.width = W_; cv.height = H_;
    const g = cv.getContext('2d');
    const grad = (y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([t, c]) => gr.addColorStop(t, c)); return gr; };

    if (tipo === 'playa') {
      g.fillStyle = grad(0, 145, [[0, '#2a6f9e'], [.65, '#7cc0d8'], [1, '#dfeaf0']]); g.fillRect(0, 0, W_, 145);
      g.fillStyle = '#fff5c8'; g.beginPath(); g.arc(385, 52, 26, 0, 7); g.fill();
      g.fillStyle = grad(138, 195, [[0, '#146282'], [1, '#2898b0']]); g.fillRect(0, 138, W_, 58);
      g.fillStyle = 'rgba(255,255,255,.55)'; for (let x = 0; x < W_; x += 38) g.fillRect(x, 184 + (x % 3), 26, 3);
      g.fillStyle = grad(188, H_, [[0, '#e3c78f'], [1, '#bfa16c']]); g.fillRect(0, 188, W_, H_ - 188);
      // torre de socorrista
      g.fillStyle = '#6c492a'; g.fillRect(286, 152, 7, 68); g.fillRect(344, 152, 7, 68); g.fillRect(278, 150, 82, 8);
      g.fillStyle = '#f2ede0'; g.fillRect(290, 108, 56, 44);
      g.fillStyle = '#c42424'; g.fillRect(278, 98, 80, 12);
      g.fillStyle = '#1b3d5a'; g.fillRect(298, 118, 40, 18);
      g.strokeStyle = '#ece6d8'; g.lineWidth = 3; g.beginPath(); g.moveTo(286, 100); g.lineTo(286, 60); g.stroke();
      g.fillStyle = '#eab308'; g.fillRect(287, 62, 26, 14);
      // palmera del paseo a la izquierda
      g.strokeStyle = '#3b2b1e'; g.lineWidth = 10; g.beginPath(); g.moveTo(54, 270); g.quadraticCurveTo(68, 165, 96, 86); g.stroke();
      g.fillStyle = '#1f4f2c'; for (let i = 0; i < 8; i++) { g.save(); g.translate(96, 84); g.rotate(i * .78); g.beginPath(); g.ellipse(34, 0, 42, 8, 0, 0, 7); g.fill(); g.restore(); }
    } else if (tipo === 'policia' || tipo === 'sucesos') {
      g.fillStyle = grad(0, 170, [[0, '#0d1524'], [.65, '#1d2d44'], [1, '#3b4a5e']]); g.fillRect(0, 0, W_, 170);
      // silueta edificios Salou
      g.fillStyle = '#121a26';
      for (const [bx, bw, bh] of [[0, 74, 140], [72, 64, 118], [134, 86, 152], [218, 70, 105], [286, 95, 138], [380, 100, 150]]) {
        g.fillRect(bx, 172 - bh, bw - 3, bh);
        g.fillStyle = '#f2cf7e';
        for (let wy = 178 - bh; wy < 156; wy += 18) for (let wx = bx + 8; wx < bx + bw - 14; wx += 15) if (((wx * 7 + wy * 3) % 5) === 0) g.fillRect(wx, wy, 7, 9);
        g.fillStyle = '#121a26';
      }
      g.fillStyle = grad(168, H_, [[0, '#272c33'], [1, '#12151a']]); g.fillRect(0, 168, W_, H_ - 168);
      // reflejos sirenas en asfalto
      const gB = g.createRadialGradient(185, 188, 6, 185, 198, 120); gB.addColorStop(0, 'rgba(56,142,255,.78)'); gB.addColorStop(1, 'rgba(56,142,255,0)');
      g.fillStyle = gB; g.fillRect(40, 110, 280, 155);
      const gR = g.createRadialGradient(295, 188, 6, 295, 198, 115); gR.addColorStop(0, 'rgba(239,68,68,.72)'); gR.addColorStop(1, 'rgba(239,68,68,0)');
      g.fillStyle = gR; g.fillRect(160, 110, 280, 155);
      // coche patrulla o escena de calle
      g.fillStyle = '#e7edf5'; g.fillRect(152, 182, 176, 44);
      g.fillStyle = '#17386d'; g.fillRect(152, 206, 176, 16);
      g.fillStyle = '#243447'; g.beginPath(); g.moveTo(182, 182); g.lineTo(204, 154); g.lineTo(286, 154); g.lineTo(306, 182); g.closePath(); g.fill();
      g.fillStyle = '#2563eb'; g.fillRect(218, 146, 24, 9); g.fillStyle = '#ef4444'; g.fillRect(244, 146, 24, 9);
      g.fillStyle = '#0d1015'; g.beginPath(); g.arc(192, 228, 18, 0, 7); g.arc(292, 228, 18, 0, 7); g.fill();
      g.fillStyle = '#94a3b8'; g.beginPath(); g.arc(192, 228, 9, 0, 7); g.arc(292, 228, 9, 0, 7); g.fill();
    } else if (tipo === 'inmo') {
      g.fillStyle = grad(0, 190, [[0, '#3675a6'], [1, '#cfe4f2']]); g.fillRect(0, 0, W_, 190);
      g.fillStyle = '#1d7898'; g.fillRect(0, 186, W_, 36);
      g.fillStyle = '#d4c8ae'; g.fillRect(0, 218, W_, 52);
      // torres residenciales mediterraneas con terrazas
      const bloques = [[34, 96, 175, '#f2e8d2'], [138, 114, 205, '#e8cda8'], [262, 104, 162, '#f5f1e6'], [374, 82, 140, '#e3be96']];
      for (const [bx, bw, bh, bc] of bloques) {
        g.fillStyle = bc; g.fillRect(bx, 224 - bh, bw, bh);
        g.fillStyle = '#475569';
        for (let wy = 232 - bh; wy < 208; wy += 24) {
          g.fillRect(bx + 10, wy, bw - 20, 11);
          g.fillStyle = '#fff9eb'; g.fillRect(bx + 6, wy + 11, bw - 12, 4);
          g.fillStyle = '#475569';
        }
      }
      g.fillStyle = '#b91c1c'; g.fillRect(154, 142, 68, 22);
      g.fillStyle = '#fff'; g.font = '900 11px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('SE VENDE', 188, 157);
    } else if (tipo === 'trafico') {
      g.fillStyle = grad(0, 155, [[0, '#2a3a5e'], [.6, '#8b5a52'], [1, '#e69d62']]); g.fillRect(0, 0, W_, 155);
      g.fillStyle = '#2d3138'; g.fillRect(0, 152, W_, H_ - 152);
      g.fillStyle = '#1b2029'; g.fillRect(0, 96, 128, 62); g.fillRect(352, 86, 128, 72);
      // perspectiva de avenida y estelas de faros
      g.strokeStyle = 'rgba(255,244,210,.55)'; g.lineWidth = 3; g.setLineDash([18, 14]);
      g.beginPath(); g.moveTo(240, 154); g.lineTo(240, 270); g.stroke(); g.setLineDash([]);
      g.strokeStyle = 'rgba(255,235,175,.85)'; g.lineWidth = 5; g.beginPath(); g.moveTo(190, 162); g.lineTo(74, 268); g.moveTo(212, 162); g.lineTo(132, 268); g.stroke();
      g.strokeStyle = 'rgba(239,68,68,.85)'; g.lineWidth = 5; g.beginPath(); g.moveTo(268, 162); g.lineTo(350, 268); g.moveTo(292, 162); g.lineTo(418, 268); g.stroke();
      // semaforo en primer plano
      g.fillStyle = '#15181d'; g.fillRect(348, 52, 10, 150); g.fillRect(334, 58, 36, 76);
      g.fillStyle = '#ef4444'; g.beginPath(); g.arc(352, 76, 9, 0, 7); g.fill();
      g.fillStyle = '#475569'; g.beginPath(); g.arc(352, 98, 8, 0, 7); g.arc(352, 118, 8, 0, 7); g.fill();
    } else if (tipo === 'alcalde') {
      g.fillStyle = grad(0, 180, [[0, '#3b73a5'], [1, '#d8e9f3']]); g.fillRect(0, 0, W_, 180);
      g.fillStyle = '#d7cbb4'; g.fillRect(0, 180, W_, 90);
      // fachada consistorial con soportales y banderas
      g.fillStyle = '#f2e8d4'; g.fillRect(72, 62, 336, 134);
      g.fillStyle = '#c9b896'; g.fillRect(62, 54, 356, 14);
      g.fillStyle = '#334155';
      for (let i = 0; i < 5; i++) {
        g.beginPath(); g.arc(118 + i * 61, 162, 20, Math.PI, 0); g.lineTo(138 + i * 61, 196); g.lineTo(98 + i * 61, 196); g.closePath(); g.fill();
        g.fillRect(106 + i * 61, 86, 24, 34);
      }
      g.fillStyle = '#facc15'; g.fillRect(222, 28, 36, 22);
      g.fillStyle = '#b91c1c'; for (let sy = 31; sy < 49; sy += 6) g.fillRect(222, sy, 36, 3);
      g.fillStyle = '#1f2937'; g.fillRect(218, 22, 3, 44);
    } else if (tipo === 'comercio') {
      g.fillStyle = grad(0, 140, [[0, '#5a8eb8'], [1, '#e6eef2']]); g.fillRect(0, 0, W_, 140);
      g.fillStyle = '#efe2c6'; g.fillRect(0, 44, W_, 162);
      g.fillStyle = '#c7bfb0'; g.fillRect(0, 206, W_, 64);
      // fachadas de locales comerciales con toldos rayados
      const tiendas = [[24, 136, '#007a3d', '#f5c400'], [172, 136, '#6d121a', '#f4e6c6'], [320, 136, '#142b52', '#f5f1e8']];
      for (const [tx, tw, c1, c2] of tiendas) {
        g.fillStyle = c1; g.fillRect(tx, 92, tw, 24);
        g.fillStyle = '#24303e'; g.fillRect(tx + 8, 138, tw - 16, 68);
        g.fillStyle = 'rgba(255,224,158,.42)'; g.fillRect(tx + 14, 144, tw - 28, 52);
        for (let sx = 0; sx < tw; sx += 17) { g.fillStyle = ((sx / 17) % 2) ? c2 : c1; g.fillRect(tx + sx, 116, 17, 22); }
      }
    } else {
      // ciudad / Passeig Jaume I
      g.fillStyle = grad(0, 155, [[0, '#2a6f9e'], [.7, '#87c0d8'], [1, '#f3d9a8']]); g.fillRect(0, 0, W_, 155);
      g.fillStyle = '#186c8c'; g.fillRect(0, 152, W_, 42);
      g.fillStyle = '#dcd0b6'; g.fillRect(0, 192, W_, 78);
      for (const px of [84, 210, 355]) {
        g.strokeStyle = '#5c4028'; g.lineWidth = 8; g.beginPath(); g.moveTo(px, 232); g.quadraticCurveTo(px + 10, 148, px + 18, 92); g.stroke();
        g.fillStyle = '#265c32'; for (let i = 0; i < 7; i++) { g.save(); g.translate(px + 18, 90); g.rotate(i * .9); g.beginPath(); g.ellipse(26, 0, 32, 6, 0, 0, 7); g.fill(); g.restore(); }
      }
    }

    // grano sutil de papel prensa y viñeteado editorial
    g.fillStyle = 'rgba(34,26,16,.08)';
    for (let y = 0; y < H_; y += 3) for (let x = (y % 6) ? 0 : 2; x < W_; x += 6) if (((x * 13 + y * 7) % 11) === 0) g.fillRect(x, y, 2, 1);
    const vig = g.createRadialGradient(W_ / 2, H_ / 2, H_ * .35, W_ / 2, H_ / 2, W_ * .62);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(20,14,8,.32)');
    g.fillStyle = vig; g.fillRect(0, 0, W_, H_);

    const url = cv.toDataURL('image/jpeg', .84);
    fotoCache.set(tipo, url);
    return url;
  }

  // ---- periodico autentico «Diari de Salou»
  let diarioEl = null;
  function cierraNoticias() { if (diarioEl) diarioEl.classList.add('hide'); }
  function abreNoticias() {
    document.exitPointerLock?.();
    if (!diarioEl) {
      diarioEl = document.createElement('div');
      diarioEl.id = 'diario';
      diarioEl.className = 'hide';
      document.body.append(diarioEl);
    }
    const o = noticias.politica();
    const est = noticias.est;
    const seg = Math.max(0, 100 - (est.crimen || 0));
    const idx = eco.eco.mercado?.indices || {};
    const fmtPct = v => { const p_ = Math.round(((v || 1) * (o.inmoK || 1) - 1) * 100); return `<span class="dIdx ${p_ >= 0 ? 'up' : 'dn'}">${p_ >= 0 ? '▲ +' : '▼ '}${p_}%</span>`; };
    const ef = [];
    if (o.inmoK !== 1) ef.push(`Vivienda ${o.inmoK > 1 ? '+' : ''}${Math.round((o.inmoK - 1) * 100)}%`);
    if (o.poliK !== 1) ef.push(`Policía +${Math.round((o.poliK - 1) * 100)}%`);
    if (o.socorristaK !== 1) ef.push(`Playas +${Math.round((o.socorristaK - 1) * 100)}%`);
    if (o.ocioK !== 1) ef.push(`Ocio ${o.ocioK > 1 ? '+' : ''}${Math.round((o.ocioK - 1) * 100)}%`);

    const lista = noticias.lista || [];
    const lead = lista[0];
    const secundarias = lista.slice(1, 3);
    const breves = lista.slice(3, 14);
    const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const edNum = 1480 + (est.dia || 1);

    diarioEl.innerHTML = `
      <div class="dPaper" role="dialog" aria-label="Diari de Salou">
        <header class="dHeader">
          <div class="dEars">
            <div class="dEar">Edició Costa Daurada<br>Salou · Cambrils · La Pineda</div>
            <div class="dEar">Any XLII · Núm. ${edNum}<br>Preu: 1,50 €</div>
          </div>
          <div class="dMast">DIARI DE SALOU</div>
          <div class="dMotto">«Crònica independent de la vida urbana, la costa i el municipi»</div>
          <button type="button" id="dClose" aria-label="Cerrar periódico">×</button>
        </header>
        <div class="dDateline">
          <span>Salou, Tarragona · Día ${est.dia || 1}</span>
          <span>Alcaldia: ${esc(est.alcalde)}</span>
          <span>Seguretat urbana: ${seg}%</span>
        </div>
        <div class="dCols">
          <main class="dMain">
            ${lead ? `
              <article class="dLead">
                <div><span class="dKicker" style="background:${CAT_COLOR[lead.cat] || '#2b241c'}">${esc(lead.cat)}</span><span class="dByline">${esc(lead.firma || 'Redacció Salou')} · ${esc(lead.h)}</span></div>
                <h2>${esc(lead.txt)}</h2>
                <figure class="dFigure">
                  <img src="${fotoPrensa(lead.foto || 'ciudad')}" alt="${esc(lead.cat)}">
                  <figcaption><span>${esc(PIE_FOTO[lead.foto] || PIE_FOTO.ciudad)}</span><span>Foto: Redacció</span></figcaption>
                </figure>
                <p class="dCopy">${esc(lead.cuerpo || 'La jornada avanza en Salou con actividad continua en los principales ejes comerciales, paseos marítimos y zonas residenciales.')}</p>
              </article>` : ''}
            ${secundarias.length ? `<hr class="dRule"><div class="dSubGrid">${secundarias.map(it => `
              <article class="dStory">
                <div><span class="dKicker" style="background:${CAT_COLOR[it.cat] || '#2b241c'}">${esc(it.cat)}</span><small>${esc(it.h)}</small></div>
                <h3>${esc(it.txt)}</h3>
                <figure class="dFigure"><img src="${fotoPrensa(it.foto || 'ciudad')}" alt="${esc(it.cat)}"></figure>
                <p>${esc(it.cuerpo || 'Seguimiento informativo desde la redacción local de Salou.')}</p>
              </article>`).join('')}</div>` : ''}
          </main>
          <aside class="dSide">
            <section class="dBox">
              <h4>Ajuntament de Salou</h4>
              <div class="dStat"><span>Alcalde</span><b>${esc(est.alcalde)}</b></div>
              <div class="dStat"><span>Aprobación</span><b>${est.aprobacion}%</b></div>
              <div class="dStat"><span>Calma ciudadana</span><b>${seg}%</b></div>
              <div class="dOrdTxt"><b>${esc(o.titulo)}:</b> ${esc(o.resumen)}</div>
              <div class="dPills">${ef.map(t => `<span>${esc(t)}</span>`).join('')}</div>
            </section>
            <section class="dBox">
              <h4>Mercat Immobiliari</h4>
              ${Object.entries(idx).map(([b, v]) => `<div class="dStat"><span>${esc(b)}</span>${fmtPct(v)}</div>`).join('') || '<div class="dOrdTxt">Sin variaciones recientes.</div>'}
            </section>
            <section class="dBox">
              <h4>Última Hora · Breus</h4>
              <div class="dBriefs">
                ${breves.map(it => `<div class="dBrief"><span class="dKicker" style="background:${CAT_COLOR[it.cat] || '#334155'}">${esc(it.cat)}</span><small>${esc(it.h)}</small><h5>${esc(it.txt)}</h5></div>`).join('') || '<div class="dOrdTxt">Sin más avisos en esta edición.</div>'}
              </div>
            </section>
          </aside>
        </div>
      </div>`;
    diarioEl.querySelector('#dClose').onclick = cierraNoticias;
    diarioEl.onclick = e => { if (e.target === diarioEl) cierraNoticias(); };
    diarioEl.classList.remove('hide');
    diarioEl.querySelector('.dPaper').scrollTop = 0;
  }

  let lastDanger = '#facc15';
  function paso(dt, T) {
    if (p.fuma > 0) p.fuma = Math.max(0, p.fuma - dt);
    // animacion continua: postes de barberia girando y banderas de playa ondeando
    for (let i = 0; i < poles.length; i++) poles[i].rotation.y = T * 2.2 + i;
    const danger = (noticias.est.crimen || 0) > 60 ? '#ef4444' : '#facc15';
    if (danger !== lastDanger) { lastDanger = danger; sharedMats.flag.color.set(danger); }
    for (let i = 0; i < banderas.length; i++) banderas[i].rotation.y = Math.sin(T * 2.8 + i) * .28;
    if (!servicio) return;

    if (servicio.tipo === 'policia') {
      if (jg.estrellas > 0) return terminaServicio('Turno suspendido: tienes antecedentes activos');
      let ev = delitos.activos.find(a => a.id === servicio.targetId);
      if (!ev) {
        if ((servicio.proxT -= dt) <= 0) { servicio.proxT = 8; asignaAvisoPolicia(); }
        return;
      }
      if (!marcadorPoli) {
        const G = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.RingGeometry(.7, 1.1, 16), new THREE.MeshBasicMaterial({ color: '#ff3040', side: THREE.DoubleSide, toneMapped: false }));
        ring.rotation.x = -Math.PI / 2; G.add(ring);
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(.28, 0), new THREE.MeshBasicMaterial({ color: '#2f7bff', toneMapped: false }));
        beacon.position.y = 2.65; G.add(beacon);
        marcadorPoli = G;
        scene.add(G);
      }
      marcadorPoli.visible = true;
      marcadorPoli.position.set(ev.x, W.groundY(ev.x, ev.z) + .22, ev.z);
      const b = marcadorPoli.children[1];
      b.position.y = 2.55 + Math.sin(T * 6) * .18;
      b.rotation.y = T * 4;
      b.material.color.set(Math.sin(T * 10) > 0 ? '#ff3040' : '#2f7bff');
    } else if (servicio.tipo === 'socorrista') {
      const r = servicio.rescate;
      if (!r) {
        if ((servicio.proxT -= dt) <= 0) { servicio.proxT = 7; asignaRescate(); }
        return;
      }
      const d = r.fase === 0 ? Math.hypot(p.x - r.x, p.z - r.z) : Math.hypot(p.x - r.sx, p.z - r.sz);
      if (boyaRescate) {
        boyaRescate.visible = true;
        boyaRescate.position.set(r.fase === 0 ? r.x : r.sx, r.fase === 0 ? Math.sin(T * 3) * .18 : W.groundY(r.sx, r.sz) + .5, r.fase === 0 ? r.z : r.sz);
        boyaRescate.rotation.y = T * 1.5;
      }
      if (r.fase === 0 && d < 6.5) {
        r.fase = 1;
        servicio.txt = `Lleva al bañista a la orilla de ${r.nombre}`;
        gps.pon(r.sx, r.sz, `Orilla de ${r.nombre}`, p);
        toast('¡Lo tienes! Llévalo hasta la orilla');
      } else if (r.fase === 1 && d < 9) {
        const xp = (eco.eco.xp.socorrista || 0) + 1; eco.eco.xp.socorrista = xp;
        const paga_ = Math.round((45 + Math.min(4, Math.floor(xp / 3)) * 12) * eco.temporada() * (noticias.politica().socorristaK || 1));
        noticias.registra('rescate', { calle: r.nombre }, { enfriar: 10 }); sim.fama?.hecho('rescate', .7, r.nombre);
        cobra(paga_, `rescate en ${r.nombre}`);
        servicio.resueltas++; servicio.rescate = null; servicio.proxT = 8;
        if (boyaRescate) boyaRescate.visible = false;
        gps.quita();
        if (xp % 3 === 0) toast('Ascenso: ' + rango('socorrista', xp));
      }
    }
  }

  function dibuja(C, T) {
    if (servicio?.tipo === 'socorrista' && servicio.rescate?.fase === 0) {
      const r = servicio.rescate;
      sim.cuerpoDe(r, C, r.x, r.z, Math.atan2(p.x - r.x, p.z - r.z), r.look, { y: -1.15 + Math.sin(T * 3) * .1, modo: 'ahoga', beach: 1 });
    }
  }

  // el infractor que se puede detener ahora mismo: a pie, de cerca; al volante, a los coches de alrededor
  const aTiro = () => { if (servicio?.tipo !== 'policia' || p.down) return null; const alVolante = p.mode === 'car', ev = delitos.masCercano(p.x, p.z, alVolante ? 16 : 9.5); return ev && (p.mode === 'foot' || alVolante && ev.kind === 'car') ? ev : null; };

  function contexto(prueba, a) {
    if (p.mode === 'foot') for (const s of estancos) if (Math.abs(s.x - p.x) < 5 && Math.abs(s.z - p.z) < 5) prueba(a(s), 3.6, `Entrar · ${s.n.slice(0, 20)}`, () => jg.entraTienda ? jg.entraTienda({ ...s, id: 9100 + estancos.indexOf(s), bg: '#6d121a', fg: '#f7d25c' }) : abreEstanco(s));
    if (p.mode === 'foot') for (const s of barberias) if (Math.abs(s.x - p.x) < 5 && Math.abs(s.z - p.z) < 5) prueba(a(s), 3.6, `Entrar · ${s.n.slice(0, 20)}`, () => jg.entraTienda ? jg.entraTienda({ ...s, id: 9200 + barberias.indexOf(s), bg: '#142b52', fg: '#f4e6c6' }) : abreBarberia(s));
    {
      const ev = aTiro();
      if (ev) prueba(-1, 8.5, ev.kind === 'car' ? 'Multar conductor' : 'Detener infractor', () => {
        const res = delitos.detiene(ev.id, p);
        if (!res) return;
        const xp = (eco.eco.xp.policia || 0) + 1; eco.eco.xp.policia = xp;
        const mult = (1 + Math.min(4, Math.floor(xp / 3)) * .2) * (noticias.politica().poliK || 1);
        cobra(Math.round(res.paga * mult), res.kind === 'car' ? 'multa impuesta' : 'infractor detenido');
        servicio.resueltas++; servicio.targetId = null; servicio.proxT = 5;
        if (marcadorPoli) marcadorPoli.visible = false;
        gps.quita();
        if (xp % 3 === 0) toast('Ascenso: ' + rango('policia', xp));
      });
    }
  }

  function mapa(punto, m) {
    if (m > .3) {
      for (const s of estancos) punto(s, '#7d1b24', 5, m > .9 ? 'Estanco' : '');
      for (const s of barberias) punto(s, '#5b2ca8', 5, m > .9 ? 'Barbería' : '');
    }
  }

  return {
    estancos, barberias,
    get servicio() { return servicio; }, aTiro,
    textoServicio: () => servicio?.txt || '',
    empiezaPolicia, empiezaSocorrista, terminaServicio,
    abreNoticias, cierraNoticias, abreBarberia, abreEstanco,
    paso, dibuja, contexto, mapa,
  };
}
