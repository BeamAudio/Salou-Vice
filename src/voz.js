// Chat de voz de proximidad en linea: WebRTC P2P con senalizacion por la red existente (MQTT o server.js),
// audio espacial (volumen, paneo estereo y filtro de aire por distancia) y boton push-to-talk.

export const ALCANCE_VOZ = 55;
export const ALCANCE_MAX = 8;
export const ALCANCE_CONEX = 140;
export const ALCANCE_DESCONEX = 180;

// curva de atenuacion natural por distancia (metros) y aislamiento de interiores
export function calculaProximidad(dist, mismoEspacio = true) {
  if (!mismoEspacio) return { vol: 0, freq: 800 };
  if (!Number.isFinite(dist) || dist >= ALCANCE_VOZ) return { vol: 0, freq: 1800 };
  if (dist <= ALCANCE_MAX) return { vol: 1, freq: 12000 };
  const t = 1 - (dist - ALCANCE_MAX) / (ALCANCE_VOZ - ALCANCE_MAX);
  return { vol: Math.pow(t, 1.8), freq: Math.round(1800 + 10200 * t) };
}

// paneo estereo coherente con sonido.js
export function calculaPan(dx, dz, yaw) {
  const l = Math.hypot(dx, dz);
  if (l < 0.05) return 0;
  return Math.max(-0.9, Math.min(0.9, (-dx * Math.cos(yaw) + dz * Math.sin(yaw)) / l));
}

// trocea SDP grandes para que pasen por reles con limite de tamano (p. ej. server.js 2 KB)
export function troceaSenal(sid, texto, max = 900) {
  const n = Math.max(1, Math.ceil(texto.length / max)), out = [];
  for (let i = 0; i < n; i++) out.push({ sid, c: i, n, d: texto.slice(i * max, (i + 1) * max) });
  return out;
}

export function creaReensamblador(ttlMs = 8000) {
  const pend = new Map();
  return {
    mete(clave, parte, ahora = 0) {
      if (!parte || typeof parte.d !== 'string') return null;
      const n = parte.n | 0, c = parte.c | 0;
      if (n <= 1) return parte.d;
      if (n > 24 || c < 0 || c >= n) return null;
      for (const [k, v] of pend) if (ahora - v.t > ttlMs) pend.delete(k);
      const id = clave + ':' + String(parte.sid || '');
      let e = pend.get(id);
      if (!e || e.n !== n) pend.set(id, e = { n, partes: new Array(n), hechos: 0, t: ahora });
      if (e.partes[c] === undefined) { e.partes[c] = parte.d; e.hechos++; }
      e.t = ahora;
      if (e.hechos === n) { pend.delete(id); return e.partes.join(''); }
      return null;
    },
    limpia() { pend.clear(); },
  };
}

const ICE_SERVERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

export function creaVoz({ net, getAc, p, getPos, getYaw, getDentro, toast = () => {}, alEstado = () => {}, activoInicial = true }) {
  const peers = new Map(); // pid -> entrada WebRTC + nodos Web Audio
  const reens = creaReensamblador(8000);
  let activo = activoInicial, ptt = false, micStream = null, micTrack = null, pidiendoMic = null, seq = 0, estadoTxt = 'apagado';

  const soportaRtc = () => typeof RTCPeerConnection === 'function';
  const soportaRed = () => net.mode === 'internet' || net.mode === 'servidor';
  const notifica = (extra = {}) => alEstado({ activo, ptt, mic: !!micTrack, hablando: ptt && !!micTrack?.enabled, estado: estadoTxt, red: soportaRed(), ...extra });

  function enviaSdp(to, desc) {
    const sid = (++seq).toString(36), payload = JSON.stringify(desc);
    for (const parte of troceaSenal(sid, payload, 900)) net.sendSig(to, { t: 'sdp', ...parte });
  }

  function conectaAudio(e, stream) {
    if (!e.audioEl) {
      const el = document.createElement('audio');
      el.autoplay = true; el.playsInline = true; el.muted = true; el.volume = 0;
      e.audioEl = el;
    }
    e.audioEl.srcObject = stream;
    e.audioEl.play?.().catch(() => {});
    e.remoteStream = stream;
    adjuntaWebAudio(e);
  }

  function adjuntaWebAudio(e) {
    const ac = getAc?.();
    if (!ac || !e.remoteStream || e.ac === ac) return;
    try {
      e.src?.disconnect(); e.filter?.disconnect(); e.gain?.disconnect(); e.panner?.disconnect(); e.analyser?.disconnect();
      const src = ac.createMediaStreamSource(e.remoteStream);
      const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 10000; filter.Q.value = .4;
      const gain = ac.createGain(); gain.gain.value = 0;
      const panner = ac.createStereoPanner ? ac.createStereoPanner() : null;
      const analyser = ac.createAnalyser(); analyser.fftSize = 256;
      src.connect(filter).connect(gain);
      if (panner) gain.connect(panner).connect(ac.destination);
      else gain.connect(ac.destination);
      src.connect(analyser);
      Object.assign(e, { ac, src, filter, gain, panner, analyser, data: new Uint8Array(analyser.frequencyBinCount) });
    } catch {}
  }

  function cierraPeer(pid) {
    const e = peers.get(pid);
    if (!e) return;
    peers.delete(pid);
    try { e.src?.disconnect(); e.filter?.disconnect(); e.gain?.disconnect(); e.panner?.disconnect(); e.analyser?.disconnect(); } catch {}
    if (e.audioEl) { try { e.audioEl.pause(); e.audioEl.srcObject = null; } catch {} }
    try { e.pc.onnegotiationneeded = e.pc.onicecandidate = e.pc.ontrack = e.pc.onconnectionstatechange = null; e.pc.close(); } catch {}
  }

  function aseguraPeer(pid) {
    let e = peers.get(pid);
    if (e) return e;
    if (!soportaRtc() || !soportaRed()) return null;
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const polite = String(net.myId) < String(pid);
    e = {
      pid, pc, polite, makingOffer: false, ignoreOffer: false, isSettingRemoteAnswerPending: false,
      sending: false, iceQueue: [], audioEl: null, remoteStream: null, ac: null,
      src: null, filter: null, gain: null, panner: null, analyser: null, data: null,
      hablando: false, vol: 0,
    };
    peers.set(pid, e);

    pc.onicecandidate = ev => { if (ev.candidate) net.sendSig(pid, { t: 'ice', c: ev.candidate.toJSON() }); };
    pc.ontrack = ev => {
      const stream = ev.streams?.[0] || new MediaStream([ev.track]);
      conectaAudio(e, stream);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') cierraPeer(pid);
    };
    pc.onnegotiationneeded = async () => {
      try {
        e.makingOffer = true;
        await pc.setLocalDescription();
        if (pc.localDescription) enviaSdp(pid, pc.localDescription);
      } catch {} finally { e.makingOffer = false; }
    };

    if (micTrack && micStream) {
      try { pc.addTrack(micTrack, micStream); e.sending = true; } catch {}
    } else if (!polite) {
      // el iniciador solicita recibir audio aunque todavia no tenga microfono
      try { pc.addTransceiver('audio', { direction: 'recvonly' }); } catch {}
    }
    return e;
  }

  function agregaTrackSiFalta(e) {
    if (!micTrack || !micStream || e.sending) return;
    try {
      const sender = e.pc.getSenders?.().find(s => !s.track && s.dtmf !== undefined) || e.pc.getTransceivers?.().find(t => t.sender && !t.sender.track && (t.receiver?.track?.kind === 'audio' || t.direction === 'recvonly'))?.sender;
      if (sender) {
        sender.replaceTrack(micTrack).catch(() => {});
        const tr = e.pc.getTransceivers?.().find(t => t.sender === sender);
        if (tr && tr.direction === 'recvonly') tr.direction = 'sendrecv';
      } else {
        e.pc.addTrack(micTrack, micStream);
      }
      e.sending = true;
    } catch {}
  }

  async function manejaSdp(pid, desc) {
    const e = aseguraPeer(pid);
    if (!e || !desc) return;
    const { pc } = e;
    const readyForOffer = !e.makingOffer && (pc.signalingState === 'stable' || e.isSettingRemoteAnswerPending);
    const offerCollision = desc.type === 'offer' && !readyForOffer;
    e.ignoreOffer = !e.polite && offerCollision;
    if (e.ignoreOffer) return;
    try {
      e.isSettingRemoteAnswerPending = desc.type === 'answer';
      await pc.setRemoteDescription(desc);
      e.isSettingRemoteAnswerPending = false;
      if (desc.type === 'offer') {
        if (micTrack && micStream) agregaTrackSiFalta(e);
        await pc.setLocalDescription();
        if (pc.localDescription) enviaSdp(pid, pc.localDescription);
      }
      while (e.iceQueue.length) {
        const c = e.iceQueue.shift();
        await pc.addIceCandidate(c).catch(() => {});
      }
    } catch {
      e.isSettingRemoteAnswerPending = false;
    }
  }

  net.onSig?.((from, msg) => {
    if (!activo || !msg || !soportaRtc()) return;
    if (msg.to && msg.to !== net.myId) return;
    if (msg.t === 'sdp') {
      const full = reens.mete(from, msg, performance.now());
      if (!full) return;
      try { manejaSdp(from, JSON.parse(full)); } catch {}
    } else if (msg.t === 'ice' && msg.c) {
      const e = peers.get(from);
      if (!e) return;
      if (e.pc.remoteDescription?.type) e.pc.addIceCandidate(msg.c).catch(() => {});
      else if (e.iceQueue.length < 32) e.iceQueue.push(msg.c);
    }
  });

  async function pideMic() {
    if (micTrack) return true;
    if (pidiendoMic) return pidiendoMic;
    pidiendoMic = (async () => {
      try {
        estadoTxt = 'pidiendo'; notifica();
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        });
        micStream = stream;
        micTrack = stream.getAudioTracks()[0] || null;
        if (!micTrack) throw new Error('sin pista');
        micTrack.enabled = ptt && activo;
        estadoTxt = 'listo';
        for (const e of peers.values()) agregaTrackSiFalta(e);
        notifica();
        return true;
      } catch {
        estadoTxt = 'error'; ptt = false;
        toast('No se pudo acceder al micrófono');
        notifica();
        return false;
      } finally { pidiendoMic = null; }
    })();
    return pidiendoMic;
  }

  function ponPtt(on) {
    if (!on) {
      ptt = false;
      if (micTrack) micTrack.enabled = false;
      notifica();
      return false;
    }
    if (!activo) { toast('Activa el chat de voz en el menú'); return false; }
    if (!soportaRed()) { toast(net.mode === 'solo' ? 'Chat de voz disponible solo en línea' : 'Chat de voz no disponible en esta sala'); return false; }
    if (!soportaRtc() || !navigator.mediaDevices?.getUserMedia) { toast('Tu navegador no soporta chat de voz'); return false; }
    getAc?.();
    ptt = true;
    if (micTrack) {
      micTrack.enabled = true;
      for (const e of peers.values()) agregaTrackSiFalta(e);
    } else {
      pideMic();
    }
    notifica();
    return true;
  }

  function ponActivo(on) {
    activo = !!on;
    if (!activo) {
      ptt = false;
      if (micTrack) micTrack.enabled = false;
      for (const pid of [...peers.keys()]) cierraPeer(pid);
      reens.limpia();
    }
    notifica();
  }

  function update(dt, peerList) {
    const vistos = new Set();
    const pos = getPos ? getPos() : { x: p.x, z: p.z };
    const yaw = getYaw ? getYaw() : p.h;
    const miDentro = getDentro ? getDentro() : '';
    const ac = getAc ? getAc(true) : null;
    for (const q of peerList) {
      const pid = q.id;
      vistos.add(pid);
      const mismoEspacio = (q.dentro || '') === (miDentro || '');
      const qx = q.dentro && mismoEspacio ? (q.ix ?? q.x) : q.x;
      const qz = q.dentro && mismoEspacio ? (q.iz ?? q.z) : q.z;
      const dx = qx - pos.x, dz = qz - pos.z;
      const dist = Math.hypot(dx, dz);

      if (activo && soportaRed() && soportaRtc() && mismoEspacio && dist <= ALCANCE_CONEX) {
        aseguraPeer(pid);
      } else if (!mismoEspacio || dist >= ALCANCE_DESCONEX) {
        cierraPeer(pid);
      }

      const e = peers.get(pid);
      let rms = 0;
      if (e) {
        if (ac && e.remoteStream && e.ac !== ac) adjuntaWebAudio(e);
        const { vol, freq } = activo ? calculaProximidad(dist, mismoEspacio) : { vol: 0, freq: 800 };
        e.vol = vol;
        if (e.ac && e.gain && e.filter) {
          const now = e.ac.currentTime;
          e.gain.gain.setTargetAtTime(vol, now, 0.06);
          e.filter.frequency.setTargetAtTime(freq, now, 0.06);
          if (e.panner) e.panner.pan.setTargetAtTime(calculaPan(dx, dz, yaw), now, 0.06);
        } else if (e.audioEl) {
          // respaldo si Web Audio aun no ha arrancado
          e.audioEl.muted = vol <= 0.005;
          e.audioEl.volume = Math.max(0, Math.min(1, vol));
        }
        if (e.analyser && e.data && vol > 0.01) {
          e.analyser.getByteTimeDomainData(e.data);
          let sum = 0;
          for (let i = 0; i < e.data.length; i++) { const v = (e.data[i] - 128) / 128; sum += v * v; }
          rms = Math.sqrt(sum / e.data.length);
        }
        e.hablando = activo && mismoEspacio && dist < ALCANCE_VOZ && (!!q.to?.vz || rms > 0.035);
      }
      q.hablando = activo && mismoEspacio && dist < ALCANCE_VOZ && (!!q.to?.vz || rms > 0.035);
    }
    for (const pid of [...peers.keys()]) if (!vistos.has(pid)) cierraPeer(pid);
  }

  function cierra() {
    ponActivo(false);
    if (micStream) { for (const t of micStream.getTracks()) t.stop(); micStream = null; micTrack = null; }
  }

  return {
    peers,
    ponPtt,
    ponActivo,
    update,
    cierra,
    notifica,
    get activo() { return activo; },
    get ptt() { return ptt; },
    estaHablando: () => activo && ptt && !!micTrack?.enabled,
    soportaRed,
  };
}
