// Tienda: elige el proveedor de compra según dónde corre el juego, carga los precios locales y
// arma lo que muestra la interfaz (www/js/tienda-ui.js). Sin DOM y sin módulos del juego, para
// poder probarlo en Node (tests/tienda/).
//
// Precios: en la app los da Google Play (Digital Goods API) en la moneda del jugador y con sus
// impuestos. La app NUNCA fija un precio. PRECIOS_REFERENCIA es solo para la demo web y siempre se
// muestra marcado como "precio de referencia".
import { CONFIG } from './config.js';
import * as Cuenta from './cuenta.js';
import { PLAY_BILLING } from './cuenta.js';

// ---------------------------------------------------------------- PRECIOS DE REFERENCIA (demo web)
// ÚNICO lugar con cifras de precio en el código. El precio real se fija en Play Console por país.
// inicio-precios-referencia
export const PRECIOS_REFERENCIA = Object.freeze({
  COP: Object.freeze({ pase_3m: 9900, municion_24h: 5000, kit_supervivencia: 5000, skin_oxido: 3900, skin_camuflaje: 3900, skin_oro: 3900 }),
  USD: Object.freeze({ pase_3m: 4.99, municion_24h: 1.49, kit_supervivencia: 1.49, skin_oxido: 0.99, skin_camuflaje: 0.99, skin_oro: 0.99 }),
});
// fin-precios-referencia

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
function esLocal() {
  try { const h = globalThis.location && globalThis.location.hostname; return h === 'localhost' || h === '127.0.0.1'; } catch (e) { return false; }
}

/** Verificador de compras con el servidor propio (CONFIG.compras.verificarUrl). null si no hay. */
export function crearVerificador(cfg = CONFIG, fetchFn = globalThis.fetch) {
  const url = cfg && cfg.compras && cfg.compras.verificarUrl;
  if (!url || typeof fetchFn !== 'function' || !/^https:\/\//.test(url)) return null;
  return async ({ itemId, purchaseToken, tipo }) => {
    const r = await fetchFn(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paquete: cfg.appId, itemId, purchaseToken, tipo, jugador: Cuenta.getPlayer().id }),
    });
    if (!r || !r.ok) return { ok: false };
    const d = await r.json();
    return { ok: d && d.ok === true, expira: d && Number.isFinite(d.expira) ? d.expira : null };
  };
}

/**
 * Elige el proveedor:
 *   1. Digital Goods API de Play disponible (TWA de Play, Chrome 101+) → 'play'
 *   2. App Capacitor → 'pronto' (sin cobros: Play Billing no está integrado en esa versión)
 *   3. localhost o CONFIG.tiendaSimulada === true → 'simulado' (demo, no cobra nada)
 *   4. web pública → 'web' (se compra en la app)
 * confirmar(producto) → Promise<boolean>: diálogo de la compra de prueba (solo 'simulado').
 */
export async function detectarProveedor({ confirmar, cfg = CONFIG, verificar } = {}) {
  const g = globalThis;
  if (typeof g.getDigitalGoodsService === 'function') {
    try {
      const svc = await g.getDigitalGoodsService(PLAY_BILLING);
      if (svc) return Cuenta.crearProveedorPlay(svc, { verificar: verificar === undefined ? crearVerificador(cfg) : verificar });
    } catch (e) { /* no es una TWA de Play: sigue */ }
  }
  if (esCapacitor()) return Cuenta.crearProveedorPronto();
  if (esLocal() || (cfg && cfg.tiendaSimulada === true)) return Cuenta.crearProveedorSimulado({ confirmar });
  return Cuenta.crearProveedorWeb();
}

/**
 * Precios a mostrar: Map id → { texto, fuente: 'play' | 'referencia' | null }.
 * - 'play': el precio local de Google Play, tal cual.
 * - 'referencia': solo en la web (simulado o pública), con la tabla de arriba.
 * - null: sin precio todavía ("—"), p. ej. en la app Capacitor o si Play no responde.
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
      out.set(id, { texto: formatearPrecio(p.valor, p.moneda, locale), fuente: 'play', valor: p.valor, moneda: p.moneda, pruebaGratis: p.pruebaGratis || null });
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

/** Enlace de Play para gestionar o cancelar la suscripción (documentado por Google). */
export function enlaceSuscripciones(appId = CONFIG.appId) {
  return `https://play.google.com/store/account/subscriptions?sku=pase_3m&package=${encodeURIComponent(appId || '')}`;
}
