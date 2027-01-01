"""Pinta los ramilletes de hoja de los arboles de la zona: pino, platano, olivo, adelfa, ficus y almez.
Uso: python3 -I tools/hojas.py data/tex"""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter

OUT, L = sys.argv[1], 512
random.seed(11)


def tono(base, v=18):
    d = random.uniform(-v, v)
    return tuple(max(0, min(255, int(c + d * k))) for c, k in zip(base, (.8, 1, .6))) + (255,)


def hoja(d, x, y, ang, largo, ancho, color):
    c, s = math.cos(ang), math.sin(ang)
    borde = [(math.sin(math.pi * t) * ancho / 2, t * largo) for t in [i / 10 for i in range(11)]]
    p = [(x + c * u - s * a, y + s * u + c * a) for a, u in borde] + [(x + c * u + s * a, y + s * u - c * a) for a, u in reversed(borde)]
    d.polygon(p, fill=color)
    d.line([(x, y), (x + c * largo, y + s * largo)], fill=tuple(min(255, v + 25) for v in color[:3]) + (255,), width=2)


def palmeada(d, x, y, ang, r, color):
    # hoja de platano: cinco lobulos anchos con el borde dentado y senos poco hondos
    p = [(x, y)]
    for k in range(41):
        a = -2.25 + 4.5 * k / 40
        f = .62 + .30 * abs(math.cos(a * 1.38)) ** 1.5 + .08 * math.cos(a * .5) - (.05 if k % 2 else 0)
        p.append((x + math.cos(ang + a) * r * f, y + math.sin(ang + a) * r * f))
    d.polygon(p, fill=color)
    for a in (-1.1, 0, 1.1):
        d.line([(x, y), (x + math.cos(ang + a) * r * .8, y + math.sin(ang + a) * r * .8)], fill=tuple(min(255, v + 16) for v in color[:3]) + (255,), width=1)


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
    for _ in range(165):
        x, y = en_circulo(L * .41)
        palmeada(d, x, y, random.uniform(0, 6.283), random.uniform(25, 41), tono(base, 34))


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


def ficus(d, base):
    for _ in range(330):
        x, y = en_circulo(L * .4)
        hoja(d, x, y, random.uniform(0, 6.283), random.uniform(30, 48), 19, tono(base, 30))


def almez(d, base):
    for _ in range(360):
        x, y = en_circulo(L * .4)
        hoja(d, x, y, math.atan2(y - L / 2, x - L / 2) + random.uniform(-1.2, 1.2), random.uniform(34, 56), 17, tono(base, 34))


for nombre, im in [('h_pino', ramillete((84, 102, 66), pino, (74, 90, 58))), ('h_platano', ramillete((108, 124, 74), platano, (98, 112, 68))),
                   ('h_olivo', ramillete((116, 124, 98), olivo, (112, 120, 96))), ('h_adelfa', ramillete((82, 104, 66), adelfa, (78, 98, 62))),
                   ('h_ficus', ramillete((70, 92, 56), ficus, (64, 84, 52))), ('h_almez', ramillete((104, 120, 72), almez, (96, 110, 66)))]:
    im.resize((384, 384), Image.LANCZOS).save(os.path.join(OUT, nombre + '.webp'), 'WEBP', quality=82, method=6, exact=True)
