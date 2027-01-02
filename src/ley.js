// La ley que usa el juego: multas y puntos del carnet, tasa de alcohol y deuda. Importes de referencia:
// alcohol 0,25/0,50 mg/l (500 € y 4 puntos, 1.000 € y 6), delito penal por encima de 0,60 (art. 379.2 CP),
// semaforo en rojo 200 € y 4 puntos, beber en la calle en Salou 100 € (ordenanza de civismo).
export const PRONTO = .5; // descuento por pronto pago de las multas de trafico
export const INFRACCION = {
  velocidad: { t: 'Exceso de velocidad', eur: 100, pts: 0 },
  velocidad2: { t: 'Exceso de velocidad grave', eur: 300, pts: 2 },
  semaforo: { t: 'Saltarse un semáforo en rojo', eur: 200, pts: 4 },
  sinpermiso: { t: 'Conducir sin carnet', eur: 500, pts: 0 },
  control: { t: 'No detenerse en un control', eur: 500, pts: 4 },
  alcohol: { t: 'Alcoholemia', eur: 500, pts: 4 },
  alcohol2: { t: 'Alcoholemia alta', eur: 1000, pts: 6 },
  penal: { t: 'Delito contra la seguridad vial', eur: 1200, pts: 6, penal: true },
  sinpuntos: { t: 'Conducir sin puntos', eur: 900, pts: 0, penal: true },
  agente: { t: 'Atentado contra un agente', eur: 1500, pts: 0, penal: true },
  disparo: { t: 'Disparos en la vía pública', eur: 2500, pts: 0, penal: true },
  delito1: { t: 'Desobediencia', eur: 200, pts: 0 },
  delito2: { t: 'Lesiones o robo', eur: 800, pts: 0, penal: true },
  delito3: { t: 'Delito grave', eur: 2500, pts: 0, penal: true },
};

export function creaLey(E, guarda, toast) {
  E.puntos ??= 12; E.deuda ??= 0; E.alcohol ??= 0; E.antecedentes ??= 0;
  const ley = {
    // cobra una infraccion: lo que no se puede pagar queda como deuda
    sanciona(clave) {
      const i = INFRACCION[clave] || INFRACCION.delito1; let eur = i.penal ? i.eur : Math.round(i.eur * PRONTO);
      const paga = Math.min(E.dinero, eur); E.dinero -= paga; if (paga < eur) E.deuda += i.eur - paga; // sin pagar a tiempo no hay descuento
      E.puntos = Math.max(0, E.puntos - i.pts); if (i.penal) E.antecedentes++;
      guarda();
      return i.t + ': ' + (paga < eur ? i.eur : eur) + ' €' + (i.pts ? ' y ' + i.pts + ' puntos (quedan ' + E.puntos + ')' : '') + (E.deuda ? ' · debes ' + E.deuda + ' €' : '');
    },
    // lo que corresponde a una tasa en aire espirado
    alcoholemia() { const a = E.alcohol; return a > .6 ? 'penal' : a > .5 ? 'alcohol2' : a > .25 ? 'alcohol' : null; },
    bebe(mg) { E.alcohol = Math.min(1.5, E.alcohol + mg); },
    // el cuerpo elimina alcohol; los puntos vuelven muy despacio si no hay nuevas infracciones
    paso(dt) { if (E.alcohol > 0) E.alcohol = Math.max(0, E.alcohol - dt * .0012); },
    // de lo que se gana, hasta la mitad va a pagar la deuda
    ingreso(n) { if (!E.deuda) return n; const d = Math.min(E.deuda, Math.ceil(n / 2)); E.deuda -= d; setTimeout(() => toast('Se han descontado ' + d + ' € de tu deuda'), 2600); return n - d; },
  };
  return ley;
}
