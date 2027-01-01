"""Pinta las texturas de hoja de las especies de Salou (no hay escaneos libres de ellas).
Uso: python3 -I tools/motor/hojas.py motor/datos/tex"""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter

OUT, L = sys.argv[1], 512
random.seed(11)


def tono(base, v=18):
    d = random.uniform(-v, v)
    return tuple(max(0, min(255, int(c + d * k))) for c, k in zip(base, (.8, 1, .6))) + (255,)


def foliolo(base):
    # textura opaca para los foliolos de palma: nervio central y nervios paralelos
    im = Image.new('RGBA', (L, L), base + (255,))
    d = ImageDraw.Draw(im)
    for i in range(260):
        x = random.uniform(0, L)
        d.line([(x, 0), (x + random.uniform(-6, 6), L)], fill=tono(base, 22), width=random.choice((1, 2, 3)))
    d.line([(L / 2, 0), (L / 2, L)], fill=tuple(min(255, int(c * 1.35)) for c in base) + (255,), width=10)
    return im.filter(ImageFilter.GaussianBlur(.6))


def hoja(d, x, y, ang, largo, ancho, color):
    c, s = math.cos(ang), math.sin(ang)
    borde = [(math.sin(math.pi * t) * ancho / 2, t * largo) for t in [i / 10 for i in range(11)]]
    p = [(x + c * u - s * a, y + s * u + c * a) for a, u in borde] + [(x + c * u + s * a, y + s * u - c * a) for a, u in reversed(borde)]
    d.polygon(p, fill=color)
    d.line([(x, y), (x + c * largo, y + s * largo)], fill=tuple(min(255, v + 25) for v in color[:3]) + (255,), width=2)


def palmeada(d, x, y, ang, r, color):
    # hoja de platano: cinco lobulos en punta
    p = [(x, y)]
    for k, (a, f) in enumerate([(-2.0, .55), (-1.5, .35), (-1.0, .85), (-.5, .5), (0, 1), (.5, .5), (1.0, .85), (1.5, .35), (2.0, .55)]):
        p.append((x + math.cos(ang + a) * r * f, y + math.sin(ang + a) * r * f))
    d.polygon(p, fill=color)
    for a in (-1.0, 0, 1.0):
        d.line([(x, y), (x + math.cos(ang + a) * r * .75, y + math.sin(ang + a) * r * .75)], fill=tuple(min(255, v + 22) for v in color[:3]) + (255,), width=2)


def ramillete(base, dibuja, fondo):
    # fondo transparente pero del color de la hoja, para que los mipmaps no oscurezcan los bordes
    im = Image.new('RGBA', (L, L), fondo + (0,))
    d = ImageDraw.Draw(im)
    dibuja(d, base)
    return im


def en_circulo(r=L * .4):
    a, q = random.uniform(0, 6.283), math.sqrt(random.random()) * r
    return L / 2 + math.cos(a) * q, L / 2 + math.sin(a) * q


def pino(d, base):
    for _ in range(85):
        x, y = en_circulo(L * .36)
        eje = math.atan2(y - L / 2, x - L / 2)
        for _ in range(38):
            a, l = eje + random.uniform(-1.4, 1.4), random.uniform(28, 66)
            d.line([(x, y), (x + math.cos(a) * l, y + math.sin(a) * l)], fill=tono(base, 26), width=2)


def platano(d, base):
    for _ in range(46):
        x, y = en_circulo(L * .36)
        palmeada(d, x, y, random.uniform(0, 6.283), random.uniform(46, 74), tono(base, 30))


def olivo(d, base):
    for _ in range(420):
        x, y = en_circulo()
        plata = random.random() < .35
        hoja(d, x, y, random.uniform(0, 6.283), random.uniform(26, 44), 9, tono((150, 164, 138) if plata else base, 14))


def adelfa(d, base):
    for _ in range(190):
        x, y = en_circulo(L * .37)
        hoja(d, x, y, math.atan2(y - L / 2, x - L / 2) + random.uniform(-.9, .9), random.uniform(50, 84), 15, tono(base, 20))
    for _ in range(9):
        x, y = en_circulo(L * .36)
        color = random.choice(((214, 60, 110), (232, 110, 150), (240, 232, 226)))
        for _ in range(7):
            fx, fy = x + random.uniform(-26, 26), y + random.uniform(-22, 22)
            for k in range(5):
                a = k * 1.2566 + random.uniform(-.2, .2)
                d.ellipse([fx + math.cos(a) * 7 - 6, fy + math.sin(a) * 7 - 6, fx + math.cos(a) * 7 + 6, fy + math.sin(a) * 7 + 6], fill=color + (255,))
            d.ellipse([fx - 3, fy - 3, fx + 3, fy + 3], fill=(240, 200, 60, 255))


for nombre, im in [('foliolo_datilera', foliolo((104, 124, 78))), ('foliolo_canaria', foliolo((62, 100, 40))), ('foliolo_washingtonia', foliolo((92, 130, 50))),
                   ('foliolo_seco', foliolo((150, 122, 74))), ('ramillete_pino', ramillete((60, 96, 42), pino, (52, 82, 38))),
                   ('ramillete_platano', ramillete((94, 128, 46), platano, (88, 118, 44))), ('ramillete_olivo', ramillete((98, 116, 72), olivo, (100, 116, 80))),
                   ('ramillete_adelfa', ramillete((66, 104, 46), adelfa, (66, 100, 46)))]:
    im.save(os.path.join(OUT, nombre + '_c.webp'), 'WEBP', quality=86, method=6, exact=True)
