#!/bin/sh
# Publica dist/index.html en la rama main, solo si las pruebas pasan y el juego carga y se juega de verdad en un navegador.
# uso: tools/publica.sh <carpeta con la rama main> "mensaje"
set -e
cd "$(dirname "$0")/.."
npm test > /tmp/sv_pruebas.log 2>&1 || { grep -E "^not ok|error:" /tmp/sv_pruebas.log; echo "PRUEBAS MAL: no se publica"; exit 1; }
grep -E "^# (pass|fail)" /tmp/sv_pruebas.log
npm run build | tail -1 && node tests/presupuesto.mjs > /dev/null
node tests/browser/carga.cjs || { echo "NO CARGA: no se publica"; exit 1; }
cp dist/index.html "$1/index.html" && cd "$1" && git add index.html && git commit -q -m "$2" && git push origin HEAD:main 2>&1 | tail -1
