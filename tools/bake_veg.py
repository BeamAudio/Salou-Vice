# Vegetacion real: posicion, radio y tipo de cada copa a partir de la ortofoto ICGC 2025 (CC BY 4.0) + arboles de OSM -> data/veg.bin.gz
# uso: python3 tools/bake_veg.py <carpeta con teselas UTM de 1024 m a 0,5 m/px>
import sys,os,re,math,json,gzip,struct,collections,numpy as np,multiprocessing as mp
sys.path.insert(0,'tools'); D=sys.argv[1]
from scipy import ndimage as nd; from PIL import Image; from scipy.spatial import cKDTree
import importlib.util
sp=importlib.util.spec_from_file_location('look','tools/bake_look.py'); L=importlib.util.module_from_spec(sp); sp.loader.exec_module(L)
M=L.M; X0,Z0,R,rw,rh=M['X0'],M['Z0'],M['R'],M['rw'],M['rh']
raw=gzip.open('data/map.bin.gz').read(); jl=struct.unpack('<I',raw[:4])[0]; body=raw[4+jl:]
def sec(n): o,l=M['sec'][n]; return body[o:o+l]
CL=np.frombuffer(sec('cls'),'u1').reshape(rh,rw)
from PIL import ImageDraw
def raster(P,w=None,s=1.):
    im=Image.new('1',(int(M['NCX']*256/s),int(M['NCZ']*256/s)),0); d=ImageDraw.Draw(im)
    for i,p in enumerate(P):
        q=[((x-X0)/s,(z-Z0)/s) for x,z in p]
        d.polygon(q,fill=1) if w is None else d.line(q,fill=1,width=max(1,int(round(w[i]/s))))
    return np.asarray(im)
def balance(im,bs=256):
    H,W=im.shape[:2]; n=H//bs; lo=np.zeros((n,n,3)); hi=np.zeros((n,n,3))
    for i in range(n):
        for j in range(n):
            q=im[i*bs:(i+1)*bs:3,j*bs:(j+1)*bs:3].reshape(-1,3); y=q.mean(1); a,b=np.percentile(y,[1,90]); lo[i,j]=q[y<=max(a,y.min()+1)].mean(0); s=q[(y>=b*.86)&(y<=b*1.1)]; hi[i,j]=np.median(s,0) if len(s)>20 else (235,225,210)
            if b<130: hi[i,j]=(np.nan,)*3
    if np.isnan(hi).all(): hi[:]=(235,225,210)
    hi=np.where(np.isnan(hi),np.nanmedian(hi.reshape(-1,3),0),hi)
    up=lambda a:np.stack([nd.zoom(nd.gaussian_filter(a[...,k],.8,mode='nearest'),bs,order=1,mode='nearest',grid_mode=True) for k in range(3)],-1).astype(np.float32)
    lo,hi=up(lo)*.75,up(hi); return np.clip((im-lo)/np.clip(hi-lo,40,255)*204,0,255)
def tile(f):
    a,b=map(int,re.findall(r'\d+',os.path.basename(f))[:2]); f=balance(np.asarray(Image.open(f).convert('RGB')).astype(np.float32)); s=nd.gaussian_filter
    Y=f.mean(2); r,g,bl,y=[s(c,.7) for c in(f[...,0],f[...,1],f[...,2],Y)]; ex=(2*g-r-bl)/np.maximum(y,18); m2=s(Y,2.); sd=np.sqrt(np.maximum(s(Y*Y,2.)-m2**2,0))/np.maximum(m2,18)
    m=(ex>.10)&(g>bl*1.12)&(g>r*.95)&~((sd<.09)&(y>70))&(y<125)&(y>9); m=nd.binary_opening(nd.binary_closing(m,iterations=2)); lab,n=nd.label(m); sz=np.bincount(lab.ravel()); k=sz>=9; k[0]=False; m=k[lab]
    d=nd.distance_transform_edt(m); b5=np.maximum(s(Y,5),18); sc=s(np.minimum(d,10),1.)*(1+np.clip((s(Y,1.5)-b5)/b5,-.4,.4)*1.2); P=np.argwhere((sc==nd.maximum_filter(sc,size=7))&m&(sc>.9))
    if not len(P): return np.zeros((0,8))
    fr=nd.uniform_filter(m.astype(np.float32),33); py,px=P.T; dd=d[py,px]; T=cKDTree(P); nn=T.query(P,k=2)[0][:,1] if len(P)>1 else np.full(len(P),99.)
    rad=np.minimum(np.maximum(dd,np.minimum(nn*.5,dd*1.25))*.5+.35,8)
    # sombra hacia el NO: alto; sin sombra: seto o mata
    sh=np.zeros(len(P))
    for t in(1.2,2.2,3.2,4.4):
        qx=np.clip(px-.86*(dd+t*2),0,2047).astype(int); qy=np.clip(py-.5*(dd+t*2),0,2047).astype(int); sh+=np.maximum(y[qy,qx]<np.minimum(.45*b5[py,px]+14,46),m[qy,qx]*.5)
    # retícula UTM -> juego por afin local
    gx,gz=np.meshgrid(np.linspace(X0,X0+M['NCX']*256,2),[0]); 
    E=a*1024+px*.5; N=(b+1)*1024-py*.5
    return np.column_stack((E,N,rad,sh/4,ex[py,px],sd[py,px],y[py,px],fr[py,px]))
if __name__=='__main__':
    fs=[os.path.join(D,f) for f in os.listdir(D) if re.fullmatch(r'\d+_\d+\.jpg',f)]
    with mp.Pool(4) as po: A=np.vstack(po.map(tile,fs,chunksize=4))
    # UTM -> juego: ajuste cuadratico
    g=np.array([(x,z) for x in np.linspace(X0,X0+M['NCX']*256,12) for z in np.linspace(Z0,Z0+M['NCZ']*256,12)]); E,N=L.utm(L.LAT0-g[:,1]/L.KY,L.LON0+g[:,0]/L.KX); e0,n0=E.mean(),N.mean(); q=lambda e,n:np.column_stack((np.ones_like(e),(e-e0)/1e4,(n-n0)/1e4,((e-e0)/1e4)**2,(e-e0)*(n-n0)/1e8,((n-n0)/1e4)**2))
    K,*_=np.linalg.lstsq(q(E,N),g,rcond=None); print('error ajuste m',np.abs(q(E,N)@K-g).max()); XZ=q(A[:,0],A[:,1])@K; x,z=XZ.T
    ok=(x>X0)&(x<X0+M['NCX']*256-1)&(z>Z0)&(z<Z0+M['NCZ']*256-1); A,x,z=A[ok],x[ok],z[ok]; print('copas',len(x))
    bl=raster(L.P); ea,eb,EP=L.polys('edg'); W=np.array(M['wid'])[ea&255]; roads=raster([p for p,c in zip(EP,ea&255) if c<9],[w*.85 for w,c in zip(W,ea&255) if c<9])
    ix,iz=(x-X0).astype(int),(z-Z0).astype(int); inb=nd.binary_erosion(bl,iterations=1)[iz,ix]; c=CL[(iz//R).clip(0,rh-1),(ix//R).clip(0,rw-1)]
    s8=2; dist=nd.distance_transform_edt(~(bl[::4,::4]|roads[::4,::4]))*4; ur=dist[iz//4,ix//4]
    big=A[:,2]>2.6; ok=~inb&(ur<130)&(c!=9)&(~roads[iz,ix]|big)&~((c==4)&(ur>45)&(A[:,2]<1.6)); A,x,z,c,ur=A[ok],x[ok],z[ok],c[ok],ur[ok]; print('utiles',len(x))
    # especie
    pt=np.frombuffer(sec('pts'),'u1')[:M['npts']]; pxy=np.frombuffer(sec('pxy'),'<i4').reshape(-1,2)[:M['npts']]/4; tr=pt<=2; OT,OP=pt[tr],pxy[tr]; KT=cKDTree(OP); od,oi=KT.query(np.column_stack((x,z)))
    sea=np.zeros_like(CL,bool); hb=np.frombuffer(sec('hgt'),'u1').reshape(2,-1); h=(hb[0].astype(np.int32)|hb[1].astype(np.int32)<<8).astype(np.int16).reshape(M['gh'],M['gw']).cumsum(1)/20; sd=nd.distance_transform_edt(h>0)*M['G']; cd=sd[(iz:=(z-Z0).astype(int))//16,(ix:=(x-X0).astype(int))//16]
    r,sh,ex,sdv,yy,fr=A[:,2:].T; T=np.zeros(len(x),int)
    T[:]=0; alto=(sh>=.3)|(fr>.55); T[(r>4.2)|(c==3)|((fr>.6)&(cd<2500))]=2; T[c==5]=4; T[(c==4)&(r<3)]=4
    pal=alto&(cd<700)&(r<3.4)&(r>1.2)&(fr<.42)&(sdv>.2)&(ex<.34)&~np.isin(c,[3,5]); T[pal]=1
    low=~alto&(r<2.6); T[low&~np.isin(c,[3,5])]=3; T[(r<1.15)&(T!=1)]=3
    T[(ur<5)&(T==3)&(r>.95)&np.isin(c,[0,6,7])]=0           # arbolito de acera
    T[(cd<330)&(r<2.8)&(r>.95)&(ex<.375)&(sdv>.22)&(fr<.3)&~np.isin(c,[3,5])]=1   # palmeras del paseo
    T[(fr>.27)&(sdv<.27)&(ex>.35)&(cd<900)&np.isin(c,[2,7])&(r>2)]=3   # parterres y setos recortados
    m=od<3.5; T[m&(T!=3)]=OT[oi[m&(T!=3)]]; m=(od<3.5)&(OT[oi]==1); T[m]=1
    # arboles de OSM que la foto no separa
    KV=cKDTree(np.column_stack((x,z))); d,_=KV.query(OP); ex_=(d>3.2)&(OP[:,0]>X0)&(OP[:,0]<X0+M['NCX']*256-1)&(OP[:,1]>Z0)&(OP[:,1]<Z0+M['NCZ']*256-1); print('de OSM sin copa en la foto',ex_.sum(),'de',len(OP))
    x=np.r_[x,OP[ex_,0]]; z=np.r_[z,OP[ex_,1]]; T=np.r_[T,OT[ex_]]; r=np.r_[r,np.where(OT[ex_]==1,2.2,2.)]; yy=np.r_[yy,np.full(ex_.sum(),60)]
    ur2=np.r_[ur,np.zeros(ex_.sum())]; fr2=np.r_[fr,np.zeros(ex_.sum())]; sur=z>-5400
    k=np.where(sur,np.where(T==3,(ur2<16)&(r>=.9),np.where(T==4,(ur2<22)&(r>1.2),(ur2<60)&((fr2<.55)|(r>1.9)))),(T!=3)&(T!=4)&(r>2.1)&(ur2<14)); x,z,T,r,yy=[v[k] for v in(x,z,T,r,yy)]
    # copas repetidas: se queda la mayor
    o=np.argsort(-r); x,z,T,r,yy=[v[o] for v in(x,z,T,r,yy)]; K2=cKDTree(np.column_stack((x,z))); dead=np.zeros(len(x),bool); pr=K2.query_pairs(4.6,output_type='ndarray'); a_,b_=pr.min(1),pr.max(1); d_=np.hypot(x[a_]-x[b_],z[a_]-z[b_]); q_=(d_<np.where(T[a_]==1,.75,.72)*r[a_])&((T[a_]!=1)|(T[b_]!=1)|(d_<1.6)); s_=np.argsort(a_[q_],kind='stable')
    for i,j in zip(a_[q_][s_].tolist(),b_[q_][s_].tolist()):
        if not dead[i]: dead[j]=True
    x,z,T,r,yy=[v[~dead] for v in(x,z,T,r,yy)]
    print(collections.Counter(T.tolist()),'radio medio',r.mean())
    cx,cz=((x-X0)//256).astype(int),((z-Z0)//256).astype(int); o=np.lexsort((x,T,cx,cz)); x,z,T,r,yy,cx,cz=[v[o] for v in(x,z,T,r,yy,cx,cz)]
    cnt=np.bincount(cz*M['NCX']+cx,minlength=M['NCX']*M['NCZ']).astype('<u2'); u=np.floor((x-X0)%256).astype('u1'); v=np.floor((z-Z0)%256).astype('u1'); k=(T<<4|np.clip(np.round(r*2)-1,0,15).astype(int)).astype('u1')
    u=np.diff(u,prepend=u[:1]*0).astype('u1'); b=struct.pack('<I',len(x))+cnt.tobytes()+u.tobytes()+v.tobytes()+k.tobytes(); open('data/veg.bin.gz','wb').write(gzip.compress(b,9)); print(len(x),os.path.getsize('data/veg.bin.gz'))
    np.save(D+'/veg.npy',np.column_stack((x,z,T,r)))
