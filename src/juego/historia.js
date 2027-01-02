// Modo historia: capitulos encadenados. Cada uno lleva a un sitio, donde alguien te espera o hay que llegar de cierta manera.
// Cada encuentro es una escena (cine.js). Quien empieza de cero la juega si o si: E.historia = { paso, on, obligada }.
export function creaHistoria({ cine = () => null, alHablar = null, E, sim, M, p, gps, geo, panel, toast, cobra, guarda, delito, estrellas, hogar, comer, discos }) {
  const calle = (lat, lon) => { const [x, z] = geo(lat, lon), r = M.nearRoad(x, z, 250, e => e.cls >= 3 && e.cls <= 11); if (!r) return { x, z }; const o = r.e.hw * .75; return { x: r.x - r.dz * o, z: r.z + r.dx * o }; };
  const puerta = (q, atras = 2) => ({ x: q.x - Math.sin(q.h || 0) * atras, z: q.z - Math.cos(q.h || 0) * atras });
  const bar = () => { const r = comer.find(q => q.lx !== undefined) || comer[0]; return r ? { x: r.lx, z: r.lz } : calle(41.0755, 1.1317); };
  const casa = () => ({ x: hogar.x, z: hogar.z });
  const YO = 'Tú', N = null;
  // charla: [quien habla (q: el otro, yo: tu), que dice]
  const CAP = [
    { t: 'Recién llegado', q: 'Marta, tu casera', corto: 'Marta', donde: casa, charla: [['q', 'Tú debes de ser el de la habitación.'], ['yo', 'El mismo. El autobús se ha tomado su tiempo.'], ['q', 'Son ciento ochenta al mes. Y aquí no se fía a nadie, ni a los guapos.'], ['yo', 'Entonces necesito trabajo. Hoy, si puede ser.'], ['q', 'Toni, el del restaurante, busca a alguien con piernas. Dile que vas de mi parte.']] },
    { t: 'El primer curro', q: 'Toni', corto: 'Toni', donde: bar, charla: [['yo', 'Vengo de parte de Marta.'], ['q', '¿De Marta? Entonces o eres de fiar o le debes dinero.'], ['yo', 'Todavía no le debo nada.'], ['q', 'Me vale. Tengo una paella que se enfría y un guiri muy pesado en el paseo. Corre.']] },
    { t: 'Paella a domicilio', q: 'El guiri del paseo', corto: 'El guiri', donde: () => calle(41.0742, 1.1335), charla: [['q', '¡Por fin! Yo casi me como la sombrilla.'], ['yo', 'Recién hecha. Bueno, recién llegada.'], ['q', 'Quédate el cambio. Oye, en el puerto hay un tal Rubio que paga mejor que los restaurantes.'], ['yo', '¿Y por qué me lo cuentas?'], ['q', 'Porque corres bien. Tú verás.']], paga: 30 },
    { t: 'Un tal Rubio', q: 'El Rubio', corto: 'El Rubio', donde: () => calle(41.0726, 1.1283), charla: [['q', 'Llegas tarde a una cita que no tenías.'], ['yo', 'Me han dicho que pagas bien.'], ['q', 'Pago a los que no preguntan. Este paquete va a la plaza Europa.'], ['yo', '¿Qué lleva dentro?'], ['q', 'Ves, ya has preguntado. Si llegas con la policía detrás, no hay trato.']] },
    { t: 'El paquete', q: 'La clienta', corto: 'La clienta', donde: () => calle(41.0766, 1.1268), charla: [['q', 'Puntual y sin compañía. Eso ya no se ve.'], ['yo', 'Solo soy el que lo trae.'], ['q', 'Todos empiezan así. Ten, lo tuyo. Te esperan en Vilafortuny, y no vayas andando.']], paga: 90 },
    { t: 'Sobre ruedas', q: 'Vilafortuny', corto: 'El contacto', donde: () => calle(41.0700, 1.0945), vehiculo: true, charla: [['q', 'Buen carro. ¿Es tuyo?'], ['yo', 'Hoy sí.'], ['q', 'El Rubio cierra un trato en la discoteca. Pregunta por él en la puerta y no mires a nadie a los ojos.']], paga: 60 },
    { t: 'La noche de Salou', q: 'El portero', corto: 'El portero', donde: () => discos[0] ? puerta(discos[0]) : calle(41.0760, 1.1300), charla: [['yo', 'Busco al Rubio.'], ['q', '¿Vienes por el Rubio? Pues llegas tarde, chaval.'], ['yo', '¿Tarde para qué?'], ['q', 'Te ha vendido. Ha dado tu nombre y tu cara. ¿No oyes las sirenas?'], ['q', '¡Corre!']], huye: true },
    { t: 'Quitarse de en medio', q: 'Despístalos', huida: true, donde: null },
    { t: 'Tu sitio en Salou', q: 'Marta', corto: 'Marta', donde: casa, charla: [['q', 'Han preguntado por ti. Dos, y con muy mala cara.'], ['yo', '¿Y qué les has dicho?'], ['q', 'Que aquí solo vive gente aburrida.'], ['yo', '¿Y el Rubio?'], ['q', 'En comisaría, hablando solo. Este sobre llegó a tu nombre. Te lo has ganado.'], ['q', 'Y la habitación también. Pero el mes que viene, ciento ochenta.']], paga: 300, final: true },
  ];
  const est = () => E.historia ||= { paso: 0, on: false };
  let npc = null, vioEstrellas = false, cache = null, cacheN = -1;
  const cap = () => CAP[est().paso];
  const punto = () => { const n = est().paso; if (cacheN !== n) { cacheN = n; cache = cap()?.donde?.() || null; } return cache; };
  const cara = () => cap()?.corto === 'Marta' ? 4100 : 4100 + est().paso * 37; // Marta es siempre la misma
  const quitaNpc = () => { if (npc) { npc.gone = 9; npc.fijo = false; npc = null; } };
  function guia() { const c = cap(), q = punto(); if (c && q) gps.pon(q.x, q.z, c.q, p); }
  const dicho = (c, L = c.charla) => L.map(([w, t]) => [w === 'q' ? npc : p, t, w === 'q' ? c.corto : YO]);
  function avanza() {
    const c = cap(); if (!c) return;
    if (c.paga) cobra(c.paga, c.t);
    quitaNpc(); est().paso++; guarda();
    if (c.huye) { vioEstrellas = false; delito(2, { visto: true, clave: 'delito2' }); }
    const s = cap(); if (!s) { est().on = false; est().obligada = false; est().hecha = true; gps.quita(); guarda(); return; }
    guia();
  }
  // los planos de una conversacion: direccion propia segun tono (establecimiento, travelling, contrapicados, detalle en giros)
  function escena(c) {
    const paso = est().paso, L = dicho(c), tenso = !!(c.huye || paso === 3 || paso === 4), veh = !!c.vehiculo;
    const P = [];
    const lado0 = paso % 2 ? -1 : 1;
    L.forEach((d, i) => {
      const el = d[0] === npc, otro = el ? p : npc, ult = i === L.length - 1;
      const drama = /^¡|Te ha vendido|has preguntado|policía|sobre llegó/.test(d[1]);
      let cam, mano = tenso ? .55 : .32;
      if (i === 0) {
        cam = veh ? ['travelling', p, npc, 3.8, lado0] : tenso ? ['contrapicado', npc, p, lado0] : ['planoGeneral', p, npc, 5.4, 2.1];
      } else if (drama) {
        cam = ['detalle', d[0], otro, el ? lado0 : -lado0];
        mano = c.huye ? .95 : .55;
      } else if (ult) {
        cam = tenso ? ['contrapicado', d[0], otro, -lado0] : ['cara', d[0], otro, el ? lado0 : -lado0];
      } else if (i === 2 && !tenso) {
        cam = ['travelling', p, npc, 3.3, -lado0];
      } else {
        cam = ['hombro', otro, d[0], el ? lado0 : -lado0];
      }
      P.push({ dice: [d], cam, mano, antes: encara });
    });
    P[0].titulo = paso ? c.t : '';
    P[0].ceja = paso ? `CAPÍTULO ${paso + 1} · ${(c.corto || c.q).toUpperCase()}` : '';
    P[0].fundido = true;
    P[0].dura = 3.2;
    return P;
  }
  const encara = () => { if (!npc) return; npc.h = npc.miraA = Math.atan2(p.x - npc.x, p.z - npc.z); if (p.mode === 'foot') { p.h = npc.h + Math.PI; p.v = 0; } };
  const cartel = () => {
    const s = cap();
    if (!s) return [];
    const n = est().paso + 1;
    return [{
      cam: n % 2 ? ['orbita', p, 4.4, .85, 2.5, p.h + 2.5, .95] : ['planoGeneral', p, null, 5.2, 2.2],
      dura: 3.4, fundido: true,
      ceja: `CAPÍTULO ${n} DE ${CAP.length}`,
      titulo: s.t,
      dice: [[N, 'Capítulo ' + n + ' de ' + CAP.length + '. ' + (s.huida ? 'Despista a la policía' : s.vehiculo ? 'Ve a ' + s.q + ' en coche o en moto' : 'Busca a ' + (s.corto || s.q)) + '.']],
    }];
  };
  function rueda(P, alAcabar) { const C = cine(); if (C?.pon(P, { alAcabar })) return true; alAcabar(); return false; }
  function habla() {
    const c = cap(), C = cine(); if (C?.activa) return;
    if (estrellas() > 0) return panel(c.q, 'Con la policía detrás, ni hablar. Despístalos y vuelve.', []);
    if (!npc && !c.vehiculo) return; encara(); alHablar?.();
    if (c.vehiculo && !npc) { npc = { x: p.x - Math.cos(p.h) * 2.1, z: p.z + Math.sin(p.h) * 2.1, h: p.h + Math.PI / 2, v: 0, phase: 0, look: cara(), gone: 0, fijo: true, privado: true }; sim.peds.push(npc); }
    const P = escena(c);
    if (c.final) P.push({ cam: ['vuelo', [p.x + 12, p.z + 12, 7], [p.x + 95, p.z + 125, 88], [p.x, p.z, 2], [p.x, p.z, 14], 48, 42], dura: 7.5, fundido: true, ceja: 'EPÍLOGO · COSTA DAURADA', titulo: 'Salou ya es tu casa', dice: [[p, 'Vine para un verano. Creo que me quedo.', YO]] });
    rueda(P, () => { avanza(); if (cap()) setTimeout(() => cine()?.pon(cartel()), c.huye ? 0 : 250); });
  }
  // llegada a la ciudad: desde el mar hasta el portal, y alli Marta
  function prologo(alAcabar) {
    const s = est(), q = casa(), mar = M.nearRoad ? geo(41.0705, 1.1330) : [q.x, q.z + 600], d = Math.hypot(mar[0] - q.x, mar[1] - q.z) || 1, ux = (mar[0] - q.x) / d, uz = (mar[1] - q.z) / d; s.paso = 0; s.on = true; s.obligada = true; cacheN = -1; guarda();
    ponNpc(q); encara();
    const P = [
      { cam: ['vuelo', [q.x + ux * 640, q.z + uz * 640, 44], [q.x + ux * 310, q.z + uz * 310, 58], [q.x + ux * 190, q.z + uz * 190, 6], [q.x, q.z, 10], 50, 43], dura: 8.8, fundido: true, ceja: 'COSTA DAURADA · VERANO', titulo: 'SALOU VICE', dice: [[p, 'Dicen que en Salou el verano lo arregla todo.', YO], [p, 'Yo traía una maleta, cincuenta euros y ninguna excusa.', YO]] },
      { cam: ['vuelo', [q.x + ux * 155 - uz * 62, q.z + uz * 155 + ux * 62, 42], [q.x + ux * 32 - uz * 12, q.z + uz * 32 + ux * 12, 16], [q.x, q.z, 6], [q.x, q.z, 2], 46, 40], dura: 6.2, fundido: true, dice: [[p, 'Y una dirección apuntada en la mano.', YO]] },
      { cam: ['contrapicado', p, npc, 1], dura: 3.1, mano: .38, antes: encara },
      ...escena(CAP[0]).map((x, i) => i ? x : { ...x, ceja: 'PRÓLOGO · CARRER DE BARCELONA', titulo: CAP[0].t, fundido: false }),
    ];
    return rueda(P, () => { avanza(); const C = cine(); setTimeout(() => { if (!C?.pon(cartel(), { alAcabar })) alAcabar?.(); }, 200); });
  }
  const ponNpc = q => { npc = { x: q.x, z: q.z, h: 0, v: 0, phase: 0, look: cara(), gone: 0, fijo: true, privado: true }; const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < 1.1) { npc.x = p.x + Math.sin(p.h) * 1.5; npc.z = p.z + Math.cos(p.h) * 1.5; if (M.inBuilding(npc.x, npc.z) >= 0) { npc.x = p.x - Math.sin(p.h) * 1.5; npc.z = p.z - Math.cos(p.h) * 1.5; } } sim.peds.push(npc); };
  return {
    prologo, get obligada() { return !!E.historia?.obligada; }, get paso_() { return est().paso; },
    // true si aun no se puede: quien empieza juega primero la historia
    frena() { if (!E.historia?.obligada) return false; panel('Primero, la historia', 'Te queda poco: capítulo ' + (est().paso + 1) + ' de ' + CAP.length + '. ' + cap()?.t + '.', [['Seguir', guia]]); return true; },
    abre() {
      const s = est(), c = cap();
      if (!c) return panel('Historia', 'Ya la has terminado. La ciudad sigue siendo tuya.', [['Empezar otra vez', () => { E.historia = { paso: 0, on: true }; cacheN = -1; guarda(); guia(); }]]);
      panel('Historia · capítulo ' + (s.paso + 1) + ' de ' + CAP.length, c.t + (c.huida ? ': despista a la policía.' : ': busca a ' + c.q + '.'),
        [[s.on ? 'Seguir' : 'Jugar la historia', () => { s.on = true; cacheN = -1; guarda(); guia(); toast(c.t); }], s.on && !s.obligada && ['Dejarla por ahora', () => { s.on = false; quitaNpc(); gps.quita(); guarda(); }]]);
    },
    texto() { const c = E.historia?.on && cap(); return c ? c.t + ' · ' + (c.huida ? 'despista a la policía' : c.vehiculo ? 'llega en coche o moto'   : c.q) : ''; },
    contexto(prueba, a) { const c = E.historia?.on && cap(), q = c && punto(); if (q && !c.vehiculo && a(q) < 4) prueba(a(q) - 5, 4, 'Hablar', habla); /* antes que la puerta de casa o del bar */ },
    paso(dt) {
      const c = E.historia?.on && cap(); if (!c) return;
      if (cine()?.activa) return; if (c.huida) { if (estrellas() > 0) { vioEstrellas = true; this.t0 = 0; } else if (vioEstrellas || (this.t0 = (this.t0 || 0) + dt) > 8) { this.t0 = 0; rueda([{ cam: ['orbita', p, 4.4, .6, 2, p.h + 2.4, 1], dura: 3.6, dice: [[p, 'Ya no se oyen. Marta sabrá qué hacer.', YO]] }], avanza); } return; }
      const q = punto(); if (!q) return;
      if (!gps.dest) guia();
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (c.vehiculo) { if (d < 14 && p.mode === 'car' && Math.abs(p.v) < 3) { if (!this.dicho) { this.dicho = true; habla(); } } else this.dicho = false; return; }
      if (cine()?.activa) return; if (npc && sim.peds.includes(npc) && d < 140) { npc.gone = 0; npc.fijo = true; } else if (d < 140) { const a = est().paso; npc = { x: q.x, z: q.z, h: Math.atan2(p.x - q.x, p.z - q.z), v: 0, phase: 0, look: cara(), gone: 0, fijo: true, privado: true }; sim.peds.push(npc); }
      if (npc && d < 12) npc.h = Math.atan2(p.x - npc.x, p.z - npc.z);
    },
  };
}
