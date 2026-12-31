"""Coherencia entre fotos del mismo muro. Uso: python3 medir.py <dir_trabajo> (tras correlar.py)"""
import sys, pickle, glob, numpy as np
D = sys.argv[1]; sys.argv = ['x', D]
sys.path.insert(0, __file__.rsplit('/', 1)[0]); import correlar as c
mejor = {}
for f in glob.glob(D+'/celdas/*.pkl'):
    for j, l in pickle.load(open(f, 'rb')).items():
        for x in l: c.guarda(mejor, j, x)
U = lambda x: np.unpackbits(x[1])[:x[2][0]*x[2][1]].reshape(x[2]).astype(bool)
d = []; n = 0
for j, l in mejor.items():
    for x in l[1:]:
        n += 1; r = c.desfase(l[0][3], U(l[0]), x[3], U(x))
        if r: d.append(r[0])
print(f'muros {len(mejor)} · parejas {n} · medibles {len(d)} · desfase mediano {np.median(d) if d else -1:.2f} m · dentro de 0,5 m: {sum(v <= .5 for v in d)} · cubiertos>=45%: {sum(U(l[0]).mean() >= .45 for l in mejor.values())}')
