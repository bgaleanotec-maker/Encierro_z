// Permisos explicados justo a tiempo: antes de que el sistema pida la cámara (y en iPhone el movimiento),
// una tarjeta corta dice para qué se usan. Si el jugador dice que no, o el permiso está bloqueado,
// el juego sigue sin cámara y se explica cómo activarla, con opción de reintentar.
import { camara, iniciarCamara } from '../camera.js';
import { pedirPermisoSensores, iniciarPunteria } from '../aim.js';
import * as Esc from '../escenarios.js';
import { G, pausar, seguir } from '../game.js';
import { avisoGlobal } from '../hud.js';
import { t, texto } from '../i18n.js';
import { esNativa } from '../acceso.js';
import { llamar } from '../puente.js';

// ---------------------------------------------------------------- decisiones (puras)
/**
 * ¿Mostramos la explicación antes del permiso? ¿Pedimos la cámara?
 * s: { usaCamara, hayApi, estado ('granted'|'denied'|'prompt'|'desconocido'), camaraActiva,
 *      rechazoSesion, explicadoSesion, pideMovimiento }
 */
export function decidir(s) {
  if (!s.usaCamara) return { explicar: !!s.pideMovimiento && !s.explicadoSesion, pedirCamara: false };
  if (s.camaraActiva) return { explicar: false, pedirCamara: false };
  if (s.rechazoSesion) return { explicar: false, pedirCamara: false };
  if (!s.hayApi) return { explicar: false, pedirCamara: true }; // fallará con 'sin-api' y se avisa
  if (s.estado === 'granted' || s.estado === 'denied') return { explicar: false, pedirCamara: true };
  // 'prompt' también: dentro de la app el WebView responde siempre 'prompt', aun con el permiso dado, y la
  // explicación salía antes de cada partida.
  if ((s.estado === 'desconocido' || s.estado === 'prompt') && s.explicadoSesion) return { explicar: false, pedirCamara: true };
  return { explicar: true, pedirCamara: true };
}

/** Clave de texto para un error de cámara y si tiene sentido reintentar. */
export function claveError(nombre, seguro) {
  switch (nombre) {
    case 'NotAllowedError': case 'PermissionDeniedError': case 'SecurityError':
      return { clave: 'crec.perm.bloqueada', reintentar: true, tarjeta: true };
    case 'NotFoundError': case 'DevicesNotFoundError': case 'OverconstrainedError':
      return { clave: 'crec.perm.sinCamara', reintentar: false, tarjeta: false };
    case 'NotReadableError': case 'TrackStartError': case 'AbortError':
      return { clave: 'crec.perm.ocupada', reintentar: true, tarjeta: true };
    case 'sin-api':
      return { clave: seguro === false ? 'crec.perm.inseguro' : 'juego.sinCamara', reintentar: false, tarjeta: false };
    case 'rechazado':
      return { clave: 'crec.perm.elegisteSin', reintentar: false, tarjeta: false };
    default:
      return { clave: 'crec.perm.error', reintentar: true, tarjeta: true };
  }
}

// ---------------------------------------------------------------- estado del permiso
export const perm = { estado: 'desconocido', rechazoSesion: false, explicadoSesion: false, ultimo: '' };

function hayApi() { const n = globalThis.navigator; return !!(n && n.mediaDevices && n.mediaDevices.getUserMedia); }
function pideMovimiento() {
  try { return typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function'; } catch (e) { return false; }
}

/** App: permiso real según Android (sistema.js). Si lo acaban de dar en los ajustes con la tarjeta de "bloqueada" abierta, reintenta sola. */
export function ponerEstadoNativo(concedido) {
  perm.estado = concedido ? 'granted' : 'desconocido';
  if (concedido && abierta() && /^(NotAllowedError|PermissionDeniedError|SecurityError)$/.test(perm.ultimo)) ui.si.click();
}

/** Lee el permiso de cámara sin pedirlo (si el navegador lo permite) y lo sigue si cambia. */
export async function vigilarPermiso() {
  if (esNativa()) return perm.estado; // el WebView no sabe el permiso real: lo pone ponerEstadoNativo()
  try {
    const n = globalThis.navigator;
    if (!n || !n.permissions || !n.permissions.query) return perm.estado;
    const st = await n.permissions.query({ name: 'camera' });
    perm.estado = st.state || 'desconocido';
    st.onchange = () => { perm.estado = st.state || 'desconocido'; };
  } catch (e) { perm.estado = 'desconocido'; }
  return perm.estado;
}

// ---------------------------------------------------------------- interfaz
let capa = null, ui = null;
function crearCapa() {
  if (capa) return;
  const d = document;
  capa = d.createElement('div');
  capa.className = 'crec-capa';
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.hidden = true;
  const card = d.createElement('div');
  card.className = 'tarjeta crec-perm';
  const ico = d.createElement('div'); ico.className = 'crec-perm-ico'; ico.setAttribute('aria-hidden', 'true');
  const h = d.createElement('h2'); h.id = 'crecPermTitulo';
  const p = d.createElement('p');
  const p2 = d.createElement('p'); p2.className = 'crec-nota';
  const si = d.createElement('button'); si.type = 'button'; si.className = 'btn primario grande';
  const no = d.createElement('button'); no.type = 'button'; no.className = 'btn texto';
  capa.setAttribute('aria-labelledby', 'crecPermTitulo');
  // Solo en la app y con el permiso bloqueado: Android ya no vuelve a preguntar, hay que darlo en los ajustes.
  const aj = d.createElement('button'); aj.type = 'button'; aj.className = 'btn secundario'; aj.hidden = true;
  aj.addEventListener('click', () => llamar('ajustesApp'));
  for (const x of [ico, h, p, p2, si, aj, no]) card.appendChild(x);
  capa.appendChild(card);
  (d.body || d.documentElement).appendChild(capa);
  ui = { h, p, p2, si, aj, no, ico };
}

function abrir(modo, alSi, alNo) {
  crearCapa();
  ui.ico.className = 'crec-perm-ico ' + modo;
  ui.aj.hidden = !(esNativa() && modo !== 'explicar' && modo !== 'movimiento' && claveError(modo).clave === 'crec.perm.bloqueada');
  if (!ui.aj.hidden) texto(ui.aj, 'crec.perm.abrirAjustes');
  if (modo === 'movimiento') {
    texto(ui.h, 'crec.perm.movTitulo');
    texto(ui.p, 'crec.perm.movTexto');
    texto(ui.p2, 'crec.perm.nota');
    texto(ui.si, 'crec.perm.continuar');
    texto(ui.no, 'crec.perm.sinMovimiento');
  } else if (modo === 'explicar') {
    texto(ui.h, 'crec.perm.titulo');
    texto(ui.p, 'crec.perm.texto');
    texto(ui.p2, 'crec.perm.nota');
    texto(ui.si, 'crec.perm.activar');
    texto(ui.no, 'crec.perm.sinCamaraBoton');
  } else {
    const e = claveError(modo);
    texto(ui.h, e.clave === 'crec.perm.ocupada' ? 'crec.perm.ocupadaTitulo' : 'crec.perm.bloqueadaTitulo');
    texto(ui.p, e.clave);
    texto(ui.p2, G.app ? 'crec.perm.comoApp' : 'crec.perm.comoWeb');
    texto(ui.si, 'crec.perm.reintentar');
    texto(ui.no, 'crec.perm.seguirSin');
  }
  ui.si.onclick = () => { cerrar(); if (alSi) alSi(); };
  ui.no.onclick = () => { cerrar(); if (alNo) alNo(); };
  capa.hidden = false;
  marcarBody(true);
  if (ui.si.focus) try { ui.si.focus({ preventScroll: true }); } catch (e) { /* nada */ }
  perm.ultimo = modo;
}
export function cerrar() {
  if (capa) capa.hidden = true;
  marcarBody(false);
  if (pausada) { pausada = false; if (G.estado === 'pausa') seguir(); }
}
let pausada = false;
/** Si una partida sola arrancó debajo de la tarjeta (p. ej. se cerró la calibración), se pausa hasta responder. */
export function vigilarJuego() {
  if (abierta() && G.estado === 'juego' && !G.coop && pausar()) pausada = true;
}
// Mientras la tarjeta está abierta, el cuerpo lleva .perm-abierta: el tutorial que queda listo debajo se oculta
// para que no asome detrás de la tarjeta (style.css).
function marcarBody(on) { const b = globalThis.document && document.body; if (b && b.classList) b.classList.toggle('perm-abierta', on); }
export function abierta() { return !!capa && !capa.hidden; }
/** Para pruebas: botones de la tarjeta abierta. */
export function _ui() { return ui && { si: ui.si, no: ui.no, ajustes: ui.aj, titulo: ui.h, texto: ui.p, nota: ui.p2, capa }; }

// ---------------------------------------------------------------- flujo
function sinCamaraElegido() {
  perm.rechazoSesion = true;
  if (!camara.activa) { camara.intentada = true; camara.error = 'rechazado'; } // la calibración se salta sola
  avisoSinCamara('crec.perm.elegisteSin');
}

function arrancar(video, conCamara) {
  pedirPermisoSensores(); // iPhone: dentro del mismo toque
  iniciarPunteria();
  if (!conCamara) return Promise.resolve(false);
  return iniciarCamara(video).then((ok) => {
    if (!ok && camara.error) fallo(video, camara.error);
    return ok;
  });
}

function fallo(video, nombre) {
  const e = claveError(nombre, globalThis.isSecureContext);
  if (!e.tarjeta) { avisoGlobal(t(e.clave), 5200); return; }
  abrir(nombre, () => reintentar(video), sinCamaraElegido);
}

// ---------------------------------------------------------------- aviso con "Activar cámara"
// Una franja abajo con el motivo y el botón (el jugador puede volver a intentarlo cuando quiera:
// después de dar el permiso en los ajustes o de colgar la llamada). También está en Pausa (screens.js).
let franja = null, franjaT = 0, videoFranja = null;
export function avisoSinCamara(clave, video, ms = 9000) {
  const d = globalThis.document;
  if (!d) return;
  if (video) videoFranja = video;
  if (!franja) {
    franja = d.createElement('div');
    franja.className = 'crec-cam-aviso';
    franja.setAttribute('role', 'status');
    franja._p = d.createElement('span');
    franja._b = d.createElement('button');
    franja._b.type = 'button';
    franja._b.className = 'btn primario';
    franja._b.addEventListener('click', () => { ocultarAviso(); activar(videoFranja || d.getElementById('cam')); });
    franja.appendChild(franja._p); franja.appendChild(franja._b);
    (d.body || d.documentElement).appendChild(franja);
  }
  texto(franja._p, clave);
  texto(franja._b, 'cam.activar');
  franja.hidden = false;
  clearTimeout(franjaT);
  franjaT = setTimeout(ocultarAviso, ms);
  if (franjaT && franjaT.unref) franjaT.unref();
}
/** La partida de la sala empezó con la tarjeta abierta: se juega sin cámara y queda el botón para activarla. Sin esto, lo eliminaban detrás de la tarjeta. */
export function soltarParaJugar(video) {
  if (!abierta()) return false;
  cerrar();
  avisoSinCamara('crec.perm.elegisteSin', video);
  return true;
}
export function ocultarAviso() { if (franja) franja.hidden = true; clearTimeout(franjaT); }
export function avisoVisible() { return !!franja && !franja.hidden; }
/** Para pruebas: la franja { _p: texto, _b: botón }. */
export function _aviso() { return franja; }

/** Botón "Activar cámara" (aviso o Pausa): vuelve a pedirla aunque antes eligiera jugar sin ella. */
export function activar(video) {
  perm.rechazoSesion = false;
  perm.explicadoSesion = true;
  return reintentar(video);
}

/**
 * Al volver al juego (pantalla visible otra vez) o si Android le quitó la cámara: la vuelve a pedir sola
 * cuando se perdió, o cuando antes estaba bloqueada y ahora el permiso figura concedido. Si no se puede,
 * aviso con "Activar cámara".
 */
/**
 * ¿El escenario usa la cámara? Sin cámara el juego cae solo a Niebla (escenario por defecto sin cámara);
 * eso no cuenta como elegir jugar sin ella: solo un escenario sin cámara elegido a propósito la descarta.
 */
export function escenarioQuiereCamara() {
  try {
    const id = Esc.idActual();
    const elegido = Esc.ambiente.escenario || (id !== Esc.porDefecto() ? id : '');
    return elegido ? (Esc.ESCENARIOS[elegido] || {}).usaCamara !== false : true;
  } catch (e) { return true; }
}

export function recuperar(video) {
  if (camara.activa || camara.pidiendo || perm.rechazoSesion) return Promise.resolve(camara.activa);
  const usa = escenarioQuiereCamara();
  const bloqueada = camara.error && camara.error !== 'rechazado' && perm.estado === 'granted';
  if (!usa || !(camara.perdida || bloqueada)) return Promise.resolve(false);
  camara.intentada = false; camara.error = '';
  return iniciarCamara(video).then((ok) => {
    if (ok) avisoGlobal(t('crec.perm.lista'), 2200);
    else avisoSinCamara(camara.error === 'NotReadableError' || camara.error === 'TrackStartError' ? 'cam.perdida' : 'crec.perm.bloqueada', video);
    return ok;
  });
}

/** ¿Hay una tarjeta de permiso abierta o un permiso del sistema esperando respuesta? */
export function ocupado() { return abierta() || !!camara.pidiendo; }

/**
 * Corre fn cuando el jugador ya respondió (tarjeta y permiso del sistema). Si no hay nada pendiente,
 * la corre en el acto. Así la partida nunca empieza con el permiso en pantalla (B3).
 */
export function cuandoListo(fn, maxMs = 60000) {
  if (!ocupado()) { fn(); return true; }
  const t0 = Date.now();
  const mirar = () => {
    if (!ocupado() || Date.now() - t0 > maxMs) fn();
    else setTimeout(mirar, 120);
  };
  setTimeout(mirar, 120);
  return false;
}

/** Vuelve a intentar abrir la cámara (después de dar permiso en los ajustes). */
export function reintentar(video) {
  if (camara.activa) return Promise.resolve(true);
  camara.intentada = false; camara.error = '';
  return iniciarCamara(video).then((ok) => {
    if (ok) { avisoGlobal(t('crec.perm.lista'), 2200); return true; }
    if (camara.error) fallo(video, camara.error);
    return false;
  });
}

/**
 * Reemplaza el arranque de sensores (llamar dentro del toque del jugador).
 * Devuelve 'explicar' si mostró la tarjeta previa, si no 'directo'.
 */
export function preparar(video) {
  let usa = true;
  try { usa = Esc.actual().usaCamara !== false; } catch (e) { usa = true; }
  const d = decidir({
    usaCamara: usa, hayApi: hayApi(), estado: perm.estado, camaraActiva: camara.activa,
    rechazoSesion: perm.rechazoSesion, explicadoSesion: perm.explicadoSesion, pideMovimiento: pideMovimiento(),
  });
  if (d.explicar && !d.pedirCamara) {
    // Solo iPhone sin cámara en este escenario: explicar el permiso de movimiento.
    abrir('movimiento', () => { perm.explicadoSesion = true; arrancar(video, false); },
      () => { perm.explicadoSesion = true; iniciarPunteria(); });
    return 'explicar';
  }
  if (d.explicar) {
    abrir('explicar', () => { perm.explicadoSesion = true; arrancar(video, d.pedirCamara); if (camara.pidiendo) avisoGlobal(t('ui.abriendoCamara'), 2600); },
      () => { perm.explicadoSesion = true; pedirPermisoSensores(); iniciarPunteria(); if (d.pedirCamara) sinCamaraElegido(); });
    return 'explicar';
  }
  arrancar(video, d.pedirCamara);
  return 'directo';
}
