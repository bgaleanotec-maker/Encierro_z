// Panel de fin de partida: premio por invitar, reto del día, tabla con amigos, compartir resultado
// y el llamado "Invita a alguien" por encima de "Otra vez". También el aviso del reto en el título.
import { CONFIG } from '../config.js';
import { G } from '../game.js';
import { camara } from '../camera.js';
import * as Co from '../coop.js';
import * as Esc from '../escenarios.js';
import { avisoGlobal } from '../hud.js';
import { settings } from '../settings.js';
import { t, texto, onLang } from '../i18n.js';
import { escHtml as esc } from './almacen.js';
import * as Reto from './reto-diario.js';
import * as Amigos from './amigos.js';
import * as Comp from './compartir.js';
import * as Met from './metricas.js';
import * as Inv from './invitaciones.js';
import * as Pen from '../modos/penitencias.js';

const $ = (id) => document.getElementById(id);
export function textoCumplidos(n) { return n === 1 ? t('crec.reto.cumplidos1') : t('crec.reto.cumplidos', { n }); }
/** Lo que agrega la carrera cuando termina de bajar: { fin(): html, titulo(): { html, aria }, alTocar(), idioma() }. */
export const extra = { fin: null, titulo: null, alTocar: null, idioma: null };
let panel = null, ultimo = null;

function asegurarPanel() {
  if (panel) return panel;
  const otra = $('btnOtraVez');
  if (!otra) return null;
  panel = document.createElement('div');
  panel.id = 'crecFin';
  panel.className = 'crec-fin';
  if (otra.before) otra.before(panel);
  else if (otra.parentNode && otra.parentNode.insertBefore) otra.parentNode.insertBefore(panel, otra);
  // Invitar va primero y en verde (WhatsApp); "Otra vez" queda como segunda opción.
  const inv = $('btnInvitarFin');
  if (inv && otra.before) otra.before(inv);
  panel.addEventListener('click', alClic);
  panel.addEventListener('change', alCambio);
  return panel;
}

/** Pone los botones del fin según si hay sala (volver a la sala manda) o no (invitar manda). */
function botones(enSala, guerra) {
  const inv = $('btnInvitarFin'), otra = $('btnOtraVez');
  if (!inv || !otra) return;
  if (otra.before && otra.after) { if (enSala && guerra) otra.after(inv); else otra.before(inv); } // el aviso «Beto quiere revancha» queda pegado al botón
  if (enSala && guerra) { // la revancha es lo que más se quiere después de una Guerra: va primero
    otra.className = 'btn primario grande';
    inv.className = 'btn secundario';
  } else if (enSala) {
    inv.className = 'btn primario grande';
    otra.className = 'btn secundario';
  } else {
    inv.className = 'btn whatsapp grande';
    otra.className = 'btn secundario grande';
    texto(inv, Inv.premioConectado() ? 'crec.fin.invitar' : 'fin.invitar');
  }
}

/**
 * r: { st, reto: {reto, estado, recienCumplido}, premio: {dias, nombres}, amigos (estado|null), enSala, modoTexto, escTexto }
 */
export function pintarFin(r) {
  ultimo = r;
  const p = asegurarPanel();
  botones(r.enSala, !!(r.st && r.st.versus));
  if (!p) return;
  let h = extra.fin ? extra.fin() : '';
  if (r.premio && r.premio.dias > 0) {
    const amigos = r.premio.nombres.join(', ');
    const linea = Inv.premioConectado()
      ? t(r.premio.dias === 1 ? 'crec.premio.ganado' : 'crec.premio.ganadoVarios', { dias: r.premio.dias, amigos })
      : t('crec.premio.insignia', { amigos, nivel: t('crec.insignia.' + Math.max(1, Inv.nivelInsignia(Inv.cargar().total))) });
    h += `<p class="crec-premio" role="status">${esc(linea)}</p>`;
  }
  const pr = Reto.progresoHoy(r.reto.estado);
  const pct = Math.round((pr.valor / pr.reto.n) * 100);
  // Después de una Guerra no se muestra un reto de Zombis que no se movió: la pantalla de fin se lee de un vistazo.
  if (!extra.fin || r.reto.recienCumplido || !(r.st.versus)) h += `<div class="crec-reto${pr.hecho ? ' hecho' : ''}"><small>${esc(t(pr.hecho ? 'crec.reto.cumplido' : 'crec.reto.titulo'))}</small>` +
    `<b>${esc(Reto.textoReto(pr.reto, t))}</b>` +
    `<div class="crec-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${pr.reto.n}" aria-valuenow="${pr.valor}"><i style="width:${pct}%"></i></div>` +
    `<div class="crec-linea"><span>${pr.valor} / ${pr.reto.n}</span><span>${esc(pr.total > 0 ? textoCumplidos(pr.total) : '')}</span></div></div>`;
  if (r.amigos) {
    const filas = Amigos.tabla(r.amigos, settings.nombre || t('crec.tu'), 5);
    if (filas.length) {
      h += `<p class="crec-titulo-sec">${esc(t('crec.amigos.titulo'))}</p><table class="crec-tabla"><thead><tr><th>${esc(t('crec.amigos.jugador'))}</th>` +
        `<th>${esc(t('crec.amigos.mejor'))}</th><th>${esc(t('crec.amigos.bajas'))}</th></tr></thead><tbody>`;
      for (const f of filas) h += `<tr class="${f.yo ? 'yo' : ''}"><td>${esc(f.yo ? t('crec.tu') : f.nombre)}</td><td>${f.mejor}</td><td>${f.bajas}</td></tr>`;
      h += '</tbody></table>';
    }
  }
  const conFoto = camara.activa;
  h += `<div class="crec-compartir"><button type="button" class="btn secundario" data-crec="compartir">${esc(t('crec.compartir.boton'))}</button>` +
    (conFoto ? `<label class="crec-foto"><input type="checkbox" data-crec="foto"><span>${esc(t('crec.compartir.foto'))}</span></label>` +
      `<p class="crec-aviso-foto" data-crec="avisoFoto" hidden>${esc(t('crec.compartir.fotoAviso'))}</p>` : '') + '</div>';
  p.innerHTML = h;
}

function alCambio(e) {
  const x = e && e.target;
  if (!x || !x.dataset || x.dataset.crec !== 'foto') return;
  const aviso = panel.querySelector('[data-crec="avisoFoto"]');
  if (aviso) aviso.hidden = !x.checked;
}

function alClic(e) {
  const b = e && e.target && e.target.closest ? e.target.closest('[data-crec="compartir"]') : null;
  if (!b || !ultimo) return;
  const caja = panel.querySelector('[data-crec="foto"]');
  compartirResultado(!!(caja && caja.checked));
}

/** Datos de la tarjeta a partir del último fin. */
export function datosTarjeta(r) {
  const st = r.st || {};
  const versus = !!st.versus;
  const mio = versus && st.tabla ? (st.tabla.find((x) => x.id === st.yo) || {}) : {};
  const bajas = versus ? (mio.frags | 0) : (st.bajas | 0);
  const puntos = st.coop ? (st.equipo | 0) : (st.puntos | 0);
  const pr = Reto.progresoHoy(r.reto.estado);
  return {
    paga: Pen.linea(st.pen, Pen.pierde(st)),
    versus, puntos, bajas, modo: r.modoTexto, esc: r.escTexto,
    enlace: Comp.enlaceJuego(),
    titulo: CONFIG.nombre,
    valor: versus ? bajas : puntos,
    etiqueta: t(versus ? 'crec.compartir.bajas' : (st.coop ? 'crec.compartir.equipo' : 'crec.compartir.puntos')),
    oleada: versus ? '' : t('crec.compartir.oleada', { n: st.oleada | 0 }),
    reto: pr.total > 0 ? textoCumplidos(pr.total) : '',
    pie: String(CONFIG.webUrl || '').replace(/^https?:\/\//, '').replace(/\/+$/, ''),
  };
}

async function compartirResultado(conFoto) {
  const d = datosTarjeta(ultimo);
  let canvas = null;
  try {
    canvas = document.createElement('canvas');
    canvas.width = Comp.ANCHO; canvas.height = Comp.ALTO;
    const g = canvas.getContext && canvas.getContext('2d');
    if (g) {
      let foto = null;
      if (conFoto && camara.activa) foto = fotoJugada();
      Comp.dibujarTarjeta(g, Object.assign({}, d, { foto }));
    } else canvas = null;
  } catch (e) { canvas = null; }
  const como = await Comp.compartir(canvas, Comp.textoCompartir(d, t), CONFIG.nombre);
  if (como !== 'cancelado') Met.sumar('compartidos');
}

/** Cámara + lo dibujado del juego encima, en un canvas aparte (solo cuando el jugador lo pide). */
function fotoJugada() {
  const v = $('cam'), vista = $('view');
  try {
    const w = (v && v.videoWidth) || 0, h = (v && v.videoHeight) || 0;
    if (!w || !h) return null;
    const c = document.createElement('canvas');
    c.width = Math.min(960, w); c.height = Math.round(c.width * h / w);
    const g = c.getContext('2d');
    g.drawImage(v, 0, 0, c.width, c.height);
    if (vista && vista.width) {
      const k = Math.max(c.width / vista.width, c.height / vista.height);
      g.drawImage(vista, (c.width - vista.width * k) / 2, (c.height - vista.height * k) / 2, vista.width * k, vista.height * k);
    }
    return c;
  } catch (e) { return null; }
}

// ---------------------------------------------------------------- reto en el título
let chip = null;
export function pintarTitulo() {
  const tit = $('pTitulo');
  if (!tit || !tit.querySelector) return;
  if (!chip) {
    const ancla = document.getElementById('btnTienda') || tit.querySelector('.record'); // encima de Tienda
    if (!ancla || !ancla.before) return;
    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'crec-reto-chip';
    ancla.before(chip);
    chip.addEventListener('click', () => (extra.alTocar ? extra.alTocar() : elegirEscenarioReto()));
  }
  if (extra.titulo) { // con la carrera, el botón la abre; el reto de hoy está adentro
    const x = extra.titulo();
    chip.className = 'crec-reto-chip carr-chip';
    chip.innerHTML = x.html; chip.setAttribute('aria-label', x.aria);
    return;
  }
  const pr = Reto.progresoHoy(Reto.cargar());
  const linea = Reto.textoReto(pr.reto, t) + (pr.hecho ? ' ✓' : ` · ${pr.valor}/${pr.reto.n}`);
  chip.innerHTML = `<small>${esc(t('crec.reto.titulo'))}</small><span>${esc(linea)}</span>`;
  chip.setAttribute('aria-label', t('crec.reto.titulo') + ': ' + linea);
}

function elegirEscenarioReto() {
  const r = Reto.retoDelDia();
  if (r.esc && Esc.ESCENARIOS[r.esc]) {
    Esc.elegir(r.esc);
    avisoGlobal(t('crec.reto.escenarioListo', { esc: t('esc.' + r.esc) }), 2600);
  } else if (r.tipo === 'conAmigo') avisoGlobal(t('crec.reto.tocaCoop'), 2600);
  else avisoGlobal(t('crec.reto.tocaSolo'), 2600);
}

onLang(() => { if (extra.idioma) extra.idioma(); if (chip) pintarTitulo(); if (ultimo && panel) pintarFin(ultimo); });
export function _panel() { return panel; }
