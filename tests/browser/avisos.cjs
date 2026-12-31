// Anden del tranvia (esperar) y linea de estado de la policia
const path = require('node:path');
const { abre, cierra, comprueba } = require('./lib.cjs');
const FOTOS = process.env.SV_FOTOS;

(async () => {
  const h = await abre({ ventana: { width: 800, height: 450 } });
  const { pg, errores } = h;
  await pg.evaluate(() => { document.getElementById('name').value = 'prueba'; __sv.play(); __sv.setTod(1); });
  await pg.evaluate(() => { const a = __sv.transito.andenes[6]; __sv.sim.teleport(a.x, a.z); __sv.p.x = a.x + Math.cos(a.h) * 4.6; __sv.p.z = a.z - Math.sin(a.h) * 4.6; });
  await pg.waitForFunction(() => /TramCamp|andén|tranv/i.test(document.getElementById('bAct').textContent), null, { timeout: 120000 });
  await pg.click('#bAct');
  const botones = await pg.$$eval('#pl button', l => l.map(b => b.textContent));
  comprueba('el andén ofrece esperar o subir segun el horario', botones.some(t => /Esperar en el andén|Subir hacia/.test(t)), JSON.stringify(botones));
  await pg.click('#pl button:has-text("Esperar en el andén"), #pl button:has-text("Subir hacia")');
  await pg.waitForTimeout(4000);
  const banda = await pg.evaluate(() => document.getElementById('objT').textContent);
  comprueba('al esperar se ve la cuenta atras o llega el tranvia', /Tranvía a .* en \d+:\d\d|tranv/i.test(banda + ' ' + await pg.evaluate(() => document.getElementById('toast').textContent)), banda);
  if (FOTOS) await pg.screenshot({ path: path.join(FOTOS, 'anden.png') });

  await pg.evaluate(() => { __sv.juego.delito(2, { visto: true }); });
  await pg.waitForFunction(() => !document.getElementById('pesq').classList.contains('hide'), null, { timeout: 60000 }).catch(() => {});
  const linea = await pg.evaluate(() => document.getElementById('pesq').textContent);
  comprueba('tras un delito visto se lee lo que hace la policia', /Patrullas|viendo|buscan/.test(linea), linea);
  const caja = await pg.evaluate(() => { const r = document.getElementById('pesq').getBoundingClientRect(); return { alto: r.height, ancho: r.width, estrellas: document.querySelectorAll('#estrellas span.on').length }; });
  comprueba('la linea de la policia se ve y las estrellas se encienden', caja.alto > 14 && caja.ancho > 80 && caja.estrellas > 0, JSON.stringify(caja));
  if (FOTOS) await pg.screenshot({ path: path.join(FOTOS, 'policia.png') });
  // una patrulla junto al jugador es un cuerpo fisico
  await pg.evaluate(() => { const c = __sv.juego.patrullas[0], p = __sv.p; c.x = p.x + 8; c.z = p.z + 8; });
  await pg.waitForFunction(() => __sv.juego.patrullas.some(c => c.fis), null, { timeout: 90000 }).catch(() => {});
  const poli = await pg.evaluate(() => { const c = __sv.juego.patrullas.find(q => q.fis); return c ? { y: c.y - __sv.M.H(c.x, c.z), ok: Number.isFinite(c.x + c.z + c.h) } : null; });
  comprueba('la patrulla cercana es un cuerpo fisico apoyado en el suelo', !!poli && poli.ok && poli.y > -.4 && poli.y < 1, JSON.stringify(poli));
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | '));
  await cierra(h);
  process.exit(process.exitCode || 0);
})().catch(e => {
  console.log('FALLA avisos :: ' + e.message);
  process.exit(1);
});
