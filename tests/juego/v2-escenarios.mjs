// Prueba en Node de v2: calibrar piso (pitch -> distancia), radio del cuarto, zombis que
// aparecen dentro del cuarto (en la pared o la puerta), escenarios (mezcla, velocidad, altura,
// cámara) y capturas de cada escenario sobre una "foto" falsa de un cuarto.
// Uso: node tests/juego/v2-escenarios.mjs   (capturas en docs/capturas/v2-*.png)
import { instalar, el, errores } from './dom.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createCanvas } = require('/opt/node-tools/node_modules/@napi-rs/canvas');

const W = +(process.env.W || 540), H = +(process.env.H || 1200);
const OUT = process.env.OUT || new URL('../../docs/capturas', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const { view } = instalar({ W, H, url: 'http://localhost:8080/' });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const imp = (p) => import(pathToFileURL(base + p).href);
await imp('/js/main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const { camara } = await imp('/js/camera.js');
const world = await imp('/js/world.js');
const Cal = await imp('/js/calibracion.js');
const Esc = await imp('/js/escenarios.js');

const log = [];
const ok = (c, m) => { log.push((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const cerca = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const pasos = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) paso(dt); };
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const pitchPara = (d, h) => -Math.atan(h / d);

// ---------------------------------------------------------------- 1. calibración: matemática
log.push('calibración');
ok(cerca(world.distanciaPiso(pitchPara(3, 1.35), 1.35), 3), 'pitch -24,2° con el celular a 1,35 m → pared a 3,00 m');
ok(cerca(world.distanciaPiso(-Math.PI / 4, 1.35), 1.35), 'mirando 45° abajo, la distancia es igual a la altura');
ok(world.distanciaPiso(0, 1.35) === Infinity && world.distanciaPiso(0.2, 1.35) === Infinity, 'mira al horizonte o arriba: no toca el piso');
ok(cerca(world.distanciaPiso(pitchPara(5, 1.2), 1.2), 5), 'otra altura (1,2 m) y otra pared (5 m)');

Cal.borrar();
ok(Cal.radio(0) === null && Cal.limite(0) === Cal.SIN_CAL_MAX, 'sin calibrar: sin radio, límite de 6 m');
ok(cerca(Cal.marcar(0, pitchPara(3, 1.35), 1.35), 3), 'marcar pared al frente (0°) a 3 m');
ok(cerca(Cal.marcar(Math.PI / 2, pitchPara(4.5, 1.35), 1.35), 4.5), 'marcar pared a la derecha (90°) a 4,5 m');
ok(Cal.marcar(1, 0.1, 1.35) === null, 'apuntando arriba no se marca nada');
ok(cerca(Cal.radio(0), 3) && cerca(Cal.radio(Math.PI / 2), 4.5), 'radio exacto en las paredes medidas');
ok(cerca(Cal.radio(Math.PI / 4), 3.75, 1e-6), `entre dos paredes se interpola: 45° → ${Cal.radio(Math.PI / 4).toFixed(2)} m`);
ok(cerca(Cal.radio(-0.3), 3, 1e-6), 'cerca de una pared (±25°) se usa su distancia');
ok(cerca(Cal.radio(Math.PI), Cal.RADIO_DEF) && cerca(Cal.radio(-Math.PI / 2), Cal.RADIO_DEF), 'dirección sin medir → 4 m por defecto');
// de -90° (sin medir, 4 m) a 0° (pared a 3 m) baja sin saltos
let mono = true, salto = 0;
for (let a = -Math.PI / 2; a < -0.01; a += 0.01) {
  const r0 = Cal.radio(a), r1 = Cal.radio(a + 0.01);
  if (r1 > r0 + 1e-9) mono = false;
  salto = Math.max(salto, Math.abs(r1 - r0));
}
ok(mono && salto < 0.05, `transición suave hacia el valor por defecto (salto máx. ${salto.toFixed(3)} m por 0,6°)`);
ok(cerca(Cal.marcar(Math.PI, pitchPara(2.2, 1.35), 1.35, true), 2.2) && cerca(Math.abs(Cal.puerta()), Math.PI), 'marcar la puerta (atrás, 2,2 m)');
ok(Cal.paredesMedidas() === 2 && Cal.calibrado(), 'cuenta de paredes (la puerta aparte)');
Cal.marcar(-Math.PI / 2, pitchPara(3.6, 1.35), 1.35);
Cal.marcar(-Math.PI / 2 + 0.1, pitchPara(3.8, 1.35), 1.35);
ok(Cal.paredesMedidas() === 3 && cerca(Cal.radio(-Math.PI / 2 + 0.1), 3.8), 'marcar casi en la misma dirección reemplaza la medida');
const guardado = JSON.parse(globalThis.localStorage.getItem('sv.cuarto.v1'));
ok(guardado && guardado.medidas.length === 4 && guardado.sesion, 'se guarda en el teléfono (localStorage) con la sesión');

// ---------------------------------------------------------------- 2. modo cuarto
log.push('cuarto (cámara + giroscopio)');
ok(Esc.idActual() === 'niebla' && !Esc.verCamara(), 'sin cámara: Noche de niebla por defecto');
ok(world.OJO === 1.6 || (paso(1 / 60), world.OJO === 1.6), 'sin cámara: ojos a 1,6 m');
camara.activa = true; camara.error = '';
paso(1 / 60);
ok(Esc.idActual() === 'casa', 'con cámara: Tu casa (claro) por defecto; Apagón solo si se elige');
ok(Z.mundo.sala && Esc.verCamara(), 'modo cuarto activo');
ok(cerca(world.OJO, 1.35), 'altura del celular por defecto 1,35 m (enlace vivo en todos los módulos)');
Esc.ponerAltura(1.2); paso(1 / 60);
ok(cerca(world.OJO, 1.2), 'cambiar "Altura del celular" cambia la altura del punto de vista');
Esc.ponerAltura(1.35); paso(1 / 60);

function generarMuchos(n, centro = 0, rango = Math.PI) {
  const r = [];
  for (let k = 0; k < n; k++) {
    Z.limpiar();
    const e = Z.generar(['walker', 'runner', 'brute'][k % 3], centro, rango, 18, 28);
    r.push({ a: e.a, d: e.d });
  }
  Z.limpiar();
  return r;
}
let lote = generarMuchos(600);
const dentro = lote.every((z) => z.d <= Cal.limite(z.a) + 1e-9 && z.d >= 1.4);
ok(dentro, 'calibrado: los 600 zombis aparecen dentro del cuarto (≤ la pared de su dirección)');
const pegados = lote.filter((z) => Cal.limite(z.a) - z.d < 0.4).length / lote.length;
ok(pegados > 0.95, `aparecen pegados a la pared (${Math.round(pegados * 100)} % a menos de 40 cm)`);
const porPuerta = lote.filter((z) => Math.abs(wrap(z.a - Cal.puerta())) < 0.1).length / lote.length;
ok(porPuerta > 0.5 && porPuerta < 0.8, `la puerta es la entrada preferida (${Math.round(porPuerta * 100)} %)`);
ok(Math.max(...lote.map((z) => z.d)) < 6, `ninguno a 18–28 m (máx. ${Math.max(...lote.map((z) => z.d)).toFixed(2)} m)`);

// empujados (disparo, granada, modos) nunca pasan la pared
Z.limpiar();
const e1 = Z.generar('walker', 0, 0, 18, 28);
e1.a = 0; e1.d = 25; e1.entra = 0;
Z.actualizar(1 / 60, 0, { atacar() {}, gemido() {} }, true);
ok(e1.d <= Cal.limite(e1.a) + 1e-9, `empujado a 25 m vuelve a la pared (${e1.d.toFixed(2)} m)`);
Z.limpiar();

Cal.borrar();
lote = generarMuchos(300);
const minD = Math.min(...lote.map((z) => z.d)), maxD = Math.max(...lote.map((z) => z.d));
ok(minD >= 2.5 && maxD <= 6, `sin calibrar: aparecen entre 2,5 y 6 m (${minD.toFixed(2)}–${maxD.toFixed(2)})`);
ok(cerca(Z.mundo.velMult, 0.55), 'en el cuarto caminan a paso humano (Tu casa)');
Esc.elegir('apagon'); paso(1 / 60);
ok(cerca(Z.mundo.velMult, 0.55 * 0.8), 'y más lento en Apagón');

// ---------------------------------------------------------------- 3. escenarios
log.push('escenarios');
const mezcla = (id, n, gen) => { Esc.elegir(id); return Esc.mezclar(Object.assign({}, gen), n); };
let g = mezcla('cuarentena', 1, { walker: 7, runner: 0, brute: 0 });
ok(g.runner >= 2 && g.walker + g.runner + g.brute === 7, `Cuarentena: corredores desde la oleada 1 (${g.runner} de 7)`);
g = mezcla('hospital', 2, { walker: 8, runner: 2, brute: 0 });
ok(g.brute >= 1 && g.walker + g.runner + g.brute === 10, `Hospital tomado: brutos desde la oleada 2 (${g.brute})`);
g = mezcla('hospital', 5, { walker: 10, runner: 6, brute: 2 });
ok(g.brute >= 3, `Hospital tomado: más brutos (${g.brute} en vez de 2)`);
g = mezcla('apagon', 4, { walker: 8, runner: 6, brute: 2 });
ok(g.runner <= 3 && g.walker + g.runner + g.brute === 16, `Apagón: menos corredores (${g.runner} en vez de 6)`);
paso(1 / 60);
ok(Z.mundo.rangoMin === Math.PI, 'Apagón: aparecen por todos lados');
Esc.elegir('hospital'); paso(1 / 60);
Z.limpiar();
let batas = 0;
for (let k = 0; k < 200; k++) { Z.limpiar(); if (Z.generar('walker', 0, 1, 18, 28).bata) batas++; }
Z.limpiar();
ok(batas > 100 && batas < 180, `Hospital tomado: pacientes con bata (${batas}/200)`);
Esc.elegir('niebla'); paso(1 / 60);
ok(!Esc.verCamara() && !Z.mundo.sala && cerca(world.OJO, 1.6), 'Noche de niebla con cámara: escena virtual (sin video, 1,6 m)');
ok(globalThis.document.body.classList.contains('sin-video'), 'el video de la cámara se oculta en Noche de niebla');
lote = generarMuchos(60, 0, 0.5);
ok(lote.every((z) => z.d >= 18 && z.d <= 28), 'Noche de niebla: lejos, a 18–28 m (como antes)');
Esc.elegir('apagon'); paso(1 / 60);
ok(!globalThis.document.body.classList.contains('sin-video') && Z.mundo.sala, 'volver a Apagón: cámara y cuarto otra vez');
Esc.elegir('cuarentena', { temporal: true });
ok(Esc.idActual() === 'cuarentena' && Esc.ambiente.escenario === 'apagon', 'el anfitrión puede imponer un escenario sin cambiar tu preferencia');
Esc.soltarTemporal();

// ---------------------------------------------------------------- 4. capturas sobre un cuarto falso
log.push('capturas');
// Cuarto falso coherente con la cámara: fondo a 3,4 m, paredes a ±2,1 m, puerta en el fondo.
const P = { x: 0, y: 0, d: 0, s: 0 };
function poli(c, pts, fill, stroke) {
  c.beginPath();
  let n = 0;
  for (const [x, y, z] of pts) { if (!world.proyectar(x, y, z, P, 0.05)) return; if (n++) c.lineTo(P.x, P.y); else c.moveTo(P.x, P.y); }
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
}
function cuartoFalso() {
  const c = createCanvas(W, H), x = c.getContext('2d');
  const f = -world.OJO, top = 2.5 - world.OJO, Zb = 3.4, Zn = 0.35, X = 2.1;
  x.fillStyle = '#2a2622'; x.fillRect(0, 0, W, H);
  poli(x, [[-X, top, Zn], [X, top, Zn], [X, top, Zb], [-X, top, Zb]], '#cfc8bb');            // techo
  poli(x, [[-X, f, Zb], [X, f, Zb], [X, top, Zb], [-X, top, Zb]], '#b9ae9c');                 // fondo
  poli(x, [[-X, f, Zn], [-X, f, Zb], [-X, top, Zb], [-X, top, Zn]], '#a59a88');               // izq.
  poli(x, [[X, f, Zn], [X, f, Zb], [X, top, Zb], [X, top, Zn]], '#ab9f8d');                   // der.
  poli(x, [[-X, f, Zn], [X, f, Zn], [X, f, Zb], [-X, f, Zb]], '#7d6a55');                     // piso
  for (let z = 0.5; z < Zb; z += 0.5) poli(x, [[-X, f, z], [X, f, z], [X, f, z + 0.002], [-X, f, z + 0.002]], null, 'rgba(40,30,20,0.55)');
  for (let xx = -X; xx <= X; xx += 0.5) poli(x, [[xx, f, Zn], [xx + 0.002, f, Zn], [xx + 0.002, f, Zb], [xx, f, Zb]], null, 'rgba(40,30,20,0.55)');
  poli(x, [[0.6, f, Zb - 0.01], [1.5, f, Zb - 0.01], [1.5, f + 2.05, Zb - 0.01], [0.6, f + 2.05, Zb - 0.01]], '#3b2f25'); // puerta
  poli(x, [[-1.6, f, Zb - 0.4], [-0.9, f, Zb - 0.4], [-0.9, f + 0.85, Zb - 0.4], [-1.6, f + 0.85, Zb - 0.4]], '#5a6066'); // mueble
  poli(x, [[-X, f, Zb], [X, f, Zb], [X, f + 0.08, Zb - 0.01], [-X, f + 0.08, Zb - 0.01]], '#efe9dd'); // zócalo
  // luz de ventana y algo de grano como una foto
  const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,240,210,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
  x.fillStyle = gr; x.fillRect(0, 0, W, H);
  return c;
}
function captura(nombre, conCuarto) {
  const c = createCanvas(W, H), x = c.getContext('2d');
  if (conCuarto) x.drawImage(cuartoFalso(), 0, 0);
  x.drawImage(view, 0, 0);
  writeFileSync(`${OUT}/${nombre}`, c.toBuffer('image/png'));
}

// partida sola, sin tutorial, con cámara: la calibración se ofrece antes de jugar
const { settings } = await imp('/js/settings.js');
settings.tutorialVisto = true;
Cal.borrar();
Esc.elegir('apagon');
el('btnSolo').click();
ok(Cal.cal.activa && G.estado === 'titulo', 'con cámara y sin calibrar: se ofrece "Calibrar piso" antes de jugar');
aim.dragYaw = 0; aim.dragPitch = pitchPara(3.4, 1.35);
pasos(3);
ok(Z.mundo.ocultar, 'al calibrar no se dibujan zombis');
captura('v2-calibrar-piso.png', true);
const d0 = Cal.tocarMarcar(false);
ok(d0 !== null && cerca(d0, 3.4, 0.02), `marcar con la mira en el zócalo del fondo → ${d0 && d0.toFixed(2)} m`);
aim.dragYaw = Math.atan2(1.05, 3.4); aim.dragPitch = pitchPara(Math.hypot(1.05, 3.4), 1.35);
pasos(2);
const dp = Cal.tocarMarcar(true);
ok(dp !== null && Cal.puerta() !== null, `marcar la puerta → ${dp && dp.toFixed(2)} m`);
Cal.cerrar(true);
ok(G.estado === 'juego' && !Cal.cal.activa, 'Listo: empieza la partida');

// pose de la captura: celular algo inclinado hacia abajo, zombi al frente a 3 m
function escena(id, bata) {
  Esc.elegir(id);
  Z.limpiar();
  G.estado = 'juego';
  aim.dragYaw = 0; aim.dragPitch = -0.16;
  paso(1 / 60);
  const z1 = Z.generar('walker', 0, 0, 3, 3); z1.a = 0; z1.d = 3; z1.entra = 0; z1.bata = !!bata; z1.seed = 0.42;
  const z2 = Z.generar(id === 'hospital' ? 'brute' : 'runner', 0, 0, 3, 3); z2.a = -0.42; z2.d = Math.min(2.4, Cal.limite(-0.42)); z2.entra = 0; z2.bata = false;
  if (id === 'niebla') { z1.d = 9; z2.d = 14; }
  for (const z of Z.enemigos) z.pacifico = true; // quietos para la foto
  G.estado = 'pausa';
  pasos(2);
  G.estado = 'juego'; paso(1 / 60); G.estado = 'pausa'; paso(1 / 60);
  return z1;
}
for (const id of ['casa', 'apagon', 'cuarentena', 'hospital', 'niebla']) {
  const z = escena(id, id === 'hospital');
  const camaraVisible = Esc.verCamara();
  captura(`v2-${id}.png`, camaraVisible);
  if (id === 'hospital') ok(Z.enemigos.some((e) => e.bata && e.vis), 'Hospital tomado: se dibujan zombis con bata');
  if (id !== 'niebla') {
    // los pies del zombi a 3 m quedan en el piso del cuarto falso: misma proyección
    world.proyectar(Math.sin(z.a) * z.d, -world.OJO, Math.cos(z.a) * z.d, P, 0.1);
    ok(cerca(z.sy, P.y, 0.5), `${id}: los pies a 3 m caen sobre el piso (y=${z.sy.toFixed(1)} px)`);
  }
}
// zombi a 3 m sin filtro de escenario, para ver solo el apoyo en el piso
Esc.elegir('apagon');
escena('apagon');
const capa = Esc.actual().capa; Esc.ESCENARIOS.apagon.capa = null; paso(1 / 60);
captura('v2-zombi-3m-camara.png', true);
Esc.ESCENARIOS.apagon.capa = capa;

// muy cerca: pies desvanecidos (no debe fallar)
Z.limpiar(); G.estado = 'juego';
const zc = Z.generar('walker', 0, 0, 1.3, 1.3); zc.a = 0; zc.d = 1.3; zc.entra = 0; zc.pacifico = true;
pasos(3);
ok(zc.vis, 'un zombi a 1,3 m se dibuja (con los pies desvanecidos)');
G.estado = 'pausa'; paso(1 / 60);

// ---------------------------------------------------------------- 5. una oleada en el cuarto
log.push('partida en el cuarto');
const game = await imp('/js/game.js');
Cal.borrar();
Cal.marcar(0, pitchPara(3.2, 1.35), 1.35);
Cal.marcar(1.4, pitchPara(2.6, 1.35), 1.35);
Cal.marcar(-1.6, pitchPara(4, 1.35), 1.35, true);
Esc.elegir('cuarentena');
game.nuevaPartida(false);
game.iniciarOleada(2);
let fuera = 0, maxVivos = 0, vistos = 0;
for (let i = 0; i < 60 * 25; i++) {
  let obj = null;
  for (const e of Z.enemigos) if (!e.muerto && (!obj || e.d < obj.d)) obj = e;
  if (obj) { aim.dragYaw = obj.a; aim.dragPitch = Math.atan2(-world.OJO + obj.T.alto * 0.6, obj.d); G.gatillo = i % 2 === 0; } else G.gatillo = false;
  paso(1 / 60);
  if (G.estado !== 'juego') break;
  let v = 0;
  for (const e of Z.enemigos) if (!e.muerto) { v++; vistos++; if (e.d > Cal.limite(e.a) + 1e-6) fuera++; }
  maxVivos = Math.max(maxVivos, v);
  if (G.hp < 40) G.hp = 100; // el bot no se cura solo: que dure la prueba
}
ok(fuera === 0 && vistos > 0, `en ${vistos} muestras ningún zombi pasó la pared`);
ok(G.bajas > 0, `el bot derriba zombis en el cuarto (${G.bajas} bajas, máx. ${maxVivos} vivos)`);
game.salir();

// ---------------------------------------------------------------- 6. todo sigue igual sin cámara
camara.activa = false; Esc.elegir('niebla'); paso(1 / 60);
ok(!Z.mundo.sala && Z.mundo.limite === null && cerca(world.OJO, 1.6), 'sin cámara: sin límites de cuarto y ojos a 1,6 m');
ok(errores.length === 0, `sin errores (${errores.length})`);

console.log(log.join('\n'));
if (errores.length) console.log(errores.slice(0, 3));
process.exit(process.exitCode || 0);
