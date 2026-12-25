// Cobro todavía simulado con abiertoSinCobro (cobro-config.js): pasados los 3 días nada pide el Pase
// (Zombis, Guerra, escenarios, armas, salas), no hay pantalla ni cuenta de la prueba, y la tienda dice que
// las compras llegan pronto. La regla del invitado sin la app no cambia (tests/juego/v2-invitado.mjs).
// Uso: node tests/tienda/ui-sin-cobro.mjs
import { instalar, el, errores } from '../juego/dom.mjs';
import { pathToFileURL } from 'node:url';

const inicio = Date.now() - 10 * 24 * 3600e3;
instalar({ W: 1280, H: 720, url: 'https://encierroz.example.com/?origen=app', storage: {
  'sv.prueba.v1': JSON.stringify({ inicio, visto: inicio, finAvisado: false }),
  'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }),
  'sv.ambiente.v1': JSON.stringify({ escenario: 'hospital' }),
} });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const tick = () => new Promise((r) => setTimeout(r, 5));

const C = await import(pathToFileURL(base + '/js/cuenta.js').href);
const { COBRO } = await import(pathToFileURL(base + '/js/cobro-config.js').href);
ok(COBRO.proveedor === 'simulado' && COBRO.abiertoSinCobro === true && C.sinCobro(), 'cobro simulado y abiertoSinCobro: todo abierto');
await import(pathToFileURL(base + '/js/main.js').href);
const TU = await import(pathToFileURL(base + '/js/tienda-ui.js').href);
const W = await import(pathToFileURL(base + '/js/weapons.js').href);
const Esc = await import(pathToFileURL(base + '/js/escenarios.js').href);
const MU = await import(pathToFileURL(base + '/js/modos-ui.js').href);
const { G } = globalThis.__juego;
for (let i = 0; i < 20; i++) await tick();

const { finCapa, linea, cuerpo } = TU._capas();
ok(finCapa.hidden !== false, '10 días después: no sale la pantalla de fin de prueba');
ok(linea.hidden === true, 'el título no cuenta días de prueba');
ok(Esc.idActual() === 'hospital', 'el escenario guardado (Hospital) se queda');
ok(!/Con el Pase/.test(MU.html()), 'ningún modo ni botón dice "Con el Pase" (Guerra, salas de Zombis)');
MU.jugar('guerra', 'remoto');
ok(!TU._estado().abierta, 'Guerra a distancia no abre la tienda');
ok(TU.salaBloqueada('guerra') === false && TU.salaBloqueada('zombis') === false, 'crear salas: libre');
el('btnSalaCancelar').click();

el('btnSolo').click();
for (let i = 0; i < 3 && G.estado !== 'juego'; i++) el('tutSiguiente').click();
await tick();
ok(G.estado === 'juego', 'empieza la partida');
const esc = G.inv.find((w) => w.def.id === 'escopeta');
ok(W.disponibilidad(esc.def, 9, G.app) === 'ok', 'escopeta: libre');
TU.abrir();
ok(/todo el juego está abierto/.test(cuerpo.innerHTML) && !/Terminó tu prueba/.test(cuerpo.innerHTML), 'la tienda se ve y dice que por ahora todo está abierto');
ok(!/data-acc="comprar"/.test(cuerpo.innerHTML), 'sin botón de compra que no funcionaría');
TU.cerrar();
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit();
