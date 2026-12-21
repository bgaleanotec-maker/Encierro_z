// Controles: botones táctiles multitoque, arrastre para girar, gestos, teclado y sacudida.
import { G, recargar, cambiarArma, ciclarArma } from './game.js';
import { arrastrar } from './aim.js';
import { settings } from './settings.js';
import { initAudio } from './audio.js';
import { iniciarOrientacion, alRotar } from './orientacion.js';

const $ = (id) => document.getElementById(id);
const punteros = new Map();
const ultimoTap = { t: 0, x: 0, y: 0 };
let ganchos = { pausa: null, ayuda: null };

function sens() {
  return 0.0042 * (settings.sens || 1) * (1 - G.ads * 0.45);
}

// Botones sostenidos registrados, para poder soltarlos todos al rotar la pantalla.
const sostenidos = [];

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
  G.gatillo = false;
  G.apuntando = false;
}

export function iniciarControles(opts) {
  ganchos = Object.assign(ganchos, opts || {});
  const toque = $('toque');

  botonSostenido($('btnDisparar'), () => { G.gatillo = true; }, () => { G.gatillo = false; });
  botonSostenido($('btnApuntar'), () => { G.apuntando = true; }, () => { G.apuntando = false; });
  $('btnRecargar').addEventListener('pointerdown', (e) => { e.preventDefault(); initAudio(); recargar(); });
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
    const tipo = e.pointerType === 'mouse' ? 'raton' : (enLadoDisparo(e.clientX) ? 'deslizar' : 'girar');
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
      else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) ciclarArma(dx < 0 ? 1 : -1);
    } else if (p.tipo === 'raton' && p.movio < 6) {
      // clic sin arrastrar con el mouse = un disparo
      G.gatillo = true;
      setTimeout(() => { G.gatillo = false; }, 60);
    }
  };
  toque.addEventListener('pointerup', soltar);
  toque.addEventListener('pointercancel', soltar);

  // Teclado (computador)
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (G.estado !== 'juego') {
      if ((e.code === 'Escape' || e.code === 'KeyP') && G.estado === 'pausa' && ganchos.pausa) ganchos.pausa();
      return;
    }
    initAudio();
    switch (e.code) {
      case 'Space': case 'KeyF': G.gatillo = true; e.preventDefault(); break;
      case 'KeyR': recargar(); break;
      case 'KeyQ': ciclarArma(-1); break;
      case 'KeyE': ciclarArma(1); break;
      case 'ShiftLeft': case 'ShiftRight': case 'KeyC': G.apuntando = true; break;
      case 'Escape': case 'KeyP': if (ganchos.pausa) ganchos.pausa(); break;
      case 'ArrowLeft': arrastrar(-0.06, 0); break;
      case 'ArrowRight': arrastrar(0.06, 0); break;
      case 'ArrowUp': arrastrar(0, 0.04); break;
      case 'ArrowDown': arrastrar(0, -0.04); break;
      default:
        if (/^Digit[1-9]$/.test(e.code)) cambiarArma(+e.code.slice(5) - 1);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'KeyF') G.gatillo = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') G.apuntando = false;
  });
  window.addEventListener('wheel', (e) => {
    if (G.estado === 'juego' && Math.abs(e.deltaY) > 10) ciclarArma(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  window.addEventListener('blur', cancelarToques);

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
      if (d > 17 && now - ultimaRecarga > 1200) { ultimaRecarga = now; recargar(); }
    }
    ultimoA = m;
  });

  // Evitar zoom, desplazamiento, menú contextual y doble toque
  const no = (e) => { if (!(e.target && e.target.closest && e.target.closest('.tarjeta, input, details'))) e.preventDefault(); };
  document.addEventListener('touchmove', no, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
  let ultimoToque = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - ultimoToque < 300 && !(e.target.closest && e.target.closest('input, .btn, details, .arma'))) e.preventDefault();
    ultimoToque = now;
  }, { passive: false });
}
