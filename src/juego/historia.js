// Modo historia: capitulos encadenados. Cada uno lleva a un sitio, donde alguien te espera o hay que llegar de cierta manera.
// El avance se guarda en E.historia = { paso, on }.
export function creaHistoria({ E, sim, M, p, gps, geo, panel, toast, cobra, guarda, delito, estrellas, hogar, comer, discos }) {
  const calle = (lat, lon) => { const [x, z] = geo(lat, lon), r = M.nearRoad(x, z, 250, e => e.cls >= 3 && e.cls <= 11); if (!r) return { x, z }; const o = r.e.hw * .75; return { x: r.x - r.dz * o, z: r.z + r.dx * o }; };
  const puerta = (q, atras = 2) => ({ x: q.x - Math.sin(q.h || 0) * atras, z: q.z - Math.cos(q.h || 0) * atras });
  const bar = () => { const r = comer.find(q => q.lx !== undefined) || comer[0]; return r ? { x: r.lx, z: r.lz } : calle(41.0755, 1.1317); };
  const casa = () => ({ x: hogar.x, z: hogar.z });
  const CAP = [
    { t: 'Recién llegado', q: 'Marta, tu casera', donde: casa, dice: 'Así que tú eres el de la habitación. Son 180 al mes y aquí nadie fía. Toni, el del restaurante, busca a alguien con piernas. Di que vas de mi parte.' },
    { t: 'El primer curro', q: 'Toni', donde: bar, dice: 'De parte de Marta, ¿eh? Tengo una paella que se enfría y un guiri muy pesado en el paseo. Llévasela y te pago.' },
    { t: 'Paella a domicilio', q: 'El guiri del paseo', donde: () => calle(41.0742, 1.1335), dice: 'Por fin! Toma, y quédate el cambio. Oye, en el puerto hay un tal Rubio que paga mejor que los restaurantes… tú verás.', paga: 30 },
    { t: 'Un tal Rubio', q: 'El Rubio', donde: () => calle(41.0726, 1.1283), dice: 'No preguntes qué hay dentro. Lo llevas a la plaza Europa sin que la policía se te pegue. Si llegas con estrellas, no hay trato.' },
    { t: 'El paquete', q: 'La clienta', donde: () => calle(41.0766, 1.1268), limpio: true, dice: 'Puntual y sin compañía. Dile al Rubio que bien. Por cierto, en Vilafortuny quiere verte, y no vengas andando.', paga: 90 },
    { t: 'Sobre ruedas', q: 'Vilafortuny', donde: () => calle(41.0700, 1.0945), vehiculo: true, dice: 'Buen carro. Esta noche el Rubio cierra un trato en la discoteca. Ve de noche y pregunta en la puerta.', paga: 60 },
    { t: 'La noche de Salou', q: 'El portero', donde: () => discos[0] ? puerta(discos[0]) : calle(41.0760, 1.1300), noche: true, dice: '¿Vienes por el Rubio? Pues corre: te ha vendido. Ya vienen a por ti.', huye: true },
    { t: 'Quitarse de en medio', q: 'Despístalos', huida: true, donde: null },
    { t: 'Tu sitio en Salou', q: 'Marta', donde: casa, dice: 'Han preguntado por ti. He dicho que no te conozco. El Rubio ya está en comisaría, y este sobre es tuyo: te lo has ganado. La habitación, también.', paga: 300 },
  ];
  const est = () => E.historia ||= { paso: 0, on: false };
  let npc = null, vioEstrellas = false, cache = null, cacheN = -1;
  const cap = () => CAP[est().paso];
  const punto = () => { const n = est().paso; if (cacheN !== n) { cacheN = n; cache = cap()?.donde?.() || null; } return cache; };
  const quitaNpc = () => { if (npc) { npc.gone = 9; npc.fijo = false; npc = null; } };
  function guia() { const c = cap(), q = punto(); if (c && q) gps.pon(q.x, q.z, c.q, p); }
  function avanza() {
    const c = cap(); if (!c) return;
    if (c.paga) cobra(c.paga, c.t);
    quitaNpc(); est().paso++; guarda();
    if (c.huye) { vioEstrellas = false; delito(2, { visto: true, clave: 'delito2' }); }
    const s = cap(); if (!s) { est().on = false; gps.quita(); toast('Historia completada'); guarda(); return; }
    toast('Capítulo ' + (est().paso + 1) + ': ' + s.t); guia();
  }
  function habla() {
    const c = cap(), h = sim.hora ?? 13;
    if (c.limpio && estrellas() > 0) return panel(c.q, 'Con la policía detrás, ni hablar. Despístalos y vuelve.', []);
    if (c.noche && h >= 6 && h < 22) return panel(c.q, 'Vuelve de noche, a partir de las diez.', []);
    panel(c.q, c.dice, [[est().paso === CAP.length - 1 ? 'Terminar' : 'Vale', avanza]]);
  }
  return {
    abre() {
      const s = est(), c = cap();
      if (!c) return panel('Historia', 'Ya la has terminado. La ciudad sigue siendo tuya.', [['Empezar otra vez', () => { E.historia = { paso: 0, on: true }; cacheN = -1; guarda(); guia(); }]]);
      panel('Historia · capítulo ' + (s.paso + 1) + ' de ' + CAP.length, c.t + (c.huida ? ': despista a la policía.' : ': busca a ' + c.q + '.'),
        [[s.on ? 'Seguir' : 'Jugar la historia', () => { s.on = true; cacheN = -1; guarda(); guia(); toast(c.t); }], s.on && ['Dejarla por ahora', () => { s.on = false; quitaNpc(); gps.quita(); guarda(); }]]);
    },
    texto() { const c = E.historia?.on && cap(); return c ? c.t + ' · ' + (c.huida ? 'despista a la policía' : c.vehiculo ? 'llega en coche o moto' : c.noche ? c.q + ' (de noche)' : c.q) : ''; },
    contexto(prueba, a) { const c = E.historia?.on && cap(), q = c && punto(); if (q && !c.vehiculo && a(q) < 4) prueba(a(q) - 5, 4, 'Hablar', habla); /* antes que la puerta de casa o del bar */ },
    paso(dt) {
      const c = E.historia?.on && cap(); if (!c) return;
      if (c.huida) { if (estrellas() > 0) { vioEstrellas = true; this.t0 = 0; } else if (vioEstrellas || (this.t0 = (this.t0 || 0) + dt) > 8) { this.t0 = 0; avanza(); } return; }
      const q = punto(); if (!q) return;
      if (!gps.dest) guia();
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (c.vehiculo) { if (d < 14 && p.mode === 'car' && Math.abs(p.v) < 3) { if (!this.dicho) { this.dicho = true; habla(); } } else this.dicho = false; return; }
      if (d < 140 && (!npc || !sim.peds.includes(npc))) { npc = { x: q.x, z: q.z, h: Math.atan2(p.x - q.x, p.z - q.z), v: 0, phase: 0, look: 4100 + est().paso * 37, gone: 0, fijo: true }; sim.peds.push(npc); }
      if (npc && d < 12) npc.h = Math.atan2(p.x - npc.x, p.z - npc.z);
    },
  };
}
