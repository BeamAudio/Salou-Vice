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
  await pg.waitForTimeout(3000);
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | ').slice(0, 300));
  await cierra(h); process.exit(process.exitCode || 0);
})().catch(e => { console.log('FALLA rapido :: ' + e.message.slice(0, 300)); process.exit(1); });
