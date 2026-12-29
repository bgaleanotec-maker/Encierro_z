// Una "página" del juego en un hilo, para las pruebas de modos multijugador (tests/juego/modos.mjs).
import { parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { instalar, el, errores } from './dom.mjs';

const { view } = instalar({ W: workerData.W || 1280, H: workerData.H || 720, url: workerData.url, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
process.on('unhandledRejection', (e) => errores.push(String(e && e.stack || e)));
const raiz = new URL('../../www/js/', import.meta.url).href;
await import(raiz + 'main.js');
const Co = await import(raiz + 'coop.js');
const Lobby = await import(raiz + 'lobby.js');
const Zn = await import(raiz + 'modos/zonas.js');
const Vs = await import(raiz + 'modos/versus.js');
const Tj = await import(raiz + 'modos/tarjeta.js');
const { wrap } = await import(raiz + 'aim.js');
const J = globalThis.__juego;
const { G, aim, Z } = J;
let bot = false, blanco = null, tirosBlanco = 0;
const ctxReal = G.ctx;
const grad = { addColorStop() {} };
const nada = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : (k === 'getTransform' ? () => ({ a: 1 }) : () => {}), set: () => true });
G.ctx = nada;

function botZombis() {
  let t = null;
  for (const e of Z.enemigos) if (!e.muerto && !e.pacifico && (!t || e.d < t.d)) t = e;
  if (!t) { G.gatillo = false; return; }
  aim.dragYaw = t.a;
  aim.dragPitch = Math.atan2(-1.6 + t.T.alto * 0.88, t.d);
  G.gatillo = !G.gatillo || G.inv[G.cur].def.automatica;
}
// Apunta al torso de otro jugador (marco de la cámara) y dispara tiro a tiro.
function botJugador() {
  const f = Co.coop.jugadores.get(blanco);
  if (!f || !f.conPos || !f.vivo || !Vs.v.yo.vivo) { G.gatillo = false; return; }
  const dx = f.x - Vs.v.yo.x, dz = f.z - Vs.v.yo.z, d = Math.hypot(dx, dz);
  aim.dragYaw = wrap(Math.atan2(dx, dz) - Vs.v.yo.off);
  aim.dragPitch = Math.atan2(-1.6 + 1.1, d);
  const antes = G.gatillo;
  G.gatillo = !G.gatillo;
  if (!antes && G.gatillo) tirosBlanco++;
}
Vs.entrada.activa = false; // la presentación tiene su prueba (tests/guerra/entrada.mjs)
setInterval(() => {
  for (let i = 0; i < 4; i++) {
    if (G.estado === 'juego' && !G.caido) { if (blanco) botJugador(); else if (bot) botZombis(); }
    J.paso(1 / 60);
  }
}, 16);

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function estado() {
  const c = Co.coop;
  const otros = Array.from(c.jugadores.values()).map((f) => ({
    id: f.id, nombre: f.nombre, caido: f.caido, kills: f.kills, hp: f.hp, frags: f.frags, muertes: f.muertes,
    vivo: f.vivo, conPos: f.conPos, x: Math.round(f.x * 10) / 10, z: Math.round(f.z * 10) / 10, equipo: f.equipo, vis: !!f.vis, on: !!f.on,
  }));
  return {
    estado: G.estado, oleada: G.oleada, hp: Math.round(G.hp), coop: G.coop, caido: G.caido, bajas: G.bajas, puntos: G.puntos,
    modo: G.modo ? G.modo.id : null, myId: c.myId, host: c.host, enPartida: c.enPartida, modoSala: c.modo, mixtoSala: c.mixto, maxSala: c.max,
    sala: c.s ? Lobby.estadoSala() : null, otros, vivosZ: Z.vivos(),
    zona: { n: Zn.z.n, k: Zn.z.k, q: Zn.z.q, limpia: Zn.z.limpia, victoria: Zn.z.victoria },
    vs: { yo: Object.assign({}, Vs.v.yo), limite: Vs.v.limite, terminado: Vs.v.terminado, razon: Vs.v.razon, tabla: Vs.v.tabla, modo: Vs.v.modo },
    tarjeta: Tj.html(), tiros: tirosBlanco,
    pantallaSala: !el('pSala').hidden, pantallaNombre: !el('pNombre').hidden, pantallaFin: !el('pFin').hidden,
    salaCodigo: el('salaCodigo').textContent, empezarDeshabilitado: el('btnEmpezar').disabled,
    nombreError: el('nombreError').textContent, finTitulo: el('finTitulo').textContent,
    oleadaTexto: el('oleadaTexto').textContent, quedanTexto: el('quedanTexto').textContent,
    aviso: el('aviso').textContent, banner: el('bannerTitulo').textContent + ' · ' + el('bannerSub').textContent,
    compNombre: el('compNombre').textContent, global: el('avisoGlobal').textContent,
    errores: errores.map(String),
  };
}

parentPort.on('message', async (m) => {
  let r = null;
  try {
    switch (m.cmd) {
      case 'crear':
        Lobby.elegir({ modo: m.modo, max: m.max, mixto: !!m.mixto });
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
      case 'listo': Co.ponerListo(true); r = estado(); break;
      case 'empezar': el('btnEmpezar').click(); if (el('btnEmpezar').textContent === 'Empezar igual') el('btnEmpezar').click(); // C3: confirmar sin todos listos
        r = estado(); break;
      case 'bot': bot = m.on; if (!m.on) G.gatillo = false; r = estado(); break;
      case 'blanco': blanco = m.objetivo || null; if (blanco) tirosBlanco = 0; if (!blanco) G.gatillo = false; r = estado(); break;
      case 'mover': Vs.mover(m.dir); await espera(m.ms || 300); Vs.mover(0); r = estado(); break;
      case 'esquivar': r = Object.assign(estado(), { ok: Vs.esquivar(m.dir) }); break;
      case 'limite': Vs.v.limite = m.n; r = estado(); break;
      case 'rendirse': {
        // Cae de verdad y responde cuando ya cayó. Si la zona se libera justo ahora, los zombis huyen y nadie
        // puede caer (es lo correcto): se espera a la zona siguiente y se intenta otra vez. Antes se intentaba
        // una sola vez y la prueba fallaba por azar cuando la última baja de la zona coincidía con esto.
        const Cb = await import(new URL('../../www/js/combate.js', import.meta.url).href);
        const Zo = await import(new URL('../../www/js/modos/zonas.js', import.meta.url).href);
        bot = false; G.gatillo = false; blanco = null;
        for (let i = 0; i < 400 && G.estado === 'juego' && !(G.caido && !Cb.reapareciendo()); i++) {
          if (!G.caido && !Zo.z.limpia && !(Zo.z.invulT > 0) && !Cb.invulnerable()) {
            Cb.C.vidas = 1; // sin vidas extra: cae de una vez (con vidas reaparecería en 3 s)
            G.hp = 1;
            for (const e of Z.enemigos) if (!e.muerto) e.d = 1.15;
            if (!Z.vivos()) Z.generar('walker', aim.yaw, 0.1, 1.2, 1.3);
          }
          await espera(20);
        }
        r = estado(); break;
      }
      case 'salir': { // sale de la sala como lo haría el botón "Salir" (el anfitrión confirma: B2)
        el('btnSalir').click();
        const S = await import(new URL('../../www/js/screens.js', import.meta.url).href);
        const p = S._pausa();
        if (p.confirma && !p.confirma.hidden) p.confirma._si.click();
      }
        r = estado(); break;
      case 'png': {
        if (m.mirar) { // mira hacia un jugador para la captura
          const f = Co.coop.jugadores.get(m.mirar);
          if (f) { aim.dragYaw = wrap(Math.atan2(f.x - Vs.v.yo.x, f.z - Vs.v.yo.z) - Vs.v.yo.off) + (m.desvio || 0); aim.dragPitch = -0.02; }
          for (let i = 0; i < 6; i++) J.paso(1 / 60);
        }
        G.ctx = ctxReal; J.paso(1 / 60); writeFileSync(m.ruta, view.toBuffer('image/png')); G.ctx = nada;
        r = estado(); break;
      }
      default: r = estado();
    }
  } catch (e) { r = { error: String(e && e.stack || e) }; }
  parentPort.postMessage({ id: m.id, r });
});
parentPort.postMessage({ listo: true });
