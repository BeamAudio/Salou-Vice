import { azar } from './core/semilla.js';
// Los peatones: grupos que caminan juntos y se paran a charlar, esperan para cruzar (semaforo o que no venga coche),
// no se atraviesan unos a otros, huyen de los disparos y se apartan de un coche que se les echa encima.
import { stride } from './people.js';
import { angDiff } from './angulo.js';
import { rolDe } from './mente.js';
import { CLIMA } from './tiempo.js';
import { ahoraS } from './core/reloj.js';
import { reengancha } from './pisar.js';

const rnd = () => azar.flujo('peatones')();
// clase de grupo: cuantos acompañantes y cuanto corren
const GRUPOS = [[.46, 0, 1], [.66, 1, .85], [.8, 2, 1], [.92, 3, .8], [1, 4, .9]];
const VEL_ROL = { deportista: 2.85, trabajador: 1.55, turista: 1.05, nocturno: 1.25, residente: 1.28 };

export function acompanantes(sim, lider, hueco) {
  const rol = rolDe(lider.look);
  if (rol === 'deportista') { lider.grupo = 0; return; }
  const r = rnd(), [, n, ritmo] = GRUPOS.find(g => r < g[0]);
  lider.v *= ritmo; lider.grupo = 0;
  for (let i = 0; i < Math.min(n, hueco); i++) {
    lider.grupo++;
    // de dos en dos: al lado y detras
    const lat = (i % 2 ? 0 : 1) * .75 * (lider.side || 1), atras = Math.floor((i + 1) / 2) * 1.05 + (i % 2 ? 0 : .15);
    sim.peds.push({ sigue: lider, lat, atras, x: lider.x - Math.sin(lider.h) * atras, z: lider.z - Math.cos(lider.h) * atras, h: lider.h, v: 0, phase: rnd() * 9, look: rnd() * 9999 | 0, gone: 0 });
  }
}

// disparos u otro susto en (x, z): quien esta cerca sale corriendo
export function panico(sim, x, z, radio = 45) {
  for (const c of sim.peds) if (!c.down && Math.hypot(c.x - x, c.z - z) < radio) { c.susto = 7 + rnd() * 6; c.huye = Math.atan2(c.x - x, c.z - z) + (rnd() - .5) * .9; c.cola = null; c.sit = false; c.beach = false; c.ped = c.ped || false; }
}

function anda(c, dt, h, v, M) {
  const giroMax = c.susto > 0 ? 9.5 : 5.2;
  c.h += angDiff(h, c.h) * Math.min(1, dt * giroMax);
  // inercia humana: acelera y frena con suavidad en lugar de cambiar de velocidad en seco
  const accel = c.susto > 0 ? 7.5 : 3.2;
  const targetV = Math.max(0, v * (0.65 + 0.35 * Math.max(0, Math.cos(angDiff(h, c.h)))));
  c.curV = (c.curV ?? targetV) + Math.max(-accel * dt * 1.4, Math.min(accel * dt, targetV - (c.curV ?? targetV)));
  const vv = c.curV;
  const nx = c.x + Math.sin(c.h) * vv * dt, nz = c.z + Math.cos(c.h) * vv * dt;
  const px = c.x, pz = c.z;
  c.x = nx; c.z = nz; c.phase += vv * dt * stride(Math.max(.35, vv)); c.av = vv;
  if (M.collide(c, .32)) {
    const alt = c.susto > 0 ? c.huye : h;
    const tx = px + Math.cos(alt) * vv * dt * .65, tz = pz - Math.sin(alt) * vv * dt * .65;
    if (M.inBuilding(tx, tz) < 0) { c.x = tx; c.z = tz; }
    c.huye += ((c.look || 0) % 2 ? 1 : -1) * 1.35 * Math.min(1, dt * 6);
  }
}

// Los tramos acaban en el centro del cruce, asi que nadie debe llegar hasta alli: a esta distancia del nudo esta el bordillo de
// la calle que atraviesa (la mas ancha de las que se juntan)
export function bordillo(sim, e, nodo) {
  let m = 0; for (const o of sim.M.nodes?.get(nodo) || []) { const q = o.e || o; if (q !== e && q.cls < 9) m = Math.max(m, q.hw + (sim.W?.parkW?.(q) || 0) * .5); }
  return m ? Math.min(m + .9, e.len * .45) : Math.min(1.3, e.len * .45);
}
// hacia fuera de la calzada desde el eje de su tramo, y lo que le falta a este punto para estar en la acera (0 si ya esta)
export function fueraDe(sim, c, x, z) {
  const e = c.e; if (!e || e.cls >= 9) return null; const q = sim.M.at(e, Math.max(0, Math.min(e.len, c.dir > 0 ? c.s : e.len - c.s))), sg = Math.sign(c.side || 1), l = ((x - q.x) * q.mx + (z - q.z) * q.mz) * sg, pk = sg > 0 ? sim.W?.parkW?.(e) || 0 : 0;
  return { x: q.mx * sg, z: q.mz * sg, falta: Math.max(0, e.hw + pk + .35 - l) };
}
// nadie que no este cruzando se queda en la calzada ni en el carril bici: se le lleva a su acera
function aLaAcera(sim, c, guia, dt) {
  const f = fueraDe(sim, guia, c.x, c.z);
  if (f && f.falta && f.falta <= 9) { const k = Math.min(f.falta, 1.9 * dt), x = c.x + f.x * k, z = c.z + f.z * k; if (sim.M.inBuilding(x, z) < 0) { c.x = x; c.z = z; } }
  const b = sim.M.enCarrilBici?.(c.x, c.z, .32);
  if (b && b.falta > 0) {
    const k = Math.min(b.falta, 1.8 * dt), x = c.x + b.x * k, z = c.z + b.z * k;
    if (sim.M.inBuilding(x, z) < 0 && !sim.M.insideRoad?.(x, z, null, .15)) { c.x = x; c.z = z; }
  }
}

// ¿puede empezar a cruzar al llegar al final de su tramo?
function puedeCruzar(sim, c, n, t, impaciente = false) {
  const red = sim.red, calles = red.rodados(n); if (calles.length < 2 || calles.length < 3 && c.e.cls < 9) return true;
  if (sim._sirenas?.some(s => Math.hypot(s.x - c.x, s.z - c.z) < 26 && (c.x - s.x) * Math.sin(s.h) + (c.z - s.z) * Math.cos(s.h) > 0)) return false;
  const col = red.color(c.e, n, ahoraS());
  if (col !== null && col === 0) return true;
  const lluvia = CLIMA.lluvia || 0;
  const margen = impaciente === 'apurado' ? 7 : impaciente ? 11 : 18 + lluvia * 4;
  let libre = true;
  for (const o of sim.traffic) if (o.v > 1.2 && Math.abs(o.x - c.x) < margen && Math.abs(o.z - c.z) < margen && (c.x - o.x) * Math.sin(o.h) + (c.z - o.z) * Math.cos(o.h) > 0) { libre = false; break; }
  if (col !== null) return impaciente && libre; // si tiene poca paciencia y no viene nadie cerca, cruza igual
  return libre;
}

export function pasoPeatones(sim, dt, t) {
  const M = sim.M, p = sim.p, presentes = sim._presentes ||= new Set(); presentes.clear(); for (let i = 0; i < sim.peds.length; i++) presentes.add(sim.peds[i]);
  const hora = sim.hora ?? 12;
  const ritmoHora = hora >= 7 && hora < 12 ? 1.12 : hora >= 13 && hora < 17 ? .88 : hora >= 21 || hora < 4 ? .95 : 1.0;

  // rejilla espacial O(N) reutilizada tanto para esquivar peatones/caidos como para evitar solapes y girar al charlar
  const grid = sim._rejPeds ||= new Map(), vacios = sim._rejVacios ||= [], caidos = sim._caidos ||= [], esq = sim._esq ||= [0, 0], CS = 1.6;
  for (const b of grid.values()) { b.length = 0; vacios.push(b); } grid.clear(); caidos.length = 0;
  const keyC = (ix, iz) => ((ix + 8192) << 14) ^ (iz + 8192);
  for (let i = 0; i < sim.peds.length; i++) {
    const a = sim.peds[i];
    if (a.down) { caidos.push(a); continue; }
    if (a.beach || a.cola || a.fijo || a.sit) continue;
    const ck = keyC(Math.floor(a.x / CS), Math.floor(a.z / CS));
    let b = grid.get(ck); if (!b) grid.set(ck, b = vacios.pop() || []); b.push(a);
  }

  // vector de esquiva social anticipatoria (pasa por la derecha, rodea caidos, deja paso a otros peatones y al jugador)
  const esquiva = (c, dirH) => {
    let sx = 0, sz = 0;
    const fx = Math.sin(dirH), fz = Math.cos(dirH);
    const ix = Math.floor(c.x / CS), iz = Math.floor(c.z / CS);
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const buck = grid.get(keyC(ix + ox, iz + oz));
      if (!buck) continue;
      for (const b of buck) {
        if (b === c) continue;
        const dx = b.x - c.x, dz = b.z - c.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 5.76 || d2 < 1e-4) continue; // > 2.4 m
        const d = Math.sqrt(d2), fwd = dx * fx + dz * fz;
        if (fwd < -.15) continue;
        const lat = dx * fz - dz * fx;
        if (Math.abs(lat) < .98) {
          // paso lateral educado (preferencia a la derecha si va casi de frente)
          const lado = Math.abs(lat) < .08 ? 1 : -Math.sign(lat);
          const peso = (1 - d / 2.4) * .72;
          sx += fz * lado * peso; sz -= fx * lado * peso;
        }
      }
    }
    // rodea a quien este caido en el suelo en lugar de pisarlo
    for (let i = 0; i < caidos.length; i++) {
      const b = caidos[i], dx = b.x - c.x, dz = b.z - c.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 9 || d2 < 1e-4) continue;
      const d = Math.sqrt(d2), lado = (dx * fz - dz * fx) >= 0 ? -1 : 1, peso = (1 - d / 3) * 1.1;
      sx += fz * lado * peso; sz -= fx * lado * peso;
      if (d < 2.8 && !c.susto) c.miraA = Math.atan2(dx, dz);
    }
    if (p.mode === 'foot') {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      if (d > .1 && d < 2.3) {
        const fwd = dx * fx + dz * fz;
        if (fwd > 0) {
          const lat = dx * fz - dz * fx;
          if (Math.abs(lat) < 1.05) {
            const lado = lat >= 0 ? -1 : 1, peso = (1 - d / 2.3) * .8;
            sx += fz * lado * peso; sz -= fx * lado * peso;
          }
        }
      }
    }
    esq[0] = sx; esq[1] = sz; return esq;
  };

  for (const c of sim.peds) {
    if (c.de) continue; // lo mueve otro jugador
    if (c.down) { c.gone += dt; c.av = 0; c.gesto = 0; continue; }
    if (c.disputa) continue; // conductor de un accidente: lo lleva src/accidentes.js
    if (c.cojeaT > 0) { c.cojeaT -= dt; if (c.cojeaT <= 0) c.cojea = 0; else c.cojea = Math.min(1, c.cojeaT / 14); }
    if (c.prisaExtra > 0) c.prisaExtra = Math.max(0, c.prisaExtra - dt);
    if (c.fotoT > 0) {
      c.fotoT -= dt; c.curV = (c.curV || 0) * Math.max(0, 1 - dt * 8); c.av = c.curV;
      c.llama = Math.max(c.llama || 0, .2); c.gesto = .35;
      if (c.miraA !== undefined && c.miraA !== null) c.h += angDiff(c.miraA, c.h) * Math.min(1, dt * 4);
      continue;
    }
    const rol = c.rol || c.mente?.rol || rolDe(c.look);
    if (c.mente && c.rol && c.mente.rol !== c.rol) c.mente.rol = c.rol;
    const limpK = c.cojea > 0 ? (1 - c.cojea * .42) : 1;
    c.gesto = 0;

    // nadie se para en mitad de la calzada: si le pilla cruzando, primero llega a la otra acera
    if (c.paso && c.quieto > 0 && !c.susto && !c.fijo && !(c.aturdido > 0) && !c.mente?.confronta) c.quieto = 0;
    if (c.fijo || c.quieto > 0) {
      if (c.quieto > 0 && !c.susto) {
        if (c.ped && !c.fijo && !c.va && !c.sit && !c.paso && !(c.mente && (c.mente.confronta || c.mente.curiosea || c.mente.ayuda || c.mente.vuelve))) aLaAcera(sim, c, c, dt);
        c.curV = (c.curV || 0) * Math.max(0, 1 - dt * 6);
        c.av = c.curV;
        if (c.mente?.confronta || c.mente?.enfado > .35) c.gesto = .85;
        if (c.miraA !== undefined && c.miraA !== null) c.h += angDiff(c.miraA, c.h) * Math.min(1, dt * 4);
      }
      if (!c.susto) continue;
    }
    if (c.pausaT > 0 && !c.susto) {
      c.pausaT -= dt;
      c.curV = (c.curV || 0) * Math.max(0, 1 - dt * 6);
      c.av = c.curV;
      if (c.pausaT <= 0 && !c.ped && !c.beach) {
        const r = M.nearRoad(c.x, c.z, 65, e => e.cls >= 3 && e.cls !== 10);
        if (r) { Object.assign(c, { ped: true, e: r.e, dir: rnd() < .5 ? 1 : -1, side: c.side || 1, v: VEL_ROL[rol] }); c.s = c.dir > 0 ? r.s : r.e.len - r.s; }
      }
      continue;
    }
    if (c.susto > 0) { // huida: corriendo, esquivando fachadas y buscando calles abiertas
      const [ex, ez] = esquiva(c, c.huye);
      const tx = Math.sin(c.huye) + ex * .6, tz = Math.cos(c.huye) + ez * .6;
      c.miraA = null;
      anda(c, dt, Math.atan2(tx, tz), (c.delito === 'hurto' ? 4.9 : 4.4) * limpK, M);
      if ((c.susto -= dt) <= 0) { c.va = null; if (reengancha(sim, c)) c.v = VEL_ROL[rol] * (.85 + rnd() * .3); else { c.susto = 0; c.sigue = null; c.pausaT = 4; c.beach = !!M.playa(c.x, c.z) || undefined; } }
      continue;
    }
    // un coche rapido encima: paso atras lateral hacia la acera
    if ((c.ped || c.sigue) && !c.salto) for (const o of sim.traffic) if (o.v > 3.5 && Math.abs(o.x - c.x) < 4.8 && Math.abs(o.z - c.z) < 4.8) { const fx = Math.sin(o.h), fz = Math.cos(o.h), f = (c.x - o.x) * fx + (c.z - o.z) * fz, l = (c.x - o.x) * fz - (c.z - o.z) * fx; if (f > 0 && f < 4.8 && Math.abs(l) < 1.55) { c.salto = .36; c.saltoH = Math.atan2(fz * Math.sign(l || 1), -fx * Math.sign(l || 1)); c.miraA = Math.atan2(o.x - c.x, o.z - c.z); } }
    if (c.salto > 0) { c.salto -= dt; c.x += Math.sin(c.saltoH) * 3.4 * dt; c.z += Math.cos(c.saltoH) * 3.4 * dt; c.av = 2.6; if (c.salto <= 0) c.salto = 0; continue; }
    // va derecho a un sitio cercano (su coche, un banco, alguien) por donde ya ha comprobado que se puede
    if (c.va) {
      const v = c.va, d = Math.hypot(v.x - c.x, v.z - c.z);
      if ((v.t -= dt) < 0) c.va = null;
      else if (d > (v.cerca ?? .7)) { const h = Math.atan2(v.x - c.x, v.z - c.z), [ex, ez] = esquiva(c, h), k = Math.min(1, d * .6); anda(c, dt, Math.atan2(Math.sin(h) + ex * k, Math.cos(h) + ez * k), Math.min(v.v || c.v || 1.3, Math.max(.6, d * 2)) * limpK, M); }
      else { c.va = null; c.curV = c.av = 0; v.llega?.(c); }
      continue;
    }
    if (c.sigue) {
      const L = c.sigue;
      if (!presentes.has(L) || L.down || L.susto > 0) {
        c.sigue = null; c.v = VEL_ROL[rol]; if (!reengancha(sim, c)) { c.pausaT = 4; c.beach = !!M.playa(c.x, c.z) || undefined; } continue;
      }
      let gx, gz, mira;
      if (L.charla > 0) {
        const a = L.h + Math.PI * (c.atras * 1.7 + c.lat), f = fueraDe(sim, L, L.x, L.z), cx = L.x + (f ? Math.sin(L.h) * .35 + f.x * .6 : Math.sin(L.h) * .7), cz = L.z + (f ? Math.cos(L.h) * .35 + f.z * .6 : Math.cos(L.h) * .7); // el corro, hacia la fachada
        gx = cx + Math.sin(a) * .85; gz = cz + Math.cos(a) * .85; mira = Math.atan2(cx - c.x, cz - c.z);
        c.miraA = mira;
        if (Math.sin(t * .9 + c.look) > .1) c.gesto = .55;
      } else { const f = !L.paso && fueraDe(sim, L, L.x, L.z); let u = Math.cos(L.h), w = -Math.sin(L.h), lat = c.lat; if (f) { u = f.x; w = f.z; lat = Math.abs(lat); if (lat && M.inBuilding(L.x + u * (lat + .3), L.z + w * (lat + .3)) >= 0) lat = 0; } // siempre por el lado de la fachada; si no cabe, detras
        gx = L.x - Math.sin(L.h) * (c.atras + (c.lat && !lat ? .9 : 0)) + u * lat; gz = L.z - Math.cos(L.h) * (c.atras + (c.lat && !lat ? .9 : 0)) + w * lat; mira = L.h; c.miraA = null; }
      const d = Math.hypot(gx - c.x, gz - c.z);
      if (d > 30) { c.x = gx; c.z = gz; }
      else if (d > .22) { const v = Math.min(2.8, d * 1.65) * limpK; anda(c, dt, Math.atan2(gx - c.x, gz - c.z), v, M); }
      else { c.curV = (c.curV || 0) * Math.max(0, 1 - dt * 8); c.av = c.curV; c.h += angDiff(mira, c.h) * Math.min(1, dt * 4); }
      if (!L.paso) aLaAcera(sim, c, L, dt);
      continue;
    }
    if (c.baja !== undefined || !c.ped) continue;
    // velocidad propia por arquetipo (deportistas corren de forma realista)
    if (!c.vBaseRol) { c.vBaseRol = 1; c.v = rol === 'deportista' ? 2.65 + rnd() * .65 : VEL_ROL[rol] * (.82 + rnd() * .34); }
    // paradas naturales: charlar cara a cara en grupo con gestos, mirar escaparates, hacer fotos o apresurarse de repente
    if (c.paso) c.charla = 0;
    if (c.charla > 0) {
      c.charla -= dt; aLaAcera(sim, c, c, dt);
      c.curV = (c.curV || 0) * Math.max(0, 1 - dt * 7);
      c.av = c.curV;
      if (c.conAmigo) c.gesto = Math.sin(t * .85 + c.look) > -.15 ? .6 : .15;
      if (c.miraA !== undefined && c.miraA !== null) c.h += angDiff(c.miraA, c.h) * Math.min(1, dt * 4);
      continue;
    }
    if (!c.paso && rol !== 'deportista' && (c.ganas = (c.ganas ?? 14 + rnd() * 48) - dt) < 0) {
      c.ganas = rol === 'turista' ? 18 + rnd() * 40 : 28 + rnd() * 72;
      const ev = rnd();
      // un trabajador o vecino a veces mira la hora y aprieta el paso porque llega tarde
      if ((rol === 'trabajador' || rol === 'residente') && ev < .16 && !c.grupo) {
        c.prisaExtra = 8 + rnd() * 10;
      } else if (rol === 'turista' && ev < .34) {
        // turista se detiene a hacer una foto al paseo, la playa o la fachada
        c.fotoT = 3.2 + rnd() * 3.8;
        c.miraA = c.h + (ev < .17 ? 1 : -1) * (.7 + rnd() * .8);
        continue;
      } else {
        c.charla = c.grupo ? 7 + rnd() * 13 : rol === 'turista' ? 3.5 + rnd() * 5.5 : 2.5 + rnd() * 4.5;
        const buck = grid.get(keyC(Math.floor(c.x / CS), Math.floor(c.z / CS))) || [];
        const amigo = buck.find(o => o !== c && !o.paso && !o.va && !o.sigue && Math.hypot(o.x - c.x, o.z - c.z) < 2.2);
        if (amigo) {
          c.conAmigo = true;
          c.miraA = Math.atan2(amigo.x - c.x, amigo.z - c.z);
          if (rnd() < .62) { amigo.charla = Math.max(amigo.charla || 0, c.charla * .75); amigo.conAmigo = true; amigo.miraA = Math.atan2(c.x - amigo.x, c.z - amigo.z); }
        } else {
          c.conAmigo = false;
          c.miraA = c.h + (c.side || 1) * Math.PI * .48; // escaparate lateral
          if (rnd() < (rol === 'turista' ? .46 : rol === 'trabajador' ? .38 : .24)) c.llama = 3 + rnd() * 4.5;
        }
        continue;
      }
    }
    const n = c.dir > 0 ? c.e.b : c.e.a, queda = c.e.len - c.s;
    const hayQueCruzar = c.pasos?.length ? c.pasos[0].cruza : true;
    const impaciente = ((c.mente?.t?.paciencia ?? .5) < .30 || c.prisaExtra > 0) && rol !== 'turista';
    // se para en el bordillo, no en el centro del cruce; para doblar la esquina sigue por la acera sin bajar a la calzada
    if (!c.paso && c.borde === undefined) c.borde = bordillo(sim, c.e, n);
    const alCruce = queda < (c.borde ?? 1.3) && !c.paso, salta = () => { sim.next(c); const o = c.dir > 0 ? c.e.a : c.e.b; c.s = Math.max(c.s, bordillo(sim, c.e, o)); c.borde = undefined; c.giro = true; };
    if (alCruce && !hayQueCruzar) { salta(); continue; }
    if (alCruce) {
      // quien lleva mucho esperando apura mas el hueco, pero nunca se tira delante de un coche; y si no hay manera, se vuelve
      if (puedeCruzar(sim, c, n, t, impaciente) || (c.aguarda = (c.aguarda || 0) + dt) > (impaciente ? 16 : 36) && puedeCruzar(sim, c, n, t, 'apurado')) { c.paso = true; c.aguarda = 0; c.miraA = null; salta(); }
      else if (c.aguarda > 70) { c.dir = -c.dir; c.s = queda; c.pasos = null; c.borde = undefined; c.aguarda = 0; continue; }
      else {
        const g0 = sim.target(c);
        c.curV = (c.curV || 0) * Math.max(0, 1 - dt * 8);
        c.av = c.curV;
        c.h += angDiff(Math.atan2(g0.x - c.x, g0.z - c.z), c.h) * Math.min(1, dt * 5);
        // mira a izquierda y derecha buscando hueco en el trafico
        c.miraA = c.h + Math.sin(t * 2.1 + c.look) * .8;
        continue;
      }
    }
    // si ya va cruzando la calzada y viene un coche o sirena, aligera el paso y mira hacia el peligro
    let prisaCruce = c.prisaExtra > 0 ? 1.42 : 1;
    if (c.paso) {
      for (const o of sim.traffic) {
        if (o.v > 2 && Math.abs(o.x - c.x) < 12 && Math.abs(o.z - c.z) < 12) { prisaCruce = Math.max(prisaCruce, 1.55); c.miraA = Math.atan2(o.x - c.x, o.z - c.z); break; }
      }
      if (sim._sirenas?.length) for (const s of sim._sirenas) {
        if (Math.hypot(s.x - c.x, s.z - c.z) < 28) { prisaCruce = Math.max(prisaCruce, 1.68); c.miraA = Math.atan2(s.x - c.x, s.z - c.z); break; }
      }
    }
    let g = sim.target(c);
    const vObj = c.v * (rol === 'deportista' ? 1 : ritmoHora) * prisaCruce * limpK;
    const lejos = Math.hypot(g.x - c.x, g.z - c.z);
    // se ha quedado lejos de por donde iba (un recado, un empujon): no cruza media calle para volver, sigue desde donde esta
    if (lejos >= 30 || !c.paso && !c.giro && lejos > 7) { if (!reengancha(sim, c)) c.gone = 6; continue; }
    if (lejos <= 1.6) c.giro = false;
    // contra una pared sin avanzar: media vuelta
    if (t - (c.andaT ?? -9) > .5) { c.atasco = 0; c.ax = c.x; c.az = c.z; }
    c.andaT = t;
    if ((c.atasco += dt) > 3) { if (Math.hypot(c.x - c.ax, c.z - c.az) < .7) { c.dir = -c.dir; c.s = Math.max(0, c.e.len - c.s); c.pasos = null; c.paso = false; c.borde = undefined; c.giro = true; } c.atasco = 0; c.ax = c.x; c.az = c.z; }
    if (lejos > 1.6) {
      const baseH = Math.atan2(g.x - c.x, g.z - c.z);
      const [ex, ez] = esquiva(c, baseH);
      anda(c, dt, Math.atan2(Math.sin(baseH) + ex, Math.cos(baseH) + ez), vObj, M);
      continue;
    }
    if (c.paso) c.paso = false; // ya esta en la otra acera
    const baseH = g.h;
    const [ex, ez] = esquiva(c, baseH);
    const accel = 3.2;
    c.curV = (c.curV ?? vObj) + Math.max(-accel * dt * 1.4, Math.min(accel * dt, vObj - (c.curV ?? vObj)));
    c.s += c.curV * dt; c.phase += c.curV * dt * stride(Math.max(.35, c.curV)); c.av = c.curV;
    if (c.s > c.e.len) { sim.next(c); c.paso = false; c.borde = undefined; }
    g = sim.target(c); const k = Math.min(1, dt * 3.4);
    if (Math.hypot(g.x - c.x, g.z - c.z) > 1.6) { c.av = Math.min(c.av, .4); continue; }
    c.x += (g.x - c.x) * k + ex * dt * .85; c.z += (g.z - c.z) * k + ez * dt * .85;
    c.h += angDiff(Math.atan2(Math.sin(g.h) + ex * .5, Math.cos(g.h) + ez * .5), c.h) * Math.min(1, dt * 5);
    aLaAcera(sim, c, c, dt);
  }
  // separacion fisica final para que nadie se solape en multitudes densas (sin empujar contra edificios)
  const pushK = Math.min(.5, dt * 6);
  for (let i = 0; i < sim.peds.length; i++) {
    const a = sim.peds[i]; if (a.de || a.down || a.beach || a.cola || a.fijo || a.sit) continue;
    const ix = Math.floor(a.x / CS), iz = Math.floor(a.z / CS);
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const buck = grid.get(keyC(ix + ox, iz + oz));
      if (!buck) continue;
      for (const b of buck) {
        if (b === a) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        if (Math.abs(dx) > .66 || Math.abs(dz) > .66) continue;
        const d = Math.hypot(dx, dz) || .01;
        if (d < .62) {
          const e = (.62 - d) * pushK / d;
          const ax = a.x - dx * e, az = a.z - dz * e, bx = b.x + dx * e, bz = b.z + dz * e;
          if (M.inBuilding(ax, az) < 0) { a.x = ax; a.z = az; }
          if (M.inBuilding(bx, bz) < 0) { b.x = bx; b.z = bz; }
        }
      }
    }
    // los peatones tambien ceden espacio fisico a los agentes de policia
    for (const o of sim.agentes || []) {
      if (o.down || o.sale > 0 || o.sube !== undefined) continue;
      const dx = a.x - o.x, dz = a.z - o.z;
      if (Math.abs(dx) > .7 || Math.abs(dz) > .7) continue;
      const d = Math.hypot(dx, dz) || .01;
      if (d < .64) {
        const ax = a.x + dx / d * (.64 - d) * .65, az = a.z + dz / d * (.64 - d) * .65;
        if (M.inBuilding(ax, az) < 0) { a.x = ax; a.z = az; }
      }
    }
  }
}
