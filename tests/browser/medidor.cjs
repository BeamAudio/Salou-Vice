// Medidor: apagado al empezar, F3 lo enciende con cifras reales, el informe se puede copiar y F3 lo apaga
const { abre, cierra, comprueba } = require('./lib.cjs');

(async () => {
  const h = await abre();
  const { pg, errores } = h;
  await pg.evaluate(() => {
    document.getElementById('name').value = 'prueba';
    __sv.play();
  });
  const apagado = await pg.evaluate(() => document.getElementById('medidor').classList.contains('hide'));
  comprueba('el medidor empieza apagado', apagado);

  await pg.keyboard.press('F3');
  await pg.waitForTimeout(6000);
  const enciende = await pg.evaluate(() => !document.getElementById('medidor').classList.contains('hide'));
  comprueba('F3 enciende el medidor', enciende);
  const t = await pg.evaluate(() => document.getElementById('medidorT').textContent);
  const dibujos = +((/dibujos (\d+)/.exec(t) || [])[1] || 0);
  comprueba('muestra los dibujos de la tarjeta grafica', dibujos > 0, t);
  comprueba('muestra FPS y tiempo por fotograma', /FPS \d+/.test(t) && /\d+\.\d ms \(p95 \d+\.\d\)/.test(t), t);

  // el boton de copiar: si el navegador deja copiar, cambia su texto; si no, el informe aparece en la caja
  await pg.click('#medidorCopia');
  await pg.waitForTimeout(300);
  const copia = await pg.evaluate(() => ({ boton: document.getElementById('medidorCopia').textContent, caja: document.getElementById('medidorT').textContent }));
  comprueba('copiar informe: se copia o se muestra', copia.boton === 'Copiado' || copia.caja.includes('"v":1'), JSON.stringify(copia).slice(0, 200));

  await pg.keyboard.press('F3');
  await pg.waitForTimeout(300);
  const apaga = await pg.evaluate(() => document.getElementById('medidor').classList.contains('hide'));
  comprueba('F3 lo vuelve a apagar', apaga);
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | '));
  await cierra(h);
  process.exit(process.exitCode || 0);
})().catch(e => {
  console.log('FALLA medidor :: ' + e.message);
  process.exit(1);
});
