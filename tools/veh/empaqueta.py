# une los paquetes de vehiculos en data/veh.bin.gz
import sys, gzip, json, struct, glob, os
cab = {}; cuerpo = []
for f in sorted(glob.glob(sys.argv[1] + '/*.bin.gz')):
    raw = gzip.decompress(open(f, 'rb').read()); n = struct.unpack('<I', raw[:4])[0]; c = json.loads(raw[4:4 + n]); p = 4 + n
    for nom, m in c.items():
        for L in m['lod']:
            l = sum(L['f']); 
            if nom not in cab: cuerpo.append(raw[p:p + l])
            p += l
        cab.setdefault(nom, m)
j = json.dumps(cab, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
out = gzip.compress(struct.pack('<I', len(j)) + j + b''.join(cuerpo), 9); open(sys.argv[2], 'wb').write(out); print(len(cab), 'modelos', len(out) // 1024, 'KB')
