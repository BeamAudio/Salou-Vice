"""Baja de Poly Haven (CC0) los modelos, materiales y cielo del motor y deja las texturas en webp.
Uso: python3 -I tools/motor/bajar.py <carpeta-cache> <salida-datos>"""
import io, json, os, sys, urllib.request
from PIL import Image

CACHE, OUT = sys.argv[1], sys.argv[2]
CORTEZAS = ['palm_bark', 'palm_tree_bark', 'pine_bark', 'bark_platanus', 'bark_willow']
MODELOS = ['shrub_02', 'shrub_03', 'grass_medium_02',
           'street_lamp_02', 'painted_wooden_bench', 'fire_hydrant', 'planter_box_01']
SUELOS = ['asphalt_02', 'concrete_pavement', 'painted_plaster_wall', 'roof_tiles_14']
CIELO = 'kloofendal_48d_partly_cloudy_puresky'


def pide(url):
    f = os.path.join(CACHE, url.split('/', 3)[3].replace('/', '_').replace('?', '_'))
    if not os.path.exists(f):
        q = urllib.request.Request(url, headers={'User-Agent': 'generic-client'})
        datos = urllib.request.urlopen(q, timeout=180).read()
        with open(f, 'wb') as s:
            s.write(datos)
    return open(f, 'rb').read()


def ficha(a):
    return json.loads(pide(f'https://api.polyhaven.com/files/{a}'))


def imagen(url):
    return Image.open(io.BytesIO(pide(url)))


def guarda(im, nombre, lado, q=82):
    im.resize((lado, lado), Image.LANCZOS).save(os.path.join(OUT, 'tex', nombre + '.webp'), 'WEBP', quality=q, method=6, exact=True)


def mapa(f, clave):
    m = f[clave]['1k']
    return (m.get('jpg') or m.get('png'))['url']


os.makedirs(CACHE, exist_ok=True)
os.makedirs(os.path.join(OUT, 'tex'), exist_ok=True)
indice = {}
for a in MODELOS:
    f = ficha(a)
    g = f['gltf']['1k']['gltf']
    d = json.loads(pide(g['url']))
    binarios = {k: v['url'] for k, v in g['include'].items() if k.endswith('.bin')}
    for k, u in binarios.items():
        pide(u)
    materiales = []
    for m in d['materials']:
        def uri(t):
            if not t:
                return None
            return g['include'][d['images'][d['textures'][t['index']]['source']]['uri']]['url']
        pbr = m.get('pbrMetallicRoughness', {})
        difusa, normal, arm = uri(pbr.get('baseColorTexture')), uri(m.get('normalTexture')), uri(pbr.get('metallicRoughnessTexture'))
        recorte = m.get('alphaMode') in ('MASK', 'BLEND')
        # la transparencia viene en un mapa aparte: 'Alpha', o 'leaves_alpha' y similares
        alfa = None
        if recorte:
            sufijo = m['name'].replace(a + '_', '') if m['name'] != a else ''
            for c in ([sufijo + '_alpha'] if sufijo else []) + ['Alpha', 'leaves_alpha']:
                if c in f:
                    alfa = mapa(f, c)
                    break
        nombre = m['name']
        if difusa:
            c = imagen(difusa).convert('RGB')
            if alfa:
                c = c.convert('RGBA')
                c.putalpha(imagen(alfa).convert('L').resize(c.size))
            guarda(c, nombre + '_c', 1024 if 'leaves' in nombre or a in ('street_lamp_02', 'painted_wooden_bench') else 512)
        if normal:
            guarda(imagen(normal).convert('RGB'), nombre + '_n', 512, 88)
        if arm:
            guarda(imagen(arm).convert('RGB'), nombre + '_a', 256)
        materiales.append({'nombre': nombre, 'c': bool(difusa), 'n': bool(normal), 'a': bool(arm), 'recorte': bool(recorte and alfa)})
        print(a, nombre, 'alfa' if alfa else '')
    indice[a] = {'gltf': g['url'].split('/', 3)[3].replace('/', '_'), 'bins': {k: u.split('/', 3)[3].replace('/', '_') for k, u in binarios.items()}, 'materiales': materiales}
for a in SUELOS:
    f = ficha(a)
    guarda(imagen(mapa(f, 'Diffuse')).convert('RGB'), a + '_c', 1024)
    guarda(imagen(mapa(f, 'nor_gl')).convert('RGB'), a + '_n', 1024, 86)
    guarda(imagen(mapa(f, 'arm')).convert('RGB'), a + '_a', 512)
    print(a)
for a in CORTEZAS:
    f = ficha(a)
    guarda(imagen(mapa(f, 'Diffuse')).convert('RGB'), a + '_c', 512)
    guarda(imagen(mapa(f, 'nor_gl')).convert('RGB'), a + '_n', 512, 86)
    guarda(imagen(mapa(f, 'arm')).convert('RGB'), a + '_a', 256)
    print(a)
with open(os.path.join(OUT, 'cielo.hdr'), 'wb') as s:
    s.write(pide(ficha(CIELO)['hdri']['1k']['hdr']['url']))
with open(os.path.join(CACHE, 'indice.json'), 'w') as s:
    json.dump(indice, s)
