// Guía jugable de la primera partida (guia.js): tras las tarjetas del tutorial, la primera partida de Zombis
// solo empieza con un blanco de práctica en tres pasos (apuntar, disparar, recargar) y luego la oleada 1.
// Se comprueba también que quien ya jugaba no la ve, que "Saltar" funciona y que las pistas salen una sola vez.
// Uso: node tests/juego/guia.mjs
import { instalar, el, errores } from './dom.mjs';

const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 412, H: 860, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, guiaPendiente: true }) } });
const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const Gm = await import(R + 'game.js');
const Guia = await import(R + 'guia.js');
const { settings } = await import(R + 'settings.js');
const pasos = (n) => { for (let i = 0; i < n; i++) paso(1 / 60); };

// 1. Primera partida tras el tutorial: guía activa, sin zombis
el('btnSolo').click();
pasos(30);
ok(G.estado === 'juego', 'empieza la partida');
ok(Guia.guia.activa && Guia.guia.paso === 0, 'sale la guía en el paso 1 (apuntar)');
ok(G.oleada === 0 && Z.enemigos.length === 0, `sin zombis mientras dura la guía (oleada ${G.oleada}, zombis ${Z.enemigos.length})`);

// disparar sin apuntar al blanco no avanza
G.gatillo = true; pasos(3); G.gatillo = false; pasos(20);
ok(Guia.guia.paso === 0, 'un tiro sin apuntar no cuenta');

// 2. Apuntar: poner la mira encima un rato
aim.dragYaw = Guia.guia.yaw; aim.dragPitch = Guia.guia.pitch;
pasos(40);
ok(Guia.guia.paso === 1, 'con la mira encima del blanco pasa al paso 2 (disparar)');

// 3. Disparar con la mira encima
G.fuegoCd = 0; G.latch = false;
G.gatillo = true; pasos(3); G.gatillo = false; pasos(5);
ok(Guia.guia.paso === 2, 'el tiro encima del blanco pasa al paso 3 (recargar)');

// 4. Recargar (botón o gesto: todos pasan por recargar())
pasos(40);
G.recargaT = -1; G.cambioK = 1;
Gm.recargar();
ok(Guia.guia.paso === 3, 'recargar pasa a "¡Listo!"');
pasos(60 * 2.2);
ok(!Guia.guia.activa && G.oleada === 1, `al terminar empieza la oleada 1 (oleada ${G.oleada})`);
ok(settings.guiaPendiente === false, 'la guía queda vista');
ok(!errores.length, `sin errores (${errores.length}) ${errores.slice(0, 2).map(String).join(' | ')}`);

// 5. Siguiente partida: ya no sale
Gm.salir(); pasos(5);
el('btnSolo').click(); pasos(30);
ok(!Guia.guia.activa && G.oleada === 1, 'la segunda partida empieza directo con zombis');

// 6. Pista de recarga: una sola vez, cuando el cargador se vacía
const w = G.inv[G.cur];
ok(settings.pistaRecarga === false, 'pista de recarga aún sin mostrar');
w.cargador = 0; G.recargaT = -1; G.fuegoCd = 0; G.cambioK = 1; pasos(2);
const aviso = () => el('aviso').textContent;
ok(settings.pistaRecarga === true && /deslizar|sacudir/i.test(aviso()), `pista de recarga: "${aviso()}"`);

// 7. "Cómo jugar" la vuelve a ofrecer; Saltar empieza la oleada sin terminarla
Gm.salir(); pasos(5);
settings.guiaPendiente = true;
el('btnSolo').click(); pasos(30);
ok(Guia.guia.activa && G.oleada === 0, 'con la guía pendiente vuelve a salir');
Guia.saltar(); pasos(2);
ok(!Guia.guia.activa && G.oleada === 1 && settings.guiaPendiente === false, 'Saltar empieza la oleada 1 y la da por vista');

// 8. Salir al menú en mitad de la guía la corta sin marcarla vista
Gm.salir(); pasos(5);
settings.guiaPendiente = true;
el('btnSolo').click(); pasos(10);
Gm.salir(); pasos(5);
ok(!Guia.guia.activa && settings.guiaPendiente === true, 'salir en mitad de la guía la deja pendiente');

// 9. "Cómo jugar" a un toque desde Pausa: tarjetas del tutorial y la guía vuelve a quedar pendiente
settings.guiaPendiente = false;
el('btnSolo').click(); pasos(10);
el('btnPausa').click(); pasos(2);
el('btnComoPausa').click(); pasos(2);
ok(el('pTutorial').hidden === false, '"Cómo jugar" en Pausa abre las tarjetas');
for (let i = 0; i < 3; i++) el('tutSiguiente').click();
ok(el('pPausa').hidden === false && settings.guiaPendiente === true, 'al terminar vuelve a Pausa y la guía queda para la próxima partida');

ok(!errores.length, `sin errores al final (${errores.length}) ${errores.slice(0, 2).map(String).join(' | ')}`);
process.exit(process.exitCode || 0);
