import { azar } from './core/semilla.js';
// Junta lo que se rompe con el resto del juego: golpes del jugador, choques con el trafico, sonidos y avisos
import * as THREE from 'three';
import { creaDestroz } from './destroz.js';
import { esMoto } from './flota.js';
import { creaDano } from './dano.js';
import { creaServicios } from './servicios.js';
import { creaVida } from './vida.js';
import { creaCompartido } from './red_jugadores.js';

export function creaSiniestros({ scene, M, W, sim, p, gps, ac, delito, toast, herir }) {
  // golpes, cristales y explosiones: ruido filtrado, mas flojo cuanto mas lejos
  function tono(f, dur, vol, tipo = 'square') { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + dur); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur); }
  const NOTAS = [262, 330, 392, 440, 392, 330, 294, 349];
  let nota = 0;
  const RUIDO = { golpe: [.18, 700, .5], choque: [.45, 1100, .9], cristal: [.5, 5200, .5], explosion: [1.4, 380, 1.3] };
  function sonido(clase, x, z, vol = 1) {
    const a = ac(); if (!a) return; const d = Math.hypot(x - p.x, z - p.z); if (!(d <= 180 && vol >= 0)) return;
    if (clase === 'claxon') return d < 90 && tono(415, .35, .09 * vol / (1 + d / 20));
    if (clase === 'nota') return d < 45 && tono(NOTAS[nota++ % NOTAS.length], .5, .12 / (1 + d / 8), 'triangle');
    const [dur, f, g] = RUIDO[clase], n = a.sampleRate * dur | 0, b = a.createBuffer(1, n, a.sampleRate), q = b.getChannelData(0);
    for (let i = 0; i < n; i++) q[i] = (azar.flujo('efectos')() * 2 - 1) * (1 - i / n) ** 2 * (clase === 'cristal' && azar.flujo('efectos')() < .7 ? .2 : 1);
    const s = a.createBufferSource(), fl = a.createBiquadFilter(), gn = a.createGain(); s.buffer = b; fl.type = clase === 'cristal' ? 'highpass' : 'lowpass'; fl.frequency.value = f; gn.gain.value = g * vol * .35 / (1 + d / 25); s.connect(fl).connect(gn).connect(a.destination); s.start();
  }
  sim.golpeCoche = (v, f, dx, dz) => dano.golpe(v, f, dx, dz);
  const vida = creaVida({ scene, M, W, sim, p, sonido }); sim.vida = vida;
  const destroz = creaDestroz({ scene, M, W, sim, sonido, delito, toast });
  const dano = creaDano({
    scene, M, sim, sonido, toast, delito,
    herir: (x, z, r) => {
      for (const c of [...sim.peds, ...sim.agentes]) if (!c.down) {
        const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz);
        if (d < r) { const f = (1 - d / r) * 14 + 4, u = Math.max(d, .25); c.down = true; c.gone = 0; c.golpe = { x: dx / u * f, z: dz / u * f, up: 45 + (1 - d / r) * 90, fuerte: true }; }
      }
      herir(x, z, r);
    },
    alExplotar: (x, z) => { destroz.choque({ x, z, h: 0 }, 1); },
  });
  const servicios = creaServicios({ scene, M, W, sim, gps, dano });
  sim.servicios = servicios;
  const compartido = creaCompartido({ p, destroz, dano });
  let vAntes = 0, vxAntes = 0, vzAntes = 0, vehAntes = null, revisa = 0, calma = 0, ultGolpeFis = -1;
  const hist = [];

  return {
    destroz, dano, servicios, vida, compartido,
    // antes de mover al jugador
    antes() {
      vAntes = p.v; vxAntes = p.vx || 0; vzAntes = p.vz || 0; vehAntes = p.veh;
      if (p.mode === 'car' && !p.veh.viaje) {
        if (Math.abs(p.v) > 8 && sim.luces.tumba(p.x + Math.sin(p.h) * 1.8 * Math.sign(p.v), p.z + Math.cos(p.h) * 1.8 * Math.sign(p.v), sim.reloj || 0)) { sonido('choque', p.x, p.z, .8); p.v *= .6; vAntes = p.v; delito(1); toast('Has tumbado un semáforo'); }
        const tope = dano.fuerza(p.veh) * 40; if (Math.abs(p.v) > tope) p.v = Math.sign(p.v) * tope;
        destroz.golpea(p.x, p.z, p.h, p.v, p.veh.type === 'moto' || p.veh.type === 'patin' ? .4 : 1);
      }
    },
    disparo(x, y, z, h, largo) {
      destroz.disparo(x, y, z, h, largo);
      // un coche en la linea de tiro: daño y, a veces, rueda reventada
      for (const v of [...sim.traffic, ...sim.loose.filter(v => v.kind === 'car')]) { const dx = v.x - x, dz = v.z - z, f = dx * Math.sin(h) + dz * Math.cos(h); if (f > 1 && f < largo + 2 && Math.abs(dx * Math.cos(h) - dz * Math.sin(h)) < 1.1) { dano.golpe(v, .22, -Math.sin(h), -Math.cos(h)); if (v.con) v.averiado = 6; return; } }
    },
    paso(dt, t) {
      calma -= dt;
      // detecta tanto frenazos frontales como golpes laterales (T-bone / alcances / roces)
      if (p.mode === 'car' && p.veh === vehAntes && !p.veh.viaje && calma <= 0) {
        const t2 = p.veh.type, dos = t2 === 'moto' || t2 === 'vespa' || t2 === 'patin' || t2 === 'bici';
        if (dos) { hist.push([t, Math.abs(p.v), vAntes]); while (hist.length && t - hist[0][0] > .13) hist.shift(); } else hist.length = 0;
        const perdida = dos && hist.length ? Math.max(...hist.map(h => h[1])) - Math.abs(p.v) : Math.abs(vAntes) - Math.abs(p.v);
        if (dos && perdida > 3.5) vAntes = Math.sign(vAntes || 1) * (perdida + Math.abs(p.v));
        const dvx = (p.vx || 0) - vxAntes, dvz = (p.vz || 0) - vzAntes;
        const deltaV = Math.hypot(dvx, dvz);
        const ug = p.veh.fis?.ultimoGolpe;
        const hayFis = ug && ug.t !== ultGolpeFis && ug.mag > 1.15;
        if (hayFis) ultGolpeFis = ug.t;
        const impacto = Math.max(perdida, deltaV > 6.8 && !dos ? deltaV : 0, hayFis ? 4 + ug.mag * 5.5 : 0);
        if (impacto > 6.8) {
          hist.length = 0;
          calma = .9;
          const f = Math.min(1, Math.pow(Math.max(0, (impacto - 6.5) / 22), 1.35));
          const s = vAntes >= 0 ? 1 : -1;
          // direccion real del choque: del vector delta-V o del evento de Rapier
          const usaDv = deltaV > 2.2;
          const dx = usaDv ? -dvx / deltaV : hayFis && (ug.dx || ug.dz) ? -ug.dx : Math.sin(p.h) * s;
          const dz = usaDv ? -dvz / deltaV : hayFis && (ug.dx || ug.dz) ? -ug.dz : Math.cos(p.h) * s;
          const dotFrontal = dx * Math.sin(p.h) * s + dz * Math.cos(p.h) * s;
          if (f > .03) dano.golpe(p.veh, f, dx, dz);
          if (f > .22) destroz.choque(p, f);
          if (f > .18) sim.mente?.pasa?.('choque', p.x, p.z, true);
          const otro = sim.traffic.find(c => Math.hypot(c.x - p.x - dx * 3, c.z - p.z - dz * 3) < 3.6);
          if (otro && f > .05) {
            dano.golpe(otro, f, -dx, -dz);
            otro.averiado = Math.max(otro.averiado || 0, 5 + f * 35);
            if (!otro.fis) { otro.v *= Math.max(0, .65 - f * .45); if (M.inBuilding(otro.x + dx * f * .6, otro.z + dz * f * .6) < 0) { otro.x += dx * f * .5; otro.z += dz * f * .5; } }
            if (f > .12) delito(1);
          } else if (f > .05) { // un coche aparcado o una patrulla
            const ax = p.x + dx * 3, az = p.z + dz * 3; let dado = null;
            for (const ch of W.near(ax, az)) { const q = ch.parked.find(q => Math.hypot(q.x - ax, q.z - az) < 2.8); if (q) { W.takeParked(ch, q); dado = sim.vehicle('car', q.type, q.color, q.x, q.z, q.h); dado.rid = 'q' + Math.round(q.x * 2) + ',' + Math.round(q.z * 2); dado.k = 0; if (f > .12) delito(1); break; } }
            dado = dado || [...sim.loose, ...(sim.patrullas?.() || [])].find(v => v !== p.veh && v.mesh && Math.hypot(v.x - ax, v.z - az) < 3);
            if (dado) dano.golpe(dado, f, -dx, -dz);
          }
          if (dos && perdida > 5.8) { // en dos ruedas se sale volando
            const v = p.veh; sim.exit(true); p.v = p.vx = p.vz = 0; const V = Math.abs(vAntes); p.derribado = 1.9; p.golpe = { x: dx * V * .85, z: dz * V * .85, up: Math.min(5.5, 1.6 + V * .22), salto: 1 }; v.mesh.position.x -= dx * .35; v.mesh.position.z -= dz * .35; sim.lanzaMoto(v, { x: dx * V * .5, y: Math.min(6, 2.2 + V * .22), z: dz * V * .5 }, azar.flujo('efectos')() - .5); calma = 1.2; herir(p.x, p.z, 0, Math.round(8 + f * 30));
          } else if (f > .82 && dotFrontal > .5 && p.veh.type !== 'bus') { // choque frontal brutal: cristales rotos y sales despedido
            sonido('cristal', p.x, p.z, .95);
            sim.exit(true); p.derribado = 1.7; p.golpe = { x: dx * Math.abs(vAntes) * .58, z: dz * Math.abs(vAntes) * .58, salto: 1 }; toast('¡Has salido despedido por el parabrisas!'); herir(p.x, p.z, 0, Math.round(f * 45));
          } else if (f > .60) {
            if (f > .68) sonido('cristal', p.x, p.z, .55);
            herir(p.x, p.z, 0, Math.round(f * 32));
          }
          if (otro && f > .72 && !otro.vacio && !esMoto(otro.type)) sim.echaConductor(otro, dx * Math.abs(vAntes) * .5, dz * Math.abs(vAntes) * .5);
        }
      }
      destroz.paso(dt, p);
      for (const c of destroz.chorros) if (azar.flujo('efectos')() < dt * 20) dano.nube(dano.AGUA, c.x, c.y + .5, c.z, .4, .8, 4);
      dano.paso(dt, p); sim.piezas?.paso(dt);
      if ((revisa -= dt) < 0) {
        revisa = 1.5;
        for (const v of dano.conDano) { const q = v.mesh.position; if (v.dano >= .95 && Math.hypot(q.x - p.x, q.z - p.z) < 200) servicios.llama('bomberos', v, q.x, q.z); }
        for (const c of [...sim.peds, ...(sim.agentes || [])]) if (!c.de && c.down && !c.salvado && (c.muerto || (c.espera || 0) > 2.5) && Math.hypot(c.x - p.x, c.z - p.z) < 120) { c.herido = true; c.herida ??= Math.min(1, (c.muneco?.ultimoImpacto || 4) / 14); servicios.llama('ambulancia', c, c.x, c.z, !!(c.herida > .5 || c.muerto)); }
      }
      for (const c of sim.peds) if (c.herido && !c.salvado && c.gone < 90) c.gone = Math.min(c.gone, 4); // esperan a la ambulancia
      servicios.paso(dt, t);
    },
  };
}
