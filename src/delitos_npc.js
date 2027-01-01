// NPCs que desobedecen normas y delinquen de forma organica en la calle y al volante.
// Alimenta directamente el trabajo de policia y el sistema de noticias reales.
import { azar } from './core/semilla.js';

const rnd = () => azar.flujo('delitos')();
const TIPOS_PEATON = [
  ['basura', 'Tirar basura en la calle', 30, '¡Bah, que lo barran!'],
  ['ruido', 'Escándalo y ruido', 35, '¡Que no nos pare nadie!'],
  ['vandalismo', 'Vandalismo urbano', 50, '¡Jajaja, qué más da!'],
  ['pelea', 'Agresión en vía pública', 60, '¡Te voy a enterar!'],
  ['hurto', 'Hurto / tirón', 75, '¡Corre, que viene la poli!'],
];

export function creaDelitosNpc({ sim, M, noticias, dice = () => {}, hora = () => 12 }) {
  const activos = []; // { id, kind: 'ped'|'car', ent, tipo, desc, paga, calle, x, z, t, maxT }
  let seq = 1, prox = 18;

  const nombreCalle = (x, z) => {
    const r = M.nearRoad(x, z, 35, e => !!e.name);
    return r ? M.names[r.e.name] : 'Salou';
  };

  function generaPeaton() {
    const p = sim.p;
    const cand = sim.peds.filter(c => !c.down && !c.beach && !c.fijo && !c.sit && !c.delito && Math.hypot(c.x - p.x, c.z - p.z) > 16 && Math.hypot(c.x - p.x, c.z - p.z) < 120);
    if (!cand.length) return null;
    const c = cand[Math.floor(rnd() * cand.length)];
    const noche = hora() >= 22 || hora() < 6;
    const pool = noche ? TIPOS_PEATON : TIPOS_PEATON.filter(t => t[0] !== 'ruido');
    const [tipo, desc, paga, frase] = pool[Math.floor(rnd() * pool.length)];
    const calle = nombreCalle(c.x, c.z);
    c.delito = tipo;
    if (tipo === 'hurto' || tipo === 'vandalismo') {
      c.susto = 14;
      c.huye = rnd() * Math.PI * 2;
    } else if (tipo === 'pelea') {
      c.quieto = 10;
    }
    dice(c, frase);
    sim.mente?.pasa(tipo === 'pelea' ? 'golpe' : tipo === 'hurto' ? 'acera' : 'molestia', c.x, c.z, false);
    const ev = { id: seq++, kind: 'ped', ent: c, tipo, desc, paga, calle, x: c.x, z: c.z, t: 0, maxT: 75 };
    activos.push(ev);
    noticias?.registra(tipo, { calle }, { silencio: tipo === 'basura', enfriar: 55 });
    return ev;
  }

  function generaCoche() {
    const p = sim.p;
    const cand = sim.traffic.filter(v => !v.dead && !v.infractor && v.type !== 'bici' && v.type !== 'patin' && v.v > 4 && Math.hypot(v.x - p.x, v.z - p.z) > 20 && Math.hypot(v.x - p.x, v.z - p.z) < 150);
    if (!cand.length) return null;
    const v = cand[Math.floor(rnd() * cand.length)];
    const rojo = rnd() < .4;
    const tipo = rojo ? 'semaforo_rojo' : 'exceso_vel';
    const calle = nombreCalle(v.x, v.z);
    v.infractor = tipo;
    if (v.con) { v.conAntes = { v: v.con.v, ambar: v.con.ambar, saltaRojo: v.con.saltaRojo }; v.con.v = Math.max(v.con.v || 1, 1.48); v.con.ambar = true; v.con.saltaRojo = rojo; }
    const ev = { id: seq++, kind: 'car', ent: v, tipo, desc: rojo ? 'Saltarse semáforo en rojo' : 'Exceso de velocidad', paga: rojo ? 65 : 55, calle, x: v.x, z: v.z, t: 0, maxT: 65 };
    activos.push(ev);
    noticias?.registra(tipo, { calle }, { silencio: false, enfriar: 60 });
    return ev;
  }

  let tick = 0;
  function paso(dt) {
    for (let i = activos.length - 1; i >= 0; i--) {
      const a = activos[i];
      a.t += dt;
      const viva = a.kind === 'ped' ? sim.peds.includes(a.ent) && !a.ent.down : sim.traffic.includes(a.ent) && !a.ent.dead;
      if (!viva || a.t > a.maxT) {
        if (a.kind === 'ped' && a.ent.delito) delete a.ent.delito;
        if (a.kind === 'car' && a.ent.infractor) { delete a.ent.infractor; if (a.ent.con) Object.assign(a.ent.con, a.ent.conAntes); }
        activos.splice(i, 1);
      } else {
        a.x = a.ent.x; a.z = a.ent.z;
      }
    }
    if ((tick += dt) < .5) return;
    tick = 0;
    if ((prox -= .5) <= 0 && activos.length < 4) {
      prox = 26 + rnd() * 26;
      if (rnd() < .62) generaPeaton(); else generaCoche();
    }
  }

  function aseguraAlguno() {
    if (activos.length) return activos[0];
    return generaPeaton() || generaCoche();
  }

  function detiene(id, policiaPos = null) {
    const idx = activos.findIndex(a => a.id === id);
    if (idx < 0) return null;
    const a = activos.splice(idx, 1)[0];
    if (a.kind === 'ped') {
      delete a.ent.delito;
      a.ent.susto = 0;
      a.ent.quieto = 4;
      dice(a.ent, '¡Vale, vale, ya paro!');
      noticias?.registra('detencion', { calle: a.calle }, { enfriar: 15 });
    } else {
      delete a.ent.infractor;
      a.ent.v = 0;
      if (a.ent.con) { a.ent.con.v = .9; a.ent.con.saltaRojo = false; }
      noticias?.registra('multa_npc', { calle: a.calle }, { enfriar: 15 });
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

  return { activos, paso, aseguraAlguno, detiene, masCercano, generaPeaton, generaCoche };
}
