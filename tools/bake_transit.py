#!/usr/bin/env python3
"""Lineas de bus reales a data/bus.json.
Fuente: GTFS "autobusos interurbans" de la Generalitat de Catalunya.
Uso: bake_transit.py <carpeta con el GTFS descomprimido> [AAAAMMDD] (por defecto un miercoles de junio)"""
import csv, sys, json, math, re, collections
D = sys.argv[1]; DIA = sys.argv[2] if len(sys.argv) > 2 else '20260617'
LAT0, LON0 = 41.0765, 1.14
XY = lambda lon, lat: (round((lon - LON0) * 83916.68, 1), round(-(lat - LAT0) * 111132, 1))
dentro = lambda lon, lat: 1.03 < lon < 1.205 and 41.042 < lat < 41.165
def tabla(n):
    r = csv.reader(open(f'{D}/{n}.txt', encoding='utf-8-sig')); h = [c.strip() for c in next(r)]; return [dict(zip(h, f)) for f in r]
stops = {s['stop_id']: (float(s['stop_lon']), float(s['stop_lat']), s['stop_name'].strip()) for s in tabla('stops')}
routes = {r['route_id']: r for r in tabla('routes')}
activos = {c['service_id'] for c in tabla('calendar_dates') if c['date'] == DIA and c['exception_type'] == '1'}
trips = {t['trip_id']: t for t in tabla('trips') if t['service_id'] in activos}
st = collections.defaultdict(list)
for r in tabla('stop_times'):
    if r['trip_id'] in trips and (r['departure_time'] or r['arrival_time']) and r['stop_id'] in stops:
        h, m, s = map(int, (r['departure_time'] or r['arrival_time']).split(':')); st[r['trip_id']].append((int(r['stop_sequence']), r['stop_id'], h * 60 + m + s / 60))
shapes = collections.defaultdict(list)
for r in tabla('shapes'): shapes[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_pt_lon']), float(r['shape_pt_lat'])))

def simplifica(P, tol):
    if len(P) < 3: return P
    keep = [False] * len(P); keep[0] = keep[-1] = True; pila = [(0, len(P) - 1)]
    while pila:
        a, b = pila.pop(); ax, az = P[a]; bx, bz = P[b]; dx, dz = bx - ax, bz - az; L = dx * dx + dz * dz; mejor, k = tol, None
        for i in range(a + 1, b):
            px, pz = P[i]; u = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / L)) if L else 0; d = math.hypot(px - ax - u * dx, pz - az - u * dz)
            if d > mejor: mejor, k = d, i
        if k is not None: keep[k] = True; pila += [(a, k), (k, b)]
    return [p for p, q in zip(P, keep) if q]

por_ruta = collections.defaultdict(list)
for tid, q in st.items():
    q.sort()
    # tramo contiguo mas largo dentro del mapa
    tramos, t = [], []
    for _, s, m in q:
        if dentro(*stops[s][:2]): t.append((s, m))
        else: tramos.append(t); t = []
    tramos.append(t); t = max(tramos, key=len)
    if len(t) >= 3: por_ruta[trips[tid]['route_id']].append((tid, t))

nombres_paradas, paradas, lineas = {}, [], []
def parada(sid):
    if sid not in nombres_paradas:
        lon, lat, n = stops[sid]; nombres_paradas[sid] = len(paradas); paradas.append([*XY(lon, lat), n])
    return nombres_paradas[sid]

for rid, L in por_ruta.items():
    if len(L) < 4: continue
    grupos = collections.defaultdict(list)
    for tid, t in L: grupos[(t[0][0], t[-1][0])].append((tid, t))
    orden = sorted(grupos.values(), key=lambda g: -len(g) * max(len(t) for _, t in g) ** .5)
    variantes = []
    for g in orden:
        rep = max(g, key=lambda e: len(e[1])); ids = [s for s, _ in rep[1]]
        if len(ids) < 3: continue
        # no repetir recorridos casi iguales
        if any(len(set(ids) & set(v['ids'])) > .8 * len(ids) and ids[0] == v['ids'][0] for v in variantes): continue
        forma = sorted(shapes.get(trips[rep[0]]['shape_id'], []))
        if len(forma) < 2: continue
        F = [XY(lon, lat) for _, lon, lat in forma]
        # indice de la forma donde cae cada parada, avanzando siempre
        idx, i = [], 0
        for s in ids:
            px, pz = XY(*stops[s][:2]); mejor, k = 1e9, i
            for j in range(i, len(F)):
                d = math.hypot(F[j][0] - px, F[j][1] - pz)
                if d < mejor: mejor, k = d, j
                elif mejor < 60 and d > mejor + 250: break
            idx.append(k); i = k
        if idx[-1] - idx[0] < 2: continue
        P = F[idx[0]:idx[-1] + 1]; P = simplifica(P, 4)
        t0 = rep[1][0][1]
        salidas = sorted({round(t[0][1]) for _, t in g})
        variantes.append({'ids': ids, 's': [parada(s) for s in ids], 't': [round(m - t0, 1) for _, m in rep[1]], 'd': salidas,
                          'p': [int(round(v * 10)) for p in P for v in p]})
        if len(variantes) == 2: break
    if not variantes: continue
    r = routes[rid]; largo = re.sub(r'\s+', ' ', r['route_long_name']).strip(); m = re.match(r'\(([A-Za-z]{1,2}\d+)\)\s*(.*)', largo)
    ref, nombre = (m.group(1), m.group(2)) if m else (re.sub(r'^L0*', 'L', r['route_short_name']), largo)
    for v in variantes: del v['ids']
    lineas.append({'ref': ref, 'n': nombre, 'v': variantes, 'viajes': len(L)})

lineas.sort(key=lambda l: -l['viajes'])
json.dump({'dia': f'{DIA[6:]}-{DIA[4:6]}-{DIA[:4]}', 'paradas': paradas, 'lineas': lineas}, open('data/bus.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(lineas), 'lineas,', len(paradas), 'paradas,', sum(len(v['d']) for l in lineas for v in l['v']), 'salidas')
for l in lineas: print(f"  {l['ref']:6} {l['n'][:60]:60} viajes {l['viajes']:3} paradas {[len(v['s']) for v in l['v']]}")
