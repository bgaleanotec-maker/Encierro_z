// Controles: botones táctiles multitoque, arrastre para girar, gestos, teclado y sacudida.
import * as Guia from './guia.js';
import { G, recargar, cambiarArma, ciclarArma, acercado, cambiarAumento, sinArma, sinGranadas, teclaMejora } from './game.js';
import { arrastrar } from './aim.js';
import { settings } from './settings.js';
import { initAudio, sfxCura } from './audio.js';
import { iniciarOrientacion, alRotar } from './orientacion.js';
import * as Gr from './granadas.js';
import * as Cb from './combate.js';
import { hudAviso } from './hud.js';
import { t } from './i18n.js';

const $ = (id) => document.getElementById(id);
const punteros = new Map();
const ultimoTap = { t: 0, x: 0, y: 0 };
let ganchos = { pausa: null, ayuda: null };

function sens() {
  return 0.0042 * (settings.sens || 1) * (1 - G.ads * 0.45) * Math.min(1, 1.5 / acercado()) * (G.sobre ? 0.6 : 1); // con aumento, el dedo mueve lo mismo en pantalla; sobre un zombi va más despacio, para no pasarse
}

// Botones sostenidos registrados, para poder soltarlos todos al rotar la pantalla.
const sostenidos = [];

/** Un toque del gatillo. Se recuerda 0,2 s: el que cae entre dos tiros o entre dos cuadros sale apenas se puede (se perdía cerca de la mitad con el magnum). */
function apretar() { G.gatillo = true; G.latch = false; G.pedido = 0.2; }

function botonSostenido(boton, alPresionar, alSoltar) {
  const activos = new Set();
  sostenidos.push({ boton, activos });
  boton.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    activos.add(e.pointerId);
    try { boton.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
    boton.classList.add('activo');
    alPresionar();
  });
  const fin = (e) => {
    if (!activos.delete(e.pointerId)) return;
    if (activos.size === 0) { boton.classList.remove('activo'); alSoltar(); }
  };
  boton.addEventListener('pointerup', fin);
  boton.addEventListener('pointercancel', fin);
  boton.addEventListener('lostpointercapture', fin);
}

// Lado del pulgar que dispara (derecho para diestros, izquierdo para zurdos).
// En ese lado se desliza (recargar / cambiar arma); en el otro se arrastra para apuntar.
export function enLadoDisparo(x) {
  const derecha = x >= window.innerWidth / 2;
  return settings.mano === 'izq' ? !derecha : derecha;
}

// Suelta todo lo que estuviera presionado (al rotar, al pausar, al perder el foco).
// Evita toques "pegados": tras rotar, el sistema a veces no envía pointerup.
export function cancelarToques() {
  punteros.clear();
  for (const s of sostenidos) {
    s.activos.clear();
    if (s.boton.classList) s.boton.classList.remove('activo');
  }
  G.gatillo = false; G.pedido = 0;
  G.apuntando = false;
  Gr.cancelar();
  Cb.cancelarCura();
}

// Vendar / botiquín: mantener el botón; soltar antes de tiempo cancela.
function empezarCura(tipo) {
  if (G.estado !== 'juego' || G.caido || sinArma()) return;
  const r = Cb.empezarCura(tipo);
  if (r && r !== 'ocupado') hudAviso(t('equipo.' + r), 1400);
  else if (!r) sfxCura(tipo);
}
function soltarCura(tipo) { if (Cb.C.curando === tipo) Cb.cancelarCura(); }

function granadaPresionar() {
  if (G.estado !== 'juego' || G.caido || sinGranadas()) return;
  if (!Gr.preparar() && Gr.inv.granadas <= 0) hudAviso(t('equipo.sinGranadas'), 1200);
}
function bengala() {
  if (G.estado !== 'juego' || G.caido || sinGranadas()) return;
  if (!Gr.lanzarBengala() && Gr.inv.bengalas <= 0) hudAviso(t('equipo.sinBengalas'), 1200);
}

// Zonas con desplazamiento propio: ahí no se frena touchmove (si se frena, no se deslizan aunque el CSS lo permita).
const DESLIZABLES = '.pantalla, .tarjeta, .pol-panel, .aviso-luces, .tnd-capa, input, details';
// Todo lo que se toca: si se frena su touchend (doble toque = zoom), el navegador no genera el clic y el toque
// se pierde (p. ej. tocar Pausa justo después de disparar a toques).
const TOCABLES = 'button, a, input, select, textarea, label, summary, details, .btn, .arma';
function hayCuadroAbierto() {
  return !!(document.querySelector && document.querySelector('.tnd-capa:not([hidden]), .crec-capa:not([hidden]), .cal-capa:not([hidden]), .pol-caja:not([hidden]), .aviso-luces'));
}

export function iniciarControles(opts) {
  ganchos = Object.assign(ganchos, opts || {});
  const toque = $('toque');

  botonSostenido($('btnDisparar'), apretar, () => { G.gatillo = false; });
  botonSostenido($('btnApuntar'), () => { G.apuntando = true; }, () => { G.apuntando = false; });
  $('btnAumento').addEventListener('pointerdown', (e) => { e.preventDefault(); cambiarAumento(); });
  $('btnRecargar').addEventListener('pointerdown', (e) => { e.preventDefault(); initAudio(); recargar(); });
  // granada: mantener = sacar el pasador y ver la trayectoria (la mecha corre); soltar = lanzar
  botonSostenido($('btnGranada'), granadaPresionar, () => Gr.soltar());
  $('btnBengala').addEventListener('pointerdown', (e) => { e.preventDefault(); initAudio(); bengala(); });
  botonSostenido($('btnVendar'), () => empezarCura('venda'), () => soltarCura('venda'));
  botonSostenido($('btnBotiquin'), () => empezarCura('botiquin'), () => soltarCura('botiquin'));
  $('btnPausa').addEventListener('click', () => { if (ganchos.pausa) ganchos.pausa(); });
  $('btnAyuda').addEventListener('click', () => { if (ganchos.ayuda) ganchos.ayuda(); });
  $('barraArmas').addEventListener('click', (e) => {
    const b = e.target.closest('.arma');
    if (b) { initAudio(); cambiarArma(+b.dataset.i); }
  });

  // Capa de gestos: el lado del pulgar que dispara desliza (recargar / cambiar arma),
  // el otro lado gira la vista arrastrando. Doble toque = apuntar con la mira (activa/desactiva).
  toque.addEventListener('pointerdown', (e) => {
    if (G.estado !== 'juego' && G.estado !== 'titulo') return;
    initAudio();
    const tipo = e.pointerType === 'mouse' ? 'raton' : (enLadoDisparo(e.clientX) || (Guia.guia.activa && Guia.guia.paso === 2) ? 'deslizar' : 'girar');
    punteros.set(e.pointerId, { tipo, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), movio: 0 });
    try { toque.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
  });
  toque.addEventListener('pointermove', (e) => {
    const p = punteros.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.movio += Math.abs(dx) + Math.abs(dy);
    if (p.tipo === 'girar' || p.tipo === 'raton') {
      const k = sens();
      arrastrar(dx * k, -dy * k);
    }
  });
  const soltar = (e) => {
    const p = punteros.get(e.pointerId);
    if (!p) return;
    punteros.delete(e.pointerId);
    if (G.estado !== 'juego') return;
    if (p.tipo !== 'raton' && p.movio < 14 && performance.now() - p.t0 < 260) {
      // toque corto: dos seguidos activan o desactivan la mira
      const now = performance.now();
      if (now - ultimoTap.t < 330 && Math.hypot(p.x - ultimoTap.x, p.y - ultimoTap.y) < 80) {
        G.apuntando = !G.apuntando;
        ultimoTap.t = 0;
      } else { ultimoTap.t = now; ultimoTap.x = p.x; ultimoTap.y = p.y; }
      return;
    }
    if (p.tipo === 'deslizar') {
      const dx = p.x - p.x0, dy = p.y - p.y0, dt = performance.now() - p.t0;
      if (dt > 800) return;
      if (dy > 60 && dy > Math.abs(dx) * 1.2) recargar();
      else if (dy < -70 && -dy > Math.abs(dx) * 1.2 && dt < 450) { // gesto rápido hacia arriba: lanzar granada
        if (!sinGranadas() && !Gr.lanzarRapido() && Gr.inv.granadas <= 0) hudAviso(t('equipo.sinGranadas'), 1200);
      }
      else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) ciclarArma(dx < 0 ? 1 : -1);
    } else if (p.tipo === 'raton' && p.movio < 6) {
      // clic sin arrastrar con el mouse = un disparo
      apretar();
      setTimeout(() => { G.gatillo = false; }, 60);
    }
  };
  toque.addEventListener('pointerup', soltar);
  toque.addEventListener('pointercancel', soltar);

  // Teclado (computador)
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (hayCuadroAbierto()) return; // la tecla es del cuadro (Escape cierra la tienda, no reanuda la partida debajo)
    if (G.estado !== 'juego') {
      if ((e.code === 'Escape' || e.code === 'KeyP') && G.estado === 'pausa' && ganchos.pausa) ganchos.pausa();
      return;
    }
    initAudio();
    switch (e.code) {
      case 'Space': case 'KeyF': if (!e.repeat) apretar(); e.preventDefault(); break;
      case 'KeyR': recargar(); break;
      case 'KeyQ': ciclarArma(-1); break;
      case 'KeyE': ciclarArma(1); break;
      case 'ShiftLeft': case 'ShiftRight': case 'KeyC': G.apuntando = true; break;
      case 'Escape': case 'KeyP': if (ganchos.pausa) ganchos.pausa(); break;
      case 'KeyG': if (!e.repeat) granadaPresionar(); break;
      case 'KeyB': if (!e.repeat) bengala(); break;
      case 'KeyV': if (!e.repeat) empezarCura('venda'); break;
      case 'KeyH': if (!e.repeat) empezarCura('botiquin'); break;
      case 'ArrowLeft': arrastrar(-0.06, 0); break;
      case 'ArrowRight': arrastrar(0.06, 0); break;
      case 'ArrowUp': arrastrar(0, 0.04); break;
      case 'ArrowDown': arrastrar(0, -0.04); break;
      default:
        if (/^Digit[1-9]$/.test(e.code) && !teclaMejora(+e.code.slice(5) - 1)) cambiarArma(+e.code.slice(5) - 1);
    }
  }, true); // en captura: antes de que el cuadro abierto se cierre con la misma tecla
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'KeyF') G.gatillo = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') G.apuntando = false;
    if (e.code === 'KeyG') Gr.soltar();
    if (e.code === 'KeyV') soltarCura('venda');
    if (e.code === 'KeyH') soltarCura('botiquin');
  });
  window.addEventListener('wheel', (e) => {
    if (G.estado === 'juego' && Math.abs(e.deltaY) > 10) ciclarArma(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  window.addEventListener('blur', cancelarToques);
  // Al irse a otra app (llamada, notificación) Android puede no avisar que el dedo se levantó.
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelarToques(); });

  // Orientación: al pasar de vertical a horizontal (o cambiar de mano) se sueltan los toques.
  iniciarOrientacion();
  alRotar(cancelarToques);

  // Sacudir el celular para recargar
  let ultimoA = -1, ultimaRecarga = 0;
  window.addEventListener('devicemotion', (e) => {
    if (!settings.sacudir || G.estado !== 'juego') return;
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    const m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    if (ultimoA >= 0) {
      const d = Math.abs(m - ultimoA);
      const now = performance.now();
      if (d > 17 && now - ultimaRecarga > 1200) { ultimaRecarga = now; recargar(true); }
    }
    ultimoA = m;
  });

  // Evitar zoom, desplazamiento, menú contextual y doble toque
  // (las pantallas y cuadros que se deslizan sí reciben el gesto: título, presentación, polígono, aviso de luces)
  const no = (e) => { if (!(e.target && e.target.closest && e.target.closest(DESLIZABLES))) e.preventDefault(); };
  document.addEventListener('touchmove', no, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  let ultimoToque = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - ultimoToque < 300 && !(e.target.closest && e.target.closest(TOCABLES))) e.preventDefault();
    ultimoToque = now;
  }, { passive: false });
}
