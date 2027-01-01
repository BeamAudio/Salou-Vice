// Controles de PC: volante progresivo con teclado y ayuda de teclas segun lo que se este haciendo.

// el volante va hacia la tecla pulsada poco a poco y vuelve al centro mas deprisa
export function volante(actual, pedido, dt) {
  const vel = pedido === 0 || Math.sign(pedido) !== Math.sign(actual) && actual !== 0 ? 7 : 2.8;
  const d = pedido - actual, paso = vel * dt;
  return Math.abs(d) <= paso ? pedido : actual + Math.sign(d) * paso;
}

export const TECLAS = {
  foot: [['WASD', 'moverse'], ['Mayús', 'esprintar'], ['Alt', 'andar'], ['Espacio', 'saltar'], ['E', 'subir'], ['Q', 'usar'], ['T', 'armas'], ['X', 'guardar / sacar'], ['Clic', 'usar el arma'], ['Rueda', 'zoom']],
  car: [['W / S', 'acelerar / frenar y atrás'], ['A / D', 'girar'], ['Espacio', 'freno de mano'], ['R', 'enderezar'], ['L', 'ir al límite'], ['N', 'radio'], ['H', 'claxon'], ['C', 'cámara'], ['E', 'bajar']],
  boat: [['W / S', 'avante / atrás'], ['A / D', 'timón'], ['C', 'cámara'], ['E', 'bajar']],
  plane: [['Mayús / Ctrl', 'más / menos gas'], ['W / S', 'morro abajo / arriba'], ['A / D', 'alabeo'], ['E', 'bajar']],
};
export const ayuda = modo => (TECLAS[modo] || TECLAS.foot).concat([['V', 'hablar'], ['K', 'nivel y eventos'], ['J', 'noticias'], ['M', 'mapa'], ['F1', 'ocultar teclas']]).map(([k, v]) => `<span><kbd>${k}</kbd> ${v}</span>`).join('');
