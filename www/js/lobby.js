// Sala de espera para 2 a 8 jugadores: opciones al crear (modo, mixto, máximo de jugadores),
// lista de jugadores con "listo", modo visible para todos y marcador al final de los modos versus.
// Agrega sus propios elementos dentro de las pantallas pNombre, pSala y pFin (no cambia su estructura).
// Modos en la interfaz: Zombis (zonas) o Guerra; Guerra tiene "dónde" (mismo cuarto / a distancia), reglas
// (todos contra todos / equipos), vidas, tiempo y, en el cuarto, área y detección de personas. Internamente:
// modo 'zonas' | 'todos' | 'equipos' | 'infeccion' (a distancia) | 'cuarto' (+ reglas). En la sala del cuarto, código QR.
import * as Co from './coop.js';
import * as Esc from './escenarios.js';
import { t, onLang } from './i18n.js';
import { esc, estilos } from './modos/tarjeta.js';
import { COLOR_EQUIPO, VIDAS, vidasValidas, TIEMPO, traerEscena } from './modos/versus.js';
import { adelantar } from './armas3d/encender.js';
import * as Qr from './modos/qr.js';
import * as Det from './deteccion/personas.js';
import * as Pen from './modos/penitencias.js';

const CLAVE = 'sv.sala.v1';
const REGLAS = ['todos', 'equipos', 'infeccion']; // Infección solo a distancia
export const opcionesSala = leer();
function leer() {
  const o = { modo: 'zonas', max: 8, mixto: false, vidas: VIDAS, reglas: 'todos', lugar: 'remoto', tiempo: TIEMPO, radio: 2, pen: 'ninguna' };
  try { Object.assign(o, JSON.parse(localStorage.getItem(CLAVE) || '{}')); } catch (e) { /* nada */ }
  if (!Co.MODOS.includes(o.modo)) o.modo = 'zonas';
  o.max = Math.max(2, Math.min(8, o.max | 0 || 8));
  o.mixto = !!o.mixto;
  o.vidas = vidasValidas(o.vidas);
  if (!REGLAS.includes(o.reglas) || (o.reglas === 'infeccion' && o.modo === 'cuarto')) o.reglas = 'todos';
  o.pen = Pen.valida(o.pen);
  o.lugar = o.modo === 'cuarto' ? 'cuarto' : (o.lugar === 'cuarto' && o.modo === 'zonas' ? 'cuarto' : 'remoto');
  if (!Co.TIEMPOS.includes(o.tiempo | 0)) o.tiempo = TIEMPO;
  if (!Co.RADIOS.includes(+o.radio)) o.radio = 2;
  return o;
}
function guardarOpciones() { try { localStorage.setItem(CLAVE, JSON.stringify(opcionesSala)); } catch (e) { /* nada */ } }

// Lo que esta cuenta puede crear (lo pone screens.js con la tienda): el duelo de Guerra es gratis siempre y de 3 a 8
// viene con el Pase. Sin esto, todo abierto. maximo(tipo) -> 0 a 8; pedirPase(tipo, jugadores) abre la tienda.
export const permisos = { maximo: () => 8, pedirPase: () => {}, estilo: null, comoJugar: null, practicar: null }; // estilo() -> { texto, abrir } | null: el aspecto y el sello puestos
const tope = (modo) => permisos.maximo(modo === 'zonas' ? 'zombis' : 'guerra');
const minimoDe = (modo) => (modo === 'infeccion' ? 3 : 2);

/** Opciones elegidas para crear la sala. */
export function opciones() {
  const o = opcionesSala;
  return { modo: o.modo, max: Math.max(2, Math.min(o.max, tope(o.modo) || 8)), mixto: o.mixto, vidas: o.vidas, reglas: o.reglas, tiempo: o.tiempo, radio: o.radio, pen: o.pen };
}
/**
 * Cambia opciones (desde la interfaz, el selector de modos o pruebas). Si ya hay sala y soy anfitrión, avisa a todos.
 * o: { modo: 'zonas'|'todos'|'equipos'|'infeccion'|'cuarto'|'guerra', lugar: 'cuarto'|'remoto', reglas: 'todos'|'equipos'|'infeccion',
 *      pen (penitencias.js), max, mixto, vidas (0-5), tiempo (s), radio (m) }
 */
export function elegir(o) {
  const s = opcionesSala;
  // Lo que viene con el Pase se dice y se ofrece; lo elegido se queda como estaba.
  if (o && o.modo === 'guerra' && s.reglas === 'infeccion' && tope('todos') < 3) s.reglas = 'todos'; // elegida durante la prueba: Guerra abre igual, en duelo
  const quiere = o && (o.reglas === 'infeccion' ? 'infeccion' : o.modo) || s.modo;
  const pide = o && o.max ? o.max | 0 : o && (o.modo || o.reglas) && (quiere === 'zonas' || quiere === 'infeccion') ? minimoDe(quiere) : 0;
  if (pide > tope(quiere) && (visibleForm || Co.coop.s)) { permisos.pedirPase(quiere === 'zonas' ? 'zombis' : 'guerra', pide); pintarFormulario(); pintarSala(); return; }
  if (o && o.modo === 'guerra') o = Object.assign({}, o, { modo: s.lugar === 'cuarto' ? 'cuarto' : s.reglas });
  if (o && Co.MODOS.includes(o.modo)) {
    s.modo = o.modo;
    if (REGLAS.includes(o.modo)) { s.reglas = o.modo; s.lugar = 'remoto'; }
    if (o.modo === 'cuarto') { s.lugar = 'cuarto'; if (s.reglas === 'infeccion') s.reglas = 'todos'; }
  }
  if (o && REGLAS.includes(o.reglas) && !(o.reglas === 'infeccion' && s.modo === 'cuarto')) { s.reglas = o.reglas; if (REGLAS.includes(s.modo)) s.modo = o.reglas; }
  if (o && (o.lugar === 'cuarto' || o.lugar === 'remoto')) { s.lugar = o.lugar; if (o.lugar === 'cuarto' && s.reglas === 'infeccion') s.reglas = 'todos'; if (s.modo !== 'zonas') s.modo = o.lugar === 'cuarto' ? 'cuarto' : s.reglas; }
  if (o && o.max) s.max = Math.max(2, Math.min(8, o.max | 0));
  if (o && 'mixto' in o) s.mixto = !!o.mixto;
  if (o && 'vidas' in o) s.vidas = vidasValidas(o.vidas);
  if (o && 'tiempo' in o && Co.TIEMPOS.includes(o.tiempo | 0)) s.tiempo = o.tiempo | 0;
  if (o && 'radio' in o && Co.RADIOS.includes(+o.radio)) s.radio = +o.radio;
  if (o && 'pen' in o) s.pen = Pen.valida(o.pen);
  guardarOpciones();
  if (Co.coop.s && Co.coop.host) {
    Co.configurar({ modo: s.modo, mixto: s.mixto, vidas: s.vidas, reglas: s.reglas, tiempo: s.tiempo, radio: s.radio, pen: s.pen });
  }
  pintarFormulario();
  pintarSala();
}
const esGuerra = (m) => m !== 'zonas';

let estilosG = false;
function estilosGuerra() {
  estilos();
  if (estilosG || typeof document === 'undefined') return;
  estilosG = true;
  const st = document.createElement('style');
  st.id = 'mdEstilosGuerra';
  st.textContent = `
.md-pills{display:inline-flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
.md-pill{display:inline-flex;align-items:center;padding:6px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.2);font-size:13px;cursor:pointer}
.md-pill input{position:absolute;opacity:0;pointer-events:none}
.md-pill.sel{border-color:var(--primario,#e23b2e);background:rgba(226,59,46,.18);font-weight:700}
.md-qr{display:grid;justify-items:center;gap:4px;margin:6px 0}
.md-qr canvas{width:180px;height:180px;image-rendering:pixelated;border-radius:8px;background:#fff}
.md-qr[hidden]{display:none}
.md-pen select{max-width:60%}
.md-estilo{width:100%;min-height:48px;padding:8px 12px;border:1px solid rgba(255,255,255,.2);border-radius:10px;background:rgba(255,255,255,.05);color:inherit;font:inherit;text-align:left;cursor:pointer}
.md-estilo b{display:block;font-size:14px}.md-estilo span{font-size:13px}.md-estilo em{font-style:normal;font-weight:700;color:#ffb52e}
/* En un celular de pie (unos 360-420 px) todo cabe en el ancho: la penitencia más larga ya no ensancha el formulario
   ni deja Duración, Área y Máximo sin su lista a la vista. */
#mdOpciones,#mdSala{min-width:0;max-width:100%;grid-template-columns:minmax(0,1fr)}
#mdOpciones .md-op,#mdSala .md-op{min-width:0}
#mdOpciones .md-op>span:first-child,#mdSala .md-op>span:first-child{flex:1 1 auto;min-width:0}
#mdOpciones .md-op select,#mdSala .md-op select{flex:0 0 54%;width:54%;min-width:0;max-width:54%;text-overflow:ellipsis;background:#1c2125;color:#f3f5f6;border:1px solid rgba(255,255,255,.22);min-height:44px}
#mdOpciones .md-modo,#mdSala .md-modo{min-width:0}
#mdOpciones .md-modo small,#mdSala .md-modo small{overflow-wrap:anywhere}
#mdOpciones .md-pills,#mdSala .md-pills{flex:0 1 auto;min-width:0}
#mdOpciones .md-pill,#mdSala .md-pill{min-height:44px}
.md-pliegue{border:1px solid rgba(255,255,255,.18);border-radius:10px;background:rgba(255,255,255,.04)}
.md-pliegue summary{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:52px;padding:8px 12px;cursor:pointer;list-style:none;font-size:13px}
.md-pliegue summary::-webkit-details-marker{display:none}
.md-pliegue summary b{display:block;font-size:15px;line-height:1.3}
.md-pliegue summary em{flex:none;font-style:normal;font-weight:700;font-size:14px;color:#ffb52e}
.md-pliegue[open] summary em{display:none}
.md-dentro{display:grid;gap:8px;padding:0 10px 10px;min-width:0;grid-template-columns:minmax(0,1fr)}
#mdSala .md-lista li{min-height:44px;gap:2px 8px}
#mdSala .md-via{grid-column:2/-1;font-size:12px;opacity:.7}
`;
  (document.head || document.body).appendChild(st);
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
    estilosGuerra();
    form = document.createElement('div');
    form.className = 'md-panel';
    form.id = 'mdOpciones';
    insertarAntes($('nombreError'), form, $('formNombre'));
  }
  visibleForm = modo === 'crear';
  form.hidden = !visibleForm;
  pintarFormulario();
}

function tarjetaModo(nombre, valor, sel, titulo, desc) {
  return `<label class="md-modo${sel ? ' sel' : ''}"><input type="radio" name="${nombre}" value="${valor}"${sel ? ' checked' : ''}>` +
    `<b>${esc(titulo)}</b><small>${esc(desc)}</small></label>`;
}
// Zombis | Guerra, y dentro de Guerra: dónde y reglas.
function htmlModos(nombre, actual) {
  const g = esGuerra(actual);
  let h = tarjetaModo(nombre, 'guerra', g, t('modo.guerra'), t('modo.guerra.x')) + tarjetaModo(nombre, 'zonas', !g, t('modo.zonas'), t('modo.zonas.x')); // Guerra, el modo estrella, va primero
  if (!g) return h;
  const lugar = actual === 'cuarto' ? 'cuarto' : 'remoto';
  const reglas = actual === 'cuarto' ? opcionesSala.reglas : actual;
  const pill = (n, v, sel, txt) => `<label class="md-pill${sel ? ' sel' : ''}"><input type="radio" name="${n}" value="${v}"${sel ? ' checked' : ''}><span>${esc(txt)}</span></label>`;
  h += `<div class="md-op"><span>${esc(t('modo.lugar'))}</span><span class="md-pills">${pill(nombre + 'Lugar', 'cuarto', lugar === 'cuarto', t('modo.cuarto'))}${pill(nombre + 'Lugar', 'remoto', lugar === 'remoto', t('modo.remoto'))}</span></div>`;
  h += `<p class="md-cuenta">${esc(t(lugar === 'cuarto' ? 'modo.cuarto.x' : 'modo.remoto.x'))}</p>`;
  h += `<div class="md-op"><span>${esc(t('modo.reglas'))}</span><span class="md-pills">${pill(nombre + 'Reglas', 'todos', reglas === 'todos', t('modo.todos'))}${pill(nombre + 'Reglas', 'equipos', reglas === 'equipos', t('modo.equipos'))}${lugar === 'remoto' ? pill(nombre + 'Reglas', 'infeccion', reglas === 'infeccion', t('modo.infeccion')) : ''}</span></div>`;
  if (reglas === 'infeccion') h += `<p class="md-cuenta">${esc(t('modo.infeccion.x'))}</p>`;
  return h;
}
function htmlTiempo(id, s, modo) {
  if (!esGuerra(modo)) return '';
  const ops = Co.TIEMPOS.map((x) => `<option value="${x}"${x === s ? ' selected' : ''}>${esc(t('modo.tiempoN', { n: x / 60 }))}</option>`).join('');
  return `<label class="md-op"><span>${esc(t('modo.tiempo'))}</span><select id="${id}">${ops}</select></label>`;
}
function htmlCuarto(idRadio, o, modo) {
  if (modo !== 'cuarto') return '';
  const ops = Co.RADIOS.map((r) => `<option value="${r}"${r === o.radio ? ' selected' : ''}>${esc(t('modo.areaN', { n: String(r * 2).replace('.', ',') }))}</option>`).join('');
  return `<label class="md-op"><span>${esc(t('modo.area'))}</span><select id="${idRadio}">${ops}</select></label>`;
}
function htmlMixto(id, on, modo) {
  if (modo === 'zonas' || modo === 'cuarto' || modo === 'infeccion') return '';
  return `<label class="md-op"><span>${esc(t('modo.mixto'))}</span><input type="checkbox" id="${id}"${on ? ' checked' : ''}></label>`;
}
// Guerra (todos / equipos): vidas por jugador, de 1 a 5, o sin límite (gana quien llegue al límite de bajas).
function htmlVidas(id, n, modo) {
  if (modo === 'zonas' || modo === 'infeccion') return '';
  let ops = `<option value="0"${n === 0 ? ' selected' : ''}>${esc(t('modo.vidasSinLimite'))}</option>`;
  for (let i = 1; i <= 5; i++) ops += `<option value="${i}"${i === n ? ' selected' : ''}>${i}</option>`;
  return `<label class="md-op"><span>${esc(t('modo.vidas'))}</span><select id="${id}">${ops}</select></label>`;
}
// «El que pierde…»: la penitencia, en todas las reglas de Guerra.
function htmlPen(id, pen, modo) {
  if (!esGuerra(modo)) return '';
  return `<label class="md-op md-pen"><span>${esc(t('pen.titulo'))}</span><select id="${id}">${Pen.opciones(pen, esc)}</select></label>`;
}
// Escenario de la sala: lo elige el anfitrión y se aplica a todos.
function htmlEscenario(id) {
  const sel = Esc.idSala();
  const ops = Esc.ORDEN.map((e) => `<option value="${e}"${e === sel ? ' selected' : ''}>${esc(t('esc.' + e))}</option>`).join('');
  return `<label class="md-op"><span>${esc(t('esc.titulo'))}</span><select id="${id}">${ops}</select></label>`;
}
function textoVidas(n) { return n > 0 ? t('modo.vidasN', { n }) : t('modo.vidasSinLimite'); }
/** Una línea con el modo de la sala, para los invitados: "Guerra · Mismo cuarto · Equipos · Vidas: 3 · 5 min · Apagón". */
export function resumenModo(c) {
  if (c.modo === 'zonas') return `${t('modo.zonas')} · ${t('esc.' + Esc.idSala())}`;
  const partes = [t('modo.guerra'), t(c.modo === 'cuarto' ? 'modo.cuarto' : 'modo.remoto'), t('modo.' + (c.modo === 'cuarto' ? c.reglas : c.modo))];
  if ((c.modo === 'todos' || c.modo === 'equipos') && c.mixto) partes.push(t('modo.mixtoCorto'));
  if (c.modo !== 'infeccion') partes.push(textoVidas(c.vidas));
  partes.push(t('modo.tiempoN', { n: (c.tiempo || TIEMPO) / 60 }));
  if (c.modo !== 'cuarto') partes.push(t('esc.' + Esc.idSala()));
  if (Pen.texto(c.pen)) partes.push(`${t('pen.titulo')}: ${Pen.texto(c.pen)}`);
  return partes.join(' · ');
}

// Las opciones van plegadas: una línea dice cómo quedó la partida y «Cambiar» la abre. Abiertas de entrada eran ocho
// controles antes de invitar a nadie. Lo que el jugador abre sigue abierto aunque la sala se vuelva a pintar.
const abiertas = { form: false, sala: false };
function plegar(cual, resumen, dentro) {
  return `<details class="md-pliegue" id="mdPliegue_${cual}"${abiertas[cual] ? ' open' : ''}><summary><span>${esc(t('lobby.partida'))}<b>${esc(resumen)}</b></span><em>${esc(t('sel.cambiar'))}</em></summary><div class="md-dentro">${dentro}</div></details>`;
}
function cuidarPliegue(raiz, cual) { escuchar(raiz, '#mdPliegue_' + cual, 'toggle', (e) => { abiertas[cual] = !!e.target.open; }); }

function pintarFormulario() {
  if (!form || !visibleForm) return;
  const o = opcionesSala;
  let maxOps = '';
  const cabe = tope(o.modo) || 8, max = Math.min(o.max, cabe);
  for (let i = 2; i <= 8; i++) maxOps += `<option value="${i}"${i === max ? ' selected' : ''}>${i}${i > cabe ? ' · ' + esc(t('tienda.modoCandado')) : ''}</option>`;
  form.innerHTML = plegar('form', resumenModo(o), `<div class="md-modos" role="radiogroup" aria-label="${esc(t('modo.titulo'))}">${htmlModos('mdModo', o.modo)}</div>` +
    htmlMixto('mdMixto', o.mixto, o.modo) + htmlVidas('mdVidas', o.vidas, o.modo) + htmlTiempo('mdTiempo', o.tiempo, o.modo) +
    htmlCuarto('mdRadio', o, o.modo) + htmlPen('mdPen', o.pen, o.modo) +
    `<label class="md-op"><span>${esc(t('modo.maxJugadores'))}</span><select id="mdMax">${maxOps}</select></label>` +
    (cabe < 8 ? `<p class="md-cuenta" id="mdTope">${esc(t('lobby.dueloGratis'))}</p>` : ''));
  cuidarPliegue(form, 'form');
  cablearOpciones(form, 'mdModo', 'mdMixto', 'mdVidas', 'mdTiempo', 'mdRadio', 'mdPen');
  escuchar(form, '#mdMax', 'change', (e) => elegir({ max: +e.target.value }));
}
function cablearOpciones(raiz, nModo, idMixto, idVidas, idTiempo, idRadio, idPen) {
  escuchar(raiz, '#' + idPen, 'change', (e) => elegir({ pen: e.target.value }));
  escuchar(raiz, `input[name="${nModo}"]`, 'change', (e) => elegir({ modo: e.target.value }));
  escuchar(raiz, `input[name="${nModo}Lugar"]`, 'change', (e) => elegir({ lugar: e.target.value }));
  escuchar(raiz, `input[name="${nModo}Reglas"]`, 'change', (e) => elegir({ reglas: e.target.value }));
  escuchar(raiz, '#' + idMixto, 'change', (e) => elegir({ mixto: e.target.checked }));
  escuchar(raiz, '#' + idVidas, 'change', (e) => elegir({ vidas: +e.target.value }));
  escuchar(raiz, '#' + idTiempo, 'change', (e) => elegir({ tiempo: +e.target.value }));
  escuchar(raiz, '#' + idRadio, 'change', (e) => elegir({ radio: +e.target.value }));
}

// ------------------------------------------------------------ código QR de la sala (mismo cuarto)
let qrCaja = null, qrTexto = '', qrMatriz = null;
/** Para pruebas: el último QR pintado { texto, matriz }. */
export function qrSala() { return qrTexto ? { texto: qrTexto, matriz: qrMatriz } : null; }
function pintarQR(mostrar) {
  if (!qrCaja && mostrar) {
    estilosGuerra();
    qrCaja = document.createElement('div');
    qrCaja.id = 'mdQR'; qrCaja.className = 'md-qr';
    qrCaja.innerHTML = '';
    const cv = document.createElement('canvas');
    if (cv.setAttribute) cv.setAttribute('aria-hidden', 'true');
    const p = document.createElement('p'); p.className = 'md-cuenta';
    qrCaja.appendChild(cv); qrCaja.appendChild(p);
    qrCaja._cv = cv; qrCaja._p = p;
    insertarAntes($('salaCodigoTitulo'), qrCaja, $('pSala'));
  }
  if (!qrCaja) return;
  qrCaja.hidden = !mostrar;
  if (!mostrar) return;
  qrCaja._p.textContent = t('lobby.qrTexto');
  const link = Co.enlace();
  if (link && link !== qrTexto) {
    qrTexto = link;
    Qr.pintar(qrCaja._cv, link, 200).then((m) => { if (qrTexto === link) qrMatriz = m; }).catch(() => { qrCaja.hidden = true; });
  }
}

// ------------------------------------------------------------ sala de espera
let sala = null;
function crearSala() {
  if (sala) return;
  estilosGuerra();
  sala = document.createElement('div');
  sala.className = 'md-panel';
  sala.id = 'mdSala';
  insertarAntes($('btnSalaRed'), sala, $('pSala'));
}

/** Datos de la sala para la interfaz y las pruebas. */
export function estadoSala() {
  const l = Co.lista();
  const c = Co.coop;
  return {
    modo: c.modo, mixto: c.mixto, max: c.max, vidas: c.vidas, jugadores: l, listos: l.filter((p) => p.listo).length,
    reglas: c.reglas, tiempo: c.tiempo, radio: c.radio, pen: c.pen,
  };
}

/** Lo que va junto al nombre de cada jugador: la insignia de rango (lo pone crecimiento/index.js). Devuelve HTML ya escapado. */
export const adornos = { jugador: null };
function adorno(p) { try { return adornos.jugador ? adornos.jugador(p) : ''; } catch (e) { return ''; } }
export function pintarSala() {
  if (!Co.coop.s) return;
  if (Co.coop.modo !== 'zonas') { traerEscena(); adelantar(() => !!Co.coop.s && Co.coop.modo !== 'zonas' && !Co.coop.enPartida); } // la presentación y el final, mientras llega el otro
  if (Co.coop.modo === 'cuarto') Det.precargar(); // lo que reconoce al rival (~12 MB): que ya esté al empezar
  crearSala();
  const c = Co.coop, l = Co.lista();
  if (c.host) { const llena = l.length >= c.max; for (const id of ['btnWhatsapp', 'btnCopiar', 'btnSalaRed', 'salaCodigoTitulo', 'salaCodigo']) $(id).hidden = llena; } // sala llena: ya no hay a quién invitar
  else for (const id of ['salaCodigoTitulo', 'salaCodigo']) $(id).hidden = true; // el invitado ya entró: el código no le sirve
  let h = '', opciones = '';
  // la espera se juega: el primer nivel del Polígono, sin salir de la sala
  const practica = permisos.practicar && !c.enPartida && (!c.host || l.length === 1) ? `<button type="button" id="mdPractica" class="btn secundario">${esc(t(c.host ? 'sala.practicar' : 'sala.practicarInv'))}</button>` : '';
  if (c.host) h += practica;
  if (c.host && !c.enPartida) {
    opciones = plegar('sala', resumenModo(c), `<div class="md-modos" role="radiogroup" aria-label="${esc(t('modo.titulo'))}">${htmlModos('mdModoSala', c.modo)}</div>` + htmlMixto('mdMixtoSala', c.mixto, c.modo) +
      htmlVidas('mdVidasSala', c.vidas, c.modo) + htmlTiempo('mdTiempoSala', c.tiempo, c.modo) + htmlCuarto('mdRadioSala', { radio: c.radio }, c.modo) + htmlPen('mdPenSala', c.pen, c.modo) + htmlEscenario('mdEscSala'));
  } else {
    h += `<p class="md-cuenta">${esc(resumenModo(c))}</p>`;
    if (esGuerra(c.modo)) h += `<p class="md-cuenta">${esc(t(c.modo === 'cuarto' || c.modo === 'infeccion' ? 'modo.' + c.modo + '.x' : 'modo.remoto.x'))}</p>`;
    // lo que le toca hacer, antes que la lista: en 360 px quedaba debajo del borde
    if (!c.host) h += `<button type="button" id="mdListo" class="btn ${c.listo ? 'secundario' : 'primario'}">${esc(t(c.listo ? 'lobby.noListo' : 'lobby.estoyListo'))}</button>` + practica;
  }
  h += `<p class="md-cuenta">${esc(t('lobby.jugadores', { n: l.length, max: c.max }))}${l.length > 1 ? ` · <b id="mdListos">${esc(t('lobby.listosN', { n: l.filter((p) => p.listo).length, total: l.length }))}</b>` : ''}</p><ul class="md-lista">`;
  for (const p of l) {
    const color = c.modo === 'equipos' ? COLOR_EQUIPO[p.equipo] : (p.listo ? '#35c46a' : '#777');
    const extra = p.host ? t('lobby.anfitrion') : (p.listo ? t('lobby.listo') : t('lobby.esperando'));
    h += `<li class="${p.listo ? 'ok' : ''}"><span class="md-eq" style="background:${color}"></span>` +
      `<b>${adorno(p)}${esc(p.nombre)}${p.yo ? ' ' + esc(t('lobby.tu')) : ''}</b><small>${esc(extra)}</small>${p.via && !p.yo ? `<small class="md-via">${esc(t(p.via === 'puente' ? 'lobby.viaPuente' : 'lobby.viaDirecta'))}</small>` : ''}</li>`;
  }
  h += '</ul>';
  if (c.modo === 'equipos') h += `<p class="md-cuenta">${esc(t('lobby.equiposAuto'))}</p>`;
  if (c.modo === 'infeccion' && l.length < Co.minimo()) h += `<p class="md-cuenta" id="mdFaltan"><b>${esc(t('inf.minimo', { n: Co.minimo() }))}</b></p>`;
  const est = c.modo !== 'zonas' && permisos.estilo ? permisos.estilo() : null;
  if (est) h += `<button type="button" id="mdEstilo" class="md-op md-estilo"><span>${esc(t('fg.estilo'))}<b>${esc(est.texto)}</b></span><em>${esc(t('sel.cambiar'))}</em></button>`;
  h += opciones; // después de quién está: primero la gente, luego las reglas
  if (!c.host) h += `<button type="button" id="mdComo" class="btn texto">${esc(t('ajustes.comoJugar'))}</button>`;
  h += `<p class="md-cuenta">${esc(t('sala.espacio'))}</p>`;
  sala.innerHTML = h;
  sala.hidden = false;
  cablearOpciones(sala, 'mdModoSala', 'mdMixtoSala', 'mdVidasSala', 'mdTiempoSala', 'mdRadioSala', 'mdPenSala');
  cuidarPliegue(sala, 'sala');
  pintarQR(c.host && c.modo === 'cuarto' && !c.enPartida);
  escuchar(sala, '#mdEscSala', 'change', (e) => { Esc.elegir(e.target.value); Co.configurar({}); });
  if (est) escuchar(sala, '#mdEstilo', 'click', () => est.abrir());
  escuchar(sala, '#mdListo', 'click', () => Co.ponerListo(!Co.coop.listo));
  escuchar(sala, '#mdPractica', 'click', () => permisos.practicar());
  escuchar(sala, '#mdComo', 'click', () => permisos.comoJugar && permisos.comoJugar());
}

// ------------------------------------------------------------ fin de partida
let tabla = null, ultimoFin = null;
/** Vuelve a pintar la tabla del final (llegó el rango nuevo de alguien). */
export function repintarFin() { if (tabla && !tabla.hidden && ultimoFin) fin(ultimoFin); }
export function fin(st) {
  ultimoFin = st;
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
  const conVidas = st.vidas > 0, inf = st.modo === 'infeccion';
  h += `<table class="md-tabla"><thead><tr><th>${esc(t('vs.jugador'))}</th><th>${esc(t('vs.bajas'))}</th><th>${esc(t('vs.muertes'))}</th><th>${esc(t('vs.kd'))}</th>` +
    (conVidas ? `<th>${esc(t('vs.vidasCol'))}</th>` : inf ? '<th></th>' : '') + '</tr></thead><tbody>';
  for (const r of st.tabla || []) {
    const color = st.equipos ? ` style="color:${COLOR_EQUIPO[r.equipo | 0]}"` : '';
    h += `<tr class="${r.id === st.yo ? 'yo' : ''}"><td${color}>${adorno({ id: r.id, yo: r.id === st.yo })}${esc(r.nombre)}</td><td>${r.frags | 0}</td><td>${r.muertes | 0}</td><td>${kd(r.frags, r.muertes)}</td>` +
      (conVidas ? `<td>${r.vidas > 0 ? r.vidas : '✝'}</td>` : inf ? `<td>${esc(t(r.z ? 'inf.zombi' : 'inf.enPie'))}</td>` : '') + '</tr>';
  }
  h += '</tbody></table>';
  if (st.serie) h += `<p class="md-cuenta">${esc(t('vs.serie'))}: ${st.serie.slice().sort((a, b) => b.n - a.n).slice(0, 3).map((x) => `${esc(x.nombre)} <b>${x.n | 0}</b>`).join(' · ')}</p>`;
  const paga = Pen.linea(st.pen, Pen.pierde(st));
  if (paga) h += `<p class="md-paga">${esc(paga)}</p>`;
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
