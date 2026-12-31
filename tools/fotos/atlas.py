"""Empaqueta los muros del correlador en un atlas dentro de src/fotos_datos.js. Uso: python3 atlas.py <dir_trabajo> [px_por_metro salida]
(la version ligera, para la copia con fotos aereas dentro: atlas.py <dir> 9 src/fotos_datos_lite.js)"""
import sys, io, json, base64
import numpy as np
from PIL import Image
D = sys.argv[1]; T = 2048; PPM = int(sys.argv[2]) if len(sys.argv) > 2 else 16
SALIDA = sys.argv[3] if len(sys.argv) > 3 else 'src/fotos_datos.js'  # pixeles por metro en el juego
W = {b['i']: b for b in json.load(open(D+'/walls_all.json'))['L']}
piezas = []
import os
SI = {tuple(a) for a in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'aprobados.json')))}   # muros revisados a ojo
for r in json.load(open(D+'/resumen.json')):
    i, k = map(int, r['id'].split('_'))
    if (i, k) not in SI or W[i]['hito']: continue
    a = np.array(Image.open(f"{D}/muros/{r['j']}.jpg").convert('RGB')).astype(float)
    m = a.reshape(-1, 3).mean(0)
    if m[1]-m[0] > 8: a = np.clip(a*(1+.85*(m.mean()/m-1)), 0, 255)   # tinte verde del parabrisas
    if a.std() < 18: continue                                          # borroso o plano
    tam = (max(8, min(40*PPM, round(r['L']*PPM))), max(8, min(28*PPM, round(r['h']*PPM))))
    piezas.append((tam, i, k, Image.fromarray(a.astype(np.uint8)).resize(tam, Image.LANCZOS)))
piezas.sort(key=lambda p: -p[0][1])
hojas, muros, x, y, alto = [Image.new('RGB', (T, T), (128, 128, 128))], [], 0, 0, 0
for (w, h), i, k, im in piezas:
    if x+w+4 > T: x, y, alto = 0, y+alto, 0
    if y+h+4 > T: hojas.append(Image.new('RGB', (T, T), (128, 128, 128))); x = y = alto = 0
    # 2 px de borde repetido para que no sangren los vecinos
    a = np.pad(np.array(im), ((2, 2), (2, 2), (0, 0)), 'edge'); hojas[-1].paste(Image.fromarray(a), (x, y))
    muros.append([i, k, len(hojas)-1, x+2, y+2, w, h]); x += w+4; alto = max(alto, h+4)
urls = []
for n, hoja in enumerate(hojas):
    if n == len(hojas)-1:   # la ultima hoja se recorta a la potencia de dos necesaria
        usado = max(m[4]+m[6]+2 for m in muros if m[2] == n); alt = 256
        while alt < usado: alt *= 2
        hoja = hoja.crop((0, 0, T, alt))
    b = io.BytesIO(); hoja.save(b, 'JPEG', quality=70, optimize=True); urls.append('data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode())
    hoja.save(f'{D}/atlas_{n}.jpg', quality=80)
autores = sorted(set(json.load(open(D+'/autores.json'))) | {'Franciscovalera'})   # este firma tambien el modulo de fotofachada.js
open(SALIDA, 'w').write('// Generado por tools/fotos/atlas.py. Fotos: Mapillary, CC BY-SA 4.0.\n// muros: [edificio, arista, hoja, x, y, ancho, alto]\n'
    + f'export const AUTORES = {json.dumps(autores)};\nexport const HOJAS = {json.dumps(urls)};\nexport const MUROS = {json.dumps(muros, separators=(",", ":"))};\n')
print('muros', len(muros), 'hojas', len(hojas), 'MB', round(sum(map(len, urls))/1e6, 2), 'autores', len(autores))
