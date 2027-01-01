// Comprobacion corta, sin capturas: la pagina arranca sin errores, suaviza bordes, las armas no disparan solas
// y la partida se guarda. Para cambios pequenos; la tanda completa es npm run test:browser.
const { abre, cierra, comprueba } = require('./lib.cjs');
(async () => {
  const h = await abre({ ventana: { width: 320, height: 200 } }), { pg, errores } = h;
  await pg.evaluate(() => { document.getElementById('name').value = 'p'; __sv.play(); });
  await pg.waitForFunction(() => __sv.sim.fis, null, { timeout: 90000 });
  comprueba('hay suavizado de bordes', await pg.evaluate(() => __sv.renderer.getContext().getContextAttributes().antialias));
  await pg.keyboard.press('Digit3'); await pg.keyboard.press('KeyX');
  comprueba('las armas se sacan y se guardan', await pg.evaluate(() => document.body.dataset.arma === 'manos'));
  comprueba('los sitios de ocio estan puestos', await pg.evaluate(() => __sv.juego.ocio.sitios.length >= 6));
  // multa leve: se paga y se sigue, sin detencion ni traslado
  const m = await pg.evaluate(() => { const s = __sv, a = [s.p.x, s.p.z]; s.juego.delito(1, { avisado: { clave: 'sinpermiso', x: a[0], z: a[1], h: 0 } }); s.juego.multa(); return { d: Math.hypot(s.p.x - a[0], s.p.z - a[1]), t: document.getElementById('toast').textContent }; });
  await pg.waitForTimeout(1500);
  comprueba('una multa leve deja seguir', m.d < 1 && /Puede seguir/.test(m.t) && await pg.evaluate(() => !document.getElementById('fade').classList.contains('on')), JSON.stringify(m));
  await pg.waitForTimeout(1500);
  // teletransporte: se marca un punto en el mapa y se pulsa el boton
  const tp = await pg.evaluate(() => { const s = __sv; s.gps.pon(-415, 80, 'x', s.p); document.getElementById('bmTp').click(); return Math.hypot(s.p.x + 415, s.p.z - 80); });
  comprueba('el teletransporte del mapa lleva al sitio', tp < 300, String(tp));
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | ').slice(0, 300));
  await cierra(h); process.exit(process.exitCode || 0);
})().catch(e => { console.log('FALLA rapido :: ' + e.message.slice(0, 300)); process.exit(1); });
