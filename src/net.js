import { lee } from './protocolo.js';
import { sincroniza, horaDeLaWeb, oyeHora } from './core/reloj.js';
// Multijugador: sala de claude.ai, servidor propio (server.js) o rele MQTT publico
export function createNet(onStatus) {
  const peers = new Map();
  const id = Math.random().toString(36).slice(2, 10);
  let send = () => {}, mode = 'solo', avisado = false, sigCb = null, mundoCb = null;
  const put = (pid, s) => {
    if (s && typeof s === 'object' && s.sig === 1) { sigCb?.(pid, s); return; }
    const v = lee(s);
    if (v === 'ok' && s.w === 1) { mundoCb?.(pid, s); return; }
    if (v === 'mas-nuevo' && !avisado) { avisado = true; onStatus(mode, 'mas-nuevo'); }
    if (v !== 'ok' || !Number.isFinite(s.x) || !Number.isFinite(s.z)) return;
    let q = peers.get(pid);
    if (!q) peers.set(pid, q = { id: pid, x: s.x, y: +s.y || 0, z: s.z, h: +s.h || 0, phase: 0 });
    oyeHora(net.myId, pid, s.ts, s.tf); q.t = performance.now(); q.to = s;
  };
  const set = m => { mode = m; onStatus(m); };
  // con mala cobertura lo del mundo se salta en vez de hacer cola (el siguiente envio ya lo trae al dia)
  const atasco = (so, s) => s.w === 1 && so.bufferedAmount > 48000;
  const params = new URLSearchParams(location.search), sala = (params.get('sala') || 'general').replace(/[^\w-]/g, '').slice(0, 24);

  function ws() {
    const url = window.SV_SERVER || (location.protocol.startsWith('http') && !location.hostname.endsWith('github.io') ? location.origin.replace(/^http/, 'ws') + '/ws' : null);
    if (!url) return mqtt();
    let opened = false, so;
    try { so = new WebSocket(url + '?sala=' + sala); } catch { return mqtt(); }
    const to = setTimeout(() => { if (!opened) so.close(); }, 4000);
    so.onopen = () => { opened = true; clearTimeout(to); set('servidor'); send = s => so.readyState === 1 && !atasco(so, s) && so.send(JSON.stringify(s)); };
    so.onmessage = e => { try { const m = JSON.parse(e.data); if (m.you) { net.myId = m.you; sincroniza(m.hora); } else if (m.bye) peers.delete(m.id); else put(m.id, m.s); } catch {} };
    so.onclose = () => { send = () => {}; if (!opened) mqtt(); else { set('solo'); setTimeout(ws, 3000); } };
  }
  function mqtt() {
    const url = params.get('broker') || window.SV_BROKER;
    if (!url) return set('solo');
    const enc = new TextEncoder(), dec = new TextDecoder(), base = 'salouvice/v1/' + sala + '/';
    let so; try { so = new WebSocket(url, 'mqtt'); } catch { return set('solo'); }
    so.binaryType = 'arraybuffer';
    const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const packet = (type, body) => { const len = []; let n = body.length; do { let d = n % 128; n = n / 128 | 0; if (n) d |= 128; len.push(d); } while (n); return new Uint8Array([type, ...len, ...body]); };
    let buf = new Uint8Array(0), ping;
    so.onopen = () => so.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('sv-' + id)]));
    so.onmessage = e => {
      const inc = new Uint8Array(e.data), all = new Uint8Array(buf.length + inc.length); all.set(buf); all.set(inc, buf.length); buf = all;
      for (;;) {
        if (buf.length < 2) return;
        let len = 0, mul = 1, i = 1, d;
        do { if (i >= buf.length) return; d = buf[i++]; len += (d & 127) * mul; mul *= 128; } while (d & 128 && i < 5);
        if (buf.length < i + len) return;
        const type = buf[0] >> 4, body = buf.subarray(i, i + len); buf = buf.slice(i + len);
        if (type === 2) { so.send(packet(0x82, [0, 1, ...str(base + '+'), 0])); ping = setInterval(() => so.readyState === 1 && so.send(new Uint8Array([0xc0, 0])), 30000); set('internet'); send = s => so.readyState === 1 && !atasco(so, s) && so.send(packet(0x30, [...str(base + id), ...enc.encode(JSON.stringify(s))])); }
        if (type === 3 && len < 8192) { const tl = body[0] << 8 | body[1], pid = dec.decode(body.subarray(2, 2 + tl)).slice(base.length); if (pid !== id) try { put(pid, JSON.parse(dec.decode(body.subarray(2 + tl)))); } catch {} }
      }
    };
    so.onclose = () => { clearInterval(ping); send = () => {}; set('solo'); setTimeout(mqtt, 5000); };
  }

  const net = {
    id, peers, get mode() { return mode; }, myId: id,
    send: s => send(s),
    sendSig: (to, msg) => send({ pv: 1, sig: 1, to, ...msg }),
    onSig: fn => { sigCb = fn; },
    onMundo: fn => { mundoCb = fn; },
    prune() { const now = performance.now(); if (mode !== 'sala') for (const [k, q] of peers) if (now - q.t > 6000) peers.delete(k); }
  };
  horaDeLaWeb(); setInterval(horaDeLaWeb, 9e5);
  (async () => {
    if (window.claude?.use) {
      const room = await window.claude.use('room').catch(() => null);
      if (!room) return set('solo');
      room.onPeers(ch => {
        const seen = new Set();
        for (const q of ch.peers) { if (q.sameTab) { net.myId = q.peer; continue; } if (q.presence && q.presence.x !== undefined) { seen.add(q.peer); put(q.peer, q.presence); } }
        for (const k of peers.keys()) if (!seen.has(k)) peers.delete(k);
      }, () => set('solo'));
      set('sala'); send = s => { room.presence(s).catch(() => {}); };
    } else ws();
  })();
  return net;
}
