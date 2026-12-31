# Foto aerea de toda la zona en una sola imagen (PNOA del IGN, CC BY 4.0) -> data/mosaico.jpg y data/mosaico_peq.jpg
import io,math,subprocess,concurrent.futures as cf
from PIL import Image
Z=15;n=2**Z;LA0,LO0=41.0765,1.14;KX=111320*math.cos(math.radians(LA0));KY=111132;X0,Z0=-9728,-10240;ANCHO,ALTO=62*256,56*256
tx=lambda x:(LO0+x/KX+180)/360*n;ty=lambda z:(1-math.asinh(math.tan(math.radians(LA0-z/KY)))/math.pi)/2*n
i0,i1=int(tx(X0)),int(tx(X0+ANCHO));j0,j1=int(ty(Z0)),int(ty(Z0+ALTO))
def get(t):
    u=f'https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&format=image/jpeg&TileMatrix={Z}&TileRow={t[1]}&TileCol={t[0]}'
    r=subprocess.run(['curl','-s','-f','--retry','3','-m','40','-A','salou-vice-build/1.0',u],capture_output=True).stdout
    return t,r
T=[(i,j) for i in range(i0,i1+1) for j in range(j0,j1+1)]
g=Image.new('RGB',((i1-i0+1)*256,(j1-j0+1)*256),(150,140,120));mal=0
with cf.ThreadPoolExecutor(6) as ex:
    for t,r in ex.map(get,T):
        if r: g.paste(Image.open(io.BytesIO(r)).convert('RGB'),((t[0]-i0)*256,(t[1]-j0)*256))
        else: mal+=1
# recorte exacto a los limites del mapa (la proyeccion es casi lineal en esta franja)
r=g.crop(((tx(X0)-i0)*256,(ty(Z0)-j0)*256,(tx(X0+ANCHO)-i0)*256,(ty(Z0+ALTO)-j0)*256))
r.resize((4096,3700),Image.LANCZOS).save('data/mosaico.jpg',quality=62,optimize=True)
r.resize((2048,1850),Image.LANCZOS).save('data/mosaico_peq.jpg',quality=55,optimize=True)
print(len(T),'teselas, fallidas',mal)
