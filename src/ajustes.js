// Persistencia unificada y segura de todos los ajustes del jugador.
// Modulo puro (sin DOM ni Three.js) compatible con claves individuales legadas (sv_*) y snapshot JSON (sv_ajustes_v1).
import { normalizaEstilo } from './personaje.js';

const SNAPSHOT = 'sv_ajustes_v1';
const FPS_VALIDOS = ['auto', '30', '60', 'pantalla'];

export const GFX_DEF = Object.freeze({
  sombras: true,
  oclusion: true,
  rayos: true,
  hierba: true,
  relieve: true,
});

const CLAVES_LEGADAS = {
  name: 'sv_name',
  quality: 'sv_q2',
  gfx: 'sv_gfx',
  fps: 'sv_fps',
  color: 'sv_color_v3',
  voz: 'sv_voz',
  habla: 'sv_habla',
  cam: 'sv_cam2',
  zoom: 'sv_zoom',
  medidor: 'sv_medidor',
  teclas: 'sv_teclas',
  jazz: 'sv_jazz',
  radio: 'sv_radio',
  spawn: 'sv_spawn',
  perso: 'sv_perso',
};

const bool = (v, def) => v === true || v === '1' || v === 1 ? true : v === false || v === '0' || v === 0 ? false : def;
const entero = (v, min, max, def) => {
  if (v === null || v === undefined || v === '') return def;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : def;
};
const real = (v, min, max, def) => {
  if (v === null || v === undefined || v === '') return def;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
};

function normalizaGfx(raw) {
  let o = raw;
  if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch { o = {}; } }
  o = o && typeof o === 'object' ? o : {};
  const out = {};
  for (const k of Object.keys(GFX_DEF)) out[k] = bool(o[k], GFX_DEF[k]);
  return out;
}

export function normalizaAjustes(raw = {}, def = {}) {
  const qDef = entero(def.quality, 0, 3, 2);
  let persoRaw = raw.perso;
  if (typeof persoRaw === 'string') { try { persoRaw = JSON.parse(persoRaw); } catch { persoRaw = null; } }
  return {
    name: typeof raw.name === 'string' ? raw.name.slice(0, 14) : (def.name || ''),
    quality: entero(raw.quality, 0, 3, qDef),
    gfx: normalizaGfx(raw.gfx),
    fps: FPS_VALIDOS.includes(String(raw.fps)) ? String(raw.fps) : (def.fps || 'auto'),
    color: entero(raw.color, 0, 3, 0),
    voz: bool(raw.voz, true),
    habla: bool(raw.habla, true),
    cam: entero(raw.cam, 0, 2, 2),
    zoom: +real(raw.zoom, .6, 2.4, 1).toFixed(2),
    medidor: bool(raw.medidor, false),
    teclas: bool(raw.teclas, true),
    jazz: bool(raw.jazz, true),
    radio: entero(raw.radio, -1, 3, -1),
    spawn: typeof raw.spawn === 'string' ? raw.spawn.slice(0, 48) : '',
    perso: normalizaEstilo(persoRaw || def.perso || null),
  };
}

function serializaLegado(k, v) {
  if (k === 'gfx' || k === 'perso') return JSON.stringify(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  return String(v);
}

export function creaAjustes(store, def = {}) {
  let snap = {};
  try {
    const raw = store.get(SNAPSHOT);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') snap = parsed;
    }
  } catch { snap = {}; }

  // combinar snapshot con claves individuales legadas (las individuales ganan si existen y el snapshot no las tenia)
  const combinado = { ...snap };
  for (const [k, leg] of Object.entries(CLAVES_LEGADAS)) {
    const v = store.get(leg);
    if (v !== null && v !== undefined && !(k in snap)) combinado[k] = v;
  }

  let estado = normalizaAjustes(combinado, def);

  const persiste = (k) => {
    try {
      if (k && CLAVES_LEGADAS[k]) store.set(CLAVES_LEGADAS[k], serializaLegado(k, estado[k]));
      store.set(SNAPSHOT, JSON.stringify(estado));
    } catch { /* almacenamiento lleno o privado */ }
  };

  return {
    get(k) { return k === 'gfx' ? { ...estado.gfx } : k === 'perso' ? { ...estado.perso } : estado[k]; },
    set(k, v) {
      if (!(k in CLAVES_LEGADAS)) return estado[k];
      const prox = normalizaAjustes({ ...estado, [k]: v }, def);
      estado = prox;
      persiste(k);
      return this.get(k);
    },
    todo() { return normalizaAjustes(estado, def); },
    sincroniza() {
      for (const k of Object.keys(CLAVES_LEGADAS)) persiste(k);
    },
    restablece() {
      estado = normalizaAjustes({}, def);
      for (const k of Object.keys(CLAVES_LEGADAS)) persiste(k);
      return this.todo();
    },
  };
}
