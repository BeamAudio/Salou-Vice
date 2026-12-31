// Las partes del juego que viven en src/juego/: casa, trabajos, taxi, delito y hospital
const { abre, cierra, comprueba } = require('./lib.cjs');
(async () => {
  const h = await abre({ ventana: { width: 800, height: 450 } }), { pg, errores } = h;
  await pg.evaluate(() => { document.getElementById('name').value = 'p'; __sv.play(); __sv.setTod(1); });
  await pg.waitForTimeout(8000);
  const filas = () => pg.$$eval('#pl button', l => l.map(b => b.textContent));
  await pg.click('#bMenu'); await pg.click('#bJobs');
  const trabajos = await filas();
  comprueba('el panel de trabajos ofrece trabajos', trabajos.length >= 3, JSON.stringify(trabajos));
  const i = trabajos.findIndex(t => /taxi|reparto|repart/i.test(t));
  if (i >= 0) { await pg.locator('#pl button').nth(i).click(); await pg.waitForTimeout(6000); }
  const banda = await pg.evaluate(() => [document.getElementById('objT').textContent, document.getElementById('toast').textContent].join(' | '));
  comprueba('al coger un encargo se indica que hacer', i >= 0 && banda.length > 8, banda);
  await pg.evaluate(() => { document.getElementById('panel').classList.add('hide'); __sv.juego.delito(1, { visto: true }); });
  await pg.waitForTimeout(3000);
  comprueba('un delito visto enciende una estrella', await pg.evaluate(() => document.querySelectorAll('#estrellas span.on').length === 1));
  const antes = await pg.evaluate(() => ({ d: parseInt(document.getElementById('money').textContent, 10), x: __sv.p.x, z: __sv.p.z }));
  await pg.evaluate(() => { __sv.p.x += 400; __sv.juego.alHospital(); });
  await pg.waitForTimeout(5000);
  const despues = await pg.evaluate(() => ({ d: parseInt(document.getElementById('money').textContent, 10), estrellas: document.querySelectorAll('#estrellas span.on').length, t: document.getElementById('toast').textContent }));
  comprueba('el hospital cobra, borra la busqueda y avisa', despues.d < antes.d && despues.estrellas === 0, JSON.stringify({ antes, despues }));
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | '));
  await cierra(h); process.exit(process.exitCode || 0);
})().catch(e => { console.log('FALLA juego :: ' + e.message); process.exit(1); });
