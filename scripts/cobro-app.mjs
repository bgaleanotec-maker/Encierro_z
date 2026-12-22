// Prepara la app de Android para cobrar con Google Play SIN servidor. Se corre UNA vez, cuando se decida
// vender en la app de Android:   npm run cobro:app
//
//   1. Agrega la pieza de cobro @capgo/native-purchases (versión fija: es la última para Capacitor 7).
//   2. Sube el mínimo de Android de 6 a 7 (minSdkVersion 24), que es lo que pide esa pieza.
//
// No enciende el cobro: eso es proveedor: 'play' en www/js/cobro-config.js. La pieza agrega sola el permiso
// com.android.vending.BILLING, que Play Console exige para poder crear los productos.
// Para deshacerlo: npm uninstall @capgo/native-purchases, y minSdkVersion = 23.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const PIEZA = '@capgo/native-purchases@7.19.3', MINIMO = 24;
const raiz = new URL('..', import.meta.url).pathname;
const extra = process.argv.slice(2).filter((a) => a.startsWith('--')); // p. ej. --package-lock-only

execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--save-exact', PIEZA, ...extra],
  { cwd: raiz, stdio: 'inherit', shell: process.platform === 'win32' });

const gradle = raiz + 'android/variables.gradle';
const antes = readFileSync(gradle, 'utf8');
const m = /minSdkVersion = (\d+)/.exec(antes);
if (!m) throw new Error('No encontré minSdkVersion en android/variables.gradle');
if (Number(m[1]) < MINIMO) writeFileSync(gradle, antes.replace(m[0], `minSdkVersion = ${MINIMO}`));

console.log(`\nListo: pieza de cobro agregada y Android mínimo ${Math.max(MINIMO, Number(m[1]))}.
Falta: compilar, crear los productos en Play Console (npm run cobro:lista) y, al final, poner
proveedor: 'play' en www/js/cobro-config.js.`);
