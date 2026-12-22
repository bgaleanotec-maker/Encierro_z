// Capturas para la ficha de Google Play, hechas con el motor de dibujo del juego (sin botones encima).
// El fondo es un cuarto inventado (cuarto.py), puesto debajo del lienzo igual que el video de la cámara.
//
// Uso:  node docs/play-store/fuentes/capturas.mjs prueba|lanzamiento|destacado
//   WWW=carpeta www del juego    CUARTOS=carpeta con sala.png y pasillo.png    OUT=carpeta de salida
import { instalar, el, errores } from '../../../tests/juego/dom.mjs';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createCanvas, Image } = require('/opt/node-tools/node_modules/@napi-rs/canvas');

const juego = ['lanzamiento', 'destacado'].includes(process.argv[2]) ? process.argv[2] : 'prueba';
const ancha = juego === 'destacado'; // escena apaisada para el gráfico destacado
const W = ancha ? 2048 : 1080, H = ancha ? 1000 : 1920, PITCH = ancha ? -0.08 : -0.16;
const OUT = process.env.OUT; const CUARTOS = process.env.CUARTOS;
if (!OUT || !CUARTOS) { console.error('Faltan OUT y CUARTOS'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const { view } = instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
const base = process.env.WWW || new URL('../../../www', import.meta.url).pathname;
const imp = (p) => import(pathToFileURL(base + p).href);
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

function guardar(nombre, cuarto) {
  const c = createCanvas(W, H), x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  if (cuarto) x.drawImage(fotos[cuarto], 0, 0, W, H);
  x.drawImage(view, 0, 0);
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

function escena({ cuarto, esc, arma, zombis, disparo, pitch = PITCH, extra }) {
  camara.activa = !!cuarto;
  if (Esc) Esc.elegir(esc || (cuarto ? 'cuarentena' : 'niebla'));
  Z.limpiar(); G.estado = 'juego'; G.hp = G.max; G.dolor = 0;
  G.cur = Math.max(0, G.inv.findIndex((w) => w.def.id === arma)); G.cambioK = 1; G.recargaT = -1;
  G.inv[G.cur].cargador = G.inv[G.cur].def.cargador; G.gatillo = false; G.apuntando = false;
  aim.dragYaw = 0; aim.dragPitch = pitch;
  pasos(100);
  Z.limpiar();
  for (const [tipo, a, d, semilla, bata] of zombis) {
    const z = Z.generar(tipo, 0, 0, 3, 3);
    Object.assign(z, { a, d, entra: 0, seed: semilla, bata: !!bata, pacifico: false, atk: 99, fase: semilla * 9 });
  }
  const fijar = () => { zombis.forEach(([, a, d], i) => { const z = Z.enemigos.find((e) => e.seed === zombis[i][3]); if (z && !z.muerto) { z.a = a; z.d = d; z.atk = 99; z.flash = 0; } }); };
  if (extra) extra();
  for (let i = 0; i < 4; i++) { fijar(); paso(1 / 60); }
  if (disparo) { G.fuegoCd = 0; G.latch = false; G.gatillo = true; fijar(); paso(1 / 60); G.gatillo = false; fijar(); paso(1 / 60); }
}

if (juego === 'prueba') {
  escena({ cuarto: 'sala', arma: 'pistola', zombis: [['walker', 0.25, 4.3, 0.42], ['walker', -0.13, 3.1, 0.77]] });
  guardar('01-sala-pistola', 'sala');
  escena({ cuarto: 'pasillo', arma: 'escopeta', zombis: [['walker', -0.02, 5.6, 0.31], ['runner', 0.12, 4.2, 0.66], ['walker', -0.17, 3.0, 0.15]] });
  guardar('02-pasillo-escopeta', 'pasillo');
  escena({ cuarto: 'pasillo', arma: 'rifle', disparo: true, zombis: [['brute', -0.09, 4.4, 0.52], ['walker', 0.10, 5.7, 0.91]] });
  guardar('03-pasillo-rifle', 'pasillo');
  escena({ arma: 'magnum', pitch: -0.02, zombis: [['walker', -0.24, 5.2, 0.12], ['brute', 0.16, 8, 0.44], ['walker', 0.02, 11, 0.58], ['runner', -0.12, 14, 0.83], ['walker', 0.27, 15, 0.22], ['walker', -0.3, 19, 0.35]] });
  guardar('04-noche-magnum', null);
} else if (juego === 'destacado') {
  escena({ cuarto: 'sala', esc: 'cuarentena', arma: 'pistola', zombis: [['walker', 0.255, 4.1, 0.42], ['walker', 0.40, 3.0, 0.77]], extra() { if (Esc) Esc.ESCENARIOS.cuarentena.capa = null; } });
  guardar('escena', 'sala');
} else {
  escena({ cuarto: 'sala', esc: 'apagon', arma: 'pistola', zombis: [['walker', 0.25, 4.2, 0.42], ['walker', -0.1, 2.9, 0.77]] });
  guardar('01-apagon', 'sala');
  escena({ cuarto: 'pasillo', esc: 'cuarentena', arma: 'escopeta', zombis: [['runner', 0.0, 5.4, 0.31], ['runner', 0.13, 4.1, 0.66], ['walker', -0.16, 3.0, 0.15]] });
  guardar('02-cuarentena', 'pasillo');
  escena({ cuarto: 'pasillo', esc: 'hospital', arma: 'rifle', zombis: [['walker', -0.12, 3.6, 0.42, true], ['brute', 0.09, 5.2, 0.6]] });
  guardar('03-hospital-tomado', 'pasillo');
  escena({ esc: 'niebla', arma: 'magnum', pitch: -0.02, zombis: [['walker', -0.24, 5.2, 0.12], ['brute', 0.16, 8, 0.44], ['walker', 0.02, 11, 0.58], ['runner', -0.12, 14, 0.83], ['walker', 0.27, 15, 0.22], ['walker', -0.3, 19, 0.35]] });
  guardar('04-noche-de-niebla', null);
}
if (errores.length) { console.error(errores.slice(0, 3)); process.exit(1); }
process.exit(0);
