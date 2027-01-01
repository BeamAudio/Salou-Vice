// Paseo a pie: teclado y raton, o arrastre con el dedo. Sin tocar nada, recorre la calle sola.
export function creaCamara(lienzo, rumbo) {
  const c = { ojo: [0, 1.7, 0], direccion: [0, 0, 1], giro: rumbo, alza: .03, quieto: 99 };
  const eje = [Math.sin(rumbo), Math.cos(rumbo)], teclas = new Set(), dedos = new Map();
  let andar = 0;
  addEventListener('keydown', e => { teclas.add(e.code); c.quieto = 0; });
  addEventListener('keyup', e => teclas.delete(e.code));
  addEventListener('blur', () => teclas.clear());
  lienzo.addEventListener('pointerdown', e => { lienzo.setPointerCapture(e.pointerId); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, andar: e.pointerType !== 'mouse' && e.clientX < innerWidth * .4 }); c.quieto = 0; });
  lienzo.addEventListener('pointermove', e => {
    const d = dedos.get(e.pointerId); if (!d) return;
    if (d.andar) andar = Math.max(-1, Math.min(1, (d.y0 - e.clientY) / 60));
    else { c.giro -= (e.clientX - d.x) * .0042; c.alza = Math.max(-1.2, Math.min(1.2, c.alza - (e.clientY - d.y) * .0032)); }
    d.x = e.clientX; d.y = e.clientY; c.quieto = 0;
  });
  const suelta = e => { if (dedos.get(e.pointerId)?.andar) andar = 0; dedos.delete(e.pointerId); };
  lienzo.addEventListener('pointerup', suelta); lienzo.addEventListener('pointercancel', suelta);
  c.paso = dt => {
    const t = k => teclas.has(k), av = (t('KeyW') || t('ArrowUp') ? 1 : 0) - (t('KeyS') || t('ArrowDown') ? 1 : 0) + andar, la = (t('KeyD') || t('ArrowRight') ? 1 : 0) - (t('KeyA') || t('ArrowLeft') ? 1 : 0);
    const v = (t('ShiftLeft') ? 9 : 3.2) * dt, s = Math.sin(c.giro), k = Math.cos(c.giro);
    c.ojo[0] += (s * av - k * la) * v; c.ojo[2] += (k * av + s * la) * v;
    c.ojo[1] = Math.max(.5, Math.min(60, c.ojo[1] + ((t('Space') ? 1 : 0) - (t('KeyC') ? 1 : 0)) * v));
    if (!dedos.size && !teclas.size) c.quieto += dt;
    if (c.quieto > 6) { // paseo automatico de ida y vuelta
      c.fase = (c.fase || 0) + dt;
      const u = Math.sin(c.fase * .045) * 45;
      c.ojo = [eje[0] * u + eje[1] * 1.6, 1.7, eje[1] * u - eje[0] * 1.6];
      const ida = Math.cos(c.fase * .045) >= 0 ? rumbo : rumbo + Math.PI;
      const d = Math.atan2(Math.sin(ida - c.giro), Math.cos(ida - c.giro));
      c.giro += d * Math.min(1, dt * .8); c.alza += (.04 - c.alza) * Math.min(1, dt);
    }
    c.direccion = [Math.sin(c.giro) * Math.cos(c.alza), Math.sin(c.alza), Math.cos(c.giro) * Math.cos(c.alza)];
  };
  return c;
}
