// Captura del Polígono (nivel 3: siluetas, rehenes y blindados) con el arma en 3D, en español e inglés.
// Uso: GL=/carpeta/x.js OUT=carpeta IDIOMA=es|en xvfb-run -a node docs/play-store/fuentes/poligono.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { instalar } from '../../../tests/juego/dom.mjs';
import { encender3d } from './tresd.mjs';
const { createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const W = 360, H = 640, N = 3, { OUT, IDIOMA = 'es' } = process.env;
mkdirSync(OUT, { recursive: true });
const { view } = instalar({ W, H, url: 'http://localhost:8080/', storage: { 'sv.idioma.v1': IDIOMA, 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }), 'sv.poligono.v1': JSON.stringify({ 1: { estrellas: 3 }, 2: { estrellas: 3 } }) } });
globalThis.devicePixelRatio = N;
const RAIZ = new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''), imp = (p) => import(RAIZ + '/www/js/' + p);
await imp('main.js');
const tres = await encender3d(RAIZ), Pm = await imp('modos/poligono.js'), Reg = await imp('modos/registro.js');
const { aim, paso } = globalThis.__juego, pasos = (n) => { for (let i = 0; i < n; i++) paso(1 / 60); };
Reg.modo('poligono').iniciar({ modo: 'poligono', con: 'solo', ui: { prepararSensores() {}, ocultarPantallas() {}, mostrar() {}, volverAlMenu() {} } });
Pm.empezarNivel(3, true); tres.luz(null); pasos(60);
const r = Pm.centro(Pm.P.blancos.find((b) => b.tipo === 'carton'));
aim.dragYaw = r.yaw; aim.dragPitch = r.pitch; pasos(30);
await new Promise((ok) => setTimeout(ok, 200)); pasos(2);
const c = createCanvas(W * N, H * N), x = c.getContext('2d');
x.fillStyle = '#000'; x.fillRect(0, 0, W * N, H * N); x.drawImage(view, 0, 0, view.width, view.height, 0, 0, W * N, H * N);
writeFileSync(`${OUT}/poligono-${IDIOMA}.png`, c.toBuffer('image/png'));
process.exit(0);
