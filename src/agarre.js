// Forcejeo: alguien (un agente o un vecino enfadado) te sujeta, o abre la puerta y te saca del vehiculo.
// A pie te sueltas pulsando Saltar muchas veces; en el coche, arrancando antes de que abran. Solo logica: sin pantalla.
const REGLAS = { // segundos que tiene para reducirte, lo que suma cada pulsacion y cuanto tarda en sacarte del coche
  policia: { tope: 3, pulso: .15, puerta: 1.5 }, vecino: { tope: 2.6, pulso: .2, puerta: 1.8 },
};
const CERCA = 1.25, PAUSA = 3.5;

export function creaAgarre(sim) {
  const p = sim.p; let a = null, pausa = 0, antes = false;
  const al = { aviso() {}, reducido() {}, suelto() {}, sacado() {} }; // los rellena el juego
  const puerta = () => [p.x + Math.cos(p.h) * 1.55, p.z - Math.sin(p.h) * 1.55]; // la del conductor
  const puede = () => !a && pausa <= 0 && !p.down && !(p.derribado > 0) && !p.swim && !p.subida && (p.mode === 'foot' || p.mode === 'car' && p.veh?.type !== 'bus' && Math.abs(p.v) < 2);
  function suelta(seg = PAUSA) { if (!a) return; if (a.enCoche) sim.abre?.(0); a.quien.sujeta = false; a = null; p.sujeto = false; pausa = seg; }

  return {
    al, puerta, puede, suelta,
    get activo() { return a; },
    // a donde tiene que ir quien quiera echarte mano
    meta: () => p.mode === 'car' ? puerta() : [p.x, p.z],
    intenta(quien, tipo) {
      if (!puede() || quien.down || quien.muneco) return false;
      const [x, z] = this.meta(); if (Math.hypot(quien.x - x, quien.z - z) > CERCA) return false;
      a = { quien, tipo, enCoche: p.mode === 'car', t: 0, fuerza: 0 }; quien.sujeta = true; antes = true; if (!a.enCoche) p.sujeto = true;
      al.aviso(a); return true;
    },
    paso(dt, mando) {
      pausa = Math.max(0, pausa - dt); if (!a) return;
      const R = REGLAS[a.tipo], q = a.quien, pulsa = !!mando?.jump;
      if (q.down || q.muneco || p.down || (a.enCoche ? p.mode !== 'car' : p.mode !== 'foot')) return suelta(1);
      a.t += dt;
      if (a.enCoche) {
        if (Math.abs(p.v) > 3) return suelta(1.5); // ha arrancado a tiempo
        sim.abre?.(Math.min(1, a.t / R.puerta * 1.4)); // le abre la puerta
        const [x, z] = puerta(); q.x = x; q.z = z; q.h = Math.atan2(p.x - x, p.z - z); q.v = q.av = 0;
        if (a.t < R.puerta) return;
        const veh = p.veh, lx = Math.cos(p.h), lz = -Math.sin(p.h); sim.exit(true); p.derribado = 1.6; p.golpe = { x: lx * 2.9, z: lz * 2.9, salto: 1 }; // sale a tirones y rueda por el suelo
        const g = a; suelta(.2);
        q.x = p.x + Math.cos(p.h) * .9; q.z = p.z - Math.sin(p.h) * .9; al.sacado(g, veh); return;
      }
      if (pulsa && !antes) a.fuerza += R.pulso * (this.maña || 1); antes = pulsa;
      a.fuerza = Math.max(0, a.fuerza - dt * .18);
      // va pegado a ti, de cara
      const d = Math.hypot(q.x - p.x, q.z - p.z) || 1; q.x = p.x + (q.x - p.x) / d * .62; q.z = p.z + (q.z - p.z) / d * .62; q.h = Math.atan2(p.x - q.x, p.z - q.z); q.v = q.av = 0; if (q.quieto !== undefined) q.quieto = .3;
      // te zarandea: tirones hacia el y a los lados, y giras con ellos
      { const ux = Math.sin(q.h), uz = Math.cos(q.h), e = Math.sin(a.t * 8.3) * .75 * dt, k = Math.sin(a.t * 5.1 + 1) * .6 * dt; p.x += ux * e + uz * k; p.z += uz * e - ux * k; q.x += ux * e + uz * k; q.z += uz * e - ux * k; const giro = Math.atan2(q.x - p.x, q.z - p.z) - p.h; p.h += Math.atan2(Math.sin(giro), Math.cos(giro)) * Math.min(1, dt * 5); }
      const g = a;
      if (a.fuerza >= 1) { suelta(); q.down = true; q.gone = 0; q.fueJugador = true; q.golpe = { x: (q.x - p.x) * 6, z: (q.z - p.z) * 6, parte: 'pecho', fuerte: false }; al.suelto(g); }
      else if (a.t > R.tope) { suelta(); al.reducido(g); }
    },
  };
}
