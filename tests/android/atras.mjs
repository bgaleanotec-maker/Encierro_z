// Botón Atrás con el juego completo, como app de Android. Uso: node tests/android/atras.mjs
import { montar, ok, mod, el, espera } from './comun.mjs';
const M = montar({ nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) }, responder: (p, m) => (m === 'enlace' ? { sala: '' } : m === 'estado' ? { camara: true } : {}) });
await mod('js/main.js');
const S = await mod('js/screens.js');
const { atras } = await mod('js/atras.js');
const { G } = await mod('js/game.js');
const Co = await mod('js/coop.js');
const Cal = await mod('js/calibracion.js');
const P = await mod('js/crecimiento/permisos.js');
ok(typeof window.__atras === 'function', 'MainActivity encuentra window.__atras');
ok(atras() === false, 'menú: la app pasa a segundo plano');
el('ajustesTitulo').open = true;
ok(atras() === true && el('ajustesTitulo').open === false && atras() === false, 'menú con ajustes abiertos: primero los cierra');

el('btnSolo').click(); await espera(200);
if (P.abierta()) { ok(atras() === true && !P.abierta(), 'tarjeta de la cámara: Atrás = seguir sin cámara'); }
await espera(200); if (Cal.cal.activa) atras();
ok(G.estado === 'juego', 'partida en curso');
G.puntos = 340;
ok(atras() === true && G.estado === 'pausa' && S.pantallaActual() === 'pPausa', 'jugando: Atrás pausa');
ok(atras() === true && G.estado === 'juego' && G.puntos === 340, 'en pausa: Atrás sigue la partida, sin perder puntos');
const { confirma } = S._pausa(); atras(); confirma.hidden = false;
ok(atras() === true && confirma.hidden && G.estado === 'pausa', 'pregunta de salida abierta: Atrás la cierra, no sale');
S.comoJugar(); ok(S.pantallaActual() === 'pTutorial' && atras() && S.pantallaActual() === 'pPausa' && G.estado === 'pausa', 'Cómo jugar desde la pausa: vuelve a la pausa');
atras(); S.mostrar('pApp'); ok(atras() && S.pantallaActual() === null, 'aviso de la app: lo cierra y sigue la partida');
for (let i = 0; i < 6; i++) atras();
ok(G.estado === 'juego' && G.puntos === 340, 'seis toques seguidos: la partida sigue viva');
G.estado = 'fin'; S.mostrar('pFin'); ok(atras() && S.pantallaActual() === 'pTitulo' && G.estado === 'titulo', 'resultado: vuelve al menú');

// sala: dos toques
let cerrada = 0; Co.coop.s = { close() { cerrada++; }, send() {}, on() {}, off() {} }; Co.coop.host = true; Co.coop.codigo = 'K7QXM';
S.mostrar('pSala');
ok(atras(10000) === true && cerrada === 0 && S.pantallaActual() === 'pSala', 'sala: el primer toque solo avisa');
ok(atras(20000) === true && cerrada === 0, 'otro toque 10 segundos después vuelve a avisar');
ok(atras(21000) === true && cerrada === 1 && S.pantallaActual() === 'pTitulo', 'dos toques seguidos: sale de la sala');

// enlaces de invitación
ok(S.entrarConSala('ab') === false && S.pantallaActual() === 'pTitulo', 'enlace con código inválido: se ignora');
ok(S.entrarConSala('k7qxm') === true && S.pantallaActual() === 'pNombre', 'enlace desde el menú: pide el nombre para entrar');
ok(atras() === true && S.pantallaActual() === 'pTitulo', 'Atrás en el nombre: vuelve al menú');
G.estado = 'juego'; S.mostrar(null);
ok(S.entrarConSala('K7QXM') === true && G.estado === 'juego' && S.pantallaActual() === null, 'enlace en plena partida: no la interrumpe');
G.estado = 'titulo'; S.mostrar('pTitulo'); ok(S.pantallaActual() === 'pNombre', 'y entra a esa sala al volver al menú');
atras(); ok(S.pantallaActual() === 'pTitulo', 'una sola vez');
const luces = document.createElement('div'); luces.className = 'aviso-luces'; ok(atras() === false, 'aviso de luces: Atrás no elige por el jugador');
process.exit();
