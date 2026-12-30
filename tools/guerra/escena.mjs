// Una partida de Guerra de verdad (versus.js) dibujada sin navegador: el lugar en 360, soldados y armas en 3D.
// Sirve para sacar fotos y video de la entrada, el combate y el final. Los botones y letreros en HTML no salen aquí.
// GL=/carpeta/con/node_modules/x.js xvfb-run -a node --expose-gc tools/guerra/escena.mjs guion salida [cuadros] · ANCHO ALTO PIXELES ESC R SONIDO
import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync } from 'node:fs';
const NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas', { createCanvas } = createRequire(import.meta.url)(NAPI), env = process.env;
const R = env.R || new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), W = +env.ANCHO || 412, H = +env.ALTO || 915, Q = +env.PIXELES || 1.5, [GUION, SALE] = process.argv.slice(2);
mkdirSync(SALE, { recursive: true });
const { instalar } = await import(R + '/tests/juego/dom.mjs');
const { view } = instalar({ W, H, url: 'http://localhost:8080/?app=1', storage: Object.assign({ 'sv.idioma.v1': env.IDIOMA || 'es', 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, pistaCubrirse: 9, nombre: 'Ana' }), 'sv.ambiente.v1': JSON.stringify({ escenario: env.ESC || 'cuarentena' }) }, JSON.parse(env.GUARDADO || '{}')) });
globalThis.devicePixelRatio = Q; globalThis.__lienzoReal = true;
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g3 = await lienzoGL(env.GL, NAPI), gm = await lienzoGL(env.GL, NAPI);
{ const cib = globalThis.createImageBitmap; globalThis.createImageBitmap = async (...a) => { const k = await cib(...a); k.toBuffer = undefined; return k; }; } // sin toBuffer, dom.mjs lo dibuja directo
// SONIDO=1: además de los cuadros, lo que se oye en la partida (sonido.wav)
let son = null, desde = 0, oido = 0; if (env.SONIDO) { const { AudioNode } = await import(new URL('../destruccion/audio-node.mjs', import.meta.url).href); globalThis.AudioContext = class extends AudioNode { constructor() { super(); son = this; } }; }
const imp = (p) => import(R + '/www/js/' + p), leer = g3.leer(R + '/www');
const Mundo = await imp('mundo3d/vista.js'); let fondo = null;
Mundo.preparar({ contexto: gm.gl, lienzo: gm.lienzo, leer, pixeles: W * H * Q * Q, dpr: Q, alDibujar: () => { fondo = gm.imagen(); } });
await imp('main.js');
const V3 = await imp('armas3d/visor.js'), Fi = await imp('armas3d/figuras.js'), { G, aim, paso } = globalThis.__juego;
await V3.preparar({ ...g3, leer, pixeles: 1.6e6, ligera: !!env.LIGERA }); for (const a of (env.ARMAS || 'rifle').split(',')) await V3.pedir(a); await Fi.pedir('soldado'); V3.prender(); if (!env.PLANO) Fi.prender();
await Mundo.pedir(env.ESC || 'cuarentena'); for (let i = 0; i < 200 && !Mundo.lista(env.ESC || 'cuarentena'); i++) await new Promise((r) => setTimeout(r, 50));
if (env.SONIDO) { (await imp('audio.js')).initAudio(); await new Promise((r) => setTimeout(r, 2800)); } // los sonidos se hacen de a uno
let seed = 5; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// el reloj de la partida va con los cuadros, no con lo que tarde este computador
let reloj = 1e6; performance.now = () => reloj;
const V = await imp('modos/versus.js'), Co = await imp('coop.js'), ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
if (env.PLANO) { // sin 3D: las armas en foto y la luz del lugar, como lo deja encender.js
  const { loadImage } = createRequire(import.meta.url)(NAPI), Fo = await imp('armas3d/fotos.js'); V3.apagar(); await Fo.cargar({ leer, imagen: (u) => loadImage(R + '/www/' + u) }); Fo.poner(); if (!env.SINLUZ) Fo.tenir(Mundo.tinte());
}
if (env.PLANO) (await imp('guerra/teatro.js')).traerFotos(async (u) => { const { loadImage } = createRequire(import.meta.url)(NAPI); return loadImage(R + '/www/' + u); }, async (u) => (await import('node:fs')).readFileSync(R + '/www/' + u, 'utf8'));
const c = createCanvas(Math.round(W * Q), Math.round(H * Q)), x = c.getContext('2d'); let n = 0;
export const E = { g3, gm,
  R, W, H, Q, G, aim, paso, V, Co, imp, env, c, x, ang, n: () => n,
  ficha: (id, nombre, px, pz) => ({ id, nombre, hp: 100, conectado: true, vivo: true, conPos: true, x: px, z: pz, tx: px, tz: pz, ta: 0, tp: 0, a: 0, vx: 0, vz: 0, posT: reloj, frags: 0, muertes: 0, inv: 0, flash: 0, tiros: 0, visto: reloj }),
  pon(f, px, pz, vx = 0, vz = 0) { f.x = f.tx = px; f.z = f.tz = pz; f.vx = vx; f.vz = vz; f.ta = f.a = Math.atan2(V.v.yo.x - px, V.v.yo.z - pz); f.tp = -0.02; f.posT = f.visto = reloj; },
  mirar(yaw, pitch, k = 0.16) { aim.dragYaw += ang(yaw - aim.dragYaw) * k; aim.dragPitch += (pitch - aim.dragPitch) * k; },
  mira(f, alto = 1.25, k = 0.18, dy = 0) { const dx = f.x - V.v.yo.x, dz = f.z - V.v.yo.z; E.mirar(Math.atan2(dx, dz) - V.v.yo.off + dy, Math.atan2(alto - 1.6, Math.hypot(dx, dz)), k); },
  pinta() { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); if (fondo) x.drawImage(fondo, 0, 0, c.width, c.height); x.drawImage(view, 0, 0, view.width, view.height, 0, 0, c.width, c.height); },
  async cuadro(guardar = true) { if (son && guardar && !desde) desde = son.currentTime || 1e-6; /* lo que no se guarda tampoco suena */ for (let i = 0; i < 2; i++) { reloj += 1000 / 60; paso(1 / 60); if (son && guardar) son.hasta(desde + (oido += 1 / 60)); } if (guardar) { E.pinta(); if (E.encima) E.encima(x); writeFileSync(`${SALE}/${String(n).padStart(4, '0')}.jpg`, c.toBuffer('image/jpeg', 92)); } n++; if (globalThis.gc && n % 3 === 0) globalThis.gc(); await new Promise((r) => setTimeout(r, 0)); },
};
await (await import(GUION.startsWith('/') ? GUION : new URL(GUION + '.mjs', import.meta.url).href)).default(E);
if (son) writeFileSync(SALE + '/sonido.wav', son.wav(desde));
process.exit(0);
