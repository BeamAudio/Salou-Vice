import { creaAfluencia, eligePonderado } from './afluencia.js';
import { ahoraS } from './core/reloj.js';
import { creaAccidentes, solapa } from './accidentes.js';
import { creaSubida } from './subida.js';
import { creaSueltas } from './sueltas.js';
import { PLAZAS, DURA, objetivos, clase, claseQ } from './fisica/subirse.js';
import { creaAgarre } from './agarre.js';
import { creaForcejeo } from './forcejeo.js';
import { creaFigurantes, objetivo } from './figurantes.js';
import { creaPosado } from './fisica/subirse.js';
import { encarnado } from './fisica/ligero.js';
import { creaMente } from './mente.js';
import { creaAgenda } from './agenda.js';
import { CLIMA } from './tiempo.js';
import { limiteDe, crucero } from './limite.js';
import { creaAndante } from './fisica/paso.js';
import { persona } from './caracter.js';
import { CARRIL } from './carril.js';
import { azar } from './core/semilla.js';
// Jugador, fisica de vehiculos, trafico, peatones, barcos y avion de linea
import * as THREE from 'three';
import { libres } from './barcos.js';
import { boatGeo, BOATS } from './models.js';
import { carGeo, geoVeh, pieza, ejes, meta, CARCOL, CARTYPES, FISICA, esMoto, matKart, ponPuerta, cierraPuertas, preparaPuertas, ponTaxi, BLANCO_TAXI } from './flota.js';
import { Crowd, stride } from './people.js';
import { DRIVE, hash } from './map.js';
import { creaRed } from './red.js';
import { creaTrafico } from './trafico.js';
import { creaLuces } from './luces.js';
import { creaDeporte } from './deporte.js';
import { creaPlaya } from './playa.js';
import { pasoPeatones, acompanantes } from './peatones.js';
import { dentroLimite } from './world/limites.js';
const rnd = () => azar.flujo('sim')(), TAU = Math.PI * 2;
// reparto del trafico: sobre todo turismos, y muchas motos como en cualquier pueblo de costa
const REPARTO = [['sedan', .21], ['hatch', .48], ['suv', .68], ['van', .77], ['sport', .81], ['moto', .86], ['vespa', .94], ['patin', 1]];
const COLBICI = ['#1f5f8a', '#a5281f', '#22262b', '#2f6b4a', '#e2e0d8'];
const tipoCalle = () => { const r = rnd(); return REPARTO.find(t => r < t[1])[0]; };
const avionGeo = (type, acento, lod = 0) => geoVeh(type === 'big' ? 'big' : 'small', '#eef0f1', lod, acento);
// el mismo coche aparcado se llama igual en todos los equipos
const ridAparcado = q => 'q' + Math.round(q.x * 2) + ',' + Math.round(q.z * 2);
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

const esDos = t => esMoto(t) || t === 'bici' || t === 'patin', _caida = new THREE.Vector3();
export class Sim {
  constructor(scene, M, W) {
    this.scene = scene; this.M = M; this.W = W;
    this.crowd = new Crowd(scene, matchMedia('(pointer: coarse)').matches ? 128 : 340, W.uUltra);
    this.traffic = []; this.peds = []; this.boats = []; this.loose = [];
    this.p = { mode: 'foot', x: 0, y: 2, z: 0, h: 0, v: 0, vx: 0, vz: 0, vy: 0, phase: 0, hp: 100, veh: null, pitch: 0, roll: 0, thr: 0, look: (rnd() * 9999) | 0, swim: false };
    this.maxCars = 30; this.maxPeds = 55; this.obstaculos = [];
    this.red = creaRed(M); this.agentes = []; this.agarre = creaAgarre(this); this.forcejeo = creaForcejeo(this); this.cuerpoDe = creaFigurantes(this); this.subida = creaSubida(this); this.zonas = creaAfluencia(M); this.accidentes = creaAccidentes(this); this.piezas = creaSueltas(this, scene); this.mente = creaMente(this, { dice: (c, t) => this.dice?.(c, t), lluvia: () => CLIMA.lluvia }); this.agenda = creaAgenda(this); this.trafico = creaTrafico(M, this.red); this.saltos = 0; this.luces = creaLuces(scene, M, this.red); this.deporte = creaDeporte(scene, M, this); this.playa = creaPlaya(scene, M, this, this.deporte); this.porTramo = new Map(); this.andando = new Map();
    // intermitentes y luces de emergencia ambar en un solo draw call (InstancedMesh)
    this.intermitentes = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, .10, .20), new THREE.MeshBasicMaterial({ color: 0xff9b18, toneMapped: false }), 128);
    this.intermitentes.count = 0; this.intermitentes.frustumCulled = false; scene.add(this.intermitentes);
    this._indObj = new THREE.Object3D();
    this.parkedBoats(); this.airport();
    this.loose.forEach((v, i) => { v.rid = 'i' + i; v.k = 0; }); // los de salida son los mismos en todos los equipos
  }
  mesh(geo, mat, beam, blob = false) {
    const m = new THREE.Mesh(geo, mat || this.W.m.car); m.castShadow = true; m.rotation.order = 'YXZ'; this.scene.add(m);
    if (beam) { const b = new THREE.Mesh(this.beamGeo || (this.beamGeo = new THREE.PlaneGeometry(6, 11).rotateX(-Math.PI / 2)), this.W.m.beam); b.position.set(0, .08, 7.4); if (beam === 2) b.scale.set(.55, 1, .7), b.position.z = 5; m.add(b); }
    if (blob && this.W.carShGeo && this.W.m.carSh) { const sh = new THREE.Mesh(this.W.carShGeo, this.W.m.carSh); sh.visible = !!this.bajo; m.userData.blob = sh; m.add(sh); }
    return m;
  }
  mallaTrafico(c) { const m = this.mesh(carGeo(c.type, c.color), c.type === 'bici' ? matKart() : null, c.type === 'bici' ? 0 : esMoto(c.type) ? 2 : 1, c.type !== 'bici' && !esMoto(c.type)); if (c.taxi) ponTaxi(m, c.type, c.look % 3 > 0); return m; }
  mallaBarco(type) { return this.mesh(boatGeo(type), this.W.m.boat); }
  vehicle(kind, type, color, x, z, h) {
    const geo = kind === 'car' ? carGeo(type, color) : kind === 'boat' ? boatGeo(type) : avionGeo(type, color);
    const v = { kind, type, color, x, z, y: kind === 'boat' ? 0 : this.M.H(x, z), h, mesh: this.mesh(geo, kind === 'boat' ? this.W.m.boat : type === 'kart' || type === 'bici' ? matKart() : null, kind !== 'car' || type === 'patin' || type === 'kart' || type === 'bici' ? 0 : esMoto(type) ? 2 : 1, kind === 'car' && !esMoto(type) && type !== 'kart' && type !== 'bici') };
    if (kind === 'plane' && type !== 'big') { const H = meta('small').helice, e = v.helice = new THREE.Mesh(pieza('helice'), this.W.m.car); e.position.set(0, H[1], H[0]); v.mesh.add(e); }
    v.mesh.position.set(x, v.y, z); v.mesh.rotation.y = h; this.loose.push(v); return v;
  }
  parkedBoats() { // unos cuantos de los amarrados se pueden coger; ademas, motos de agua a la entrada
    libres.forEach((b, i) => this.vehicle('boat', i % 3 === 1 ? 'velero' : 'lancha', '', b[0] / 10 + Math.sin(b[2] / 100) * .9, b[1] / 10 + Math.cos(b[2] / 100) * .9, b[2] / 100));
    for (const [mx, mz] of [[-6560, 1440], [-745, 345]]) for (let t = 0, got = 0; t < 400 && got < 3; t++) { const x = mx + (hash(t + mx) - .5) * 70, z = mz + (hash(t * 2.7 + mz) - .5) * 30; if (this.M.H(x, z) > -1.2 || this.loose.some(b => Math.hypot(b.x - x, b.z - z) < 11)) continue; this.vehicle('boat', 'moto', '', x, z, hash(t) * 6); got++; }
  }
  airport() {
    const W = this.W, rw = W.runway; if (!rw) return;
    const ap = [...W.aprons].sort((a, b) => b.a - a.a)[0];
    this.apron = ap;
    if (ap) {
      const h = Math.atan2(rw.dx, rw.dz) + Math.PI / 2;
      let k = 0;
      for (let o = -200; o <= 200 && k < 4; o += 55) {
        const x = ap.x + rw.dx * o, z = ap.z + rw.dz * o;
        if (!inside(x, z, ap.p)) continue;
        const m = this.mesh(avionGeo('big', ['#f07a22', '#1f74c4', '#2f9b57', '#c93a5e'][k++], 1)); m.position.set(x, this.M.H(x, z), z); m.rotation.y = h;
      }
      this.vehicle('plane', 'small', '#f07a22', ap.x, ap.z + 30, Math.atan2(rw.dx, rw.dz));
    }
    this.vehicle('plane', 'small', '#1f74c4', rw.ax + rw.dx * 60, rw.az + rw.dz * 60, Math.atan2(rw.dx, rw.dz));
    // avion de linea en circuito
    const P = (s, o, y) => new THREE.Vector3(rw.ax + rw.dx * s - rw.dz * o, y + 2, rw.az + rw.dz * s + rw.dx * o);
    const L = rw.len;
    this.circuit = new THREE.CatmullRomCurve3([P(50, 0, 0), P(350, 0, 0), P(800, 0, 0), P(L * .75, 0, 8), P(L + 500, 0, 110), P(L + 1400, -500, 240), P(L + 900, -1700, 320), P(L / 2, -2000, 330), P(-1100, -1700, 260), P(-1700, -600, 160), P(-900, 0, 80), P(-250, 0, 18)], true, 'centripetal');
    this.airliner = this.mesh(avionGeo('big', '#d9352c')); this.airT = 0;
  }
  // ------------------------------------------------------------- trafico
  spawnOnRoad(px, pz, dmin, dmax, filter) {
    for (let t = 0; t < 8; t++) {
      const a = rnd() * TAU, d = dmin + rnd() * (dmax - dmin), r = this.M.nearRoad(px + Math.cos(a) * d, pz + Math.sin(a) * d, 40, filter);
      if (r && r.e.len > 8) return r;
    }
    return null;
  }
  // ---- fisica: el coche del jugador. Los mandos van al cuerpo rigido; posicion e inclinacion salen de el
  conducirFisico(inp, dt = 1 / 60) {
    const p = this.p, v = p.veh, M = this.M;
    if (v.fis && Math.hypot(p.x - v.visto.x, p.z - v.visto.z) > 3) { this.fis.quitaCoche(v.fis); v.fis = null; } // teletransporte o reaparicion
    if (!v.fis) { v.fis = this.fis.coche(v.kind === 'boat' && v.type === 'moto' ? 'acuatica' : v.type, p.x, p.z, p.h, p.v || 0, p.y); v.seco = { x: p.x, z: p.z }; if (p.mode === 'plane') v.fis.potencia = p.thr || 0; }
    else {
      const e = v.fis.estado(), antes = Math.hypot(p.vx, p.vz), caia = p.vy || 0;
      Object.assign(p, { x: e.x, y: e.y, z: e.z, h: e.h, pitch: e.pitch, roll: e.roll, vx: e.vx, vz: e.vz, v: e.v });
      p.vy = e.vy;
      if (antes - Math.hypot(e.vx, e.vz) > 3) this.bump = true;
      if (p.mode === 'plane') {
        p.thr = v.fis.potencia; p.v = Math.hypot(e.vx, e.vy, e.vz);
        // golpe fuerte contra el suelo, el agua o un edificio
        if ((caia < -13 && e.vy > caia + 8) || antes - Math.hypot(e.vx, e.vz) > 14 || (p.y < .2 && M.H(p.x, p.z) < -.3)) this.crash = true;
      } else if (p.mode === 'car' && M.H(p.x, p.z) < -.5 && this.W.groundY(p.x, p.z) < 0) { this.fis.quitaCoche(v.fis); p.x = v.seco.x; p.z = v.seco.z; p.v = p.vx = p.vz = 0; v.fis = this.fis.coche(v.type, p.x, p.z, p.h + Math.PI, 0, p.y); p.h += Math.PI; } // al agua no
      else if (p.mode === 'car' && M.H(p.x, p.z) > 0) v.seco = { x: p.x, z: p.z };
    }
    v.visto = { x: p.x, z: p.z };
    const m = v.fis.mandos;
    let gas = Math.max(inp.gas ? 1 : 0, inp.y > .3 ? inp.y : 0), freno = Math.max(inp.brake ? 1 : 0, inp.y < -.5 ? 1 : 0);
    // crucero al limite de la via: va solo; frenar (o subir a un avion) lo quita
    this.limite = null;
    if (p.mode === 'car' && !v.viaje && v.type !== 'kart') {
      const r = M.nearRoad(p.x, p.z, 14, e => e.cls < 10); this.limite = r ? limiteDe(r.e.cls, M.urban(p.x, p.z)) : this.ultimoLimite || 30; this.ultimoLimite = this.limite;
      if (this.crucero && freno) this.crucero = false;
      if (this.crucero && !gas) ({ gas, freno } = crucero(p.v, this.limite / 3.6)); else if (this.crucero && p.v > this.limite / 3.6) gas = 0;
    }
    // los pedales entran poco a poco (una tecla es todo o nada): sin tirones al arrancar ni frenazos secos
    const hacia = (a, b, sube) => a + Math.max(-6 * dt, Math.min(sube * dt, b - a));
    v.pedal = hacia(v.pedal || 0, gas, 1.25); v.pisa = hacia(v.pisa || 0, freno, 2.2); m.gas = v.pedal; m.freno = v.pisa;
    if (p.mode === 'plane') { m.gas = inp.gas ? 1 : 0; m.freno = inp.brake ? 1 : 0; m.cabeceo = inp.y; } // palanca: adelante baja el morro
    // el volante lo llevan unas manos: se gira a su ritmo (mas lento deprisa), se suelta mas rapido de lo que se mete y no salta
    { const q = -inp.x, a = v.vol || 0, rap = Math.abs(p.v || 0), mete = p.mode === 'plane' ? 2.2 : (esMoto(v.type) ? 3.4 : 3.1) / (1 + rap / 28), vuelve = 4.2 / (1 + rap / 45), suave = Math.sign(q) === Math.sign(a) && Math.abs(q) > Math.abs(a) ? mete : vuelve, d = q - a, k = Math.max(.18, Math.min(1, Math.abs(d) * 1.6)); v.vol = a + Math.max(-suave * k * dt, Math.min(suave * k * dt, d)); if (Math.abs(v.vol) < .003 && !q) v.vol = 0; }
    m.giro = v.vol; m.mano = !!inp.jump; m.dano = v.dano || 0; m.desvio = v.desvio || 0;
    const alto = v.type === 'bus' ? 1.05 : v.type === 'bomberos' || v.type === 'ambulancia' || v.type === 'grua' ? .92 : v.type === 'suv' || v.type === 'van' ? .78 : v.type === 'sport' || v.type === 'kart' ? .42 : .55;
    // motos y patinetes de otros no tienen cuerpo: si se les embiste, salen despedidos; coches sin fisica absorben parte del impulso
    const tirados = [];
    for (const c of this.traffic) if (esDos(c.type) && Math.abs(p.v) > 3.5 && this.toca_(c, p)) tirados.push(c); else if (!c.fis && Math.abs(c.x - p.x) < 6 && Math.abs(c.z - p.z) < 6) {
      const sp = solapa({ x: p.x, z: p.z, h: p.h, type: v.type }, c, .04);
      if (!sp) continue;
      if (Math.abs(p.v) > 3.5 && esMoto(c.type)) { tirados.push(c); continue; }
      const pv = Math.hypot(p.vx, p.vz), sep = Math.min(2.2, sp.prof);
      if (M.inBuilding(c.x + sp.n[0] * sep, c.z + sp.n[1] * sep) < 0) { c.x += sp.n[0] * sep; c.z += sp.n[1] * sep; }
      if (pv > 1.2) {
        c.averiado = Math.max(c.averiado || 0, 7);
        c.v *= Math.max(0, .45 - pv * .025);
        const m = v.fis.masa || 1300, imp = m * Math.min(5.0, pv * .38);
        v.fis.cuerpo?.applyImpulse?.({ x: -sp.n[0] * imp, y: 0, z: -sp.n[1] * imp }, true);
        if (pv > 4.5) this.golpeCoche?.(c, Math.min(.55, pv / 34), sp.n[0], sp.n[1]);
        this.bump = true;
      }
    }
    for (const c of tirados) this.tiraMoto(c, p.vx, p.vz);
    for (const c of this.peds) if (!c.down && Math.abs(p.v) > 2 && this.toca_(c, p)) {
      const d = (c.x - p.x) * p.vx + (c.z - p.z) * p.vz;
      if (d > 0) { c.down = true; c.gone = 0; c.fueJugador = true; c.golpe = { x: p.vx, z: p.vz, alto, fuerte: Math.abs(p.v) > 3.5 }; this.atropellos = (this.atropellos || 0) + 1; this.mente.pasa('atropello', c.x, c.z, true); }
    }
  }
  // embestir a un motorista o a un ciclista: el sale despedido con su cuerpo y la moto se queda tumbada
  tiraMoto(c, vx, vz) {
    this.scene.remove(c.mesh); const i = this.traffic.indexOf(c); if (i >= 0) this.traffic.splice(i, 1);
    if (c.fis) { this.fis?.quitaCoche(c.fis); c.fis = null; } const r = Math.hypot(vx, vz), v = this.vehicle('car', c.type, c.color, c.x + vx * .05, c.z + vz * .05, c.h); v.rid = c.rid; v.k = (c.k || 0) + 1; v.mesh.position.x += vx / (r || 1) * .9; v.mesh.position.z += vz / (r || 1) * .9; this.lanzaMoto(v, { x: vx * 1.12, y: Math.min(6.5, 2 + r * .24), z: vz * 1.12 }, (Math.cos(c.h) * vx - Math.sin(c.h) * vz) / (r || 1));
    this.peds.push({ x: c.x, z: c.z, h: c.h, look: c.look, phase: 0, v: 1.3, gone: 0, down: true, fueJugador: true, dueno: v, golpe: { x: vx * .8, z: vz * .8, up: Math.min(5, 1 + r * .2), parte: 'pecho', fuerte: true } });
    this.bump = true; this.atropellos = (this.atropellos || 0) + 1; this.mente.pasa('atropello', c.x, c.z, true);
  }
  // una moto o una bici que sale volando: es un cuerpo con su masa, da vueltas, rebota y se queda donde caiga. lado: de donde viene el golpe (-1..1)
  lanzaMoto(v, vel, lado = 0) {
    const F = this.fis; if (v.fis) { F?.quitaCoche(v.fis); v.fis = null; } v.golpeable = v.suelto = false; v.calma = null; v.salto = 0; v.tumbada = true;
    if (!F?.pieza) { v.mesh.rotation.z = 1.35; v.mesh.position.y += .22; return; } const m = v.mesh.position, q = v.mesh.quaternion, r = Math.hypot(vel.x, vel.z), ax = vel.z / (r || 1), az = -vel.x / (r || 1), w = Math.min(9, 1.5 + r * .42);
    const c = F.pieza({ x: m.x, y: m.y + .8, z: m.z, q: { x: q.x, y: q.y, z: q.z, w: q.w }, medio: [.2, .42, v.type === 'moto' ? .95 : .8], masa: { moto: 190, vespa: 115, bici: 16, patin: 14 }[v.type] || 120, vel, giro: { x: ax * w, y: (lado || .4) * 2.6, z: az * w } }); v.vuela = { c, t: 0 }; (this.volando ||= []).push(v);
  }
  pasoVolando(dt) {
    const L = this.volando; if (!L?.length) return; for (let i = L.length - 1; i >= 0; i--) { const v = L[i], o = v.vuela, c = o.c, q = c.rotation(), t = c.translation(), l = c.linvel(); o.t += dt; const quieto = Math.hypot(l.x, l.y, l.z) < .12; o.q = quieto ? (o.q || 0) + dt : 0;
      _caida.set(0, -.55, 0).applyQuaternion(v.mesh.quaternion.set(q.x, q.y, q.z, q.w)); v.mesh.position.set(t.x + _caida.x, t.y + _caida.y, t.z + _caida.z); v.x = t.x; v.z = t.z; _caida.set(0, 0, 1).applyQuaternion(v.mesh.quaternion); if (Math.hypot(_caida.x, _caida.z) > .2) v.h = Math.atan2(_caida.x, _caida.z);
      if (!this.loose.includes(v) || o.q > .5 || o.t > 14 || Math.hypot(t.x - this.p.x, t.z - this.p.z) > 110) { this.fis.quitaPieza(c); v.vuela = null; L.splice(i, 1); } }
  }
  // choque brutal: el conductor del otro coche sale por la puerta y el coche se queda vacio y averiado
  echaConductor(c, vx, vz) {
    c.vacio = true; c.averiado = Math.max(c.averiado || 0, 120); const sx = Math.cos(c.h), sz = -Math.sin(c.h);
    this.peds.push({ x: c.x + sx * 1.4, z: c.z + sz * 1.4, h: c.h, look: c.look, phase: 0, v: 1.3, gone: 0, down: true, fueJugador: true, golpe: { x: vx + sx * 3, z: vz + sz * 3, parte: 'pecho', fuerte: true } });
  }
  // gente que no es peaton (deportistas, bandas en patin, agentes del radar): tambien cae si la atropellas. Devuelve true
  // mientras esta en el suelo, y entonces quien la dibuja no la dibuja
  figura(o, x, z, h, look, beach = 0) {
    const p = this.p, q = o.caido;
    if (q) { if (this.peds.includes(q) && (q.down || q.muneco)) return true; const i = this.peds.indexOf(q); if (i >= 0) { if (q.cuerpo) { this.fis?.quitaMuneco(q.cuerpo); this.cuerpos_ = this.cuerpos_.filter(c => c !== q); } this.peds.splice(i, 1); } o.caido = null; return false; }
    // atropellado, o arrollado a la carrera
    const coche = p.veh && p.mode === 'car' && Math.abs(p.v) >= 3 && this.toca_({ x, z }, p), placaje = !coche && p.mode === 'foot' && p.v > 3.4 && Math.hypot(x - p.x, z - p.z) < .75;
    if (!coche && !placaje) return false;
    const vx = coche ? p.vx : Math.sin(p.h) * p.v * .8, vz = coche ? p.vz : Math.cos(p.h) * p.v * .8;
    o.caido = { x, z, h, look, beach, phase: 0, v: 0, gone: 0, down: true, fueJugador: true, golpe: { x: vx, z: vz, fuerte: true } }; this.peds.push(o.caido); if (coche) { this.atropellos = (this.atropellos || 0) + 1; this.mente.pasa('atropello', x, z, true); } else this.mente.pasa('golpe', x, z, true); return true;
  }
  // tecla R: un coche volcado o encajado se vuelve a posar sobre sus ruedas
  enderezar() {
    const p = this.p, v = p.veh;
    if (p.mode !== 'car' || !v?.fis || Math.abs(p.v) > 3) return false;
    this.fis.quitaCoche(v.fis); v.fis = null; p.v = p.vx = p.vz = p.pitch = p.roll = 0; p.y = this.W.groundY(p.x, p.z, p.h, p.y);
    return true;
  }
  despiertaAparcado(ch, q, vx = 0, vz = 0) {
    const F = this.fis; if (!F || !ch?.parked?.includes(q) || !F.admite(q.type) || F.libres().coches < 1) return null;
    this.W.takeParked(ch, q);
    const v = this.vehicle('car', q.type, q.color, q.x, q.z, q.h); v.rid = ridAparcado(q); v.k = 0;
    v.golpeable = true; if (q.y !== undefined) v.mesh.position.y = q.y;
    v.fis = F.coche(q.type, q.x, q.z, q.h, 0, v.mesh.position.y);
    if (Math.hypot(vx, vz) > 1.2) v.fis.lanza(vx * .28, .25, vz * .28);
    return v;
  }
  // los coches a menos de CERCA metros pasan a ser cuerpos; al alejarse vuelven a moverse por su carril
  fisicaTrafico() {
    const F = this.fis, p = this.p; if (!F) return;
    if (p.veh?.fis && p.mode === 'foot') { F.quitaCoche(p.veh.fis); p.veh.fis = null; }
    for (const v of this.loose) if (v.fis && v !== p.veh && !v.golpeable) { F.quitaCoche(v.fis); v.fis = null; }
    // aparcados: al acercarte en coche pasan de adorno a coche de verdad, con su masa
    if (p.mode === 'car' && p.veh && Math.abs(p.v) > 2.5 && F.libres().coches > 1) {
      // solo los que estan en tu camino: despertar toda la calle al pasar deprisa dejaba sin cuerpo al trafico
      const d = 5 + Math.abs(p.v) * .5, sg = Math.sign(p.v), fx = Math.sin(p.h) * sg, fz = Math.cos(p.h) * sg, ax = p.x + fx * d * .6, az = p.z + fz * d * .6;
      for (const ch of this.W.near(ax, az)) for (const q of ch.parked) if (F.admite(q.type) && F.libres().coches > 1 && (q.x - p.x) * fx + (q.z - p.z) * fz > 3 && (q.x - p.x) * fx + (q.z - p.z) * fz < d && Math.abs((q.x - p.x) * fz - (q.z - p.z) * fx) < 3.2 && Math.hypot(q.x - p.x, q.z - p.z) > 3.6) {
        this.W.takeParked(ch, q); const v = this.vehicle('car', q.type, q.color, q.x, q.z, q.h); v.rid = ridAparcado(q); v.k = 0; v.golpeable = true; if (q.y !== undefined) v.mesh.position.y = q.y; v.calma = { x: q.x, z: q.z, y: v.mesh.position.y }; v.fis = F.coche(q.type, q.x, q.z, q.h, 0); break;
      }
    }
    // barcos amarrados: los que tienes al lado flotan de verdad y se mueven si les das
    if (p.mode === 'boat' && F.libres().coches > 2) { const b = this.boats.find(b => b.type !== 'golondrina' && Math.hypot(b.x - p.x, b.z - p.z) < 9 && Math.hypot(b.x - p.x, b.z - p.z) > 3.2); if (b) { this.scene.remove(b.mesh); this.boats.splice(this.boats.indexOf(b), 1); const v = this.vehicle('boat', b.type, '', b.x, b.z, b.h); v.golpeable = true; v.fis = F.coche(b.type === 'moto' ? 'acuatica' : b.type, b.x, b.z, b.h, 0); } }
    for (const v of this.loose) if (v.golpeable && v.fis && v !== p.veh) {
      const e = v.fis.estado();
      // aparcado: se queda clavado donde estaba hasta que algo lo mueve, y entonces pasa a su cuerpo sin escalon
      if (v.calma) { if (Math.hypot(e.x - v.calma.x, e.z - v.calma.z) < .05 && Math.hypot(e.vx, e.vz) < .5 && Math.abs(e.roll) < .2) { if (Math.hypot(v.x - p.x, v.z - p.z) > 45) { F.quitaCoche(v.fis); v.fis = null; } continue; } v.salto = v.calma.y - e.y; v.calma = null; }
      if (v.salto) { v.salto *= .88; if (Math.abs(v.salto) < .002) v.salto = 0; e.y += v.salto; }
      v.x = e.x; v.z = e.z; v.h = e.h; v.mesh.position.set(e.x, e.y, e.z); v.mesh.rotation.order = 'YXZ'; v.mesh.rotation.set(e.pitch, e.h, e.roll);
      v.fis.mandos.freno = v.kind === 'boat' || v.suelto && Math.abs(e.v) > 1 ? 0 : .25; v.fis.mandos.gas = 0; v.fis.mandos.giro = 0; v.fis.mandos.mano = false;
      if (Math.hypot(e.x - p.x, e.z - p.z) > 45) { F.quitaCoche(v.fis); v.fis = null; } // se queda donde haya acabado
    }
    // el alcance crece con la velocidad, y se suelta siempre MAS lejos de donde se coge: si no, a toda velocidad un coche
    // ganaba y perdia la fisica en fotogramas alternos
    const vel = p.mode === 'car' ? Math.abs(p.v) : 0, alcance = Math.max(this.radioCoches ?? 30, vel ? 12 + Math.min(vel, 45) * .9 : 0), tope = this.maxCochesFis ?? 8;
    const sg = Math.sign(p.v || 1), fx = Math.sin(p.h) * sg, fz = Math.cos(p.h) * sg;
    for (const c of this.cuerpos || []) if (c.fis) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (c.dead || !this.traffic.includes(c) || d > alcance + (c.averiado > 0 ? 70 : 20)) { F.quitaCoche(c.fis); c.fis = null; c.sinFisica = (this.reloj || 0) + 1.5; } }
    this.cuerpos = (this.cuerpos || []).filter(c => c.fis);
    // los coches cercanos son siempre cuerpos con su peso, vayas a pie o en coche. Pasan a serlo lejos de ti y ya asentados en
    // la cuesta (posa), asi que no botan al aparecer; los demas siguen su carril
    let mejor = null, md = alcance;
    for (const c of this.traffic) {
      if (c.fis || c.de || c.vacio && !c.mesh || !F.admite(c.type) || c.esquiva || c.sinFisica > this.reloj) continue;
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz), cara = vel > 12 && d > 10 && dx * fx + dz * fz < 0 ? d * 2.5 : d; // deprisa, lo de atras importa menos
      if (cara < md && !this.cuerpos.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 4.8) && (!p.veh || d > 4.4)) { md = cara; mejor = c; }
    }
    if (!mejor) return;
    if (this.cuerpos.length >= tope || F.libres().coches <= 2) { // sin sitio: se suelta uno que ya ha quedado atras
      let atras = null, ma = 14;
      for (const c of this.cuerpos) { const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (!(c.averiado > 0) && vel > 12 && dx * fx + dz * fz < 0 && d > ma) { ma = d; atras = c; } }
      if (!atras) return;
      F.quitaCoche(atras.fis); atras.fis = null; atras.sinFisica = (this.reloj || 0) + 3; this.cuerpos.splice(this.cuerpos.indexOf(atras), 1);
    }
    const c = mejor; c.fis = F.coche(c.type, c.x, c.z, c.h, c.v, c.mesh.position.y); c.vAntes = null; c.saltoY = c.mesh.position.y - c.fis.estado().y; c.naceF = this.reloj || 0; this.cuerpos.push(c);
  }
  pasoFisico(c, dt) {
    const aparta = q => { if (c.orilla > .05) { q.x -= Math.cos(q.h) * c.orilla; q.z += Math.sin(q.h) * c.orilla; } return q; }; // tambien con cuerpo se arrima para aparcar
    const e = c.fis.estado(), g = aparta(this.target(c)), mira = 3.2 + Math.max(0, e.v) * .62;
    // un tiron brusco de velocidad es un choque: el conductor suelta los mandos y se queda parado un rato
    if (c.vAntes && (this.reloj || 0) - (c.naceF || 0) > .6 && Math.hypot(e.vx - c.vAntes.x, e.vz - c.vAntes.z) > 1.6) { if (esDos(c.type) && Math.hypot(e.vx - c.vAntes.x, e.vz - c.vAntes.z) > 2.6) { this.tiraMoto(c, e.vx || c.vAntes.x, e.vz || c.vAntes.z); return; } c.averiado = Math.max(c.averiado || 0, 8); }
    c.vAntes = { x: e.vx, z: e.vz };
    const atras = (g.x - e.x) * Math.sin(g.h) + (g.z - e.z) * Math.cos(g.h);
    if (c.averiado > 0) { c.fis.mandos.gas = 0; c.fis.mandos.freno = Math.abs(e.v) > .4 ? .5 : 0; c.fis.mandos.giro = 0; }
    else {
      // antes de una curva se frena: cuanto mas cerrada, mas despacio (el conductor lo decide, la fisica frena)
      let giro = Math.abs(e.h - g.h); giro = Math.min(giro, Math.PI * 2 - giro);
      const lejos = this.delante(c, 7 + Math.max(0, e.v) * 1.3); let viene = Math.abs(lejos.h - e.h); viene = Math.min(viene, Math.PI * 2 - viene);
      const frena = Math.max(.3, 1 - Math.max(giro * .7, viene * .45));
      this.fis.conduce(c.fis, aparta(this.delante(c, mira)), c.v < .4 ? 0 : Math.max(0, (c.v + Math.max(-3, Math.min(1.5, atras * .6))) * frena)); // si quiere estar parado, no se pone al dia
    }
    c.x = e.x; c.z = e.z; c.h = e.h; c.saltoY = Math.abs(c.saltoY || 0) < .003 ? 0 : c.saltoY * Math.exp(-dt * 6);
    c.mesh.position.set(e.x, e.y + c.saltoY, e.z); c.mesh.rotation.order = 'YXZ'; c.mesh.rotation.set(e.pitch, e.h, e.roll);
    if (!(c.averiado > 0) && Math.hypot(g.x - e.x, g.z - e.z) > 14) { this.fis.quitaCoche(c.fis); c.fis = null; c.sinFisica = this.reloj + 6; }
  }
  liberaPeaton(c) {
    if (!c) return;
    if (c.muneco) { this.fis?.quitaMuneco(c.muneco); c.muneco = null; }
    if (c.cuerpo) { this.fis?.quitaMuneco(c.cuerpo); c.cuerpo = null; if (this.cuerpos_) { const i = this.cuerpos_.indexOf(c); if (i >= 0) this.cuerpos_.splice(i, 1); } }
  }
  _todasPersonas() {
    const out = this._gente || (this._gente = []);
    out.length = 0;
    for (let i = 0; i < this.peds.length; i++) out.push(this.peds[i]);
    for (let i = 0; i < this.agentes.length; i++) out.push(this.agentes[i]);
    return out;
  }
  // ---- fisica: quien cae es un muneco articulado que hereda su postura al andar; se levanta solo y cojea tras el golpe
  fisicaPeatones(dt) {
    const F = this.fis, p = this.p; if (!F) return;
    const gente = this._todasPersonas(); // los policias a pie tienen el mismo cuerpo que los demas
    const vivos = this._vivos || (this._vivos = new Set()); vivos.clear();
    for (let i = 0; i < gente.length; i++) vivos.add(gente[i]);
    for (const c of this.munecos || []) if (!vivos.has(c) || Math.hypot(c.x - p.x, c.z - p.z) > 70 * (this.alcanceF || 1)) { F.quitaMuneco(c.muneco); c.muneco = null; }
    this.encarna(F, gente, vivos);
    this.munecos = (this.munecos || []).filter(c => c.muneco);
    for (let gi = 0; gi < gente.length; gi++) {
      const c = gente[gi];
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      const sprintTackle = p.mode === 'foot' && p.v >= (c.agente ? 6.2 : 5.5) && d < .95;
      const empujon = !c.down && !c.muneco && !c.sujeta && p.mode === 'foot' && p.v > (c.agente ? 4.8 : 3.3) && d < .95;
      if (!c.muneco && (c.down || empujon) && !c.sinMuneco && d < 75 * (this.alcanceF || 1)) {
        // empujon suave al trote: consistente con o sin cuerpo fisico permanente (desequilibrio sin derribo seco)
        if (empujon && !sprintTackle && !c.down) {
          c.fueJugador = true;
          const gx = Math.sin(p.h) * p.v, gz = Math.cos(p.h) * p.v;
          if (c.cuerpo) c.cuerpo.golpea('pecho', { x: gx * 5, y: 0, z: gz * 5 }, { fuerte: false });
          else {
            const dx = c.x - p.x, dz = c.z - p.z, nd = Math.hypot(dx, dz) || 1;
            const nx = c.x + dx / nd * .32, nz = c.z + dz / nd * .32;
            if (this.M.inBuilding(nx, nz) < 0) { c.x = nx; c.z = nz; }
          }
          if (c.agente) { if (!(c.picado > (this.reloj || 0))) { c.picado = (this.reloj || 0) + 4; this.agredido?.(c, 1); } }
          else this.mente?.empuja?.(c, p.x, p.z, Math.min(1.6, p.v / 3.2));
          continue;
        }
        if (!c.cuerpo && F.libres().munecos <= 0) { const s = this.cuerpos_.pop(); if (s) { F.quitaMuneco(s.cuerpo); s.cuerpo = null; } } // antes se cede el sitio de quien solo anda
        if (!c.cuerpo && F.libres().munecos <= 0 && this.munecos.length) {
          // libera el muneco mas lejano para que el nuevo impacto siempre tenga fisica real
          let far = this.munecos[0], fd = -1;
          for (const m of this.munecos) { const md = Math.hypot(m.x - p.x, m.z - p.z) + (m.muerto ? 20 : 0); if (md > fd) { fd = md; far = m; } }
          if (far && fd > d) { F.quitaMuneco(far.muneco); far.muneco = null; this.munecos = this.munecos.filter(m => m !== far); }
        }
        if (!c.cuerpo && F.libres().munecos <= 0) continue;
        const g = c.golpe || { x: Math.sin(p.h) * (empujon ? p.v : 1.5), z: Math.cos(p.h) * (empujon ? p.v : 1.5), fuerte: !empujon || sprintTackle };
        const rap = Math.hypot(g.x, g.z), k = rap > 18 ? 18 / rap : 1, gx = g.x * k, gz = g.z * k;
        const baseV = { x: gx * .2 + Math.sin(c.h) * (c.av || 0) * .5, y: 0, z: gz * .2 + Math.cos(c.h) * (c.av || 0) * .5 };
        if (c.cuerpo) {
          c.muneco = c.cuerpo; c.cuerpo = null; const ci = this.cuerpos_.indexOf(c); if (ci >= 0) this.cuerpos_.splice(ci, 1); c.muneco.cae();
        } else c.muneco = F.muneco({ x: c.x, z: c.z, h: c.h, vel: baseV, masa: persona(c.look).masaK, desde: (c.andante?._lig?.m.suelto ? c.andante._lig.m : c.andante) || null });
        if (empujon) {
          c.fueJugador = true;
          c.muneco.golpea('pecho', { x: gx * 7, y: 4, z: gz * 7 }, { fuerte: sprintTackle });
          if (c.agente) this.agredido?.(c, 1); else this.mente?.empuja?.(c, p.x, p.z, 1.5);
        } else if (g.placaje) { c.muneco.abalanza(g.x, g.z);
        } else if (g.parte) {
          c.muneco.golpea(g.parte, { x: gx * 14, y: g.up || 8, z: gz * 14 }, { fuerte: g.fuerte !== false });
        } else { // un coche o explosion: piernas barridas o empuje radial hacia arriba
          if (!g.up) c.muneco.atropella(g.x, g.z, g.alto ?? .55); else {
          for (const n of ['piernaI', 'piernaD']) c.muneco.golpea(n, { x: gx * 4.5, y: (g.up || rap * .65), z: gz * 4.5 }, { fuerte: true });
          c.muneco.golpea('pelvis', { x: gx * 6.5, y: g.up || (12 * Math.min(3.5, rap * .28)), z: gz * 6.5 }, { fuerte: true }); }
        }
        if (!c.muerto) this.vocal?.(c, rap > 6 ? 'grito' : g.placaje ? 'esfuerzo' : 'ay'); c.golpe = null; c.andante = null; this.munecos.push(c);
        if (c.muerto) c.muneco.mata();
      }
      if (!c.muneco) continue;
      const q = c.muneco.posicion(); c.x = q.x; c.z = q.z;
      c.enSuelo = (c.enSuelo || 0) + dt;
      // efecto domino: un cuerpo lanzado a velocidad arrolla a quien tiene delante
      const lv = c.muneco.cuerpos.pelvis.linvel(), spd = Math.hypot(lv.x, lv.z);
      if (spd > 3.1 && c.enSuelo < 2.2) {
        const ix = Math.floor(c.x / 8), iz = Math.floor(c.z / 8);
        for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
          const buck = this.andando.get((ix + ox) * 16384 + (iz + oz)); if (!buck) continue;
          for (let bi = 0; bi < buck.length; bi++) {
            const o = buck[bi];
            if (o === c || o === p || o.down || o.muneco || o.sit || o.beach) continue;
            const ddx = o.x - c.x, ddz = o.z - c.z;
            if (ddx * ddx + ddz * ddz < .48 && ddx * lv.x + ddz * lv.z > 0) {
              o.down = true; o.gone = 0; o.fueJugador = !!c.fueJugador;
              o.golpe = { x: lv.x * .72, z: lv.z * .72, parte: 'pecho', fuerte: spd > 5.2 };
              this.mente?.pasa?.('golpe', o.x, o.z, !!c.fueJugador);
            }
          }
        }
      }
      if (c.muerto) { c.muneco.mata(); if (c.enSuelo > 40) c.gone = 99; continue; } // no se levanta; al rato se lo llevan
      if (c.enSuelo > 10.5 && c.enSuelo < 18 && (c.enSuelo % 3.5) < dt) c.muneco.ayudaLevantar?.();
      if (c.muneco.recuperado || c.enSuelo > 18) {
        const imp = c.muneco.ultimoImpacto || 0;
        c.h = c.muneco.rumbo();
        { const q = c.muneco.posicion(); c.andante = creaAndante(c.look || 1); c.andante.actualiza(1 / 60, { x: q.x, z: q.z, h: c.h, v: 0 }, (x, z) => c.beach ? this.M.H(x, z) : this.W.groundY(x, z)); c.muneco.encarna(c.andante, true); c.cuerpo = c.muneco; if (!this.cuerpos_.includes(c)) this.cuerpos_.push(c); } // se pone a andar con el mismo cuerpo
        c.muneco = null; c.down = false; c.gone = 0; c.enSuelo = 0; c.avisado = false;
        if (imp > 1.8) { c.cojea = Math.min(1, .35 + imp * .09); c.cojeaT = 18 + Math.min(26, imp * 3); }
        if (c.agente) c.aturdido = 1.2; else this.mente?.trasCaida?.(c, !!c.fueJugador);
        c.fueJugador = false;
      }
      else if (c.down) c.gone = Math.min(c.gone || 0, 1);
      else c.down = true;
    }
  }
  // tu (y los demas jugadores) tambien caeis con el cuerpo: atropello, placaje, saltar en marcha o quedar fuera de combate
  caePersona(o, quiere, yo) {
    const F = this.fis; if (!F) return; let m = o.muneco;
    if (!quiere) { if (m) { F.quitaMuneco(m); o.muneco = null; } return; }
    if (!m && o.cuerpo) { const g = o.golpe; m = o.muneco = o.cuerpo; o.cuerpo = null; o.tCae = 0; if (m.guiado) m.cae(); if (g && !g.salto) m.atropella(g.x, g.z); else if (g) for (const b of Object.values(m.cuerpos)) { const v = b.linvel(); b.setLinvel({ x: v.x * .3 + g.x, y: v.y + .8, z: v.z * .3 + g.z }, true); } o.golpe = null; }
    if (!m) {
      if (F.libres().munecos <= 0) { const s = this.cuerpos_?.pop(); if (s) { F.quitaMuneco(s.cuerpo); s.cuerpo = null; } } if (F.libres().munecos <= 0) return;
      const a = yo && this.yo?.cuerpos.pelvis, q = a && this.yo.posicion(), g = o.golpe, v = g && g.salto ? { x: g.x, y: .6, z: g.z } : { x: Math.sin(o.h) * .6, y: 0, z: Math.cos(o.h) * .6 };
      m = o.muneco = F.muneco({ x: o.x, z: o.z, y: o.y, h: o.h, vel: v, desde: q && Math.hypot(q.x - o.x, q.z - o.z) < .5 ? this.yo : null }); o.tCae = 0; if (g && !g.salto) m.atropella(g.x, g.z); o.golpe = null;
    }
    return m;
  }
  // guia del jugador: el andar por reglas con lo que esta haciendo. El cuerpo fisico la persigue con sus musculos
  miGuia(dt) {
    const p = this.p; this.yo ||= creaAndante(p.look || 1);
    this.yo.actualiza(dt, { x: p.x, z: p.z, h: p.h, v: p.v, gesto: 0, fuma: p.fuma > 0 && ((this.reloj || 0) % 7 < 1.8), paraguas: p.arma === 'paraguas' && !p.swim, enfado: p.sujeto ? 1 : 0, susto: p.sujeto ? 1 : 0, agarra: !!p.sujeto, agarraEn: p.sujeto && this.agarre.activo ? [this.agarre.activo.quien.x, p.y + 1.22, this.agarre.activo.quien.z] : null }, () => p.y);
    return this.yo;
  }
  hazHueco() { const F = this.fis; if (!F) return false; if (F.libres().munecos > 0) return true; const s = this.cuerpos_?.pop(); if (s) { F.quitaMuneco(s.cuerpo); s.cuerpo = null; } return F.libres().munecos > 0; }
  miCuerpo(dt) {
    const p = this.p, F = this.fis; if (!F) return;
    const toca = p.mode === 'foot' && !p.muneco && !p.down && !(p.derribado > 0) && !(p.subida && !p.subida.anda) && !this.fueraDeCalle;
    if (!toca) { if (p.cuerpo && !(p.derribado > 0 || p.down)) { F.quitaMuneco(p.cuerpo); p.cuerpo = null; } return; }
    this.miGuia(dt);
    if (!p.cuerpo) { if (!this.hazHueco()) return; p.cuerpo = F.muneco({ x: p.x, z: p.z, y: p.y, h: p.h, guia: this.yo, desde: this.yo }); }
    const m = p.cuerpo;
    if (!m.guiado) { p.muneco = m; p.cuerpo = null; p.derribado = Math.max(p.derribado || 0, 1.4); p.tCae = 0; p.ivx = p.ivz = 0; return; } // algo te ha tumbado de verdad
    if (p.swim) m.nada({ x: p.x, z: p.z, h: p.h, v: p.v, sup: (x, z) => this.mar ? Math.max(-.6, this.mar.altura(x, z)) : 0 });
    else if (m.nadando) { m.nada(null); this.yo = creaAndante(p.look || 1); this.miGuia(dt); m.encarna(this.yo, true); }
    const fuego = p.arma === 'pistola' || p.arma === 'escopeta';
    if (!p.swim && fuego && p.aim > 0) m.apunta(p.h, { alza: p.alza || 0, largo: p.arma === 'escopeta' });
  }
  // encaja un golpe: flojo lo echa atras, fuerte lo tumba
  recibe(c, V, ux, uz, mio = false) {
    // uno lo desequilibra; tres seguidos, o uno muy bueno, lo tumban. Cae por su peso: no sale volando
    const t = this.reloj || 0; c.castigo = (c.castigoT > t ? c.castigo || 0 : 0) + V; c.castigoT = t + 5; c.fueJugador = mio || c.fueJugador;
    if (V < 8.5 && c.castigo < 13 + (c.mente?.t.valor ?? .5) * 6 && c.cuerpo?.guiado) { c.cuerpo.golpea('cabeza', { x: ux * V * 1.5, y: 0, z: uz * V * 1.5 }, { fuerte: false }); c.cuerpo.golpea('pecho', { x: ux * V * 3, y: 0, z: uz * V * 3 }, { fuerte: false }); c.aturdido = Math.max(c.aturdido || 0, .45); this.vocal?.(c, V > 4 ? 'ay' : 'uf'); this.mente?.encaja?.(c, V); return false; }
    c.castigo = 0; c.down = true; c.gone = 0; c.golpe = { x: ux * 1.5, z: uz * 1.5, up: 1, parte: 'pecho', fuerte: true }; return true;
  }
  // en el suelo y lejos: se desploma con su muneco ligero (y sigue ahi, sin postura, hasta que se levanta)
  caidoLejos(C, c, y, look, beach = 0, estilo = null) {
    const g = c.andante ||= creaAndante(look || 1); if (!g.cuerpos.pelvis) g.actualiza(1 / 60, { x: c.x, z: c.z, h: c.h, v: 0 }, () => y); g.corre = null;
    if (!g._lig?.m.suelto) { encarnado(g, 1 / 60); const q = c.golpe; g._lig.m.cae((q?.x || 0) * .6, q ? 1 : 0, (q?.z || 0) * .6, y); if (c.muerto || c.hp <= 0) g._lig.m.mata(); } C.muneco(g, look, beach, estilo, { caido: true });
  }
  // los demas jugadores cercanos tambien tienen cuerpo con peso
  cuerposAjenos() {
    const p = this.p, F = this.fis; if (!F) return; let n = 0;
    for (const { q } of this.ajenos.values()) {
      const si = q.m === 0 && !q.dentro && !q.pa && !q.cae && q.hp > 0 && !q.muneco && q.andante?.cuerpos.pelvis && Math.hypot(q.x - p.x, q.z - p.z) < 26 && n < 4;
      if (!si) { if (q.cuerpo) { F.quitaMuneco(q.cuerpo); q.cuerpo = null; } continue; } n++;
      if (q.cuerpo && !q.cuerpo.guiado) { F.quitaMuneco(q.cuerpo); q.cuerpo = null; }
      if (!q.cuerpo) { if (F.libres().munecos < 3) continue; q.cuerpo = F.muneco({ x: q.x, z: q.z, y: q.y, h: q.h, guia: q.andante, desde: q.andante }); }
      const agua = this.M.H(q.x, q.z) < -.7 && q.y < .2; if (agua) q.cuerpo.nada({ x: q.x, z: q.z, h: q.h, v: q.s || 0, sup: (x, z) => this.mar ? this.mar.altura(x, z) : 0 }); else if (q.cuerpo.nadando) { q.cuerpo.nada(null); q.cuerpo.encarna(q.andante, true); }
      if (q.aim > 0) { q.cuerpo.apunta(q.h); if (!q.tiro) { q.tiro = true; q.cuerpo.retroceso(q.h, 3.4); } } else q.tiro = false;
    }
    for (const [q, m] of this._cajenos || []) if (q.cuerpo === m && ![...this.ajenos.values()].some(o => o.q === q)) { F.quitaMuneco(m); q.cuerpo = null; }
    this._cajenos = [...this.ajenos.values()].filter(o => o.q.cuerpo).map(o => [o.q, o.q.cuerpo]);
  }
  // pegar: quien ataca lanza el puño con su cuerpo; lo que le pasa al otro depende de como y a que velocidad llega
  pega(quien, a, { alDar, falla, h } = {}) {
    const m = quien.cuerpo; if (!m?.guiado || m.nadando || m.ocupado) return false; const f = h ?? quien.h, y0 = m.posicion().y + .56;
    if (quien !== this.p) this.vocal?.(quien, 'esfuerzo');
    return m.pega({ meta: () => { const b = a && (a.cuerpo || a.muneco), c = b?.cuerpos.cabeza.translation(); return c ? { x: c.x, y: c.y - .05, z: c.z } : a ? { x: a.x, y: (a.y ?? y0 - 1.5) + 1.55, z: a.z } : { x: quien.x + Math.sin(f) * 1.1, y: y0, z: quien.z + Math.cos(f) * 1.1 }; }, alDar: a && alDar, falla });
  }
  yoCae(dt) {
    const p = this.p, m = this.caePersona(p, p.mode === 'foot' && !p.swim && !p.subida && !p.sujeto && (p.derribado > 0 || p.down), true);
    for (const { q } of this.ajenos.values()) this.caePersona(q, q.m === 0 && !q.pa && !q.dentro && (q.cae || q.hp <= 0) && Math.hypot(q.x - p.x, q.z - p.z) < 45, false);
    if (!m) return; const q = m.posicion(); p.x = q.x; p.z = q.z; p.y = this.W.groundY(p.x, p.z, p.h, p.y); p.v = 0; p.vy = 0; p.tCae += dt;
    if (p.down) { m.mata(); return; } p.derribado = Math.max(p.derribado, .1);
    if (m.recuperado || p.tCae > 10) { p.h = m.rumbo(); p.muneco = null; p.derribado = 0; p.ivx = p.ivz = 0; this.yo = creaAndante(p.look || 1); this.miGuia(1 / 60); m.encarna(this.yo, true); p.cuerpo = m; } // se pone en pie y sigue con el mismo cuerpo
  }
  // cuerpo fisico permanente para los mas cercanos: anda siguiendo sus reglas (muneco.js). Si la fisica lo tumba (un coche
  // que lo roza, por ejemplo), la persona pasa a estar caida sin que nadie tenga que decirselo
  encarna(F, gente, vivos) {
    const p = this.p, MAXIMO = this.maxCuerpos ?? 10, L = this.cuerpos_ ||= [];
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i], d = Math.hypot(c.x - p.x, c.z - p.z);
      if (!c.cuerpo.guiado) { c.muneco = c.cuerpo; c.cuerpo = null; L.splice(i, 1); c.down = true; c.gone = 0; this.munecos.push(c); continue; }
      if (d > (c.agente ? 46 : 30) * (this.alcanceF || 1) || c.sit || c.down && c.sinMuneco || (vivos ? !vivos.has(c) : !gente.includes(c)) || !this.conPaso?.has(c) && !c.down && !(c.sale > 0) && c.sube === undefined) { F.quitaMuneco(c.cuerpo); c.cuerpo = null; L.splice(i, 1); }
    }
    // un agente cercano tiene preferencia: si no queda sitio, lo cede quien ande mas lejos
    if (L.length >= MAXIMO) { if (!gente.some(c => c.agente && !c.cuerpo && !c.muneco && !c.down && Math.hypot(c.x - p.x, c.z - p.z) < 18)) return; let i = -1, md = 0; L.forEach((c, k) => { const d = Math.hypot(c.x - p.x, c.z - p.z); if (!c.agente && !c.sujeta && d > md) { md = d; i = k; } }); if (i < 0) return; F.quitaMuneco(L[i].cuerpo); L[i].cuerpo = null; L.splice(i, 1); }
    if ((this.nEnc = (this.nEnc || 0) + 1) % 6) return; // uno cada decima: crear cuerpos no da tirones
    let mejor = null, md = 24 * (this.alcanceF || 1); for (const c of gente) if (!c.cuerpo && !c.muneco && !c.down && !c.sit && !c.sinMuneco && c.andante?.cuerpos.pelvis && !c.andante.corre && this.conPaso?.has(c)) { const d = Math.hypot(c.x - p.x, c.z - p.z) - (c.agente ? 15 : 0); if (d < md) { md = d; mejor = c; } }
    if (mejor && F.libres().munecos > 2) { mejor.cuerpo = F.muneco({ x: mejor.x, z: mejor.z, h: mejor.h, masa: persona(mejor.look).masaK, guia: mejor.andante, desde: mejor.andante }); L.push(mejor); }
  }
  // los peatones mas cercanos andan por reglas (src/fisica/paso.js) con suelo real bajo cada pie y mirada/gestos
  andares() {
    const p = this.p, ahora = this.reloj || 0, dt = Math.max(0, Math.min(.1, ahora - (this.ultimoAndar ?? ahora))); this.ultimoAndar = ahora; this.dtAndar = dt;
    const gente = this._todasPersonas(), K = this.alcanceF || 1, si = new Set(), n = this.nAnd = (this.nAnd || 0) + 1;
    for (let i = 0; i < gente.length; i++) {
      const c = gente[i]; if (c.down || c.sit || c.muneco || c.subiendo || c.sale > 0 || c.sube !== undefined) continue; const d = Math.abs(c.x - p.x) + Math.abs(c.z - p.z), cada = c.cuerpo ? 1 : this.fueraVista?.(c.x, c.z) ? 8 : d < 38 * K ? 1 : d < 75 * K ? 2 : d < 120 ? 4 : 6; si.add(c);
      const g = c.andante ||= creaAndante(c.look || 1); if (g._lig?.m.suelto) g._lig.m.levanta(); c.dtA = (c.dtA || 0) + dt;
      if (g.cuerpos.pelvis && cada > 1 && (n + i) % cada) {
        const gyNow = c.beach ? this.M.H(c.x, c.z) : this.W.groundY(c.x, c.z);
        g.corre = { x: c.x - c.gx, y: c.gyA !== undefined ? gyNow - c.gyA : 0, z: c.z - c.gz };
        continue;
      } // entre un calculo y otro, el cuerpo sigue avanzando sin clavarse en cuestas
      const lejos = d > 60 * K, yl = c.beach ? this.M.H(c.x, c.z) : this.W.groundY(c.x, c.z), sueloPie = lejos ? () => yl : c.beach ? (x, z) => this.M.H(x, z) : (x, z) => this.W.groundY(x, z);
      const dtPaso = Math.min(.12, c.dtA);
      // si el peaton esta bloqueado contra una pared o multitud, su paso sigue el avance real en vez de patinar en el sitio
      const vReal = (c.gx !== undefined && dtPaso > .005) ? Math.hypot(c.x - c.gx, c.z - c.gz) / dtPaso : (c.av || 0);
      const vPaso = c.gx !== undefined && dtPaso > .005 ? Math.min(c.av || 0, vReal * 1.18 + .15) : (c.av || 0);
      g.corre = null; c.gx = c.x; c.gz = c.z; c.gyA = yl; g.actualiza(dtPaso, { x: c.x, z: c.z, h: c.h, v: vPaso, miraH: c.miraA ?? null, gesto: c.gesto || 0, manos: (c.mente?.manos || 0) > 0, agarra: !!c.sujeta || c.tiraDe > 0, agarraEn: c.sujeta ? [p.x, (p.y || 0) + 1.27, p.z] : null, movil: c.llama > 0 || c.hojea > 0, miraP: c.hojea > 0 ? .34 : 0, fuma: !!c.fuma, paraguas: !!c.paraguas, cojea: c.cojea || 0, susto: c.susto || 0, enfado: c.mente?.enfado || 0 }, sueloPie); c.dtA = 0;
    }
    return si;
  }
  peatonEn(x, z, r) {
    for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++)
      for (const q of this.andando.get(i * 16384 + j) || []) if (Math.abs(q.x - x) < r && Math.abs(q.z - z) < r) return true;
    return false;
  }
  susto(x, z, r = 45) { this.mente.pasa(r > 50 ? 'explosion' : 'disparo', x, z, true); }
  afluencia() {
    const h = this.hora ?? 13, p = this.p;
    const af = this.zonas.perfil(p.x, p.z, h, this.fiesta);
    this._ultAf = af;
    return af;
  }
  // colas en la puerta de las discotecas
  colas(hay) {
    const p = this.p;
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const c = this.peds[i];
      if (!c.cola || hay) continue;
      if (Math.hypot(c.x - p.x, c.z - p.z) > 55) { this.liberaPeaton(c); this.peds.splice(i, 1); }
      else { c.cola = null; c.pausaT = 2; } // si esta a la vista, se dispersa andando en vez de desaparecer
    }
    if (!hay || !this.fiesta) return;
    for (const d of this.fiesta) {
      if (Math.hypot(d.x - p.x, d.z - p.z) > 150 || this.peds.some(c => c.cola === d)) continue;
      // la cola sale de la puerta hacia la calle y sigue pegada a la fachada, por donde haya sitio
      const s = -Math.sin(d.h || 0), k = -Math.cos(d.h || 0), n = this.hora >= 0 && this.hora < 4 ? 9 : 5, libre = (x, z) => this.M.inBuilding(x, z) < 0;
      let fuera = 0, lado = 0; for (let o = 1; o <= 9 && !fuera; o += .5) for (const sg of [1, -1]) if ([0, 1, 2, 3].every(i => libre(d.x + s * o + k * sg * i * 1.5, d.z + k * o - s * sg * i * 1.5))) { fuera = o; lado = sg; break; }
      if (!fuera) continue;
      for (let i = 0; i < n; i++) { const u = .6 + i * .75, x = d.x + s * fuera + k * lado * u, z = d.z + k * fuera - s * lado * u; if (libre(x, z)) this.peds.push({ cola: d, rol: 'nocturno', x, z, h: Math.atan2(-k * lado, s * lado) + (rnd() - .5) * .5, v: 0, phase: 0, look: rnd() * 9999 | 0, gone: 0 }); }
    }
  }
  populate() {
    // por turnos (coches, gente, barcos): repartido en mas fotogramas no se nota ningun parón
    // buscar ruta cuesta varios milisegundos: como mucho una por fotograma, o se nota el tiron
    const q = this.porRutar?.shift(); if (q) { if (q.ped) this.sigueRutaPie(q); else { this.ponRuta(q); } }
    const turno = this.started ? this.turno = ((this.turno ?? -1) + 1) % 3 : -1;
    const p = this.p, af = this.afluencia(), maxC = Math.round(this.maxCars * af.cars), maxP = Math.round(this.maxPeds * af.peds);
    this.colas(af.cola);
    // si la hora o la zona piden menos gente, retira primero los que estan detras de la camara o muy lejos (sin desaparecer en pantalla)
    const cd = this._camDir;
    const sobra = (L, max, fuera) => {
      if (L.length <= max + 2) return;
      let j = -1, bs = -1;
      for (let i = 0; i < L.length; i++) {
        const c = L[i]; if (c.cola || c.fijo || c.de || this.observado?.(c, 70)) continue;
        const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
        if (d < 55) continue;
        const delante = cd ? (dx * cd.x + dz * cd.z) / (d || 1) : 1;
        const fueraVista = delante < .2;
        if (!fueraVista && d < 125) continue;
        const score = d + (fueraVista ? 180 : 0);
        if (score > bs) { bs = score; j = i; }
      }
      if (j >= 0) { fuera?.(L[j]); L.splice(j, 1); }
    };
    sobra(this.traffic, maxC, c => { if (c.fis) { this.fis?.quitaCoche(c.fis); c.fis = null; } this.scene.remove(c.mesh); });
    sobra(this.peds, maxP, c => this.liberaPeaton(c));
    for (let i = this.traffic.length - 1; i >= 0; i--) { const c = this.traffic[i]; if (c.de) continue; if (Math.hypot(c.x - p.x, c.z - p.z) > 380 && !this.observado?.(c, 300) || c.dead || !dentroLimite(c.x, c.z)) { if (c.fis) { this.fis?.quitaCoche(c.fis); c.fis = null; } this.scene.remove(c.mesh); this.traffic.splice(i, 1); } }
    for (let i = this.peds.length - 1; i >= 0; i--) { const c = this.peds[i]; if (c.de) continue; if (Math.hypot(c.x - p.x, c.z - p.z) > 210 && !this.observado?.(c, 180) || c.gone > 5) { this.liberaPeaton(c); this.peds.splice(i, 1); } }
    const first = !this.started; this.started = true;
    // cuantos hay alrededor de ti, sean de quien sean: lo lejano que llevas por otro no cuenta
    const hay = (L, r) => { let n = 0; for (const c of L) if (Math.abs(c.x - p.x) < r && Math.abs(c.z - p.z) < r) n++; return n; };
    for (let k = 0; (first || turno === 0) && k < (first ? 30 : 2) && hay(this.traffic, 380) < maxC; k++) {
      const enBici = rnd() < (af.biciProb ?? .20), cerca = first ? 20 : 110;
      const r = enBici && this.spawnOnRoad(p.x, p.z, cerca, 300, e => e.cls === 10 && e.len > 20) || this.spawnOnRoad(p.x, p.z, cerca, 300, e => enBici ? e.cls >= 4 && e.cls < 8 : e.cls < 8); if (!r || !dentroLimite(r.x, r.z, undefined, 25)) continue;
      const dir = r.e.one || rnd() < .5 ? 1 : -1;
      let type = enBici ? 'bici' : (af.vehiculos ? eligePonderado(af.vehiculos, rnd()) : tipoCalle());
      if ((type === 'patin' || type === 'bici') && r.e.cls < 3) type = 'hatch';
      const c = { e: r.e, dir, s: dir > 0 ? r.s : r.e.len - r.s, side: rnd() < .5 ? -1 : 1, v: 6, type, color: CARCOL[rnd() * CARCOL.length | 0], look: rnd() * 9999 | 0 };
      Object.assign(c, this.target(c)); c.ruta = null; if (this.ocupado?.(c.x, c.z, 340) || Math.hypot(c.x - p.x, c.z - p.z) < 14 || this.traffic.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 9)) continue;
      if ((c.type === 'sedan' || c.type === 'suv') && rnd() < (af.taxiProb ?? .14)) { c.taxi = true; c.color = BLANCO_TAXI; } // taxis segun zona y hora
      if (c.type === 'bici') { c.color = COLBICI[c.look % COLBICI.length]; c.v = 4; } c.mesh = this.mallaTrafico(c); this.traffic.push(c); (this.porRutar ||= []).push(c);
    }
    const concurrida = af.zona || af.costa > 0 || af.comercio > .25;
    for (let k = 0; (first || turno === 1) && k < (first ? 160 : concurrida ? 10 : 6) && hay(this.peds, 190) < maxP; k++) {
      let c = null;
      const hora = this.hora ?? 13, enPlayaHora = hora >= 8 && hora < 22;
      // en playa y paseo maritimo, busca activamente sitio en la arena en lugar de depender de una sola tirada
      if (af.costa > 0 && enPlayaHora && rnd() < .48) {
        for (let t = 0; t < 4 && !c; t++) {
          const a = rnd() * TAU, d = 6 + rnd() * 105, bx = p.x + Math.cos(a) * d, bz = p.z + Math.sin(a) * d;
          if (this.M.playa(bx, bz) && this.M.H(bx, bz) > .3) c = { beach: true, rol: 'turista', x: bx, z: bz, h: rnd() * TAU, sit: hora >= 9.5 && hora < 20 ? rnd() < .68 : rnd() < .25 };
        }
      }
      if (!c) {
        const a = rnd() * TAU, d = 8 + rnd() * (concurrida ? 95 : 120), bx = p.x + Math.cos(a) * d, bz = p.z + Math.sin(a) * d;
        if (this.M.playa(bx, bz) && this.M.H(bx, bz) > .3 && enPlayaHora) c = { beach: true, rol: 'turista', x: bx, z: bz, h: rnd() * TAU, sit: hora >= 9.5 && hora < 20 ? rnd() < .62 : rnd() < .25 };
        else {
          const r = this.spawnOnRoad(p.x, p.z, first ? 6 : (concurrida ? 38 : 58), concurrida ? 125 : 150, e => e.cls >= 3 && e.cls !== 10); if (!r || !this.M.urban(r.x, r.z)) continue;
          if (!concurrida && rnd() > this.zonas.en(r.x, r.z, hora) * 1.2) continue; // en barrios tranquilos se respeta la calma
          const rol = af.roles ? eligePonderado(af.roles, rnd()) : undefined;
          c = { ped: true, rol, e: r.e, dir: rnd() < .5 ? 1 : -1, side: rnd() < .5 ? -1 : 1, v: 1 + rnd() * .7 };
          c.s = c.dir > 0 ? r.s : r.e.len - r.s; Object.assign(c, this.target(c));
          if (this.M.inBuilding(c.x, c.z) >= 0) continue;
        }
      }
      if (this.ocupado?.(c.x, c.z, 185)) continue;
      c.look = this.nl = (this.nl || (rnd() * 9999 | 0)) + 1; c.phase = rnd() * 9; c.gone = 0; if (c.v) c.v *= persona(c.look).A.ritmo; if (c.ped) (this.porRutar ||= []).push(c); this.peds.push(c);
      if (c.ped) acompanantes(this, c, maxP - hay(this.peds, 190));
    }
    // barcos navegando
    this.boats = this.boats.filter(b => { const ok = b.de || Math.hypot(b.x - p.x, b.z - p.z) < 1300 || this.observado?.(b, 1000); if (!ok) this.scene.remove(b.mesh); return ok; });
    for (let t = 0; (first || turno === 2) && t < 40 && this.boats.length < 12; t++) {
      const a = rnd() * TAU, d = 90 + rnd() * 700, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (this.M.H(x, z) > -4 || this.ocupado?.(x, z, 1300)) continue;
      const type = BOATS[rnd() * 4 | 0];
      this.boats.push({ x, z, h: rnd() * TAU, v: type === 'velero' ? 3 : type === 'moto' ? 13 : type === 'golondrina' ? 5 : 9, type, turn: 0, mesh: this.mesh(boatGeo(type), this.W.m.boat) });
    }
  }
  stepNPC(dt, t) {
    const p = this.p, M = this.M;
    // los peatones en una rejilla reciclada (sin asignar arrays nuevos cada fotograma)
    const pool = this._andandoPool || (this._andandoPool = []);
    for (const arr of this.andando.values()) { arr.length = 0; pool.push(arr); }
    this.andando.clear();
    const ponEn = (x, z, o) => {
      const k = Math.floor(x / 8) * 16384 + Math.floor(z / 8);
      let l = this.andando.get(k);
      if (!l) { l = pool.length ? pool.pop() : []; this.andando.set(k, l); }
      l.push(o);
    };
    for (let i = 0; i < this.peds.length; i++) { const c = this.peds[i]; if (!c.down) ponEn(c.x, c.z, c); }
    if (p.mode === 'foot') ponEn(p.x, p.z, p);
    // quien ve que un coche se le echa encima salta a un lado
    if (p.mode === 'car' && Math.abs(p.v) > 5) { const s = Math.sign(p.v), fx = Math.sin(p.h) * s, fz = Math.cos(p.h) * s, mira = 4 + Math.abs(p.v) * .8;
      for (let i = 0; i < this.peds.length; i++) { const c = this.peds[i]; if (c.down || c.susto > .5) continue; const dx = c.x - p.x, dz = c.z - p.z, f = dx * fx + dz * fz, l = dx * fz - dz * fx; if (f > 1 && f < mira && Math.abs(l) < 1.7) { c.susto = 1.4; c.huye = Math.atan2(fz * (l < 0 ? -1 : 1), -fx * (l < 0 ? -1 : 1)); c.cola = null; c.sit = false; c.beach = false; } } }
    const ts = ahoraS(); this.trafico.paso(this, dt, ts); this.luces(p, ts); this.playa.paso(p); this.deporte.paso(dt, p); this.reloj = t;
    this.fisicaTrafico();
    for (const c of this.traffic) {
      if (c.de) continue;
      if (c.fis) { this.pasoFisico(c, dt); continue; }
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      const g = this.target(c), k = Math.min(1, dt * 7);
      if (c.esquiva) { const o = Math.min(1, c.esquiva, 6 - c.esquiva) * 2.8; g.x += Math.cos(g.h) * o; g.z -= Math.sin(g.h) * o; }
      if (c.orilla > .05) { g.x -= Math.cos(g.h) * c.orilla; g.z += Math.sin(g.h) * c.orilla; }
      if (c.cede > .04) { const side = c.cede * 1.15; g.x -= Math.cos(g.h) * side; g.z += Math.sin(g.h) * side; }
      if (c.con.zigzag) { const w = Math.sin(t * 1.7 + c.look) * .7; g.x += Math.cos(g.h) * w; g.z -= Math.sin(g.h) * w; }
      const h0 = c.h;
      this.gobierna(c, g, dt);
      const dh = angDiff(c.h, h0) / Math.max(dt, .001);
      c.giroInd = (c.giroInd || 0) * .82 + dh * .18;
      if (esMoto(c.type)) c.mesh.rotation.z += (Math.max(-.4, Math.min(.4, -dh * c.v * .06)) - c.mesh.rotation.z) * Math.min(1, dt * 5);
      const y = Math.max(M.H(c.x, c.z), M.puente?.eje(c.e, c.dir > 0 ? c.s : c.e.len - c.s) ?? -1e9) + .06;
      c.mesh.position.set(c.x, y, c.z); c.mesh.rotation.y = c.h;
      if (c.px0 === undefined || Math.abs(c.x - c.px0) + Math.abs(c.z - c.pz0) > .35) {
        c.px0 = c.x; c.pz0 = c.z;
        c.pitch = Math.atan((M.H(c.x - fx * 1.5, c.z - fz * 1.5) - M.H(c.x + fx * 1.5, c.z + fz * 1.5)) / 3);
      }
      c.mesh.rotation.x = c.pitch;
    }
    this.accidentes.paso(dt); // los coches no se atraviesan
    // quien esta al telefono no se mueve hasta colgar (buffer reutilizado sin GC)
    const alHabla = this._alHabla || (this._alHabla = []); alHabla.length = 0;
    for (let i = 0; i < this.peds.length; i++) { const c = this.peds[i]; if (c.llama > 0 && !c.down && !(c.fotoT > 0)) alHabla.push(c, c.x, c.z, c.h); }
    // a pie, los coches son solidos; si vienen lanzados, te tiran
    if (p.mode === 'foot' && !p.down) for (const c of this.traffic) {
      if (Math.abs(c.x - p.x) > 4 || Math.abs(c.z - p.z) > 4) continue;
      const fx = Math.sin(c.h), fz = Math.cos(c.h), dx = p.x - c.x, dz = p.z - c.z, f = dx * fx + dz * fz, l = dx * fz - dz * fx, moto = esMoto(c.type), largo = moto ? 1 : 2.35, ancho = moto ? .6 : 1.15;
      if (Math.abs(f) > largo || Math.abs(l) > ancho) continue;
      if (c.v > 2.5 && !(p.inmune > t)) { p.inmune = t + 2.5; p.derribado = 1.8; p.golpe = { x: Math.sin(c.h) * c.v, z: Math.cos(c.h) * c.v }; this.subida.corta(); this.golpeYo = { v: c.v, h: c.h }; c.averiado = 6; }
      const e = (ancho - Math.abs(l)) * (l < 0 ? -1 : 1); p.x += fz * e; p.z -= fx * e; c.v = Math.min(c.v, .3);
    }
    // coches del trafico que van lanzados tambien derriban con ragdoll real a peatones, agentes o sanitarios en su camino (O(1) con rejilla)
    for (let ti = 0; ti < this.traffic.length; ti++) {
      const o = this.traffic[ti];
      if (o.v < 2.6 || Math.abs(o.x - p.x) > 65 || Math.abs(o.z - p.z) > 65) continue;
      const fx = Math.sin(o.h), fz = Math.cos(o.h), moto = esMoto(o.type), largo = moto ? 1.15 : 2.4, ancho = moto ? .58 : 1.1;
      const ix = Math.floor(o.x / 8), iz = Math.floor(o.z / 8);
      let hit = false;
      for (let ox = -1; ox <= 1 && !hit; ox++) for (let oz = -1; oz <= 1 && !hit; oz++) {
        const buck = this.andando.get((ix + ox) * 16384 + (iz + oz)); if (!buck) continue;
        for (let bi = 0; bi < buck.length; bi++) {
          const c = buck[bi];
          if (c === p || c.down || Math.abs(c.x - o.x) > 3.6 || Math.abs(c.z - o.z) > 3.6) continue;
          const dx = c.x - o.x, dz = c.z - o.z, f = dx * fx + dz * fz, l = dx * fz - dz * fx;
          if (f > .3 && f < largo && Math.abs(l) < ancho) {
            c.down = true; c.gone = 0; c.herido = o.v > 4.0; c.herida = Math.min(1, o.v / 14);
            c.golpe = { x: fx * o.v, z: fz * o.v, alto: o.type === 'bus' ? 1.05 : o.type === 'suv' || o.type === 'van' ? .78 : o.type === 'sport' ? .42 : .55, fuerte: o.v > 4.0 };
            o.averiado = 7; o.v *= .22;
            this.mente.pasa('atropello', c.x, c.z, false);
            if (o.v > .8) { this.llamaPolicia?.(c.x, c.z); if (c.herido) this.servicios?.llama?.('ambulancia', c, c.x, c.z, true); }
            hit = true; break;
          }
        }
      }
    }
    pasoPeatones(this, dt, t); { const S = this._sirenas = this.sirenas?.() || []; this.vida?.paso(dt, S); for (const q of S) this.mente.pasa('sirena', q.x, q.z); this.mente.paso(dt); this.agenda.paso(dt); }
    for (let i = 0; i < alHabla.length; i += 4) {
      const c = alHabla[i];
      if (c.down || c.susto > 0) { c.llama = 0; continue; } // quien se asusta o cae suelta el telefono inmediatamente
      c.x = alHabla[i + 1]; c.z = alHabla[i + 2]; c.h = alHabla[i + 3]; c.av = 0; c.curV = 0; c.llama -= dt;
    }
    this.fisicaPeatones(dt); this.yoCae(dt); this.miCuerpo(dt); this.cuerposAjenos();
    if (p.mode === 'foot') {
      const gente = this._todasPersonas();
      for (let i = 0; i < gente.length; i++) {
        const c = gente[i];
        if (c.sujeta) continue;
        const dx = c.x - p.x, dz = c.z - p.z;
        if (Math.abs(dx) > .85 || Math.abs(dz) > .85) continue;
        const d = Math.hypot(dx, dz);
        if (!c.down && d < .62 && d > .01) {
          const nx = dx / d, nz = dz / d, pen = .62 - d;
          if (c.agente) {
            const half = pen * .5;
            c.x += nx * half; c.z += nz * half;
            if (this.M.inBuilding(p.x - nx * half, p.z - nz * half) < 0) { p.x -= nx * half; p.z -= nz * half; }
          } else {
            const kNpc = Math.min(1, pen * .72), kP = pen - kNpc;
            c.x += nx * kNpc; c.z += nz * kNpc;
            if (this.M.inBuilding(p.x - nx * kP, p.z - nz * kP) < 0) { p.x -= nx * kP; p.z -= nz * kP; }
            if (p.v > 2.4 && c.cuerpo?.guiado) {
              const em = Math.min(.95, (p.v - 1.8) * .28);
              c.cuerpo.golpea?.('pecho', { x: nx * em * 42, y: 0, z: nz * em * 42 }, { fuerte: p.v > 5.2 });
            }
            if (p.v > 2.8) this.mente.empuja(c, p.x, p.z, Math.min(1.0, (p.v - 1.8) / 3.2));
          }
        } else if (c.muneco && p.v > .75 && d < .72 && d > .01) {
          // interaccion fisica suave al rozar un cuerpo caido (sin lanzarlo)
          const f = Math.min(1.1, (p.v - .5) * .22), nx = dx / d, nz = dz / d;
          const b = c.muneco.cuerpos?.pelvis;
          if (b) { b.applyImpulse({ x: nx * f, y: .04 * f, z: nz * f }, true); c.muneco.notaContacto?.(f * .25); }
        }
      }
    }
    this.agarre.paso(dt, this.mando); this.forcejeo.paso(dt, this.mando); this.pasoSaliendo(dt); this.pasoVolando(dt);
    for (const b of this.boats) {
      if (b.de) continue;
      b.turn += (rnd() - .5) * dt * .5; b.turn *= .99;
      const ax = b.x + Math.sin(b.h) * 45, az = b.z + Math.cos(b.h) * 45;
      b.h += (M.H(ax, az) > -2.5 ? 1.2 : b.turn) * dt;
      b.x += Math.sin(b.h) * b.v * dt; b.z += Math.cos(b.h) * b.v * dt;
      if (this.mar && Math.abs(b.x - p.x) + Math.abs(b.z - p.z) < 500) { const l = b.type === 'golondrina' ? 6 : 2.2, n = Math.sin(b.h), c = Math.cos(b.h), A = this.mar.altura, pr = A(b.x + n * l, b.z + c * l), po = A(b.x - n * l, b.z - c * l), iz = A(b.x + c * l * .4, b.z - n * l * .4), de = A(b.x - c * l * .4, b.z + n * l * .4); b.mesh.position.set(b.x, (pr + po) / 2, b.z); b.mesh.rotation.order = 'YXZ'; b.mesh.rotation.set(-Math.atan((pr - po) / 2 / l) - b.v * .004, b.h, Math.atan((iz - de) / (l * .8)) - b.turn * .25); continue; }
      b.mesh.position.set(b.x, Math.sin(t * 1.6 + b.x) * .08, b.z); b.mesh.rotation.set(Math.sin(t * 1.3 + b.z) * .02 - b.v * .004, b.h, -b.turn * .25);
    }
    if (this.airliner) {
      const len = this.circuit._len || (this.circuit._len = this.circuit.getLength());
      const u0 = this.airT, pos = this.circuit.getPointAt(u0);
      const speed = pos.y - M.H(pos.x, pos.z) < 6 ? 45 + 30 * Math.min(1, u0 * 8) : 85;
      this.airT = (ahoraS() * 82 / len) % 1;
      const tg = this.circuit.getTangentAt(this.airT), q = this.circuit.getPointAt(this.airT);
      this.airliner.position.set(q.x, Math.max(q.y - 2, M.H(q.x, q.z)), q.z);
      this.airliner.rotation.set(-Math.asin(tg.y), Math.atan2(tg.x, tg.z), 0);
    }
  }
  // ------------------------------------------------------------- entrar / salir
  findVehicle() {
    const p = this.p; let best = null, bd = 1e9;
    const test = (x, z, r, data) => { const d = Math.hypot(x - p.x, z - p.z) - r; if (d < 2.6 && d < bd) { bd = d; best = data; } };
    const radio = t => esMoto(t) ? .5 : 1.4;
    for (const v of this.loose) test(v.x, v.z, v.kind === 'plane' ? 4 : v.kind === 'boat' ? 3.5 : radio(v.type), { loose: v });
    for (const c of this.traffic) test(c.x, c.z, radio(c.type), { car: c });
    for (const b of this.boats) test(b.x, b.z, b.type === 'golondrina' ? 9 : 4, { boat: b });
    for (const [id, { q, mesh }] of this.ajenos) if (mesh && PLAZAS[claseQ(q)]?.plazas.length > 1 && q.s < 5) test(q.x, q.z, (q.m === 2 ? 4 : radio(q.vt)) + Math.min(1.5, q.s * .4), { ajeno: id }, 1.6); // el coche de un amigo, antes que uno aparcado al lado
    for (const ch of this.W.near(p.x, p.z)) for (const q of ch.parked) test(q.x, q.z, radio(q.type), { ch, parked: q });
    return best;
  }
  enter() {
    const p = this.p, f = this.findVehicle(); if (!f) return false;
    if (f.ajeno) return this.subeCon(f.ajeno);
    let v, alAbrir = null;
    if (f.loose) v = f.loose;
    else if (f.car) {
      const c = f.car, rx = c.x + Math.sin(c.h) * 7, rz = c.z + Math.cos(c.h) * 7, moto = esMoto(c.type) || c.type === 'bici' || c.type === 'patin', salida = !(c.averiado > 0) && !(c.hueco < 9) && !this.traffic.some(o => o !== c && Math.hypot(o.x - rx, o.z - rz) < 4.5) && (p.x - c.x) * Math.sin(c.h) + (p.z - c.z) * Math.cos(c.h) < 2.3;
      const hace = c.vacio ? 'cede' : this.mente?.anteRobo?.(c.look, { salida, arma: !!p.armado }) || 'cede';
      if (hace === 'arranca') { c.huyeDe = 7; c.stuck = 0; this.mente.grita({ x: c.x, z: c.z, look: c.look }, 'arranca'); this.mente.pasa('golpe', c.x, c.z, true); this.agredido?.({ look: c.look }, 1); return true; } // pisa a fondo y se va
      this.scene.remove(c.mesh); this.traffic.splice(this.traffic.indexOf(c), 1);
      v = this.vehicle('car', c.type, c.color, c.x, c.z, c.h); v.rid = c.rid; v.k = (c.k || 0) + 1;
      const sx = Math.cos(c.h), sz = -Math.sin(c.h); v.dentro = c.look; if (c.taxi) ponTaxi(v.mesh, v.type, false); // su conductor sigue sentado hasta que le abres la puerta
      if (hace === 'pelea' && !moto && PLAZAS[clase(v)]) { v.dentro = undefined; (this.saliendo ||= []).push({ v, look: c.look, u: 1 }); this.agredido?.({ look: c.look }, 1); return true; } // baja el mismo, y no a darte las llaves
      alAbrir = () => { v.dentro = undefined; this.peds.push({ x: c.x + sx * 1.8, z: c.z + sz * 1.8, h: c.h, look: c.look, phase: 0, v: 1.3, gone: 0, down: true, fueJugador: true, dueno: v, golpe: { x: sx * 3.2, z: sz * 3.2, parte: 'pecho', fuerte: false } }); };
    } else if (f.boat) { const b = f.boat; this.scene.remove(b.mesh); this.boats.splice(this.boats.indexOf(b), 1); v = this.vehicle('boat', b.type, '', b.x, b.z, b.h); v.rid = b.rid; v.k = (b.k || 0) + 1; }
    else { const q = f.parked; this.W.takeParked(f.ch, q); v = this.vehicle('car', q.type, q.color, q.x, q.z, q.h); v.rid = ridAparcado(q); v.k = 0; }
    if (v.vuela) return true; // todavia da vueltas
    if (v.tumbada) { v.tumbada = false; v.mesh.rotation.set(0, v.h, 0); v.mesh.position.x = v.x; v.mesh.position.z = v.z; v.mesh.position.y = this.W.groundY(v.x, v.z); } // se levanta la moto antes de montar
    if (PLAZAS[clase(v)] && this.subida.empieza({ v, tipo: clase(v), color: v.color, alAbrir, alFin: () => { if (this.loose.includes(v)) { this.monta(v); this.alSubir?.(); } } })) return true;
    alAbrir?.();
    return this.monta(v);
  }
  // de pasajero en el coche de otro jugador, mientras queden plazas
  subeCon(id) {
    const { q, mesh } = this.ajenos.get(id) || {}; if (!q) return false; const plaza = this.subida.plazaLibre(id, q, claseQ(q)); if (plaza < 0) { this.avisa?.('No quedan plazas'); return true; }
    const S = this.subida, v = { id, get x() { return q.x; }, get z() { return q.z; }, get y() { return q.y; }, get h() { return q.h; }, get v() { return q.s; }, get ido() { return !S_.has(id) || !claseQ(q); }, mesh }, S_ = this.ajenos;
    return S.empieza({ v, plaza, tipo: claseQ(q), color: q.vc, alFin: () => { Object.assign(this.p, { mode: 'copiloto', va: { id, plaza, tipo: claseQ(q) }, veh: null, v: 0, pitch: 0, roll: 0 }); this.avisa?.(`Vas con ${q.name || 'otro jugador'} · E para bajar`); this.alSubir?.(); } });
  }
  bajaDe(aviso) {
    const p = this.p, va = p.va, a = va && this.ajenos.get(va.id), q = a?.q; p.mode = 'foot'; p.va = null; p.v = 0; if (aviso) this.avisa?.(aviso);
    if (q && claseQ(q) && q.s < 1.5) { const S_ = this.ajenos; this.subida.empieza({ v: { id: va.id, get x() { return q.x; }, get z() { return q.z; }, get y() { return q.y; }, get h() { return q.h; }, get v() { return q.s; }, get ido() { return !S_.has(va.id); }, mesh: a.mesh }, plaza: va.plaza, tipo: va.tipo, color: q.vc, dir: -1 }); return; }
    const o = PLAZAS[va.tipo]?.plazas[va.plaza] || [1], s = Math.sign(o[0]) || 1; p.x += Math.cos(p.h) * s * 1.7; p.z -= Math.sin(p.h) * s * 1.7; p.y = this.W.groundY(p.x, p.z); if (q?.s > 4) { p.derribado = 1.2; p.golpe = { x: Math.sin(q.h) * q.s * .85, z: Math.cos(q.h) * q.s * .85, salto: 1 }; } // en marcha, se baja rodando
  }
  pasoCopiloto() {
    const p = this.p, a = this.ajenos.get(p.va.id), q = a?.q; if (!q || claseQ(q) !== p.va.tipo) return this.bajaDe('Fin del trayecto');
    for (const [id, o] of this.ajenos) if (o.q.pa?.[0] === p.va.id && o.q.pa[1] === p.va.plaza && id < this.miId) { const k = this.subida.plazaLibre(p.va.id, q, p.va.tipo); if (k < 0) return this.bajaDe('El coche va lleno'); p.va.plaza = k; } // dos a la vez en la misma: cede uno
    p.x = q.x; p.z = q.z; p.y = q.y; p.h = q.h; p.v = q.s; p.vx = Math.sin(q.h) * q.s; p.vz = Math.cos(q.h) * q.s;
  }
  // sube al jugador a un vehiculo concreto
  monta(v) {
    const p = this.p; this.loose.splice(this.loose.indexOf(v), 1); this.ruedas(v, true); if (v.rid && !v.de) v.k = (v.k || 0) + 1; v.de = undefined; v.calma = null; v.salto = 0; v.golpeable = false; v.suelto = false;
    Object.assign(p, { mode: v.kind, veh: v, x: v.x, z: v.z, y: v.y, h: v.h, v: 0, vx: 0, vz: 0, vy: 0, thr: 0, pitch: 0, roll: 0, swim: false });
    return true;
  }
  // conductores que bajan de su coche por su propio pie para defenderlo
  pasoSaliendo(dt) {
    const L = this.saliendo; if (!L?.length) return;
    for (let i = L.length - 1; i >= 0; i--) { const s = L[i], v = s.v, t = clase(v), P = PLAZAS[t]; if (!this.loose.includes(v)) { L.splice(i, 1); continue; } s.u -= dt / (DURA(t) * .72); const o = objetivos(t, 0, Math.max(0, s.u)); if (P.plazas[0][3] >= 0) ponPuerta(v.mesh, v.type, v.color, P.plazas[0][3], o.puerta);
      if (s.u > 0) continue; L.splice(i, 1); const co = Math.cos(v.h), si = Math.sin(v.h), n = { x: v.x + co * o.cad[0] + si * o.cad[2], z: v.z - si * o.cad[0] + co * o.cad[2], h: v.h + o.yaw, look: s.look, phase: 0, v: 1.3, gone: 0, dueno: v }; this.peds.push(n); this.mente.defiende?.(n); }
  }
  // el dueño recupera su coche: vuelve a ser trafico y sigue su camino
  recupera(c) {
    const v = c.dueno; c.dueno = null; if (!v || !this.loose.includes(v)) return;
    const r = this.M.nearRoad(v.x, v.z, 14, e => e.cls < 8); if (!r) return;
    this.loose.splice(this.loose.indexOf(v), 1); this.scene.remove(v.mesh); c.gone = 99;
    const dir = r.e.one || Math.cos(v.h - Math.atan2(r.dx, r.dz)) > 0 ? 1 : -1, n = { e: r.e, dir, s: dir > 0 ? r.s : r.e.len - r.s, side: 1, v: 0, type: v.type, color: v.color, look: c.look, x: v.x, z: v.z, h: v.h, ruta: null };
    n.mesh = this.mesh(carGeo(n.type, n.color), n.type === 'bici' ? matKart() : null, n.type === 'bici' ? 0 : esMoto(n.type) ? 2 : 1); this.traffic.push(n); (this.porRutar ||= []).push(n);
  }
  exit(force) {
    if (this.p.mode === 'copiloto') { this.bajaDe(); return true; }
    const p = this.p, v = p.veh; if (!v) return false;
    if (!force && Math.hypot(p.vx, p.vz) > 9) return false;
    Object.assign(v, { x: p.x, z: p.z, y: p.y, h: p.h, vx0: p.vx, vz0: p.vz }); v.mesh.position.set(p.x, p.y, p.z); v.mesh.rotation.set(0, p.h, 0);
    this.ruedas(v, false); this.loose.push(v);
    while (this.loose.length > 90) { const o = this.loose.shift(); this.scene.remove(o.mesh); }
    const d = p.mode === 'plane' ? 3.5 : p.mode === 'boat' ? (v.type === 'golondrina' ? 4.5 : 2.6) : 1.9;
    let x = p.x + Math.cos(p.h) * d, z = p.z - Math.sin(p.h) * d;
    if (p.mode === 'boat') { // busca tierra o muelle cerca
      for (let r = 2; r < 9; r += 1.5) for (let a = 0; a < TAU; a += .6) { const nx = p.x + Math.cos(a) * r, nz = p.z + Math.sin(a) * r; if (this.W.groundY(nx, nz) > .2) { x = nx; z = nz; r = 99; break; } }
    }
    Object.assign(p, { mode: 'foot', veh: null, x, z, v: 0, vx: 0, vz: 0, vy: 0, pitch: 0, roll: 0 });
    if (v.kind !== 'plane') p.y = this.W.groundY(x, z);
    if (v.kind === 'boat' && v.fis) v.golpeable = true; // sigue flotando y derivando
    if (!force && v.kind === 'boat' && PLAZAS[clase(v)]) this.subida.empieza({ v, tipo: clase(v), color: v.color, dir: -1 });
    if (!force && v.kind === 'car' && PLAZAS[v.type]) { const r = Math.hypot(v.vx0 || 0, v.vz0 || 0); if (r < 1.6) this.subida.empieza({ v, tipo: v.type, color: v.color, dir: -1 }); else if (r > 4) { if (v.fis) { v.golpeable = true; v.suelto = true; } p.derribado = 1.1; p.golpe = { x: v.vx0 * .85, z: v.vz0 * .85, salto: 1 }; } }
    return true;
  }
  // al volante se sueltan las ruedas de la carroceria para que giren (y las delanteras, para que doblen)
  // la puerta del conductor de tu coche (cuando te la abren desde fuera)
  abre(k) { const v = this.p.veh; if (v?.kind === 'car' && PLAZAS[v.type]?.coche) ponPuerta(v.mesh, v.type, v.color, 0, k, false); }
  // ¿toca el coche a esta persona? la caja del vehiculo (largo y ancho) mas el grueso del cuerpo
  toca_(c, p) {
    const dx = c.x - p.x, dz = c.z - p.z, fx = Math.sin(p.h), fz = Math.cos(p.h), t = p.veh?.type, moto = esMoto(t);
    return Math.abs(dx * fx + dz * fz) < (moto ? .95 : t === 'bus' ? 5.6 : t === 'kart' ? 1.05 : 2.25) && Math.abs(dx * fz - dz * fx) < (moto ? .5 : t === 'bus' ? 1.5 : t === 'kart' ? .8 : 1.08);
  }
  ruedas(v, on) {
    cierraPuertas(v.mesh); if (v.kind !== 'car' || v.type === 'kart' || v.type === 'bici') return;
    if (!on) { for (const w of v.sueltas || []) v.mesh.remove(w); v.sueltas = null; v.mesh.material = this.W.m.car; v.mesh.geometry = carGeo(v.type, v.color, 0); v.lod = 0; return; }
    const M = meta(v.type); v.mesh.geometry = geoVeh(v.type, v.color, 0, undefined, false); v.giro = 0;
    v.sueltas = ejes(v.type).map(([x, z, esp, del]) => { const w = new THREE.Mesh(pieza('r_' + v.type), this.W.m.car); w.position.set(x, M.r, z); w.scale.x = esp ? -1 : 1; w.rotation.order = 'YXZ'; w.castShadow = true; w.userData.del = del && !esMoto(v.type); v.mesh.add(w); return w; });
  }
  teleport(x, z, conCoche) {
    this.agarre.suelta(0); this.forcejeo.suelta(0); this.subida.corta(); if (this.p.mode === 'copiloto') this.bajaDe(); this.p.derribado = 0; if (this.p.muneco) { this.fis?.quitaMuneco(this.p.muneco); this.p.muneco = null; }
    const lleva = conCoche && this.p.veh && this.p.mode === 'car'; if (this.p.veh && !lleva) this.exit(true);
    const r = this.M.nearRoad(x, z, 250, e => e.cls >= 2 && e.cls <= 7 || e.cls === 11);
    const p = this.p;
    if (r) { const o = r.e.cls === 11 ? 0 : lleva ? r.e.hw * .45 : r.e.hw + (r.e.eje ? 2.5 : 1); p.x = r.x - r.dz * o; p.z = r.z + r.dx * o; p.h = Math.atan2(r.dx, r.dz); if (this.M.inBuilding(p.x, p.z) >= 0) { p.x = r.x; p.z = r.z; } }
    else { p.x = x; p.z = z; }
    p.y = this.W.groundY(p.x, p.z); p.vy = 0; this.started = false; if (lleva) { p.vx = p.vz = p.v = 0; p.veh.mesh.position.set(p.x, p.y, p.z); }
    for (const c of this.traffic) { if (c.fis) { this.fis?.quitaCoche(c.fis); c.fis = null; } c.dead = true; }
    for (const c of this.peds) this.liberaPeaton(c);
    this.peds.length = 0;
    this.cocheCerca();
  }
  // si no hay ningun coche a mano, aparca uno al lado
  cocheCerca() {
    const p = this.p, n = this.M.nearRoad(p.x - Math.sin(p.h) * 9, p.z - Math.cos(p.h) * 9, 30, e => e.cls < 8);
    if (n && ![...this.W.near(p.x, p.z)].some(c => c.parked.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 30))) { const o = Math.max(0, n.e.hw - 1); const cx = n.x - n.dz * o, cz = n.z + n.dx * o; if (!this.loose.some(v => Math.hypot(v.x - cx, v.z - cz) < 6)) { const v = this.vehicle('car', CARTYPES[hash(cx + cz * 3) * 4 | 0], CARCOL[hash(cx * 7 + cz) * CARCOL.length | 0], cx, cz, Math.atan2(n.dx, n.dz)); v.rid = 't' + Math.round(cx) + ',' + Math.round(cz); v.k = 0; } } /* el mismo para quien llegue al mismo sitio */
    return !!n;
  }
  // ------------------------------------------------------------- jugador
  step(dt, t, inp, camYaw) {
    const p = this.p, M = this.M, W = this.W; p.aim = Math.max(0, (p.aim || 0) - dt); this.mando = inp;
    if (p.mode === 'copiloto') return this.pasoCopiloto();
    if (p.subida && this.subida.paso(dt, inp)) return;
    if (p.sujeto) inp = { ...inp, x: inp.x * .12, y: inp.y * .12, jump: false, run: false, trote: false }; // sujeto: apenas se mueve
    if (p.mode === 'foot') {
      if (p.derribado > 0) { p.ivx = p.ivz = 0; p.derribado -= dt; inp = { ...inp, x: 0, y: 0, jump: false, run: false }; }
      let mx = inp.x, my = inp.y; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      const sp = p.swim ? 2.2 : inp.run ? (inp.cansado ? 6.5 : 10.5) : inp.trote ? 3.6 : 2.5, go = l > .08; p.sv = p.sv || 0; // se anda; para correr, el boton
      // la velocidad es un vector con inercia: se arranca, se gira y se frena con lo que agarran los pies, no de golpe
      const pvx = p.ivx || 0, pvz = p.ivz || 0; let wx = 0, wz = 0;
      if (go) { p.dir = camYaw + Math.atan2(-mx, my); const q = sp * Math.min(1, l); wx = Math.sin(p.dir) * q; wz = Math.cos(p.dir) * q; }
      const ex = wx - pvx, ez = wz - pvz, el = Math.hypot(ex, ez), corre = Math.hypot(pvx, pvz), agarre = p.swim ? 2.6 : go ? 9.5 - Math.min(3, corre * .3) : 12, cambio = Math.min(el, Math.max(el * 4.5, agarre * .35) * dt, agarre * dt);
      p.ivx = pvx + (el ? ex / el * cambio : 0); p.ivz = pvz + (el ? ez / el * cambio : 0); p.sv = Math.hypot(p.ivx, p.ivz);
      if (p.sv > .06) {
        const a = Math.atan2(p.ivx, p.ivz), s = p.sv, meta = p.aim > 0 ? p.h : go ? a + angDiff(p.dir, a) * .45 : a; // el cuerpo se anticipa un poco a donde quiere ir
        const pide = angDiff(meta, p.h) * 9, w = p.giroV || 0; p.giroV = w + Math.max(-38 * dt, Math.min(38 * dt, pide - w)); p.giroV = Math.max(-9, Math.min(9, p.giroV)); p.h += p.giroV * dt;
        p.x += p.ivx * dt; p.z += p.ivz * dt; p.v = s; p.phase += s * dt * stride(s);
      } else { p.v = 0; p.giroV = 0; }
      { const x0 = p.x, z0 = p.z; M.collide(p, .38); this.solids(p, .35); const cx = p.x - x0, cz = p.z - z0, c = Math.hypot(cx, cz); if (c > 1e-4) { const k = (p.ivx * cx + p.ivz * cz) / (c * c); if (k < 0) { p.ivx -= cx * k; p.ivz -= cz * k; } } }
      let gy = W.groundY(p.x, p.z, p.h, p.y);
      p.swim = M.H(p.x, p.z) < -.7 && gy < .2;
      if (p.swim) gy = -1.2 + (this.mar ? Math.max(-.6, this.mar.altura(p.x, p.z)) : 0); // se mece con las olas
      if (inp.jump && p.y <= gy + .05 && !p.swim) p.vy = 5.2;
      p.vy -= 16 * dt; p.y += p.vy * dt;
      if (p.y <= gy) { p.y = gy; p.vy = 0; }
    } else if (p.veh && this.fis && this.fis.admite(p.veh.type)) {
      this.conducirFisico(inp, dt);
    } else if (p.mode === 'car' || p.mode === 'boat') {
      const boat = p.mode === 'boat';
      const gas = Math.max(inp.gas ? 1 : 0, inp.y > .3 ? inp.y : 0), brk = Math.max(inp.brake ? 1 : 0, inp.y < -.5 ? 1 : 0);
      const fx = Math.sin(p.h), fz = Math.cos(p.h), rx = -fz, rz = fx;
      let vf = p.vx * fx + p.vz * fz, vr = p.vx * rx + p.vz * rz;
      const F = FISICA[p.veh.type] || FISICA.sedan, moto = !boat && esMoto(p.veh.type);
      const top = boat ? (p.veh.type === 'golondrina' ? 9 : p.veh.type === 'velero' ? 7 : 24) : F[0];
      if (gas) vf += (boat ? 7 : F[1]) * gas * dt * Math.max(0, 1 - vf / top);
      if (brk) vf -= (vf > .5 ? (boat ? 8 : 24) : vf > -8 ? 7 : 0) * dt;
      vf -= vf * (boat ? .35 : gas ? .02 : .25) * dt;
      const off = !boat && !M.nearRoad(p.x, p.z, 9);
      if (off) vf -= vf * .5 * dt;
      vr *= Math.exp(-(boat ? 1.6 : moto ? 10 : inp.jump ? 1.4 : 7.5) * dt);
      const steer = -inp.x;
      p.h += steer * dt * (boat ? 1.1 : moto ? 2.2 : inp.jump ? 2.6 : 2.1) * Math.max(-1, Math.min(1, vf / (boat ? 5 : moto ? 3.5 : 7))) / (1 + Math.abs(vf) / (boat ? 40 : 34));
      p.vx = fx * vf + rx * vr; p.vz = fz * vf + rz * vr;
      p.x += p.vx * dt; p.z += p.vz * dt;
      const L = boat ? (p.veh.type === 'golondrina' ? 8 : 3) : F[3], ancho = boat ? 1.3 : F[2];
      let hit = false;
      for (const o of [L, 0, -L]) {
        const q = { x: p.x + fx * o, z: p.z + fz * o, y: p.y };
        const ox = q.x, oz = q.z;
        let h = M.collide(q, ancho);
        if (!boat) h = this.solids(q, ancho - .05) || h;
        const hh = M.H(q.x, q.z);
        if (boat ? hh > -.45 || W.groundY(q.x, q.z) > .9 : hh < -.35) { const e = -Math.sign(o || vf || 1) * .35; q.x = ox + e * fx; q.z = oz + e * fz; h = true; } // la punta que toca se aparta hacia el otro lado
        if (h) { hit = true; p.x += q.x - ox; p.z += q.z - oz; }
      }
      for (const c of [...this.traffic, ...this.loose]) {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), R = boat ? 4 : ancho + (esMoto(c.type) ? .45 : 1.45);
        if (d < R && d > .01 && (c.kind === undefined || c.kind === p.mode)) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); hit = true; if (c.v) c.v = 0; }
      }
      if (hit) { const k = 1 - Math.min(.7, dt * 9); p.vx *= k; p.vz *= k; if (Math.abs(vf) > 12) this.bump = true; }
      p.v = vf;
      if (boat) { p.y = Math.sin(t * 2 + p.x * .3) * .07; p.pitch = -Math.min(.12, Math.abs(vf) * .006); p.roll = -steer * vf * .01; }
      else {
        const gy = W.groundY(p.x, p.z, p.h, p.y);
        p.y += (gy - p.y) * Math.min(1, dt * 18);
        p.pitch = Math.atan((M.H(p.x - fx * 1.5, p.z - fz * 1.5) - M.H(p.x + fx * 1.5, p.z + fz * 1.5)) / 3);
        if (moto) p.roll += (-steer * Math.min(1, Math.abs(vf) / 13) * (p.veh.type === 'patin' ? .18 : .5) - p.roll) * Math.min(1, dt * 7);
        else p.roll = steer * Math.min(1, Math.abs(vf) / 25) * .025;
        for (const c of this.peds) if (!c.down && Math.abs(vf) > 4 && this.toca_(c, p)) { c.down = true; c.gone = 0; c.fueJugador = true; c.golpe = { x: Math.sin(p.h) * vf, z: Math.cos(p.h) * vf, fuerte: Math.abs(vf) > 4 }; this.atropellos = (this.atropellos || 0) + 1; this.mente.pasa('atropello', c.x, c.z, true); }
      }
    } else { // avion
      const ground = Math.max(M.H(p.x, p.z), 0);
      if (inp.gas) p.thr = Math.min(1, p.thr + dt * .5); if (inp.brake) p.thr = Math.max(0, p.thr - dt * .8);
      const air = p.y > ground + .4;
      p.v += (p.thr * 80 - p.v) * dt * .22 - (p.thr < .05 && !air ? 7 * dt : 0); p.v = Math.max(0, p.v);
      if (air) {
        p.roll += (inp.x * .7 - p.roll) * Math.min(1, dt * 2.5);
        p.pitch += (-inp.y * .5 - p.pitch) * Math.min(1, dt * 2);
        p.h -= p.roll * dt * .9;
        p.vy = -p.pitch * p.v * .8 - Math.max(0, 30 - p.v) * .7;
      } else {
        p.h -= inp.x * dt * 1.1 * Math.min(1, p.v / 6);
        p.roll = 0; const up = -inp.y > .3 && p.v > 30;
        p.pitch += ((up ? -.2 : 0) - p.pitch) * Math.min(1, dt * 3);
        p.vy = up ? p.v * .15 : 0;
      }
      p.x += Math.sin(p.h) * p.v * dt; p.z += Math.cos(p.h) * p.v * dt; p.y += p.vy * dt;
      p.y = Math.min(p.y, 900);
      const g2 = Math.max(M.H(p.x, p.z), 0);
      if (p.y < g2) { if (p.vy < -13 || M.H(p.x, p.z) < -.3 && p.v > 8) this.crash = true; p.y = g2; p.vy = 0; }
      const bi = M.inBuilding(p.x, p.z);
      if (bi >= 0 && p.y < M.bTop(bi) && p.v > 14) this.crash = true; else if (bi >= 0) { M.collide(p, 2); p.v *= .5; }
    }
    if (p.veh) {
      const v = p.veh, m = v.mesh; m.position.set(p.x, p.y, p.z); m.rotation.set(p.pitch, p.h, p.roll); v.x = p.x; v.z = p.z;
      if (v.type === 'bici') v.rodado = (v.rodado || 0) + Math.abs(p.v) * dt;
      if (v.sueltas) { v.giro = (v.giro + p.v * dt / meta(v.type).r) % TAU; for (const w of v.sueltas) w.rotation.set(v.giro, w.userData.del ? -inp.x * .48 : 0, 0); }
      if (v.helice) v.helice.rotation.z += (6 + p.thr * 55) * dt;
    }
  }
  solids(q, r) {
    const W = this.W, libre = this.pasaCerca ||= (x, z) => W.cercaLibre(x, z); let hit = W.fijas.choca(q, r, libre);
    for (const ch of this.W.near(q.x, q.z)) {
      for (const [x, z, s] of ch.solids) { const dx = q.x - x, dz = q.z - z, R = r + s; if (dx < R && dx > -R && dz < R && dz > -R) { const d = Math.hypot(dx, dz); if (d < R && d > .01) { q.x = x + dx / d * R; q.z = z + dz / d * R; hit = true; } } }
      if (ch.cercas?.choca(q, r, libre)) hit = true;
      for (const c of ch.parked) {
        const fx = Math.sin(c.h), fz = Math.cos(c.h), m = esMoto(c.type);
        for (const o of m ? [-.45, .45] : [-1.3, 0, 1.3]) { const dx = q.x - c.x - fx * o, dz = q.z - c.z - fz * o, R = r + (m ? .28 : .9); if (dx < R && dx > -R && dz < R && dz > -R) { const d = Math.hypot(dx, dz); if (d < R && d > .01) { q.x += dx / d * (R - d); q.z += dz / d * (R - d); hit = true; } } }
      }
    }
    for (const o of this.obstaculos) { // autobuses y tranvias en marcha: cajas orientadas
      const dx = q.x - o.x, dz = q.z - o.z; if (Math.abs(dx) > o.L + 3 || Math.abs(dz) > o.L + 3) continue;
      const fx = Math.sin(o.h), fz = Math.cos(o.h), a = dx * fx + dz * fz, b = dx * fz - dz * fx; if (Math.abs(a) > o.L + r || Math.abs(b) > o.w + r) continue;
      const e = (o.w + r - Math.abs(b)) * (b < 0 ? -1 : 1); q.x += fz * e; q.z -= fx * e; hit = true;
    }
    return hit;
  }
  prepara(t) { if (!t || (this.prep_ ||= new Set()).has(t)) return; this.prep_.add(t); (globalThis.requestIdleCallback || (f => setTimeout(f, 50)))(() => preparaPuertas(t)); }
  // dentro de los coches: tu, los demas jugadores con sus pasajeros, y los conductores del trafico que tienes cerca
  sentados(C, firstPerson) {
    const p = this.p, S = this.subida, giro = this.giroV = (this.giroV || 0) + ((this.mando?.x || 0) - (this.giroV || 0)) * .2, V = p.veh && PLAZAS[clase(p.veh)] ? p.veh : null, TV = V && clase(V); let n = 0; S.puertasAjenas();
    if (V?.viaje) { S.dibuja(C, 'taxista', V, V.type, 0, 4211); S.dibuja(C, 'yo', V, V.type, 2, p.look, { estilo: p.estilo || null, sinCabeza: firstPerson }); }
    else if (V && (PLAZAS[TV].coche || PLAZAS[TV].barco || V.type !== 'bici' && !firstPerson)) S.dibuja(C, 'yo', V, TV, 0, p.look, { estilo: p.estilo || null, giro, mira: giro * -.3, sinCabeza: firstPerson, tiron: this.zarandeo }); // en primera persona te ves las manos y las piernas
    if (V) for (const q of this.pasaje?.() || []) S.dibuja(C, 'pas' + q.plaza, V, TV, q.plaza, q.look, { tiron: this.zarandeo });
    for (const [id, { q, mesh }] of this.ajenos) {
      const TQ = claseQ(q); if (TQ && mesh && PLAZAS[TQ] && (PLAZAS[TQ].coche || PLAZAS[TQ].barco || q.sb !== undefined)) S.dibuja(C, id, { mesh }, TQ, 0, q.look, { estilo: q.estilo, u: q.sb ?? 1 });
      if (q.pa) { const [de, plaza] = q.pa, o = this.ajenos.get(de), d = de === this.miId ? V && { mesh: V.mesh, t: TV } : o?.mesh && claseQ(o.q) && { mesh: o.mesh, t: claseQ(o.q) }; if (d) S.dibuja(C, id, d, d.t, plaza, q.look, { estilo: q.estilo, u: q.sb ?? 1 }); }
    }
    if (p.mode === 'copiloto') { const o = this.ajenos.get(p.va.id); if (o?.mesh) S.dibuja(C, 'yo', { mesh: o.mesh }, p.va.tipo, p.va.plaza, p.look, { estilo: p.estilo || null, sinCabeza: firstPerson }); }
    for (const s of this.saliendo || []) S.dibuja(C, s, s.v, clase(s.v), 0, s.look, { u: Math.max(0, s.u) });
    for (const v of this.loose) if (v.dentro !== undefined) S.dibuja(C, v, v, v.type, 0, v.dentro);
    const R = (this.W.modesta ? 20 : 30) * (this.lodK || 1), tope = this.maxCuerpos || 10;
    for (const c of this.traffic) { if (n >= tope) break; if (c.vacio && c.averiado < 20) c.averiado = 60; if (c.vacio || !PLAZAS[c.type]?.coche || Math.abs(c.x - p.x) > R || Math.abs(c.z - p.z) > R) continue; n++; S.dibuja(C, c, c, c.type, 0, c.look); if (c.look % 10 < 4 && !c.taxi && n < tope) { n++; S.dibuja(C, 'cop' + c.look, c, c.type, 1, c.look + 313); } else if (c.taxi && c.look % 3 === 0) S.dibuja(C, 'cli' + c.look, c, c.type, 2, c.look + 177); }
  }
  drawPeople(peers, firstPerson, cam, camara) { // quien queda pegado a la camara no se dibuja: se le veria por dentro
    // lo que queda a la espalda de la camara ni se calcula ni se manda a la grafica (salvo lo que esta al lado)
    this.fueraVista = null;
    if (camara) { const e = camara.matrixWorld.elements, n = Math.hypot(e[8], e[10]); if (n > .5) { const ux = -e[8] / n, uz = -e[10] / n, ox = e[12], oz = e[14]; this.fueraVista = (x, z) => { const dx = x - ox, dz = z - oz, d2 = dx * dx + dz * dz; return d2 > 144 && dx * ux + dz * uz < .42 * Math.sqrt(d2); }; } }
    const C = this.crowd, p = this.p; C.mio = p.look; C.suelo = this._sueloC ||= (x, z) => this.W.groundY(x, z); C.begin(p.x, p.z); const andando = this.conPaso = this.andares(); this.radares?.gente(C); this.canis?.gente(C);
    const heroD = (this.W.modesta && this.W.R <= 2 ? 10 : 12) * Math.min(1.2, this.lodK || 1);
    for (const c of this.traffic) {
      const d = Math.abs(c.x - p.x) + Math.abs(c.z - p.z);
      const lod = this.bajo ? (d < 40 ? 1 : 2) : d < heroD ? 0 : d < 68 * Math.min(1.25, this.lodK || 1) ? 1 : 2;
      if (c.geoRota && c.mesh.geometry === c.geoRota && d < 90) c.lod = -1;
      else if (c.mesh.userData.puertas) c.lod = -1; // con puertas abiertas o arrancadas se queda el modelo completo
      else if (c.lod !== lod) { c.lod = lod; c.mesh.geometry = carGeo(c.type, c.color, lod); }
      c.mesh.castShadow = !this.bajo && d < 32 && (d < 16 || !this.fueraVista?.(c.x, c.z));
      if (c.mesh.userData.blob) c.mesh.userData.blob.visible = !!this.bajo;
    }
    for (const c of this.loose) if (c.kind === 'car' && !c.mesh.userData.puertas && !(c.geoRota && c.mesh.geometry === c.geoRota)) {
      const d = Math.abs(c.x - p.x) + Math.abs(c.z - p.z);
      const lod = this.bajo ? (d < 40 ? 1 : 2) : d < 15 ? 0 : d < 75 ? 1 : 2;
      if (c.lod !== lod) { c.lod = lod; c.mesh.geometry = carGeo(c.type, c.color, lod); }
      if (c.mesh.userData.blob) c.mesh.userData.blob.visible = !!this.bajo;
    }
    if (p.veh?.mesh.userData.blob) p.veh.mesh.userData.blob.visible = !!this.bajo;
    this.sentados(C, firstPerson);
    // quien va en moto, vespa o patinete se ve encima
    if (p.veh && !firstPerson && esMoto(p.veh.type) && (!PLAZAS[p.veh.type] || p.veh.type === 'bici')) this.subida.jinete(C, 'yo', { x: p.x, y: p.y, z: p.z, h: p.h, roll: p.roll, rodado: p.veh.rodado }, p.veh.type, p.look, p.estilo || null);
    for (const c of this.traffic) if (esMoto(c.type) && Math.abs(c.x - p.x) + Math.abs(c.z - p.z) < 160) this.subida.jinete(C, c, { x: c.x, y: c.mesh.position.y, z: c.z, h: c.h, roll: c.mesh.rotation.z, rodado: c.rodado }, c.type, c.look);
    this.deporte.dibuja(C); this.playa.dibuja(C, this.reloj || 0);
    this.extras?.(C); this.servicios?.dibuja(C); this.mundo?.dibuja(C);
    for (const q of peers) if (q.m === 1 && esMoto(q.vt) && q.sb === undefined) this.subida.jinete(C, 'p' + q.id, { x: q.x, y: q.y, z: q.z, h: q.h, roll: q.rl, rodado: (this.reloj || 0) * 4 }, q.vt, q.look, q.estilo || null);
    if (p.muneco) C.muneco(p.muneco, p.look, 0, p.estilo || null, firstPerson ? { sinCabeza: true } : null);
    else if (p.subida && !p.subida.anda) { if (!firstPerson && p.subida.o) this.subida.dibuja(C, 'yo', p.subida.v, p.subida.tipo, p.subida.plaza, p.look, { desde: p.subida.desde, u: p.subida.u, estilo: p.estilo || null }); }
    else if (p.mode === 'foot' && !firstPerson && !(cam && Math.hypot(p.x - cam.x, p.z - cam.z) < .6 && Math.abs(cam.y - p.y - 1) < 1.3)) {
      // siempre su cuerpo fisico: anda, corre, nada, pega y apunta con el. Solo sin motor de fisica se dibuja la guia
      const fuego = p.arma === 'pistola' || p.arma === 'escopeta', P = this._py ||= {}; P.arma = !p.swim && fuego ? p.arma : ''; P.paraguas = !p.swim && p.arma === 'paraguas' ? '#1b3252' : false; P.cigarro = !fuego && !P.paraguas && p.fuma > 0;
      if (p.cuerpo) C.muneco(p.cuerpo, p.look, 0, p.estilo || null, P);
      else C.muneco(this.miGuia(this.dtAndar || 0), p.look, 0, p.estilo || null, P);
    }
    for (const q of peers) if (q.muneco) C.muneco(q.muneco, q.look, 0, q.estilo || null); else if (q.m === 0 && !q.dentro && !q.pa && q.hp > 0) { q.andante ||= creaAndante(q.look || 1); q.andante.actualiza(this.dtAndar || 0, { x: q.x, z: q.z, h: q.h, v: q.s || 0 }, () => q.y); C.muneco(q.cuerpo || q.andante, q.look, 0, q.estilo || null, q.aim > 0 ? { arma: 'pistola' } : null); }
    else if (q.m === 0 && !q.dentro && !q.pa) this.caidoLejos(C, q, q.y, q.look, 0, q.estilo || null);
    const pr = this._pr ||= { movil: false, cigarro: false, paraguas: false, caido: false };
    for (const c of this.peds) {
      if (!c.down && !c.muneco && this.fueraVista?.(c.x, c.z)) continue;
      if (c.subiendo && !c.down && !c.muneco) { this.subida.dibuja(C, c, c.subiendo.v, clase(c.subiendo.v), 0, c.look, { u: c.subiendo.u }); continue; }
      C.manos = c.mente?.manos > 0;
      pr.movil = c.llama > 0 || c.hojea > 0; pr.cigarro = !!c.fuma; pr.paraguas = !c.down && !c.muneco && !c.susto ? (c.paraguas || false) : false; pr.caido = !!c.down || !!c.muneco;
      if (c.muneco) C.muneco(c.muneco, c.look, c.beach, null, pr);
      else if (andando.has(c)) C.muneco(c.cuerpo || c.andante, c.look, c.beach, null, pr);
      else if (c.sit && !c.down) { c.posado ||= creaPosado(); c.fs ??= (c.look % 97) / 15; if (((this.nSit = (this.nSit || 0) + 1) + c.look) % (Math.abs(c.x - p.x) + Math.abs(c.z - p.z) < 50 ? 1 : 4) === 0 || !c.posado.cuerpos.pelvis) c.posado.posa(objetivo(c.beach ? 'toalla' : 'silla', this.reloj || 0, c.fs), { x: c.x, y: c.beach ? this.M.H(c.x, c.z) : this.W.groundY_(c), z: c.z, h: c.h }); C.muneco(c.posado, c.look, c.beach); }
      else if (c.down) this.caidoLejos(C, c, c.beach ? this.M.H(c.x, c.z) : this.W.groundY_(c), c.look, c.beach);
    }
    C.manos = false; C.end();
    // intermitentes al girar y 4 intermitentes de emergencia en coches detenidos/averiados o controles
    if (this.intermitentes) {
      const parp = ((this.reloj || 0) * 1.8) % 1 < .5;
      let ni = 0; const O = this._indObj;
      const pon = (x, y, z, h, lx, lz) => {
        if (ni >= 128) return;
        const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
        O.position.set(x + rx * lx + fx * lz, y + .62, z + rz * lx + fz * lz);
        O.rotation.set(0, h, 0); O.updateMatrix();
        this.intermitentes.setMatrixAt(ni++, O.matrix);
      };
      if (parp) {
        for (const c of this.traffic) {
          if (esDos(c.type) || Math.abs(c.x - p.x) > 85 || Math.abs(c.z - p.z) > 85) continue;
          const aver = (c.averiado || 0) > .2 || c.orilla > .3, giro = c.giroInd || 0;
          if (!aver && Math.abs(giro) < .24) continue;
          const y = c.mesh.position.y, lados = aver ? [-.86, .86] : [giro > 0 ? .86 : -.86];
          for (const s of lados) { pon(c.x, y, c.z, c.h, s, 2.02); pon(c.x, y, c.z, c.h, s, -2.02); }
        }
        // patrullas paradas en control: 4 intermitentes de emergencia visibles de lejos
        for (const c of this.patrullas?.() || []) {
          if (c.modo !== 'control' || c.v > .6 || !c.mesh || Math.abs(c.x - p.x) > 110 || Math.abs(c.z - p.z) > 110) continue;
          for (const s of [-.88, .88]) { pon(c.x, c.mesh.position.y, c.z, c.h, s, 2.08); pon(c.x, c.mesh.position.y, c.z, c.h, s, -2.08); }
        }
        // coche del jugador al girar en ciudad
        if (p.mode === 'car' && p.veh && !esDos(p.veh.type) && p.veh.type !== 'tramc' && p.veh.type !== 'kart' && Math.abs(this.giroV || 0) > .42 && Math.abs(p.v) < 16) {
          const s = (this.giroV || 0) < 0 ? .86 : -.86;
          pon(p.x, p.y, p.z, p.h, s, 2.02); pon(p.x, p.y, p.z, p.h, s, -2.02);
        }
      }
      this.intermitentes.count = ni;
      if (ni) this.intermitentes.instanceMatrix.needsUpdate = true;
    }
  }
}Object.assign(Sim.prototype, CARRIL);
function inside(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > z) !== (p[j].y > z) && x < (p[j].x - p[i].x) * (z - p[i].y) / (p[j].y - p[i].y) + p[i].x) c = !c;
  return c;
}
