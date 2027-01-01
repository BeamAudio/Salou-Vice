# Caratula de la pantalla de carga: collage de vinetas al estilo de las portadas de accion, hecho con capturas propias
# del juego y un filtro de comic (color plano, tinta en los bordes). Uso: python3 tools/portada.py carpeta_de_capturas
import sys, numpy as np
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw, ImageFont
D = sys.argv[1]; W, H = 1600, 900
def comic(n, caja, tam, tinte=None):
    im = Image.open(f'{D}/{n}.png').convert('RGB').crop(caja)
    r = max(tam[0] / im.width, tam[1] / im.height); im = im.resize((int(im.width * r) + 1, int(im.height * r) + 1), Image.LANCZOS)
    x, y = (im.width - tam[0]) // 2, (im.height - tam[1]) // 2; im = im.crop((x, y, x + tam[0], y + tam[1]))
    liso = im.filter(ImageFilter.MedianFilter(5)); liso = ImageEnhance.Color(liso).enhance(1.55); liso = ImageEnhance.Contrast(liso).enhance(1.25)
    a = np.asarray(liso).astype(float); a = np.floor(a / 36) * 36 + 18
    g = np.asarray(liso.convert('L').filter(ImageFilter.GaussianBlur(.8))).astype(float)
    gx = np.abs(np.diff(g, axis=1, prepend=g[:, :1])); gy = np.abs(np.diff(g, axis=0, prepend=g[:1]))
    tinta = np.clip(((gx + gy) - 22) / 34, 0, 1)[..., None]
    a = a * (1 - tinta * .82)
    if tinte: a = a * .72 + np.array(tinte, float) * .28
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
lienzo = Image.new('RGB', (W, H), (12, 8, 14))
g = 12
# tres columnas desiguales
for n, caja, x, y, w, h, t in [
    ('kt', (0, 150, 900, 500), 0, 0, 520, 300, None), ('pt', (0, 140, 700, 500), 0, 300, 520, 350, None), ('oc', (0, 190, 900, 470), 0, 650, 520, 250, (255, 120, 60)),
    ('fl', (0, 130, 600, 420), 520, 0, 620, 250, (255, 60, 110)), ('pa', (40, 60, 560, 400), 520, 590, 620, 310, None),
    ('fl2', (230, 40, 680, 340), 1140, 0, 460, 360, (255, 170, 60)), ('ps', (0, 150, 800, 500), 1140, 360, 460, 270, (60, 120, 255)), ('mo', (60, 150, 800, 400), 1140, 630, 460, 270, (150, 70, 200))]:
    lienzo.paste(comic(n, caja, (w - g, h - g), t), (x + g // 2, y + g // 2))
# centro: atardecer con el nombre
cx, cy, cw, ch = 520 + g // 2, 250 + g // 2, 620 - g, 340 - g
y = np.linspace(0, 1, ch)[:, None]
cols = np.array([[35, 12, 78], [150, 30, 110], [255, 92, 96], [255, 176, 72]], float); k = np.array([0, .38, .7, 1.0])
cielo = np.stack([np.interp(y[:, 0], k, cols[:, i]) for i in range(3)], 1)[:, None, :].repeat(cw, 1).astype(np.uint8)
c = Image.fromarray(cielo); d = ImageDraw.Draw(c)
d.pieslice([cw // 2 - 130, ch - 150, cw // 2 + 130, ch + 110], 180, 360, fill=(255, 226, 120))
for i in range(6): d.rectangle([cw // 2 - 140, ch - 70 + i * 13, cw // 2 + 140, ch - 66 + i * 13 + i], fill=(255, 92, 96))
def palmera(x, base, alto, s):
    for i in range(alto): d.ellipse([x + s * (i / alto) ** 2 * 40 - 5, base - i - 4, x + s * (i / alto) ** 2 * 40 + 5, base - i + 4], fill=(14, 6, 24))
    tx, ty = x + s * 40, base - alto
    for ang in (-170, -135, -95, -55, -15, 20):
        a = np.radians(ang); pts = [(tx, ty)]
        for t in (.35, .7, 1): pts.append((tx + np.cos(a) * 95 * t, ty + np.sin(a) * 70 * t + 55 * t * t))
        d.line(pts, fill=(14, 6, 24), width=13)
palmera(70, ch, 215, 1); palmera(cw - 60, ch, 180, -1)
lienzo.paste(c, (cx, cy))
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def titulo(t, px, yy, relleno):
    f = ImageFont.truetype(F, px); tmp = Image.new('RGBA', (1400, px * 2), (0, 0, 0, 0)); q = ImageDraw.Draw(tmp)
    q.text((20, 10), t, font=f, fill=relleno, stroke_width=max(6, px // 13), stroke_fill=(10, 6, 12))
    tmp = tmp.crop(tmp.getbbox()); tmp = tmp.resize((int(tmp.width * .74), int(tmp.height * 1.16)), Image.LANCZOS)  # estrechada y alta
    sombra = Image.new('RGBA', tmp.size, (10, 6, 12, 255)); sombra.putalpha(tmp.split()[3])
    X = cx + (cw - tmp.width) // 2; lienzo.paste(sombra, (X + 10, yy + 10), sombra); lienzo.paste(tmp, (X, yy), tmp)
titulo('SALOU', 150, cy + 8, (255, 255, 255))
titulo('VICE', 176, cy + 156, (255, 84, 150))
ImageDraw.Draw(lienzo).rectangle([cx - 2, cy - 2, cx + cw + 1, cy + ch + 1], outline=(10, 6, 12), width=6)
lienzo.resize((1280, 720), Image.LANCZOS).save('data/portada.jpg', quality=76, optimize=True, progressive=True)
