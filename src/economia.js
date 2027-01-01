import { azar } from './core/semilla.js';
// La vida cuesta dinero: agencias, concesionarios, bancos, gasolineras y talleres en sus sitios reales (datos abiertos),
// alquiler, hipoteca, recibos, seguros, carnets, empleos y negocios. Los nombres son reales; ofertas, precios y personal
// son del juego. Referencias (Salou 2026): venta ~2.500 €/m², alquiler de un piso ~800 €/mes. Para que se pueda jugar,
// en el juego la compra va a 1/10 y el alquiler a 1/4; un "mes" son 30 minutos jugando.
import NEGOCIOS from './negocios.json';

export const MES = 1800;
const M2 = 250, ALQ_M2 = 3.1;
const PISOS = [['Estudio', 35], ['Piso de dos habitaciones', 65], ['Ático', 110]];
const VEHICULOS = { coches: [['hatch', 'Utilitario', 1500, 'coche'], ['sedan', 'Berlina', 2400, 'coche'], ['suv', 'Todoterreno', 3200, 'coche'], ['van', 'Furgoneta', 2800, 'coche'], ['sport', 'Deportivo', 6500, 'coche']],
  motos: [['patin', 'Patinete eléctrico', 80, null], ['vespa', 'Vespa', 350, 'moto'], ['moto', 'Moto', 800, 'moto']], barcos: [['moto', 'Moto de agua', 1200, 'barco'], ['lancha', 'Lancha', 3500, 'barco'], ['velero', 'Velero', 5000, 'barco']] };
const SEGURO = { patin: 4, vespa: 12, moto: 20, hatch: 30, sedan: 38, suv: 48, van: 45, sport: 90 };
export const CARNETS = { moto: ['Carnet de moto', 180], coche: ['Carnet de coche', 300], taxi: ['Licencia de taxista', 220], barco: ['Titulín de navegación', 160], avion: ['Licencia de piloto', 1200] };
const EXAMEN = [ // pregunta, respuestas, la buena
  ['Tasa máxima de alcohol (aire espirado) para un conductor veterano', ['0,25 mg/l', '0,50 mg/l', '0,80 mg/l'], 0], ['Límite en una calle con un solo carril por sentido', ['30 km/h', '50 km/h', '60 km/h'], 0],
  ['En una rotonda tiene preferencia', ['quien entra', 'quien ya circula dentro', 'el vehículo más grande'], 1], ['¿Puede un patinete eléctrico ir por la acera?', ['Sí, despacio', 'No', 'Solo de noche'], 1],
  ['Saltarse un semáforo en rojo cuesta', ['4 puntos', '1 punto', 'ningún punto'], 0], ['Ante un control policial debes', ['dar la vuelta', 'detenerte', 'pasar despacio'], 1],
  ['En un barco es obligatorio', ['llevar chalecos', 'ir de blanco', 'nada'], 0], ['Con el semáforo en ámbar', ['se acelera', 'se para si se puede hacer con seguridad', 'se pasa siempre'], 1],
];
export const EMPLEOS = { inmo: ['Agente inmobiliario', 'Enseña un piso a un cliente', 26, 'coche'], taller: ['Mecánico', 'Recoge una pieza y tráela', 22, null], coches: ['Entregas del concesionario', 'Lleva un aviso a un cliente', 24, 'coche'], banco: ['Mensajero del banco', 'Entrega unos documentos', 18, null], gasolinera: ['Dependiente', 'Reparte un pedido de la tienda', 16, null] };
const BOTON = { inmo: 'Inmobiliaria', coches: 'Concesionario', motos: 'Tienda de motos', barcos: 'Náutica', banco: 'Banco', taller: 'Taller', gasolinera: 'Gasolinera' };
const HORARIO = { coches: [9, 20], motos: [9, 20], barcos: [9, 20], banco: [8, 15], taller: [8, 19] };
const ICONO = { inmo: ['#0e7a8a', '⌂'], coches: ['#3355c9', 'C'], motos: ['#7a4bc9', 'M'], barcos: ['#0a6fb5', '⚓'], banco: ['#5d6d2e', '€'], taller: ['#8a5a2b', '🔧'], gasolinera: ['#c0392b', '⛽'] };

export function creaEconomia(x) {
  const { E, sim, p, M, W, panel, toast, guarda, puerta, marcaIcono, ley, hogar, hogares, portal, encargo, reparar } = x;
  const eco = E.eco || (E.eco = {});
  eco.t ??= 0; eco.mes ??= 0; eco.casas ??= []; eco.alquiler ??= { eur: 60, impagos: 0 }; eco.carnets ??= {}; eco.veh ??= {}; eco.prestamo ??= 0; eco.xp ??= {}; eco.negocios ??= []; eco.gas ??= {}; eco.sinSeguro ??= [];
  eco.mercado ??= { ronda: 0, t: 0, indices: { 'Salou Centro': 1, 'Carles Buïgas': 1.08, 'Ponent': 1.03, 'Cap Salou': 1.15, 'Cambrils': 1.05, 'La Pineda': .98 } };
  const sitios = NEGOCIOS.map(([tipo, n, dir, px, pz]) => { const q = puerta(px, pz); return Math.hypot(q.x - px, q.z - pz) < 90 ? { ...q, tipo, n, dir } : null; }).filter(Boolean);
  for (const s of sitios) marcaIcono(s, ...ICONO[s.tipo]);

  const ESTADOS = [['a reformar', .82], ['bueno', 1], ['reformado', 1.16], ['lujo', 1.38]];
  const VISTAS = [['interior', .94], ['calle', 1], ['plaza', 1.06], ['mar', 1.24]];
  const barrioDe = (px, pz) => {
    const lon = px / 83916.68 + 1.14, lat = 41.0765 - pz / 111132;
    if (lon < 1.10) return 'Cambrils';
    if (lon > 1.17) return 'La Pineda';
    if (lon > 1.152) return 'Cap Salou';
    if (px > 420 && pz > 350 && pz < 780) return 'Carles Buïgas';
    return lon < 1.135 ? 'Ponent' : 'Salou Centro';
  };
  const indice = b => (eco.mercado.indices[b] || 1) * (x.politica?.().inmoK || 1);
  function rotaMercado(silencio = false, soloOfertas = false) {
    const r = azar.flujo('inmo')();
    eco.mercado.ronda = (eco.mercado.ronda || 0) + 1;
    if (soloOfertas) { ofertas.clear(); return; }
    let mayorBarrio = '', mayorDelta = 0;
    for (const b of Object.keys(eco.mercado.indices)) {
      const prev = eco.mercado.indices[b];
      const delta = (r - .46) * .12 + (azar.flujo('inmo')() - .5) * .1;
      const next = Math.max(.76, Math.min(1.44, +(prev + delta).toFixed(3)));
      eco.mercado.indices[b] = next;
      if (Math.abs(next - prev) > Math.abs(mayorDelta)) { mayorDelta = next - prev; mayorBarrio = b; }
    }
    ofertas.clear();
    if (!silencio && Math.abs(mayorDelta) >= .04) {
      x.noticias?.registra(mayorDelta > 0 ? 'mercado_sube' : 'mercado_baja', { barrio: mayorBarrio, pct: Math.round(Math.abs(mayorDelta) * 100) }, { enfriar: 90 });
    }
  }

  // ---- pisos: cada agencia ofrece inmuebles reales variados que rotan con el mercado
  const ofertas = new Map();
  function pisos(s) {
    const i = sitios.indexOf(s); if (ofertas.has(i)) return ofertas.get(i); const L = [];
    const ronda = eco.mercado.ronda || 0;
    const rn = (k) => { const v = Math.sin((i + 1) * 73.1 + ronda * 19.7 + k * 41.3) * 43758.5453; return v - Math.floor(v); };
    const TIPOS = [['Estudio', 35], ['Apartamento playa', 52], ['Piso familiar', 72], ['Ático con terraza', 105], ['Chalet adosado', 135], ['Loft junto al puerto', 60], ['Villa con piscina', 210]];
    for (let k = 0; k < 4; k++) for (let r = 25 + k * 34, t = 0; t < 40; t++) {
      const a = (i * 2.4 + ronda * .9 + k * 1.7 + t * .7) % 6.283, q = puerta(s.x + Math.cos(a) * (r + t * 5), s.z + Math.sin(a) * (r + t * 5));
      if (!q.pared || L.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 22)) continue;
      const b = M.inBuilding(q.pared.x + Math.sin(q.h) * .3, q.pared.z + Math.cos(q.h) * .3); if (b < 0 || M.hito.has(b)) continue;
      const via = M.nearRoad(q.x, q.z, 30, e => !!e.name), [tipo, m2] = TIPOS[(k + ronda) % TIPOS.length];
      const [estadoNom, estadoK] = ESTADOS[Math.floor(rn(k * 3 + 1) * ESTADOS.length)];
      const [vistasNom, vistasK] = VISTAS[Math.floor(rn(k * 3 + 2) * (M.H(q.x, q.z) < 6 ? 4 : 3))];
      const barrio = barrioDe(q.x, q.z);
      const mult = +(estadoK * vistasK * indice(barrio)).toFixed(3);
      L.push({ ...q, id: `${s.tipo}${i}:${ronda}:${k}`, tipoPiso: tipo, m2, barrio, estado: estadoNom, vistas: vistasNom, mult, ix: indice(barrio), calle: via ? M.names[via.e.name] : s.n, n: barrio }); break;
    }
    ofertas.set(i, L); return L;
  }
  // c.ix: indice del barrio cuando se puso precio (en partidas antiguas no esta: su valor se queda como estaba)
  const precio = c => { const ix = indice(c.barrio || barrioDe(c.x, c.z)); return Math.round(c.m2 * M2 * (c.mult ? c.mult * ix / (c.ix || ix) : ix)); };
  const renta = c => Math.round(c.m2 * ALQ_M2 * (c.mult || 1));
  function alta(c) { if (!hogares.some(h => h.id === c.id)) { const h = { ...c }; hogares.push(h); portal(h); } }
  for (const c of eco.casas) alta(c);
  const resumen = c => ({ id: c.id, x: c.x, z: c.z, h: c.h, pared: c.pared, calle: c.calle, n: c.n, m2: c.m2, tipoPiso: c.tipoPiso, barrio: c.barrio, estado: c.estado, vistas: c.vistas, mult: c.mult, ix: c.ix });

  // con hipoteca (30 % por delante) o al contado, sin deuda ni cuotas; los gastos son el 10 % en los dos casos
  function comprar(c, contado = false) {
    const pTot = precio(c), ahora = Math.round(pTot * (contado ? 1.1 : .3));
    if (E.dinero < ahora) return toast((contado ? 'Al contado' : 'Para la entrada y los gastos') + ' necesitas ' + ahora + ' €');
    if (!contado && E.deuda > 0) return toast('El banco no da hipotecas con deudas pendientes');
    E.dinero -= ahora; eco.casas.push({ ...resumen(c), regimen: 'propia', hipoteca: contado ? 0 : Math.round(pTot * .8), compraEur: pTot, impagos: 0 }); alta(c); guarda();
    x.noticias?.registra('casa_compra', { calle: c.calle, barrio: c.barrio || 'Salou', tipoPiso: c.tipoPiso, eur: pTot }, { enfriar: 10 });
    toast('¡Ya es tuyo! ' + c.calle + '. Las llaves, en el portal'); x.gps?.pon(c.x, c.z, 'Tu casa nueva', p); x.estrena?.(c);
  }
  // la ficha de una casa en la inmobiliaria: verla antes, comprarla o alquilarla
  function ficha(c, s) {
    const pr = precio(c), rt = renta(c), cuota = Math.round(pr * .8 / 36 + pr * .0024);
    panel(c.tipoPiso + ' · ' + c.calle, `${c.m2} m² en ${c.barrio} · ${c.estado} · vistas: ${c.vistas} · rentabilidad ${((rt * 12 / Math.max(1, pr)) * 100).toFixed(1)} % al año · tienes ${E.dinero} €`, [
      ['Ir a verla antes (está abierta)', () => { x.gps?.pon(c.x, c.z, c.tipoPiso, p); toast('Ruta marcada: busca el cartel de SE VENDE'); }],
      [`Comprar con hipoteca · ${Math.round(pr * .3)} € ahora y ~${cuota} €/mes`, () => comprar(c)], [`Comprar al contado · ${Math.round(pr * 1.1)} €, sin cuotas`, () => comprar(c, true)],
      [`Alquilar · ${rt} €/mes (más fianza)`, () => alquilar(c)], ['Volver', () => agencia(s)]]);
  }
  function alquilar(c) {
    if (E.dinero < renta(c) * 2) return toast('Mes y fianza: necesitas ' + renta(c) * 2 + ' €');
    E.dinero -= renta(c) * 2; eco.casas = eco.casas.filter(o => o.regimen !== 'alquiler'); eco.casas.push({ ...resumen(c), regimen: 'alquiler', eur: renta(c), impagos: 0 }); alta(c); guarda(); toast('Alquilado: ' + c.calle + ' · ' + renta(c) + ' €/mes');
  }
  function agencia(s) {
    const b = barrioDe(s.x, s.z), ix = indice(b), pct = Math.round((ix - 1) * 100);
    const trend = pct >= 0 ? `▲ +${pct}%` : `▼ ${pct}%`;
    const resumenBarrios = Object.entries(eco.mercado.indices).slice(0, 4).map(([k, v]) => `${k}: ${Math.round((v * (x.politica?.().inmoK || 1) - 1) * 100) >= 0 ? '+' : ''}${Math.round((v * (x.politica?.().inmoK || 1) - 1) * 100)}%`).join(' · ');
    panel(s.n, `Tienes ${E.dinero} € · ${b}: ${trend} · ${resumenBarrios}`, [
      ...pisos(s).map(c => { const mio = eco.casas.find(o => o.id === c.id); return [`🏠 ${c.tipoPiso} · ${c.m2} m² · ${c.calle} · ${precio(c)} €${mio ? ' · ' + (mio.regimen === 'alquiler' ? 'tu alquiler' : 'tuya') : ''}`, () => mio ? gestiona(mio) : ficha(c, s)]; }),
      ['Ver otras casas', () => { rotaMercado(true, true); agencia(s); }],
      ['Mis propiedades (' + eco.casas.length + ')', () => panel('Mis propiedades', eco.casas.length ? 'Gestiona, reforma o vende tus inmuebles' : 'Aún no tienes pisos propios', eco.casas.map(c => [`${c.tipoPiso} · ${c.calle} (${c.regimen}, ${precio(c)} €)`, () => gestiona(c)]))],
      ['Negocios en traspaso', () => negocios(s)], ['Trabajar aquí: ' + EMPLEOS.inmo[0], () => trabaja('inmo', s)]]);
  }
  function gestiona(c) {
    if (c.regimen === 'alquiler') return panel(c.calle, 'Alquiler de ' + c.eur + ' €/mes', [['Dejar el alquiler', () => { quitaCasa(c); toast('Has dejado el piso'); }]]);
    const val = precio(c), ventaNeto = Math.round(val * .93 - c.hipoteca);
    panel(c.calle, `Tuyo (${c.estado || 'bueno'}) · Valor actual ${val} € · Hipoteca ${c.hipoteca} €`, [
      [c.regimen === 'arrendada' ? 'Dejar de alquilarlo a otros' : 'Ponerlo en alquiler (cobras ' + Math.round(renta(c) * .9) + ' €/mes, más en verano)', () => { c.regimen = c.regimen === 'arrendada' ? 'propia' : 'arrendada'; guarda(); }],
      c.estado !== 'lujo' && ['Reformar inmueble · ' + Math.round(c.m2 * 45) + ' € (+20% valor)', () => { const cost = Math.round(c.m2 * 45); if (E.dinero < cost) return toast('Necesitas ' + cost + ' €'); E.dinero -= cost; c.estado = c.estado === 'a reformar' ? 'bueno' : c.estado === 'bueno' ? 'reformado' : 'lujo'; c.mult = +((c.mult || 1) * 1.2).toFixed(3); guarda(); toast('Reforma completada: valor actualizado a ' + precio(c) + ' €'); }],
      ['Vender por ' + ventaNeto + ' € netos', () => { E.dinero += Math.max(0, ventaNeto); x.noticias?.registra('casa_venta', { calle: c.calle, eur: val }, { enfriar: 10 }); quitaCasa(c); toast('Vendido por ' + val + ' €'); }]]);
  }
  function quitaCasa(c) { eco.casas.splice(eco.casas.indexOf(c), 1); const i = hogares.findIndex(h => h.id === c.id); if (i >= 0) hogares.splice(i, 1); guarda(); }
  function negocios(s) {
    const L = [['bar', 'Bar de barrio', 4000, 260], ['flota', 'Flota de patinetes de alquiler', 1500, 120], ['taxi', 'Segundo taxi con conductor', 3000, 200]];
    panel('Negocios en traspaso', 'Ingresan cada mes; en verano mucho más, en invierno puede haber pérdidas', L.map(([id, n, eur, base]) => { const mio = eco.negocios.find(o => o.id === id);
      return [n + (mio ? ' · tuyo: vender por ' + Math.round(eur * .7) + ' €' : ' · ' + eur + ' €'), () => { if (mio) { eco.negocios.splice(eco.negocios.indexOf(mio), 1); E.dinero += Math.round(eur * .7); } else if (E.dinero >= eur) { E.dinero -= eur; eco.negocios.push({ id, n, base }); } else return toast('No te llega'); guarda(); }]; }));
  }

  function concesionario(s) {
    const L = VEHICULOS[s.tipo];
    panel(s.n, 'Tienes ' + E.dinero + ' €', [
      ...L.map(([t, n, eur, carnet]) => { const barco = s.tipo === 'barcos', clave = (barco ? 'b:' : '') + t, mio = E.garaje.includes(clave);
        return [n + (mio ? ' · vender por ' + Math.round(eur * .6 * (1 - .7 * Math.min(1, eco.veh[clave] || 0))) + ' €' : ' · ' + eur + ' €'), () => {
          if (mio) { E.dinero += Math.round(eur * .6 * (1 - .7 * Math.min(1, eco.veh[clave] || 0))); E.garaje.splice(E.garaje.indexOf(clave), 1); delete eco.veh[clave]; guarda(); return toast('Vendido'); }
          if (carnet && !eco.carnets[carnet]) return toast('Antes necesitas: ' + CARNETS[carnet][0]);
          if (E.dinero < eur) return toast('No te llega: cuesta ' + eur + ' €');
          E.dinero -= eur; E.garaje.push(clave); guarda(); toast(n + (barco ? ' comprado: te espera en el agua, junto al puerto' : ' en tu garaje'));
          if (barco) x.botar(t);
        }]; }),
      ...Object.entries(CARNETS).filter(([k]) => s.tipo === 'barcos' ? k === 'barco' : s.tipo === 'motos' ? k === 'moto' : ['coche', 'taxi', 'avion'].includes(k)).map(([k, [n, eur]]) => [eco.carnets[k] ? n + ' ✓' : 'Sacarse: ' + n + ' · ' + eur + ' €', () => examen(k), !!eco.carnets[k]]),
      s.tipo === 'coches' && E.puntos < 12 && ['Curso para recuperar 6 puntos · 200 €', () => { if (eco.curso === eco.mes) return toast('Solo un curso al mes'); if (E.dinero < 200) return toast('No te llega'); E.dinero -= 200; E.puntos = Math.min(12, E.puntos + 6); eco.curso = eco.mes; guarda(); toast('Tienes ' + E.puntos + ' puntos'); }],
      EMPLEOS[s.tipo] && ['Trabajar aquí: ' + EMPLEOS[s.tipo][0], () => trabaja(s.tipo, s)]]);
  }
  function examen(k, i = 0, fallos = 0) {
    if (i === 0) { if (E.dinero < CARNETS[k][1]) return toast('La matrícula cuesta ' + CARNETS[k][1] + ' €'); E.dinero -= CARNETS[k][1]; guarda(); }
    if (i === 3) { if (fallos > 0) return toast('Suspendido: ' + fallos + ' fallos. Vuelve cuando quieras'); eco.carnets[k] = 1; if (k === 'coche') eco.carnets.moto = 1; E.puntos = Math.max(E.puntos, 8); guarda(); return toast('¡Aprobado! ' + CARNETS[k][0]); }
    const [q, r, buena] = EXAMEN[(Object.keys(CARNETS).indexOf(k) * 3 + i + eco.mes) % EXAMEN.length];
    panel('Examen · pregunta ' + (i + 1) + ' de 3', q, r.map((t, j) => [t, () => setTimeout(() => examen(k, i + 1, fallos + (j !== buena)), 60)]));
  }
  function banco(s) {
    panel(s.n, 'Efectivo ' + E.dinero + ' € · préstamo ' + eco.prestamo + ' € · deudas ' + E.deuda + ' €', [
      ...[500, 2000].map(n => ['Pedir préstamo de ' + n + ' €', () => { if (eco.prestamo > 0 || E.deuda > 0) return toast('Ya tienes deudas pendientes'); E.dinero += n; eco.prestamo = Math.round(n * 1.12); guarda(); toast('Préstamo concedido: devolverás ' + eco.prestamo + ' €'); }]),
      E.deuda > 0 && ['Pagar deudas', () => { const n = Math.min(E.dinero, E.deuda); E.dinero -= n; E.deuda -= n; guarda(); toast('Pagados ' + n + ' €'); }],
      eco.prestamo > 0 && ['Cancelar préstamo', () => { const n = Math.min(E.dinero, eco.prestamo); E.dinero -= n; eco.prestamo -= n; guarda(); }],
      ['Trabajar aquí: ' + EMPLEOS.banco[0], () => trabaja('banco', s)]]);
  }
  const miCoche = () => p.veh && p.mode === 'car' ? p.veh : sim.loose.find(v => v.kind === 'car' && Math.hypot(v.x - p.x, v.z - p.z) < 25);
  function taller(s) {
    const v = miCoche(), eur = v?.dano ? Math.round(30 + Math.min(1.2, v.dano) * 220) : 0;
    panel(s.n, v ? 'Vehículo: ' + Math.round(Math.min(1, v.dano || 0) * 100) + ' % de daños' : 'Trae el vehículo hasta la puerta', [
      ['Reparar · ' + eur + ' €', () => { if (E.dinero < eur) return toast('No te llega'); E.dinero -= eur; reparar(v); if (v.propio) delete eco.veh[v.propio]; guarda(); toast('Como nuevo'); }, !eur],
      ['Trabajar aquí: ' + EMPLEOS.taller[0], () => trabaja('taller', s)]]);
  }
  function gasolinera(s) {
    const v = miCoche(), falta = v && v.type !== 'patin' ? Math.round(100 - (v.gas ?? 100)) : 0, eur = Math.ceil(falta * (v && (v.type === 'moto' || v.type === 'vespa') ? .2 : .65));
    panel(s.n, v ? 'Depósito al ' + (100 - falta) + ' %' : 'Trae el vehículo hasta el surtidor', [
      ['Llenar · ' + eur + ' €', () => { if (E.dinero < eur) return toast('No te llega'); E.dinero -= eur; v.gas = 100; if (v.propio) eco.gas[v.propio] = 100; guarda(); toast('Depósito lleno'); }, !falta],
      ['Trabajar aquí: ' + EMPLEOS.gasolinera[0], () => trabaja('gasolinera', s)]]);
  }
  // empleos: cuanta mas experiencia, mejor pagado
  function trabaja(tipo, s) {
    const [n, que, base, carnet] = EMPLEOS[tipo];
    if (carnet && !eco.carnets[carnet]) return toast('Para este puesto piden ' + CARNETS[carnet][0].toLowerCase());
    if (tipo === 'inmo' && E.antecedentes) return toast('Con antecedentes no te cogen');
    const nivel = Math.min(4, Math.floor((eco.xp[tipo] || 0) / 4));
    encargo(n + ': ' + que.toLowerCase(), Math.round(base * (1 + nivel * .25) * temporada()), s, () => { eco.xp[tipo] = (eco.xp[tipo] || 0) + 1; if (eco.xp[tipo] % 4 === 0) toast('Ascenso como ' + n.toLowerCase()); });
  }
  // los meses van del 1 al 12; de junio a septiembre es temporada alta
  const mesNum = () => (eco.mes + 5) % 12 + 1, temporada = () => { const m = mesNum(); return m >= 6 && m <= 9 ? 1.35 : m === 12 || m <= 2 ? .8 : 1; };

  // ---- fin de mes: lo que se cobra y lo que se paga
  function liquida() {
    eco.mes++; let entra = 0, sale = 0; const avisos = [], alta_ = temporada();
    rotaMercado(false);
    const paga = n => { n = Math.round(n); if (E.dinero >= n) { E.dinero -= n; sale += n; return true; } E.deuda += n; return false; };
    if (!eco.casas.some(c => c.regimen === 'alquiler' || c.regimen === 'propia')) { // la habitacion del principio
      if (paga(eco.alquiler.eur)) eco.alquiler.impagos = 0; else { eco.alquiler.impagos++; avisos.push('No has pagado la habitación'); }
    }
    for (const c of [...eco.casas]) {
      if (c.regimen === 'alquiler') { if (paga(c.eur + 10)) c.impagos = 0; else if (++c.impagos >= 2) { quitaCasa(c); avisos.push('Desahucio en ' + c.calle); } else avisos.push('Alquiler impagado'); continue; }
      if (c.regimen === 'arrendada') { const n = Math.round(renta(c) * .9 * (alta_ > 1 ? 1.6 : 1)); E.dinero += n; entra += n; }
      const cuota = Math.min(c.hipoteca, Math.round(precio(c) * .8 / 36 + c.hipoteca * .003));
      if (cuota) { if (paga(cuota)) { c.hipoteca = Math.max(0, c.hipoteca - Math.round(precio(c) * .8 / 36)); c.impagos = 0; } else if (++c.impagos >= 3) { quitaCasa(c); avisos.push('El banco se queda ' + c.calle); continue; } }
      paga(precio(c) * .0008 + (c.regimen === 'arrendada' ? 0 : 12)); // IBI, comunidad y suministros
    }
    eco.sinSeguro = E.garaje.filter(t => SEGURO[t] && !paga(SEGURO[t])); if (eco.sinSeguro.length) avisos.push('Sin seguro: no puedes sacar esos vehículos');
    if (eco.mes % 12 === 0) for (const t of E.garaje) if (SEGURO[t] && t !== 'patin') paga(45); // ITV anual
    if (eco.prestamo) { const n = Math.min(eco.prestamo, Math.max(60, Math.round(eco.prestamo / 8))); if (paga(n)) eco.prestamo -= n; else eco.prestamo -= n; }
    for (const q of eco.negocios) { const n = Math.round(q.base * (alta_ > 1 ? 1.5 : alta_ < 1 ? .35 : 1) * (.7 + azar.flujo('economia')() * .6) - q.base * .35); if (n >= 0) { E.dinero += n; entra += n; } else paga(-n); }
    guarda();
    toast('Fin de mes: ingresos ' + entra + ' €, pagos ' + sale + ' €' + (avisos.length ? ' · ' + avisos[0] : '') + (E.deuda ? ' · debes ' + E.deuda + ' €' : ''));
  }

  const abierto = t => { const h = HORARIO[t], ahora = sim.hora ?? 12; return !h || ahora >= h[0] && ahora < h[1]; };
  let xa = p.x, za = p.z, aviso = 0, mira = 0; const carteles = new Map(); // id de la oferta -> { c, s, quita }
  // las casas en venta de la inmobiliaria mas cercana tienen su cartel en la puerta, y se pueden visitar
  function ponCarteles() {
    const s = sitios.filter(q => q.tipo === 'inmo').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], L = s ? pisos(s).filter(c => !eco.casas.some(o => o.id === c.id) && Math.hypot(c.x - p.x, c.z - p.z) < 260) : [];
    for (const [id, q] of carteles) if (!L.some(c => c.id === id)) { q.quita(); carteles.delete(id); }
    for (const c of L) if (!carteles.has(c.id)) carteles.set(c.id, { c, s, quita: x.cartel?.(c) || (() => {}) });
  }
  return {
    sitios, eco, carnet: k => !!eco.carnets[k], temporada, liquida, pisos, comprar, alquilar, examen, trabaja, rotaMercado,
    carteles, agencia, inmobiliaria: () => sitios.filter(q => q.tipo === 'inmo').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0],
    contexto(prueba, a) {
      for (const { c, s } of carteles.values()) if (Math.abs(c.x - p.x) < 4 && Math.abs(c.z - p.z) < 4) prueba(a(c), 3, 'Casa en venta', () => panel(c.tipoPiso + ' · ' + c.calle, `${c.m2} m² · ${precio(c)} € · la vende ${s.n}`, [['Entrar a verla', () => x.entra?.(c)], ['Ir a la inmobiliaria a comprarla', () => { x.gps?.pon(s.x, s.z, s.n, p); toast('Ruta marcada: ' + s.n); }]]));
      for (const s of sitios) if (Math.abs(s.x - p.x) < 5 && Math.abs(s.z - p.z) < 5) prueba(a(s), 3.8, BOTON[s.tipo], () => !abierto(s.tipo) ? toast(s.n + ' está cerrado · horario de ' + HORARIO[s.tipo].join(' a ') + ' h') : s.tipo === 'inmo' ? agencia(s) : VEHICULOS[s.tipo] ? concesionario(s) : s.tipo === 'banco' ? banco(s) : s.tipo === 'taller' ? taller(s) : gasolinera(s)); },
    // ¿puede entrar en este portal? (la habitacion se cierra con dos meses sin pagar)
    abierta(h) { if (h !== hogar || eco.alquiler.impagos < 2) return true; if (E.dinero >= eco.alquiler.eur * 2) { E.dinero -= eco.alquiler.eur * 2; eco.alquiler.impagos = 0; guarda(); toast('Has pagado los atrasos'); return true; } toast('Cerradura cambiada: debes ' + eco.alquiler.eur * 2 + ' € de atrasos'); return false; },
    paso(dt) {
      eco.t += dt; if (eco.t >= MES) { eco.t -= MES; liquida(); }
      if ((mira -= dt) < 0) { mira = 3; ponCarteles(); }
      eco.mercado.t = (eco.mercado.t || 0) + dt;
      if (eco.mercado.t >= 240) { eco.mercado.t = 0; rotaMercado(false); }
      // gasolina: se gasta con la distancia; sin ella el motor no tira
      const v = p.veh;
      if (p.mode === 'car' && v && v.type !== 'patin' && !v.viaje) {
        const d = Math.min(60, Math.hypot(p.x - xa, p.z - za)); v.gas = Math.max(0, (v.gas ?? (v.propio ? eco.gas[v.propio] ?? 100 : 45 + azar.flujo('economia')() * 55)) - d / 250);
        if (v.propio) eco.gas[v.propio] = v.gas;
        if (v.gas <= 0) { p.v *= Math.max(0, 1 - dt * 1.5); if ((aviso -= dt) < 0) { aviso = 20; toast('Sin gasolina'); } } else if (v.gas < 12 && (aviso -= dt) < 0) { aviso = 60; toast('Queda poca gasolina'); }
      }
      xa = p.x; za = p.z;
    },
  };
}
