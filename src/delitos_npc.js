// Delitos e incidentes 100% emergentes: nada se escenifica con temporizadores ni carteles en pantalla.
// Surgen de rasgos individuales de cada NPC, encuentros reales en la acera, distracciones, ocio nocturno
// y conductores temerarios que ya circulan por la ciudad.
import { azar } from './core/semilla.js';

const rnd = () => azar.flujo('delitos')();
const h01 = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// rasgos estables por identidad del peaton: civismo (respeto a normas), impulso (calenton) y audacia (oportunismo)
export function rasgosCivicos(look = 0) {
  return {
    civismo: h01(look * 3.17 + 11),
    impulso: h01(look * 5.23 + 29),
    audacia: h01(look * 7.41 + 53),
  };
}

const FRASES_DISPUTA_A = ['¡Eh, mira por dónde vas!', '¡Oye, qué te pasa!', '¡Ten cuidado, hombre!', '¡No me empujes!'];
const FRASES_DISPUTA_B = ['¡Mira tú por dónde pisas!', '¡Relájate un poco!', '¡Pues anda por tu lado!', '¡No te pongas chulo!'];
const FRASES_CALMA = ['Paso de líos...', 'Déjalo estar.', 'Anda, sigue tu camino.'];
const FRASES_PELEA = ['¡Ahora te vas a enterar!', '¡Te lo has buscado!', '¡Ven aquí!'];
const FRASES_HURTO = ['¡Mi bolso! ¡Al ladrón!', '¡Eh, me ha quitado el móvil!', '¡Ayuda, que se escapa!'];
const FRASES_NOCHE = ['¡Que siga la fiesta!', '¡A quién le importa la hora!', '¡Venga, más alto!'];

const TIPOS_PEATON = [
  ['basura', 'Tirar basura en la calle', 30, '¡Bah, que lo barran!'],
  ['ruido', 'Escándalo y ruido', 35, '¡Que no nos pare nadie!'],
  ['vandalismo', 'Vandalismo urbano', 50, '¡Jajaja, qué más da!'],
  ['pelea', 'Agresión en vía pública', 60, '¡Te voy a enterar!'],
  ['hurto', 'Hurto / tirón', 75, '¡Corre!'],
];

export function creaDelitosNpc({ sim, M, noticias, dice = () => {}, hora = () => 12 }) {
  const activos = []; // { id, kind: 'ped'|'car', ent, tipo, desc, paga, calle, x, z, t, maxT }
  const tensiones = []; // confrontaciones verbales en curso antes de calmarse o escalar
  let seq = 1, scanT = 0;

  const nombreCalle = (x, z) => {
    const r = M.nearRoad?.(x, z, 35, e => !!e.name);
    return r && M.names ? M.names[r.e.name] : 'Salou';
  };

  const poliCerca = (x, z, radio = 28) => {
    const ag = sim.agentes || [];
    for (let i = 0; i < ag.length; i++) if (!ag[i].down && Math.hypot(ag[i].x - x, ag[i].z - z) < radio) return true;
    return false;
  };

  function registraPeaton(c, tipo, desc, paga) {
    const calle = nombreCalle(c.x, c.z);
    c.delito = tipo;
    const ev = { id: seq++, kind: 'ped', ent: c, tipo, desc, paga, calle, x: c.x, z: c.z, t: 0, maxT: 75, resuelto: false };
    activos.push(ev);
    sim.llamaPolicia?.(ev.x, ev.z, null, ev);
    // siempre silencioso en HUD: se vive en la calle y luego sale en el periodico
    noticias?.registra(tipo, { calle }, { silencio: true, enfriar: 65 });
    return ev;
  }

  function iniciaDisputa(a, b) {
    if (a.delito || b.delito || a.tension || b.tension) return false;
    const ang = Math.atan2(b.x - a.x, b.z - a.z);
    a.h = a.miraA = ang; b.h = b.miraA = ang + Math.PI;
    a.quieto = 4.2; b.quieto = 4.2;
    a.gesto = .85; b.gesto = .85;
    a.tension = b.tension = true;
    dice(a, FRASES_DISPUTA_A[Math.floor(rnd() * FRASES_DISPUTA_A.length)]);
    dice(b, FRASES_DISPUTA_B[Math.floor(rnd() * FRASES_DISPUTA_B.length)]);
    tensiones.push({ a, b, t: 0, dur: 2.6 + rnd() * 2.1 });
    return true;
  }

  function observaEmergentes() {
    if (activos.length >= 4) return;
    const p = sim.p, h = hora(), noche = h >= 22 || h < 5;
    const peds = sim.peds || [], cars = sim.traffic || [];

    // 1) Trafico: detectar conductores reales que ya conducen de forma temeraria (sin inventarlos)
    for (let i = 0; i < cars.length && activos.length < 4; i++) {
      const v = cars[i];
      if (v.dead || v.infractor || v.type === 'bici' || v.type === 'patin' || !v.con) continue;
      const dp = Math.hypot(v.x - p.x, v.z - p.z);
      if (dp < 12 || dp > 155) continue;
      const temerario = v.con.saltaRojo || (v.con.v || 1) >= 1.24;
      if (!temerario) continue;
      const urbano = (v.e?.cls ?? 4) >= 3;
      if (v.con.saltaRojo && v.v > 6.5 && rnd() < .18) {
        const calle = nombreCalle(v.x, v.z);
        v.infractor = 'semaforo_rojo';
        v.conAntes = { v: v.con.v, ambar: v.con.ambar, saltaRojo: v.con.saltaRojo };
        const ev = { id: seq++, kind: 'car', ent: v, tipo: 'semaforo_rojo', desc: 'Saltarse semáforo en rojo', paga: 65, calle, x: v.x, z: v.z, t: 0, maxT: 55, resuelto: false };
        activos.push(ev);
        sim.llamaPolicia?.(ev.x, ev.z, null, ev);
        noticias?.registra('semaforo_rojo', { calle }, { silencio: true, enfriar: 75 });
        break;
      } else if (urbano && v.v > 14.5 && rnd() < .22) {
        const calle = nombreCalle(v.x, v.z);
        v.infractor = 'exceso_vel';
        v.conAntes = { v: v.con.v, ambar: v.con.ambar, saltaRojo: v.con.saltaRojo };
        const ev = { id: seq++, kind: 'car', ent: v, tipo: 'exceso_vel', desc: 'Exceso de velocidad', paga: 55, calle, x: v.x, z: v.z, t: 0, maxT: 55, resuelto: false };
        activos.push(ev);
        sim.llamaPolicia?.(ev.x, ev.z, null, ev);
        noticias?.registra('exceso_vel', { calle }, { silencio: true, enfriar: 75 });
        break;
      }
    }

    if (activos.length >= 4 || peds.length < 2) return;

    // 2) Peatones: delitos y conflictos emergen de encuentros reales, distracciones, falta de policia y rasgos
    const zInfo = sim.zonas?.perfil?.(p.x, p.z, h, sim.fiesta);
    const zonaCaliente = zInfo ? (zInfo.comercio > .2 || zInfo.ocio > .2 || zInfo.costa > .25) : true;

    for (let i = 0; i < peds.length && activos.length < 4; i++) {
      const c = peds[i];
      if (c.down || c.beach || c.fijo || c.sit || c.delito || c.tension || c.susto > 0 || c.disputa) continue;
      const dp = Math.hypot(c.x - p.x, c.z - p.z);
      if (dp < 7 || dp > 95) continue;
      const rg = rasgosCivicos(c.look);
      if (rg.civismo > .28 && !noche) continue; // la gran mayoria de ciudadanos son pacificos

      // busca un encuentro real muy proximo en la misma acera usando la rejilla espacial O(1)
      let cerca = null, cd = 4.2;
      const G = sim.andando;
      if (G && G.size) {
        const ix = Math.floor(c.x / 8), iz = Math.floor(c.z / 8);
        for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
          const buck = G.get((ix + ox) * 16384 + (iz + oz)); if (!buck) continue;
          for (let j = 0; j < buck.length; j++) {
            const o = buck[j];
            if (o === c || o === p || o.down || o.beach || o.sit || o.fijo || o.delito || o.tension || o.susto > 0 || o.sigue === c || c.sigue === o) continue;
            const d = Math.hypot(o.x - c.x, o.z - c.z);
            if (d < cd) { cd = d; cerca = o; }
          }
        }
      } else {
        for (let j = 0; j < peds.length; j++) {
          const o = peds[j];
          if (o === c || o.down || o.beach || o.sit || o.fijo || o.delito || o.tension || o.susto > 0 || o.sigue === c || c.sigue === o) continue;
          const d = Math.hypot(o.x - c.x, o.z - c.z);
          if (d < cd) { cd = d; cerca = o; }
        }
      }

      // A) Hurto oportunista: peaton con bajo civismo + alta audacia junto a alguien distraido/turista y sin policia
      if (cerca && cd < 3.6 && zonaCaliente && rg.civismo < .14 && rg.audacia > .72 && !poliCerca(c.x, c.z, 28)) {
        const distraido = cerca.llama > 0 || cerca.fotoT > 0 || cerca.rol === 'turista' || cerca.quieto > .5;
        if (distraido && rnd() < .16) {
          const a = Math.atan2(cerca.x - c.x, cerca.z - c.z);
          cerca.down = true; cerca.gone = 0;
          cerca.golpe = { x: Math.sin(a) * 2.9, z: Math.cos(a) * 2.9, parte: 'pecho', fuerte: false };
          dice(cerca, FRASES_HURTO[Math.floor(rnd() * FRASES_HURTO.length)]);
          c.huye = a + Math.PI + (rnd() - .5) * .8;
          c.susto = 15;
          sim.mente?.pasa('golpe', cerca.x, cerca.z, false);
          registraPeaton(c, 'hurto', 'Hurto / tirón', 75);
          break;
        }
      }

      // B) Friccion peatonal -> discusion verbal natural -> calma o escalada organica a pelea
      if (cerca && cd < 1.75 && tensiones.length < 2) {
        const rg2 = rasgosCivicos(cerca.look);
        const enf = (c.mente?.enfado || 0) + (cerca.mente?.enfado || 0);
        const umbral = noche ? .09 : .045;
        if ((rg.impulso > .78 || enf > .35) && (rg2.impulso > .52 || noche) && rnd() < umbral) {
          iniciaDisputa(c, cerca);
          break;
        }
      }

      // C) Alboroto nocturno natural en zonas de ocio con gente de fiesta
      if (noche && rg.civismo < .18 && (c.rol === 'nocturno' || zInfo?.ocio > .25) && !poliCerca(c.x, c.z, 22) && rnd() < .025) {
        c.quieto = 4.5; c.gesto = .9;
        dice(c, FRASES_NOCHE[Math.floor(rnd() * FRASES_NOCHE.length)]);
        sim.mente?.pasa('molestia', c.x, c.z, false);
        registraPeaton(c, 'ruido', 'Escándalo y ruido', 35);
        break;
      }
    }
  }

  // API explicita conservada para pruebas deterministas (siempre silenciosa en HUD)
  function generaPeaton() {
    const p = sim.p;
    const cand = sim.peds.filter(c => !c.de && !c.down && !c.beach && !c.fijo && !c.sit && !c.delito && Math.hypot(c.x - p.x, c.z - p.z) > 16 && Math.hypot(c.x - p.x, c.z - p.z) < 120);
    if (!cand.length) return null;
    const c = cand[Math.floor(rnd() * cand.length)];
    const noche = hora() >= 22 || hora() < 6;
    const pool = noche ? TIPOS_PEATON : TIPOS_PEATON.filter(t => t[0] !== 'ruido');
    const [tipo, desc, paga, frase] = pool[Math.floor(rnd() * pool.length)];
    if (tipo === 'hurto') {
      const vic = sim.peds.find(o => o !== c && !o.down && !o.beach && !o.sit && !o.fijo && Math.hypot(o.x - c.x, o.z - c.z) < 5.5);
      if (vic) {
        const a = Math.atan2(vic.x - c.x, vic.z - c.z);
        vic.down = true; vic.gone = 0; vic.golpe = { x: Math.sin(a) * 3.1, z: Math.cos(a) * 3.1, parte: 'pecho', fuerte: false };
        dice(vic, '¡Mi bolso! ¡Al ladrón!');
        c.huye = a + Math.PI + (rnd() - .5) * .9;
      } else c.huye = rnd() * Math.PI * 2;
      c.susto = 14;
    } else if (tipo === 'vandalismo') {
      c.susto = 14; c.huye = rnd() * Math.PI * 2;
    } else if (tipo === 'pelea') {
      const vic = sim.peds.find(o => o !== c && !o.down && !o.beach && !o.sit && !o.fijo && Math.hypot(o.x - c.x, o.z - c.z) < 6.5);
      if (vic) {
        const a = Math.atan2(vic.x - c.x, vic.z - c.z);
        c.h = c.miraA = a; c.quieto = 4.5; c.gesto = 1;
        vic.down = true; vic.gone = 0; vic.golpe = { x: Math.sin(a) * 4.2, z: Math.cos(a) * 4.2, parte: 'pecho', fuerte: true };
        dice(vic, '¡Eh, pero qué haces!');
      } else c.quieto = 8;
    }
    dice(c, frase);
    sim.mente?.pasa(tipo === 'pelea' ? 'golpe' : tipo === 'hurto' ? 'acera' : 'molestia', c.x, c.z, false);
    return registraPeaton(c, tipo, desc, paga);
  }

  function generaCoche() {
    const p = sim.p;
    const cand = sim.traffic.filter(v => !v.de && !v.dead && !v.infractor && v.type !== 'bici' && v.type !== 'patin' && v.v > 4 && Math.hypot(v.x - p.x, v.z - p.z) > 20 && Math.hypot(v.x - p.x, v.z - p.z) < 150);
    if (!cand.length) return null;
    const v = cand[Math.floor(rnd() * cand.length)];
    const rojo = rnd() < .4;
    const tipo = rojo ? 'semaforo_rojo' : 'exceso_vel';
    const calle = nombreCalle(v.x, v.z);
    v.infractor = tipo;
    if (v.con) { v.conAntes = { v: v.con.v, ambar: v.con.ambar, saltaRojo: v.con.saltaRojo }; v.con.v = Math.max(v.con.v || 1, 1.48); v.con.ambar = true; v.con.saltaRojo = rojo; }
    const ev = { id: seq++, kind: 'car', ent: v, tipo, desc: rojo ? 'Saltarse semáforo en rojo' : 'Exceso de velocidad', paga: rojo ? 65 : 55, calle, x: v.x, z: v.z, t: 0, maxT: 65, resuelto: false };
    activos.push(ev);
    sim.llamaPolicia?.(ev.x, ev.z, null, ev);
    noticias?.registra(tipo, { calle }, { silencio: true, enfriar: 60 });
    return ev;
  }

  function paso(dt) {
    // actualiza confrontaciones verbales: pueden calmarse solas o escalar a agresion real
    for (let i = tensiones.length - 1; i >= 0; i--) {
      const tr = tensiones[i];
      tr.t += dt;
      const vivos = !tr.a.down && !tr.b.down && !(tr.a.susto > 0) && !(tr.b.susto > 0) && sim.peds.includes(tr.a) && sim.peds.includes(tr.b);
      if (!vivos) {
        delete tr.a.tension; delete tr.b.tension;
        tensiones.splice(i, 1);
        continue;
      }
      const ang = Math.atan2(tr.b.x - tr.a.x, tr.b.z - tr.a.z);
      tr.a.miraA = ang; tr.b.miraA = ang + Math.PI;
      tr.a.gesto = .9; tr.b.gesto = .9;
      if (tr.t >= tr.dur) {
        delete tr.a.tension; delete tr.b.tension;
        tensiones.splice(i, 1);
        const rgA = rasgosCivicos(tr.a.look);
        const escala = !poliCerca(tr.a.x, tr.a.z, 20) && (rgA.impulso > .65 && rnd() < .48);
        if (escala && activos.length < 4) {
          tr.b.down = true; tr.b.gone = 0;
          tr.b.golpe = { x: Math.sin(ang) * 4.1, z: Math.cos(ang) * 4.1, parte: 'pecho', fuerte: true };
          dice(tr.a, FRASES_PELEA[Math.floor(rnd() * FRASES_PELEA.length)]);
          dice(tr.b, '¡Eh, pero qué haces!');
          tr.a.quieto = 2.2;
          sim.mente?.pasa('golpe', tr.b.x, tr.b.z, false);
          registraPeaton(tr.a, 'pelea', 'Agresión en vía pública', 60);
        } else {
          dice(tr.b, FRASES_CALMA[Math.floor(rnd() * FRASES_CALMA.length)]);
          tr.a.quieto = 0; tr.b.quieto = 0;
        }
      }
    }

    for (let i = activos.length - 1; i >= 0; i--) {
      const a = activos[i];
      a.t += dt;
      const viva = a.kind === 'ped' ? sim.peds.includes(a.ent) && !a.ent.down : sim.traffic.includes(a.ent) && !a.ent.dead;
      if (!viva || a.t > a.maxT) {
        a.resuelto = true;
        if (a.kind === 'ped' && a.ent.delito) delete a.ent.delito;
        if (a.kind === 'car' && a.ent.infractor) { delete a.ent.infractor; if (a.ent.con && a.ent.conAntes) Object.assign(a.ent.con, a.ent.conAntes); }
        activos.splice(i, 1);
      } else {
        a.x = a.ent.x; a.z = a.ent.z;
      }
    }
    if ((scanT += dt) < 1.2) return;
    scanT = 0;
    observaEmergentes();
  }

  // nunca fabrica delitos falsos: solo devuelve un incidente real activo si existe
  function aseguraAlguno() {
    return activos.length ? activos[0] : null;
  }

  function detiene(id, policiaPos = null) {
    const idx = activos.findIndex(a => a.id === id);
    if (idx < 0) return null;
    const a = activos.splice(idx, 1)[0];
    a.resuelto = true;
    if (a.kind === 'ped') {
      delete a.ent.delito;
      a.ent.susto = 0;
      a.ent.quieto = 4;
      dice(a.ent, '¡Vale, vale, ya paro!');
      noticias?.registra('detencion', { calle: a.calle }, { silencio: true, enfriar: 15 });
    } else {
      delete a.ent.infractor;
      a.ent.v = 0;
      if (a.ent.con) { a.ent.con.v = .9; a.ent.con.saltaRojo = false; }
      noticias?.registra('multa_npc', { calle: a.calle }, { silencio: true, enfriar: 15 });
    }
    if (policiaPos) sim.mente?.pasa('sirena', policiaPos.x, policiaPos.z, false);
    return a;
  }

  function masCercano(x, z, max = 1e9) {
    let best = null, bd = max;
    for (const a of activos) {
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  return { activos, tensiones, paso, aseguraAlguno, detiene, masCercano, generaPeaton, generaCoche };
}
