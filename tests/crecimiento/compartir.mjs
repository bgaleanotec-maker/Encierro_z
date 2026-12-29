// Compartir resultado: texto ES/EN con enlace, imagen generada sin foto por defecto, orden de respaldo
// (archivo → texto → WhatsApp). Uso: node tests/crecimiento/compartir.mjs
import { pathToFileURL } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { instalar } from '../juego/dom.mjs';

const require = createRequire(import.meta.url);
const { createCanvas } = require('/opt/node-tools/node_modules/@napi-rs/canvas');
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const OUT = process.env.OUT || new URL('../../docs/capturas', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 411, H: 914, url: 'http://localhost:8080/' });
const C = await import(pathToFileURL(base + '/js/crecimiento/compartir.js').href);
const { t, setLang } = await import(pathToFileURL(base + '/js/i18n.js').href);
const { CONFIG } = await import(pathToFileURL(base + '/js/config.js').href);

console.log('texto para compartir');
const enlace = C.enlaceJuego();
ok(enlace === CONFIG.webUrl.replace(/\/+$/, '') + '/?ref=tarjeta', `enlace del juego con origen y sin datos personales: ${enlace}`);
setLang('es', { guardar: false });
const d = { puntos: 2450, bajas: 31, modo: t('crec.modo.solo'), esc: t('esc.apagon'), enlace };
const es = C.textoCompartir(d, t);
ok(es.includes('2450') && es.includes('Apagón') && es.includes(CONFIG.nombre) && es.endsWith(enlace) && !/\{\w+\}/.test(es), 'ES: ' + es);
const vs = C.textoCompartir(Object.assign({}, d, { versus: true, modo: t('crec.modo.todos') }), t);
ok(vs.includes('31') && vs.includes('Todos contra todos') && !vs.includes('2450'), 'ES guerra: ' + vs);
setLang('en', { guardar: false });
const en = C.textoCompartir(Object.assign({}, d, { esc: t('esc.apagon'), modo: t('crec.modo.solo') }), t);
ok(en.includes('Blackout') && !en.includes('no install') && en.endsWith(enlace), 'EN, sin prometer que se juega sin la app: ' + en);
setLang('es', { guardar: false });
const wa = C.urlWhatsappTexto(es);
ok(wa.startsWith('https://wa.me/?text=') && decodeURIComponent(wa.slice(20)) === es, 'respaldo por WhatsApp con el texto codificado');

console.log('imagen');
const cv = createCanvas(C.ANCHO, C.ALTO);
let error = null;
try { C.dibujarTarjeta(cv.getContext('2d'), { titulo: CONFIG.nombre, valor: 2450, etiqueta: 'puntos', modo: 'Solo', esc: 'Apagón', oleada: 'Oleada 6', reto: 'Racha: 3 días', pie: 'encierroz.example.com', foto: null }); } catch (e) { error = e; }
ok(!error, 'dibuja la tarjeta sin foto (por defecto)' + (error ? ': ' + error.message : ''));
const px = cv.getContext('2d').getImageData(C.ANCHO / 2, 3, 1, 1).data;
ok(px[0] > 150 && px[1] < 60, 'franja del color de la marca arriba');
try { mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + '/crec-tarjeta-compartir.png', cv.toBuffer('image/png')); } catch (e) { /* opcional */ }
const foto = createCanvas(64, 48); const fg = foto.getContext('2d'); fg.fillStyle = '#00ff00'; fg.fillRect(0, 0, 64, 48);
const cv2 = createCanvas(C.ANCHO, C.ALTO);
C.dibujarTarjeta(cv2.getContext('2d'), { valor: 1, etiqueta: 'x', foto });
const p2 = cv2.getContext('2d').getImageData(C.ANCHO / 2, 60, 1, 1).data;
ok(p2[1] > p2[0] + 30, 'con foto (solo si el jugador la pidió) la foto queda arriba');

console.log('orden de respaldo');
const nav = globalThis.navigator;
const lienzo = { toBlob: (f) => f(new Blob(['x'], { type: 'image/png' })) };
let llamado = null;
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: Object.assign({}, nav, { canShare: () => true, share: async (o) => { llamado = o; } }) });
ok(await C.compartir(lienzo, 'hola', 'T') === 'archivo' && llamado.files && llamado.files.length === 1 && llamado.text === 'hola', 'con archivos: comparte imagen + texto');
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: Object.assign({}, nav, { canShare: () => false, share: async (o) => { llamado = o; } }) });
ok(await C.compartir(lienzo, 'hola', 'T') === 'texto' && !llamado.files, 'sin soporte de archivos: comparte solo texto');
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: Object.assign({}, nav, { canShare: () => true, share: async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; } }) });
ok(await C.compartir(lienzo, 'hola', 'T') === 'cancelado', 'si el jugador cancela no abre nada más');
let abierto = '';
globalThis.open = (u) => { abierto = u; return {}; };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: Object.assign({}, nav, { share: undefined, canShare: undefined }) });
ok(await C.compartir(lienzo, 'hola amigo', 'T') === 'whatsapp' && abierto === 'https://wa.me/?text=hola%20amigo', 'sin hoja de compartir: WhatsApp');
