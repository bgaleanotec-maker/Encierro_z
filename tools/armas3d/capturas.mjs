import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const { createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const R = process.env.R || new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), ESC = process.env.ESC || 'niebla';
const { instalar, el } = await import(R + '/tests/juego/dom.mjs');
const W = 412, H = 780;
const { view } = instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }), 'sv.ambiente.v1': JSON.stringify({ escenario: ESC }) } });
globalThis.devicePixelRatio = 2;
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs');
const g3 = await lienzoGL((process.env.GL || process.cwd() + '/x.js'), '/opt/node-tools/node_modules/@napi-rs/canvas');
await import(R + '/www/js/main.js');
const V = await import(R + '/www/js/armas3d/visor.js'), Gun = await import(R + '/www/js/gun.js');
const { G, aim, Z, paso } = globalThis.__juego;
const p = (n = 1) => { for (let i = 0; i < n; i++) paso(1 / 60); };
el('btnSolo').click(); for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
G.porGenerar = 0; G.oleadaActiva = false; Z.limpiar(); G.oleada = 6;
const Niv = await import(R + '/www/js/armas-niveles.js');
const poner = (d) => { Z.limpiar(); d.forEach(([t, a, dd]) => { const e = Z.generar(t, 0, 0, 5, 5); e.a = a; e.d = dd; e.atk = 99; e.fase = 1; }); aim.dragYaw = 0; aim.dragPitch = -0.12; };
globalThis.__lienzoReal = true; console.log('3D', await V.preparar({ ...g3, leer: g3.leer(R + '/www'), pixeles: 1.3e6, ligera: !!process.env.LIGERA }), !!(await V.pedir('pistola')), V.prender());
const F3 = Gun.capa3d.dibujar;
let extra = null; Gun.capa3d.dibujar = null;
const con0 = (v) => { Gun.capa3d.dibujar = v ? F3 : null; };
const con_ = (v) => { Gun.capa3d.dibujar = v ? (c, d) => { try { return F3(c, extra ? { ...d, mejoras: { ...(d.mejoras || {}), ...extra } } : d); } catch (e) { console.log(e); throw e; } } : null; };
const z = [['walker', 0.1, 6], ['runner', -0.2, 9]];
let seed = 1; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const nv = (n) => Niv.ponerXp('pistola', Niv.UMBRALES[n]);
const cuadro = (v, f) => { nv(0); con0(v); seed = 7; G.cur = 0; G.cambioK = 1; G.recargaT = -1; G.apuntando = false; extra = null; G.t = 3; poner(z); f(); };
const que = (process.argv[2] || 'pose').split(',');
const ESCENAS = {
  pose: () => p(50), mira: () => { G.apuntando = true; p(50); },
  tiro: () => { p(50); G.fuegoCd = 0; G.latch = false; G.gatillo = true; p(); G.gatillo = false; p(1); },
  recarga: () => { p(50); G.inv[0].cargador = 3; G.recargaT = 0.01; for (let i = 0; i < 26; i++) p(); },
  n5: () => { nv(5); p(50); }, n1: () => { nv(1); p(50); }, n2: () => { nv(2); p(50); }, n3: () => { nv(3); p(50); }, n4: () => { nv(4); p(50); },
  n5mira: () => { nv(5); G.apuntando = true; p(50); },
};
const X = [0, 0, W, H], e2 = Number(process.env.E || 1), vs = process.env.SOLO3D ? [1] : [0, 1];
const c = createCanvas(W * e2 * vs.length * que.length, H * e2), x = c.getContext('2d'); let i = 0;
const { loadImage } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const fondo = process.env.FONDO ? await loadImage(process.env.FONDO) : null;
if (fondo) { const C = await import(R + '/www/js/camera.js'); C.camara.activa = true; C.salud ? C.salud.virtual = false : 0; const f = createCanvas(412, 780); f.getContext('2d').drawImage(fondo, 0, 0, 412, 780); const m = createCanvas(32, 18), mx = m.getContext('2d'); mx.drawImage(f, 0, 0, 32, 18); V.ponerLuz({ d: mx.getImageData(0, 0, 32, 18).data, w: 32, h: 18, n: 1 }); }
console.log('view', view.width, view.height);
for (const q of que) for (const v of vs) { cuadro(v, ESCENAS[q]); if (fondo) x.drawImage(fondo, i * W * e2, 0, W * e2, H * e2); x.drawImage(view, 0, 0, view.width, view.height, i++ * W * e2, 0, W * e2, H * e2); }
writeFileSync(process.argv[3] || 'foto.png', c.toBuffer('image/png'));
{ const p=new Uint8Array(g3.lienzo.width*g3.lienzo.height*4); g3.gl.readPixels(0,0,g3.lienzo.width,g3.lienzo.height,g3.gl.RGBA,g3.gl.UNSIGNED_BYTE,p); let n=0; for(let i=3;i<p.length;i+=4) if(p[i]) n++; console.log('alfa', n, p.length/4, g3.lienzo.width,g3.lienzo.height, g3.gl.drawingBufferWidth, g3.gl.drawingBufferHeight, g3.gl.getError(), g3.gl.checkFramebufferStatus(g3.gl.FRAMEBUFFER)); }

console.log(Gun.estadoFoto.hechas, Gun.estadoFoto.usadas, Gun.capa3d.activa); console.log(V.medidas, g3.gl.getError());
process.exit(0);
