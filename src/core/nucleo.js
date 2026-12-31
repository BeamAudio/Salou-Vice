// Sistemas a paso fijo. Cada sistema es un objeto { name, order, step(dt, tiempo) }; se ejecutan por orden de "order"
// y despues se entregan los eventos pendientes. init, snapshot, restore y dispose llegan con cada sistema al migrarlo.
import { creaEventos } from './eventos.js';

export function creaNucleo() {
  const sistemas = [];
  let ordenados = false;
  const eventos = creaEventos();
  return {
    eventos,
    registra(s) {
      if (!s || !s.name || typeof s.step !== 'function') throw new Error('sistema sin nombre o sin step');
      if (sistemas.some(x => x.name === s.name)) throw new Error('sistema repetido: ' + s.name);
      sistemas.push({ order: 0, ...s });
      ordenados = false;
    },
    nombres() { return sistemas.map(s => s.name); },
    paso(dt, tiempo) {
      if (!ordenados) { sistemas.sort((a, b) => a.order - b.order); ordenados = true; }
      for (const s of sistemas) s.step(dt, tiempo);
      eventos.vacia();
    },
  };
}
