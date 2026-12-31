// Partida en la base de datos del artefacto (capacidad db): un documento privado por jugador, data/users/<id>/partida.
// Fuera de claude.ai no existe window.claude y la partida se queda solo en el navegador (localStorage).
export function creaNube(recibe, local) {
  let doc = null, espera = null, reloj = 0, escribiendo = false;
  async function vuelca() {
    reloj = 0; if (!doc || escribiendo || !espera) return;
    const d = espera; espera = null; escribiendo = true;
    try { await doc.set(d); } catch (e) { espera = espera || d; }
    escribiendo = false; if (espera && !reloj) reloj = setTimeout(vuelca, 8000);
  }
  function pon(d) { espera = d; if (doc && !reloj) reloj = setTimeout(vuelca, 4000); }
  (async () => {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    const ref = db.doc('data/users/' + id + '/partida'), s = await ref.get();
    // sin respuesta segura no se escribe: se podria pisar una partida buena
    if (!s.exists && s.metadata?.fromCache) return;
    if (s.exists) { const d = s.data(); if (espera && (d.t || 0) > (local()?.t || 0)) espera = null; recibe(d); }
    else espera = espera || local();
    doc = ref; if (espera) pon(espera);
  })().catch(() => {});
  addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(reloj); vuelca(); } });
  return { pon };
}
