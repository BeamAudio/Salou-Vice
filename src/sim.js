// Jugador, fisica de vehiculos, trafico, peatones, barcos y avion de linea
import * as THREE from 'three';
import { libres } from './barcos.js';
import { boatGeo, BOATS } from './models.js';
import { carGeo, geoVeh, pieza, ejes, meta, CARCOL, CARTYPES, FISICA, esMoto } from './flota.js';
import { Crowd, stride } from './people.js';
import { DRIVE, hash } from './map.js';
import { creaRed } from './red.js';
import { creaTrafico } from './trafico.js';
import { creaLuces } from './luces.js';
import { creaDeporte } from './deporte.js';
import { creaPlaya } from './playa.js';
import { pasoPeatones, acompanantes, panico } from './peatones.js';
const rnd = Math.random, TAU = Math.PI * 2;
// reparto del trafico: sobre todo turismos, y muchas motos como en cualquier pueblo de costa
const REPARTO = [['sedan', .21], ['hatch', .48], ['suv', .68], ['van', .77], ['sport', .81], ['moto', .86], ['vespa', .94], ['patin', 1]];
const tipoCalle = () => { const r = rnd(); return REPARTO.find(t => r < t[1])[0]; };
const avionGeo = (type, acento, lod = 0) => geoVeh(type === 'big' ? 'big' : 'small', '#eef0f1', lod, acento);
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

export class Sim {
  constructor(scene, M, W) {
    this.scene = scene; this.M = M; this.W = W;
    this.crowd = new Crowd(scene, matchMedia('(pointer: coarse)').matches ? 96 : 200);
    this.traffic = []; this.peds = []; this.boats = []; this.loose = [];
    this.p = { mode: 'foot', x: 0, y: 2, z: 0, h: 0, v: 0, vx: 0, vz: 0, vy: 0, phase: 0, hp: 100, veh: null, pitch: 0, roll: 0, thr: 0, look: (rnd() * 9999) | 0, swim: false };
    this.maxCars = 30; this.maxPeds = 55; this.obstaculos = [];
    this.red = creaRed(M); this.trafico = creaTrafico(M, this.red); this.saltos = 0; this.luces = creaLuces(scene, M, this.red); this.deporte = creaDeporte(scene, M, this); this.playa = creaPlaya(scene, M, this, this.deporte); this.porTramo = new Map(); this.andando = new Map();
    this.parkedBoats(); this.airport();
  }
  mesh(geo, mat, beam) {
    const m = new THREE.Mesh(geo, mat || this.W.m.car); m.castShadow = true; m.rotation.order = 'YXZ'; this.scene.add(m);
    if (beam) { const b = new THREE.Mesh(this.beamGeo || (this.beamGeo = new THREE.PlaneGeometry(6, 11).rotateX(-Math.PI / 2)), this.W.m.beam); b.position.set(0, .08, 7.4); if (beam === 2) b.scale.set(.55, 1, .7), b.position.z = 5; m.add(b); }
    return m;
  }
  vehicle(kind, type, color, x, z, h) {
    const geo = kind === 'car' ? carGeo(type, color) : kind === 'boat' ? boatGeo(type) : avionGeo(type, color);
    const v = { kind, type, color, x, z, y: kind === 'boat' ? 0 : this.M.H(x, z), h, mesh: this.mesh(geo, kind === 'boat' ? this.W.m.boat : null, kind !== 'car' || type === 'patin' ? 0 : esMoto(type) ? 2 : 1) };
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
  next(c) {
    const node = c.dir > 0 ? c.e.b : c.e.a, ped = c.ped;
    const inx = this.M.at(c.e, c.dir > 0 ? c.e.len : 0);
    const hx = inx.dx * c.dir, hz = inx.dz * c.dir;
    const opts = [];
    for (const e of this.M.nodes.get(node) || []) {
      if (ped ? (e.cls < 3 || e.cls === 10) : e.cls >= DRIVE) continue;
      const dir = e.a === node ? 1 : -1;
      if (!ped && e.one && dir < 0) continue;
      if (e === c.e) continue;
      const q = this.M.at(e, dir > 0 ? Math.min(4, e.len) : Math.max(0, e.len - 4));
      const dot = q.dx * dir * hx + q.dz * dir * hz;
      const lejos = this.vida && (c.meta || c.destino) ? this.vida.rumbo(c, this.M.at(e, dir > 0 ? Math.min(30, e.len) : Math.max(0, e.len - 30))) : 1;
      opts.push({ e, dir, w: Math.max(.05, dot + 1.1) ** 2 * (e.cls === 8 ? .15 : 1) * lejos });
    }
    if (!opts.length) { if (c.e.one && !ped) return false; c.s = 0; c.dir = -c.dir; return true; }
    let tot = 0; for (const o of opts) tot += o.w; let r = rnd() * tot;
    for (const o of opts) if ((r -= o.w) <= 0) { c.e = o.e; c.dir = o.dir; c.s = 0; return true; }
    c.e = opts[0].e; c.dir = opts[0].dir; c.s = 0; return true;
  }
  // el siguiente tramo que tomara un coche, sin moverlo aun
  sigue(c) {
    const o = { e: c.e, dir: c.dir, s: c.s, ped: false, x: c.x, z: c.z, destino: c.destino };
    if (!this.next(o) || (o.e === c.e && o.dir !== c.dir && this.M.nodes.get(c.dir > 0 ? c.e.b : c.e.a)?.length > 1)) return null;
    return { e: o.e, dir: o.dir };
  }
  // ¿hay alguien a menos de r de este punto?
  peatonEn(x, z, r) {
    for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++)
      for (const q of this.andando.get(i * 16384 + j) || []) if (Math.abs(q.x - x) < r && Math.abs(q.z - z) < r) return true;
    return false;
  }
  susto(x, z, r) { panico(this, x, z, r); }
  target(c) {
    const q = this.M.at(c.e, c.dir > 0 ? c.s : c.e.len - c.s);
    const lane = c.ped ? (c.e.cls >= 11 ? c.side * Math.min(c.e.hw * .6, 2) : c.side * (c.e.hw + .9 + (c.side > 0 ? this.W.parkW(c.e) : 0))) : c.type === 'patin' ? Math.max(.6, c.e.hw - .6) * (c.e.one ? c.side : 1) : (c.e.one ? (c.e.hw > 3.6 ? c.side * 1.6 : 0) : Math.min(2.4, c.e.hw / 2));
    const s = c.ped ? 1 : c.dir;
    return { x: q.x + q.mx * s * lane, z: q.z + q.mz * s * lane, h: Math.atan2(q.dx * c.dir, q.dz * c.dir) };
  }
  // cuanta gente y cuantos coches toca segun la hora y la cercania a las discotecas (1 = lo normal a mediodia)
  afluencia() {
    const h = this.hora ?? 13, p = this.p, curva = L => (L.find(([a]) => h < a) || L[L.length - 1])[1];
    let peds = curva([[1, .9], [4, .35], [7, .12], [10, .55], [14, 1], [17, .75], [22, 1.15], [24, .9]]), cars = curva([[1, .5], [5, .22], [7, .45], [10, 1.2], [18, 1], [22, 1.2], [24, .75]]);
    const zona = !!this.fiesta?.some(d => Math.hypot(d.x - p.x, d.z - p.z) < 260);
    if (zona) { if (h >= 23 || h < 4) { peds = 2; cars = Math.max(cars, 1.1); } else if (h < 6) { peds = 1.3; cars = 1; } else if (h >= 22) peds = 1.5; }
    return { peds, cars, zona, cola: zona && (h >= 23 || h < 5) };
  }
  // colas en la puerta de las discotecas
  colas(hay) {
    const p = this.p;
    for (let i = this.peds.length - 1; i >= 0; i--) if (this.peds[i].cola && !hay) this.peds.splice(i, 1);
    if (!hay) return;
    for (const d of this.fiesta) {
      if (Math.hypot(d.x - p.x, d.z - p.z) > 150 || this.peds.some(c => c.cola === d)) continue;
      // la cola sale de la puerta hacia la calle y sigue pegada a la fachada, por donde haya sitio
      const s = -Math.sin(d.h || 0), k = -Math.cos(d.h || 0), n = this.hora >= 0 && this.hora < 4 ? 9 : 5, libre = (x, z) => this.M.inBuilding(x, z) < 0;
      let fuera = 0, lado = 0; for (let o = 1; o <= 9 && !fuera; o += .5) for (const sg of [1, -1]) if ([0, 1, 2, 3].every(i => libre(d.x + s * o + k * sg * i * 1.5, d.z + k * o - s * sg * i * 1.5))) { fuera = o; lado = sg; break; }
      if (!fuera) continue;
      for (let i = 0; i < n; i++) { const u = .6 + i * .75, x = d.x + s * fuera + k * lado * u, z = d.z + k * fuera - s * lado * u; if (libre(x, z)) this.peds.push({ cola: d, x, z, h: Math.atan2(-k * lado, s * lado) + (rnd() - .5) * .5, v: 0, phase: 0, look: rnd() * 9999 | 0, gone: 0 }); }
    }
  }
  populate() {
    const p = this.p, af = this.afluencia(), maxC = Math.round(this.maxCars * af.cars), maxP = Math.round(this.maxPeds * af.peds);
    this.colas(af.cola);
    // si la hora o la zona piden menos gente, se van retirando los mas lejanos
    const sobra = (L, max, fuera) => { if (L.length <= max) return; let j = -1, bd = 70; L.forEach((c, i) => { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d > bd && !c.cola && !c.fijo) { bd = d; j = i; } }); if (j >= 0) { fuera?.(L[j]); L.splice(j, 1); } };
    sobra(this.traffic, maxC, c => this.scene.remove(c.mesh)); sobra(this.peds, maxP);
    for (let i = this.traffic.length - 1; i >= 0; i--) { const c = this.traffic[i]; if (Math.hypot(c.x - p.x, c.z - p.z) > 380 || c.dead) { this.scene.remove(c.mesh); this.traffic.splice(i, 1); } }
    for (let i = this.peds.length - 1; i >= 0; i--) { const c = this.peds[i]; if (Math.hypot(c.x - p.x, c.z - p.z) > 190 || c.gone > 5) this.peds.splice(i, 1); }
    const first = !this.started; this.started = true;
    for (let k = 0; k < (first ? 30 : 2) && this.traffic.length < maxC; k++) {
      const r = this.spawnOnRoad(p.x, p.z, first ? 20 : 110, 300, e => e.cls < 8); if (!r) continue;
      const dir = r.e.one || rnd() < .5 ? 1 : -1;
      let type = tipoCalle(); if (type === 'patin' && r.e.cls < 3) type = 'hatch';
      const c = { e: r.e, dir, s: dir > 0 ? r.s : r.e.len - r.s, side: rnd() < .5 ? -1 : 1, v: 6, type, color: CARCOL[rnd() * CARCOL.length | 0], look: rnd() * 9999 | 0 };
      Object.assign(c, this.target(c)); if (Math.hypot(c.x - p.x, c.z - p.z) < 14 || this.traffic.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 9)) continue;
      c.mesh = this.mesh(carGeo(c.type, c.color), null, esMoto(c.type) ? 2 : 1); this.traffic.push(c);
    }
    for (let k = 0; k < (first ? 70 : 3) && this.peds.length < maxP; k++) {
      let c;
      const a = rnd() * TAU, d = 8 + rnd() * (af.zona && maxP > this.maxPeds ? 70 : 120), bx = p.x + Math.cos(a) * d, bz = p.z + Math.sin(a) * d;
      if (this.M.playa(bx, bz) && this.M.H(bx, bz) > .3 && (this.hora === undefined || this.hora > 9 && this.hora < 20.5)) c = { beach: true, x: bx, z: bz, h: rnd() * TAU, sit: rnd() < .6 };
      else {
        const r = this.spawnOnRoad(p.x, p.z, first ? 6 : 60, 150, e => e.cls >= 3 && e.cls !== 10); if (!r || !this.M.urban(r.x, r.z)) continue;
        c = { ped: true, e: r.e, dir: rnd() < .5 ? 1 : -1, side: rnd() < .5 ? -1 : 1, v: 1 + rnd() * .7 };
        c.s = c.dir > 0 ? r.s : r.e.len - r.s; Object.assign(c, this.target(c));
        if (this.M.inBuilding(c.x, c.z) >= 0) continue;
      }
      c.look = this.nl = (this.nl || (rnd() * 9999 | 0)) + 1; c.phase = rnd() * 9; c.gone = 0; this.peds.push(c);
      if (c.ped) acompanantes(this, c, maxP - this.peds.length);
    }
    // barcos navegando
    this.boats = this.boats.filter(b => { const ok = Math.hypot(b.x - p.x, b.z - p.z) < 1300; if (!ok) this.scene.remove(b.mesh); return ok; });
    for (let t = 0; t < 40 && this.boats.length < 12; t++) {
      const a = rnd() * TAU, d = 90 + rnd() * 700, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (this.M.H(x, z) > -4) continue;
      const type = BOATS[rnd() * 4 | 0];
      this.boats.push({ x, z, h: rnd() * TAU, v: type === 'velero' ? 3 : type === 'moto' ? 13 : type === 'golondrina' ? 5 : 9, type, turn: 0, mesh: this.mesh(boatGeo(type), this.W.m.boat) });
    }
  }
  stepNPC(dt, t) {
    const p = this.p, M = this.M;
    // los peatones en una rejilla, para que quien conduce sepa si hay alguien en un paso
    this.andando.clear();
    for (const c of this.peds) if (!c.down) { const k = Math.floor(c.x / 8) * 16384 + Math.floor(c.z / 8); const l = this.andando.get(k); l ? l.push(c) : this.andando.set(k, [c]); }
    if (p.mode === 'foot') { const k = Math.floor(p.x / 8) * 16384 + Math.floor(p.z / 8); const l = this.andando.get(k); l ? l.push(p) : this.andando.set(k, [p]); }
    this.trafico.paso(this, dt, t); this.luces(p, t); this.playa.paso(p); this.deporte.paso(dt, p); this.reloj = t;
    for (const c of this.traffic) {
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      const g = this.target(c), k = Math.min(1, dt * 7);
      if (c.esquiva) { const o = Math.min(1, c.esquiva, 6 - c.esquiva) * 2.8; g.x += Math.cos(g.h) * o; g.z -= Math.sin(g.h) * o; }
      if (c.orilla > .05) { g.x -= Math.cos(g.h) * c.orilla; g.z += Math.sin(g.h) * c.orilla; }
      if (c.con.zigzag) { const w = Math.sin(t * 1.7 + c.look) * .7; g.x += Math.cos(g.h) * w; g.z -= Math.sin(g.h) * w; }
      const dh = angDiff(g.h, c.h); c.x += (g.x - c.x) * k; c.z += (g.z - c.z) * k; c.h += dh * Math.min(1, dt * 6);
      if (esMoto(c.type)) c.mesh.rotation.z += (Math.max(-.4, Math.min(.4, -dh * c.v * .09)) - c.mesh.rotation.z) * Math.min(1, dt * 5);
      const y = M.H(c.x, c.z) + .06;
      c.mesh.position.set(c.x, y, c.z); c.mesh.rotation.y = c.h;
      c.mesh.rotation.x = Math.atan((M.H(c.x - fx * 1.5, c.z - fz * 1.5) - M.H(c.x + fx * 1.5, c.z + fz * 1.5)) / 3);
    }
    pasoPeatones(this, dt, t); this.vida?.paso(dt, this.sirenas?.() || []);
    if (p.mode === 'foot') for (const c of this.peds) { const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (!c.down && d < .9 && d > .01) { c.x = p.x + dx / d * .9; c.z = p.z + dz / d * .9; } }
    for (const b of this.boats) {
      b.turn += (rnd() - .5) * dt * .5; b.turn *= .99;
      const ax = b.x + Math.sin(b.h) * 45, az = b.z + Math.cos(b.h) * 45;
      b.h += (M.H(ax, az) > -2.5 ? 1.2 : b.turn) * dt;
      b.x += Math.sin(b.h) * b.v * dt; b.z += Math.cos(b.h) * b.v * dt;
      b.mesh.position.set(b.x, Math.sin(t * 1.6 + b.x) * .08, b.z); b.mesh.rotation.set(Math.sin(t * 1.3 + b.z) * .02 - b.v * .004, b.h, -b.turn * .25);
    }
    if (this.airliner) {
      const len = this.circuit._len || (this.circuit._len = this.circuit.getLength());
      const u0 = this.airT, pos = this.circuit.getPointAt(u0);
      const speed = pos.y - M.H(pos.x, pos.z) < 6 ? 45 + 30 * Math.min(1, u0 * 8) : 85;
      this.airT = (u0 + speed * dt / len) % 1;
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
    for (const ch of this.W.near(p.x, p.z)) for (const q of ch.parked) test(q.x, q.z, radio(q.type), { ch, parked: q });
    return best;
  }
  enter() {
    const p = this.p, f = this.findVehicle(); if (!f) return false;
    let v;
    if (f.loose) v = f.loose;
    else if (f.car) {
      const c = f.car; this.scene.remove(c.mesh); this.traffic.splice(this.traffic.indexOf(c), 1);
      v = this.vehicle('car', c.type, c.color, c.x, c.z, c.h);
      this.peds.push({ x: c.x + Math.cos(c.h) * 1.8, z: c.z - Math.sin(c.h) * 1.8, h: c.h, look: rnd() * 999 | 0, phase: 0, gone: 0, down: true });
    } else if (f.boat) { const b = f.boat; this.scene.remove(b.mesh); this.boats.splice(this.boats.indexOf(b), 1); v = this.vehicle('boat', b.type, '', b.x, b.z, b.h); }
    else { const q = f.parked; this.W.takeParked(f.ch, q); v = this.vehicle('car', q.type, q.color, q.x, q.z, q.h); }
    this.loose.splice(this.loose.indexOf(v), 1); this.ruedas(v, true);
    Object.assign(p, { mode: v.kind, veh: v, x: v.x, z: v.z, y: v.y, h: v.h, v: 0, vx: 0, vz: 0, vy: 0, thr: 0, pitch: 0, roll: 0, swim: false });
    return true;
  }
  exit(force) {
    const p = this.p, v = p.veh; if (!v) return false;
    if (!force && Math.hypot(p.vx, p.vz) > 9) return false;
    Object.assign(v, { x: p.x, z: p.z, y: p.y, h: p.h }); v.mesh.position.set(p.x, p.y, p.z); v.mesh.rotation.set(0, p.h, 0);
    this.ruedas(v, false); this.loose.push(v);
    while (this.loose.length > 90) { const o = this.loose.shift(); this.scene.remove(o.mesh); }
    const d = p.mode === 'plane' ? 3.5 : p.mode === 'boat' ? (v.type === 'golondrina' ? 4.5 : 2.6) : 1.9;
    let x = p.x + Math.cos(p.h) * d, z = p.z - Math.sin(p.h) * d;
    if (p.mode === 'boat') { // busca tierra o muelle cerca
      for (let r = 2; r < 9; r += 1.5) for (let a = 0; a < TAU; a += .6) { const nx = p.x + Math.cos(a) * r, nz = p.z + Math.sin(a) * r; if (this.W.groundY(nx, nz) > .2) { x = nx; z = nz; r = 99; break; } }
    }
    Object.assign(p, { mode: 'foot', veh: null, x, z, v: 0, vx: 0, vz: 0, vy: 0, pitch: 0, roll: 0 });
    if (v.kind !== 'plane') p.y = this.W.groundY(x, z);
    return true;
  }
  // al volante se sueltan las ruedas de la carroceria para que giren (y las delanteras, para que doblen)
  ruedas(v, on) {
    if (v.kind !== 'car') return;
    if (!on) { for (const w of v.sueltas || []) v.mesh.remove(w); v.sueltas = null; v.mesh.material = this.W.m.car; v.mesh.geometry = carGeo(v.type, v.color, 0); return; }
    const M = meta(v.type); v.mesh.geometry = geoVeh(v.type, v.color, 0, undefined, false); v.giro = 0;
    v.sueltas = ejes(v.type).map(([x, z, esp, del]) => { const w = new THREE.Mesh(pieza('r_' + v.type), this.W.m.car); w.position.set(x, M.r, z); w.scale.x = esp ? -1 : 1; w.rotation.order = 'YXZ'; w.castShadow = true; w.userData.del = del && !esMoto(v.type); v.mesh.add(w); return w; });
  }
  teleport(x, z) {
    if (this.p.veh) this.exit(true);
    const r = this.M.nearRoad(x, z, 250, e => e.cls >= 2 && e.cls <= 7 || e.cls === 11);
    const p = this.p;
    if (r) { const o = r.e.cls === 11 ? 0 : r.e.hw + (r.e.eje ? 2.5 : 1); p.x = r.x - r.dz * o; p.z = r.z + r.dx * o; p.h = Math.atan2(r.dx, r.dz); if (this.M.inBuilding(p.x, p.z) >= 0) { p.x = r.x; p.z = r.z; } }
    else { p.x = x; p.z = z; }
    p.y = this.W.groundY(p.x, p.z); p.vy = 0; this.started = false;
    for (const c of this.traffic) c.dead = true; this.peds.length = 0;
    this.cocheCerca();
  }
  // si no hay ningun coche a mano, aparca uno al lado
  cocheCerca() {
    const p = this.p, n = this.M.nearRoad(p.x - Math.sin(p.h) * 9, p.z - Math.cos(p.h) * 9, 30, e => e.cls < 8);
    if (n && ![...this.W.near(p.x, p.z)].some(c => c.parked.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 30))) { const o = Math.max(0, n.e.hw - 1); const cx = n.x - n.dz * o, cz = n.z + n.dx * o; if (!this.loose.some(v => Math.hypot(v.x - cx, v.z - cz) < 6)) this.vehicle('car', CARTYPES[rnd() * 4 | 0], CARCOL[rnd() * CARCOL.length | 0], cx, cz, Math.atan2(n.dx, n.dz)); }
    return !!n;
  }
  // ------------------------------------------------------------- jugador
  step(dt, t, inp, camYaw) {
    const p = this.p, M = this.M, W = this.W; p.aim = Math.max(0, (p.aim || 0) - dt);
    if (p.mode === 'foot') {
      let mx = inp.x, my = inp.y; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      const sp = p.swim ? 2.2 : inp.run ? 6.2 : 2.5, go = l > .08; p.sv = p.sv || 0; // se anda; para correr, el boton
      if (go) p.dir = camYaw + Math.atan2(-mx, my); p.sv += ((go ? sp * Math.min(1, l) : 0) - p.sv) * Math.min(1, dt * (go ? 6 : 11));
      if (p.sv > .06) {
        const a = p.dir;
        p.h += angDiff(a, p.h) * Math.min(1, dt * 12);
        const s = p.sv;
        p.x += Math.sin(a) * s * dt; p.z += Math.cos(a) * s * dt; p.v = s; p.phase += s * dt * stride(s);
      } else p.v = 0;
      M.collide(p, .38);
      this.solids(p, .35);
      let gy = W.groundY(p.x, p.z);
      p.swim = M.H(p.x, p.z) < -.7 && gy < .2;
      if (p.swim) gy = -1.2;
      if (inp.jump && p.y <= gy + .05 && !p.swim) p.vy = 5.2;
      p.vy -= 16 * dt; p.y += p.vy * dt;
      if (p.y <= gy) { p.y = gy; p.vy = 0; }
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
        const gy = W.groundY(p.x, p.z);
        p.y += (gy - p.y) * Math.min(1, dt * 18);
        p.pitch = Math.atan((M.H(p.x - fx * 1.5, p.z - fz * 1.5) - M.H(p.x + fx * 1.5, p.z + fz * 1.5)) / 3);
        if (moto) p.roll += (-steer * Math.min(1, Math.abs(vf) / 13) * (p.veh.type === 'patin' ? .18 : .5) - p.roll) * Math.min(1, dt * 7);
        else p.roll = steer * Math.min(1, Math.abs(vf) / 25) * .025;
        for (const c of this.peds) if (!c.down && Math.abs(vf) > 4 && Math.hypot(c.x - p.x, c.z - p.z) < 1.7) { c.down = true; c.gone = 0; this.atropellos = (this.atropellos || 0) + 1; }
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
      if (v.sueltas) { v.giro = (v.giro + p.v * dt / meta(v.type).r) % TAU; for (const w of v.sueltas) w.rotation.set(v.giro, w.userData.del ? -inp.x * .48 : 0, 0); }
      if (v.helice) v.helice.rotation.z += (6 + p.thr * 55) * dt;
    }
  }
  solids(q, r) {
    let hit = false;
    for (const ch of this.W.near(q.x, q.z)) {
      for (const [x, z, s] of ch.solids) { const dx = q.x - x, dz = q.z - z, R = r + s; if (dx < R && dx > -R && dz < R && dz > -R) { const d = Math.hypot(dx, dz); if (d < R && d > .01) { q.x = x + dx / d * R; q.z = z + dz / d * R; hit = true; } } }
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
  drawPeople(peers, firstPerson, cam) { // quien queda pegado a la camara no se dibuja: se le veria por dentro
    const C = this.crowd, p = this.p; C.begin(p.x, p.z);
    for (const c of this.traffic) { const d = Math.abs(c.x - p.x) + Math.abs(c.z - p.z); c.mesh.geometry = c.geoRota && c.mesh.geometry === c.geoRota && d < 90 ? c.geoRota : carGeo(c.type, c.color, d < 15 * (this.lodK || 1) ? 0 : d < 75 * (this.lodK || 1) ? 1 : 2); }
    for (const c of this.traffic) c.mesh.castShadow = Math.abs(c.x - p.x) + Math.abs(c.z - p.z) < 60;
    for (const c of this.loose) if (c.kind === 'car' && !(c.geoRota && c.mesh.geometry === c.geoRota)) { const d = Math.abs(c.x - p.x) + Math.abs(c.z - p.z); c.mesh.geometry = carGeo(c.type, c.color, d < 15 ? 0 : d < 75 ? 1 : 2); }
    // quien va en moto, vespa o patinete se ve encima
    if (p.veh && !firstPerson && esMoto(p.veh.type)) C.add(p.x, p.y, p.z, p.h, 0, 0, p.look, 0, p.veh.type, 0, 0, p.roll);
    for (const c of this.traffic) if (esMoto(c.type) && Math.abs(c.x - p.x) + Math.abs(c.z - p.z) < 160) C.add(c.x, c.mesh.position.y, c.z, c.h, 0, 0, c.look, 0, c.type, 0, 0, c.mesh.rotation.z);
    this.deporte.dibuja(C); this.playa.dibuja(C, this.reloj || 0);
    this.extras?.(C);
    for (const q of peers) if (q.m === 1 && esMoto(q.vt)) C.add(q.x, q.y, q.z, q.h, 0, 0, q.look, 0, q.vt, 0, 0, q.rl);
    if (p.mode === 'foot' && !firstPerson && !(cam && Math.hypot(p.x - cam.x, p.z - cam.z) < .6 && Math.abs(cam.y - p.y - 1) < 1.3)) C.add(p.x, p.y, p.z, p.h, p.phase, p.v, p.look, p.down ? 1 : 0, 0, 0, p.aim > 0);
    for (const q of peers) if (q.m === 0 && !q.dentro) C.add(q.x, q.y, q.z, q.h, q.phase, q.s, q.look, q.hp <= 0 ? 1 : 0, 0, 0, q.aim > 0);
    for (const c of this.peds) if (!cam || Math.abs(c.x - cam.x) > .7 || Math.abs(c.z - cam.z) > .7 || c.down) C.add(c.x, c.beach ? this.M.H(c.x, c.z) : this.W.groundY_(c), c.z, c.h, c.phase, c.down ? 0 : c.av || 0, c.look, c.down ? 1 : 0, c.down ? 0 : c.sit || 0, c.beach ? 1 : 0);
    C.end();
  }
}
function inside(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > z) !== (p[j].y > z) && x < (p[j].x - p[i].x) * (z - p[i].y) / (p[j].y - p[i].y) + p[i].x) c = !c;
  return c;
}
