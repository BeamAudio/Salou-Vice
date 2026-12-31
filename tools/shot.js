const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' || /WebGL: INVALID|Shader Error/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  const t0 = Date.now();
  await pg.goto('http://localhost:8123/', { waitUntil: 'load' });
  try { await pg.waitForFunction(() => window.__sv && !document.getElementById('loading'), null, { timeout: 90000 }); } catch (e) { errs.push('no cargo: ' + await pg.evaluate(() => document.getElementById('loading')?.textContent)); }
  console.log('carga s', (Date.now() - t0) / 1000);
  const snap = async n => { await pg.waitForTimeout(2500); await pg.screenshot({ path: `${out}/${n}.png` }); };
  if (!errs.length) {
    await snap('0start');
    await pg.evaluate(() => { document.getElementById('name').value = 'Prueba'; __sv.play(); });
    await snap('1salou');
    await pg.evaluate(() => __sv.cam(__sv.p.h, 0.02, 2)); await snap('2calle');
    await pg.evaluate(() => { const g = (la, lo) => [(lo - __sv.M.lon0) * __sv.M.kx, -(la - __sv.M.lat0) * __sv.M.ky]; __sv.travel(...g(41.0768, 1.1295)); __sv.cam(__sv.p.h, 0.05, 2); }); await pg.waitForTimeout(9000); await snap('3centro');
    await pg.evaluate(() => { __sv.cam(__sv.p.h + 0.3, 0.55, 1); }); await snap('4lejos');
    const info = await pg.evaluate(() => { const r = window.__sv; return { pos: [r.p.x, r.p.z], cars: r.sim.traffic.length, peds: r.sim.peds.length, chunks: r.W.chunks.size }; });
    console.log(JSON.stringify(info));
  }
  console.log(errs.slice(0, 8).join('\n'));
  await b.close();
})();
