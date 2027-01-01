// El cuarto de verdad (modo cámara + giroscopio, sin AR): dónde están las paredes, la puerta y los muebles.
// El jugador repasa con la mira la orilla del piso (cuarto/escaneo.js); con la inclinación del celular y su
// altura cada punto da una distancia: d = h / tan(-pitch). cuarto/contorno.js halla ahí paredes, muebles y pasos.
// Los zombis aparecen en la pared (como si entraran por ella o por la puerta) y nunca se dibujan más lejos.
//
// El contorno y los muebles viven solo en memoria. En el teléfono se guarda lo de siempre: la distancia a unas
// paredes y el lado de la puerta. Los ángulos del giroscopio cambian de origen al reiniciar la app, así que las
// direcciones valen para esta sesión; en otra se conserva el tamaño del cuarto (la mediana de las distancias).
import { aim, wrap } from './aim.js';
import { distanciaPiso, OJO } from './world.js';
import { t, getLang } from './i18n.js';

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
// Lo repasado en esta sesión (paredes, muebles y pasos por rumbo). Se vacía al cerrar el juego.
export const contorno = { c: null, usa: false, n: 0 }; // n: cambia cada vez que se recalcula

/** El ángulo de la cámara de este celular: 70° mientras no se mida (cuarto/lente.js). Vive aquí porque el juego lo lee siempre y lo de medir se carga después. */
export const DEFECTO = 70 * Math.PI / 180, lente = { fov: DEFECTO, medido: false, retraso: 0, calidad: 0 };

/** Los muebles en la partida. Hasta que se reconoce un cuarto no hay ninguno: cuarto/muebles.js llega con la pantalla de repasar y llena esto. */
export const Mu = { hay: () => false, juntar() {}, acomodar() {}, rodear() {}, libre: () => true, golpe: () => null, tapa: () => null };

// La pantalla de repasar (cuarto/escaneo.js, y con ella las cuentas de contorno.js) se carga la primera vez que se abre: no alarga el arranque del juego.
// fase: 'repasar' | 'revisar'. traza: el botón está apretado. aviso: clave del consejo que se ve. alto: mueble que se corrige.
export const cal = { activa: false, fase: 'repasar', traza: false, marca: 0, aviso: '', alto: null };
let K = null, E = null, cargando = null, espera = null;
export function cargar() { return cargando || (cargando = import('./cuarto/escaneo.js').then((m) => { K = m.K; if (!contorno.c) contorno.c = K.nuevo(); return (E = m); }, (e) => { cargando = null; throw e; })); }
/** Abre la pantalla. fin(listo) se llama al cerrar. alAbrir() oculta lo que haya debajo. */
export function abrir(fin, alAbrir) {
  if (E) { E.abrir(fin, alAbrir); return; }
  cal.activa = true; const yo = espera = { fin }; if (alAbrir) alAbrir();
  cargar().then(() => { if (espera === yo) { espera = null; E.abrir(fin); } }, () => { if (espera === yo) cerrar(false); }); // sin red: se juega sin esto
}
export function cerrar(listo) {
  if (!espera) { if (E) E.cerrar(listo); return; }
  const f = espera.fin; espera = null; cal.activa = false; if (f) f(!!listo && calibrado());
}
export function actualizarCal() { if (E && cal.activa && !espera) E.actualizarCal(); }
export function dibujarCalibracion(ctx) { if (E && cal.activa) E.dibujarCalibracion(ctx); }
export function dibujarMiraCal(ctx) { if (E && cal.activa) E.dibujarMiraCal(ctx); }
/** Marca con la puntería actual la puerta (o una pared suelta). Devuelve la distancia o null. */
export function tocarMarcar(esPuerta) {
  if (!cal.activa) return null;
  const d = marcar(aim.yaw, aim.pitch, OJO, esPuerta);
  cal.aviso = d === null ? 'cal.masAbajo' : esPuerta ? 'cal.puertaLista' : ''; if (d !== null) cal.marca = d;
  if (E) E.marcado(d !== null);
  return d;
}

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
    localStorage.setItem(CLAVE, JSON.stringify({ medidas: cuarto.medidas.map(({ yaw, d, puerta: p }) => ({ yaw, d, puerta: p })), puerta: cuarto.puerta, t: cuarto.t, sesion: idSesion() }));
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
  if (contorno.usa) { const p = K.pared(contorno.c, yaw); if (p !== null) return clamp(p, RADIO_MIN, RADIO_MAX); }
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
  const nueva = { yaw: wrap(yaw), d: dd, puerta: !!esPuerta, manual: true };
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

/**
 * Lo repasado pasa a ser el cuarto: los lados hallados son las paredes y el paso más ancho, la puerta (si el jugador no
 * marcó otra). Devuelve false si se repasó muy poco.
 */
export function usarContorno() {
  const c = K.analizar(contorno.c); contorno.n++;
  if (K.repasado(c) < 0.5) return false;
  const marcada = cuarto.anclado && cuarto.medidas.find((m) => m.puerta && m.manual);
  const M = c.lados.slice().sort((a, b) => b.largo - a.largo).slice(0, MAX_PAREDES).map((l) => ({ yaw: l.normal, d: clamp(l.d, RADIO_MIN, RADIO_MAX), puerta: false }));
  if (!M.length) { let n = 0, s = 0, x = 0, z = 0; for (let i = 0; i < K.SECTORES; i++) if (c.d[i]) { n++; s += c.d[i]; x += Math.sin(K.rumboDe(i)); z += Math.cos(K.rumboDe(i)); } M.push({ yaw: Math.atan2(x, z), d: clamp(s / n, RADIO_MIN, RADIO_MAX), puerta: false }); }
  const paso = c.pasos.filter((p) => p.ancho >= 0.45).sort((a, b) => b.ancho - a.ancho)[0];
  const pu = marcada || (paso ? { yaw: paso.centro, d: clamp(paso.d, RADIO_MIN, RADIO_MAX), puerta: true } : null);
  cuarto.puerta = pu ? pu.yaw : null; if (pu) M.push(pu);
  cuarto.medidas = M; cuarto.anclado = true; cuarto.t = Date.now(); contorno.usa = true; guardar();
  return true;
}
/** Empezar de cero a repasar. */
export function limpiarContorno() { contorno.c = K ? K.nuevo() : null; contorno.usa = false; contorno.n++; }

export function borrar() {
  limpiarContorno();
  cuarto.medidas = []; cuarto.puerta = null; cuarto.anclado = true; cuarto.t = 0;
  try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ }
}

export function paredesMedidas() { return cuarto.medidas.filter((m) => !m.puerta).length; }

/** Texto corto del estado para Ajustes. */
export function resumen() {
  if (!calibrado()) return t('cal.estado.no');
  if (!cuarto.anclado) return t('cal.estado.otra', { d: fmt(mediana()) });
  if (contorno.usa && contorno.c.muebles.length) return t('cal.estado.muebles', { n: paredesMedidas(), m: contorno.c.muebles.length });
  return t(puerta() !== null ? 'cal.estado.siPuerta' : 'cal.estado.si', { n: paredesMedidas() });
}

export function fmt(d) { const s = (Math.round(d * 10) / 10).toFixed(1); return getLang() === 'es' ? s.replace('.', ',') : s; }

leer();
