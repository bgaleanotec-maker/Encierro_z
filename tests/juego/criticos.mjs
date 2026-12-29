// Lo que encontró la revisión del 29 de diciembre en la partida: apuntar y recargar, toques del gatillo, luces que
// parpadean, reglas de Guerra y lo que se guarda al salir. La sala de espera va en tests/net/sala-espera.mjs.
// Uso: node tests/juego/criticos.mjs
import { instalar, el } from './dom.mjs';

const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
instalar({ W: 360, H: 720, url: 'http://localhost:8080/?app=1', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }), 'sv.armas.v1': JSON.stringify({ pistola: { xp: 180 } }) } });
const R = new URL('../../www/js/', import.meta.url).href, imp = (x) => import(R + x);
await import(R + 'main.js');
const { G, aim, paso } = globalThis.__juego, g = await imp('game.js'), { coop } = await imp('coop.js'), V = await imp('modos/versus.js'), { settings } = await imp('settings.js');
const Cr = await imp('crecimiento/index.js'), { arrastrar } = await imp('aim.js'), D = await imp('armas/destello.js'), Guia = await imp('guia.js'), { record } = await imp('settings.js');
const pasos = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) paso(dt); };
await espera(300);

console.log('apuntar y recargar');
aim.giro = true; aim.dragPitch = 0; arrastrar(0, -1.4);
ok(aim.dragPitch >= -0.25, `con giroscopio, el dedo no manda la mira al piso (${aim.dragPitch.toFixed(2)} rad)`);
aim.dragPitch = 0; aim.giro = false; arrastrar(0, -0.8);
ok(aim.dragPitch < -0.7, 'sin giroscopio se sigue apuntando con el dedo'); aim.dragPitch = 0;

console.log('un toque del gatillo no se pierde');
el('btnSolo').click(); pasos(30);
{
  const b = el('btnDisparar'), w = G.inv[0]; let tiros = 0;
  const toque = (dt) => { const c = w.cargador; b.dispatch('pointerdown', { pointerId: 5 }); b.dispatch('pointerup', { pointerId: 5 }); paso(dt); return c - w.cargador; }; // baja y sube entre dos cuadros
  for (let i = 0; i < 8; i++) { w.cargador = 12; G.recargaT = -1; G.fuegoCd = 0; tiros += toque(1 / 20); pasos(20); }
  ok(tiros === 8, `8 toques de menos de un cuadro, ${tiros} tiros`);
  w.cargador = 12; G.fuegoCd = 0.12; const c = w.cargador; b.dispatch('pointerdown', { pointerId: 5 }); b.dispatch('pointerup', { pointerId: 5 }); pasos(20);
  ok(c - w.cargador === 1, 'el que cae mientras el arma vuelve sale apenas se puede, y una sola vez');
}

console.log('luces: menos de 3 cambios por segundo, y ninguno sin destellos');
{
  const cambios = () => { let p = D.parpadeo(0), l = [], min = 1; for (let i = 1; i < 60 * 120; i++) { const k = D.parpadeo(i / 60); if (k !== p) l.push(i / 60); p = k; min = Math.min(min, k); } return { max: Math.max(0, ...l.map((a) => l.filter((x) => x >= a && x < a + 1).length)), n: l.length, min }; };
  D.responderAviso(true); const con = cambios(); D.responderAviso(false); const sin = cambios(); D.responderAviso(true);
  ok(con.n > 0 && con.max <= 3 && con.min >= 0.6, `con destellos: ${con.max} cambios como mucho en un segundo (menos de 2 parpadeos), nunca baja de ${con.min}`);
  ok(sin.n === 0, 'con «Jugar sin destellos» el tubo queda fijo');
}

console.log('salir de Zombis por la pausa guarda lo jugado');
{
  const antes = record(); G.puntos = antes + 500; G.bajas = 9; Cr.tic(); Cr._partida.inicio -= 60000;
  el('btnPausa').click(); el('btnSalir').click(); Cr.tic(); await espera(50);
  ok(G.estado === 'titulo' && record() === antes + 500, 'el récord queda');
  ok(!!localStorage.getItem('sv.carrera.v1') || !!Object.keys(localStorage).find((k) => /reto/i.test(k)), 'y cuenta para el reto del día y la carrera');
}

console.log('Guerra');
coop.myId = 'host'; coop.jugadores = new Map([['g1', { id: 'g1', nombre: 'Beto', conectado: true, frags: 0, muertes: 0 }]]);
const inicia = (o) => { V.empezar(Object.assign({ modo: 'todos', pt: 1 + (Math.random() * 1e6 | 0), en: '', vidas: 3, salidas: { host: [0, -10], g1: [0, 10] }, colores: {} }, o)); };
inicia(); pasos(10);
ok(G.inv[0].cargador === G.inv[0].def.cargador && G.inv[0].cargador === 12, `el arma con nivel empieza con el mismo cargador que todos (${G.inv[0].cargador})`);
Cr.tic(); ok(Cr._partida.oleada === 0, '«Llega a la oleada 5» no se cumple por entrar a Guerra');
ok(document.body.classList.contains('en-guerra'), 'sin el cero de puntos en pantalla');
{
  const f = coop.jugadores.get('g1'), fin = (mv, sv, mf, sf) => { V.v.tabla = [{ id: 'host', nombre: 'Ana', frags: mf, muertes: 0, equipo: 0, vidas: mv, z: 0 }, { id: 'g1', nombre: 'Beto', frags: sf, muertes: 0, equipo: 0, vidas: sv, z: 0 }]; V.v.razon = 'tiempo'; return G.modo.fin().titulo; };
  ok(fin(2, 1, 1, 1) === 'vs.ganaste', 'se acaba el tiempo con las mismas bajas: gana quien conserva más vidas');
  ok(fin(2, 2, 1, 1) === 'vs.empate', 'con las mismas bajas y las mismas vidas, empate');
  V.v.tabla = null; f.inv = true; f.invDesde = performance.now() - 2000;
}
g.salir(); ok(!document.body.classList.contains('en-guerra'), 'al salir todo vuelve');
process.exit(process.exitCode || 0);
