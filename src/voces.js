// Voz de la gente: la sintesis de voz del propio aparato (no pesa nada). Cada persona suena a su tono y en el idioma de su frase.
const IDIOMAS = [
  [/[\u0600-\u06ff]/, 'ar-SA'], [/[\u0400-\u04ff]/, 'ru-RU'], [/\b(Où|On va|On sort|Quel temps|Encore|Au secours|plage \?)/i, 'fr-FR'], [/\b(Wo ist|Ist das)/i, 'de-DE'], [/Lekker/i, 'nl-NL'], [/Andiamo/i, 'it-IT'], [/Hai să/i, 'ro-RO'],
  [/\b(Which|Lovely|Where|Do you|Only|One more|So much|My back|Breakfast|Run!|He’s|Idiot|Hello)/i, 'en-GB'], [/\b(Quina|Anem|Ens veiem|Bon dia|Plou|Demà|Ves amb|I que|On has)/i, 'ca-ES'],
];
export function creaVoces({ activas = () => true } = {}) {
  const S = globalThis.speechSynthesis; let ultima = 0, voces = [];
  const carga = () => { voces = S?.getVoices() || []; }; if (S) { carga(); S.addEventListener?.('voiceschanged', carga); }
  return {
    // distancia en metros; quien: numero para que cada cual tenga siempre la misma voz
    di(texto, distancia = 3, quien = 0, prioridad = false) {
      if (!S || !activas() || distancia > 14) return;
      const ahora = performance.now(); if (!prioridad && (S.speaking || ahora - ultima < 2500)) return;
      if (prioridad) S.cancel();
      ultima = ahora;
      const lang = (IDIOMAS.find(([re]) => re.test(texto)) || [0, 'es-ES'])[1], u = new SpeechSynthesisUtterance(texto), suyas = voces.filter(v => v.lang.startsWith(lang.slice(0, 2)));
      u.lang = lang; if (suyas.length) u.voice = suyas[quien % suyas.length];
      u.pitch = .75 + (quien % 11) / 18; u.rate = .98 + (quien % 7) / 30; u.volume = Math.max(.15, 1 - distancia / 15);
      S.speak(u);
    },
  };
}
