// Lo que se sabe de ti. Lo que haces y alguien ve acaba en el Diario de Salou con una descripcion de como ibas; la gente lo lee (no
// toda, ni a la vez) y, si te cruzas con ellos y te pareces a lo descrito, te reconocen. Cada uno reacciona segun es. Cambiarse de
// ropa, de peinado o de coche despista; el tiempo lo va olvidando.
import { persona } from './caracter.js';
const fijo = (n, k) => { const s = Math.sin((n || 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const TINTES = [['blanco', 255, 255, 255], ['negro', 30, 30, 34], ['gris', 130, 132, 138], ['rojo', 200, 50, 50], ['azul', 60, 100, 200], ['verde', 70, 150, 90], ['amarillo', 235, 200, 70], ['marrón', 120, 85, 60], ['rosa', 240, 150, 180], ['morado', 130, 80, 170], ['naranja', 235, 130, 60], ['beige', 225, 210, 180]];
export const nombreColor = h => { const n = parseInt(String(h || '#ffffff').slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return TINTES.reduce((m, t) => { const d = (t[1] - r) ** 2 + (t[2] - g) ** 2 + (t[3] - b) ** 2; return d < m[0] ? [d, t[0]] : m; }, [1e9, ''])[1]; };
// como vas ahora: lo que un testigo podria describir
export const aspecto = p => { const e = p.estilo || {}, P = persona(p.look); return { cara: e.look ?? p.look, ropa: nombreColor(e.ropa || P.ropa), gorra: !!(e.gorra), pelo: e.pelo || 'natural', barba: e.barba || 'ninguna', veh: p.mode === 'car' && p.veh ? p.veh.type + '/' + nombreColor(p.veh.color) : null }; };
export const parecido = (a, b) => { if (!a || !b) return 0; let s = 0; if (a.cara === b.cara) s += .34; if (a.ropa === b.ropa) s += .3; if (a.gorra === b.gorra) s += .1; if (a.pelo === b.pelo) s += .14; if (a.barba === b.barba) s += .12; if (b.veh) s = Math.max(s * .55, a.veh === b.veh ? .85 : 0); return s; };
export const describe = a => `${a.gorra ? 'con gorra' : a.pelo !== 'natural' ? 'con un peinado llamativo' : 'sin nada en la cabeza'}${a.barba !== 'ninguna' ? ', con barba' : ''} y ropa de color ${a.ropa}`;

const MALO = {
  golpe: ['Una agresión a puñetazos deja un herido en', 'Los testigos cuentan que empezó sin motivo aparente.'], arma: ['Disparos en plena calle en', 'Los vecinos se refugiaron en los comercios.'], atropello: ['Atropello en', 'El conductor no se detuvo a ayudar.'],
  robo: ['Roban un vehículo en', 'El dueño lo vio marcharse sin poder hacer nada.'], huida: ['Persecución policial por', 'Varias patrullas siguieron al sospechoso durante minutos.'], otro: ['Altercado en', 'La policía pide colaboración ciudadana.'],
};
const BUENO = { ayuda: ['Un viandante socorre a una persona caída en', '«Ojalá hubiera más gente así», dice la afectada.'], rescate: ['Rescatan a un bañista en', 'La rápida reacción evitó una desgracia.'], detencion: ['Un ciudadano ayuda a detener a un ladrón en', 'La Policía Local agradece su colaboración.'] };
export const EDICION = 75, OLVIDO = 2400; // segundos hasta que sale publicado y hasta que se olvida del todo

export function creaFama(E, p, { publica = () => {}, calle = () => 'Salou', ahora = () => Date.now() / 1000 } = {}) {
  const F = E.fama ||= { mala: 0, buena: 0, hechos: [] }; let cola = [];
  const pasa = () => { const t = ahora(); F.hechos = F.hechos.filter(h => t - h.t < OLVIDO); };
  return {
    get datos() { return F; },
    // alguien lo ha visto (o ha quedado constancia). grado 0..1
    hecho(tipo, grado = .5, donde = calle()) { const bueno = !!BUENO[tipo], t = ahora(), v = [...F.hechos, ...cola].find(h => h.tipo === tipo && t - h.t < 120); if (v) { v.grado = lim(v.grado + grado * .35); v.como = aspecto(p); return v; } const h = { tipo, bueno, grado: lim(grado), donde, como: aspecto(p), t }; cola.push(h); return h; },
    paso() {
      const t = ahora(); cola = cola.filter(h => { if (t - h.t < EDICION) return true; const [a, b] = (h.bueno ? BUENO : MALO)[h.tipo] || MALO.otro; h.t = t; F.hechos.unshift(h); F.hechos.length = Math.min(F.hechos.length, 8); F[h.bueno ? 'buena' : 'mala'] = lim(F[h.bueno ? 'buena' : 'mala'] + h.grado * .4); publica(h.bueno ? 'Sociedad' : 'Sucesos', `${a} ${h.donde}`, `${b} ${h.bueno ? 'Quienes estaban allí lo describen' : 'Se busca a una persona'} ${describe(h.como)}.`); return false; }); pasa();
    },
    // ¿esta persona sabe quien eres? Devuelve el hecho por el que te reconoce, o null
    conoce(look, d = 5) {
      if (!F.hechos.length) return null; const P = persona(look), yo = aspecto(p), t = ahora(), lector = .25 + P.t.curioso * .35 + (P.mayor ? .25 : 0) + (P.rol === 'residente' || P.rol === 'trabajador' ? .15 : P.rol === 'turista' ? -.15 : 0); let m = null, mejor = 0;
      F.hechos.forEach((h, i) => { const edad = t - h.t, llega = lim(.3 + edad / 400) * lim(1.15 - edad / OLVIDO), sabe = fijo(look, 61 + (h.t | 0) % 97 + i * 0) < lector * (.5 + h.grado * .6) * llega + (h.grado > .8 ? .1 : 0); if (!sabe) return; const k = parecido(yo, h.como), ojo = k * (1.1 - Math.min(.5, d / 30)) * (.7 + P.t.curioso * .4); if (ojo > .6 && ojo * h.grado > mejor) { mejor = ojo * h.grado; m = h; } });
      return m;
    },
    // cuando por fin te pillan, se publica y la cosa se enfria
    zanja() { F.mala *= .5; for (const h of F.hechos) if (!h.bueno) h.grado *= .6; },
  };
}
// que hace quien te reconoce, segun su caracter
export function reaccionFama(look, h) {
  const { t, rol } = persona(look); if (h.bueno) return t.sociable > .35 ? 'felicita' : 'asiente';
  if (h.grado > .45 && t.civico > .62 && t.valor > .25) return 'denuncia'; if (t.valor < .42) return 'huye'; if (t.civico < .42 && (rol === 'nocturno' || t.sociable > .5)) return 'admira'; if (t.valor > .7 && t.civico > .45) return 'encara'; return t.curioso > .55 ? 'graba' : 'esquiva';
}
