// Guía jugable de la primera partida de Zombis (facilidad de uso, heurísticas 6 y 10 de Nielsen: se aprende
// haciendo y en el momento en que hace falta). Antes de la primera oleada, tres pasos cortos con un blanco de
// práctica: apuntar, disparar y recargar. Se puede saltar. Al terminar empiezan los zombis.
// También deja dos pistas de una sola vez para el resto del juego: recargar y cambiar de arma.
import { aim, wrap } from './aim.js';
import { cam, proyectar } from './world.js';
import { settings, guardar, vibrar } from './settings.js';
import { t, onLang } from './i18n.js';

const TOLERANCIA = 0.13;     // rad: cuánto se puede desviar la mira del centro del blanco
const QUIETO = 0.35;         // s con la mira encima para dar por hecho "apuntar"
const DISTANCIA = 6;         // m al blanco
const LADO = 0.42;           // rad a la derecha del frente: obliga a girar un poco, sin marear
const FIN_MS = 1700;         // "¡Listo!" antes de la primera oleada

export const guia = {
  activa: false, paso: 0, // 0 apuntar · 1 disparar · 2 recargar · 3 listo
  yaw: 0, pitch: -0.04, encima: 0, roto: 0, fin: null, tFin: 0,
};
let caja = null, txt = null, cuenta = null, btnSaltar = null;

/** ¿Toca la guía en esta partida? Sí, en la primera partida de Zombis solo después de las tarjetas del tutorial
 * (primera vez o "Cómo jugar"). Quien ya jugaba antes de esta versión no la ve. */
export function toca() { return settings.guiaPendiente; }

/** Empieza la guía; fin() se llama al terminar o al saltarla (ahí empieza la oleada 1). */
export function iniciar(fin) {
  guia.activa = true; guia.paso = 0; guia.encima = 0; guia.roto = 0; guia.tFin = 0; guia.fin = fin;
  guia.yaw = wrap(aim.yaw + LADO); guia.pitch = -0.04;
  mostrarCaja(true); pintar();
}

/** Corta la guía sin marcarla vista (salió al menú, se perdió la partida). */
export function cancelar() { guia.activa = false; guia.fin = null; mostrarCaja(false); }

/** Lo mismo que tocar "Saltar". */
export function saltar() { terminar(true); }

function terminar(saltada) {
  if (!guia.activa) return;
  settings.guiaPendiente = false; guardar();
  const fin = guia.fin;
  cancelar();
  if (fin) fin(saltada);
}

function apuntado() {
  return Math.abs(wrap(aim.yaw - guia.yaw)) < TOLERANCIA && Math.abs(aim.pitch - guia.pitch) < TOLERANCIA;
}

/** Cada paso de simulación mientras la partida corre. */
export function actualizar(dt) {
  if (!guia.activa) return;
  if (guia.roto > 0) guia.roto += dt;
  if (guia.paso === 0) {
    guia.encima = apuntado() ? guia.encima + dt : 0;
    if (guia.encima >= QUIETO) avanzar();
  } else if (guia.paso === 3) {
    guia.tFin += dt * 1000;
    if (guia.tFin >= FIN_MS) terminar(false);
  }
}

function avanzar() {
  guia.paso++;
  vibrar(30);
  pintar();
}

/** game.js avisa cada disparo. En el paso 2, un tiro encima del blanco lo rompe. */
export function alDisparar() {
  if (!guia.activa) return;
  if (guia.paso <= 1 && apuntado()) { guia.roto = 0.001; if (guia.paso === 0) guia.paso = 1; avanzar(); }
}

/** game.js avisa cuando empieza una recarga (gesto, botón o automática). */
export function alRecargar() {
  if (guia.activa && guia.paso === 2) avanzar();
}

// ---------------------------------------------------------------- pistas de una sola vez
/** Primera vez que el cargador queda vacío fuera de la guía. Devuelve el texto o null. */
export function pistaRecarga() {
  if (guia.activa || settings.pistaRecarga) return null;
  settings.pistaRecarga = true; guardar();
  return t('guia.pistaRecarga');
}
/** Primera vez que llega una segunda arma. Devuelve el texto o null. */
export function pistaCambio() {
  if (settings.pistaCambio) return null;
  settings.pistaCambio = true; guardar();
  return t('guia.pistaCambio');
}

// ---------------------------------------------------------------- dibujo
const p = { x: 0, y: 0, d: 0, s: 0 };
/** Blanco de práctica en el mundo (dentro del giro del mundo, como los zombis). */
export function dibujar(ctx) {
  const rompiendo = guia.paso === 2 && guia.roto > 0 && guia.roto < 0.6; // el blanco se cae tras el tiro
  if (!guia.activa || (guia.paso > 1 && !rompiendo) || cam.W <= 0) return;
  const cp = Math.cos(guia.pitch);
  const x = Math.sin(guia.yaw) * cp * DISTANCIA, y = Math.sin(guia.pitch) * DISTANCIA, z = Math.cos(guia.yaw) * cp * DISTANCIA;
  if (!proyectar(x, y, z, p, 0.3) || p.x < -60 || p.x > cam.W + 60 || p.y < -60 || p.y > cam.H + 60) { if (!rompiendo) flecha(ctx); return; }
  const r = Math.max(14, 0.34 * p.s);
  ctx.save();
  // poste
  ctx.fillStyle = 'rgba(60,44,30,.9)';
  ctx.fillRect(p.x - r * 0.08, p.y + r * 0.9, r * 0.16, r * 2.4);
  const k = guia.roto > 0 ? Math.min(1, guia.roto / 0.25) : 0;
  ctx.globalAlpha = 1 - k * 0.6;
  ctx.translate(p.x, p.y);
  if (k) ctx.rotate(k * 0.9);
  const anillos = ['#f4f1ea', '#c8102e', '#f4f1ea', '#c8102e', '#f4f1ea'];
  for (let i = 0; i < anillos.length; i++) {
    ctx.beginPath(); ctx.arc(0, 0, r * (1 - i * 0.19), 0, 6.2832);
    ctx.fillStyle = anillos[i]; ctx.fill();
  }
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.55)';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.stroke();
  // anillo que se llena mientras la mira está encima (paso 1)
  if (guia.paso === 0 && guia.encima > 0) {
    ctx.lineWidth = 4; ctx.strokeStyle = '#ffcf4a';
    ctx.beginPath(); ctx.arc(0, 0, r + 6, -1.5708, -1.5708 + 6.2832 * Math.min(1, guia.encima / QUIETO)); ctx.stroke();
  }
  ctx.restore();
}

// Fuera de la pantalla: flecha en el borde hacia donde está el blanco.
function flecha(ctx) {
  const da = wrap(guia.yaw - aim.yaw);
  const der = da > 0;
  const x = der ? cam.W - 34 : 34, y = cam.H * 0.45, s = der ? 1 : -1;
  ctx.save();
  ctx.fillStyle = 'rgba(255,207,74,.95)';
  ctx.beginPath(); ctx.moveTo(x + 16 * s, y); ctx.lineTo(x - 10 * s, y - 16); ctx.lineTo(x - 10 * s, y + 16); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- tarjeta de texto
function claves() {
  if (guia.paso === 0) return ['guia.apuntar', aim.giro ? 'guia.apuntarX' : 'guia.apuntarXDedo'];
  if (guia.paso === 1) return ['guia.disparar', 'guia.dispararX'];
  if (guia.paso === 2) return ['guia.recargar', 'guia.recargarX'];
  return ['guia.listo', 'guia.listoX'];
}
function pintar() {
  if (!caja) return;
  const [a, b] = claves();
  txt.innerHTML = `<b>${esc(t(a))}</b><span>${esc(t(b))}</span>`;
  cuenta.textContent = guia.paso < 3 ? t('tut.paso', { i: guia.paso + 1, n: 3 }) : '';
  btnSaltar.textContent = t('guia.saltar');
  btnSaltar.hidden = guia.paso >= 3;
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function mostrarCaja(ver) {
  if (typeof document === 'undefined') return;
  if (!caja && ver) {
    caja = document.createElement('div');
    caja.id = 'guia'; caja.setAttribute('role', 'status'); caja.setAttribute('aria-live', 'polite');
    caja.style.cssText = 'position:fixed;left:50%;top:calc(var(--sa-t,0px) + 19vh);transform:translateX(-50%);z-index:5;' +
      'width:min(84vw,400px);box-sizing:border-box;padding:10px 12px;border-radius:14px;background:rgba(10,12,14,.82);' +
      'border:1px solid rgba(255,207,74,.55);color:#f4f1ea;font:14px/1.35 system-ui,sans-serif;display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;pointer-events:none';
    txt = document.createElement('div'); txt.style.cssText = 'display:grid;gap:2px';
    cuenta = document.createElement('small'); cuenta.style.cssText = 'opacity:.75;grid-column:2;grid-row:1';
    btnSaltar = document.createElement('button'); btnSaltar.type = 'button'; btnSaltar.id = 'guiaSaltar';
    btnSaltar.style.cssText = 'grid-column:2;grid-row:2;pointer-events:auto;background:none;border:1px solid rgba(255,255,255,.35);color:inherit;border-radius:10px;padding:6px 10px;font:inherit;min-height:36px';
    btnSaltar.addEventListener('click', (e) => { e.stopPropagation(); terminar(true); });
    caja.appendChild(txt); caja.appendChild(cuenta); caja.appendChild(btnSaltar);
    (document.body || document.documentElement).appendChild(caja);
    onLang(pintar);
  }
  if (caja) caja.hidden = !ver;
}
