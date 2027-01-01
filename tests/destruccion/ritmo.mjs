// Zombis en solitario: los grupos (ritmo.js) y las mejoras entre oleadas (mejoras.js).
import { instalar } from '../juego/dom.mjs';
instalar({ W: 390, H: 844, url: 'http://localhost:8080/?app=1', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, pistaCubrirse: 9, nombre: 'Ana' }) } });
let mal = 0; const ok = (c, m) => { console.log(`  ${c ? '✓' : '✗'} ${m}`); if (!c) mal++; };
await import('../../www/js/main.js');
const { G, aim, paso } = globalThis.__juego, g = await import('../../www/js/game.js'), Z = await import('../../www/js/enemies.js'), R = await import('../../www/js/ritmo.js'), M = await import('../../www/js/mejoras.js'), { settings } = await import('../../www/js/settings.js');
const nada = () => {}, grad = { addColorStop: nada }; G.ctx = new Proxy({ canvas: G.canvas }, { get: (o, k) => (k in o ? o[k] : /^create/.test(String(k)) ? () => grad : k === 'measureText' ? () => ({ width: 30 }) : nada), set: () => true });
console.log('Grupos');
ok(R.tamano(1, 1) <= 3 && R.tamano(8, 1) > R.tamano(2, 1) && R.tamano(20, 1.9) <= 10, 'crecen con la oleada, con tope');
{ R.reiniciar(); R.oleada(3); const p = R.D.presion; R.golpe(50); ok(R.D.presion < p && R.D.tension > 0.5, 'si lo golpean: el grupo siguiente es más chico y espera'); }
{ R.reiniciar(); R.oleada(4); let n = 0, vivos = 0, t = 0; const sale = []; while (n < 12 && t < 120) { t += 1 / 60; if (R.paso(1 / 60, { vivos, cerca: 10, faltan: 12 - n, calma: 1 })) { n++; vivos++; sale.push(t); } if (vivos && sale.length && t - sale[sale.length - 1] > 2) vivos = 0; }
  const h = sale.slice(1).map((x, i) => x - sale[i]); ok(n === 12 && h.some((x) => x > 1.5) && h.filter((x) => x < 0.8).length >= 6, `salen todos, juntos y con respiros (${h.map((x) => x.toFixed(1)).join(' ')})`); }
{ R.reiniciar(); R.oleada(2); let t = 0, n = 0; while (t < 60 && n < 4) { t += 1 / 60; n += R.paso(1 / 60, { vivos: 3, cerca: 9, faltan: 4 - n, calma: 1 }); } ok(n === 4, `aunque no los eliminen, el siguiente llega (${t.toFixed(0)} s)`); }
g.nuevaPartida(false); g.iniciarOleada(1); await new Promise((r) => setTimeout(r, 50));
const total = G.porGenerar; let vistos = 0;
const w = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Apunta al más cercano y dispara. */
function tira(i) { const v = Z.enemigos.filter((e) => !e.muerto).sort((a, b) => a.d - b.d)[0]; G.gatillo = false; G.hp = G.max; G.inv[G.cur].reserva = 99; if (v) { aim.dragYaw = w(v.a); aim.dragPitch = Math.atan2(v.T.alto * 0.62 - 1.6, v.d); G.gatillo = i % 15 < 5; } paso(1 / 60); }
const lejos = []; for (let i = 0; i < 60 * 60 && !M.estado.abierta; i++) { tira(i); for (const e of Z.enemigos) if (!e.contado) { e.contado = 1; vistos++; lejos.push(e.d); } }
ok(lejos.every((d) => d > 10 && d < 23), `salen entre 10 y 23 m, no encima (${lejos.map((d) => d.toFixed(0)).join(' ')})`);
console.log('Mejoras');
ok(M.estado.abierta && M.estado.tres.length === 3 && new Set(M.estado.tres).size === 3, `al pasar la oleada ofrece tres distintas`);
ok(M.escoger(1) === false, 'un toque que venía de disparar no escoge');
{ const s = M.estado.s, o = G.oleada; g.pausar(); for (let i = 0; i < 120; i++) paso(1 / 60); ok(M.estado.s === s, 'en pausa no corre el tiempo para escoger'); g.seguir(); void o; }
M.estado.tres = ['aguante', 'plomo', 'casco']; for (let i = 0; i < 120; i++) paso(1 / 60); G.hp = 50;
ok(M.escoger(0) && G.max === 120 && G.hp === 90 && !M.estado.abierta, 'Aguante: 20 más de vida y cura 40');
for (let i = 0; i < 60 * 5; i++) paso(1 / 60); ok(G.oleada === 2, 'apenas se escoge, arranca la siguiente');
{ const w = G.inv[G.cur], a = g.tiempoRecarga(w); M.llevo.manos = 2; ok(g.tiempoRecarga(w) < a * 0.75, 'Manos rápidas acorta la recarga'); G.modo = {}; ok(Math.abs(g.tiempoRecarga(w) - a) < 1e-9, 'en Guerra y demás modos no cuenta'); G.modo = null; }
{ for (const m of M.LISTA) M.llevo[m.id] = m.max; ok(M.ofrecer(() => {}, false) === false && !M.estado.abierta, 'con todo al tope no se queda esperando'); }
g.nuevaPartida(false); ok(G.max === 100 && M.cuantas() === 0 && Z.mundo.cabeza === 1 && !Z.mundo.frena, 'una partida nueva empieza de cero');
{ M.ofrecer(() => {}, false); for (let i = 0; i < 60 * 10 && M.estado.abierta; i++) M.paso(1 / 60); ok(!M.estado.abierta && M.cuantas() === 1, 'sin escoger, toma la primera y sigue'); }
g.nuevaPartida(false); settings.mejoras = false; g.iniciarOleada(1); { let n = 0; for (let i = 0; i < 60 * 60 && G.oleada === 1; i++) { tira(i); if (M.estado.abierta) n++; } ok(n === 0 && G.oleada === 2, 'apagadas en Ajustes, no salen'); }
console.log(mal ? `\n${mal} FALLARON` : '\nTodo bien'); process.exit(mal ? 1 : 0);
