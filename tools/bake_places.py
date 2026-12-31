#!/usr/bin/env python3
"""Restaurantes, cafeterias y discotecas reales a data/lugares.json (Overture Places, data/place.parquet).
Las discotecas van elegidas a mano: v=1 si salen en guias o listas de 2026, v=0 si solo constan en los datos abiertos.
Pacha La Pineda NO esta: cerro en 2020-2021 aunque los datos abiertos aun la listen."""
import json, re, math, collections, pyarrow.parquet as pq
LAT0, LON0 = 41.0765, 1.14
XY = lambda lon, lat: (round((lon - LON0) * 83916.68, 1), round(-(lat - LAT0) * 111132, 1))
DISCOS = [  # nombre, lat, lon, v
    ('Tropical Salou', 41.07192, 1.1495, 1), ('Kiss Dance Club', 41.07238, 1.14724, 1), ('Flash Back', 41.07691, 1.14603, 1), ('La Cage', 41.07043, 1.15389, 1),
    ('Enjoy Salou', 41.07307, 1.1503, 1), ('Medusa', 41.06988, 1.15409, 1), ('Nikita', 41.07287, 1.15074, 0), ('Koko Drink', 41.06974, 1.14574, 0),
    ('Discoteca 555', 41.07044, 1.14985, 0), ('Masia Catalana', 41.07026, 1.15296, 0), ('Lotus Club', 41.06714, 1.17683, 0), ('Pk2', 41.07083, 1.17841, 0),
    ('Offidown', 41.06884, 1.06088, 0), ('El Cielo', 41.06563, 1.05449, 0)]
COCINA = [('pizz|italian', 'italiana'), ('chin|asian|japan|sushi|thai|viet|korea|wok', 'asiatica'), ('indian|pakist', 'india'), ('mexic|tex', 'mexicana'), ('seafood|fish|marisc', 'marisco'),
          ('burger|fast_food|american|chicken|kebab|doner|shawarma|turkish', 'rapida'), ('steak|grill|barbecue|bbq|argent', 'brasa'), ('ice_cream|dessert|bakery|pastry|gelat', 'dulce'),
          ('cafe|coffee|breakfast|brunch|tea_', 'cafe'), ('pub|cocktail|wine|beer|lounge|sports_bar|(^|_)bar$', 'bar'), ('.', 'mediterranea')]
def limpia(n):
    n = re.sub(r'[\U00010000-\U0010ffff←-⯿️]', '', n); n = re.split(r'\s[|\-–·•]\s|\(|,', n)[0]
    n = re.sub(r'\b(S\.?L\.?U?|S\.?A\.?|S\.?C\.?P\.?|C\.?B)\.?$', '', n.strip(), flags=re.I); return re.sub(r'\s+', ' ', n).strip(' .,-"<>')[:30].strip()
C = []
for x in pq.read_table('data/place.parquet').to_pylist():
    cat = x['basic_category']; n = (x['names'] or {}).get('primary'); b = x['bbox']; lon, lat = b['xmin'], b['ymin']
    if cat not in ('restaurant', 'bar', 'cafe', 'casual_eatery', 'coffee_shop', 'fast_food_restaurant') or not n: continue
    if not (1.03 < lon < 1.205 and 41.042 < lat < 41.105): continue          # costa: Salou, Cambrils, La Pineda
    if x['operating_status'] in ('permanently_closed', 'temporarily_closed') or (x['confidence'] or 0) < .77: continue
    if all(s['dataset'] in ('BrightQuery', 'Overture') for s in x['sources']): continue   # solo registro de sociedades
    n = limpia(n)
    if len(n) < 3 or re.search(r'https?|www|@|\d{6}|apartament|hotel|camping|parking|supermerc', n, re.I): continue
    tax = ((x.get('taxonomy') or {}).get('primary') or cat)
    tipo = next(v for r, v in COCINA if re.search(r, tax))
    a = (x.get('addresses') or [{}])[0] or {}
    peso = (x['confidence'] or 0) + .1 * bool(x.get('websites')) + .08 * bool(x.get('phones')) + .05 * bool(x.get('socials'))
    C.append((peso, n, tipo, XY(lon, lat), (a.get('freeform') or '')[:40]))
C.sort(key=lambda c: (-c[0], c[1]))
usados, nombres, R = collections.Counter(), set(), []
for peso, n, tipo, (x, z), dire in C:
    celda = (int(x // 90), int(z // 90))
    if usados[celda] >= 4 or n.lower() in nombres or any(math.hypot(x - r[2], z - r[3]) < 7 for r in R): continue
    usados[celda] += 1; nombres.add(n.lower()); R.append([n, tipo, x, z, dire])
    if len(R) >= 420: break
D = [[n, 'disco', *XY(lon, lat), v] for n, lat, lon, v in DISCOS]
json.dump({'comer': R, 'discos': D}, open('data/lugares.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(R), 'sitios para comer;', len(D), 'discotecas;', collections.Counter(r[1] for r in R).most_common())
