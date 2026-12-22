// Una "página" del juego en un hilo, para la prueba de Guerra en el mismo cuarto (tests/juego/v2-guerra-cuarto.mjs).
import { parentPort, workerData } from 'node:worker_threads';
import { instalar, el, errores } from './dom.mjs';

const W = workerData.W || 720, H = workerData.H || 1280;
instalar({ W, H, url: workerData.url, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
process.on('unhandledRejection', (e) => errores.push(String(e && e.stack || e)));
const raiz = new URL('../../www/js/', import.meta.url).href;
await import(raiz + 'main.js');
const Co = await import(raiz + 'coop.js');
const Lobby = await import(raiz + 'lobby.js');
const Vs = await import(raiz + 'modos/versus.js');
const Cu = await import(raiz + 'modos/guerra-cuarto.js');
const Calc = await import(raiz + 'modos/guerra-cuarto-calculo.js');
const Det = await import(raiz + 'deteccion/personas.js');
const ModosUI = await import(raiz + 'modos-ui.js');
const Cb = await import(raiz + 'combate.js');
const Hd = await import(raiz + 'hud.js');
const { wrap } = await import(raiz + 'aim.js');
const J = globalThis.__juego;
const { G, aim } = J;
const grad = { addColorStop() {} };
G.ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : (k === 'getTransform' ? () => ({ a: 1 }) : (k === 'measureText' ? () => ({ width: 40 }) : () => {})), set: () => true });

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let blanco = null, tiros = 0;
let ar = null; // pose WebXR simulada { x, z, a, p, h } (null = cámara + giroscopio)
const psDe = {}; // poses recibidas por jugador (para medir los 10 Hz)
let contando = false;

/** Apunta al jugador id (posición estimada por este celular) a la altura `alto`, desplazado `lateral` m y `extra` grados. */
function apuntar(id, alto, lateral, extra) {
  const f = Co.coop.jugadores.get(id);
  const yo = Vs.v.yo;
  const dx = f.x - yo.x, dz = f.z - yo.z, d = Math.hypot(dx, dz);
  // punto desplazado de lado (perpendicular a la línea de tiro)
  const px = f.x + (dz / d) * (lateral || 0), pz = f.z - (dx / d) * (lateral || 0);
  const rumbo = Math.atan2(px - yo.x, pz - yo.z) + (extra || 0) * Math.PI / 180;
  const h = ar ? ar.h : 1.35;
  const pitch = Math.atan2((alto == null ? 1.25 : alto) - h, Math.hypot(px - yo.x, pz - yo.z));
  if (ar) { ar.a = rumbo; ar.p = pitch; Cu.poseExterna(ar); aim.dragPitch = pitch; }
  else { aim.dragYaw = wrap(rumbo - Vs.v.yo.off); aim.dragPitch = pitch; }
  return { d, ang: Math.abs(wrap(rumbo - Math.atan2(dx, dz))) * 180 / Math.PI };
}

async function unTiro() {
  G.inv[0].cargador = 12; G.cur = 0; G.recargaT = -1; G.fuegoCd = 0; G.inv[0].bloom = 0; G.apuntando = true; G.ads = 1; G.retroP = 0;
  for (let i = 0; i < 3; i++) J.paso(1 / 60);
  G.gatillo = true; J.paso(1 / 60); G.gatillo = false; J.paso(1 / 60);
  await espera(400);
}

setInterval(() => {
  for (let i = 0; i < 4; i++) {
    if (ar) Cu.poseExterna(ar);
    if (G.estado === 'juego' && !G.caido && blanco && Vs.v.yo.vivo) {
      const f = Co.coop.jugadores.get(blanco);
      if (f && f.vivo && f.conPos) {
        apuntar(blanco, 1.25, 0, 0);
        G.inv[0].cargador = 12; G.recargaT = -1;
        const antes = G.gatillo; G.gatillo = !G.gatillo; if (!antes && G.gatillo) tiros++;
      } else G.gatillo = false;
    }
    J.paso(1 / 60);
  }
}, 16);

function estado() {
  const c = Co.coop, cu = Cu.cu;
  const otros = Array.from(c.jugadores.values()).map((f) => ({
    id: f.id, nombre: f.nombre, hp: f.hp, vivo: f.vivo, vidas: f.vidas, eliminado: !!f.eliminado, conPos: f.conPos,
    x: Math.round(f.x * 100) / 100, z: Math.round(f.z * 100) / 100, sinc: !!f.sinc, err: f.err, fuente: f.fuente,
  }));
  return {
    estado: G.estado, hp: Math.round(G.hp * 10) / 10, myId: c.myId, modo: G.modo ? G.modo.id : null, cuarto: Vs.v.cuarto,
    vidas: Cb.C.vidas, yo: { vivo: Vs.v.yo.vivo, eliminado: !!Vs.v.yo.eliminado, x: Vs.v.yo.x, z: Vs.v.yo.z, muertes: Vs.v.yo.muertes, frags: Vs.v.yo.frags },
    cu: { fase: cu.fase, sinc: cu.sinc, enLugar: cu.enLugar, empezo: cu.empezo, fuente: cu.fuente, lugar: cu.lugar, ventana: cu.ventanaFin > performance.now(), enviadas: cu.enviadas, sincIds: [...cu.sincIds], combate: Cu.enCombate() },
    sala: c.s ? Lobby.estadoSala() : null, qr: Lobby.qrSala(), enlace: Co.enlace(), resumen: c.s ? Lobby.resumenModo(c) : '',
    otros, tiros, ps: psDe, ultimoRayo: cu.ultimoRayo, det: { estado: Det.det.estado, cajas: Det.det.cajas.length },
    vs: { terminado: Vs.v.terminado, razon: Vs.v.razon }, feed: Hd.feedTextos(),
    pantallaSala: !el('pSala').hidden, pantallaNombre: !el('pNombre').hidden, salaCodigo: el('salaCodigo').textContent,
    finTitulo: el('finTitulo').textContent, banner: el('bannerTitulo').textContent,
    errores: errores.map(String),
  };
}

function contarPoses() {
  if (contando || !Co.coop.s) return;
  contando = true;
  Co.coop.s.on('message', (m, from) => {
    if (typeof m === 'string') { try { m = JSON.parse(m); } catch (e) { return; } }
    if (m && m.t === 'ps') (psDe[from] = psDe[from] || []).push(Date.now());
  });
}

parentPort.on('message', async (m) => {
  let r = null;
  try {
    switch (m.cmd) {
      case 'crear': // desde el selector de modos: Guerra -> Mismo cuarto
        ModosUI.jugar('guerra', 'cuarto');
        Lobby.elegir({ max: m.max, vidas: m.vidas, reglas: m.reglas || 'todos', tiempo: 600, radio: m.radio || 2 });
        el('inNombre').value = m.nombre;
        el('formNombre').dispatch('submit');
        for (let i = 0; i < 50 && el('pSala').hidden; i++) await espera(100);
        await espera(200);
        contarPoses();
        r = estado(); break;
      case 'unirse':
        el('inNombre').value = m.nombre;
        el('formNombre').dispatch('submit');
        for (let i = 0; i < 80 && el('pSala').hidden && !el('nombreError').textContent; i++) await espera(100);
        contarPoses();
        r = estado(); break;
      case 'empezar': el('btnEmpezar').click(); if (el('btnEmpezar').textContent === 'Empezar igual') el('btnEmpezar').click(); // C3: confirmar sin todos listos
        r = estado(); break;
      case 'ar': ar = m.pose ? Object.assign({ a: 0, p: 0, h: 1.35 }, m.pose) : null; if (ar) Cu.poseExterna(ar); r = estado(); break;
      case 'entendido': Cu.entendido(); r = estado(); break;
      case 'sincronizar': if (!ar) aim.dragYaw = m.yaw || 0; r = { ok: Cu.sincronizar(), ...estado() }; break;
      case 'lugar': r = { ok: Cu.enMiLugar(), ...estado() }; break;
      case 'empezarYa': r = { ok: Cu.empezarYa(), ...estado() }; break;
      case 'apuntarYDisparar': {
        const a = apuntar(m.objetivo, m.alto, m.lateral, m.extra);
        await unTiro();
        r = { apunte: a, ...estado() }; break;
      }
      case 'detector':
        if (m.cajas === null) { Det.desactivar(); Det.ponerFabrica(null); r = estado(); break; }
        Det.desactivar();
        Det.ponerFabrica(() => ({ detectar: () => m.cajas }));
        await Det.activar({ sinBucle: true });
        await Det.analizar(null, W, H, W, H);
        r = estado(); break;
      case 'hitFalso': // un disparo con un rayo que no apunta al herido: el herido debe rechazarlo
        Co.enviarA(m.objetivo, { t: 'hit', d: 40, b: 30, z: 'cuerpo', w: 'pistola', cf: m.cf });
        await espera(400);
        r = estado(); break;
      case 'blanco': blanco = m.objetivo || null; if (blanco) tiros = 0; if (!blanco) G.gatillo = false; r = estado(); break;
      case 'curar': Cb.curarTodo(); G.hp = 100; r = estado(); break;
      case 'calc': r = { tol: Calc.tolerancia(m.d, m.e, 0) * 180 / Math.PI }; break;
      default: r = estado();
    }
  } catch (e) { r = { error: String(e && e.stack || e) }; }
  parentPort.postMessage({ id: m.id, r });
});
parentPort.postMessage({ listo: true });
