// Eventos entre sistemas: un sistema avisa y los demas reaccionan, sin llamarse directamente.
// Los eventos emitidos durante un paso se entregan al final del paso, en orden, sin recursion.
export function creaEventos() {
  const suscritos = new Map();
  let cola = [];
  return {
    on(tipo, fn) {
      if (!suscritos.has(tipo)) suscritos.set(tipo, []);
      suscritos.get(tipo).push(fn);
      return () => { const l = suscritos.get(tipo), i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); };
    },
    emite(tipo, datos) { cola.push([tipo, datos]); },
    // entrega lo pendiente; los eventos que se emiten al entregar se entregan en la vuelta siguiente
    vacia() {
      let n = 0;
      while (cola.length) {
        const actual = cola;
        cola = [];
        for (const [tipo, datos] of actual) {
          for (const fn of suscritos.get(tipo) || []) fn(datos);
          if (++n > 100000) throw new Error('bucle de eventos: ' + tipo);
        }
      }
      return n;
    },
    get pendientes() { return cola.length; },
  };
}
