import sys,glob,os,concurrent.futures as cf
from PIL import Image
src=sys.argv[1]; os.makedirs('data/people',exist_ok=True)
def one(d):
    t=glob.glob(d+'/Textures/*_color.tga'); f=lambda k:next((p for p in t if k in os.path.basename(p)),None)
    A=Image.new('RGBA',(1024,768),(0,0,0,255))
    for k,(x,y,s) in {'body':(0,0,512),'head':(512,0,512),'opacity':(0,512,256)}.items():
        if f(k): A.paste(Image.open(f(k)).convert('RGBA' if k=='opacity' else 'RGB').resize((s,s),Image.LANCZOS),(x,y))
    o='data/people/'+os.path.basename(d)+'.webp'; A.save(o,'WEBP',quality=72,method=6,alpha_quality=60,exact=False); return o,os.path.getsize(o)
ds=[os.path.dirname(os.path.dirname(p)) for p in glob.glob(src+'/Assets/Avatars/*/*/Export/*.fbx')]
with cf.ProcessPoolExecutor(4) as ex: r=list(ex.map(one,ds))
print(len(r),sum(b for a,b in r)/1e6,'MB')
