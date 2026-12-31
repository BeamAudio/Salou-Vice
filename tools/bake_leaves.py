# Copas de arbol a partir de hojas y ramas fotografiadas (Poly Haven, CC0): data/tex/leaf.webp, pine.webp, pbark.webp
import sys,json,subprocess,os,math,random
from PIL import Image,ImageEnhance,ImageFilter
import numpy as np
E=sys.argv[1]; random.seed(5)
def get(m,k,n):
    f=f'{E}/tw/{n}'
    if not os.path.exists(f): d=json.load(open(f'{E}/tw/{m}.json')); q=d[k]['1k']; q=q.get('png') or q['jpg']; subprocess.run(['curl','-s','-m','60','-o',f,q['url']])
    return Image.open(f)
def cut(m,kd,ka,boxes):
    d=get(m,kd,f'{m}_{kd}.img').convert('RGB'); a=get(m,ka,f'{m}_{ka}.img'); a=np.asarray(a.convert('I' if a.mode.startswith('I') else 'L')).astype(float); a=Image.fromarray((a/a.max()*255).astype('uint8')).resize(d.size); o=[]
    from scipy import ndimage as nd
    for b in boxes:
        c=d.crop(b).convert('RGBA'); q=np.asarray(a.crop(b)).copy(); l,n=nd.label(q>60); sz=[nd.sum(q>60,l,i+1) for i in range(n)]
        if m.startswith('pine'): rgb=np.asarray(c)[...,:3].astype(float); tx=[np.abs(np.diff(rgb.mean(2),axis=1))[(l==i+1)[:,1:]].mean() if sz[i]>800 else 0 for i in range(n)]; sz=[s*t for s,t in zip(sz,tx)]
        q[l!=1+int(np.argmax(sz))]=0; c.putalpha(Image.fromarray(q)); o.append(c.crop(c.getchannel('A').getbbox()))
    return o
leaves=cut('island_tree_02','leaves_diff','leaves_alpha',[(8,10,155,420),(165,10,345,400),(370,30,490,360),(515,40,665,380),(690,10,840,430),(10,620,190,1010),(210,580,380,1015),(410,600,580,1015)])
twigs=cut('pine_tree_01','twig_diff','twig_alpha',[(20,30,230,440),(640,340,950,540)])
def card(src,n,size,spread,mode):
    S=1024; im=Image.new('RGBA',(S,S),(0,0,0,0)); L=[]
    R=[(k*6.283/11+random.uniform(-.3,.3), spread*random.uniform(.55,1.15)) for k in range(11)]
    for i in range(n):
        ra,rl=R[i%11]; t=random.random()**.7; j=(18+46*(1-t)); x=S/2+math.cos(ra)*rl*t+random.gauss(0,j*.55); y=S/2+math.sin(ra)*rl*t+random.gauss(0,j*.55); a=ra+random.uniform(-.5,.5); z=i/n; L.append((x,y,z,a))
    for x,y,z,a in L:
        c=random.choice(src); k=size*(.75+random.random()*.5)/max(c.size); c=c.resize((max(2,int(c.width*k)),max(2,int(c.height*k))),Image.LANCZOS)
        ang=-math.degrees(a)-90+random.uniform(-50,50) if mode=='pine' else -math.degrees(a)-90+random.uniform(-80,80); c=c.rotate(ang,expand=True,resample=Image.BICUBIC)
        al=c.getchannel('A'); b=(.42+.62*z)*(1.12-.24*y/S)*random.uniform(.85,1.12); c=ImageEnhance.Brightness(c.convert('RGB')).enhance(b); c=ImageEnhance.Color(c).enhance(.85 if mode!='pine' else 1.1); im.paste(c,(int(x-c.width/2),int(y-c.height/2)),al)
    a=im.getchannel('A').resize((512,512),Image.LANCZOS); rgb=np.asarray(im).astype(float); w=rgb[...,3:]/255; mean=(rgb[...,:3]*w).sum((0,1))/w.sum(); q=rgb[...,:3]*w+mean*(1-w); print(mean.round())
    return Image.merge('RGBA',(*Image.fromarray(q.astype('uint8')).resize((512,512),Image.LANCZOS).split(),a))
def tint(im,col,s):
    a=np.asarray(im).astype(float); m=(a[...,:3]*(a[...,3:]/255)).sum((0,1))/(a[...,3]/255).sum(); a[...,:3]=np.clip(a[...,:3]*(np.array(col)/m)**s,0,255); return Image.fromarray(a.astype('uint8'),'RGBA')
for n,im in (('leaf',tint(card(leaves,520,104,430,'leaf'),(84,98,46),.8)),('pine',tint(card(twigs,230,215,400,'pine'),(74,90,48),.9))):
    im.save(f'data/tex/{n}.webp','WEBP',quality=76,method=6,exact=True); print(n,os.path.getsize(f'data/tex/{n}.webp')//1000,'KB')
b=Image.open(f'{E}/tw/tree_small_02__tree_small_02_branch_diff_1k.jpg').resize((256,256),Image.LANCZOS); b.save('data/tex/tbark.webp','WEBP',quality=70)
f=f'{E}/ph/pine_bark.jpg'
if not os.path.exists(f): d=json.loads(subprocess.run(['curl','-s','https://api.polyhaven.com/files/pine_bark'],capture_output=True).stdout); subprocess.run(['curl','-s','-o',f,d['Diffuse']['1k']['jpg']['url']])
Image.open(f).convert('RGB').resize((256,256),Image.LANCZOS).save('data/tex/pbark.webp','WEBP',quality=70)
