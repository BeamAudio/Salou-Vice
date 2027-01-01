// Vida urbana ampliada al maximo detalle: estancos 3D con quiosco de prensa, barberias 3D con poste giratorio,
// torres de socorrista 3D en las playas con rescates en el mar, patrulla policial con baliza sobre infractores
// y el periodico autentico «Diario de Salou» ligado al alcalde, las politicas y los sucesos reales.
import * as THREE from 'three';
import { lienzo } from './interior.js';
import { PELOS, COLORES_PELO, BARBAS, normalizaEstilo } from './personaje.js';
import { azar } from './core/semilla.js';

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

const PLAYAS = [
  ['Platja de Llevant', 41.0740, 1.1390],
  ['Platja de Ponent', 41.0755, 1.1255],
  ['Platja dels Capellans', 41.0715, 1.1538],
  ['Platja Llarga', 41.0698, 1.1632],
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
    gold: new THREE.MeshLambertMaterial({ color: '#c9a45a' }),
    dark: new THREE.MeshLambertMaterial({ color: '#1b1d22' }),
    wood: new THREE.MeshLambertMaterial({ color: '#7c5534' }),
    white: new THREE.MeshLambertMaterial({ color: '#f2efe6' }),
    red: new THREE.MeshLambertMaterial({ color: '#d4202c' }),
    pole: new THREE.MeshLambertMaterial({ map: poleTex }),
    estToldo: new THREE.MeshLambertMaterial({ map: toldoEst, side: THREE.DoubleSide }),
    barbToldo: new THREE.MeshLambertMaterial({ map: toldoBarb, side: THREE.DoubleSide }),
    estSign: new THREE.MeshBasicMaterial({ map: estSignTex, side: THREE.DoubleSide }),
    barbSign: new THREE.MeshBasicMaterial({ map: barbSignTex, side: THREE.DoubleSide }),
    diario: new THREE.MeshLambertMaterial({ map: diarioRackTex }),
    win: new THREE.MeshLambertMaterial({ color: '#ffe3a8', emissive: '#ffbf66', emissiveIntensity: .35 }),
  };

  // ---- fachadas 3D de estancos y barberias con toldos, quiosco y postes giratorios
  const poles = [];
  for (const s of [...estancos, ...barberias]) {
    if (!s.pared) continue;
    const isEst = s.tipo === 'estanco';
    const gy = W.groundY(s.x, s.z);
    const G = new THREE.Group();
    G.position.set(s.pared.x - Math.sin(s.h) * .22, gy, s.pared.z - Math.cos(s.h) * .22);
    G.rotation.y = s.h + Math.PI;

    // cartel principal + banderola perpendicular
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, .66), isEst ? sharedMats.estSign : sharedMats.barbSign);
    sign.position.set(0, 3.18, .16); G.add(sign);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.94, .78, .12), isEst ? sharedMats.gold : sharedMats.white);
    frame.position.set(0, 3.18, .08); G.add(frame);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.08, .55, .62), isEst ? sharedMats.gold : sharedMats.dark);
    blade.position.set(1.52, 3.15, .36); G.add(blade);
    const bladeFace = new THREE.Mesh(new THREE.PlaneGeometry(.58, .48), isEst ? sharedMats.estSign : sharedMats.barbSign);
    bladeFace.rotation.y = Math.PI / 2; bladeFace.position.set(1.57, 3.15, .36); G.add(bladeFace);
    const bladeFace2 = bladeFace.clone(); bladeFace2.rotation.y = -Math.PI / 2; bladeFace2.position.x = 1.47; G.add(bladeFace2);

    // toldo rayado y escaparate iluminado
    const toldo = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.05), isEst ? sharedMats.estToldo : sharedMats.barbToldo);
    toldo.position.set(0, 2.55, .52); toldo.rotation.x = -Math.PI * .36; G.add(toldo);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.55), sharedMats.win);
    win.position.set(-.68, 1.38, .09); G.add(win);

    if (isEst) {
      // expositor de prensa Diario de Salou en la acera
      const rack = new THREE.Mesh(new THREE.BoxGeometry(.68, .92, .26), sharedMats.wood);
      rack.position.set(1.08, .46, .42); G.add(rack);
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(.52, .64), sharedMats.diario);
      paper.position.set(1.08, .58, .56); paper.rotation.x = -.12; G.add(paper);
    } else {
      // poste giratorio clasico de barberia
      const pg = new THREE.Group();
      pg.position.set(-1.38, 1.98, .28);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(.095, .095, .72, 10), sharedMats.pole);
      pg.add(cyl); poles.push(cyl);
      for (const yy of [-.39, .39]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(.105, 8, 6), sharedMats.gold);
        cap.position.y = yy; pg.add(cap);
      }
      G.add(pg);
    }
    scene.add(G);
  }

  // ---- torres de socorrista 3D en las playas reales de Salou
  const banderas = [];
  for (const [nom, lat, lon] of PLAYAS) {
    const [bx, bz] = jg.geo(lat, lon);
    // busca arena seca real junto al borde del mar avanzando hacia el sur (+z)
    let tx = bx, tz = bz, ok = false;
    for (let dz = -40; dz < 420 && !ok; dz += 12) for (let dx = -90; dx <= 90 && !ok; dx += 18) {
      const cx = bx + dx, cz = bz + dz, h = M.H(cx, cz);
      if (M.playa(cx, cz) && h > .25 && h < 4.0 && M.H(cx, cz + 28) < -.2) { tx = cx; tz = cz; ok = true; }
    }
    if (!ok) for (let dz = 0; dz < 480 && !ok; dz += 12) {
      const cx = bx, cz = bz + dz, h = M.H(cx, cz);
      if (h > .25 && h < 4.0 && M.H(cx, cz + 24) < -.2) { tx = cx; tz = cz; ok = true; }
    }
    const gy = W.groundY(tx, tz);
    const T = new THREE.Group(); T.position.set(tx, gy, tz);
    // pilotes de madera y plataforma
    for (const sx of [-.9, .9]) for (const sz of [-.9, .9]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(.14, 2.5, .14), sharedMats.wood);
      st.position.set(sx, 1.25, sz); st.castShadow = true; T.add(st);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.3, .14, 2.3), sharedMats.wood); deck.position.y = 2.45; T.add(deck);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.55, 1.65), sharedMats.white); cab.position.set(0, 3.28, 0); cab.castShadow = true; T.add(cab);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, .16, 2.2), sharedMats.red); roof.position.set(0, 4.1, 0); T.add(roof);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.28, .07, 6, 12), sharedMats.red); ring.position.set(.88, 3.05, .3); ring.rotation.y = Math.PI / 2; T.add(ring);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.8, 6), sharedMats.white); mast.position.set(-.85, 5.0, -.85); T.add(mast);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(.9, .5), new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide }));
    flag.position.set(-.4, 5.65, -.85); T.add(flag); banderas.push(flag);
    scene.add(T);
    marcaIcono({ x: tx, z: tz }, '#d92626', '✚');
    void nom;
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
    const ev = delitos.aseguraAlguno();
    if (!ev) return;
    servicio.targetId = ev.id;
    servicio.txt = `Aviso policial: ${ev.desc} en ${ev.calle}`;
    gps.pon(ev.x, ev.z, ev.desc, p);
    toast(`📻 Central: ${ev.desc} en ${ev.calle}`);
  }

  function buscaRescate() {
    const [nombre, lat, lon] = PLAYAS[Math.floor(rnd() * PLAYAS.length)];
    const [px, pz] = jg.geo(lat, lon);
    // recorre hacia el mar (+z) para garantizar agua real junto a la playa
    for (let dz = 20; dz < 600; dz += 16) for (let dx = -90; dx <= 90; dx += 30) {
      const x = px + dx, z = pz + dz, h = M.H(x, z);
      if (h < -.55 && h > -3.8) {
        let sx = x, sz = z - 28;
        for (let b = 8; b < 90; b += 8) {
          if (M.H(x, z - b) > .25) { sx = x; sz = z - b; break; }
        }
        return { nombre, x, z, sx, sz, fase: 0, look: 100 + Math.floor(rnd() * 5000) };
      }
    }
    // ultimo recurso frente al espigon de Salou (agua asegurada)
    const [fx, fz] = jg.geo(41.0705, 1.1325);
    return { nombre: 'Platja de Llevant', x: fx, z: fz, sx: fx, sz: fz - 90, fase: 0, look: 312 };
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
    const r = buscaRescate();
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
    const fuma = (nom, eur, seg, dmg) => {
      if (!paga(eur)) return;
      p.fuma = seg;
      p.hp = Math.max(20, p.hp - dmg);
      E.energia = Math.min(100, E.energia + 10);
      toast(`${nom} encendido`);
    };
    panel(s.n, `${s.dir} · Tienes ${E.dinero} €`, [
      ['Tabaco (cajetilla) · 6 €', () => { E.inv.tabaco = (E.inv.tabaco || 0) + 1; fuma('Cigarro', 6, 45, 2); }],
      ['Puro habano · 12 €', () => { E.inv.puro = (E.inv.puro || 0) + 1; fuma('Puro', 12, 70, 3); }],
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

  // ---- periodico autentico «Diario de Salou»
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
    const lead = noticias.lista[0];
    const resto = noticias.lista.slice(1, 15);
    diarioEl.innerHTML = `
      <div class="dPaper" role="dialog" aria-label="Diario de Salou">
        <div class="dTop">
          <div><div class="dMast">DIARIO DE SALOU</div><div class="dSub">Costa Daurada · Día ${est.dia || 1} · Edición en directo</div></div>
          <button type="button" id="dClose" aria-label="Cerrar periódico">×</button>
        </div>
        <div class="dBars">
          <div class="dCard"><b>Alcalde: ${est.alcalde}</b><div class="dMeter"><span style="width:${est.aprobacion}%"></span></div><small>Aprobación municipal: ${est.aprobacion}%</small></div>
          <div class="dCard"><b>Seguridad ciudadana</b><div class="dMeter seg"><span style="width:${seg}%"></span></div><small>Índice de calma: ${seg}%</small></div>
        </div>
        <div class="dOrd"><b>MEDIDA ACTIVA · ${o.titulo.toUpperCase()}</b><div>${o.resumen}</div><div class="dPills">${ef.map(t => `<span>${t}</span>`).join('')}</div></div>
        <div class="dGrid">${Object.entries(idx).map(([b, v]) => `<div><span>${b}</span>${fmtPct(v)}</div>`).join('')}</div>
        ${lead ? `<div class="dLead"><span class="dCat" style="background:${CAT_COLOR[lead.cat] || '#334155'}">${lead.cat}</span><small>${lead.h}</small><h3>${lead.txt}</h3></div>` : ''}
        <div class="dList">${resto.map(it => `<div class="dItem"><span class="dCat" style="background:${CAT_COLOR[it.cat] || '#334155'}">${it.cat}</span><small>${it.h}</small><p>${it.txt}</p></div>`).join('')}</div>
      </div>`;
    diarioEl.querySelector('#dClose').onclick = cierraNoticias;
    diarioEl.onclick = e => { if (e.target === diarioEl) cierraNoticias(); };
    diarioEl.classList.remove('hide');
  }

  function paso(dt, T) {
    if (p.fuma > 0) p.fuma = Math.max(0, p.fuma - dt);
    // animacion continua: postes de barberia girando y banderas de playa ondeando
    for (let i = 0; i < poles.length; i++) poles[i].rotation.y = T * 2.2 + i;
    const danger = (noticias.est.crimen || 0) > 60 ? '#ef4444' : '#facc15';
    for (let i = 0; i < banderas.length; i++) {
      banderas[i].rotation.y = Math.sin(T * 2.8 + i) * .28;
      banderas[i].material.color.set(danger);
    }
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
        noticias.registra('rescate', { calle: r.nombre }, { enfriar: 10 });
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
      C.add(r.x, -.15 + Math.sin(T * 3) * .1, r.z, Math.atan2(p.x - r.x, p.z - r.z), T * 2, .2, r.look, 0, 0, 1, 0, 0, T * 2, false, '', true);
    }
  }

  function contexto(prueba, a) {
    for (const s of estancos) if (Math.abs(s.x - p.x) < 5 && Math.abs(s.z - p.z) < 5) prueba(a(s), 3.6, 'Estanco', () => abreEstanco(s));
    for (const s of barberias) if (Math.abs(s.x - p.x) < 5 && Math.abs(s.z - p.z) < 5) prueba(a(s), 3.6, 'Barbería', () => abreBarberia(s));
    if (servicio?.tipo === 'policia') {
      const ev = delitos.masCercano(p.x, p.z, 9.5);
      if (ev) prueba(Math.hypot(ev.x - p.x, ev.z - p.z) - 2, 8.5, ev.kind === 'car' ? 'Multar conductor' : 'Detener infractor', () => {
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
    get servicio() { return servicio; },
    textoServicio: () => servicio?.txt || '',
    empiezaPolicia, empiezaSocorrista, terminaServicio,
    abreNoticias, cierraNoticias, abreBarberia, abreEstanco,
    paso, dibuja, contexto, mapa,
  };
}
