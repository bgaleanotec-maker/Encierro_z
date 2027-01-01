// Capturas de Guerra a distancia para la ficha: una sala de verdad con cuatro jugadores simulados (?net=local),
// dibujada por el motor del juego. El fondo es un cuarto inventado (cuarto.py), como si fuera la cámara.
// Armas y soldados en 3D (tresd.mjs). Pantalla de 360 x 640 a triple nitidez: 1080 x 1920.
// Uso: GL=/carpeta/x.js CUARTOS=carpeta OUT=carpeta xvfb-run -a node docs/play-store/fuentes/guerra.mjs [ancha]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { createCanvas, loadImage } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

if (isMainThread) {
  const ancha = process.argv[2] === 'ancha';
  const OUT = process.env.OUT, CUARTOS = process.env.CUARTOS;
  if (!OUT || !CUARTOS) { console.error('Faltan OUT y CUARTOS'); process.exit(1); }
  mkdirSync(OUT, { recursive: true });
  const lanzar = (url, W, H, en3d) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { url, W, H, CUARTOS, en3d } });
    let n = 0; const pend = new Map();
    const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { pend.get(m.id)(m.r); pend.delete(m.id); } }));
    w.on('error', (e) => { console.error(e); process.exit(1); });
    return { listo, cmd: (cmd, x) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage({ cmd, id, ...x }); }) };
  };
  const [W, H] = ancha ? [683, 333] : [360, 640];
  async function partida(modo, tomas) {
    const A = lanzar('http://localhost:8080/?net=local', W, H, true); await A.listo;
    const cod = await A.cmd('crear', { nombre: 'Leo', modo });
    const otros = [];
    for (const nombre of ['Ana', 'Caro', 'Dani']) { const p = lanzar(`http://localhost:8080/?sala=${cod}&net=local`, 360, 640); await p.listo; await p.cmd('unirse', { nombre }); otros.push(p); }
    await espera(800); await A.cmd('empezar'); await espera(3500);
    for (const t of tomas) console.log('  ·', t.nombre, await A.cmd('toma', { ...t, ruta: `${OUT}/${t.nombre}.jpg` }));
  }
  if (ancha) await partida('todos', [{ nombre: 'escena-guerra', cuarto: 'sala', arma: 'pistola', pitch: -0.08, rivales: { Ana: [0.2, 4.6], Caro: [0.38, 6.4], Dani: [2.6, 8] }, zombi: false }]);
  else {
    await partida('todos', [
      { nombre: '01-guerra-en-tu-sala', cuarto: 'sala', arma: 'pistola', pitch: -0.16, rivales: { Ana: [0.02, 4.2], Caro: [0.25, 6.2], Dani: [2.7, 8] }, vida: { Ana: 62 }, flash: 'Ana' },
      { nombre: '04-duelo-por-enlace', cuarto: 'pasillo', arma: 'rifle', mira: 2, pitch: -0.05, rivales: { Ana: [0.012, 6.6], Caro: [-2.4, 8], Dani: [2.9, 8] }, vida: { Ana: 48 }, flash: 'Ana' },
      { nombre: '03-guerra-granada', cuarto: null, lugar: 'hospital', yaw: Math.PI, arma: 'rifle', pitch: -0.14, rivales: { Ana: [-0.17, 5.2], Caro: [0.14, 6.0], Dani: [2.7, 8] }, vida: { Caro: 35 }, granada: [0.0, 7.2], tras: 5 },
    ]);
    await partida('equipos', [{ nombre: '02-guerra-equipos', cuarto: null, lugar: 'niebla', arma: 'escopeta', pitch: -0.1, rivales: { Ana: [-0.17, 5.4], Caro: [0.05, 7.2], Dani: [0.24, 5.0] }, vida: { Ana: 80, Dani: 45 }, flash: 'Caro' }]);
  }
  process.exit(0);
}

const { instalar, el, errores } = await import('../../../tests/juego/dom.mjs');
const { url, W, H, CUARTOS, en3d } = workerData, N = 3;
const { view } = instalar({ W, H, url, nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
globalThis.devicePixelRatio = N;
const imp = (p) => import(new URL('../../../www/js/' + p, import.meta.url).href);
const RAIZ = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''), mundo = en3d ? await (await import('./tresd.mjs')).mundo3d(RAIZ, W, H, N) : null;
await imp('main.js');
const [Co, Lobby, Vs, Gr, Esc, { camara }] = [await imp('coop.js'), await imp('lobby.js'), await imp('modos/versus.js'), await imp('granadas.js'), await imp('escenarios.js'), await imp('camera.js')];
const { G, aim, paso } = globalThis.__juego;
const tres = en3d ? await (await import('./tresd.mjs')).encender3d(new URL('../../..', import.meta.url).pathname.replace(/\/$/, '')) : null;
let quieto = false;
setInterval(() => { if (!quieto) paso(1 / 60); }, 16);
const porNombre = (n) => [...Co.coop.jugadores.values()].find((f) => f.nombre === n);

async function toma(m) {
  quieto = true;
  camara.activa = !!m.cuarto; Esc.elegir(m.cuarto ? 'casa' : m.lugar || 'niebla'); if (!m.cuarto) await mundo.listo(m.lugar || 'niebla');
  G.hp = G.max; G.dolor = 0; G.caido = false; G.recargaT = -1; G.gatillo = false; G.apuntando = false;
  G.cur = Math.max(0, G.inv.findIndex((w) => w.def.id === m.arma)); G.cambioK = 1; G.inv[G.cur].cargador = G.inv[G.cur].def.cargador;
  const im = m.cuarto ? await loadImage(`${CUARTOS}/${m.cuarto}.png`) : null; tres.luz(im);
  const yo = Vs.v.yo; aim.dragYaw = m.yaw || 0; aim.dragPitch = m.pitch;
  const fijar = () => {
    yo.vivo = true; yo.invulT = 0; yo.invulHasta = 0;
    for (const n in m.rivales) {
      const f = porNombre(n), [a, d] = m.rivales[n], r = aim.yaw + yo.off + a;
      f.x = f.tx = yo.x + Math.sin(r) * d; f.z = f.tz = yo.z + Math.cos(r) * d;
      f.a = f.ta = r + Math.PI; f.vivo = true; f.inv = 0; f.hp = (m.vida && m.vida[n]) || 100; f.flash = m.flash === n ? 0.2 : 0;
    }
  };
  for (let i = 0; i < 90; i++) { fijar(); paso(1 / 60); }
  await espera(500);
  if (m.mira) { if (G.listaMira) await G.listaMira; (await imp('mira.js')).poner(m.arma, m.mira); G.apuntando = true; for (let i = 0; i < 60; i++) { fijar(); paso(1 / 60); } }
  if (!im) mundo.tomar(true);
  if (m.granada) {
    const [ga, d] = m.granada, a = ga + aim.yaw, o = Gr.colocar('granada', Math.sin(a) * d, Math.cos(a) * d, 0.05);
    for (let i = 0; i < 60 && o.vivo; i++) { fijar(); paso(1 / 60); }
    for (let i = 0; i < (m.tras || 4); i++) { fijar(); paso(1 / 60); }
  } else for (let i = 0; i < 3; i++) { fijar(); paso(1 / 60); }
  const c = createCanvas(W * N, H * N), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.fillStyle = '#000'; x.fillRect(0, 0, W * N, H * N);
  if (im) { // la mira acerca también la imagen de la cámara
    const k = +((/scale\(([\d.]+)\)/.exec(String((el('cam').style || {}).transform || '')) || [0, 1])[1]);
    x.drawImage(im, W * N * (1 - k) / 2, H * N * (1 - k) / 2, W * N * k, H * N * k);
  }
  if (!im) x.drawImage(mundo.fondo(), 0, 0, W * N, H * N);
  x.drawImage(view, 0, 0, view.width, view.height, 0, 0, W * N, H * N);
  writeFileSync(m.ruta, c.toBuffer('image/jpeg', 92));
  if (!im) mundo.tomar(false);
  quieto = false;
  return (errores.length ? String(errores[0]) : G.inv[G.cur].def.id) + ' ' + JSON.stringify(tres.medidas) + ' ' + view.width;
}
parentPort.on('message', async (m) => {
  let r = null;
  if (m.cmd === 'crear') {
    Lobby.elegir({ modo: m.modo, max: 4, mixto: false, vidas: 3 });
    el('btnCoop').click(); el('inNombre').value = m.nombre; el('formNombre').dispatch('submit');
    for (let i = 0; i < 60 && el('pSala').hidden; i++) await espera(100);
    r = el('salaCodigo').textContent;
  } else if (m.cmd === 'unirse') {
    el('inNombre').value = m.nombre; el('formNombre').dispatch('submit');
    for (let i = 0; i < 80 && el('pSala').hidden; i++) await espera(100);
  } else if (m.cmd === 'empezar') { el('btnEmpezar').click(); if (el('btnEmpezar').textContent === 'Empezar igual') el('btnEmpezar').click(); } else if (m.cmd === 'toma') { try { r = await toma(m); } catch (e) { r = String(e.stack); } }
  parentPort.postMessage({ id: m.id, r });
});
parentPort.postMessage({ listo: true });
