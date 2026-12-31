#!/bin/sh
# genera todos los vehiculos en paralelo: tools/veh/todo.sh <python con numpy,skimage,meshoptimizer,trimesh,embreex> <salida>
cd "$(dirname "$0")"; PY=$1; OUT=$2; mkdir -p "$OUT"
for n in sedan suv sport van hatch; do echo "$PY modelos.py $OUT $n > $OUT/$n.log 2>&1"; done > "$OUT/lista"
for n in bus tramc tramm moto vespa patin; do echo "$PY otros.py $OUT $n > $OUT/$n.log 2>&1"; done >> "$OUT/lista"
[ -f aviones.py ] && for n in avion avioneta; do echo "$PY aviones.py $OUT $n > $OUT/$n.log 2>&1" >> "$OUT/lista"; done
tr '\n' '\0' < "$OUT/lista" | xargs -0 -P 4 -I{} sh -c '{}'
