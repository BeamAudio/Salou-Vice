# Trazado real en planta de las montanas rusas (OpenStreetMap via Overture, ODbL) -> src/rusas.json
import pyarrow.parquet as pq,math,json,sys
from shapely import wkb
KX=111320*math.cos(math.radians(41.0765)); f=lambda p:(round((p[0]-1.14)*KX,1),round(-(p[1]-41.0765)*111132,1))
S={}
for r in pq.read_table('data/infrastructure.parquet').to_pylist():
    if r['class']!='roller_coaster': continue
    n=(r['names'] or {}).get('primary') if r['names'] else 'Tomahawk'; g=wkb.loads(r['geometry']); S.setdefault(n or 'Tomahawk',[]).append(dict(p=[f(c) for c in g.coords],t='tunnel' in str(r['source_tags']) or 'covered' in str(r['source_tags'])))
INI={'Shambhala':(1780.7,-1191.2),'Stampida - Blau':(1319.1,-1569.1),'Stampida - Vermell':(1316.9,-1567.7),'Furius Baco':(1358.8,-904.7),'Dragon Khan':(1741.1,-1226.2),'Tomahawk':(1436.5,-1567.9),'El Diablo - Tren de la Mina':(1506.8,-1400.0)}
O={}
for n,L in S.items():
    L=L[:]; c=INI.get(n,L[0]['p'][0]); P=[c]
    while L:
        q=min(L,key=lambda l:math.dist(l['p'][0],P[-1])); 
        if math.dist(q['p'][0],P[-1])>3: print('hueco',n,round(math.dist(q['p'][0],P[-1])),len(L)); break
        L.remove(q); P+=q['p'][1:]
    T=0
    for a,b in zip(P,P[1:]): T+=math.dist(a,b)
    print(n,len(P),'planta m',round(T),'cierre',round(math.dist(P[0],P[-1]),1),'sobran',len(L)); O[n]=P
json.dump({k:[round(v*10) for p in P for v in p] for k,P in O.items()},open('src/rusas.json','w'),separators=(',',':'),ensure_ascii=False)
if len(sys.argv)>1:
    from PIL import Image,ImageDraw
    for n,P in O.items():
        xs=[p[0] for p in P]; zs=[p[1] for p in P]; k=1500/max(max(xs)-min(xs),max(zs)-min(zs)); W=lambda p:((p[0]-min(xs))*k+50,(p[1]-min(zs))*k+50); im=Image.new('RGB',(int((max(xs)-min(xs))*k)+110,int((max(zs)-min(zs))*k)+100),'white'); d=ImageDraw.Draw(im); T=0; nx=0
        for a,b in zip(P,P[1:]):
            d.line([W(a),W(b)],fill=(200,30,30),width=3); l=math.dist(a,b)
            while nx<=T+l and l>0:
                t=(nx-T)/l; q=W((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)); d.ellipse([q[0]-3,q[1]-3,q[0]+3,q[1]+3],fill='blue'); d.text((q[0]+5,q[1]-5),str(nx),fill='black'); nx+=20 if n!='Dragon Khan' else 10
            T+=l
        im.save(sys.argv[1]+'/r_'+n.split()[0]+('2' if 'Verm' in n else '')+'.png')
