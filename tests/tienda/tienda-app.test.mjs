// Cobro en la app de Android SIN servidor (www/js/tienda-app.js), con una pieza falsa. No prueba a Google:
// eso se hace con cuentas de prueba de licencia. Uso: node tests/tienda/tienda-app.test.mjs
import assert from 'node:assert/strict';
import { crearPieza } from './pieza-falsa.mjs';

const datos = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => (datos.has(k) ? datos.get(k) : null), setItem: (k, v) => datos.set(k, String(v)), removeItem: (k) => datos.delete(k) },
  configurable: true, writable: true,
});
Object.defineProperty(globalThis, 'location', { value: { hostname: 'localhost', protocol: 'https:', search: '' }, configurable: true, writable: true });
const nav = { language: 'es-CO', onLine: true };
Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });

const C = await import(new URL('../../www/js/cuenta.js', import.meta.url).href);
const T = await import(new URL('../../www/js/tienda.js', import.meta.url).href);
const A = await import(new URL('../../www/js/tienda-app.js', import.meta.url).href);

const H = 3600e3, DIA = 24 * H, T0 = Date.parse('2027-01-10T12:00:00Z');
const relojReal = Date.now;
let ahora = T0;
Date.now = () => ahora;
let pasadas = 0, g;
const PLAY = { proveedor: 'play', verificarUrl: '' };
async function abrirApp(cobro = PLAY, verificar) { // como abrir la app de nuevo, con lo guardado en el celular
  C._reiniciarParaPruebas();
  const p = await T.detectarProveedor({ cfg: {}, cobro, verificar });
  C.usarProveedorPagos(p);
  return p;
}
async function prueba(nombre, fn) {
  datos.clear(); ahora = T0; nav.onLine = true;
  g = crearPieza();
  globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { NativePurchases: g.pieza } };
  await fn(); pasadas++; console.log('ok -', nombre);
}

await prueba('el interruptor manda: en "simulado" la app no cobra aunque tenga la pieza', async () => {
  assert.equal((await abrirApp({ proveedor: 'simulado' })).nombre, 'pronto');
  assert.equal((await C.purchase('pase_encierro')).ok, false);
  assert.equal((await T.detectarProveedor({ cfg: {} })).nombre, 'pronto', 'con la configuración real del repositorio');
  assert.equal(g.pedidos.length, 0);
});

await prueba('"play" en la app cobra sin servidor; sin la pieza dice "pronto"; sin Google Play, "sin-conexion"', async () => {
  const p = await abrirApp();
  assert.deepEqual([p.nombre, p.camino, p.puedeComprar], ['play', 'app', true]);
  g.activa = null;
  assert.deepEqual([(await abrirApp()).puedeComprar, (await abrirApp()).motivo], [false, 'sin-conexion']);
  globalThis.Capacitor.Plugins = {};
  assert.equal((await abrirApp()).motivo, 'pronto');
});

await prueba('los precios salen de Google Play, escritos en la moneda del jugador', async () => {
  const m = await T.cargarPrecios(await abrirApp());
  assert.equal(m.get('pase_encierro').texto, 'S/ 12.90');
  assert.equal(m.get('municion_ilimitada').texto, 'S/ 6.90');
  assert.ok([...m.values()].every((x) => x.fuente === 'play'));
});

await prueba('Pase: prepago, se guarda ANTES de confirmarlo a Google, y se confirma desde el celular', async () => {
  await abrirApp();
  let guardado = null;
  g.alCerrar = () => { guardado = C.isPremium(); };
  assert.deepEqual(await C.purchase('pase_encierro'), { ok: true, id: 'pase_encierro' });
  assert.equal(g.pedidos[0].planIdentifier, 'prepago-1a');
  assert.equal(g.pedidos[0].productType, 'subs');
  assert.equal(g.pedidos[0].autoAcknowledgePurchases, false);
  assert.equal(guardado, true);
  assert.deepEqual(g.confirmados, ['tok-1']);
  await C.restore();
  assert.deepEqual(g.confirmados, ['tok-1'], 'no se confirma dos veces');
});

await prueba('si la confirmación falla, el Pase queda activo y se confirma al volver a abrir', async () => {
  await abrirApp(); g.fallaCierre = true;
  assert.equal((await C.purchase('pase_encierro')).ok, true);
  assert.deepEqual(g.confirmados, []);
  g.fallaCierre = false;
  await abrirApp(); await C.restore();
  assert.deepEqual(g.confirmados, ['tok-1']);
});

await prueba('paquete: si el gasto falla, no se pierde ni se entrega dos veces, y luego se puede volver a comprar', async () => {
  await abrirApp(); g.fallaCierre = true;
  assert.equal((await C.purchase('kit_supervivencia')).ok, true);
  assert.equal(C.consumibles().kit, 3);
  await abrirApp(); await C.restore();
  assert.equal(C.consumibles().kit, 3, 'Google lo sigue listando: no suma otra vez');
  g.fallaCierre = false; await C.restore();
  assert.deepEqual(g.gastados, ['tok-1']);
  assert.equal((await C.purchase('kit_supervivencia')).ok, true);
  assert.equal(C.consumibles().kit, 6);
});

await prueba('cancelar o rechazar no entrega nada y no inventa la causa', async () => {
  await abrirApp(); g.resultado = 'cancelar';
  assert.deepEqual(await C.purchase('aspecto_oro'), { ok: false, reason: 'no-completada' });
  assert.deepEqual(C.aspectos().comprados, []);
});

await prueba('pago en proceso (PSE, efectivo): nada hasta que se aprueba, y llega solo al volver', async () => {
  await abrirApp(); g.resultado = 'pendiente';
  assert.deepEqual(await C.purchase('municion_ilimitada'), { ok: false, reason: 'pendiente' });
  let r = await C.restore();
  assert.deepEqual([r.n, r.pendientes], [0, 1]);
  assert.deepEqual(g.gastados, []);
  g.aprobar(); ahora += 5 * H;
  r = await C.restore();
  assert.deepEqual(r.ids, ['municion_ilimitada']);
  assert.equal(C.activos()[0].hasta, T0 + 29 * H, 'las 24 h cuentan desde que se entrega');
});

await prueba('celular nuevo: vuelven el Pase y los aspectos', async () => {
  await abrirApp();
  await C.purchase('pase_encierro'); await C.purchase('aspecto_oxido');
  datos.clear(); await abrirApp();
  assert.equal(C.isPremium(), false);
  const r = await C.restore();
  assert.deepEqual([r.n, r.nuevos], [2, 2]);
  assert.equal(C.isPremium(), true);
  assert.equal(C.aspectos().puesto, 'aspecto_oxido');
  assert.equal((await C.restore()).nuevos, 0, 'la segunda vez no hay nada nuevo que anunciar');
});

await prueba('"ya lo tienes" recupera la compra en vez de cobrar otra vez', async () => {
  await abrirApp(); await C.purchase('aspecto_oro');
  datos.clear(); await abrirApp();
  assert.deepEqual(await C.purchase('aspecto_oro'), { ok: true, id: 'aspecto_oro' });
  assert.equal(g.compras.length, 1);
});

await prueba('extender el Pase deja uno solo, con el token nuevo', async () => {
  await abrirApp();
  await C.purchase('pase_encierro'); await C.purchase('pase_encierro');
  assert.equal(C.getPase().token, 'tok-2');
  assert.deepEqual(g.confirmados, ['tok-1', 'tok-2']);
});

await prueba('vencido o reembolsado: se quita 48 h después de que Google deja de listarlo', async () => {
  await abrirApp();
  await C.purchase('pase_encierro'); await C.purchase('aspecto_oro');
  g.quitar('pase_encierro'); g.quitar('aspecto_oro');
  await C.restore();
  assert.equal(C.isPremium(), true, 'una sola lista vacía puede ser una consulta fallida');
  ahora += 47 * H; await C.restore();
  assert.equal(C.isPremium(), true);
  ahora += H; await C.restore();
  assert.equal(C.isPremium(), false);
  assert.deepEqual(C.aspectos(), { comprados: [], puesto: null });
});

await prueba('una consulta fallida (lista vacía) no quita nada si luego responde', async () => {
  await abrirApp(); await C.purchase('pase_encierro');
  g.falla = true; await C.restore();
  ahora += 20 * H; g.falla = false; await C.restore();
  ahora += 40 * H; g.falla = true; await C.restore();
  assert.equal(C.isPremium(), true);
});

await prueba('sin internet el Pase vale 7 días; al volver la conexión, sigue', async () => {
  await abrirApp(); await C.purchase('pase_encierro');
  nav.onLine = false; g.falla = true;
  ahora += 3 * DIA; await C.restore();
  ahora += 3 * DIA; await C.restore();
  assert.equal(C.isPremium(), true, 'sin internet, la lista vacía no cuenta como ausencia');
  ahora += 2 * DIA;
  assert.equal(C.isPremium(), false, 'más de 7 días sin preguntar');
  nav.onLine = true; g.falla = false; await C.restore();
  assert.equal(C.isPremium(), true);
});

await prueba('lo comprado en la demo no pasa a la tienda real', async () => {
  C._reiniciarParaPruebas();
  C.otorgar('pase_encierro', { fuente: 'simulado', expira: T0 + 90 * DIA });
  await abrirApp(); await C.restore();
  assert.equal(C.isPremium(), false);
});

await prueba('con servidor (opcional): da la fecha exacta, y sin respuesta no se pide pagar otra vez', async () => {
  let red = true;
  const verificar = async ({ itemId, tipo }) => (red ? { ok: true, expira: tipo === 'suscripcion' ? T0 + 92 * DIA : null, itemId } : { ok: false, razon: 'sin-conexion' });
  await abrirApp(PLAY, verificar);
  await C.purchase('pase_encierro');
  assert.equal(C.getPase().expira, T0 + 92 * DIA);
  red = false;
  assert.deepEqual(await C.purchase('kit_supervivencia'), { ok: false, reason: 'por-comprobar' });
  assert.deepEqual(C.consumibles(), {});
  assert.deepEqual(g.gastados, [], 'sin comprobar no se gasta: sigue esperando');
  red = true; await C.restore();
  assert.equal(C.consumibles().kit, 3);
});

await prueba('la razón de un error se traduce sin mostrar el texto técnico', () => {
  assert.equal(A.razonDe(new Error('Purchase is not purchased')), 'no-completada');
  assert.equal(A.razonDe({ message: 'Purchase is pending' }), 'pendiente');
  assert.equal(A.razonDe('Item already owned'), 'ya-lo-tienes');
  assert.equal(A.razonDe('Billing service timeout'), 'sin-conexion');
  assert.equal(A.razonDe(null), 'error');
});

Date.now = relojReal;
console.log(`\n${pasadas} pruebas pasaron`);
