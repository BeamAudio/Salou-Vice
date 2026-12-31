// Moto, barco y avion del jugador son cuerpos fisicos en el juego
const { abre, cierra, comprueba } = require('./lib.cjs');
(async () => {
  const h = await abre(), { pg, errores } = h;
  const juego = async s => { const t = await pg.evaluate(() => __sv.cronometro.tiempo); await pg.waitForFunction(x => __sv.cronometro.tiempo > x, t + s, { timeout: 400000 }); };
  await pg.evaluate(() => { document.getElementById('name').value = 'p'; __sv.play(); __sv.setTod(1); });
  await pg.waitForFunction(() => __sv.sim.fis, null, { timeout: 60000 });
  for (const [clase, tipo, donde] of [['car', 'moto', 'calle'], ['boat', 'lancha', 'mar'], ['plane', 'small', 'pista']]) {
    const hay = await pg.evaluate(([clase, tipo, donde]) => {
      const { sim: s, M, p } = __sv; if (p.veh) { p.v = p.vx = p.vz = 0; s.exit(true); }
      let x, z, hh;
      if (donde === 'mar') { x = 1500; z = 2500; while (M.H(x, z) > -4) z += 100; hh = 1.57; }
      else if (donde === 'pista') { const r = s.pista || null; const a = M.nearRoad(333, -200, 200, e => e.cls <= 3) ; x = a.x; z = a.z; hh = Math.atan2(a.dx, a.dz); }
      else { const r = M.nearRoad(333, -200, 200, e => e.cls <= 5 && e.len > 60); x = r.x; z = r.z; hh = Math.atan2(r.dx, r.dz); }
      s.teleport(x, z); p.h = hh; s.maxCars = 0; s.traffic.forEach(c => c.dead = true);
      const v = s.vehicle(clase, tipo, '#c22', p.x + Math.cos(hh) * 1.5, p.z - Math.sin(hh) * 1.5, hh); const f = s.findVehicle(), ok = s.enter(); window.__d = { ok, modo: p.mode, veh: p.veh?.type, hallado: f && Object.keys(f), d: Math.hypot(v.x - p.x, v.z - p.z) }; return ok && p.mode === clase && p.veh.type === tipo;
    }, [clase, tipo, donde]);
    comprueba(tipo + ': se sube', hay, JSON.stringify(await pg.evaluate(() => window.__d)));
    if (tipo === 'small') await pg.keyboard.down('ShiftLeft'); else await pg.keyboard.down('KeyW');
    const a = await pg.evaluate(() => ({ x: __sv.p.x, z: __sv.p.z }));
    await juego(2.5);
    const r = await pg.evaluate(() => ({ fis: __sv.p.veh?.fis?.clase, x: __sv.p.x, z: __sv.p.z, v: __sv.p.v, fin: Number.isFinite(__sv.p.x + __sv.p.y + __sv.p.h) }));
    await pg.keyboard.up('ShiftLeft'); await pg.keyboard.up('KeyW');
    comprueba(tipo + ': cuerpo fisico que avanza', !!r.fis && r.fin && r.v > 1 && Math.hypot(r.x - a.x, r.z - a.z) > .5, JSON.stringify(r));
  }
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | '));
  await cierra(h); process.exit(process.exitCode || 0);
})().catch(e => { console.log('FALLA otros :: ' + e.message); process.exit(1); });
