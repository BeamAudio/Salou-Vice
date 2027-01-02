// La voz de la gente. Las frases las dice la mejor voz en español que tenga el aparato (las neuronales primero; las roboticas, nunca),
// pero cada persona tiene la suya: cual, tono, ritmo, cuanto canta al hablar y cuantas pausas hace. La entonacion va frase a frase:
// las preguntas suben, las exclamaciones se disparan, las dudas se arrastran y el final de una afirmacion baja. Los quejidos,
// sustos y risas no son palabras: se sintetizan con una garganta (pulsos, ruido y formantes) del tamaño de cada cual.
import { persona } from './caracter.js';
import { sintetiza } from './habla_sintesis.js';
const fijo = (n, k) => { const s = Math.sin((n || 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
const lim = (v, a, b) => Math.max(a, Math.min(b, v));

// en que idioma esta una frase, para no leer un «Which way is the beach?» con acento de Cuenca
export function idioma(t) {
  if (/[\u0400-\u04ff]/.test(t)) return 'ru'; if (/[\u0600-\u06ff]/.test(t)) return 'ar'; if (/[¿¡ñ]/.test(t)) return 'es';
  const w = ` ${t.toLowerCase().replace(/[^a-zà-ÿ'’· ]+/g, ' ')} `, N = { es: /\b(que|el|la|los|una?|por|con|está|hoy|aquí|muy|para|del|hola|buenas|agente|ahora|eso|ese|voy|no)\b/g, ca: /\b(quina?|avui|platja|amb|els?|tens|bon dia|ens|al|dem[àa]|treballo|mare meva|gr[àa]cies|plou|sorra|compte|i|tal|on has)\b/g, en: /\b(the|is|are|you|this|what|where|way|my|it|he|she|we|not|for|got|like|run|hello|only|so|much|first|one|more)\b/g, fr: /\b(le|la|est|où|vous|on va|une|glace|plage|quel|ce soir|sort|encore|au secours|manger)\b/g, de: /\b(der|die|das|ist|wo|wasser|warm|strand)\b/g, it: /\b(andiamo|al porto|il|che)\b/g, ro: /\b(hai|să|mergem|mare)\b/g, nl: /\b(lekker|weer|vandaag)\b/g };
  let m = 'es', n = 0; for (const k in N) { const c = (w.match(N[k]) || []).length * (k === 'es' ? 1.05 : 1); if (c > n) { n = c; m = k; } } return m;
}
// la voz de una persona: siempre la misma
export function garganta(look, mujer) {
  const P = persona(look), t = P.t, r = k => fijo(look, k);
  return { mujer, tono: (mujer ? 1.06 : .93) + (r(71) - .5) * (mujer ? .2 : .2) - (P.mayor ? .05 : 0), ritmo: lim(1.02 + (.5 - t.paciencia) * .22 + (P.A.ritmo - 1) * .25 + (r(72) - .5) * .1 - (P.mayor ? .1 : 0), .82, 1.24), canta: .5 + t.sociable * .9 + r(73) * .3, pausa: 60 + t.paciencia * 220 + (P.mayor ? 120 : 0), fuerza: .62 + t.valor * .25 + t.sociable * .13, elige: r(74), f0: (mujer ? 205 : 118) * (1 + (r(75) - .5) * .3) * (P.mayor ? .94 : 1), tracto: (mujer ? 1.16 : 1) * (1 + (r(76) - .5) * .12), aire: .08 + r(77) * .18 + (P.mayor ? .12 : 0) };
}
// parte el texto en trozos con su melodia: [{ texto, tono, ritmo, vol, pausa }]
export function entona(texto, G, animo = {}) {
  const limpio = texto.replace(/[«»"★♪·|]/g, ' ').replace(/\s+/g, ' ').trim(); if (!limpio) return [];
  const L = limpio.match(/[^.!?…]+[.!?…]*["')]*/g).map(s => s.trim()).filter(s => /[\p{L}\d]/u.test(s)), miedo = animo.miedo || 0, enfado = animo.enfado || 0;
  return L.map((s, i) => {
    const pregunta = /\?/.test(s), grita = /!/.test(s), duda = /…|\.\.\./.test(s), fin = i === L.length - 1; let tono = G.tono, ritmo = G.ritmo, vol = G.fuerza, pausa = G.pausa;
    if (pregunta) { tono += .09 * G.canta; ritmo *= 1.03; } if (grita) { tono += .07 * G.canta; ritmo *= 1.07; vol += .2; } if (duda) { tono -= .04 * G.canta; ritmo *= .88; pausa += 180; vol -= .08; } if (!pregunta && !grita && fin && L.length > 1) { tono -= .05 * G.canta; ritmo *= .97; }
    tono += (i % 2 ? -.02 : .02) * G.canta; if (s.length < 14 && !grita) ritmo *= .95; // lo corto se dice con mas calma
    tono += miedo * .14 - enfado * .05; ritmo *= 1 + miedo * .16 + enfado * .06; vol += miedo * .1 + enfado * .2; return { texto: s, tono: lim(tono, .72, 1.42), ritmo: lim(ritmo, .74, 1.42), vol: lim(vol, .2, 1), pausa };
  });
}
// cuanto de natural suena una voz del sistema; negativo = robotica, no se usa
export function calidadVoz(v) {
  const n = `${v.name} ${v.voiceURI || ''}`.toLowerCase(); if (/espeak|festival|pico|eloquence|\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|bells|zarvox|trinoids|whisper|albert|bad news|boing|bubbles|cellos|jester|organ|superstar|wobble|fred|junior|ralph|kathy)\b/.test(n)) return -1;
  return 1 + (/natural|neural|wavenet|studio/.test(n) ? 6 : 0) + (/premium|enhanced|mejorad|optimizad|siri/.test(n) ? 4 : 0) + (/google|online|network/.test(n) ? 3 : 0) - (/compact/.test(n) ? .6 : 0) + (/es[-_]es/i.test(v.lang) ? .8 : 0);
}
const MUJER = /m[oó]nica|helena|laura|elvira|paulina|marisol|lucia|lucía|conchita|abril|dalia|paloma|sabina|angelica|angélica|montse|alba|ximena|female|mujer|esperanza|soledad|francisca|isabela|samantha|karen|moira|tessa|zira|amelie|amélie|audrey|anna|petra|alice|joana|eea|eec/i, HOMBRE = /jorge|pablo|[aá]lvaro|juan|diego|enrique|carlos|andr[eé]s|ra[uú]l|male|hombre|arnau|dario|darío|daniel|david|mark|thomas|stefan|luca|eef|eed/i;
const sexo = v => MUJER.test(v.name) ? 1 : HOMBRE.test(v.name) ? 0 : -1;

export function creaHabla({ ac = () => null, p, mujer = () => false, activa = true }) {
  const S = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null, G = new Map(); let voces = [], turno = null, encendida = activa, ultimoGrito = 0;
  const carga = () => { voces = (S?.getVoices() || []).map(v => ({ v, q: calidadVoz(v), s: sexo(v), l: v.lang.slice(0, 2).toLowerCase() })).filter(o => o.q > 0); }; if (S) { carga(); S.addEventListener?.('voiceschanged', carga); }
  const de = c => { const k = c.look || 1; let g = G.get(k); if (!g) { if (G.size > 400) G.clear(); G.set(k, g = garganta(k, !!mujer(c))); } return g; };
  function voz(g, l) { let L = voces.filter(o => o.l === l); if (!L.length && l === 'ca') L = voces.filter(o => o.l === 'es'); if (!L.length) return null; const top = Math.max(...L.map(o => o.q)); let B = L.filter(o => o.q >= top - 3.2); const suyas = B.filter(o => o.s === (g.mujer ? 1 : 0)); if (suyas.length) B = suyas; const o = B[g.elige * B.length | 0]; return { v: o.v, ajusta: o.s >= 0 && o.s !== (g.mujer ? 1 : 0) ? (g.mujer ? .16 : -.15) : 0 }; }
  const lejos = c => Math.hypot(c.x - p.x, c.z - p.z), volumen = d => lim(1.15 / (1 + (d / 6.5) ** 2), 0, 1);
  function calla() { if (turno) { clearTimeout(turno.espera); if (turno.nodo) { turno.nodo.onended = null; try { turno.nodo.stop(); } catch { /* ya habia acabado */ } } turno.c.habla = 0; turno = null; } S?.cancel(); }
  // prioridad: 0 murmullo de la calle, 1 conversacion contigo, 2 policia y urgencias
  function di(c, texto, prioridad = 0) {
    if (!encendida || !c || typeof document !== 'undefined' && document.hidden) return false; const d = lejos(c); if (d > (prioridad ? 30 : 13)) return false;
    if (/♪/.test(texto)) return tararea(c); if (turno && turno.prioridad >= prioridad && (prioridad < 2 || turno.prioridad === 2)) return false;
    const g = de(c), l = idioma(texto), o = S && voz(g, l); if (!o && (l !== 'es' || ac()?.state !== 'running')) return false; calla();
    const m = c.mente || {}, T = entona(texto, g, { miedo: c.susto > 0 ? 1 : m.miedo || 0, enfado: m.enfado || 0 }); if (!T.length) return false; const mio = turno = { c, prioridad, espera: 0 };
    const sigue = i => { if (turno !== mio) return; if (i >= T.length || c.down || c.muerto) { c.habla = 0; turno = null; return; } const t = T[i]; if (!o) return propia(c, g, t, () => { mio.espera = setTimeout(() => sigue(i + 1), i < T.length - 1 ? t.pausa : 0); }, mio); const u = new SpeechSynthesisUtterance(t.texto); u.voice = o.v; u.lang = o.v.lang; u.pitch = lim(t.tono + o.ajusta, .6, 1.6); u.rate = t.ritmo; u.volume = lim(t.vol * volumen(lejos(c)), .02, 1);
      u.onboundary = () => { c.gesto = Math.max(c.gesto || 0, .35 + .3 * Math.random()); }; u.onend = () => { mio.espera = setTimeout(() => sigue(i + 1), i < T.length - 1 ? t.pausa : 0); }; u.onerror = () => { if (turno === mio) { turno = null; c.habla = 0; } }; c.habla = 1; S.speak(u); }; sigue(0); return true;
  }
  // sin voz en el aparato: habla la garganta del juego, y ademas se oye de donde viene
  function propia(c, g, t, fin, mio) {
    const A = ac(), x = sintetiza(t.texto, { f0: g.f0, tracto: g.tracto, aire: g.aire, canta: g.canta }, { ritmo: t.ritmo, tono: 1 + (t.tono - g.tono) * .8, pregunta: /\?/.test(t.texto), grita: /!/.test(t.texto), duda: /…/.test(t.texto), miedo: c.susto > 0 ? .7 : 0 }); if (!x.length) return fin();
    const B = A.createBuffer(1, x.length, 22050), N = A.createBufferSource(), gn = A.createGain(), pan = A.createStereoPanner?.(); B.copyToChannel(x, 0); N.buffer = B; gn.gain.value = t.vol * volumen(lejos(c)) * .9; if (pan) { pan.pan.value = -Math.sin(Math.atan2(c.x - p.x, c.z - p.z) - (p.miraCam ?? p.h)) * .7; N.connect(gn).connect(pan).connect(A.destination); } else N.connect(gn).connect(A.destination);
    c.habla = 1; c.gesto = Math.max(c.gesto || 0, .5); mio.nodo = N; N.onended = fin; N.start();
  }
  // ---- garganta: pulsos con temblor, aire y tres formantes que se mueven de una vocal a otra
  const VOCAL = { a: [760, 1250, 2550], e: [480, 1850, 2550], i: [310, 2150, 2950], o: [500, 900, 2450], u: [350, 750, 2350], m: [260, 1050, 2200] };
  function suena(c, { de: v0 = 'a', a: v1 = v0, dura = .35, sube = 1, baja = .8, vol = .3, aire = 1, en = 0, f = 1, ronco = 0 }) {
    const A = ac(); if (!A || A.state !== 'running' || !encendida) return; const d = lejos(c), V = volumen(d) * vol; if (V < .01) return; const g = de(c), t = A.currentTime + en, out = A.createGain(), pan = A.createStereoPanner?.(), F0 = g.f0 * f;
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(V, t + Math.min(.05, dura * .2)); out.gain.setValueAtTime(V * .9, t + dura * .55); out.gain.exponentialRampToValueAtTime(.0008, t + dura); if (pan) { const k = Math.atan2(c.x - p.x, c.z - p.z) - (p.miraCam ?? p.h); pan.pan.value = -Math.sin(k) * .7; out.connect(pan).connect(A.destination); } else out.connect(A.destination);
    const o = A.createOscillator(), n = 22, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = 1 / k ** 1.55; o.setPeriodicWave(A.createPeriodicWave(re, im)); o.frequency.setValueAtTime(F0, t); const pasos = Math.max(4, dura * 40 | 0); for (let k = 1; k <= pasos; k++) { const u = k / pasos, m = u < .3 ? 1 + (sube - 1) * u / .3 : sube + (baja - sube) * (u - .3) / .7; o.frequency.linearRampToValueAtTime(F0 * m * (1 + (Math.random() - .5) * (.025 + ronco * .09)), t + u * dura); }
    const N = A.createBufferSource(), B = A.createBuffer(1, A.sampleRate * Math.min(2, dura + .05) | 0, A.sampleRate), q = B.getChannelData(0); for (let k = 0; k < q.length; k++) q[k] = Math.random() * 2 - 1; N.buffer = B; const na = A.createGain(); na.gain.value = (g.aire * aire + ronco * .25) * .5; N.connect(na); const suma = A.createGain(); o.connect(suma); na.connect(suma);
    VOCAL[v0].forEach((f0, k) => { const b = A.createBiquadFilter(), gk = A.createGain(); b.type = 'bandpass'; b.Q.value = [7, 10, 11][k]; gk.gain.value = [1, .55, .22][k] * 2.4; b.frequency.setValueAtTime(f0 * g.tracto, t); b.frequency.linearRampToValueAtTime(VOCAL[v1][k] * g.tracto, t + dura * .7); suma.connect(b).connect(gk).connect(out); });
    o.start(t); N.start(t); o.stop(t + dura + .02); N.stop(t + dura + .02);
  }
  const SON = { ay: c => suena(c, { de: 'a', a: 'i', dura: .42, sube: 1.45, baja: .85, vol: .5 }), uf: c => suena(c, { de: 'u', a: 'u', dura: .26, sube: .95, baja: .7, vol: .34, aire: 5 }), grito: c => suena(c, { de: 'a', a: 'a', dura: .75, sube: 1.9, baja: 1.35, f: 1.5, vol: .55, ronco: .5 }), eh: c => suena(c, { de: 'e', a: 'e', dura: .2, sube: 1.2, baja: 1, vol: .4 }), esfuerzo: c => suena(c, { de: 'e', a: 'm', dura: .18, sube: 1.1, baja: .8, vol: .28, aire: 3, ronco: .3 }), risa: c => { const n = 3 + (de(c).elige * 3 | 0); for (let i = 0; i < n; i++) suena(c, { de: 'a', a: 'a', dura: .11, sube: 1.1, baja: .9, f: 1.35 - i * .06, vol: .26, aire: 4, en: i * .17 }); } };
  // tararea algo suyo, inventado sobre la marcha en su escala
  function tararea(c) { const E = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2]; let k = de(c).elige * 4 | 0, t = 0; for (let i = 0; i < 7; i++) { const dura = [.22, .22, .34, .46][Math.random() * 4 | 0]; suena(c, { de: 'm', a: 'm', dura: dura * 1.05, f: E[k] * .95, sube: 1, baja: .99, vol: .15, en: t }); t += dura; k = lim(k + (Math.random() * 3 | 0) - 1, 0, 5); } return true; }
  return { di, calla, sonido(c, clase) { const t = performance.now(); if (!encendida || t - ultimoGrito < 120) return; ultimoGrito = t; SON[clase]?.(c); }, get activa() { return encendida; }, set activa(v) { encendida = v; if (!v) calla(); }, get hay() { return voces.some(o => o.l === 'es'); } };
}
