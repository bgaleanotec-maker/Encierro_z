// Atrás en el navegador del invitado. Uso: node tests/android/web-atras.mjs
import { montar, ok, mod } from './comun.mjs';
const M = montar({ storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
let entradas = 1; history.pushState = () => { entradas++; };
await mod('js/main.js');
const { G, nuevaPartida } = await mod('js/game.js');
const S = await mod('js/screens.js');
const volver = () => { entradas--; globalThis._wl.popstate.forEach((f) => f({})); };
M.emitir('click'); ok(entradas === 1, 'en el menú no toca el historial');
nuevaPartida(false); S.mostrar(null); M.emitir('pointerup'); M.emitir('pointerup');
ok(entradas === 2, 'jugando agrega una sola entrada');
volver(); ok(G.estado === 'pausa' && entradas === 2, 'Atrás pausa en vez de salir de la página');
volver(); ok(G.estado === 'juego' && entradas === 2, 'otra vez: sigue la partida');
process.exit();
