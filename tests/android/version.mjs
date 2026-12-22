// Versión mínima (www/js/version.js). Uso: node tests/android/version.mjs
import { readFileSync } from 'node:fs';
import { montar, ok, base, mod, espera } from './comun.mjs';
setInterval(() => {}, 1000); // mantiene vivo el proceso mientras se prueban los tiempos límite
let respuesta = () => ({ status: 200, data: { versionCode: 1, version: '1.0.0', versionMinima: 1 } });
const M = montar({ nativo: true, responder: (p, m, x) => (p === 'CapacitorHttp' ? respuesta(x) : {}) });
const { CONFIG } = await mod('js/config.js');
const V = await mod('js/version.js');
const { G } = await mod('js/game.js');
const { coop } = await mod('js/coop.js');
G.estado = 'titulo';
const PLAY = 'https://play.google.com/store/apps/details?id=co.cumpliasoft.encierroz';

const archivo = JSON.parse(readFileSync(base + '/version.json', 'utf8'));
ok(V.leerMinima(archivo) === 1, 'el version.json publicado es válido y no bloquea a nadie');
const malos = [null, undefined, '', 'hola', '<html>', '[]', [], {}, { versionMinima: 5 }, { versionCode: 9, versionMinima: '5' }, { versionCode: 9, versionMinima: 5.5 },
  { versionCode: 9, versionMinima: 0 }, { versionCode: 9, versionMinima: -1 }, { versionCode: 9, versionMinima: NaN }, { versionCode: 9, versionMinima: 1e12 }, { versionCode: 5, versionMinima: 6 }, 'x'.repeat(5000)];
ok(malos.every((m) => V.leerMinima(m) === null), `${malos.length} respuestas dañadas se ignoran (también exigir una versión que no existe)`);
ok(V.leerMinima('{"versionCode":9,"versionMinima":5}') === 5, 'acepta el texto si el servidor no dice que es JSON');

const nuevo = { status: 200, data: { versionCode: 7, version: '1.2.0', versionMinima: 7, url: 'https://malo.example/app.apk', playStoreUrl: 'https://malo.example' } };
respuesta = () => nuevo; CONFIG.playStoreUrl = '';
ok(await V.revisarVersion() === false && !V._capa(), 'sin dirección de Google Play en la app no bloquea');
CONFIG.playStoreUrl = PLAY;
G.estado = 'juego';
ok(await V.revisarVersion() === true && (!V._capa() || V._capa().hidden), 'en plena partida no aparece');
G.estado = 'titulo'; coop.s = {};
await V.revisarVersion(); ok(!V._capa() || V._capa().hidden, 'en una sala tampoco');
coop.s = null; await V.revisarVersion();
ok(V._capa() && !V._capa().hidden && V._capa()._boton.href === PLAY, 'en el menú sí, y el botón va a la dirección de la app (no a la que llegó por la red)');
const ll = M.llamadas.filter((x) => x.p === 'CapacitorHttp').pop();
ok(ll.m === 'request' && ll.x.url === CONFIG.webUrl + '/version.json' && ll.x.connectTimeout <= 4000 && ll.x.readTimeout <= 4000, `pide ${ll.x.url} con el HTTP nativo y tiempo límite`);

respuesta = () => { throw new Error('sin internet'); };
ok(await V.revisarVersion() === true && V.minimaGuardada() === 7, 'sin internet vale lo último que se supo');
respuesta = () => ({ status: 200, data: { versionCode: 7, versionMinima: 1 } });
ok(await V.revisarVersion() === false && V._capa().hidden, 'si el sitio baja el mínimo, se desbloquea');
for (const [n, r] of [['error 404', () => ({ status: 404, data: 'x' })], ['error 500', () => ({ status: 500, data: nuevo.data })], ['página HTML', () => ({ status: 200, data: '<html>' })], ['sin red', () => Promise.reject(new Error('UnknownHost'))]]) {
  respuesta = r; ok(await V.revisarVersion() === false, `${n}: se juega normal`);
}
respuesta = () => new Promise(() => {});
const t0 = Date.now(); await V.revisarVersion(150); const ms = Date.now() - t0;
ok(ms >= 140 && ms < 1000, `respuesta que nunca llega: se corta en ${ms} ms`);
let libre = false; respuesta = () => new Promise(() => {}); V.iniciarVersion(); libre = true;
ok(libre && V._capa().hidden, 'al abrir no espera la respuesta');

// partida que termina con bloqueo pendiente
respuesta = () => nuevo; G.estado = 'juego'; await V.revisarVersion(); ok(V._capa().hidden, 'llega durante la partida: espera');
G.estado = 'titulo'; await espera(1200); ok(!V._capa().hidden, 'y sale al volver al menú');
process.exit();
