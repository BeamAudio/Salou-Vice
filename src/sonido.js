// Sonido de la calle generado en el momento: murmullo de ciudad, coches que pasan, mar, pajaros o grillos, voces y pasos
export function ambiente(ac, M) {
  const SR = ac.sampleRate, n = SR * 5, buf = ac.createBuffer(1, n, SR), d = buf.getChannelData(0);
  for (let i = 0, a = 0, b = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .97 * a + .03 * w; b = .8 * b + .2 * w; d[i] = a * 3.2 + b * .5; }
  for (let i = 0, m = SR / 4; i < m; i++) d[i] = d[i] * i / m + d[n - m + i] * (1 - i / m); // sin chasquido al repetir
  const out = ac.createGain(); out.gain.value = .85; out.connect(ac.destination);
  const capa = (tipo, f, q, off) => {
    const s = ac.createBufferSource(), F = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    s.buffer = buf; s.loop = true; s.loopEnd = 4.75; F.type = tipo; F.frequency.value = f; F.Q.value = q; g.gain.value = 0; s.connect(F).connect(g); if (p) g.connect(p).connect(out); else g.connect(out); s.start(0, off); return { F, g, p };
  };
  const ciudad = capa('lowpass', 240, .3, 0), mar = capa('lowpass', 620, .2, 1), voces = capa('bandpass', 520, 1.6, 2), viento = capa('bandpass', 300, .4, 3), coches = [0, 1, 2].map(i => capa('bandpass', 420, .55, i * 1.3));
  const va = (x, v, t = .15) => x.setTargetAtTime(v, ac.currentTime, t);
  let tMar = 0, dMar = 1e3, pio = 1, silaba = 0, fase = 0, T = 0;
  const nota = (f0, f1, dur, vol, pan, t0 = 0) => { const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(), t = ac.currentTime + t0; if (p.pan) p.pan.value = pan; o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g).connect(p).connect(out); o.start(t); o.stop(t + dur + .02); };
  const paso = (vol, blando) => {
    const s = ac.createBufferSource(), F = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime, k = .9 + Math.random() * .25; s.buffer = buf; F.type = 'bandpass'; F.frequency.value = (blando ? 380 : 950) * k; F.Q.value = blando ? .5 : .8;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + (blando ? .16 : .09)); s.connect(F).connect(g).connect(out); s.start(t, Math.random() * 4, .2);
    if (!blando) { const o = ac.createOscillator(), h = ac.createGain(); o.frequency.setValueAtTime(130 * k, t); o.frequency.exponentialRampToValueAtTime(60, t + .06); h.gain.setValueAtTime(vol * .7, t); h.gain.exponentialRampToValueAtTime(.001, t + .07); o.connect(h).connect(out); o.start(t); o.stop(t + .08); }
  };
  return {
    update(dt, { p, sim, yaw, noche, dentro }) {
      T += dt; const lado = (x, z) => { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1; return Math.max(-.85, Math.min(.85, (-dx * Math.cos(yaw) + dz * Math.sin(yaw)) / l)); };
      if ((tMar -= dt) < 0) { tMar = 1; dMar = 1e3; for (const r of [15, 40, 90, 160]) { for (let a = 0; a < 8 && dMar > 900; a++) if (M.H(p.x + Math.cos(a * .785) * r, p.z + Math.sin(a * .785) * r) < -.2) dMar = r; } this.urb = M.urban(p.x, p.z); }
      const alto = Math.max(0, 1 - Math.max(0, p.y - 40) / 160) * (dentro ? .25 : 1), ola = .55 + .45 * Math.sin(T * .75 + Math.sin(T * .23) * 2);
      va(ciudad.g.gain, (this.urb ? .2 : .07) * (1 - noche * .5) * alto); va(mar.g.gain, dMar < 900 ? .34 * ola / (1 + dMar / 45) * alto : 0, .5); va(viento.g.gain, .035 + .025 * Math.sin(T * .31) + (alto < 1 ? .15 : 0), .6);
      const L = []; for (const c of sim.traffic) { const q = Math.hypot(c.x - p.x, c.z - p.z); if (q < 70 && c.v > 1) L.push([q, c]); } L.sort((a, b) => a[0] - b[0]);
      coches.forEach((k, i) => { const e = L[i]; if (!e) { va(k.g.gain, 0, .3); return; } va(k.g.gain, Math.min(.42, .02 + e[1].v * .06) / (1 + (e[0] / 9) ** 2) * alto); va(k.F.frequency, 260 + e[1].v * 38); if (k.p) va(k.p.pan, lado(e[1].x, e[1].z)); });
      let g = 0, vx = 0; for (const c of sim.peds) { const q = Math.hypot(c.x - p.x, c.z - p.z); if (q < 24 && !c.down) { g += 1 / (1 + (q / 7) ** 2); vx = vx || lado(c.x, c.z); } }
      if ((silaba -= dt) < 0) { silaba = .09 + Math.random() * .2; va(voces.g.gain, Math.random() < .3 ? 0 : Math.min(.075, g * .035) * (.4 + Math.random()) * alto, .05); va(voces.F.frequency, 340 + Math.random() * 420, .05); if (voces.p) va(voces.p.pan, vx * .7); }
      if ((pio -= dt) < 0 && alto > .5) { // gorriones de dia, grillos de noche
        const s = Math.random() * 1.6 - .8; if (noche > .5) { for (let i = 0; i < 3; i++) nota(4300, 4250, .035, .012, s, i * .055); pio = .5 + Math.random() * .7; }
        else { const f = 2900 + Math.random() * 1700, k = 1 + Math.random() * 4 | 0; for (let i = 0; i < k; i++) nota(f * (1 + Math.random() * .2), f * (.72 + Math.random() * .2), .07, .02, s, i * .12); pio = .8 + Math.random() * 3.5; }
      }
      if (p.mode === 'foot' && p.v > .5 && !p.swim && !dentro) { const f = Math.floor(p.phase / Math.PI); if (f !== fase) { fase = f; const c = M.C(p.x, p.z), r = M.nearRoad(p.x, p.z, 6); paso(Math.min(.32, .1 + p.v * .03), !r && (c < 6 || c === 10 || c === 12 || c === 15)); } }
    }
  };
}
