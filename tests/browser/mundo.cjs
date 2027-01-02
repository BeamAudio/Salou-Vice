// dos jugadores: ¿ven el mismo mundo? Compara coches, gente, patrullas y agentes de cada uno, cerca y lejos,
// con una persecucion en marcha, robando un coche ajeno y entrando despues.
const { spawn } = require('node:child_process'); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const R = require('node:path').resolve(__dirname, '../..'), PU = +(process.env.PU || 8197), SOAK = +(process.env.SOAK || 0);
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: R, env: { ...process.env, PORT: String(PU) }, stdio: 'ignore' });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000 | 0) + 's', ...a), er = [], esp = ms => new Promise(r => setTimeout(r, ms)); let mal = 0;
  const ok = (n, v, d = '') => { console.log((v ? 'PASA  ' : 'FALLA ') + n + (d ? ' :: ' + d : '')); if (!v) mal++; };
  const entra = async n => {
    const pg = await (await b.newContext({ viewport: { width: 240, height: 140 } })).newPage();
    pg.on('pageerror', e => er.push(n + ': ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 5).join(' <- ')));
    pg.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) er.push(n + ' consola: ' + m.text().slice(0, 400)); });
    await pg.route(/ign\.es|emqx/, r => r.abort()); await pg.addInitScript(() => { localStorage.setItem('sv_visto', '1'); localStorage.setItem('sv_q2', '0'); });
    await pg.goto('http://localhost:' + PU + '/?sala=mundo'); await pg.waitForFunction(() => window.__sv && !document.getElementById('loading'), null, { timeout: 200000 });
    await pg.evaluate(n => { document.getElementById('name').value = n; __sv.play(); }, n); await pg.waitForTimeout(1500); await pg.evaluate(() => __sv.cine?.salta()); await pg.waitForTimeout(700);
    await pg.evaluate(() => { __sv.cine?.salta(); const R = __sv.renderer, o = R.render.bind(R); let n = 0; R.render = (...a) => { if ((n++ % 900) < 3) o(...a); };
      window.__bytes = 0; const s = __sv.net.send; __sv.net.send = m => { window.__bytes += JSON.stringify(m).length; window.__max = Math.max(window.__max || 0, JSON.stringify(m).length); s(m); }; });
    log(n, 'dentro'); return pg;
  };
  // lo que ve cada uno: id -> [x, z, mio]
  const foto = pg => pg.evaluate(() => {
    const S = __sv.sim, o = (L) => Object.fromEntries(L.filter(c => c.rid).map(c => [c.rid, [+c.x.toFixed(1), +c.z.toFixed(1), c.de ? 0 : 1]]));
    return { yo: [__sv.p.x, __sv.p.z], c: o(S.traffic), p: o(S.peds.filter(c => !c.privado)), a: o(S.agentes), f: __sv.juego.pers.coches.map(c => [+c.x.toFixed(1), +c.z.toFixed(1), c.modo, c.de ? 0 : 1]), amb: S.servicios.activos.length, fant: __sv.mundo.fantasmas.size, st: __sv.juego.estrellas, hp: __sv.p.hp, err: localStorage.getItem('sv_error') };
  });
  const compara = (A, B, k, radio, centro) => { let total = 0, esta = 0, sum = 0; for (const [id, [x, z]] of Object.entries(A[k])) { if (Math.hypot(x - centro[0], z - centro[1]) > radio) continue; total++; const q = B[k][id]; if (q) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < 8) { esta++; sum += d; } } } return { total, esta, err: esta ? +(sum / esta).toFixed(1) : 0 }; };
  const igual = async (a, c, titulo, radio = 150) => {
    const [A, B] = await Promise.all([foto(a), foto(c)]);
    for (const [k, n] of [['c', 'coches'], ['p', 'personas']]) { const u = compara(A, B, k, radio, B.yo), v = compara(B, A, k, radio, B.yo); ok(`${titulo}: ${n}`, u.total + v.total > 0 && u.esta >= u.total * .85 && v.esta >= v.total * .85, `ana->berto ${u.esta}/${u.total} (±${u.err} m), berto->ana ${v.esta}/${v.total} (±${v.err} m)`); }
    const dif = A.f.map((q, i) => Math.hypot(q[0] - B.f[i][0], q[1] - B.f[i][1])), modos = A.f.filter((q, i) => q[2] !== B.f[i][2]).length;
    ok(`${titulo}: patrullas en el mismo sitio (todo el mapa)`, dif.filter(d => d < 15).length >= dif.length - 1 && modos <= 1, `${dif.filter(d => d < 15).length}/${dif.length}, peor ${Math.max(...dif).toFixed(0)} m, modos distintos ${modos}`);
    const dobles = Object.keys(B.c).filter(id => B.c[id][2] && A.c[id]?.[2]).length;
    ok(`${titulo}: ningun coche con dos dueños`, dobles <= 1, String(dobles));
    return [A, B];
  };
  try {
    await esp(900); const a = await entra('ana'); await esp(2000); const c = await entra('berto');
    for (const pg of [a, c]) await pg.waitForFunction(() => __sv.net.peers.size === 1, null, { timeout: 60000 });
    const ir = (pg, x, z) => pg.evaluate(([x, z]) => { const r = __sv.M.nearRoad(x, z, 300, e => e.cls > 2 && e.cls < 8); __sv.travel(r.x, r.z); __sv.p.hp = 100; }, [x, z]);
    const s = await a.evaluate(() => ({ x: __sv.p.x, z: __sv.p.z }));
    await ir(a, -693, -35); await ir(c, -670, -40); await esp(12000);
    await igual(a, c, 'juntos');
    // lejos el uno del otro: la policia sigue siendo la misma en todo el mapa
    await ir(c, -3500, 300); await esp(6000); { const [A, B] = await Promise.all([foto(a), foto(c)]); const dif = A.f.map((q, i) => Math.hypot(q[0] - B.f[i][0], q[1] - B.f[i][1]));
      ok('a 3 km: patrullas iguales en todo el mapa', dif.filter(d => d < 15).length >= dif.length - 1, `peor ${Math.max(...dif).toFixed(0)} m`); ok('a 3 km: no se cargan las cosas del otro', A.fant + B.fant < 40, `${A.fant} y ${B.fant}`); } await ir(c, -680, -30); await esp(8000); await igual(a, c, 'al volver');
    // persecucion: la de ana la ven los dos
    await a.evaluate(() => { __sv.juego.delito(3, { visto: true, clave: 'agente' }); });
    for (let i = 0; i < 45; i++) { await esp(2000); await a.evaluate(() => { __sv.p.hp = 100; }); if (i > 6 && Object.values((await foto(a)).a).filter(q => q[2]).length) break; }
    { const [A, B] = await Promise.all([foto(a), foto(c)]);
      const enCaza = A.f.map((q, i) => ['aviso', 'persigue', 'busca', 'corta', 'bloqueo'].includes(q[2]) ? i : -1).filter(i => i >= 0);
      ok('persecucion: ana tiene patrullas encima', enCaza.length > 0, `estrellas ${A.st}, patrullas ${enCaza.length}, agentes ${Object.keys(A.a).length}`);
      ok('persecucion: berto ve esas mismas patrullas', enCaza.every(i => B.f[i][2] === A.f[i][2] && Math.hypot(B.f[i][0] - A.f[i][0], B.f[i][1] - A.f[i][1]) < 10), JSON.stringify(enCaza.map(i => [A.f[i][2], B.f[i][2], Math.hypot(B.f[i][0] - A.f[i][0], B.f[i][1] - A.f[i][1]).toFixed(1)])));
      const ag = Object.entries(A.a).filter(([, q]) => q[2]); ok('persecucion: berto ve a los mismos agentes', ag.every(([id, q]) => B.a[id] && Math.hypot(B.a[id][0] - q[0], B.a[id][1] - q[1]) < 6), `${ag.filter(([id]) => B.a[id]).length}/${ag.length}`);
      ok('persecucion: a berto no le buscan', B.st === 0, String(B.st)); }
    await a.evaluate(() => { __sv.juego.interrumpe?.(); __sv.juego.pers.calma(); }); await esp(2000);
    // berto roba un coche que lleva ana: desaparece de las dos calles y queda uno solo
    const robado = await c.evaluate(() => { const S = __sv.sim, p = __sv.p; const car = S.traffic.find(t => t.de && !['bici', 'patin', 'moto', 'vespa'].includes(t.type) && Math.hypot(t.x - p.x, t.z - p.z) < 200) || S.traffic.find(t => t.de); if (!car) return null; car.averiado = 30; return car.rid; });
    if (robado) {
      await esp(1500); await c.evaluate(rid => { const S = __sv.sim, p = __sv.p, car = S.traffic.find(t => t.rid === rid); car.vacio = true; p.x = car.x + Math.cos(car.h) * 1.7; p.z = car.z - Math.sin(car.h) * 1.7; S.enter(); }, robado); await esp(5000);
      const est = await c.evaluate(() => [__sv.p.mode, __sv.p.veh?.rid]), enA = await a.evaluate(rid => [__sv.sim.traffic.filter(t => t.rid === rid).length, __sv.sim.loose.filter(t => t.rid === rid).length, __sv.net.peers.values().next().value.m], robado);
      ok('robo: berto va en el coche', est[0] === 'car' && est[1] === robado, JSON.stringify(est));
      ok('robo: ana ya no tiene ese coche en la calle', enA[0] === 0 && enA[1] === 0 && enA[2] === 1, JSON.stringify(enA));
      await c.evaluate(() => { __sv.sim.exit(true); const p = __sv.p; p.x += 1; }); await esp(3000);
      { const q = await c.evaluate(rid => { const v = __sv.sim.loose.find(t => t.rid === rid); return v && [v.x, v.z]; }, robado); const d = await a.evaluate(([rid, q]) => { const v = __sv.sim.loose.find(t => t.rid === rid); return v && Math.hypot(v.x - q[0], v.z - q[1]); }, [robado, q]); ok('robo: al bajarse, ana ve el coche donde lo ha dejado', d < 3, String(d)); }
    } else ok('robo: habia un coche ajeno', false);
    // quien entra despues ve lo que ya esta roto
    await a.evaluate(() => { __sv.siniestros.destroz.aplica('prueba:1:2'); }); await esp(4000);
    ok('lo roto llega a los demas', await c.evaluate(() => __sv.siniestros.destroz.rotos.has('prueba:1:2')));
    // rato largo moviendose los dos: errores, memoria y consumo
    const medida = pg => pg.evaluate(() => ({ g: __sv.renderer.info.memory.geometries, t: __sv.renderer.info.memory.textures, heap: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6), coches: __sv.sim.traffic.length, gente: __sv.sim.peds.length, sueltos: __sv.sim.loose.length, ag: __sv.sim.agentes.length, fallos: localStorage.getItem('sv_error') }));
    if (SOAK) {
      const M = [await medida(a), await medida(c)]; log('antes', JSON.stringify(M));
      const fin = Date.now() + SOAK * 1000; let n = 0;
      while (Date.now() < fin) {
        n++; const sitios = [[-693, -35], [-900, 100], [-6560, 1300], [801, 497], [2500, -200], [-400, 200]]; const q = sitios[n % sitios.length];
        await ir(a, q[0], q[1]); await ir(c, q[0] + (n % 2 ? 25 : 500), q[1]); await esp(2500);
        for (const pg of [a, c]) await pg.evaluate(n => { const S = __sv.sim, p = __sv.p; p.derribado = 0; if (p.veh) S.exit(true); const car = S.traffic.find(t => Math.hypot(t.x - p.x, t.z - p.z) < 250); if (car && n % 3) { car.vacio = true; p.x = car.x + Math.cos(car.h) * 1.7; p.z = car.z - Math.sin(car.h) * 1.7; S.enter(); } dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true })); if (n % 4 === 1) __sv.juego.delito(3, { visto: true }); }, n);
        await esp(9000); for (const pg of [a, c]) await pg.evaluate(() => { dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true })); if (__sv.sim.p.hp < 30) __sv.p.hp = 100; });
        log('vuelta', n, JSON.stringify([await medida(a), await medida(c)]), 'errores', er.length);
      }
    }
    for (const pg of [a, c]) { const m = await pg.evaluate(() => { const S = __sv.sim, F = Number.isFinite; const L = [...S.traffic, ...S.loose, ...S.peds, ...S.agentes, ...S.boats, ...__sv.juego.pers.coches];
        const mal = L.filter(o => !F(o.x) || !F(o.z)).length, q = S.loose.filter(v => v.kind === 'car'); let enc = 0; q.forEach((v, i) => { if (q.slice(i + 1).some(w => Math.hypot(v.x - w.x, v.z - w.z) < 1)) enc++; }); return [mal, enc]; }); ok('nada sin posicion ni coches duplicados encima', !m[0] && !m[1], 'invalidos ' + m[0] + ', encimados ' + m[1]); }
    // explosiones en cadena al lado del otro jugador
    await ir(a, -693, -35); await ir(c, -670, -40); await esp(4000);
    for (const pg of [a, c]) { await pg.evaluate(() => { const S = __sv.sim, p = __sv.p; [...S.traffic, ...S.loose].filter(t => t.mesh && t.kind !== 'boat' && t.kind !== 'plane' && Math.hypot(t.x - p.x, t.z - p.z) < 120 && !t.quemado).slice(0, 5).forEach(t => __sv.siniestros.dano.explota(t)); }); await esp(2500); await pg.evaluate(() => { __sv.p.hp = 100; }); }
    const red = await c.evaluate(() => [__bytes, __max, __sv.cronometro.tiempo]); log('consumo: ' + Math.round(red[0] / Math.max(1, red[2]) / 100) / 10 + ' KB por segundo de juego, mensaje mayor ' + red[1]);
    ok('ningun mensaje pasa del tope del rele', red[1] < 8100, String(red[1]));
    for (const pg of [a, c]) { const e = await pg.evaluate(() => localStorage.getItem('sv_error')); ok('sin errores dentro del juego', !e, e || ''); }
    ok('sin errores de pagina', !er.length, [...new Set(er)].slice(0, 6).join('\n'));
  } catch (e) { mal++; log('FALLO', e.message, e.stack); }
  console.log([...new Set(er)].slice(0, 8).join('\n')); console.log('fallos:', mal); await b.close(); srv.kill(); process.exit(mal ? 1 : 0);
})();
