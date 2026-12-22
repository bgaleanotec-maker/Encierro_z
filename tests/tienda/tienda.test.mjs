// Tienda sin pantalla (www/js/tienda.js): proveedor según el entorno, precios locales de Play,
// precios de referencia solo en la web, categoría del modo y "ningún precio fijo fuera de la tabla".
// Uso: node tests/tienda/tienda.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const datos = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => (datos.has(k) ? datos.get(k) : null), setItem: (k, v) => datos.set(k, String(v)), removeItem: (k) => datos.delete(k) },
  configurable: true, writable: true,
});
const loc = { hostname: 'encierroz.example.com', protocol: 'https:', search: '' };
Object.defineProperty(globalThis, 'location', { value: loc, configurable: true, writable: true });
Object.defineProperty(globalThis, 'navigator', { value: { language: 'es-CO', languages: ['es-CO', 'es'] }, configurable: true, writable: true });

const T = await import(new URL('../../www/js/tienda.js', import.meta.url).href);
const C = await import(new URL('../../www/js/cuenta.js', import.meta.url).href);

let pasadas = 0;
async function prueba(nombre, fn) {
  datos.clear(); Object.assign(loc, { hostname: 'encierroz.example.com', protocol: 'https:', search: '' });
  delete globalThis.getDigitalGoodsService; delete globalThis.Capacitor;
  C._reiniciarParaPruebas();
  await fn(); pasadas++; console.log('ok -', nombre);
}

await prueba('web pública: proveedor "web" (se compra en la app), con precio de referencia', async () => {
  const p = await T.detectarProveedor({ cfg: {} });
  assert.equal(p.nombre, 'web');
  assert.equal(p.puedeComprar, false);
  const m = await T.cargarPrecios(p, { locale: 'es-CO', moneda: 'COP' });
  assert.equal(m.get('pase_encierro').fuente, 'referencia');
  assert.match(m.get('pase_encierro').texto, /^\$\s?9\.900$/u);
});

await prueba('localhost: proveedor simulado (demo, no cobra)', async () => {
  loc.hostname = 'localhost'; loc.protocol = 'http:';
  const p = await T.detectarProveedor({ confirmar: async () => true, cfg: {} });
  assert.equal(p.nombre, 'simulado');
  assert.equal(p.simulado, true);
});

await prueba('CONFIG.tiendaSimulada activa la demo fuera de localhost (solo si es true)', async () => {
  assert.equal((await T.detectarProveedor({ cfg: { tiendaSimulada: true } })).nombre, 'simulado');
  assert.equal((await T.detectarProveedor({ cfg: { tiendaSimulada: 'si' } })).nombre, 'web');
});

await prueba('app Capacitor: "pronto", sin precios y sin cobros', async () => {
  globalThis.Capacitor = { isNativePlatform: () => true };
  loc.hostname = 'localhost';
  const p = await T.detectarProveedor({ cfg: { tiendaSimulada: true } });
  assert.equal(p.nombre, 'pronto', 'gana sobre la demo');
  const m = await T.cargarPrecios(p);
  assert.ok([...m.values()].every((x) => x.texto === '—' && x.fuente === null), 'sin precios inventados');
});

await prueba('TWA con Digital Goods: proveedor "play" (camino chrome) y precios locales tal cual', async () => {
  let pedido = null;
  globalThis.getDigitalGoodsService = async (url) => {
    pedido = url;
    return {
      async getDetails(ids) {
        return ids.filter((id) => id !== 'aspecto_oro').map((id) => ({ itemId: id, title: id, price: { currency: 'PEN', value: id === 'pase_encierro' ? '16.90' : '5.50' }, freeTrialPeriod: id === 'pase_encierro' ? 'P3D' : '' }));
      },
    };
  };
  globalThis.Capacitor = { isNativePlatform: () => true }; // la TWA no es Capacitor, pero si ambos existen gana Play
  const p = await T.detectarProveedor({ cfg: {}, cobro: { proveedor: 'play' }, verificar: async () => ({ ok: true }) });
  assert.equal(pedido, 'https://play.google.com/billing');
  assert.equal(p.nombre, 'play');
  assert.equal(p.camino, 'chrome');
  assert.equal(p.puedeComprar, true);
  const m = await T.cargarPrecios(p, { locale: 'es-PE' });
  assert.equal(m.get('pase_encierro').fuente, 'play');
  assert.equal(m.get('pase_encierro').moneda, 'PEN');
  assert.equal(m.get('pase_encierro').valor, 16.9);
  assert.match(m.get('pase_encierro').texto, /16[.,]90/);
  assert.equal(m.get('pase_encierro').pruebaGratis, 'P3D');
  assert.equal(m.get('aspecto_oro').texto, '—', 'si Play no lo devuelve: "—", nunca un precio de referencia');
  assert.equal(m.get('aspecto_oro').fuente, null);
});

await prueba('Play que falla al cargar: todo queda en "—"', async () => {
  const prov = C.crearProveedorPlay({ getDetails: async () => { throw new Error('sin red'); } }, {});
  const m = await T.cargarPrecios(prov);
  assert.ok([...m.values()].every((x) => x.texto === '—'));
});

await prueba('getDigitalGoodsService que rechaza (no es TWA de Play): sigue con el siguiente', async () => {
  globalThis.getDigitalGoodsService = async () => { throw new Error('no soportado'); };
  assert.equal((await T.detectarProveedor({ cfg: {} })).nombre, 'web');
});

await prueba('moneda de referencia y formato', () => {
  assert.equal(T.monedaReferencia({ language: 'es-CO' }, 'UTC'), 'COP');
  assert.equal(T.monedaReferencia({ language: 'es' }, 'America/Bogota'), 'COP');
  assert.equal(T.monedaReferencia({ language: 'es-MX' }, 'America/Mexico_City'), 'USD');
  assert.equal(T.monedaReferencia({ language: 'en-US' }, 'America/New_York'), 'USD');
  assert.match(T.formatearPrecio(4.99, 'USD', 'en-US'), /^\$4\.99$/);
  assert.match(T.formatearPrecio(9900, 'COP', 'es-CO'), /^\$\s?9\.900$/u);
  assert.equal(T.formatearPrecio(NaN, 'USD'), '—');
  assert.equal(T.formatearPrecio(5, ''), '—');
});

await prueba('referencia: Pase 9.900 COP o 4,99 USD; paquetes 5.000 COP; aspectos desde 3.900 COP', () => {
  assert.equal(T.PRECIOS_REFERENCIA.COP.pase_encierro, 9900);
  assert.equal(T.PRECIOS_REFERENCIA.USD.pase_encierro, 4.99);
  assert.equal(T.PRECIOS_REFERENCIA.COP.municion_ilimitada, 5000);
  assert.equal(T.PRECIOS_REFERENCIA.COP.kit_supervivencia, 5000);
  assert.equal(Math.min(T.PRECIOS_REFERENCIA.COP.aspecto_oro, T.PRECIOS_REFERENCIA.COP.aspecto_oxido, T.PRECIOS_REFERENCIA.COP.aspecto_camuflaje), 3900);
  for (const mon of Object.keys(T.PRECIOS_REFERENCIA)) assert.deepEqual(Object.keys(T.PRECIOS_REFERENCIA[mon]).sort(), C.ORDEN_TIENDA.slice().sort(), `${mon}: un precio por producto`);
});

await prueba('categoría del modo', () => {
  assert.equal(T.categoriaModo({ modo: null }), 'zombis');
  assert.equal(T.categoriaModo({ modo: { id: 'zonas' } }), 'zombis');
  assert.equal(T.categoriaModo({ modo: { id: 'versus' } }), 'guerra');
  assert.equal(T.categoriaModo({ modo: { id: 'guerra-cuarto' } }), 'guerra');
  assert.equal(T.categoriaModo({ modo: { id: 'poligono' } }), 'poligono');
  assert.equal(T.categoriaModo({ modo: { id: 'versus' }, categoria: 'zombis' }), 'zombis', 'G.categoria gana');
  assert.equal(T.categoriaModo(null), 'zombis');
});

await prueba('verificador: solo con URL https (cobro-config) y manda paquete, producto y token', async () => {
  assert.equal(T.crearVerificador({ verificarUrl: '' }), null);
  assert.equal(T.crearVerificador({ verificarUrl: 'http://inseguro' }, async () => {}), null);
  let enviado = null;
  const v = T.crearVerificador({ verificarUrl: 'https://api.ejemplo/compras' }, async (url, op) => {
    enviado = { url, op };
    return { ok: true, json: async () => ({ ok: true, expira: 123 }) };
  }, 'co.x');
  assert.deepEqual(await v({ itemId: 'pase_encierro', purchaseToken: 'tok', tipo: 'suscripcion' }), { ok: true, expira: 123 });
  const cuerpo = JSON.parse(enviado.op.body);
  assert.equal(enviado.url, 'https://api.ejemplo/compras');
  assert.equal(cuerpo.paquete, 'co.x');
  assert.equal(cuerpo.purchaseToken, 'tok');
  assert.ok(enviado.op.signal, 'con tiempo límite');
  const malo = T.crearVerificador({ verificarUrl: 'https://api.ejemplo/compras' }, async () => ({ ok: false }));
  assert.deepEqual(await malo({}), { ok: false, razon: 'sin-conexion' }, 'servidor caído');
  const caido = T.crearVerificador({ verificarUrl: 'https://api.ejemplo/compras' }, async () => { throw new Error('sin red'); });
  assert.deepEqual(await caido({}), { ok: false, razon: 'sin-conexion' }, 'sin red: se vuelve a preguntar después');
  const pend = T.crearVerificador({ verificarUrl: 'https://api.ejemplo/compras' }, async () => ({ ok: true, json: async () => ({ ok: false, razon: 'pendiente' }) }));
  assert.deepEqual(await pend({}), { ok: false, razon: 'pendiente' });
});

await prueba('interruptor en "simulado": la TWA de Play no cobra (dice "pronto"), aunque haya servidor', async () => {
  let pedidos = 0;
  globalThis.getDigitalGoodsService = async () => ({ async getDetails() { pedidos++; return []; } });
  const p = await T.detectarProveedor({ cfg: {}, cobro: { proveedor: 'simulado', verificarUrl: 'https://api.ejemplo' } });
  assert.equal(p.nombre, 'pronto');
  assert.equal(p.puedeComprar, false);
  assert.equal(pedidos, 0);
  // y con la configuración real del repositorio (hoy: simulado)
  assert.equal((await T.detectarProveedor({ cfg: {} })).nombre, 'pronto');
});

await prueba('enlace del Pase en Google Play', () => {
  assert.equal(T.enlaceSuscripciones('co.cumpliasoft.encierroz'), 'https://play.google.com/store/account/subscriptions?sku=pase_encierro&package=co.cumpliasoft.encierroz');
});

await prueba('ningún precio fijo fuera de la tabla de referencia', () => {
  const www = new URL('../../www/', import.meta.url).pathname;
  const precio = /\b(?:19[.,]?900|9[.,]900|9900|3[.,]900|3900)\b/; // en todo www/
  const decimal = /\b(?:4[.,]99|1[.,]99|1[.,]49|0[.,]99)\b/; // solo en la tienda, la cuenta, la prueba, i18n y el HTML
  const moneda = /(?:\$\s?\d|\d[\d.,]*\s?(?:COP|USD|MXN|PEN|CLP|ARS|EUR|pesos|d[oó]lares|dollars)\b|\b(?:COP|USD|US\$)\s?\d)/i;
  const archivos = [];
  const recorrer = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== 'vendor') recorrer(p); } else if (/\.(js|html)$/.test(f)) archivos.push(p); } };
  recorrer(www);
  const malos = [];
  for (const f of archivos) {
    let src = readFileSync(f, 'utf8');
    if (f.endsWith('/js/cobro-config.js')) {
      const a = src.indexOf('// inicio-precios-referencia'), b = src.indexOf('// fin-precios-referencia');
      assert.ok(a > 0 && b > a, 'la tabla está marcada');
      assert.equal(src.indexOf('// inicio-precios-referencia', a + 1), -1, 'una sola tabla');
      src = src.slice(0, a) + src.slice(b);
    }
    const lineas = src.split('\n');
    lineas.forEach((l, i) => {
      if (/^\s*(?:\*|\/\*)/.test(l)) return; // los comentarios pueden explicar precios
      const cod = l.replace(/\/\/.*$/, '');
      const propio = /\/i18n\//.test(f) || f.endsWith('.html') || /(?:tienda|cuenta|prueba|cobro)[\w-]*\.js$/.test(f);
      if (precio.test(cod) || (propio && (moneda.test(cod) || decimal.test(cod)))) malos.push(`${f.replace(www, '')}:${i + 1}: ${l.trim().slice(0, 90)}`);
    });
  }
  assert.deepEqual(malos, [], 'precios fijos encontrados');
});

console.log(`\n${pasadas} pruebas pasaron`);
