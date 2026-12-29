// Las cinco ideas de Guerra como se ven en el lienzo del celular, sin navegador: un video corto por idea o cuadros sueltos.
// GL=/carpeta/con/node_modules/x.js xvfb-run -a node --expose-gc tools/armas3d/capturas-cinco.mjs carpeta reto|cubrirse|infeccion|sellos|tarjeta [segundos]
// Los botones y letreros son HTML y aquí no salen; lo demás es el juego de verdad, en el escenario Niebla.
import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync } from 'node:fs';
const NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas', { createCanvas } = createRequire(import.meta.url)(NAPI), env = process.env;
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), W = +env.ANCHO || 360, H = +env.ALTO || 640, Q = +env.PIXELES || 1.5, [SALE, QUE] = process.argv.slice(2);
mkdirSync(SALE, { recursive: true });
const { instalar } = await import(R + '/tests/juego/dom.mjs');
const { view } = instalar({ W, H, url: 'http://localhost:8080/?app=1', storage: { 'sv.idioma.v1': 'es', 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, pistaCubrirse: 9 }), 'sv.ambiente.v1': JSON.stringify({ escenario: 'niebla' }) } });
globalThis.devicePixelRatio = Q;
const c = createCanvas(W * Q, H * Q), x = c.getContext('2d'); x.scale(Q, Q);
let n = 0; const guarda = () => writeFileSync(`${SALE}/${String(n++).padStart(4, '0')}.jpg`, c.toBuffer('image/jpeg', 90));
const imp = (p) => import(R + '/www/js/' + p);
if (QUE === 'sellos' || QUE === 'tarjeta') {
  const S = await imp('modos/sello.js'), Pen = await imp('modos/penitencias.js');
  if (QUE === 'tarjeta') {
    const C = await imp('crecimiento/compartir.js'), t = createCanvas(C.ANCHO, C.ALTO);
    C.dibujarTarjeta(t.getContext('2d'), { titulo: 'Encierro Z', valor: '5 - 3', etiqueta: 'Ana le ganó a Leo', modo: 'Duelo que espera', paga: Pen.linea('zombi', 'Leo'), pie: 'encierro-z.onrender.com' });
    writeFileSync(SALE + '/tarjeta.png', t.toBuffer('image/png')); process.exit(0);
  }
  for (const id of ['cerco', 'sirena', 'cuarentena', 'garra']) for (let f = 0; f < S.DURA * 30; f++) { x.fillStyle = '#2b3236'; x.fillRect(0, 0, W, H); S.dibujar(x, W, H, f / 30, { id, nombre: 'Ana' }); guarda(); }
  process.exit(0);
}
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g3 = await lienzoGL(env.GL, NAPI);
await imp('main.js');
const V3 = await imp('armas3d/visor.js'), Fi = await imp('armas3d/figuras.js'), { G, aim, paso } = globalThis.__juego; globalThis.__lienzoReal = true;
await V3.preparar({ ...g3, leer: g3.leer(R + '/www'), pixeles: 1.2e6 }); for (const a of ['pistola', 'escopeta', 'garras']) await V3.pedir(a); for (const f of ['zombi', 'soldado']) await Fi.pedir(f);
V3.prender(); Fi.prender();
let seed = 5; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const V = await imp('modos/versus.js'), Co = await imp('coop.js'), ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const cuadro = async () => { paso(1 / 60); paso(1 / 60); x.drawImage(view, 0, 0, view.width, view.height, 0, 0, W, H); guarda(); if (globalThis.gc && n % 3 === 0) globalThis.gc(); await new Promise((r) => setTimeout(r, 0)); };
let sy = 0, sp = 0; const mirar = (yaw, pitch, k = 0.14) => { sy += ang(yaw - aim.dragYaw) * k; aim.dragYaw += ang(yaw - aim.dragYaw) * k; aim.dragPitch += (pitch - aim.dragPitch) * k; };
const tiro = () => { G.fuegoCd = 0; G.latch = false; G.gatillo = true; }, suelta = () => { G.gatillo = false; };
const SEG = +process.argv[4] || 7;
if (QUE === 'reto' || QUE === 'cubrirse') {
  const Cod = await imp('modos/reto-codigo.js'), Reto = await imp('modos/reto.js'), E = Reto._estado;
  const pos = Array.from({ length: Cod.MUESTRAS }, (_, i) => [Math.sin(i / 7) * 2.2, -4.5, QUE === 'cubrirse' ? (i > 11 && i < 22 ? 1 : 0) : i % 60 > 48 ? 1 : 0]), tiros = Array.from({ length: 60 }, (_, i) => [0.6 + i * 0.7, 0, Math.sin(i) * 0.7, 1.2]);
  Reto.jugar(Cod.descodificar(Cod.codificar({ id: 1, nombre: 'Leo', esc: 4, pen: 2, sello: 3, pos, tiros })));
  G.shake = 0; const R0 = E;
  for (let f = 0; f < SEG * 30; f++) {
    const t = f / 30, r = R0.rival, dx = r.x - R0.yo.x, dz = r.z - R0.yo.z, d = Math.hypot(dx, dz), abajo = QUE === 'cubrirse' && t > 3.2 && t < 5.2;
    mirar(Math.atan2(dx, dz) - R0.yo.off + 0.01 * Math.sin(t * 5), abajo ? -1.15 : Math.atan2(1.25 - 1.6, d), abajo || (t > 5.2 && t < 5.8) ? 0.22 : 0.16);
    V.mover(QUE === 'reto' ? (Math.sin(t * 1.4) > 0 ? 1 : -1) : 0);
    if (!abajo && f % 14 === 8 && t > 0.8) tiro(); else suelta();
    await cuadro();
  }
}
if (QUE === 'infeccion') {
  const co = Co.coop, ficha = (id, nombre, px, pz) => ({ id, nombre, hp: 100, conectado: true, vivo: true, conPos: true, x: px, z: pz, tx: px, tz: pz, ta: 0, tp: 0, a: 0, vx: 0, vz: 0, posT: performance.now(), frags: 0, muertes: 0, inv: 0, flash: 0, tiros: 0, visto: performance.now() });
  co.myId = 'yo'; co.nombre = 'Ana'; co.jugadores.clear(); for (const f of [ficha('b', 'Leo', 0.6, 5), ficha('c', 'Sam', -3, 9)]) co.jugadores.set(f.id, f);
  co.enPartida = true; co.modoPartida = 'infeccion';
  V.empezar({ modo: 'infeccion', pen: 'zombi', salidas: { yo: [0, -5], b: [0.6, 4], c: [-3, 8] }, colores: { yo: 0, b: 1, c: 4 }, tiempo: 300 });
  const [leo, sam] = co.jugadores.values();
  const pon = (f, px, pz) => { const now = performance.now(); f.vx = f.vz = 0; f.x = f.tx = px; f.z = f.tz = pz; f.ta = f.a = Math.atan2(V.v.yo.x - px, V.v.yo.z - pz); f.posT = now; f.visto = now; };
  const mira = (f, alto = 1.2) => { const dx = f.x - V.v.yo.x, dz = f.z - V.v.yo.z; mirar(Math.atan2(dx, dz) - V.v.yo.off, Math.atan2(alto - 1.6, Math.hypot(dx, dz)), 0.18); };
  let lz = 4; const partes = [[0, 1.2], [1.2, 5], [5, SEG]];
  for (let f = 0; f < SEG * 30; f++) {
    const t = f / 30;
    if (f === 36) { leo.zombi = true; leo.turnoZ = 1; leo.vivo = true; leo.hp = 60; } // Leo cayó y volvió
    if (t < partes[1][1]) { if (leo.zombi) lz = Math.max(-3.4, lz - 2.2 / 30); pon(leo, 0.6 + Math.sin(t) * 0.5, lz); leo.vz = leo.zombi ? -2.2 : 0; pon(sam, -2.5 + Math.sin(t * 1.3), 8); mira(leo); if (leo.zombi && f % 16 === 4 && t < 4.6) tiro(); else suelta(); }
    else { // ahora el zombi soy yo
      if (!V.v.yo.zombi) { const I = await imp('modos/infeccion.js'); V.v.yo.zombi = true; I.convertir(); G.hp = 60; V.v.yo.x = 0; V.v.yo.z = -4; leo.vivo = false; pon(sam, 0.3, 4.5); }
      pon(sam, 0.3 + Math.sin(t * 2) * 0.5, 4.5); sam.flash = f % 20 === 0 ? 0.09 : sam.flash; mira(sam, 1.3); const d = Math.hypot(sam.x - V.v.yo.x, sam.z - V.v.yo.z); if (d < 2) tiro(); else suelta(); }
    await cuadro();
  }
}
process.exit(0);
