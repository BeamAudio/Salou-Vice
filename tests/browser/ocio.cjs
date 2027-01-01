// Ocio y armas: carrera de karts, moto de agua, bolos, cine, atraccion y que un clic sin arma no dispare
const { abre, cierra, comprueba } = require('./lib.cjs');
(async () => {
  const h = await abre({ ventana: { width: 640, height: 360 } }), { pg, errores } = h;
  await pg.evaluate(() => { document.getElementById('name').value = 'p'; __sv.play(); __sv.setTod(1); __sv.juego.E.dinero = 500; });
  await pg.waitForFunction(() => __sv.sim.fis, null, { timeout: 60000 });
  const boton = t => pg.locator('#pl button', { hasText: t }).first().click();
  const ve = async (x, z) => { await pg.evaluate(([x, z]) => { const s = __sv; s.p.x = x; s.p.z = z; s.p.y = s.W.groundY(x, z); s.W.update(x, z, 999); }, [x, z]); await pg.waitForTimeout(1500); };
  const actua = async (nombre) => { await pg.waitForFunction(n => { const b = document.getElementById('bAct'); return !b.classList.contains('hide') && b.textContent.includes(n); }, nombre, { timeout: 30000 }).catch(() => {}); const t = await pg.evaluate(() => document.getElementById('bAct').textContent); await pg.evaluate(() => __sv.juego.accion()); return t; };
  // armas: con las manos vacias no se dispara
  await pg.keyboard.down('KeyF'); await pg.waitForTimeout(800); await pg.keyboard.up('KeyF');
  comprueba('sin arma, el boton de disparo no hace nada', await pg.evaluate(() => document.querySelectorAll('#estrellas span.on').length === 0 && document.body.dataset.arma === 'manos'));
  await pg.keyboard.press('Digit3');
  comprueba('la tecla 3 saca la pistola', await pg.evaluate(() => document.body.dataset.arma === 'pistola'));
  await pg.keyboard.press('KeyX');
  comprueba('X la guarda', await pg.evaluate(() => document.body.dataset.arma === 'manos'));
  // karting
  await ve(-931.5, -1719.5);
  const t1 = await actua('Karting'); await boton('Carrera rápida');
  await pg.waitForFunction(() => __sv.juego.ocio.carrera && __sv.p.veh?.type === 'kart', null, { timeout: 30000 });
  await pg.waitForFunction(() => __sv.juego.ocio.carrera.previa <= .6, null, { timeout: 90000 });
  await pg.keyboard.down('KeyW'); await pg.waitForFunction(() => __sv.juego.ocio.carrera.t > 4, null, { timeout: 150000 }); await pg.keyboard.up('KeyW');
  const k = await pg.evaluate(() => { const c = __sv.juego.ocio.carrera; return c && { yo: Math.round(c.avance), rivales: c.R.map(r => Math.round(r.avance)), v: Math.round(__sv.p.v), texto: document.getElementById('ocio').textContent }; });
  comprueba('en el karting corren el jugador y los rivales', !!k && k.yo > 0 && k.rivales.every(a => a > 0), t1 + ' ' + JSON.stringify(k));
  await pg.evaluate(() => { __sv.sim.exit(true); }); await pg.waitForTimeout(2500);
  comprueba('al bajar del kart se acaba la carrera', await pg.evaluate(() => !__sv.juego.ocio.carrera && __sv.p.mode === 'foot'));
  // moto de agua
  await ve(-700.5, 303); await actua('Motos'); await boton('Circuito de boyas');
  await pg.waitForFunction(() => __sv.p.mode === 'boat', null, { timeout: 30000 });
  await pg.waitForTimeout(4000); await pg.keyboard.down('KeyW'); await pg.waitForFunction(() => __sv.p.z > 400 && __sv.p.v > 3, null, { timeout: 150000 }).catch(() => {}); await pg.keyboard.up('KeyW');
  const m = await pg.evaluate(() => ({ v: +__sv.p.v.toFixed(1), y: +__sv.p.y.toFixed(1), z: Math.round(__sv.p.z) }));
  comprueba('la moto de agua avanza sobre el mar', m.z > 400 && m.v > 3, JSON.stringify(m));
  await pg.evaluate(() => { __sv.sim.exit(true); }); await pg.waitForTimeout(2500);
  // bolera
  await pg.evaluate(() => { const q = __sv.juego.ocio.sitios.find(s => s.tipo === 'bolera'); __sv.p.mode = 'foot'; __sv.p.swim = false; window.__q = [q.x, q.z]; });
  await ve(...await pg.evaluate(() => window.__q)); await actua('Bolera');
  await pg.waitForFunction(() => __sv.juego.dentro, null, { timeout: 30000 }).catch(() => {});
  comprueba('se entra en la bolera', await pg.evaluate(() => __sv.juego.dentro?.sala.clave === 'bolera'));
  await pg.evaluate(() => __sv.juego.ocio.usa('bolos')); await boton('Partida');
  for (let i = 0; i < 3; i++) { await pg.waitForTimeout(700); await pg.evaluate(() => __sv.juego.ocio.usa('bolos')); }
  await pg.waitForFunction(() => __sv.juego.ocio.bolos && __sv.juego.ocio.bolos.T.length === 1, null, { timeout: 120000 }).catch(() => {});
  comprueba('una tirada suma bolos', await pg.evaluate(() => __sv.juego.ocio.bolos?.T.length === 1), await pg.evaluate(() => JSON.stringify(__sv.juego.ocio.bolos?.T)));
  await pg.screenshot({ path: `${process.env.SV_FOTOS || '.'}/bolera.png` }).catch(() => {});
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | '));
  await cierra(h); process.exit(process.exitCode || 0);
})().catch(e => { console.log('FALLA ocio :: ' + e.message.slice(0, 400)); process.exit(1); });
