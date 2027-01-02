// Lo que se comparte de cada jugador: lo que acaba de romper y el daño de su vehiculo (el resto del mundo, en mundo_red.js)

export function creaCompartido({ p, destroz, dano }) {
  const ajenos = new Map(); // jugador -> { daño de su vehiculo }
  const n1 = v => Math.round(v * 10) / 10;
  return {
    ajenos,
    // campos que se añaden al estado que se envia (pocos bytes)
    estado() {
      const o = {}; if (destroz.recientes.length) o.dz = destroz.recientes;
      if (p.veh?.golpes?.length) o.gp = p.veh.golpes.slice(-4).map(g => [n1(g.x), n1(g.z), n1(g.f)]);
      return o;
    },
    // id -> estado recibido; mesh: vehiculo del otro jugador si esta dibujado
    recibe(id, s, mesh) {
      let a = ajenos.get(id); if (!a) ajenos.set(id, a = { v: null, firma: '' });
      if (Array.isArray(s.dz)) for (const k of s.dz.slice(0, 10)) if (typeof k === 'string' && k.length < 20) destroz.aplica(k);
      const gp = Array.isArray(s.gp) ? s.gp.slice(0, 4).filter(g => Array.isArray(g) && g.every(Number.isFinite)) : null, firma = gp ? String(gp) : '';
      if (mesh && (firma !== a.firma || a.v && a.v.mesh !== mesh)) { if (a.v) dano.repara(a.v); a.firma = firma; a.v = null; if (gp?.length) { a.v = { mesh, type: String(s.vt || 'sedan'), golpes: gp.map(([x, z, f]) => ({ x, z, f })), dano: .5, golpeado: true }; dano.conDano.add(a.v); } }
    },
    olvida(id) { const a = ajenos.get(id); if (!a) return; if (a.v) dano.conDano.delete(a.v); ajenos.delete(id); },
  };
}
