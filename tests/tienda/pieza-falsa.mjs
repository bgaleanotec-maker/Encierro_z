// Imita a @capgo/native-purchases 7.19.3 y a la cuenta de Google Play de un jugador, con las rarezas de la
// pieza real: lista vacía si la consulta falla, mismo texto al cancelar y al rechazar el pago, y en
// suscripciones "identifier" = plan base. No es Google: solo sirve para probar nuestro código.
export function crearPieza(op = {}) {
  let n = 0;
  const g = {
    activa: true, falla: false, fallaCierre: false, resultado: 'pagar', // 'pagar' | 'cancelar' | 'pendiente'
    compras: [], pedidos: [], confirmados: [], gastados: [], alCerrar: null, ...op,
  };
  const abrir = (id, estado) => {
    const c = { productIdentifier: id, purchaseToken: `tok-${++n}`, transactionId: `GPA.${n}`, purchaseState: estado, isAcknowledged: false };
    g.compras.push(c);
    return { ...c };
  };
  g.pieza = {
    async isBillingSupported() { if (g.activa === null) throw new Error('Billing unavailable'); return { isBillingSupported: g.activa }; },
    async getProducts({ productIdentifiers, productType }) {
      return { products: productIdentifiers.map((id) => (productType === 'subs'
        ? { identifier: 'prepago-1a', planIdentifier: id, priceString: 'S/ 12.90', price: 12.9, currencyCode: 'PEN' }
        : { identifier: id, priceString: 'S/ 6.90', price: 6.9, currencyCode: 'PEN' })) };
    },
    async purchaseProduct(o) {
      g.pedidos.push(o);
      const suya = g.compras.find((c) => c.productIdentifier === o.productIdentifier);
      if (suya && o.productType === 'inapp') throw new Error('Item already owned');
      if (g.resultado === 'cancelar') throw new Error('Purchase is not purchased');
      if (g.resultado === 'pendiente') { abrir(o.productIdentifier, '2'); throw new Error('Purchase is pending'); }
      if (suya) g.compras = g.compras.filter((c) => c !== suya); // extender un prepago reemplaza el token
      return abrir(o.productIdentifier, '1');
    },
    async getPurchases() { return { purchases: g.falla ? [] : g.compras.map((c) => ({ ...c })) }; },
    async acknowledgePurchase({ purchaseToken }) {
      if (g.alCerrar) g.alCerrar();
      if (g.fallaCierre) throw new Error('Network error');
      const c = g.compras.find((x) => x.purchaseToken === purchaseToken);
      if (!c) throw new Error('Item not owned');
      c.isAcknowledged = true; g.confirmados.push(purchaseToken);
    },
    async consumePurchase({ purchaseToken }) {
      if (g.alCerrar) g.alCerrar();
      if (g.fallaCierre) throw new Error('Network error');
      if (!g.compras.some((x) => x.purchaseToken === purchaseToken)) throw new Error('Item not owned');
      g.compras = g.compras.filter((x) => x.purchaseToken !== purchaseToken); g.gastados.push(purchaseToken);
    },
  };
  g.aprobar = () => { for (const c of g.compras) c.purchaseState = '1'; };
  g.quitar = (id) => { g.compras = g.compras.filter((c) => c.productIdentifier !== id); };
  return g;
}
