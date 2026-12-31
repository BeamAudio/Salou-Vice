import { azar } from './core/semilla.js';
// Los peatones: grupos que caminan juntos y se paran a charlar, esperan para cruzar (semaforo o que no venga coche),
// no se atraviesan unos a otros, huyen de los disparos y se apartan de un coche que se les echa encima.
import { stride } from './people.js';
import { angDiff } from './angulo.js';

const rnd = () => azar.flujo('peatones')();
// clase de grupo: cuantos acompañantes y cuanto corren
const GRUPOS = [[.46, 0, 1], [.66, 1, .85], [.8, 2, 1], [.92, 3, .8], [1, 4, .9]];

export function acompanantes(sim, lider, hueco) {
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
  c.h += angDiff(h, c.h) * Math.min(1, dt * 7); c.x += Math.sin(c.h) * v * dt; c.z += Math.cos(c.h) * v * dt; c.phase += v * dt * stride(v); c.av = v;
  if (M.collide(c, .3)) c.huye += 1.6 * dt * 8;
}

// ¿puede empezar a cruzar al llegar al final de su tramo?
function puedeCruzar(sim, c, n, t) {
  const red = sim.red, calles = red.rodados(n); if (calles.length < 2 || calles.length < 3 && c.e.cls < 9) return true;
  const col = red.color(c.e, n, t);
  if (col !== null) return col === 0; // con semaforo: se cruza cuando el trafico paralelo tiene verde
  for (const o of sim.traffic) if (o.v > 1.5 && Math.abs(o.x - c.x) < 14 && Math.abs(o.z - c.z) < 14 && (c.x - o.x) * Math.sin(o.h) + (c.z - o.z) * Math.cos(o.h) > 0) return false;
  return true;
}

export function pasoPeatones(sim, dt, t) {
  const M = sim.M, p = sim.p, presentes = new Set(sim.peds);
  for (const c of sim.peds) {
    if (c.down) { c.gone += dt; continue; }
    if (c.fijo || c.quieto > 0) { if (!c.susto) continue; }
    c.av = 0;
    if (c.susto > 0) { // huida: corriendo, sin mirar calles
      anda(c, dt, c.huye, 4.4, M);
      if ((c.susto -= dt) <= 0) { const r = M.nearRoad(c.x, c.z, 30, e => e.cls >= 3 && e.cls !== 10); if (r) { Object.assign(c, { ped: true, e: r.e, dir: rnd() < .5 ? 1 : -1, side: c.side || 1, v: 1.2 + rnd() * .5, sigue: null }); c.s = c.dir > 0 ? r.s : r.e.len - r.s; } else c.gone = 6; }
      continue;
    }
    // un coche rapido encima: paso atras
    if ((c.ped || c.sigue) && !c.salto) for (const o of sim.traffic) if (o.v > 4 && Math.abs(o.x - c.x) < 3.5 && Math.abs(o.z - c.z) < 3.5) { const fx = Math.sin(o.h), fz = Math.cos(o.h), f = (c.x - o.x) * fx + (c.z - o.z) * fz, l = (c.x - o.x) * fz - (c.z - o.z) * fx; if (f > 0 && f < 3.5 && Math.abs(l) < 1.3) { c.salto = .35; c.saltoH = Math.atan2(fz * Math.sign(l || 1), -fx * Math.sign(l || 1)); } }
    if (c.salto > 0) { c.salto -= dt; c.x += Math.sin(c.saltoH) * 3 * dt; c.z += Math.cos(c.saltoH) * 3 * dt; if (c.salto <= 0) c.salto = 0; continue; }
    if (c.sigue) {
      const L = c.sigue;
      if (!presentes.has(L) || L.down || L.susto > 0) { // se ha quedado solo: sigue por su cuenta
        const r = M.nearRoad(c.x, c.z, 30, e => e.cls >= 3 && e.cls !== 10); c.sigue = null; if (r) { Object.assign(c, { ped: true, e: r.e, dir: L.dir || 1, side: L.side || 1, v: 1.2 }); c.s = c.dir > 0 ? r.s : r.e.len - r.s; } else c.gone = 6; continue;
      }
      let gx, gz, mira;
      if (L.charla > 0) { // en corro alrededor de un punto delante del que guia
        const a = L.h + Math.PI * (c.atras * 1.7 + c.lat), cx = L.x + Math.sin(L.h) * .7, cz = L.z + Math.cos(L.h) * .7; gx = cx + Math.sin(a) * .8; gz = cz + Math.cos(a) * .8; mira = Math.atan2(cx - c.x, cz - c.z);
      } else { gx = L.x - Math.sin(L.h) * c.atras + Math.cos(L.h) * c.lat; gz = L.z - Math.cos(L.h) * c.atras - Math.sin(L.h) * c.lat; mira = L.h; }
      const d = Math.hypot(gx - c.x, gz - c.z);
      if (d > 30) { c.x = gx; c.z = gz; } else if (d > .2) { const v = Math.min(2.4, d * 1.6); anda(c, dt, Math.atan2(gx - c.x, gz - c.z), v, M); } else c.h += angDiff(mira, c.h) * Math.min(1, dt * 4);
      continue;
    }
    if (c.baja !== undefined || !c.ped) continue;
    // paradas: un corro para hablar, o mirar un escaparate
    if (c.charla > 0) { c.charla -= dt; continue; }
    if ((c.ganas = (c.ganas ?? 20 + rnd() * 60) - dt) < 0) { c.ganas = 30 + rnd() * 90; c.charla = c.grupo ? 6 + rnd() * 14 : 2 + rnd() * 4; continue; }
    const n = c.dir > 0 ? c.e.b : c.e.a, queda = c.e.len - c.s;
    // en el bordillo solo se espera si lo siguiente es cruzar la calzada (doblar la esquina no hace esperar)
    const hayQueCruzar = c.pasos?.length ? c.pasos[0].cruza : true;
    if (queda < 1.2 && !c.paso && hayQueCruzar) { if (puedeCruzar(sim, c, n, t) || (c.aguarda = (c.aguarda || 0) + dt) > 45) { c.paso = true; c.aguarda = 0; } else continue; }
    let g = sim.target(c);
    const lejos = Math.hypot(g.x - c.x, g.z - c.z);
    if (lejos > 1.6 && lejos < 30) { anda(c, dt, Math.atan2(g.x - c.x, g.z - c.z), c.v, M); continue; } // cruzando: se anda hasta la otra acera
    c.s += c.v * dt; c.phase += c.v * dt * stride(c.v); c.av = c.v;
    if (c.s > c.e.len) { sim.next(c); c.paso = false; }
    g = sim.target(c); const k = Math.min(1, dt * 3);
    if (Math.hypot(g.x - c.x, g.z - c.z) > 1.6) continue;
    c.x += (g.x - c.x) * k; c.z += (g.z - c.z) * k; c.h += angDiff(g.h, c.h) * Math.min(1, dt * 5);
  }
  // nadie encima de nadie
  for (let i = 0; i < sim.peds.length; i++) {
    const a = sim.peds[i]; if (a.down || a.beach || a.cola || a.fijo || a.sit) continue;
    for (let j = i + 1; j < sim.peds.length; j++) {
      const b = sim.peds[j], dx = b.x - a.x, dz = b.z - a.z; if (b.down || b.beach || b.cola || b.fijo || b.sit || Math.abs(dx) > .6 || Math.abs(dz) > .6) continue;
      const d = Math.hypot(dx, dz) || .01; if (d < .55) { const e = (.55 - d) * Math.min(.5, dt * 6) / d; a.x -= dx * e; a.z -= dz * e; b.x += dx * e; b.z += dz * e; }
    }
  }
}
