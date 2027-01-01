// Capturas de Zombis para la ficha de Google Play (las de Guerra: guerra.mjs), hechas con el motor de dibujo del juego (sin botones encima).
// El fondo es un cuarto inventado (cuarto.py), puesto debajo del lienzo igual que el video de la cámara.
//
// Armas y zombis en 3D (tresd.mjs). Pantalla de 360 x 640 a triple nitidez: 1080 x 1920.
// Uso:  GL=/carpeta/x.js xvfb-run -a node docs/play-store/fuentes/capturas.mjs
//   WWW=carpeta www del juego    CUARTOS=carpeta con sala.png y pasillo.png    OUT=carpeta de salida
import { instalar, el, errores } from '../../../tests/juego/dom.mjs';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createCanvas, Image } = require('/opt/node-tools/node_modules/@napi-rs/canvas');

const W = 360, H = 640, N = 3, PITCH = -0.16;
const OUT = process.env.OUT; const CUARTOS = process.env.CUARTOS;
if (!OUT || !CUARTOS) { console.error('Faltan OUT y CUARTOS'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const { view } = instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
globalThis.devicePixelRatio = N;
const base = process.env.WWW || new URL('../../../www', import.meta.url).pathname;
const imp = (p) => import(pathToFileURL(base + p).href);
const mundo = await (await import('./tresd.mjs')).mundo3d(base.replace(/\/www\/?$/, ''), W, H, N);
await imp('/js/main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const { camara } = await imp('/js/camera.js');
const v2 = existsSync(base + '/js/escenarios.js');
const Esc = v2 ? await imp('/js/escenarios.js') : null;
const Cal = v2 ? await imp('/js/calibracion.js') : null;
const Gr = v2 ? await imp('/js/granadas.js') : null;
const pasos = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) paso(dt); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const fotos = {};
for (const n of ['sala', 'pasillo']) { const im = new Image(); im.src = readFileSync(`${CUARTOS}/${n}.png`); fotos[n] = im; }
await espera(200);

function guardar(nombre, cuarto) { // sin cuarto se ve el lugar en 3D
  const c = createCanvas(W * N, H * N), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.fillStyle = '#000'; x.fillRect(0, 0, W * N, H * N);
  x.drawImage(cuarto ? fotos[cuarto] : mundo.fondo(), 0, 0, W * N, H * N);
  x.drawImage(view, 0, 0, view.width, view.height, 0, 0, W * N, H * N);
  // Play pide PNG de 24 bits sin transparencia: el JPEG de calidad alta cumple y pesa menos.
  writeFileSync(`${OUT}/${nombre}.jpg`, c.toBuffer('image/jpeg', 92));
  console.log('  ·', nombre);
}

// arranque: partida sola y sprites cargados
if (Cal) { Cal.borrar(); }
pasos(20);
if (Esc) { Esc.ambiente.preguntarCal = false; Esc.elegir('niebla'); }
el('btnSolo').click();
if (G.estado !== 'juego' && Cal) Cal.cerrar(true);
pasos(30);
for (let i = 0; i < G.inv.length; i++) { G.cur = i; G.cambioK = 1; G.inv[i].cargador = 5; G.fuegoCd = 0; G.latch = false; G.gatillo = true; paso(1 / 60); G.gatillo = false; pasos(20); }
await espera(400);

const tres = await (await import('./tresd.mjs')).encender3d(base.replace(/\/www\/?$/, ''));

async function escena({ cuarto, esc, arma, zombis, disparo, yaw = 0, pitch = PITCH, extra }) {
  camara.activa = !!cuarto; tres.luz(cuarto ? fotos[cuarto] : null);
  if (Esc) Esc.elegir(esc || (cuarto ? 'cuarentena' : 'niebla'));
  if (!cuarto) await mundo.listo(esc || 'niebla');
  Z.limpiar(); G.estado = 'juego'; G.hp = G.max; G.dolor = 0;
  G.cur = Math.max(0, G.inv.findIndex((w) => w.def.id === arma)); G.cambioK = 1; G.recargaT = -1;
  G.inv[G.cur].cargador = G.inv[G.cur].def.cargador; G.gatillo = false; G.apuntando = false;
  aim.dragYaw = yaw; aim.dragPitch = pitch;
  pasos(100);
  Z.limpiar();
  for (const [tipo, a, d, semilla, bata] of zombis) {
    const z = Z.generar(tipo, 0, 0, 3, 3);
    Object.assign(z, { a: yaw + a, d, entra: 0, seed: semilla, bata: !!bata, pacifico: false, atk: 99, fase: semilla * 9 });
  }
  const fijar = () => { zombis.forEach(([, a, d], i) => { const z = Z.enemigos.find((e) => e.seed === zombis[i][3]); if (z && !z.muerto) { z.a = yaw + a; z.d = d; z.atk = 99; z.flash = 0; } }); };
  if (extra) extra();
  mundo.tomar(!cuarto);
  for (let i = 0; i < 4; i++) { fijar(); paso(1 / 60); }
  if (disparo) { G.fuegoCd = 0; G.latch = false; G.gatillo = true; fijar(); paso(1 / 60); G.gatillo = false; fijar(); paso(1 / 60); }
}

// Google pide que la ficha sirva para todo público, sin violencia gráfica en primer plano: los zombis van lejos, con la
// ropa oscura del corredor, sin impactos ni sangre saltando. Lo demás queda igual que en el juego.
await escena({ cuarto: 'sala', esc: 'casa', arma: 'pistola', zombis: [['runner', 0.27, 5.4, 0.31], ['runner', -0.09, 3.9, 0.62]] });
guardar('05-zombis-en-casa', 'sala');
await escena({ esc: 'cuarentena', arma: 'escopeta', yaw: 0.12, pitch: -0.1, zombis: [['runner', -0.02, 8.4, 0.31], ['runner', 0.15, 6.4, 0.62], ['runner', -0.17, 7.0, 0.33]] });
guardar('06-cuarentena');
if (errores.length) { console.error(errores.slice(0, 3)); process.exit(1); }
process.exit(0);
