# Coches por volumenes: la carroceria es la interseccion suave de perfil, planta y seccion; luego se cortan lunas, faros, rejillas y juntas
from nucleo import *
from skimage.measure import marching_cubes
def smax(a, b, k): h = np.clip(k - np.abs(a - b), 0, None) / k; return np.maximum(a, b) + h * h * k * .25
def smin(a, b, k): return -smax(-a, -b, k)
class Forma:
    def __init__(s, d):
        s.d = d; g = lambda k, z=None: curva(d.get(k, z) or [(-1, 0), (1, 0)]); s.cap = g('cap'); s.tech = g('tech'); s.mor = g('mor'); s.cul = g('cul'); s.pla = g('pla'); s.gw = g('gw'); s.hs = g('hs'); s.yb = g('yb', [(-3, .2), (3, .2)])
        t = np.linspace(-1.6, 1.6, 1601); y = pl(d['sec'], t); w = 7; ker = np.hanning(w); ker /= ker.sum(); s.st, s.sy = t, np.convolve(np.pad(y, w // 2, 'edge'), ker, 'valid')
    def lado(s, x, y):  # semiancho del costado
        d = s.d; w = s.pla(x) - np.interp(y - s.hs(x), s.st, s.sy)
        for xa in (d['wb'], -d['wb']):
            q = np.hypot(x - xa, y - d['r']); w = w + d.get('flare', .018) * np.exp(-((q - d['ra']) / .055) ** 2) * (y > d['r'] - .25)
        return w
    def cuerpo(s, x, y, z, arcos=True):
        d = s.d; W = d['W']; zz = np.clip(z / W, 0, 1.2); e = 1e-2; c = s.cap(x) - d.get('crown', .035) * zz ** 2; sl = np.sqrt(1 + ((s.cap(x + e) - s.cap(x - e)) / 2 / e) ** 2)
        top = (y - c) / sl; side = z - s.lado(x, y); fr = x - (d['xf'] + s.mor(y) - d['bf'] * zz ** d.get('pf', 2.4)); re = (d['xr'] + s.cul(y) + d['br'] * zz ** d.get('pr', 2.8)) - x; bot = s.yb(x) - y
        f = smax(fr, side * .97, d.get('kf', .16)); f = smax(f, smax(re, side * .97, d.get('kr', .13)), .02); f = smax(f, top, d.get('kt', .07)); f = smax(f, bot, .03)
        if 'tech' in d:
            xe = np.where(x > d['xm'], x + d.get('bw', .16) * zz ** 2, x - d.get('bl', .1) * zz ** 2); r = s.tech(xe) - d.get('rc', .045) * (z / d.get('Wr', .6)) ** 2; sr = np.sqrt(1 + ((s.tech(xe + e) - s.tech(xe - e)) / 2 / e) ** 2)
            gs = (z - (s.gw(x) - d['tum'] * (y - d['yh']))) * .95; g = smax((y - r) / sr, gs, d.get('kg', .1)); g = np.maximum(g, d['yh'] - .25 - y); g = smax(g, np.maximum(smax(fr, side * .97, .1), np.maximum(re, x - d['tech'][-1][0])), .02); f = smin(f, g, d.get('ku', .025))
        if arcos:
            for xa in (d['wb'], -d['wb']): f = smax(f, -np.maximum(np.hypot(x - xa, y - d['r']) - d['ra'], W - .36 - z), .008)
        return f
    def malla(s, h=.0125, off=0., arcos=True, xr=None):
        d = s.d; x0, x1 = xr or (d['xr'] - .04, d['xf'] + .04); X = np.arange(x0, x1 + h, h); Y = np.arange(s.yb(0) - .08, d['H'] + .05, h); Z = np.arange(-2 * h, d['W'] + .06, h); G = np.meshgrid(X, Y, Z, indexing='ij'); f = s.cuerpo(G[0], G[1], np.abs(G[2]), arcos) - off
        v, t, _, _ = marching_cubes(f.astype(np.float32), 0.); v = v * h + [X[0], Y[0], Z[0]]; F = lambda p: s.cuerpo(p[:, 0], p[:, 1], np.abs(p[:, 2]), arcos) - off
        def grad(p, e=2e-3): return np.stack([(F(p + np.eye(3)[i] * e) - F(p - np.eye(3)[i] * e)) / 2 / e for i in range(3)], 1)
        for _ in range(3): g = grad(v); v = v - np.clip(F(v), -.01, .01)[:, None] * g / np.maximum((g * g).sum(1, keepdims=True), .2)
        n = nz(grad(v, 3e-3)); m = Malla(v, n, t, PINT); m.a = np.zeros((len(v), 0)); m = orienta(m); m, _ = corta(m, m.v[:, 2]); m = m.sel(m.v[m.t][:, :, 2].mean(1) > 0); m.v[:, 2] = np.maximum(m.v[:, 2], 0); c = m.v[:, 2] < 1e-5; m.n[c, 2] = 0; m.n = nz(m.n); return limpia(m)
# ---------------------------------------------------------------- ruedas (eje z, cara exterior hacia +z, centro en el origen)
def rueda(r, w, llanta='r5', det=0, rl=None, moto=False):
    rl = rl or r * .69; h = w / 2; s = r - rl; L = []
    if det == 2: return junta([torno([(-h, rl * .9), (-h, r * .96), (-h * .7, r), (h * .7, r), (h, r * .96), (h * .96, rl)], GOMA, 14, 'z', 50), torno([(h * .7, 0), (h * .8, rl * .5), (h * .97, rl)], LLAN if llanta != 'chapa' else LLAN, 14, 'z')])
    n = 40 if det == 0 else 20
    P = [(-h * .86, rl), (-h * .97, rl + s * .18), (-h, rl + s * .5), (-h * .93, r - s * .16), (-h * .8, r - .006), (-h * .62, r)]; Q = [(-a, b) for a, b in P[::-1]]
    if det == 0 and not moto:  # surcos de la banda de rodadura
        g = []; 
        for c in (-.36, 0, .36): g += [(h * (c - .05), r), (h * (c - .045), r - .007), (h * (c + .045), r - .007), (h * (c + .05), r)]
        P = P + g + Q
    elif moto: P = [(-h * .55, rl), (-h * .9, rl + s * .35), (-h, r - s * .55), (-h * .86, r - s * .25), (-h * .5, r - s * .06), (0, r)]; P = P + [(-a, b) for a, b in P[::-1]][1:]
    else: P = P + Q
    L.append(torno(P, GOMA, n, 'z', 28)); e = h * (.55 if moto else .86)
    # llanta: labio, garganta y cubo
    L.append(torno([(e, rl), (e + .006, rl - .004), (e + .003, rl - .016), (e - .015, rl - .022), (e - .05, rl - .03), (-e + .04, rl - .035), (-e, rl - .01), (-e, rl)], LLAN, n, 'z', 40))
    if det == 0: L.append(torno([(-e * .3, .04), (-e * .3, rl * .72), (-e * .3 + .012, rl * .72), (-e * .3 + .012, .04)], DISC, 32, 'z')) if not moto else None
    if det == 0 and not moto: a = np.linspace(-.5, .5, 9) + 2.6; q = np.r_[np.c_[np.cos(a), np.sin(a)] * rl * .8, np.c_[np.cos(a[::-1]), np.sin(a[::-1])] * rl * .52]; L.append(extruye(q, .07, MATE, .008).mueve(z=-e * .3 + .006))
    if det == 1 and not moto: L.append(torno([(-e * .3, 0), (-e * .3, rl * .97)], MATE, 16, 'z').une(torno([(-e * .3, rl * .97), (-e * .3, 0)], MATE, 16, 'z')))
    zc = e * .72; R = rl - .012
    def radio(a, w0, w1, r0, r1, z0, z1, gr, k=LLAN):
        u = np.linspace(0, 1, 5 if det == 0 else 2); S = []
        for t in u:
            rr = r0 + (r1 - r0) * t; ww = (w0 + (w1 - w0) * t) / 2; zz = z0 + (z1 - z0) * t ** 1.6; b = .004; S.append([(rr, -ww, zz - gr), (rr, -ww, zz - b), (rr, -ww + b * 1.5, zz), (rr, ww - b * 1.5, zz), (rr, ww, zz - b), (rr, ww, zz - gr)])
        S = A(S); m = loft(S, k, (False, False)); 
        # normales planas por faceta para que brille el canto
        p = m.v[m.t]; fn = nz(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])); m = Malla(p.reshape(-1, 3), np.repeat(fn, 3, 0), np.arange(len(p) * 3).reshape(-1, 3), k); return m.gira((0, 0, 1), a)
    T = {'r5': (5, 1), 'r10': (10, 1), 'd5': (5, 2), 'r7': (7, 1), 'chapa': (0, 0), 'tapa': (9, 1), 'm3': (3, 2), 'm5': (5, 1), 'aspa': (6, 2)}[llanta]
    for i in range(T[0]):
        for j in range(T[1]):
            a = TAU * i / T[0] + (0 if T[1] == 1 else (.16 if j else -.16)); w0, w1 = {'r5': (.062, .05), 'r10': (.026, .022), 'd5': (.024, .02), 'r7': (.042, .034), 'tapa': (.05, .06), 'm3': (.026, .02), 'm5': (.03, .024), 'aspa': (.02, .016)}[llanta]; f = rl / .22; L.append(radio(a, w0 * f, w1 * f, .035 * f, R, zc + .004, e - .012, .03 if not moto else .016))
    if moto:
        for i in range(T[0]):
            for j in range(T[1]): a = TAU * i / T[0] + (0 if T[1] == 1 else (.16 if j else -.16)); q = radio(a, .024, .02, .035, R, zc + .004, e - .012, .016); L.append(q.escala(1, 1, -1))
    if llanta == 'chapa': 
        L.append(torno([(e * .1, rl - .03), (e * .5, rl * .8), (e * .55, rl * .55), (e * .25, rl * .4), (e * .2, .03), (e * .3, 0)], LLAN, n, 'z', 30)); a = np.arange(12) * TAU / 12
        if det == 0:
            for q in a: L.append(torno([(0, .016), (.002, .016), (.002, 0)], BRIL, 8, 'z').mueve(rl * .68 * np.cos(q), rl * .68 * np.sin(q), e * .55))
            for q in np.arange(5) * TAU / 5: L.append(torno([(0, .011), (.016, .01), (.018, 0)], CROM, 6, 'z').mueve(rl * .3 * np.cos(q), rl * .3 * np.sin(q), e * .22))
    else:
        c = .036 * rl / .22; L.append(torno([(zc - .03, c * 1.5), (zc + .002, c * 1.45), (zc + .008, c * 1.2), (zc + .008, c * .8), (zc + .012, c * .74), (zc + .013, 0)], [LLAN, LLAN, LLAN, BRIL, BRIL], 20 if det == 0 else 8, 'z', 30))
        if det == 0 and not moto:
            for q in (np.arange(5) + .5) * TAU / 5: L.append(torno([(0, .009), (.012, .008), (.012, 0)], CROM, 6, 'z').mueve(c * 1.25 * np.cos(q) * 1.02, c * 1.25 * np.sin(q) * 1.02, zc - .004))
    return junta(L)
# ---------------------------------------------------------------- habitaculo
def asiento(alto=.62, an=.25, k=TELA, det=0):
    n = 10 if det else 20; q = lambda a, b, m=n: np.stack(superel(a, b, 3.2, m), 1); L = []
    B = [(-.25, .10, .2, .06), (-.2, .115, .235, .085), (.05, .13, an, .09), (.2, .15, an * .98, .085), (.27, .135, an * .9, .05)]; L.append(loft([np.stack([np.full(n, x), y + q(w, h)[:, 1], q(w, h)[:, 0]], 1) for x, y, w, h in B], k, nu=5 if det else 9))  # banqueta
    R = [(0, .02, an * .92, .075), (.12, -.035, an, .09), (.35, -.10, an * .98, .08), (.52, -.15, an * .86, .07), (.6, -.175, an * .62, .045)]; f = alto / .62; L.append(loft([np.stack([-.22 + x + q(w, h)[:, 1] * .95, np.full(n, .12 + y * f) + q(w, h)[:, 1] * .25, q(w, h)[:, 0]], 1) for y, x, w, h in R], k, nu=6 if det else 10))
    H = [(.63, .09, .035), (.67, .125, .05), (.75, .13, .052), (.8, .1, .035)]; L.append(loft([np.stack([-.415 + q(w, h)[:, 1], np.full(n, .12 + y * f), q(w, h)[:, 0]], 1) for y, w, h in H], k, nu=4 if det else 6))
    for z in () if det else (-.06, .06): L.append(tubo([(-.4, .12 + .55 * f, z), (-.415, .12 + .68 * f, z)], .006, CROM, 6, 2))
    return junta(L)
def volante(R=.185):
    a = np.linspace(0, TAU, 33)[:-1]; L = [tubo(np.r_[np.c_[np.zeros(33), np.cos(np.linspace(0, TAU, 33)) * R, np.sin(np.linspace(0, TAU, 33)) * R]], .015, MATE, 8, tapas=False, recto=True)]
    L.append(esfera(.07, MATE, 8, s=(.45, .8, 1.05), e=.7))
    for z in (-1, 1): L.append(caja(.018, .03, R - .05, MATE, .006, (0, .0, z * (R + .04) / 2)))
    L.append(caja(.018, R - .04, .035, MATE, .006, (0, -(R + .03) / 2, 0))); return junta(L)
def habitaculo(d, F, vent):
    """revestimiento interior con los huecos de las lunas, asientos, salpicadero y volante"""
    I = d['int']; m = F.malla(.03, -.04, False, (I['x0'], I['x1'])); m = m.sel(m.v[m.t][:, :, 1].mean(1) > I['piso'] - .02); m.k[:] = INTE
    for f in vent: m = region(m, f(m), 0)
    m = m.sel(m.k != 0).vuelta(); L = [m]
    y = I['piso']; W = F.gw(I['x1'] - .3) - .06
    L.append(caja(I['x1'] - I['x0'], .02, 2 * W, MATE, .0, ((I['x0'] + I['x1']) / 2, y, 0))); xs, xd = I['x'], I['xd']; hd = I['hd']
    if xd > 8:
        al = I.get('al', .62)
        for z in I.get('zf', (-.37, .37)): L.append(asiento(al).mueve(xs[0], y + I.get('hs', .14), z))
        for x in xs[1:]:
            for z in I.get('zs', (-.42, .42)): L.append(asiento(I.get('alr', al * .95), .215, det=I.get('basto', 0)).mueve(x, y + I.get('hs', .14) + .02, z))
        return junta(L)
    P = [(xd + .42, hd - .02), (xd + .1, hd), (xd - .03, hd - .03), (xd - .055, hd - .09), (xd - .02, hd - .2), (xd + .04, hd - .26), (xd + .12, hd - .42), (xd + .42, hd - .45)]; L.append(extruye(P, 2 * W + .02, MATE, .02))
    L.append(caja(.16, .035, .36, MATE, .012, (xd - .03, hd + .015, -.37))); L.append(caja(.012, .1, .2, BRIL, .004, (xd - .075, hd - .015, -.02)).gira((0, 0, 1), .12, (xd - .07, hd, 0))); L.append(caja(I['x1'] - xs[0] - .25, .16, .2, MATE, .03, ((xd + xs[0]) / 2 - .12, y + .12, 0)))
    zv = I.get('zv', -.37); L.append(volante().gira((0, 0, 1), -.42).mueve(xd - .2, hd - .02, zv)); L.append(tubo([(xd + .02, hd - .1, zv), (xd - .19, hd - .025, zv)], .03, MATE, 8, 2))
    al = I.get('al', .62)
    for z in I.get('zf', (-.37, .37)): L.append(asiento(al).mueve(xs[0], y + I.get('hs', .14), z))
    for x in xs[1:]:
        for z in I.get('zs', (-.42, 0, .42) if d['W'] > .86 else (-.33, .33)): L.append(asiento(I.get('alr', al * .95), .215, det=I.get('basto', 0)).mueve(x, y + I.get('hs', .14) + .02, z))
    L.append(caja(.02, .055, .2, BRIL, .012, (I['ret'][0], I['ret'][1], 0))); return junta(L)
# ---------------------------------------------------------------- montaje
def coche(d, det=0):
    F = Forma(d); W = d['W']; m = F.malla(.0125 if det == 0 else .02); q_f = lambda m: m.v[:, 2] + (d['xf'] - m.v[:, 0]); q_r = lambda m: m.v[:, 2] + (m.v[:, 0] - d['xr']); L = []; ventanas = []
    X, Y, Z = lambda m: m.v[:, 0], lambda m: m.v[:, 1], lambda m: m.v[:, 2]; far = 9.
    def lat(P, r=0., nmin=.35): g = pol(P, r); return lambda m: np.where(m.n[:, 2] > nmin, g(X(m), Y(m)), np.where(m.v[:, 2] > d['W'] * .5, g(X(m), Y(m)), far))
    def fre(P, r=0.): g = pol(P, r); return lambda m: np.where(X(m) > d['xf'] - .75, g(q_f(m), Y(m)), far)
    def tra(P, r=0.): g = pol(P, r); return lambda m: np.where(X(m) < d['xr'] + .75, g(q_r(m), Y(m)), far)
    def luna(P, r, s): g = pol(P, r); return lambda m: np.where((X(m) - d['xm']) * s > 0, np.maximum(g(Z(m), Y(m)), (.12 - m.n[:, 0] * s) * .5), far)
    ch = d.get('marco', .022)
    # lunas: banda negra serigrafiada y cristal
    LU = []
    for P in d['vent']: LU.append((lat(P, d.get('rv', .03)), lat(P, d.get('rv', .03))))
    if d.get('par'): LU.append((luna(d['par'], .05, 1),) * 2)
    if d.get('lun'): LU.append((luna(d['lun'], .05, -1),) * 2)
    for i, (f, g) in enumerate(LU):
        lateral = i < len(d['vent']); m = region(m, f(m), BRIL, (PINT, CRIS)); m, h = corta(m, g(m) + (ch if not lateral else .012)); h2 = h[m.t].mean(1) < 0; m.k[h2 & (m.k == BRIL)] = CRIS; ventanas.append((lambda g, e: lambda q: g(q) - e)(g, .012))
    if d.get('pilar'):  # montantes negros entre ventanillas
        for P in d['pilar']: m = region(m, lat(P)(m), BRIL, (CRIS,))
    if d.get('cow'): m = region(m, np.where(X(m) > d['xm'], np.maximum(np.abs(Y(m) - (F.cap(X(m)) - .0)) - .03, X(m) - d['cow']), far), MATE, (PINT,)) if False else m
    # molduras de plastico (bajos, arcos)
    if d.get('bajo'): m = region(m, np.maximum(Y(m) - d['bajo'], -.0), MATE, (PINT,)) if False else region(m, Y(m) - d['bajo'], MATE, (PINT,))
    if d.get('aleta'):
        for xa in (d['wb'], -d['wb']): m = region(m, np.where(Z(m) > W * .6, np.hypot(X(m) - xa, Y(m) - d['r']) - d['ra'] - d['aleta'], far), MATE, (PINT,))
    for xa in (d['wb'], -d['wb']): m = region(m, np.where(m.v[:, 2] < W + .1, np.maximum(np.hypot(X(m) - xa, Y(m) - d['r']) - d['ra'] + .006, W - .5 - Z(m)), far), MATE)
    # frontal
    for it in d['fre']:
        P, k = it[0], it[1]; o = it[2] if len(it) > 2 else {}; f = (fre if o.get('l', 'f') == 'f' else tra)(P, o.get('r', .015)); ks = (PINT, MATE, BRIL) + ((PILO,) if o.get('sobre') else ()); m = region(m, f(m), k, ks)
        if o.get('lam') and det < 2:  # lamas: franjas a ras y fondo hundido
            p, a = o['lam']; y0 = min(q[1] for q in P); g = np.abs((Y(m) - y0) % p - p / 2) - a; m, g = corta(m, np.where(f(m) < .02, g, far)); s = (g[m.t].mean(1) < 0) & (m.k == k); m.k[s] = 99; m = hunde(m, 99, o.get('h', .03), BRIL, BRIL)
        elif o.get('h') and det == 0: m.k[m.k == k] = np.where(f(m)[m.t].mean(1)[m.k == k] < 0, 98, k); m = hunde(m, 98, o['h'], o.get('kw', MATE), k)
        if o.get('optica'):
            if det == 0:
                s = (m.k == k) & (f(m)[m.t].mean(1) < 0); fondo = m.sel(s); fondo.v = fondo.v - fondo.n * .012 - A([.035 if o.get('l', 'f') == 'f' else -.02, 0, .012]); fondo.k[:] = o.get('fondo', BRIL); L.append(fondo); m.k[s] = LENT; bo = borde(m, s); a, c = m.v[bo[:, 0]], m.v[bo[:, 1]]; na, nc = m.n[bo[:, 0]], m.n[bo[:, 1]]; dd = A([.035 if o.get('l', 'f') == 'f' else -.02, 0, .012]); a1, c1 = a - na * .012 - dd, c - nc * .012 - dd; nn = nz(np.cross(c - a, a1 - a)); N = len(bo); i = np.arange(N); w = Malla(np.concatenate([a, c, c1, a1]), np.concatenate([nn] * 4), np.concatenate([np.stack([i, i + N, i + 2 * N], 1), np.stack([i, i + 2 * N, i + 3 * N], 1)]), BRIL); L += [w, w.copia().vuelta()]
    m.k[m.k == 99] = MATE
    # juntas de puertas, capo, porton y paragolpes
    if det < 2:
        gw = .0032 if det == 0 else .005
        for P in d['junt']:
            P = A(P, float); C = suave(P, 40) if len(P) > 2 else P
            def fun(q, C=C):
                p = np.stack([X(q), Y(q)], 1); dm = np.full(len(p), 9.); sg = np.ones(len(p))
                for a, b in zip(C[:-1], C[1:]):
                    e = b - a; t = np.clip(((p - a) @ e) / (e @ e), 0, 1); v = p - a - t[:, None] * e; r = np.linalg.norm(v, axis=1); c = r < dm; dm = np.where(c, r, dm); sg = np.where(c, np.sign(e[0] * v[:, 1] - e[1] * v[:, 0]), sg)
                return dm * np.where(sg == 0, 1, sg)
            ext = lambda q, C=C: np.where((q.v[:, 2] > W * .5) & (q.n[:, 2] > .3), np.minimum(np.minimum(X(q) - C[:, 0].min() + .008, C[:, 0].max() + .008 - X(q)), np.minimum(Y(q) - C[:, 1].min() + .008, C[:, 1].max() + .008 - Y(q))), -1); m = rendija(m, fun, gw, cond=ext)
        for tipo, P in d.get('junt2', []):
            P = A(P, float); fx = {'f': (lambda q, P=P: Y(q) - pl(P, q_f(q)), lambda q, P=P: np.where(X(q) > d['xf'] - .9, np.minimum(q_f(q) - P[0, 0] + .001, P[-1, 0] - q_f(q)), -1)), 'r': (lambda q, P=P: Y(q) - pl(P, q_r(q)), lambda q, P=P: np.where(X(q) < d['xr'] + .9, np.minimum(q_r(q) - P[0, 0] + .001, P[-1, 0] - q_r(q)), -1)), 'c': (lambda q, P=P: Z(q) - pl(P, X(q)), lambda q, P=P: np.where(q.n[:, 1] > .25, np.minimum(X(q) - P[0, 0], P[-1, 0] - X(q)), -1)), 'v': (lambda q, P=P: Z(q) - pl(P, Y(q)), lambda q, P=P: np.where((X(q) < d['xr'] + .5) & (q.n[:, 0] < -.2), np.minimum(Y(q) - P[0, 0], P[-1, 0] - Y(q)), -1)), 't': (lambda q, P=P: X(q) - pl(P, Z(q)), lambda q, P=P: np.where(q.n[:, 1] > .5, np.minimum(Z(q) - P[0, 0] + .001, P[-1, 0] - Z(q)), -1))}[tipo]; m = rendija(m, fx[0], gw, cond=fx[1])
        if det == 0: m = hunde(m, JUNT, .008, JUNT, JUNT)
    # accesorios exteriores (lado +z, luego espejo)
    for it in d['ext']: L.append(it(d, F, det))
    M = junta([m] + [q for q in L if q is not None]); M = junta([M, M.espejo()])
    if d.get('post'): M = d['post'](M, d, det)
    un = [it(d, F, det) for it in d.get('uno', [])]
    if det == 0 and d.get('int'): un.append(habitaculo(d, F, ventanas))
    if det == 1 and d.get('int'): pass
    # bajos: suelo plano oscuro que cierra por debajo
    y = F.yb(0) + .035; un.append(caja(d['xf'] - d['xr'] - d.get('fondo_m', .5), .03, 2 * W - .34, MATE, 0, ((d['xf'] + d['xr']) / 2 + d.get('fondo_x', 0), y, 0), 1)); return junta([M] + [u for u in un if u is not None])
# piezas sueltas
def retro(x, y, z, k=PINT, s=1.):
    def f(d, F, det):
        L = [esfera(.1, k, 12 if det == 0 else 6, s=(.62 * s, .72 * s, 1.12 * s), e=.72).mueve(x, y, z + .1 * s)]; g = L[0]; b = g.v[:, 0] < x - .035 * s; g.v[b, 0] = x - .035 * s; g.n[b] = [-1, 0, 0]; g.k[b[g.t].all(1)] = MATE
        if det < 2: L.append(caja(.004, .105 * s, .165 * s, CROM, .0015, (x - .0375 * s, y, z + .1 * s))); L.append(loft([np.stack([x + c + superel(.05, .018, 2.5, 12)[0], y - dy + superel(.05, .018, 2.5, 12)[1], np.full(12, zz)], 1) for c, dy, zz in ((.05, .075, z - .05), (.03, .06, z), (0, .04, z + .06))], MATE)); L.append(caja(.02, .012, .07, PILO + 0, .004, (x + .058 * s, y - .01, z + .13 * s)).clase(DECA))
        return junta(L)
    return f
def tirador(x, y, dz=.0, k=PINT):
    def f(d, F, det):
        if det == 2: return None
        z = float(F.lado(A([x]), A([y]))[0]); a = tubo([(x - .1, y, z - .012), (x - .085, y + .001, z + .022), (x, y + .003, z + .03), (x + .085, y + .001, z + .022), (x + .1, y, z - .012)], .0115, k, 8 if det == 0 else 5, 11, ov=1.35); 
        if det: return a
        b = esfera(.05, JUNT, 8, s=(1.25, .55, .1)).mueve(x, y, z - .001); return junta([a, b])
    return f
def proyector(P, r=.045, k=FARO, aro=CROM):
    """optica: lente de proyector con aro; P lista de (q_frontal, y, radio)"""
    def f(d, F, det):
        if det: return None
        L = []
        for (x, y, z, rr) in P: L.append(torno([(-.05, rr * 1.18), (0, rr * 1.18), (.004, rr * 1.08), (-.008, rr), (.004, rr * .8), (.012, rr * .4), (.014, 0)], [aro, aro, aro, k, k, k], 20, 'x', 30).mueve(x, y, z))
        return junta(L)
    return f
def tiraled(P, r=.007, k=FARO):
    return lambda d, F, det: tubo(P, r, k, 6 if det == 0 else 4, 16 if det == 0 else 6) if det < 2 else None
def matricula(x, y, s, tilt=0):
    def f(d, F, det):
        w, h = .52, .11; m = caja(.012, h, w, MATR, .003 if det == 0 else 0, (0, 0, 0), 2 if det == 0 else 1); m.uv = np.stack([.5 - m.v[:, 2] * s / w, .5 + m.v[:, 1] / h], 1); m.k[:] = MATR; q = caja(.012, h + .02, w + .02, MATE, 0, (-s * .004, 0, 0), 1); return junta([m, q]).gira((0, 0, 1), tilt).mueve(x, y, 0)
    return f
def limpia_(x0, y0, z0, x1, y1, z1, F_=None):
    def f(d, F, det):
        if det: return None
        return junta([tubo([(x0, y0, z0), ((x0 + x1) / 2, (y0 + y1) / 2 + .012, (z0 + z1) / 2), (x1, y1, z1)], .007, MATE, 6, 8), torno([(0, .018), (.03, .016), (.034, 0)], MATE, 10, 'y').mueve(x0, y0 - .01, z0)])
    return f
def aleta_(x, y):
    def f(d, F, det):
        if det == 2: return None
        P = [(-.1, 0), (-.075, .03), (-.05, .055), (-.035, .058), (.0, .035), (.05, .01), (.09, 0)]; S = []
        for t in np.linspace(0, 1, 5): S.append([(x + a * (1 - .0 * t), y + b * (1 if t < 1 else 1), 0) for a, b in P])
        m = extruye(P, .028, PINT, .012); m.v[:, 2] *= np.clip(1.25 - m.v[:, 1] / .058, .3, 1.2); return m.mueve(x, y, 0)
    return f
def escape(x, y, z, r=.03):
    return lambda d, F, det: torno([(.1, r), (0, r), (0, r * .85), (.1, r * .8)], [CROM, CROM, BRIL], 16 if det == 0 else 8, 'x').mueve(x, y, z) if det < 2 else None
