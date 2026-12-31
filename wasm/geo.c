// Consultas geometricas calientes del mapa en WebAssembly: dentro de que edificio cae un punto y si pisa una calzada.
// Sin libreria estandar. JS reserva la memoria a partir de __heap_base y rellena las tablas (rejillas densas en formato CSR).
typedef unsigned int u32;
#define EXPORTA(n) __attribute__((export_name(n)))

static const u32 *bOff, *bIni, *bLista; static const float *bXY; static double bx0, bz0; static int bNX, bNZ;
static const u32 *sIni, *sLista, *sEje, *sCls; static const float *sXY; static const double *sHW; static double sx0, sz0; static int sNX, sNZ;

EXPORTA("edificios") void edificios(const u32 *off, const float *xy, const u32 *ini, const u32 *lista, double x0, double z0, int nx, int nz) {
  bOff = off; bXY = xy; bIni = ini; bLista = lista; bx0 = x0; bz0 = z0; bNX = nx; bNZ = nz;
}
EXPORTA("calles") void calles(const float *xy, const u32 *eje, const double *hw, const u32 *cls, const u32 *ini, const u32 *lista, double x0, double z0, int nx, int nz) {
  sXY = xy; sEje = eje; sHW = hw; sCls = cls; sIni = ini; sLista = lista; sx0 = x0; sz0 = z0; sNX = nx; sNZ = nz;
}

EXPORTA("dentro") int dentro(double x, double z) {
  int cx = (int)__builtin_floor((x - bx0) / 24.), cz = (int)__builtin_floor((z - bz0) / 24.);
  if (cx < 0 || cz < 0 || cx >= bNX || cz >= bNZ) return -1;
  u32 c = (u32)(cz * bNX + cx);
  for (u32 n = bIni[c]; n < bIni[c + 1]; n++) {
    u32 i = bLista[n], a = bOff[i], b = bOff[i + 1]; int in = 0;
    for (u32 k = a, j = b - 1; k < b; j = k++) {
      double xi = bXY[2 * k], zi = bXY[2 * k + 1], xj = bXY[2 * j], zj = bXY[2 * j + 1];
      if ((zi > z) != (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) in = !in;
    }
    if (in) return (int)i;
  }
  return -1;
}

EXPORTA("enCalzada") int enCalzada(double x, double z, int propia, double margen, double dx, double dz, int soloCruces) {
  int cx = (int)__builtin_floor((x - sx0) / 32.), cz = (int)__builtin_floor((z - sz0) / 32.);
  if (cx < 0 || cz < 0 || cx >= sNX || cz >= sNZ) return 0;
  u32 c = (u32)(cz * sNX + cx);
  for (u32 n = sIni[c]; n < sIni[c + 1]; n++) {
    u32 s = sLista[n], e = sEje[s];
    if ((int)e == propia || sCls[e] > 11 || sCls[e] == 10) continue;
    double ax = sXY[4 * s], az = sXY[4 * s + 1], ux = sXY[4 * s + 2] - ax, uz = sXY[4 * s + 3] - az, l2 = ux * ux + uz * uz;
    if (soloCruces) { double p = ux * dx + uz * dz; if (p * p > .7225 * l2) continue; }
    if (l2 == 0) l2 = 1e-6;
    double t = ((x - ax) * ux + (z - az) * uz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    double qx = x - ax - ux * t, qz = z - az - uz * t, lim = sHW[e] + margen;
    if (lim > 0 && qx * qx + qz * qz < lim * lim) return 1;
  }
  return 0;
}
