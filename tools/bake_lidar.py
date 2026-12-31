# Volumen real de cada edificio con el LiDAR ICGC 2021-2023 (modelos de alturas a 1 m, CC BY 4.0): parte cada planta en
# cuerpos de altura distinta (fincas, aticos retranqueados, patios), mide la cornisa y la pendiente del tejado.
# uso: python3 tools/bake_lidar.py <carpeta de lid.py con las teselas>   -> reescribe data/map.bin.gz (guarda el original en data/map_osm.bin.gz)
import sys,os,math,json,gzip,struct,shutil,collections,time,warnings,numpy as np,multiprocessing as mp; warnings.filterwarnings('ignore')
LD=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else '.'); ORT=sys.argv[2] if len(sys.argv)>2 else ''; sys.argv=['x']; sys.path.insert(0,LD)
if not os.path.exists('data/map_osm.bin.gz'): shutil.copy('data/map.bin.gz','data/map_osm.bin.gz')
src=open('tools/bake_look.py').read().split('def roof(a)')[0].replace("data/map.bin.gz","data/map_osm.bin.gz"); exec(src)
from shapely import contains_xy,STRtree as ST,make_valid; from shapely.geometry import Polygon,LineString,Point,MultiPolygon; from shapely.ops import unary_union,split
from scipy import ndimage as nd
HIT=set(json.load(open('/dev/stdin'))) if False else set()
import re
for m in re.finditer(r"\bb: \[([\d, ]*)\]",open('src/hitos.js').read()): HIT|={int(v) for v in m.group(1).split(',') if v.strip()}
_c={}
def T(l,i,j):
    k=(l,i,j)
    if k not in _c:
        if len(_c)>60: _c.clear()
        f=f'{LD}/t/{l}_512_{i}_{j}.npy'; _c[k]=np.load(f) if os.path.exists(f) else None
    return _c[k]
def samp(l,E,Nn):
    r=np.full(E.shape,np.nan,np.float32); I,J=(E//512).astype(int),(Nn//512).astype(int)
    for i,j in set(zip(I.ravel().tolist(),J.ravel().tolist())):
        t=T(l,i,j)
        if t is None: continue
        k=(I==i)&(J==j); r[k]=t[(512*(j+1)-Nn[k]).astype(int).clip(0,511),(E[k]-512*i).astype(int).clip(0,511)]
    return r
def en(x,z): return utm(LAT0-np.asarray(z,float)/M['ky'],M['lon0']+np.asarray(x,float)/M['kx'])
def dirs(p):
    q=np.array(p); d=np.roll(q,-1,0)-q; l=np.hypot(*d.T); a=np.arctan2(d[:,1],d[:,0])%(math.pi/2); H=np.zeros(90)
    for x,w in zip(a,l): H[int(x/(math.pi/2)*90)%90]+=w
    H=H+.6*(np.roll(H,1)+np.roll(H,-1)); R=[]
    for _ in range(3):
        k=int(H.argmax())
        if H[k]<.16*l.sum(): break
        w=np.array([w if min(abs(x-(k+.5)*math.pi/180),math.pi/2-abs(x-(k+.5)*math.pi/180))<.045 else 0 for x,w in zip(a,l)]); 
        if w.sum()<=0: break
        c=np.angle((np.exp(4j*a)*w).sum())/4; R.append(c%(math.pi/2))
        for t in range(-6,7): H[(k+t)%90]=0
    return R or [0.]
def solo_edif(E,Nn):   # altura solo de construccion; NaN bajo los arboles
    h=samp('alt',E,Nn); v=samp('veg',E,Nn); return np.where((v>1.2)&(np.abs(v-h)<.8),np.nan,h)
def grupos():          # edificios que se tocan se mueven juntos
    G=[Polygon(p) for p in P]; tr=ST(G); f=list(range(N))
    def r(i):
        while f[i]!=i: f[i]=f[f[i]]; i=f[i]
        return i
    for i,j in tr.query(G,predicate='dwithin',distance=.35).T.tolist():
        if i<j: f[r(i)]=r(j)
    D=collections.defaultdict(list)
    for i in range(N): D[r(i)].append(i)
    return [v for v in D.values() if not any(i in HIT for i in v)]
def alinea(g):         # desfase planta-LiDAR de un grupo: el que mejor separa el dentro del fuera
    Q=[P[i] for i in g if st[i]!=6]
    if not Q: return g,0,0,0,0
    I=[];O=[]; U=[Polygon(p).buffer(0) for p in Q]
    for p,u in zip(Q,U):
        q=np.array(p); d=np.roll(q,-1,0)-q; l=np.hypot(*d.T); s=-1 if Polygon(p).exterior.is_ccw else 1
        for a,e,L in zip(q,d,l):
            if L<.8: continue
            n=max(1,int(L/1.3)); t=(np.arange(n)+.5)/n; no=np.array([-e[1],e[0]])/L*s; m=a+e*t[:,None]; I.append(m-no*1.2); O.append(m+no*1.2)
    if not I: return g,0,0,0,0
    I,O=np.vstack(I),np.vstack(O)
    if len(Q)>1:
        k=np.zeros(len(O),bool)
        for u in U: k|=contains_xy(u,O[:,0],O[:,1])
        I,O=I[~k],O[~k]
    if len(I)<6: return g,0,0,0,0
    if len(I)>900: k=np.random.RandomState(1).choice(len(I),900,False); I,O=I[k],O[k]
    memo={}
    def sc(x,z):
        if (x,z) not in memo:
            v=np.clip(solo_edif(*en(I[:,0]+x,I[:,1]+z)),0,4)-np.clip(solo_edif(*en(O[:,0]+x,O[:,1]+z)),0,4); memo[x,z]=(np.nanmean(v) if np.isfinite(v).sum()>.35*len(v) else -1)-.035*math.hypot(x,z)
        return memo[x,z]
    b=max(((x,z) for x in range(-6,7,2) for z in range(-6,7,2)),key=lambda c:sc(*c))
    for h in (1,.5): b=max(((b[0]+x*h,b[1]+z*h) for x in(-1,0,1) for z in(-1,0,1)),key=lambda c:sc(*c))
    return (g,*b,sc(*b),sc(0,0))
def cand(e):   # minimos locales del error de corte
    m=np.r_[True,e[1:]<=e[:-1]]&np.r_[e[:-1]<=e[1:],True]&(e<1e17); k=np.flatnonzero(m); return k[np.argsort(e[k])[:8]]
def corta(poly,cells,h,D,out,dep=0):
    n=len(h)
    if n<26 or dep>7: out.append((poly,cells,h)); return
    best=None; tot=((h-h.mean())**2).sum()
    if tot<14: out.append((poly,cells,h)); return
    for a in D:
        for ax in (a,a+math.pi/2):
            nx,nz=math.cos(ax),math.sin(ax); t=cells[:,0]*nx+cells[:,1]*nz; u=-cells[:,0]*nz+cells[:,1]*nx; k=np.floor((t-t.min())*2).astype(int); m=k.max()+1
            if m<7: continue
            c=np.bincount(k,minlength=m).cumsum(); s1=np.bincount(k,h,m).cumsum(); s2=np.bincount(k,h*h,m).cumsum(); C,S1,S2=c[-1],s1[-1],s2[-1]; cc=c[:-1]; ok=(cc>=11)&(C-cc>=11)
            if not ok.any(): continue
            with np.errstate(all='ignore'): e=s2[:-1]-s1[:-1]**2/cc+(S2-s2[:-1])-(S1-s1[:-1])**2/(C-cc)
            e=np.where(ok,e,1e18)
            for j in cand(e):
                gain=tot-e[j]
                if gain<max(14,min(.045*tot,90)): break
                t0=t.min()+(j+1)/2; L=(t<t0)&(t>t0-2.1); R=(t>=t0)&(t<t0+2.1); q=np.floor(u-u.min()).astype(int); mm=q.max()+1
                nl,nr=np.bincount(q[L],minlength=mm),np.bincount(q[R],minlength=mm); w=(nl>0)&(nr>0)
                if w.sum()<3: continue
                st=np.abs(np.bincount(q[L],h[L],mm)[w]/nl[w]-np.bincount(q[R],h[R],mm)[w]/nr[w]); f=(st>1.35).mean()
                if f<.34 and not(f>.19 and gain>250): continue
                sc=gain*(.15+f)
                if best is None or sc>best[0]: best=(sc,nx,nz,t0,t<t0)
    if best is None: out.append((poly,cells,h)); return
    _,nx,nz,t0,l=best; B=400; c=poly.centroid; tc=c.x*nx+c.y*nz; ux,uz=-nz,nx; p0=(c.x+nx*(t0-tc),c.y+nz*(t0-tc))
    A=Polygon([(p0[0]+ux*B,p0[1]+uz*B),(p0[0]-ux*B,p0[1]-uz*B),(p0[0]-ux*B-nx*B,p0[1]-uz*B-nz*B),(p0[0]+ux*B-nx*B,p0[1]+uz*B-nz*B)])
    for g,k in ((poly.intersection(A),l),(poly.difference(A),~l)):
        gs=[q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and q.area>.4]
        if len(gs)==1: corta(gs[0],cells[k],h[k],D,out,dep+1)
        else:
            for q in gs:
                w=contains_xy(q.buffer(.05),cells[k][:,0],cells[k][:,1])
                if w.sum()<1: out.append((q,np.array([[q.centroid.x,q.centroid.y]]),np.array([np.median(h[k])]))); continue
                corta(q,cells[k][w],h[k][w],D,out,dep+1)
def tejado(cells,h,po,D):  # (tipo 0 plano 1 dos aguas 2 cuatro aguas 3 un agua, angulo de cumbrera, cornisa, pendiente)
    from shapely import distance,points
    md=float(np.median(h)); area=po.area
    if len(h)<16 or area>1600: return 0,0.,md,0
    A=np.column_stack((np.ones(len(h)),cells-cells.mean(0))); K,*_=np.linalg.lstsq(A,h,rcond=None); res=h-A@K; sl=math.hypot(K[1],K[2]); q=lambda r:float(np.sqrt(np.mean(np.clip(np.abs(r),0,1.5)**2)))
    rs=q(res); ang=math.atan2(K[2],K[1]); best=None; fl=q(h-md); F=[(2,0.,distance(po.boundary,points(cells)))]
    for a in D:
        for ax in (a,a+math.pi/2): v=-cells[:,0]*math.sin(ax)+cells[:,1]*math.cos(ax); F.append((1,ax%math.pi,np.maximum(0,(v.max()-v.min())/2+.5-np.abs(v-(v.min()+v.max())/2))))
    for ty,ax,f in F:
        m=f.mean(); s=((f-m)*(h-h.mean())).sum()/max(1e-6,((f-m)**2).sum()); r=h-h.mean()-s*(f-m); r-=np.median(r); e=q(r)
        if .12<s<1. and s*np.percentile(f,97)>.75 and (best is None or e<best[0]-.015): best=(e,ty,ax,float(np.median(h-s*f)),s)
    if best and best[0]<.86*fl and (rs>best[0]*1.05 or sl<.1): return best[1],best[2],best[3],best[4]
    if .12<sl<.75 and rs<.72*fl and rs<.6:
        lo,hi=np.percentile(A@K,[2,98])
        if hi-lo>.7: return 3,ang%(2*math.pi),float(lo),sl
    return 0,0.,md,0
def edificio(i):
    p=P[i]; s,hh=int(st[i]),int(hb[i]); keep=[(p,s,hh,0,0,0,i)]
    if i in HIT or s==6: return i,keep,0
    try:
        g=Polygon(p)
        if not g.is_valid: g=make_valid(g); g=max((q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon'),key=lambda q:q.area)
        dx=dz=0; D=dirs(p); a=D[0]; ca,sa=math.cos(a),math.sin(a); q=np.array(p); U=q[:,0]*ca+q[:,1]*sa; V=-q[:,0]*sa+q[:,1]*ca
        uu,vv=np.meshgrid(np.arange(U.min()+.5,U.max(),1.),np.arange(V.min()+.5,V.max(),1.)); x=uu*ca-vv*sa; z=uu*sa+vv*ca; m=contains_xy(g,x,z)
        if m.sum()<4: x=np.array([[g.centroid.x]]);z=np.array([[g.centroid.y]]);m=np.array([[True]])
        E,Nn=en(x+dx,z+dz); h=samp('alt',E,Nn); ve=samp('veg',E,Nn)
        if np.isnan(h[m]).mean()>.4: return i,keep,0
        bad=np.isnan(h)|((ve>1.2)&(np.abs(ve-h)<.8)); 
        if (bad&m).sum()>.75*m.sum(): return i,keep,0
        inn=nd.binary_erosion(m,iterations=1) if m.sum()>40 else m; w=~bad&(inn if inn.sum()>8 else m)
        if w.sum()<1: return i,keep,0
        ix=nd.distance_transform_edt(~w,return_distances=False,return_indices=True); h=h[ix[0],ix[1]]; h=nd.median_filter(h,size=3) if min(h.shape)>3 else h
        c=np.column_stack((x[m],z[m])); v=h[m].astype(float)
        if (v>1.8).mean()<.22: return i,keep,2          # no existia al volar el LiDAR: se queda como estaba
        L=[]; corta(g,c,v,D,L)
        # patios fuera; se juntan los cuerpos vecinos con la misma altura
        L=[[a_,b_,c_,float(np.median(c_))] for a_,b_,c_ in L]; ch=True
        while ch and len(L)>1:
            ch=False; O=sorted(range(len(L)),key=lambda k:L[k][0].area)
            for k in O:
                A=L[k]; B=None
                for k2 in range(len(L)):
                    if k2==k: continue
                    Bn=L[k2]; dd=abs(Bn[3]-A[3]); thin=2*A[0].area/A[0].length<1.9; sm=A[0].area<14 and not(A[3]<1.7) or thin and A[3]>=1.7
                    if dd>(1.25 if not sm else 60): continue
                    if (A[3]<1.7)!=(Bn[3]<1.7) and not sm: continue
                    sh=A[0].buffer(.03).intersection(Bn[0].boundary).length
                    if sh<1.2: continue
                    un=A[0].buffer(.06,join_style=2).union(Bn[0].buffer(.06,join_style=2)).buffer(-.06,join_style=2)
                    if un.geom_type!='Polygon' or any(Polygon(r).area>3 for r in un.interiors): continue
                    sc=sh/(1+dd)
                    if B is None or sc>B[0]: B=(sc,k2,Polygon(un.exterior))
                if B:
                    o=L[B[1]]; cc=np.vstack((A[1],o[1])); vv_=np.concatenate((A[2],o[2])); hm=float(np.median(vv_)) if min(A[0].area,o[0].area)>14 else o[3]; L=[l for t,l in enumerate(L) if t not in(k,B[1])]+[[B[2],cc,vv_,hm]]; ch=True; break
        R=[]
        for po,ce,va,md in L:
            if md<1.7 and len(L)>1: continue
            po=po.simplify(.3); 
            if po.geom_type!='Polygon' or po.area<5 or not po.is_valid: continue
            va=np.clip(va,md-6,md+6); ty,an,ea,pe=tejado(ce,va,po,D); base=ea if ty else md; base=max(2.3,base); co=list(po.exterior.coords)[:-1]
            if not po.exterior.is_ccw==Polygon(p).exterior.is_ccw: co=co[::-1]
            R.append([co,s,int(round(base*4)),ty,an,pe,i])
        if not R: return i,keep,0
        R.sort(key=lambda r:-Polygon(r[0]).area); return i,R,1
    except Exception as e: return i,keep,'ERR '+repr(e)[:90]
ei,_,EE=polys('edg'); RCO=[(p,np.column_stack(en(*np.array(p[::6]+p[-1:]).T)).tolist()) for p in polys('rco')[2]]; raw_=gzip.open('data/map_osm.bin.gz').read(); jl_=struct.unpack('<I',raw_[:4])[0]; BODY=raw_[4+jl_:]
o_,l_=M['sec']['cls']; CL=np.frombuffer(BODY[o_:o_+l_],'u1').reshape(M['rh'],M['rw'])
def nuevos(a):         # construcciones del LiDAR (o de la foto 2025) que no estan en el mapa abierto
    i,j,ids,es=a; t=T('alt',i,j); v=T('veg',i,j)
    if t is None: return []
    im=Image.new('L',(512,512),0); d=ImageDraw.Draw(im); px=lambda p:[(x-512*i,512*(j+1)-y) for x,y in np.column_stack(en(*np.array(p).T)).tolist()]
    for k in ids: q=px(P[k]); d.polygon(q,fill=1); d.line(q+[q[0]],fill=1,width=4)
    for k in es:
        c=int(ei[k])&255
        if c in(12,13,14,15,10): continue
        d.line(px(EE[k]),fill=1,width=int(M['wid'][c])+(11 if c<3 or c==16 else 3))
    for q in RCO:
        if any(abs(a-512*i-256)<330 and abs(b-512*j-256)<330 for a,b in q[1]): d.line(px(q[0]),fill=1,width=9)
    occ=np.asarray(im)>0; R=[]; g=np.stack(np.meshgrid(np.arange(512)+.5,np.arange(512)+.5),-1)
    # UTM -> juego por afin local
    gx=np.array([[x,z] for x in np.linspace(-9728,6144,9) for z in np.linspace(-10240,4096,9)]); E,Nn=en(gx[:,0],gx[:,1]); w=np.argsort(np.hypot(E-512*i-256,Nn-512*j-256))[:9]; K,*_=np.linalg.lstsq(np.column_stack((np.ones(9),(E[w]-512*i)/1e3,(Nn[w]-512*j)/1e3)),gx[w],rcond=None)
    for fu in (0,1):
        if fu==0: h=t; m=(t>2.4)&~((v>1)&(np.abs(v-t)<1.))&~occ
        else:
            a5,te=T('d25',i,j),T('ter',i,j)
            if a5 is None or te is None: break
            ref=te+t; k=(t<9)&np.isfinite(a5)     # la escala de grises de cada tesela se recalibra contra el LiDAR
            if k.sum()<9000: break
            X,Y=a5[k][::7],ref[k][::7]; w=np.ones(len(X),bool)
            for _ in range(6): g1,g0=np.polyfit(X[w],Y[w],1); r=np.abs(g1*X+g0-Y); w=r<max(.8,2.2*np.median(r[w]))
            if w.mean()<.55: break
            d5=g1*a5+g0-ref; loc=nd.zoom(nd.median_filter(np.where(t[::8,::8]<9,d5[::8,::8],0),size=13),8,order=1); h=d5-loc+t; q95=np.percentile(np.abs(d5-loc)[(t<.3)],80)
            if q95>1.3: break
            f=f'{ORT}/{i//2}_{j//2}.jpg'
            if not os.path.exists(f): break
            o=np.asarray(Image.open(f).convert('RGB').resize((1024,1024),Image.BOX)).astype(np.float32); y0=512*(1-j%2); x0=512*(i%2); o=o[y0:y0+512,x0:x0+512]; gr=(o[...,1]>o[...,0]*1.0)&(o[...,1]>o[...,2]*1.06); osc=o.mean(-1)<62
            m=(h>4.2)&(h<60)&(t<1.4)&~gr&~osc&~occ
        m=nd.binary_opening(m,np.ones((3,3)) if fu==0 else np.ones((6,6))); lab,n=nd.label(m)
        for q,sl in enumerate(nd.find_objects(lab),1):
            c=lab[sl]==q; A=int(c.sum())
            if A<(28 if fu==0 else 90) or nd.distance_transform_edt(np.pad(c,1)).max()<1.9: continue
            c=nd.binary_fill_holes(c); ys,xs=np.nonzero(c); ys=ys+sl[0].start; xs=xs+sl[1].start; hs=h[ys,xs]; 
            if np.std(hs)>(3.2 if fu==0 else 4): continue
            from shapely import box; po=unary_union(box(xs,512-ys-1,xs+1,512-ys)); po=max(getattr(po,'geoms',[po]),key=lambda r:r.area); mr=po.minimum_rotated_rectangle; rc=po.area/mr.area
            if rc<(.5 if fu==0 else .62): continue
            if rc>.78: po=mr.buffer(-.25,join_style=2)
            else: po=Polygon(po.exterior).buffer(1.1,join_style=2).buffer(-1.1,join_style=2).simplify(1.15)
            if po.geom_type!='Polygon' or po.area<22: continue
            u=np.array(po.exterior.coords)[:-1]; g_=np.column_stack((np.ones(len(u)),u/1e3))@K; x,z=g_.mean(0)
            if not(M['X0']+8<x<M['X0']+M['NCX']*256-8 and M['Z0']+8<z<M['Z0']+M['NCZ']*256-8): continue
            cl=CL[int((z-M['Z0'])//4),int((x-M['X0'])//4)]
            if cl in(9,13,1): continue
            hm=float(np.median(hs)); pg=Polygon(g_)
            if A<40 and hm>6: continue
            if fu==1:       # un edificio tiene el borde a pico y la cubierta lisa; un talud no
                big=np.zeros((512,512),bool); big[ys-0,xs-0]=True; r3=nd.binary_dilation(big,iterations=4)&~nd.binary_dilation(big,iterations=2)&~occ
                if r3.sum()<20 or (h[r3]<1.6).mean()<.72 or np.median(np.abs(hs-hm))>(2.6 if A>700 and rc>.8 else 1.) or rc<.68: continue
            if fu==0 and (hm<2.75 and A<60 or cl in(6,16) and hm<4.6): continue   # coches, furgonetas y autobuses aparcados
            if any(pg.intersection(Polygon(P[k]).buffer(0)).area>.15*pg.area for k in ids if abs(P[k][0][0]-x)<90 and abs(P[k][0][1]-z)<90): continue
            co=g_.tolist(); co=co[::-1] if pg.exterior.is_ccw else co
            R.append(([tuple(r) for r in co],4 if A>420 and hm<11 and cl in(6,14,16,0,4) else 1 if hm>8.8 else 0 if A<270 else 5,int(round(max(2.4,hm)*4)),fu,A))
    return R
def junta(B):          # vertices en T: cada tramo de muro mira a un solo vecino
    from shapely import points,linestrings
    B=[[ [(round(x*4)/4,round(z*4)/4) for x,z in b[0]],*b[1:] ] for b in B]
    for b in B: b[0]=[p for k,p in enumerate(b[0]) if p!=b[0][k-1]]
    V=np.array(sorted({p for b in B for p in b[0]})); tr=ST(points(V)); sg=[(i,k,b[0][k],b[0][(k+1)%len(b[0])]) for i,b in enumerate(B) for k in range(len(b[0]))]
    ls=linestrings(np.array([[s[2],s[3]] for s in sg])); q=tr.query(ls,predicate='dwithin',distance=.3); add=collections.defaultdict(list)
    for s,p in q.T.tolist():
        i,k,a,b=sg[s]; v=V[p]; L=math.dist(a,b); t=((v[0]-a[0])*(b[0]-a[0])+(v[1]-a[1])*(b[1]-a[1]))/max(L*L,1e-9)
        if t*L>.7 and (1-t)*L>.7: add[i,k].append((t,(float(v[0]),float(v[1]))))
    for i,b in enumerate(B):
        r=[]
        for k,p in enumerate(b[0]):
            r.append(p); last=-9
            for t,v in sorted(add.get((i,k),[])):
                if v!=r[-1] and math.dist(v,r[-1])>.6: r.append(v)
        b[0]=r[:250]
    print('vertices en T',sum(map(len,add.values()))); return B
def duenos(P0,B,N):    # quien manda en el estilo: cada finca el suyo; aticos y cuerpos interiores, el de su finca
    ow=list(range(len(B))); H=collections.defaultdict(list)
    for k,b in enumerate(B): H[b[6]].append(k)
    for p,ks in H.items():
        if len(ks)<2: continue
        G={k:Polygon(B[k][0]).buffer(0) for k in ks}; A=sum(g.area for g in G.values()); full=Polygon(P0[p]).buffer(0).exterior if Polygon(P0[p]).buffer(0).geom_type=='Polygon' else None
        if A<560 or full is None:
            for k in ks: ow[k]=ks[0]
            continue
        own=[k for k in ks if G[k].area>75 and 2*G[k].area/G[k].length>4.6 and G[k].boundary.intersection(full.buffer(.6)).length>4] or [ks[0]]
        for k in ks:
            if k in own: continue
            b=max(own,key=lambda o:(G[k].buffer(.4).intersection(G[o]).area,-G[k].distance(G[o]))); ow[k]=b
    return ow
def escribe(B,ow):
    q=lambda v:int(round(v*4)); a=np.array([b[1] for b in B],'<u2'); b_=np.array([b[2] for b in B],'<u2'); n_=np.array([len(b[0]) for b in B],'<u2'); s0=[]; out=bytearray()
    for b in B:
        x0,z0=q(b[0][0][0]),q(b[0][0][1]); s0.append((x0,z0))
        for x,z in b[0][1:]:
            x,z=q(x),q(z)
            for d in(x-x0,z-z0):
                v=(d<<1)^(d>>31)
                while v>127: out.append(v&127|128); v>>=7
                out.append(v)
            x0,z0=x,z
    raw=gzip.open('data/map_osm.bin.gz').read(); jl=struct.unpack('<I',raw[:4])[0]; J=json.loads(raw[4:4+jl]); body=raw[4+jl:]; sec={k:body[o:o+l] for k,(o,l) in J['sec'].items()}
    sec['bld']=struct.pack('<II',len(B),len(out))+a.tobytes()+b_.tobytes()+n_.tobytes()+np.array(s0,'<i4').tobytes()+bytes(out)
    r1=np.array([b[3]<<6|min(63,int(round(b[5]*60))) for b in B],'u1'); r2=np.array([int(b[4]/(2*math.pi)*256)%256 for b in B],'u1'); ow=np.array(ow); 
    sec['cub']=r1.tobytes()+r2.tobytes()+b'\0'*(-2*len(B)%4)+(np.arange(len(B))-ow).astype('<i4').tobytes()
    J['sec']={}; bd=b''
    for k,v in sec.items():
        while len(bd)%4: bd+=b'\0'
        J['sec'][k]=[len(bd),len(v)]; bd+=v
    j=json.dumps(J).encode(); j+=b' '*(-len(j)%4); open('data/map.bin.gz','wb').write(gzip.compress(struct.pack('<I',len(j))+j+bd,9)); print('map.bin.gz',os.path.getsize('data/map_osm.bin.gz'),'->',os.path.getsize('data/map.bin.gz'))
if __name__=='__main__':
    t0=time.time(); sel=range(N); N0=N
    if os.environ.get('SOLO'): sel=[int(v) for v in os.environ['SOLO'].split(',')]
    # por cercania, para aprovechar las teselas cargadas
    cx=np.array([p[0] for p in P]); od=sorted(sel,key=lambda i:(int(cx[i][0]//512),int(cx[i][1]//512)))
    if not os.environ.get('SOLO'):
        gr=sorted(grupos(),key=lambda g:(int(cx[g[0]][0]//512),int(cx[g[0]][1]//512)))
        import pickle; fa=LD+'/alinea.pkl'
        if os.path.exists(fa): AL=pickle.load(open(fa,'rb'))
        else:
            with mp.Pool(4) as po: AL=po.map(alinea,gr,chunksize=40)
            pickle.dump(AL,open(fa,'wb'))
        mv=[]; F={}
        for g,x,z,b,o in AL:
            ok=b>.55 and b-o>.12
            if ok: 
                for i in g: P[i]=[(a+x,c+z) for a,c in P[i]]
                mv+=[math.hypot(x,z)]*len(g)
        print('recolocados',len(mv),'de',N,'media',np.mean(mv).round(2),'m; p90',np.percentile(mv,90),round(time.time()-t0),'s')
        TI=collections.defaultdict(lambda:([],[]))
        for k,p in enumerate(P):
            e,n=en(*np.array(p).T)
            for t in {(int((x+d)//512),int((y+f)//512)) for x,y in zip(e,n) for d in(-3,3) for f in(-3,3)}: TI[t][0].append(k)
        for k,p in enumerate(EE):
            e,n=en(*np.array(p).T)
            for t in {(int(x//512),int(y//512)) for x,y in zip(np.interp(np.linspace(0,1,9),np.linspace(0,1,len(e)),e),np.interp(np.linspace(0,1,9),np.linspace(0,1,len(n)),n))}:
                if t in TI: TI[t][1].append(k)
        with mp.Pool(4) as po: NU=[r for q in po.map(nuevos,[(i,j,a,b) for (i,j),(a,b) in TI.items() if a],chunksize=6) for r in q]
        # Hotel en obras en Carrer de Barcelona: solar vacio en el LiDAR de 2021-23, edificio en la foto de 2025 (altura estimada por los vecinos)
        NU.append(([(-681.67,31.1),(-628.33,21.55),(-633.18,-18.39),(-688.36,-10.6)],2,82,2,2150))
        import pickle; pickle.dump(NU,open(LD+'/nuevos.pkl','wb'))
        print('nuevos LiDAR',sum(r[3]==0 for r in NU),'y de 2025',sum(r[3]==1 for r in NU),round(time.time()-t0),'s')
        st=np.r_[st,[r[1] for r in NU]].astype(int); hb=np.r_[hb,[r[2] for r in NU]].astype(int); P+=[r[0] for r in NU]; N=len(P); od+=range(N0,N)
    with mp.Pool(4) as po: Rr=po.map(edificio,od,chunksize=60)
    c=collections.Counter(str(r[2])[:40] for r in Rr); print(c.most_common(8),round(time.time()-t0),'s')
    B=[None]*N; ex=[]
    for i,R,_ in Rr:
        B[i]=R[0]; ex+=R[1:]
    if os.environ.get('SOLO'): 
        for i,R,f in Rr: print(i,f,[(r[2]/4,r[3],round(r[5],2),round(Polygon(r[0]).area),len(r[0])) for r in R])
        sys.exit()
    import pickle; pickle.dump((B,ex),open(LD+'/cuerpos.pkl','wb')); A_=junta(B+ex); ow=duenos(P,A_,N)
    for b in A_:
        if b[1]==0 and b[2]>43: b[1]=1
    escribe(A_,ow); print('estilos propios',len(set(ow)),round(time.time()-t0),'s')
    print('plantas',N,'cuerpos',N+len(ex))
    a=np.array([b[2]/4 for b in B]); print('altura media antes',(hb/4).mean(),'ahora',a.mean()); print('tejados',collections.Counter(b[3] for b in B+ex))
