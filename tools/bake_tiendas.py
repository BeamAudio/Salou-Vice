# Rehace solo los comercios de data/look.bin.gz (los colores de cubierta se conservan), con criterios mas amplios:
# todas las categorias de negocio, mas lejos de la planta, mas confianza baja y tambien la planta de arriba del bajo.
# uso: python3 tools/bake_tiendas.py
import re, math, gzip, struct, collections, numpy as np, pyarrow.parquet as pq
src = open('tools/bake_look.py', encoding='utf-8').read()
exec(src.split('def roof(a)')[0])           # carga el mapa: P (plantas), polys, constantes
cuerpo = src[src.index('CAT={'):src.index('def tiendas():')]
exec(cuerpo)                                # CAT, OTR, GEN, GO, FOTO
from shapely.geometry import Polygon, Point, LineString; from shapely import STRtree
NO = {'beach', 'park', 'lake', 'mountain', 'river', 'bus_station', 'parking', 'transit_station', 'train_station', 'airport_terminal', 'private_lodging', 'apartment_building'}
EXTRA = {'home_service': 'REPARACIONS', 'professional_service': 'SERVEIS', 'hardware_home_and_garden_store': 'FERRETERIA', 'automotive_service': 'TALLER', 'real_estate_service': 'IMMOBILIÀRIA', 'financial_service': 'ASSEGURANCES',
         'wellness_service': 'BENESTAR', 'dental_clinic': 'DENTISTA', 'gym': 'GIMNÀS', 'attorney_or_law_firm': 'ADVOCATS', 'lodging': 'HOSTAL', 'hotel': 'HOTEL', 'animal_or_pet_service': 'VETERINARI', 'electronics_store': 'ELECTRÒNICA', 'shopping': 'BOTIGA'}

def tiendas():
    _, _, E = polys('edg'); seg = [LineString(p) for p in E if len(p) > 1 and LineString(p).length > .5]; RT = STRtree(seg); G = [Polygon(p) for p in P]; BT = STRtree(G); out = {}; st_ = collections.Counter()
    pl = pq.read_table('data/place.parquet').to_pylist()
    pl += [dict(basic_category=c, names={'primary': n}, operating_status='open', confidence=1., sources=[dict(dataset='foto')], bbox=dict(xmin=lo, ymin=la)) for n, c, la, lo in FOTO]
    pl.sort(key=lambda x: -(x['confidence'] or 0))
    for x in pl:
        c = x['basic_category']; n = (x['names'] or {}).get('primary')
        if x['operating_status'] in ('permanently_closed', 'temporarily_closed') or (x['confidence'] or 0) < .3 or not n or not c or c in NO: continue
        reg = all(s['dataset'] in ('BrightQuery', 'Overture') for s in x['sources'])
        if reg:  # registro de sociedades: rotulo generico, sin nombres de personas, y solo si es bastante seguro
            n = GEN.get(CAT.get(c)) or GO.get(c) or EXTRA.get(c)
            if x['confidence'] < .75 or not n: continue
        n = re.sub(r'[\U00010000-\U0010ffff\u2190-\u2bff\ufe0f]', '', n); n = re.split(r'\s[|\-–·•]\s|\(|,', n)[0]; n = re.sub(r'\b(S\.?L\.?U?|S\.?A\.?|S\.?C\.?P\.?|C\.?B)\.?$', '', n.strip(), flags=re.I); n = re.sub(r'\s+', ' ', n).strip(' .,-')[:26].strip()
        if len(n) < 2 or re.search(r'https?|www|@|\d{6}', n): continue
        b = x['bbox']; p = Point((b['xmin'] - LON0) * KX, -(b['ymin'] - LAT0) * KY)
        cand = [i for i in BT.query(p.buffer(20)) if G[i].distance(p) <= 20]
        if not cand: st_['lejos'] += 1; continue
        cand.sort(key=lambda i: G[i].distance(p))
        best = None
        for i in cand[:4]:
            q = P[i]
            for k in range(len(q)):
                a, b_ = np.array(q[k]), np.array(q[(k + 1) % len(q)]); e = b_ - a; L = math.hypot(*e)
                if L < 2.5 or k > 255: continue
                m = (a + b_) / 2; no = np.array([-e[1], e[0]]) / L
                for sg in (1, -1):   # la planta puede venir en cualquier sentido
                    if not G[i].contains(Point(*(m + sg * no * .4))): break
                no = sg * no; w = Point(*(m + no * 3)); s = int(RT.nearest(w)); r = seg[s].distance(w)
                if G[i].contains(Point(*(m + no * .4))) or r > 24 or any(G[j].contains(Point(*(m + no * 1.2))) for j in BT.query(Point(*(m + no * 1.2)))): continue
                t = float(np.clip(np.dot([p.x - a[0], p.y - a[1]], e) / L / L, 0, .999)); f = a + e * t; bays = max(1, round(L / 3.2)); sc = math.hypot(p.x - f[0], p.y - f[1]) + r * .35 + G[i].distance(p) * .5
                free = [y for y in range(min(bays, 255)) if (int(i), k, y) not in out]
                if not free: continue
                y = min(free, key=lambda y: abs(y + .5 - t * bays))
                sc += abs(y + .5 - t * bays) * 2.5
                if best is None or sc < best[0]: best = (sc, int(i), k, y)
            if best and best[0] < 12: break
        if best is None or best[0] > 55: st_['sin fachada'] += 1; continue
        _, i, k, y = best; nm = n.lower()
        if any(v[1].lower() == nm and u[0] == i for u, v in out.items()): st_['repetido'] += 1; continue
        cat = CAT.get(c, 2)
        if re.search(r'gela|ice ?cream|helad', nm): cat = 1
        if re.search(r'forn|panad|pastis|pastel|bakery', nm): cat = 4
        out[(i, k, y)] = (cat, n); st_['ok'] += 1; st_['generico' if reg else 'nombre'] += 1
    print(st_); return out

u = gzip.decompress(open('data/look.bin.gz', 'rb').read()); N0, S0, nl0 = struct.unpack('<III', u[:12])
assert N0 == N, f'el mapa cambio: {N0} edificios en look, {N} en map'
sh = tiendas(); ks = sorted(sh); nm = '\n'.join(sh[k][1] for k in ks).encode()
roofs = u[12:12 + 4 * N]
b = struct.pack('<III', N, len(ks), len(nm)) + roofs + np.array([k[0] for k in ks], '<u4').tobytes() + bytes(k[1] for k in ks) + bytes(k[2] for k in ks) + bytes(sh[k][0] for k in ks) + nm
open('data/look.bin.gz', 'wb').write(gzip.compress(b, 9)); print('comercios antes', S0, 'ahora', len(ks), 'bytes', len(gzip.compress(b, 9)))
