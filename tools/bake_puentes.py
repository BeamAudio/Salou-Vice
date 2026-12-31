# Puentes (carretera y tren) de Overture/OSM a data/puentes.json: [mediaAnchura, x0,z0, x1,z1, ...] en metros del juego.
# uso: python3 -I tools/bake_puentes.py
import json, math, pyarrow.parquet as pq
from shapely import from_wkb
from shapely.geometry import LineString
from shapely.ops import substring
XY = lambda lon, lat: ((lon - 1.14) * 83916.68, -(lat - 41.0765) * 111132)
trozos = []
for r in pq.read_table('data/segment.parquet', columns=['subtype', 'class', 'road_flags', 'rail_flags', 'geometry']).to_pylist():
    if r['subtype'] not in ('road', 'rail'): continue
    for f in (r['road_flags'] or []) + (r['rail_flags'] or []):
        if 'is_bridge' not in (f.get('values') or []): continue
        L = LineString([XY(*c[:2]) for c in from_wkb(r['geometry']).coords]); a, b = f.get('between') or [0, 1]
        s = substring(L, a, b, normalized=True)
        if s.geom_type == 'LineString' and s.length > 2: trozos.append([6.5 if r['class'] in ('motorway', 'trunk') else 5.0, list(s.coords)])
# un puente partido en varios tramos se une, para que las alturas salgan de sus dos estribos y no del fondo del barranco
def rumbo(p, q): d = math.dist(p, q) or 1; return ((q[0] - p[0]) / d, (q[1] - p[1]) / d)
def une(A, B):
    for a in (A, A[::-1]):
        for b in (B, B[::-1]):
            if math.dist(a[-1], b[0]) < 1.5:
                u, v = rumbo(a[-2], a[-1]), rumbo(b[0], b[1])
                if u[0] * v[0] + u[1] * v[1] > .9: return a + b[1:]
    return None
i = 0
while i < len(trozos):
    for j in range(i + 1, len(trozos)):
        c = une(trozos[i][1], trozos[j][1])
        if c: trozos[i] = [max(trozos[i][0], trozos[j][0]), c]; del trozos[j]; break
    else: i += 1
out = [[w] + [round(v, 1) for p in P for v in p] for w, P in trozos if any(-9800 < x < 6300 and -10300 < z < 4200 for x, z in P)]
json.dump(out, open('data/puentes.json', 'w'), separators=(',', ':'))
print('puentes', len(out))
