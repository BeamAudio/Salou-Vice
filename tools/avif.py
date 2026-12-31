"""Recodifica una imagen (stdin) en AVIF (stdout) con la calidad dada; si no gana nada, la deja igual."""
import sys, io
from PIL import Image
a = sys.stdin.buffer.read(); b = io.BytesIO()
Image.open(io.BytesIO(a)).save(b, 'AVIF', quality=int(sys.argv[1]), speed=3)
sys.stdout.buffer.write(b.getvalue() if len(b.getvalue()) < len(a) else a)
