// Pruebas de la tienda sin navegador ni cuenta de Google. Uso: node tests/tienda/tienda.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

process.env.TZ = 'America/Bogota';
const raiz = new URL('../../www/js/tienda/', import.meta.url);
const imp = (f) => import(new URL(f, raiz).href);
const { TIENDA, revisar } = await imp('config.js');
const { crearTienda } = await imp('nucleo.js');
const D = await imp('derechos.js');
const { crearSimulado } = await imp('proveedores/simulado.js');
const { crearPlayApp, fechaLocal } = await imp('proveedores/play-app.js');
const { crearPlayChrome } = await imp('proveedores/play-chrome.js');
const { crearVerificador } = await imp('verificador.js');
const { FICHAS, PAISES } = await imp('precios-sugeridos.js');
const { TEXTOS, tiempo } = await imp('textos.js');
const Asp = await imp('aspectos.js');
(await imp('../i18n.js')).setLang('es');

const H = D.HORA, DIA = D.DIA;
let pasadas = 0;
async function prueba(nombre, fn) { try { await fn(); pasadas++; console.log('ok -', nombre); } catch (e) { process.exitCode = 1; console.log('FALLA -', nombre, '\n   ', e.message); } }

const nube = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const con = (cambios) => { const c = structuredClone(TIENDA); cambios(c); return c; };
/** Un celular (almacén propio) con una cuenta de Google (nube) y un reloj que se puede mover. */
function mundo({ cfg = TIENDA, google = nube(), celular = nube(), reloj = { t: Date.parse('2027-01-20T12:00:00Z') }, respuesta = 'comprar', proveedor, verificar } = {}) {
  const w = { reloj, google, celular, respuesta };
  w.play = proveedor || crearSimulado({ almacen: google, reloj: () => reloj.t, preguntar: async () => w.respuesta });
  w.t = crearTienda({ cfg, proveedor: w.play, almacen: celular, reloj: () => reloj.t, verificar, jugador: () => 'jug-1' });
  w.pasa = (ms) => { reloj.t += ms; };
  w.p = (id) => w.t.productos().find((x) => x.id === id);
  return w;
}
const listo = async (o) => { const w = mundo(o); await w.t.iniciar(); return w; };

// ---------------------------------------------------------------- configuración
await prueba('la configuración es válida y no se puede cambiar en marcha', () => {
  assert.deepEqual(revisar(), []);
  assert.ok(Object.isFrozen(TIENDA.productos[0].da));
  assert.equal(TIENDA.prueba.dias, 3);
  assert.equal(TIENDA.cobro.proveedor, 'simulado', 'se publica simulada hasta que haya cuenta de Play Console');
});
await prueba('revisar() detecta los errores que costarían dinero', () => {
  assert.equal(revisar(con((c) => { c.cobro.proveedor = 'play-chrome'; })).length, 1, 'Chrome sin servidor');
  assert.equal(revisar(con((c) => { c.modos.guerra.ventajas = true; })).length, 1, 'ventajas en Guerra');
  assert.equal(revisar(con((c) => { c.productos[1].id = 'Munición'; })).length, 1, 'id que Play rechaza');
  assert.equal(revisar(con((c) => { c.productos[1].id = 'pase_encierro'; })).length, 1, 'id repetido');
  assert.equal(revisar(con((c) => { c.cobro.verificador = 'http://x.co'; })).length, 1, 'servidor sin https');
});
await prueba('los precios no están en el código de la tienda real', () => {
  const lista = ['config.js', 'nucleo.js', 'derechos.js', 'ui.js', 'index.js', 'textos.js', 'verificador.js', 'proveedores/play-app.js', 'proveedores/play-chrome.js'];
  for (const f of lista) {
    const s = readFileSync(new URL(f, raiz), 'utf8');
    assert.ok(!/from '[^']*precios-sugeridos/.test(s), `${f} no lee los precios sugeridos`);
    assert.ok(!/\b(9[.,]?900|5[.,]?000|3[.,]?900|4[.,]99|1[.,]99|1[.,]49)\b/.test(s), `${f} no trae precios`);
  }
});
await prueba('ficha de Play Console: todos los productos, países, idiomas y límites de texto', () => {
  assert.deepEqual(Object.keys(FICHAS).sort(), TIENDA.productos.map((p) => p.id).sort());
  for (const [id, f] of Object.entries(FICHAS)) {
    for (const P of PAISES) assert.ok(f.precios[P.pais] > 0, `${id} en ${P.pais}`);
    for (const l of ['es', 'en']) {
      assert.ok(f[l].nombre.length <= 25, `${id} nombre ${l}`);
      assert.ok(f[l].descripcion.length <= 200, `${id} descripción ${l}`);
      for (const b of f[l].beneficios || []) assert.ok(b.length <= 40, b);
    }
  }
  assert.equal(FICHAS.pase_encierro.precios.CO, 9900);
  assert.equal(FICHAS.municion_ilimitada.precios.CO, 5000);
  assert.equal(FICHAS.kit_supervivencia.precios.CO, 5000);
  assert.ok(Object.keys(FICHAS).filter((k) => k.startsWith('aspecto_')).every((k) => FICHAS[k].precios.CO >= 3900));
  const doc = readFileSync(new URL('../../docs/monetizacion.md', import.meta.url), 'utf8');
  for (const id of Object.keys(FICHAS)) assert.ok(doc.includes('`' + id + '`'), `docs/monetizacion.md incluye ${id}`);
});
await prueba('la descripción del kit y de la munición coincide con lo que entregan', () => {
  const kit = TIENDA.productos.find((p) => p.id === 'kit_supervivencia').da, mun = TIENDA.productos.find((p) => p.id === 'municion_ilimitada');
  assert.ok(FICHAS.kit_supervivencia.es.descripcion.includes(`${kit.granadas} granadas, ${kit.botiquines} botiquines y ${kit.vidas} vida extra`));
  assert.ok(FICHAS.municion_ilimitada.es.descripcion.includes(`${mun.horas} horas`));
});
await prueba('textos: mismas claves y marcadores en español e inglés', () => {
  assert.deepEqual(Object.keys(TEXTOS.es).sort(), Object.keys(TEXTOS.en).sort());
  const m = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join();
  for (const k of Object.keys(TEXTOS.es)) assert.equal(m(TEXTOS.es[k]), m(TEXTOS.en[k]), k);
  for (const r of ['cancelado', 'rechazado', 'no-completada', 'pendiente', 'por-comprobar', 'no-comprobada', 'sin-conexion', 'ya-lo-tienes', 'en-partida', 'error']) assert.ok(TEXTOS.es[`r_${r}`], r);
});

// ---------------------------------------------------------------- prueba de 3 días
await prueba('la prueba empieza al jugar, no al instalar, y dura 3 días exactos', async () => {
  const w = await listo();
  w.pasa(10 * DIA);
  assert.equal(w.t.estado().prueba.estado, 'sin_empezar');
  assert.equal(w.t.estado().nivel, 'prueba');
  w.t.abrirPartida({ modo: 'solo' }); w.t.cerrarPartida();
  w.pasa(3 * DIA - 1000);
  assert.equal(w.t.estado().nivel, 'prueba');
  assert.equal(w.t.estado().prueba.pocoTiempo, true);
  w.pasa(1000);
  assert.equal(w.t.estado().nivel, 'basico');
});
await prueba('en la prueba todo está abierto y la munición es normal', async () => {
  const w = await listo();
  const p = w.t.abrirPartida({ modo: 'solo' });
  assert.ok(['pistola', 'escopeta', 'rifle', 'magnum', 'arma_futura'].every(p.arma));
  assert.ok(p.crearSala && p.escenario('hospital'));
  assert.equal(p.municionIlimitada, false);
});
await prueba('la duración se cambia en un solo sitio', async () => {
  const w = await listo({ cfg: con((c) => { c.prueba.dias = 7; }) });
  w.t.abrirPartida({ modo: 'solo' }); w.t.cerrarPartida(); w.pasa(6 * DIA);
  assert.equal(w.t.estado().nivel, 'prueba');
});
await prueba('atrasar el reloj del celular no alarga la prueba', async () => {
  const w = await listo();
  w.t.abrirPartida({ modo: 'solo' }); w.t.cerrarPartida();
  w.pasa(4 * DIA); assert.equal(w.t.estado().nivel, 'basico');
  w.pasa(-4 * DIA); assert.equal(w.t.estado().nivel, 'basico');
  const otra = await listo({ celular: w.celular, reloj: w.reloj });
  assert.equal(otra.t.estado().nivel, 'basico', 'también después de reiniciar');
});
await prueba('un reloj dañado que salta años no daña la prueba al corregirse', async () => {
  const w = await listo();
  w.t.abrirPartida({ modo: 'solo' }); w.t.cerrarPartida();
  w.pasa(900 * DIA); w.t.estado(); w.pasa(-900 * DIA + H);
  assert.equal(w.t.estado().nivel, 'prueba');
});
await prueba('si la prueba vence en plena partida, nada cambia hasta terminar', async () => {
  const w = await listo();
  w.t.abrirPartida({ modo: 'solo' }); w.t.cerrarPartida();
  w.pasa(3 * DIA - 60e3);
  const p = w.t.abrirPartida({ modo: 'solo' });
  w.pasa(10 * 60e3);
  assert.ok(w.t.partida().arma('magnum') && p.arma('magnum'));
  w.t.cerrarPartida();
  assert.ok(!w.t.abrirPartida({ modo: 'solo' }).arma('magnum'));
});
await prueba('después de la prueba: pistola, sin crear salas, entrar por invitación gratis', async () => {
  const w = await listo();
  w.t.abrirPartida({ modo: 'solo' }); w.t.cerrarPartida(); w.pasa(5 * DIA);
  const p = w.t.permisos({ modo: 'solo' });
  assert.ok(p.jugar && p.arma('pistola') && !p.arma('rifle') && !p.arma('escopeta') && !p.crearSala);
  assert.ok(p.escenario('apagon') && !p.escenario('hospital'));
  assert.equal(w.t.abrirPartida({ modo: 'todos' }), null, 'no abre Guerra propia');
  assert.ok(w.t.abrirPartida({ modo: 'todos', invitado: true }), 'sí entra a la Guerra de un amigo'); w.t.cerrarPartida();
  assert.ok(w.t.abrirPartida({ modo: 'zonas', invitado: true }).arma('escopeta'), 'invitado con app: al menos lo mismo que un invitado web'); w.t.cerrarPartida();
  assert.ok(w.t.abrirPartida({ modo: 'poligono' }), 'el polígono sigue gratis');
});
await prueba('el invitado en el navegador: solo su sala, sin tienda y sin gastar prueba', async () => {
  const w = mundo({ proveedor: null }); w.t = crearTienda({ almacen: w.celular, reloj: () => w.reloj.t });
  await w.t.iniciar();
  assert.equal(w.t.abrirPartida({ modo: 'solo', web: true }), null);
  const p = w.t.abrirPartida({ modo: 'zonas', web: true, invitado: true });
  assert.ok(p.arma('pistola') && p.arma('escopeta') && !p.arma('rifle') && !p.crearSala && !p.tienda);
  assert.equal(w.t.estado().prueba.estado, 'sin_empezar');
});

// ---------------------------------------------------------------- compras
await prueba('comprar el Pase: abre todo, se confirma a Google y vence a los 3 meses', async () => {
  const w = await listo();
  w.t.abrirPartida({ modo: 'solo' }); w.t.cerrarPartida(); w.pasa(5 * DIA);
  assert.deepEqual(await w.t.comprar('pase_encierro'), { ok: true });
  assert.equal(w.t.estado().nivel, 'pase');
  assert.ok(w.t.permisos({ modo: 'solo' }).arma('magnum'));
  assert.equal((await w.play.compras())[0].confirmada, true);
  w.pasa(80 * DIA); await w.t.sincronizar();
  assert.equal(w.t.estado().nivel, 'pase');
  w.pasa(12 * DIA); await w.t.sincronizar();
  assert.equal(w.t.estado().nivel, 'basico');
});
await prueba('extender el Pase suma 3 meses al final, no los pisa', async () => {
  const w = await listo();
  await w.t.comprar('pase_encierro'); w.pasa(30 * DIA); await w.t.sincronizar();
  assert.equal((await w.t.comprar('pase_encierro')).ok, true);
  w.pasa(130 * DIA); await w.t.sincronizar();
  assert.equal(w.t.estado().nivel, 'pase', 'a los 160 días sigue vigente');
  w.pasa(25 * DIA); await w.t.sincronizar();
  assert.notEqual(w.t.estado().nivel, 'pase');
});
await prueba('comprar el Pase antes de jugar no gasta la prueba', async () => {
  const w = await listo();
  await w.t.comprar('pase_encierro'); w.t.abrirPartida({ modo: 'solo' });
  assert.equal(w.t.estado().prueba.estado, 'sin_empezar');
});
await prueba('los paquetes se venden también durante la prueba', async () => {
  const w = await listo();
  w.t.abrirPartida({ modo: 'solo' }); w.t.cerrarPartida();
  assert.ok(w.p('municion_ilimitada').vendible && w.p('kit_supervivencia').vendible);
});
await prueba('munición: las 24 h empiezan al activarla y se puede volver a comprar', async () => {
  const w = await listo();
  await w.t.comprar('municion_ilimitada'); w.pasa(5 * DIA); await w.t.sincronizar();
  assert.equal(w.t.abrirPartida({ modo: 'solo' }).municionIlimitada, false, 'comprada no es activada'); w.t.cerrarPartida();
  assert.equal((await w.t.comprar('municion_ilimitada')).razon, 'ya-lo-tienes');
  assert.equal((await w.t.usar('municion_ilimitada')).ok, true);
  assert.equal((await w.play.compras()).length, 0, 'gastada en Google');
  w.pasa(23 * H);
  assert.equal(w.t.abrirPartida({ modo: 'zonas' }).municionIlimitada, true);
  w.pasa(2 * H); assert.equal(w.t.partida().municionIlimitada, true, 'no se corta en plena partida'); w.t.cerrarPartida();
  assert.equal(w.t.abrirPartida({ modo: 'zonas' }).municionIlimitada, false); w.t.cerrarPartida();
  assert.equal((await w.t.comprar('municion_ilimitada')).ok, true);
});
await prueba('kit: una sola partida de Zombis, y se puede guardar antes de empezar', async () => {
  const w = await listo();
  await w.t.comprar('kit_supervivencia');
  await w.t.usar('kit_supervivencia'); assert.ok(w.p('kit_supervivencia').enUso);
  assert.ok(w.t.noUsar('kit_supervivencia')); assert.ok(w.p('kit_supervivencia').loTiene);
  await w.t.usar('kit_supervivencia');
  assert.deepEqual({ ...w.t.abrirPartida({ modo: 'todos' }).extra }, { granadas: 0, botiquines: 0, vidas: 0 }, 'en Guerra ni sirve ni se gasta'); w.t.cerrarPartida();
  assert.deepEqual({ ...w.t.abrirPartida({ modo: 'solo' }).extra }, { granadas: 3, botiquines: 2, vidas: 1 }); w.t.cerrarPartida();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(w.t.abrirPartida({ modo: 'solo' }).extra.vidas, 0);
  assert.equal((await w.play.compras()).length, 0);
});
await prueba('Guerra: sin ventajas y con las mismas armas para todos', async () => {
  const a = await listo(), b = await listo();
  await a.t.comprar('pase_encierro'); await a.t.comprar('municion_ilimitada'); await a.t.usar('municion_ilimitada');
  b.t.abrirPartida({ modo: 'solo' }); b.t.cerrarPartida(); b.pasa(9 * DIA);
  for (const modo of ['todos', 'equipos', 'guerra', 'modo_nuevo_sin_registrar']) {
    const pa = a.t.abrirPartida({ modo }), pb = b.t.abrirPartida({ modo, invitado: true });
    assert.equal(pa.municionIlimitada, false, modo);
    for (const x of ['pistola', 'escopeta', 'rifle', 'magnum']) assert.equal(pa.arma(x), pb.arma(x), `${modo} ${x}`);
    a.t.cerrarPartida(); b.t.cerrarPartida();
  }
});
await prueba('aspectos: se compran una vez, se ponen y se quitan', async () => {
  const w = await listo();
  await w.t.comprar('aspecto_pistola_oxido');
  assert.equal(w.t.aspecto('pistola'), 'oxido');
  assert.equal((await w.t.comprar('aspecto_pistola_oxido')).razon, 'ya-lo-tienes');
  w.t.ponerAspecto('pistola', ''); assert.equal(w.t.aspecto('pistola'), '');
  assert.equal(w.t.ponerAspecto('rifle', 'aspecto_rifle_cuarentena'), false, 'no se pone sin comprar');
  Asp.conectar((a) => w.t.aspecto(a)); w.t.ponerAspecto('pistola', 'aspecto_pistola_oxido');
  assert.deepEqual(Asp.color('pistola', 'corredera'), Asp.PALETAS.oxido.corredera);
  assert.equal(Asp.color('pistola', 'guante'), null); assert.equal(Asp.color('escopeta', 'acero'), null);
});
await prueba('nada de compras en plena partida ni por doble toque', async () => {
  const w = await listo();
  w.t.abrirPartida({ modo: 'solo' });
  assert.equal((await w.t.comprar('pase_encierro')).razon, 'en-partida'); w.t.cerrarPartida();
  const [a, b] = await Promise.all([w.t.comprar('pase_encierro'), w.t.comprar('pase_encierro')]);
  assert.deepEqual([a.ok, b.razon], [true, 'ocupado']);
});
await prueba('cancelar o ser rechazado no entrega nada', async () => {
  const w = await listo();
  w.respuesta = 'cancelar'; assert.equal((await w.t.comprar('pase_encierro')).razon, 'cancelado');
  w.respuesta = 'rechazar'; assert.equal((await w.t.comprar('pase_encierro')).razon, 'rechazado');
  assert.equal(w.t.estado().pase.activo, false);
  assert.equal((await w.t.comprar('no_existe')).razon, 'producto-desconocido');
  assert.equal((await w.t.comprar('__proto__')).razon, 'producto-desconocido');
});
await prueba('pago en proceso (PSE, efectivo): se entrega solo cuando Google lo aprueba', async () => {
  const w = await listo(); w.respuesta = 'pendiente';
  assert.equal((await w.t.comprar('municion_ilimitada')).razon, 'pendiente');
  assert.equal((await w.t.sincronizar()).pendientes, 1); assert.ok(!w.p('municion_ilimitada').loTiene);
  w.play.aprobarPendientes();
  assert.equal((await w.t.sincronizar()).recuperadas, 1); assert.ok(w.p('municion_ilimitada').loTiene);
});
await prueba('cambiar de celular o reinstalar recupera Pase, aspectos y paquetes sin activar', async () => {
  const w = await listo();
  for (const id of ['pase_encierro', 'aspecto_pistola_oxido', 'municion_ilimitada']) await w.t.comprar(id);
  w.pasa(10 * DIA);
  const nuevo = await listo({ google: w.google, reloj: w.reloj });
  assert.equal(nuevo.t.estado().nivel, 'pase');
  assert.ok(nuevo.p('aspecto_pistola_oxido').loTiene && nuevo.p('municion_ilimitada').loTiene);
});
await prueba('un paquete ya activado no reaparece, aunque se activara sin internet', async () => {
  const w = await listo();
  await w.t.comprar('municion_ilimitada'); w.play.sim.sinRed = true;
  assert.equal((await w.t.usar('municion_ilimitada')).ok, true, 'sin red también se activa');
  w.play.sim.sinRed = false; await w.t.sincronizar();
  assert.ok(!w.p('municion_ilimitada').loTiene && w.p('municion_ilimitada').enUso);
  assert.equal((await w.play.compras()).length, 0, 'el gasto pendiente se envió al volver la red');
});
await prueba('si falló la confirmación, se repite antes de los 3 días', async () => {
  const w = await listo();
  const bueno = w.play.confirmar; w.play.confirmar = async () => { throw new Error('red'); };
  assert.equal((await w.t.comprar('pase_encierro')).ok, true);
  w.play.confirmar = bueno; w.pasa(2 * DIA); await w.t.sincronizar(); w.pasa(5 * DIA); await w.t.sincronizar();
  assert.equal(w.t.estado().nivel, 'pase');
});
await prueba('sin internet el Pase sigue 7 días y vuelve al reconectar', async () => {
  const w = await listo(); await w.t.comprar('pase_encierro'); w.play.sim.sinRed = true;
  w.pasa(6 * DIA); await w.t.sincronizar(); assert.equal(w.t.estado().nivel, 'pase');
  w.pasa(2 * DIA); await w.t.sincronizar(); assert.notEqual(w.t.estado().nivel, 'pase');
  w.play.sim.sinRed = false; await w.t.sincronizar(); assert.equal(w.t.estado().nivel, 'pase');
});
await prueba('reembolso: se quita pasada la gracia, no por una sola lista vacía', async () => {
  const w = await listo(); await w.t.comprar('pase_encierro');
  const real = w.play.compras; w.play.compras = async () => [];
  w.pasa(H); await w.t.sincronizar(); assert.equal(w.t.estado().nivel, 'pase', 'una consulta fallida no quita el Pase');
  w.play.compras = real; await w.t.sincronizar();
  w.play.reembolsar('pase_encierro'); w.pasa(H); await w.t.sincronizar(); w.pasa(49 * H); await w.t.sincronizar();
  assert.notEqual(w.t.estado().nivel, 'pase');
});
await prueba('lo simulado nunca cuenta como compra real', async () => {
  const w = await listo(); await w.t.comprar('pase_encierro');
  const plugin = { isBillingSupported: async () => ({ isBillingSupported: true }), getProducts: async () => ({ products: [] }), getPurchases: async () => ({ purchases: [] }) };
  const real = await listo({ celular: w.celular, reloj: w.reloj, proveedor: crearPlayApp({ plugin: () => plugin }) });
  assert.equal(real.t.estado().pase.activo, false); assert.equal(real.t.estado().simulado, false);
});
await prueba('un producto retirado deja de venderse pero quien lo compró lo conserva', async () => {
  const w = await listo(); await w.t.comprar('aspecto_pistola_oxido');
  const cfg = con((c) => { c.productos.find((p) => p.id === 'aspecto_pistola_oxido').activo = false; });
  const v = await listo({ cfg, google: w.google, celular: w.celular, reloj: w.reloj });
  assert.equal(v.t.aspecto('pistola'), 'oxido'); assert.equal(v.p('aspecto_pistola_oxido').vendible, false);
  assert.equal((await listo({ cfg })).p('aspecto_pistola_oxido'), undefined);
});
await prueba('almacenamiento dañado o bloqueado no rompe el juego', async () => {
  const roto = nube(); roto.setItem('sv.tienda.v1', '{basura'); roto.setItem('sv.tienda.simulado.v1', '{"compras":{"pase_encierro":{"token":5}},"porConsumir":7,"activos":[1]}');
  const w = await listo({ celular: roto }); assert.ok(w.t.abrirPartida({ modo: 'solo' }));
  const b = await listo({ celular: { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } } }); assert.ok(b.t.abrirPartida({ modo: 'solo' }));
  const s = crearTienda({ almacen: null }); await s.iniciar(); assert.ok(s.abrirPartida({ modo: 'solo' }));
});

// ---------------------------------------------------------------- Google Play en la app (complemento falso)
function pluginFalso(estado) {
  const f = (ms) => { const d = new Date(ms - 5 * H); return d.toISOString().slice(0, 19) + 'Z'; }; // hora de Bogotá con "Z", como el complemento
  return {
    llamadas: [],
    async isBillingSupported() { return { isBillingSupported: true }; },
    async getProducts({ productIdentifiers, productType }) {
      return { products: productIdentifiers.map((id) => (productType === 'subs' ? { identifier: 'prepago-3m', planIdentifier: id, priceString: '$ 9.900' } : { identifier: id, priceString: 'US$ 1,99' })) };
    },
    async purchaseProduct(o) { this.llamadas.push(o); if (estado.error) throw new Error(estado.error); const c = { purchaseToken: 'tk' + (estado.l.length + 1), productIdentifier: o.productIdentifier, purchaseDate: f(estado.t), isAcknowledged: false, purchaseState: '1' }; estado.l.push(c); return c; },
    async getPurchases() { return { purchases: estado.l }; },
    async acknowledgePurchase({ purchaseToken }) { estado.l.find((c) => c.purchaseToken === purchaseToken).isAcknowledged = true; },
    async consumePurchase({ purchaseToken }) { estado.l = estado.l.filter((c) => c.purchaseToken !== purchaseToken); },
  };
}
await prueba('play-app: precio de Google, plan prepago, confirmación propia y restauración', async () => {
  const reloj = { t: Date.parse('2027-01-20T12:00:00Z') }, e = { l: [], t: reloj.t }, pl = pluginFalso(e);
  const w = await listo({ reloj, proveedor: crearPlayApp({ plugin: () => pl }) });
  assert.equal(w.p('pase_encierro').precio, '$ 9.900'); assert.equal(w.p('kit_supervivencia').precio, 'US$ 1,99');
  assert.equal((await w.t.comprar('pase_encierro')).ok, true);
  const o = pl.llamadas[0];
  assert.deepEqual([o.productType, o.planIdentifier, o.autoAcknowledgePurchases, o.appAccountToken], ['subs', 'prepago-3m', false, 'jug-1']);
  assert.equal(e.l[0].isAcknowledged, true);
  assert.equal(new Date(w.t.estado().pase.vence).toISOString(), '2027-04-20T12:00:00.000Z', 'la fecha no se corre 5 horas');
  assert.equal(w.t.estado().pase.aprox, true);
  await w.t.comprar('municion_ilimitada'); assert.equal(pl.llamadas[1].productType, 'inapp'); assert.equal(pl.llamadas[1].planIdentifier, undefined);
  const nuevo = await listo({ reloj, proveedor: crearPlayApp({ plugin: () => pl }) }); assert.equal(nuevo.t.estado().nivel, 'pase');
});
await prueba('play-app: extensión del Pase vigente aunque la fecha estimada ya pasó', async () => {
  const reloj = { t: Date.parse('2027-01-20T12:00:00Z') }, e = { l: [], t: reloj.t }, pl = pluginFalso(e);
  const w = await listo({ reloj, proveedor: crearPlayApp({ plugin: () => pl }) }); await w.t.comprar('pase_encierro');
  w.pasa(120 * DIA); await w.t.sincronizar(); // Google lo sigue listando: manda Google
  assert.equal(w.t.estado().nivel, 'pase'); assert.equal(w.t.estado().pase.vence, 0);
  e.l = []; await w.t.sincronizar(); assert.notEqual(w.t.estado().nivel, 'pase', 'vencido y ya no listado: se cierra de una vez');
});
await prueba('play-app: errores del complemento y complemento sin instalar', async () => {
  const e = { l: [], t: 0 }, pl = pluginFalso(e), w = await listo({ proveedor: crearPlayApp({ plugin: () => pl }) });
  for (const [m, r] of [['Purchase is pending', 'pendiente'], ['Purchase is not purchased', 'no-completada'], ['BILLING_SETUP_FAILED', 'sin-conexion'], ['???', 'error']]) { e.error = m; assert.equal((await w.t.comprar('pase_encierro')).razon, r, m); }
  const s = await listo({ proveedor: crearPlayApp({ plugin: () => null }) });
  assert.equal(s.t.estado().abierta, false); assert.equal((await s.t.comprar('pase_encierro')).razon, 'no-disponible'); assert.ok(s.t.abrirPartida({ modo: 'solo' }), 'el juego sigue');
  assert.equal(fechaLocal('2027-01-20T07:00:00Z'), Date.parse('2027-01-20T12:00:00Z')); assert.equal(fechaLocal('nada'), 0);
});

// ---------------------------------------------------------------- Google Play en Chrome (TWA)
function chromeFalso(g) {
  return {
    async getDigitalGoodsService() {
      return {
        async getDetails(ids) { return ids.map((id) => ({ itemId: id, price: { currency: 'COP', value: '5000.00' } })); },
        async listPurchases() { return g.l.map((c) => ({ itemId: c.id, purchaseToken: c.token })); },
        async consume(t) { const c = g.l.find((x) => x.token === t); if (!c || c.pendiente) throw new Error('clientAppError'); g.l = g.l.filter((x) => x !== c); },
      };
    },
    PaymentRequest: class { constructor(m) { this.sku = m[0].data.sku; } async show() { if (g.cancela) throw Object.assign(new Error(''), { name: 'AbortError' }); const c = { id: this.sku, token: 't' + ++g.n, pendiente: g.pendiente }; g.l.push(c); return { details: { purchaseToken: c.token }, async complete() {} }; } },
  };
}
await prueba('play-chrome sin servidor: solo consumibles, y un pago pendiente no se entrega', async () => {
  const g = { l: [], n: 0 }, w = await listo({ proveedor: crearPlayChrome({ entorno: chromeFalso(g) }) });
  assert.equal(w.p('pase_encierro').vendible, false); assert.equal(w.p('aspecto_pistola_oxido').vendible, false);
  assert.equal((await w.t.comprar('municion_ilimitada')).ok, true); assert.equal(g.l.length, 0, 'gastada = confirmada');
  assert.equal((await w.t.usar('municion_ilimitada')).ok, true);
  g.pendiente = true; assert.equal((await w.t.comprar('kit_supervivencia')).razon, 'pendiente'); assert.ok(!w.p('kit_supervivencia').loTiene);
  g.l[0].pendiente = false; await w.t.sincronizar(); assert.ok(w.p('kit_supervivencia').loTiene);
  g.cancela = true; assert.equal((await w.t.comprar('municion_ilimitada')).razon, 'cancelado');
});
await prueba('play-chrome con servidor: el Pase se vende y la fecha la da el servidor', async () => {
  const g = { l: [], n: 0 }, reloj = { t: Date.parse('2027-01-20T12:00:00Z') }, vence = reloj.t + 90 * DIA, pedidos = [];
  let red = true;
  const pedir = async (u, o) => { pedidos.push([u, JSON.parse(o.body)]); if (!red) throw new Error('red'); return { ok: true, json: async () => ({ ok: true, vence, confirmada: true }) }; };
  const w = await listo({ reloj, proveedor: crearPlayChrome({ entorno: chromeFalso(g) }), verificar: crearVerificador('https://cobro.ejemplo.co/', { pedir }) });
  assert.equal((await w.t.comprar('pase_encierro')).ok, true);
  assert.deepEqual(pedidos[0], ['https://cobro.ejemplo.co/v1/compras', { producto: 'pase_encierro', tipo: 'pase', token: 't1', jugador: 'jug-1' }]);
  assert.equal(w.t.estado().pase.vence, vence); assert.equal(w.t.estado().pase.aprox, false);
  red = false; assert.equal((await w.t.comprar('aspecto_pistola_oxido')).razon, 'por-comprobar');
  red = true; await w.t.sincronizar(); assert.equal(w.t.aspecto('pistola'), 'oxido');
  w.pasa(91 * DIA); assert.notEqual(w.t.estado().nivel, 'pase');
});
await prueba('el servidor puede rechazar una compra falsa', async () => {
  const g = { l: [], n: 0 }, pedir = async () => ({ ok: true, json: async () => ({ ok: false, razon: 'invalida' }) });
  const w = await listo({ proveedor: crearPlayChrome({ entorno: chromeFalso(g) }), verificar: crearVerificador('https://cobro.ejemplo.co', { pedir }) });
  assert.equal((await w.t.comprar('pase_encierro')).razon, 'no-comprobada'); assert.equal(w.t.estado().pase.activo, false);
  assert.equal(crearVerificador(null), null);
});

await prueba('tiempos legibles y meses de calendario', () => {
  assert.equal(tiempo(2 * DIA + 5 * H + 59 * 60e3), '2 días y 5 h'); assert.equal(tiempo(DIA), '1 día'); assert.equal(tiempo(3 * H + 10 * 60e3), '3 h y 10 min'); assert.equal(tiempo(5e3), '1 min');
  assert.equal(new Date(D.sumarMeses(Date.parse('2026-11-30T10:00:00Z'), 3)).toISOString().slice(0, 10), '2027-02-28');
});
await prueba('el repositorio no trae claves', () => {
  for (const d of ['', 'proveedores/']) for (const f of readdirSync(new URL(d || '.', raiz)).filter((x) => x.endsWith('.js'))) assert.ok(!/(goog_[A-Za-z0-9]{10}|AIza[\w-]{20}|-----BEGIN|private_key)/.test(readFileSync(new URL(d + f, raiz), 'utf8')), f);
});

console.log(`\n${pasadas} pruebas pasaron`);
