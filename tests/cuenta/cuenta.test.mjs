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
  C.aplicarPase({ activo: true, plan: 'pase_encierro', expira: '2027-03-01T00:00:00Z', fuente: 'play' });
  assert.equal(C.isPremium(ahora), true);
  assert.equal(C.isPremium(Date.parse('2027-03-02T00:00:00Z')), false, 'vencido');
  C.aplicarPase({ activo: false, plan: 'pase_encierro', expira: null });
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
  C.aplicarPase({ activo: true, plan: 'pase_encierro', expira: null });
  C.aplicarPase({ activo: true, plan: 'pase_encierro', expira: null }); // sin cambio
  C.aplicarPase(null);
  assert.deepEqual(vistos, [[true, 'pase_encierro'], [false, null]]);
  baja();
  C.aplicarPase({ activo: true, expira: null });
  assert.equal(vistos.length, 2);
  assert.equal(typeof C.onEntitlementChange(null), 'function');
});

await prueba('sin tienda conectada responde no-configurado y no toca la red', async () => {
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('no debe usar la red'); };
  try {
    assert.deepEqual(await C.purchase('pase_encierro'), { ok: false, reason: 'no-configurado' });
    assert.deepEqual(await C.restore(), { ok: false, reason: 'no-configurado' });
    assert.deepEqual(await C.signInWithGoogle(), { ok: false, reason: 'no-configurado' });
    assert.deepEqual(C.estadoProveedores(), { pagos: null, auth: null });
    assert.equal(C.isPremium(), false);
  } finally { globalThis.fetch = fetchOriginal; }
});

await prueba('con tienda conectada pasa la orden y traduce la respuesta', async () => {
  const vistos = [];
  C.conectarPagos({ nombre: 'simulado', comprar: async (id) => { vistos.push(id); return { ok: false, razon: 'cancelado' }; }, restaurar: async () => ({ ok: true, recuperadas: 1 }) });
  assert.deepEqual(await C.purchase('pase_encierro'), { ok: false, reason: 'cancelado' });
  assert.deepEqual(await C.restore(), { ok: true });
  assert.deepEqual(vistos, ['pase_encierro']);
  assert.equal(C.estadoProveedores().pagos, 'simulado');
  C.conectarPagos({ nombre: 'roto' });
  assert.equal(C.estadoProveedores().pagos, null, 'una tienda incompleta no se conecta');
});

console.log(`\n${pasadas} pruebas pasaron`);
