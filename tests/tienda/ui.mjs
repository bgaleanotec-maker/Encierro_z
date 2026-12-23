// Tienda en el juego (DOM simulado, demo en localhost): prueba que empieza en la primera partida,
// compra de prueba con confirmación, munición ilimitada y kit solo en Zombis.
// Uso: node tests/tienda/ui.mjs
import { instalar, el, errores } from '../juego/dom.mjs';
import { pathToFileURL } from 'node:url';

instalar({ W: 1280, H: 720, url: 'http://localhost:8080/' });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const tick = () => new Promise((r) => setTimeout(r, 5));

const C = await import(pathToFileURL(base + '/js/cuenta.js').href);
C._sinCobroParaPruebas(false); // pruebas del Pase y de la prueba de 3 días: como si ya se cobrara (abiertoSinCobro aparte)
await import(pathToFileURL(base + '/js/main.js').href);
const TU = await import(pathToFileURL(base + '/js/tienda-ui.js').href);
const P = await import(pathToFileURL(base + '/js/prueba.js').href);
const Cb = await import(pathToFileURL(base + '/js/combate.js').href);
const Gr = await import(pathToFileURL(base + '/js/granadas.js').href);
const W = await import(pathToFileURL(base + '/js/weapons.js').href);
const { G, paso } = globalThis.__juego;
for (let i = 0; i < 20; i++) await tick();

const { capa, cuerpo, linea } = TU._capas();
ok(TU._estado().prov === 'simulado', `localhost usa la tienda simulada (${TU._estado().prov})`);
ok(linea && /primera partida activa 3 días/.test(linea.textContent), `línea de prueba en el título: "${linea && linea.textContent}"`);
ok(P.estado() === 'no-iniciada', 'abrir el juego no empieza la prueba');

// --- abrir la tienda desde el título
TU.abrir();
ok(capa.hidden === false && TU._estado().abierta, 'la tienda se abre');
const html = cuerpo.innerHTML;
ok(/Modo demostración/.test(html), 'avisa que es una demostración');
ok((html.match(/Precio de referencia/g) || []).length === 9, 'cada precio de la demo dice "Precio de referencia"');
ok((html.match(/data-acc="cerrar"/g) || []).length === 2, 'Cerrar arriba y abajo');
ok(/un solo pago por 3 meses y no se renueva solo/.test(html) && !/Se renueva cada/.test(html), 'dice que el Pase es un solo pago, sin renovación');
ok(/Sin cajas de botín/.test(html) && /solo cuentan en Zombis/.test(html), 'línea legal: sin cajas de botín y regla de Zombis');
ok([...TU._estado().precios.values()].every((p) => p.fuente === 'referencia' && p.texto !== '—'), 'precios de referencia cargados');

// --- compra de prueba: confirmación clara y cancelar no da nada
let compra = TU._comprar('kit_supervivencia');
await tick();
ok(TU._estado().dialogo && /Compra de prueba — no se cobra nada/.test(cuerpo.innerHTML), 'pide confirmar "Compra de prueba — no se cobra nada"');
TU._cerrarDialogo(false);
await compra;
ok(!C.consumibles().kit && /Compra cancelada. No se cobró nada./.test(TU._estado().mensaje), 'cancelar no entrega nada');
compra = TU._comprar('municion_ilimitada');
await tick();
TU._cerrarDialogo(true);
await compra;
ok(C.tieneVentaja('municionInfinita', 'zombis') && /Listo/.test(TU._estado().mensaje), 'compra de prueba de munición entregada');
ok(/Munición ilimitada activa: quedan 2[34] h \d+ min/.test(cuerpo.innerHTML), 'cuenta regresiva del paquete activo: ' + (cuerpo.innerHTML.match(/Munición ilimitada activa[^<]*/) || ['(no está)'])[0]);
compra = TU._comprar('kit_supervivencia');
await tick();
TU._cerrarDialogo(true);
await compra;
ok(C.consumibles().kit === 3, 'kit: 3 partidas');
TU.cerrar();
ok(capa.hidden === true, 'cerrar la tienda');

// --- primera partida: empieza la prueba y se aplican las ventajas (Zombis)
el('btnSolo').click();
for (let i = 0; i < 3 && G.estado !== 'juego'; i++) el('tutSiguiente').click();
await tick();
ok(G.estado === 'juego', 'empieza la partida');
ok(P.estado() === 'activa', 'la prueba empieza en la primera partida');
ok(/Empezó tu prueba gratis/.test(el("avisoGlobal").textContent), `aviso al empezar: "${el('avisoGlobal').textContent}"`);
ok(G.municionLibre && G.inv.every((w) => w.reserva === Infinity), 'Zombis: munición ilimitada en todas las armas');
ok(C.consumibles().kit === 2, 'Zombis: se gastó una carga del kit');
ok(Gr.inv.granadas === 4 && Cb.C.botiquines === 2 && Cb.C.vidas === 4 && Cb.C.vidasMax === 4, `kit aplicado (granadas ${Gr.inv.granadas}, botiquines ${Cb.C.botiquines}, vidas ${Cb.C.vidas})`);
for (let i = 0; i < 30; i++) paso(1 / 60);
ok(W.disponibilidad(G.inv[1].def, 5, G.app) === 'ok', 'durante la prueba la escopeta está libre');
const disparos = (n) => { const antes = G.inv[G.cur].cargador; let d = 0; for (let i = 0; i < n * 60 && d < n; i++) { G.gatillo = i % 40 < 20; const c = G.fuegoCd; paso(1 / 60); if (G.fuegoCd > c) d++; } G.gatillo = false; return { d, antes, despues: G.inv[G.cur].cargador }; };
let tiros = disparos(20);
ok(tiros.d === 20 && tiros.despues === tiros.antes && G.recargaT < 0, `20 disparos seguidos con la pistola sin gastar balas ni recargar (${tiros.d}, ${tiros.antes} → ${tiros.despues})`);
ok(el('cargadorTexto').textContent === '∞', `el marcador muestra ∞ ("${el('cargadorTexto').textContent}")`);
Cb.reponer(2); Gr.reponer(2);
ok(Cb.C.botiquines === 2 && Gr.inv.granadas === 5, 'la siguiente oleada no quita lo que dio el kit');

// --- Guerra: ninguna ventaja pagada
G.inv = W.crearInventario();
G.modo = { id: 'versus' };
const vendasAntes = Cb.C.vendas;
TU.aplicarEnPartida(null);
ok(G.inv.every((w) => w.reserva !== Infinity || w.def.reservaMax === Infinity), 'Guerra: sin munición ilimitada');
ok(C.consumibles().kit === 2 && Cb.C.vendas === vendasAntes, 'Guerra: el kit no se gasta ni se aplica');
tiros = disparos(2);
ok(tiros.d === 2 && tiros.despues === tiros.antes - 2, `Guerra: cada disparo gasta bala aunque haya munición comprada (${tiros.antes} → ${tiros.despues})`);
G.modo = null;

// --- pausa: botón Tienda y volver
TU.abrir();
ok(G.estado === 'pausa', 'abrir la tienda en medio de una partida solo la pausa');
TU.cerrar();
ok(G.estado === 'juego', 'al cerrar sigue la partida');
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit();
