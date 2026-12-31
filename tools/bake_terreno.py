# Altura del suelo con el LiDAR del ICGC 2021-2023 (modelo del terreno a 1 m, CC BY 4.0) en la malla de 16 m del mapa.
# Junto al mar y en la playa se conserva la cota ajustada de antes; donde no hay tesela, tambien.
# uso: python3 -I tools/bake_terreno.py <carpeta con las teselas ter_512_*.npy>   -> reescribe la seccion hgt de data/map.bin.gz
import sys,os,math,json,gzip,struct,numpy as np
from scipy import ndimage as nd
D=sys.argv[1]; raw=gzip.open('data/map.bin.gz').read(); jl=struct.unpack('<I',raw[:4])[0]; M=json.loads(raw[4:4+jl]); body=bytearray(raw[4+jl:])
o,l=M['sec']['hgt']; gw,gh,G=M['gw'],M['gh'],M['G']; n=gw*gh
h=np.frombuffer(bytes(body[o:o+l]),'u1'); d=(h[:n].astype(np.uint16)|(h[n:2*n].astype(np.uint16)<<8)).astype(np.int16).reshape(gh,gw)
old=np.cumsum(d.astype(np.int32),axis=1)/20.
def utm(la,lo):
    a=6378137;f=1/298.257222101;e2=f*(2-f);k=.9996;p=np.radians(la);L=np.radians(lo-3);N=a/np.sqrt(1-e2*np.sin(p)**2);t=np.tan(p)**2;c=e2/(1-e2)*np.cos(p)**2;A=L*np.cos(p)
    m=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*np.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*np.sin(4*p)-35*e2**3/3072*np.sin(6*p))
    return k*N*(A+(1-t+c)*A**3/6)+500000,k*(m+N*np.tan(p)*(A*A/2+(5-t+9*c+4*c*c)*A**4/24))
X,Z=np.meshgrid(M['X0']+np.arange(gw)*G,M['Z0']+np.arange(gh)*G)
# nueve muestras por nodo (una cada 5 m) y la mediana: sin hoyos de rampas de garaje
muestras=[]; cache={}
for dx in (-5,0,5):
  for dz in (-5,0,5):
    E,N=utm(M['lat0']-(Z+dz)/M['ky'],M['lon0']+(X+dx)/M['kx']); v=np.full(E.shape,np.nan,np.float32)
    I,J=(E//512).astype(int),(N//512).astype(int)
    for i,j in set(zip(I.ravel().tolist(),J.ravel().tolist())):
        if (i,j) not in cache:
            f=f'{D}/ter_512_{i}_{j}.npy'; cache[i,j]=np.load(f,allow_pickle=False) if os.path.exists(f) else None
        t=cache[i,j]
        if t is None: continue
        k=(I==i)&(J==j); v[k]=t[(512*(j+1)-N[k]).astype(int).clip(0,511),(E[k]-512*i).astype(int).clip(0,511)]
    muestras.append(v)
import warnings; warnings.filterwarnings('ignore')
lid=np.nanmedian(np.stack(muestras),axis=0)
ok=np.isfinite(lid)&~((lid<.5)&(old>3))&(np.abs(np.nan_to_num(lid)-old)<25)
peso=np.clip((old-1.7)/3,0,1)*nd.uniform_filter(ok.astype(float),5)*ok
new=np.where(ok,old+(np.nan_to_num(lid)-old)*peso,old)
dif=(new-old)[peso>.9]
print('nodos con LiDAR',int(ok.sum()),'de',n,'| cambio medio',round(float(np.abs(dif).mean()),2),'m, 95%',round(float(np.percentile(np.abs(dif),95)),2),'m')
q=np.round(new*20).astype(np.int32); dl=np.diff(q,axis=1,prepend=0).astype(np.int16).astype(np.uint16).ravel()
b=np.concatenate([(dl&255).astype(np.uint8),(dl>>8).astype(np.uint8)]).tobytes(); assert len(b)==l
body[o:o+l]=b
open('data/map.bin.gz','wb').write(gzip.compress(raw[:4+jl]+bytes(body),9,mtime=0))
