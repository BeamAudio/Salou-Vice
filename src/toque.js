// Botones que responden al apoyar el dedo, aunque otro dedo este en la palanca (el evento "click" solo llega al primer dedo).
export function toque(id, fn) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
  el.addEventListener('click', e => { if (!e.detail) fn(); });   // teclado y lectores de pantalla
}
