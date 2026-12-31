// Convierte personas de Microsoft Rocketbox (licencia MIT) en data/people.bin.gz: malla reducida, 20 huesos y animaciones
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
globalThis.self = globalThis.window = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {}, style: {} }) };
const THREE = await import('three'); const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js'); const { MeshoptSimplifier } = await import('meshoptimizer');
await MeshoptSimplifier.ready;
const SRC = process.argv[2] + '/Assets/', TRI = +(process.argv[3] || 3000);
const LIST = [ // nombre, sexo, uso (0 calle, 1 playa), admite gorra
  ['Adults/Female_Adult_01', 1, 0, 0], ['Adults/Female_Adult_03', 1, 0, 0], ['Adults/Female_Adult_05', 1, 0, 0], ['Adults/Female_Adult_08', 1, 0, 0], ['Adults/Female_Adult_09', 1, 0, 0], ['Adults/Female_Adult_13', 1, 0, 0], ['Adults/Female_Adult_17', 1, 0, 0],
  ['Adults/Female_Party_01', 1, 0, 0], ['Adults/Female_Party_02', 1, 0, 0], ['Professions/Sports_Female_01', 1, 1, 0], ['Professions/Sports_Female_02', 1, 0, 0],
  ['Adults/Male_Adult_01', 0, 0, 1], ['Adults/Male_Adult_04', 0, 0, 1], ['Adults/Male_Adult_05', 0, 0, 0], ['Adults/Male_Adult_08', 0, 0, 1], ['Adults/Male_Adult_12', 0, 0, 1], ['Adults/Male_Adult_14', 0, 0, 1], ['Adults/Male_Adult_16', 0, 0, 1], ['Adults/Male_Adult_17', 0, 0, 1],
  ['Professions/Sports_Male_01', 0, 1, 1], ['Professions/Sports_Male_04', 0, 0, 1], ['Professions/Delivery_Male_01', 0, 0, 0]];
const KEEP = ['Bip01', 'Bip01_Pelvis', 'Bip01_Spine', 'Bip01_Spine1', 'Bip01_Spine2', 'Bip01_Neck', 'Bip01_Head', ...['L', 'R'].flatMap(s => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0'].map(b => `Bip01_${s}_${b}`))];
const L = new FBXLoader(), load = f => { const b = fs.readFileSync(f); return L.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); };
const X = SRC + 'Animations/all_animations_max_motextr';
const CLIPS = [['walk', '_xy', 'walk_neutral', 32], ['run', '_xy', 'run_neutral', 24], ['idle', '_static', 'idle_neutral_01', 72]];
// ---- animaciones: rotacion local por hueso y fotograma
const anims = ['m', 'f'].map(sx => CLIPS.map(([, d, n, N]) => {
  const o = load(`${X}${d}/${sx}_${n}.max.fbx`), a = o.animations[0], out = { N, dur: a.duration, tr: {} };
  for (const t of a.tracks) { const [b, k] = t.name.split('.'); if (k !== 'scale') (out.tr[b] ??= {})[k] = t.createInterpolant(); }
  out.root = o; return out;
}));
const sample = (clip, t) => { const r = {}; for (const b in clip.tr) { const e = r[b] = {}; for (const k in clip.tr[b]) e[k] = Array.from(clip.tr[b][k].evaluate(t)); } return r; };
const buf = []; let off = 0; const put = ta => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - off % 4) % 4; if (pad) { buf.push(Buffer.alloc(pad)); off += pad; } const o = off; buf.push(b); off += b.length; return o; };
const meta = { bones: KEEP, clips: CLIPS.map(c => [c[0], c[3]]), people: [] };
for (const [name, fem, use, cap] of LIST) {
  const dir = SRC + 'Avatars/' + name, base = path.basename(name), o = load(`${dir}/Export/${base}.fbx`); o.updateMatrixWorld(true);
  let mesh; o.traverse(c => { if (c.isSkinnedMesh) mesh = c; });
  const sk = mesh.skeleton, all = sk.bones, bindW = new Map(all.map((b, i) => [b.name, sk.boneInverses[i].clone().invert()]));
  let rootBone = all.find(b => b.name === 'Bip01'); if (!rootBone) o.traverse(c => { if (c.isBone && c.name === 'Bip01') rootBone = c; }); if (!bindW.has('Bip01')) bindW.set('Bip01', rootBone.matrixWorld.clone());
  const keepOf = b => { while (b && !KEEP.includes(b.name)) b = b.parent; return b?.name || 'Bip01_Pelvis'; };
  // mano relajada: los dedos toman la postura de la animacion de reposo
  const rest = sample(anims[fem][2], 0), W0 = new Map(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
  const pose = (r, W, only) => { const rec = (b, parent) => { const m = new THREE.Matrix4(), e = r[b.name]; Q.copy(b.quaternion); P.copy(b.position); if (e?.quaternion) Q.fromArray(e.quaternion); if (e?.position && (b.name === 'Bip01')) P.fromArray(e.position); m.compose(P, Q, S1); if (parent) m.premultiply(parent); W.set(b.name, m); for (const c of b.children) if (c.isBone && (!only || only(c))) rec(c, m); }; rec(rootBone, rootBone.parent ? new THREE.Matrix4().copy(rootBone.parent.matrixWorld) : null); };
  pose(rest, W0);
  const conv = all.map((b, i) => {
    const k = keepOf(b); if (k === b.name) return { k: KEEP.indexOf(k), m: null };
    if (!b.name.includes('Finger')) return { k: KEEP.indexOf(k), m: null };
    return { k: KEEP.indexOf(k), m: bindW.get(k).clone().multiply(W0.get(k).clone().invert()).multiply(W0.get(b.name)).multiply(sk.boneInverses[i]) };
  });
  // ejes: metros, Y arriba, mirando a +Z
  const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const n = pos.count, vp = new Float32Array(n * 3), vn = new Float32Array(n * 3), vu = new Float32Array(n * 2), vj = new Uint8Array(n * 4), vw = new Float32Array(n * 4);
  const mats = [].concat(mesh.material), RECT = { body: [0, 0, 512, 512], head: [512, 0, 512, 512], opacity: [0, 512, 256, 256] };
  const kind = new Array(n).fill('body'); for (const gr of g.groups) { const nm = mats[gr.materialIndex].name, k = /head/.test(nm) ? 'head' : /opac/.test(nm) ? 'opacity' : 'body'; for (let i = gr.start; i < gr.start + gr.count; i++) kind[g.index ? g.index.getX(i) : i] = k; }
  const v = new THREE.Vector3(), q = new THREE.Vector3(), a = new THREE.Vector3(), nn = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mesh.bindMatrix);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix); nn.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); a.set(0, 0, 0); const w = {};
    let tot = 0; for (let k = 0; k < 4; k++) tot += sw.getComponent(i, k);
    for (let k = 0; k < 4; k++) { const wt = sw.getComponent(i, k) / (tot || 1); if (!wt) continue; const c = conv[si.getComponent(i, k)]; q.copy(v); if (c.m) q.applyMatrix4(c.m); a.addScaledVector(q, wt); w[c.k] = (w[c.k] || 0) + wt; }
    a.toArray(vp, i * 3); nn.toArray(vn, i * 3);
    Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4).forEach(([j, wt], k) => { vj[i * 4 + k] = +j; vw[i * 4 + k] = wt; });
    const R = RECT[kind[i]], U = Math.min(1, Math.max(0, uv.getX(i))), V = Math.min(1, Math.max(0, uv.getY(i))); vu[i * 2] = (R[0] + .5 + U * (R[2] - 1)) / 1024; vu[i * 2 + 1] = (R[1] + .5 + (1 - V) * (R[3] - 1)) / 768;
  }
  // unir vertices y reducir
  const key = new Map(), remap = [], idx = new Uint32Array(n), acc = [];
  for (let i = 0; i < n; i++) { const k = [...vp.subarray(i * 3, i * 3 + 3)].map(x => Math.round(x * 50)).join() + '|' + Math.round(vu[i * 2] * 4096) + ',' + Math.round(vu[i * 2 + 1] * 4096) + (kind[i] === 'opacity' ? '|' + [...vn.subarray(i * 3, i * 3 + 3)].map(x => Math.round(x * 2)).join() : ''); let j = key.get(k); if (j === undefined) { key.set(k, j = remap.length); remap.push(i); acc.push([0, 0, 0]); } idx[i] = j; for (let c = 0; c < 3; c++) acc[j][c] += vn[i * 3 + c]; }
  const m = remap.length, mp = new Float32Array(m * 3), at = new Float32Array(m * 5);
  remap.forEach((i, j) => { mp.set(vp.subarray(i * 3, i * 3 + 3), j * 3); let l = Math.hypot(...acc[j]); if (l < .2) { acc[j] = [...vn.subarray(i * 3, i * 3 + 3)]; l = Math.hypot(...acc[j]) || 1; if (l === 1 && !acc[j].some(Boolean)) acc[j] = [0, 0, 1]; } at.set([acc[j][0] / l, acc[j][1] / l, acc[j][2] / l, vu[i * 2], vu[i * 2 + 1]], j * 5); });
  const [ix, err] = MeshoptSimplifier.simplifyWithAttributes(idx, mp, 3, at, 5, [.4, .4, .4, 1.2, 1.2], null, TRI * 3, .05);
  const used = new Map(), fin = new Uint16Array(ix.length); ix.forEach((j, t) => { if (!used.has(j)) used.set(j, used.size); fin[t] = used.get(j); });
  let [xl] = MeshoptSimplifier.simplifyWithAttributes(ix, mp, 3, at, 5, [.2, .2, .2, .5, .5], null, 800 * 3, .4); if (xl.length > 1200 * 3) [xl] = MeshoptSimplifier.simplifySloppy(ix, mp, 3, null, 900 * 3, .1); const lod = Uint16Array.from(xl, j => used.get(j));
  // bbox para escala
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const j of used.keys()) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], mp[j * 3 + c]); hi[c] = Math.max(hi[c], mp[j * 3 + c]); }
  const up = hi[1] - lo[1] > hi[2] - lo[2] ? 1 : 2, toY = new THREE.Matrix4(); if (up === 2) toY.makeRotationX(-Math.PI / 2);
  const sc = .01 * ((hi[up] - lo[up]) < 3 ? 100 : 1); toY.premultiply(new THREE.Matrix4().makeScale(sc, sc, sc));
  const N = used.size, op = new Int16Array(N * 3), on = new Int8Array(N * 4), ou = new Uint16Array(N * 2), oj = new Uint8Array(N * 4), ow = new Uint8Array(N * 4), rm = new THREE.Matrix3().setFromMatrix4(toY);
  for (const [j, t] of used) {
    const i = remap[j]; v.fromArray(mp, j * 3).applyMatrix4(toY); op.set([v.x, v.y, v.z].map(c => Math.round(c * 10000)), t * 3); nn.fromArray(at, j * 5).applyMatrix3(rm).normalize(); on.set([nn.x, nn.y, nn.z].map(c => Math.round(c * 127)), t * 4);
    ou.set([Math.round(vu[i * 2] * 65535), Math.round(vu[i * 2 + 1] * 65535)], t * 2); oj.set(vj.subarray(i * 4, i * 4 + 4), t * 4); const w = [...vw.subarray(i * 4, i * 4 + 4)].map(c => Math.round(c * 255)); w[0] += 255 - w.reduce((x, y) => x + y, 0); ow.set(w, t * 4);
  }
  // matrices finales (hueso actual * inversa de enlace) de cada fotograma, en el espacio del juego
  const inv = KEEP.map(b => bindW.get(b).clone().invert()), back = toY.clone().invert(), frames = CLIPS.reduce((s, c) => s + c[3], 0), mt = new Float32Array(frames * KEEP.length * 12); let fr = 0; const info = [];
  const jointBind = KEEP.map(b => new THREE.Vector3().setFromMatrixPosition(toY.clone().multiply(bindW.get(b))).toArray().map(x => +x.toFixed(4)));
  CLIPS.forEach(([, , , NF], ci) => {
    const clip = anims[fem][ci], Ws = []; for (let f = 0; f < NF; f++) { const W = new Map(); pose(sample(clip, clip.dur * f / (ci === 2 ? NF - 1 : NF)), W, c => KEEP.includes(c.name)); Ws.push(W); }
    const pv = W => new THREE.Vector3().setFromMatrixPosition(toY.clone().multiply(W.get('Bip01_Pelvis')));
    const We = new Map(); pose(sample(clip, clip.dur), We, c => KEEP.includes(c.name)); const p0 = pv(Ws[0]), p1 = pv(We); info.push(+Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(3), +clip.dur.toFixed(3));
    const mid = new THREE.Vector3(); Ws.forEach((W, f) => { const p = pv(W); mid.x += (p.x - (p1.x - p0.x) * f / NF) / NF; mid.z += (p.z - (p1.z - p0.z) * f / NF) / NF; });
    Ws.forEach((W, f) => { const T = new THREE.Matrix4().makeTranslation(-(p1.x - p0.x) * f / NF - mid.x, 0, -(p1.z - p0.z) * f / NF - mid.z);
      KEEP.forEach((b, k) => { const e = T.clone().multiply(toY).multiply(W.get(b)).multiply(inv[k]).multiply(back).elements; mt.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], (fr * KEEP.length + k) * 12); }); fr++; });
  });
  // cuantizar matrices: rotacion /2, traslacion /4
  const mq = new Int16Array(mt.length); for (let i = 0; i < mt.length; i++) mq[i] = Math.max(-32767, Math.min(32767, Math.round(mt[i] / (i % 4 === 3 ? 4 : 2) * 32767)));
  const tex = path.join('data', 'people', base + '.webp');
  meta.people.push({ name: base, fem, use, cap, v: N, i: fin.length, p: put(op), n: put(on), u: put(ou), j: put(oj), w: put(ow), x: put(fin), xl: put(lod), il: lod.length, m: put(mq), info, joints: jointBind, h: +((hi[up] - lo[up]) * sc).toFixed(3) });
  console.log(base, 'tri', fin.length / 3, lod.length / 3, 'vert', N, 'err', err.toFixed(4), 'alto', ((hi[up] - lo[up]) * sc).toFixed(2), 'eje', up, 'avance/dur', info.join(' '));
}
const head = Buffer.from(JSON.stringify(meta)), h4 = Buffer.alloc(4 + head.length + (4 - head.length % 4) % 4, 32); h4.writeUInt32LE(h4.length - 4, 0); head.copy(h4, 4);
const gz = zlib.gzipSync(Buffer.concat([h4, ...buf]), { level: 9 }); fs.writeFileSync('data/people.bin.gz', gz); console.log('people.bin.gz', (gz.length / 1e6).toFixed(2), 'MB');
