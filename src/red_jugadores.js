// Lo que se comparte entre jugadores: lo que se ha roto, el daño del vehiculo y las patrullas que te persiguen
import { geoVeh } from './flota.js';

export function creaCompartido({ scene, sim, p, destroz, dano }) {
  const ajenos = new Map(); // jugador -> { coches de policia, daño }
  const n1 = v => Math.round(v * 10) / 10;
  return {
    ajenos,
    // campos que se añaden al estado que se envia (pocos bytes)
    estado(patrullas, estrellas) {
      const o = {}; if (destroz.recientes.length) o.dz = destroz.recientes;
      if (p.veh?.golpes?.length) o.gp = p.veh.golpes.slice(-4).map(g => [n1(g.x), n1(g.z), n1(g.f)]);
      if (estrellas) o.pc = patrullas.filter(c => ['aviso', 'persigue', 'corta', 'bloqueo'].includes(c.modo)).slice(0, 3).map(c => [Math.round(c.x), Math.round(c.z), n1(c.h)]);
      return o;
    },
    // id -> estado recibido; mesh: vehiculo del otro jugador si esta dibujado
    recibe(id, s, mesh, dt) {
      let a = ajenos.get(id); if (!a) ajenos.set(id, a = { coches: [], v: null, firma: '' });
      if (Array.isArray(s.dz)) for (const k of s.dz.slice(0, 10)) if (typeof k === 'string' && k.length < 20) destroz.aplica(k);
      const gp = Array.isArray(s.gp) ? s.gp.slice(0, 4).filter(g => Array.isArray(g) && g.every(Number.isFinite)) : null, firma = gp ? String(gp) : '';
      if (mesh && (firma !== a.firma || a.v && a.v.mesh !== mesh)) { if (a.v) dano.repara(a.v); a.firma = firma; a.v = null; if (gp?.length) { a.v = { mesh, type: String(s.vt || 'sedan'), golpes: gp.map(([x, z, f]) => ({ x, z, f })), dano: .5, golpeado: true }; dano.conDano.add(a.v); } }
      const pc = Array.isArray(s.pc) ? s.pc.slice(0, 3).filter(c => Array.isArray(c) && c.every(Number.isFinite)) : [];
      while (a.coches.length > pc.length) scene.remove(a.coches.pop().mesh);
      pc.forEach(([x, z, h], i) => {
        let c = a.coches[i]; if (!c) { c = a.coches[i] = { x, z, h, mesh: sim.mesh(geoVeh('sedan', '#e9edf2', 1), null, 1) }; }
        const k = Math.min(1, dt * 6); if (Math.hypot(x - c.x, z - c.z) > 30) { c.x = x; c.z = z; } c.x += (x - c.x) * k; c.z += (z - c.z) * k; c.h = h;
        c.mesh.position.set(c.x, sim.M.H(c.x, c.z) + .1, c.z); c.mesh.rotation.y = c.h;
      });
    },
    olvida(id) { const a = ajenos.get(id); if (!a) return; for (const c of a.coches) scene.remove(c.mesh); if (a.v) dano.conDano.delete(a.v); ajenos.delete(id); },
  };
}
