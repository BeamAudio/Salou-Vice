// Fisica en el juego: el coche del jugador acelera y gira como un cuerpo, y un peaton empujado cae y se levanta
const path = require('node:path');
const { abre, cierra, comprueba } = require('./lib.cjs');
const FOTOS = process.env.SV_FOTOS;

(async () => {
  const h = await abre({ ventana: { width: 800, height: 450 } });
  const { pg, errores } = h;
  const foto = async n => { if (FOTOS) await pg.screenshot({ path: path.join(FOTOS, n + '.png') }); };
  const juego = async s => { const t = await pg.evaluate(() => __sv.cronometro.tiempo); await pg.waitForFunction(x => __sv.cronometro.tiempo > x, t + s, { timeout: 400000 }); };
  await pg.evaluate(() => { document.getElementById('name').value = 'prueba'; __sv.play(); __sv.setTod(1); });
  await pg.waitForFunction(() => __sv.sim.fis, null, { timeout: 60000 });
  comprueba('el motor de fisica arranca', true);

  // ---- un peaton delante del jugador recibe un golpe
  await pg.evaluate(() => {
    const { sim: s, p, M } = __sv, r = M.nearRoad(333, -200, 200, e => e.cls <= 5 && e.len > 60);
    s.teleport(r.x, r.z); p.h = Math.atan2(r.dx, r.dz); s.maxCars = 0; s.traffic.forEach(c => c.dead = true); s.maxPeds = 0; s.peds.length = 0;
    const c = { x: p.x + Math.sin(p.h) * 3.5, z: p.z + Math.cos(p.h) * 3.5, h: p.h + 1.57, look: 7, phase: 0, gone: 0, down: true, golpe: { x: Math.sin(p.h) * 5, z: Math.cos(p.h) * 5 }, e: r.e, dir: 1, s: r.s, side: 1, ped: true, v: 0 };
    s.peds.push(c); window.__c = c; __sv.cam(p.h, .3, 1);
  });
  await juego(.5);
  await foto('muneco-cayendo');
  const caida = await pg.evaluate(() => ({ hay: !!__c.muneco, y: __c.muneco ? __c.muneco.posicion().y - __sv.M.H(__c.x, __c.z) : null }));
  comprueba('el golpeado es un muneco articulado', caida.hay, JSON.stringify(caida));
  await juego(1.5);
  await foto('muneco-suelo');
  // ninguna parte del cuerpo queda hundida en la acera tal como se dibuja
  const hundido = await pg.evaluate(() => { const m = __c.muneco; if (!m) return 0; const med = { pelvis: [.06, .13], pecho: [.11, .14], cabeza: [.04, .11], musloI: [.15, .075], musloD: [.15, .075], piernaI: [.17, .06], piernaD: [.17, .06] };
    return Math.max(...Object.entries(med).map(([n, [l, r]]) => { const b = m.cuerpos[n], p = b.translation(), q = b.rotation(), ey = 1 - 2 * (q.x * q.x + q.z * q.z); return __sv.W.groundY(p.x, p.z) - (p.y - Math.abs(ey) * l - r); })); });
  comprueba('tumbado sobre la acera, sin hundirse mas de 5 cm', hundido < .05, `hundido ${hundido.toFixed(3)} m`);
  await juego(9);
  await foto('muneco-despues');
  const luego = await pg.evaluate(() => ({ muneco: !!__c.muneco, caido: !!__c.down }));
  comprueba('termina de pie por si solo', !luego.muneco && !luego.caido, JSON.stringify(luego));

  // ---- coche
  await pg.evaluate(() => { const { sim: s, p } = __sv; s.peds.length = 0; s.vehicle('car', 'sedan', '#c22', p.x + Math.cos(p.h) * 2, p.z - Math.sin(p.h) * 2, p.h); s.enter(); __sv.cam(p.h, .25, 1); });
  const antes = await pg.evaluate(() => ({ x: __sv.p.x, z: __sv.p.z, h: __sv.p.h, modo: __sv.p.mode }));
  await pg.keyboard.down('KeyW');
  await juego(1.5);
  const recto = await pg.evaluate(() => ({ x: __sv.p.x, z: __sv.p.z, v: __sv.p.v, fis: !!__sv.p.veh?.fis, h: __sv.p.h }));
  await pg.keyboard.down('KeyD');
  await juego(1);
  await foto('coche-girando');
  const giro = await pg.evaluate(() => ({ h: __sv.p.h, roll: __sv.p.roll, y: __sv.p.y - __sv.M.H(__sv.p.x, __sv.p.z) }));
  await pg.keyboard.up('KeyD'); await pg.keyboard.up('KeyW');
  comprueba('el coche del jugador es un cuerpo fisico', antes.modo === 'car' && recto.fis, JSON.stringify({ antes, recto }));
  comprueba('acelera y avanza', recto.v > 3 && Math.hypot(recto.x - antes.x, recto.z - antes.z) > 2, JSON.stringify(recto));
  comprueba('gira con el volante a la derecha', Math.atan2(Math.sin(giro.h - recto.h), Math.cos(giro.h - recto.h)) < -.1, JSON.stringify({ recto, giro }));
  comprueba('sigue apoyado en el suelo', giro.y > -.4 && giro.y < .8, JSON.stringify(giro));

  // ---- trafico fisico alrededor
  await pg.evaluate(() => { __sv.sim.maxCars = 30; });
  await juego(4);
  // se va junto a un coche del trafico (aparecen lejos y puede que ninguno se haya acercado)
  await pg.evaluate(() => { const s = __sv.sim, p = __sv.p, c = s.traffic.find(q => s.fis.admite(q.type) && !q.dead); s.exit(true); s.teleport(c.x + 9, c.z + 9); });
  await juego(1.5);
  const trafico = await pg.evaluate(() => { const s = __sv.sim, f = s.traffic.filter(c => c.fis); return { cuerpos: f.length, finitos: f.every(c => Number.isFinite(c.x + c.z + c.h)), total: s.traffic.length }; });
  await foto('trafico');
  comprueba('los coches cercanos son cuerpos fisicos con posiciones validas', trafico.cuerpos > 0 && trafico.finitos, JSON.stringify(trafico));
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | '));
  await cierra(h);
  process.exit(process.exitCode || 0);
})().catch(e => {
  console.log('FALLA fisica :: ' + e.message);
  process.exit(1);
});
