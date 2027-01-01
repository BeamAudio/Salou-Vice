# Suelo real de PortAventura y Ferrari Land a partir de la ortofoto del ICGC (CC BY 4.0): separa ladrillo, pavimento gris,
# arena y agua, y lo guarda como mascara de 1 m por punto. No se guarda ninguna imagen de la foto.
import json, zlib, base64, urllib.request, io
import numpy as np
from PIL import Image, ImageFilter
X0, Z0, X1, Z1 = 820, -1960, 1860, -700
def tramo(x0, z0, x1, z1):
    a, b = 41.0765 - z1 / 111132, 41.0765 - z0 / 111132; c, d = 1.14 + x0 / 83916.68, 1.14 + x1 / 83916.68
    u = f'https://geoserveis.icgc.cat/servei/catalunya/orto-territorial/wms?service=WMS&version=1.1.1&request=GetMap&layers=ortofoto_color_vigent&styles=&srs=EPSG:4326&bbox={c},{a},{d},{b}&width={(x1-x0)*2}&height={(z1-z0)*2}&format=image/jpeg'
    return Image.open(io.BytesIO(urllib.request.urlopen(u, timeout=60).read())).convert('RGB')
W, H = X1 - X0, Z1 - Z0
im = Image.new('RGB', (W * 2, H * 2)); cx, cz = (X0 + X1) // 2, (Z0 + Z1) // 2
for x0, x1 in ((X0, cx), (cx, X1)):
    for z0, z1 in ((Z0, cz), (cz, Z1)): im.paste(tramo(x0, z0, x1, z1), ((x0 - X0) * 2, (z0 - Z0) * 2))
im = im.filter(ImageFilter.MedianFilter(5)).resize((W, H), Image.BOX)
a = np.asarray(im).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]; mx, mn = a.max(2), a.min(2); l = a.mean(2); s = (mx - mn) / np.maximum(mx, 1)
m = np.zeros((H, W), np.uint8)
m[(s < .13) & (l > 95)] = 2                                                     # gris: hormigon y asfalto
m[(r > g * 1.1) & (r > b * 1.22) & (l > 120) & (g > b * .98)] = 1               # teja claro: ladrillo
m[(s >= .13) & (r >= g) & (g > b) & (l > 165)] = 3                              # arena clara
m[(b > r * 1.03) & (g > r * 1.12) & (l < 135) & (l > 45) & (b > g * .8)] = 4    # lago y canales
m[(b > r * 1.12) & (g > r * 1.08) & (l >= 135)] = 5                             # piscinas
def moda(m, k=2):
    best, out = None, None
    for c in range(6):
        v = np.asarray(Image.fromarray(((m == c) * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(k))).astype(int)
        if best is None: best, out = v.copy(), np.zeros_like(m)
        t = v > best; out[t] = c; best[t] = v[t]
    return out
m = moda(moda(m, 2), 1)
# manchas sueltas de agua fuera: solo las grandes
from collections import deque
vis = np.zeros_like(m, bool)
for j in range(H):
    for i in range(W):
        if m[j, i] not in (4, 5) or vis[j, i]: continue
        c = m[j, i]; q = deque([(j, i)]); vis[j, i] = True; L = []
        while q:
            y, x = q.popleft(); L.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                v, u = y + dy, x + dx
                if 0 <= v < H and 0 <= u < W and not vis[v, u] and m[v, u] == c: vis[v, u] = True; q.append((v, u))
        if len(L) < (350 if c == 4 else 60):
            for y, x in L: m[y, x] = 0
# solo dentro de los parques; el lago y los canales, completados a mano donde los tapan la sombra y los arboles
from PIL import ImageDraw
def poli(P):
    i = Image.new('1', (W, H)); ImageDraw.Draw(i).polygon([(x - X0, z - Z0) for x, z in P], fill=1); return np.asarray(i)
o = lambda L: [(900 + .8 * x, -1500 + .8 * y) for x, y in L]
parque = poli([(842,-1010),(900,-1060),(1010,-1100),(1090,-1120),(1060,-1240),(1070,-1420),(1180,-1500),(1260,-1600),(1480,-1620),(1560,-1640),(1640,-1560),(1700,-1500),(1850,-1300),(1860,-1000),(1640,-960),(1580,-860),(1430,-830),(1310,-760),(1180,-780),(1130,-800),(850,-800)])
ladrillo = poli([(842,-1010),(900,-1060),(1010,-1100),(1060,-1140),(1180,-1140),(1290,-1090),(1290,-980),(1230,-900),(1150,-780),(850,-800)])
duro = np.isin(m, (1, 2, 3))
f = lambda v, t: np.asarray(Image.fromarray((v * 255).astype(np.uint8)).filter(t)) > 127
duro = f(f(duro, ImageFilter.MaxFilter(5)), ImageFilter.MinFilter(5)); duro = f(f(duro, ImageFilter.MinFilter(3)), ImageFilter.MaxFilter(3))
agua, piscina = m == 4, m == 5
for L in ([(430,545),(460,505),(530,490),(560,520),(565,560),(620,580),(600,610),(560,660),(520,670),(500,640),(470,610),(425,590)], [(425,365),(470,335),(520,350),(480,400),(500,460),(540,490),(500,495),(465,440),(440,400)],
          [(520,320),(640,308),(760,345),(792,385),(775,450),(765,500),(722,548),(700,538),(748,480),(750,405),(680,355),(560,335)], [(510,380),(560,390),(600,430),(570,440),(540,430)], [(760,640),(790,650),(780,700),(750,690)]): agua = agua | poli(o(L))
n = np.zeros_like(m); n[duro] = 2; n[duro & ladrillo] = 1; n[duro & (m == 3) & ~ladrillo] = 3; n = moda(n, 1); n[agua] = 4; n[piscina] = 5; n[~parque] = 0; m = n
z = zlib.compress(m.tobytes(), 9)
json.dump({'x': X0, 'z': Z0, 'w': W, 'h': H, 'd': base64.b64encode(z).decode()}, open('src/parque_suelo.json', 'w'))
print(len(z), np.bincount(m.ravel()))
P = np.array([[90, 120, 70], [200, 110, 80], [150, 150, 150], [225, 205, 170], [40, 90, 110], [90, 210, 230]], np.uint8)
Image.fromarray(P[m]).save('/tmp/claude-0/s/701528052480/scratchpad/webf/suelo.png')
