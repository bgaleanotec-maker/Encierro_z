// Prueba del modo AR sin celular ni WebGL: un navigator.xr simulado recorre las fases
// (soporte, escaneo del piso, Puerta y misiones con anclajes, zombi que camina hacia la cámara,
// disparo por el centro, pared con profundidad, oclusión, daño, misión, límite de área, fin y cierre).
// Uso: node tests/xr/mock-xr.mjs
import { pathToFileURL } from 'node:url';

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const imp = (f) => import(pathToFileURL(`${base}/js/xr/${f}`).href);
globalThis.localStorage = { getItem: (k) => (k === 'sv.idioma.v1' ? 'es' : null), setItem() {} };

const { arSoportado } = await imp('index.js');
const { abrirSesionAR, opcionesSesion } = await imp('controlador.js');
const { LogicaAR } = await imp('logica.js');
const { puntoTapado } = await imp('profundidad.js');
const { proyectar } = await imp('mat.js');

let fallos = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) { fallos++; process.exitCode = 1; } };
const casi = (a, b, e = 1e-3) => Math.abs(a - b) <= e;
const tick = () => new Promise((r) => setTimeout(r, 0));

// ------------------------------------------------------------ simulador de WebXR
function poseCamara(pos, yaw = 0, pitch = 0) {
  // Rotación Y(yaw) * X(pitch). Columnas = ejes locales. La cámara mira a -Z.
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const x = [cy, 0, -sy];
  const y = [sy * sp, cp, cy * sp];
  const z = [sy * cp, -sp, cy * cp];
  const m = [...x, 0, ...y, 0, ...z, 0, ...pos, 1];
  // Inversa de una pose rígida: R^T y -R^T t.
  const t = pos;
  const inv = [
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -(x[0] * t[0] + x[1] * t[1] + x[2] * t[2]), -(y[0] * t[0] + y[1] * t[1] + y[2] * t[2]), -(z[0] * t[0] + z[1] * t[1] + z[2] * t[2]), 1,
  ];
  return { m, inv };
}
function perspectiva(fovY = 1.2, aspecto = 0.5, cerca = 0.05, lejos = 50) {
  const f = 1 / Math.tan(fovY / 2);
  return [f / aspecto, 0, 0, 0, 0, f, 0, 0, 0, 0, (lejos + cerca) / (cerca - lejos), -1, 0, 0, (2 * lejos * cerca) / (cerca - lejos), 0];
}
const PROY = perspectiva();
const poseConPos = (p, normal = [0, 1, 0]) => {
  // Eje Y = normal; X y Z cualquiera perpendicular (basta para la prueba).
  const m = [1, 0, 0, 0, ...normal, 0, 0, 0, 1, 0, ...p, 1];
  return { transform: { matrix: m, position: { x: p[0], y: p[1], z: p[2] } } };
};

class Sesion {
  constructor(init, cfg) {
    this.init = init;
    this.enabledFeatures = ['hit-test', 'local-floor', ...(cfg.funciones || [])];
    if (cfg.profundidad) { this.depthUsage = cfg.profundidad; this.depthDataFormat = 'luminance-alpha'; }
    this.oyentes = {};
    this.cb = null;
    this.terminada = false;
    this.hitCancelado = false;
    this.anclas = [];
    this.estado = { camara: [0, 1.5, 0], yaw: 0, pitch: 0, hit: null, profundidad: null };
    this.t = 0;
  }
  addEventListener(t, f) { (this.oyentes[t] = this.oyentes[t] || []).push(f); }
  emitir(t) { (this.oyentes[t] || []).forEach((f) => f({ type: t })); }
  async requestReferenceSpace(tipo) { return { tipo }; }
  async requestHitTestSource() { const s = this; return { cancel() { s.hitCancelado = true; } }; }
  requestAnimationFrame(cb) { this.cb = cb; return 1; }
  async end() { if (this.terminada) return; this.terminada = true; this.emitir('end'); }
  // Avanza un cuadro con el estado actual.
  cuadro(dtMs = 1000 / 60) {
    this.t += dtMs;
    const s = this.estado, ses = this;
    const { m, inv } = poseCamara(s.camara, s.yaw, s.pitch);
    const view = { transform: { matrix: m, inverse: { matrix: inv } }, projectionMatrix: PROY };
    const anclasVivas = new Set(this.anclas.filter((a) => !a.borrada));
    const frame = {
      trackedAnchors: anclasVivas,
      getViewerPose: () => ({ transform: { matrix: m }, views: [view] }),
      getHitTestResults: () => (s.hit ? [{
        getPose: () => poseConPos(s.hit.pos, s.hit.normal),
        createAnchor: async () => {
          const a = { pos: s.hit.pos.slice(), borrada: false, anchorSpace: null, delete() { this.borrada = true; } };
          a.anchorSpace = { ancla: a };
          ses.anclas.push(a);
          return a;
        },
      }] : []),
      getPose: (espacio) => (espacio && espacio.ancla ? poseConPos(espacio.ancla.pos) : null),
      getDepthInformation: () => (s.profundidad ? { getDepthInMeters: (u, v) => s.profundidad(u, v) } : null),
    };
    const cb = this.cb;
    this.cb = null;
    if (cb) cb(this.t, frame);
  }
  cuadros(n, dtMs) { for (let i = 0; i < n; i++) this.cuadro(dtMs); }
}

class XR {
  constructor(soporta, cfg = {}) { this.soporta = soporta; this.cfg = cfg; this.sesion = null; }
  async isSessionSupported(modo) { return this.soporta && modo === 'immersive-ar'; }
  async requestSession(modo, init) {
    if (!this.soporta) { const e = new Error('no'); e.name = 'NotSupportedError'; throw e; }
    this.sesion = new Sesion(init, this.cfg);
    return this.sesion;
  }
}

function uiFalsa() {
  const r = { fases: [], mensajes: [], avisos: [], fueras: [], fin: null, destruida: false, cb: {} };
  return Object.assign(r, {
    alEmpezar(f) { r.cb.empezar = f; }, alSalir(f) { r.cb.salir = f; }, alDisparar(f) { r.cb.disparar = f; },
    mensaje(t) { r.mensajes.push(t); }, aviso(t) { r.avisos.push(t); }, dolor() {}, fase(f) { r.fases.push(f); },
    actualizar() {}, fuera(si) { r.fueras.push(si); }, fin(x) { r.fin = x; }, destruir() { r.destruida = true; },
  });
}

// ------------------------------------------------------------ 1. soporte
console.log('Soporte');
ok(await arSoportado(new XR(true)) === true, 'arSoportado: true con immersive-ar');
ok(await arSoportado(new XR(false)) === false, 'arSoportado: false sin immersive-ar');
ok(await arSoportado(undefined) === false, 'arSoportado: false sin navigator.xr (WebView de Capacitor)');
ok(await arSoportado({ isSessionSupported: async () => { throw new Error('SecurityError'); } }) === false, 'arSoportado: false si el navegador lanza error');

const raizFalsa = { id: 'hud' };
const init = opcionesSesion(raizFalsa);
ok(init.requiredFeatures.join() === 'hit-test,local-floor', `requiredFeatures: ${init.requiredFeatures}`);
ok(['anchors', 'depth-sensing', 'dom-overlay', 'light-estimation', 'plane-detection'].every((f) => init.optionalFeatures.includes(f)), 'optionalFeatures con anclajes, profundidad, overlay, luz y planos');
ok(init.depthSensing.usagePreference[0] === 'gpu-optimized' && init.depthSensing.dataFormatPreference.includes('luminance-alpha'), 'depthSensing: prefiere GPU, acepta luminance-alpha y float32');
ok(init.domOverlay.root === raizFalsa, 'domOverlay usa la raíz del HUD');

let rechazo = null;
try { await abrirSesionAR({ xr: new XR(false), ui: uiFalsa() }); } catch (e) { rechazo = e; }
ok(rechazo && rechazo.codigo === 'no-soportado', 'sin soporte: abrirSesionAR rechaza con código no-soportado');

// ------------------------------------------------------------ 2. partida completa (profundidad en CPU)
console.log('Partida');
const xr = new XR(true, { funciones: ['anchors', 'depth-sensing', 'dom-overlay'], profundidad: 'cpu-optimized' });
const ui = uiFalsa();
const ev = { kills: [], disparos: [], danos: [], misiones: [], fuera: [], fin: null, salir: null, oleadas: [] };
let n = 0;
const rng = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; };
const ar = await abrirSesionAR({
  xr, raiz: raizFalsa, ui, dano: 1,
  logica: { rng },
  hooks: {
    onKill: (r) => ev.kills.push(r), onDisparo: (r) => ev.disparos.push(r), onDano: (d) => ev.danos.push(d),
    onMision: (d) => ev.misiones.push(d), onFuera: (s) => ev.fuera.push(s), onFin: (r) => { ev.fin = r; },
    onSalir: (r) => { ev.salir = r; }, onOleada: (d) => ev.oleadas.push(d),
  },
});
const S = xr.sesion;
const L = ar.logica;
ok(ar.funciones.profundidad === 'cpu' && ar.funciones.anclas === true, `funciones detectadas: ${JSON.stringify(ar.funciones)}`);
ok(L.fase === 'escanear' && ui.fases[0] === 'escanear', 'empieza en la fase escanear');

S.cuadros(30);
ok(L.fase === 'escanear' && !L.reticula, 'sin piso detectado sigue escaneando');
S.estado.hit = { pos: [0, 0.75, -1], normal: [0, 1, 0] }; // mesa
S.cuadros(30);
ok(L.fase === 'escanear' && L.reticula && !L.reticula.valida, 'una mesa (0,75 m) no cuenta como piso');
S.estado.hit = { pos: [0, 0.02, -1.5], normal: [1, 0, 0] }; // pared
S.cuadros(30);
ok(L.fase === 'escanear' && !L.reticula.valida, 'una pared (normal horizontal) no cuenta como piso');
S.estado.hit = { pos: [0, 0.01, -2.5], normal: [0, 1, 0] };
S.cuadros(25);
ok(L.fase === 'colocar' && ui.fases.includes('colocar'), 'piso estable → fase colocar');

S.emitir('select');
await tick();
ok(L.puerta && casi(L.puerta.pos[2], -2.5), `tocar pone la Puerta en el piso (${L.puerta && L.puerta.pos.map((v) => v.toFixed(2))})`);
ok(S.anclas.length === 1, 'la Puerta tiene un anclaje (XRAnchor)');
S.anclas[0].pos = [0.03, 0.01, -2.52];
S.cuadro();
ok(casi(L.puerta.pos[0], 0.03) && casi(L.puerta.pos[2], -2.52), 'el anclaje corrige la posición de la Puerta');

S.emitir('select');
await tick();
ok(L.misiones.length === 0 && ui.avisos.length > 0, 'un punto pegado a la Puerta se rechaza ("muy cerca")');
const puntos = [[1.2, 0.01, -1.2], [-1.0, 0.02, -1.0], [0.0, 0.0, 0.9], [1.5, 0.0, 0.5]];
for (const p of puntos) { S.estado.hit = { pos: p, normal: [0, 1, 0] }; S.cuadro(); S.emitir('select'); await tick(); }
ok(L.misiones.length === 3 && L.misiones.map((m) => m.tipo).join() === 'botiquin,municion,generador', `hasta 3 misiones: ${L.misiones.map((m) => m.tipo)}`);
ok(S.anclas.length === 4, 'cada misión tiene su anclaje');

ui.cb.empezar();
ok(L.fase === 'jugar' && L.oleada === 1 && ev.oleadas.length === 1, `Empezar → fase jugar, oleada 1 (${L.porSalir} zombis)`);

// El zombi sale por la Puerta y camina por el piso hacia la cámara.
S.estado.hit = null;
S.cuadros(100);
ok(L.zombis.length >= 1, 'sale un zombi por la Puerta');
const z = L.zombis[0];
ok(z.estado === 'surgir' || z.estado === 'caminar', `estado inicial: ${z.estado}`);
S.cuadros(90);
ok(z.estado === 'caminar', 'después de surgir, camina');
const d0 = Math.hypot(z.pos[0], z.pos[2]);
S.cuadros(60);
const d1 = Math.hypot(z.pos[0], z.pos[2]);
ok(d1 < d0 - 0.2, `se acerca a la cámara (${d0.toFixed(2)} m → ${d1.toFixed(2)} m)`);
ok(casi(z.pos[1], L.puerta.pos[1]), `camina sobre el piso real (y = ${z.pos[1].toFixed(3)})`);
const rumbo = Math.atan2(-z.pos[0], -z.pos[2]);
ok(Math.abs(z.yaw - rumbo) < 0.05, 'mira hacia el jugador');

// Disparo: primero fallado (apuntando a otro lado).
S.estado.yaw = Math.PI / 2; // mira a -X
S.cuadro();
let r = ar.disparar();
ok(r && r.impacto === false, 'disparo sin zombi en la mira: falla');

// Apuntar a la cabeza: cámara a 1,66 m mirando al zombi.
const apuntar = (parte) => {
  const zz = L.zombis.find((q) => q.estado !== 'morir');
  const c = L.esferas(zz).find((e) => e.parte === parte).centro;
  S.estado.camara = [0, c[1], 0];
  // La cámara mira a -Z girada por yaw: dirección = (-sin yaw, 0, -cos yaw).
  S.estado.yaw = Math.atan2(-c[0], -c[2]);
  S.cuadro();
  return zz;
};
// Primero una pared real a 0,8 m (profundidad en CPU): la bala pega en la pared y el zombi queda tapado.
S.estado.profundidad = () => 0.8;
let zz = apuntar('cabeza');
const hpAntes = zz.hp;
r = ar.disparar();
ok(r && r.pared === true && r.impacto === false && zz.hp === hpAntes, `con un mueble a 0,8 m la bala pega en él (zombi a ${Math.hypot(zz.pos[0], zz.pos[2]).toFixed(1)} m)`);
ok(zz.oculto === true, 'oclusión en CPU: el zombi detrás del mueble queda oculto');
S.estado.profundidad = () => 0; // profundidad inválida = sin datos
S.cuadro();
ok(zz.oculto === false, 'sin profundidad válida no se oculta');

zz = apuntar('cabeza');
r = ar.disparar();
ok(r && r.impacto && r.cabeza && !r.muerto, `tiro a la cabeza: impacto (vida ${zz.hp.toFixed(1)})`);
zz = apuntar('cabeza');
r = ar.disparar();
ok(r && r.muerto && ev.kills.length === 1 && L.bajas === 1, 'segundo tiro a la cabeza: baja (onKill)');
ok(zz.estado === 'morir', 'el zombi pasa a "morir" (animación de caída)');
S.estado.camara = [0, 1.5, 0];
S.cuadros(90);
ok(!L.zombis.includes(zz), 'tras la animación, el zombi muerto se retira');

// Tiro al cuerpo de otro zombi con daño del arma.
S.cuadros(200);
const otro = L.zombis.find((q) => q.estado === 'caminar');
if (otro) {
  zz = apuntar('torso');
  const hp = zz.hp;
  r = ar.disparar({ dano: 2 });
  ok(r && r.impacto && !r.cabeza && casi(zz.hp, hp - 2), `tiro al cuerpo con daño del arma (2): ${r && r.parte}`);
} else ok(false, 'había otro zombi caminando');
ok(ev.disparos.length === 5, `onDisparo en cada disparo (${ev.disparos.length})`);

// Dejar que lleguen y ataquen.
S.estado.camara = [0, 1.5, 0];
S.estado.yaw = 0;
let guard = 0;
while (ev.danos.length === 0 && guard++ < 2000) S.cuadro();
ok(ev.danos.length > 0 && L.jugador.vida < 100, `un zombi llega y ataca (vida ${L.jugador.vida})`);
const atacante = L.zombis.find((q) => q.estado === 'atacar');
ok(atacante && Math.hypot(atacante.pos[0], atacante.pos[2]) < 0.7, 'ataca desde menos de 0,7 m');

// Misión: caminar al botiquín.
const vidaAntes = L.jugador.vida;
S.estado.camara = [1.2, 1.5, -1.2];
S.cuadro();
ok(ev.misiones.some((m) => m.tipo === 'botiquin') && L.jugador.vida > vidaAntes, `botiquín recogido (vida ${vidaAntes} → ${L.jugador.vida})`);

// Límite de área: alejarse más de 3 m del punto de inicio.
const congelados = L.zombis.map((q) => q.pos.slice());
S.estado.camara = [3.4, 1.5, 0.5];
S.cuadros(30);
ok(L.jugador.fuera === true && ui.fueras.at(-1) === true && ev.fuera.at(-1) === true, 'a más de 3 m: overlay gris "Vuelve al área de juego"');
ok(L.zombis.every((q, i) => !congelados[i] || casi(q.pos[0], congelados[i][0], 0.05)), 'fuera del área el juego queda en pausa');
ok(ar.disparar() === null, 'fuera del área no se dispara');
S.estado.camara = [0.5, 1.5, 0];
S.cuadro();
ok(L.jugador.fuera === false && ui.fueras.at(-1) === false, 'al volver, se quita el overlay y sigue');

// Fin: quedarse quieto hasta caer.
guard = 0;
while (L.fase !== 'fin' && guard++ < 20000) S.cuadro();
ok(L.fase === 'fin' && ev.fin && ui.fin, `sin vida → fin (oleada ${ev.fin && ev.fin.oleada}, ${ev.fin && ev.fin.bajas} bajas)`);

// Cierre limpio.
ui.cb.salir();
const resumen = await ar.terminado;
ok(S.terminada && S.hitCancelado, 'Salir termina la sesión y cancela el hit-test');
ok(S.anclas.every((a) => a.borrada), 'borra todos los anclajes');
ok(ui.destruida && ev.salir && resumen.bajas === L.bajas, 'retira la capa, llama onSalir y entrega el resumen');
const tCerrado = L.t;
S.cuadros(5);
ok(L.t === tCerrado && S.cb === null, 'después de cerrar no procesa ni pide más cuadros');

// ------------------------------------------------------------ 3. otras configuraciones de profundidad
console.log('Profundidad');
const xrGpu = new XR(true, { funciones: ['depth-sensing'], profundidad: 'gpu-optimized' });
const arGpu = await abrirSesionAR({ xr: xrGpu, ui: uiFalsa() });
ok(arGpu.funciones.profundidad === 'gpu' && arGpu.funciones.anclas === false, 'GPU: oclusión por shader, sin anclajes si no se concedieron');
await arGpu.terminar();
const xrSin = new XR(true, {});
const uiSin = uiFalsa();
const arSin = await abrirSesionAR({ xr: xrSin, ui: uiSin });
ok(arSin.funciones.profundidad === null && uiSin.avisos.length === 1, 'sin Depth API: sin oclusión y con aviso');
xrSin.sesion.estado.hit = { pos: [0, 0, -2], normal: [0, 1, 0] };
xrSin.sesion.cuadros(25);
xrSin.sesion.emitir('select');
await tick();
ok(arSin.logica.puerta && xrSin.sesion.anclas.length === 0, 'sin anclajes: la Puerta queda en una posición fija');
ok(arSin.funciones.overlay === false && arSin.logica.fase === 'colocar', 'sin DOM Overlay sigue en colocar tras poner la Puerta');
xrSin.sesion.emitir('select'); // la retícula sigue sobre la Puerta
ok(arSin.logica.fase === 'jugar', 'sin DOM Overlay: tocar la Puerta empieza la partida');
await arSin.terminar();

// Proyección y oclusión puntual.
const { inv } = poseCamara([0, 1.5, 0], 0, 0);
const pr = proyectar([0, 1.5, -3], inv, PROY);
ok(pr && casi(pr.u, 0.5) && casi(pr.v, 0.5) && casi(pr.prof, 3), 'proyectar: un punto al frente cae en el centro a 3 m');
const pr2 = proyectar([0, 1.5, 3], inv, PROY);
ok(pr2 === null, 'proyectar: un punto detrás de la cámara no se proyecta');
const vista = { transform: { inverse: { matrix: inv } }, projectionMatrix: PROY };
ok(puntoTapado([0, 1.5, -3], vista, { getDepthInMeters: () => 1.2 }) === true, 'puntoTapado: mueble a 1,2 m tapa un punto a 3 m');
ok(puntoTapado([0, 1.5, -3], vista, { getDepthInMeters: () => 3.05 }) === false, 'puntoTapado: pared detrás no tapa');

// Lógica suelta: oleadas crecen.
const L2 = new LogicaAR({ rng });
L2.actualizarReticula({ pos: [0, 0, -2], normal: [0, 1, 0] }, [0, 1.5, 0]);
for (let i = 0; i < 25; i++) L2.actualizarReticula({ pos: [0, 0, -2], normal: [0, 1, 0] }, [0, 1.5, 0]);
L2.tocar(); L2.actualizar(0, { pos: [0, 1.5, 0], dir: [0, 0, -1] }); L2.empezar();
const z1 = L2.porSalir; L2.porSalir = 0; L2.zombis = []; for (let i = 0; i < 300; i++) L2.actualizar(1 / 60, { pos: [0, 1.5, 0], dir: [0, 0, -1] });
ok(L2.oleada === 2 && L2.porSalir > z1, `oleada 2 con más zombis (${z1} → ${L2.porSalir})`);

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
