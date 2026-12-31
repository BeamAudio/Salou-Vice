# Avion de linea (tamano de un bimotor de pasillo unico) y avioneta de ala alta
import sys, pickle
from coches import *; from exporta import *
def anillo(x, cy, a, b, m=40, n=2.0): t = superel(a, b, n, m); return np.stack([np.full(m, x), cy + t[1], t[0]], 1)
def fuselaje(S, k, nu, m=40, n=2.0): return loft([anillo(x, y, a, b, m, n) for x, y, a, b in S], k, nu=nu)
def perfil(c, t, m=12):  # perfil alar simetrico (x desde el borde de ataque hacia atras, y espesor)
    u = (1 - np.cos(np.linspace(0, np.pi, m))) / 2; y = 5 * t * (.2969 * np.sqrt(u) - .126 * u - .3516 * u ** 2 + .2843 * u ** 3 - .1036 * u ** 4)
    return np.concatenate([np.stack([u, y + .02 * np.sin(np.pi * u)], 1), np.stack([u[::-1][1:-1], -y[::-1][1:-1] * .8], 1)]) * c
def ala(secciones, k, m=12, vertical=False):
    """secciones: (x del borde de ataque, y, z, cuerda, espesor relativo)"""
    S = []
    for x, y, z, c, t in secciones:
        p = perfil(c, t, m); q = np.stack([x - p[:, 0], y + (0 * p[:, 1] if vertical else p[:, 1]), z + (p[:, 1] if vertical else 0 * p[:, 1])], 1); S.append(q)
    return loft(S, k)
def ventanillas(M, xs, y, w, h, k, dondez=.5):
    def f(m):
        q = np.full(len(m.v), 9.)
        near = np.abs(m.n[:, 2]) > dondez; d = np.abs(((m.v[:, 0] - xs[0] + xs[2] / 2) % xs[2]) - xs[2] / 2)
        dx = np.maximum(d - w / 2 + .05, 0); dy = np.maximum(np.abs(m.v[:, 1] - y) - h / 2 + .05, 0); sd = np.hypot(dx, dy) - .05
        return np.where(near & (m.v[:, 0] > xs[0] - xs[2] / 2) & (m.v[:, 0] < xs[1] + xs[2] / 2), sd, 9.)
    return region(M, f(M), k, (PINT,))
def tren(x, z, r, h, wr, det, doble=True):
    n = 20 if det == 0 else 10; L = [tubo([(x, h, z), (x, r, z)], .09 if r > .3 else .045, CROM, 8, 2), tubo([(x + .35, h - .2, z * .8), (x, h * .55, z)], .05 if r > .3 else .025, CROM, 6, 2)]
    for s in ((-1, 1) if doble else (0,)):
        w = torno([(-wr / 2, r * .55), (-wr / 2, r * .88), (-wr * .25, r), (wr * .25, r), (wr / 2, r * .88), (wr / 2, r * .55)], GOMA, n, 'z', 40).une(torno([(-wr * .4, 0), (-wr * .5, r * .55), (-wr * .4, r * .58), (wr * .4, r * .58), (wr * .5, r * .55), (wr * .4, 0)], LLAN, n, 'z', 40)); L.append(w.mueve(x, r, z + s * wr * .75))
    return junta(L)
def motor(x, y, z, det):
    n = 36 if det == 0 else 16; L = [torno([(-1.75, .5), (-1.45, .66), (-.6, .98), (.6, 1.05), (1.25, 1.0), (1.5, .93), (1.55, .86), (1.45, .8), (1.2, .78), (.9, .8)], [PIN2, PIN2, PIN2, PIN2, CROM, CROM, CROM, MATE, MATE], n, 'x', 30)]
    L.append(torno([(-2.45, 0), (-2.3, .2), (-1.75, .42), (-1.75, .5)], [CROM, CROM, MATE], n, 'x', 30)); L.append(torno([(.9, .8), (.9, .26)], JUNT, n, 'x')); L.append(torno([(.9, .26), (1.15, .2), (1.38, 0)], CROM, n, 'x', 60))
    if det == 0:
        for i in range(22): a = TAU * i / 22; q = caja(.05, .56, .12, DISC, .02, (.95, .52, 0), 2).gira((0, 1, 0), .5, (.95, .52, 0)); L.append(q.gira((1, 0, 0), a))
    return junta(L).mueve(x, y, z)
def avion(det):
    m = 44 if det == 0 else 20; nu = 120 if det == 0 else 40
    F = fuselaje([(18.6, 3.55, .02, .02), (18.3, 3.55, .5, .46), (17.6, 3.62, 1.05, 1.0), (16.4, 3.76, 1.55, 1.55), (14.6, 3.95, 1.92, 1.98), (12, 4.0, 1.98, 2.07), (-6, 4.0, 1.98, 2.07), (-10, 4.12, 1.82, 1.92), (-14, 4.62, 1.22, 1.32), (-17.2, 5.05, .55, .66), (-18.8, 5.22, .16, .24)], PINT, nu, m)
    if det < 2:
        F = ventanillas(F, (-10.4, 12.4, .535), 4.55, .25, .34, BRIL)
        # cabina de mando, puertas y franja
        g = pol([(15.55, 4.62), (16.9, 4.55), (16.45, 5.3), (15.45, 5.42)], .08); F = region(F, np.where(np.abs(F.n[:, 2]) + F.n[:, 0] > .3, g(F.v[:, 0], F.v[:, 1]), 9.), CRIS, (PINT,))
        for x0 in (13.2, -12.2): g = pol([(x0, 3.0), (x0 + .85, 3.0), (x0 + .85, 4.95), (x0, 4.95)], .2); F = rendija(F, lambda q, g=g: np.where(np.abs(q.n[:, 2]) > .4, g(q.v[:, 0], q.v[:, 1]), 9.), .02)
    F = region(F, F.v[:, 1] - (3.25 + np.maximum(-F.v[:, 0] - 8, 0) * .28), PIN2, (PINT,))
    L = [F]; k = 16 if det == 0 else 8
    for s in (1, -1):
        W = ala([(3.6, 2.7, s * 1.5, 6.4, .14), (.9, 3.05, s * 6.2, 4.0, .12), (-4.6, 3.85, s * 16.9, 1.55, .1)], BLAN, k); L.append(W)
        L.append(ala([(-4.6, 3.85, s * 16.9, 1.55, .1), (-5.5, 4.45, s * 17.35, 1.1, .09), (-6.5, 6.1, s * 17.6, .55, .08)], PIN2, k // 2 + 2, True))
        L.append(ala([(-13.6, 4.75, s * .9, 3.6, .1), (-16.9, 5.2, s * 6.2, 1.35, .09)], BLAN, k))
        L.append(motor(2.3, 1.78, s * 5.9, det)); L.append(caja(2.6, .7, .18, BLAN, .07, (1.1, 2.75, s * 5.9)))
        if det < 2:
            for z, c in ((4.2, 3.9), (8.6, 3.0), (12.4, 2.2)): L.append(tubo([(-.6 - (z - 1.5) * .4 + 1.0, 2.55 + (z - 1.5) * .073, s * z), (-2.6 - (z - 1.5) * .37, 2.62 + (z - 1.5) * .073, s * z)], lambda t: .06 + .14 * np.sin(np.pi * min(.99, t + .15)), BLAN, 8, 6))
        L.append(esfera(.09, PILO if s < 0 else LENT, 6, (-5.0, 3.9, s * 17.0)))
    L.append(ala([(-12.0, 5.7, 0, 5.8, .09), (-15.1, 9.2, 0, 3.6, .09), (-17.4, 11.7, 0, 2.0, .08)], PIN2, k, True))
    L.append(esfera(1, BLAN, 12, (.4, 2.45, 0), (5.2, .75, 2.0)))
    # tren de aterrizaje
    L.append(tren(12.6, 0, .39, 2.3, .28, det)); L += [tren(-1.0, s * 3.0, .57, 2.7, .42, det) for s in (1, -1)]
    return junta(L)
def helice(det, x, y):
    L = [torno([(-.02, .17), (.14, .13), (.26, 0)], CROM, 16, 'x', 60)]
    S = []
    for r, c, a in ((.12, .12, 1.0), (.35, .17, .75), (.65, .15, .5), (.95, .09, .35)):
        p = perfil(c, .1, 8) - [c / 2, 0]; S.append(np.stack([p[:, 1] * np.cos(a) - p[:, 0] * np.sin(a), np.full(len(p), r), p[:, 1] * np.sin(a) + p[:, 0] * np.cos(a)], 1))
    b = loft(S, PALA); L += [b, b.copia().gira((1, 0, 0), np.pi)]
    return junta(L).mueve(x, y, 0)
def avioneta(det):
    m = 32 if det == 0 else 16; nu = 80 if det == 0 else 30; k = 14 if det == 0 else 8
    F = fuselaje([(2.35, 1.38, .26, .25), (2.2, 1.38, .42, .40), (1.7, 1.40, .52, .50), (1.0, 1.50, .55, .62), (.3, 1.62, .58, .74), (-.7, 1.62, .57, .72), (-1.5, 1.52, .42, .56), (-2.6, 1.55, .25, .38), (-4.0, 1.66, .12, .22), (-5.0, 1.74, .045, .12)], PINT, nu, m, 2.6)
    if det < 2:
        for P in ([(1.12, 1.76), (.55, 2.22), (.1, 2.24), (.1, 1.78)], [(0, 1.78), (0, 2.24), (-.68, 2.2), (-.68, 1.78)], [(-.8, 1.8), (-.8, 2.17), (-1.25, 2.02), (-1.3, 1.82)]):
            g = pol(P, .06); F = region(F, np.where(np.abs(F.n[:, 2]) > .25, g(F.v[:, 0], F.v[:, 1]), 9.), BRIL, (PINT,)); F, h = corta(F, np.where(np.abs(F.n[:, 2]) > .25, g(F.v[:, 0], F.v[:, 1]), 9.) + .035); F.k[(h[F.t].mean(1) < 0) & (F.k == BRIL)] = CRIS
        g = pol([(-.9, -.46), (-.9, .46), (1.25, .46), (1.25, -.46)], .1); F = region(F, np.where((F.n[:, 0] > .25) & (F.v[:, 1] > 1.75) & (F.v[:, 0] > .5), np.maximum(np.maximum(np.abs(F.v[:, 2]) - .46, 1.8 - F.v[:, 1]), F.v[:, 0] - 1.3), 9.), CRIS, (PINT, BRIL))
        g = pol([(.95, 1.05), (.95, 1.75), (.12, 2.28), (.06, 1.05)], .1); F = rendija(F, lambda q, g=g: np.where(np.abs(q.n[:, 2]) > .5, g(q.v[:, 0], q.v[:, 1]), 9.), .006)
    F = region(F, np.abs(F.v[:, 1] - (1.45 + np.maximum(-F.v[:, 0] - 1, 0) * .05)) - .07, PIN2, (PINT,))
    L = [F]
    for s in (1, -1):
        L.append(ala([(.62, 2.34, 0, 1.6, .12), (.62, 2.38, s * 2.6, 1.6, .12), (.45, 2.47, s * 5.3, 1.05, .11)], PINT, k)); L.append(ala([(.45, 2.47, s * 5.3, 1.05, .11), (.3, 2.48, s * 5.55, .75, .06)], PIN2, k))
        L.append(tubo([(.15, 1.0, s * .5), (.12, 2.32, s * 2.6)], .035, BLAN, 8, 2, ov=2.2)); L.append(ala([(-4.05, 1.72, 0, 1.15, .1), (-4.4, 1.72, s * 1.75, .72, .09)], PINT, k))
        L.append(tubo([(.1, 1.05, s * .35), (-.12, .34, s * 1.15)], .05, BLAN, 8, 2, ov=1.8)); L.append(torno([(-.1, 0), (-.1, .16), (-.06, .23), (.06, .23), (.1, .16), (.1, 0)], GOMA, 16 if det == 0 else 10, 'z', 40).mueve(-.14, .23, s * 1.2))
        if det < 2: L.append(esfera(1, PINT, 8, (-.18, .34, s * 1.2), (.46, .2, .15)))
        L.append(esfera(.05, PILO if s < 0 else LENT, 6, (.1, 2.47, s * 5.56)))
    L.append(ala([(-3.7, 1.75, 0, 1.55, .09), (-4.55, 2.75, 0, 1.0, .09), (-4.95, 3.3, 0, .68, .08)], PIN2, k, True))
    L.append(tubo([(1.75, 1.05, 0), (1.9, .25, 0)], .04, CROM, 8, 2)); L.append(torno([(-.08, 0), (-.08, .14), (-.05, .19), (.05, .19), (.08, .14), (.08, 0)], GOMA, 16 if det == 0 else 10, 'z', 40).mueve(1.9, .19, 0))
    if det < 2: L.append(esfera(1, PINT, 8, (1.88, .29, 0), (.36, .17, .12))); L.append(tubo([(1.55, 1.0, -.2), (1.4, .8, -.22)], .03, DISC, 8, 2))
    if det < 2:
        for z in (-.27, .27): L.append(asiento(.5, .2, TELA, 1).mueve(.45, 1.12, z)); 
        L.append(caja(.2, .22, .95, MATE, .05, (1.05, 1.68, 0)))
    return junta(L)
def monta_avion(nom, f, meta, reds):
    L = []
    for det, (fr, er) in enumerate(reds):
        m = f(det if det < 2 else 2); q = acaba(m, fr, er, simplifica(m, .3, .01, False), 40, 2.0); L.append(q); print(nom, det, len(m.t), '->', len(q.t), flush=True)
    return {nom: dict(lod=L, meta=meta)}
def monta_helice():
    L = []
    for det in range(3): m = suelda(helice(det, 0, 0)); m.ao = np.ones(len(m.v)); L.append(m)
    return dict(lod=L, meta={})
MODELOS = dict(avion=lambda: monta_avion('avion', avion, dict(wb=0, r=0, eje=[0, 0], L=[-18.8, 18.6], W=17.6, H=11.7), [(.5, .012), (.15, .04), (.04, .15)]),
    avioneta=lambda: {**monta_avion('avioneta', avioneta, dict(wb=0, r=0, eje=[0, 0], L=[-5.3, 2.6], W=5.55, H=3.3, helice=[2.34, 1.38]), [(.5, .003), (.2, .012), (.05, .05)]), 'helice': monta_helice()})
if __name__ == '__main__':
    out = sys.argv[1]
    for n in sys.argv[2:]: M = MODELOS[n](); pickle.dump(M, open(f'{out}/{n}.pkl', 'wb')); print(n, paquete(M, f'{out}/{n}.bin.gz') // 1024, 'KB')
