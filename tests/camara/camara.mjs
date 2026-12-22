// Vida de la cámara: peticiones a la vez, apagar mientras se pide, celulares que solo pueden tener una cámara
// abierta, video que no arranca, pista que termina, imagen congelada o negra al volver, exposición que se quita
// cuando vuelve la luz, y cuántas veces se copia el cuadro para medir el brillo.
// Uso: node tests/camara/camara.mjs
import { instalar, el } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 412, H: 860 });

// ---------------------------------------------------------------- celular simulado
const abiertas = new Set();
const cel = { espera: 5, exclusiva: false, preferida: 'principal', falla: '', pedidas: 0, alAbrir: null, caps: {}, ordenes: [] };
const ETI = { principal: 'camera2 0, facing back', angular: 'camera2 2, facing back' };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
navigator.mediaDevices = {
  async getUserMedia(c) {
    cel.pedidas++;
    await dormir(cel.espera);
    const err = (n) => Object.assign(new Error(n), { name: n });
    if (cel.falla) throw err(cel.falla);
    if (cel.exclusiva && abiertas.size) throw err('NotReadableError');
    const id = c.video && c.video.deviceId ? c.video.deviceId.exact : cel.preferida;
    const oy = [];
    const p = { id, label: ETI[id], readyState: 'live', pedido: c.video, addEventListener: (t, f) => t === 'ended' && oy.push(f),
      stop() { this.readyState = 'ended'; abiertas.delete(p); }, getSettings: () => ({ deviceId: id }),
      getCapabilities: () => cel.caps, async applyConstraints(o) { cel.ordenes.push(o.advanced[0]); },
      terminar() { this.readyState = 'ended'; abiertas.delete(p); oy.forEach((f) => f()); } };
    abiertas.add(p);
    if (cel.alAbrir) cel.alAbrir(p);
    return { getTracks: () => [p], getVideoTracks: () => [p] };
  },
  async enumerateDevices() { return Object.entries(ETI).map(([deviceId, label]) => ({ kind: 'videoinput', deviceId, label })); },
};
const video = el('cam');
Object.assign(video, { currentTime: 0, readyState: 4, videoWidth: 1920, videoHeight: 1080, paused: false, play: async () => { video.paused = false; } });
// reloj de salud a mano
let tic = null;
const siReal = globalThis.setInterval;
globalThis.setInterval = (f, ms) => { if (ms === 1000) { tic = f; return { unref() {} }; } return siReal(f, ms); };
globalThis.clearInterval = ((ci) => (h) => { if (h && h.unref && !h.ref) tic = null; else ci(h); })(globalThis.clearInterval);

const C = await import('../../www/js/camera.js');
const { camara, salud } = C;
const una = () => [...abiertas][0];

// ---------------------------------------------------------------- dos peticiones a la vez
let r = await Promise.all([C.iniciarCamara(video), (C.reiniciarIntento(), camara.intentada = false, C.iniciarCamara(video))]);
ok(r[0] && r[1] && abiertas.size === 1 && cel.pedidas === 1, `dos toques seguidos: una sola petición (${cel.pedidas}) y una cámara abierta (${abiertas.size})`);
C.detenerCamara(video);
ok(abiertas.size === 0 && !camara.activa, 'al volver al menú se apaga');

// ---------------------------------------------------------------- volver al menú con el permiso en pantalla
let p = C.iniciarCamara(video);
C.detenerCamara(video);
r = await p; await dormir(10);
ok(r === false && abiertas.size === 0 && !camara.activa && !camara.error && !camara.pidiendo, 'volver al menú mientras se pide: la cámara que llega tarde se apaga (no queda encendida en el menú)');
p = C.iniciarCamara(video); C.detenerCamara(video);
r = await Promise.all([p, C.iniciarCamara(video)]); await dormir(10);
ok(r[1] === true && abiertas.size === 1 && camara.activa && camara.stream === video.srcObject, 'cancelar y volver a jugar enseguida: queda solo la cámara nueva');
C.detenerCamara(video);

// ---------------------------------------------------------------- una sola cámara a la vez + el navegador abre la gran angular
const C2 = await import('../../www/js/camera.js?otra'); // módulo limpio: aún no conoce la principal
cel.exclusiva = true; cel.preferida = 'angular'; cel.pedidas = 0;
await C2.iniciarCamara(video);
ok(C2.camara.activa && abiertas.size === 1 && una().id === 'principal', `celular que no deja abrir dos cámaras: queda la trasera principal (${C2.camara.etiqueta})`);
C2.detenerCamara(video); cel.pedidas = 0;
await C2.iniciarCamara(video);
ok(cel.pedidas === 1 && una().id === 'principal', 'la segunda partida abre la principal directo, sin abrir y cerrar otra');
ok(una().pedido.frameRate.ideal === 30 && una().pedido.width.ideal === 1920, 'pide 1920×1080 a 30 cuadros');
C2.detenerCamara(video); cel.exclusiva = false; cel.preferida = 'principal';

// ---------------------------------------------------------------- la pista muere mientras se abre / el video no responde
cel.alAbrir = (x) => setTimeout(() => x.terminar(), 1);
video.play = () => dormir(20);
await C.iniciarCamara(video);
ok(!camara.activa && camara.error === 'NotReadableError' && !camara.pidiendo, 'otra app la toma mientras se abre: error claro, no una cámara "activa" muerta');
cel.alAbrir = null; camara.intentada = false; camara.error = '';
video.play = () => new Promise(() => {});
const t0 = Date.now();
await C.iniciarCamara(video);
ok(camara.activa && Date.now() - t0 < 4500, `video.play() que nunca responde: la partida empieza igual (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
video.play = async () => { video.paused = false; };

// ---------------------------------------------------------------- brillo: cuántas copias del cuadro
let copias = 0; const im = { luz: 0.45, firma: 1, mueve: true };
C.ponerMuestreo(() => { copias++; if (im.mueve) im.firma++; return { luz: im.luz, firma: im.firma }; });
const seg = (n) => { for (let i = 0; i < n; i++) { if (im.mueve) video.currentTime += 1; if (tic) tic(); } };
seg(6); copias = 0; seg(30);
ok(copias === 10 && !salud.virtual, `con buena imagen se copia el cuadro ${copias} veces en 30 s (antes 30)`);

// ---------------------------------------------------------------- segundo plano
im.mueve = false; document.hidden = true; seg(20);
ok(!salud.virtual && salud.malaT === 0, '20 s en segundo plano no cuentan como imagen congelada');
document.hidden = false; video.paused = true; C.alVolverPantalla(); await dormir(1);
ok(!video.paused, 'al volver, si Android dejó el video en pausa, sigue');
const vieja = una(); cel.pedidas = 0;
seg(6); await dormir(30);
ok(cel.pedidas === 1 && vieja.readyState === 'ended' && abiertas.size === 1 && camara.activa, 'volvió congelada y sin aviso de la pista: se abre de nuevo sola');
im.mueve = true; seg(3);
ok(!salud.virtual, 'y se ve otra vez');
im.mueve = false; cel.pedidas = 0;
for (let i = 0; i < 90; i++) { seg(1); await dormir(1); }
for (let i = 0; i < 10; i++) { seg(5); await dormir(8); }
ok(cel.pedidas <= 2 && cel.pedidas >= 1 && salud.virtual, `si sigue congelada no insiste sin fin (${cel.pedidas} intentos) y queda la escena virtual`);
im.mueve = true; seg(12);

// ---------------------------------------------------------------- la luz vuelve
cel.caps = { exposureMode: ['continuous'], exposureCompensation: { min: -8, max: 8 } }; cel.ordenes.length = 0;
im.luz = 0.05; seg(1); await dormir(2); seg(4); await dormir(2);
ok(cel.ordenes.length >= 1 && cel.ordenes.every((o) => o.exposureCompensation <= 2), `poca luz: sube la exposición sin pasar de +2 (${cel.ordenes.map((o) => o.exposureCompensation)})`);
im.luz = 0.85; seg(4); await dormir(2);
ok(cel.ordenes.at(-1).exposureCompensation === 0, 'prenden la luz: quita la exposición extra (la imagen no queda blanca)');

// ---------------------------------------------------------------- luz en el borde
cel.caps = {};
const L = await import('../../www/js/luz.js');
let saltos = 0, avisosLuz = 0, bAnt = 0, oAnt = null;
for (let i = 0; i < 20; i++) {
  im.luz = i % 2 ? 0.078 : 0.084; C.revisarSalud(video, 1);
  const b = L.brilloVideo(); if (i > 1 && Math.abs(b - bAnt) > 0.2) saltos++; bAnt = b;
  if (oAnt !== null && salud.oscura !== oAnt) avisosLuz++; oAnt = salud.oscura;
}
ok(saltos === 0 && avisosLuz <= 1, `luz justo en el límite: el brillo no salta (${saltos}) ni el aviso parpadea (${avisosLuz})`);
im.luz = 0.45; seg(3);

// ---------------------------------------------------------------- se pierde en plena partida
let avisos = 0; C.alPerderCamara(() => avisos++);
una().terminar();
ok(!camara.activa && camara.perdida && avisos === 1 && !camara.intentada, 'la pista termina: se marca perdida y se avisa una vez');
await C.iniciarCamara(video);
ok(camara.activa && !camara.perdida && abiertas.size === 1, 'y se puede volver a pedir');
C.detenerCamara(video);
ok(abiertas.size === 0, `ninguna cámara abierta al final (${abiertas.size})`);
process.exit(process.exitCode || 0);
