// Una "página" del juego en un hilo, para la prueba de Guerra en el mismo cuarto (tests/juego/v2-guerra-cuarto.mjs).
import { parentPort, workerData } from 'node:worker_threads';
import { instalar, el, errores } from './dom.mjs';
import { CUERPO } from './figura-cuerpo.mjs';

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
let arcos = 0; // círculos en el piso en el último cuadro
G.ctx = new Proxy({}, { get: (t, k) => k === 'ellipse' ? () => { arcos++; } : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : (k === 'getTransform' ? () => ({ a: 1 }) : (k === 'measureText' ? () => ({ width: 40 }) : () => {})), set: () => true });

const { camara } = await import(raiz + 'camera.js');

// ---------------------------------------------------------------- el cuarto de verdad
// Dónde está parada cada persona (m) y hacia dónde apunta este celular (aim.yaw, aim.pitch): de ahí sale lo que vería la
// cámara, y de esa imagen las cajas que daría la detección. El juego no recibe nada más: lo que sabe, lo ve.
const cuarto = { yo: { x: 0, z: 0 }, gente: {}, alto: 1.7, ciego: false, ruido: 0 };
const video = el('cam'); video.videoWidth = W; video.videoHeight = H;
globalThis.createImageBitmap = async () => ({ close() {} });
/** Rumbo e inclinación reales desde aquí hasta una persona, a esa altura. */
function haciaReal(id, alto, lateral = 0) {
  const p = cuarto.gente[id], dx = p.x - cuarto.yo.x, dz = p.z - cuarto.yo.z, d = Math.hypot(dx, dz);
  return { a: Math.atan2(dx + (dz / d) * lateral, dz - (dx / d) * lateral), p: Math.atan2(alto - 1.35, d), d };
}
function imagen() {
  if (cuarto.ciego) return [];
  const w = 180, h = 320, f = 160 / Math.tan(35 * Math.PI / 180), r = [];
  for (const id in cuarto.gente) {
    const q = haciaReal(id, 0), da = wrap(q.a - aim.yaw);
    if (Math.abs(da) > 1) continue;
    const x = w / 2 + f * Math.tan(da), y = (alto) => h / 2 + f * Math.tan(aim.pitch - Math.atan2(alto - 1.35, q.d));
    const an = f * 0.5 / q.d, n = () => (Math.random() - 0.5) * cuarto.ruido * an;
    const x0 = Math.max(0, x - an / 2 + n()), x1 = Math.min(w, x + an / 2 + n()), y0 = Math.max(0, y(cuarto.alto) + n()), y1 = Math.min(h, y(0) + n());
    if (x1 - x0 > 3 && y1 - y0 > 8) r.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, score: 0.8 });
  }
  return r;
}
/** Lo que daría el modelo de postura en ese recorte de la imagen: la persona que queda más al centro, o nada. */
let analizados = 0;
function puntosDe(rec) {
  if (cuarto.ciego || cuarto.sinPuntos) return null;
  const f = 640 / Math.tan(35 * Math.PI / 180), cx = rec.x + rec.lado / 2; let mejor = null;
  for (const id in cuarto.gente) { const q = haciaReal(id, 0), da = wrap(q.a - aim.yaw); if (Math.abs(da) > 1) continue; const x = W / 2 + f * Math.tan(da), d = Math.abs(x - cx); if (d < rec.lado / 2 && (!mejor || d < mejor.d)) mejor = { d, x, m: q.d }; }
  if (!mejor) return null;
  analizados++; if (cuarto.chueco) mejor.m *= 4;
  return CUERPO.flatMap((p) => [(mejor.x + p.x * f / mejor.m - rec.x) / rec.lado, (H / 2 + f * Math.tan(aim.pitch - Math.atan2(p.y - 1.35, mejor.m)) - rec.y) / rec.lado, p.v]);
}
function abrirCamara(gente, yo) {
  if (yo) Object.assign(cuarto.yo, yo);
  Object.assign(cuarto.gente, gente);
  camara.activa = true; camara.pidiendo = false;
  Det.ponerFabrica(() => (cuarto.conCuerpo ? { detectar: async (img, ms, rec) => ({ cajas: imagen(), puntos: rec ? puntosDe(rec) : null, msC: cuarto.msC || 20, msD: 20 }), cuerpo: () => true } : { detectar: async () => imagen() }));
}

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

/** Círculos que dibuja el modo sobre los jugadores ahora. */
function contarArcos() { if (G.estado !== 'juego' || !Vs.v.cuarto) return 0; arcos = 0; try { Cu.dibujar(G.ctx); } catch (e) { errores.push(String(e.stack)); } return arcos; }
function estado() {
  const c = Co.coop, cu = Cu.cu;
  const otros = Array.from(c.jugadores.values()).map((f) => ({
    id: f.id, nombre: f.nombre, hp: f.hp, vivo: f.vivo, vidas: f.vidas, eliminado: !!f.eliminado, conPos: f.conPos,
    x: Math.round(f.x * 100) / 100, z: Math.round(f.z * 100) / 100, sinc: !!f.sinc, err: f.err, fuente: f.fuente,
  }));
  return {
    estado: G.estado, hp: Math.round(G.hp * 10) / 10, myId: c.myId, modo: G.modo ? G.modo.id : null, cuarto: Vs.v.cuarto,
    vidas: Cb.C.vidas, yo: { vivo: Vs.v.yo.vivo, eliminado: !!Vs.v.yo.eliminado, x: Vs.v.yo.x, z: Vs.v.yo.z, muertes: Vs.v.yo.muertes, frags: Vs.v.yo.frags },
    cu: { ve: cu.ve, razon: cu.razon, pideLejos: cu.pideLejos, panel: Cu.panel(), fase: cu.fase, sinc: cu.sinc, enLugar: cu.enLugar, empezo: cu.empezo, fuente: cu.fuente, lugar: cu.lugar, ventana: cu.ventanaFin > performance.now(), enviadas: cu.enviadas, sincIds: [...cu.sincIds], combate: Cu.enCombate() },
    sala: c.s ? Lobby.estadoSala() : null, qr: Lobby.qrSala(), enlace: Co.enlace(), resumen: c.s ? Lobby.resumenModo(c) : '',
    otros, tiros, ps: psDe, ultimoRayo: cu.ultimoRayo, cuerpo: { estado: Det.cuerpo.estado, analizados }, zona: Vs.v.ultimaZona, marcos: G.estado === 'juego' && Vs.v.cuarto ? Cu.enPantalla().map((c) => ({ id: c.f && c.f.id, partes: !!c.q, x: Math.round((c.b.x0 + c.b.x1) / 2), y0: Math.round(c.b.y0), y1: Math.round(c.b.y1) })) : [], det: { estado: Det.det.estado, cajas: Det.det.cajas.length },
    vs: { terminado: Vs.v.terminado, razon: Vs.v.razon }, feed: Hd.feedTextos(), arcos: contarArcos(),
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
      case 'camara': // prende la cámara simulada: dónde está cada persona de verdad
        Object.assign(cuarto, m.op || {}); abrirCamara(m.gente || {}, m.yo); if (m.reintentar) Cu.reintentarVista(); await espera(m.ms || 0);
        r = estado(); break;
      case 'mirar': { // gira el celular hacia la persona real (o a un lado: grados)
        const q = haciaReal(m.a, m.alto == null ? 1.1 : m.alto, m.lateral); aim.dragYaw = wrap(aim.dragYaw + wrap(q.a + (m.extra || 0) * Math.PI / 180 - aim.yaw)); aim.dragPitch = q.p + (m.arriba || 0) * Math.PI / 180;
        await espera(m.ms == null ? 350 : m.ms);
        r = { d: q.d, ...estado() }; break;
      }
      case 'rumbo': aim.dragYaw = wrap(aim.dragYaw + wrap(m.a - aim.yaw)); aim.dragPitch = m.p || 0; await espera(m.ms == null ? 350 : m.ms); r = estado(); break;
      case 'tiro': await unTiro(); r = estado(); break;
      case 'loVeo': r = { ok: Cu.loVeo(), ...estado() }; break;
      case 'lejos': r = { ok: Cu.irLejos(), ...estado() }; break;
      case 'js': r = await new (Object.getPrototypeOf(async () => {}).constructor)('c', 'const { G, aim, Co, Vs, Cu, Det, Cb, cuarto, espera, camara, el, imp } = c; ' + m.js)({ G, aim, Co, Vs, Cu, Det, Cb, cuarto, espera, camara, el, imp: (x) => import(raiz + x) }); break;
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
