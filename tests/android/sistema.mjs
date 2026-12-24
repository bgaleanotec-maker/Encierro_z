// Segundo plano, pantalla encendida, permiso real y salida a WhatsApp. Uso: node tests/android/sistema.mjs
import { montar, ok, mod, el, espera } from './comun.mjs';
let camaraOk = true, sala = '', reto = '';
const M = montar({
  nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }), 'sv.record.v1': '100', 'sv.recordPendiente.v1': '900' },
  responder: (p, m) => (m === 'enlace' ? { sala, reto } : m === 'estado' ? { camara: camaraOk, cierres: [], cierreWeb: 0 } : {}),
});
let abiertas = 0, paradas = 0;
navigator.mediaDevices = { getUserMedia: async () => { abiertas++; const p = { stop() { paradas++; }, addEventListener() {}, getSettings: () => ({}), label: 'camera2 0, facing back' }; return { getTracks: () => [p], getVideoTracks: () => [p] }; } };
el('cam').play = async () => {};
await mod('js/main.js');
const { G, nuevaPartida } = await mod('js/game.js');
const { camara, iniciarCamara } = await mod('js/camera.js');
const { record } = await mod('js/settings.js');
const P = await mod('js/crecimiento/permisos.js');
const S = await mod('js/screens.js');
const Sis = await mod('js/sistema.js');
const Pu = await mod('js/puente.js');
const pantalla = () => M.llamadas.filter((x) => x.m === 'pantalla').map((x) => x.x.encendida);
ok(record() === 900 && localStorage.getItem('sv.recordPendiente.v1') === null, 'Android cerró la app en plena partida: el récord se recupera');
ok(pantalla().pop() === false, 'menú: la pantalla se puede apagar');
await iniciarCamara(el('cam'));
nuevaPartida(false); S.mostrar(null); G.puntos = 1200; Sis.revisarPantalla();
ok(pantalla().pop() === true, 'jugando: pantalla siempre encendida');

M.ocultar(true);
ok(paradas === 1 && !camara.activa, 'al salir (llamada, WhatsApp) suelta la cámara');
ok(G.estado === 'pausa' && localStorage.getItem('sv.recordPendiente.v1') === '1200' && pantalla().pop() === false, 'la partida queda en pausa, el puntaje a salvo y la pantalla se puede apagar');
M.ocultar(false); await espera(50);
ok(abiertas === 2 && camara.activa && G.estado === 'pausa', `al volver abre la cámara otra vez, una sola vez (${abiertas} aperturas), y sigue en pausa`);
ok(localStorage.getItem('sv.recordPendiente.v1') === null && record() === 900, 'si volvió, el récord lo decide el final de la partida');

ok(P.perm.estado === 'granted', 'permiso real leído de Android, no del WebView');
ok(P.decidir({ usaCamara: true, hayApi: true, estado: 'prompt', explicadoSesion: true }).explicar === false, 'la explicación de la cámara no se repite antes de cada partida');

sala = 'K7QXM'; G.estado = 'titulo'; S.mostrar('pTitulo'); M.ocultar(true); M.ocultar(false); await espera(20);
ok(S.pantallaActual() === 'pNombre', 'un enlace de invitación tocado en WhatsApp lleva a la sala');
ok(/^intent:\/\/encierro-z\.onrender\.com\/\?sala=K7QXM#Intent;scheme=https;package=com\.encierroz\.juego;.*;end$/.test(Sis.urlEnApp('K7QXM')), 'dirección para abrir la app desde Chrome');

sala = ''; { // un duelo que espera (modos/reto.js)
  const Cod = await mod('js/modos/reto-codigo.js');
  reto = Cod.codificar({ id: 1, nombre: 'Leo', esc: 0, pen: 0, sello: 0, pos: Array.from({ length: 40 }, (_, i) => [i / 20, -6, 0]), tiros: [[1, 0, 0, 1.2]] });
  G.estado = 'titulo'; S.mostrar('pTitulo'); M.ocultar(true); M.ocultar(false);
  for (let i = 0; i < 40 && S.pantallaActual() !== 'pReto'; i++) await espera(25);
  ok(S.pantallaActual() === 'pReto', 'y el enlace de un reto abre ese reto'); reto = '';
}

// salida a otras apps
let ventanas = 0; globalThis.open = () => { ventanas++; return null; };
globalThis.location = { href: '' }; Pu.abrirFuera('https://wa.me/?text=x');
ok(ventanas === 0 && location.href === 'https://wa.me/?text=x', 'app: WhatsApp se pide una sola vez');
globalThis.Capacitor = undefined; const pest = {}; let rasgos;
globalThis.open = (u, d, f) => { rasgos = f; return /noopener/.test(f || '') ? null : pest; }; globalThis.location = { href: 'juego' };
Pu.abrirFuera('https://wa.me/?text=x');
ok(location.href === 'juego' && pest.opener === null, 'web: abre otra pestaña y el juego (con su sala) se queda');
process.exit();
