// Imagen de la cámara (informe del dueño: "se ve oscuro, pixelado y lento" en un webview de Android).
// Con un video falso cuyos cuadros controla la prueba: imagen normal, con poca luz (aclarar, exposición,
// aviso con linterna, contraste), negra y congelada (pasa sola a la escena virtual y vuelve), ajuste Brillo,
// escenario claro por defecto, cámara trasera principal y resolución pedida.
// Uso: node tests/juego/v2-luz.mjs
import { instalar, el, errores } from './dom.mjs';

const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const { view } = instalar({ W: 412, H: 860, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });

// ---------------------------------------------------------------- cámara simulada
const pedidos = [], ordenes = [];
let caps = { torch: true, exposureMode: ['manual', 'continuous'], exposureCompensation: { min: -2, max: 2, step: 0.33 } };
function pista(label, deviceId) {
  return {
    label, kind: 'video', readyState: 'live', addEventListener() {}, stop() { this.readyState = 'ended'; },
    getCapabilities: () => caps, getSettings: () => ({ deviceId }),
    applyConstraints(c) { ordenes.push(c); return Promise.resolve(); },
  };
}
const DISPOSITIVOS = [
  { kind: 'videoinput', deviceId: 'frontal', label: 'camera2 1, facing front' },
  { kind: 'videoinput', deviceId: 'gran-angular', label: 'camera2 2, facing back' },
  { kind: 'videoinput', deviceId: 'principal', label: 'camera2 0, facing back' },
  { kind: 'audioinput', deviceId: 'mic', label: 'mic' },
];
navigator.mediaDevices = {
  async getUserMedia(c) {
    pedidos.push(c);
    const v = c.video || {};
    const id = v.deviceId ? v.deviceId.exact : 'gran-angular'; // el navegador eligió la gran angular con facingMode
    const p = pista(DISPOSITIVOS.find((d) => d.deviceId === id).label, id);
    return { getVideoTracks: () => [p], getTracks: () => [p] };
  },
  async enumerateDevices() { return DISPOSITIVOS; },
};
const video = el('cam');
Object.assign(video, { currentTime: 0, readyState: 4, videoWidth: 1920, videoHeight: 1080, muted: false, play: () => Promise.resolve() });

const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const { G, paso } = globalThis.__juego;
const C = await import(R + 'camera.js'), Esc = await import(R + 'escenarios.js'), L = await import(R + 'luz.js');
const { settings } = await import(R + 'settings.js');
const world = await import(R + 'world.js');

// cuadros controlados: brillo, si la imagen cambia y si el reloj del video avanza
const cuadro = { luz: 0.45, mueve: true, firma: 1 };
C.ponerMuestreo(() => { if (cuadro.mueve) cuadro.firma++; return { luz: cuadro.luz, firma: cuadro.firma }; });
const revisar = (seg) => { for (let i = 0; i < seg; i++) { if (cuadro.mueve) video.currentTime += 1; C.revisarSalud(video, 1); } };

ok(Esc.idActual() === 'casa', 'con cámara disponible el escenario por defecto ya es "Tu casa" (antes era Apagón)');
const si = globalThis.setInterval; globalThis.setInterval = () => 0; // la prueba hace las revisiones a mano
await C.iniciarCamara(video);
globalThis.setInterval = si;
ok(C.camara.activa, 'cámara abierta');
const primero = pedidos[0].video;
ok(primero.width.ideal === 1920 && primero.height.ideal === 1080 && primero.facingMode.ideal === 'environment', 'pide la cámara trasera a 1920×1080');
ok(pedidos.length === 2 && pedidos[1].video.deviceId.exact === 'principal' && C.camara.etiqueta === 'camera2 0, facing back', 'el navegador abrió la gran angular: cambia a la trasera principal (camera2 0)');
ok(C.elegirPrincipal([{ kind: 'videoinput', deviceId: 'a', label: 'Back Ultra Wide Camera' }, { kind: 'videoinput', deviceId: 'b', label: 'Back Camera' }]) === 'b' && C.elegirPrincipal([{ kind: 'videoinput', deviceId: 'x', label: '' }]) === null, 'descarta ultra gran angular; sin etiquetas no cambia nada');
paso(1 / 60);
ok(Esc.idActual() === 'casa' && Esc.actual().capa === null, 'con cámara, el escenario por defecto es "Tu casa", claro y sin capa oscura');
Esc.elegir('apagon'); ok(Esc.idActual() === 'apagon', 'Apagón solo si se elige'); Esc.elegir('casa');

// ---------------------------------------------------------------- imagen normal
el('btnSolo').click();
for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 25));
G.estado = 'juego';
revisar(3); paso(1 / 60);
ok(!C.salud.oscura && !C.salud.virtual && Esc.verCamara(), 'buena luz: se ve la cámara, sin avisos');
ok(!document.body.classList.contains('poca-luz') && !video.style.filter && world.luzAmbiente.contraste === 0, 'sin aclarar ni contraste extra');

// ---------------------------------------------------------------- poca luz
cuadro.luz = 0.05; revisar(1); paso(1 / 60);
await new Promise((r) => setTimeout(r, 5));
ok(C.salud.oscura && !C.salud.virtual, `poca luz (brillo medio ${C.salud.luz}): sigue la cámara`);
ok(document.body.classList.contains('poca-luz'), 'quita el tinte y aclara la viñeta (clase poca-luz)');
ok(/brightness\(1\.[0-9]+\)/.test(video.style.filter) && L.brilloVideo() > 1.5, `aclara la imagen: ${video.style.filter}`);
const expo = ordenes.find((o) => o.advanced && o.advanced[0].exposureCompensation !== undefined);
ok(expo && expo.advanced[0].exposureMode === 'continuous' && expo.advanced[0].exposureCompensation > 0, `pide más exposición a la cámara: ${JSON.stringify(expo && expo.advanced[0])}`);
ok(world.luzAmbiente.contraste > 0.9, `zombis y arma con contraste extra (${world.luzAmbiente.contraste.toFixed(2)})`);
const aviso = L.elementoAviso();
ok(aviso && !aviso.hidden && /poca luz/i.test(aviso.querySelector('span').textContent), `aviso que no bloquea: "${aviso && aviso.querySelector('span').textContent}"`);
const btn = aviso.querySelector('button.btn');
ok(!btn.hidden && btn.textContent === 'Usar linterna', 'con flash en el celular ofrece "Usar linterna"');
btn.click(); await new Promise((r) => setTimeout(r, 5));
ok(ordenes.some((o) => o.advanced && o.advanced[0].torch === true), 'el botón prende la linterna del celular');
ok(btn.textContent === 'Apagar linterna' && !aviso.hidden, 'y el botón pasa a "Apagar linterna"');
btn.click(); await new Promise((r) => setTimeout(r, 5));
revisar(4);
ok(!C.salud.virtual, 'poca luz no es pantalla negra: 4 s después sigue la cámara');

// ---------------------------------------------------------------- Brillo (ajuste)
cuadro.luz = 0.45; revisar(1);
settings.brillo = 1.3; L.aplicarLuz();
ok(video.style.filter === 'brightness(1.3)', `ajuste Brillo: ${video.style.filter}`);
settings.brillo = 1; L.aplicarLuz();
ok(!video.style.filter, 'Brillo 1: sin filtro (no cuesta nada)');

// ---------------------------------------------------------------- imagen negra
const centro = () => { const d = view.getContext('2d').getImageData(206, 300, 1, 1).data; return (d[0] + d[1] + d[2]) / 3; };
cuadro.luz = 0.009; // rgb ≈ (1,3,2), lo que medía el celular del dueño
revisar(2); paso(1 / 60);
ok(!C.salud.virtual && Esc.verCamara(), 'negra 2 s: todavía espera');
revisar(1); paso(1 / 60);
ok(C.salud.virtual && !Esc.verCamara() && document.body.classList.contains('sin-video'), 'negra 3 s: pasa sola a la escena virtual');
ok(centro() > 3, `ya no hay pantalla negra: el lienzo dibuja la escena (brillo ${centro().toFixed(0)} en el centro)`);
cuadro.luz = 0.4; revisar(1); paso(1 / 60);
ok(C.salud.virtual, 'un solo cuadro bueno no basta para volver');
revisar(1); paso(1 / 60);
ok(!C.salud.virtual && Esc.verCamara() && !document.body.classList.contains('sin-video'), 'con dos revisiones buenas vuelve a la cámara');

// ---------------------------------------------------------------- imagen congelada
cuadro.mueve = false; revisar(3); paso(1 / 60);
ok(C.salud.congelada && C.salud.virtual && !Esc.verCamara(), 'video congelado 3 s (brillo normal): escena virtual');
cuadro.mueve = true; revisar(2); paso(1 / 60);
ok(!C.salud.virtual && Esc.verCamara(), 'cuando llegan cuadros otra vez, vuelve la cámara');

// ---------------------------------------------------------------- sin poder leer la imagen
C.ponerMuestreo(() => ({ luz: -1, firma: 0 }));
revisar(4); paso(1 / 60);
ok(!C.salud.virtual && !C.salud.oscura, 'si el lienzo no puede leer el video pero el reloj avanza, no se toca nada');

C.detenerCamara(video); paso(1 / 60);
ok(!document.body.classList.contains('poca-luz') && !C.salud.virtual, 'al apagar la cámara todo vuelve a cero');
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit(process.exitCode || 0);
