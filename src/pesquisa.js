// Lo que la policia sabe y esta haciendo, dicho al jugador en una linea.
export function estadoPesquisa({ estrellas = 0, llamadas = [], unidades = [], fichado = false }) {
  if (estrellas > 0) {
    const detras = unidades.filter(u => u.modo === 'persigue' && u.visto).length;
    const bloqueo = unidades.some(u => u.modo === 'bloqueo') ? ' · te cortan el paso delante' : '';
    if (detras) return `Te están viendo: ${detras === 1 ? 'una patrulla' : detras + ' patrullas'} detrás` + bloqueo;
    if (unidades.some(u => u.modo === 'busca')) return 'Te han perdido de vista: buscan por la zona' + bloqueo;
    return 'Patrullas de camino a donde te vieron' + bloqueo;
  }
  if (llamadas.length) return `Un testigo está llamando al 112 (${Math.max(1, Math.ceil(Math.min(...llamadas.map(l => l.en))))} s)`;
  return fichado ? 'La policía recuerda tu cara o tu vehículo' : '';
}
