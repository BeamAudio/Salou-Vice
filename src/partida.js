// Reglas de la partida guardada y del dinero, sin graficos: se prueban en Node.
// Los campos nuevos tienen valor por defecto y los viejos nunca cambian de significado (v = version del formato).
export const VERSION_PARTIDA = 1;

const objeto = t => { try { const o = JSON.parse(t || 'null'); return o && typeof o === 'object' ? o : null; } catch { return null; } };

// decide de donde se carga: la partida, o la copia si la partida no se puede leer. Nunca se pierde lo que habia.
export function elige(crudo, copia) {
  const g = objeto(crudo);
  if (g) return { g, copiar: crudo, apartar: null };
  return { g: objeto(copia) || {}, copiar: null, apartar: crudo || null };
}
export const estado = g => ({ dinero: g.d ?? 50, energia: g.e ?? 100, garaje: Array.isArray(g.g) ? g.g : [], fichado: g.f, puntos: g.p, deuda: g.u, antecedentes: g.a, eco: g.c, pos: g.q, historia: g.h, perso: g.ps || null, mapa: g.mp && typeof g.mp === 'object' ? { b: String(g.mp.b || ''), z: Array.isArray(g.mp.z) ? g.mp.z : [] } : null, fama: g.fm && Array.isArray(g.fm.hechos) ? g.fm : null, inv: g.iv && typeof g.iv === 'object' ? g.iv : {} });
export const foto = (E, look) => ({ v: VERSION_PARTIDA, d: E.dinero, e: E.energia | 0, g: E.garaje, l: look, f: E.fichado || null, p: E.puntos, u: E.deuda, a: E.antecedentes, c: E.eco, q: E.pos, h: E.historia || null, ps: E.perso || null, iv: E.inv || {}, mp: E.mapa || null, fm: E.fama || null });
// el hospital cobra hasta 30 euros, nunca mas de lo que hay
export const cobroHospital = dinero => Math.max(0, Math.min(dinero, 30));
// un cargo distinto de la falta mas leve acaba en comisaria
export const esGrave = cargos => cargos.some(c => c === 'agente' || c === 'disparo' || c.startsWith('delito') && c !== 'delito1');
