// Cuenta del jugador, derechos (Pase, paquetes, aspectos) y proveedores de compra.
//
//   1. getPlayer()/setNombre(): id anónimo local + nombre (el invitado de WhatsApp juega así).
//   2. Derechos: isPremium() (Pase vigente), todoDesbloqueado() (Pase o prueba de 3 días),
//      tieneVentaja(id, modo) (paquetes temporales; solo cuentan en Zombis), consumibles,
//      aspectos de arma (cosméticos: valen en todos los modos).
//   3. Proveedores de compra (los elige www/js/tienda.js):
//        'simulado' → demo web en localhost: pide confirmación "Compra de prueba — no se cobra nada";
//        'play'     → Google Play. Dos caminos: la app de Android (tienda-app.js, sin servidor) y la app
//                     abierta con Chrome o TWA (aquí, exige servidor);
//        'pronto'   → app sin cobro activado: la tienda se ve, pero dice "Disponible pronto" (no cobra);
//        'web'      → web pública: "Disponible en la app".
//
// Orden de una compra: pagar → comprobar (si hay servidor) → guardar en el celular → cerrar con Google
// (confirmar o gastar). Google devuelve el dinero de lo que nadie confirma en 3 días, y un paquete gastado
// antes de guardarse se perdería si el celular se apaga justo ahí. Lo que falle se repite al abrir la app.
//
// Seguridad: la copia local pinta la interfaz y sirve sin internet. Sin servidor, quien sepa modificar la
// app puede engañarla en su propio celular; no le cobra a nadie ni afecta a otros (ver docs/monetizacion.md).
//
// Aquí no hay precios: los da Google Play en la moneda del jugador. Los precios de referencia de la
// demo web viven solo en www/js/cobro-config.js (PRECIOS_REFERENCIA), igual que el catálogo y las reglas.
import * as Prueba from './prueba.js';
import { esDesarrollo } from './entorno.js';
import { COBRO, idsTienda, pase as productoPase } from './cobro-config.js';

const KEY_JUGADOR = 'sv.cuenta.v1';
const KEY_PASE = 'sv.pase.v1';
const KEY_TIENDA = 'sv.tienda.v1';
const KEY_AJUSTES = 'sv.ajustes.v1'; // nombre que ya guarda settings.js (solo lectura)
const HORA = 3600 * 1000;
const GRACIA_MS = COBRO.horasGracia * HORA, SIN_CONEXION_MS = COBRO.diasSinConexion * 24 * HORA;
const hora = () => Prueba.horaSegura();

// ---------- catálogo y reglas: vienen de www/js/cobro-config.js (el ÚNICO lugar para cambiarlos) ----------
// tipo: 'suscripcion' (el Pase; prepago o con renovación, según plan.renovable) | 'consumible' (se puede volver a
// comprar; se "consume" en Play) | 'permanente' (se compra una vez y queda).
// Los productos retirados (activo: false) siguen en CATALOGO para que quien ya los compró los
// conserve al restaurar; solo salen de ORDEN_TIENDA.
function entrada(p) {
  const e = { id: p.id, tipo: p.tipo, clave: p.clave, activo: p.activo === true };
  if (p.tipo === 'suscripcion') { e.periodo = p.plan.periodo; e.plan = p.plan.id; e.renovable = p.plan.renovable === true; }
  if (p.horas > 0) e.duracionMs = p.horas * HORA;
  if (p.cargas > 0) e.cargas = p.cargas;
  if (p.da && p.da.ventaja) e.ventaja = p.da.ventaja;
  if (p.da && p.da.contenido) e.contenido = Object.freeze({ ...p.da.contenido });
  if (p.da && p.da.aspecto) { e.cosmetico = true; e.colores = Object.freeze({ ...p.da.aspecto }); }
  if (p.da && p.da.sello) { e.cosmetico = true; e.sello = p.da.sello; }
  return Object.freeze(e);
}
export const CATALOGO = Object.freeze(Object.fromEntries(COBRO.productos.map((p) => [p.id, entrada(p)])));
export const ORDEN_TIENDA = Object.freeze(idsTienda());
export const ID_PASE = productoPase().id;

// Reglas de acceso. Modos: 'zombis' (solo y cooperativo), 'guerra' (versus) y 'poligono' (práctica).
// Las ventajas pagadas solo cuentan en Zombis; en Guerra, solo cosméticos (ver cobro-config.js).
export const REGLAS = COBRO.reglas;

export function esModoConVentajas(modo) { return REGLAS.ventajasEn.includes(modo); }

export const NOMBRE_MIN = 2;
export const NOMBRE_MAX = 16;

// ---------- almacenamiento (tolerante a modo privado / sin localStorage) ----------
function almacen() {
  try { return globalThis.localStorage || null; } catch (e) { return null; }
}
function leerJSON(k) {
  const s = almacen();
  if (!s) return null;
  try { const raw = s.getItem(k); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}
function escribirJSON(k, v) {
  const s = almacen();
  if (!s) return;
  try { s.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno o bloqueado */ }
}

// ---------- jugador ----------
function nuevoId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// Limpia el nombre: sin caracteres de control ni < > " ' ` (se muestra a otros jugadores),
// espacios colapsados, máximo NOMBRE_MAX caracteres. Devuelve '' si no es válido.
export function limpiarNombre(n) {
  let s = String(n == null ? '' : n)
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f<>"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  s = Array.from(s).slice(0, NOMBRE_MAX).join('').trim();
  return Array.from(s).length >= NOMBRE_MIN ? s : '';
}

let jugador = null;

function cargarJugador() {
  const g = leerJSON(KEY_JUGADOR);
  const ok = g && typeof g.id === 'string' && g.id.length >= 8;
  jugador = {
    id: ok ? g.id : nuevoId(),
    nombre: ok ? limpiarNombre(g.nombre) : '',
    proveedor: ok && g.proveedor === 'google' ? 'google' : 'local',
  };
  if (!jugador.nombre) {
    const a = leerJSON(KEY_AJUSTES);
    if (a && a.nombre) jugador.nombre = limpiarNombre(a.nombre);
  }
  if (!ok) escribirJSON(KEY_JUGADOR, jugador);
  return jugador;
}

// { id, nombre, proveedor: 'local' | 'google' }. El id es anónimo, nace en el dispositivo y no
// identifica a la persona. Con Google Sign-In se cambiará por el uid de Firebase (TODO abajo).
export function getPlayer() {
  if (!jugador) cargarJugador();
  return { id: jugador.id, nombre: jugador.nombre, proveedor: jugador.proveedor };
}

// Guarda el nombre si es válido. Devuelve el nombre guardado o '' si se rechazó.
export function setNombre(n) {
  if (!jugador) cargarJugador();
  const limpio = limpiarNombre(n);
  if (!limpio) return '';
  jugador.nombre = limpio;
  escribirJSON(KEY_JUGADOR, jugador);
  return limpio;
}


// ---------- Pase (derecho premium) ----------
const oyentes = new Set();

function esLocalDev() {
  if (typeof __PUBLICADO__ !== 'undefined') return false; // en el juego construido esto desaparece del código
  try { return esDesarrollo() && /[?&]premium=1(?:&|$)/.test(globalThis.location.search || ''); } catch (e) { return false; }
}

function paseVigente(p, ahora) {
  if (!p || p.activo !== true) return false;
  if (typeof __PUBLICADO__ !== 'undefined' && p.fuente !== 'play') return false; // un Pase de la demo, o escrito a mano, no vale en el juego publicado
  if (p.ausente > 0 && ahora - p.ausente >= GRACIA_MS) return false; // Google dejó de listarlo: venció o se reembolsó
  // Sin servidor no hay fecha: vale mientras Google lo liste, y hay que poder preguntarle cada cierto tiempo.
  if (p.expira == null) return p.fuente !== 'play' || ahora - (p.revisado || 0) <= SIN_CONEXION_MS;
  const t = typeof p.expira === 'number' ? p.expira : Date.parse(p.expira);
  return Number.isFinite(t) && t > ahora;
}

// true si hay un Pase vigente en caché, o en desarrollo con ?premium=1 en localhost (http).
export function isPremium(ahora = hora()) {
  if (esLocalDev()) return true;
  return paseVigente(leerJSON(KEY_PASE), ahora);
}

/** Todo desbloqueado: Pase vigente, o la prueba de 3 días no ha terminado (aún sin empezar o en curso). */
export function todoDesbloqueado(ahora = hora()) {
  return sinCobro() || isPremium(ahora) || Prueba.estado(ahora) !== 'terminada';
}
/** true mientras el cobro sea simulado y cobro-config pida todo abierto (abiertoSinCobro): sin Pase ni prueba. */
let sinCobroPrueba = null;
export function sinCobro() { return sinCobroPrueba !== null ? sinCobroPrueba : COBRO.proveedor === 'simulado' && COBRO.abiertoSinCobro === true; }
/** Solo pruebas: fuerza sinCobro() (null = lo que diga cobro-config). Las pruebas del Pase lo apagan. */
export function _sinCobroParaPruebas(v) { sinCobroPrueba = v === null || v === undefined ? null : !!v; }

// Detalle del Pase en caché: { activo, plan, expira, fuente } o null.
export function getPase() {
  const p = leerJSON(KEY_PASE);
  return p && typeof p === 'object' ? { ...p } : null;
}

// Suscribe fn(premium:boolean, pase): cuando cambia el Pase, un paquete, un consumible o un aspecto.
// Devuelve una función para darse de baja.
export function onEntitlementChange(fn) {
  if (typeof fn !== 'function') return () => {};
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

// Lo llama SOLO el código del proveedor de pagos tras una compra verificada.
// pase = { activo, plan, expira (ms o ISO; null = sin fecha conocida), fuente, token } o null para borrar.
export function aplicarPase(pase, momento = hora()) {
  const antes = isPremium(momento), previo = getPase();
  if (pase == null) {
    const s = almacen();
    try { if (s) s.removeItem(KEY_PASE); } catch (e) { /* nada */ }
  } else {
    escribirJSON(KEY_PASE, {
      activo: pase.activo === true,
      plan: typeof pase.plan === 'string' ? pase.plan : null,
      expira: pase.expira == null ? null : pase.expira,
      fuente: typeof pase.fuente === 'string' ? pase.fuente : 'desconocida',
      token: typeof pase.token === 'string' ? pase.token : null,
      revisado: momento, ausente: 0,
    });
  }
  const ahora = isPremium(momento), p = getPase();
  if (ahora !== antes || (previo && p && (previo.expira !== p.expira || (previo.token || null) !== p.token))) avisar();
  return ahora;
}

function avisar() {
  const p = getPase(), prem = isPremium();
  for (const fn of Array.from(oyentes)) {
    try { fn(prem, p); } catch (e) { /* un oyente roto no tumba a los demás */ }
  }
}

// ---------- paquetes, consumibles y aspectos (caché local) ----------
// { activos: { municionInfinita: hastaMs }, consumibles: { kit: cargas }, aspectos: [ids comprados, también los sellos],
//   aspecto: id|null (el de las armas), sello: id|null (el de victoria),
//   entregados: [tokens de consumibles ya dados], ausentes: { id de aspecto: desde cuándo Google no lo lista } }
function tienda(d = leerJSON(KEY_TIENDA)) {
  if (!d || typeof d !== 'object') d = {};
  const activos = {}, consumibles = {};
  if (d.activos && typeof d.activos === 'object') for (const [k, v] of Object.entries(d.activos)) if (Number.isFinite(v)) activos[k] = v;
  if (d.consumibles && typeof d.consumibles === 'object') for (const [k, v] of Object.entries(d.consumibles)) if (Number.isInteger(v) && v > 0) consumibles[k] = v;
  const aspectos = Array.isArray(d.aspectos) ? d.aspectos.filter((x) => CATALOGO[x] && CATALOGO[x].cosmetico) : [];
  const aspecto = aspectos.includes(d.aspecto) && CATALOGO[d.aspecto].colores ? d.aspecto : null;
  const sello = aspectos.includes(d.sello) && CATALOGO[d.sello].sello ? d.sello : null;
  const entregados = Array.isArray(d.entregados) ? d.entregados.filter((x) => typeof x === 'string').slice(-60) : [];
  const ausentes = {};
  if (d.ausentes && typeof d.ausentes === 'object') for (const x of aspectos) if (d.ausentes[x] > 0) ausentes[x] = d.ausentes[x];
  return { activos, consumibles, aspectos, aspecto, sello, entregados, ausentes };
}
function guardarTienda(s) { escribirJSON(KEY_TIENDA, s); avisar(); }

/** Paquetes temporales vigentes: [{ ventaja, hasta, restanteMs }]. */
export function activos(ahora = hora()) {
  const s = tienda();
  return Object.entries(s.activos).filter(([, h]) => h > ahora).map(([ventaja, hasta]) => ({ ventaja, hasta, restanteMs: hasta - ahora }));
}

/** { kit: cargas } */
export function consumibles() { return { ...tienda().consumibles }; }

/** ¿La ventaja vale en este modo ahora? Las ventajas pagadas solo cuentan en Zombis. */
export function tieneVentaja(id, modo, ahora = hora()) {
  if (!esModoConVentajas(modo)) return false;
  const s = tienda();
  if (Number.isFinite(s.activos[id]) && s.activos[id] > ahora) return true;
  return (s.consumibles[id] | 0) > 0;
}

/** Gasta una carga de un consumible (solo en modos con ventajas). Devuelve true si la gastó. */
export function gastarConsumible(id, modo) {
  if (!esModoConVentajas(modo)) return false;
  const s = tienda();
  if ((s.consumibles[id] | 0) <= 0) return false;
  s.consumibles[id] -= 1;
  if (s.consumibles[id] <= 0) delete s.consumibles[id];
  guardarTienda(s);
  return true;
}

/** Aspectos comprados y el que está puesto. */
export function aspectos() { const s = tienda(); return { comprados: s.aspectos.slice(), puesto: s.aspecto }; }
export function ponerAspecto(id) {
  const s = tienda();
  if (id !== null && (!s.aspectos.includes(id) || !CATALOGO[id].colores)) return false;
  s.aspecto = id; guardarTienda(s); return true;
}
// Sello de victoria (modos/sello.js): la animación que ve tu rival cuando le ganas. Solo se ve, no da ventaja.
// 'cerco' es de todos; los demás se compran. El orden no se cambia: el duelo que espera guarda el número en el enlace.
export const SELLOS = Object.freeze(['cerco', 'sirena', 'cuarentena', 'garra']);
// El sello del mes no se vende: se gana con las misiones (carrera/). Su id dice el mes y el metal: 'mes12.2' = diciembre, plata.
const SELLO_MES = /^mes(0[1-9]|1[0-2])\.[1-3]$/, KEY_SELLO_MES = 'sv.sello.mes.v1';
export function esSelloMes(id) { return typeof id === 'string' && SELLO_MES.test(id); }
export function selloValido(id) { return SELLOS.includes(id) || esSelloMes(id) ? id : 'cerco'; }
/** El sello que llevo puesto: uno comprado, el del mes o, si no hay, 'cerco'. */
export function selloPuesto() { const s = tienda(), g = s.sello ? '' : leerJSON(KEY_SELLO_MES); return s.sello ? selloValido(CATALOGO[s.sello].sello) : selloValido(g); }
/** Lo guardado: null si nunca se ha puesto uno, '' si se lo quitó. */
export function selloMes() { const g = leerJSON(KEY_SELLO_MES); return g === '' || esSelloMes(g) ? g : null; }
/** Se pone el sello del mes en lugar del comprado, que se puede volver a poner cuando quiera. '' se lo quita. */
export function ponerSelloMes(id) { if (id && !esSelloMes(id)) return false; if (id) ponerSello(null); escribirJSON(KEY_SELLO_MES, id || ''); avisar(); return true; }
/** Id del producto del sello puesto, o null. */
export function selloComprado() { return tienda().sello; }
export function ponerSello(id) {
  const s = tienda();
  if (id !== null && (!s.aspectos.includes(id) || !CATALOGO[id].sello)) return false;
  s.sello = id; guardarTienda(s); return true;
}
/** Colores del aspecto puesto ({ cuerpo, detalle }) o null. Cosmético: vale en todos los modos. */
export function aspectoArma(modo) {
  if (modo && !REGLAS.cosmeticosEn.includes(modo)) return null;
  const s = tienda();
  return s.aspecto ? { id: s.aspecto, ...CATALOGO[s.aspecto].colores } : null;
}

/**
 * Entrega lo comprado y lo guarda. info: { expira (ms, Pase), fuente, token }. Un consumible con el mismo
 * token se entrega una sola vez, aunque Google lo vuelva a listar porque no alcanzó a gastarse.
 */
export function otorgar(id, info = {}, ahora = hora()) {
  const p = CATALOGO[id];
  if (!p || !Object.prototype.hasOwnProperty.call(CATALOGO, id)) return false;
  if (p.tipo === 'suscripcion') {
    aplicarPase({ activo: true, plan: id, expira: info.expira == null ? null : info.expira, fuente: info.fuente || 'desconocida', token: info.token }, ahora);
    return true;
  }
  const s = tienda();
  if (p.tipo === 'consumible' && info.token) {
    if (s.entregados.includes(info.token)) return false;
    s.entregados.push(info.token);
  }
  delete s.ausentes[id];
  if (p.duracionMs) {
    // Comprar otra vez suma 24 h más desde donde iba (no se pierden horas).
    s.activos[p.ventaja] = Math.max(ahora, s.activos[p.ventaja] || 0) + p.duracionMs;
  } else if (p.cargas) {
    s.consumibles[p.ventaja] = (s.consumibles[p.ventaja] | 0) + p.cargas;
  } else if (p.cosmetico) {
    if (!s.aspectos.includes(id)) s.aspectos.push(id);
    if (p.sello) { if (!s.sello) s.sello = id; } else if (!s.aspecto) s.aspecto = id;
  }
  guardarTienda(s);
  return true;
}

// ---------- qué está bloqueado ----------
/**
 * null si se puede usar; 'pase' si hace falta el Pase. modo: 'zombis' | 'guerra' | 'poligono'.
 * salaAjena: juega en la sala de un amigo (lleva al menos las armas del invitado de la web).
 */
export function bloqueoArma(def, modo, ahora = hora(), salaAjena = false) {
  if (!def) return null;
  if (REGLAS.armasLibresEn.includes(modo)) return null;
  if (todoDesbloqueado(ahora)) return null;
  if (salaAjena && REGLAS.armasSalaAjena.includes(def.id)) return null;
  return REGLAS.armasGratis.includes(def.id) ? null : 'pase';
}
export function escenarioPermitido(id, ahora = hora()) {
  return REGLAS.escenariosGratis.includes(id) || todoDesbloqueado(ahora);
}
/** ¿Puede jugar este modo por su cuenta? Unirse por invitación siempre es gratis. */
export function modoPermitido(id, ahora = hora()) {
  return REGLAS.modosGratis.includes(id) || (id === 'guerra' && REGLAS.guerraGratisHasta >= 2) || todoDesbloqueado(ahora);
}
/** De cuántos jugadores puede CREAR una sala ahora mismo (0 = ninguna). modo: 'zombis' | 'guerra'. */
export function maximoSala(modo = 'zombis', ahora = hora()) {
  if (todoDesbloqueado(ahora)) return 8;
  if (modo === 'guerra') return REGLAS.guerraGratisHasta >= 2 ? Math.min(8, REGLAS.guerraGratisHasta) : 0;
  return REGLAS.crearSalaGratis === true ? 8 : 0;
}
/** ¿Puede CREAR salas? Tras la prueba vienen con el Pase, menos el duelo de Guerra (guerraGratisHasta). */
export function salaPermitida(ahora = hora(), modo = 'zombis', jugadores = 2) { return maximoSala(modo, ahora) >= jugadores; }

// ---------- proveedores de compra ----------
const NO_CONFIG = Object.freeze({ ok: false, reason: 'no-configurado' });
const proveedores = { pagos: null, auth: null };

export function estadoProveedores() {
  return { pagos: proveedores.pagos ? proveedores.pagos.nombre : null, auth: proveedores.auth ? proveedores.auth.nombre : null };
}
export function proveedorPagos() { return proveedores.pagos; }
/** Lo llama www/js/tienda.js al detectar dónde corre el juego. null = sin proveedor. */
export function usarProveedorPagos(p) { proveedores.pagos = p || null; }

/** Meses de un periodo de Google: 'P1Y' = 12, 'P3M' = 3. */
export function mesesDe(periodo) { const m = /^P(\d+)([YM])$/.exec(periodo || ''); return m ? m[1] * (m[2] === 'Y' ? 12 : 1) : 0; }
function sumarMeses(ms, n) {
  const d = new Date(ms);
  const dia = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + n);
  if (d.getUTCDate() < dia) d.setUTCDate(0); // 31 nov → 30 nov
  return d.getTime();
}

/**
 * Compras de prueba para la demo: NO cobra nada. confirmar(producto) debe mostrar al jugador
 * "Compra de prueba — no se cobra nada" y devolver true/false.
 */
export function crearProveedorSimulado({ confirmar, ahora = () => Date.now() } = {}) {
  if (typeof __PUBLICADO__ !== 'undefined') return crearProveedorWeb(); // aunque alguien la llame: en el juego construido no hay demo
  return {
    nombre: 'simulado', puedeComprar: true, simulado: true,
    async precios() { return new Map(); }, // la tienda usa los precios de referencia
    async comprar(id) {
      const p = CATALOGO[id];
      const ok = typeof confirmar === 'function' ? await confirmar(p) : false;
      if (!ok) return { ok: false, reason: 'cancelado' };
      const info = { fuente: 'simulado' };
      if (p.tipo === 'suscripcion') { // comprarlo otra vez suma otro periodo al final, como hace Google
        const t = ahora(), v = getPase();
        info.expira = sumarMeses(paseVigente(v, t) && v.expira > t ? v.expira : t, mesesDe(p.periodo));
      }
      return { ok: true, info };
    },
    async restaurar() { return { ok: true, restaurados: [] }; },
  };
}

/**
 * App sin compras por ahora (sin cobros falsos). motivo 'pronto': el cobro no está activado;
 * 'sin-conexion': está activado, pero Google Play no respondió.
 */
export function crearProveedorPronto(motivo = 'pronto') {
  return {
    nombre: 'pronto', puedeComprar: false, motivo,
    async precios() { return new Map(); },
    async comprar() { return { ok: false, reason: motivo }; },
    async restaurar() { return { ok: false, reason: motivo }; },
  };
}

/** Web pública: se compra en la app de Google Play. */
export function crearProveedorWeb() {
  return {
    nombre: 'web', puedeComprar: false, motivo: 'app',
    async precios() { return new Map(); },
    async comprar() { return { ok: false, reason: 'en-app' }; },
    async restaurar() { return { ok: false, reason: 'en-app' }; },
  };
}

export const PLAY_BILLING = 'https://play.google.com/billing';

/**
 * Google Play Billing dentro de la TWA (Chrome 101+), con la Digital Goods API y Payment Request:
 * https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing
 * Especificación: https://wicg.github.io/digital-goods
 *
 * svc: el objeto de window.getDigitalGoodsService(PLAY_BILLING).
 * verificar({ itemId, purchaseToken, tipo }) → { ok, expira?, razon? }: llama al servidor propio, que
 *   valida el token con la Google Play Developer API (purchases.products / subscriptionsv2) y hace
 *   el acknowledge. Sin verificador no se abre el cobro: Google reembolsa lo no confirmado en 3 días.
 */
export function crearProveedorPlay(svc, { verificar = null, PaymentRequestCtor = globalThis.PaymentRequest } = {}) {
  const tipoDe = (id) => (CATALOGO[id] ? CATALOGO[id].tipo : null);
  return {
    nombre: 'play', camino: 'chrome', puedeComprar: !!verificar, motivo: verificar ? null : 'sin-servidor',
    // Precio local tal como lo da Play (moneda del jugador, impuestos según su país). Nada se convierte aquí.
    async precios(ids) {
      const lista = await svc.getDetails(ids);
      const m = new Map();
      for (const it of lista || []) {
        if (!it || !it.price) continue;
        m.set(it.itemId, {
          valor: Number(it.price.value), moneda: String(it.price.currency || ''),
          titulo: it.title || '', periodo: it.subscriptionPeriod || null,
          pruebaGratis: it.freeTrialPeriod || null, fuente: 'play',
        });
      }
      return m;
    },
    async comprar(id) {
      if (!verificar) return { ok: false, reason: 'sin-servidor' };
      if (typeof PaymentRequestCtor !== 'function') return { ok: false, reason: 'no-disponible' };
      let resp;
      try {
        const req = new PaymentRequestCtor(
          [{ supportedMethods: PLAY_BILLING, data: { sku: id } }],
          // total es obligatorio en la API, pero Play lo ignora: el precio lo pone Play.
          { total: { label: 'Total', amount: { currency: 'USD', value: '0' } } },
        );
        resp = await req.show();
      } catch (e) {
        return { ok: false, reason: e && e.name === 'AbortError' ? 'cancelado' : 'error' };
      }
      const purchaseToken = resp && resp.details && resp.details.purchaseToken;
      let v = { ok: false };
      try { v = purchaseToken ? await verificar({ itemId: id, purchaseToken, tipo: tipoDe(id) }) : v; } catch (e) { v = { ok: false }; }
      if (v && !v.ok && v.razon === 'sin-conexion') {
        // Ya pagó y no pudimos preguntarle al servidor: no se le pide pagar otra vez. Se entrega al abrir la app.
        try { await resp.complete('unknown'); } catch (e) { /* nada */ }
        return { ok: false, reason: 'por-comprobar' };
      }
      if (v && !v.ok && v.razon === 'pendiente') {
        // Pago en proceso (efectivo, PSE…): no se entrega nada hasta que Google lo apruebe; el
        // servidor lo confirma después y «Restaurar compras» (o el siguiente arranque) lo entrega.
        try { await resp.complete('unknown'); } catch (e) { /* nada */ }
        return { ok: false, reason: 'pendiente' };
      }
      if (!v || !v.ok) {
        try { await resp.complete('fail'); } catch (e) { /* nada */ }
        return { ok: false, reason: 'verificacion' };
      }
      try { await resp.complete('success'); } catch (e) { /* nada */ }
      return { ok: true, info: { fuente: 'play', token: purchaseToken, expira: v.expira == null ? null : v.expira } };
    },
    // Compras que el jugador ya tiene (Pase activo, aspectos, consumibles sin gastar).
    async restaurar({ entregado = () => false } = {}) {
      if (!verificar) return { ok: false, reason: 'sin-servidor' };
      const lista = await svc.listPurchases();
      const restaurados = [], presentes = [];
      let pendientes = 0;
      for (const p of lista || []) {
        if (!p || !tipoDe(p.itemId)) continue;
        let v = null;
        if (entregado(p.purchaseToken)) v = { ok: true };
        else { try { v = await verificar({ itemId: p.itemId, purchaseToken: p.purchaseToken, tipo: tipoDe(p.itemId) }); } catch (e) { v = { ok: false, razon: 'sin-conexion' }; } }
        if (v && v.razon === 'pendiente') { pendientes++; continue; }
        if (v && (v.ok || v.razon === 'sin-conexion')) presentes.push(p.itemId);
        if (!v || !v.ok) continue;
        restaurados.push({ id: p.itemId, info: { fuente: 'play', token: p.purchaseToken, expira: v.expira == null ? null : v.expira } });
      }
      return { ok: true, restaurados, presentes, pendientes };
    },
    // Confirmar es del servidor: esta API no lo permite. Aquí solo se gastan los consumibles.
    async cerrar(id, token) { if (tipoDe(id) === 'consumible') await svc.consume(token); },
  };
}

// Un paquete gastado no se puede volver a pedir a Google: antes de gastarlo tiene que estar en el disco.
// localStorage solo no alcanza (Chrome lo baja al disco segundos después), así que se deja copia en IndexedDB.
async function asegurarPaquete(token) {
  const s = tienda();
  if (!s.entregados.includes(token)) return false; // no se pudo guardar: sin gastar, Google lo sigue listando
  await Prueba.asegurarCopia(KEY_TIENDA, s);
  return true;
}
// Si la app murió antes de que el localStorage llegara al disco, la copia tiene un comprobante que aquí falta.
async function recuperarPaquetes() {
  const c = await Prueba.leerCopia(KEY_TIENDA);
  if (!c || !Array.isArray(c.entregados)) return;
  const s = tienda();
  if (c.entregados.some((x) => !s.entregados.includes(x))) guardarTienda(tienda(c));
}

// Confirma o gasta en Google lo que ya quedó guardado. Si falla, se repite en la próxima restauración.
async function cerrar(prov, id, token) {
  if (!token || typeof prov.cerrar !== 'function') return;
  if (CATALOGO[id].tipo === 'consumible' && !(await asegurarPaquete(token))) return;
  try { await prov.cerrar(id, token); } catch (e) { /* sin red: Google lo sigue listando */ }
}

/** Compra un producto del catálogo con el proveedor actual y entrega lo comprado. */
export async function purchase(id) {
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(CATALOGO, id)) return { ok: false, reason: 'producto-desconocido' };
  const prov = proveedores.pagos;
  if (!prov) return { ...NO_CONFIG };
  let r;
  try { r = await prov.comprar(id); } catch (e) { r = { ok: false, reason: 'error' }; }
  if (r && r.reason === 'ya-lo-tienes') { // comprado antes y sin entregar aquí: se recupera, no se cobra otra vez
    const x = await restore();
    if (x.ok && x.ids.includes(id)) return { ok: true, id };
    // Ya se había entregado, pero Google no alcanzó a gastarlo: al restaurar se gastó. Ahora sí se puede comprar.
    if (x.ok && CATALOGO[id].tipo === 'consumible') { try { r = await prov.comprar(id); } catch (e) { r = { ok: false, reason: 'error' }; } }
  }
  if (!r || !r.ok) return { ok: false, reason: (r && r.reason) || 'error' };
  const info = r.info || {};
  if (info.fuente === 'play') Prueba.anclar();
  otorgar(id, info);
  await cerrar(prov, id, info.token);
  return { ok: true, id };
}

let restaurando = null;
/**
 * Pregunta qué tiene esta cuenta y lo entrega (reinstalación, celular nuevo, pago aprobado después…).
 * Se llama sola al abrir la app y con «Restaurar compras».
 * { ok, n, ids, nuevos (lo que no tenía en este celular), pendientes }.
 */
export function restore() {
  if (!proveedores.pagos) return Promise.resolve({ ...NO_CONFIG });
  if (!restaurando) restaurando = hacerRestore(proveedores.pagos).finally(() => { restaurando = null; });
  return restaurando;
}
async function hacerRestore(prov) {
  await recuperarPaquetes();
  const dados = new Set(tienda().entregados);
  let r;
  try { r = await prov.restaurar({ entregado: (x) => dados.has(x) }); } catch (e) { r = { ok: false, reason: 'error' }; }
  if (!r || !r.ok) return { ok: false, reason: (r && r.reason) || 'error' };
  const ids = [], habia = new Set(aspectos().comprados);
  if (isPremium()) habia.add(getPase() && getPase().plan);
  let nuevos = 0;
  for (const x of r.restaurados || []) {
    const info = x.info || {};
    if (otorgar(x.id, info)) { ids.push(x.id); if (!habia.has(x.id)) nuevos++; }
    await cerrar(prov, x.id, info.token);
  }
  let enLinea = true;
  try { enLinea = !globalThis.navigator || globalThis.navigator.onLine !== false; } catch (e) { /* nada */ }
  if (r.presentes && enLinea) revisarAusentes(new Set(r.presentes));
  return { ok: true, n: ids.length, ids, nuevos, pendientes: r.pendientes || 0 };
}

// Lo que Google dejó de listar se quita tras COBRO.horasGracia. Lo de la demo se quita ya: no es una compra.
function revisarAusentes(presentes, ahora = hora()) {
  const p = getPase();
  if (p && !presentes.has(p.plan)) {
    if (p.fuente !== 'play') aplicarPase(null);
    else if (!(p.ausente > 0)) escribirJSON(KEY_PASE, { ...p, ausente: ahora });
    else if (ahora - p.ausente >= GRACIA_MS) { aplicarPase(null); avisar(); }
  }
  const s = tienda();
  let cambio = false;
  for (const id of s.aspectos.slice()) {
    if (presentes.has(id)) continue;
    if (!s.ausentes[id]) { s.ausentes[id] = ahora; cambio = true; continue; }
    if (ahora - s.ausentes[id] < GRACIA_MS) continue;
    s.aspectos = s.aspectos.filter((x) => x !== id);
    delete s.ausentes[id];
    if (s.aspecto === id) s.aspecto = null;
    if (s.sello === id) s.sello = null;
    cambio = true;
  }
  if (cambio) guardarTienda(s);
}

// Inicio de sesión opcional con Google (para guardar progreso entre dispositivos).
export async function signInWithGoogle() {
  if (!proveedores.auth) return { ...NO_CONFIG };
  // TODO(Firebase Auth): ver docs/autenticacion.md. No guardar correo ni foto: solo uid y nombre.
  return { ...NO_CONFIG };
}

// Solo para pruebas: olvida la copia en memoria y vuelve a leer del almacenamiento.
export function _reiniciarParaPruebas() {
  jugador = null;
  oyentes.clear();
  proveedores.pagos = null; restaurando = null;
  Prueba._reiniciarParaPruebas();
}
