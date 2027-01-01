// El juego como se ve en la mano, de lado o de pie, sin navegador: cámara, rivales, arma y mira.
// GL=/carpeta/con/node_modules/x.js FONDO=cuarto.png ANCHO=800 ALTO=360 xvfb-run -a node capturas-juego.mjs salida.png cadera,mira,tiro
// FONDO4: la misma foto con 4 aumentos de verdad (lente o sensor); sin ella la mira amplía FONDO, como en un celular sin zoom de cámara.
// ARMA=rifle NIVEL=0..5 PIXELES=2 (nitidez) HUD=imagen.png (controles, encima)
// VIDEO=1: guion fijo de 9 s, un .jpg por cuadro (30 por segundo) en la carpeta de salida; HUD y HUDMIRA llevan %b (balas) y %a (aumento)
import { createRequire } from 'node:module'; import { writeFileSync, existsSync } from 'node:fs';
const NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas', { createCanvas, loadImage } = createRequire(import.meta.url)(NAPI), env = process.env;
const R = env.R || new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), W = +env.ANCHO || 800, H = +env.ALTO || 360, Q = +env.PIXELES || 2;
const { instalar, el } = await import(R + '/tests/juego/dom.mjs');
const { view } = instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, mano: env.MANO || 'der' }), 'sv.ambiente.v1': JSON.stringify({ escenario: 'casa' }) } });
globalThis.devicePixelRatio = Q;
{ const crear = document.createElement; document.createElement = (t) => { const c = crear(t); if (t === 'canvas') c.id = 'lienzoArma'; return c; }; } // dom.mjs guarda la primera copia de cada lienzo: los que cambian (muros mordidos, fondo borroso) se copian de verdad
globalThis.__lienzoReal = true;
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g3 = await lienzoGL(env.GL || process.cwd() + '/x.js', NAPI);
await import(R + '/www/js/main.js');
const V = await import(R + '/www/js/armas3d/visor.js'), Fi = await import(R + '/www/js/armas3d/figuras.js'), Av = await import(R + '/www/js/avatares.js'), Niv = await import(R + '/www/js/armas-niveles.js'), En = await import(R + '/www/js/enemies.js');
const { G, aim, Z, paso } = globalThis.__juego, p = async (n = 1) => { for (let i = 0; i < n; i++) { paso(1 / 60); if (i % 4 === 3) { if (globalThis.gc) globalThis.gc(); await new Promise((r) => setTimeout(r, 0)); } } }; // la pausa libera los lienzos (node --expose-gc)
el('btnSolo').click(); for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
G.porGenerar = 0; G.oleadaActiva = false; Z.limpiar(); G.oleada = 6; globalThis.__lienzoReal = true;
const ARMA = env.ARMA || 'rifle', IDX = { pistola: 0, escopeta: 1, rifle: 2, magnum: 3 }[ARMA];
await V.preparar({ ...g3, leer: g3.leer(R + '/www'), pixeles: env.LIGERA ? 0 : 1.6e6, ligera: !!env.LIGERA }); await V.pedir(ARMA); for (const x of ['zombi', 'soldado']) await Fi.pedir(x);
const f1 = await loadImage(env.FONDO), f4 = env.FONDO4 ? await loadImage(env.FONDO4) : null, hud = env.HUD && !env.VIDEO ? await loadImage(env.HUD) : null;
{ const C = await import(R + '/www/js/camera.js'); C.camara.activa = true; const m = createCanvas(32, 18), x = m.getContext('2d'); x.drawImage(f1, 0, 0, 32, 18); V.ponerLuz({ d: x.getImageData(0, 0, 32, 18).data, w: 32, h: 18, n: 1 }); }
V.prender(); Fi.prender(); let Dz = null;
{ const d = await G.listaDestruccion.catch(() => null), D = Dz = existsSync(R + '/www/js/destruccion/index.js') && !env.SIN ? await import(R + '/www/js/destruccion/index.js') : null; if (D) { for (const h of ['efectos', 'cosas', 'fuego']) D.Arte.poner(h, await loadImage(`${R}/www/modelos/destruccion/${h}.webp`)); D.enganchar(); D.Tiro.ponerFuente(() => ({ img: f1, w: f1.width, h: f1.height })); } }
let seed = 1; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const colores = ['#3b82f6', '#ef4444']; let gente = [];
const modo = { dibujar(ctx) { const l = gente.filter((f) => Av.maquetar(f, f.a, f.dist)).sort((x, y) => y.prof - x.prof); Av.preparar(ctx, l); for (const f of l) Av.dibujar(ctx, f, f.o3); }, blancos: (f) => { for (const j of gente) if (j.vis) f(j.hx, j.hy, j.hr, Math.min(j.bx0, j.hx - j.hr), j.hy - j.hr * 1.1, Math.max(j.bx1, j.hx + j.hr), j.by1, j.d, j.o3.color === colores[0]); } };
const sol = (a, dist, o) => ({ a, dist, o3: { color: colores[1], nombre: 'Leo', hp: 100, frente: true, rel: 0, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, inv: false, t: 1, paso: 0, ...o } });
const mirar = (y = 0, q = -0.02) => { aim.dragYaw = y; aim.dragPitch = q; };
const guerra = () => { Z.limpiar(); gente = [sol(0.004, 17), sol(-0.10, 9, { color: colores[0], nombre: 'Ana', rel: 2.6, frente: false }), sol(0.13, 24, { nombre: 'Sam', rel: -0.5, paso: 0.3 })]; G.modo = modo; };
const zombis = () => { gente = []; G.modo = null; Z.limpiar(); for (const [t, a, d, s] of [['walker', 0.0, 9, 0.13], ['runner', -0.13, 6, 0.2], ['brute', 0.16, 12, 0.3]]) { const e = Z.generar(t, 0, 0, 5, 5); Object.assign(e, { a, d, atk: 99, bata: false, entra: 0, tilt: 0.05, seed: s, fase: 1 }); } };
const AUM = env.AUMENTO ? +env.AUMENTO : 0; // el de la mira, si el arma tiene varios
const cen = async () => { G.apuntando = false; G.ads = 0; seed = 7; Niv.ponerXp(ARMA, Niv.UMBRALES[+env.NIVEL || 0]); G.cur = IDX; G.cambioK = 1; G.recargaT = -1; G.t = 3; G.gatillo = false; G.inv[IDX].cargador = G.inv[IDX].def.cargador; (env.ZOMBIS ? zombis : guerra)(); mirar(); if (G.listaMira) { await G.listaMira; if (AUM) (await import(R + '/www/js/mira.js')).poner(ARMA, AUM); } };
const ES = {
  cadera: () => p(40), mira: async () => { G.apuntando = true; await p(50); }, sube: async () => { G.apuntando = true; await p(+env.N || 6); },
  tiro: async () => { await p(40); G.fuegoCd = 0; G.latch = false; G.gatillo = true; await p(); G.gatillo = false; await p(1); }, tiromira: async () => { G.apuntando = true; await p(50); G.fuegoCd = 0; G.latch = false; G.gatillo = true; await p(); G.gatillo = false; await p(1); },
  rafaga: async () => { await p(40); for (let i = 0; i < (+env.TIROS || 7); i++) { G.fuegoCd = 0; G.latch = false; G.gatillo = true; await p(); G.gatillo = false; await p(i === (+env.TIROS || 7) - 1 ? (+env.N || 2) : 5); } }, tras: async () => { await ES.rafaga(); await p(28); },
  // DESTRUCCIÓN: pared (rifle a la pared), muro, barril (y la explosión), caja
  pared: async () => { gente = []; mirar(0.02, 0.05); await p(5); for (let i = 0; i < (+env.TIROS || 9); i++) { mirar(0.02 + 0.09 * Math.sin(i * 2.1), 0.05 + 0.05 * Math.cos(i * 1.7)); G.inv[IDX].cargador = 20; G.fuegoCd = 0; G.latch = false; G.gatillo = true; await p(); G.gatillo = false; await p(5); } await p(+env.N || 3); },
  cosas: async () => { gente = gente.slice(0, 1); Dz.Ob.vaciar(); Dz.Ob.poner('barril', -0.75, 3.4); Dz.Ob.poner('caja', 0.95, 3.7); Dz.Ob.poner('muro', 0.1, 4.0); await p(40); },
  golpes: async () => { await ES.cosas(); for (let i = 0; i < (+env.TIROS || 7); i++) { mirar(0.02 + 0.06 * Math.sin(i * 2.1), -0.18 + 0.03 * Math.cos(i * 1.7)); G.inv[IDX].cargador = 20; G.fuegoCd = 0; G.latch = false; G.gatillo = true; await p(); G.gatillo = false; await p(5); } await p(+env.N || 3); },
  roto: async () => { env.N = '4'; await ES.golpes(); await p(110); }, lata: async () => { await ES.cosas(); for (const [y, q] of [[-0.24, -0.26], [-0.18, -0.2], [0.27, -0.24], [0.22, -0.2]]) { mirar(y, q); await p(3); G.inv[IDX].cargador = 20; G.fuegoCd = 0; G.latch = false; G.gatillo = true; await p(); G.gatillo = false; await p(5); } mirar(0, -0.12); await p(+env.N || 60); },
  boom: async () => { await ES.cosas(); mirar(-0.05, -0.15); await p(3); Dz.capa.explosion; const b = Dz.Ob.lista[0]; b.vida = 0; b.mecha = 0.001; await p(+env.N || 12); },
  recarga: async () => { await p(40); G.inv[IDX].cargador = 1; G.recargaT = 0.01; await p(+env.RQ || 26); }, lado: async () => { mirar(0.02, -0.03); G.apuntando = true; await p(50); },
};
// la imagen de la cámara con la transformación que el juego le pone al video (object-fit: cover)
const MUNDO = await import(R + '/www/js/world.js'), MARGEN = env.VIDEO ? 1.12 : 1; // en el video la cámara gira con la mano: la foto se corre lo mismo que el mundo
const camara = (x, w) => {
  const k = +((/scale\(([\d.]+)\)/.exec(String((el('cam').style || {}).transform || '')) || [0, 1])[1]), f = f4 && k > 3.9 ? f4 : f1;
  const esc = env.ESC ? +env.ESC * MUNDO.cam.focal / 653.4 : MARGEN * Math.max(W / f.width, H / f.height) * (f === f4 ? k / 4 : k), dx = env.VIDEO || env.ESC ? -aim.dragYaw * MUNDO.cam.focal : 0, dy = env.VIDEO || env.ESC ? aim.dragPitch * MUNDO.cam.focal : 0;
  x.drawImage(f, w + W / 2 - f.width * esc / 2 + dx, H / 2 - f.height * esc / 2 + dy, f.width * esc, f.height * esc);
};
const foto = (x, w) => { x.save(); x.beginPath(); x.rect(w, 0, W, H); x.clip(); x.imageSmoothingQuality = 'high'; camara(x, w); x.drawImage(view, 0, 0, view.width, view.height, w, 0, W, H); if (hud) x.drawImage(hud, w, 0, W, H); x.restore(); };
if (env.VIDEO) {
  const { mkdirSync } = await import('node:fs'); mkdirSync(process.argv[2], { recursive: true });
  const c = createCanvas(W * Q, H * Q), x = c.getContext('2d'), P = new Map(); x.scale(Q, Q); await cen(); await p(30);
  const capa = async (r) => { if (!P.has(r)) P.set(r, existsSync(r) ? await loadImage(r) : null); const i = P.get(r); if (i) x.drawImage(i, 0, 0, W, H); };
  const YAW = [[0, 0.08], [1.1, 0.02], [2.4, 0.004], [4.9, 0.004], [5.8, 0.13], [7.3, 0.13], [8.6, 0.02]], PIT = [[0, -0.05], [1.1, -0.03], [2.4, -0.012], [4.9, -0.01], [5.8, -0.014], [7.3, -0.014], [8.6, -0.04]];
  const en = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, b] = [K[i], K[i + 1]], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k); };
  const J = await import(R + '/www/js/game.js'), dar = (g, hp) => { g.o3.hp = hp; g.o3.muerto = hp <= 0; G.marcaT = 0.14; G.marcaMuerte = hp <= 0; };
  const HECHOS = [[1.3, 'tiro'], [2.0, 'mira'], [3.3, 'tiro', 0, 62], [3.95, 'tiro', 0, 24], [4.6, 'aumento'], [6.5, 'tiro', 2, 0], [7.4, 'baja']], [leo, , sam] = gente, quien = [leo, null, sam];
  for (let f = 0, h = 0; f < (+env.CUADROS || 270); f++) {
    const t = f / 30;
    while (h < HECHOS.length && t >= HECHOS[h][0]) { const [, q, g, hp] = HECHOS[h++]; if (q === 'mira') G.apuntando = true; else if (q === 'baja') G.apuntando = false; else if (q === 'aumento') { if (J.cambiarAumento) J.cambiarAumento(); } else { G.fuegoCd = 0; G.latch = false; G.gatillo = true; await p(); G.gatillo = false; if (hp !== undefined) dar(quien[g], hp); } }
    for (const g of gente) { g.o3.t = t; if (g.o3.muerto) g.o3.tm = Math.min(1, g.o3.tm + 1 / 22); }
    const tem = G.apuntando ? 0.0009 : 0.002; mirar(en(YAW, t) + tem * Math.sin(t * 2.3) + tem * 0.4 * Math.sin(t * 7.1), en(PIT, t) + tem * Math.sin(t * 1.7 + 1)); await p(2); foto(x, 0);
    const aum = document.body.classList.contains('en-mira') ? ((await import(R + '/www/js/mira.js')).aumento(ARMA)) : 0; if (env.HUD) await capa((aum ? env.HUDMIRA : env.HUD).replace('%b', G.inv[IDX].cargador).replace('%a', aum));
    writeFileSync(`${process.argv[2]}/${String(f).padStart(4, '0')}.jpg`, c.toBuffer('image/jpeg', 92));
  }
  console.log('error GL', g3.gl.getError()); process.exit(0);
}
const que = (process.argv[3] || 'cadera,mira').split(','), c = createCanvas(W * que.length * Q, H * Q), x = c.getContext('2d'); x.scale(Q, Q);
for (let i = 0; i < que.length; i++) { await cen(); await ES[que[i]](); foto(x, i * W); }
writeFileSync(process.argv[2], c.toBuffer('image/png')); console.log('error GL', g3.gl.getError(), JSON.stringify(V.medidas), JSON.stringify(Fi.medidas)); process.exit(0);
