# Convierte los datos abiertos (Overture/OSM + relieve AWS Terrain) en un binario compacto para el juego
import pyarrow.parquet as pq, numpy as np, json, struct, gzip, math, io, os, requests, collections
import concurrent.futures as cf
from shapely import from_wkb, STRtree, Point, box
from shapely.geometry import Polygon
from shapely.ops import transform as shp_tr
from PIL import Image, ImageDraw
from scipy import ndimage as nd
LAT0,LON0=41.0765,1.1400
KX=111320*math.cos(math.radians(LAT0)); KY=111132
def P(lon,lat): return ((lon-LON0)*KX,-(lat-LAT0)*KY)
X0,Z0=-9728,-10240   # esquina NO del mundo
NCX,NCZ=62,56; CH=256
W,H=NCX*CH,NCZ*CH
def T(n): return pq.read_table(f'data/{n}.parquet').to_pylist()
def geo(w): 
    import shapely
    return shapely.transform(from_wkb(w),lambda a:np.column_stack(((a[:,0]-LON0)*KX,-(a[:,1]-LAT0)*KY)))
def polys(g):
    if g.geom_type=='Polygon': return [g]
    if g.geom_type in('MultiPolygon','GeometryCollection'): return [p for q in g.geoms for p in polys(q)]
    return []
def lines(g):
    if g.geom_type=='LineString': return [g]
    if g.geom_type in('MultiLineString','GeometryCollection'): return [p for q in g.geoms for p in lines(q)]
    return []
WB=box(X0,Z0,X0+W,Z0+H)
data={n:T(n) for n in['water','land','land_use','infrastructure','segment','building']}
for n in data:
    for r in data[n]: r['g']=geo(r['geometry'])
print('leido')
# ---------- raster de suelo a 4 m
R=4; rw,rh=W//R,H//R
im=Image.new('L',(rw,rh),0); D=ImageDraw.Draw(im)
def fill(g,c,d=D):
    for p in polys(g):
        if not p.intersects(WB): continue
        d.polygon([((x-X0)/R,(z-Z0)/R) for x,z in p.exterior.coords],fill=c)
        if len(p.interiors) and d is not D: 
            for h in p.interiors: d.polygon([((x-X0)/R,(z-Z0)/R) for x,z in h.coords],fill=0)
C=dict(farmland=4,meadow=4,farmyard=4,vineyard=5,orchard=5,allotments=5,industrial=6,works=6,railway=8,quarry=8,commercial=7,retail=7,plaza=7,pedestrian=7,
 park=2,grass=2,garden=2,village_green=2,playground=1,golf_course=10,rough=10,fairway=11,green=11,tee=11,driving_range=11,bunker=1,pitch=11,cemetery=2,camp_site=2,recreation_ground=2,flowerbed=2,dog_park=2,greenfield=4,brownfield=4,construction=4,residential=0,theme_park=2,track=1,water_hazard=9)
lu=sorted(data['land_use'],key=lambda r:-r['g'].area)
for r in lu:
    if r['class'] in('residential','industrial','works','farmland','orchard','meadow','theme_park','golf_course'):
        if r['class'] in C: fill(r['g'],C[r['class']])
for r in data['land']:
    c={'forest':3,'wood':3,'scrub':12,'heath':12,'grassland':4,'wetland':12,'bare_rock':8,'shingle':8,'rock':8}.get(r['class'])
    if c: fill(r['g'],c)
for r in lu:
    if r['class'] in C and r['class'] not in('residential','industrial','works','farmland','orchard','meadow','theme_park','golf_course'): fill(r['g'],C[r['class']])
air=[]
for r in data['infrastructure']:
    if r['subtype']=='airport': air.append(r); print('aeropuerto',r['class'],r['g'].geom_type,round(r['g'].area),round(r['g'].length)) if r['class'] not in('helipad','taxiway','gate') else 0
    if r['class']=='parking': fill(r['g'],6)
for r in air:
    if 'airport' in(r['class'] or '') or r['class'] in('airport','aerodrome'): fill(r['g'],13)
for r in air:
    if r['class'] in('apron',): fill(r['g'],7)
for r in data['land']:
    if r['class'] in('beach','sand'): fill(r['g'],1)
sea=Image.new('L',(rw,rh),0); SD=ImageDraw.Draw(sea)
for r in data['water']:
    if r['subtype']=='ocean':
        print('oceano',r['g'].geom_type,r['g'].bounds)
        for p in polys(r['g'].intersection(WB)): fill(p,1,SD)
    elif r['subtype'] in('water','pond','reservoir','lake','river') : fill(r['g'],9)
sea=np.array(sea)>0; cls=np.array(im)
print('mar %',sea.mean())
# ---------- relieve
z=13;n=2**z
tx=lambda lon:(lon+180)/360*n
ty=lambda lat:(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
lonA,lonB=LON0+X0/KX,LON0+(X0+W)/KX; latA,latB=LAT0-Z0/KY,LAT0-(Z0+H)/KY
xa,xb=int(tx(lonA)),int(tx(lonB)); ya,yb=int(ty(latA)),int(ty(latB))
M=np.zeros(((yb-ya+1)*256,(xb-xa+1)*256),np.float32)
def tile(k):
    x,y=k; f=f'data/t_{z}_{x}_{y}.png'
    if not os.path.exists(f): open(f,'wb').write(requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',timeout=60).content)
    a=np.array(Image.open(f).convert('RGB')).astype(np.float32); return x,y,a[...,0]*256+a[...,1]+a[...,2]/256-32768
with cf.ThreadPoolExecutor(8) as ex:
    for x,y,a in ex.map(tile,[(x,y) for x in range(xa,xb+1) for y in range(ya,yb+1)]): M[(y-ya)*256:(y-ya+1)*256,(x-xa)*256:(x-xa+1)*256]=a
G=16; gw,gh=W//G+1,H//G+1
gx=X0+np.arange(gw)*G; gz=Z0+np.arange(gh)*G
px=np.array([tx(LON0+x/KX) for x in gx])*256-xa*256-.5; py=np.array([ty(LAT0-v/KY) for v in gz])*256-ya*256-.5
dem=nd.map_coordinates(M,np.meshgrid(py,px,indexing='ij'),order=1,mode='nearest')
dem=nd.gaussian_filter(nd.median_filter(dem,5),2.2)
sd=nd.distance_transform_edt(~sea)*R-nd.distance_transform_edt(sea)*R
ii=np.clip((np.arange(gh)*G//R),0,rh-1); jj=np.clip((np.arange(gw)*G//R),0,rw-1)
s=sd[np.ix_(ii,jj)]
beach=nd.binary_dilation(cls==1,iterations=6)[np.ix_(ii,jj)]
land=np.where(beach,np.minimum(np.maximum(dem,1.2),.15+np.maximum(s,0)*.035),np.maximum(np.minimum(np.maximum(dem,1.7),1.5+np.maximum(s,0)*.55),1.5))
hh=np.where(s>0,land,np.maximum(-.25+s*.05,-9))
# suelo firme bajo calles y edificios junto al mar
firm=Image.new('L',(rw,rh),0);FD=ImageDraw.Draw(firm)
for b in data['building']: fill(b['g'],1,FD)
for b in data['segment']:
    if b['subtype']!='road': continue
    for l in lines(b['g']): FD.line([((x-X0)/R,(q-Z0)/R) for x,q in l.coords],fill=1,width=2)
F=nd.binary_dilation(np.array(firm)>0,iterations=4)[np.ix_(ii,jj)]&(s>-40)
hh=np.where(F,np.maximum(hh,1.35),hh)
print('altura max',hh.max(), 'Cap Salou', hh[int((3000-Z0)/G)-20:,:].max())
cls[(sea)&(cls!=7)]=1; 
# ---------- calles -> grafo
WID=dict(motorway=10,trunk=9,primary=9.5,secondary=8,tertiary=7.5,residential=6.4,unclassified=6,living_street=5.4,service=4,unknown=4,track=3,pedestrian=5,footway=2,cycleway=2.2,path=1.6,steps=2.2)
CLS=list(WID)+['rail']
names=[''];nix={'':0}
use=collections.Counter()
seg=[r for r in data['segment'] if r['subtype'] in('road','rail') and not any('is_tunnel' in (f['values'] or []) for f in (r['road_flags'] or [])+(r['rail_flags'] or []))]
for r in seg:
    for c in r['connectors'] or []: use[c['connector_id']]+=1
nodes={};nxy=[];edges=[]
def node(cid,x,y):
    if cid not in nodes: nodes[cid]=len(nxy); nxy.append((x,y))
    return nodes[cid]
for r in seg:
    g=r['g']
    if g.geom_type!='LineString' or not g.intersects(WB): continue
    c='rail' if r['subtype']=='rail' else r['class']
    if c not in CLS: continue
    if c=='rail' and r['class']=='unknown': continue
    nm=((r['names'] or {}).get('primary') or '') if r['names'] else ''
    if nm not in nix: nix[nm]=len(names); names.append(nm)
    ow=0
    for a in r['access_restrictions'] or []:
        w=a.get('when') or {}
        if a['access_type']=='denied' and w.get('heading')=='backward' and not w.get('mode') and not w.get('using') : ow=1
        if a['access_type']=='denied' and w.get('heading')=='forward' and not w.get('mode') and not w.get('using'): ow=2
    cs=sorted([c2 for c2 in r['connectors'] or [] if use[c2['connector_id']]>1 or c2['at'] in(0,1)],key=lambda q:q['at'])
    L=g.length; co=np.array(g.coords)
    if L<.5 or len(cs)<2: continue
    cum=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(co,axis=0).T))])
    for a,b in zip(cs,cs[1:]):
        da,db=a['at']*cum[-1],b['at']*cum[-1]
        if db-da<.3: continue
        pa,pb=g.interpolate(da),g.interpolate(db)
        pts=[(pa.x,pa.y)]+[tuple(co[i]) for i in range(len(co)) if da+.3<cum[i]<db-.3]+[(pb.x,pb.y)]
        from shapely.geometry import LineString
        pts=list(LineString(pts).simplify(.25).coords)
        if ow==2: pts=pts[::-1]; a,b=b,a
        # conserva el orden a->b
        na=node(a['connector_id'],*pts[0]); nb=node(b['connector_id'],*pts[-1])
        if ow==2: a,b=b,a
        br=any('is_bridge' in (f['values'] or []) for f in (r['road_flags'] or []))
        edges.append((na,nb,CLS.index(c),1 if ow else 0,nix[nm],pts))
print('nodos',len(nxy),'tramos',len(edges),'nombres',len(names))
# ---------- edificios
B=[]
known=[];kf=[]
for b in data['building']:
    f=b['num_floors'] or (b['height'] and max(1,round(b['height']/3.1)))
    if f and f>0: c=b['g'].centroid; known.append((c.x,c.y,math.sqrt(b['g'].area)));kf.append(min(f,30))
from scipy.spatial import cKDTree
K=cKDTree(np.array(known)*[1,1,6]); kf=np.array(kf)
S_HOUSE,S_APT,S_HOTEL,S_OLD,S_IND,S_SHOP,S_TANK,S_CIVIC,S_GLASS=range(9)
def coast(x,z):
    i=int((z-Z0)/R);j=int((x-X0)/R); return sd[min(max(i,0),rh-1),min(max(j,0),rw-1)]
OLD=[(-6770,1000,420),(-120,-120,1),(1000,-3900,450),(-2800,-8800,900)]
rr=np.random.RandomState(7); nb=0
for b in data['building']:
    if b['is_underground']: continue
    for p in polys(b['g']):
        if not WB.contains(p) or p.area<7: continue
        p=p.simplify(.35)
        if p.geom_type!='Polygon' or p.area<7: continue
        co=list(p.exterior.coords)[:-1]
        if p.exterior.is_ccw: co=co[::-1]
        if len(co)<3 or len(co)>250: continue
        c=p.centroid;A=p.area; k=b['class']; nm=((b['names'] or {}).get('primary') or '').lower() if b['names'] else ''
        f=b['num_floors'] or (b['height'] and max(1,round(b['height']/3.1)))
        if not f: f=int(np.median(kf[K.query((c.x,c.y,math.sqrt(A)*6),k=5)[1]])) 
        f=min(max(f,1),30); h=b['height'] if b['height'] and not b['num_floors'] else f*3.05+.4
        cl=cls[min(int((c.y-Z0)/R),rh-1),min(int((c.x-X0)/R),rw-1)]
        if k in('roof','carport'): continue
        if k=='storage_tank': st=S_TANK
        elif k in('industrial','warehouse','hangar','greenhouse','farm_auxiliary') or cl==6 and f<=2 and A>300: st=S_IND; h=max(h,5) if A>200 else h
        elif k in('school','kindergarten','public','civic','hospital','church','university','train_station'): st=S_CIVIC
        elif k in('hotel',) or 'hotel' in nm or (f>=6 and A>550 and coast(c.x,c.y)<900): st=S_HOTEL
        elif k in('retail','supermarket','commercial') or (f<=1 and A>450): st=S_SHOP
        elif f>=4: st=S_APT
        elif f==3 and A>260: st=S_APT
        elif A<230 and f<=3 and k in('house','detached','semidetached_house','bungalow','terrace',None): st=S_HOUSE if min(math.hypot(c.x-x,c.y-z)/r for x,z,r in OLD)>1 else S_OLD
        else: st=S_APT if f>=2 else S_HOUSE
        if k=='church': h=max(h,11)
        B.append((c.x,c.y,st,min(int(h*4),1023),co))
# depositos de infraestructura
for r in data['infrastructure']:
    if r['class']=='storage_tank':
        for p in polys(r['g']):
            if WB.contains(p) and p.area>20:
                p=p.simplify(.8); co=list(p.exterior.coords)[:-1]; co=co[::-1] if p.exterior.is_ccw else co; c=p.centroid; B.append((c.x,c.y,S_TANK,int(min(14,4+math.sqrt(p.area)*.35)*4),co))
B.sort(key=lambda b:(int((b[1]-Z0)//CH),int((b[0]-X0)//CH)))
print('edificios',len(B),collections.Counter(b[2] for b in B),'max alt',max(b[3] for b in B)/4)
# ---------- puntos y poligonos extra
PT=[]; add=lambda t,g,a=0:PT.append((t,*g.centroid.coords[0],a)) if WB.contains(g.centroid) else 0
for r in data['land']:
    if r['class']=='tree':
        tg=dict(r['source_tags'] or []); s_=json.dumps(tg).lower()
        add(1 if any(q in s_ for q in('palm','phoenix','washingtonia','arec')) else 2 if 'pin' in s_ or 'needle' in s_ else 0,r['g'])
    if r['class']=='tree_row':
        for l in lines(r['g']):
            for d in np.arange(0,l.length,8): add(1,l.interpolate(d))
IP=dict(crossing=3,traffic_signals=4,bus_stop=5,bench=6,street_lamp=7,fountain=8,artwork=9,lighthouse=10,helipad=11,power_tower=12)
for r in data['infrastructure']:
    if r['class'] in IP: add(IP[r['class']],r['g'])
PG=[]
for r in data['water']:
    if r['class']=='swimming_pool': PG+=[(0,p) for p in polys(r['g'])]
def buf(r,w): return r['g'] if polys(r['g']) else r['g'].buffer(w,cap_style=2,join_style=2)
rail=[]
for r in data['infrastructure']:
    c=r['class']
    if c=='pier': PG+=[(1,p) for p in polys(buf(r,1.6))]
    if c in('breakwater','groyne'): PG+=[(2,p) for p in polys(buf(r,5))]
    if c=='runway': PG+=[(3,p) for p in polys(buf(r,22))]; print('pista',r['g'].geom_type,r['g'].bounds,r['names'] and r['names']['primary'])
    if c=='taxiway': PG+=[(4,p) for p in polys(buf(r,8))]
    if c=='apron': PG+=[(5,p) for p in polys(r['g'])]
    if c=='helipad': PG+=[(6,p) for p in polys(buf(r,7) if r['g'].geom_type!='Point' else r['g'].buffer(8))]
    if c=='roller_coaster': rail+=[l for l in lines(r['g'])]+[l for p in polys(r['g']) for l in [p.exterior]]
for r in data['land_use']:
    if r['class']=='pitch' and r['g'].area>150: PG+=[(7,p) for p in polys(r['g'])]
    if r['class'] in('marina','theme_park','water_park'): print(r['class'],r['names'] and r['names']['primary'],r['g'].centroid)
PG=[(t,p.simplify(.4)) for t,p in PG if WB.contains(p) and p.area>6]
PG=[(t,p) for t,p in PG if p.geom_type=='Polygon' and len(p.exterior.coords)<300]
rail=[l.simplify(.4) for l in rail if WB.contains(l) and l.length>40]
print('puntos',collections.Counter(p[0] for p in PT),'poligonos',collections.Counter(t for t,_ in PG),'coasters',len(rail),sum(l.length for l in rail))
# ---------- escritura
q=lambda v:int(round(v*4))
def enc(pts):
    o=[];x0,z0=q(pts[0][0]),q(pts[0][1]);o.append((x0,z0))
    for x,z in pts[1:]: x,z=q(x),q(z); o.append((x-x0,z-z0)); x0,z0=x,z
    return o
sec={}
def pack_polys(items): # [(meta16a,meta16b,pts)] -> cabecera separada por canales para que gzip rinda
    a=np.array([i[0] for i in items],'<u2');b=np.array([i[1] for i in items],'<u2');n_=np.array([len(i[2]) for i in items],'<u2')
    st=[];dd=[]
    for i in items: e=enc(i[2]); st.append(e[0]); dd+=e[1:]
    dd=np.array(dd); 
    # deltas largos: varint zigzag
    zz=((dd<<1)^(dd>>31)).ravel(); out=bytearray()
    for v in zz.tolist():
        while v>127: out.append(v&127|128); v>>=7
        out.append(v)
    return struct.pack('<II',len(items),len(out))+a.tobytes()+b.tobytes()+n_.tobytes()+np.array(st,'<i4').tobytes()+bytes(out)
sec['bld']=pack_polys([(b[2],b[3],b[4]) for b in B])
sec['edg']=pack_polys([(e[2]|e[3]<<8,e[4],e[5]) for e in edges])
sec['edn']=np.array([(e[0],e[1]) for e in edges],'<u4').tobytes()
sec['pol']=pack_polys([(t,0,list(p.exterior.coords)[:-1]) for t,p in PG])
sec['rco']=pack_polys([(0,0,list(l.coords)) for l in rail])
sec['pts']=np.array([(p[0],0,0) for p in PT],'u1')[:,0].tobytes(); 
while len(sec['pts'])%4: sec['pts']+=b'\0'
sec['pxy']=np.array([(q(p[1]),q(p[2])) for p in PT],'<i4').tobytes()
hq=np.round(hh*20).astype(np.int32); dl=np.diff(hq,axis=1,prepend=0).astype('<i2')
sec['hgt']=dl.view('u1').reshape(-1,2).T.tobytes()
sec['cls']=cls.astype('u1').tobytes()
sec['nam']='\n'.join(names).encode()
hd=dict(X0=X0,Z0=Z0,NCX=NCX,NCZ=NCZ,CH=CH,gw=gw,gh=gh,G=G,rw=rw,rh=rh,R=R,npts=len(PT),nnod=len(nxy),cls=CLS,wid=list(WID.values())+[3],lat0=LAT0,lon0=LON0,kx=KX,ky=KY,sec={})
o=0;body=b''
for k,v in sec.items():
    while len(body)%4: body+=b'\0'
    hd['sec'][k]=[len(body),len(v)]; body+=v; print(k,len(v),len(gzip.compress(v,9)))
j=json.dumps(hd).encode(); j+=b' '*(-len(j)%4)
raw=struct.pack('<I',len(j))+j+body
open('data/map.bin.gz','wb').write(gzip.compress(raw,9)); print('TOTAL',len(raw),os.path.getsize('data/map.bin.gz'))
# vista previa
pv=np.zeros((rh,rw,3),np.uint8); pal=np.array([[205,198,185],[238,220,170],[120,170,90],[70,120,60],[190,180,120],[150,165,95],[150,150,155],[215,205,190],[150,140,130],[70,130,170],[130,175,90],[110,190,90],[140,150,90],[150,175,110]]);pv=pal[cls].astype(np.uint8); pv[sea]=[40,120,170]
i2=Image.fromarray(pv);d=ImageDraw.Draw(i2)
for e in edges: d.line([((x-X0)/R,(z_-Z0)/R) for x,z_ in e[5]],fill=(60,60,60) if e[2]<8 else (180,160,140))
for b in B: d.polygon([((x-X0)/R,(z_-Z0)/R) for x,z_ in b[4]],fill=[(230,120,80),(250,160,60),(240,60,90),(180,90,60),(120,120,180),(90,170,200),(200,200,200),(150,90,200),(0,0,0)][b[2]])
i2.save('data/preview.png'); i2.resize((rw//3,rh//3),Image.LANCZOS).save('data/preview_s.png')
