// Voz de la gente: la sintesis de voz del propio aparato (no pesa nada). Cada persona suena a su tono y en el idioma de su frase.
const IDIOMAS = [
  [/[\u0600-\u06ff]/, 'ar-SA'], [/[\u0400-\u04ff]/, 'ru-RU'], [/\b(Où|On va|On sort|Quel temps|Encore|Au secours|plage \?)/i, 'fr-FR'], [/\b(Wo ist|Ist das)/i, 'de-DE'], [/Lekker/i, 'nl-NL'], [/Andiamo/i, 'it-IT'], [/Hai să/i, 'ro-RO'],
  [/\b(Which|Lovely|Where|Do you|Only|One more|So much|My back|Breakfast|Run!|He’s|Idiot|Hello)/i, 'en-GB'], [/\b(Quina|Anem|Ens veiem|Bon dia|Plou|Demà|Ves amb|I que|On has)/i, 'ca-ES'],
];
const VOCALES = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870], [660, 1720]];
// murmullo hablado propio: silabas con dos formantes, al ritmo de la frase. Suena en cualquier aparato
export function murmullo(ac, texto, volumen, quien) {
  const base = 95 + quien % 9 * 17, n = Math.max(2, Math.min(14, Math.round(texto.length / 3.2))), t0 = ac.currentTime + .02, sale = ac.createGain(); sale.gain.value = volumen; sale.connect(ac.destination);
  let t = t0;
  for (let i = 0; i < n; i++) {
    const k = (texto.charCodeAt(i * 3 % texto.length) + i * 7 + quien) % VOCALES.length, dur = .075 + (k % 3) * .025, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * (1 + (k - 2) * .05), t); o.frequency.linearRampToValueAtTime(base * (i === n - 1 ? (texto.includes('?') ? 1.35 : .8) : 1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.5, t + .018); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    for (const f of VOCALES[k]) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * (1 + (quien % 5) * .04); b.Q.value = 7; o.connect(b).connect(g); }
    g.connect(sale); o.start(t); o.stop(t + dur + .02); t += dur + (i % 4 === 3 ? .07 : .012);
  }
}
export function creaVoces({ activas = () => true, ac = () => null } = {}) {
  const S = globalThis.speechSynthesis; let ultima = 0, voces = [];
  const carga = () => { voces = S?.getVoices() || []; }; if (S) { carga(); S.addEventListener?.('voiceschanged', carga); }
  return {
    // distancia en metros; quien: numero para que cada cual tenga siempre la misma voz
    di(texto, distancia = 3, quien = 0, prioridad = false) {
      if (!activas() || distancia > 16) return;
      const ahora = performance.now(); if (!prioridad && (S?.speaking && ahora - ultima < 6000 || ahora - ultima < 1800)) return;
      ultima = ahora;
      // sin voces instaladas en el aparato: el murmullo propio
      if (!S || !voces.length) { const c = ac(); if (c && c.state === 'running') murmullo(c, texto, Math.max(.08, .5 * (1 - distancia / 17)), quien); return; }
      if (prioridad || S.speaking) S.cancel();
      const lang = (IDIOMAS.find(([re]) => re.test(texto)) || [0, 'es-ES'])[1], u = new SpeechSynthesisUtterance(texto), suyas = voces.filter(v => v.lang.startsWith(lang.slice(0, 2)));
      u.lang = lang; if (suyas.length) u.voice = suyas[quien % suyas.length];
      u.pitch = .75 + (quien % 11) / 18; u.rate = .98 + (quien % 7) / 30; u.volume = Math.max(.15, 1 - distancia / 15);
      S.speak(u);
    },
  };
}
