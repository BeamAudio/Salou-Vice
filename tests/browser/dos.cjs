// Dos jugadores en el servidor local (server.js): se ven, con su posicion
const { spawn } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');
const { comprueba } = require('./lib.cjs');
const RAIZ = path.resolve(__dirname, '../..'), PUERTO = 8137;

(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: RAIZ, env: { ...process.env, PORT: String(PUERTO) }, stdio: 'ignore' });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    await new Promise(r => setTimeout(r, 1000));
    const errores = [], paginas = [];
    for (const nombre of ['ana', 'berto']) {
      const pg = await (await b.newContext({ viewport: { width: 400, height: 250 } })).newPage();
      pg.on('pageerror', e => errores.push(e.message));
      await pg.route(/ign\.es|emqx/, r => r.abort());
      await pg.addInitScript(() => { localStorage.setItem('sv_visto', '1'); localStorage.setItem('sv_q2', '0'); });
      await pg.goto(`http://localhost:${PUERTO}/?sala=prueba`);
      await pg.waitForFunction(() => window.__sv && !document.getElementById('loading'), null, { timeout: 300000 });
      await pg.evaluate(n => { document.getElementById('name').value = n; __sv.play(); }, nombre);
      paginas.push(pg);
    }
    const [a, c] = paginas;
    for (const pg of paginas) await pg.waitForFunction(() => __sv.net.peers.size === 1, null, { timeout: 120000 }).catch(() => {});
    const ve = await c.evaluate(() => [...__sv.net.peers.values()].map(q => ({ n: q.name, x: q.x, z: q.z, pv: q.to?.pv })));
    const sitio = await a.evaluate(() => ({ x: __sv.p.x, z: __sv.p.z }));
    comprueba('cada uno ve al otro, con su nombre', ve.length === 1 && ve[0].n === 'ana', JSON.stringify(ve));
    comprueba('la posicion coincide', ve.length === 1 && Math.hypot(ve[0].x - sitio.x, ve[0].z - sitio.z) < 5, JSON.stringify({ ve, sitio }));
    comprueba('los mensajes llevan version', ve.length === 1 && ve[0].pv === 1, JSON.stringify(ve));
    comprueba('sin errores de la pagina', errores.length === 0, errores.slice(0, 3).join(' | '));
  } finally {
    await b.close();
    srv.kill();
  }
  process.exit(process.exitCode || 0);
})().catch(e => { console.log('FALLA dos :: ' + e.message); process.exit(1); });
