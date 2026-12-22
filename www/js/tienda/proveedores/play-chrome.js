// Google Play dentro de la app abierta con Chrome (Trusted Web Activity): Digital Goods API para
// precios y compras, Payment Request para pagar. Chrome 101 o superior.
// Chrome no puede confirmar una compra desde la página: lo hace el servidor de cobro.verificador.
// Sin servidor, el Pase y los aspectos no se venden (Google los devolvería a los 3 días).
const METODO = 'https://play.google.com/billing';

export function crearPlayChrome({ entorno = globalThis, idioma = 'es' } = {}) {
  let servicio = null;
  const S = () => { if (!servicio) throw new Error('billing no disponible'); return servicio; };
  return {
    nombre: 'play', simulado: false, confirma: false,
    async iniciar() {
      if (typeof entorno.getDigitalGoodsService !== 'function' || !entorno.PaymentRequest) return false;
      try { servicio = await entorno.getDigitalGoodsService(METODO); } catch (e) { servicio = null; }
      return !!servicio;
    },
    async detalles(productos) {
      const l = await S().getDetails(productos.map((p) => p.id));
      return l.filter((d) => d.price && Number(d.price.value) > 0 && d.price.currency).map((d) => ({
        id: d.itemId,
        precio: new Intl.NumberFormat(idioma, { style: 'currency', currency: d.price.currency }).format(Number(d.price.value)),
      }));
    },
    async comprar(p, { jugador } = {}) {
      const datos = { sku: p.id };
      if (jugador) datos.obfuscatedAccountId = jugador;
      let resp;
      try {
        // El total es obligatorio en la API, pero Google lo ignora y usa el precio de Play Console.
        const pr = new entorno.PaymentRequest([{ supportedMethods: METODO, data: datos }], { total: { label: 'Total', amount: { currency: 'USD', value: '0' } } });
        resp = await pr.show();
      } catch (e) { return { ok: false, razon: e && e.name === 'AbortError' ? 'cancelado' : 'error' }; }
      const token = resp.details && (resp.details.purchaseToken || resp.details.token);
      try { await resp.complete(token ? 'success' : 'fail'); } catch (e) { /* la hoja ya se cerró */ }
      // El pago puede seguir pendiente: lo decide el servidor, o el intento de gastarla.
      return token ? { ok: true, compra: { id: p.id, token, fecha: 0, confirmada: false, vence: 0 } } : { ok: false, razon: 'error' };
    },
    async compras() { return (await S().listPurchases()).map((c) => ({ id: c.itemId, token: c.purchaseToken, fecha: 0, confirmada: false, pendiente: false, vence: 0 })); },
    async confirmar() { throw new Error('la confirma el servidor'); },
    async consumir(token) { await S().consume(token); },
  };
}
