// Google Play dentro de la app de Android (Capacitor 7): cobra SIN servidor, porque la app confirma cada
// compra desde el celular. Usa la pieza @capgo/native-purchases 7.19.x (biblioteca de cobro 8.3 de Google),
// que se agrega una sola vez con «npm run cobro:app». Si no está, disponible() responde 'sin-pieza' y la
// tienda dice «Disponible pronto».
//
// Tres cosas de esa pieza, leídas en su código (7.19.3), que aquí o en cuenta.js se compensan:
//   - getPurchases() responde una lista vacía cuando la consulta falla, sin error. Por eso lo que
//     desaparece no se quita de inmediato (COBRO.horasGracia).
//   - Cancelar y pago rechazado llegan con el mismo texto: se dice «no se completó», sin inventar la causa.
//   - En suscripciones, "identifier" es el plan base y "planIdentifier" el producto.
import { CATALOGO } from './cuenta.js';

const pieza = () => { const C = globalThis.Capacitor; return (C && C.Plugins && C.Plugins.NativePurchases) || null; };

/** Razón de un rechazo de la pieza, en las palabras que entiende la tienda. */
export function razonDe(e) {
  const m = String((e && (e.message || e.errorMessage)) || e || '').toLowerCase();
  if (m.includes('pending')) return 'pendiente';
  if (m.includes('already') && m.includes('own')) return 'ya-lo-tienes';
  if (m.includes('not purchased')) return 'no-completada';
  if (m.includes('billing') || m.includes('network') || m.includes('service')) return 'sin-conexion';
  return 'error';
}

/** 'lista' | 'sin-pieza' (no se instaló) | 'sin-conexion' (Google Play no responde ahora). */
export async function disponible(plugin = pieza()) {
  if (!plugin) return 'sin-pieza';
  try { return (await plugin.isBillingSupported()).isBillingSupported === true ? 'lista' : 'sin-conexion'; } catch (e) { return 'sin-conexion'; }
}

/** verificar es opcional: con servidor, además comprueba cada compra y da la fecha exacta del Pase. */
export function crearProveedorApp({ plugin = pieza(), verificar = null, jugador = () => '' } = {}) {
  const prod = (id) => (Object.prototype.hasOwnProperty.call(CATALOGO, id) ? CATALOGO[id] : null);
  const clase = (p) => (p.tipo === 'suscripcion' ? 'subs' : 'inapp');
  const tokenDe = (c) => (c && (c.purchaseToken || c.transactionId)) || '';
  const pendiente = (c) => c.purchaseState !== undefined && String(c.purchaseState) !== '1';
  const confirmadas = new Set();

  async function comprobar(id, token) {
    if (!verificar) return { ok: true, expira: null };
    let v = null;
    try { v = await verificar({ itemId: id, purchaseToken: token, tipo: prod(id).tipo }); } catch (e) { v = { ok: false, razon: 'sin-conexion' }; }
    return v || { ok: false };
  }
  const info = (token, v) => ({ fuente: 'play', token, expira: v.expira == null ? null : v.expira });

  return {
    nombre: 'play', camino: 'app', puedeComprar: true, motivo: null,
    // El precio llega ya escrito por Google Play, en la moneda del jugador.
    async precios(ids) {
      const m = new Map();
      for (const t of ['subs', 'inapp']) {
        const l = ids.map(prod).filter((p) => p && clase(p) === t);
        if (!l.length) continue;
        let r = null;
        try { r = await plugin.getProducts({ productIdentifiers: l.map((p) => p.id), productType: t }); } catch (e) { continue; }
        for (const p of l) {
          const d = ((r && r.products) || []).find((x) => (t === 'subs' ? x.planIdentifier === p.id && x.identifier === p.plan : x.identifier === p.id));
          if (d && d.priceString) m.set(p.id, { texto: String(d.priceString), valor: Number(d.price), moneda: String(d.currencyCode || ''), fuente: 'play' });
        }
      }
      return m;
    },
    async comprar(id) {
      const p = prod(id);
      let c;
      try {
        const yo = verificar ? jugador() : ''; // sin servidor nadie lo usa: no se le manda a Google
        c = await plugin.purchaseProduct({
          productIdentifier: id, productType: clase(p), quantity: 1,
          ...(p.tipo === 'suscripcion' ? { planIdentifier: p.plan } : {}),
          isConsumable: false, autoAcknowledgePurchases: false, // primero se guarda, después se confirma (cuenta.js)
          ...(yo ? { appAccountToken: yo } : {}),
        });
      } catch (e) { return { ok: false, reason: razonDe(e) }; }
      if (pendiente(c)) return { ok: false, reason: 'pendiente' };
      const token = tokenDe(c);
      if (!token) return { ok: false, reason: 'error' };
      if (c.isAcknowledged === true) confirmadas.add(token);
      const v = await comprobar(id, token);
      if (!v.ok) return { ok: false, reason: v.razon === 'pendiente' ? 'pendiente' : v.razon === 'sin-conexion' ? 'por-comprobar' : 'verificacion' };
      return { ok: true, info: info(token, v) };
    },
    /** Lo que Google Play dice que tiene esta cuenta. entregado(token): consumible que ya se dio. */
    async restaurar({ entregado = () => false } = {}) {
      let lista;
      try { lista = (await plugin.getPurchases()).purchases || []; } catch (e) { return { ok: false, reason: 'sin-conexion' }; }
      const restaurados = [], presentes = [];
      let pendientes = 0;
      for (const c of lista) {
        const p = c && prod(c.productIdentifier), token = tokenDe(c);
        if (!p || !token) continue;
        if (pendiente(c)) { pendientes++; continue; }
        presentes.push(p.id);
        if (c.isAcknowledged === true) confirmadas.add(token);
        const v = entregado(token) ? { ok: true } : await comprobar(p.id, token);
        if (v.ok) restaurados.push({ id: p.id, info: info(token, v) });
        else if (v.razon !== 'sin-conexion') presentes.pop(); // el servidor dice que ya no vale
      }
      return { ok: true, restaurados, presentes, pendientes };
    },
    /** Después de guardar: gasta el consumible o confirma lo demás. Si falla, lanza y se repite al abrir la app. */
    async cerrar(id, token) {
      if (prod(id).tipo === 'consumible') { await plugin.consumePurchase({ purchaseToken: token }); return; }
      if (confirmadas.has(token)) return;
      await plugin.acknowledgePurchase({ purchaseToken: token });
      confirmadas.add(token);
    },
  };
}
