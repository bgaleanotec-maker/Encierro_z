// `npm run marca` sobre una copia: version.json, versionMinima, enlaces de la app. Uso: node tests/android/marca.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ok } from './comun.mjs';
const raiz = new URL('../..', import.meta.url).pathname, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'marca-'));
for (const f of ['scripts/marca.mjs', 'marca.json', 'capacitor.config.json', 'www/js/config.js', 'www/manifest.webmanifest', 'www/version.json', 'android/app/build.gradle', 'android/app/src/main/AndroidManifest.xml']) {
  fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.copyFileSync(path.join(raiz, f), path.join(tmp, f));
}
const lee = (f) => fs.readFileSync(path.join(tmp, f), 'utf8');
const original = JSON.parse(lee('marca.json'));
const correr = (x) => { fs.writeFileSync(path.join(tmp, 'marca.json'), JSON.stringify({ ...original, ...x })); return spawnSync('node', ['scripts/marca.mjs'], { cwd: tmp, encoding: 'utf8' }); };
let r = correr({}); ok(r.status === 0 && lee('www/version.json') === fs.readFileSync(raiz + '/www/version.json', 'utf8'), 'version.json está al día con marca.json');
ok(lee('www/js/config.js') === fs.readFileSync(raiz + '/www/js/config.js', 'utf8') && !/versionMinima|huellas/.test(lee('www/js/config.js')), 'config.js igual y sin datos de publicación');
ok(correr({ versionMinima: undefined }).status === 0 && JSON.parse(lee('www/version.json')).versionMinima === 1, 'sin versionMinima vale 1');
ok(correr({ versionCode: 3, versionMinima: 4 }).status === 1, 'versionMinima mayor que versionCode: se rechaza');
ok(correr({ versionMinima: '2' }).status === 1 && correr({ versionMinima: 0 }).status === 1, 'versionMinima mal escrita: se rechaza');
ok(!fs.existsSync(path.join(tmp, 'www/.well-known/assetlinks.json')), 'sin huellas no se publica assetlinks.json');
const h = Array(32).fill('AB').join(':'); r = correr({ huellasFirma: [h], webUrl: 'https://otro.example.org/' });
ok(r.status === 0 && JSON.parse(lee('www/.well-known/assetlinks.json'))[0].target.sha256_cert_fingerprints[0] === h, 'con huellas lo genera');
ok(/hostEnlaces: "otro\.example\.org"/.test(lee('android/app/build.gradle')), 'el sitio de los enlaces sale de webUrl');
ok(/\$\{hostEnlaces\}/.test(lee('android/app/src/main/AndroidManifest.xml')), 'y el manifiesto lo usa');
ok(correr({ huellasFirma: ['ab:cd'] }).status === 1, 'huella mal escrita: se rechaza');
fs.rmSync(tmp, { recursive: true });
