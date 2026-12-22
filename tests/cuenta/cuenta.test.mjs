// Pruebas de www/js/cuenta.js sin navegador. Uso: node tests/cuenta/cuenta.test.mjs
import assert from 'node:assert/strict';

// localStorage y location falsos (Node no los trae por defecto).
const datos = new Map();
const storage = {
  getItem: (k) => (datos.has(k) ? datos.get(k) : null),
  setItem: (k, v) => { datos.set(k, String(v)); },
  removeItem: (k) => { datos.delete(k); },
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
const loc = { hostname: 'encierroz.example.com', protocol: 'https:', search: '' };
Object.defineProperty(globalThis, 'location', { value: loc, configurable: true, writable: true });

const C = await import(new URL('../../www/js/cuenta.js', import.meta.url).href);
let pasadas = 0;
async function prueba(nombre, fn) {
  datos.clear(); Object.assign(loc, { hostname: 'encierroz.example.com', protocol: 'https:', search: '' });
  C._reiniciarParaPruebas();
  await fn(); pasadas++; console.log('ok -', nombre);
}

await prueba('getPlayer crea un id anónimo estable y lo guarda', () => {
  const a = C.getPlayer();
  assert.match(a.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(a.proveedor, 'local');
  assert.equal(a.nombre, '');
  C._reiniciarParaPruebas();
  assert.equal(C.getPlayer().id, a.id, 'el id sobrevive a recargar');
});

await prueba('toma el nombre de los ajustes si la cuenta no tiene', () => {
  storage.setItem('sv.ajustes.v1', JSON.stringify({ nombre: 'Brian' }));
  assert.equal(C.getPlayer().nombre, 'Brian');
});

await prueba('setNombre limpia y valida', () => {
  assert.equal(C.setNombre('  <b>Parce</b>   Z  '), 'bParce/b Z');
  assert.equal(C.getPlayer().nombre, 'bParce/b Z');
  assert.equal(C.setNombre('x'), '', 'muy corto');
  assert.equal(C.setNombre('\u0000\u0007'), '', 'solo control');
  assert.equal(C.getPlayer().nombre, 'bParce/b Z', 'un nombre inválido no borra el anterior');
  assert.equal(C.setNombre('ÑandúÑandúÑandúÑandú').length, 16, 'corta a 16');
  C._reiniciarParaPruebas();
  assert.equal(C.getPlayer().nombre, 'ÑandúÑandúÑandúÑ', 'persiste');
});

await prueba('sin almacenamiento sigue funcionando', () => {
  const s = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('bloqueado'); }, configurable: true });
  try {
    const p = C.getPlayer();
    assert.ok(p.id.length > 8);
    assert.equal(C.isPremium(), false);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { value: s, configurable: true, writable: true });
  }
});

await prueba('isPremium es false por defecto y lee la caché con vencimiento', () => {
  const ahora = Date.parse('2027-01-01T00:00:00Z');
  assert.equal(C.isPremium(ahora), false);
  C.aplicarPase({ activo: true, plan: 'pase_trimestral', expira: '2027-03-01T00:00:00Z', fuente: 'play' });
  assert.equal(C.isPremium(ahora), true);
  assert.equal(C.isPremium(Date.parse('2027-03-02T00:00:00Z')), false, 'vencido');
  C.aplicarPase({ activo: false, plan: 'pase_trimestral', expira: null });
  assert.equal(C.isPremium(ahora), false);
  storage.setItem('sv.pase.v1', '{basura');
  assert.equal(C.isPremium(ahora), false, 'JSON roto no da premium');
});

await prueba('?premium=1 solo vale en localhost por http', () => {
  loc.search = '?premium=1';
  assert.equal(C.isPremium(), false, 'dominio público');
  Object.assign(loc, { hostname: 'localhost', protocol: 'https:' });
  assert.equal(C.isPremium(), false, 'https no');
  Object.assign(loc, { hostname: '127.0.0.1', protocol: 'http:' });
  assert.equal(C.isPremium(), true);
  loc.search = '?premium=10';
  assert.equal(C.isPremium(), false, 'no confunde premium=10');
  loc.search = '?app=1&premium=1';
  assert.equal(C.isPremium(), true);
});

await prueba('onEntitlementChange avisa solo cuando cambia y permite darse de baja', () => {
  const vistos = [];
  const baja = C.onEntitlementChange((p, pase) => vistos.push([p, pase && pase.plan]));
  C.onEntitlementChange(() => { throw new Error('oyente roto'); });
  C.aplicarPase({ activo: true, plan: 'pase_anual', expira: null });
  C.aplicarPase({ activo: true, plan: 'pase_anual', expira: null }); // sin cambio
  C.aplicarPase(null);
  assert.deepEqual(vistos, [[true, 'pase_anual'], [false, null]]);
  baja();
  C.aplicarPase({ activo: true, expira: null });
  assert.equal(vistos.length, 2);
  assert.equal(typeof C.onEntitlementChange(null), 'function');
});

await prueba('sin proveedor: no-configurado y sin red', async () => {
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('no debe usar la red'); };
  try {
    assert.deepEqual(await C.purchase('pase_3m'), { ok: false, reason: 'no-configurado' });
    assert.deepEqual(await C.purchase('pase_trimestral'), { ok: false, reason: 'producto-desconocido' }, 'el plan viejo ya no existe');
    assert.deepEqual(await C.purchase('__proto__'), { ok: false, reason: 'producto-desconocido' });
    assert.deepEqual(await C.purchase(42), { ok: false, reason: 'producto-desconocido' });
    assert.deepEqual(await C.restore(), { ok: false, reason: 'no-configurado' });
    assert.deepEqual(await C.signInWithGoogle(), { ok: false, reason: 'no-configurado' });
    assert.deepEqual(C.estadoProveedores(), { pagos: null, auth: null });
    assert.equal(C.isPremium(), false);
  } finally { globalThis.fetch = fetchOriginal; }
});

await prueba('catálogo: Pase de 3 meses, paquetes, kit y aspectos, sin precios en el código', () => {
  assert.deepEqual(C.ORDEN_TIENDA.slice(), ['pase_3m', 'municion_24h', 'kit_supervivencia', 'skin_oxido', 'skin_camuflaje', 'skin_oro']);
  assert.equal(C.CATALOGO.pase_3m.periodo, 'P3M');
  assert.equal(C.CATALOGO.pase_3m.tipo, 'suscripcion');
  assert.equal(C.CATALOGO.municion_24h.duracionMs, 24 * 3600e3);
  assert.ok(Object.isFrozen(C.CATALOGO.kit_supervivencia));
  for (const p of Object.values(C.CATALOGO)) {
    assert.equal(JSON.stringify(p).match(/precio|cop|usd/i), null, `${p.id} no trae precio`);
    assert.match(p.id, /^[a-z0-9][a-z0-9_.]*$/, 'id válido para Play Console');
  }
});

const H = 3600e3, DIA = 24 * H;
const T0 = Date.parse('2027-01-10T12:00:00Z');

await prueba('regla Zombis/Guerra: las ventajas pagadas solo cuentan en Zombis', () => {
  C.otorgar('municion_24h', {}, T0);
  assert.equal(C.tieneVentaja('municionInfinita', 'zombis', T0 + H), true);
  assert.equal(C.tieneVentaja('municionInfinita', 'guerra', T0 + H), false, 'en Guerra no');
  assert.equal(C.tieneVentaja('municionInfinita', 'poligono', T0 + H), false);
  C.otorgar('kit_supervivencia', {}, T0);
  assert.equal(C.gastarConsumible('kit', 'guerra'), false, 'en Guerra no se gasta');
  assert.equal(C.consumibles().kit, 3);
  assert.equal(C.gastarConsumible('kit', 'zombis'), true);
  assert.equal(C.consumibles().kit, 2);
  assert.deepEqual(C.REGLAS.ventajasEn.slice(), ['zombis'], 'la regla vive en un solo lugar');
});

await prueba('paquete de 24 h: vence a las 24 h y comprar otra vez suma', () => {
  C.otorgar('municion_24h', {}, T0);
  assert.equal(C.tieneVentaja('municionInfinita', 'zombis', T0 + 24 * H - 1), true);
  assert.equal(C.tieneVentaja('municionInfinita', 'zombis', T0 + 24 * H), false, 'vencido');
  const a = C.activos(T0 + H);
  assert.equal(a.length, 1);
  assert.equal(a[0].restanteMs, 23 * H);
  C.otorgar('municion_24h', {}, T0 + 2 * H); // aún activo: suma desde donde iba
  assert.equal(C.activos(T0 + 2 * H)[0].hasta, T0 + 48 * H);
  C.otorgar('municion_24h', {}, T0 + 100 * H); // ya vencido: cuenta desde ahora
  assert.equal(C.activos(T0 + 100 * H)[0].hasta, T0 + 124 * H);
  assert.deepEqual(C.activos(T0 + 200 * H), []);
});

await prueba('kit: 3 cargas, se agotan y desaparece', () => {
  C.otorgar('kit_supervivencia', {}, T0);
  for (let i = 0; i < 3; i++) assert.equal(C.gastarConsumible('kit', 'zombis'), true);
  assert.equal(C.gastarConsumible('kit', 'zombis'), false);
  assert.deepEqual(C.consumibles(), {});
  assert.deepEqual({ ...C.CATALOGO.kit_supervivencia.contenido }, { vendas: 2, botiquines: 1, granadas: 2 });
});

await prueba('aspectos: cosméticos en todos los modos, se ponen solo si se compraron', () => {
  assert.equal(C.ponerAspecto('skin_oro'), false);
  C.otorgar('skin_oro', {}, T0);
  assert.deepEqual(C.aspectos(), { comprados: ['skin_oro'], puesto: 'skin_oro' });
  assert.equal(C.aspectoArma('guerra').id, 'skin_oro', 'en Guerra sí valen');
  C.otorgar('skin_oxido', {}, T0);
  assert.equal(C.aspectos().puesto, 'skin_oro', 'no cambia el puesto al comprar otro');
  assert.equal(C.ponerAspecto('skin_oxido'), true);
  assert.equal(C.aspectoArma('zombis').cuerpo, C.CATALOGO.skin_oxido.colores.cuerpo);
  assert.equal(C.ponerAspecto(null), true);
  assert.equal(C.aspectoArma('zombis'), null);
});

await prueba('caché de la tienda rota o manipulada no da nada', () => {
  storage.setItem('sv.tienda.v1', '{"activos":{"municionInfinita":"mucho"},"consumibles":{"kit":-5},"aspectos":["skin_falsa"],"aspecto":"skin_falsa"}');
  assert.equal(C.tieneVentaja('municionInfinita', 'zombis'), false);
  assert.deepEqual(C.consumibles(), {});
  assert.deepEqual(C.aspectos(), { comprados: [], puesto: null });
  storage.setItem('sv.tienda.v1', '{basura');
  assert.deepEqual(C.activos(), []);
  assert.equal(C.otorgar('no_existe'), false);
  assert.equal(C.otorgar('__proto__'), false);
});

const pistola = { id: 'pistola' }, escopeta = { id: 'escopeta' }, rifle = { id: 'rifle' };
function pruebaDesde(inicio) { storage.setItem('sv.prueba.v1', JSON.stringify({ inicio, visto: 0, finAvisado: false })); }

await prueba('bloqueos: antes y durante la prueba todo abierto; después, pistola en Zombis', () => {
  // sin empezar: todo abierto (la primera partida empieza la prueba)
  assert.equal(C.bloqueoArma(rifle, 'zombis', T0), null);
  assert.equal(C.todoDesbloqueado(T0), true);
  pruebaDesde(T0);
  C._reiniciarParaPruebas();
  assert.equal(C.bloqueoArma(escopeta, 'zombis', T0 + 2 * DIA), null, 'durante la prueba');
  const fin = T0 + 3 * DIA;
  assert.equal(C.todoDesbloqueado(fin), false);
  assert.equal(C.bloqueoArma(pistola, 'zombis', fin), null, 'la pistola siempre');
  assert.equal(C.bloqueoArma(escopeta, 'zombis', fin), 'pase');
  assert.equal(C.bloqueoArma(rifle, 'zombis', fin), 'pase');
  assert.equal(C.bloqueoArma(rifle, 'poligono', fin), null, 'Polígono: todas las armas gratis');
  assert.equal(C.bloqueoArma(rifle, 'guerra', fin), null, 'Guerra: mismo arsenal para todos');
  assert.equal(C.escenarioPermitido('apagon', fin), true);
  assert.equal(C.escenarioPermitido('niebla', fin), true);
  assert.equal(C.escenarioPermitido('hospital', fin), false);
  assert.equal(C.modoPermitido('zonas', fin), true, 'sala cooperativa por invitación');
  assert.equal(C.modoPermitido('poligono', fin), true);
  assert.equal(C.modoPermitido('guerra', fin), false);
  // con Pase vuelve todo
  C.otorgar('pase_3m', { expira: fin + 90 * DIA, fuente: 'play' }, fin);
  assert.equal(C.bloqueoArma(rifle, 'zombis', fin + DIA), null);
  assert.equal(C.modoPermitido('guerra', fin + DIA), true);
  assert.equal(C.escenarioPermitido('hospital', fin + DIA), true);
});

await prueba('proveedor simulado: confirma, entrega; cancelar no entrega nada', async () => {
  let pedido = null;
  let respuesta = false;
  C.usarProveedorPagos(C.crearProveedorSimulado({ confirmar: async (p) => { pedido = p.id; return respuesta; }, ahora: () => T0 }));
  assert.deepEqual(C.estadoProveedores().pagos, 'simulado');
  assert.deepEqual(await C.purchase('kit_supervivencia'), { ok: false, reason: 'cancelado' });
  assert.equal(pedido, 'kit_supervivencia');
  assert.deepEqual(C.consumibles(), {}, 'cancelado: nada');
  respuesta = true;
  assert.deepEqual(await C.purchase('pase_3m'), { ok: true, id: 'pase_3m' });
  const p = C.getPase();
  assert.equal(p.fuente, 'simulado');
  assert.equal(p.expira, Date.parse('2027-04-10T12:00:00Z'), '3 meses de calendario');
  assert.equal(C.isPremium(T0 + DIA), true);
  // sin diálogo de confirmación no compra
  C.usarProveedorPagos(C.crearProveedorSimulado({}));
  assert.deepEqual(await C.purchase('skin_oro'), { ok: false, reason: 'cancelado' });
});

await prueba('proveedores "pronto" (Capacitor) y "web": nunca cobran', async () => {
  C.usarProveedorPagos(C.crearProveedorPronto());
  assert.deepEqual(await C.purchase('pase_3m'), { ok: false, reason: 'pronto' });
  assert.deepEqual(await C.restore(), { ok: false, reason: 'pronto' });
  C.usarProveedorPagos(C.crearProveedorWeb());
  assert.deepEqual(await C.purchase('municion_24h'), { ok: false, reason: 'en-app' });
  assert.equal(C.isPremium(), false);
  assert.deepEqual(C.activos(), []);
});

// ---- Google Play (Digital Goods API) con un servicio falso
function servicioFalso() {
  const s = {
    consumidos: [],
    async getDetails(ids) {
      s.pedidos = ids;
      return [
        { itemId: 'pase_3m', title: 'Pase', price: { currency: 'MXN', value: '89.00' }, type: 'subscription', subscriptionPeriod: 'P3M', freeTrialPeriod: 'P3D' },
        { itemId: 'municion_24h', title: 'Munición', price: { currency: 'MXN', value: '29.00' } },
        { itemId: 'otro_producto', title: 'X', price: { currency: 'MXN', value: '1' } },
      ];
    },
    async listPurchases() { return [{ itemId: 'pase_3m', purchaseToken: 'tok-pase' }, { itemId: 'kit_supervivencia', purchaseToken: 'tok-kit' }, { itemId: 'desconocido', purchaseToken: 'x' }]; },
    async consume(tok) { s.consumidos.push(tok); },
  };
  return s;
}
function PaymentRequestFalso(registro, { token = 'tok-1', error = null } = {}) {
  return function PR(metodos, detalles) {
    registro.metodos = metodos; registro.detalles = detalles;
    this.show = async () => {
      if (error) { const e = new Error('x'); e.name = error; throw e; }
      return { details: { purchaseToken: token }, complete: async (r) => { registro.completo = r; } };
    };
  };
}

await prueba('Play: precios locales tal cual los da Google (sin convertir)', async () => {
  const svc = servicioFalso();
  const prov = C.crearProveedorPlay(svc, {});
  const m = await prov.precios(['pase_3m', 'municion_24h']);
  assert.deepEqual(svc.pedidos, ['pase_3m', 'municion_24h']);
  assert.deepEqual(m.get('pase_3m'), { valor: 89, moneda: 'MXN', titulo: 'Pase', periodo: 'P3M', pruebaGratis: 'P3D', fuente: 'play' });
  assert.equal(m.get('municion_24h').moneda, 'MXN');
});

await prueba('Play sin servidor de verificación: no abre el cobro', async () => {
  const reg = {};
  const prov = C.crearProveedorPlay(servicioFalso(), { PaymentRequestCtor: PaymentRequestFalso(reg) });
  assert.equal(prov.puedeComprar, false);
  C.usarProveedorPagos(prov);
  assert.deepEqual(await C.purchase('pase_3m'), { ok: false, reason: 'sin-servidor' });
  assert.equal(reg.metodos, undefined, 'PaymentRequest ni se creó');
  assert.deepEqual(await C.restore(), { ok: false, reason: 'sin-servidor' });
});

await prueba('Play con verificación: Payment Request con el sku, consume solo consumibles', async () => {
  const svc = servicioFalso();
  const reg = {};
  const verificados = [];
  const verificar = async (x) => { verificados.push(x); return { ok: true, expira: T0 + 90 * DIA }; };
  C.usarProveedorPagos(C.crearProveedorPlay(svc, { verificar, PaymentRequestCtor: PaymentRequestFalso(reg, { token: 'tok-municion' }) }));
  assert.deepEqual(await C.purchase('municion_24h'), { ok: true, id: 'municion_24h' });
  assert.deepEqual(reg.metodos, [{ supportedMethods: 'https://play.google.com/billing', data: { sku: 'municion_24h' } }]);
  assert.equal(reg.completo, 'success');
  assert.deepEqual(verificados[0], { itemId: 'municion_24h', purchaseToken: 'tok-municion', tipo: 'consumible' });
  assert.deepEqual(svc.consumidos, ['tok-municion']);
  assert.equal(C.tieneVentaja('municionInfinita', 'zombis'), true);
  // suscripción: no se consume y el vencimiento lo da el servidor
  C.usarProveedorPagos(C.crearProveedorPlay(svc, { verificar, PaymentRequestCtor: PaymentRequestFalso(reg, { token: 'tok-pase' }) }));
  assert.deepEqual(await C.purchase('pase_3m'), { ok: true, id: 'pase_3m' });
  assert.deepEqual(svc.consumidos, ['tok-municion'], 'el Pase no se consume');
  assert.equal(C.getPase().expira, T0 + 90 * DIA);
  assert.equal(C.getPase().fuente, 'play');
});

await prueba('Play: cancelar o verificación fallida no entrega nada', async () => {
  const svc = servicioFalso();
  const reg = {};
  C.usarProveedorPagos(C.crearProveedorPlay(svc, { verificar: async () => ({ ok: true }), PaymentRequestCtor: PaymentRequestFalso(reg, { error: 'AbortError' }) }));
  assert.deepEqual(await C.purchase('kit_supervivencia'), { ok: false, reason: 'cancelado' });
  C.usarProveedorPagos(C.crearProveedorPlay(svc, { verificar: async () => ({ ok: false }), PaymentRequestCtor: PaymentRequestFalso(reg) }));
  assert.deepEqual(await C.purchase('kit_supervivencia'), { ok: false, reason: 'verificacion' });
  assert.equal(reg.completo, 'fail');
  assert.deepEqual(svc.consumidos, [], 'nada consumido');
  assert.deepEqual(C.consumibles(), {});
});

await prueba('Play: pago en proceso (pendiente) no entrega nada ni consume', async () => {
  const svc = servicioFalso();
  const reg = {};
  C.usarProveedorPagos(C.crearProveedorPlay(svc, { verificar: async () => ({ ok: false, razon: 'pendiente' }), PaymentRequestCtor: PaymentRequestFalso(reg) }));
  assert.deepEqual(await C.purchase('municion_24h'), { ok: false, reason: 'pendiente' });
  assert.equal(reg.completo, 'unknown');
  assert.deepEqual(svc.consumidos, []);
  assert.equal(C.tieneVentaja('municionInfinita', 'zombis'), false);
});

await prueba('Play: restaurar verifica cada compra y consume los consumibles pendientes', async () => {
  const svc = servicioFalso();
  const verificar = async ({ itemId }) => ({ ok: itemId !== 'desconocido', expira: itemId === 'pase_3m' ? T0 + 30 * DIA : null });
  C.usarProveedorPagos(C.crearProveedorPlay(svc, { verificar }));
  assert.deepEqual(await C.restore(), { ok: true, n: 2 });
  assert.equal(C.isPremium(T0), true);
  assert.equal(C.consumibles().kit, 3);
  assert.deepEqual(svc.consumidos, ['tok-kit']);
});

console.log(`\n${pasadas} pruebas pasaron`);
