# Descarga la zona Cambrils-Salou-La Pineda-aeropuerto de Overture Maps (datos OpenStreetMap)
import re,os,io,requests,concurrent.futures as cf
import pyarrow.parquet as pq, pyarrow.compute as pc, pyarrow as pa
R='2026-12-16.0'; H='https://overturemaps-us-west-2.s3.amazonaws.com/'
b=(1.022,41.040,1.215,41.170)
S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=40,max_retries=4))
class RF(io.RawIOBase):
    def __init__(s,k,n): s.k,s.n,s.p=k,n,0
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0): s.p=o if w==0 else (s.p+o if w==1 else s.n+o); return s.p
    def read(s,n=-1):
        if n<0:n=s.n-s.p
        if n==0:return b''
        r=S.get(H+s.k,headers={'Range':f'bytes={s.p}-{s.p+n-1}'},timeout=120); r.raise_for_status(); s.p+=len(r.content); return r.content
def one(kn):
    f=pq.ParquetFile(RF(*kn)); md=f.metadata; ix={md.schema.column(i).path:i for i in range(md.num_columns)}
    out=[]
    for g in range(md.num_row_groups):
        rg=md.row_group(g); st=lambda c:rg.column(ix['bbox.'+c]).statistics
        try:
            if st('xmin').min>b[2] or st('xmax').max<b[0] or st('ymin').min>b[3] or st('ymax').max<b[1]: continue
        except AttributeError: pass
        t=f.read_row_group(g); B=t['bbox'].combine_chunks()
        m=pc.and_(pc.and_(pc.less(B.field('xmin'),b[2]),pc.greater(B.field('xmax'),b[0])),pc.and_(pc.less(B.field('ymin'),b[3]),pc.greater(B.field('ymax'),b[1])))
        t=t.filter(m)
        if t.num_rows: out.append(t)
    return out
for th,ty in [('base','water'),('base','land'),('base','land_use'),('base','infrastructure'),('transportation','segment'),('buildings','building')]:
    o=f'data/{ty}.parquet'
    if os.path.exists(o): continue
    x=S.get(H,params={'list-type':2,'prefix':f'release/{R}/theme={th}/type={ty}/'}).text
    ks=[(k,int(n)) for k,n in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',x)]
    with cf.ThreadPoolExecutor(24) as ex: ts=[t for l in ex.map(one,ks) for t in l]
    t=pa.concat_tables(ts,promote_options='permissive'); pq.write_table(t,o); print(ty,len(ks),t.num_rows,flush=True)
