// Cuenta del jugador, derechos (Pase, paquetes, aspectos) y proveedores de compra.
//
//   1. getPlayer()/setNombre(): id anónimo local + nombre (el invitado de WhatsApp juega así).
//   2. Derechos: isPremium() (Pase vigente), todoDesbloqueado() (Pase o prueba de 3 días),
//      tieneVentaja(id, modo) (paquetes temporales; solo cuentan en Zombis), consumibles,
//      aspectos de arma (cosméticos: valen en todos los modos).
//   3. Proveedores de compra (los elige www/js/tienda.js):
//        'simulado' → demo web en localhost: pide confirmación "Compra de prueba — no se cobra nada";
//        'play'     → TWA con Google Play Billing (Digital Goods API + Payment Request);
//        'pronto'   → app Capacitor: la tienda se ve, pero dice "Disponible pronto" (no cobra);
//        'web'      → web pública: "Disponible en la app".
//
// Seguridad: la caché local solo sirve para pintar la interfaz. En Play la fuente de verdad es el
// servidor que verifica cada compra con la Google Play Developer API (ver docs/monetizacion.md).
// Sin ese servidor el proveedor 'play' NO abre el cobro, porque Google reembolsa las compras que
// no se confirman (acknowledge) en 3 días.
//
// Aquí no hay precios: los da Google Play en la moneda del jugador. Los precios de referencia de la
// demo web viven solo en www/js/tienda.js (PRECIOS_REFERENCIA).
import * as Prueba from './prueba.js';

const KEY_JUGADOR = 'sv.cuenta.v1';
const KEY_PASE = 'sv.pase.v1';
const KEY_TIENDA = 'sv.tienda.v1';
const KEY_AJUSTES = 'sv.ajustes.v1'; // nombre que ya guarda settings.js (solo lectura)
const HORA = 3600 * 1000;

// ---------- catálogo (sin precios). Los ids son los de Play Console. ----------
// tipo: 'suscripcion' (se renueva hasta cancelar en Play) | 'consumible' (se puede volver a
// comprar; se "consume" en Play) | 'permanente' (se compra una vez y queda).
export const CATALOGO = Object.freeze({
  pase_3m: Object.freeze({ id: 'pase_3m', tipo: 'suscripcion', periodo: 'P3M', clave: 'pase' }),
  municion_24h: Object.freeze({ id: 'municion_24h', tipo: 'consumible', duracionMs: 24 * HORA, ventaja: 'municionInfinita', clave: 'municion' }),
  kit_supervivencia: Object.freeze({
    id: 'kit_supervivencia', tipo: 'consumible', cargas: 3, ventaja: 'kit', clave: 'kit',
    contenido: Object.freeze({ vendas: 2, botiquines: 1, granadas: 2 }),
  }),
  skin_oxido: Object.freeze({ id: 'skin_oxido', tipo: 'permanente', cosmetico: true, clave: 'skinOxido', colores: Object.freeze({ cuerpo: '#7a4a2a', detalle: '#c46a2e' }) }),
  skin_camuflaje: Object.freeze({ id: 'skin_camuflaje', tipo: 'permanente', cosmetico: true, clave: 'skinCamuflaje', colores: Object.freeze({ cuerpo: '#4b5a3a', detalle: '#8a8a5c' }) }),
  skin_oro: Object.freeze({ id: 'skin_oro', tipo: 'permanente', cosmetico: true, clave: 'skinOro', colores: Object.freeze({ cuerpo: '#b8902c', detalle: '#f2d16b' }) }),
});
export const ORDEN_TIENDA = Object.freeze(['pase_3m', 'municion_24h', 'kit_supervivencia', 'skin_oxido', 'skin_camuflaje', 'skin_oro']);

// ---------- reglas de acceso (UN solo lugar para cambiarlas) ----------
// Modos: 'zombis' (solo y cooperativo), 'guerra' (versus) y 'poligono' (práctica).
export const REGLAS = Object.freeze({
  // Las ventajas pagadas (munición ilimitada, kit) solo cuentan en estos modos. En Guerra, nada
  // que dé ventaja: solo cosméticos.
  ventajasEn: Object.freeze(['zombis']),
  cosmeticosEn: Object.freeze(['zombis', 'guerra', 'poligono']),
  // Tras la prueba y sin Pase, en Zombis solo estas armas.
  armasGratis: Object.freeze(['pistola']),
  // En estos modos el Pase no bloquea armas: el Polígono es gratis siempre y en Guerra todos los
  // de la sala usan el mismo arsenal (el que paga no le gana al que no paga).
  armasLibresEn: Object.freeze(['poligono', 'guerra']),
  // Escenarios que siguen gratis tras la prueba.
  escenariosGratis: Object.freeze(['apagon', 'niebla']),
  // Modos que se pueden CREAR gratis tras la prueba. Unirse a una sala por invitación: siempre.
  modosGratis: Object.freeze(['zombis', 'zonas', 'poligono']),
});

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
  try {
    const l = globalThis.location;
    if (!l) return false;
    const local = l.hostname === 'localhost' || l.hostname === '127.0.0.1';
    return local && l.protocol === 'http:' && /[?&]premium=1(?:&|$)/.test(l.search || '');
  } catch (e) { return false; }
}

function paseVigente(p, ahora) {
  if (!p || p.activo !== true) return false;
  if (p.expira == null) return true; // compra única sin vencimiento
  const t = typeof p.expira === 'number' ? p.expira : Date.parse(p.expira);
  return Number.isFinite(t) && t > ahora;
}

// true si hay un Pase vigente en caché, o en desarrollo con ?premium=1 en localhost (http).
export function isPremium(ahora = Date.now()) {
  if (esLocalDev()) return true;
  return paseVigente(leerJSON(KEY_PASE), ahora);
}

/** Todo desbloqueado: Pase vigente, o la prueba de 3 días no ha terminado (aún sin empezar o en curso). */
export function todoDesbloqueado(ahora = Date.now()) {
  return isPremium(ahora) || Prueba.estado(ahora) !== 'terminada';
}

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
// pase = { activo, plan, expira (ms o ISO, null si no vence), fuente } o null para borrar.
export function aplicarPase(pase) {
  const antes = isPremium();
  if (pase == null) {
    const s = almacen();
    try { if (s) s.removeItem(KEY_PASE); } catch (e) { /* nada */ }
  } else {
    escribirJSON(KEY_PASE, {
      activo: pase.activo === true,
      plan: typeof pase.plan === 'string' ? pase.plan : null,
      expira: pase.expira == null ? null : pase.expira,
      fuente: typeof pase.fuente === 'string' ? pase.fuente : 'desconocida',
      revisado: Date.now(),
    });
  }
  const ahora = isPremium();
  if (ahora !== antes) avisar();
  return ahora;
}

function avisar() {
  const p = getPase(), prem = isPremium();
  for (const fn of Array.from(oyentes)) {
    try { fn(prem, p); } catch (e) { /* un oyente roto no tumba a los demás */ }
  }
}

// ---------- paquetes, consumibles y aspectos (caché local) ----------
// { activos: { municionInfinita: hastaMs }, consumibles: { kit: cargas }, aspectos: [ids], aspecto: id|null }
function tienda() {
  const d = leerJSON(KEY_TIENDA) || {};
  const activos = {}, consumibles = {};
  if (d.activos && typeof d.activos === 'object') for (const [k, v] of Object.entries(d.activos)) if (Number.isFinite(v)) activos[k] = v;
  if (d.consumibles && typeof d.consumibles === 'object') for (const [k, v] of Object.entries(d.consumibles)) if (Number.isInteger(v) && v > 0) consumibles[k] = v;
  const aspectos = Array.isArray(d.aspectos) ? d.aspectos.filter((x) => CATALOGO[x] && CATALOGO[x].cosmetico) : [];
  const aspecto = aspectos.includes(d.aspecto) ? d.aspecto : null;
  return { activos, consumibles, aspectos, aspecto };
}
function guardarTienda(s) { escribirJSON(KEY_TIENDA, s); avisar(); }

/** Paquetes temporales vigentes: [{ ventaja, hasta, restanteMs }]. */
export function activos(ahora = Date.now()) {
  const s = tienda();
  return Object.entries(s.activos).filter(([, h]) => h > ahora).map(([ventaja, hasta]) => ({ ventaja, hasta, restanteMs: hasta - ahora }));
}

/** { kit: cargas } */
export function consumibles() { return { ...tienda().consumibles }; }

/** ¿La ventaja vale en este modo ahora? Las ventajas pagadas solo cuentan en Zombis. */
export function tieneVentaja(id, modo, ahora = Date.now()) {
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
  if (id !== null && !s.aspectos.includes(id)) return false;
  s.aspecto = id; guardarTienda(s); return true;
}
/** Colores del aspecto puesto ({ cuerpo, detalle }) o null. Cosmético: vale en todos los modos. */
export function aspectoArma(modo) {
  if (modo && !REGLAS.cosmeticosEn.includes(modo)) return null;
  const s = tienda();
  return s.aspecto ? { id: s.aspecto, ...CATALOGO[s.aspecto].colores } : null;
}

/** Entrega lo comprado. info: { expira (ms, Pase), fuente }. Lo llaman los proveedores. */
export function otorgar(id, info = {}, ahora = Date.now()) {
  const p = CATALOGO[id];
  if (!p || !Object.prototype.hasOwnProperty.call(CATALOGO, id)) return false;
  if (p.tipo === 'suscripcion') {
    aplicarPase({ activo: true, plan: id, expira: info.expira == null ? null : info.expira, fuente: info.fuente || 'desconocida' });
    return true;
  }
  const s = tienda();
  if (p.duracionMs) {
    // Comprar otra vez suma 24 h más desde donde iba (no se pierden horas).
    s.activos[p.ventaja] = Math.max(ahora, s.activos[p.ventaja] || 0) + p.duracionMs;
  } else if (p.cargas) {
    s.consumibles[p.ventaja] = (s.consumibles[p.ventaja] | 0) + p.cargas;
  } else if (p.cosmetico) {
    if (!s.aspectos.includes(id)) s.aspectos.push(id);
    if (!s.aspecto) s.aspecto = id;
  }
  guardarTienda(s);
  return true;
}

// ---------- qué está bloqueado ----------
/** null si se puede usar; 'pase' si hace falta el Pase. modo: 'zombis' | 'guerra' | 'poligono'. */
export function bloqueoArma(def, modo, ahora = Date.now()) {
  if (!def) return null;
  if (REGLAS.armasLibresEn.includes(modo)) return null;
  if (todoDesbloqueado(ahora)) return null;
  return REGLAS.armasGratis.includes(def.id) ? null : 'pase';
}
export function escenarioPermitido(id, ahora = Date.now()) {
  return REGLAS.escenariosGratis.includes(id) || todoDesbloqueado(ahora);
}
/** ¿Puede CREAR una partida/sala de este modo? Unirse por invitación siempre es gratis. */
export function modoPermitido(id, ahora = Date.now()) {
  return REGLAS.modosGratis.includes(id) || todoDesbloqueado(ahora);
}

// ---------- proveedores de compra ----------
const NO_CONFIG = Object.freeze({ ok: false, reason: 'no-configurado' });
const proveedores = { pagos: null, auth: null };

export function estadoProveedores() {
  return { pagos: proveedores.pagos ? proveedores.pagos.nombre : null, auth: proveedores.auth ? proveedores.auth.nombre : null };
}
export function proveedorPagos() { return proveedores.pagos; }
/** Lo llama www/js/tienda.js al detectar dónde corre el juego. null = sin proveedor. */
export function usarProveedorPagos(p) { proveedores.pagos = p || null; }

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
  return {
    nombre: 'simulado', puedeComprar: true, simulado: true,
    async precios() { return new Map(); }, // la tienda usa los precios de referencia
    async comprar(id) {
      const p = CATALOGO[id];
      const ok = typeof confirmar === 'function' ? await confirmar(p) : false;
      if (!ok) return { ok: false, reason: 'cancelado' };
      const info = { fuente: 'simulado' };
      if (p.tipo === 'suscripcion') info.expira = sumarMeses(ahora(), 3);
      return { ok: true, info };
    },
    async restaurar() { return { ok: true, restaurados: [] }; },
  };
}

/** App Capacitor: se ve la tienda pero aún no se puede comprar (sin cobros falsos). */
export function crearProveedorPronto() {
  return {
    nombre: 'pronto', puedeComprar: false, motivo: 'pronto',
    async precios() { return new Map(); },
    async comprar() { return { ok: false, reason: 'pronto' }; },
    async restaurar() { return { ok: false, reason: 'pronto' }; },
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
 * verificar({ itemId, purchaseToken, tipo }) → { ok, expira? }: llama al servidor propio, que
 *   valida el token con la Google Play Developer API (purchases.products / subscriptionsv2) y hace
 *   el acknowledge. Sin verificador no se abre el cobro: Google reembolsa lo no confirmado en 3 días.
 */
export function crearProveedorPlay(svc, { verificar = null, PaymentRequestCtor = globalThis.PaymentRequest } = {}) {
  const tipoDe = (id) => (CATALOGO[id] ? CATALOGO[id].tipo : null);
  return {
    nombre: 'play', puedeComprar: !!verificar, motivo: verificar ? null : 'sin-servidor',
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
      if (!v || !v.ok) {
        try { await resp.complete('fail'); } catch (e) { /* nada */ }
        return { ok: false, reason: 'verificacion' };
      }
      if (tipoDe(id) === 'consumible') { try { await svc.consume(purchaseToken); } catch (e) { /* se reintenta al restaurar */ } }
      try { await resp.complete('success'); } catch (e) { /* nada */ }
      return { ok: true, info: { fuente: 'play', expira: v.expira == null ? null : v.expira } };
    },
    // Compras que el jugador ya tiene (Pase activo, aspectos, consumibles sin consumir).
    async restaurar() {
      if (!verificar) return { ok: false, reason: 'sin-servidor' };
      const lista = await svc.listPurchases();
      const restaurados = [];
      for (const p of lista || []) {
        if (!p || !CATALOGO[p.itemId]) continue;
        let v = null;
        try { v = await verificar({ itemId: p.itemId, purchaseToken: p.purchaseToken, tipo: tipoDe(p.itemId) }); } catch (e) { v = null; }
        if (!v || !v.ok) continue;
        if (tipoDe(p.itemId) === 'consumible') { try { await svc.consume(p.purchaseToken); } catch (e) { continue; } }
        restaurados.push({ id: p.itemId, info: { fuente: 'play', expira: v.expira == null ? null : v.expira } });
      }
      return { ok: true, restaurados };
    },
  };
}

/** Compra un producto del catálogo con el proveedor actual y entrega lo comprado. */
export async function purchase(id) {
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(CATALOGO, id)) return { ok: false, reason: 'producto-desconocido' };
  const prov = proveedores.pagos;
  if (!prov) return { ...NO_CONFIG };
  let r;
  try { r = await prov.comprar(id); } catch (e) { r = { ok: false, reason: 'error' }; }
  if (!r || !r.ok) return { ok: false, reason: (r && r.reason) || 'error' };
  otorgar(id, r.info || {});
  return { ok: true, id };
}

/** Restaura compras (reinstalación o celular nuevo con la misma cuenta de Google Play). */
export async function restore() {
  const prov = proveedores.pagos;
  if (!prov) return { ...NO_CONFIG };
  let r;
  try { r = await prov.restaurar(); } catch (e) { r = { ok: false, reason: 'error' }; }
  if (!r || !r.ok) return { ok: false, reason: (r && r.reason) || 'error' };
  for (const x of r.restaurados || []) otorgar(x.id, x.info || {});
  return { ok: true, n: (r.restaurados || []).length };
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
  proveedores.pagos = null;
  Prueba._reiniciarParaPruebas();
}
