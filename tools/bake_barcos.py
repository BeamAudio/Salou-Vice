# Barcos amarrados en Cambrils y Salou, medidos sobre la ortofoto ICGC 2025 (25 cm). Uso: bake_barcos.py <carpeta con cam.png y sal.png>
import sys,json,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter1d as gf, map_coordinates as mc
O=sys.argv[1]+'/'
M=dict(cam=((-6840,1210),[((222,450),(274,592),'lr'),((320,412),(374,554),'lr'),((471,530),(686,452),'lr'),((632,310),(684,440),'r'),((1163,190),(1260,660),'lr'),((1370,150),(1493,712),'lr'),((1550,107),(1655,598),'lr'),((1768,58),(1871,548),'lr'),((1899,60),(2001,526),'lr'),((1904,674),(1975,1025),'lr'),((2051,638),(2088,828),'lr'),((1735,790),(1792,1140),'l'),((2090,140),(2172,650),'r')]),
 sal=((-810,210),[((233,95),(212,410),'lr'),((333,95),(331,445),'lr'),((100,416),(210,419),'lr'),((288,451),(380,451),'r'),((440,118),(520,600),'r'),((4,632),(130,660),'l'),((130,660),(260,668),'l'),((260,668),(400,662),'l'),((425,655),(470,645),'l'),((152,120),(108,250),'l')]))
R=[]
for n,((x0,z0),Ls) in M.items():
    im=np.asarray(Image.open(O+n+'.png').convert('RGB')).astype(float); lum=im.mean(2); ov=Image.open(O+n+'.png').convert('RGB'); D=ImageDraw.Draw(ov); c0=len(R)
    for a,b,lados in Ls:
        a,b=np.array(a,float),np.array(b,float); L=np.hypot(*(b-a)); d=(b-a)/L
        for s in lados:
            N=np.array([d[1],-d[0]])*(1 if s=='l' else -1); S=np.arange(0,L,1.); T=np.arange(3,96,1.)
            X=a[0]+d[0]*S[:,None]+N[0]*T; Y=a[1]+d[1]*S[:,None]+N[1]*T; G=mc(lum,[Y,X],order=1,mode='nearest'); B=G>128
            q=gf(G[:,6:22].mean(1),.8); on=q>118; i=0
            while i<len(S):
                if not on[i]: i+=1; continue
                j=i
                while j<len(S) and on[j]: j+=1
                w=j-i
                if w>=5:
                    def largo(u,v):
                        r=B[u:v].mean(0)>.3; k=0; hueco=0
                        for t in range(len(r)):
                            if r[t]: k=t; hueco=0
                            else:
                                hueco+=1
                                if hueco>(9 if t<14 else 3): break
                        return k+3
                    l=largo(i,j); an=max(8,.31*l+1.2); m=max(1,round(w/an)); cor=[i]
                    for k in range(1,m):
                        c=i+w*k/m; e=int(an*.32); u,v=max(cor[-1]+4,int(c-e)),min(j-4,int(c+e)+1); cor.append(u+int(np.argmin(q[u:v])) if v>u else int(c))
                    cor.append(j)
                    for u,v in zip(cor,cor[1:]):
                        if v-u<5: continue
                        l=largo(u,v)
                        if l<14: continue
                        t0=5; me=(u+v)/2; an_=min(v-u,.42*l); C=a+d*me+N*(t0+l)/2; lon=l-t0+1
                        if n=='cam' and (C[0]>1912 and C[1]<118 or C[0]>2075 and 225<C[1]<300): continue
                        px=im[np.clip(int(C[1])-3,0,None):int(C[1])+4,np.clip(int(C[0])-3,0,None):int(C[0])+4].reshape(-1,3).mean(0); sat=px.max()-px.min(); col=0 if sat<48 else 1 if px[2]>px[0] else 2
                        R.append([round((x0+C[0]/4)*10),round((z0+C[1]/4)*10),round(float(np.arctan2(N[0],N[1])*100)),round(lon/4*10),round(an_/4*10),col]); p=N*lon/2; o=d*an_/2; D.polygon([tuple(C+p*.98),tuple(C+p*.4+o),tuple(C-p+o),tuple(C-p-o),tuple(C+p*.4-o)],outline=(255,0,0))
                i=j
    ov.save(O+n+'_b.png'); print(n,len(R)-c0,'barcos; eslora media',np.mean([r[3] for r in R[c0:]])/10)
for n,px,py,l,g in [('cam',803,283,21,-4),('cam',843,280,24,-3),('cam',288,965,17,-140),('cam',368,1012,17,-145),('cam',408,1092,12,-140),('cam',478,1118,14,-95),('cam',565,1140,17,-85),('cam',1672,614,14,-75),('cam',1870,562,14,-85),('cam',1878,660,24,100),('cam',2050,628,17,100),('cam',1605,755,8,150),('cam',1638,1012,17,-80),('sal',412,130,9,-80),('sal',62,410,6,130)]:
    (x0,z0),_=M[n]; R.append([round((x0+px/4)*10),round((z0+py/4)*10),round(np.radians(g)*100),l*10,round(l*(.3 if l<20 else .33)*10),3 if px<600 and n=='cam' and l!=21 else 0])
json.dump(R,open('src/barcos.json','w'),separators=(',',':'))
