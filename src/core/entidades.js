// Registro de entidades: cada coche, peaton, policia o jugador es un id con sus partes.
// Los ids no se reutilizan, asi una referencia vieja nunca apunta a otra entidad.
export function creaEntidades() {
  let siguiente = 1;
  const porId = new Map();
  return {
    crea(tipo, partes = {}) {
      const id = siguiente++;
      porId.set(id, { id, tipo, ...partes });
      return id;
    },
    quita(id) { return porId.delete(id); },
    get(id) { return porId.get(id); },
    de(tipo) { return [...porId.values()].filter(e => e.tipo === tipo); },
    get tamano() { return porId.size; },
  };
}
