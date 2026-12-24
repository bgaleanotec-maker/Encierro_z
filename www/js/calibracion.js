// Calibrar piso (modo cámara + giroscopio, sin AR): el jugador apunta la mira a donde el
// piso toca una pared y toca; con la inclinación del celular y su altura se calcula la
// distancia a esa pared: d = h / tan(-pitch). Con hasta 3 paredes (y la puerta) se arma un
// radio del cuarto por dirección. Los zombis aparecen en esa pared (como si entraran por
// ella o por la puerta) y nunca se dibujan más lejos que la pared.
//
// Se guarda solo en el teléfono. Los ángulos del giroscopio cambian de origen al reiniciar la
// app, así que las direcciones valen para esta sesión; en otra sesión se conserva el tamaño
// del cuarto (la mediana de las distancias) sin direcciones ni puerta.
import { wrap, aim, centrarArrastre } from './aim.js';
import { OJO, distanciaPiso, cam, proyectar } from './world.js';
import { t, onLang, getLang } from './i18n.js';

const CLAVE = 'sv.cuarto.v1';
const CLAVE_SESION = 'sv.sesion.v1';
export const MAX_PAREDES = 3;
export const RADIO_DEF = 4;          // m, dirección sin medir (cuarto ya calibrado)
export const RADIO_MIN = 1.5, RADIO_MAX = 12;
export const SIN_CAL_MIN = 2.5, SIN_CAL_MAX = 6; // m, cuarto sin calibrar
const PLANO = 0.44, MEZCLA = 0.61;   // rad: zona plana alrededor de cada pared y transición
const HUECO_MAX = 2.62;              // rad (150°): más allá no se interpola entre paredes

// medidas: [{ yaw, d, puerta }] ; anclado: false si vienen de otra sesión (sin direcciones)
export const cuarto = { medidas: [], puerta: null, anclado: true, t: 0 };

let sesion = '';
function idSesion() {
  if (sesion) return sesion;
  try {
    sesion = sessionStorage.getItem(CLAVE_SESION) || '';
    if (!sesion) { sesion = Math.random().toString(36).slice(2, 10); sessionStorage.setItem(CLAVE_SESION, sesion); }
  } catch (e) { sesion = sesion || Math.random().toString(36).slice(2, 10); }
  return sesion;
}

function leer() {
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (!o || !Array.isArray(o.medidas)) return;
    const med = o.medidas.filter((m) => m && isFinite(m.yaw) && isFinite(m.d)).slice(0, MAX_PAREDES + 1)
      .map((m) => ({ yaw: wrap(+m.yaw), d: clamp(+m.d, RADIO_MIN, RADIO_MAX), puerta: !!m.puerta }));
    if (!med.length) return;
    const misma = o.sesion && o.sesion === idSesion();
    if (!misma && Date.now() - (+o.t || 0) > 12 * 3600e3) return; // muy vieja: otro lugar, quizá
    cuarto.medidas = med;
    cuarto.anclado = !!misma;
    cuarto.puerta = misma && isFinite(o.puerta) && o.puerta !== null ? wrap(+o.puerta) : null;
    cuarto.t = +o.t || 0;
  } catch (e) { /* nada */ }
}

function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ medidas: cuarto.medidas, puerta: cuarto.puerta, t: cuarto.t, sesion: idSesion() }));
  } catch (e) { /* nada */ }
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function suave(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

export function calibrado() { return cuarto.medidas.length > 0; }

function mediana() {
  const v = cuarto.medidas.map((m) => m.d).sort((a, b) => a - b);
  const n = v.length;
  return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
}

/**
 * Distancia (m) a la pared en la dirección yaw. null si el cuarto no está calibrado.
 * Entre dos paredes medidas a menos de 150° se interpola en línea recta; lejos de toda
 * medida se usa RADIO_DEF (4 m), con una transición suave.
 */
export function radio(yaw) {
  const M = cuarto.medidas;
  if (!M.length) return null;
  if (!cuarto.anclado) return clamp(mediana(), RADIO_MIN, RADIO_MAX);
  // pared anterior (m1, en sentido negativo) y siguiente (m2) alrededor de yaw
  let m1 = null, m2 = null, a1 = Infinity, a2 = Infinity;
  for (const m of M) {
    let da = wrap(yaw - m.yaw); // >0: yaw está después de m
    if (da < 0) da += Math.PI * 2;
    if (da < a1) { a1 = da; m1 = m; }
    let db = wrap(m.yaw - yaw);
    if (db < 0) db += Math.PI * 2;
    if (db < a2) { a2 = db; m2 = m; }
  }
  if (a1 < 1e-6) return clamp(m1.d, RADIO_MIN, RADIO_MAX);
  const hueco = a1 + a2;
  let d;
  if (M.length >= 2 && m1 !== m2 && hueco <= HUECO_MAX) {
    d = m1.d + (m2.d - m1.d) * (a1 / hueco);
  } else if (a1 <= a2) {
    d = m1.d + (RADIO_DEF - m1.d) * suave((a1 - PLANO) / MEZCLA);
  } else {
    d = m2.d + (RADIO_DEF - m2.d) * suave((a2 - PLANO) / MEZCLA);
  }
  return clamp(d, RADIO_MIN, RADIO_MAX);
}

/** Distancia máxima a la que puede estar un zombi en esa dirección (modo cámara). */
export function limite(yaw) {
  const r = radio(yaw);
  return r === null ? SIN_CAL_MAX : r;
}

/** Distancia de aparición en la dirección yaw. rnd en [0,1). */
export function distanciaAparicion(yaw, rnd) {
  const r = radio(yaw);
  if (r === null) return SIN_CAL_MIN + rnd * (SIN_CAL_MAX - SIN_CAL_MIN);
  return Math.max(1.4, r - 0.12 - rnd * 0.25); // pegado a la pared, apenas adelante
}

/** Dirección preferida de aparición (la puerta) o null. */
export function puerta() { return cuarto.anclado ? cuarto.puerta : null; }

/**
 * Marca una pared (o la puerta) con la mira. Devuelve la distancia en m, o null si la mira
 * no apunta al piso (muy arriba) o la distancia no es razonable.
 */
export function marcar(yaw, pitch, h, esPuerta) {
  const d = distanciaPiso(pitch, h);
  if (!(d >= 0.6) || d > RADIO_MAX * 1.5) return null;
  const dd = clamp(d, RADIO_MIN, RADIO_MAX);
  if (!cuarto.anclado) { cuarto.medidas = []; cuarto.anclado = true; }
  // reemplaza una medida en casi la misma dirección (±20°)
  const cerca = cuarto.medidas.findIndex((m) => Math.abs(wrap(m.yaw - yaw)) < 0.35);
  const nueva = { yaw: wrap(yaw), d: dd, puerta: !!esPuerta };
  if (cerca >= 0) cuarto.medidas[cerca] = nueva;
  else {
    const paredes = cuarto.medidas.filter((m) => !m.puerta);
    if (!esPuerta && paredes.length >= MAX_PAREDES) {
      // se reemplaza la pared más vieja
      const i = cuarto.medidas.indexOf(paredes[0]);
      cuarto.medidas.splice(i, 1);
    }
    if (esPuerta) cuarto.medidas = cuarto.medidas.filter((m) => !m.puerta);
    cuarto.medidas.push(nueva);
  }
  if (esPuerta) cuarto.puerta = wrap(yaw);
  else if (cuarto.puerta !== null && !cuarto.medidas.some((m) => m.puerta)) cuarto.puerta = null;
  cuarto.t = Date.now();
  guardar();
  return dd;
}

export function borrar() {
  cuarto.medidas = []; cuarto.puerta = null; cuarto.anclado = true; cuarto.t = 0;
  try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ }
}

export function paredesMedidas() { return cuarto.medidas.filter((m) => !m.puerta).length; }

/** Texto corto del estado para Ajustes. */
export function resumen() {
  if (!calibrado()) return t('cal.estado.no');
  if (!cuarto.anclado) return t('cal.estado.otra', { d: fmt(mediana()) });
  return t(puerta() !== null ? 'cal.estado.siPuerta' : 'cal.estado.si', { n: paredesMedidas() });
}

export function fmt(d) { const s = (Math.round(d * 10) / 10).toFixed(1); return getLang() === 'es' ? s.replace('.', ',') : s; }

leer();

// ------------------------------------------------------------------ interfaz
// Capa sobre la cámara con la mira y el piso dibujado; botones abajo.
export const cal = { activa: false, ultimaD: null, mensaje: '', marca: 0 };
let capa = null, alTerminar = null, txt = {};
const $c = (sel) => capa && capa.querySelector(sel);

function estilos() {
  if (typeof document === 'undefined' || document.getElementById('calEstilos')) return;
  const s = document.createElement('style');
  s.id = 'calEstilos';
  s.textContent = `
.cal-capa{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:calc(14px + var(--sa-t,0px)) 14px calc(16px + var(--sa-b,0px));pointer-events:auto;touch-action:none;color:#fff;text-align:center}
.cal-capa[hidden]{display:none}
.cal-arriba,.cal-abajo{background:rgba(8,10,12,.78);border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:12px 16px;width:min(440px,94vw);display:flex;flex-direction:column;gap:8px}
.cal-paso{margin:0;font-size:13px;opacity:.75;letter-spacing:.04em;text-transform:uppercase}
.cal-texto{margin:0;font-size:16px;line-height:1.35}
.cal-dist{margin:0;font-size:24px;font-weight:800;color:#ffcf4a;min-height:1.2em}
.cal-dist.mal{font-size:15px;font-weight:600;color:#ff8a7a}
.cal-dist.avisa{animation:cal-avisa .45s ease-out 2}
@keyframes cal-avisa{50%{transform:scale(1.08);color:#fff}}
@media (prefers-reduced-motion:reduce){.cal-dist.avisa{animation:none}}
.cal-fila{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.cal-fila .btn{flex:1 1 40%;min-height:46px}`;
  document.head.appendChild(s);
}

function crearCapa() {
  if (capa || typeof document === 'undefined') return;
  estilos();
  capa = document.createElement('div');
  capa.className = 'cal-capa';
  capa.id = 'calCapa';
  capa.hidden = true;
  capa.innerHTML = `<div class="cal-arriba" role="status" aria-live="polite"><p class="cal-paso" id="calPaso"></p><p class="cal-texto" id="calTexto"></p><p class="cal-dist" id="calDist"></p></div>
<div class="cal-abajo"><div class="cal-fila"><button type="button" class="btn primario grande" id="calMarcar"></button><button type="button" class="btn secundario" id="calPuerta"></button></div>
<div class="cal-fila"><button type="button" class="btn texto" id="calSaltar"></button><button type="button" class="btn primario" id="calListo"></button></div></div>`;
  document.body.appendChild(capa);
  const el = (id) => (capa.querySelector ? capa.querySelector('#' + id) : null) || document.getElementById(id);
  txt = { paso: el('calPaso'), texto: el('calTexto'), dist: el('calDist'), marcar: el('calMarcar'), puerta: el('calPuerta'), saltar: el('calSaltar'), listo: el('calListo') };
  const clic = (b, f) => { if (b && b.addEventListener) b.addEventListener('click', (e) => { if (e && e.stopPropagation) e.stopPropagation(); f(); }); };
  clic(txt.marcar, () => tocarMarcar(false));
  clic(txt.puerta, () => tocarMarcar(true));
  clic(txt.saltar, () => cerrar(false));
  clic(txt.listo, () => cerrar(true));
  // tocar en cualquier parte del centro también marca una pared
  capa.addEventListener('click', (e) => { if (e && e.target === capa) tocarMarcar(false); });
  pintar();
}

function avisarDistancia() {
  const el = txt && txt.dist;
  if (!el || !el.classList) return;
  el.classList.remove('avisa');
  void el.offsetWidth; // reinicia la animación si se toca dos veces seguidas
  el.classList.add('avisa');
}

function vibrarCorto() { try { if (navigator.vibrate) navigator.vibrate(18); } catch (e) { /* nada */ } }

/** Marca con la puntería actual (desde los botones o las pruebas). */
export function tocarMarcar(esPuerta) {
  if (!cal.activa) return null;
  const d = marcar(aim.yaw, aim.pitch, OJO, esPuerta);
  if (d === null) { cal.mensaje = 'cal.masAbajo'; pintar(); avisarDistancia(); return null; }
  cal.mensaje = esPuerta ? 'cal.puertaLista' : 'cal.paredLista';
  cal.marca = d;
  vibrarCorto();
  pintar();
  return d;
}

function pintar() {
  if (!capa) return;
  const n = paredesMedidas();
  txt.paso.textContent = t('cal.paso', { n: Math.min(MAX_PAREDES, n + 1), max: MAX_PAREDES });
  let base = !aim.giro ? t('cal.sinGiro') : t(n === 0 ? 'cal.instruccion' : 'cal.otraPared');
  // «Apunta más abajo» ya sale en la línea roja de la distancia: arriba no se repite (salía dos veces).
  // Al tocar Marcar con la mira alta, la línea roja parpadea para que se note.
  if (aim.giro && cal.mensaje && cal.mensaje !== 'cal.masAbajo') base = t(cal.mensaje, { d: fmt(cal.marca) }) + ' ' + base;
  txt.texto.textContent = base;
  txt.marcar.textContent = t('cal.marcar');
  txt.puerta.textContent = t('cal.puerta');
  txt.saltar.textContent = t(calibrado() ? 'cal.cancelar' : 'cal.saltar');
  txt.listo.textContent = t('cal.listo');
  txt.listo.hidden = !calibrado();
  txt.marcar.disabled = !aim.giro;
  txt.puerta.disabled = !aim.giro;
  pintarDistancia(true);
}

function pintarDistancia(forzar) {
  if (!capa || !txt.dist) return;
  const d = distanciaPiso(aim.pitch, OJO);
  const ok = d >= 0.6 && d <= RADIO_MAX * 1.5;
  const v = ok ? Math.round(d * 10) / 10 : -1;
  if (!forzar && v === cal.ultimaD) return;
  cal.ultimaD = v;
  if (!aim.giro) { txt.dist.textContent = ''; return; }
  txt.dist.className = 'cal-dist' + (ok ? '' : ' mal');
  txt.dist.textContent = ok ? t('cal.distancia', { d: fmt(d) }) : t('cal.masAbajo');
}

/**
 * Abre la calibración. fin(listo) se llama al cerrar (listo = true si quedó calibrado y el
 * jugador tocó Listo). alAbrir() oculta lo que haya debajo (pantallas).
 */
export function abrir(fin, alAbrir) {
  crearCapa();
  centrarArrastre(); // lo arrastrado con el dedo daría una distancia equivocada a la pared
  cal.activa = true;
  cal.mensaje = '';
  alTerminar = fin || null;
  if (alAbrir) alAbrir();
  if (capa) { capa.hidden = false; pintar(); }
}

export function cerrar(listo) {
  if (!cal.activa) return;
  cal.activa = false;
  if (capa) capa.hidden = true;
  const f = alTerminar; alTerminar = null;
  if (f) f(!!listo && calibrado());
}

/** Llamar en cada cuadro (actualiza la distancia en vivo). */
export function actualizarCal() {
  if (cal.activa) pintarDistancia(false);
}

onLang(() => { if (cal.activa) pintar(); });

// ------------------------------------------------------------------ dibujo en el mundo
const p0 = { x: 0, y: 0, d: 0, s: 0 }, p1 = { x: 0, y: 0, d: 0, s: 0 };

/** Malla del piso, línea donde apunta la mira y paredes ya marcadas (dentro del giro). */
export function dibujarCalibracion(ctx) {
  if (!cal.activa) return;
  const y = -OJO;
  ctx.save();
  ctx.lineWidth = 1.2;
  // anillos cada metro hasta 8 m, en un abanico hacia donde se mira
  ctx.strokeStyle = 'rgba(120,230,255,0.35)';
  ctx.beginPath();
  for (let R = 1; R <= 8; R++) arco(ctx, R, y, cam.yaw, 1.1);
  // radios
  for (let k = -6; k <= 6; k++) {
    const a = Math.round(cam.yaw / 0.17) * 0.17 + k * 0.17;
    if (proyectar(Math.sin(a) * 0.8, y, Math.cos(a) * 0.8, p0, 0.2) && proyectar(Math.sin(a) * 8, y, Math.cos(a) * 8, p1, 0.2)) {
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
    }
  }
  ctx.stroke();
  // paredes medidas: línea en el piso y poste vertical
  for (const m of cuarto.medidas) {
    if (!cuarto.anclado) break;
    ctx.strokeStyle = m.puerta ? 'rgba(255,207,74,0.95)' : 'rgba(80,255,160,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    arco(ctx, m.d, y, m.yaw, 0.32);
    const X = Math.sin(m.yaw) * m.d, Z = Math.cos(m.yaw) * m.d;
    if (proyectar(X, y, Z, p0, 0.2) && proyectar(X, y + (m.puerta ? 2.0 : 1.0), Z, p1, 0.2)) {
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
    }
    ctx.stroke();
  }
  // donde toca la mira: arco resaltado
  const d = distanciaPiso(cam.pitch, OJO);
  if (d >= 0.6 && d <= RADIO_MAX * 1.5) {
    ctx.strokeStyle = 'rgba(255,207,74,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    arco(ctx, d, y, cam.yaw, 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function arco(ctx, R, y, centro, abre) {
  let pen = false;
  const n = 24;
  for (let k = 0; k <= n; k++) {
    const a = centro - abre + (2 * abre * k) / n;
    if (proyectar(Math.sin(a) * R, y, Math.cos(a) * R, p0, 0.2)) {
      if (pen) ctx.lineTo(p0.x, p0.y); else { ctx.moveTo(p0.x, p0.y); pen = true; }
    } else pen = false;
  }
}

/** Mira de calibración (fuera del giro, centro de la pantalla). */
export function dibujarMiraCal(ctx) {
  if (!cal.activa) return;
  const cx = cam.W / 2, cy = cam.H / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - 22, cy); ctx.lineTo(cx + 22, cy); ctx.moveTo(cx, cy - 22); ctx.lineTo(cx, cy + 22); ctx.stroke();
  ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 22, cy); ctx.lineTo(cx + 22, cy); ctx.moveTo(cx, cy - 22); ctx.lineTo(cx, cy + 22); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 6.2832); ctx.stroke();
  ctx.restore();
}
