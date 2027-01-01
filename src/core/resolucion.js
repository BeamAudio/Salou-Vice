// Resolucion dinamica. Baja la escala de dibujo cuando no se llega al objetivo y NO persigue un equilibrio imposible:
//  - los parones sueltos (cargar una zona, cambiar de pestana) no cuentan;
//  - si tras subir hay que volver a bajar, no se intenta subir otra vez en mucho rato: asi no oscila;
//  - si bajar la resolucion no mejora nada, el limite no es la grafica (o la pantalla va a menos Hz) y se deja como estaba.
export const ESCALAS = [1, .85, .72, .6, .5];

export function creaResolucion({ objetivo = 60, bajo = .87, alto = .965, tBajar = 2.5, tSubir = 20, tVeto = 240, paso0 = 0 } = {}) {
  let paso = Math.max(0, Math.min(ESCALAS.length - 1, paso0 | 0)), media = objetivo, tb = 0, ta = 0, t = 0, veto = 0, calma = 2, antes = 0, inutiles = 0, subida = -1e9, fijo = false;
  const cambia = n => { paso = n; tb = ta = 0; calma = 1.5; };
  return {
    get paso() { return paso; }, get escala() { return ESCALAS[paso]; }, get media() { return media; }, get fijo() { return fijo; },
    get objetivo() { return objetivo; }, set objetivo(v) { objetivo = v; media = v; tb = ta = antes = 0; calma = 2; },
    // dt: segundos reales del fotograma; devuelve true cuando hay que aplicar una escala nueva
    mide(dt) {
      t += dt;
      if (dt > .12) return false;
      media += (1 / Math.max(dt, .002) - media) * Math.min(1, dt * 1.2);
      if (calma > 0) { calma -= dt; return false; }
      if (fijo) return false;
      if (antes) { // ¿sirvio de algo la ultima bajada?
        if (media < antes * 1.04) { if (++inutiles >= 2) { fijo = true; antes = 0; cambia(Math.max(0, paso - 2)); return true; } } else inutiles = 0;
        antes = 0;
      }
      tb = media < objetivo * bajo ? tb + dt : 0; ta = media > objetivo * alto ? ta + dt : 0;
      if (tb > tBajar && paso < ESCALAS.length - 1) { if (t - subida < 60) veto = t + tVeto; antes = media; cambia(paso + 1); return true; }
      if (ta > tSubir && paso > 0 && t > veto) { subida = t; cambia(paso - 1); return true; }
      return false;
    },
    reinicia(n = 0) { paso = n; media = objetivo; tb = ta = antes = inutiles = 0; veto = 0; fijo = false; calma = 2; subida = -1e9; },
  };
}

// factor de escala para no pasar de "maximo" pixeles dibujados
export const topePixeles = (ancho, alto, dpr, maximo) => Math.min(dpr, Math.sqrt(maximo / Math.max(1, ancho * alto)));
// graficas integradas o antiguas: arrancan en medios y con menos pixeles
export const graficaModesta = nombre => /intel(?!.*arc)|uhd|iris|hd graphics|mali-[gt][1-6]\d?\b|adreno.{0,8} [3-5]\d\d|powervr|radeon.{0,6}(vega [3-9]\b|graphics$)|geforce.{0,5}(mx ?\d+|9[1-4]0m|[67]\d\d)\b|swiftshader|llvmpipe/i.test(nombre || '');
