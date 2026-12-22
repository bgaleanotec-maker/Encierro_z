// Permisos explicados justo a tiempo: antes de que el sistema pida la cámara (y en iPhone el movimiento),
// una tarjeta corta dice para qué se usan. Si el jugador dice que no, o el permiso está bloqueado,
// el juego sigue sin cámara y se explica cómo activarla, con opción de reintentar.
import { camara, iniciarCamara } from '../camera.js';
import { pedirPermisoSensores, iniciarPunteria } from '../aim.js';
import * as Esc from '../escenarios.js';
import { G, pausar, seguir } from '../game.js';
import { avisoGlobal } from '../hud.js';
import { t, texto } from '../i18n.js';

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
  if (s.estado === 'desconocido' && s.explicadoSesion) return { explicar: false, pedirCamara: true };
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

/** Lee el permiso de cámara sin pedirlo (si el navegador lo permite) y lo sigue si cambia. */
export async function vigilarPermiso() {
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
  for (const x of [ico, h, p, p2, si, no]) card.appendChild(x);
  capa.appendChild(card);
  (d.body || d.documentElement).appendChild(capa);
  ui = { h, p, p2, si, no, ico };
}

function abrir(modo, alSi, alNo) {
  crearCapa();
  ui.ico.className = 'crec-perm-ico ' + modo;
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
  if (ui.si.focus) try { ui.si.focus({ preventScroll: true }); } catch (e) { /* nada */ }
  perm.ultimo = modo;
}
export function cerrar() {
  if (capa) capa.hidden = true;
  if (pausada) { pausada = false; if (G.estado === 'pausa') seguir(); }
}
let pausada = false;
/** Si una partida sola arrancó debajo de la tarjeta (p. ej. se cerró la calibración), se pausa hasta responder. */
export function vigilarJuego() {
  if (abierta() && G.estado === 'juego' && !G.coop && pausar()) pausada = true;
}
export function abierta() { return !!capa && !capa.hidden; }
/** Para pruebas: botones de la tarjeta abierta. */
export function _ui() { return ui && { si: ui.si, no: ui.no, titulo: ui.h, texto: ui.p, nota: ui.p2, capa }; }

// ---------------------------------------------------------------- flujo
function sinCamaraElegido() {
  perm.rechazoSesion = true;
  if (!camara.activa) { camara.intentada = true; camara.error = 'rechazado'; } // la calibración se salta sola
  avisoGlobal(t('crec.perm.elegisteSin'), 4200);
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
    abrir('explicar', () => { perm.explicadoSesion = true; arrancar(video, d.pedirCamara); },
      () => { perm.explicadoSesion = true; pedirPermisoSensores(); iniciarPunteria(); if (d.pedirCamara) sinCamaraElegido(); });
    return 'explicar';
  }
  arrancar(video, d.pedirCamara);
  return 'directo';
}
