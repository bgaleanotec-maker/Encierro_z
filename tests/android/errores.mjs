// Registro local de fallos (www/js/errores.js). Uso: node tests/android/errores.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { montar, ok, base, espera } from './comun.mjs';
const fuente = readFileSync(base + '/js/errores.js', 'utf8');

// Debe entenderlo un WebView viejo: solo sintaxis de 2015 o anterior.
const acorn = createRequire('/opt/node-tools/')('acorn');
let vieja = true; try { acorn.parse(fuente, { ecmaVersion: 5 }); } catch (e) { vieja = false; console.log(e.message); }
ok(vieja, 'sintaxis antigua (ES5): corre aunque el visor web no entienda el juego');
ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|nativePromise/.test(fuente), 'no tiene ninguna forma de enviar datos');
const html = readFileSync(base + '/index.html', 'utf8');
ok(html.indexOf('js/errores.js') > 0 && html.indexOf('js/errores.js') < html.indexOf('js/main.js'), 'se carga antes que el juego');

const consola = []; const ce = console.error; console.error = (...a) => consola.push(a.join(' '));
const M = montar({
  ua: 'Mozilla/5.0 (Linux; Android 14; SM-A155M Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36',
  storage: { 'sv.ajustes.v1': JSON.stringify({ nombre: 'Marcela' }) },
});
globalThis.screen = { width: 411, height: 914 };
(0, eval)(fuente);
const E = window.__errores;
E.ponerVersion('1.0.0 (1)');
const win = (t, e) => globalThis._wl[t].forEach((f) => f(e));

const err = new Error('x is undefined'); err.stack = 'TypeError: x\n    at dibujar (https://localhost/js/game.js:120:7)\n    at cuadro (https://localhost/js/game.js:88:3)';
win('error', { message: 'Uncaught TypeError: x is undefined', error: err, target: window });
win('unhandledrejection', { reason: new Error('Could not connect to peer co-cumpliasoft-encierroz-K7QXM') });
win('error', { target: { src: 'https://localhost/js/gun.js?v=2' } });
M.emitir('contextlost');
console.error('fallo de sala', new Error('Marcela no entró a https://encierro-z.onrender.com/?sala=K7QXM desde 190.24.1.33 marce@correo.co token abcdefghijabcdefghijabcdefghijabcdefghijABC'));
const inf = E.informe();
ok(E.lista().length === 5, `anota errores, promesas, archivos que no cargan, lienzo y consola (${E.lista().length})`);
ok(/game\.js:120 < game\.js:88/.test(inf) && /1\.0\.0 \(1\)/.test(inf), 'cada uno con versión y pila corta');
ok(/Android 14 · WebView 131 · SM-A155M/.test(inf), 'equipo: ' + inf.split('\n')[1]);
ok(!/Marcela|K7QXM|190\.24|marce@|abcdefghijabcdefghij/.test(inf + localStorage.getItem('sv.errores.v1')), 'sin nombre del jugador, código de sala, IP, correo ni claves');
ok(consola.length === 1, 'la consola sigue mostrando el error original');
console.error = ce;

let escrituras = 0; const si = localStorage.setItem; localStorage.setItem = (k, v) => { if (k === 'sv.errores.v1') escrituras++; si(k, v); };
for (let i = 0; i < 600; i++) win('error', { message: 'se repite en cada cuadro', error: err, target: window });
ok(E.lista().length === 6 && E.lista()[5].n === 600, `un error que se repite 600 veces ocupa un renglón (x${E.lista()[5].n})`);
ok(escrituras === 0, 'y no escribe en el almacenamiento en cada cuadro');
E.guardarYa(); ok(escrituras === 1, 'una sola escritura al guardar');
for (let i = 0; i < 50; i++) win('error', { message: 'distinto ' + 'abcdefghijklmnopqrstuvwxyz'[i % 26] + (i % 2), target: window });
ok(E.lista().length === 20, `guarda máximo 20 (${E.lista().length})`);

E.cierres([{ razon: 3, t: 1766400000000 }, { razon: 10, t: 1766400000000 }, { razon: 6, t: 1766400000000 }], 0);
ok((E.informe().match(/\| cierre \|/g) || []).length === 2 && /falta de memoria/.test(E.informe()) && /ANR/.test(E.informe()), 'cierres de Android: solo los anormales');

let copiado = ''; navigator.clipboard.writeText = async (x) => { copiado = x; };
ok(await E.copiar() === true && copiado === E.informe(), 'copiar deja el informe en el portapapeles');
navigator.clipboard.writeText = async () => { throw new Error('no'); };
ok(await E.copiar() === true, 'si el portapapeles falla, usa el método viejo');

// el juego no arrancó
window.__arranco = undefined;
E._noArranco();
const d = M.creados.find((e) => e.id === 'noArranco'); ok(!!d, 'si el juego no carga, sale un mensaje en vez de pantalla negra');
window.__arranco = {}; await espera(700); ok(d._fuera, 'y se quita solo si termina de cargar');
E.guardarYa();
E._noArranco(); ok(M.creados.filter((e) => e.id === 'noArranco').length === 1, 'con el juego cargado no aparece');
// daño en lo guardado
localStorage.setItem('sv.errores.v1', '{"roto":'); (0, eval)(fuente); ok(window.__errores.lista().length === 0, 'un registro dañado no impide arrancar');
process.exit();
