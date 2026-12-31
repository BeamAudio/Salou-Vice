// Ejecuta todas las pruebas de navegador (cada archivo *.cjs de esta carpeta, salvo lib.cjs y run.cjs)
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const dir = __dirname;
const archivos = fs.readdirSync(dir).filter(f => f.endsWith('.cjs') && f !== 'lib.cjs' && f !== 'run.cjs').sort();
let fallos = 0;
for (const f of archivos) {
  console.log('== ' + f);
  try {
    execFileSync(process.execPath, [path.join(dir, f)], { stdio: 'inherit', timeout: 900000 });
  } catch (e) {
    fallos++;
    console.log('FALLA ' + f + (e.status ? ' (codigo ' + e.status + ')' : ' ' + e.message));
  }
}
console.log(fallos ? fallos + ' prueba(s) con fallos' : 'todas las pruebas de navegador pasan');
process.exitCode = fallos ? 1 : 0;
