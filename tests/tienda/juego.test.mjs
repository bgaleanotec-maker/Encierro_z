// La tienda dentro del juego: prueba, modo básico, munición, kit y Pase en partidas de verdad.
// Uso: node tests/tienda/juego.test.mjs   (necesita la integración de docs/monetizacion.md)
import { pathToFileURL } from 'node:url';
import { instalar, el, errores } from '../juego/dom.mjs';

const DIA = 864e5, real = Date.now;
let corrido = 0;
Date.now = () => real() + corrido;
instalar({ W: 720, H: 1280, url: 'http://localhost:8080/?app=1', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const imp = (f) => import(pathToFileURL(`${base}/js/${f}`).href);
await imp('main.js');
const { G, paso } = globalThis.__juego;
const { iniciarTienda } = await imp('tienda/index.js');
const Cb = await imp('combate.js'), Gr = await imp('granadas.js'), J = await imp('game.js');
const T = iniciarTienda(); // la misma que abrió main.js
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const espera = () => new Promise((r) => setTimeout(r, 5));
const jugar = (ctx, coop = false) => { J.salir(); J.nuevaPartida(coop, ctx); J.iniciarOleada(5); for (let i = 0; i < 30; i++) paso(1 / 60); };
await espera();

jugar();
ok(T.estado().prueba.estado === 'activa', 'la primera partida empieza la prueba');
J.cambiarArma(3); ok(G.cur === 3, 'en la prueba se puede usar la magnum');
ok(G.inv[3].reserva !== Infinity, 'con munición normal');
corrido = 4 * DIA; paso(1 / 60); J.ciclarArma(1); J.cambiarArma(3);
ok(G.cur === 3, 'si la prueba vence jugando, la magnum sigue hasta terminar');

jugar();
J.cambiarArma(2); ok(G.cur === 0, 'después de la prueba el rifle no se abre');
ok(/Pase/.test(el('aviso').textContent), `y lo explica sin abrir nada: "${el('aviso').textContent}"`);
ok(G.estado === 'juego', 'sin pausar la partida');
J.salir(); el('btnCoop').click();
ok(el('pNombre').hidden !== false && /Pase/.test(el('avisoGlobal').textContent), 'crear sala pide el Pase');
jugar({ modo: 'todos', invitado: true }); J.cambiarArma(3);
ok(G.cur === 3, 'en la Guerra de un amigo lleva las mismas armas que todos');

// compras: se escriben en la cuenta simulada y se restauran, como al cambiar de celular
const poner = (id, extra) => { const l = JSON.parse(localStorage.getItem('sv.sim.google.v1') || '[]'); l.push({ id, token: 't-' + id, fecha: Date.now(), confirmada: true, pendiente: false, vence: 0, ...extra }); localStorage.setItem('sv.sim.google.v1', JSON.stringify(l)); };
J.salir(); poner('municion_ilimitada'); poner('kit_supervivencia'); await T.sincronizar();
await T.usar('municion_ilimitada'); await T.usar('kit_supervivencia');
jugar({ modo: 'todos', invitado: true });
ok(G.inv[1].reserva !== Infinity && Gr.inv.granadas < 5, 'en Guerra los paquetes no dan nada');
J.salir(); J.nuevaPartida(false);
ok(Cb.C.vidas === 4 && Cb.C.botiquines === 3 && Gr.inv.granadas === 5, `kit en Zombis: ${Cb.C.vidas} vidas, ${Cb.C.botiquines} botiquines, ${Gr.inv.granadas} granadas`);
J.iniciarOleada(1); for (let i = 0; i < 30; i++) paso(1 / 60);
const c0 = G.inv[0].cargador; let tiros = 0;
for (let i = 0; i < 600; i++) { G.gatillo = i % 2 === 0; const k = G.kick; paso(1 / 60); if (G.kick === 1 || G.kick > k) tiros++; }
G.gatillo = false;
ok(tiros > c0 && G.inv[0].cargador === c0 && G.recargaT < 0, `munición ilimitada: ${tiros} tiros con la pistola sin recargar`);
J.iniciarOleada(2); ok(G.inv[1].reserva === Infinity, 'reponer munición entre oleadas no quita el infinito');
J.salir(); J.nuevaPartida(false);
ok(Cb.C.vidas === 3 && Gr.inv.granadas === 2, 'el kit sirve para una sola partida');
J.salir(); poner('pase_encierro', { vence: Date.now() + 90 * DIA }); await T.sincronizar();
jugar(); J.cambiarArma(3); ok(G.cur === 3, 'con el Pase vuelve la magnum');
J.salir(); await espera();
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit();
