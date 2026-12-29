// Polígono: elegir nivel (tarjetas con estrellas y candado) y botones bajo el panel de resultados.
// El panel con las estrellas se dibuja en el lienzo (poligono.js); aquí solo va lo que se toca.
import { t } from '../i18n.js';

const CLAVE = 'sv.poligono.v1';
let caja = null;
let acciones = {};

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function records() { try { return JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch (e) { return {}; } }
function estrellas(n) { let s = ''; for (let i = 0; i < 3; i++) s += `<i class="${i < n ? 'si' : ''}">★</i>`; return s; }
function reloj(s) { const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${r < 10 ? '0' : ''}${r}`; }

function asegurar() {
  if (caja) return caja;
  caja = document.createElement('div');
  caja.id = 'polCaja';
  caja.className = 'pol-caja';
  caja.hidden = true;
  caja.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-pol]') : null;
    if (!b || b.disabled) return;
    pulsar(b.dataset.pol, +(b.dataset.n || 0));
  });
  document.body.appendChild(caja);
  return caja;
}

/** Ejecuta una acción como si se tocara su botón (también la usan las pruebas). */
export function pulsar(accion, n) {
  const f = acciones[accion];
  if (typeof f === 'function') { f(n); return true; }
  return false;
}
export function accionesVisibles() { return Object.keys(acciones); }

export function ocultar() {
  acciones = {};
  if (caja) { caja.hidden = true; caja.innerHTML = ''; }
  if (typeof document !== 'undefined' && document.body) document.body.classList.remove('pol-abierto');
}

/** Pantalla de niveles. jugar(n) arranca un nivel; volver() vuelve al menú. */
export function elegirNivel(jugar, volver) {
  const c = asegurar();
  const R = records();
  let html = `<div class="pol-panel"><h2>${esc(t('modo.poligono.nombre'))}</h2><p class="pol-sub">${esc(t('pol.intro'))}</p><div class="pol-niveles">`;
  for (let n = 1; n <= 3; n++) {
    const r = R[n] || {};
    const libre = n === 1 || !!(R[n - 1] && R[n - 1].completado);
    html += `<button class="pol-nivel${libre ? '' : ' bloqueado'}" data-pol="nivel" data-n="${n}"${libre ? '' : ' disabled'}>`
      + `<b>${esc(t('pol.nivelN', { n }))} · ${esc(t('pol.n' + n + '.nombre'))}</b>`
      + `<span>${esc(t(libre ? 'pol.n' + n + '.desc' : 'pol.bloqueado'))}</span>`
      + `<em class="pol-estrellas">${estrellas(r.estrellas || 0)}${r.tiempo ? ` <small>${esc(reloj(r.tiempo))}</small>` : ''}</em></button>`;
  }
  html += `</div><p class="pol-nota">${esc(t('pol.notaArmas'))}</p><button class="btn secundario" data-pol="volver">${esc(t('pol.volver'))}</button></div>`;
  c.innerHTML = html;
  c.hidden = false;
  document.body.classList.add('pol-abierto');
  acciones = {
    nivel: (n) => { if (n === 1 || (R[n - 1] && R[n - 1].completado)) jugar(n); },
    volver: () => volver(),
  };
}

/** Botones bajo el panel de resultados. a: { repetir, siguiente|null, niveles, menu } */
export function resultado(r, a) {
  const c = asegurar();
  let html = '<div class="pol-botones">';
  if (a.siguiente && r.completado) html += `<button class="btn primario" data-pol="siguiente">${esc(t('pol.siguiente'))}</button>`;
  html += `<button class="btn ${a.siguiente && r.completado ? 'secundario' : 'primario'}" data-pol="repetir">${esc(t('pol.repetir'))}</button>`;
  if (!a.practica) html += `<button class="btn secundario" data-pol="niveles">${esc(t('pol.niveles'))}</button>`;
  html += `<button class="btn texto" data-pol="menu">${esc(t(a.practica ? 'fin.volverSala' : 'pol.menu'))}</button></div>`;
  c.innerHTML = html;
  c.hidden = false;
  document.body.classList.add('pol-abierto');
  acciones = { repetir: a.repetir, niveles: a.niveles, menu: a.menu };
  if (a.siguiente && r.completado) acciones.siguiente = a.siguiente;
}
