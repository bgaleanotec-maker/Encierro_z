// Tienda: elige el proveedor de compra según dónde corre el juego, carga los precios locales y
// arma lo que muestra la interfaz (www/js/tienda-ui.js). Sin DOM y sin módulos del juego, para
// poder probarlo en Node (tests/tienda/).
//
// Precios: en la app los da Google Play en la moneda del jugador y con sus impuestos. La app NUNCA fija
// un precio. PRECIOS_REFERENCIA es solo para la demo web y siempre se muestra marcado como "precio de
// referencia". El interruptor y la URL del verificador están en www/js/cobro-config.js.
import { CONFIG } from './config.js';
import { COBRO, PRECIOS_REFERENCIA, pase } from './cobro-config.js';
import * as Cuenta from './cuenta.js';
import { PLAY_BILLING } from './cuenta.js';
import * as App from './tienda-app.js';
import { esDesarrollo } from './entorno.js';
import { esTWA } from './acceso.js';

// Precios de referencia de la demo web: viven en cobro-config.js (único bloque con cifras de precio).
export { PRECIOS_REFERENCIA };

/** Moneda de referencia para la demo web: COP si el navegador dice Colombia; si no, USD. */
export function monedaReferencia(nav = globalThis.navigator, zona) {
  let z = zona;
  if (z === undefined) { try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { z = ''; } }
  const langs = [];
  try { if (nav) { if (nav.languages) langs.push(...nav.languages); if (nav.language) langs.push(nav.language); } } catch (e) { /* nada */ }
  if (langs.some((l) => /-CO$/i.test(String(l))) || z === 'America/Bogota') return 'COP';
  return 'USD';
}

/** Formatea un precio con la moneda dada. Enteros sin decimales; con centavos si los hay. */
export function formatearPrecio(valor, moneda, locale) {
  if (!Number.isFinite(valor) || !moneda) return '—';
  const entero = Math.round(valor) === valor;
  try {
    return new Intl.NumberFormat(locale || undefined, {
      style: 'currency', currency: moneda,
      minimumFractionDigits: entero ? 0 : 2, maximumFractionDigits: entero ? 0 : 2,
    }).format(valor);
  } catch (e) { return `${moneda} ${valor}`; }
}

// ---------------------------------------------------------------- dónde corre
export function esCapacitor() {
  try { const c = globalThis.Capacitor; return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform()); } catch (e) { return false; }
}

// La app de Android sirve sus archivos desde https://localhost. Se reconoce así aunque el puente de Capacitor
// no haya cargado: antes, en ese caso, el juego se creía en desarrollo y regalaba compras de prueba.
function esAppSinPuente() {
  try { const l = globalThis.location; return !!l && l.protocol === 'https:' && l.hostname === 'localhost'; } catch (e) { return false; }
}

/**
 * Verificador de compras con el servidor propio (COBRO.verificarUrl). null si no hay.
 * Contrato (docs/monetizacion.md):
 *   POST verificarUrl { paquete, itemId, purchaseToken, tipo }  (sin nada del jugador: el servidor no lo necesita)
 *   Sin respuesta: { ok: false, razon: 'sin-conexion' } (el pago ya se hizo: se vuelve a preguntar después).
 *   200 { ok: true, expira: ms|null } · 200 { ok: false, razon: 'pendiente'|'reembolsada'|'invalida' }
 */
export function crearVerificador(cobro = COBRO, fetchFn = globalThis.fetch, appId = CONFIG.appId) {
  const url = cobro && cobro.verificarUrl;
  if (!url || typeof fetchFn !== 'function' || !/^https:\/\//.test(url)) return null;
  const esperaMs = Math.max(1, Number(cobro.verificarEsperaS) || 12) * 1000;
  return async ({ itemId, purchaseToken, tipo }) => {
    const corte = typeof AbortController === 'function' ? new AbortController() : null;
    const reloj = corte ? setTimeout(() => corte.abort(), esperaMs) : null;
    try {
      const r = await fetchFn(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: corte ? corte.signal : undefined,
        body: JSON.stringify({ paquete: appId, itemId, purchaseToken, tipo }),
      });
      if (!r || !r.ok) return { ok: false, razon: 'sin-conexion' };
      const d = await r.json();
      if (d && d.ok === true) return { ok: true, expira: Number.isFinite(d.expira) ? d.expira : null };
      return d && d.razon === 'pendiente' ? { ok: false, razon: 'pendiente' } : { ok: false };
    } catch (e) { return { ok: false, razon: 'sin-conexion' }; } finally { if (reloj) clearTimeout(reloj); }
  };
}

/**
 * Elige el proveedor:
 *   1. COBRO.proveedor === 'play' y Digital Goods API de Play disponible (TWA, Chrome 101+) → 'play'
 *      'play' en la app de Android (Capacitor, con la pieza instalada) → 'play', sin servidor
 *   2. App con el interruptor aún en 'simulado', o sin la pieza de cobro → 'pronto' (sin cobros)
 *   3. desarrollo (http://localhost en el PC) o CONFIG.tiendaSimulada === true → 'simulado' (demo, no cobra nada).
 *      Nunca en el juego construido (dist/: esa rama no existe) ni en una app de Android: ver entorno.js
 *   4. web pública → 'web' (se compra en la app)
 * confirmar(producto) → Promise<boolean>: diálogo de la compra de prueba (solo 'simulado').
 */
export async function detectarProveedor({ confirmar, cfg = CONFIG, cobro = COBRO, verificar } = {}) {
  const g = globalThis;
  const activado = !!cobro && cobro.proveedor === 'play';
  const conServidor = () => (verificar === undefined ? crearVerificador(cobro) : verificar);
  if (typeof g.getDigitalGoodsService === 'function') {
    let svc = null;
    try { svc = await g.getDigitalGoodsService(PLAY_BILLING); } catch (e) { svc = null; /* no es una TWA de Play */ }
    if (svc) {
      if (activado) return Cuenta.crearProveedorPlay(svc, { verificar: conServidor() });
      return Cuenta.crearProveedorPronto(); // app de Play sin cobro activado: nada de compras de mentira
    }
  }
  if (esCapacitor()) {
    if (!activado) return Cuenta.crearProveedorPronto();
    const st = await App.disponible();
    if (st === 'lista') return App.crearProveedorApp({ verificar: conServidor(), jugador: () => Cuenta.getPlayer().id });
    return Cuenta.crearProveedorPronto(st === 'sin-conexion' ? 'sin-conexion' : 'pronto');
  }
  if (esAppSinPuente()) return Cuenta.crearProveedorPronto(activado ? 'sin-conexion' : 'pronto');
  if (typeof __PUBLICADO__ === 'undefined' && (esDesarrollo() || (cfg && cfg.tiendaSimulada === true && !esTWA()))) return Cuenta.crearProveedorSimulado({ confirmar });
  return Cuenta.crearProveedorWeb();
}

/**
 * Precios a mostrar: Map id → { texto, fuente: 'play' | 'referencia' | null }.
 * - 'play': el precio local de Google Play, tal cual.
 * - 'referencia': solo en la web (simulado o pública), con la tabla de arriba.
 * - null: sin precio todavía ("—"): el cobro no está activado o Play no responde.
 */
export async function cargarPrecios(prov, { locale, moneda } = {}) {
  const ids = Cuenta.ORDEN_TIENDA.slice();
  const out = new Map(ids.map((id) => [id, { texto: '—', fuente: null }]));
  if (!prov) return out;
  if (prov.nombre === 'play') {
    let m = new Map();
    try { m = await prov.precios(ids); } catch (e) { m = new Map(); }
    for (const [id, p] of m) {
      if (!out.has(id)) continue;
      out.set(id, { texto: p.texto || formatearPrecio(p.valor, p.moneda, locale), fuente: 'play', valor: p.valor, moneda: p.moneda, pruebaGratis: p.pruebaGratis || null });
    }
    return out;
  }
  if (prov.nombre === 'simulado' || prov.nombre === 'web') {
    const mon = moneda || monedaReferencia();
    const tabla = PRECIOS_REFERENCIA[mon] || PRECIOS_REFERENCIA.USD;
    for (const id of ids) if (Number.isFinite(tabla[id])) out.set(id, { texto: formatearPrecio(tabla[id], mon, locale), fuente: 'referencia', valor: tabla[id], moneda: mon });
  }
  return out;
}

// ---------------------------------------------------------------- modo actual
/**
 * Categoría del modo para las reglas de cuenta.js: 'zombis' | 'guerra' | 'poligono'.
 * Si un modo pone G.categoria, gana. Si no: versus/guerra → 'guerra'; polígono → 'poligono';
 * todo lo demás (solo, cooperativo, zonas) → 'zombis'.
 */
export function categoriaModo(G) {
  if (!G) return 'zombis';
  if (G.categoria === 'zombis' || G.categoria === 'guerra' || G.categoria === 'poligono') return G.categoria;
  const id = String((G.modo && G.modo.id) || G.modoId || '');
  if (/poligono/i.test(id)) return 'poligono';
  if (/versus|guerra|todos|equipos/i.test(id)) return 'guerra';
  return 'zombis';
}

/** Texto de ayuda para la duración de un producto (clave i18n y parámetros). */
export function claveDuracion(id) {
  const p = Cuenta.CATALOGO[id];
  if (!p) return null;
  return ['tienda.item.' + p.clave + '.dura', p.cargas ? { n: p.cargas } : null];
}

/** Partes de una cuenta regresiva para paquetes activos. */
export function regresiva(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** Página de Google Play con el Pase: hasta cuándo va, extenderlo o cancelarlo (documentada por Google). */
export function enlaceSuscripciones(appId = CONFIG.appId) {
  const sku = pase().id;
  return `https://play.google.com/store/account/subscriptions?sku=${encodeURIComponent(sku)}&package=${encodeURIComponent(appId || '')}`;
}
