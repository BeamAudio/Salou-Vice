// Humo: el juego arranca, se puede jugar 15 segundos sin errores y la posicion del jugador es valida
const { abre, cierra, comprueba } = require('./lib.cjs');

(async () => {
  const h = await abre();
  const { pg, errores } = h;
  await pg.evaluate(() => {
    document.getElementById('name').value = 'prueba';
    __sv.play();
  });
  await pg.waitForTimeout(15000);
  const r = await pg.evaluate(() => {
    const p = __sv.p;
    return { x: p.x, y: p.y, z: p.z, finita: [p.x, p.y, p.z].every(Number.isFinite) };
  });
  comprueba('el jugador tiene una posicion finita', r.finita, JSON.stringify(r));
  const fijo = await pg.evaluate(() => ({ pasos: __sv.cronometro.pasos, tiempo: __sv.cronometro.tiempo, sistemas: __sv.nucleo.nombres() }));
  comprueba('la simulacion avanza a paso fijo', fijo.pasos > 0 && fijo.tiempo > 1, JSON.stringify(fijo));
  comprueba('los sistemas estan registrados en orden', fijo.sistemas.join(',') === 'jugador,juego,transito,trafico,fisica,danos,red', JSON.stringify(fijo.sistemas));
  const rutas = await pg.evaluate(() => ({ coches: __sv.sim.traffic.length, con_ruta: __sv.sim.traffic.filter(c => c.ruta && c.ruta.length > 1).length }));
  comprueba('los coches llevan una ruta hacia un destino', rutas.coches === 0 || rutas.con_ruta > 0, JSON.stringify(rutas));
  await pg.waitForTimeout(12000);
  const pie = await pg.evaluate(() => __sv.sim.peds.filter(c => c.pasos && c.pasos.length).length);
  comprueba('hay peatones con un destino', pie > 0, String(pie));
  comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | '));
  await cierra(h);
  process.exit(process.exitCode || 0);
})().catch(e => {
  console.log('FALLA humo :: ' + e.message);
  process.exit(1);
});
