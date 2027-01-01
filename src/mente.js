// La cabeza de cada peaton. Ve y oye lo que pasa cerca (los edificios tapan la vista), reacciona segun su caracter,
// se acuerda de quien le ha asustado y contagia el miedo. No es mas que reglas, pero cada persona aplica las suyas.
import { azar } from './core/semilla.js';

const rnd = () => azar.flujo('mente')();
const fijo = (look, k) => { const s = Math.sin((look || 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
const TURNOS = 8; // cada persona piensa una vez cada 8 pasos: 130 cabezas cuestan lo que 16

// caracter, de 0 a 1, siempre el mismo para la misma persona
export const caracter = look => ({ valor: fijo(look, 1), curioso: fijo(look, 2), civico: fijo(look, 3), sociable: fijo(look, 4) });

// lo que puede pasar: a cuantos metros se ve y se oye, y cuanto asusta
export const SUCESOS = {
  disparo: { ve: 60, oye: 75, miedo: 1 }, explosion: { ve: 90, oye: 120, miedo: 1 }, arma: { ve: 14, oye: 0, miedo: .85 }, atropello: { ve: 38, oye: 22, miedo: .45 },
  golpe: { ve: 16, oye: 7, miedo: .5 }, choque: { ve: 45, oye: 55, miedo: .2 }, acera: { ve: 16, oye: 9, miedo: .6 }, sirena: { ve: 40, oye: 50, miedo: 0 }, derribado: { ve: 22, oye: 0, miedo: .1 },
};
const DICE = {
  huye: ['¡Corre, corre!', '¡Socorro!', '¡Que lleva un arma!', '¡Aquí no, por favor!', '¡Fora, fora!', '¡Agáchate!'],
  manos: ['¡No dispares!', 'Toma lo que quieras, tío.', '¡Por favor, no!', 'Tranquilo… tranquilo…'],
  llama: ['¿Policía? Vengan, rápido.', '112, sí, es una emergencia…', 'Estoy viéndolo ahora mismo.'],
  ayuda: ['¿Estás bien? No te muevas.', 'Aguanta, ya viene la ambulancia.', '¡Que alguien llame al 112!'],
  mira: ['¿Has visto eso?', 'Madre mía…', 'Esto lo subo.', '¿Pero qué ha pasado?', 'Mare meva!'],
  enfado: ['¡Animal, que es una acera!', '¡Mira por dónde vas!', '¡A la policía contigo!', '¿Estás ciego o qué?'],
  recuerda: ['Otra vez ese… vámonos.', 'Es él. Cruza, cruza.', 'Ese es el de antes.'],
};

export function creaMente(sim, { dice = () => {}, lluvia = () => 0 } = {}) {
  const M = sim.M, sucesos = []; let turno = 0, callados = 0;
  // ¿hay linea de vista? Muestras cada 2,5 m: un edificio en medio la corta
  const ve = (ax, az, bx, bz) => { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 2.5); for (let k = 1; k < n; k++) if (M.inBuilding(ax + (bx - ax) * k / n, az + (bz - az) * k / n) >= 0) return false; return true; };
  const habla = (c, tema) => { if (callados > 0 || Math.hypot(c.x - sim.p.x, c.z - sim.p.z) > 22) return; callados = 3.5; dice(c, DICE[tema][rnd() * DICE[tema].length | 0]); };
  const suelta = c => { c.cola = null; c.sit = false; c.beach = false; c.charla = 0; c.quieto = 0; c.fijo = false; };
  const mirando = (c, x, z) => { c.h += Math.max(-1, Math.min(1, Math.atan2(Math.sin(Math.atan2(x - c.x, z - c.z) - c.h), Math.cos(Math.atan2(x - c.x, z - c.z) - c.h)))); };

  // huye: de ocho direcciones, la que mas aleja, sin darse contra una pared y mejor si deja un edificio en medio
  function rumboDeHuida(c, x, z) {
    let mejor = 0, nota = -1e9; const fuera = Math.atan2(c.x - x, c.z - z);
    for (let k = 0; k < 8; k++) {
      const a = fuera + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .55, px = c.x + Math.sin(a) * 9, pz = c.z + Math.cos(a) * 9;
      let n = Math.cos(a - fuera) * 2 + rnd() * .5; for (const d of [2.5, 5, 9]) if (M.inBuilding(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d) >= 0) n -= 4 / d * 2.5;
      if (!ve(x, z, px, pz)) n += 1.2; // a cubierto
      if (n > nota) { nota = n; mejor = a; }
    }
    return mejor;
  }
  function escapa(c, x, z, seg, calla) { suelta(c); c.susto = Math.max(c.susto || 0, seg); c.huye = rumboDeHuida(c, x, z); c.ped = c.ped || false; if (!calla) habla(c, 'huye'); }

  function reacciona(c, s, d) {
    const q = c.mente, T = q.t, S = SUCESOS[s.tipo], cerca = 1 - d / Math.max(S.ve, S.oye, 1);
    q.miedo = Math.min(1, q.miedo + S.miedo * (.45 + .75 * cerca) * (1.25 - T.valor * .7));
    if (s.mio && S.miedo > .3) q.recuerda = Math.min(1, q.recuerda + .35 + S.miedo * .5); // de quien ha sido no se olvida
    // a punta de arma y de cerca, quien no es valiente se queda clavado con las manos en alto
    if (s.tipo === 'arma' && d < 7 && T.valor < .55) { suelta(c); c.quieto = 2.5; q.manos = 2.5; mirando(c, s.x, s.z); habla(c, 'manos'); return; }
    if (q.miedo > .35 + T.valor * .4) { escapa(c, s.x, s.z, 5 + q.miedo * 9); if (T.civico > .6 && s.mio) q.llamara = 4 + rnd() * 5; return; }
    if (s.tipo === 'sirena') { if (!(c.quieto > 0) && T.curioso > .45) { c.quieto = 1.2 + rnd() * 1.6; mirando(c, s.x, s.z); } return; }
    if (s.tipo === 'derribado' && T.civico > .55 && d < 16) { suelta(c); q.ayuda = { x: s.x, z: s.z, t: 14 }; return; }
    if (s.tipo === 'acera' || s.tipo === 'golpe') { c.quieto = 2; mirando(c, s.x, s.z); habla(c, 'enfado'); return; }
    if (T.curioso > .5) { suelta(c); q.curiosea = { x: s.x, z: s.z, t: 6 + T.curioso * 9 }; habla(c, 'mira'); }
    else { c.quieto = 1.5 + rnd() * 2; mirando(c, s.x, s.z); }
  }

  // va hacia un sitio y se queda a "para" metros mirando; devuelve true cuando ha llegado
  function acerca(c, m, para, v, dt) {
    const dx = m.x - c.x, dz = m.z - c.z, d = Math.hypot(dx, dz); mirando(c, m.x, m.z); c.quieto = .3; c.av = 0;
    if (d <= para) return true;
    const k = Math.min(d - para, v * dt) / d, x = c.x + dx * k, z = c.z + dz * k; if (M.inBuilding(x, z) >= 0) return true;
    c.x = x; c.z = z; c.av = v; c.phase += v * dt * 3.4; return false;
  }

  return {
    sucesos,
    // algo ha pasado en (x, z). mio: lo ha hecho el jugador
    pasa(tipo, x, z, mio = false) { if (SUCESOS[tipo] && !sucesos.some(s => s.tipo === tipo && Math.hypot(s.x - x, s.z - z) < 4 && s.edad < 1)) sucesos.push({ tipo, x, z, mio, edad: 0, n: sucesos.length + rnd() }); },
    paso(dt) {
      turno = (turno + 1) % TURNOS; callados -= dt;
      const p = sim.p, L = sim.peds;
      for (let i = sucesos.length - 1; i >= 0; i--) if ((sucesos[i].edad += dt) > 1.4) sucesos.splice(i, 1);
      // lo que el jugador esta haciendo tambien se ve
      if (p.mode === 'foot' && p.armado && !p.down) this.pasa('arma', p.x, p.z, true);
      if (p.mode === 'car' && Math.abs(p.v) > 5) { const r = M.nearRoad(p.x, p.z, 12, e => e.cls < 9); if (!r || r.d > r.e.hw + 1) this.pasa('acera', p.x, p.z, true); }
      L.forEach((c, i) => {
        if (c.down) { if (!c.avisado) { c.avisado = true; this.pasa('derribado', c.x, c.z); } return; }
        const q = c.mente ||= { t: caracter(c.look), miedo: 0, recuerda: 0, vistos: new Set() };
        // movimientos en curso: todos los pasos, para que se vean suaves
        if (!(c.susto > 0)) {
          if (q.ayuda) { if (acerca(c, q.ayuda, 1.1, 2.6, dt) && !q.ayuda.dicho) { q.ayuda.dicho = true; habla(c, 'ayuda'); c.llama = 6; } if ((q.ayuda.t -= dt) < 0) q.ayuda = null; }
          else if (q.curiosea) { acerca(c, q.curiosea, 6 + (c.look % 5), 1.3, dt); if ((q.curiosea.t -= dt) < 0) q.curiosea = null; }
        } else q.ayuda = q.curiosea = null;
        if (q.manos > 0) q.manos -= dt;
        if (i % TURNOS !== turno) return;
        const paso = dt * TURNOS; q.miedo = Math.max(0, q.miedo - paso * .05); q.recuerda = Math.max(0, q.recuerda - paso * .004); // unos cuatro minutos
        if (q.llamara > 0 && (q.llamara -= paso) <= 0 && !c.down) { c.susto = 0; c.llama = 7; habla(c, 'llama'); sim.avisan?.(c); }
        for (const s of sucesos) {
          if (q.vistos.has(s.n)) continue; const S = SUCESOS[s.tipo], d = Math.hypot(s.x - c.x, s.z - c.z); if (d > Math.max(S.ve, S.oye)) continue;
          const delante = Math.cos(Math.atan2(s.x - c.x, s.z - c.z) - c.h) > -.25; // lo de detras se oye, pero no se ve
          if (!(d < S.oye || d < S.ve && delante && ve(c.x, c.z, s.x, s.z))) continue;
          q.vistos.add(s.n); if (q.vistos.size > 24) q.vistos.delete(q.vistos.values().next().value);
          reacciona(c, s, d); if (c.susto > 0) break;
        }
        // reconoce a quien le asusto: se aparta antes de que pase nada
        const dj = Math.hypot(p.x - c.x, p.z - c.z);
        if (!(c.susto > 0) && q.recuerda > .3 && dj < 13 && p.mode === 'foot' && !sim.disfraz && ve(c.x, c.z, p.x, p.z)) { escapa(c, p.x, p.z, 3 + q.recuerda * 4, true); habla(c, 'recuerda'); }
        // el miedo se contagia: si alguien pasa corriendo asustado, los que dudan corren tambien
        if (!(c.susto > 0) && q.t.valor < .75) {
          let n = 0, sx = 0, sz = 0; const G = sim.andando;
          if (G && G.size) {
            const i0 = Math.floor((c.x - 9) / 8), i1 = Math.floor((c.x + 9) / 8), j0 = Math.floor((c.z - 9) / 8), j1 = Math.floor((c.z + 9) / 8);
            for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of G.get(i * 16384 + j) || []) {
              if (o.susto > 2 && Math.abs(o.x - c.x) < 9 && Math.abs(o.z - c.z) < 9) { n++; sx += o.x - Math.sin(o.huye) * 15; sz += o.z - Math.cos(o.huye) * 15; }
            }
          } else {
            for (const o of L) if (o.susto > 2 && Math.abs(o.x - c.x) < 9 && Math.abs(o.z - c.z) < 9) { n++; sx += o.x - Math.sin(o.huye) * 15; sz += o.z - Math.cos(o.huye) * 15; }
          }
          if (n > 1 + q.t.valor * 4) { q.miedo = Math.max(q.miedo, .5); escapa(c, sx / n, sz / n, 3 + rnd() * 3, true); }
        }
        // si llueve, deja de pasear y aprieta el paso
        if (c.ped && c.v && lluvia() > .25 && !q.prisa) { q.prisa = c.v; c.v = Math.min(3, c.v * (1.5 + .5 * (1 - q.t.sociable))); c.charla = 0; } else if (q.prisa && lluvia() < .1) { c.v = q.prisa; q.prisa = 0; }
      });
    },
  };
}
