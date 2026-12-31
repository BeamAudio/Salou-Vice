# Detalle de calle real (OpenStreetMap via Overture, ODbL): muros, vallas, setos, papeleras, contenedores, plazas, zonas de juego, aparcamientos... -> data/det.bin.gz
import json,gzip,math,os,collections,numpy as np,pyarrow.parquet as pq
import shapely; from shapely import from_wkb; from shapely.geometry import box,Polygon,LineString
LAT0,LON0=41.0765,1.1400; KX=111320*math.cos(math.radians(LAT0)); KY=111132; WB=box(-9727,-10239,-9728+62*256-1,-10240+56*256-1)
geo=lambda w: shapely.transform(from_wkb(w),lambda a:np.column_stack(((a[:,0]-LON0)*KX,-(a[:,1]-LAT0)*KY)))
def parts(g,t):
    if g.geom_type==t: return [g]
    return [p for q in getattr(g,'geoms',[]) for p in parts(q,t)]
T=lambda n: pq.read_table(f'data/{n}.parquet').to_pylist()
q=lambda v:int(round(v*4))
def enc(c):
    o=[];a=b=0
    for x,z in c: x,z=q(x),q(z); o+=[x-a,z-b]; a,b=x,z
    return o
PT=collections.defaultdict(list); LN=[]; PL=[]
def tags(r): return dict(r['source_tags'] or [])
def num(s,d):
    try: return float(str(s).replace(',','.').split()[0])
    except: return d
PK=dict(waste_basket='bin',bollard='bollard',recycling='recy',fire_hydrant='hydrant',drinking_water='tap',bicycle_parking='bike',toilets='wc',post_box='post_box',vending_machine='vend',information='info',charging_station='charge',give_way='ceda',stop='stop',block='block',jersey_barrier='jersey',bicycle_rental='bici',power_pole='pole',mobile_phone_tower='antenon',street_lamp='lamp',motorcycle_parking='moto',atm='atm',milestone='hito',waste_disposal='cont',viewpoint='mirador')
LK=dict(wall=0,fence=1,hedge=2,retaining_wall=3,jersey_barrier=4,minor_line=6,power_line=7,handrail=5,chain=8,gate=9)
for r in T('infrastructure'):
    c=r['class']; g=geo(r['geometry']); t=tags(r)
    if not g.intersects(WB): continue
    if c=='gate' and g.geom_type=='Point': continue
    if c in PK and (g.geom_type!='LineString'):
        p=g.centroid
        if t.get('indoor')=='yes' or t.get('level','0') not in('0','') or not WB.contains(p): continue
        if c=='toilets' and t.get('access')=='customers': continue
        k=PK[c]
        if k=='info' and t.get('information') in('office','audioguide'): continue
        PT[k]+=[q(p.x),q(p.y)]
    if c in LK and g.geom_type!='Point':
        ls=parts(g,'LineString')+[LineString(p.exterior.coords) for p in parts(g,'Polygon') if c!='hedge']
        for l in ls:
            l=l.simplify(.15)
            if l.length>.8 and WB.contains(l): LN.append([LK[c],int(min(6,num(t.get('height'),0))*10),*enc(l.coords)])
        if c=='hedge': PL+=[(8,p,t) for p in parts(g,'Polygon')]
    if c=='parking_space': PL+=[(0,p,t) for p in parts(g,'Polygon')]
    if c=='parking' and t.get('parking') not in('underground','multi-storey','street_side','lane'): PL+=[(1,p,t) for p in parts(g,'Polygon')]
    if c=='fountain': PL+=[(9,p,t) for p in parts(g,'Polygon')]
for r in T('land_use'):
    c=r['class']; k=dict(playground=2,pedestrian=3,plaza=3,grass=4,garden=5,flowerbed=6,village_green=4,dog_park=7,park=10,traffic_island=11,recreation_ground=10).get(c)
    if k is None: continue
    t=tags(r)
    for p in parts(geo(r['geometry']),'Polygon'): PL.append((k,p,t))
for r in T('water'):
    if r['class'] in('fountain','basin','reflecting_pool') : PL+=[(9,p,tags(r)) for p in parts(geo(r['geometry']),'Polygon') if p.area<3000]
O=[];ct=collections.Counter()
for k,p,t in PL:
    if not WB.contains(p) or p.area<(4 if k in(0,6,8,9) else 12): continue
    p=p.simplify(.12 if p.area<400 else .25)
    if p.geom_type!='Polygon' or not p.is_valid: continue
    sf=t.get('surface',''); s=1 if sf in('grass','grass_paver') else 2 if sf in('sand','dirt','earth','ground','unpaved','compacted','fine_gravel','gravel','pebblestone') else 3 if sf in('asphalt','concrete','paved') else 4 if sf in('paving_stones','sett','cobblestone') else 0
    rings=[p.exterior.coords[:-1]]+[h.coords[:-1] for h in p.interiors if Polygon(h).area>3]
    O.append([k,s,*[enc(x) for x in rings]]); ct[k]+=1
# nombres reales de hoteles, colegios y edificios publicos
import re,importlib.util; sp=importlib.util.spec_from_file_location('look','tools/bake_look.py'); LK_=importlib.util.module_from_spec(sp); sp.loader.exec_module(LK_)
from shapely import STRtree; from shapely.geometry import Point
GB=[Polygon(p) for p in LK_.P]; TB=STRtree(GB); NM={}
def pon(g,n,rad,ok):
    c=[int(i) for i in TB.query(g.buffer(rad)) if GB[i].distance(g)<rad and ok(int(i)) and int(i) not in NM]
    if c: NM[max(c,key=lambda i:LK_.hb[i]*4+GB[i].area*.05-GB[i].distance(g)*6)]=n[:30].strip()
cl=lambda n:re.sub(r'\s+',' ',re.split(r'\s[|\-–·•]\s|\(|,|\*',re.sub(r'[\U00010000-\U0010ffff]','',n))[0]).strip()
for r in T('building'):
    n=(r['names'] or {}).get('primary') if r['names'] else None
    if n and (r['class'] in('hotel','school','hospital','train_station','church','public','civic','supermarket','kindergarten','college') or re.search(r'hotel|apart|resort|residenc|edifici|hostal',n,re.I)): pon(geo(r['geometry']).centroid,cl(n),4,lambda i:GB[i].area>60)
for r in sorted(T('place'),key=lambda r:-(r['confidence'] or 0)):
    n=(r['names'] or {}).get('primary'); 
    if r['basic_category'] not in('hotel','lodging') or not n or (r['confidence'] or 0)<.7 or r['operating_status']=='permanently_closed' or not re.search(r'hotel|resort|suites|apart|hostal|palace|playa|platja|\bh\d',n,re.I) or re.search(r'planta|habitac|\d{3}',n,re.I): continue
    n=cl(n); 
    if len(n)<4 or any(n.lower()==v.lower() for v in NM.values()): continue
    b=r['bbox']; pon(Point((b['xmin']-LON0)*KX,-(b['ymin']-LAT0)*KY),22,n,) if 0 else pon(Point((b['xmin']-LON0)*KX,-(b['ymin']-LAT0)*KY),n,22,lambda i:LK_.st[i] in(1,2) and LK_.hb[i]>=36 and GB[i].area>150)
print('nombres de edificios',len(NM),list(NM.values())[:20])
o=dict(p=PT,l=LN,a=O,n=[x for i,n in sorted(NM.items()) for x in(i,n)]); j=json.dumps(o,separators=(',',':')).encode(); open('data/det.bin.gz','wb').write(gzip.compress(j,9)); print({k:len(v)//2 for k,v in PT.items()},len(LN),dict(ct),len(j),os.path.getsize('data/det.bin.gz'))
