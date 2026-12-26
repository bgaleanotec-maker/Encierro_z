// Prueba gratis terminada y sin Pase (DOM simulado, web pública): pantalla de fin una sola vez,
// pistola en Zombis, todas las armas en Polígono y Guerra, escenario con Pase vuelve a uno gratis,
// la tienda dice "Disponible en la app" y no cobra.
// Uso: node tests/tienda/ui-fin.mjs
import { instalar, el, errores } from '../juego/dom.mjs';
import { pathToFileURL } from 'node:url';

const inicio = Date.now() - 4 * 24 * 3600e3;
// ?origen=app: la web pública sin la app es un invitado sin tienda (docs/v2/invitado.md); aquí se prueba la
// tienda de la app web (TWA) sin Google Play Billing, que usa el proveedor "web".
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
C._sinCobroParaPruebas(false); // pruebas del Pase y de la prueba de 3 días: como si ya se cobrara (abiertoSinCobro aparte)
await import(pathToFileURL(base + '/js/main.js').href);
const TU = await import(pathToFileURL(base + '/js/tienda-ui.js').href);
const W = await import(pathToFileURL(base + '/js/weapons.js').href);
const Esc = await import(pathToFileURL(base + '/js/escenarios.js').href);
const { G, paso } = globalThis.__juego;
for (let i = 0; i < 20; i++) await tick();

const { capa, cuerpo, finCapa, linea } = TU._capas();
ok(TU._estado().prov === 'web', `web pública: proveedor "web" (${TU._estado().prov})`);
ok(finCapa.hidden === false && /Terminó tu prueba gratis/.test(finCapa.innerHTML), 'pantalla de fin de prueba al abrir');
ok(/Polígono de tiro con todas las armas/.test(finCapa.innerHTML) && /Entrar a la sala de un amigo/.test(finCapa.innerHTML) && /con pistola/.test(finCapa.innerHTML), 'explica qué sigue gratis');
ok(/No se te cobró nada/.test(finCapa.innerHTML), 'dice que no se cobró nada');
ok(/Terminó tu prueba de 3 días/.test(linea.textContent), `línea del título: "${linea.textContent}"`);
finCapa.dispatch('click', { target: { closest: () => ({ dataset: { acc: 'fin-gratis' } }) } });
ok(finCapa.hidden === true, '"Seguir gratis" la cierra');
ok(Esc.idActual() !== 'hospital' && C.REGLAS.escenariosGratis.includes(Esc.idActual()), `escenario con Pase guardado → vuelve a uno gratis (${Esc.idActual()})`);

// --- Zombis: solo pistola
el('btnSolo').click();
for (let i = 0; i < 3 && G.estado !== 'juego'; i++) el('tutSiguiente').click();
await tick();
ok(G.estado === 'juego', 'empieza la partida');
const esc = G.inv.find((w) => w.def.id === 'escopeta');
const rifle = G.inv.find((w) => w.def.id === 'rifle');
ok(W.disponibilidad(G.inv[0].def, 9, G.app) === 'ok', 'pistola libre');
ok(W.disponibilidad(esc.def, 9, G.app) === 'pase', 'escopeta: "pase"');
ok(W.disponibilidad(rifle.def, 9, false) === 'app' && W.disponibilidad(rifle.def, 9, G.app) === 'pase', 'rifle: "Disponible en la app" sin la app; con la app y sin Pase, "pase"');
el('barraArmas').dispatch('click', { target: { closest: () => ({ dataset: { i: String(G.inv.indexOf(esc)) } }) } });
for (let i = 0; i < 5; i++) paso(1 / 60);
ok(G.cur === 0, 'no cambia a la escopeta');
ok(capa.hidden === false && /tnd-item[^"]* enfoque" data-item="pase_encierro"/.test(cuerpo.innerHTML), 'tocarla abre la tienda con el Pase resaltado');
ok(/viene con el Pase/.test(cuerpo.innerHTML) && /Muy pronto en Google Play/.test(cuerpo.innerHTML) && !/play\.google\.com\/store\/apps/.test(cuerpo.innerHTML), 'explica y, sin ficha publicada, dice "Muy pronto en Google Play" sin enlace roto');
ok(!/data-acc="comprar"/.test(cuerpo.innerHTML), 'en la web no hay botón de compra');
ok(G.estado === 'pausa', 'la partida queda en pausa');
TU.cerrar();
ok(G.estado === 'juego', 'cerrar vuelve a la partida');

// --- Polígono y Guerra: todas las armas
G.modo = { id: 'poligono' };
ok(W.disponibilidad(esc.def, 9, G.app) === 'ok', 'Polígono: escopeta libre');
G.modo = { id: 'versus' };
ok(W.disponibilidad(esc.def, 9, G.app) === 'ok', 'Guerra: mismo arsenal para todos');
G.modo = null;

// --- selector de modos: el duelo de Guerra libre para siempre; Zombis solo, libre
const MU = await import(pathToFileURL(base + '/js/modos-ui.js').href);
const sel = MU.html();
const bloqueGuerra = sel.slice(sel.indexOf('data-modo="guerra"'), sel.indexOf('data-modo="zombis"'));
ok(!/Con el Pase/.test(bloqueGuerra), 'Guerra: sin candado, el duelo es gratis siempre');
const iz = sel.indexOf('data-modo="zombis"'), fz = sel.indexOf('class="ms-modo', iz + 1); // Guerra va primero, Zombis segundo
const bz = sel.slice(iz, fz > 0 ? fz : undefined);
ok(!/Con el Pase/.test(bz.slice(0, bz.indexOf('data-con="amigos"'))), 'Zombis solo: sin candado');
ok(!/Con el Pase/.test(bz.slice(bz.indexOf('data-con="amigos"'))), 'crear sala de Zombis con amigos: gratis siempre, sin candado');
MU.jugar('zombis', 'amigos');
ok(!TU._estado().abierta, 'tocarlo no abre la tienda');
ok(!TU.salaBloqueada('zombis', 8) && !TU._estado().abierta, 'crear la sala de Zombis de hasta 8: libre');
TU.cerrar();
ok(!TU.salaBloqueada('guerra') && !TU._estado().abierta, 'crear el duelo de Guerra: libre');
ok(TU.salaBloqueada('guerra', 3) && /de 3 a 8 jugadores vienen con el Pase/.test(TU._estado().mensaje), 'de 3 a 8: abre el Pase y dice que el duelo es gratis');
TU.cerrar();

// --- opciones de la sala: con la cuenta gratis, el máximo queda en 2 y lo demás ofrece el Pase sin cambiar lo elegido
const L = await import(pathToFileURL(base + '/js/lobby.js').href);
L.formulario('crear');
L.elegir({ modo: 'guerra', lugar: 'remoto', reglas: 'todos' }); L.elegir({ max: 2 });
L.permisos.maximo = (m) => TU.maximoSala(m);
L.permisos.pedirPase = (m, n) => TU.salaBloqueada(m, n);
ok(L.opciones().max === 2 && L.opciones().modo === 'todos', 'duelo de 2');
L.elegir({ max: 5 });
ok(TU._estado().abierta && L.opciones().max === 2, 'pedir 5 abre el Pase; la sala sigue de 2'); TU.cerrar();
L.elegir({ reglas: 'infeccion' });
ok(TU._estado().abierta && L.opciones().modo === 'todos', 'Infección (3 o más) también'); TU.cerrar();
L.elegir({ modo: 'zonas' });
ok(!TU._estado().abierta && L.opciones().modo === 'zonas', 'cambiar la sala a Zombis: libre'); TU.cerrar();
L.elegir({ modo: 'guerra', reglas: 'todos' }); L.elegir({ max: 2 }); TU.cerrar();
L.elegir({ lugar: 'cuarto' });
ok(!TU._estado().abierta && L.opciones().modo === 'cuarto', 'el duelo en el mismo cuarto: libre');

// --- elegir un escenario con Pase en el título
Esc.elegir('cuarentena');
ok(Esc.idActual() !== 'cuarentena', 'escenario con Pase: no se queda');
ok(/Ese escenario viene con el Pase/.test(TU._estado().mensaje), 'y ofrece el Pase');
Esc.elegir('cuarentena', { temporal: true });
ok(Esc.idActual() === 'cuarentena', 'en la sala de un amigo, el escenario del anfitrión sí vale');
Esc.soltarTemporal();
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit();
