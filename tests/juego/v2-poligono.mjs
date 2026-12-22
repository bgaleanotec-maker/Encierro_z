// Prueba del Polígono (www/js/modos/poligono*.js): registro del modo, elegir nivel, nivel 1 guiado (apuntar,
// disparar, mira, recargar, placa de acero), nivel 2 de reacción (blancos que salen y se mueven), nivel 3 de
// combate (rehén = penalización, blindados solo con granada), estrellas, récords, todas las armas, y con cámara
// los blancos dentro del cuarto calibrado.
// Capturas: docs/capturas/v2-poligono-1.png, -2.png, -3.png, -resultado.png, -resultado-3.png, -cuarto.png
// Uso: node tests/juego/v2-poligono.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { instalar, el, errores } from './dom.mjs';

const require = createRequire(import.meta.url);
const { createCanvas } = require('/opt/node-tools/node_modules/@napi-rs/canvas');
const OUT = process.env.OUT ? process.env.OUT.replace(/\/?$/, '/') : new URL('../../docs/capturas/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const W = 1080, H = 1920;
const { view } = instalar({ W, H, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
const raiz = new URL('../../www/js/', import.meta.url).href;
await import(raiz + 'main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const Pm = await import(raiz + 'modos/poligono.js');
const UI = await import(raiz + 'modos/poligono-ui.js');
const Reg = await import(raiz + 'modos/registro.js');
const Gm = await import(raiz + 'game.js');
const Gr = await import(raiz + 'granadas.js');
const world = await import(raiz + 'world.js');
const { P } = Pm;
const pasos = (s) => { for (let i = 0, n = Math.round(s * 60); i < n; i++) paso(1 / 60); };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function png(n) { paso(1 / 60); await esperar(40); paso(1 / 60); writeFileSync(OUT + n, view.toBuffer('image/png')); }

function apuntar(o) { aim.dragYaw = o.yaw; aim.dragPitch = o.pitch; pasos(0.25); }
function disparar() { G.gatillo = true; paso(1 / 60); G.gatillo = false; pasos(0.3); }
const centro = (b) => Pm.centro(b);
const cabeza = (b) => Pm.cabezaDe(b);

// ---------------------------------------------------------------- registro y elegir nivel
const def = Reg.modo('poligono');
ok(def && def.orden === 30 && def.gratisSiempre === true && def.multijugador === false, 'modo "poligono" registrado (orden 30, siempre gratis, sin multijugador)');
let menu = 0, mostrado = 'x';
const ctx = { modo: 'poligono', con: 'solo', ui: { prepararSensores() {}, ocultarPantallas() {}, mostrar(id) { mostrado = id; }, volverAlMenu() { menu++; Gm.salir(); } } };
def.iniciar(ctx);
ok(P.fase === 'elegir' && UI.accionesVisibles().includes('nivel'), 'Entrar abre la lista de niveles');
ok(!UI.pulsar('nivel', 2) || P.fase === 'elegir', 'nivel 2 bloqueado hasta superar el 1');
UI.pulsar('nivel', 1);
ok(P.fase === 'jugando' && P.nivel === 1 && G.modo && G.modo.id === 'poligono' && mostrado === null, 'empieza el nivel 1 (HUD en juego)');
ok(G.inv.every((w) => w.reserva === Infinity), 'munición sin límite en el polígono');
Gm.cambiarArma(2);
ok(G.cur === 2 && G.inv[2].def.id === 'rifle', 'se pueden probar todas las armas (rifle en la web, sin app ni Pase)');
Gm.cambiarArma(0); pasos(0.5);

// ---------------------------------------------------------------- nivel 1 (guiado)
ok(/3 m/.test(Pm.guia()), `guía paso 1: "${Pm.guia()}"`);
const A = P.blancos[0];
ok(A.tipo === 'papel' && Math.abs(A.d - 3) < 1e-9, 'primer blanco: papel a 3 m');
apuntar(centro(A));
await png('v2-poligono-1.png');
disparar();
ok(A.hp === 1 && A.estado === 'arriba' && A.agujeros.length === 2, 'un impacto deja un agujero (le falta uno)');
disparar();
ok(A.estado === 'abajo', 'segundo impacto: el papel cae');
pasos(0.6);
ok(A.bis.enPiso, 'cae hasta el piso con física (bisagra)');
const B = P.blancos[1];
ok(P.paso === 1 && B && B.tipo === 'carton' && Math.abs(B.d - 5) < 1e-9, `paso 2: silueta de cartón a 5 m · guía "${Pm.guia()}"`);
G.apuntando = true; apuntar(cabeza(B)); pasos(0.3);
ok(G.ads > 0.8, `mantener APUNTAR mira por la mira (ADS ${G.ads.toFixed(2)})`);
disparar();
G.apuntando = false;
ok(B.estado === 'abajo', 'un tiro a la cabeza tumba la silueta');
pasos(0.2);
ok(P.paso === 2 && /desliza/i.test(Pm.guia()), `paso 3: recargar · "${Pm.guia()}"`);
Gm.recargar(); pasos(1.6);
const C = P.blancos[2];
ok(P.paso === 3 && C && C.tipo === 'acero' && Math.abs(C.d - 8) < 1e-9, 'tras recargar aparece la placa de acero a 8 m');
disparar(); // un fallo a propósito (apunta al cartón caído)
apuntar(centro(C));
disparar();
ok(C.estado === 'abajo' && Math.abs(C.bis.ang) > 0.05, `la placa suena y se mece (${(C.bis.ang * 57.3).toFixed(0)}°)`);
pasos(1.5);
ok(P.fase === 'resultado' && P.res && P.res.completado, 'nivel 1 superado → resultados');
ok(P.res.disparos === 5 && P.res.aciertos === 4 && Math.abs(P.res.precision - 0.8) < 1e-9, `precisión ${Math.round(P.res.precision * 100)} % (4 de 5)`);
ok(P.res.estrellas === 3, `3 estrellas (precisión ≥ 60 % y ${P.res.tiempo.toFixed(1)} s ≤ 45 s)`);
ok(G.estado === 'pausa' && UI.accionesVisibles().includes('siguiente') && UI.accionesVisibles().includes('repetir'), 'botones: Siguiente nivel / Repetir / Niveles / Menú');
await png('v2-poligono-resultado.png');
ok(Pm.records()[1].estrellas === 3 && Pm.records()[1].completado, 'récord guardado en el teléfono');
ok(Pm.disponible(2), 'el nivel 2 queda abierto');

// ---------------------------------------------------------------- reglas de estrellas
Object.assign(P, { nivel: 1, disparos: 10, aciertos: 5, rehenes: 0, t: 30 });
ok(Pm.calcular(true).estrellas === 2, 'nivel 1: precisión 50 % → 2 estrellas');
Object.assign(P, { t: 60, aciertos: 9 });
ok(Pm.calcular(true).estrellas === 2, 'nivel 1: lento (60 s) → 2 estrellas');
ok(Pm.calcular(false).estrellas === 0, 'sin completar → 0 estrellas');
Object.assign(P, { nivel: 3, disparos: 10, aciertos: 9, rehenes: 1, t: 30 });
const r3 = Pm.calcular(true);
ok(r3.estrellas === 2 && Math.abs(r3.tiempo - 35) < 1e-9, `nivel 3 con 1 rehén: −1 estrella y +5 s (${r3.estrellas} ★, ${r3.tiempo} s)`);
Object.assign(P, { rehenes: 3 });
ok(Pm.calcular(true).estrellas === 0, 'nivel 3 con 3 rehenes: 0 estrellas');

// ---------------------------------------------------------------- nivel 2 (reacción)
UI.pulsar('siguiente');
ok(P.fase === 'jugando' && P.nivel === 2, 'Siguiente nivel → nivel 2');
pasos(0.4);
let maxVis = 0, movidos = 0, foto = false;
for (let i = 0; i < 60 * 45 && P.fase === 'jugando'; i++) {
  const b = P.blancos.find((x) => x.estado === 'arriba' && x.t > 0.35);
  if (b) {
    if (b.riel) movidos++;
    aim.dragYaw = centro(b).yaw; aim.dragPitch = centro(b).pitch;
    for (let k = 0; k < 8; k++) paso(1 / 60);
    aim.dragYaw = centro(b).yaw; aim.dragPitch = centro(b).pitch;
    paso(1 / 60);
    if (!foto && P.aparecidos >= 3) { foto = true; await png('v2-poligono-2.png'); }
    G.gatillo = true; paso(1 / 60); G.gatillo = false;
    for (let k = 0; k < 6; k++) paso(1 / 60);
  } else paso(1 / 60);
  maxVis = Math.max(maxVis, P.blancos.filter((x) => x.estado === 'arriba').length);
}
for (let i = 0; i < 120 && P.fase === 'jugando'; i++) paso(1 / 60);
ok(P.aparecidos === 12, `aparecieron los 12 blancos (a veces ${maxVis} a la vez)`);
ok(movidos > 0, 'hay blancos que se mueven en riel');
ok(P.fase === 'resultado' && P.res.completado && P.res.derribados >= 6, `nivel 2: ${P.res.derribados}/12 derribados, ${P.res.estrellas} ★, precisión ${Math.round(P.res.precision * 100)} %`);
ok(P.res.tiempo <= 40 + 1e-9, `dentro del tiempo límite (${P.res.tiempo.toFixed(1)} s de 40)`);

// ---------------------------------------------------------------- nivel 3 (combate)
UI.pulsar('siguiente');
ok(P.fase === 'jugando' && P.nivel === 3 && Gr.inv.granadas === 2, 'nivel 3: 2 granadas');
pasos(0.5); // sacar el arma
const amenazas = P.blancos.filter((b) => b.tipo === 'carton');
const rehenes = P.blancos.filter((b) => b.tipo === 'rehen');
const blindados = P.blancos.filter((b) => b.tipo === 'blindado');
ok(amenazas.length === 6 && rehenes.length === 2 && blindados.length === 4, '6 siliuetas, 2 rehenes y 4 blindados'.replace('siliuetas', 'siluetas'));
apuntar(centro(rehenes[0]));
await png('v2-poligono-3.png');
const pts0 = P.puntos;
disparar();
ok(P.rehenes === 1 && P.puntos === pts0 - Pm.PUNTOS_REHEN && /rehén/i.test(el('aviso').textContent), `darle a un rehén: penalización (${P.puntos - pts0} puntos) · "${el('aviso').textContent}"`);
ok(rehenes[0].estado === 'arriba', 'el rehén no cae');
apuntar(centro(blindados[0]));
disparar();
ok(blindados[0].estado === 'arriba' && P.avisoBlindado, 'una bala no tumba al blindado (aviso: granada)');
for (const b of amenazas) {
  for (let k = 0; k < 5 && b.estado !== 'abajo'; k++) { apuntar(b.riel ? centro(b) : cabeza(b)); disparar(); }
}
ok(amenazas.every((b) => b.estado === 'abajo'), 'las 6 siluetas caen (también la que se mueve)');
ok(P.fase === 'jugando', 'falta el grupo blindado: el nivel sigue');
const gx = blindados.reduce((s, b) => s + b.x, 0) / 4, gz = blindados.reduce((s, b) => s + b.z, 0) / 4;
Gr.colocar('granada', gx, gz + 0.4, 0.2);
pasos(0.5);
ok(blindados.every((b) => b.estado === 'abajo'), 'la granada tumba el grupo blindado');
ok(P.rehenes === 1, 'la granada no alcanzó a los rehenes');
pasos(1.5);
ok(P.fase === 'resultado' && P.res.completado && P.res.rehenes === 1, 'nivel 3 superado con 1 rehén tocado');
ok(P.res.estrellas <= 2 && P.res.tiempo >= 5, `rehén: como mucho 2 estrellas (${P.res.estrellas} ★) y +5 s (${P.res.tiempo.toFixed(1)} s)`);
await png('v2-poligono-resultado-3.png');

// ---------------------------------------------------------------- cuarto calibrado (con cámara)
const lim = () => 3;
ok(Pm.distanciaEnCuarto(0, 8, lim) === 2.5 && Pm.distanciaEnCuarto(0, 2, lim) === 2 && Pm.distanciaEnCuarto(0, 8, () => 1.2) === 1.5, 'con cámara: los blancos quedan dentro del cuarto (pared − 0,5 m, mínimo 1,5 m)');
const { camara } = await import(raiz + 'camera.js');
const Cal = await import(raiz + 'calibracion.js');
const pitchPara = (d, h) => -Math.atan2(h, d);
camara.activa = true; camara.error = '';
paso(1 / 60);
for (const [a, d] of [[0, 3.4], [Math.PI / 2, 2.1], [-Math.PI / 2, 2.1]]) Cal.marcar(a, pitchPara(d, world.OJO), world.OJO);
aim.dragYaw = 0; aim.dragPitch = -0.1; pasos(0.2);
Pm.empezarNivel(1, true);
pasos(0.2);
ok(Z.mundo.sala && P.blancos[0].d <= Cal.limite(P.blancos[0].a) - 0.5 + 1e-9, `blanco de 3 m puesto a ${P.blancos[0].d.toFixed(2)} m (pared a ${Cal.limite(P.blancos[0].a).toFixed(2)} m)`);
// captura sobre un cuarto falso (como la cámara)
const Q = { x: 0, y: 0, d: 0, s: 0 };
function poli(c, pts, fill) { c.beginPath(); let n = 0; for (const [x, y, z] of pts) { if (!world.proyectar(x, y, z, Q, 0.05)) return; if (n++) c.lineTo(Q.x, Q.y); else c.moveTo(Q.x, Q.y); } c.closePath(); c.fillStyle = fill; c.fill(); }
apuntar(centro(P.blancos[0]));
paso(1 / 60); await esperar(40); paso(1 / 60);
const c = createCanvas(W, H), x = c.getContext('2d');
const f = -world.OJO, top = 2.5 - world.OJO, Zb = 3.4, Zn = 0.35, X = 2.1;
x.fillStyle = '#2a2622'; x.fillRect(0, 0, W, H);
poli(x, [[-X, top, Zn], [X, top, Zn], [X, top, Zb], [-X, top, Zb]], '#cfc8bb');
poli(x, [[-X, f, Zb], [X, f, Zb], [X, top, Zb], [-X, top, Zb]], '#b9ae9c');
poli(x, [[-X, f, Zn], [-X, f, Zb], [-X, top, Zb], [-X, top, Zn]], '#a59a88');
poli(x, [[X, f, Zn], [X, f, Zb], [X, top, Zb], [X, top, Zn]], '#ab9f8d');
poli(x, [[-X, f, Zn], [X, f, Zn], [X, f, Zb], [-X, f, Zb]], '#7d6a55');
x.drawImage(view, 0, 0);
writeFileSync(OUT + 'v2-poligono-cuarto.png', c.toBuffer('image/png'));
camara.activa = false; Cal.borrar();

// ---------------------------------------------------------------- salir
UI.ocultar();
Gm.salir();
ok(G.modo === null && P.fase === 'inactivo', 'salir del polígono limpia el modo');
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit();
