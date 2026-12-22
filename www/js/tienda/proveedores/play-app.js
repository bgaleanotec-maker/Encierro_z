// Google Play dentro de la app Android (Capacitor 7), con el complemento @capgo/native-purchases 7.19.x
// (Play Billing 8.3). Sin instalarlo, iniciar() responde false y la tienda queda cerrada.
//
// Dos cosas del complemento, leídas en su código (7.19.3), que aquí se compensan:
//   - purchaseDate trae la hora LOCAL con una "Z" pegada: se lee como hora local.
//   - getPurchases() responde una lista vacía cuando la consulta falla, sin error. Por eso
//     una compra que desaparece no se quita de inmediato (cobro.horasGracia en config.js).

const complemento = () => { const C = globalThis.Capacitor; return (C && C.Plugins && C.Plugins.NativePurchases) || null; };

export function fechaLocal(s) {
  const t = Date.parse(String(s || '').replace(/Z$/, ''));
  return Number.isFinite(t) ? t : 0;
}

export function razonDe(e) {
  const m = String((e && (e.message || e.errorMessage)) || e || '').toLowerCase();
  if (m.includes('pending')) return 'pendiente';
  if (m.includes('already') && m.includes('own')) return 'ya-lo-tienes';
  if (m.includes('billing') || m.includes('network') || m.includes('service')) return 'sin-conexion';
  if (m.includes('not purchased')) return 'no-completada'; // cancelar y rechazar llegan con el mismo texto
  return 'error';
}

export function crearPlayApp({ plugin = complemento } = {}) {
  const N = () => { const p = plugin(); if (!p) throw new Error('billing no instalado'); return p; };
  const tipo = (p) => (p.tipo === 'pase' ? 'subs' : 'inapp');
  const pasar = (id, c) => ({
    id, token: c.purchaseToken || c.transactionId, fecha: fechaLocal(c.purchaseDate),
    confirmada: c.isAcknowledged === true, pendiente: c.purchaseState !== undefined && String(c.purchaseState) !== '1', vence: 0,
  });
  return {
    nombre: 'play', simulado: false, confirma: true,
    async iniciar() {
      const p = plugin();
      if (!p) return false;
      return (await p.isBillingSupported()).isBillingSupported === true;
    },
    async detalles(productos) {
      const sal = [];
      for (const t of ['subs', 'inapp']) {
        const l = productos.filter((p) => tipo(p) === t);
        if (!l.length) continue;
        const { products } = await N().getProducts({ productIdentifiers: l.map((p) => p.id), productType: t });
        for (const p of l) {
          // En suscripciones "identifier" es el plan base y "planIdentifier" el producto.
          const d = products.find((x) => (t === 'subs' ? x.planIdentifier === p.id && x.identifier === p.planBase : x.identifier === p.id));
          if (d && d.priceString) sal.push({ id: p.id, precio: d.priceString });
        }
      }
      return sal;
    },
    async comprar(p, { jugador } = {}) {
      try {
        const c = await N().purchaseProduct({
          productIdentifier: p.id, productType: tipo(p), quantity: 1,
          ...(p.tipo === 'pase' ? { planIdentifier: p.planBase } : {}),
          isConsumable: false, autoAcknowledgePurchases: false, // el orden lo lleva nucleo.js
          ...(jugador ? { appAccountToken: jugador } : {}),
        });
        const compra = pasar(p.id, c);
        return compra.pendiente ? { ok: false, razon: 'pendiente' } : { ok: true, compra };
      } catch (e) { return { ok: false, razon: razonDe(e) }; }
    },
    async compras() {
      const { purchases } = await N().getPurchases();
      return purchases.map((c) => pasar(c.productIdentifier, c));
    },
    async confirmar(token) { await N().acknowledgePurchase({ purchaseToken: token }); },
    async consumir(token) { await N().consumePurchase({ purchaseToken: token }); },
  };
}
