// La configuración de cobro (www/js/cobro-config.js) manda: catálogo, reglas, días de prueba,
// interruptor y textos de Play Console. Uso: node tests/cuenta/cobro-config.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const datos = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => (datos.has(k) ? datos.get(k) : null), setItem: (k, v) => datos.set(k, String(v)), removeItem: (k) => datos.delete(k) },
  configurable: true, writable: true,
});
Object.defineProperty(globalThis, 'navigator', { value: { language: 'es-CO' }, configurable: true, writable: true });

const imp = (f) => import(new URL(`../../www/js/${f}`, import.meta.url).href);
const K = await imp('cobro-config.js');
const C = await imp('cuenta.js');
const P = await imp('prueba.js');
const T = await imp('tienda.js');
const I = await imp('i18n.js');
const { COBRO } = K;

let pasadas = 0;
async function prueba(nombre, fn) { datos.clear(); C._reiniciarParaPruebas(); await fn(); pasadas++; console.log('ok -', nombre); }
const H = 3600e3, DIA = 24 * H;
const copia = (o) => JSON.parse(JSON.stringify(o));

await prueba('la configuración del repositorio es válida y arranca en simulado, sin servidor', () => {
  assert.deepEqual(K.revisar(), []);
  assert.equal(COBRO.proveedor, 'simulado');
  assert.equal(COBRO.verificarUrl, '');
  assert.equal(COBRO.prueba.dias, 3);
  assert.ok(Object.isFrozen(COBRO) && Object.isFrozen(COBRO.productos[0].da), 'congelada: nadie la cambia en caliente');
});

await prueba('cuenta.js arma el catálogo, el orden y las reglas desde la configuración', () => {
  assert.deepEqual(Object.keys(C.CATALOGO).sort(), COBRO.productos.map((p) => p.id).sort());
  assert.deepEqual(C.ORDEN_TIENDA.slice(), K.idsTienda());
  assert.equal(C.REGLAS, COBRO.reglas, 'mismo objeto: un solo lugar');
  for (const p of COBRO.productos) {
    const e = C.CATALOGO[p.id];
    assert.equal(e.tipo, p.tipo);
    assert.equal(e.clave, p.clave);
    if (p.horas) assert.equal(e.duracionMs, p.horas * H);
    if (p.cargas) assert.equal(e.cargas, p.cargas);
    if (p.da.ventaja) assert.equal(e.ventaja, p.da.ventaja);
    if (p.da.aspecto) { assert.equal(e.cosmetico, true); assert.deepEqual({ ...e.colores }, { ...p.da.aspecto }); }
    if (p.tipo === 'suscripcion') { assert.equal(e.plan, p.plan.id); assert.equal(e.periodo, 'P3M'); }
  }
  assert.deepEqual({ ...C.CATALOGO.kit_supervivencia.contenido }, { ...COBRO.productos.find((p) => p.id === 'kit_supervivencia').da.contenido });
});

await prueba('ids estables de Play Console', () => {
  assert.deepEqual(COBRO.productos.map((p) => p.id), ['pase_encierro', 'municion_ilimitada', 'kit_supervivencia', 'aspecto_oxido', 'aspecto_camuflaje', 'aspecto_oro', 'sello_sirena', 'sello_cuarentena', 'sello_garra']);
  assert.equal(K.producto('pase_encierro').plan.id, 'prepago-3m');
  assert.equal(K.producto('pase_encierro').plan.renovable, false, 'un solo pago: no se renueva solo');
  assert.equal(C.ID_PASE, 'pase_encierro');
  assert.ok(COBRO.productos.every((p) => !/\d/.test(p.id)), 'ningún id dice precio ni duración: Google no deja cambiarlos');
  assert.deepEqual(K.producto('pase_encierro').ofertas.slice(), [], 'un plan prepago no admite ofertas');
  assert.deepEqual(COBRO.productos.filter((p) => p.tipo === 'consumible').map((p) => p.id), ['municion_ilimitada', 'kit_supervivencia']);
  assert.ok(COBRO.productos.filter((p) => p.tipo === 'permanente').every((p) => /^(aspecto|sello)_/.test(p.id)));
});

await prueba('la prueba dura lo que diga la configuración, y los textos lo dicen', () => {
  assert.equal(P.DURACION_MS, COBRO.prueba.dias * DIA);
  assert.equal(K.duracionPruebaMs({ prueba: { dias: 5 } }), 5 * DIA);
  assert.equal(K.duracionPruebaMs({ prueba: { dias: -1 } }), 0);
  I.setLang('es', { guardar: false });
  assert.match(P.textoRestante(Date.parse('2026-01-01T00:00:00Z')), new RegExp(`activa ${COBRO.prueba.dias} días`));
  I.setLang('en', { guardar: false });
  assert.match(P.textoRestante(Date.parse('2026-01-01T00:00:00Z')), new RegExp(`for ${COBRO.prueba.dias} days`));
  I.setLang('es', { guardar: false });
});

await prueba('revisar() detecta configuraciones que romperían el cobro o las reglas', () => {
  const mal = (cambiar) => { const c = copia(COBRO); cambiar(c); return K.revisar(c); };
  assert.ok(mal((c) => { c.proveedor = 'stripe'; }).some((x) => /proveedor/.test(x)));
  assert.ok(mal((c) => { c.verificarUrl = 'http://x.com'; }).some((x) => /https/.test(x)));
  assert.ok(mal((c) => { c.reglas.ventajasEn.push('guerra'); }).some((x) => /Guerra/.test(x)));
  assert.ok(mal((c) => { c.reglas.armasLibresEn = ['poligono']; }).some((x) => /Guerra/.test(x)));
  assert.ok(mal((c) => { c.reglas.modosGratis = ['zombis']; }).some((x) => /Polígono/.test(x)));
  assert.ok(mal((c) => { c.productos[0].ofertas = [{ id: 'prueba-3d' }]; }).some((x) => /prepago no admite ofertas/.test(x)));
  assert.ok(mal((c) => { c.productos[0].activo = false; }).some((x) => /un solo Pase/.test(x)));
  assert.ok(mal((c) => { c.diasSinConexion = 0; }).some((x) => /diasSinConexion/.test(x)));
  assert.ok(mal((c) => { c.productos[1].id = 'Municion-24H'; }).some((x) => /id inválido/.test(x)));
  assert.ok(mal((c) => { c.productos[1].id = 'android.test.x'; }).some((x) => /id inválido/.test(x)));
  assert.ok(mal((c) => { c.productos[2].id = c.productos[1].id; }).some((x) => /repetido/.test(x)));
  assert.ok(mal((c) => { c.productos[0].plan.id = 'prepago_3m'; }).some((x) => /plan base/.test(x)));
  assert.ok(mal((c) => { c.productos[1].horas = 0; }).some((x) => /sin horas ni cargas/.test(x)));
  assert.ok(mal((c) => { c.productos.push({ id: 'nuevo', tipo: 'consumible', clave: 'x', horas: 1, da: {} }); }).some((x) => /ficha/.test(x)));
  const f = copia(K.FICHAS_PLAY);
  f.municion_ilimitada.es.descripcion = 'x'.repeat(201);
  f.pase_encierro.en.beneficios = ['a', 'b', 'c', 'd', 'e'];
  f.aspecto_oro.es.nombre = 'x'.repeat(56);
  const e = K.revisar(COBRO, f);
  assert.ok(e.some((x) => /municion_ilimitada\.es: descripción/.test(x)));
  assert.ok(e.some((x) => /pase_encierro\.en: hasta 4 beneficios/.test(x)));
  assert.ok(e.some((x) => /aspecto_oro\.es: nombre/.test(x)));
});

await prueba('precios: referencia para cada producto y lista de Play Console con las decisiones de Brian', () => {
  for (const mon of Object.keys(K.PRECIOS_REFERENCIA)) assert.deepEqual(Object.keys(K.PRECIOS_REFERENCIA[mon]).sort(), K.idsTienda().sort());
  assert.equal(T.PRECIOS_REFERENCIA, K.PRECIOS_REFERENCIA, 'tienda.js solo la re-exporta');
  const fila = (p) => K.PRECIOS_PLAY_CONSOLE.find((x) => x.pais === p);
  assert.deepEqual([fila('CO').pase, fila('CO').paquete, fila('CO').aspecto], [9900, 5000, 3900]);
  for (const x of K.PRECIOS_PLAY_CONSOLE.filter((x) => x.moneda === 'USD')) assert.equal(x.pase, 4.99, `${x.pais}: Pase de 5 dólares`);
  for (const x of K.PRECIOS_PLAY_CONSOLE) for (const k of ['pase', 'paquete', 'aspecto']) assert.ok(x[k] > 0, `${x.pais}.${k}`);
});

await prueba('docs/monetizacion.md es el único documento y su lista de productos sale de la configuración', async () => {
  const md = readFileSync(new URL('../../docs/monetizacion.md', import.meta.url), 'utf8');
  const L = await import(new URL('../../scripts/productos-play.mjs', import.meta.url).href);
  assert.equal(L.conTablas(md), md, 'desactualizado: corre npm run cobro:lista');
  assert.equal(existsSync(new URL('../../docs/play-store/productos-play-console.md', import.meta.url)), false);
  for (const p of COBRO.productos) {
    assert.ok(md.includes('`' + p.id + '`'), `falta el id ${p.id}`);
    if (p.plan) assert.ok(md.includes('`' + p.plan.id + '`'), `falta el plan ${p.plan.id}`);
    const f = K.FICHAS_PLAY[p.id];
    for (const l of ['es', 'en']) {
      assert.ok(md.includes(f[l].nombre), `falta el nombre ${l} de ${p.id}`);
      if (f[l].descripcion) assert.ok(md.includes(f[l].descripcion), `falta la descripción ${l} de ${p.id}`);
      for (const b of f[l].beneficios || []) assert.ok(md.includes(b), `falta el beneficio "${b}"`);
    }
  }
});

console.log(`\n${pasadas} pruebas pasaron`);
