// PC: sin botones tactiles, ayuda de teclas, volante progresivo, zoom con la rueda, enderezar con R y menu con Esc
const path = require('node:path');
const { abre, cierra, comprueba } = require('./lib.cjs');
const FOTOS = process.env.SV_FOTOS;

(async () => {
  const h = await abre({ ventana: { width: 1000, height: 560 } });
  const { pg, errores } = h;
  const foto = async n => { if (FOTOS) await pg.screenshot({ path: path.join(FOTOS, n + '.png') }); };
  const juego = async s => { const t = await pg.evaluate(() => __sv.cronometro.tiempo); await pg.waitForFunction(x => __sv.cronometro.tiempo > x, t + s, { timeout: 400000 }); };
  await pg.evaluate(() => { document.getElementById('name').value = 'prueba'; __sv.play(); __sv.setTod(1); const { sim: s, M, p } = __sv, r = M.nearRoad(333, -200, 200, e => e.cls <= 5 && e.len > 60); s.teleport(r.x, r.z); p.h = Math.atan2(r.dx, r.dz); s.maxCars = 0; s.traffic.forEach(c => c.dead = true); __sv.cam(p.h, .25, 1); });
  await pg.waitForFunction(() => __sv.sim.fis, null, { timeout: 60000 });
  await juego(1);
  const ui = await pg.evaluate(() => ({ pc: document.body.classList.contains('pc'), botones: [...document.querySelectorAll('#pad button:not(#bAct)')].filter(b => b.offsetParent).length, teclas: document.getElementById('teclas').textContent }));
  comprueba('sin botones tactiles en PC', ui.pc && ui.botones === 0, JSON.stringify(ui));
  comprueba('se ven las teclas de ir a pie', /esprintar/.test(ui.teclas), ui.teclas);
  await foto('pc-pie');

  await pg.evaluate(() => { const { sim: s, p } = __sv; s.vehicle('car', 'sedan', '#c22', p.x + Math.cos(p.h) * 2, p.z - Math.sin(p.h) * 2, p.h); s.enter(); __sv.cam(p.h, .25, 1); });
  await juego(.5);
  comprueba('en el coche cambian las teclas', /freno de mano/.test(await pg.evaluate(() => document.getElementById('teclas').textContent)));
  await pg.mouse.move(500, 280);
  await pg.mouse.wheel(0, 600);
  await juego(.5);
  await foto('pc-coche');
  // volcado a proposito y enderezado con R
  await pg.evaluate(() => { const c = __sv.p.veh.fis.cuerpo, q = c.rotation(), t = c.translation(); c.setTranslation({ x: t.x, y: t.y + .4, z: t.z }, true); c.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true); });
  await juego(1.5);
  const volcado = await pg.evaluate(() => Math.abs(__sv.p.roll) + Math.abs(__sv.p.pitch));
  await pg.keyboard.press('KeyR');
  await juego(1.5);
  const derecho = await pg.evaluate(() => Math.abs(__sv.p.roll) + Math.abs(__sv.p.pitch));
  comprueba('R endereza un coche volcado', derecho < .25, JSON.stringify({ volcado, derecho }));

  await pg.click('#bMenu');
  await juego(.5);
  await foto('pc-menu');
  await pg.keyboard.press('Escape');
  comprueba('Esc cierra el menu', await pg.evaluate(() => document.getElementById('menu').classList.contains('hide')));
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | '));
  await cierra(h);
  process.exit(process.exitCode || 0);
})().catch(e => {
  console.log('FALLA pc :: ' + e.message);
  process.exit(1);
});
