// Lo minimo para publicar: carga, se entra a jugar, el jugador tiene cuerpo, el tiempo avanza y la pagina no da errores
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const path = require('node:path'), P = path.resolve(__dirname, '../../dist/index.html'), fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ ...(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-networking'] });
  const pg = await (await b.newContext({ viewport: { width: 320, height: 180 } })).newPage(), er = []; pg.on('pageerror', e => er.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await pg.route(/ign\.es|emqx/, r => r.abort()); await pg.addInitScript(() => { localStorage.setItem('sv_visto', '1'); localStorage.setItem('sv_q2', '0'); });
  const fin = (m, c) => { console.log(m); return b.close().catch(() => {}).then(() => process.exit(c)); };
  try { await pg.goto('file://' + P + '?broker=ws://127.0.0.1:1'); await pg.waitForFunction(() => window.__sv && !document.getElementById('loading'), null, { timeout: 75000 }); } catch { return fin('FALLA no carga: ' + er.join(' | '), 1); }
  await pg.evaluate(() => { document.getElementById('name').value = 'prueba'; __sv.play(); }); await pg.waitForTimeout(3000); const cine = await pg.evaluate(() => { const C = __sv.cine, a = C.activa; C.salta(); return a; }); if (!cine) er.push('un jugador nuevo no empieza por la historia'); await pg.waitForTimeout(600); await pg.evaluate(() => __sv.cine.salta());
  const r = await pg.evaluate(() => { const S = __sv.sim, N = __sv.nucleo; let t = S.reloj || 0; for (let i = 0; i < 300; i++) { S.conPaso = S.andares(); t += 1 / 60; N.paso(1 / 60, t); __sv.juego.despues(1 / 60, t); } __sv.mapa.abre(); return { cuerpo: !!S.p.cuerpo, gente: S.peds.length, finito: [S.p.x, S.p.y, S.p.z].every(Number.isFinite), pasos: __sv.cronometro.pasos }; }); await pg.waitForTimeout(1500);
  const ok = r.cuerpo && r.gente > 5 && r.finito && r.pasos > 0 && !er.length; fin((ok ? 'PASA  ' : 'FALLA ') + 'carga y se juega ' + JSON.stringify(r) + (er.length ? ' :: ' + er.slice(0, 3).join(' | ') : ''), ok ? 0 : 1);
})();
