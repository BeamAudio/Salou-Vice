# Teselas PNOA (IGN, CC BY 4.0) de las zonas con mas edificios, para la version que no puede descargar nada
import json,base64,io,math,subprocess,sys,re,concurrent.futures as cf,pyarrow.parquet as pq
from PIL import Image
from collections import Counter
LIM=float(sys.argv[1])*1e6; Z=17; n=2**Z; LA0,LO0=41.0765,1.14; KX=111320*math.cos(math.radians(LA0)); KY=111132; X0,Z0=-9728,-10240
bb=pq.read_table('data/building.parquet',columns=['bbox'])['bbox'].to_pylist(); C=Counter()
for b in bb:
    x=((b['xmin']+b['xmax'])/2-LO0)*KX; z=-((b['ymin']+b['ymax'])/2-LA0)*KY; C[(int((x-X0)//256),int((z-Z0)//256))]+=1
def sc(c):  # primero la costa turistica, luego densidad
    x=X0+c[0]*256+128; z=Z0+c[1]*256+128
    s=sum(C[(c[0]+i,c[1]+j)] for i in(-1,0,1) for j in(-1,0,1)); d=math.hypot(x+900,z)
    return s/9*(1.6 if d<2600 else 1)+(1000 if d<900 else 0)
tx=lambda x:(LO0+x/KX+180)/360*n; ty=lambda z:(1-math.asinh(math.tan(math.radians(LA0-z/KY)))/math.pi)/2*n
def get(t):
    u=f'https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&format=image/jpeg&TileMatrix={Z}&TileRow={t[1]}&TileCol={t[0]}'
    r=subprocess.run(['curl','-s','-f','--retry','3','-m','40',u],capture_output=True).stdout
    if not r: return t,None
    o=io.BytesIO(); Image.open(io.BytesIO(r)).convert('RGB').save(o,'JPEG',quality=48,optimize=True); return t,base64.b64encode(o.getvalue()).decode()
out={}; tot=0; ch=0; order=sorted((c for c in C if C[c]>3),key=sc,reverse=True)
with cf.ThreadPoolExecutor(8) as ex:
    for k in range(0,len(order),12):
        need=set()
        for a,b in order[k:k+12]:
            x=X0+a*256-48; z=Z0+b*256-48
            need|={(i,j) for i in range(int(tx(x)),int(tx(x+352))+1) for j in range(int(ty(z)),int(ty(z+352))+1)}
        for t,d in ex.map(get,[t for t in need if f'{t[0]}/{t[1]}' not in out]):
            if d: out[f'{t[0]}/{t[1]}']=d; tot+=len(d)
        ch+=12
        if tot>LIM: break
json.dump(out,open('data/tiles.json','w')); print('teselas',len(out),'MB',tot/1e6,'zonas de 256 m',ch,'de',len(order))
