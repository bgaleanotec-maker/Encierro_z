// Interfaz de escenarios y del cuarto: selector en la pantalla de título, ajustes
// (altura del celular, calibrar piso) y el paso opcional de calibración antes de jugar.
import * as Esc from './escenarios.js';
import * as Cal from './calibracion.js';
import { camara } from './camera.js';
import { t, onLang } from './i18n.js';
import { permisos, bloqueo, alCambiar as alCambiarTienda } from './tienda/index.js';
import { avisoGlobal } from './hud.js';

const $ = (id) => document.getElementById(id);
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function estilos() {
  if (document.getElementById('escEstilos')) return;
  const s = document.createElement('style');
  s.id = 'escEstilos';
  s.textContent = `
.esc-lista{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin:0 0 4px}
.esc-op{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:9px 11px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(10,12,14,.55);color:#fff;font:inherit;cursor:pointer;min-height:56px}
.esc-op b{font-size:15px;display:flex;align-items:center;gap:7px}
.esc-op b i{width:9px;height:9px;border-radius:50%;flex:none}
.esc-op small{font-size:12px;line-height:1.25;opacity:.72}
.esc-op.sel{border-color:var(--primario,#c8102e);background:rgba(200,16,46,.22);box-shadow:0 0 0 1px var(--primario,#c8102e) inset}
.opcion .esc-val{font-weight:700;color:#ffcf4a;margin-left:6px}
.opcion .btn.peque{padding:7px 12px;font-size:14px;flex:none}
.opcion.columna{flex-wrap:wrap}
body.sin-video #cam,body.sin-video #tinte{display:none}
@media (max-height:520px){.esc-lista{gap:6px}.esc-op small{display:none}.esc-op{min-height:0;padding:6px 9px}.esc-op b{font-size:13px}}`;
  document.head.appendChild(s);
}

// ------------------------------------------------------------------ selector del título
let lista = null;
export function iniciarTitulo() {
  estilos();
  lista = $('escenarios');
  if (!lista) return;
  lista.addEventListener('click', (e) => {
    const b = e && e.target && e.target.closest ? e.target.closest('[data-esc]') : null;
    if (!b || !b.dataset || !b.dataset.esc) return;
    if (permisos({ modo: 'solo' }).escenario(b.dataset.esc)) Esc.elegir(b.dataset.esc);
    else avisoGlobal(bloqueo('escenario'), 3200);
  });
  pintarTitulo();
  Esc.alCambiar(pintarTitulo);
  alCambiarTienda(pintarTitulo);
  onLang(pintarTitulo);
}

export function pintarTitulo() {
  if (!lista) return;
  const sel = Esc.idActual();
  lista.innerHTML = Esc.ORDEN.map((id) => {
    const E = Esc.ESCENARIOS[id];
    const on = id === sel;
    const cerrado = !permisos({ modo: 'solo' }).escenario(id);
    return `<button type="button" class="esc-op${on ? ' sel' : ''}" data-esc="${id}" role="radio" aria-checked="${on}">` +
      `<b><i style="background:${E.color}"></i>${esc(t('esc.' + id))}</b><small>${esc(cerrado ? t('esc.enPase') : t('esc.' + id + '.x'))}</small></button>`;
  }).join('');
}

// ------------------------------------------------------------------ ajustes
/** Agrega a un contenedor de ajustes: altura del celular y calibrar piso. */
export function ajustes(cont, alCalibrar) {
  estilos();
  const alt = document.createElement('label');
  alt.className = 'opcion';
  const altT = esc(t('ajustes.altura'));
  alt.innerHTML = `<span>${altT}<b class="esc-val">${esc(t('ajustes.alturaValor', { h: Cal.fmt(Esc.ambiente.altura) }))}</b></span>` +
    `<input type="range" min="${Esc.ALTURA_MIN}" max="${Esc.ALTURA_MAX}" step="0.05" value="${Esc.ambiente.altura}" aria-label="${altT}">`;
  const inp = alt.querySelector('input');
  const val = alt.querySelector('.esc-val');
  inp.addEventListener('input', (e) => { const h = Esc.ponerAltura(e.target.value); if (val) val.textContent = t('ajustes.alturaValor', { h: Cal.fmt(h) }); });
  cont.appendChild(alt);

  const cal = document.createElement('div');
  cal.className = 'opcion';
  cal.innerHTML = `<span>${esc(t('ajustes.piso'))}<b class="esc-val">${esc(Cal.resumen())}</b></span>` +
    `<button type="button" class="btn secundario peque">${esc(t('ajustes.calibrar'))}</button>`;
  cal.querySelector('button').addEventListener('click', () => { if (alCalibrar) alCalibrar(); });
  cont.appendChild(cal);
}

// ------------------------------------------------------------------ calibrar
let preguntado = false;

/**
 * Antes de una partida sola: si hay cámara y el cuarto no está calibrado en esta sesión,
 * ofrece calibrar (se puede saltar). Se pregunta una vez por sesión. Sin cámara, juega ya.
 */
export function antesDeJugar(fn, ocultar) {
  const listo = Cal.calibrado() && Cal.cuarto.anclado;
  if (preguntado || listo || !Esc.actual().usaCamara || camara.error || !Esc.camaraDisponible()) { fn(); return; }
  preguntado = true;
  Cal.abrir(() => fn(), ocultar);
  vigilarCamara();
}

/** Calibrar desde Ajustes. fin() vuelve a la pantalla anterior. */
export function calibrar(fin, ocultar) {
  preguntado = true;
  Cal.abrir(() => { if (fin) fin(); }, ocultar);
}

// Si la cámara no arranca (permiso negado), no tiene sentido calibrar: se cierra solo.
function vigilarCamara() {
  let n = 0;
  const mirar = () => {
    if (!Cal.cal.activa) return;
    if (camara.activa) return;
    if (camara.error || ++n > 150) { Cal.cerrar(false); return; }
    setTimeout(mirar, 100);
  };
  setTimeout(mirar, 100);
}
