// Musica de discoteca original, sintetizada en el momento (ni muestras ni canciones ajenas)
export function creaMusica(ac) {
  const sube = ac.createGain(), filtro = ac.createBiquadFilter(), comp = ac.createDynamicsCompressor();
  sube.gain.value = 0; filtro.type = 'lowpass'; filtro.frequency.value = 18000; sube.connect(filtro).connect(comp).connect(ac.destination);
  const ruido = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate), d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ESTILOS = [ // bpm, fundamental, bajo (semitonos por semicorchea, null = silencio), acordes, melodia
    { bpm: 124, base: 55, bajo: [null, null, 0, null, null, null, 0, 12, null, null, 0, null, null, 3, 5, null], acorde: [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-2, 2, 5]], mel: null },
    { bpm: 128, base: 49, bajo: [null, 0, 0, 0, null, 0, 0, 0, null, 0, 0, 0, null, 12, 10, 7], acorde: [[0, 3, 7], [0, 3, 7], [3, 7, 10], [-2, 2, 5]], mel: [12, null, 19, null, 15, null, 12, 19, null, 22, null, 19, 15, null, 12, null] },
    { bpm: 100, base: 58, bajo: [0, null, null, 0, null, null, 7, null, 0, null, null, 0, null, null, 5, null], acorde: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [2, 5, 9]], mel: [null, null, 16, null, 19, 16, null, null, 14, null, 12, null, null, 14, 16, null] },
    { bpm: 122, base: 52, bajo: [0, null, 12, 0, null, 12, 0, null, 10, null, 0, 12, null, 7, null, 10], acorde: [[0, 3, 7, 10], [-5, -2, 2, 5], [-4, 0, 3, 7], [-2, 2, 5, 9]], mel: null },
  ];
  let estilo = ESTILOS[0], paso = 0, cuando = 0, origen = 0, activo = false, para = 0;
  const hz = (b, s) => b * Math.pow(2, s / 12);
  function tono(t, f, dur, tipo, vol, corte, f2) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * .7);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    if (corte) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(corte, t); l.frequency.exponentialRampToValueAtTime(corte * .3, t + dur); o.connect(l).connect(g); } else o.connect(g);
    g.connect(sube); o.start(t); o.stop(t + dur + .02);
  }
  function golpe(t, frec, dur, vol, tipo = 'highpass') {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = ruido; f.type = tipo; f.frequency.value = frec;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(sube); s.start(t); s.stop(t + dur);
  }
  function toca(t, i) {
    const e = estilo, s = i % 16, compas = (i >> 4) % 4, puente = (i >> 4) % 16 >= 14;
    if (s % 4 === 0 && !puente) tono(t, 150, .32, 'sine', .95, 0, 42);
    if (s % 8 === 4) golpe(t, 1800, .16, .32, 'bandpass');
    if (s % 4 === 2) golpe(t, 7500, .07, .22); else if (s % 2) golpe(t, 9000, .03, .08);
    if (puente && s % 2 === 0) golpe(t, 2500 + s * 300, .06, .12, 'bandpass');
    const b = e.bajo[s]; if (b !== null) tono(t, hz(e.base, b + e.acorde[compas][0]), .16, 'sawtooth', .34, 620);
    if (s === 3 || s === 11 || puente && s === 0) for (const n of e.acorde[compas]) tono(t, hz(e.base * 4, n), puente ? 1.4 : .22, 'sawtooth', .07, 2600);
    const m = e.mel?.[s]; if (m != null && (i >> 6) % 2) tono(t, hz(e.base * 4, m + e.acorde[compas][0]), .2, 'square', .06, 3400);
  }
  return {
    // volumen 0..1; tapada: se oye desde la calle, a traves de la pared
    pon(n, volumen, tapada) {
      const e = ESTILOS[n % ESTILOS.length];
      if (!activo || e !== estilo) { estilo = e; paso = 0; cuando = origen = ac.currentTime + .05; activo = true; }
      clearTimeout(para); para = 0;
      sube.gain.setTargetAtTime(volumen * .5, ac.currentTime, .15); filtro.frequency.setTargetAtTime(tapada ? 190 : 18000, ac.currentTime, .1);
    },
    calla() { if (!activo || para) return; sube.gain.setTargetAtTime(0, ac.currentTime, .15); para = setTimeout(() => { activo = false; para = 0; }, 600); },
    tick() { if (!activo || ac.state !== 'running') return; const dur = 60 / estilo.bpm / 4; if (cuando < ac.currentTime - .5) { const salta = Math.ceil((ac.currentTime - cuando) / dur); cuando += salta * dur; paso += salta; } while (cuando < ac.currentTime + .25) { toca(cuando, paso++); cuando += dur; } },
    // pulsos (negras) desde el principio, para las luces y los que bailan
    golpe(t) { return activo ? Math.max(0, (ac.currentTime - origen) * estilo.bpm / 60) : t * 2; },
  };
}
