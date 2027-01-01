// Entre oleada y oleada de Zombis en solitario se escoge una mejora de tres. Vale solo para esa partida: la próxima empieza de
// cero, y por eso cada una sale distinta. No se venden, no se guardan y no pasan a Guerra, donde todos llevan lo mismo.
// Sin escoger no se pierde: a los ESPERA segundos se toma la primera. Se apaga en Ajustes («Escoger mejoras entre oleadas»).
import { t, onLang } from './i18n.js';
import { sfxMecanica } from './audio.js';
import { vibrar } from './settings.js';

export const ESPERA = 9, QUIETO = 0.5; // s; los primeros no cuentan: un dedo que venía disparando no escoge por accidente
// max: cuántas veces se puede escoger. valor(n): lo que se lee en la tarjeta con ese nivel.
export const LISTA = [
  { id: 'plomo', max: 4, ico: 'M12 3l4 5v9H8V8z M8 19h8v2H8z' },
  { id: 'manos', max: 3, ico: 'M19 12a7 7 0 1 1-2.2-5.1 M17 3v4h-4' },
  { id: 'aguante', max: 3, ico: 'M12 21S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 12-8 12z' },
  { id: 'casco', max: 3, ico: 'M12 4a7 7 0 0 0-7 7c0 3 2 4 2 6v3h10v-3c0-2 2-3 2-6a7 7 0 0 0-7-7z M9 12h.1 M15 12h.1' },
  { id: 'pulso', max: 2, ico: 'M12 3v5 M12 16v5 M3 12h5 M16 12h5 M12 12h.1' },
  { id: 'aliento', max: 3, ico: 'M4 12h4l2-5 4 10 2-5h4' },
  { id: 'barro', max: 2, ico: 'M3 18h18 M6 14h12 M9 10h6 M12 3v4' },
  { id: 'paso', max: 2, ico: 'M3 12h13 M12 7l5 5-5 5 M20 6v12' },
  { id: 'bolsa', max: 2, ico: 'M7 9h10l2 11H5z M9 9V6a3 3 0 0 1 6 0v3' },
];
const POR = Object.fromEntries(LISTA.map((m) => [m.id, m]));
export const llevo = {}; // id -> nivel
export const estado = { abierta: false, s: 0, tres: [], al: null, bajas: 0 };
export const nivel = (id) => llevo[id] | 0;
export const cuantas = () => Object.values(llevo).reduce((a, b) => a + b, 0);
export function vaciar() { for (const k in llevo) delete llevo[k]; estado.bajas = 0; cerrar(); }

// Lo que cambian. game.js los pide en el momento; sin mejoras valen 1 o 0.
export const dano = () => 1 + 0.12 * nivel('plomo');
export const recarga = () => 1 / (1 + 0.22 * nivel('manos'));
export const vidaMas = () => 20 * nivel('aguante');
export const cabeza = () => 1 + 0.2 * nivel('casco');
export const retroceso = () => 1 - 0.28 * nivel('pulso');
export const curaBaja = (d) => (d < 6 ? 3 * nivel('aliento') : 0);
export const frena = (d) => (d < 5 ? 1 - 0.18 * nivel('barro') : 1);
export const atraviesa = () => nivel('paso');
/** Otra baja: con la bolsa, cada tantas cae una granada. */
export function granadaPorBaja() { const n = nivel('bolsa'); if (!n) return false; estado.bajas++; if (estado.bajas < (n > 1 ? 9 : 14)) return false; estado.bajas = 0; return true; }

/** Tres distintas que todavía se puedan subir. Si va mal de vida, una ayuda a aguantar. */
export function sortear(azar = Math.random, mal = false) {
  const hay = LISTA.filter((m) => nivel(m.id) < m.max), out = [];
  if (mal) { const v = hay.filter((m) => ['aguante', 'aliento', 'barro'].includes(m.id)); if (v.length) out.push(v[Math.floor(azar() * v.length)]); }
  while (out.length < 3 && out.length < hay.length) { const m = hay[Math.floor(azar() * hay.length)]; if (!out.includes(m)) out.push(m); }
  return out.map((m) => m.id);
}

let caja = null;
/** Muestra las tres. al(id): al escoger. Devuelve false si ya no queda nada por subir. */
export function ofrecer(al, mal) {
  const tres = sortear(Math.random, mal); if (!tres.length) return false;
  Object.assign(estado, { abierta: true, s: 0, tres, al }); pintar(); return true;
}
/** Cada paso de juego (se detiene en pausa). */
export function paso(dt) {
  if (!estado.abierta) return;
  estado.s += dt; if (caja && caja.firstChild && caja.firstChild.style) caja.firstChild.style.setProperty('--q', String(Math.max(0, 1 - estado.s / ESPERA)));
  if (estado.s >= ESPERA) escoger(0);
}
export function escoger(i) {
  if (!estado.abierta || estado.s < QUIETO || !estado.tres[i]) return false;
  const id = estado.tres[i], al = estado.al; llevo[id] = Math.min(POR[id].max, nivel(id) + 1); cerrar();
  sfxMecanica('cerrojo'); vibrar(25); if (al) al(id); return true;
}
export function cerrar() { estado.abierta = false; estado.al = null; if (caja) caja.hidden = true; }

function pintar() {
  if (typeof document === 'undefined') return;
  if (!caja) {
    estilos(); caja = document.createElement('div'); caja.id = 'mejoras'; caja.setAttribute('role', 'group');
    const hud = document.getElementById('hud'); (hud || document.body).appendChild(caja);
    caja.addEventListener('pointerdown', (e) => { const b = e.target && e.target.closest ? e.target.closest('button') : null; if (b) { e.preventDefault(); escoger(+b.getAttribute('data-i')); } if (e.stopPropagation) e.stopPropagation(); });
    caja.addEventListener('click', (e) => { const b = e.target && e.target.closest ? e.target.closest('button') : null; if (b) escoger(+b.getAttribute('data-i')); }); // teclado y lector de pantalla
  }
  caja.setAttribute('aria-label', t('mej.titulo'));
  caja.innerHTML = `<p style="--q:1"><small>${t('juego.superada')}</small><b>${t('mej.titulo')}</b><i></i></p>` + estado.tres.map((id, i) => {
    const m = POR[id], n = nivel(id); let pips = ''; for (let k = 0; k < m.max; k++) pips += `<u class="${k < n ? 'ya' : k === n ? 'va' : ''}"></u>`;
    return `<button type="button" data-i="${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${m.ico}"/></svg><span><b>${t('mej.' + id)}</b><small>${t('mej.' + id + '.x')}</small></span><em aria-hidden="true">${pips}</em></button>`;
  }).join('');
  caja.hidden = false;
}
onLang(() => { if (estado.abierta) pintar(); });

function estilos() {
  const s = document.createElement('style'); s.id = 'mejEstilos';
  s.textContent = `
#mejoras{position:absolute;left:50%;top:27%;transform:translateX(-50%);width:min(88vw,380px);display:grid;gap:8px;z-index:6;pointer-events:auto;touch-action:none}
#mejoras[hidden]{display:none}
#mejoras p{margin:0;text-align:center;font-size:15px;text-shadow:0 1px 4px #000}
#mejoras p small{display:block;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#ffb52e;font-weight:700}#mejoras p b{font-size:22px}
#mejoras p i{display:block;height:3px;margin:6px auto 0;width:60%;background:linear-gradient(90deg,#ffb52e calc(var(--q)*100%),rgba(255,255,255,.18) 0)}
#mejoras button{display:grid;grid-template-columns:34px 1fr auto;gap:12px;align-items:center;min-height:62px;padding:8px 14px;text-align:left;color:#f1ebdd;background:rgba(9,11,12,.86);border:1px solid rgba(255,255,255,.2);border-left:3px solid #ffb52e;border-radius:6px;font:inherit}
#mejoras button:active{background:#3a2c12}
#mejoras svg{width:30px;height:30px;fill:none;stroke:#ffb52e;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#mejoras b{font-size:17px;font-weight:800}#mejoras button span{display:grid;gap:1px}
#mejoras small{font-size:14px;line-height:1.25;color:#d5d8d4}
#mejoras em{display:grid;gap:3px}#mejoras u{display:block;width:12px;height:5px;background:rgba(255,255,255,.2)}#mejoras u.ya{background:#ffb52e}#mejoras u.va{background:#ffb52e;opacity:.5}
@media (orientation:landscape) and (max-height:560px){#mejoras{top:22%;width:min(54vw,620px);grid-template-columns:repeat(3,1fr)}#mejoras p{grid-column:1/-1}#mejoras button{grid-template-columns:1fr;gap:3px;padding:7px 8px;min-height:0;align-content:start}#mejoras b{font-size:15px}#mejoras p b{font-size:18px}#mejoras small{font-size:12.5px}#mejoras svg{width:22px;height:22px}#mejoras em{display:flex}}`;
  (document.head || document.body).appendChild(s);
}
