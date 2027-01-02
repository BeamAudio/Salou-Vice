// Mapa grande: toda la region en un solo plano continuo que se mueve y se amplia con los dedos; al tocar un sitio se marca la ruta
import { key } from './map.js';
import { metros } from './gps.js';
const X0 = -8200, X1 = 4800, Z0 = -9300, Z1 = 3300, $ = id => document.getElementById(id);
export function creaMapa({ M, W, p, gps, net, PLACES, alIr, mundo, iconos, niebla = null }) {
  const c = $('bm'), g = c.getContext('2d'), v = { x: 0, z: 0, k: 0 }; const botones = []; let fondo = null, vias = null, sel = null, pend = 0, px = 1;
  const abierto = () => !$('bigmap').classList.contains('hide');
  function prepara() {
    const S = 1300, k = S / (X1 - X0); fondo = document.createElement('canvas'); fondo.width = S; fondo.height = (Z1 - Z0) * k | 0; const f = fondo.getContext('2d'); f.fillStyle = '#ece5d3'; f.fillRect(0, 0, S, fondo.height);
    const T = { 1: '#f3dc9c', 2: '#a9cf8b', 3: '#9cc283', 10: '#b9da94', 11: '#93c98a', 13: '#c9d3b4', 6: '#ddd6c6', 14: '#e5ddcb', 4: '#e6e2c0', 5: '#cfdcab', 12: '#d3d9ae' };
    for (let x = 0; x < S; x += 2) for (let y = 0; y < fondo.height; y += 2) { const a = X0 + x / k, b = Z0 + y / k, q = M.H(a, b) < -.3 ? '#7cc3dc' : T[M.C(a, b)]; if (q) { f.fillStyle = q; f.fillRect(x, y, 2, 2); } }
    vias = [new Path2D(), new Path2D(), new Path2D()]; for (const e of M.E) { if (e.cls > 9 && e.cls !== 11) continue; const P = vias[e.cls <= 2 ? 0 : e.cls <= 4 ? 1 : 2]; P.moveTo(e.p[0], e.p[1]); for (let i = 1; i < e.np; i++) P.lineTo(e.p[2 * i], e.p[2 * i + 1]); }
  }
  const kmin = () => Math.min(c.width / (X1 - X0), c.height / (Z1 - Z0)), sujeta = () => { v.k = Math.max(kmin(), Math.min(3 * px, v.k)); const w = c.width / v.k / 2, h = c.height / v.k / 2; v.x = 2 * w > X1 - X0 ? (X0 + X1) / 2 : Math.max(X0 + w, Math.min(X1 - w, v.x)); v.z = 2 * h > Z1 - Z0 ? (Z0 + Z1) / 2 : Math.max(Z0 + h, Math.min(Z1 - h, v.z)); };
  const at = (x, z) => [(x - v.x) * v.k + c.width / 2, (z - v.z) * v.k + c.height / 2], de = (x, y) => [(x - c.width / 2) / v.k + v.x, (y - c.height / 2) / v.k + v.z];
  const pide = () => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; if (abierto()) dibuja(); }); };
  function texto(t, x, y, s, col) { g.font = `700 ${s * px}px system-ui,sans-serif`; g.lineWidth = 4 * px; g.lineJoin = 'round'; g.strokeStyle = '#fffd'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
  function dibuja() {
    if (!fondo) prepara(); sujeta(); const m = v.k / px; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#7cc3dc'; g.fillRect(0, 0, c.width, c.height);
    const [a, b] = at(X0, Z0); g.imageSmoothingEnabled = true; g.drawImage(fondo, a, b, (X1 - X0) * v.k, (Z1 - Z0) * v.k); g.setTransform(v.k, 0, 0, v.k, c.width / 2 - v.x * v.k, c.height / 2 - v.z * v.k); g.lineCap = g.lineJoin = 'round';
    const [wx0, wz0] = de(0, 0), [wx1, wz1] = de(c.width, c.height);
    if (m > .45) { g.fillStyle = '#d3c7b0'; const B = M.bld; g.beginPath(); for (let i = Math.floor((wx0 - M.X0) / 256); i <= (wx1 - M.X0) / 256; i++) for (let j = Math.floor((wz0 - M.Z0) / 256); j <= (wz1 - M.Z0) / 256; j++) for (const q of M.cB.get(key(i, j)) || []) for (let t = B.off[q]; t < B.off[q + 1]; t++) t === B.off[q] ? g.moveTo(B.xy[2 * t], B.xy[2 * t + 1]) : g.lineTo(B.xy[2 * t], B.xy[2 * t + 1]); g.fill(); }
    const an = (r, mn) => Math.max(r, mn / m); if (m > .055) { g.strokeStyle = '#b9b1a2'; g.lineWidth = an(8, 1.9); if (m > .3) g.stroke(vias[2]); g.strokeStyle = '#fffdf8'; g.lineWidth = an(6.4, m > .3 ? 1.3 : .8); g.stroke(vias[2]); }
    g.strokeStyle = '#c98f3a'; g.lineWidth = an(12, 2.2); g.stroke(vias[1]); g.strokeStyle = '#ffd884'; g.lineWidth = an(9, 1.4); g.stroke(vias[1]); g.strokeStyle = '#c4601f'; g.lineWidth = an(16, 3.4); g.stroke(vias[0]); g.strokeStyle = '#f2954a'; g.lineWidth = an(12, 2.2); g.stroke(vias[0]);
    if (W.runway) { g.strokeStyle = '#6a6d72'; g.lineWidth = 45; g.lineCap = 'butt'; g.beginPath(); g.moveTo(W.runway.ax, W.runway.az); g.lineTo(W.runway.bx, W.runway.bz); g.stroke(); }
    mundo?.(g, m); gps.traza(g, 5 / m, '#7a2fd0', '#fff'); g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (m > .5) { const ya = []; for (const e of M.E) { if (!e.name || e.cls > 11 || e.len * v.k < 90 * px) continue; const q = M.at(e, e.len / 2); if (q.x < wx0 || q.x > wx1 || q.z < wz0 || q.z > wz1) continue; const [x, y] = at(q.x, q.z), n = M.names[e.name]; if (ya.some(o => Math.hypot(o[0] - x, o[1] - y) < (o[2] === n ? 260 : 46) * px)) continue; ya.push([x, y, n]); let r = Math.atan2(q.dz, q.dx); if (r > 1.571) r -= Math.PI; if (r < -1.571) r += Math.PI; g.save(); g.translate(x, y); g.rotate(r); texto(n, 0, 0, 11, '#4d4a45'); g.restore(); } }
    for (const [n, x, z] of PLACES) { const [i, j] = at(x, z); g.fillStyle = '#083a5c'; g.beginPath(); g.arc(i, j, 4 * px, 0, 7); g.fill(); texto(n, i, j - 13 * px, 14, '#083a5c'); }
    iconos?.(g, at, m, px, texto, c.width, c.height);
    if (niebla) { const C = { x0: -8200, z0: -9300, x1: 4800, z1: 3300 }, [nx, nz] = at(C.x0, C.z0); niebla.dibuja(g, nx, nz, (C.x1 - C.x0) * v.k, (C.z1 - C.z0) * v.k);
      if (gps.ruta) { g.setTransform(v.k, 0, 0, v.k, c.width / 2 - v.x * v.k, c.height / 2 - v.z * v.k); gps.traza(g, 5 / m, '#7a2fd0', '#fff'); g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; }
      for (const [n, x, z] of niebla.zonas) { if (niebla.abierta(n)) continue; const [i, j] = at(x, z), s = 9 * px; g.fillStyle = '#4a5866'; g.fillRect(i - s * .8, j - s * .2, s * 1.6, s * 1.25); g.strokeStyle = '#4a5866'; g.lineWidth = 2.4 * px; g.beginPath(); g.arc(i, j - s * .2, s * .5, Math.PI, 0); g.stroke(); texto('Sin descubrir', i, j + s * 2.1, 12, '#4a5866'); } }
    for (const q of net.peers.values()) { const [i, j] = at(q.x, q.z); g.fillStyle = '#d62d4f'; g.beginPath(); g.arc(i, j, 5 * px, 0, 7); g.fill(); texto(q.name || '', i, j + 14 * px, 12, '#a01737'); }
    const d = gps.dest; if (d) { const [i, j] = at(d.x, d.z); g.fillStyle = '#7a2fd0'; g.strokeStyle = '#fff'; g.lineWidth = 2 * px; g.beginPath(); g.moveTo(i, j); g.bezierCurveTo(i - 16 * px, j - 18 * px, i - 9 * px, j - 32 * px, i, j - 32 * px); g.bezierCurveTo(i + 9 * px, j - 32 * px, i + 16 * px, j - 18 * px, i, j); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(i, j - 21 * px, 4 * px, 0, 7); g.fill(); }
    { const [i, j] = at(p.x, p.z); g.save(); g.translate(i, j); g.rotate(Math.PI - p.h); g.scale(px, px); g.fillStyle = '#0b5c8c'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore(); }
  }
  function info() {
    const R = gps.ruta, d = gps.dest; $('bmBar').classList.toggle('hide', !d); if (!d) { $('bmInfo').textContent = (niebla && niebla.abiertas < niebla.total ? `Zonas descubiertas: ${niebla.abiertas} de ${niebla.total}. Ve hasta ellas para despejar la niebla` : 'Toca cualquier punto del mapa y te marco la ruta por carretera'); return; }
    $('bmInfo').textContent = R ? `${d.nombre}: ${metros(R.largo)} por carretera, unos ${Math.max(1, Math.round(R.seg / 60))} min en coche` : `${d.nombre}: no encuentro ruta desde aquí`;
  }
  function elige(x, z, n) { gps.pon(x, z, n, p.mode === 'foot' ? { x: p.x, z: p.z } : p); info(); pide(); }
  function encuadra() { const R = gps.ruta; if (!R) { v.x = p.x; v.z = p.z; v.k = Math.max(c.width / (X1 - X0), c.height / (Z1 - Z0)); return; } let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (let i = 0; i < R.cum.length; i++) { const x = R.xy[2 * i], z = R.xy[2 * i + 1]; a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, z); f = Math.max(f, z); } v.x = (a + b) / 2; v.z = (e + f) / 2; v.k = Math.min((c.width - 60 * px) / (b - a + 40), (c.height - 90 * px) / (f - e + 40)); }
  function mide() { const r = c.getBoundingClientRect(); px = Math.min(2, devicePixelRatio || 1); c.width = Math.max(50, r.width * px | 0); c.height = Math.max(50, r.height * px | 0); }
  // dedos: arrastrar, pellizcar y tocar; raton: rueda
  const F = new Map(); let movido = 0, sep = 0;
  const L = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * px, (e.clientY - r.top) * px]; }, zoom = (x, y, f) => { const [a, b] = de(x, y); v.k *= f; sujeta(); const [d, e] = de(x, y); v.x += a - d; v.z += b - e; pide(); };
  c.addEventListener('pointerdown', e => { try { c.setPointerCapture(e.pointerId); } catch {} if (!F.size) movido = 0; F.set(e.pointerId, L(e)); if (F.size === 2) { const [a, b] = [...F.values()]; sep = Math.hypot(a[0] - b[0], a[1] - b[1]); movido = 99; } });
  c.addEventListener('pointermove', e => { const o = F.get(e.pointerId); if (!o) return; const q = L(e); F.set(e.pointerId, q); if (F.size === 1) { movido += Math.hypot(q[0] - o[0], q[1] - o[1]); if (movido > 9 * px) { v.x -= (q[0] - o[0]) / v.k; v.z -= (q[1] - o[1]) / v.k; pide(); } } else if (F.size === 2) { const [a, b] = [...F.values()], s = Math.hypot(a[0] - b[0], a[1] - b[1]); if (sep > 0 && s > 0) zoom((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, s / sep); sep = s; v.x -= (q[0] - o[0]) / v.k / 2; v.z -= (q[1] - o[1]) / v.k / 2; } });
  const sube = e => { if (!F.has(e.pointerId)) return; const q = F.get(e.pointerId); F.delete(e.pointerId); if (e.type === 'pointerup' && !F.size && movido <= 9 * px) elige(...de(...q)); };
  c.addEventListener('pointerup', sube); c.addEventListener('pointercancel', sube); c.addEventListener('wheel', e => { e.preventDefault(); zoom(...L(e), Math.exp(-e.deltaY * .0016)); }, { passive: false });
  $('zMas').onclick = () => zoom(c.width / 2, c.height / 2, 1.8); $('zMenos').onclick = () => zoom(c.width / 2, c.height / 2, 1 / 1.8);
  addEventListener('resize', () => { if (abierto()) { mide(); pide(); } });
  $('bmClose').onclick = () => cierra(); $('bmGo').onclick = () => { cierra(); alIr(); }; $('bmDel').onclick = () => { gps.quita(); info(); pide(); };
  for (const q of PLACES) { const b = document.createElement('button'); botones.push([b, q[0]]); b.textContent = q[0]; b.onclick = () => { elige(q[1], q[2], q[0]); encuadra(); pide(); }; $('places').append(b); }
  function cierra() { $('bigmap').classList.add('hide'); }
  return { abre() { if (abierto()) return cierra(); document.exitPointerLock?.(); $('bigmap').classList.remove('hide'); if (niebla) for (const [b, n] of botones) b.textContent = niebla.abierta(n) ? n : '¿? ' + n; mide(); encuadra(); info(); dibuja(); }, cierra, dibuja: pide, elige, v };
}
