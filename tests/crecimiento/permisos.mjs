// Permisos explicados antes de pedirlos y caminos cuando el jugador dice que no o la cámara está bloqueada.
// Uso: node tests/crecimiento/permisos.mjs
import { pathToFileURL } from 'node:url';
import { instalar, el, errores } from '../juego/dom.mjs';

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 411, H: 914, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: false }) } });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });

// Cámara simulada: el permiso empieza en "prompt"; getUserMedia responde según `respuesta`.
let respuesta = 'NotAllowedError', pedidas = 0, estadoPermiso = 'prompt';
const pista = { addEventListener() {} };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: Object.assign({}, globalThis.navigator, {
  mediaDevices: { getUserMedia: async () => { pedidas++; if (respuesta === 'ok') return { getVideoTracks: () => [pista] }; const e = new Error('x'); e.name = respuesta; throw e; } },
  permissions: { query: async () => ({ state: estadoPermiso, onchange: null }) },
}) });
el('cam').play = async () => {};
const esperar = () => new Promise((r) => setTimeout(r, 5));

const P = await import(pathToFileURL(base + '/js/crecimiento/permisos.js').href);
console.log('decisión (pura)');
const s0 = { usaCamara: true, hayApi: true, estado: 'prompt', camaraActiva: false, rechazoSesion: false, explicadoSesion: false, pideMovimiento: false };
ok(P.decidir(s0).explicar === true, 'permiso sin decidir: primero la explicación');
ok(P.decidir({ ...s0, estado: 'granted' }).explicar === false && P.decidir({ ...s0, estado: 'granted' }).pedirCamara, 'ya concedido: directo, sin pantalla extra');
ok(P.decidir({ ...s0, estado: 'denied' }).explicar === false && P.decidir({ ...s0, estado: 'denied' }).pedirCamara, 'bloqueado: sin explicar (el sistema no preguntará); se intenta para mostrar cómo activarla');
ok(P.decidir({ ...s0, rechazoSesion: true }).pedirCamara === false, 'si dijo "Jugar sin cámara", no se vuelve a insistir en la sesión');
ok(P.decidir({ ...s0, usaCamara: false }).pedirCamara === false && !P.decidir({ ...s0, usaCamara: false }).explicar, 'escenario sin cámara (niebla): no se pide la cámara');
ok(P.decidir({ ...s0, usaCamara: false, pideMovimiento: true }).explicar, 'iPhone sin cámara: se explica el movimiento');
ok(P.decidir({ ...s0, hayApi: false }).explicar === false, 'navegador sin cámara: no hay tarjeta previa');
ok(P.claveError('NotAllowedError').tarjeta && P.claveError('NotAllowedError').reintentar, 'bloqueada: tarjeta con Reintentar');
ok(P.claveError('NotReadableError').clave === 'crec.perm.ocupada', 'ocupada por otra app: mensaje propio');
ok(P.claveError('NotFoundError').tarjeta === false, 'sin cámara física: aviso corto, sin tarjeta');
ok(P.claveError('sin-api', false).clave === 'crec.perm.inseguro', 'http sin seguridad: explica que hace falta https');

console.log('flujo en el juego');
await import(pathToFileURL(base + '/js/main.js').href);
const { G } = globalThis.__juego;
const { camara } = await import(pathToFileURL(base + '/js/camera.js').href);
await esperar();
ok(P.perm.estado === 'prompt', 'lee el estado del permiso sin pedirlo');
// 1) Jugar solo -> explicación; "Jugar sin cámara" -> no se pide nada y el juego sigue
el('btnSolo').click();
let ui = P._ui();
ok(P.abierta() && ui.titulo.textContent === 'Tu cuarto será el escenario', `tarjeta previa: "${ui.titulo.textContent}"`);
ok(/solo en tu celular/.test(ui.texto.textContent) && /nada se graba ni se envía/.test(ui.texto.textContent), 'dice para qué es y que nada se graba ni se envía');
ok(pedidas === 0, 'el sistema todavía no pidió la cámara');
ok(el('pTutorial').hidden === false, 'el tutorial queda listo debajo (no se pierde el paso)');
ui.no.click();
ok(!P.abierta() && pedidas === 0 && camara.error === 'rechazado', '"Jugar sin cámara": no se pide, se sigue sin cámara');
for (let i = 0; i < 3; i++) el('tutSiguiente').click();
ok(G.estado === 'juego', 'la partida empieza sin cámara');
// 2) Nueva sesión simulada: acepta, el sistema la niega -> tarjeta de bloqueada con Reintentar
P.perm.rechazoSesion = false; P.perm.explicadoSesion = false; camara.intentada = false; camara.error = '';
G.estado = 'titulo';
P.preparar(el('cam'));
ui = P._ui();
ui.si.click();
await esperar();
ok(pedidas === 1, 'al tocar "Activar cámara" se pide el permiso del sistema (dentro del toque)');
ok(P.abierta() && ui.titulo.textContent === 'La cámara está bloqueada', `negada: "${ui.titulo.textContent}"`);
ok(ui.si.textContent === 'Reintentar' && /Permisos › Cámara › Permitir/.test(P._ui().nota.textContent), 'ofrece Reintentar y explica cómo permitirla: ' + P._ui().nota.textContent);
// Reintentar después de dar permiso en los ajustes
respuesta = 'ok';
ui.si.click();
await esperar();
ok(pedidas === 2 && camara.activa && !P.abierta(), 'Reintentar con permiso: la cámara arranca y la tarjeta se cierra');
// 3) Cámara ocupada
camara.activa = false; camara.intentada = false; camara.error = ''; respuesta = 'NotReadableError'; P.perm.estado = 'granted';
P.preparar(el('cam'));
await esperar();
ok(P.abierta() && P._ui().titulo.textContent === 'La cámara está ocupada', 'cámara ocupada por otra app: tarjeta con Reintentar');
P._ui().no.click();
ok(!P.abierta() && camara.error === 'rechazado', '"Seguir sin cámara" cierra y sigue');
// 4) Partida sola que arranca debajo de la tarjeta queda en pausa hasta responder
P.perm.rechazoSesion = false; P.perm.explicadoSesion = false; P.perm.estado = 'prompt'; camara.intentada = false; camara.error = ''; respuesta = 'ok';
G.estado = 'juego'; G.coop = false;
P.preparar(el('cam'));
P.vigilarJuego();
ok(G.estado === 'pausa', 'si la partida arrancó debajo de la tarjeta, se pausa');
P._ui().si.click();
ok(G.estado === 'juego', 'al responder, sigue la partida');
await esperar();
ok(errores.length === 0, `sin errores (${errores.length})`);
