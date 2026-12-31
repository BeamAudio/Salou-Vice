# Empaqueta los modelos: niveles de detalle, oclusion y flujos cuantizados
from nucleo import *
import meshoptimizer as mo, json, gzip, struct
TR = (CRIS, LENT)
def octa(n):
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9); a = n[:, :2].copy(); s = n[:, 2] < 0; w = (1 - np.abs(n[:, [1, 0]])) * np.where(n[:, :2] >= 0, 1, -1); a[s] = w[s]; return np.clip(np.round(a * 127), -127, 127).astype(np.int16)
def zz(v): v = v.astype(np.int64); return np.where(v >= 0, v * 2, -v * 2 - 1)
def varint(v):
    o = bytearray()
    for x in v.tolist():
        while x > 127: o.append((x & 127) | 128); x >>= 7
        o.append(x)
    return bytes(o)
def cerca_un(q, e): return q
def ordena(m):
    """opaco primero y transparente al final, con orden de cache"""
    tr = np.isin(m.k, TR); L = []; 
    for g in (~tr, tr):
        if not g.any(): continue
        L.append(m.t[g])
    return L
def monta(m, ao, trans=True):
    # vertice unico por (pos, normal, clase, ao, uv): la clase va en el vertice
    key = np.concatenate([np.c_[m.t.reshape(-1), np.repeat(m.k, 3)]]); u, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1, 3); v = m.v[u[:, 0]]; n = m.n[u[:, 0]]; k = u[:, 1]; a = ao[u[:, 0]]; uv = m.uv[u[:, 0]]; tr = np.isin(m.k, TR) if trans else np.zeros(len(m.t), bool); P = []; cnt = [int((~tr).sum()), int(tr.sum())]
    for g in (~tr, tr):
        if not g.any(): continue
        ix = inv[g].reshape(-1).astype(np.uint32); o = np.zeros_like(ix); mo.optimize_vertex_cache(o, ix, len(ix), len(v)); P.append(o)
    ix = np.concatenate(P); _, f = np.unique(ix, return_index=True); od = ix[np.sort(f)]; rm = np.full(len(v), -1); rm[od] = np.arange(len(od)); return v[od], n[od], k[od], a[od], uv[od], rm[ix].astype(np.int64), cnt
def paquete(modelos, fich):
    """modelos: {nombre: {'lod':[Malla,...], 'meta':{}, 'ocl':Malla}}; gira +x -> +z (adelante) al guardar"""
    cab = {}; cuerpo = []; off = 0
    for nom, M in modelos.items():
        cab[nom] = {**M.get('meta', {}), 'lod': []}
        for li, m in enumerate(M['lod']):
            ao = m.ao; v, n, k, a, uv, ix, cnt = monta(m, ao, li == 0); R = lambda q: np.stack([-q[:, 2], q[:, 1], q[:, 0]], 1); v, n = R(v), R(n); lo, hi = v.min(0), v.max(0); e = float(max((hi - lo).max() / 65000, .0009)); q = np.round((v - lo) / e).astype(np.int64); d = zz(np.diff(q, axis=0, prepend=0)); assert d.max() < 1 << 18
            o = zz(np.diff((octa(n) // 2) * 2, axis=0, prepend=0)); F = [varint(d[:, i]) for i in range(3)] + [varint(o[:, i]) for i in range(2)] + [k.astype(np.uint8).tobytes(), np.diff(np.clip(np.round(a * 16) * 4, 0, 63).astype(np.int16), prepend=0).astype(np.int8).tobytes()]
            tuv = bool(np.any(uv)); F += [np.round(uv[:, i] * 255).astype(np.uint8).tobytes() for i in range(2)] if tuv else []
            hw = 0; c = []
            for i in ix.tolist():
                c.append(hw - i); hw += i == hw
            F.append(varint(np.array(c))); cab[nom]['lod'].append({'n': len(v), 'i': len(ix), 'g': cnt, 'e': e, 'o': [round(float(x), 5) for x in lo], 'f': [len(f) for f in F], 'uv': tuv}); cuerpo += F; off += sum(map(len, F))
    j = json.dumps(cab, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); raw = struct.pack('<I', len(j)) + j + b''.join(cuerpo); z = gzip.compress(raw, 9); open(fich, 'wb').write(z); return len(z)
def acaba(m, frac, err, ocl=None, n=72, dist=1.2, suelo=0., prune=False):
    m = simplifica(m, frac, err, False); m = suelda(m); m.ao = oclusion(m, ocl, n, dist, suelo)
    # suaviza el ruido entre vecinos
    i = m.t.reshape(-1); j = m.t[:, [1, 2, 0]].reshape(-1); s = np.zeros(len(m.v)); c = np.zeros(len(m.v))
    for _ in range(2):
        s[:] = 0; c[:] = 0; np.add.at(s, i, m.ao[j]); np.add.at(s, j, m.ao[i]); np.add.at(c, i, 1); np.add.at(c, j, 1); m.ao = np.where(c > 0, m.ao * .5 + .5 * s / np.maximum(c, 1), m.ao)
    return m
