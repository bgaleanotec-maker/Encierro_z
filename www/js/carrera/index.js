// Carrera en pantalla: insignia y misiones en el menú, resumen al final de cada partida, insignia de cada quien en la
// sala y aviso de descanso. Se descarga aparte, con el menú ya pintado (crecimiento/index.js), para no hacer más lenta
// la entrada. Las cuentas están en calculo.js.
// Todo se guarda solo en este celular (sv.carrera.v1 y sv.rango.v1). Por eso no hay tabla mundial ni premios que valgan plata: quien
// sepa cambiar lo guardado solo se cambia un dibujo.
import { leer, escribir, fechaLocal, escHtml as esc } from '../crecimiento/almacen.js';
import * as Reto from '../crecimiento/reto-diario.js';
import { settings } from '../settings.js';
import { t, getLang } from '../i18n.js';
import { esInvitadoWeb } from '../acceso.js';
import * as C from './calculo.js';
import * as D from './insignias.js';
import * as Avisos from './avisos.js';
import * as Rango from '../modos/rango.js';
export * as Ayuda from './ayuda-zombis.js';
import * as Cuenta from '../cuenta.js';
import { enlaceJuego, urlWhatsappTexto } from '../crecimiento/compartir.js';
import { abrirFuera } from '../puente.js';

const KEY = 'sv.carrera.v1', KEY_D = 'sv.carrera.descanso.v1';
const $ = (id) => document.getElementById(id);
const A_LA_VISTA = 3; // misiones sin plegar en «Tu carrera»
const MIN_VISTAS = 2; // misiones que se muestran al final de la partida

export function cargar() { return C.sanear(leer(KEY, null)); }
function guardar(e) { escribir(KEY, e); }
/** El invitado de la web ve las insignias de los demás, pero no lleva carrera: se le perdería al instalar la app. */
export const lleva = () => !esInvitadoWeb();

// ---------------------------------------------------------------- textos
const locale = () => (getLang() === 'es' ? 'es-CO' : 'en-US');
const enFecha = (iso, o) => new Date(iso + 'T12:00:00Z').toLocaleDateString(locale(), Object.assign({ timeZone: 'UTC' }, o));
const nombreMes = (mes) => enFecha(mes + '-01', { month: 'long' });
const dia = (iso) => enFecha(iso, { day: 'numeric', month: 'long' });
const num = (n) => n.toLocaleString(locale());
const nombreRango = Rango.nombreRango;
export function textoMision(m) {
  return t(m.n === 1 ? `carr.mision.${m.k}1` : 'carr.mision.' + m.k, { n: m.n, arma: m.arma ? t('arma.' + m.arma) : '', esc: m.esc ? t('esc.' + m.esc) : '' });
}
const barra = (v, n, clase = '') => `<div class="crec-barra ${clase}" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${v}"><i style="width:${Math.round(100 * v / n)}%"></i></div>`;
function avanceRango(r = Rango.mio()) {
  if (!r.a) return `<small>${esc(t('carr.alto'))}</small>`;
  return barra(r.x - r.de, r.a - r.de, 'carr-oro') + `<small>${esc(t('carr.faltan', { n: num(r.a - r.x), rango: nombreRango(r.n + 1) }))}</small>`;
}

// ---------------------------------------------------------------- insignia junto al nombre (sala y tabla del final)
/** r: lo que devuelve leerTarjeta. */
export function insigniaDe(r, px = 21) {
  if (!r) return '';
  const nombre = nombreRango(r.n);
  return `<span class="carr-junto" role="img" aria-label="${esc(nombre)}" title="${esc(nombre)}">${D.rango(r.n, px)}${r.metal ? D.medalla(r.mes, r.metal, px) : ''}</span>`;
}
export const leerTarjeta = C.leerTarjeta;
export function miTarjeta() { return lleva() ? C.tarjeta(cargar(), Rango.mio().n) : null; }

// ---------------------------------------------------------------- sello del mes: la medalla firma tus victorias de Guerra
const idSello = (mes, metal) => `mes${mes.slice(5, 7)}.${metal}`;
/** La medalla que daría el sello: la que luces o la más nueva. '' si no hay ninguna. */
function mesDelSello(e) { return e.luce || Object.keys(e.medallas).sort().pop() || ''; }
function verSello(id) { import('../modos/sello.js').then((m) => m.mostrar({ id, nombre: settings.nombre || t('nombre.defecto') })).catch(() => {}); }
/** Al ganar una medalla su sello se pone solo, si no lleva uno comprado y no se lo había quitado. */
function estrenarSello(r) {
  if (!r.medalla || Cuenta.selloComprado() || Cuenta.selloMes() === '') return false;
  return Cuenta.ponerSelloMes(idSello(r.estado.mes, r.medalla));
}
function botonSello(id) {
  const puesto = Cuenta.selloPuesto() === id;
  return `<button type="button" class="btn secundario" data-carr="${puesto ? 'sello-quitar' : 'sello-poner'}" data-sello="${id}">${esc(t(puesto ? 'tienda.selloQuitar' : 'tienda.aspectoPoner'))}</button>`;
}
const nombreSello = (mes) => t('sello.mes.nombre', { mes: nombreMes(mes) });
/** Tarjeta para la tienda: va con los sellos que se venden, pero no tiene precio. */
export function htmlTienda() {
  if (!lleva()) return '';
  const e = cargar(), mes = fechaLocal().slice(0, 7), metal = e.medallas[mes] | 0, id = idSello(mes, metal || 1), n = C.hechas(e, mes);
  return `<li class="tnd-item" data-item="selloMes"><canvas class="tnd-vista" width="480" height="270" data-sello="${id}" aria-hidden="true"></canvas>` +
    `<div class="tnd-fila"><b>${esc(nombreSello(mes))}</b><span class="tnd-precio">${esc(t('sello.mes.precio'))}</span></div><p>${esc(t('sello.mes.da'))}</p>` +
    `<small>${esc(metal ? t('sello.mes.dura') : t('sello.mes.faltan', { a: n, n: C.MEDALLAS[0] }))}</small><button type="button" class="btn texto" data-carr="sello-ver" data-sello="${id}">${esc(t('tienda.selloVer'))}</button>` +
    (metal ? botonSello(id) : `<button type="button" class="btn secundario" data-carr="misiones">${esc(t('sello.mes.misiones'))}</button>`) + '</li>';
}

// ---------------------------------------------------------------- fin de semana de Guerra
const diaLargo = (iso) => `${enFecha(iso, { weekday: 'long' })} ${+iso.slice(8)}`;
export function proximoFinde() { return C.findeProximo(fechaLocal()); }
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function fechasFinde(f) { return t('finde.fechas', { ini: diaLargo(f.ini), fin: diaLargo(f.fin), mes: nombreMes(f.fin.slice(0, 7)) }); }
/** Línea dentro de la tarjeta de Guerra del menú, solo la semana en que toca. */
export function lineaFinde() {
  const f = proximoFinde();
  if (!f.cerca || !lleva()) return '';
  return `<button type="button" class="ms-esc carr-finde" data-evento><span><b>${esc(t(f.activo ? 'finde.hoy' : 'finde.titulo'))}</b><small>${esc(t('finde.regla.' + f.regla) + ' · ' + (f.activo ? t('finde.hasta', { fin: diaLargo(f.fin) }) : fechasFinde(f)))}</small></span><em>${esc(t(f.activo ? 'finde.jugar' : 'carr.ver'))}</em></button>`;
}
function bloqueFinde(e, f) {
  const v = e.mes === f.ini.slice(0, 7) ? Math.min(C.MISION_FINDE.n, e.prog.f | 0) : 0;
  if (!f.cerca) return `<p class="carr-nota">${esc(t('finde.proximo', { fechas: fechasFinde(f), regla: t('finde.regla.' + f.regla).toLowerCase() }))}</p>`;
  return `<div class="carr-evento"><b>${esc(t('finde.titulo') + ': ' + t('finde.regla.' + f.regla).toLowerCase())}</b><p>${esc(t('finde.desc.' + f.regla))}</p><small>${esc(mayus(fechasFinde(f)))}</small>${filaMision(C.MISION_FINDE, v)}<div class="tnd-acciones">` +
    (f.activo ? `<button type="button" class="btn primario" data-carr="finde">${esc(t('finde.crear'))}</button>` : '') + `<button type="button" class="btn secundario" data-carr="invitar">${esc(t('finde.invitar'))}</button></div></div>`;
}

// ---------------------------------------------------------------- aviso de misiones nuevas (solo en la app; avisos.js)
const hora = (d) => d.toLocaleTimeString(locale(), { hour: 'numeric', hour12: true }).replace(/\u202f/g, ' ');
const listaAvisos = () => Avisos.fechas(fechaLocal());
const textosAviso = {
  aviso(d) {
    const fin = t('aviso.texto', { fin: dia(C.ultimoDia(d)) });
    return { title: t('aviso.titulo'), body: fin, largeBody: Avisos.misiones(d).map((m) => '• ' + textoMision(m)).join('\n') + '\n' + fin };
  },
  canal: () => ({ nombre: t('aviso.canal'), detalle: t('aviso.canalDetalle') }),
};
function bloqueAvisos() {
  if (!Avisos.estado.hay) return '';
  const on = Avisos.activos(), sig = listaAvisos()[0], h = hora(Avisos.momento(sig));
  return `<button type="button" class="carr-avisos" role="switch" aria-checked="${on}" data-carr="avisos"><span><b>${esc(t('aviso.interruptor'))}</b><small>${esc(on ? t('aviso.activo', { fecha: dia(sig), hora: h }) : t('aviso.apagado', { hora: h }))}</small></span><i aria-hidden="true"></i></button>` +
    (Avisos.estado.bloqueado && !on ? `<div class="carr-sello" role="status"><small>${esc(t('aviso.bloqueado'))}</small><div class="tnd-acciones"><button type="button" class="btn secundario" data-carr="avisos-ajustes">${esc(t('crec.perm.abrirAjustes'))}</button></div></div>` : '');
}
export function idioma() { if (abierta()) pintar(); Avisos.revisar(); }

// ---------------------------------------------------------------- menú
export function chip() {
  const e = cargar(), hoy = fechaLocal(), n = Rango.mio().n, l = C.abiertas(hoy);
  const listas = e.mes === hoy.slice(0, 7) ? l.filter((m) => (e.prog[m.id] | 0) >= m.n).length : 0;
  const linea = t('carr.chip', { a: listas, n: l.length });
  return { html: `${D.rango(n, 34)}<span><b>${esc(nombreRango(n))}</b><small>${esc(linea)}</small></span><em>${esc(t('carr.ver'))}</em>`, aria: `${t('carr.titulo')}: ${nombreRango(n)}. ${linea}` };
}

// ---------------------------------------------------------------- fin de partida
const reposo = { jugado: 0, fin: 0, avisado: 0 };
let ultimo = null; // lo que se contó de la última partida, para repintar al cambiar de idioma

/** d: ver aporte() en calculo.js. Guarda y devuelve lo que se va a contar. */
export function sumar(d, hoy = fechaLocal(), ahoraS = Date.now() / 1000) {
  if (d.reglas) d.finde = C.esDelFinde(hoy, d.reglas);
  const r = lleva() ? C.aplicar(cargar(), d, hoy) : null;
  if (r) { guardar(r.estado); r.firma = estrenarSello(r); r.rango = Rango.premiar(r.total); r.guerra = d.guerra | 0; }
  Object.assign(reposo, leer(KEY_D, null) || {});
  const cansado = C.descanso(reposo, ahoraS, d.duracion || 0);
  escribir(KEY_D, reposo);
  ultimo = { r, min: cansado ? Math.round(reposo.jugado / 60) : 0 };
  return ultimo;
}

/** Bloque para la pantalla de fin. */
export function htmlFin(x = ultimo) {
  if (!x) return '';
  let h = '';
  if (x.min) {
    h += `<div class="carr-descanso" role="status"><b>${esc(t('carr.descanso.titulo'))}</b><p>${esc(t(lleva() ? 'carr.descanso.texto' : 'carr.descanso.textoInv', { n: x.min }))}</p>` +
      (lleva() ? `<button type="button" class="btn secundario" data-carr="terminar">${esc(t('carr.descanso.boton'))}</button>` : '') + '</div>';
  }
  const r = x.r;
  if (!r || !(r.total || r.avances.length)) return h;
  const g = r.rango, subio = g.ahora.n > g.antes.n; // en Guerra el rango ya lo mostró guerra/resultado.js: aquí, lo que se suma aparte
  const corto = r.guerra > 0 && !subio;
  if (r.total) {
    h += `<div class="carr-fin${subio ? ' subio' : ''}">${corto ? '' : D.rango(g.ahora.n, 46)}<div><b>${esc(subio ? t('fg.sube', { rango: nombreRango(g.ahora.n) }) : r.guerra ? t('carr.extra') : nombreRango(g.ahora.n))}<i>${esc(t('carr.meritos', { n: num(r.total) }))}</i></b>${corto ? '' : avanceRango(g.ahora)}` +
      `<small class="carr-cuenta">${esc(r.renglones.map((l) => t('carr.por.' + l.k + (l.k === 'mision' && l.x > 1 ? 'es' : ''), { n: l.n, x: l.x || 0 })).join(' · '))}</small></div></div>`;
  }
  if (r.medalla) h += `<div class="carr-fin subio">${D.medalla(r.estado.mes, r.medalla, 46)}<div><b>${esc(t('carr.medallaGanada', { metal: t('carr.metal.' + r.medalla), mes: nombreMes(r.estado.mes) }))}</b><small>${esc(t(r.firma ? 'carr.medallaFirma' : 'carr.medallaSala'))}</small></div></div>`;
  for (const a of r.avances.slice(0, MIN_VISTAS)) h += filaMision(a.mision, a.valor);
  return h;
}
/** Frase corta para la pantalla del duelo que espera, que tiene su propio final. */
export function fraseFin(x = ultimo) {
  if (!x || !x.r || !x.r.total) return '';
  const r = x.r, lista = r.avances.find((a) => a.lista), n = r.rango.ahora.n;
  return t('carr.meritos', { n: num(r.total) }) + (n > r.rango.antes.n ? ' · ' + t('fg.sube', { rango: nombreRango(n) }) : lista ? ' · ' + t('carr.misionLista') : '');
}

function filaMision(m, v) {
  const ok = v >= m.n;
  return `<div class="carr-mision${ok ? ' ok' : ''}"><span>${esc(textoMision(m))}</span><b>${ok ? esc(t('carr.cumplida')) : `${v} / ${m.n}`}</b>${ok ? '' : barra(v, m.n)}</div>`;
}

// ---------------------------------------------------------------- pantalla «Tu carrera»
let capa = null, caja = null, alVerTienda = null, alCambiar = null, alFinde = null, volverA = null, abrioEn = 0;
export function abierta() { return !!capa && !capa.hidden; }

function plegadas(id, clave, lista, prog) {
  if (!lista.length) return '';
  const ant = caja && caja.querySelector ? caja.querySelector(`details[data-id="${id}"]`) : null;
  return `<details data-id="${id}"${ant && ant.open ? ' open' : ''}><summary>${esc(t(lista.length === 1 ? clave + '1' : clave, { n: lista.length }))}</summary>${lista.map((m) => filaMision(m, prog(m))).join('')}</details>`;
}

export function pintar() {
  if (!capa) return;
  const e = cargar(), hoy = fechaLocal(), mes = hoy.slice(0, 7), r = Rango.mio();
  const prog = (m) => (e.mes === mes ? Math.min(m.n, e.prog[m.id] | 0) : 0);
  const l = C.abiertas(hoy), listas = l.filter((m) => prog(m) >= m.n), faltan = l.filter((m) => prog(m) < m.n);
  faltan.sort((a, b) => prog(b) / b.n - prog(a) / a.n || b.bloque - a.bloque); // las más avanzadas primero; si van igual, las nuevas
  const pr = Reto.progresoHoy(Reto.cargar(), hoy), n = C.hechas(e, mes), f = C.findeProximo(hoy);
  let h = `<div class="tnd-cab"><h2 id="carrT">${esc(t('carr.titulo'))}</h2><button type="button" class="tnd-x" data-carr="cerrar" aria-label="${esc(t('tienda.cerrar'))}">✕</button></div>` +
    `<div class="carr-fin">${D.rango(r.n, 58)}<div><b>${esc(nombreRango(r.n))}<i>${esc(t('carr.total', { n: num(r.x) }))}</i></b>${avanceRango(r)}</div></div>` + (f.cerca ? bloqueFinde(e, f) : '') +
    `<h3>${esc(t('carr.temporada', { mes: nombreMes(mes) }))}</h3><div class="carr-camino">`;
  C.MEDALLAS.forEach((x, i) => { const ya = n >= x; h += `<div class="${ya ? 'ya' : ''}">${D.medalla(mes, ya ? i + 1 : 0, 44)}<b>${esc(t('carr.metal.' + (i + 1)))}</b><small>${esc(ya ? t('carr.ganada') : t('carr.deMisiones', { a: n, n: x }))}</small></div>`; });
  h += '</div>';
  if (!n || n < C.MEDALLAS[0]) h += `<p class="carr-nota">${esc(t('sello.mes.promesa', { n: C.MEDALLAS[0], sello: nombreSello(mes) }))} <button type="button" class="carr-link" data-carr="sello-ver" data-sello="${idSello(mes, 1)}">${esc(t('tienda.selloVer'))}</button></p>`;
  // Tres a la vista: a fin de mes son doce y juntas parecen una lista de tareas. Todas avanzan a la vez.
  if (faltan.length) h += faltan.slice(0, A_LA_VISTA).map((m) => filaMision(m, prog(m))).join('') + plegadas('otras', 'carr.otras', faltan.slice(A_LA_VISTA), prog);
  else h += `<p>${esc(t('carr.todasListas'))}</p>`;
  h += plegadas('listas', 'carr.cumplidas', listas, prog);
  const sig = C.proximas(hoy);
  h += `<p class="carr-nota">${esc(sig.slice(0, 7) === mes ? t('carr.sinAfan', { fin: dia(C.ultimoDia(hoy)), sig: dia(sig) }) : t('carr.sinAfanUltimas', { fin: dia(C.ultimoDia(hoy)) }))}</p>` + bloqueAvisos() + (f.cerca ? '' : bloqueFinde(e, f)) +
    `<h3>${esc(t('crec.reto.titulo'))}</h3><div class="carr-mision${pr.hecho ? ' ok' : ''}"><span>${esc(Reto.textoReto(pr.reto, t))}</span><b>${pr.hecho ? esc(t('carr.cumplida')) : `${pr.valor} / ${pr.reto.n}`}</b>${pr.hecho ? '' : barra(pr.valor, pr.reto.n)}</div>`;
  const ganadas = Object.keys(e.medallas).sort().reverse();
  if (ganadas.length) {
    h += `<h3>${esc(t('carr.medallas'))}</h3><p>${esc(t('carr.elige'))}</p><div class="carr-vitrina" role="group" aria-label="${esc(t('carr.medallas'))}">`;
    for (const x of ganadas) h += `<button type="button" data-luce="${x}" aria-pressed="${e.luce === x}">${D.medalla(x, e.medallas[x], 48)}<small>${esc(enFecha(x + '-01', { month: 'short', year: 'numeric' }))}</small></button>`;
    h += '</div>';
    const ms = mesDelSello(e), id = idSello(ms, e.medallas[ms]);
    h += `<div class="carr-sello"><b>${esc(nombreSello(ms))}</b><small>${esc(t('sello.mes.da'))}</small><div class="tnd-acciones"><button type="button" class="btn secundario" data-carr="sello-ver" data-sello="${id}">${esc(t('tienda.selloVer'))}</button>${botonSello(id)}</div></div>`;
  }
  h += `<p class="carr-nota">${esc(t('carr.reglas'))}</p><div class="tnd-acciones">` + (alVerTienda ? `<button type="button" class="btn secundario" data-carr="tienda">${esc(t('carr.aspectos'))}</button>` : '') +
    `<button type="button" class="btn secundario" data-carr="cerrar">${esc(t('tienda.cerrar'))}</button></div>`;
  const y = caja.scrollTop, a = document.activeElement, foco = a && a.getAttribute ? a.getAttribute('data-carr') : '';
  caja.innerHTML = h; caja.scrollTop = y;
  if (foco === 'avisos') { const b = caja.querySelector('[data-carr="avisos"]'); if (b) b.focus({ preventScroll: true }); } // el lector de pantalla dice cómo quedó
}

export function abrir() {
  if (!lleva()) return;
  if (!capa) {
    capa = document.createElement('div');
    capa.id = 'carrera'; capa.className = 'tnd-capa carr'; capa.hidden = true; // tnd-capa: Atrás de Android la cierra con Escape
    capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-labelledby', 'carrT');
    caja = document.createElement('div'); caja.className = 'tarjeta'; capa.appendChild(caja);
    capa.addEventListener('click', alClic);
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && abierta()) cerrar(); });
    document.body.appendChild(capa);
  }
  volverA = document.activeElement; abrioEn = Date.now();
  capa.hidden = false; pintar(); caja.scrollTop = 0;
  const x = capa.querySelector('.tnd-x'); if (x && x.focus) x.focus({ preventScroll: true });
}
export function cerrar() { if (capa) capa.hidden = true; if (volverA && volverA.focus) try { volverA.focus({ preventScroll: true }); } catch (e) { /* nada */ } }

function alClic(ev) {
  if (Date.now() - abrioEn < 350) return; // el segundo toque de un doble toque no la cierra ni abre otra cosa
  if (ev.target === capa) { cerrar(); return; }
  const b = ev.target.closest ? ev.target.closest('[data-carr],[data-luce]') : null;
  if (!b) return;
  const mes = b.getAttribute('data-luce'), acc = b.getAttribute('data-carr');
  if (mes) {
    const e = cargar(); e.luce = e.luce === mes ? '' : mes; guardar(e);
    if (Cuenta.esSelloMes(Cuenta.selloPuesto())) { const ms = mesDelSello(e); Cuenta.ponerSelloMes(idSello(ms, e.medallas[ms])); } // el sello va con la medalla que luce
    pintar(); if (alCambiar) alCambiar(); return;
  }
  if (accion(acc, b)) { pintar(); return; }
  cerrar();
  if (acc === 'tienda' && alVerTienda) alVerTienda();
  if (acc === 'finde') jugarFinde();
}

/** Botones que sirven aquí y en la tienda. Devuelve true si no hay que cerrar la pantalla. */
function accion(acc, b) {
  const id = b.getAttribute('data-sello');
  if (acc === 'sello-ver') verSello(id);
  else if (acc === 'sello-poner') Cuenta.ponerSelloMes(id);
  else if (acc === 'sello-quitar') Cuenta.ponerSelloMes('');
  else if (acc === 'avisos') Avisos.cambiar();
  else if (acc === 'avisos-ajustes') Avisos.abrirAjustes();
  else if (acc === 'invitar') { const f = proximoFinde(); abrirFuera(urlWhatsappTexto(mayus(t('finde.texto', { fechas: fechasFinde(f), regla: t('finde.regla.' + f.regla).toLowerCase(), enlace: enlaceJuego() })))); }
  else return false;
  return true;
}

/** o: { tienda(): abre los aspectos, cambio(): la insignia que ven los demás cambió, finde(reglas): crea la sala del fin de semana, trasTienda(): repinta la tienda, enMenu(): no hay partida en curso } */
export function preparar(o = {}) {
  alVerTienda = o.tienda || null; alCambiar = o.cambio || null; alFinde = o.finde || null;
  estilos();
  if (lleva()) Avisos.preparar(Object.assign({ cambio: () => { if (abierta()) pintar(); }, tocar: () => { if (!abierta() && (!o.enMenu || o.enMenu())) abrir(); } }, textosAviso));
  document.addEventListener('click', (ev) => { // «Terminar por hoy» en la pantalla de fin
    const b = ev.target && ev.target.closest ? ev.target.closest('[data-carr="terminar"]') : null;
    if (b && $('btnMenuFin')) $('btnMenuFin').click();
    const x = ev.target && ev.target.closest ? ev.target.closest('.tnd-item [data-carr]') : null; // la tarjeta de la tienda
    if (!x) return;
    if (x.getAttribute('data-carr') === 'misiones') { if (o.cerrarTienda) o.cerrarTienda(); abrir(); } else if (accion(x.getAttribute('data-carr'), x) && o.trasTienda) o.trasTienda();
  });
}

/** Tocaron la línea del menú: si es hoy, crea la sala con esas reglas; si falta, abre el anuncio. */
export function tocarFinde() { if (proximoFinde().activo) jugarFinde(); else abrir(); }
function jugarFinde() { const f = proximoFinde(); if (f.activo && alFinde) alFinde(Object.assign({}, C.REGLAS_FINDE[f.regla])); }

function estilos() {
  if ($('carrEstilos') && $('carrEstilos').textContent) return;
  const s = document.createElement('style');
  s.id = 'carrEstilos';
  s.textContent = `
.carr-ins{display:block;flex:none}
.carr-junto{display:inline-flex;gap:2px;vertical-align:middle;margin-right:5px}
.md-lista li b .carr-junto{margin-right:6px}
.crec-reto-chip.carr-chip{flex-direction:row;align-items:center;gap:10px;min-height:52px;border-style:solid;border-color:rgba(255,181,46,.4)}
.carr-chip>span{flex:1;min-width:0;display:grid}
.carr-chip b{font-size:16px;line-height:1.2}
.carr-chip small{font-size:13px!important;letter-spacing:0!important;text-transform:none!important;font-weight:600!important;color:var(--suave)!important}
.carr-chip em{font-style:normal;font-size:13px;font-weight:700;color:#ffcf4a}
.carr-fin{display:flex;gap:12px;align-items:center;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.06);text-align:left}
.carr-fin.subio{background:rgba(255,181,46,.14);box-shadow:0 0 0 1px rgba(255,181,46,.5) inset}
.carr-fin>div{flex:1;min-width:0;display:grid;gap:5px}
.carr-fin b{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 10px;font-size:16px;line-height:1.2}
.carr-fin b i{font-style:normal;color:#ffcf4a;font-variant-numeric:tabular-nums;white-space:nowrap}
.carr-fin small,.carr-mision{color:var(--suave);font-size:13px;line-height:1.35}
.crec-barra.carr-oro i{background:#ffb52e}
.carr-mision{display:grid;grid-template-columns:1fr auto;gap:5px 10px;align-items:center;padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.06);text-align:left;font-size:14px}
.carr-mision span{color:var(--texto)}
.carr-mision b{font-variant-numeric:tabular-nums;white-space:nowrap}
.carr-mision .crec-barra{grid-column:1/3;height:6px}
.carr-mision.ok b{color:#6fdc8f}
.carr-descanso{display:grid;gap:6px;padding:10px 12px;border-radius:12px;background:rgba(90,170,220,.14);border:1px solid rgba(120,190,235,.4);text-align:left}
.carr-descanso p{margin:0;font-size:14px}
.carr .tarjeta{gap:9px;padding:18px 16px;background:#0f1215}
.carr h3{margin:8px 0 0;font-size:16px;font-weight:800}
.carr p{font-size:14px}
.carr .carr-nota{font-size:13px}
.carr-link{padding:8px 4px;margin:-8px 0;border:0;background:none;color:#ffcf4a;font:inherit;font-weight:700;text-decoration:underline;cursor:pointer}
.carr-evento,.carr-sello{display:grid;gap:7px;padding:11px 12px;border-radius:12px;background:rgba(200,16,46,.16);border:1px solid rgba(255,80,90,.45);text-align:left}
.carr-sello{background:rgba(255,255,255,.06);border-color:transparent}
.carr-evento p{margin:0}.carr-evento small,.carr-sello small{font-size:13px;color:var(--suave)}
.carr .tnd-acciones .btn{flex:1;min-height:44px;white-space:normal}
.carr-avisos{flex:none;display:flex;gap:12px;align-items:center;min-height:52px;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.carr-avisos span{flex:1;min-width:0;display:grid;gap:3px}
.carr-avisos b{font-size:15px;line-height:1.25}.carr-avisos small{font-size:13px;line-height:1.35;color:var(--suave)}
.carr-avisos i{flex:none;width:46px;height:28px;border-radius:14px;background:#5b636b;position:relative;transition:background .15s}
.carr-avisos i::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .15s}
.carr-avisos[aria-checked="true"] i{background:#2e9e55}.carr-avisos[aria-checked="true"] i::after{transform:translateX(18px)}
.ms-esc.carr-finde{border-color:rgba(255,80,90,.6);background:rgba(200,16,46,.2)}
.ms-esc.carr-finde span{flex:1;min-width:0;display:grid;opacity:1}
.ms-esc.carr-finde b{white-space:normal}.ms-esc.carr-finde small{font-size:13px;opacity:.85}
.carr details{margin:-5px 0}.carr details .carr-mision{margin-top:8px}
.carr summary{min-height:44px;display:flex;align-items:center;font-size:14px;font-weight:700;color:#ffcf4a;cursor:pointer}
.carr summary::after{content:"";width:8px;height:8px;margin:-4px 0 0 9px;border:solid;border-width:0 2px 2px 0;transform:rotate(45deg)}
.carr details[open] summary::after{margin-top:4px;transform:rotate(225deg)}
.carr-camino{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.carr-camino div{display:grid;justify-items:center;gap:3px;padding:8px 4px;border-radius:12px;background:rgba(255,255,255,.04);text-align:center}
.carr-camino b{font-size:14px}.carr-camino small{font-size:12.5px;color:var(--suave)}
.carr-camino .ya small{color:#6fdc8f}
.carr-vitrina{display:flex;flex-wrap:wrap;gap:8px}
.carr-vitrina button{display:grid;justify-items:center;gap:3px;min-width:72px;padding:8px 6px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:none;color:inherit;font:inherit;cursor:pointer}
.carr-vitrina button[aria-pressed="true"]{border-color:#ffb52e;background:rgba(255,181,46,.14)}
.carr-vitrina small{font-size:12.5px}`;
  document.head.appendChild(s);
}
