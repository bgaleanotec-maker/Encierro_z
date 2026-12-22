// Sala de espera para 2 a 8 jugadores: opciones al crear (modo, mixto, máximo de jugadores),
// lista de jugadores con "listo", modo visible para todos y marcador al final de los modos versus.
// Agrega sus propios elementos dentro de las pantallas pNombre, pSala y pFin (no cambia su estructura).
import * as Co from './coop.js';
import * as Esc from './escenarios.js';
import { t, onLang } from './i18n.js';
import { esc, estilos } from './modos/tarjeta.js';
import { COLOR_EQUIPO, VIDAS, vidasValidas } from './modos/versus.js';

const CLAVE = 'sv.sala.v1';
export const opcionesSala = leer();
function leer() {
  const o = { modo: 'zonas', max: 8, mixto: false, vidas: VIDAS };
  try { Object.assign(o, JSON.parse(localStorage.getItem(CLAVE) || '{}')); } catch (e) { /* nada */ }
  if (!Co.MODOS.includes(o.modo)) o.modo = 'zonas';
  o.max = Math.max(2, Math.min(8, o.max | 0 || 8));
  o.mixto = !!o.mixto;
  o.vidas = vidasValidas(o.vidas);
  return o;
}
function guardarOpciones() { try { localStorage.setItem(CLAVE, JSON.stringify(opcionesSala)); } catch (e) { /* nada */ } }

/** Opciones elegidas para crear la sala. */
export function opciones() { return { modo: opcionesSala.modo, max: opcionesSala.max, mixto: opcionesSala.mixto, vidas: opcionesSala.vidas }; }
/** Cambia opciones (desde la interfaz o pruebas). Si ya hay sala y soy anfitrión, avisa a todos. */
export function elegir(o) {
  if (o && Co.MODOS.includes(o.modo)) opcionesSala.modo = o.modo;
  if (o && o.max) opcionesSala.max = Math.max(2, Math.min(8, o.max | 0));
  if (o && 'mixto' in o) opcionesSala.mixto = !!o.mixto;
  if (o && 'vidas' in o) opcionesSala.vidas = vidasValidas(o.vidas);
  guardarOpciones();
  if (Co.coop.s && Co.coop.host) Co.configurar({ modo: opcionesSala.modo, mixto: opcionesSala.mixto, vidas: opcionesSala.vidas });
  pintarFormulario();
  pintarSala();
}

const $ = (id) => document.getElementById(id);
function insertarAntes(ref, el, padre) {
  if (ref && typeof ref.before === 'function') ref.before(el);
  else if (padre) padre.appendChild(el);
}
function escuchar(raiz, sel, ev, fn) {
  if (!raiz || !raiz.querySelectorAll) return;
  const l = raiz.querySelectorAll(sel);
  for (let i = 0; i < l.length; i++) l[i].addEventListener(ev, fn);
}

// ------------------------------------------------------------ crear sala: elegir modo
let form = null, visibleForm = false;
export function formulario(modo) {
  if (!form) {
    estilos();
    form = document.createElement('div');
    form.className = 'md-panel';
    form.id = 'mdOpciones';
    insertarAntes($('nombreError'), form, $('formNombre'));
  }
  visibleForm = modo === 'crear';
  form.hidden = !visibleForm;
  pintarFormulario();
}

function htmlModos(nombre, actual) {
  return Co.MODOS.map((m) => `<label class="md-modo${m === actual ? ' sel' : ''}"><input type="radio" name="${nombre}" value="${m}"${m === actual ? ' checked' : ''}>` +
    `<b>${esc(t('modo.' + m))}</b><small>${esc(t('modo.' + m + '.x'))}</small></label>`).join('');
}
function htmlMixto(id, on, modo) {
  if (modo === 'zonas') return '';
  return `<label class="md-op"><span>${esc(t('modo.mixto'))}</span><input type="checkbox" id="${id}"${on ? ' checked' : ''}></label>`;
}
// Guerra (todos / equipos): vidas por jugador, de 1 a 5, o sin límite (gana quien llegue al límite de bajas).
function htmlVidas(id, n, modo) {
  if (modo === 'zonas') return '';
  let ops = `<option value="0"${n === 0 ? ' selected' : ''}>${esc(t('modo.vidasSinLimite'))}</option>`;
  for (let i = 1; i <= 5; i++) ops += `<option value="${i}"${i === n ? ' selected' : ''}>${i}</option>`;
  return `<label class="md-op"><span>${esc(t('modo.vidas'))}</span><select id="${id}">${ops}</select></label>`;
}
// Escenario de la sala: lo elige el anfitrión y se aplica a todos.
function htmlEscenario(id) {
  const sel = Esc.idActual();
  const ops = Esc.ORDEN.map((e) => `<option value="${e}"${e === sel ? ' selected' : ''}>${esc(t('esc.' + e))}</option>`).join('');
  return `<label class="md-op"><span>${esc(t('esc.titulo'))}</span><select id="${id}">${ops}</select></label>`;
}
function textoVidas(n) { return n > 0 ? t('modo.vidasN', { n }) : t('modo.vidasSinLimite'); }

function pintarFormulario() {
  if (!form || !visibleForm) return;
  const o = opcionesSala;
  let maxOps = '';
  for (let i = 2; i <= 8; i++) maxOps += `<option value="${i}"${i === o.max ? ' selected' : ''}>${i}</option>`;
  form.innerHTML = `<div class="md-modos" role="radiogroup" aria-label="${esc(t('modo.titulo'))}">${htmlModos('mdModo', o.modo)}</div>` +
    htmlMixto('mdMixto', o.mixto, o.modo) + htmlVidas('mdVidas', o.vidas, o.modo) +
    `<label class="md-op"><span>${esc(t('modo.maxJugadores'))}</span><select id="mdMax">${maxOps}</select></label>`;
  escuchar(form, 'input[name="mdModo"]', 'change', (e) => elegir({ modo: e.target.value }));
  escuchar(form, '#mdMixto', 'change', (e) => elegir({ mixto: e.target.checked }));
  escuchar(form, '#mdMax', 'change', (e) => elegir({ max: +e.target.value }));
  escuchar(form, '#mdVidas', 'change', (e) => elegir({ vidas: +e.target.value }));
}

// ------------------------------------------------------------ sala de espera
let sala = null;
function crearSala() {
  if (sala) return;
  estilos();
  sala = document.createElement('div');
  sala.className = 'md-panel';
  sala.id = 'mdSala';
  insertarAntes($('salaEstado'), sala, $('pSala'));
}

/** Datos de la sala para la interfaz y las pruebas. */
export function estadoSala() {
  const l = Co.lista();
  return { modo: Co.coop.modo, mixto: Co.coop.mixto, max: Co.coop.max, vidas: Co.coop.vidas, jugadores: l, listos: l.filter((p) => p.listo).length };
}

export function pintarSala() {
  if (!Co.coop.s) return;
  crearSala();
  const c = Co.coop, l = Co.lista();
  let h = '';
  if (c.host && !c.enPartida) {
    h += `<div class="md-modos" role="radiogroup" aria-label="${esc(t('modo.titulo'))}">${htmlModos('mdModoSala', c.modo)}</div>` + htmlMixto('mdMixtoSala', c.mixto, c.modo) + htmlVidas('mdVidasSala', c.vidas, c.modo) + htmlEscenario('mdEscSala');
  } else {
    h += `<p class="md-cuenta"><b>${esc(t('modo.' + c.modo))}</b>${c.modo !== 'zonas' && c.mixto ? ' · ' + esc(t('modo.mixtoCorto')) : ''}${c.modo !== 'zonas' ? ' · ' + esc(textoVidas(c.vidas)) : ''} · ${esc(t('esc.' + Esc.idActual()))}</p>`;
  }
  h += `<p class="md-cuenta">${esc(t('lobby.jugadores', { n: l.length, max: c.max }))}</p><ul class="md-lista">`;
  for (const p of l) {
    const color = c.modo === 'equipos' ? COLOR_EQUIPO[p.equipo] : (p.listo ? '#35c46a' : '#777');
    const extra = p.host ? t('lobby.anfitrion') : (p.listo ? t('lobby.listo') : t('lobby.esperando'));
    h += `<li class="${p.listo ? 'ok' : ''}"><span class="md-eq" style="background:${color}"></span>` +
      `<b>${esc(p.nombre)}${p.yo ? ' ' + esc(t('lobby.tu')) : ''}</b><small>${esc(extra)}</small></li>`;
  }
  h += '</ul>';
  if (c.modo === 'equipos') h += `<p class="md-cuenta">${esc(t('lobby.equiposAuto'))}</p>`;
  if (!c.host) h += `<button type="button" id="mdListo" class="btn ${c.listo ? 'secundario' : 'primario'}">${esc(t(c.listo ? 'lobby.noListo' : 'lobby.estoyListo'))}</button>`;
  sala.innerHTML = h;
  sala.hidden = false;
  escuchar(sala, 'input[name="mdModoSala"]', 'change', (e) => elegir({ modo: e.target.value }));
  escuchar(sala, '#mdMixtoSala', 'change', (e) => elegir({ mixto: e.target.checked }));
  escuchar(sala, '#mdVidasSala', 'change', (e) => elegir({ vidas: +e.target.value }));
  escuchar(sala, '#mdEscSala', 'change', (e) => { Esc.elegir(e.target.value); Co.configurar({}); });
  escuchar(sala, '#mdListo', 'click', () => Co.ponerListo(!Co.coop.listo));
}

// ------------------------------------------------------------ fin de partida
let tabla = null;
export function fin(st) {
  const card = $('pFin');
  if (!tabla) {
    estilos();
    tabla = document.createElement('div');
    tabla.id = 'mdTabla';
    insertarAntes($('finNuevo'), tabla, card && card.querySelector ? card.querySelector('.tarjeta') : null);
  }
  const stats = card && card.querySelector ? card.querySelector('.stats') : null;
  if (!st || !st.versus) {
    tabla.hidden = true; tabla.innerHTML = '';
    if (stats) stats.hidden = false;
    return;
  }
  if (stats) stats.hidden = true;
  let h = '';
  if (st.equipos) {
    h += `<p class="md-cuenta"><b style="color:${COLOR_EQUIPO[0]}">${esc(t('vs.equipo0'))} ${st.equipos[0]}</b> · <b style="color:${COLOR_EQUIPO[1]}">${esc(t('vs.equipo1'))} ${st.equipos[1]}</b></p>`;
  }
  const conVidas = st.vidas > 0;
  h += `<table class="md-tabla"><thead><tr><th>${esc(t('vs.jugador'))}</th><th>${esc(t('vs.bajas'))}</th><th>${esc(t('vs.muertes'))}</th><th>${esc(t('vs.kd'))}</th>` +
    (conVidas ? `<th>${esc(t('vs.vidasCol'))}</th>` : '') + '</tr></thead><tbody>';
  for (const r of st.tabla || []) {
    const color = st.equipos ? ` style="color:${COLOR_EQUIPO[r.equipo | 0]}"` : '';
    h += `<tr class="${r.id === st.yo ? 'yo' : ''}"><td${color}>${esc(r.nombre)}</td><td>${r.frags | 0}</td><td>${r.muertes | 0}</td><td>${kd(r.frags, r.muertes)}</td>` +
      (conVidas ? `<td>${r.vidas > 0 ? r.vidas : '✝'}</td>` : '') + '</tr>';
  }
  h += '</tbody></table>';
  tabla.innerHTML = h;
  tabla.hidden = false;
}

/** Relación bajas/muertes con un decimal (sin muertes: las bajas). */
export function kd(f, m) { return ((f | 0) / Math.max(1, m | 0)).toFixed(1); }

/** Texto del título del fin (clave + marcadores). */
export function tituloFin(st) {
  if (!st || !st.titulo) return null;
  return t(st.titulo, { jugador: st.ganador || '', zona: st.zonaNombre || '' });
}

onLang(() => { pintarFormulario(); pintarSala(); });
