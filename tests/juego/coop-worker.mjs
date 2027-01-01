import { parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { instalar, el, errores } from './dom.mjs';

const { view } = instalar({ W: workerData.W || 1920, H: workerData.H || 1080, url: workerData.url, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
process.on('unhandledRejection', (e) => errores.push(String(e && e.stack || e)));
await import(new URL('../../www/js/main.js', import.meta.url).href);
const J = globalThis.__juego;
const { G, aim, Z } = J;
let bot = false;
const ctxReal = G.ctx;
const grad = { addColorStop() {} };
const nada = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => grad : (k === 'getTransform' ? () => ({ a: 1 }) : () => {}), set: () => true });
G.ctx = nada;

function botStep() {
  let t = null;
  for (const e of Z.enemigos) if (!e.muerto && !e.pacifico && (!t || e.d < t.d)) t = e;
  if (!t) { G.gatillo = false; return; }
  aim.dragYaw = t.a;
  aim.dragPitch = Math.atan2(-1.6 + t.T.alto * (t.T.id === 'runner' ? 0.74 : 0.88), t.d); // a la cabeza: el corredor va encorvado. Con 0.88 le pasaba por encima y solo lo tumbaba, de suerte, cuando ya lo tenía pegado
  G.gatillo = !G.gatillo || G.inv[G.cur].def.automatica;
}
setInterval(() => { for (let i = 0; i < 4; i++) { if (bot && G.estado === 'juego' && !G.caido) botStep(); J.paso(1 / 60); } }, 16);

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function estado() {
  return {
    estado: G.estado, oleada: G.oleada, hp: Math.round(G.hp), coop: G.coop, caido: G.caido, bajas: G.bajas, puntos: G.puntos,
    pantallaSala: !el('pSala').hidden, pantallaNombre: !el('pNombre').hidden, pantallaFin: !el('pFin').hidden,
    salaCodigo: el('salaCodigo').textContent, salaEstado: el('salaEstado').innerHTML + ' ' + (el('salaEstado')._txt || ''),
    empezarDeshabilitado: el('btnEmpezar').disabled, nombreTitulo: el('nombreTitulo').textContent, nombreError: el('nombreError').textContent,
    compNombre: el('compNombre').textContent, compEstado: el('compEstado').textContent, equipo: el('equipoPuntos').textContent,
    compVisible: !el('companero').hidden, alerta: el('alerta').textContent, aviso: el('aviso').textContent,
    rifle: el('barraArmas') && G.inv[2] ? G.inv[2].def.nombre : '', vivos: Z.vivos(), errores: errores.map(String),
    finTitulo: el('finTitulo').textContent,
  };
}

parentPort.on('message', async (m) => {
  let r = null;
  try {
    switch (m.cmd) {
      case 'crear':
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
      case 'bot': bot = m.on; r = estado(); break;
      case 'ayuda': el('btnAyuda').click(); r = estado(); break;
      case 'rendirse': {
        // Cae de verdad y responde cuando ya cayó. Si la zona se libera justo ahora, los zombis huyen y nadie
        // puede caer (es lo correcto): se espera a la zona siguiente y se intenta otra vez. Antes se intentaba
        // una sola vez y la prueba fallaba por azar cuando la última baja de la zona coincidía con esto.
        const Cb = await import(new URL('../../www/js/combate.js', import.meta.url).href);
        const Zo = await import(new URL('../../www/js/modos/zonas.js', import.meta.url).href);
        bot = false; G.gatillo = false;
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
      case 'png':
        G.ctx = ctxReal; J.paso(1 / 60); writeFileSync(m.ruta, view.toBuffer('image/png')); G.ctx = nada;
        r = estado(); break;
      default: r = estado();
    }
  } catch (e) { r = { error: String(e && e.stack || e) }; }
  parentPort.postMessage({ id: m.id, r });
});
parentPort.postMessage({ listo: true });
