// Lo que decide cada agente y cada sanitario por su cuenta. No hay guion: cada uno tiene caracter, aliento, miedo y lo que
// ve o le han contado por radio, puntua lo que podria hacer y hace lo que mas le conviene en ese momento.
const fijo = (n, k) => { const s = Math.sin((n || 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export const caracterAgente = look => ({ valor: .35 + fijo(look, 1) * .65, piernas: .55 + fijo(look, 2) * .45, cabeza: fijo(look, 3), companero: .3 + fijo(look, 4) * .7 });
export const creaEstadoAgente = look => ({ t: caracterAgente(look), aliento: 1, miedo: 0, hace: 'vuelve', desde: 0, sitio: null, ultimoVisto: null });

// s: lo que sabe. visto, d (m al sospechoso), armado, aPie, rapidez, caido (compañero en el suelo: {x,z,d,atendido}),
// radio (ultimo sitio conocido y hace cuanto), otros (agentes que ya van detras), coche (distancia al suyo), estrellas
export function decideAgente(E, s, dt) {
  const T = E.t; E.desde += dt;
  E.miedo = lim(E.miedo - dt * .05 + (s.disparos ? .5 * (1.2 - T.valor) : 0) + (s.caido ? dt * .06 * (1.2 - T.valor) : 0));
  const N = {};
  if (s.caido && !s.caido.atendido) N.socorre = .55 + T.companero * .6 - s.caido.d * .012 - (s.armado && s.visto && s.d < 20 ? .65 : 0);
  if (s.estrellas > 0) {
    if (s.visto) {
      N.persigue = .75 + T.valor * .35 - E.miedo * .6 - (s.armado ? .55 - T.valor * .25 : 0) - Math.max(0, .3 - E.aliento) * 1.6;
      // otro ya va pegado a el: mejor cortarle por delante que hacer cola
      if (s.rapidez > 1.6 && s.otros > 0) N.corta = .72 + T.cabeza * .5 - E.miedo * .3 - Math.max(0, .25 - E.aliento) * 1.4;
      if (s.armado) N.cubre = .6 + E.miedo * .7 + (1 - T.valor) * .35 + (s.caido && s.disparos ? .25 : 0) - (s.d < 3 ? .6 : 0);
      if (E.aliento < .28 && s.rapidez > 3) N.recupera = .95 - E.aliento;
    } else if (s.radio && s.radio.hace < 45) {
      N.rastrea = .8 + T.cabeza * .2 - s.radio.hace * .012 - E.miedo * .3; // mira donde lo vio por ultima vez y en las esquinas de al lado
    }
    if (s.huyeEnCoche) N.vuelve = 1.3; // a pie no se alcanza un coche
  }
  if (s.caso && !s.estrellas) N.investiga = s.caso.delito ? 1.25 : 1.05; // ha venido por un delito o aviso: perseguir o atender
  N.vuelve = Math.max(N.vuelve || 0, .32 + (s.estrellas ? 0 : .5));
  // inercia: no cambia de idea por poco
  let mejor = E.hace, nota = -1; for (const k in N) { const v = N[k] + (k === E.hace ? .14 : 0); if (v > nota) { nota = v; mejor = k; } }
  if (mejor !== E.hace) { E.hace = mejor; E.desde = 0; E.sitio = null; }
  return mejor;
}
// el aliento: se gasta corriendo y vuelve andando o parado; cansado se corre menos
export function respiraAgente(E, v, dt) { E.aliento = lim(E.aliento + (v > 3.4 ? -(v - 2.6) * .016 * (1.7 - E.t.piernas) : v > 1.6 ? .012 : .075) * dt); return (4.6 + E.t.piernas * 2.1) * (.55 + .45 * lim(E.aliento * 2.6)); }

// donde cortarle el paso a quien huye a pie: el punto de su trayectoria al que se llega antes que el
export function cortaAPie(a, yo, vAgente) {
  const r = Math.hypot(yo.vx, yo.vz); if (r < .5) return { x: yo.x, z: yo.z };
  for (let t = .4; t < 6; t += .4) { const x = yo.x + yo.vx * t, z = yo.z + yo.vz * t; if (Math.hypot(x - a.x, z - a.z) <= vAgente * t) return { x, z }; }
  return { x: yo.x + yo.vx * 3, z: yo.z + yo.vz * 3 };
}
// detras de que coche ponerse a cubierto: el que deja su masa entre los dos y pilla mas cerca
export function cubierto(a, yo, coches) {
  let m = null, md = 1e9; for (const c of coches) { const dx = c.x - yo.x, dz = c.z - yo.z, d = Math.hypot(dx, dz) || 1, x = c.x + dx / d * 2.1, z = c.z + dz / d * 2.1, k = Math.hypot(x - a.x, z - a.z) + Math.max(0, 7 - d) * 2; if (k < md && k < 30) { md = k; m = { x, z }; } } return m;
}

// ---- sanitarios: a quien atender primero. Cuanto mas grave, mas cerca y mas rato esperando, antes
export function triaje(s, heridos) {
  let m = null, mejor = 0; for (const c of heridos) { if (c.atiende && c.atiende !== s || c.salvado) continue; const d = Math.hypot(c.x - s.x, c.z - s.z); if (d > 60) continue; const k = (c.muerto ? .5 : .9 + Math.min(.6, (c.herida || .5))) + Math.min(.5, (c.espera || 0) * .01) - d * .014; if (k > mejor) { mejor = k; m = c; } } return m;
}

// por donde ir andando hasta (x, z): recto si se puede; si no, pegado a la pared o rodeando el coche, por el lado que ya eligio
export function rodea(M, q, x, z, coches = [], dt = 1 / 60) {
  const recto = Math.atan2(x - q.x, z - q.z), lejos = Math.hypot(x - q.x, z - q.z), toca = (X, Z) => { if (M.inBuilding(X, Z) >= 0) return true; for (const c of coches) { const dx = X - c.x, dz = Z - c.z; if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue; const s = Math.sin(c.h), k = Math.cos(c.h), l = dx * k - dz * s, f = dx * s + dz * k; if (Math.abs(l) < 1.28 && Math.abs(f) < 2.75) return true; } return false; };
  const libre = a => { for (const d of [.55, 1.2, 2.2, 3.4]) { if (d > lejos) break; if (toca(q.x + Math.sin(a) * d, q.z + Math.cos(a) * d)) return false; } return true; };
  q.rodeo = Math.max(0, (q.rodeo || 0) - dt); if (libre(recto) && !(q.rodeo > 0 && !libre(recto))) return recto;
  const lado = q.rodeo > 0 ? q.rodeoL : 0; for (const o of [.35, .7, 1.05, 1.4, 1.75, 2.1, 2.5]) { for (const s of lado ? [lado] : q.rodeoL ? [q.rodeoL, -q.rodeoL] : [1, -1]) if (libre(recto + o * s)) { q.rodeoL = s; q.rodeo = 1.6; return recto + o * s; } }
  q.rodeoL = -(q.rodeoL || 1); return recto;
}
