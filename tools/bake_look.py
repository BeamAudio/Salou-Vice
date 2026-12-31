# Aspecto real de cada edificio: color y tipo de cubierta (ortofoto ICGC 2025, CC BY 4.0) y comercios a pie de calle (Overture Places)
# uso: python3 tools/bake_look.py <carpeta con teselas UTM de 1024 m a 0,5 m/px>  -> data/look.bin.gz
import sys,os,math,json,gzip,struct,re,collections,numpy as np,pyarrow.parquet as pq,multiprocessing as mp
from PIL import Image,ImageDraw
from shapely.geometry import Polygon,Point,LineString; from shapely import STRtree
D=sys.argv[1] if len(sys.argv)>1 else ''; LAT0,LON0=41.0765,1.14; KX=111320*math.cos(math.radians(LAT0)); KY=111132
def utm(la,lo):
    a=6378137;f=1/298.257222101;e2=f*(2-f);k=.9996;p=np.radians(la);l=np.radians(lo-3);n=a/np.sqrt(1-e2*np.sin(p)**2);t=np.tan(p)**2;c=e2/(1-e2)*np.cos(p)**2;A=l*np.cos(p)
    M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*np.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*np.sin(4*p)-35*e2**3/3072*np.sin(6*p))
    return k*n*(A+(1-t+c)*A**3/6)+500000,k*(M+n*np.tan(p)*(A*A/2+(5-t+9*c+4*c*c)*A**4/24))
def load():
    raw=gzip.open('data/map.bin.gz').read(); jl=struct.unpack('<I',raw[:4])[0]; M=json.loads(raw[4:4+jl]); body=raw[4+jl:]
    def polys(n):
        o,l=M['sec'][n]; s=body[o:o+l]; N=struct.unpack('<I',s[:4])[0]; o=8
        a,b,c=[np.frombuffer(s,'<u2',N,o+2*N*k) for k in range(3)]; o+=6*N; st=np.frombuffer(s,'<i4',2*N,o).reshape(-1,2); o+=8*N; P=[]
        def rd():
            nonlocal o
            v=sh=0
            while 1:
                q=s[o];o+=1;v|=(q&127)<<sh;sh+=7
                if q<128: return (v>>1)^-(v&1)
        for i in range(N):
            x,z=map(int,st[i]);p=[(x/4,z/4)]
            for j in range(1,c[i]): x+=rd();z+=rd();p.append((x/4,z/4))
            P.append(p)
        return a,b,P
    return M,polys
M,polys=load(); st,hb,P=polys('bld'); N=len(P)
def roof(a):
    k,ids,U=a; f=f'{D}/{k[0]}_{k[1]}.jpg'
    if not os.path.exists(f): return [(i,None) for i in ids]
    im=np.asarray(Image.open(f).convert('RGB')).astype(np.float32); R=[]
    for i,u in zip(ids,U):
        q=np.column_stack(((u[:,0]-k[0]*1024)*2,((k[1]+1)*1024-u[:,1])*2)); c=q.mean(0); q=c+(q-c)*.82
        x0,y0=np.maximum(q.min(0).astype(int)-1,0); x1,y1=np.minimum(q.max(0).astype(int)+2,2048)
        if x1-x0<3 or y1-y0<3: R.append((i,None)); continue
        m=Image.new('L',(int(x1-x0),int(y1-y0)),0); ImageDraw.Draw(m).polygon([(float(v[0]-x0),float(v[1]-y0)) for v in q],fill=1); px=im[y0:y1,x0:x1][np.asarray(m)>0]
        if len(px)<6: R.append((i,None)); continue
        mx=px.max(1); green=(px[:,1]>px[:,0]*1.02)&(px[:,1]>px[:,2]*1.08); lit=px[(mx>95)&~green]
        if len(lit)<max(5,.12*len(px)): R.append((i,None)); continue
        rb=lit[:,0]/np.maximum(lit[:,2],1); teja=((rb>1.32)&(lit[:,0]-lit[:,1]>22)); t=teja.mean()
        c=np.median(lit[teja],0) if t>.5 else np.median(lit[~teja],0) if (~teja).sum()>4 else np.median(lit,0); R.append((i,(c,float(t),float(green.mean()))))
    return R
CAT={'bar':0,'pub':0,'restaurant':0,'casual_eatery':1,'cafe':1,'coffee_shop':1,'fast_food_restaurant':1,'pharmacy_and_drug_store':3,'fashion_and_apparel_store':5,'sporting_goods_store':5,'food_and_beverage_store':6,'convenience_store':6}
OTR={'flowers_and_gifts_store','shopping','personal_or_beauty_service','personal_care_and_beauty_store','electronics_store','hardware_home_and_garden_store','real_estate_service','travel_service','bank_or_credit_union','laundry_service','books_music_and_video_store','toys_and_games_store','animal_and_pet_store','specialty_store','arts_crafts_and_hobby_store','second_hand_store','dance_club','gym','fitness_studio','gaming_venue','dental_clinic','recreational_equipment_rental','rental_service','telecommunications_service','vehicle_parts_store','winery','food_and_drink','music_venue'}
GEN={0:'BAR',1:'CAFETERIA',3:'FARMÀCIA',5:'MODA',6:'ALIMENTACIÓ'}; GO={'flowers_and_gifts_store':'FLORS I REGALS','personal_or_beauty_service':'PERRUQUERIA','personal_care_and_beauty_store':'PERFUMERIA','electronics_store':'ELECTRÒNICA','hardware_home_and_garden_store':'FERRETERIA','real_estate_service':'FINQUES','travel_service':'VIATGES','laundry_service':'BUGADERIA','bank_or_credit_union':'CAIXER'}
# comercios vistos en fotos abiertas hechas a pie en junio de 2023
FOTO=[('Mundo Marino','flowers_and_gifts_store',41.07665,1.13166),('Oriol P.','fashion_and_apparel_store',41.07650,1.13165),('Macson','fashion_and_apparel_store',41.07683,1.13160),('Super Market','food_and_beverage_store',41.07633,1.13169),('Tabacs','shopping',41.07705,1.13175),('Hipertot','shopping',41.07646,1.13090),('La Barata','shopping',41.07660,1.13078)]
def tiendas():
    _,_,E=polys('edg'); seg=[LineString(p) for p in E if len(p)>1 and LineString(p).length>.5]; RT=STRtree(seg); G=[Polygon(p) for p in P]; BT=STRtree(G); out={}; used=collections.Counter()
    pl=pq.read_table('data/place.parquet').to_pylist(); pl+=[dict(basic_category=c,names={'primary':n},operating_status='open',confidence=1.,sources=[dict(dataset='foto')],bbox=dict(xmin=lo,ymin=la)) for n,c,la,lo in FOTO]; pl.sort(key=lambda x:-(x['confidence'] or 0)); st_=collections.Counter()
    for x in pl:
        c=x['basic_category']; n=(x['names'] or {}).get('primary')
        if x['operating_status'] in('permanently_closed','temporarily_closed') or (x['confidence'] or 0)<.5 or not n or not(c in CAT or c in OTR): continue
        reg=all(s['dataset'] in('BrightQuery','Overture') for s in x['sources'])
        if reg: n=GEN.get(CAT.get(c)) or GO.get(c)   # registros de sociedades: rotulo generico, sin nombres de personas
        if reg and (x['confidence']<.85 or not n): continue
        n=re.sub(r'[\U00010000-\U0010ffff\u2190-\u2bff\ufe0f]','',n); n=re.split(r'\s[|\-–·•]\s|\(|,',n)[0]; n=re.sub(r'\b(S\.?L\.?U?|S\.?A\.?|S\.?C\.?P\.?|C\.?B)\.?$','',n.strip(),flags=re.I); n=re.sub(r'\s+',' ',n).strip(' .,-')[:26].strip()
        if len(n)<2 or re.search(r'https?|www|@|\d{6}',n): continue
        b=x['bbox']; p=Point((b['xmin']-LON0)*KX,-(b['ymin']-LAT0)*KY); i=int(BT.nearest(p)); d=G[i].distance(p)
        if d>10: st_['lejos']+=1; continue
        q=P[i]; best=None; cw=G[i].exterior.is_ccw
        for k in range(len(q)):
            a,b_=np.array(q[k]),np.array(q[(k+1)%len(q)]); e=b_-a; L=math.hypot(*e)
            if L<2.8: continue
            m=(a+b_)/2; no=np.array([-e[1],e[0]])/L; w=Point(*(m+no*3)); s=int(RT.nearest(w)); r=seg[s].distance(w)
            if G[i].contains(Point(*(m+no*.4))) or r>16 or any(G[j].contains(Point(*(m+no*1.5))) for j in BT.query(Point(*(m+no*1.5)))): continue
            t=float(np.clip(np.dot([p.x-a[0],p.y-a[1]],e)/L/L,0,.999)); f=a+e*t; bays=max(1,round(L/3.2)); sc=math.hypot(p.x-f[0],p.y-f[1])+r*.35; free=[y for y in range(bays) if (i,k,y) not in out]
            if not free: sc+=30; continue
            y=min(free,key=lambda y:abs(y+.5-t*bays)); 
            if best is None or sc<best[0]: best=(sc,k,y)
        if best is None or best[0]>34: st_['sin fachada']+=1; continue
        if best[1]>255 or best[2]>255: continue
        nm=n.lower()
        if any(v[1].lower()==nm and u[0]==i for u,v in out.items()): st_['repetido']+=1; continue
        cat=CAT.get(c,2); 
        if re.search(r'gela|ice ?cream|helad',nm): cat=1
        if re.search(r'forn|panad|pastis|pastel|bakery',nm): cat=4
        out[(i,best[1],best[2])]=(cat,n); st_['ok']+=1; st_['generico' if reg else 'nombre']+=1
    print(st_); return out
if __name__=='__main__':
    U=[np.column_stack(utm(LAT0-np.array(p)[:,1]/KY,LON0+np.array(p)[:,0]/KX)) for p in P]; T=collections.defaultdict(list)
    for i,u in enumerate(U): c=u.mean(0); T[(int(c[0]//1024),int(c[1]//1024))].append(i)
    ot=np.zeros((N,4),np.uint8)
    with mp.Pool(4) as po:
        sh=po.apply_async(tiendas); 
        for R in po.imap_unordered(roof,[(k,v,[U[i] for i in v]) for k,v in T.items()]):
            for i,r in R:
                if r is None: continue
                c,t,g=r; ot[i,:3]=np.clip(c,1,255).round(); ot[i,3]=int(round(t*200))
        sh=sh.get()
    print('cubiertas medidas',(ot[:,0]>0).sum(),'de',N,'| teja',(ot[:,3]>110).sum()); print(collections.Counter(v[0] for v in sh.values()))
    ks=sorted(sh); nm='\n'.join(sh[k][1] for k in ks).encode(); hd=struct.pack('<III',N,len(ks),len(nm)); ot[:,:3]=ot[:,:3]//4*4
    b=hd+b''.join(ot[:,k].tobytes() for k in range(4))+np.array([k[0] for k in ks],'<u4').tobytes()+bytes(k[1] for k in ks)+bytes(k[2] for k in ks)+bytes(sh[k][0] for k in ks)+nm
    open('data/look.bin.gz','wb').write(gzip.compress(b,9)); print(len(b),os.path.getsize('data/look.bin.gz')); print([ (k,sh[k]) for k in ks if 28640<k[0]<28700][:14])
