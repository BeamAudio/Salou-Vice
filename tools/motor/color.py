import json, re, base64, io
from PIL import Image
s = open('src/fotos_datos.js').read()
ims = [Image.open(io.BytesIO(base64.b64decode(x))).convert('RGB') for x in re.findall(r'data:image/jpeg;base64,([A-Za-z0-9+/=]+)', s)]
P = {'blanco': (205, 202, 195), 'crema': (200, 178, 138), 'arena': (178, 148, 108), 'salmon': (190, 138, 116), 'teja_muro': (150, 92, 66)}
def cerca(c):
    n = lambda v: [x / (sum(v) + 1) for x in v]
    return min(P, key=lambda k: sum((a - b) ** 2 for a, b in zip(n(c), n(P[k]))) * 12 + ((sum(c) - sum(P[k])) / 765) ** 2 * .1)
d = json.load(open('motor/datos/calle.json')); n = 0
for e in d['edificios']:
    px = []
    for k, h, x, y, w, t in e.pop('f', []):
        r = ims[h].crop((x, y, x + w, y + max(1, int(t * .75)))).resize((48, 48))
        px += [p for p in r.getdata() if 110 < sum(p) < 720 and not (p[2] > p[0] + 25)]  # sin huecos, cielo ni vidrio azul
    e.pop('tope', None)
    if px:
        px.sort(key=sum); m = px[len(px) // 4: len(px) * 9 // 10]
        e['color'] = cerca([sum(p[i] for p in m) / len(m) for i in range(3)]); n += 1
    if e.get('mod'): e['mod'] = 1; e['color'] = 'crema'
json.dump(d, open('motor/datos/calle.json', 'w'), separators=(',', ':'))
print('fachadas con color de foto', n)
