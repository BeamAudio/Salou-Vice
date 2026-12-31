import pyarrow.parquet as pq, collections as C
def T(n): return pq.read_table(f'data/{n}.parquet')
b=T('building').to_pylist()
print(b[0].keys()); print('h',sum(x['height'] is not None for x in b),'fl',sum(x['num_floors'] is not None for x in b),'name',sum(bool(x['names']) for x in b))
print(C.Counter((x['sources'] or [{}])[0].get('dataset') for x in b)); print(C.Counter(x['class'] for x in b).most_common(25)); print(C.Counter(x['roof_shape'] for x in b).most_common(5))
for n in ['segment','water','land','land_use','infrastructure']:
    d=T(n).to_pylist(); print('\n##',n,[k for k in d[0].keys()]); print(C.Counter((x['subtype'],x['class']) for x in d).most_common(60))
s=[x for x in T('segment').to_pylist() if x['class']=='primary'][0]; s.pop('geometry');print(s)
