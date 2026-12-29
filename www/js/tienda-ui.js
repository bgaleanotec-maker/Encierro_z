// Tienda y prueba gratis en pantalla: botón "Tienda" (título y pausa), tarjetas con precio local,
// paquetes activos con cuenta regresiva, restaurar compras, aviso del tiempo de prueba, pantalla de
// fin de prueba y bloqueo de armas/escenarios cuando la prueba terminó y no hay Pase.
//
// Reglas de diseño (heurísticas de Nielsen): el precio siempre a la vista antes de comprar, qué da y
// cuánto dura en palabras simples, Cerrar siempre visible (arriba y abajo, y la tecla Escape),
// confirmación clara, sin cuentas regresivas falsas ni "ofertas" de presión, sin cajas de botín.
import { CONFIG } from './config.js';
import * as Cuenta from './cuenta.js';
import * as Prueba from './prueba.js';
import * as Tienda from './tienda.js';
import { ponerFiltroAcceso } from './weapons.js';
import { G, pausar, seguir, actualizarHud } from './game.js';
import * as Cb from './combate.js';
import * as Gr from './granadas.js';
import * as Esc from './escenarios.js';
import * as H from './hud.js';
import { t, texto, getLang, onLang } from './i18n.js';
import * as ModosUI from './modos-ui.js';
import { coop } from './coop.js';

/** Lo que se gana jugando y se muestra junto a lo que se vende (carrera/): () -> html. */
export const ganable = { html: null };

const $ = (id) => document.getElementById(id);
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

let prov = null;
let precios = new Map();
let capa = null, cuerpo = null, finCapa = null, linea = null;
let abierta = false, pausadaPorTienda = false, enfoque = null, ocupado = false;
let mensaje = '', dialogo = null; // dialogo: { producto, precio, resolver }
let reloj = null;

// ---------------------------------------------------------------- estilos
function estilos() {
  if ($('tiendaEstilos') && $('tiendaEstilos').textContent) return;
  const s = document.createElement('style');
  s.id = 'tiendaEstilos';
  s.textContent = `
.tnd-capa{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(4,5,6,.93);padding:calc(12px + var(--sa-t,0px)) calc(12px + var(--sa-r,0px)) calc(12px + var(--sa-b,0px)) calc(12px + var(--sa-l,0px));touch-action:pan-y}
.tnd-capa[hidden]{display:none}
.tnd-capa .tarjeta{width:min(560px,96vw);max-height:94vh;text-align:left;gap:12px}
.tnd-cab{display:flex;align-items:center;justify-content:space-between;gap:10px}
.tnd-cab h2{margin:0}
.tnd-x{min-width:44px;min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:transparent;color:#fff;font-size:20px;cursor:pointer}
.tnd-aviso{margin:0;padding:9px 12px;border-radius:12px;background:rgba(255,207,74,.13);border:1px solid rgba(255,207,74,.4);color:#ffe7a3;font-size:14px;line-height:1.35}
.tnd-estado{margin:0;font-weight:700;color:#fff}
.tnd-activos{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;font-size:14px;color:#9fe0b0}
.tnd-lista{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr;gap:10px}
@media (min-width:620px){.tnd-lista{grid-template-columns:1fr 1fr}}
.tnd-item{display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:rgba(10,12,14,.55)}
.tnd-item.enfoque{border-color:var(--primario,#c8102e);box-shadow:0 0 0 1px var(--primario,#c8102e) inset}
.tnd-fila{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.tnd-fila b{font-size:16px}
.tnd-precio{font-size:18px;font-weight:900;white-space:nowrap}
.tnd-item p{margin:0;font-size:14px;line-height:1.35;color:var(--suave,#c9cdd0)}
.tnd-item small{font-size:12.5px;opacity:.8}
.tnd-ref{font-style:italic}
.tnd-item .btn{min-height:44px;margin-top:auto}
.tnd-uno{grid-template-columns:1fr!important}
.tnd-pase{position:relative;padding-left:92px;border-color:rgba(255,181,46,.6);background:linear-gradient(100deg,rgba(255,181,46,.16),rgba(10,12,14,.55) 60%)}
.tnd-pase .tnd-ico{position:absolute;left:14px;top:14px;width:62px;height:62px}
.tnd-ico{width:56px;height:56px;fill:none;stroke:#ffb52e;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.tnd-vista{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:#0b0e0f}
.tnd-sec{margin:10px 0 0;font-size:19px;font-weight:900}
.tnd-secx{margin:-6px 0 0!important;font-size:14px;color:var(--suave,#c9cdd0)}
.tnd-legal{font-size:12.5px!important;opacity:.85}
.tnd-dev summary{min-height:44px;display:flex;align-items:center;font-size:14.5px;font-weight:700;color:#ffcf4a;cursor:pointer}
.tnd-dev ul{margin:0;padding-left:18px;display:grid;gap:7px;font-size:14px;line-height:1.4;color:var(--suave,#c9cdd0)}
.tnd-msg{position:sticky;top:0;z-index:1;margin:0;padding:9px 12px;border-radius:12px;font-size:14.5px;line-height:1.35;font-weight:700;color:#d6f5de;background:#17341f;border:1px solid #2f6b40}
.tnd-msg:empty{display:none}
.tnd-acciones{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.tnd-dlg{position:fixed;inset:0;z-index:31;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6);padding:16px}
.tnd-dlg .tarjeta{width:min(420px,94vw);text-align:center}
.tnd-titulo-linea{margin:4px 0 0;font-size:13.5px;line-height:1.35;color:#ffe7a3;text-align:center}
.tnd-fin ul{margin:0;padding-left:20px;text-align:left;color:var(--suave,#c9cdd0);line-height:1.5}
.tnd-fin .tarjeta{text-align:left}`;
  document.head.appendChild(s);
}

// ---------------------------------------------------------------- ayudas
function locale() {
  const l = getLang();
  let nav = '';
  try { nav = (globalThis.navigator && globalThis.navigator.language) || ''; } catch (e) { nav = ''; }
  if (nav && nav.toLowerCase().split('-')[0] === l) return nav;
  return l === 'es' ? 'es-CO' : 'en-US';
}
/** Lo que dura el Pase, en palabras: sale de plan.periodo en cobro-config.js. */
function durPase() { return t('periodo.' + Cuenta.CATALOGO[Cuenta.ID_PASE].periodo); }
function nombreProd(id) { return t('tienda.item.' + Cuenta.CATALOGO[id].clave + '.nombre', { dur: durPase().replace(' ', '\u00a0') }); }
function textoDa(id) {
  const p = Cuenta.CATALOGO[id];
  return t('tienda.item.' + p.clave + '.da', p.contenido || null);
}
function textoDura(id) {
  if (id === Cuenta.ID_PASE) return textoCobroPase();
  const [k, params] = Tienda.claveDuracion(id);
  return t(k, params);
}
// Cómo se cobra el Pase (un solo pago o renovación): sale de plan.renovable en cobro-config.js.
function textoCobroPase() { return t(Cuenta.CATALOGO[Cuenta.ID_PASE].renovable ? 'tienda.pase.renueva' : 'tienda.pase.unPago', { dur: durPase() }); }
function precioDe(id) { return precios.get(id) || { texto: '—', fuente: null }; }
// ---------------------------------------------------------------- cómo se ve cada cosa
// Los aspectos, con una foto del arma de verdad; los sellos, con su propio dibujo y tu nombre; lo de Zombis, con un ícono.
const ICONOS = {
  municion_ilimitada: '<path d="M18 52V30q0-9 4-14 4 5 4 14v22zM32 52V30q0-9 4-14 4 5 4 14v22z"/><path d="M46 38h14M53 31v14"/>',
  kit_supervivencia: '<rect x="10" y="24" width="52" height="32" rx="4"/><path d="M27 24v-6h18v6M36 32v16M28 40h16"/>',
  pase_encierro: '<path d="M36 8a28 28 0 0 1 24 14M64 36a28 28 0 0 1-14 24M36 64a28 28 0 0 1-24-14M8 36a28 28 0 0 1 14-24"/><path d="M26 44l10-9 10 9M26 33l10-9 10 9"/>',
};
export function imagenDe(id) { return Cuenta.CATALOGO[id].cosmetico && !Cuenta.CATALOGO[id].sello ? `modelos/tienda/${id}.webp` : ''; }
function vista(id) {
  const p = Cuenta.CATALOGO[id];
  if (p.sello) return `<canvas class="tnd-vista" width="480" height="270" data-sello="${esc(p.sello)}" aria-hidden="true"></canvas>`;
  if (imagenDe(id)) return `<img class="tnd-vista" src="${imagenDe(id)}" width="480" height="270" alt="" loading="lazy">`;
  return ICONOS[id] ? `<svg class="tnd-ico" viewBox="0 0 72 72" aria-hidden="true">${ICONOS[id]}</svg>` : '';
}
function pintarSellos() {
  const l = cuerpo && cuerpo.querySelectorAll ? cuerpo.querySelectorAll('canvas[data-sello]') : [];
  if (!l.length) return;
  import('./modos/sello.js').then((m) => { for (const cv of l) { const c = cv.getContext && cv.getContext('2d'); if (c) { c.clearRect(0, 0, 480, 270); m.dibujar(c, 480, 270, 1.55, { id: cv.dataset.sello, nombre: Cuenta.getPlayer().nombre || t('nombre.defecto'), mio: false }); } } }).catch(() => {});
}

function finoPuntero() { try { return !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches); } catch (e) { return false; } }
function enfocar(sel) {
  if (!capa || !finoPuntero()) return;
  const b = capa.querySelector(sel);
  if (b && typeof b.focus === 'function') b.focus({ preventScroll: true });
}

function textoEstado() {
  if (Cuenta.isPremium()) {
    const p = Cuenta.getPase();
    const ms = p && p.expira != null ? (typeof p.expira === 'number' ? p.expira : Date.parse(p.expira)) : NaN;
    if (Number.isFinite(ms)) return t('tienda.paseActivo', { fecha: new Date(ms).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) });
    return t(p && p.fuente === 'play' ? 'tienda.paseActivoPlay' : 'tienda.paseActivoSin');
  }
  if (Cuenta.sinCobro()) return t('tienda.sinCobro');
  return Prueba.textoRestante();
}

function textoActivos() {
  const out = [];
  for (const a of Cuenta.activos()) {
    if (a.ventaja === 'municionInfinita') { const r = Tienda.regresiva(a.restanteMs); out.push(t('tienda.municionActiva', r)); }
  }
  const c = Cuenta.consumibles();
  if (c.kit) out.push(t('tienda.kitCargas', { n: c.kit }));
  return out;
}

// ---------------------------------------------------------------- pintar la tienda
function botonCompra(id) {
  const p = Cuenta.CATALOGO[id];
  const pr = precioDe(id);
  const sumar = p.tipo === 'suscripcion' && !p.renovable && Cuenta.isPremium(); // prepago: comprar otra vez suma otro periodo
  if (p.tipo === 'suscripcion' && Cuenta.isPremium() && !(sumar && prov && prov.puedeComprar)) return `<button class="btn secundario" disabled>${esc(t('tienda.activo'))}</button>`;
  if (p.cosmetico) {
    const a = Cuenta.aspectos();
    if (a.comprados.includes(id)) {
      if (p.sello && Cuenta.selloComprado() === id) return `<button class="btn secundario" data-acc="quitar-sello">${esc(t('tienda.selloQuitar'))}</button>`;
      return !p.sello && a.puesto === id
        ? `<button class="btn secundario" disabled>${esc(t('tienda.aspectoPuesto'))}</button>`
        : `<button class="btn secundario" data-acc="poner" data-id="${id}">${esc(t('tienda.aspectoPoner'))}</button>`;
    }
  }
  if (!prov || prov.nombre === 'web') {
    // Sin ficha publicada (playStoreUrl vacío en marca.json) no hay a dónde llevar: "Muy pronto en Google Play".
    if (!CONFIG.playStoreUrl) return `<button class="btn secundario" disabled>${esc(t('inv.pronto'))}</button>`;
    return `<a class="btn secundario" href="${esc(CONFIG.playStoreUrl)}" target="_blank" rel="noopener">${esc(t('tienda.enAppBoton'))}</a>`;
  }
  if (prov.nombre === 'pronto') return `<button class="btn secundario" disabled>${esc(t('tienda.prontoBoton'))}</button>`;
  if (!prov.puedeComprar) return `<button class="btn secundario" disabled>${esc(t('tienda.prontoBoton'))}</button>`;
  const dis = ocupado || pr.fuente === null ? ' disabled' : '';
  const aria = esc(t('tienda.comprarAria', { producto: nombreProd(id), precio: pr.texto }));
  return `<button class="btn ${sumar ? 'secundario' : 'primario'}" data-acc="comprar" data-id="${id}" aria-label="${aria}"${dis}>${esc(t(sumar ? 'tienda.sumar' : 'tienda.comprar', { dur: durPase() }))}</button>`;
}

function htmlItem(id) {
  const pr = precioDe(id);
  const ref = pr.fuente === 'referencia' ? `<small class="tnd-ref">${esc(t('tienda.referenciaCorta'))}</small>` : '';
  const pg = pr.pruebaGratis ? `<small>${esc(t('tienda.pruebaPlay'))}</small>` : '';
  const ver = Cuenta.CATALOGO[id].sello ? `<button class="btn texto" data-acc="ver-sello" data-id="${id}">${esc(t('tienda.selloVer'))}</button>` : '';
  return `<li class="tnd-item${id === Cuenta.ID_PASE ? ' tnd-pase' : ''}${enfoque === id ? ' enfoque' : ''}" data-item="${id}">` + vista(id) +
    `<div class="tnd-fila"><b>${esc(nombreProd(id))}</b><span class="tnd-precio">${esc(pr.texto)}</span></div>${ref}` +
    `<p>${esc(textoDa(id))}</p><small>${esc(textoDura(id))}</small>${pg}${ver}${botonCompra(id)}</li>`;
}

function htmlAviso() {
  if (!prov) return '';
  const k = prov.nombre === 'simulado' ? 'tienda.demo' : prov.motivo === 'sin-conexion' ? 'tienda.sinConexion' : prov.nombre === 'pronto' ? 'tienda.pronto'
    : prov.nombre === 'web' ? 'tienda.enApp' : (!prov.puedeComprar ? 'tienda.sinServidor' : '');
  return k ? `<p class="tnd-aviso" role="note">${esc(t(k))}</p>` : '';
}

function htmlActivos() {
  return textoActivos().map((x) => `<li>${esc(x)}</li>`).join('');
}

function pintar() {
  if (!cuerpo) return;
  const gestionar = prov && prov.nombre === 'play' && Cuenta.isPremium()
    ? `<a class="btn texto" href="${esc(Tienda.enlaceSuscripciones())}" target="_blank" rel="noopener">${esc(t(Cuenta.CATALOGO[Cuenta.ID_PASE].renovable ? 'tienda.gestionar' : 'tienda.verEnPlay'))}</a>` : '';
  const restaurar = prov && (prov.nombre === 'play' || prov.nombre === 'simulado')
    ? `<button class="btn texto" data-acc="restaurar"${ocupado ? ' disabled' : ''}>${esc(t('tienda.restaurar'))}</button>` : '';
  cuerpo.innerHTML =
    `<div class="tnd-cab"><h2 id="tndTitulo">${esc(t('tienda.titulo'))}</h2>` +
    `<button class="tnd-x" data-acc="cerrar" aria-label="${esc(t('tienda.cerrarAria'))}">✕</button></div>` +
    // Pegado arriba: se ve al llegar desde un candado y al comprar algo de más abajo
    `<p class="tnd-msg" role="status" aria-live="polite">${esc(mensaje)}</p>` +
    htmlAviso() +
    `<p class="tnd-estado">${esc(textoEstado())}</p>` +
    ([...precios.values()].some((x) => x.fuente === 'referencia') ? `<p class="tnd-legal">${esc(t('tienda.referencia'))}</p>` : '') +
    `<ul class="tnd-activos" aria-live="off">${htmlActivos()}</ul>` +
    secciones() +
    `<p class="tnd-legal">${esc(t('tienda.ventajasNota'))}</p>` +
    `<p class="tnd-legal">${esc(t('tienda.legal', { pase: textoCobroPase() }))}</p>` +
    htmlDevolver() +
    `<div class="tnd-acciones">${restaurar}${gestionar}</div>` +
    `<button class="btn secundario grande" data-acc="cerrar">${esc(t('tienda.cerrar'))}</button>` +
    (dialogo ? htmlDialogo() : '');
  pintarSellos();
}

// El Pase arriba; después lo que se ve en Guerra y lo que ayuda en Zombis, cada cosa en su grupo.
function secciones() {
  const l = Cuenta.ORDEN_TIENDA, es = (id) => { const p = Cuenta.CATALOGO[id]; return p.tipo === 'suscripcion' ? 'pase' : p.cosmetico ? 'guerra' : 'zombis'; };
  const grupo = (g) => l.filter((id) => es(id) === g).map(htmlItem).join('');
  const parte = (g) => { const x = (g === 'guerra' && ganable.html ? ganable.html() : '') + grupo(g); return x ? `<h3 class="tnd-sec" id="tnd-${g}">${esc(t('tienda.para.' + g))}</h3><p class="tnd-secx">${esc(t('tienda.para.' + g + '.x'))}</p><ul class="tnd-lista">${x}</ul>` : ''; };
  return `<ul class="tnd-lista tnd-uno">${grupo('pase')}</ul>` + parte('guerra') + parte('zombis');
}

// Cómo pedir una devolución. Los plazos y los pasos son los de la ayuda de Google Play (docs/monetizacion.md trae los
// enlaces y lo que falta por revisar con un abogado). Si Google los cambia, se cambian allá y en www/i18n.
function htmlDevolver() {
  return `<details class="tnd-dev"><summary>${esc(t('devol.titulo'))}</summary><ul>` + ['antes', 'despues', 'ajeno', 'efecto', 'ley'].map((k) => `<li>${esc(t('devol.' + k))}</li>`).join('') + '</ul></details>';
}

function htmlDialogo() {
  return `<div class="tnd-dlg" role="alertdialog" aria-modal="true" aria-labelledby="tndDlgT"><div class="tarjeta">` +
    `<h2 id="tndDlgT">${esc(t('tienda.confirmar.titulo'))}</h2>` +
    `<p>${esc(t('tienda.confirmar.texto', { producto: dialogo.producto, precio: dialogo.precio }))}</p>` +
    `<button class="btn primario grande" data-acc="dlg-si">${esc(t('tienda.confirmar.si'))}</button>` +
    `<button class="btn texto" data-acc="dlg-no">${esc(t('tienda.confirmar.no'))}</button></div></div>`;
}

// Solo refresca la cuenta regresiva (no repinta botones: no roba el foco).
let segundosJugados = 0;
function tic() {
  if (G.estado === 'juego' && ++segundosJugados >= 60) { segundosJugados = 0; Prueba.marcarHora(); }
  if (abierta && capa) {
    const ul = capa.querySelector('.tnd-activos');
    if (ul) ul.innerHTML = htmlActivos();
  }
  pintarLinea();
  revisarFin();
}

// ---------------------------------------------------------------- confirmación de la demo
function confirmarDemo(producto) {
  return new Promise((resolver) => {
    dialogo = { producto: nombreProd(producto.id), precio: precioDe(producto.id).texto, resolver };
    pintar();
    enfocar('[data-acc="dlg-si"]');
  });
}
function cerrarDialogo(si) {
  if (!dialogo) return;
  const r = dialogo.resolver;
  dialogo = null;
  pintar();
  r(!!si);
}

// ---------------------------------------------------------------- acciones
async function comprar(id) {
  if (ocupado) return;
  ocupado = true; mensaje = ''; pintar();
  const r = await Cuenta.purchase(id);
  ocupado = false;
  if (r.ok) {
    mensaje = t('tienda.gracias', { producto: nombreProd(id) });
    aplicarEnPartida(Cuenta.CATALOGO[id].ventaja || null);
  } else if (r.reason === 'cancelado') mensaje = t('tienda.cancelado');
  else if (r.reason === 'no-completada') mensaje = t('tienda.noCompletada');
  else if (r.reason === 'por-comprobar') mensaje = t('tienda.porComprobar');
  else if (r.reason === 'sin-conexion') mensaje = t('tienda.sinConexion');
  else if (r.reason === 'pronto') mensaje = t('tienda.pronto');
  else if (r.reason === 'en-app') mensaje = t('tienda.enApp');
  else if (r.reason === 'sin-servidor') mensaje = t('tienda.sinServidor');
  else if (r.reason === 'pendiente') mensaje = t('tienda.pendiente');
  else mensaje = t('tienda.error');
  pintar();
}

async function restaurar() {
  if (ocupado) return;
  ocupado = true; mensaje = ''; pintar();
  const r = await Cuenta.restore();
  ocupado = false;
  mensaje = !r.ok ? t(r.reason === 'sin-conexion' ? 'tienda.sinConexion' : 'tienda.error')
    : r.pendientes ? t('tienda.pendiente') : r.n ? t('tienda.restaurados', { n: r.n }) : t('tienda.nadaRestaurar');
  pintar();
}

function alClic(e) {
  const b = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-acc]') : null;
  if (!b || !b.dataset) return;
  const acc = b.dataset.acc, id = b.dataset.id;
  if (acc === 'cerrar') cerrar();
  else if (acc === 'comprar' && Cuenta.CATALOGO[id]) comprar(id);
  else if (acc === 'poner' && Cuenta.CATALOGO[id]) { if (Cuenta.CATALOGO[id].sello) Cuenta.ponerSello(id); else Cuenta.ponerAspecto(id); pintar(); }
  else if (acc === 'quitar-sello') { Cuenta.ponerSello(null); pintar(); }
  else if (acc === 'ver-sello' && Cuenta.CATALOGO[id]) import('./modos/sello.js').then((m) => m.mostrar({ id: Cuenta.CATALOGO[id].sello, nombre: Cuenta.getPlayer().nombre || t('nombre.defecto') })).catch(() => {});
  else if (acc === 'restaurar') restaurar();
  else if (acc === 'dlg-si') cerrarDialogo(true);
  else if (acc === 'dlg-no') cerrarDialogo(false);
  else if (acc === 'fin-pase') { cerrarFin(); abrir({ enfoque: Cuenta.ID_PASE }); }
  else if (acc === 'fin-gratis') cerrarFin();
}

function alTecla(e) {
  if (!e || e.key !== 'Escape') return;
  if (dialogo) cerrarDialogo(false);
  else if (finCapa && !finCapa.hidden) cerrarFin();
  else if (abierta) cerrar();
}

// ---------------------------------------------------------------- abrir / cerrar
/** Abre la tienda. opts.enfoque: id del producto a resaltar (p. ej. Cuenta.ID_PASE). */
export function abrir(opts = {}) {
  if (!capa) return;
  enfoque = opts.enfoque || null;
  mensaje = opts.mensaje || '';
  if (G.estado === 'juego' && !G.coop) pausadaPorTienda = pausar(); // en cooperativo el juego sigue
  abierta = true;
  capa.hidden = false;
  pintar();
  const a = opts.seccion ? $('tnd-' + opts.seccion) : enfoque && enfoque !== Cuenta.ID_PASE && cuerpo.querySelector ? cuerpo.querySelector(`[data-item="${enfoque}"]`) : null;
  if (a && a.scrollIntoView) a.scrollIntoView({ block: 'start' }); else cuerpo.scrollTop = 0;
  enfocar('.tnd-x');
  if (prov && prov.motivo === 'sin-conexion') conectar(); else recargarPrecios();
}

export function cerrar() {
  if (!capa) return;
  if (dialogo) cerrarDialogo(false);
  abierta = false;
  capa.hidden = true;
  if (pausadaPorTienda && G.estado === 'pausa') seguir();
  pausadaPorTienda = false;
  if (avisarCierre) avisarCierre();
}
let avisarCierre = null;
/** fn(): al cerrar la tienda (la sala vuelve a pintar tu estilo). */
export function alCerrar(fn) { avisarCierre = fn; }

// ---------------------------------------------------------------- Guerra: tu estilo en la sala y la tarjeta del final
/** Lo que llevas puesto, para la sala de Guerra: { texto, abrir }. */
export function estilo() {
  if (!capa) return null;
  const a = Cuenta.aspectos(), s = Cuenta.selloComprado(), p = Cuenta.selloPuesto(), mes = Cuenta.esSelloMes(p) ? +p.slice(3, 5) : 0;
  return { texto: `${a.puesto ? nombreProd(a.puesto) : t('fg.sinAspecto')} · ${s ? nombreProd(s) : mes ? t('sello.mes.nombre', { mes: nombreMes(mes) }) : t('fg.selloCerco')}`, abrir: () => abrir({ seccion: 'guerra' }) };
}
const CLAVE_OFERTA = 'sv.oferta.v1';
function leerOferta() { try { return Object.assign({ p: 0, n: 0, no: 0 }, JSON.parse(localStorage.getItem(CLAVE_OFERTA) || '{}')); } catch (e) { return { p: 0, n: 0, no: 0 }; } }
function guardarOferta(o) { try { localStorage.setItem(CLAVE_OFERTA, JSON.stringify(o)); } catch (e) { /* nada */ } }
/**
 * Al terminar una partida de Guerra: una sola cosa para mostrar debajo de «Revancha», o null. Reglas: nunca en la primera,
 * como mucho en una de cada dos partidas (una de cada seis si ya dijo «ahora no» tres veces seguidas), solo si se puede
 * comprar de verdad, con su precio, y nada de lo que ya tiene. Sin plazos ni descuentos inventados.
 */
export function ofertaGuerra(st) {
  if (!capa || !prov || !prov.puedeComprar || !['ultimo', 'limite', 'tiempo'].includes(st.razon)) return null;
  const o = leerOferta(); o.p++; guardarOferta(o);
  if (o.p < 2 || o.p % (o.no >= 3 ? 6 : 2)) return null;
  const mios = Cuenta.aspectos().comprados, se = Cuenta.ORDEN_TIENDA.filter((id) => Cuenta.CATALOGO[id].cosmetico && !mios.includes(id));
  const sellos = se.filter((id) => Cuenta.CATALOGO[id].sello), pieles = se.filter((id) => !Cuenta.CATALOGO[id].sello);
  const suyo = st.sello && !st.sello.mio ? sellos.find((id) => Cuenta.CATALOGO[id].sello === st.sello.id) : null; // me acaban de firmar con este
  const v3 = Math.floor(o.n / 3), turno = [sellos[v3 % (sellos.length || 1)], pieles[(v3 + 2) % (pieles.length || 1)], // el oro primero
    Cuenta.isPremium() || Cuenta.sinCobro() ? null : Cuenta.ID_PASE].filter(Boolean);
  const id = suyo || turno[o.n % (turno.length || 1)], pr = id && precioDe(id);
  if (!id || !pr || pr.fuente === null) return null;
  o.n++; guardarOferta(o);
  const p = Cuenta.CATALOGO[id], yo = Cuenta.getPlayer().nombre || t('nombre.defecto');
  return {
    id, precio: pr.texto, sello: p.sello || (id === Cuenta.ID_PASE ? 'cerco' : ''), imagen: imagenDe(id), nombre: suyo ? st.sello.nombre : yo,
    titulo: suyo ? t('fg.oferta.suyo', { jugador: st.sello.nombre, producto: nombreProd(id) }) : t(id === Cuenta.ID_PASE ? 'fg.oferta.pase' : p.sello ? 'fg.oferta.sello' : 'fg.oferta.aspecto', { producto: nombreProd(id) }),
  };
}
export function verOferta(f) { const o = leerOferta(); o.no = 0; guardarOferta(o); abrir({ enfoque: f.id }); }
export function cerrarOferta() { const o = leerOferta(); o.no++; guardarOferta(o); }

export function estaAbierta() { return abierta; }
export function repintar() { if (abierta) pintar(); }
function nombreMes(m) { return new Date(Date.UTC(2026, m - 1, 15)).toLocaleDateString(locale(), { month: 'long', timeZone: 'UTC' }); }

async function recargarPrecios() {
  if (!prov) return;
  try { precios = await Tienda.cargarPrecios(prov, { locale: locale() }); } catch (e) { /* se queda en "—" */ }
  if (abierta) pintar();
}

// ---------------------------------------------------------------- fin de la prueba
function pintarFin() {
  if (!finCapa) return;
  finCapa.innerHTML = `<div class="tarjeta" role="dialog" aria-modal="true" aria-labelledby="tndFinT">` +
    `<h2 id="tndFinT">${esc(t('prueba.fin.titulo'))}</h2>` +
    `<p>${esc(t('prueba.fin.texto', { d: Prueba.DIAS }))}</p>` +
    `<p><b>${esc(t('prueba.fin.gratis'))}</b></p>` +
    `<ul>${Cuenta.REGLAS.guerraGratisHasta >= 2 ? `<li>${esc(t('prueba.fin.g0'))}</li>` : ''}<li>${esc(t('prueba.fin.g1'))}</li><li>${esc(t('prueba.fin.g2'))}</li><li>${esc(t('prueba.fin.g3'))}</li></ul>` +
    `<p>${esc(t('prueba.fin.pase', { precio: precioDe(Cuenta.ID_PASE).texto, cobro: textoCobroPase(), dur: durPase() }))}</p>` +
    `<button class="btn primario grande" data-acc="fin-pase">${esc(t('prueba.fin.verPase'))}</button>` +
    `<button class="btn secundario" data-acc="fin-gratis">${esc(t('prueba.fin.seguirGratis'))}</button></div>`;
}
function mostrarFin() {
  if (!finCapa) return;
  Prueba.marcarFinAvisado();
  finCapa.hidden = false;
  pintarFin();
  if (finoPuntero()) { const b = finCapa.querySelector('[data-acc="fin-gratis"]'); if (b && b.focus) b.focus({ preventScroll: true }); }
}
function cerrarFin() { if (finCapa) finCapa.hidden = true; }

// Solo en el título (nunca en medio de una partida) y una sola vez.
function revisarFin() {
  if (G.estado !== 'titulo' || abierta) return;
  const tit = $('pTitulo');
  if (!tit || tit.hidden) return;
  if (Prueba.debeAvisarFin() && !Cuenta.isPremium() && !Cuenta.sinCobro()) { mostrarFin(); repintarCandado(); }
  vigilarEscenario(true);
}

// ---------------------------------------------------------------- línea de prueba en el título
function pintarLinea() {
  if (!linea) return;
  linea.hidden = Cuenta.isPremium() || Cuenta.sinCobro(); // sin cobro no hay prueba que contar
  texto(linea, () => Prueba.textoRestante());
}

// ---------------------------------------------------------------- partida: prueba y ventajas
/**
 * Ventajas pagadas en la partida actual (solo cuentan en Zombis).
 * solo: null al empezar la partida (munición y una carga del kit); o la ventaja recién comprada.
 * Lo que se aplica dura toda la partida, aunque el paquete venza a la mitad.
 */
export function aplicarEnPartida(solo = null) {
  if (G.estado !== 'juego' && G.estado !== 'pausa') return;
  const cat = Tienda.categoriaModo(G);
  let algo = false;
  if ((!solo || solo === 'municionInfinita') && Cuenta.tieneVentaja('municionInfinita', cat)) {
    // Ni se acaba ni se recarga: con solo reserva infinita, quien juega gratis con la pistola (que ya la
    // tiene) pagaría por nada.
    G.municionLibre = true; G.recargaT = -1; algo = true;
    for (const w of G.inv) { w.reserva = Infinity; w.cargador = w.def.cargador; }
  }
  if ((!solo || solo === 'kit') && Cuenta.gastarConsumible('kit', cat)) {
    const c = Object.values(Cuenta.CATALOGO).find((p) => p.ventaja === 'kit').contenido;
    Cb.C.vendas += c.vendas | 0; Cb.C.botiquines += c.botiquines | 0; Gr.inv.granadas += c.granadas | 0; Cb.sumarVidas(c.vidas | 0);
    H.hudAviso(t('tienda.kitUsado', { n: Cuenta.consumibles().kit || 0 }), 3200);
    algo = true;
  }
  if (algo) actualizarHud();
}

let abiertoEnPartida = false; // si la prueba vence en medio de una partida, esa partida sigue con todo
function alEmpezar() {
  abiertoEnPartida = Cuenta.todoDesbloqueado();
  Prueba.marcarHora();
  // Los modos ponen G.modo justo después de nuevaPartida(): se espera a que terminen.
  const ir = () => {
    const cat = Tienda.categoriaModo(G);
    if (cat !== 'poligono' && !Cuenta.isPremium() && !Cuenta.sinCobro()) { // sin cobro no se cuenta la prueba
      const antes = Prueba.estado();
      const st = Prueba.alEmpezarPartida();
      if (antes === 'no-iniciada' && st === 'activa') H.avisoGlobal(t('prueba.empezo', { d: Prueba.DIAS }), 5200);
      else if (st === 'activa') H.avisoGlobal(Prueba.textoRestante(), 3200);
    }
    aplicarEnPartida(null);
  };
  if (typeof queueMicrotask === 'function') queueMicrotask(ir); else Promise.resolve().then(ir);
}

// ---------------------------------------------------------------- bloqueos
function filtroArmas(def) {
  if (abiertoEnPartida && (G.estado === 'juego' || G.estado === 'pausa')) return null;
  return Cuenta.bloqueoArma(def, Tienda.categoriaModo(G), undefined, !!coop.s && !coop.host);
}

// Candado del selector de modos (modos-ui.js): tras la prueba y sin Pase, las salas de Guerra de 3 a 8 piden el Pase
// (las de Zombis son gratis: cobro-config, crearSalaGratis); el duelo de Guerra es gratis siempre (cobro-config: guerraGratisHasta). Unirse a la sala de un amigo por enlace no pasa por aquí: siempre es gratis.
function candadoModo(def, con) {
  if (!def) return null;
  if (con === 'amigos' && !Cuenta.salaPermitida()) return { texto: t('tienda.modoCandado'), alTocar: () => salaBloqueada() };
  if (def.gratisSiempre || Cuenta.modoPermitido(def.id)) return null;
  return { texto: t('tienda.modoCandado'), alTocar: () => abrir({ enfoque: Cuenta.ID_PASE, mensaje: t('tienda.modoConPase') }) };
}
/** true si crear una sala necesita el Pase (y abre la tienda en él). La llama screens.js antes de crearla. */
export function salaBloqueada(modo, jugadores = 2) {
  if (jugadores <= maximoSala(modo)) return false;
  abrir({ enfoque: Cuenta.ID_PASE, mensaje: t(jugadores > 2 ? 'tienda.salaGrande' : 'tienda.salaConPase') });
  return true;
}
/** De cuántos jugadores puede crear la sala (8 = todas; sin tienda en pantalla no se bloquea nada). */
export function maximoSala(modo) { return capa ? Cuenta.maximoSala(modo === 'guerra' ? 'guerra' : 'zombis') : 8; }
function repintarCandado() { if (typeof ModosUI.ponerCandado === 'function') ModosUI.ponerCandado(candadoModo); }

function abrirPorArma(def) {
  abrir({ enfoque: Cuenta.ID_PASE, mensaje: t('tienda.armaConPase', { arma: def ? def.nombre : '' }) });
}

// Escenario: si el elegido (no el que pone el anfitrión de una sala) necesita el Pase, se vuelve
// a uno gratis y se ofrece el Pase. silencioso: al arrancar o al volver al título.
function vigilarEscenario(silencioso) {
  const id = Esc.idActual();
  // Sin elección guardada (por defecto apagón/niebla, gratis) o el que puso el anfitrión: nada.
  if (!Esc.ambiente.escenario || id !== Esc.ambiente.escenario) return;
  if (Cuenta.escenarioPermitido(id)) return;
  const libre = Cuenta.REGLAS.escenariosGratis.includes(Esc.porDefecto()) ? Esc.porDefecto() : Cuenta.REGLAS.escenariosGratis[0];
  Esc.elegir(libre);
  if (!silencioso) abrir({ enfoque: Cuenta.ID_PASE, mensaje: t('tienda.escenarioConPase') });
}

// ---------------------------------------------------------------- inicio
function crearCapas() {
  capa = document.createElement('section');
  capa.id = 'pTienda';
  capa.className = 'tnd-capa';
  capa.hidden = true;
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.setAttribute('aria-labelledby', 'tndTitulo');
  cuerpo = document.createElement('div');
  cuerpo.className = 'tarjeta';
  capa.appendChild(cuerpo);
  capa.addEventListener('click', alClic);
  document.body.appendChild(capa);

  finCapa = document.createElement('section');
  finCapa.id = 'pFinPrueba';
  finCapa.className = 'tnd-capa tnd-fin';
  finCapa.hidden = true;
  finCapa.addEventListener('click', alClic);
  document.body.appendChild(finCapa);
}

function crearEntradas() {
  // Título: botón Tienda + línea con el tiempo de prueba.
  const coop = $('btnCoop');
  if (coop && typeof coop.after === 'function') {
    const b = document.createElement('button');
    b.id = 'btnTienda'; b.className = 'btn secundario'; b.type = 'button';
    texto(b, 'tienda.abrir');
    b.addEventListener('click', () => abrir());
    linea = document.createElement('p');
    linea.id = 'tndPrueba'; linea.className = 'tnd-titulo-linea';
    linea.setAttribute('role', 'status');
    coop.after(b);
    b.after(linea);
  }
  // Pausa: botón Tienda debajo de "Seguir jugando".
  const seguirB = $('btnSeguir');
  if (seguirB && typeof seguirB.after === 'function') {
    const b = document.createElement('button');
    b.id = 'btnTiendaPausa'; b.className = 'btn secundario'; b.type = 'button';
    texto(b, 'tienda.abrir');
    b.addEventListener('click', () => abrir());
    seguirB.after(b);
  }
}

/** Llamar una vez, después de que screens.js arme G.ui. */
export async function iniciar() {
  if (capa) return;
  estilos();
  crearCapas();
  crearEntradas();
  ponerFiltroAcceso(filtroArmas);
  if (G.ui) {
    const appOrig = G.ui.app;
    G.ui.app = (def, disp) => { if (disp === 'pase') abrirPorArma(def); else if (appOrig) appOrig(def); };
    G.ui.alEmpezar = alEmpezar;
  }
  repintarCandado();
  Esc.alCambiar(() => vigilarEscenario(false));
  onLang(() => { if (abierta) pintar(); if (finCapa && !finCapa.hidden) pintarFin(); pintarLinea(); });
  Cuenta.onEntitlementChange(() => { if (abierta) pintar(); pintarLinea(); repintarCandado(); });
  Prueba.alCambiar(() => { pintarLinea(); if (abierta) pintar(); repintarCandado(); });
  document.addEventListener('keydown', alTecla);
  pintarLinea();
  reloj = setInterval(tic, 1000);
  if (reloj && typeof reloj.unref === 'function') reloj.unref(); // Node (pruebas): no retiene el proceso

  await Prueba.sincronizar();
  await conectar();
  pintarLinea();
  revisarFin();
  // Al volver a la app se pregunta de nuevo: un pago en proceso pudo aprobarse mientras tanto.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !ocupado) sincronizar(); });
}

async function conectar() {
  prov = await Tienda.detectarProveedor({ confirmar: confirmarDemo });
  Cuenta.usarProveedorPagos(prov);
  if (abierta) pintar();
  recargarPrecios();
  await sincronizar();
}

// Entrega pagos aprobados después, repite confirmaciones que fallaron y quita lo reembolsado. En silencio.
let ultimaSync = 0;
async function sincronizar() {
  if (!prov || prov.nombre !== 'play' || Date.now() - ultimaSync < 30000) return;
  ultimaSync = Date.now();
  const r = await Cuenta.restore();
  if (r.ok && r.nuevos && abierta && !mensaje) { mensaje = t('tienda.restaurados', { n: r.nuevos }); pintar(); }
}

/** Solo para pruebas. */
export function _estado() { return { prov: prov && prov.nombre, abierta, precios, dialogo: !!dialogo, mensaje }; }
export function _capas() { return { capa, cuerpo, finCapa, linea }; }
export { confirmarDemo as _confirmarDemo, cerrarDialogo as _cerrarDialogo, comprar as _comprar };
