// Version de los mensajes entre jugadores. Los campos nuevos no rompen nada (se ignoran); solo se sube
// la version cuando cambia el significado de uno existente, y entonces los juegos antiguos piden recargar.
export const VERSION = 2; // 2: mundo compartido (paquetes w)
// 'ok': se usa; 'mas-nuevo': el otro tiene una version posterior, se descarta y se avisa
export const lee = s => (s && typeof s === 'object' && (s.pv ?? 1) <= VERSION ? 'ok' : s && typeof s === 'object' ? 'mas-nuevo' : 'basura');
