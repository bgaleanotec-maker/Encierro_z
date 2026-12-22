// Fallos de interfaz encontrados con la prueba hostil, cada uno en su propio "celular" (hilo) con el árbol real.
// Uso: node tests/juego/interfaz.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const CASOS = ['deslizar', 'dobleSolo', 'otraPantalla', 'volverCreando', 'descargar', 'dedoPegado', 'escapeTienda', 'foco', 'invitadoPresenta', 'reconectando'];
if (isMainThread) {
  let mal = 0;
  for (const c of CASOS) {
    const r = await new Promise((res) => { const w = new Worker(new URL(import.meta.url), { workerData: c }); let l = null; w.on('message', (m) => { l = m; }); w.on('error', (e) => res([[false, c + ': ' + e.stack]])); w.on('exit', () => res(l || [[false, c + ': terminó sin informe']])); });
    for (const [ok, m] of r) { console.log((ok ? '  ✓ ' : '  ✗ ') + m); if (!ok) mal++; }
  }
  console.log(mal ? `${mal} fallo(s)` : 'Todo bien');
  process.exit(mal ? 1 : 0);
}

const D = await import('./dom-real.mjs');
const { $, tocar, despachar, avanzar, errores } = D;
const log = [];
const ok = (c, m) => log.push([!!c, m]);
const L = JSON.stringify({ tutorialVisto: true, avisoLuz: true });
let camaraMs = 0;
const camara = { getUserMedia: () => new Promise((si) => setTimeout(() => { const p = { stop() {}, addEventListener() {}, getSettings: () => ({}), label: '' }; si({ getTracks: () => [p], getVideoTracks: () => [p] }); }, camaraMs)), enumerateDevices: async () => [] };
async function abrir(o = {}) {
  D.instalar({ W: 360, H: 640, storage: { 'sv.ajustes.v1': L, ...(o.storage || {}) }, url: o.url, camara: o.camara, nativo: o.nativo });
  if (o.permiso) navigator.permissions = { query: async () => ({ state: o.permiso }) };
  if (o.antes) o.antes();
  await import('../../www/js/main.js');
  await avanzar(300);
  return globalThis.__juego.G;
}
const boton = (con, modo = 'zombis') => document.querySelectorAll('button').find((b) => b.dataset.con === con && b.dataset.modo === modo);
const visible = () => document.querySelectorAll('.pantalla').filter((p) => p.visible).map((p) => p.id).join();
const desliza = (el) => !despachar(el, 'touchmove').defaultPrevented;

const casos = {
  async deslizar() {
    await abrir({ storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
    ok(desliza($('btnTienda')) && desliza(document.querySelector('.esc-op')), 'el título se desliza con el dedo (en 360×640 los botones de abajo no caben)');
    ok(desliza(document.querySelector('.aviso-luces p')), 'el aviso de luces se desliza (en horizontal no cabe)');
    tocar(document.querySelector('.aviso-luces button'));
    tocar(boton('solo', 'poligono'));
    await avanzar(100);
    ok(document.querySelector('.pol-nivel') && desliza(document.querySelector('.pol-nivel')), 'la lista de niveles del Polígono se desliza');
    ok(!desliza($('toque')), 'en el juego el arrastre no mueve la página');
  },
  async dobleSolo() {
    camaraMs = 1200;
    const G = await abrir({ camara, permiso: 'granted' });
    let veces = 0; const antes = G.ui.alEmpezar; G.ui.alEmpezar = () => { veces++; antes(); };
    const Cal = await import('../../www/js/calibracion.js');
    tocar(boton('solo')); await avanzar(150); tocar(boton('solo'));
    ok($('avisoGlobal').textContent === 'Abriendo la cámara…', `mientras abre la cámara avisa: "${$('avisoGlobal').textContent}"`);
    await avanzar(3000);
    ok(Cal.cal.activa && G.estado === 'titulo', 'dos toques en Solo con la cámara abriendo: la partida no corre debajo de la calibración');
    tocar($('calSaltar')); await avanzar(400);
    ok(G.estado === 'juego' && veces === 1, `empieza una sola partida (${veces}): no gasta dos cargas del kit`);
  },
  async otraPantalla() {
    camaraMs = 1200;
    const G = await abrir({ camara, permiso: 'granted' });
    tocar(boton('solo')); await avanzar(100); tocar(boton('amigos')); await avanzar(3000);
    ok(G.estado === 'titulo' && visible() === 'pNombre', 'si mientras abre la cámara se va a "Con amigos", no arranca la partida sola encima');
    tocar($('btnNombreVolver')); const C = await import('../../www/js/camera.js'); C.detenerCamara($('cam'));
    tocar(boton('solo')); await avanzar(100); tocar($('btnTienda')); await avanzar(3000);
    ok(G.estado === 'titulo' && $('pTienda').visible, 'ni debajo de la Tienda');
  },
  async volverCreando() {
    const G = await abrir();
    const Co = await import('../../www/js/coop.js'), net = await import('../../www/js/net.js');
    // red de mentira: PeerJS que tarda 3 s en abrir
    globalThis.Peer = function () { const oy = {}; this.on = (e, f) => { (oy[e] = oy[e] || []).push(f); }; this.off = () => {}; this.destroy = () => {}; this.disconnect = () => {}; this.once = this.on; setTimeout(() => (oy.open || []).forEach((f) => f('x')), 3000); };
    void net;
    tocar(boton('amigos')); await avanzar(50); tocar($('btnNombreOk')); await avanzar(500);
    ok($('btnNombreOk').disabled, 'creando sala…');
    tocar($('btnNombreVolver')); await avanzar(50); tocar(boton('solo')); await avanzar(400);
    const jugaba = G.estado;
    await avanzar(6000);
    ok(jugaba === 'juego' && G.estado === 'juego' && visible() === '' && !Co.activo(), `tocar Volver mientras se crea la sala: al llegar no interrumpe la partida (pantalla "${visible()}", sala ${Co.activo()})`);
  },
  async descargar() {
    const G = await abrir();
    tocar(boton('solo')); await avanzar(300);
    tocar(document.querySelectorAll('.arma')[2]);
    ok(visible() === 'pApp', 'web: arma de la app muestra el aviso');
    tocar($('btnDescargar')); tocar($('btnAppCerrar')); tocar($('btnPausa')); await avanzar(600);
    ok(G.estado === 'pausa' && visible() === 'pPausa', 'Descargar + Ahora no + Pausa: el menú de pausa no desaparece');
    tocar($('btnSeguir')); tocar(document.querySelectorAll('.arma')[2]); tocar($('btnDescargar')); await avanzar(100);
    D.esconder(true); await avanzar(800);
    ok(G.estado === 'pausa', 'con Google Play al frente la partida sigue en pausa');
    D.esconder(false); await avanzar(100);
    ok(visible() === 'pPausa', 'al volver espera en el menú de pausa');
    tocar($('btnSeguir')); ok(G.estado === 'juego', 'y sigue');
  },
  async dedoPegado() {
    const G = await abrir();
    tocar(boton('solo')); await avanzar(300);
    despachar($('btnDisparar'), 'pointerdown', { pointerId: 7 });
    ok(G.gatillo, 'disparando con el dedo puesto');
    D.esconder(true); await avanzar(100); D.esconder(false); // entra una llamada: no llega pointerup
    tocar($('btnSeguir'));
    despachar($('btnDisparar'), 'pointerdown', { pointerId: 9 }); despachar($('btnDisparar'), 'pointerup', { pointerId: 9 });
    ok(!G.gatillo, 'al volver de otra app, el botón de disparar no queda pegado');
  },
  async escapeTienda() {
    const G = await abrir();
    tocar(boton('solo')); await avanzar(300); tocar($('btnPausa')); tocar($('btnTiendaPausa')); await avanzar(100);
    ok($('pTienda').visible, 'tienda abierta desde la pausa');
    despachar(document.body, 'keydown', { code: 'Escape', key: 'Escape' });
    ok(!$('pTienda').visible && G.estado === 'pausa', 'Escape cierra la tienda y la partida sigue en pausa');
  },
  async foco() {
    await abrir();
    tocar(boton('solo')); await avanzar(300); tocar($('btnPausa'));
    ok(document.activeElement && document.activeElement.textContent === 'Pausa', 'al abrir la pausa el foco va a su título (TalkBack la lee)');
    const mal = document.querySelectorAll('.pantalla').filter((p) => p.id !== 'pTitulo' && p.id !== 'pPresenta' && (p.getAttribute('role') !== 'dialog' || !p.getAttribute('aria-labelledby') || !$(p.getAttribute('aria-labelledby'))));
    ok(!mal.length, `cada cuadro dice qué es (role y título)${mal.map((p) => ' ' + p.id)}`);
  },
  async invitadoPresenta() {
    await abrir({ url: 'https://encierro-z.onrender.com/' });
    ok(visible() === 'pPresenta' && desliza($('presMensaje')), 'la presentación del invitado se desliza');
  },
  async reconectando() {
    const G = await abrir();
    const S = await import('../../www/js/screens.js');
    const Co = await import('../../www/js/coop.js');
    tocar(boton('solo')); await avanzar(300);
    Co.coop.enPartida = true; Co.coop.alAnfitrionCallado(true);
    ok(G.estado === 'pausa' && S.pantallaActual() === null, 'el anfitrión no responde: pausa sin menú');
    tocar($('btnPausa'));
    ok(visible() === 'pPausa', 'mientras reconecta, Pausa abre el menú (antes no hacía nada durante 20 s)');
    Co.coop.enPartida = false;
  },
};
try { await casos[workerData](); } catch (e) { ok(false, workerData + ': ' + e.stack); }
for (const e of errores) ok(false, workerData + ': error ' + (e.stack || e));
parentPort.postMessage(log);
process.exit(0);
