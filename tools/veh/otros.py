# Autobus, tranvia, motos, patinete y aviones
import sys, pickle, os
from coches import *; from exporta import *
def band(y0, y1, k): return lambda m: region(m, np.where(np.abs(m.n[:, 1]) < .7, np.maximum(y0 - m.v[:, 1], m.v[:, 1] - y1), 9.), k, (PINT,))
def rect(m, x0, x1, y0, y1, k, lado=1, donde=None, r=.05):
    g = pol([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], r); return region(m, np.where((m.n[:, 2] * lado > .5), g(m.v[:, 0], m.v[:, 1]), 9.), k, donde)
def puertas(M, d, det):
    for x0, x1 in d['puertas']:
        M = rect(M, x0, x1, .42, 2.62, BRIL, 1, (PINT, CRIS, PIN2), .03)
        for a, b in ((x0 + .07, (x0 + x1) / 2 - .035), ((x0 + x1) / 2 + .035, x1 - .07)): M = rect(M, a, b, .62, 2.5, CRIS, 1, (BRIL,), .04)
    M = band(.42, .9, PIN2)(M)
    return M
FL = [(-3, 0), (3, 0)]
def caja_coche(d, det): return coche(d, det)
BUS = dict(W=1.27, H=3.15, wb=3.25, r=.48, ra=.575, xf=6.0, xr=-6.0, bf=.22, br=.08, kf=.26, kr=.14, kt=.24, xm=0, rc=0, flare=.008, crown=.05,
    cap=[(-6, 3.04), (-5, 3.1), (5.2, 3.1), (6, 3.0)], mor=[(.3, -.06), (.6, 0), (1.3, 0), (2.7, -.1), (3.1, -.3)], cul=[(.3, .05), (.6, 0), (2.8, 0), (3.1, .12)],
    pla=[(-6, 1.25), (-5.4, 1.27), (5.4, 1.27), (6, 1.23)], hs=[(-6, 1.0), (6, 1.0)], sec=FL, yb=[(-6, .42), (-5.6, .36), (5.6, .36), (6, .42)],
    vent=[[(-5.45, 1.38), (4.3, 1.38), (4.3, 2.52), (-5.45, 2.52)], [(4.45, 1.05), (5.62, 1.05), (5.62, 2.55), (4.45, 2.55)]], rv=.12, pilar=[[(x, 1.3), (x + .1, 1.3), (x + .1, 2.6), (x, 2.6)] for x in (-4.3, -2.9, -1.5, -.1, 1.3, 2.7)],
    par=[(-.5, 1.12), (1.16, 1.15), (1.12, 2.62), (-.5, 2.66)], lun=[(-.5, 1.75), (.98, 1.75), (.98, 2.5), (-.5, 2.5)],
    fre=[([(0, 2.70), (1.2, 2.70), (1.2, 2.98), (0, 3.0)], BRIL, dict(r=.03)), ([(.4, .66), (1.0, .66), (1.08, .84), (.42, .86)], FARO, dict(optica=1, r=.03)), ([(0, .42), (1.5, .42), (1.5, .62), (0, .62)], MATE, dict(r=.04)),
         ([(.3, .9), (.55, .9), (.55, 1.55), (.3, 1.55)], PILO, dict(l='r', r=.05)), ([(0, .42), (1.5, .42), (1.5, .66), (0, .66)], MATE, dict(l='r', r=.04)), ([(.1, .85), (.9, .85), (.9, 1.6), (.1, 1.6)], PINT, dict(l='r', lam=(.09, .018), h=.02))],
    junt=[[(1.3, .45), (1.3, 1.3)], [(-1.4, .45), (-1.4, 1.3)], [(-4.6, .45), (-4.6, 1.3)]], junt2=[],
    ext=[retro(5.95, 2.35, 1.28, MATE, 1.9)], uno=[matricula(6.0, .55, 1), matricula(-6.0, 1.0, -1), lambda d, F, det: caja(2.6, .16, 1.7, BLAN, .07, (-1.2, 3.16, 0))],
    puertas=[(4.5, 5.6), (-.55, .75)], post=puertas, int=dict(basto=1, x0=-5.7, x1=5.75, piso=.86, x=[4.9, 2.9, 2.05, 1.2, -1.5, -2.35, -3.2, -4.05, -4.9], xd=5.5, hd=1.72, ret=(5.45, 2.45), hs=.16, al=.55, alr=.5, zf=(-.78,), zv=-.78, zs=(-.98, -.56, .56, .98)), eje=(1.04, 1.04), red=[(.02, .007), (.03, .015), (.006, .06)])
# tranvia: cabeza y modulo central
def fuelle(x, s):
    return lambda d, F, det: junta([caja(.16, 2.55, 2.16, JUNT, .08, (x + s * .06, 1.72, 0), 2)] + ([caja(.03, 2.62, 2.22, MATE, .01, (x + s * q, 1.72, 0), 1) for q in (.03, .09)] if det == 0 else []))
def bogie(x): return lambda d, F, det: junta([torno([(-.08, 0), (-.08, .3), (.08, .3), (.08, 0)], MATE, 16, 'z').mueve(x + a, .3, z) for a in (-.9, .9) for z in (-.74, .74)])
def costado(M, d, det):
    for x0, x1 in d['puertas']:
        for lado in (1, -1):
            M = rect(M, x0, x1, .36, 2.55, BRIL, lado, (PINT, CRIS, PIN2), .03)
            for a, b in ((x0 + .07, (x0 + x1) / 2 - .03), ((x0 + x1) / 2 + .03, x1 - .07)): M = rect(M, a, b, .5, 2.45, CRIS, lado, (BRIL,), .04)
    M = band(.3, .52, MATE)(M); M = band(.62, .95, PIN2)(M); return M
TBASE = dict(W=1.2, H=3.4, wb=60, r=.3, ra=.01, br=.04, kr=.06, kt=.3, xm=0, flare=0, crown=.06, pla=FL and [(-4, 1.2), (4, 1.2)], hs=[(-4, 1), (4, 1)], sec=FL, mor=[(.2, -.04), (.5, 0), (3.4, 0)], cul=[(.2, 0), (3.4, 0)], yb=[(-4, .24), (4, .24)], junt2=[], junt=[], ext=[], post=costado, red=[(.025, .006), (.04, .015), (.008, .05)])
TRAMC = dict(TBASE, fondo_m=1.5, fondo_x=-.5, xf=3.6, xr=-3.2, bf=.45, kf=.55, cap=[(-3.2, 3.3), (1.6, 3.3), (2.6, 3.12), (3.6, 2.6)], mor=[(.24, -.3), (.55, -.05), (1.0, 0), (1.5, -.08), (2.4, -.55), (2.9, -.95)],
    vent=[[(-2.9, 1.28), (-1.9, 1.28), (-1.9, 2.55), (-2.9, 2.55)], [(-.35, 1.22), (1.7, 1.22), (2.6, 1.45), (2.35, 2.55), (-.35, 2.55)]], rv=.14, pilar=[[(.75, 1.2), (.85, 1.2), (.85, 2.6), (.75, 2.6)]],
    par=[(-.5, 1.18), (1.0, 1.24), (.92, 2.62), (-.5, 2.75)], lun=None, puertas=[(-1.75, -.45)],
    fre=[([(0, .82), (.3, .82), (1.1, .9), (1.6, 1.02), (1.1, 1.0), (.3, .93), (0, .93)], FARO, dict(r=.01)), ([(0, .3), (1.9, .3), (1.9, .62), (0, .62)], MATE, dict(r=.08)), ([(0, 2.82), (.7, 2.8), (.7, 3.02), (0, 3.04)], BRIL, dict(r=.03))],
    uno=[fuelle(-3.2, -1), bogie(.3), lambda d, F, det: junta([caja(2.4, .2, 1.7, MATE, .08, (-1.2, 3.4, 0))])], int=dict(basto=1, x0=-3.0, x1=3.0, piso=.42, x=[2.2, .4, -2.4], xd=2.8, hd=1.35, ret=(2.6, 2.4), hs=.16, al=.55, alr=.5, zf=(-.0,), zv=0, zs=(-.82, .82)))
TRAMM = dict(TBASE, xf=2.9, xr=-2.9, bf=.02, kf=.06, cap=[(-3, 3.3), (3, 3.3)],
    vent=[[(-2.55, 1.22), (-1.0, 1.22), (-1.0, 2.55), (-2.55, 2.55)], [(1.0, 1.22), (2.55, 1.22), (2.55, 2.55), (1.0, 2.55)]], rv=.14, pilar=[], par=None, lun=None, puertas=[(-.72, .72)], fre=[],
    uno=[fuelle(-2.9, -1), fuelle(2.9, 1), lambda d, F, det: caja(3.0, .24, 1.8, MATE, .1, (0, 3.42, 0))], int=dict(basto=1, x0=-2.7, x1=2.7, piso=.42, x=[1.9, -1.2, -2.1], xd=9, hd=1.35, ret=(-9, 9), hs=.16, al=.55, alr=.5, zf=(-.82, .82), zv=9, zs=(-.82, .82)))
def vehiculo(d, nom, ruedas=True):
    L = []; W = []
    for det, (fr, er) in enumerate(d['red']):
        m = coche(d, det if det < 2 else 2); R = rueda(d['r'], .29, 'chapa', det, rl=d['r'] * .62) if ruedas else None
        oc = junta([m] + ([(R.copia() if s > 0 else R.espejo()).mueve(x * d['wb'], d['r'], s * d['eje'][0]) for x in (1, -1) for s in (1, -1)] if ruedas else []))
        q = acaba(m, fr, er, simplifica(oc, .3, .006, False), 48, 2.2); L.append(q); print(nom, det, len(m.t), '->', len(q.t), flush=True)
        if ruedas: R2 = suelda(R); R2.ao = oclusion(R2, None, 32, .2, None); W.append(R2)
    me = dict(wb=d['wb'] if ruedas else 0, r=d['r'], eje=list(d.get('eje', (0, 0))), L=[d['xr'], d['xf']], W=d['W'], H=d['H'])
    o = {nom: dict(lod=L, meta=me)}
    if ruedas: o['r_' + nom] = dict(lod=W, meta={})
    return o
# ---------------------------------------------------------------- dos ruedas
def secc(x, y, a, b, n=2.6, m=24, z=0.): t = superel(a, b, n, m); return np.stack([np.full(m, x), y + t[1], z + t[0]], 1)
def cuerpo(S, k, nu=14, m=24, n=2.6): return loft([secc(x, y, a, b, n, m) for x, y, a, b in S], k, nu=nu)
def guardabarros(cx, cy, R, a0, a1, w, k, h=.012):
    a = np.linspace(a0, a1, 14); S = []
    for t in a:
        c = A([np.cos(t), np.sin(t), 0]); u = []
        for q, e in ((-1, -.035), (-.7, .006), (0, .016), (.7, .006), (1, -.035), (.6, -.012), (0, .0), (-.6, -.012)): u.append(A([cx, cy, 0]) + c * (R + e) + A([0, 0, q * w]))
        S.append(u)
    return loft(A(S), k)
def espejo_moto(x, y, z):
    return junta([tubo([(x, y - .14, z * .85), (x - .03, y - .03, z), (x - .02, y, z * 1.06)], .008, MATE, 6, 8), esfera(.055, MATE, 8, s=(.35, .8, 1.25), e=.75).mueve(x - .02, y, z * 1.1)])
def moto(det):
    L = []; n = 10 if det == 0 else 6
    for z in (-.095, .095):
        L.append(tubo([(.72, .31, z), (.62, .62, z), (.50, .99, z)], .024, CROM, n, 3 if det else 8)); L.append(tubo([(.67, .45, z), (.55, .83, z)], .033, MATE, n, 2))
        L.append(tubo([(-.70, .31, z), (-.35, .38, z * .95), (-.12, .43, z * .9)], .03, MATE, n, 8, ov=.7))
        L.append(tubo([(.46, .93, z * .7), (.15, .82, z * 1.3), (-.18, .66, z * 1.2), (-.62, .78, z * 1.05)], .022, MATE, n, 14))
        L.append(tubo([(.46, .90, z * .6), (.30, .45, z * 1.4), (-.10, .34, z * 1.3), (-.18, .66, z * 1.2)], .02, MATE, n, 14))
        L.append(tubo([(-.60, .36, z * 1.35), (-.48, .74, z * 1.15)], .032, BRIL, n, 2)); L.append(tubo([(-.58, .42, z * 1.35), (-.50, .66, z * 1.2)], .042, CROM, n, 2))
        L.append(tubo([(-.06, .40, z * 1.2), (-.02, .38, z * 2.3)], .016, MATE, 8, 2)); L.append(tubo([(.5, .99, z), (.44, 1.06, z)], .02, MATE, 8, 2))
    # manillar, punos, manetas, espejos, faro, cuadro de mandos
    L.append(tubo([(.40, 1.07, -.37), (.43, 1.075, -.22), (.47, 1.045, -.09), (.47, 1.045, .09), (.43, 1.075, .22), (.40, 1.07, .37)], .013, CROM, n, 24))
    for z in (-1, 1):
        L.append(tubo([(.403, 1.07, z * .26), (.395, 1.069, z * .385)], .021, MATE, 10, 2)); L.append(tubo([(.44, 1.075, z * .24), (.49, 1.065, z * .31), (.465, 1.06, z * .37)], .007, CROM, 6, 8)); L.append(espejo_moto(.45, 1.24, z * .3))
        L.append(esfera(.028, DECA, 6, (.60, .84, z * .15), (1.3, .8, .8)))
    L.append(torno([(-.11, .05), (-.07, .098), (0, .105), (.012, .098)], [PINT, PINT, CROM], 24, 'x', 45).mueve(.63, .90, 0)); L.append(torno([(.008, .092), (.028, .07), (.042, .035), (.046, 0)], FARO, 24, 'x', 30).mueve(.63, .90, 0))
    L.append(caja(.07, .03, .17, BRIL, .012, (.50, 1.09, 0)).gira((0, 0, 1), .5, (.50, 1.09, 0)))
    # deposito, asiento, colin
    L.append(cuerpo([(.44, .92, .07, .055), (.34, .93, .15, .10), (.20, .93, .17, .11), (.05, .885, .14, .085), (-.08, .84, .09, .04)], PINT))
    L.append(torno([(0, .045), (.012, .04), (.016, 0)], CROM, 16, 'y').mueve(.24, 1.038, 0))
    L.append(cuerpo([(-.05, .825, .09, .035), (-.2, .815, .125, .045), (-.42, .835, .14, .045), (-.62, .87, .12, .045), (-.73, .885, .07, .025)], TELA if det < 2 else MATE, 16))
    L.append(cuerpo([(-.40, .77, .09, .03), (-.55, .80, .14, .055), (-.75, .835, .12, .055), (-.90, .865, .05, .025)], PINT))
    L.append(caja(.04, .045, .12, PILO, .015, (-.905, .862, 0)))
    for z in (-1, 1): L.append(cuerpo_lat(z))
    # motor: carter, cilindro con aletas, escape
    L.append(cuerpo([(.24, .45, .08, .08), (.14, .43, .14, .13), (-.06, .43, .14, .12), (-.17, .45, .09, .08)], MATE, 10, n=3.2))
    for z in (-1, 1): L.append(torno([(0, .11), (.035, .105), (.05, .075), (.052, 0)], CROM, 24, 'z', 30).escala(1, 1, z).mueve(-.02, .43, z * .135))
    for i, y in enumerate((.54, .575, .61, .645, .68)): L.append(caja(.2 - i * .006, .016, .26 - i * .008, CROM if i % 2 else DISC, .006, (.12 + i * .012, y, 0), 2))
    L.append(caja(.17, .07, .2, MATE, .025, (.19, .72, 0)))
    L.append(tubo([(.21, .66, .09), (.36, .55, .12), (.34, .33, .12), (.1, .27, .13), (-.3, .29, .16), (-.45, .34, .17)], .026, CROM, n, 24)); L.append(tubo([(-.42, .332, .168), (-.60, .385, .18), (-.86, .46, .19)], lambda t: .052 + .006 * t, CROM, 16, 4)); L.append(tubo([(-.855, .458, .19), (-.875, .465, .19)], .042, JUNT, 16, 2))
    # guardabarros, radiador, matricula, discos
    L.append(guardabarros(.72, .31, .345, .55, 2.35, .075, PINT)); L.append(guardabarros(-.70, .31, .37, 1.25, 2.7, .085, MATE))
    L.append(caja(.05, .2, .26, MATE, .012, (.40, .62, 0)).gira((0, 0, 1), -.25, (.40, .62, 0)))
    L.append(tubo([(-.86, .83, 0), (-.99, .68, 0)], .016, MATE, 6, 2)); m = caja(.008, .14, .19, MATR, .002, (0, 0, 0), 2); m.uv = np.stack([.5 + m.v[:, 2] / .19, .5 + m.v[:, 1] / .14], 1); m.k[:] = MATR; L.append(m.gira((0, 0, 1), .25).mueve(-1.0, .66, 0))
    return junta(L)
def cuerpo_lat(z):
    P = [(-.38, .72), (-.14, .76), (.02, .72), (-.04, .60), (-.2, .56), (-.36, .64)]; return extruye(P, .035, PINT, .012).mueve(0, 0, z * .125)
def scooter(det):
    L = []; n = 10 if det == 0 else 6
    for z in (-.075, .075): L.append(tubo([(.64, .22, z), (.56, .50, z), (.47, .84, z * .5)], .022, MATE if det else CROM, n, 8))
    # escudo delantero curvo
    S = []
    for y, x, w, t in ((.26, .50, .12, .03), (.42, .55, .20, .045), (.62, .545, .235, .055), (.80, .50, .205, .06), (.95, .46, .13, .055), (1.02, .445, .06, .03)):
        m = 24; a = np.linspace(0, TAU, m, endpoint=False); zz = np.cos(a) * w; xx = x - .09 * (zz / max(w, .01)) ** 2 * (w / .23) + np.sin(a) * t; S.append(np.stack([xx, np.full(m, y), zz], 1))
    L.append(loft(S, PINT, nu=14))
    L.append(cuerpo([(.52, .30, .15, .035), (.34, .27, .19, .04), (.05, .27, .19, .04), (-.1, .34, .17, .06)], PINT, 10, n=4)); L.append(caja(.42, .012, .27, MATE, .004, (.19, .312, 0)))
    L.append(cuerpo([(.035, .47, .015, .03), (.02, .48, .07, .10), (-.04, .50, .12, .155), (-.16, .53, .19, .20), (-.40, .57, .22, .19), (-.62, .63, .19, .135), (-.82, .69, .12, .085), (-.93, .72, .05, .04)], PINT, 20, n=2.8))
    L.append(cuerpo([(-.05, .735, .08, .03), (-.18, .755, .14, .045), (-.42, .765, .155, .045), (-.62, .80, .13, .05), (-.74, .81, .07, .025)], TELA if det < 2 else MATE, 14))
    L.append(tubo([(-.62, .82, -.14), (-.82, .84, -.11), (-.9, .84, 0), (-.82, .84, .11), (-.62, .82, .14)], .012, CROM, 6, 14))
    L.append(caja(.05, .06, .15, PILO, .02, (-.925, .71, 0)))
    for z in (-1, 1): L.append(esfera(.03, DECA, 6, (-.88, .71, z * .11), (1.2, .8, .8))); L.append(esfera(.03, DECA, 6, (.50, .80, z * .215), (.9, 1.1, .8)))
    L.append(cuerpo([(.56, 1.04, .05, .03), (.50, 1.07, .13, .07), (.42, 1.07, .14, .065), (.37, 1.06, .09, .035)], PINT, 10))
    L.append(torno([(-.02, .066), (.012, .062), (.026, .035), (.03, 0)], FARO, 20, 'x', 30).mueve(.555, 1.055, 0))
    L.append(tubo([(.40, 1.08, -.33), (.43, 1.085, -.15), (.43, 1.085, .15), (.40, 1.08, .33)], .012, CROM, n, 14))
    for z in (-1, 1): L.append(tubo([(.403, 1.08, z * .23), (.392, 1.078, z * .35)], .021, MATE, 10, 2)); L.append(tubo([(.45, 1.08, z * .21), (.49, 1.07, z * .29), (.46, 1.065, z * .33)], .006, CROM, 6, 8)); L.append(espejo_moto(.44, 1.26, z * .27))
    L.append(guardabarros(.64, .22, .262, .45, 2.5, .07, PINT)); L.append(guardabarros(-.60, .22, .27, 1.0, 2.6, .075, MATE))
    L.append(cuerpo([(-.12, .25, .07, .07), (-.45, .24, .09, .085), (-.62, .22, .06, .055)], MATE, 8)); L.append(tubo([(-.3, .24, .13), (-.6, .28, .16), (-.84, .36, .17)], lambda t: .035 + .018 * t, BRIL, 12, 8))
    L.append(tubo([(-.62, .24, -.09), (-.56, .56, -.12)], .03, CROM, 8, 2))
    m = caja(.008, .14, .19, MATR, .002, (0, 0, 0), 2); m.uv = np.stack([.5 + m.v[:, 2] / .19, .5 + m.v[:, 1] / .14], 1); m.k[:] = MATR; L.append(m.gira((0, 0, 1), .2).mueve(-.955, .57, 0))
    return junta(L)
def patinete(det):
    L = []; n = 12 if det == 0 else 6
    L.append(caja(.76, .055, .17, PINT, .022, (-.02, .145, 0))); L.append(caja(.60, .008, .14, JUNT, .003, (-.05, .175, 0)))
    for z in (-1, 1): L.append(caja(.55, .012, .006, DECA, .002, (-.04, .142, z * .087)))
    L.append(tubo([(.34, .15, 0), (.43, .24, 0), (.46, .33, 0)], .03, PINT, n, 8)); L.append(tubo([(.50, .12, 0), (.46, .33, 0), (.375, .98, 0), (.355, 1.13, 0)], .024, PINT, n, 12, recto=False))
    for z in (-.045, .045): L.append(tubo([(.50, .11, z), (.47, .29, z * .8)], .014, MATE, 8, 2)); L.append(tubo([(-.50, .11, z), (-.38, .14, z * 1.2)], .014, MATE, 8, 2))
    L.append(tubo([(.352, 1.13, -.26), (.352, 1.13, .26)], .016, MATE, n, 2))
    for z in (-1, 1): L.append(tubo([(.352, 1.13, z * .17), (.352, 1.13, z * .275)], .022, JUNT, n, 2)); L.append(tubo([(.36, 1.13, z * .15), (.41, 1.12, z * .19), (.40, 1.115, z * .24)], .006, CROM, 6, 8))
    L.append(caja(.05, .028, .09, BRIL, .012, (.36, 1.155, 0))); L.append(torno([(-.03, .022), (.0, .026), (.008, 0)], [BRIL, FARO], 16, 'x').mueve(.40, 1.03, 0))
    L.append(guardabarros(-.50, .11, .128, .9, 2.3, .035, MATE)); L.append(caja(.03, .025, .05, PILO, .008, (-.615, .17, 0))); L.append(guardabarros(.50, .11, .128, .9, 2.0, .032, MATE))
    L.append(tubo([(.37, 1.05, .03), (.42, .8, .035), (.44, .45, .03), (.40, .22, .03)], .005, JUNT, 5, 16))
    return junta(L)
def dosruedas(nom, f, r, wr, wb, llanta, H, silla):
    L = []; W = []
    for det in range(3):
        m = f(det if det < 2 else 2); R = rueda(r, wr, llanta, det, rl=r * (.68 if r > .2 else .55), moto=True) if r > .15 else junta([torno([(-wr / 2, r * .55), (-wr / 2, r * .9), (-wr * .25, r), (wr * .25, r), (wr / 2, r * .9), (wr / 2, r * .55)], GOMA, 24 if det == 0 else 12, 'z', 40), torno([(-wr * .55, 0), (-wr * .55, r * .5), (-wr * .3, r * .58), (wr * .3, r * .58), (wr * .55, r * .5), (wr * .55, 0)], [LLAN, DISC, DISC, DISC, LLAN], 24 if det == 0 else 10, 'z', 40)])
        oc = junta([m, R.copia().mueve(wb, r, 0), R.copia().mueve(-wb, r, 0)])
        q = acaba(m, [.6, .2, .06][det], [.0012, .006, .03][det], simplifica(oc, .4, .003, False), 64, .6); L.append(q); R2 = simplifica(R, [.8, 1, 1][det], .0008, False); R2 = suelda(R2); R2.ao = oclusion(R2, None, 32, .1, None); W.append(R2); print(nom, det, len(m.t), '->', len(q.t), 'rueda', len(R2.t), flush=True)
    return {nom: dict(lod=L, meta=dict(wb=wb, r=r, eje=[0, 0], L=[-wb - r, wb + r], W=.4, H=H, silla=silla)), 'r_' + nom: dict(lod=W, meta={})}
MODELOS = dict(bus=lambda: vehiculo(BUS, 'bus'), tramc=lambda: vehiculo(TRAMC, 'tramc', False), tramm=lambda: vehiculo(TRAMM, 'tramm', False),
    moto=lambda: dosruedas('moto', moto, .31, .13, .71, 'm5', 1.25, [-.22, .86]), vespa=lambda: dosruedas('vespa', scooter, .22, .11, .62, 'm3', 1.3, [-.32, .80]), patin=lambda: dosruedas('patin', patinete, .11, .055, .50, 'aspa', 1.17, [-.05, .18]))
if __name__ == '__main__':
    out = sys.argv[1]
    for n in sys.argv[2:]: M = MODELOS[n](); pickle.dump(M, open(f'{out}/{n}.pkl', 'wb')); print(n, paquete(M, f'{out}/{n}.bin.gz') // 1024, 'KB')
