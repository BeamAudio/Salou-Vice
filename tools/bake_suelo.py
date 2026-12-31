# Suelo real entre edificios (cesped, tierra, asfalto) y piscinas vistas en la ortofoto ICGC 2025 (CC BY 4.0) -> data/suelo.bin.gz
# uso: python3 tools/bake_suelo.py <carpeta con teselas UTM de 1024 m a 0,5 m/px>
import sys,os,re,gzip,struct,collections,numpy as np,multiprocessing as mp
sys.path.insert(0,'tools'); D=sys.argv[1]
from scipy import ndimage as nd; from PIL import Image; import importlib.util
sp=importlib.util.spec_from_file_location('veg','tools/bake_veg.py'); V=importlib.util.module_from_spec(sp); sp.loader.exec_module(V); L=V.L; X0,Z0,R,rw,rh=V.X0,V.Z0,V.R,V.rw,V.rh
def tile(f):
    a,b=map(int,re.findall(r'\d+',os.path.basename(f))[:2]); im=np.asarray(Image.open(f).convert('RGB')).astype(np.float32); f=V.balance(im); s=nd.gaussian_filter; r,g,bl=[s(f[...,k],.8) for k in range(3)]; Y=(r+g+bl)/3; y=np.maximum(Y,18)
    # piscinas: turquesa o azul claro, compactas y rellenas
    m=(bl>r*1.22)&(g>r*1.1)&(Y>62)&((np.maximum(g,bl)-r)/y>.34)&(bl<g*1.7)&~((Y<84)&((np.maximum(g,bl)-r)/y<.6)); m=nd.binary_opening(nd.binary_closing(m)); lab,n=nd.label(m); P=[]
    for i,sl in enumerate(nd.find_objects(lab)):
        if sl is None: continue
        q=np.argwhere(lab[sl]==i+1); A=len(q)
        if A<44 or A>2400: continue
        c=q.mean(0); u=q-c; best=None
        for t in np.arange(0,90,3):
            ca,sa=np.cos(np.radians(t)),np.sin(np.radians(t)); e=u[:,1]*ca+u[:,0]*sa; h=-u[:,1]*sa+u[:,0]*ca; e0,e1,h0,h1=e.min(),e.max(),h.min(),h.max(); ar=(e1-e0+1)*(h1-h0+1)
            if best is None or ar<best[0]: best=(ar,t,e0,e1,h0,h1)
        ar,t,e0,e1,h0,h1=best; w,h=(e1-e0+1)*.5,(h1-h0+1)*.5
        if A/ar<.62 or min(w,h)<2.2 or max(w,h)/min(w,h)>5: continue
        ca,sa=np.cos(np.radians(t)),np.sin(np.radians(t)); ce,ch=(e0+e1)/2,(h0+h1)/2; px=c[1]+sl[1].start+ce*ca-ch*sa; py=c[0]+sl[0].start+ce*sa+ch*ca; k=np.sqrt(A/ar) if A/ar<.85 else 1
        P.append((a*1024+px*.5,(b+1)*1024-py*.5,w*k,h*k,t,A/ar))
    ex=(2*g-r-bl)/y; sat=(r-bl)/y; m2=s(Y,2); sd=np.sqrt(np.maximum(s(Y*Y,2)-m2**2,0))/np.maximum(m2,18)
    C=np.zeros(Y.shape,'u1'); C[(Y>62)&(Y<182)&(sat>.09)&(ex<.1)&(ex>-.07)]=2; C[(Y>48)&(Y<138)&(sat<.045)&(sat>-.25)&(np.abs(ex)<.06)]=3; gr=(ex>.085)&(g>bl*1.12)&(Y>30); cop=gr&((Y<72)|(sd>.17)); C[gr]=1; C[cop]=2; C[Y<30]=9
    return a,b,C,P
if __name__=='__main__':
    fs=[os.path.join(D,f) for f in os.listdir(D) if re.fullmatch(r'\d+_\d+\.jpg',f)]
    with mp.Pool(4) as po: T=po.map(tile,fs,chunksize=4)
    U=np.zeros((rh,rw),bool)                              # suelo urbano: a menos de 16 m de un edificio y sin clase propia
    for p in L.P:
        p=np.array(p); x0,z0=p.min(0)-16; x1,z1=p.max(0)+16; U[max(0,int((z0-Z0)//R)):int((z1-Z0)//R)+1,max(0,int((x0-X0)//R)):int((x1-X0)//R)+1]=1
    jj,ii=np.nonzero(U&(V.CL==0)); x,z=X0+(ii+.5)*R,Z0+(jj+.5)*R; cnt=np.zeros((len(x),4),np.float32); TT={(a,b):C for a,b,C,_ in T}
    for ox in(-1.4,-.5,.5,1.4):
        for oz in(-1.4,-.5,.5,1.4):
            E,N=L.utm(L.LAT0-(z+oz)/L.KY,L.LON0+(x+ox)/L.KX); a,b=(E//1024).astype(int),(N//1024).astype(int); px,py=((E-a*1024)*2).astype(int).clip(0,2047),(((b+1)*1024-N)*2).astype(int).clip(0,2047)
            for k,C in TT.items():
                q=np.nonzero((a==k[0])&(b==k[1]))[0]; v=C[py[q],px[q]]; ok=v<4; cnt[q[ok],v[ok]]+=1
    G=np.zeros((4,rh,rw),np.float32)
    for k in range(4): G[k][jj,ii]=cnt[:,k]
    bl=V.raster(L.P)[::1]; B=nd.zoom(bl.astype(np.float32),1/R,order=1,grid_mode=True,mode='nearest')[:rh,:rw]>.6
    G*=~B; S=np.stack([nd.gaussian_filter(g,.55) for g in G]); S[0]+=.6; k=S.argmax(0); k[B]=0
    for v in(1,2,3):                                   # fuera motas sueltas
        lab,n=nd.label(k==v); sz=np.bincount(lab.ravel()); k[(k==v)&(sz[lab]<2)]=0
    cod=k[jj,ii].astype('u1'); print('celdas urbanas',len(cod),np.bincount(cod))
    # piscinas a coordenadas del juego
    P=np.array([p for t in T for p in t[3]]); g=np.array([(x_,z_) for x_ in np.linspace(X0,-X0,12) for z_ in np.linspace(Z0,Z0+V.M['NCZ']*256,12)]); E,N=L.utm(L.LAT0-g[:,1]/L.KY,L.LON0+g[:,0]/L.KX); e0,n0=E.mean(),N.mean(); q=lambda e,n:np.column_stack((np.ones_like(e),(e-e0)/1e4,(n-n0)/1e4,((e-e0)/1e4)**2,(e-e0)*(n-n0)/1e8,((n-n0)/1e4)**2)); K,*_=np.linalg.lstsq(q(E,N),g,rcond=None); XZ=q(P[:,0],P[:,1])@K; x,z=XZ.T
    e=np.array([[1,0.]]); dx=(q(P[:,0]+10,P[:,1])@K-XZ); rot=np.degrees(np.arctan2(dx[:,1],dx[:,0]))
    ok=(x>X0+5)&(x<X0+V.M['NCX']*256-5)&(z>Z0+5)&(z<Z0+V.M['NCZ']*256-5); P,x,z,rot=P[ok],x[ok],z[ok],rot[ok]
    ix,iz=(x-X0).astype(int),(z-Z0).astype(int); c=V.CL[(iz//R).clip(0,rh-1),(ix//R).clip(0,rw-1)]; near=nd.distance_transform_edt(~bl[::4,::4])*4; sea=nd.minimum_filter(np.where(V.CL==9,0,1),25)[(iz//R).clip(0,rh-1),(ix//R).clip(0,rw-1)]
    inb=nd.binary_dilation(bl,iterations=1)[iz,ix]; d=near[iz//4,ix//4]; ok=~inb&(c!=9)&(d<45)&(c!=1)
    ea,eb,EP=L.polys('edg'); W=np.array(V.M['wid'])[ea&255]; roads=V.raster([p for p,c_ in zip(EP,ea&255) if c_<9],[w*.9 for w,c_ in zip(W,ea&255) if c_<9]); ok&=~roads[iz,ix]
    pa,pb,PP=L.polys('pol'); Q=[np.array(p) for p,t in zip(PP,pa) if t==0]; old=nd.binary_dilation(V.raster(Q),iterations=3); ok&=~old[iz,ix]
    P,x,z,rot=P[ok],x[ok],z[ok],rot[ok]; print('piscinas de OSM',len(Q),'nuevas de la foto',len(x))
    import scipy.spatial as ss; w,h=P[:,2],P[:,3]; o=np.argsort(-w*h); keep=[]; tr=[]
    for i in o:
        if all((x[i]-x[j])**2+(z[i]-z[j])**2>(max(w[j],h[j])*.5+1)**2 for j in keep): keep.append(i)
    keep=sorted(keep,key=lambda i:(int((z[i]-Z0)//256),x[i])); n=len(keep); u=lambda v:np.array([v[i] for i in keep]); an=((np.array(P[:,4])+rot)%180/180*256).round().astype(int)%256
    b=struct.pack('<II',n,0)+((u(x)-X0)*4).round().astype('<u2').tobytes()+((u(z)-Z0)*4).round().astype('<u2').tobytes()+(u(w)*10).clip(0,255).astype('u1').tobytes()+(u(h)*10).clip(0,255).astype('u1').tobytes()+u(an).astype('u1').tobytes()
    F=np.zeros((-(-rw*rh//4)*4,),'u1'); F[jj*rw+ii]=cod; F=F.reshape(-1,4); pk=(F[:,0]|F[:,1]<<2|F[:,2]<<4|F[:,3]<<6).astype('u1'); z_=gzip.compress(b+pk.tobytes(),9); print('final',n,len(z_),len(gzip.compress(b,9)))
    open('data/suelo.bin.gz','wb').write(z_); np.savez(D+'/suelo.npz',x=u(x),z=u(z),w=u(w),h=u(h),a=u(an)); Image.fromarray((F.ravel()[:rw*rh].reshape(rh,rw)*80).astype('u1')).save(D+'/suelo.png')
