# Suelos en alta resolucion a partir de fotos 2K (CC0: Poly Haven y ambientCG) -> data/tex/{asph,pave,prom,suelo}.webp
# uso: python3 -I tools/bake_ground.py <carpeta vacia o de descargas anteriores>
import sys, os, io, json, subprocess, zipfile, numpy as np
from PIL import Image, ImageFilter
E = sys.argv[1]; O = 'data/tex'; os.makedirs(E, exist_ok=True); rs = np.random.RandomState(3)
def baja(url, f):
    if not os.path.exists(f): subprocess.run(['curl', '-sSfL', '-m', '90', '-A', 'salou-vice-build/1.0', '-o', f, url], check=True)
    return f
def arr(im): return np.asarray(im.convert('RGB')).astype(np.float32) / 255
def ph(n):
    j = json.load(open(baja(f'https://api.polyhaven.com/files/{n}', f'{E}/{n}.json')))
    k = next(k for k in j if k.lower().startswith(('diff', 'col')))
    return arr(Image.open(baja(j[k]['2k']['jpg']['url'], f'{E}/{n}.jpg')))
def ac(n):
    with zipfile.ZipFile(baja(f'https://ambientcg.com/get?file={n}_2K-JPG.zip', f'{E}/{n}.zip')) as z:
        return arr(Image.open(io.BytesIO(z.read(f'{n}_2K-JPG_Color.jpg'))))
u8 = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('uint8'))
talla = lambda a, n: arr(u8(a).resize((n, n), Image.LANCZOS))
def save(a, nombre, q, n):
    im = u8(a).resize((n, n), Image.LANCZOS); im.save(f'{O}/{nombre}.webp', 'WEBP', quality=q, method=6); print(nombre, im.size, os.path.getsize(f'{O}/{nombre}.webp') // 1000, 'KB')
def flatten(a, r=180):  # quita manchas grandes para que no se note la repeticion
    im = u8(a); w, h = im.size; t = Image.new('RGB', (3 * w, 3 * h)); [t.paste(im, (i * w, j * h)) for i in range(3) for j in range(3)]
    b = arr(t.filter(ImageFilter.GaussianBlur(r)).crop((w, h, 2 * w, 2 * h))); return np.clip(a - b * .8 + a.mean((0, 1)) * .8, 0, 1)
def to(a, col, k=1): return np.clip(np.array(col, np.float32) / 255 + (a - a.mean((0, 1))) * k, 0, 1)
gris = lambda a: np.repeat(a.mean(2, keepdims=True), 3, 2)
a = gris(flatten(ac('Asphalt012'))); c = flatten(ph('aerial_asphalt_01'), 120).mean(2, keepdims=True)
save(to(a, (92, 91, 90), 1.25) * (1 + (c - c.mean()) * 1.3), 'asph', 66, 1024)
# panot de pastillas (loseta de 20 cm con 4 pastillas), 1,6 m
n = 1536; t = n / 8; y, x = np.mgrid[0:n, 0:n]; tile = ((x // t) + (y // t) * 8).astype(int); u = (x % (t / 2)) / (t / 2); v = (y % (t / 2)) / (t / 2)
d = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); dt = np.minimum(np.minimum(x % t, t - 1 - x % t), np.minimum(y % t, t - 1 - y % t)) / t
b = talla(flatten(ph('concrete_floor_02')), n); shade = .72 + .28 * np.clip(d / .09, 0, 1); edge = np.where((d < .12) & (v < .12), 1.1, 1) * np.where((d < .12) & (v > .88), .86, 1); joint = np.where(dt < .012, .62, 1); tone = 1 + (rs.rand(64) - .5)[tile] * .13
save(to(b, (168, 163, 154), .42) * (shade * edge * joint * tone)[..., None], 'pave', 72, 768)
# paseo: loseta grande crema con cenefas tostadas, 6 m
T = n / 15; q = ((x // T) + (y // T) * 15).astype(int); ty = (y // T).astype(int); tx = (x // T).astype(int)
col = np.where(((ty % 15 == 0) | (ty % 15 == 1) | (tx % 15 == 0))[..., None], np.array([178, 132, 104.]), np.array([216, 204, 184.])) / 255
dj = np.minimum(np.minimum(x % T, T - 1 - x % T), np.minimum(y % T, T - 1 - y % T)) / 1.5; s = np.clip(.66 + dj * .17, 0, 1) * (1 + (rs.rand(225) - .5)[q] * .09)
save((col + (b - b.mean()) * .3) * s[..., None], 'prom', 72, 1024)
# terreno: tierra, arena, cesped, plaza, bosque, roca (seis capas de 768)
S = 768; capa = lambda a: talla(a, S)
gr = to(flatten(ac('Grass001')), (92, 112, 52), 1.15); g4 = flatten(ac('Grass004')); pd = flatten(ph('park_dirt')); pd = pd * .45 + pd.mean(2, keepdims=True) * .55
L = [to(capa(pd), (166, 142, 106), 1.2), to(capa(flatten(ph('coast_sand_03'))), (218, 196, 158), .55), capa(gr) * .7 + to(capa(g4), (108, 120, 58), 1.2) * .3, None, to(capa(flatten(ph('forest_ground_05'))), (112, 92, 62), 1.2), to(capa(flatten(ph('sandy_gravel'))), (158, 148, 132), 1.4)]
T = S / 8; y, x = np.mgrid[0:S, 0:S]; q = ((x // T) + (y // T) * 8).astype(int); dj = np.minimum(np.minimum(x % T, T - 1 - x % T), np.minimum(y % T, T - 1 - y % T)) * (128 / T)
L[3] = to(talla(b, S), (182, 174, 160), .5) * (np.clip(.7 + dj * .12, 0, 1) * (1 + (rs.rand(64) - .5)[q] * .1))[..., None]
M = Image.new('RGB', (S * 3, S * 2))
for i, a in enumerate(L): M.paste(u8(a), ((i % 3) * S, (i // 3) * S))
M.save(f'{O}/suelo.webp', 'WEBP', quality=66, method=6); print('suelo', M.size, os.path.getsize(f'{O}/suelo.webp') // 1000, 'KB')
