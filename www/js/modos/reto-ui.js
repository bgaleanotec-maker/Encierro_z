// Pantalla del duelo que espera (pReto): crear el reto, enviarlo por WhatsApp, aceptarlo y ver el resultado.
// Se descarga solo al usarla. screens.js le pasa 'ctx' (ver abrir). El invitado sin la app acepta y repite el reto que
// le mandaron; para crear uno hay que tener la app, igual que las salas.
import { CONFIG } from '../config.js';
import { settings, guardar } from '../settings.js';
import { t, onLang } from '../i18n.js';
import { avisoGlobal } from '../hud.js';
import { abrirFuera } from '../puente.js';
import { ponerBotonPlay } from '../invitado.js';
import { selloPuesto, SELLOS } from '../cuenta.js';
import * as Esc from '../escenarios.js';
import * as Comp from '../crecimiento/compartir.js';
import * as Pen from './penitencias.js';
import { estilos } from './tarjeta.js';
import * as Cod from './reto-codigo.js';
import * as Reto from './reto.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ctx = null, caja = null;
const E = { paso: '', reto: null, enlace: '', st: null, pen: 'ninguna', bajas: 0 };
export { E as _estado };

/** ctx: { mostrar(id), jugar(fn), invitado, menu(), activa() }. codigo: el reto recibido; sin él, se crea uno. */
export function abrir(c, codigo) {
  ctx = c; estilos();
  Esc.soltarTemporal();
  if (codigo) { E.reto = Cod.descodificar(codigo); ir(E.reto ? 'recibir' : 'danado'); } else if (ctx.invitado) ctx.menu(); else { E.pen = Pen.guardada(); ir('crear'); }
}
function ir(paso) { E.paso = paso; pintar(); ctx.mostrar('pReto'); }

const boton = (acc, clave, clase = 'secundario') => `<button type="button" class="btn ${clase}" data-r="${acc}">${esc(t(clave))}</button>`;
const parrafo = (txt, clase = '') => `<p${clase ? ` class="${clase}"` : ''}>${esc(txt)}</p>`;
const campoNombre = () => `<label for="retoNombre">${esc(t('nombre.label'))}</label><input id="retoNombre" maxlength="14" placeholder="${esc(t('nombre.defecto'))}" value="${esc(settings.nombre || '')}" autocomplete="off" enterkeyhint="done">`;
const PASOS = {
  crear: () => titulo(t('reto.crearTitulo')) + parrafo(t('reto.crearTexto', { s: Cod.DURACION })) + campoNombre() +
    `<label class="md-op md-pen"><span>${esc(t('pen.titulo'))}</span><select id="retoPen">${Pen.opciones(E.pen, esc)}</select></label>` +
    boton('grabar', 'reto.grabar', 'primario grande') + parrafo(t('reto.privado'), 'nota') + boton('menu', 'nombre.volver', 'texto'),
  listo: () => titulo(t('reto.listoTitulo')) + parrafo(t(E.bajas === 1 ? 'reto.listoTexto1' : 'reto.listoTexto', { n: E.bajas })) + (Pen.texto(E.pen) ? parrafo(`${t('pen.titulo')}: ${Pen.texto(E.pen)}`, 'md-paga') : '') +
    boton('whatsapp', 'reto.enviar', 'whatsapp grande') + boton('copiar', 'sala.copiar') + boton('crear', 'reto.grabarOtra') + boton('menu', 'fin.menu', 'texto'),
  recibir: () => { const p = Pen.texto(Pen.deIndice(E.reto.pen)); return titulo(t('reto.teReta', { jugador: quien() })) + parrafo(t('reto.recibirTexto', { jugador: quien(), s: Cod.DURACION })) + (p ? parrafo(`${t('pen.titulo')}: ${p}`, 'md-paga') : '') + campoNombre() +
    boton('aceptar', 'reto.aceptar', 'primario grande') + (ctx.invitado ? '' : boton('menu', 'app.ahoraNo', 'texto')); },
  danado: () => titulo(t('reto.danadoTitulo')) + parrafo(t('reto.danadoTexto')) + boton('menu', ctx.invitado ? 'app.descargar' : 'fin.menu', 'primario grande'),
  resultado: () => { const s = E.st, paga = quienPaga(); return titulo(t(s.empate ? 'vs.empate' : s.gane ? 'reto.leGanaste' : 'reto.teGano', { jugador: quien() })) +
    `<p class="reto-marca"><span><small>${esc(t('crec.tu'))}</small><b>${s.yo}</b></span><i>-</i><span><small>${esc(quien())}</small><b>${s.rival}</b></span></p>` + (paga ? parrafo(paga, 'md-paga') : '') +
    boton('resultado', 'reto.enviarResultado', 'whatsapp grande') + boton('aceptar', 'fin.otraVez') +
    (ctx.invitado ? '<a id="retoPlay" class="btn secundario"></a>' : boton('devolver', 'reto.devolver', 'primario')) + (ctx.invitado ? '' : boton('menu', 'fin.menu', 'texto')); },
};
const titulo = (x) => `<h2 id="retoTitulo" tabindex="-1">${esc(x)}</h2>`;
const quien = () => (E.reto && E.reto.nombre) || t('reto.alguien');
const yo = () => settings.nombre || t('nombre.defecto');
function quienPaga() { const s = E.st; return s.empate ? '' : Pen.linea(Pen.deIndice(E.reto.pen), s.gane ? quien() : yo()); }

function pintar() {
  caja = caja || $('retoCaja');
  if (!caja || !PASOS[E.paso]) return;
  if (!caja._listo) { caja._listo = true; caja.addEventListener('click', alClic); onLang(() => { if (ctx && ctx.activa()) { leerCampos(); pintar(); } }); }
  caja.innerHTML = PASOS[E.paso]();
  if (E.paso === 'resultado' && ctx.invitado) ponerBotonPlay($('retoPlay'), 'reto.descargar');
}
function leerCampos() {
  const n = $('retoNombre'), p = $('retoPen');
  if (n && (E.paso === 'crear' || E.paso === 'recibir')) { const x = Cod.limpiarNombre(n.value); settings.nombre = x === t('nombre.defecto') ? '' : x; guardar(); }
  if (p && E.paso === 'crear' && p.value) { E.pen = Pen.valida(p.value); Pen.guardar(E.pen); }
}
function alClic(e) {
  const b = e && e.target && e.target.closest ? e.target.closest('[data-r]') : null;
  if (b) hacer(b.dataset.r);
}
/** Lo que hace cada botón (también para las pruebas y el botón Atrás). */
export function hacer(acc) {
  leerCampos();
  if (acc === 'grabar') { if (!ctx.invitado) ctx.jugar(() => { E.esc = Esc.idActual(); Reto.grabar(); }); }
  else if (acc === 'aceptar') ctx.jugar(() => { Esc.elegir(Esc.ORDEN[E.reto.esc] || 'casa', { temporal: true }); Reto.jugar(E.reto); });
  else if (acc === 'crear' || acc === 'devolver') { if (ctx.invitado || !ctx.puedeCrear()) return; if (acc === 'devolver') { E.pen = Pen.deIndice(E.reto.pen); Esc.soltarTemporal(); } ir('crear'); }
  else if (acc === 'whatsapp') abrirFuera(`https://wa.me/?text=${encodeURIComponent(textoReto())}`);
  else if (acc === 'copiar') copiar();
  else if (acc === 'resultado') compartirResultado();
  else if (acc === 'menu') { Esc.soltarTemporal(); ctx.menu(); }
}
/** Terminó la partida (screens.js, alFin). */
export function alTerminar(st) {
  E.st = st;
  if (st.papel === 'graba') {
    E.bajas = st.yo;
    E.enlace = Cod.enlaceReto(CONFIG.webUrl, Cod.codificar({ id: Math.floor(Math.random() * 65536), nombre: yo(), esc: Math.max(0, Esc.ORDEN.indexOf(E.esc)), pen: Pen.indice(E.pen), sello: Math.max(0, SELLOS.indexOf(selloPuesto())), pos: st.pos, tiros: st.tiros }));
    E.paso = 'listo';
  } else E.paso = 'resultado';
  pintar();
}
export function textoReto() {
  const p = Pen.texto(E.pen);
  return `${t('reto.wsReto', { s: Cod.DURACION })}${p ? `\n${t('pen.titulo')}: ${p}.` : ''}\n${E.enlace}`;
}
export function textoResultado() {
  const s = E.st, paga = quienPaga(), d = { jugador: quien(), a: Math.max(s.yo, s.rival), b: Math.min(s.yo, s.rival) };
  return [t(s.empate ? 'reto.wsEmpate' : s.gane ? 'reto.wsGane' : 'reto.wsPerdi', d), paga, Comp.enlaceJuego()].filter(Boolean).join('\n');
}
async function copiar() {
  let ok = false;
  try { await navigator.clipboard.writeText(E.enlace); ok = true; } catch (e) {
    const x = document.createElement('textarea'); x.value = E.enlace; document.body.appendChild(x); x.select();
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    x.remove();
  }
  avisoGlobal(t(ok ? 'reto.copiado' : 'reto.noCopio'), 3000);
}
/** Imagen con el marcador y la penitencia, con el texto al lado. Sin foto de la cámara. */
async function compartirResultado() {
  const s = E.st; let c = null;
  try {
    c = document.createElement('canvas'); c.width = Comp.ANCHO; c.height = Comp.ALTO;
    const g = c.getContext('2d');
    if (g) Comp.dibujarTarjeta(g, { titulo: CONFIG.nombre, valor: `${Math.max(s.yo, s.rival)} - ${Math.min(s.yo, s.rival)}`, etiqueta: s.empate ? t('vs.empate') : t('reto.marca', { gana: s.gane ? yo() : quien(), pierde: s.gane ? quien() : yo() }), modo: t('reto.nombre'), paga: quienPaga(), pie: String(CONFIG.webUrl || '').replace(/^https?:\/\//, '').replace(/\/+$/, '') });
    else c = null;
  } catch (e) { c = null; }
  await Comp.compartir(c, textoResultado(), CONFIG.nombre);
}
