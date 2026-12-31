"""Correlador foto <-> LiDAR: ajusta la posicion de cada foto de calle a los edificios medidos y proyecta sus pixeles sobre los muros.
Uso: python3 correlar.py <dir_trabajo> <lon> <lat> <radio_m>   (token de Mapillary en ~/.mly/token)
Entradas en <dir_trabajo>: walls_all.json (edificios del juego), cov.json (cobertura). Salida: celdas/*.pkl (reanudable),
muros/*.jpg y resumen.json. Con radio 0 procesa toda la cobertura."""
import sys, os, io, json, math, time, base64, pickle, urllib.request, urllib.parse
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
import mapbox_vector_tile
import cv2
cv2.setNumThreads(1)

D = sys.argv[1]; KX, KY = 83916.68, 111132
TOK = open(os.path.expanduser('~/.mly/token')).read().strip()
XZ = lambda lon, lat: ((lon-1.14)*KX, -(lat-41.0765)*KY)
NW, NH = 320, 240
RES = int(os.environ.get('RES', 8))   # pixeles por metro de muro
SOLO = os.environ.get('SOLO')         # json [[edificio, arista], ...]: procesar solo esos muros

def pide(url, auth=True):
    h = {'User-Agent': 'salou-vice-build/1.0'}
    if auth: h['Authorization'] = 'OAuth ' + TOK
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=60).read()
        except Exception as e:
            if getattr(e, 'code', 0) in (401, 403, 429) or k == 2: raise
            time.sleep(3)

W = json.load(open(D+'/walls_all.json'))['L']
MUROS = []   # (id, ax, az, bx, bz, y0, y1, nx, nz)
for b in W:
    P = b['P']; area = sum(a[0]*e[1]-e[0]*a[1] for a, e in zip(P, P[1:]+P[:1])); s = 1 if area > 0 else -1
    for k, (a, e) in enumerate(zip(P, P[1:]+P[:1])):
        L = math.dist(a, e)
        if L < .5: continue
        MUROS.append((f"{b['i']}_{k}", a[0], a[1], e[0], e[1], b['y'], b['y']+b['h'], s*(e[1]-a[1])/L, -s*(e[0]-a[0])/L))
M = np.array([m[1:] for m in MUROS]); MID = (M[:, :2]+M[:, 2:4])/2

def rodr(v):
    v = np.array(v, float); t = np.linalg.norm(v); k = v/t; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(t)*K + (1-math.cos(t))*K@K
def suelo(x, z):
    i = np.argmin((MID[:, 0]-x)**2 + (MID[:, 1]-z)**2); return M[i, 4]
def clases(det):
    im = Image.new('L', (NW*4, NH*4), 0); d = ImageDraw.Draw(im)
    formas = []
    for it in det:
        T = mapbox_vector_tile.decode(base64.b64decode(it['geometry']), default_options={'y_coord_down': True})
        for L in T.values():
            for ft in L['features']:
                g = ft['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
                for poly in polys: formas.append((it['value'], [(x/L['extent']*NW*4, y/L['extent']*NH*4) for x, y in poly[0]]))
    for orden, val in (('nature--sky', 2), ('construction--structure--building', 1), ('nature--vegetation', 0), ('object--', 0), ('construction--barrier', 0), ('human--', 0)):
        for v, p in formas:
            if v.startswith(orden) and len(p) > 2: d.polygon(p, fill=val)
    return im

def camara(rel, f):  # rel en coordenadas de camara (n x 3) -> pixeles de la foto original
    fo, k1, k2 = f['camera_parameters']; z = np.where(rel[..., 2] > .1, rel[..., 2], .1)
    xn, yn = rel[..., 0]/z, rel[..., 1]/z; r2 = np.minimum(xn*xn+yn*yn, 1.5); d = 1+k1*r2+k2*r2*r2; s = max(f['width'], f['height'])
    return fo*d*xn*s + f['width']/2, fo*d*yn*s + f['height']/2
def pose(C, p):
    x, z, y, R = C; dx, dz, ya, pi, dy = p
    cy, sy, cp, sp = math.cos(math.radians(ya)), math.sin(math.radians(ya)), math.cos(math.radians(pi)), math.sin(math.radians(pi))
    R2 = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ R
    return np.array([x+dx, z+dz, y+dy]), R2
def a_cam(P3, o, R): # P3 (...,3) = x, z, altura
    rel = np.stack([P3[..., 0]-o[0], -(P3[..., 1]-o[1]), P3[..., 2]-o[2]], -1); return rel @ R.T
def quads(idx):
    m = M[idx]
    return np.stack([np.stack([m[:, 0], m[:, 1], m[:, 4]-1], 1), np.stack([m[:, 2], m[:, 3], m[:, 4]-1], 1), np.stack([m[:, 2], m[:, 3], m[:, 5]], 1), np.stack([m[:, 0], m[:, 1], m[:, 5]], 1)], 1)
def dibuja(f, o, R, idx, Q, size, valores):
    C = a_cam(Q, o, R); dist = C[..., 2].mean(1); im = Image.new('I', size, 0); d = ImageDraw.Draw(im); ex, ey = size[0]/f['width'], size[1]/f['height']
    vis = np.nonzero((C[..., 2] > 1).any(1))[0]
    for j in vis[np.argsort(-dist[vis])]:
        q = C[j]; out = []
        for i in range(4):
            a, b = q[i], q[(i+1) % 4]
            if a[2] > 1: out.append(a)
            if (a[2] > 1) != (b[2] > 1): out.append(a + (b-a)*(1-a[2])/(b[2]-a[2]))
        if len(out) < 3: continue
        u, v = camara(np.array(out), f); u, v = u*ex, v*ey
        if u.max() < 0 or u.min() > size[0] or v.max() < 0 or v.min() > size[1]: continue
        d.polygon(list(zip(np.clip(u, -3000, 3000), np.clip(v, -3000, 3000))), fill=int(valores[j]))
    return np.array(im)

def ajusta(f, C, cl):
    near = np.nonzero((MID[:, 0]-C[0])**2 + (MID[:, 1]-C[1])**2 < 130**2)[0]; Q = quads(near); uno = np.ones(len(near), int)
    cls = np.array(cl.resize((NW//2, NH//2), Image.NEAREST)); B, Sk = cls == 1, cls == 2; nb, ns = max(1, B.sum()), max(1, Sk.sum())
    def ev(p):
        o, R = pose(C, p); m = dibuja(f, o, R, near, Q, (NW//2, NH//2), uno) > 0
        return (B & m).sum()/nb*.5 + (Sk & ~m).sum()/ns*.5 - .0004*(p[0]**2+p[1]**2) - .0003*p[2]**2 - .001*p[3]**2 - .003*p[4]**2
    p = [0.]*5; best = ev(p); rng = np.random.default_rng(1)
    for _ in range(160):
        q = [rng.uniform(-9, 9), rng.uniform(-9, 9), rng.uniform(-9, 9), rng.uniform(-2.5, 2.5), rng.uniform(-.8, 1.2)]; v = ev(q)
        if v > best: best, p = v, q
    paso = [2.4, 2.4, 2.4, 1, .4]
    while paso[0] > .25:
        mejora = False
        for i in range(5):
            for s in (-1, 1):
                q = list(p); q[i] += s*paso[i]; v = ev(q)
                if v > best: best, p, mejora = v, q, True
        if not mejora: paso = [a*.5 for a in paso]
    return p, best, float(B.mean())

QUIERO = set()
if SOLO:
    _k = {f'{i}_{k}' for i, k in json.load(open(SOLO))}; QUIERO = {j for j, m in enumerate(MUROS) if m[0] in _k}
BORDES = os.environ.get('BORDES', '0') == '1'   # en la prueba piloto no mejoro la coherencia (2,30 m frente a 2,02 m): desactivada
def ajusta_bordes(f, C, p, cl, fi):
    """segunda etapa: puntos 3D de cornisas y esquinas visibles contra los bordes de la foto (chamfer truncado)"""
    Wd, H = 1024, int(1024*f['height']/f['width'])
    g = cv2.GaussianBlur(cv2.resize(cv2.imread(fi, 0), (Wd, H)), (3, 3), 1)
    dist = cv2.distanceTransform(255-cv2.Canny(g, 40, 110), cv2.DIST_L2, 3)
    cls = np.array(cl.resize((Wd, H), Image.NEAREST))
    o, R = pose(C, p); near = np.nonzero((MID[:, 0]-o[0])**2 + (MID[:, 1]-o[1])**2 < 110**2)[0]
    ids = dibuja(f, o, R, near, quads(near), (Wd, H), near+1)
    pts = []
    for j in near:
        ax, az, bx, bz, y0, y1 = M[j, :6]; t = np.linspace(0, 1, 40)
        for seg in (np.stack([ax+(bx-ax)*t, az+(bz-az)*t, np.full(40, y1)], 1), np.stack([np.full(40, ax), np.full(40, az), y0+(y1-y0)*t], 1), np.stack([np.full(40, bx), np.full(40, bz), y0+(y1-y0)*t], 1)):
            Cm = a_cam(seg, o, R); u, v = camara(Cm, f); u = (u*Wd/f['width']).astype(int); v = (v*H/f['height']).astype(int)
            ok = (Cm[:, 2] > 2) & (u >= 3) & (u < Wd-3) & (v >= 3) & (v < H-3)
            for k in np.nonzero(ok)[0]:
                if (ids[v[k]-3:v[k]+4, u[k]-3:u[k]+4] == j+1).any() and (cls[v[k]-3:v[k]+4, u[k]-3:u[k]+4] == 1).any(): pts.append(seg[k])
    if len(pts) < 60: return p
    P3 = np.array(pts)
    def ev(q):
        o, R = pose(C, q); Cm = a_cam(P3, o, R); u, v = camara(Cm, f); u = np.clip((u*Wd/f['width']).astype(int), 0, Wd-1); v = np.clip((v*H/f['height']).astype(int), 0, H-1)
        d = np.where(Cm[:, 2] > 1, np.minimum(dist[v, u], 12), 12); d0 = np.array(q)-np.array(p)
        return -d.mean() - .12*(d0[0]**2+d0[1]**2) - .1*d0[2]**2 - .3*d0[3]**2 - .6*d0[4]**2
    q = list(p); best = ev(q); paso = [1.2, 1.2, 1.2, .6, .3]
    while paso[0] > .04:
        mejora = False
        for i in range(5):
            for sg in (-1, 1):
                r = list(q); r[i] += sg*paso[i]; v = ev(r)
                if v > best: best, q, mejora = v, r, True
        if not mejora: paso = [a*.5 for a in paso]
    return q

def una(f):
    """devuelve lista de (muro, puntuacion HxW float16, color HxWx3 uint8)"""
    try:
        i = f['id']; fi, fd = f'{D}/img/{i}.jpg', f'{D}/det/{i}.json'
        if not os.path.exists(fd): open(fd, 'wb').write(pide(f'https://graph.mapillary.com/{i}/detections?fields=value,geometry&limit=2000'))
        cl = clases(json.load(open(fd))['data'])
        if (np.array(cl) == 1).mean() < .05: return []
        if not os.path.exists(fi): open(fi, 'wb').write(pide(f['thumb_2048_url'], False))
        x, z = XZ(*f['computed_geometry']['coordinates']); C = (x, z, suelo(x, z)+1.6, rodr(f['computed_rotation']))
        p, nota, _ = ajusta(f, C, cl)
        if nota < .83: return []
        if BORDES: p = ajusta_bordes(f, C, p, cl, fi)
        o, R = pose(C, p); im = np.array(Image.open(fi).convert('RGB')); H, Wd = im.shape[:2]
        near = np.nonzero((MID[:, 0]-o[0])**2 + (MID[:, 1]-o[1])**2 < 150**2)[0]
        ids = dibuja(f, o, R, near, quads(near), (Wd//2, H//2), near+1)
        mask = np.array(cl.resize((Wd, H), Image.NEAREST)) == 1
        out = []
        for j in near:
            ax, az, bx, bz, y0, y1, nx, nz = M[j]; L = math.hypot(bx-ax, bz-az); mx, mz = (ax+bx)/2, (az+bz)/2
            v = (o[0]-mx, o[1]-mz); dist = math.hypot(*v)
            if L < 3 or y1-y0 < 3 or dist > 55 or (QUIERO and j not in QUIERO): continue
            cos = (v[0]*nx+v[1]*nz)/(dist+1e-6)
            if cos < .45: continue
            tw, th = min(48*RES, max(8, int(L*RES))), min(32*RES, max(8, int((y1-y0)*RES)))
            u_ = (np.arange(tw)+.5)/tw; v_ = (np.arange(th)+.5)/th
            P3 = np.zeros((th, tw, 3)); P3[..., 0] = ax+(bx-ax)*u_[None, :]; P3[..., 1] = az+(bz-az)*u_[None, :]; P3[..., 2] = y1+(y0-y1)*v_[:, None]
            Cm = a_cam(P3, o, R); px, py = camara(Cm, f); px = (px*Wd/f['width']).astype(int); py = (py*H/f['height']).astype(int)
            ok = (Cm[..., 2] > 1) & (px >= 0) & (px < Wd) & (py >= 0) & (py < H)
            if ok.mean() < .08: continue
            qx, qy = np.clip(px, 0, Wd-1), np.clip(py, 0, H-1)
            ok &= mask[qy, qx] & (ids[np.clip(qy//2, 0, ids.shape[0]-1), np.clip(qx//2, 0, ids.shape[1]-1)] == j+1)
            if ok.mean() < .06: continue
            col = np.where(ok[..., None], im[qy, qx], 0).astype(np.uint8)
            out.append((int(j), float(ok.mean()*cos*cos*nota*nota/(1+dist/40)), np.packbits(ok), ok.shape, col, f.get('creator', {}).get('username', '?')))
        return out
    except Exception as e:
        print('foto', f.get('id'), type(e).__name__, str(e)[:120], flush=True); return []

def elige(lon, lat, radio):
    cov = json.load(open(D+'/cov.json')); cx, cz = XZ(lon, lat); celdas = {}
    for lo, la, rumbo, t, pano, i in cov:
        x, z = XZ(lo, la)
        if (radio and math.hypot(x-cx, z-cz) > radio) or not t or pano: continue
        k = (round(x/9), round(z/9), int((rumbo or 0)//60))
        if k not in celdas or t > celdas[k][0]: celdas[k] = (t, str(i), (int(x//350), int(z//350)))
    g = {}
    q = MID[sorted(QUIERO)] if QUIERO else None
    pos = {str(c[5]): XZ(c[0], c[1]) for c in cov}
    for _, i, c in celdas.values():
        if q is None or ((q[:, 0]-pos[i][0])**2 + (q[:, 1]-pos[i][1])**2).min() < 75**2: g.setdefault(c, []).append(i)
    return g

def guarda(mejor, j, cand):
    l = mejor.setdefault(j, []); l.append(cand); l.sort(key=lambda c: -c[0]); del l[4:]

def rellena(col, ok):
    """huecos: se copian de la misma fila a un numero entero de vanos (periodo por autocorrelacion); el resto, de la fila"""
    th, tw = ok.shape; g = col.astype(float).mean(2); g = np.where(ok, g-(g*ok).sum()/max(1, ok.sum()), 0)
    best, per = .25, 0
    for d in range(int(2.4*RES), min(int(9*RES), tw//2)):
        m = ok[:, d:] & ok[:, :-d]
        if m.sum() < 200: continue
        a, b = g[:, d:][m], g[:, :-d][m]; c = (a*b).sum()/math.sqrt((a*a).sum()*(b*b).sum()+1e-9)
        if c > best: best, per = c, d
    col, ok = col.copy(), ok.copy()
    if per:
        for m in range(1, tw//per+1):
            for d in (m*per, -m*per):
                src = np.roll(ok, d, 1); sc = np.roll(col, d, 1)
                if d > 0: src[:, :d] = False
                else: src[:, d:] = False
                n = src & ~ok; col[n] = sc[n]; ok |= n
    for y in range(th):
        k = np.nonzero(ok[y])[0]
        if len(k) == 0 or len(k) == tw: continue
        x = np.arange(tw); near = k[np.abs(x[:, None]-k[None, :]).argmin(1)]; ref = np.clip(2*near-x, 0, tw-1)
        ref = np.where(ok[y, ref], ref, near); col[y, ~ok[y]] = col[y, ref[~ok[y]]]; ok[y] = True
    vacias = np.nonzero(~ok.any(1))[0]; llenas = np.nonzero(ok.any(1))[0]
    for y in vacias: col[y] = col[llenas[np.abs(llenas-y).argmin()]]
    return col, per

def registra(base, okb, col, ok):
    """homografia de la foto extra sobre la principal (SIFT + RANSAC en el plano del muro); None si no coinciden"""
    sift = cv2.SIFT_create(contrastThreshold=.02)
    ka, da = sift.detectAndCompute(cv2.cvtColor(col, cv2.COLOR_RGB2GRAY), ok.astype(np.uint8)*255)
    kb, db = sift.detectAndCompute(cv2.cvtColor(base, cv2.COLOR_RGB2GRAY), okb.astype(np.uint8)*255)
    if da is None or db is None or len(ka) < 12 or len(kb) < 12: return None
    m = [a for a, b in (x for x in cv2.BFMatcher().knnMatch(da, db, 2) if len(x) == 2) if a.distance < .8*b.distance]
    m = [x for x in m if math.dist(ka[x.queryIdx].pt, kb[x.trainIdx].pt) < 4*RES]   # el ajuste nunca falla mas de unos metros
    if len(m) < 10: return None
    src = np.float32([ka[x.queryIdx].pt for x in m]); dst = np.float32([kb[x.trainIdx].pt for x in m])
    H, buenos = cv2.findHomography(src, dst, cv2.RANSAC, 2.5)
    if H is None or buenos.sum() < 10: return None
    res = np.linalg.norm(cv2.perspectiveTransform(src[None], H)[0]-dst, axis=1)[buenos.ravel() > 0]
    if abs(H[0, 0]-1) > .25 or abs(H[1, 1]-1) > .25 or abs(H[0, 1]) > .2 or abs(H[1, 0]) > .2: return None
    return H, float(np.sqrt((res**2).mean())/RES)

def desfase(base, okb, col, ok):
    """metros que hay que mover una foto para que case con otra del mismo muro (correlacion de gradientes, +-3 m)"""
    def gr(c, m):
        g = cv2.cvtColor(c, cv2.COLOR_RGB2GRAY).astype(np.float32)
        e = np.abs(cv2.Sobel(g, cv2.CV_32F, 1, 0))+np.abs(cv2.Sobel(g, cv2.CV_32F, 0, 1))
        e[~cv2.erode(m.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)] = 0; return e
    a, b = gr(base, okb), gr(col, ok); R_ = 3*RES; best = (-1, 0, 0)
    for dy in range(-R_, R_+1, 2):
        for dx in range(-R_, R_+1, 2):
            sb = np.roll(np.roll(b, dy, 0), dx, 1); m = (a > 0) & (sb > 0)
            if m.sum() < 800: continue
            x, y = a[m]-a[m].mean(), sb[m]-sb[m].mean(); c = float((x*y).sum()/math.sqrt((x*x).sum()*(y*y).sum()+1e-9))
            if c > best[0]: best = (c, dx, dy)
    return (math.hypot(best[1], best[2])/RES, best[0]) if best[0] > .12 else None

def compone(cands):
    acc = okT = None; errores = []
    for sc, bits, shape, col, autor in cands:
        ok = np.unpackbits(bits)[:shape[0]*shape[1]].reshape(shape).astype(bool)
        if acc is None: acc, okT, autores = col.copy(), ok.copy(), {autor}; continue
        r = registra(acc, okT, col, ok)
        if r is None: continue
        H, err = r; tam = (shape[1], shape[0]); col = cv2.warpPerspective(col, H, tam).astype(float)
        ok = cv2.warpPerspective(ok.astype(np.uint8), H, tam, flags=cv2.INTER_NEAREST).astype(bool)
        nuevo = ok & ~okT; comun = ok & okT; errores.append(err)
        if nuevo.mean() < .03: continue
        if comun.sum() > 100: col = np.clip(col + (acc[comun].mean(0)-col[comun].mean(0)), 0, 255)
        acc[nuevo] = col[nuevo]; okT |= nuevo; autores.add(autor)
    return acc, okT, autores, errores

if __name__ == '__main__':
    lon, lat, radio = map(float, sys.argv[2:5]); grupos = elige(lon, lat, radio); total = sum(map(len, grupos.values()))
    os.makedirs(D+'/celdas', exist_ok=True); print('fotos elegidas', total, 'celdas', len(grupos), flush=True); hechas = 0; t0 = time.time()
    with Pool(8) as pool:
        for c, ids in sorted(grupos.items(), key=lambda g: -len(g[1])):
            sal = f'{D}/celdas/{c[0]}_{c[1]}.pkl'; hechas += len(ids)
            if os.path.exists(sal): continue
            try:
                meta = []
                for k in range(0, len(ids), 50):
                    url = 'https://graph.mapillary.com/?' + urllib.parse.urlencode({'ids': ','.join(ids[k:k+50]), 'fields': 'id,width,height,camera_type,camera_parameters,computed_geometry,computed_rotation,thumb_2048_url,creator'})
                    meta += json.loads(pide(url)).values(); time.sleep(.2)
            except Exception as e:
                print('celda', c, type(e).__name__, str(e)[:100], flush=True)
                if getattr(e, 'code', 0) in (401, 403, 429): break
                continue
            meta = [f for f in meta if f.get('camera_type') == 'perspective' and 'computed_rotation' in f and 'thumb_2048_url' in f]
            mejor = {}
            for res in pool.imap_unordered(una, meta):
                for j, *cand in res: guarda(mejor, j, cand)
            pickle.dump(mejor, open(sal, 'wb'))
            for f in meta:
                if os.path.exists(f"{D}/img/{f['id']}.jpg"): os.remove(f"{D}/img/{f['id']}.jpg")
            print(f'{hechas}/{total} fotos · celda {c} muros {len(mejor)} · {time.time()-t0:.0f} s', flush=True)
    mejor = {}
    for n in os.listdir(D+'/celdas'):
        for j, l in pickle.load(open(f'{D}/celdas/{n}', 'rb')).items():
            for cand in l: guarda(mejor, j, cand)
    os.makedirs(D+'/muros', exist_ok=True); res = []; autores = set(); errores = []
    for j, cands in mejor.items():
        col, ok, au, err = compone(cands); errores += err; real = float(ok.mean())
        L = math.hypot(M[j, 2]-M[j, 0], M[j, 3]-M[j, 1]); h = float(M[j, 5]-M[j, 4])
        if real < .45 or L < 5 or h < 5: continue
        col, per = rellena(col, ok); autores |= au
        Image.fromarray(col).save(f'{D}/muros/{j}.jpg', quality=82)
        res.append({'j': j, 'id': MUROS[j][0], 'real': round(real, 3), 'L': round(L, 1), 'h': round(h, 1), 'periodo': per/RES})
    res.sort(key=lambda r: -r['real']); json.dump(res, open(D+'/resumen.json', 'w')); json.dump(sorted(autores), open(D+'/autores.json', 'w'))
    print('muros con foto', len(res), 'de', len(mejor), 'con algun pixel | edificios', len({r['id'].split('_')[0] for r in res}), f'| {time.time()-t0:.0f} s')
    if errores: print(f'registro entre fotos: {len(errores)} parejas, error mediano {np.median(errores)*100:.0f} cm, p90 {np.percentile(errores, 90)*100:.0f} cm')
