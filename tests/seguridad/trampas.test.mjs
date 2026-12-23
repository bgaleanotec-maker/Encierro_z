// Trampas y accidentes del cobro: reloj del celular, compras de prueba en una app publicada, paquetes
// pagados que se pierden si la app muere. Uso: node tests/seguridad/trampas.test.mjs
import assert from 'node:assert/strict';
import { crearPieza } from '../tienda/pieza-falsa.mjs';

const datos = new Map(), copia = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => (datos.has(k) ? datos.get(k) : null), setItem: (k, v) => datos.set(k, String(v)), removeItem: (k) => datos.delete(k) },
  configurable: true, writable: true,
});
const loc = { hostname: 'localhost', protocol: 'https:', search: '' };
Object.defineProperty(globalThis, 'location', { value: loc, configurable: true, writable: true });
const nav = { language: 'es-CO', onLine: true, userAgent: '' };
Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
let conCopia = true, estrictas = 0;
globalThis.indexedDB = {
  open() {
    const luego = (o, ev) => setTimeout(() => o[ev] && o[ev](), 0);
    const db = { createObjectStore() {}, transaction(_, modo, op) {
      if (op && op.durability === 'strict') estrictas++;
      const tx = { objectStore: () => ({
        get(k) { const r = { result: copia.get(k) }; luego(r, 'onsuccess'); return r; },
        put(v, k) { if (conCopia) { copia.set(k, v); luego(tx, 'oncomplete'); } else luego(tx, 'onerror'); return {}; },
      }) };
      return tx;
    } };
    const r = { result: db }; luego(r, 'onsuccess'); return r;
  },
};

const R = new URL('../../www/js/', import.meta.url).href;
const C = await import(R + 'cuenta.js'), P = await import(R + 'prueba.js'), T = await import(R + 'tienda.js'), E = await import(R + 'entorno.js');

const H = 3600e3, DIA = 24 * H, T0 = Date.parse('2027-01-10T12:00:00Z');
let ahora = T0, pasadas = 0, g;
Date.now = () => ahora;
async function abrirApp() {
  C._reiniciarParaPruebas();
  C.usarProveedorPagos(await T.detectarProveedor({ cfg: {}, cobro: { proveedor: 'play', verificarUrl: '' } }));
}
async function prueba(nombre, fn) {
  datos.clear(); copia.clear(); ahora = T0; conCopia = true; estrictas = 0;
  Object.assign(loc, { hostname: 'localhost', protocol: 'https:', search: '' }); nav.userAgent = '';
  g = crearPieza(); globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { NativePurchases: g.pieza } };
  C._reiniciarParaPruebas();
  await fn(); pasadas++; console.log('ok -', nombre);
}

// ---------------------------------------------------------------- compras de mentira en una app publicada
await prueba('app de Android sin el puente de Capacitor: nunca vende de mentira', async () => {
  delete globalThis.Capacitor;
  for (const cfg of [{}, { tiendaSimulada: true }]) for (const proveedor of ['simulado', 'play']) {
    const p = await T.detectarProveedor({ confirmar: async () => true, cfg, cobro: { proveedor } });
    assert.equal(p.nombre, 'pronto', `${proveedor} ${JSON.stringify(cfg)}`);
    assert.equal((await p.comprar('pase_encierro')).ok, false);
  }
});
await prueba('vista web de Android en http://localhost: tampoco es desarrollo (ni compras, ni ?premium=1)', async () => {
  delete globalThis.Capacitor; loc.protocol = 'http:'; loc.search = '?premium=1';
  assert.equal(E.esDesarrollo(), true, 'en el PC sí');
  assert.equal(C.isPremium(), true);
  nav.userAgent = 'Mozilla/5.0 (Linux; Android 15; Pixel; wv) AppleWebKit/537.36 Chrome/140 Mobile';
  assert.equal(E.esDesarrollo(), false);
  assert.equal(C.isPremium(), false);
  assert.notEqual((await T.detectarProveedor({ cfg: {} })).nombre, 'simulado');
});
await prueba('app abierta con Chrome (TWA) y tiendaSimulada olvidada: no vende de mentira', async () => {
  delete globalThis.Capacitor; loc.hostname = 'encierro-z.onrender.com'; loc.search = '?origen=app';
  assert.equal((await T.detectarProveedor({ cfg: { tiendaSimulada: true } })).nombre, 'web');
  (await import(R + 'acceso.js'))._olvidar();
});

// ---------------------------------------------------------------- reloj
await prueba('poner la misma fecha antes de cada partida no congela la prueba: suma lo jugado', () => {
  let interno = 0;
  P.alEmpezarPartida(T0); P.marcarHora(T0 + H, interno);
  for (let i = 0; i < 80; i++) P.marcarHora(T0, interno += H); // reloj siempre en T0, 80 horas de juego
  assert.equal(P.estado(T0), 'terminada');
});
await prueba('reloj bien puesto: jugar no gasta la prueba más rápido que el tiempo real', () => {
  P.alEmpezarPartida(T0);
  for (let m = 0; m <= 120; m++) P.marcarHora(T0 + m * 60e3, m * 60e3);
  assert.equal(P.restante(T0 + 2 * H), 3 * DIA - 2 * H);
  P.marcarHora(T0 + 2 * H - 1500, 121 * 60e3); // la red corrige el reloj segundo y medio hacia atrás
  assert.ok(P.restante(T0 + 2 * H + 60e3) >= 3 * DIA - 2 * H - 61.5e3, 'una corrección normal no cuesta nada');
});
await prueba('atrasar el reloj meses no revive la munición de 24 h, y a quien pagó no se le quita nada', async () => {
  await abrirApp();
  assert.equal((await C.purchase('municion_ilimitada')).ok, true);
  ahora = T0 + 25 * H; P.marcarHora(ahora);
  assert.equal(C.tieneVentaja('municionInfinita', 'zombis'), false, 'venció');
  ahora = T0 - 90 * DIA;
  assert.equal(C.tieneVentaja('municionInfinita', 'zombis'), false, 'sigue vencida con el reloj tres meses atrás');
  ahora = T0 + 25 * H;
  assert.equal((await C.purchase('municion_ilimitada')).ok, true);
  ahora = Date.parse('2020-01-01'); // batería muerta: el celular despierta en 2020, sin internet
  assert.equal(C.tieneVentaja('municionInfinita', 'zombis'), true, 'la recién pagada sigue');
});

// ---------------------------------------------------------------- paquetes pagados y app que muere
await prueba('la app muere antes de que el localStorage llegue al disco: el paquete ya gastado se recupera', async () => {
  await abrirApp();
  const disco = new Map(datos); // lo último que Chrome alcanzó a escribir
  assert.equal((await C.purchase('kit_supervivencia')).ok, true);
  assert.equal(g.gastados.length, 1, 'gastado en Google: ya no lo vuelve a listar');
  assert.ok(estrictas >= 1, 'se esperó a que quedara en el disco');
  datos.clear(); for (const [k, v] of disco) datos.set(k, v);
  await abrirApp(); await C.restore();
  assert.equal(C.consumibles().kit, 3);
  await C.restore();
  assert.equal(C.consumibles().kit, 3, 'una sola vez');
});
await prueba('la copia vieja no devuelve cargas del kit ya usadas', async () => {
  await abrirApp(); await C.purchase('kit_supervivencia');
  C.gastarConsumible('kit', 'zombis');
  await abrirApp(); await C.restore();
  assert.equal(C.consumibles().kit, 2);
});
await prueba('almacenamiento lleno: el paquete no se gasta en Google (lo vuelve a listar o devuelve el dinero)', async () => {
  await abrirApp();
  const poner = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  try { await C.purchase('kit_supervivencia'); } finally { localStorage.setItem = poner; }
  assert.deepEqual(g.gastados, []);
  await abrirApp(); await C.restore();
  assert.equal(C.consumibles().kit, 3, 'se entrega al volver');
  assert.equal(g.gastados.length, 1);
});
await prueba('sin IndexedDB o si falla: se compra igual que antes', async () => {
  conCopia = false; await abrirApp();
  assert.equal((await C.purchase('kit_supervivencia')).ok, true);
  assert.equal(g.gastados.length, 1);
});
await prueba('comprar de nuevo un paquete que Google no alcanzó a gastar: un solo toque', async () => {
  await abrirApp(); g.fallaCierre = true;
  await C.purchase('municion_ilimitada'); g.fallaCierre = false;
  assert.deepEqual(await C.purchase('municion_ilimitada'), { ok: true, id: 'municion_ilimitada' });
  assert.equal(C.activos()[0].restanteMs, 48 * H, 'dos pagos, 48 horas');
  assert.equal(g.gastados.length, 2);
});

console.log(`\n${pasadas} pruebas pasaron`);
