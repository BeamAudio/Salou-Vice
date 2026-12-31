# Une las fachadas y prepara los suelos fotograficos (CC0: Poly Haven y ambientCG) en data/tex/*.webp
# los suelos (asph, pave, prom, suelo) en alta resolucion los hace despues tools/bake_ground.py
import sys,os,subprocess,json,numpy as np
from PIL import Image,ImageFilter
E=sys.argv[1]; O='data/tex'; os.makedirs(O,exist_ok=True); rs=np.random.RandomState(3)
def ph(n,res='1k'):
    f=f'{E}/ph/{n}.jpg'
    if not os.path.exists(f):
        d=json.loads(subprocess.run(['curl','-s','-m','30',f'https://api.polyhaven.com/files/{n}'],capture_output=True).stdout); k=next(k for k in d if k.lower().startswith(('diff','col'))); subprocess.run(['curl','-s','-m','60','-o',f,d[k][res]['jpg']['url']])
    return np.asarray(Image.open(f).convert('RGB')).astype(float)/255
ac=lambda n:np.asarray(Image.open(f'{E}/ph/{n}_1K-JPG_Color.jpg').convert('RGB')).astype(float)/255
def save(a,n,q=78,size=None):
    im=Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8')); im=im.resize(size,Image.LANCZOS) if size else im; im.save(f'{O}/{n}.webp','WEBP',quality=q,method=6); print(n,im.size,os.path.getsize(f'{O}/{n}.webp')//1000,'KB')
def flatten(a,r=90): # quita manchas grandes para que no se note la repeticion
    im=Image.fromarray((a*255).astype('uint8')); w,h=im.size; t=Image.new('RGB',(3*w,3*h)); [t.paste(im,(i*w,j*h)) for i in range(3) for j in range(3)]; b=np.asarray(t.filter(ImageFilter.GaussianBlur(r)).crop((w,h,2*w,2*h))).astype(float)/255; return np.clip(a-b*.8+a.mean((0,1))*.8,0,1)
def to(a,col,k=1): m=a.mean((0,1)); return np.clip(np.array(col)/255+(a-m)*k,0,1)
# ---- fachadas
S=512; A=Image.new('RGB',(S*6,S*6)); K=Image.new('L',(256*6,256*6))
for i in range(32):
    a=np.asarray(Image.open(f'{E}/fac/{i}.png').convert('RGB')).astype(float)/255; m=np.asarray(Image.open(f'{E}/fac/{i}_m.png').convert('L')).astype(float)/255
    g=((m>.3)&(m<.7))[...,None].astype(float); L=a.mean(2,keepdims=True); shop=14<=i<22 or i==31
    v=a*.8 if shop else (L+(a-L)*.62)*.8; a=a*(1-g)+v*g
    p=((i%6)*S,(i//6)*S); A.paste(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')),p); K.paste(Image.fromarray((np.where((m>.3)&(m<.7),0,np.where(m<=.3,.5,1))*255).astype('uint8')).resize((256,256),Image.LANCZOS),((i%6)*256,(i//6)*256))
# capas lisas tintables: 32 mamposteria, 33 sillares, 34 ladrillo, 35 lamas de persiana
def neu(a,base,k=1): a=a.mean(2,keepdims=True)*.75+a*.25; m=a.mean((0,1)); return np.clip(base/255+(a-m)*k,0,1)
y=np.mgrid[0:S,0:S][0]*60/S%1; sl=np.repeat((.98-.5*np.clip(y-.62,0,1)/.38-.12*(1-np.clip(y/.25,0,1)))[...,None],3,2)
def rep(a,n): h=Image.fromarray((a*255).astype('uint8')).resize((S//n,S//n),Image.LANCZOS); t=Image.new('RGB',(S,S)); [t.paste(h,(i*(S//n),j*(S//n))) for i in range(n) for j in range(n)]; return np.asarray(t).astype(float)/255
for i,a in {32:neu(flatten(ph('rustic_stone_wall_02')),205,1.15),33:neu(flatten(ph('medieval_blocks_05')),215,1.1),34:rep(neu(flatten(ph('brick_wall_001')),205,1.1),2),35:sl}.items():
    p=((i%6)*S,(i//6)*S); A.paste(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).resize((S,S),Image.LANCZOS),p); K.paste(255,(p[0]//2,p[1]//2,p[0]//2+256,p[1]//2+256))
A.save(f'{O}/fac.webp','WEBP',quality=80,method=6); K.convert('RGB').save(f'{O}/facm.webp','WEBP',quality=60,method=6); print('fac',os.path.getsize(f'{O}/fac.webp')//1000,os.path.getsize(f'{O}/facm.webp')//1000)
# ---- asfalto
a=flatten(ac('Asphalt012')); a=np.repeat(a.mean(2,keepdims=True),3,2); c=flatten(ph('aerial_asphalt_01'),60); c=c.mean(2,keepdims=True); save(to(a,(92,91,90),1.25)*(1+(c-c.mean())*1.3),'asph',74,(768,768))
# ---- panot de pastillas (loseta de 20 cm con 4 pastillas), 1,6 m
n=1024; t=n/8; y,x=np.mgrid[0:n,0:n]; tile=((x//t)+(y//t)*8).astype(int); u=(x%(t/2))/(t/2); v=(y%(t/2))/(t/2); d=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v)); dt=np.minimum(np.minimum(x%t,t-1-x%t),np.minimum(y%t,t-1-y%t))/t
b=flatten(ph('concrete_floor_02')); h=np.clip(d/.09,0,1); shade=.72+.28*h; edge=np.where((d<.12)&(v<.12),1.1,1)*np.where((d<.12)&(v>.88),.86,1); joint=np.where(dt<.012,.62,1); tone=1+(rs.rand(64)-.5)[tile]*.13
save(to(b,(168,163,154),.42)*(shade*edge*joint*tone)[...,None],'pave',76,(512,512))
# ---- paseo: loseta grande crema con cenefas tostadas, 6 m
n=1024; T=n/15; y,x=np.mgrid[0:n,0:n]; b=flatten(ph('concrete_floor_02')); q=((x//T)+(y//T)*15).astype(int); ty=(y//T).astype(int); tx=(x//T).astype(int)
col=np.where(((ty%15==0)|(ty%15==1)|(tx%15==0))[...,None],np.array([178,132,104.]),np.array([216,204,184.]))/255; dj=np.minimum(np.minimum(x%T,T-1-x%T),np.minimum(y%T,T-1-y%T)); s=np.clip(.66+dj*.17,0,1)*(1+(rs.rand(225)-.5)[q]*.09)
save((col+(b-b.mean())*.3)*s[...,None],'prom',76,(768,768))
save(to(flatten(ph('clay_roof_tiles_02')),(190,112,78),.75),'tile',74,(512,512))
save(to(flatten(ph('concrete_floor_02')),(205,203,198),.55),'roof',70,(384,384))
save(ph('palm_tree_bark') if os.path.exists(f'{E}/ph/palm_tree_bark.jpg') or 'palm_tree_bark' in json.load(open(f'{E}/ph_tex.json')) else ph('brown_planks_03'),'bark',72,(256,512))
# ---- terreno: tierra, arena, cesped, plaza, bosque, roca
gr=to(flatten(ac('Grass001')),(92,112,52),1.15); g4=flatten(ac('Grass004'))
pd=flatten(ph('park_dirt')); pd=pd*.45+pd.mean(2,keepdims=True)*.55; L=[to(pd,(166,142,106),1.2),to(flatten(ph('coast_sand_03')),(218,196,158),.55),gr*.7+to(g4,(108,120,58),1.2)*.3,None,to(flatten(ph('forest_ground_05')),(112,92,62),1.2),to(flatten(ph('sandy_gravel')),(158,148,132),1.4)]
n=1024; T=n/8; y,x=np.mgrid[0:n,0:n]; q=((x//T)+(y//T)*8).astype(int); dj=np.minimum(np.minimum(x%T,T-1-x%T),np.minimum(y%T,T-1-y%T)); L[3]=to(b,(182,174,160),.5)*(np.clip(.7+dj*.12,0,1)*(1+(rs.rand(64)-.5)[q]*.1))[...,None]
M=Image.new('RGB',(512*3,512*2))
for i,a in enumerate(L): M.paste(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).resize((512,512),Image.LANCZOS),((i%3)*512,(i//3)*512))
M.save(f'{O}/suelo.webp','WEBP',quality=74,method=6); print('suelo',os.path.getsize(f'{O}/suelo.webp')//1000)
