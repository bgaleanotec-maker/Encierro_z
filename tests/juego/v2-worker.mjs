// Una "página" del juego en un hilo, para la prueba de guerra con vidas y granadas (tests/juego/v2-combate.mjs).
import { parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { instalar, el, errores } from './dom.mjs';

const { view } = instalar({ W: workerData.W || 1080, H: workerData.H || 1920, url: workerData.url, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
process.on('unhandledRejection', (e) => errores.push(String(e && e.stack || e)));
const raiz = new URL('../../www/js/', import.meta.url).href;
await import(raiz + 'main.js');
const Co = await import(raiz + 'coop.js');
const Lobby = await import(raiz + 'lobby.js');
const Vs = await import(raiz + 'modos/versus.js');
const Cb = await import(raiz + 'combate.js');
const Gr = await import(raiz + 'granadas.js');
const Hd = await import(raiz + 'hud.js');
const { wrap } = await import(raiz + 'aim.js');
const J = globalThis.__juego;
const { G, aim } = J;
let blanco = null, tiros = 0, maxRemotas = 0;
const ctxReal = G.ctx;
const grad = { addColorStop() {} };
const nada = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : (k === 'getTransform' ? () => ({ a: 1 }) : () => {}), set: () => true });
G.ctx = nada;

function botJugador() {
  const f = Co.coop.jugadores.get(blanco);
  if (!f || !f.conPos || !f.vivo || !Vs.v.yo.vivo) { G.gatillo = false; return; }
  const dx = f.x - Vs.v.yo.x, dz = f.z - Vs.v.yo.z, d = Math.hypot(dx, dz);
  aim.dragYaw = wrap(Math.atan2(dx, dz) - Vs.v.yo.off);
  aim.dragPitch = Math.atan2(-1.6 + 1.1, d);
  const antes = G.gatillo;
  G.gatillo = !G.gatillo;
  if (!antes && G.gatillo) tiros++;
}
setInterval(() => {
  for (let i = 0; i < 4; i++) {
    if (G.estado === 'juego' && !G.caido && blanco) botJugador();
    J.paso(1 / 60);
    let n = 0; for (const o of Gr.objetos) if (o.vivo && o.remota) n++;
    maxRemotas = Math.max(maxRemotas, n);
  }
}, 16);

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function estado() {
  const c = Co.coop;
  const otros = Array.from(c.jugadores.values()).map((f) => ({
    id: f.id, nombre: f.nombre, hp: f.hp, frags: f.frags, muertes: f.muertes, vivo: f.vivo, vidas: f.vidas, eliminado: !!f.eliminado,
    conPos: f.conPos, x: f.x, z: f.z,
  }));
  return {
    estado: G.estado, hp: Math.round(G.hp), caido: G.caido, myId: c.myId, modo: G.modo ? G.modo.id : null,
    vidas: Cb.C.vidas, vidasMax: Cb.C.vidasMax, heridas: { brazo: Cb.C.brazo, pierna: Cb.C.pierna, sangrado: Cb.C.sangrado },
    yo: { vivo: Vs.v.yo.vivo, eliminado: !!Vs.v.yo.eliminado, frags: Vs.v.yo.frags, muertes: Vs.v.yo.muertes },
    vs: { terminado: Vs.v.terminado, razon: Vs.v.razon, tabla: Vs.v.tabla, vidas: Vs.v.vidas },
    sala: c.s ? Lobby.estadoSala() : null, otros, tiros, maxRemotas, feed: Hd.feedTextos(),
    pantallaSala: !el('pSala').hidden, pantallaFin: !el('pFin').hidden, salaCodigo: el('salaCodigo').textContent,
    finTitulo: el('finTitulo').textContent, reapTitulo: el('reaparicion').hidden ? '' : el('reapTitulo').textContent,
    banner: el('bannerTitulo').textContent + ' · ' + el('bannerSub').textContent,
    errores: errores.map(String),
  };
}

parentPort.on('message', async (m) => {
  let r = null;
  try {
    switch (m.cmd) {
      case 'crear':
        Lobby.elegir({ modo: m.modo, max: m.max, mixto: false, vidas: m.vidas });
        el('btnCoop').click();
        el('inNombre').value = m.nombre;
        el('formNombre').dispatch('submit');
        for (let i = 0; i < 50 && el('pSala').hidden; i++) await espera(100);
        r = estado(); break;
      case 'unirse':
        el('inNombre').value = m.nombre;
        el('formNombre').dispatch('submit');
        for (let i = 0; i < 80 && el('pSala').hidden && !el('nombreError').textContent; i++) await espera(100);
        r = estado(); break;
      case 'empezar': el('btnEmpezar').click(); if (el('btnEmpezar').textContent === 'Empezar igual') el('btnEmpezar').click(); // C3: confirmar sin todos listos
        r = estado(); break;
      case 'blanco': blanco = m.objetivo || null; if (blanco) tiros = 0; if (!blanco) G.gatillo = false; r = estado(); break;
      case 'granadaA': { // granada propia a 'dist' m de otro jugador (en la línea entre los dos), con mecha corta
        const f = Co.coop.jugadores.get(m.objetivo);
        const dx = Vs.v.yo.x - f.x, dz = Vs.v.yo.z - f.z, d = Math.hypot(dx, dz);
        const ax = f.x + dx / d * m.dist, az = f.z + dz / d * m.dist;
        const [lx, lz] = Vs.aLocal(ax, az);
        const o = Gr.colocar('granada', lx, lz, m.mecha || 1);
        if (m.captura) { // mira hacia la granada y guarda la imagen justo después de la explosión
          aim.dragYaw = wrap(Math.atan2(lx, lz) + 0.15); aim.dragPitch = -0.12;
          while (o.vivo) await espera(5);
          G.ctx = ctxReal; J.paso(1 / 60); await espera(40); J.paso(1 / 60);
          writeFileSync(m.captura, view.toBuffer('image/png')); G.ctx = nada;
        }
        r = estado(); break;
      }
      case 'curar': Cb.curarTodo(); G.hp = 100; r = estado(); break;
      case 'png':
        G.ctx = ctxReal; J.paso(1 / 60); writeFileSync(m.ruta, view.toBuffer('image/png')); G.ctx = nada;
        r = estado(); break;
      default: r = estado();
    }
  } catch (e) { r = { error: String(e && e.stack || e) }; }
  parentPort.postMessage({ id: m.id, r });
});
parentPort.postMessage({ listo: true });
