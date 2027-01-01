// Cuerpo a cuerpo de verdad: quien quiere pararte se abalanza con su cuerpo fisico. Si te alcanza, caeis los dos y se queda
// agarrado a ti con las manos (articulaciones entre los dos munecos) hasta que te sueltas; si te apartas, se come el suelo.
import { azar } from './core/semilla.js';
const rnd = () => azar.flujo('forcejeo')();
export const ALCANCE = [1.35, 3.1], AGUANTE = { policia: 3.4, vecino: 2.8 };
export function creaForcejeo(sim) {
  const p = sim.p; let a = null, pausa = 0, antes = false, turno = 0;
  const hueco = n => { const F = sim.fis; while (F && F.libres().munecos < n && sim.cuerpos_?.length) { const s = sim.cuerpos_.pop(); F.quitaMuneco(s.cuerpo); s.cuerpo = null; } return F && F.libres().munecos >= n; };
  function suelta(seg = 4) { if (!a) return; for (const u of a.uniones || []) sim.fis?.separa(u); a.q.placaje = null; a = null; pausa = seg; }
  return {
    get activo() { return a; }, suelta,
    // se tira a por ti; con llegar depende de la fisica
    lanza(q, tipo) {
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (a || pausa > 0 || d < ALCANCE[0] || d > ALCANCE[1] || p.mode !== 'foot' || p.down || p.derribado > 0 || p.swim || p.subida || p.sujeto || q.down || q.muneco || q.sujeta || !hueco(3)) return false;
      const v = 4.3 + d * .75, ux = (dx + (p.vx || 0) * .18) / d, uz = (dz + (p.vz || 0) * .18) / d; q.h = Math.atan2(dx, dz); q.down = true; q.gone = 0; q.golpe = { x: ux * v, z: uz * v, placaje: true }; q.placaje = tipo; a = { q, tipo, t: 0, fase: 'salto', ux, uz, fuerza: 0 }; return true;
    },
    paso(dt, mando) {
      pausa = Math.max(0, pausa - dt); if (!a) return; const { q } = a, m = q.muneco; a.t += dt;
      if (a.fase === 'salto') {
        if (!m) { if (a.t > .3) suelta(1); return; } if (p.mode !== 'foot' || p.swim) return suelta(1);
        const c = m.cuerpos.pecho.translation(), y = p.y + 1.15, d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d < .78 && Math.abs(c.y - y) < .95) { a.fase = 'suelo'; a.t = 0; p.derribado = 2.4; p.golpe = { x: a.ux * 3.1, z: a.uz * 3.1, salto: 1, placaje: true }; sim.agarre?.al.aviso({ quien: q, tipo: a.tipo, suelo: true }); }
        else if (a.t > 1.1) suelta(2.5); // ha fallado
        return;
      }
      const yo = p.muneco; if (!m || p.mode !== 'foot' || !yo && a.t > .35) return suelta(2); if (!yo) return;
      if (!a.uniones) { a.uniones = []; for (const [mano, x] of [['anteI', -.11], ['anteD', .11]]) { const u = sim.fis.une(m.cuerpos[mano], yo.cuerpos.pecho, [0, -.15, 0], [x, .06, .12], .14); if (u) a.uniones.push(u); } }
      // los dos tiran y se revuelven
      if ((turno -= dt) < 0) { turno = .22 + rnd() * .22; const k = rnd() * 6.283, f = 26; yo.cuerpos.pecho.applyImpulse({ x: Math.cos(k) * f, y: 14, z: Math.sin(k) * f }, true); m.cuerpos.pecho.applyImpulse({ x: -Math.cos(k) * f, y: 10, z: -Math.sin(k) * f }, true); yo.cuerpos.musloI.applyImpulse({ x: Math.sin(k) * 9, y: 7, z: Math.cos(k) * 9 }, true); }
      p.derribado = Math.max(p.derribado, .6); p.tCae = 0; const pulsa = !!mando?.jump; if (pulsa && !antes) a.fuerza += .17 * (sim.agarre?.maña || 1); antes = pulsa; a.fuerza = Math.max(0, a.fuerza - dt * .14);
      const g = { quien: q, tipo: a.tipo, suelo: true }, pc = m.cuerpos.pecho.translation(), dx = pc.x - p.x, dz = pc.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (a.fuerza >= 1) { suelta(); m.cuerpos.pecho.applyImpulse({ x: dx / d * 95, y: 42, z: dz / d * 95 }, true); q.fueJugador = true; sim.agarre?.al.suelto(g); }
      else if (a.t > AGUANTE[a.tipo]) { suelta(); sim.agarre?.al.reducido(g); }
    },
  };
}
