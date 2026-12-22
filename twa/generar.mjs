// Genera twa/salida/twa-manifest.json (para Bubblewrap) y twa/salida/assetlinks.json (para el sitio)
// a partir de marca.json y de las huellas SHA-256 de las llaves.
//
// Uso:
//   node twa/generar.mjs --sha256 AA:BB:...  [--sha256 CC:DD:...]  [--llave C:/Users/tu/llaves-android/upload.jks]
//                         [--version-code 2]
//   - Primera huella: la de "Firma de apps" en Play Console (Integridad de la app > Firma de apps > SHA-256).
//   - Segunda (opcional): la de tu llave de subida, para que funcione también el APK que instalas tú:
//       keytool -list -v -keystore ~/llaves-android/upload.jks -alias upload   (línea "SHA256:")
// El host sale de marca.json > webUrl. Mientras sea el de ejemplo, el script avisa y no sirve para publicar.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);
const marca = JSON.parse(readFileSync(new URL('marca.json', raiz), 'utf8'));
const args = process.argv.slice(2);
const valores = (nombre) => args.flatMap((a, i) => (a === nombre && args[i + 1] ? [args[i + 1]] : []));

const host = new URL(marca.webUrl).host;
const huellas = valores('--sha256').map((h) => h.trim().toUpperCase());
const malas = huellas.filter((h) => !/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(h));
if (malas.length) {
  console.error(`Huella SHA-256 inválida (deben ser 32 pares hex separados por ":"): ${malas.join(', ')}`);
  process.exit(1);
}
const llave = valores('--llave')[0] || '../upload.jks';
// La TWA reemplaza a la app de Capacitor con el mismo packageId: su versionCode debe ser mayor al último publicado.
const versionCode = Number(valores('--version-code')[0] || (Number(marca.versionCode || 1) + 1));

const relleno = {
  HOST: host,
  NOMBRE: marca.nombre,
  NOMBRE_CORTO: marca.nombreCorto || marca.nombre,
  COLOR_FONDO: marca.colorFondo || '#0b0b0d',
  RUTA_LLAVE: llave.replace(/\\/g, '/'),
  VERSION: marca.version || '1.0.0',
  VERSION_CODE: String(versionCode),
};
const llenar = (s) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in relleno ? relleno[k] : m));

const manifiesto = JSON.parse(llenar(readFileSync(new URL('twa/twa-manifest.plantilla.json', raiz), 'utf8')));
if (manifiesto.packageId !== marca.appId) {
  console.error(`El packageId de la plantilla (${manifiesto.packageId}) no coincide con marca.json (${marca.appId}).`);
  process.exit(1);
}
const enlaces = JSON.parse(readFileSync(new URL('twa/assetlinks.plantilla.json', raiz), 'utf8'));
enlaces[0].target.package_name = marca.appId;
enlaces[0].target.sha256_cert_fingerprints = huellas;

const salida = new URL('twa/salida/', raiz);
mkdirSync(salida, { recursive: true });
writeFileSync(new URL('twa-manifest.json', salida), JSON.stringify(manifiesto, null, 2) + '\n');
writeFileSync(new URL('assetlinks.json', salida), JSON.stringify(enlaces, null, 2) + '\n');

console.log(`Listo: twa/salida/twa-manifest.json (host ${host}, versionCode ${versionCode})`);
console.log(`       twa/salida/assetlinks.json (${huellas.length} huella(s)) → publicar en https://${host}/.well-known/assetlinks.json`);
if (/example\.(com|org)$/.test(host)) console.warn('Aviso: marca.json > webUrl todavía es la dirección de ejemplo. Cámbiala cuando exista el sitio.');
if (!huellas.length) console.warn('Aviso: sin huellas, Chrome no verificará la app y mostrará la barra de dirección.');
