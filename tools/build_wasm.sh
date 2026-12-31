#!/bin/sh
# compila wasm/geo.c y lo deja en src/geo_wasm.js (base64) para que viaje dentro del HTML
set -e
clang --target=wasm32 -O3 -nostdlib -fno-builtin -Wl,--no-entry -Wl,--export=__heap_base -o /tmp/geo.wasm wasm/geo.c
printf "// generado por tools/build_wasm.sh a partir de wasm/geo.c: no editar\nexport const GEO = '%s';\n" "$(base64 -w0 /tmp/geo.wasm)" > src/geo_wasm.js
