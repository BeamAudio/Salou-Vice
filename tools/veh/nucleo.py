# Modelado por codigo: mallas densas con normales, cortes exactos por contorno, tubos, tornos, lofts, oclusion y niveles de detalle
import numpy as np, ctypes as C
A = np.asarray; TAU = np.pi * 2
# clases de acabado (las lee el material del juego)
PINT, CRIS, CROM, MATE, FARO, PILO, BRIL, MATR, GOMA, LLAN, TELA, INTE, LENT, DISC, JUNT, PIN2, DECA, MARR, PALA, BLAN = range(1, 21)
def nz(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def pl(P, x): P = A(P, float); return np.interp(x, P[:, 0], P[:, 1])
def curva(P):  # interpolacion monotona suave
    from scipy.interpolate import PchipInterpolator
    P = A(sorted(P), float); f = PchipInterpolator(P[:, 0], P[:, 1]); a, b = P[0, 0], P[-1, 0]; return lambda x: f(np.clip(x, a, b))
class Malla:
    """v posicion, n normal, k clase por triangulo, uv auxiliar (u,v 0..1), a atributos extra por vertice"""
    def __init__(s, v=None, n=None, t=None, k=None, uv=None, a=None):
        s.v = A(v, float).reshape(-1, 3) if v is not None else np.zeros((0, 3)); s.n = A(n, float).reshape(-1, 3) if n is not None else np.zeros((0, 3))
        s.t = A(t, int).reshape(-1, 3) if t is not None else np.zeros((0, 3), int); m = len(s.t); s.k = np.full(m, k, int) if np.isscalar(k) else (A(k, int) if k is not None else np.zeros(m, int))
        s.uv = A(uv, float).reshape(-1, 2) if uv is not None else np.zeros((len(s.v), 2)); s.a = a if a is not None else np.zeros((len(s.v), 0))
    def copia(s): return Malla(s.v.copy(), s.n.copy(), s.t.copy(), s.k.copy(), s.uv.copy(), s.a.copy())
    def une(s, *L):
        L = [s, *L]; o = np.cumsum([0] + [len(m.v) for m in L]); na = min(m.a.shape[1] for m in L)
        return Malla(np.concatenate([m.v for m in L]), np.concatenate([m.n for m in L]), np.concatenate([m.t + o[i] for i, m in enumerate(L)]), np.concatenate([m.k for m in L]), np.concatenate([m.uv for m in L]), np.concatenate([m.a[:, :na] for m in L]))
    def sel(s, f):  # solo los triangulos f
        t = s.t[f]; u, i = np.unique(t, return_inverse=True); return Malla(s.v[u], s.n[u], i.reshape(-1, 3), s.k[f], s.uv[u], s.a[u])
    def mueve(s, x=0, y=0, z=0): s.v = s.v + [x, y, z]; return s
    def gira(s, eje, ang, c=(0, 0, 0)):
        e = nz(A(eje, float)); K = A([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]]); R = np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K
        s.v = (s.v - c) @ R.T + c; s.n = s.n @ R.T; return s
    def escala(s, x=1, y=1, z=1):
        f = A([x, y, z], float); s.v = s.v * f; s.n = nz(s.n / f); 
        if x * y * z < 0: s.t = s.t[:, ::-1]
        return s
    def espejo(s): return s.copia().escala(1, 1, -1)
    def vuelta(s): s.t = s.t[:, ::-1]; s.n = -s.n; return s
    def clase(s, k): s.k[:] = k; return s
def junta(L): L = [m for m in L if m is not None and len(m.t)]; return L[0].une(*L[1:]) if L else Malla()
def normales(P, cu=False, cv=False):
    """normales de una rejilla (nu,nv,3) por diferencias"""
    def d(P, ax, c):
        if c: return np.roll(P, -1, ax) - np.roll(P, 1, ax)
        return np.gradient(P, axis=ax)
    n = np.cross(d(P, 1, cv), d(P, 0, cu)); return nz(n)
def rejilla(P, k, N=None, cu=False, cv=False, a=None, flip=False, uv=None):
    P = A(P, float); nu, nv = P.shape[:2]; N = normales(P, cu, cv) if N is None else A(N, float)
    if flip: N = -N
    I = np.arange(nu * nv).reshape(nu, nv); iu = np.arange(nu if cu else nu - 1); iv = np.arange(nv if cv else nv - 1); U, V = np.meshgrid(iu, iv, indexing='ij'); U1, V1 = (U + 1) % nu, (V + 1) % nv
    q = np.stack([I[U, V], I[U, V1], I[U1, V1], I[U1, V]], -1).reshape(-1, 4); t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    if flip: t = t[:, ::-1]
    m = Malla(P.reshape(-1, 3), N.reshape(-1, 3), t, k, None if uv is None else A(uv).reshape(-1, 2), None if a is None else A(a).reshape(nu * nv, -1)); return limpia(m)
def limpia(m, e=1e-10):
    p = m.v[m.t]; ar = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1); f = ar > e; m.t = m.t[f]; m.k = m.k[f]; return m
# ---------------------------------------------------------------- cortes
def corta(m, f, nivel=0.):
    """parte los triangulos por la curva f=nivel (f por vertice). Devuelve malla y f interpolada"""
    f = A(f, float) - nivel; f = np.where(np.abs(f) < 1e-7, 1e-7, f); s = f[m.t] > 0; c = s.sum(1); mix = (c == 1) | (c == 2)
    if not mix.any(): return m, f + nivel
    T = m.t[mix]; K = m.k[mix]; S = s[mix]; solo = np.where((S.sum(1) == 1)[:, None], S, ~S); i = solo.argmax(1); r = np.arange(len(T)); a, b, d = T[r, i], T[r, (i + 1) % 3], T[r, (i + 2) % 3]
    E = np.concatenate([np.stack([a, b], 1), np.stack([a, d], 1)]); E.sort(1); u, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.reshape(-1); w = (f[u[:, 0]] / (f[u[:, 0]] - f[u[:, 1]]))[:, None]
    L = lambda q: q[u[:, 0]] * (1 - w) + q[u[:, 1]] * w; o = len(m.v); ab, ad = o + inv[:len(T)], o + inv[len(T):]
    t = np.concatenate([m.t[~mix], np.stack([a, ab, ad], 1), np.stack([ab, b, d], 1), np.stack([ab, d, ad], 1)]); k = np.concatenate([m.k[~mix], K, K, K])
    r = Malla(np.concatenate([m.v, L(m.v)]), np.concatenate([m.n, nz(L(m.n))]), t, k, np.concatenate([m.uv, L(m.uv)]), np.concatenate([m.a, L(m.a)])); return r, np.concatenate([f, np.zeros(len(u))]) + nivel
def dentro(m, f): return f[m.t].mean(1) < 0
def pol(P, r=0.):
    """distancia con signo (negativa dentro) a un poligono con esquinas redondeadas de radio r"""
    P = A(P, float)
    def g(x, y):
        q = np.stack([np.ravel(x), np.ravel(y)], 1); d = np.full(len(q), 1e9); ins = np.zeros(len(q), bool); C = P
        if r: # encoge el poligono y luego lo infla
            n = len(P); ar = np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]); C = []
            for i in range(n):
                a, b, c = P[i - 1], P[i], P[(i + 1) % n]; e, g_ = nz(b - a), nz(c - b); na, nb = (A([-e[1], e[0]]), A([-g_[1], g_[0]])) if ar > 0 else (A([e[1], -e[0]]), A([g_[1], -g_[0]])); bi = nz(na + nb); C.append(b + bi * r / max(.35, bi @ na))
            C = A(C)
        for i in range(len(C)):
            a, b = C[i - 1], C[i]; e = b - a; w = q - a; t = np.clip((w @ e) / (e @ e + 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(w - t[:, None] * e, axis=1)); cr = (a[1] > q[:, 1]) != (b[1] > q[:, 1]); xi = (b[0] - a[0]) * (q[:, 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0]; ins ^= cr & (q[:, 0] < xi)
        return (np.where(ins, -d, d) - r).reshape(np.shape(x))
    return g
def region(m, f, k, donde=None):
    """corta por f=0 y pone la clase k dentro"""
    m, f = corta(m, f); d = dentro(m, f)
    if donde is not None: d &= np.isin(m.k, donde)
    m.k[d] = k; return m
def rendija(m, fun, w=.0035, k=JUNT, donde=(PINT,), cond=None):
    """ranura de ancho 2w siguiendo el contorno fun(m)=0"""
    for s in (-w, w): m, _ = corta(m, fun(m), s)
    f = fun(m)[m.t].mean(1); d = (np.abs(f) < w) & np.isin(m.k, donde)
    if cond is not None: d &= cond(m)[m.t].min(1) > 0
    m.k[d] = k; return m
def borde(m, f):
    """aristas de contorno de los triangulos f"""
    t = m.t[f]; e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); k = np.sort(e, 1); _, i, c = np.unique(k, axis=0, return_index=True, return_counts=True); return e[i[c == 1]]
def hunde(m, ks, h, kw, k2=None, ejes=None, simz=True):
    """mete hacia dentro la region de clases ks una profundidad h y levanta la pared kw"""
    d = np.isin(m.k, np.atleast_1d(ks)); 
    if not d.any(): return m
    b = borde(m, d); q = m.sel(d); q.v = q.v - (q.n if ejes is None else A(ejes)) * h
    if k2: q.k[:] = k2
    if simz: b = b[(np.abs(m.v[b[:, 0], 2]) > 1e-6) | (np.abs(m.v[b[:, 1], 2]) > 1e-6)]
    a, c = m.v[b[:, 0]], m.v[b[:, 1]]; na, nc = (m.n[b[:, 0]], m.n[b[:, 1]]) if ejes is None else (A(ejes) + 0 * a, A(ejes) + 0 * c); a1, c1 = a - na * h, c - nc * h; n = nz(np.cross(c - a, a1 - a)); o = len(b); i = np.arange(o)
    w = Malla(np.concatenate([a, c, c1, a1]), np.concatenate([n] * 4), np.concatenate([np.stack([i, i + o, i + 2 * o], 1), np.stack([i, i + 2 * o, i + 3 * o], 1)]), kw)
    # la pared mira hacia dentro del hueco
    if len(w.t):
        c0 = q.v.mean(0) if len(q.v) else 0
    r = m.sel(~d); r.a = r.a[:, :0]; q.a = q.a[:, :0]; w.a = w.a[:, :0]; return junta([r, q, w, w.copia().vuelta()])
# ---------------------------------------------------------------- piezas
def caja(x, y, z, k, r=.01, c=(0, 0, 0), s=3):
    """caja redondeada de medidas totales x,y,z"""
    h = A([x, y, z]) / 2; r = min(r, h.min() * .98); L = []
    for ax in range(3):
        for sg in (-1, 1):
            u, w = (ax + 1) % 3, (ax + 2) % 3
            def ej(H): a = np.linspace(0, 1, s) if r > 0 else A([0.]); a = np.sin(a * np.pi / 4) / np.sin(np.pi / 4) if s > 1 else a; e = np.tan(np.linspace(0, np.pi / 4, s)) * r; p = np.concatenate([-(H - r) - e[::-1], (H - r) + e]); return p
            U, V = np.meshgrid(ej(h[u]), ej(h[w]), indexing='ij'); P = np.zeros(U.shape + (3,)); P[..., u] = U; P[..., w] = V; P[..., ax] = sg * h[ax]; q = np.clip(P, -(h - r), h - r); N = nz(P - q); P = q + N * r; L.append(rejilla(P, k, N, flip=False)); m = L[-1]
            if sg > 0: m.t = m.t[:, ::-1]
            p = m.v[m.t]; g = np.einsum('ij,ij->i', np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), m.n[m.t].mean(1)); m.t[g < 0] = m.t[g < 0][:, ::-1]
    return junta(L).mueve(*c)
def orienta(m):
    p = m.v[m.t]; g = np.einsum('ij,ij->i', np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), m.n[m.t].mean(1)); m.t[g < 0] = m.t[g < 0][:, ::-1]; return m
def torno(P, k, n=24, eje='x', duro=35):
    """superficie de revolucion: P lista de (posicion en el eje, radio); aristas vivas si el angulo pasa de 'duro' grados. k puede ser lista por tramo"""
    P = A(P, float); a = np.linspace(0, TAU, n + 1); L = []; ks = [k] * (len(P) - 1) if np.isscalar(k) else k; d = nz(np.diff(P, axis=0)); N = np.stack([-d[:, 1], d[:, 0]], 1)
    for i in range(len(P) - 1):
        def nn(j, o): 
            if 0 <= o < len(d) and N[i] @ N[o] > np.cos(np.radians(duro)): return nz(N[i] + N[o])
            return N[i]
        n0, n1 = nn(i, i - 1), nn(i + 1, i + 1); pts = [(P[i], n0), (P[i + 1], n1)]
        V = np.stack([np.stack([np.full_like(a, p[0]), p[1] * np.cos(a), p[1] * np.sin(a)], 1) for p, _ in pts]); M = np.stack([np.stack([np.full_like(a, q[0]), q[1] * np.cos(a), q[1] * np.sin(a)], 1) for _, q in pts]); L.append(rejilla(V, ks[i], M))
    m = orienta(junta(L))
    if eje == 'y': m.v = m.v[:, [1, 0, 2]] * [-1, 1, 1]; m.n = m.n[:, [1, 0, 2]] * [-1, 1, 1]
    if eje == 'z': m.v = m.v[:, [2, 1, 0]] * [1, 1, 1]; m.n = m.n[:, [2, 1, 0]]; orienta(m)
    return orienta(m)
def suave(P, n=24):
    """curva Catmull-Rom centripeta por los puntos, n muestras"""
    from scipy.interpolate import CubicSpline
    P = A(P, float); 
    if len(P) == 2: return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n)[:, None]
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, :3], axis=0), axis=1) ** .5)]); return CubicSpline(s, P)(np.linspace(0, s[-1], n))
def tubo(P, r, k, n=10, m=24, tapas=True, ov=1., recto=False):
    """tubo por una curva; r radio o funcion de t; ov aplasta la seccion"""
    C = A(P, float) if recto else suave(P, m); T = nz(np.gradient(C, axis=0)); u = np.zeros_like(T); up = A([0, 1, 0.]) if abs(T[0][1]) < .9 else A([1., 0, 0]); u[0] = nz(np.cross(T[0], up))
    for i in range(1, len(C)): u[i] = nz(u[i - 1] - T[i] * (u[i - 1] @ T[i]))
    w = np.cross(T, u); a = np.linspace(0, TAU, n + 1); R = np.array([r(t) if callable(r) else r for t in np.linspace(0, 1, len(C))]); N = np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * w[:, None] * ov
    V = C[:, None] + N * R[:, None, None]; L = [orienta(rejilla(V, k, nz(np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * w[:, None] / ov)))]
    if tapas:
        for i, s in ((0, -1), (-1, 1)):
            c = np.concatenate([C[i][None], V[i]]); t = np.stack([np.zeros(n, int), np.arange(1, n + 1), np.arange(2, n + 2)], 1); L.append(orienta(Malla(c, np.repeat(T[i][None] * s, len(c), 0), t, k)))
    return junta(L)
def loft(S, k, tapas=(True, True), nu=None, cerrado=True, suaviza=True):
    """superficie por secciones cerradas (ns, np, 3); nu = estaciones tras suavizar"""
    S = A(S, float)
    if nu:
        from scipy.interpolate import PchipInterpolator
        c = S.mean(1); s = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(c, axis=0), axis=1), 1e-4))]); S = PchipInterpolator(s, S, axis=0)(np.linspace(0, s[-1], nu))
    m = rejilla(S, k, cv=cerrado); c = S.mean(1); ctr = np.repeat(c, S.shape[1], 0)
    if np.einsum('ij,ij->i', m.n, m.v - ctr).mean() < 0: m.n = -m.n
    L = [orienta(m)]
    for i, t in ((0, tapas[0]), (-1, tapas[1])):
        if not t: continue
        n = S.shape[1]; d = nz(c[i] - c[1 if i == 0 else -2]); v = np.concatenate([c[i][None], S[i]]); L.append(orienta(Malla(v, np.repeat(d[None], n + 1, 0), np.stack([np.zeros(n, int), np.arange(1, n + 1), np.arange(1, n + 1) % n + 1], 1), k)))
    return junta(L)
def superel(a, b, n=2.5, m=32, na=None): # seccion superelipse (arriba n, abajo na)
    t = np.linspace(0, TAU, m, endpoint=False); c, s = np.cos(t), np.sin(t); e = np.where(s >= 0, n, na or n); return np.sign(c) * np.abs(c) ** (2 / e) * a, np.sign(s) * np.abs(s) ** (2 / e) * b
def esfera(r, k, n=14, c=(0, 0, 0), s=(1, 1, 1), e=1.):
    u = np.linspace(0, np.pi, n); v = np.linspace(0, TAU, 2 * n + 1); U, V = np.meshgrid(u, v, indexing='ij'); f = lambda x: np.sign(x) * np.abs(x) ** e; D = np.stack([f(np.cos(U)), f(np.sin(U)) * f(np.cos(V)), f(np.sin(U)) * f(np.sin(V))], -1); P = D * r * A(s); m = rejilla(P, k, nz(D * np.abs(D) ** (2 / e - 2) / A(s) if e != 1 else D / A(s))); return orienta(m).mueve(*c)
def extruye(P, h, k, r=0., eje='z'):
    """poligono (x,y) extruido h centrado en z, con canto biselado"""
    import shapely.geometry as G; from shapely.ops import triangulate; from shapely import constrained_delaunay_triangles as cdt
    P = A(P, float); g = G.Polygon(P).buffer(0); g = G.polygon.orient(g if g.geom_type == 'Polygon' else max(g.geoms, key=lambda q: q.area)); r = min(r, h / 2); ins = g.buffer(-r) if r else g; ins = ins if ins.geom_type == 'Polygon' and not ins.is_empty else g; L = []
    for sg in (-1, 1):
        for t in cdt(ins).geoms: c = A(t.exterior.coords)[:3]; L.append(orienta(Malla(np.c_[c, np.full(3, sg * h / 2)], np.repeat([[0, 0, sg]], 3, 0), [[0, 1, 2]], k)))
    def pared(c0, z0, c1, z1, nzv):
        a = A(c0.exterior.coords); n = len(a) - 1; e = nz(np.diff(a, axis=0)); nr = np.stack([e[:, 1], -e[:, 0]], 1); o = []
        for i in range(n):
            j = i + 1; na = nr[i] + (nr[i - 1] if nr[i] @ nr[i - 1] > .75 else 0); nb = nr[i] + (nr[j % n] if nr[i] @ nr[j % n] > .75 else 0); o.append((a[i], a[j], nz(na), nz(nb)))
        return o
    W = pared(ins, 0, g, 0, 0); q = r
    for a, b, na, nb in W:
        prof = [(q, -h / 2 + q), (q, h / 2 - q)] if q else [(0, -h / 2), (0, h / 2)]; full = [(0, -h / 2, -1)] + [(d, z, 0) for d, z in prof] + [(0, h / 2, 1)] if q else [(0, -h / 2, 0), (0, h / 2, 0)]
        for (d0, z0, s0), (d1, z1, s1) in zip(full, full[1:]):
            v = [np.r_[a + na * d0, z0], np.r_[b + nb * d0, z0], np.r_[b + nb * d1, z1], np.r_[a + na * d1, z1]]; n = [np.r_[na * (1 - abs(s0) * .5), s0], np.r_[nb * (1 - abs(s0) * .5), s0], np.r_[nb * (1 - abs(s1) * .5), s1], np.r_[na * (1 - abs(s1) * .5), s1]]; L.append(orienta(Malla(v, nz(A(n)), [[0, 1, 2], [0, 2, 3]], k)))
    m = junta(L)
    if eje == 'x': m.v = m.v[:, [2, 1, 0]]; m.n = m.n[:, [2, 1, 0]]; orienta(m)
    if eje == 'y': m.v = m.v[:, [0, 2, 1]]; m.n = m.n[:, [0, 2, 1]]; orienta(m)
    return m
# ---------------------------------------------------------------- acabado: soldar, simplificar y oclusion
def suelda(m, e=1e-4):
    q = np.c_[np.round(m.v / e), np.round(m.n * 40), np.round(m.uv * 255)].astype(np.int64); L = []
    for k in np.unique(m.k):
        s = m.k == k; t = m.t[s]; u, i = np.unique(t, return_inverse=True); _, j, inv = np.unique(q[u], axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); L.append(Malla(m.v[u][j], m.n[u][j], inv[i.reshape(-1)].reshape(-1, 3), k, m.uv[u][j]))
    r = junta(L); f = (r.t[:, 0] != r.t[:, 1]) & (r.t[:, 1] != r.t[:, 2]) & (r.t[:, 0] != r.t[:, 2]); r.t = r.t[f]; r.k = r.k[f]; return r
_fn = None
def simpl_attr(out, ii, vi, at, pesos, tgt, err, opc):
    """meshopt_simplifyWithAttributes con los tipos declarados"""
    global _fn
    if _fn is None:
        from meshoptimizer._loader import lib
        P = C.POINTER; _fn = lib.meshopt_simplifyWithAttributes; _fn.restype = C.c_size_t
        _fn.argtypes = [P(C.c_uint), P(C.c_uint), C.c_size_t, P(C.c_float), C.c_size_t, C.c_size_t, P(C.c_float), C.c_size_t, P(C.c_float), C.c_size_t, P(C.c_ubyte), C.c_size_t, C.c_float, C.c_uint, P(C.c_float)]
    f = lambda a, t: a.ctypes.data_as(C.POINTER(t)); vi = np.ascontiguousarray(vi, np.float32)
    return _fn(f(out, C.c_uint), f(ii, C.c_uint), len(ii), f(vi, C.c_float), len(vi), 12, f(at, C.c_float), 12, f(pesos, C.c_float), 3, None, tgt, err, opc, None)
def simplifica(m, frac, err=.004, fijo=True):
    """reduce cada clase por separado con los bordes fijos; conserva las normales originales"""
    import meshoptimizer as mo; L = []; m = suelda(m)
    for k in np.unique(m.k):
        q = m.sel(m.k == k); idx = q.t.reshape(-1).astype(np.uint32); v = q.v.astype(np.float32)
        # topologia por posicion: se simplifica sobre vertices unicos
        p, j, inv = np.unique(np.round(v / 1e-4).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); vi = v[j]; ii = inv[idx].astype(np.uint32); out = np.zeros_like(ii); tgt = max(3, int(len(ii) * frac) // 3 * 3); sc = float(max(np.ptp(vi, axis=0).max(), 1e-6))
        n = simpl_attr(out, ii, vi, np.ascontiguousarray(q.n[j], np.float32), np.full(3, .25, np.float32), tgt, err / sc, 1 if fijo else 0); t = out[:n].reshape(-1, 3).astype(int)
        if not len(t): continue
        # recupera la normal de la esquina original mas parecida a la de la cara
        o = np.argsort(inv, kind='stable'); st = np.searchsorted(inv[o], np.arange(len(vi) + 1)); fn = nz(np.cross(vi[t[:, 1]] - vi[t[:, 0]], vi[t[:, 2]] - vi[t[:, 0]])); cnt = np.diff(st); mc = cnt.max(); CC = np.full((len(vi), mc), -1)
        for c in range(mc): s = cnt > c; CC[s, c] = o[st[:-1][s] + c]
        cand = CC[t]; dt = np.einsum('ijkl,il->ijk', q.n[np.maximum(cand, 0)], fn); dt[cand < 0] = -9; b = dt.argmax(2); T = np.take_along_axis(cand, b[..., None], 2)[..., 0]; L.append(Malla(q.v, q.n, T, k, q.uv).sel(np.ones(len(T), bool)))
    return junta(L)
def oclusion(m, ocl=None, n=64, dist=1.2, suelo=0., seed=3, despegue=.014):
    """fraccion de cielo visible por vertice (0..1), con suelo reflectante"""
    import trimesh; from trimesh.ray.ray_pyembree import RayMeshIntersector
    o = ocl or m; f = o.k != CRIS; f &= o.k != LENT; R = RayMeshIntersector(trimesh.Trimesh(o.v, o.t[f], process=False)); g = np.random.default_rng(seed); u = (np.arange(n) + .5) / n; ph = np.arange(n) * 2.39996; r = np.sqrt(u); D = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - u)], 1)
    N = m.n; up = np.where(np.abs(N[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); X = nz(np.cross(up, N)); Y = np.cross(N, X); W = D[None, :, 0:1] * X[:, None] + D[None, :, 1:2] * Y[:, None] + D[None, :, 2:3] * N[:, None]; O = np.repeat((m.v + N * despegue)[:, None], n, 1); s = .45
    _, ri, _ = R.intersects_id(O.reshape(-1, 3), W.reshape(-1, 3), multiple_hits=False, return_locations=True) if False else (None, None, None)
    loc, ri, _ = R.intersects_location(O.reshape(-1, 3), W.reshape(-1, 3), multiple_hits=False); d = np.full(len(m.v) * n, 1e9); d[ri] = np.linalg.norm(loc - O.reshape(-1, 3)[ri], axis=1); vis = np.clip(d / dist, 0, 1) ** .7
    if suelo is not None: dy = W[..., 1].reshape(-1); hs = np.where(dy < -1e-3, (O[..., 1].reshape(-1) - suelo) / np.maximum(-dy, 1e-3), 1e9); vis = np.minimum(vis, np.where(hs < 1e8, .35 + .4 * np.clip(hs / 1.2, 0, 1), 1))
    return vis.reshape(-1, n).mean(1)
