// Registro de PWA (Service Worker + boton de instalacion en Android/Escritorio y guia para Safari iOS)
export function iniciaPwa({ toast = () => {}, botones = [] } = {}) {
  const win = typeof window !== 'undefined' ? window : null;
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  if (!win || !nav) return { instalable: () => false, instala: async () => false };

  const esLocal = win.location.hostname === 'localhost' || win.location.hostname === '127.0.0.1';
  const esWeb = win.location.protocol === 'https:' || (win.location.protocol === 'http:' && esLocal);
  const instalada = () => !!(
    win.matchMedia?.('(display-mode: standalone)').matches ||
    win.matchMedia?.('(display-mode: fullscreen)').matches ||
    nav.standalone === true
  );
  const esIOS = /iphone|ipad|ipod/i.test(nav.userAgent || '') && !/crios|fxios/i.test(nav.userAgent || '');

  let diferido = null;
  const pinta = () => {
    const ver = !instalada() && (!!diferido || (esIOS && esWeb));
    for (const b of botones) if (b) b.classList.toggle('hide', !ver);
  };

  async function instala() {
    if (instalada()) { pinta(); return false; }
    if (diferido) {
      try {
        diferido.prompt();
        const r = await diferido.userChoice;
        diferido = null;
        pinta();
        if (r?.outcome === 'accepted') { toast('Salou Vice instalado como app'); return true; }
      } catch { /* ignorar */ }
      return false;
    }
    if (esIOS) {
      toast('En Safari: pulsa Compartir (⬆) y «Añadir a pantalla de inicio»');
      return false;
    }
    return false;
  }

  for (const b of botones) b?.addEventListener('click', () => instala());

  win.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    diferido = e;
    pinta();
  });
  win.addEventListener('appinstalled', () => {
    diferido = null;
    pinta();
    toast('Salou Vice instalada en tu dispositivo');
  });
  pinta();

  if (esWeb && 'serviceWorker' in nav) {
    const registra = () => {
      nav.serviceWorker.register('./sw.js', { scope: './' }).then(reg => {
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && nav.serviceWorker.controller) {
              toast('Nueva versión de Salou Vice lista · recarga cuando quieras');
            }
          });
        });
      }).catch(() => { /* sin SW en contextos restringidos */ });
    };
    if (document.readyState === 'complete') registra();
    else win.addEventListener('load', registra, { once: true });
  }

  return { instalable: () => !instalada() && (!!diferido || (esIOS && esWeb)), instala, instalada };
}
