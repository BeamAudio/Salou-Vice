#!/usr/bin/env python3
"""TramCamp fase 1 (proyecto, aun sin construir) a data/tram.json.
Trazado: antiguo ferrocarril Cambrils-Vila-seca mas los ramales previstos que ya figuran en los datos (data/segment.parquet).
Nombres de parada: diagrama de la linea en la Viquipedia catalana (13) y Barenys (prensa). La posicion de cada parada es aproximada."""
import json, math, heapq, pyarrow.parquet as pq
from shapely import from_wkb
LAT0, LON0 = 41.0765, 1.14
XY = lambda lon, lat: ((lon - LON0) * 83916.68, -(lat - LAT0) * 111132)
PARADAS = [  # nombre, lat, lon aproximados
    ('Cambrils Nord', 41.0810, 1.0453), ('Cambrils Estació', 41.0693, 1.0565), ('Cambrils Centre', 41.0697, 1.0640), ('Torre de Cambrils', 41.0701, 1.0760),
    ('Vilafortuny', 41.0704, 1.0920), ('Salou Pl. de Venus', 41.0732, 1.1160), ('Salou Pl. del Carrilet', 41.0762, 1.1300), ('Barenys', 41.0793, 1.1400),
    ('Nou Salou', 41.0832, 1.1438), ('Port Aventura', 41.0879, 1.1456), ('Port Halley', 41.0950, 1.1515), ('Vila-seca Universitat', 41.1025, 1.1510),
    ('Vila-seca Pl. dels Països Catalans', 41.1085, 1.1525), ('Vila-seca Estació', 41.1127, 1.1505)]
nodos, ady = [], []
def nodo(p):
    for i, q in enumerate(nodos):
        if math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5: return i
    nodos.append(p); ady.append([]); return len(nodos) - 1
def arista(a, b, peso=1.):
    d = math.hypot(nodos[a][0] - nodos[b][0], nodos[a][1] - nodos[b][1]) * peso; ady[a].append((b, d)); ady[b].append((a, d))
for r in pq.read_table('data/segment.parquet', columns=['subtype', 'class', 'names', 'geometry']).to_pylist():
    if r['subtype'] != 'rail': continue
    nom = (r['names'] or {}).get('primary') or ''
    if not ('Antic' in nom or r['class'] == 'unknown'): continue
    P = [XY(*c[:2]) for c in from_wkb(r['geometry']).coords]
    if not any(-9000 < x < 2500 and -5000 < z < 1500 for x, z in P): continue
    ids = [nodo(p) for p in P]
    for a, b in zip(ids, ids[1:]): arista(a, b)
# huecos entre tramos (desmantelamiento, cruces): se puentean los extremos proximos
extremos = [i for i in range(len(nodos)) if len(ady[i]) == 1]
for i in extremos:
    for j in range(len(nodos)):
        if j != i and all(j != b for b, _ in ady[i]) and math.hypot(nodos[i][0] - nodos[j][0], nodos[i][1] - nodos[j][1]) < 160: arista(i, j, 2.5)
cerca = lambda x, z: min(range(len(nodos)), key=lambda i: math.hypot(nodos[i][0] - x, nodos[i][1] - z))
def camino(a, b):
    D = {a: 0}; V = {}; H = [(0, a)]
    while H:
        d, i = heapq.heappop(H)
        if i == b: break
        if d > D[i]: continue
        for j, w in ady[i]:
            if d + w < D.get(j, 1e18): D[j] = d + w; V[j] = i; heapq.heappush(H, (d + w, j))
    r = [b]
    while r[-1] != a: r.append(V[r[-1]])
    return [nodos[i] for i in r[::-1]]
def pasa_por(puntos):
    R = []
    for a, b in zip(puntos, puntos[1:]):
        c = camino(a, b); R += c if not R else c[1:]
    return R
XYp = [XY(lon, lat) for _, lat, lon in PARADAS]
P = pasa_por([cerca(*XYp[0]), cerca(*XYp[1]), cerca(*XYp[4]), cerca(*XYp[9]), cerca(*XYp[13])])
# remuestreo cada 6 m y suavizado de las esquinas del dibujo (un tranvia no gira en angulo recto)
def remuestrea(P, paso):
    R = [P[0]]; resto = paso
    for a, b in zip(P, P[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1]); s = resto
        while s < L: R.append((a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L)); s += paso
        resto = s - L
    R.append(P[-1]); return R
P = remuestrea(P, 6)
for _ in range(12): P = [P[0]] + [((P[i - 1][0] + 2 * P[i][0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * P[i][1] + P[i + 1][1]) / 4) for i in range(1, len(P) - 1)] + [P[-1]]
S = [0.]
for a, b in zip(P, P[1:]): S.append(S[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
paradas, previo = [], 0
for (nom, _, _), (x, z) in zip(PARADAS, XYp):
    i = min(range(previo, len(P)), key=lambda i: math.hypot(P[i][0] - x, P[i][1] - z)); previo = i
    paradas.append([nom, round(min(max(S[i], 20), S[-1] - 20), 1), round(math.hypot(P[i][0] - x, P[i][1] - z))])
json.dump({'p': [int(round(v * 10)) for q in P for v in q], 'paradas': [p[:2] for p in paradas]}, open('data/tram.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(f'{S[-1] / 1000:.1f} km, {len(P)} puntos');
for n, s, d in paradas: print(f'  {s / 1000:5.2f} km  {n}  (a {d} m del punto aproximado)')
