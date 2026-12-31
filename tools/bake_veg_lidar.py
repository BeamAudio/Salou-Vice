# Arboles medidos con LiDAR (modelo de alturas de vegetacion ICGC 2021-2023 a 1 m, CC BY 4.0): sitio, copa y altura de cada uno.
# La especie sale de la foto aerea (veg.npy de bake_veg.py). uso: bake_veg_lidar.py <carpeta LiDAR> <carpeta ortofoto> -> data/veg.bin.gz
import sys,os,math,gzip,struct,collections,numpy as np,multiprocessing as mp
LD,OD=sys.argv[1:3]; sys.path.insert(0,'tools')
from scipy import ndimage as nd; from scipy.spatial import cKDTree; from PIL import Image,ImageDraw
import importlib.util
sp=importlib.util.spec_from_file_location('look','tools/bake_look.py'); L=importlib.util.module_from_spec(sp); sys.argv=['x']; sp.loader.exec_module(L); M=L.M
X0,Z0,W,H=M['X0'],M['Z0'],M['NCX']*256,M['NCZ']*256
raw=gzip.open('data/map.bin.gz').read(); jl=struct.unpack('<I',raw[:4])[0]; body=raw[4+jl:]; sec=lambda n:body[M['sec'][n][0]:sum(M['sec'][n])]
CL=np.frombuffer(sec('cls'),'u1').reshape(M['rh'],M['rw'])
def tile(k):
    i,j=k; v=np.load(f'{LD}/t/veg_512_{i}_{j}.npy'); 
    if v.max()<2: return np.zeros((0,4))
    s=nd.gaussian_filter(v,.9); pk=(s==np.where(s>5.5,nd.maximum_filter(s,size=9),nd.maximum_filter(s,size=5)))&(v>=2.)&(nd.maximum_filter(v,3)>=2.2); P=np.argwhere(pk)
    if not len(P): return np.zeros((0,4))
    h=nd.maximum_filter(v,3)[P[:,0],P[:,1]]; C=np.argwhere(v>1.); d,q=cKDTree(P).query(C,distance_upper_bound=8.5); ok=np.isfinite(d); ok[ok]&=v[C[ok,0],C[ok,1]]>.33*h[q[ok]]; a=np.bincount(q[ok],minlength=len(P))
    # centro de copa por pesos
    w=v[C[ok,0],C[ok,1]]; sw=np.maximum(np.bincount(q[ok],w,len(P)),1e-3); cy=np.bincount(q[ok],w*C[ok,0],len(P))/sw; cx=np.bincount(q[ok],w*C[ok,1],len(P))/sw; m=a>0
    return np.column_stack((512*i+cx+.5,512*(j+1)-cy-.5,np.sqrt(np.maximum(a,1)/math.pi),h))[m]
if __name__=='__main__':
    ks=[tuple(map(int,f[:-4].split('_')[2:])) for f in os.listdir(LD+'/t') if f.startswith('veg_512_')]
    with mp.Pool(4) as po: A=np.vstack(po.map(tile,ks,chunksize=8))
    g=np.array([(x,z) for x in np.linspace(X0,X0+W,14) for z in np.linspace(Z0,Z0+H,14)]); E,N=L.utm(M['lat0']-g[:,1]/M['ky'],M['lon0']+g[:,0]/M['kx']); e0,n0=E.mean(),N.mean(); q=lambda e,n:np.column_stack((np.ones_like(e),(e-e0)/1e4,(n-n0)/1e4,((e-e0)/1e4)**2,((e-e0)/1e4)*((n-n0)/1e4),((n-n0)/1e4)**2))
    K,*_=np.linalg.lstsq(q(E,N),g,rcond=None); print('ajuste m',np.abs(q(E,N)@K-g).max().round(3)); x,z=(q(A[:,0],A[:,1])@K).T; r,h=A[:,2],A[:,3]
    ok=(x>X0+1)&(x<X0+W-1)&(z>Z0+1)&(z<Z0+H-1); x,z,r,h=[a[ok] for a in(x,z,r,h)]; print('copas LiDAR',len(x))
    im=Image.new('1',(W,H),0); d=ImageDraw.Draw(im); [d.polygon([(a-X0,b-Z0) for a,b in p],fill=1) for p in L.P]; bl=np.asarray(im); im=Image.new('1',(W,H),0); d=ImageDraw.Draw(im); ea,_,EP=L.polys('edg')
    for p,c in zip(EP,ea&255):
        if c<9: d.line([(a-X0,b-Z0) for a,b in p],fill=1,width=max(1,int(M['wid'][c]*.6)))
    rd=np.asarray(im); ix,iz=(x-X0).astype(int),(z-Z0).astype(int); c=CL[iz//4,ix//4]; ur=nd.distance_transform_edt(~(bl[::4,::4]|rd[::4,::4]))*4; u=ur[iz//4,ix//4]
    V=np.load(OD+'/veg.npy'); vx,vz,vT,vr=V.T; Kt=cKDTree(np.column_stack((vx,vz))[vT!=3]); Tt=vT[vT!=3].astype(int); dd,qi=Kt.query(np.column_stack((x,z))); T=np.where(dd<np.maximum(2.6,r*1.1),Tt[qi],-1)
    pt=np.frombuffer(sec('pts'),'u1')[:M['npts']]; pxy=np.frombuffer(sec('pxy'),'<i4').reshape(-1,2)[:M['npts']]/4; tr=pt<=2; OP,OT=pxy[tr],pt[tr].astype(int); od,oi=cKDTree(OP).query(np.column_stack((x,z))); T=np.where(od<3,OT[oi],T)
    n=T<0; T[n]=0; T[n&np.isin(c,[3])]=2; T[n&np.isin(c,[4,5])&(h<6)]=4; T[(T==4)&(h>7.5)]=2; T[(T==1)&(r>4.6)]=2; T[(T==1)&(h<2.6)]=0; T[(T==2)&(h<3)&(r<1.8)&(c!=3)]=0
    ins=bl[iz,ix]&(nd.distance_transform_edt(bl[::2,::2])[iz//2,ix//2]*2>1.6); sur=z>-5400; k=~ins&(c!=9)&(c!=1)|((c==1)&(T==1)&~ins)
    k&=np.where(sur,(u<11)|(u<36)&(h>3.2)|(h>8)&(u<110),(u<11)&(h>4)|(u<40)&(h>9)); k&=~((h<3)&(r<1.25)&(u>5)); k&=~((c==3)&(u>26)&(h<6)); x,z,r,h,T,c=[a[k] for a in(x,z,r,h,T,c)]; print('utiles',len(x),collections.Counter(T.tolist()))
    # setos y matas de la foto, y arboles de OSM donde el LiDAR no llega
    Kn=cKDTree(np.column_stack((x,z))); s=vT==3; d,_=Kn.query(np.column_stack((vx,vz))); s&=(d>1.3)&(vz>-5400); sx,sz,sr=vx[s],vz[s],vr[s]; d,_=Kn.query(OP); m=(d>3)&(OP[:,0]>X0+1)&(OP[:,0]<X0+W-1)&(OP[:,1]>Z0+1)&(OP[:,1]<Z0+H-1)
    x=np.r_[x,sx,OP[m,0]]; z=np.r_[z,sz,OP[m,1]]; r=np.r_[r,sr,np.where(OT[m]==1,2.1,1.7)]; h=np.r_[h,np.clip(.5+sr*.55,.5,1.8),np.where(OT[m]==1,6.5,4.2)]; T=np.r_[T,np.full(len(sx),3),OT[m]]
    print('total',len(x),collections.Counter(T.tolist()),'altura media arboles',h[T!=3].mean().round(1)); cx,cz=((x-X0)//256).astype(int),((z-Z0)//256).astype(int); o=np.lexsort((x,T,cx,cz)); x,z,T,r,h,cx,cz=[a[o] for a in(x,z,T,r,h,cx,cz)]
    cnt=np.bincount(cz*M['NCX']+cx,minlength=M['NCX']*M['NCZ']).astype('<u2'); a=np.floor((x-X0)%256).astype('u1'); b=np.floor((z-Z0)%256).astype('u1'); kk=(T<<4|np.clip(np.round(r*2)-1,0,15).astype(int)).astype('u1'); hh=np.clip(np.round(h*4)//2*2,1,127).astype('u1'); a=np.diff(a,prepend=a[:1]*0).astype('u1')
    b_=struct.pack('<I',len(x))+cnt.tobytes()+a.tobytes()+b.tobytes()+kk.tobytes()+hh.tobytes(); open('data/veg.bin.gz','wb').write(gzip.compress(b_,9)); print(os.path.getsize('data/veg.bin.gz'))
