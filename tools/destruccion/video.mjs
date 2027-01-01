// El juego corriendo, con su imagen y su sonido, sin navegador. Cada escena guarda cuadros .jpg (30 por segundo) y un .wav.
//   GL=/carpeta/x.js FONDO=cuarto.png ESC=0.5 xvfb-run -a node --expose-gc tools/destruccion/video.mjs carpeta pared|barril|zombis|remates|combate|comparar
// LUGAR=casa|hospital|cuarentena|niebla|apagon graba en un lugar sin cámara, en vez de FONDO. ARRANQUE=rad gira la escena.
// R=/otra/copia usa el juego de otra carpeta (para el antes). FONDO es la imagen que haría de cámara; ESC, su escala con la focal del juego; CENTRO, a qué altura de la foto queda el horizonte.
import { createRequire } from 'node:module'; import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { AudioNode } from './audio-node.mjs';
const NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas', { createCanvas, loadImage } = createRequire(import.meta.url)(NAPI), env = process.env;
const AQUI = new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), R = env.R || AQUI, W = +env.ANCHO || 412, H = +env.ALTO || 916, Q = +env.PIXELES || 1.5, [, , SAL, ESCENA] = process.argv;
const { instalar, el } = await import(R + '/tests/juego/dom.mjs');
const { view } = instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, audio3d: false, calidad: 'alta' }), 'sv.ambiente.v1': JSON.stringify({ escenario: 'casa' }) } });
globalThis.devicePixelRatio = Q; { const crear = document.createElement; document.createElement = (t) => { const c = crear(t); if (t === 'canvas') c.id = 'lienzoArma'; return c; }; } globalThis.__lienzoReal = true;
let son = null; globalThis.AudioContext = class extends AudioNode { constructor() { super(); son = this; } };
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g3 = await lienzoGL(env.GL, NAPI), J = (f) => import(R + '/www/js/' + f);
await J('main.js');
const V = await J('armas3d/visor.js'), Fi = await J('armas3d/figuras.js'), Av = await J('avatares.js'), Niv = await J('armas-niveles.js'), Fx = await J('fx.js'), S = await J('audio.js'), Wd = await J('world.js'), Gr = await J('granadas.js'), { wrap } = await J('aim.js');
const { G, aim, Z, paso } = globalThis.__juego, Gm = await J('game.js');
el('btnSolo').click(); for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
if (G.listaMira) await G.listaMira; if (G.listaDestruccion) await G.listaDestruccion;
G.porGenerar = 0; G.oleadaActiva = false; Z.limpiar(); G.oleada = 6; Niv.ponerXp('rifle', 0);
await V.preparar({ ...g3, leer: g3.leer(R + '/www'), pixeles: 1.6e6 }); for (const a of ['rifle', 'escopeta', 'magnum', 'pistola']) if (!env.ARMAS || env.ARMAS.includes(a)) await V.pedir(a); for (const x of ['zombi', 'soldado']) await Fi.pedir(x);
const foto = env.LUGAR ? null : await loadImage(env.FONDO), esc = +env.ESC; let lug = null;
if (env.LUGAR) { // un lugar sin cámara (casa, hospital, cuarentena, niebla, apagon): lo pinta fondo-lugar.mjs; aquí solo se usan sus distancias y su luz
  (await J('escenarios.js')).elegir(env.LUGAR); (await J('camera.js')).camara.activa = false; const { fork } = await import('node:child_process'), De = await J('armas/destello.js'), Lu = await J('mundo3d/vista.js');
  const nada = new Proxy({}, { get: (_, k) => (/^[A-Z_0-9]+$/.test(String(k)) ? 1 : () => (/^get.*Parameter/.test(String(k)) ? true : /^create|^getUni/.test(String(k)) ? {} : undefined)) });
  Lu.preparar({ contexto: nada, lienzo: { style: {}, width: 1, height: 1 }, leer: g3.leer(R + '/www') }); const ce = document.createElement, cb = globalThis.createImageBitmap; document.createElement = (t) => { const c = t === 'canvas' ? createCanvas(1, 1) : ce.call(document, t); c.toBuffer = undefined; return c; };
  globalThis.createImageBitmap = async (b) => { const i = await loadImage(Buffer.from(await b.arrayBuffer())), c = createCanvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); c.toBuffer = undefined; return c; };
  await Lu.pedir(env.LUGAR); document.createElement = ce; globalThis.createImageBitmap = cb; if (!Lu.lista(env.LUGAR)) throw new Error('no cargó ' + env.LUGAR);
  const h = fork(AQUI + '/tools/destruccion/fondo-lugar.mjs', [R, env.GL, env.LUGAR, W, H, Q], { serialization: 'advanced' }), llega = () => new Promise((r, no) => { h.once('message', r); h.once('exit', no); }); await llega();
  lug = async () => { const { cam } = Wd, m = { t: n / 60, tiro: De.luzDisparo(), ex: Lu.est && Lu.est.ex && { ...Lu.est.ex }, deltaYaw: aim.deltaYaw, deltaPitch: aim.deltaPitch, cam: {} }; for (const q of Object.keys(cam)) if (typeof cam[q] === 'number') m.cam[q] = cam[q]; h.send(m); const { w, h: a, p } = await llega(), c = createCanvas(w, a), x = c.getContext('2d'), d = x.createImageData(w, a); for (let j = 0; j < a; j++) d.data.set(p.subarray((a - 1 - j) * w * 4, (a - j) * w * 4), j * w * 4); x.putImageData(d, 0, 0); lug.c = c; };
} else { const C = await J('camera.js'); C.camara.activa = true; const m = createCanvas(32, 18), x = m.getContext('2d'); x.drawImage(foto, 0, foto.height * 0.3, foto.width, foto.height * 0.4, 0, 0, 32, 18); const l = { d: x.getImageData(0, 0, 32, 18).data, w: 32, h: 18, n: 1 }; V.ponerLuz(l); C.muestraColor.d = l.d; }
V.prender(); Fi.prender();
const CY = +env.CENTRO || (foto ? foto.height / 2 : 0), k = () => esc * Wd.cam.focal / 653.4, fondo = (x) => { if (lug) { if (lug.c) x.drawImage(lug.c, 0, 0, W, H); return; } const e = k(); x.drawImage(foto, W / 2 - foto.width * e / 2 - aim.dragYaw * Wd.cam.focal, H / 2 - CY * e + aim.dragPitch * Wd.cam.focal, foto.width * e, foto.height * e); const y = H / 2 + (foto.height - CY) * e + aim.dragPitch * Wd.cam.focal; if (y < H) { x.save(); x.translate(0, 2 * y - 1); x.scale(1, -1); x.drawImage(foto, W / 2 - foto.width * e / 2 - aim.dragYaw * Wd.cam.focal, y - foto.height * e, foto.width * e, foto.height * e); x.restore(); } }; // si mira más abajo que la foto, el piso sigue en espejo
let D = null; if (existsSync(R + '/www/js/destruccion/index.js') && !env.SIN) { D = await J('destruccion/index.js'); for (const h of ['efectos', 'cosas', 'fuego']) if (existsSync(`${R}/www/modelos/destruccion/${h}.webp`)) D.Arte.poner(h, await loadImage(`${R}/www/modelos/destruccion/${h}.webp`)); D.enganchar(); const c = createCanvas(W, H), x = c.getContext('2d'); D.Tiro.ponerFuente(() => { fondo(x); return { img: c, w: W, h: H }; }); D.capa.vaciar(); }
(await J('rendimiento.js')).ponerModo('alta'); (await J('gun.js')).forzarCalidadArma(1);
S.initAudio(); await new Promise((r) => setTimeout(r, 2800)); // los sonidos se hacen de a uno
let T = 0, n = 0; performance.now = () => 1e6 + T * 1000; let seed = 5; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ---------------------------------------------------------------- rivales de Guerra (los dibuja y los hiere el código del juego)
const colores = ['#3b82f6', '#ef4444']; let gente = [];
const orden = () => { const l = gente.filter((f) => Av.maquetar(f, f.a, f.dist)).sort((x, y) => y.prof - x.prof); Av.preparar(G.ctx, l); return l; };
const modo = {
  antesDeZombis(ctx) { Z.intercalar.lista = orden(); Z.intercalar.pintar = (c, f) => Av.dibujar(c, f, f.o3); }, dibujar(ctx) { if (!Z.intercalar.hecho) for (const f of orden()) Av.dibujar(ctx, f, f.o3); Z.intercalar.lista = null; Z.intercalar.hecho = false; },
  blancos: (f) => { for (const j of gente) if (j.vis && !j.o3.muerto) f(j.hx, j.hy, j.hr, Math.min(j.bx0, j.hx - j.hr), j.hy - j.hr * 1.1, Math.max(j.bx1, j.hx + j.hr), j.by1, j.dist, false); },
  disparo(px, py) { for (const f of gente) { if (f.o3.muerto || !f.vis) continue; const h = Av.impacto(f, px, py); if (!h) continue; const cab = h === 'cabeza', q = (f.dist - 0.25), x = Math.sin(f.a), z = Math.cos(f.a), y = -1.6 + (cab ? 1.63 : 1.1), pan = Math.sin(wrap(f.a - Wd.cam.yaw)); const c = Fx.Des && Fx.Des.m && Fx.Des.m.chaleco(x * q, y, z * q, x, z, cab); if (!c) Fx.sangre(x * q, y, z * q, cab ? 8 : 4, x, z, cab); if (c === 'casco') S.sfxCasco(pan, f.dist); else S.sfxImpacto(cab, pan); f.o3.hp -= cab ? 40 : 15; G.marcaT = 0.14; if (f.o3.hp <= 0) { f.o3.hp = 0; f.o3.muerto = true; G.marcaMuerte = true; } return true; } return false; },
};
const rival = (a, dist, o) => ({ a, dist, o3: { color: colores[1], nombre: 'Leo', hp: 100, frente: true, rel: 0, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, inv: false, t: 1, paso: 0, ...o } });
const zombi = (t, a, d, s) => { const e = Z.generar(t, 0, 0, 5, 5); Object.assign(e, { a, d, atk: 99, bata: false, entra: 0, seed: s }); return e; };
const arma = (id) => { G.cur = G.inv.findIndex((w) => w.def.id === id); G.cambioK = 1; G.recargaT = -1; const w = G.inv[G.cur]; w.cargador = w.def.cargador; w.reserva = 200; };
const cosa = (t, a, d) => D && D.Ob.poner(t, Math.sin(a) * d, Math.cos(a) * d);

// ---------------------------------------------------------------- escenas: mirada [t, yaw, pitch] y hechos [t, función]; F: tramos con el gatillo oprimido
let Rz = null; try { Rz = await J('remate-zombi.js'); } catch (e) { /* el juego de antes */ } const otra = () => { if (Rz) Rz.vaciar(); };
const tiro = (t) => [t, t + 0.05], E = {
  pared: { dura: 7.6, arma: 'rifle', antes() { G.modo = modo; gente = []; }, F: [[0.7, 1.75], [2.3, 3.5]], mira: [[0, 0.1, 0.02], [0.6, 0.05, 0.05], [1.0, 0.02, 0.06], [1.75, -0.06, 0.05], [2.3, 0.14, 0.02], [2.9, 0.2, 0.06], [3.5, 0.09, 0.0], [4.3, 0.06, -0.02], [7.6, 0.03, -0.03]], hechos: [[4.4, () => { G.recargaT = 0; G.recargaFase = 0; }]] },
  barril: { dura: 7.4, arma: 'rifle', antes() { G.modo = modo; gente = [rival(-0.09, 9), rival(0.17, 11, { nombre: 'Sam', paso: 0.4, rel: -0.4 }), rival(0.02, 19, { nombre: 'Ana', color: colores[0], rel: 2.6, frente: false })]; cosa('barril', -0.2, 3.7); cosa('muro', 0.2, 4.0); cosa('caja', -0.01, 4.1); }, F: [[0.8, 1.25], [1.75, 2.15], [3.3, 4.9]], mira: [[0, 0.02, -0.02], [0.8, 0.165, -0.16], [1.25, 0.21, -0.19], [1.7, 0.16, -0.17], [2.15, 0.2, -0.2], [3.2, -0.2, -0.17], [3.8, -0.2, -0.22], [4.3, -0.09, -0.06], [4.9, -0.09, -0.06], [7.4, -0.05, -0.05]], hechos: [] },
  zombis: { dura: 8, arma: 'escopeta', antes() { G.modo = null; const f = [['walker', -0.02, 5.2, 0.13], ['walker', 0.15, 7, 0.3], ['runner', 0.24, 9.5, 0.2], ['walker', -0.19, 7.4, 0.6]]; for (const x of f) zombi(...x); cosa('barril', 0.2, 4.0); cosa('caja', -0.2, 3.9); }, F: [tiro(0.8), tiro(1.9), tiro(3.0), tiro(4.4)], mira: [[0, 0, -0.03], [0.8, -0.01, -0.03], [1.2, -0.01, -0.03], [1.85, -0.17, -0.04], [2.2, -0.17, -0.04], [2.95, 0.2, -0.2], [3.4, 0.19, -0.1], [4.4, 0.1, -0.03], [8, 0.02, -0.04]], hechos: [[4.9, () => { G.recargaT = 0; G.recargaFase = 0; }]] },
  // cuatro bajas que se ganan un remate (remate-zombi.js), sin la espera que hay entre uno y otro al jugar
  remates: { dura: 14.6, arma: 'magnum', sigue: [[0, 1.52], [3.5, 1.15], [7.0, 1.3], [11.2, 1.15]], antes() { G.modo = null; const a = zombi('walker', 0.03, 4.6, 0.42); a.hp = 20; }, F: [tiro(1.1), tiro(4.7), [8.2, 8.7], [12.2, 12.6]], mira: [[0, 0.04, -0.05], [14.6, 0, -0.05]],
    hechos: [[3.5, () => { Z.limpiar(); arma('escopeta'); G.cambioK = 0; otra(); zombi('walker', 0, 3.6, 0.13).hp = 20; }], [7.0, () => { Z.limpiar(); arma('rifle'); G.cambioK = 0; otra(); zombi('brute', 0, 4.6, 0.3).hp = 40; }], [11.2, () => { Z.limpiar(); otra(); zombi('walker', 0, 4.4, 0.71).hp = 20; G.oleadaActiva = true; G.porGenerar = 0; }]] },
  // cómo acusan cada tiro (cabeza, cuerpo, pierna), cómo caen, los cuerpos que quedan y la recarga a tiempo
  combate: { dura: 13.4, arma: 'pistola', sigue: [[0, 1.5], [1.5, 1.15], [2.3, 0.5], [3.6, 1.2]], antes() { G.modo = null; zombi('brute', 0.02, 5.2, 0.3).hp = 900; }, F: [tiro(0.9), tiro(1.9), tiro(2.8), tiro(4.6), tiro(5.9), tiro(7.0)], mira: [[0, 0.04, -0.05], [13.4, 0, -0.05]],
    hechos: [[3.5, () => { Z.limpiar(); arma('escopeta'); G.cambioK = 0; Rz && (Rz.estado.reloj = 1, Rz.estado.ultima = 0); for (const [a, d, q] of [[-0.17, 4.6, 0.13], [0.05, 5.8, 0.42], [0.24, 7.0, 0.71]]) { const e = zombi('walker', a, d, q); e.hp = 30; e.aturdido = 9; } }], [8.2, () => { G.inv[G.cur].cargador = 1; Gm.recargar(); }], [8.2 + 2.0 * 0.49, () => Gm.recargar()], [9.6, () => { const e = zombi('walker', 0.05, 12, 0.5); e.hp = 500; }]] },
  // una oleada de verdad (OLA=3, SEG=24): salen como salen en el juego y alguien de nivel medio apunta y dispara. ENCIMA=modulo.mjs dibuja algo sobre el cuadro.
  oleada: { dura: +env.SEG || 24, arma: 'rifle', piloto: { ry: 0, rp: 0, esp: 0.4, el: null }, antes() { G.modo = null; Gm.iniciarOleada(+env.OLA || 3); }, F: [], mira: [[0, 0, -0.05], [99, 0, -0.05]], hechos: [] },
  // una ráfaga larga a la cabeza o al pecho: que el polvo y la sangre no tapen a quién se le dispara. APUNTA=1: con la mira
  rafaga: { dura: 3.6, arma: 'rifle', sigue: [[0, +env.ALTO || 1.5]], antes() { G.modo = null; const e = zombi('walker', 0.02, +env.D || 7, 0.13); e.hp = 1e6; }, F: [[0.7, 2.6]], mira: [[0, 0, -0.05], [9, 0, -0.05]], hechos: [] },
  rafagaGuerra: { dura: 3.6, arma: 'rifle', antes() { G.modo = modo; gente = [rival(0.02, +env.D || 8, { hp: 1e6 })]; }, F: [[0.7, 2.6]], mira: [[0, 0.02, +env.ALTO || -0.06], [9, 0.02, +env.ALTO || -0.06]], hechos: [] },
  comparar: { dura: 6.6, arma: 'rifle', antes() { G.modo = modo; gente = [rival(-0.12, 9)]; }, F: [[0.6, 1.6], [2.2, 2.7]], mira: [[0, 0.06, 0.02], [0.6, 0.02, 0.04], [1.6, 0.07, 0.05], [2.1, -0.118, -0.02], [2.7, -0.118, -0.015], [3.4, -0.02, -0.02], [6.6, 0, -0.02]], hechos: [[3.3, () => { G.recargaT = 0; G.recargaFase = 0; }]] },
}[ESCENA];
const Me = await J('mejoras.js').catch(() => null), vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function pilotar(P) { // devuelve si oprime el gatillo
  const v = Z.enemigos.filter((q) => !q.muerto).sort((a, b) => a.d - b.d)[0]; if (v !== P.el) { P.el = v; P.esp = 0.34; } if (Me && Me.estado.abierta && Me.estado.s > 2.4) Me.escoger(1);
  P.ry += -P.ry * 0.027 + (Math.random() - 0.5) * 0.014; P.rp += -P.rp * 0.027 + (Math.random() - 0.5) * 0.014; if (!v) { aim.dragPitch += (-0.05 - aim.dragPitch) * 0.03; return false; }
  const al = Math.atan2(v.T.alto * 0.7 - 1.6, v.d); aim.dragYaw += vuelta(v.a + P.ry - aim.dragYaw) * 0.085; aim.dragPitch += (al + P.rp - aim.dragPitch) * 0.085; const s = Math.abs(vuelta(aim.dragYaw - v.a)) < 0.045 * Math.max(1, 5 / v.d) && Math.abs(aim.dragPitch - al) < 0.06; if (s) P.esp -= 1 / 60; return s && P.esp <= 0 && v.d < 20;
}
const encima = env.ENCIMA ? (await import(env.ENCIMA)).default : null;
const en = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, b] = [K[i], K[i + 1]], q = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), s = q * q * (3 - 2 * q); return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]; };
mkdirSync(SAL, { recursive: true }); arma(E.arma); aim.dragYaw = E.mira[0][1]; aim.dragPitch = E.mira[0][2]; E.antes(); const T0 = son ? son.currentTime : 0;
const c = createCanvas(Math.round(W * Q / 2) * 2, Math.round(H * Q / 2) * 2), x = c.getContext('2d'); x.scale(c.width / W, c.height / H); x.imageSmoothingQuality = 'high'; let h = 0, previo = [0, 0];
for (let f = 0; f < (+env.HASTA || E.dura) * 30; f++) { // HASTA: solo los primeros segundos
  for (let s = 0; s < 2; s++) {
    const t = n / 60, [y, p] = en(E.mira, t), m = 0.0016; if (E.sigue) { const e = Z.enemigos.filter((q) => !q.muerto).pop(), al = E.sigue.filter((q) => t >= q[0]).pop()[1]; if (e) { aim.dragYaw += (e.a - aim.dragYaw) * 0.12; aim.dragPitch += (Math.atan2(al * e.T.alto / 1.8 - 1.6, e.d) - aim.dragPitch) * 0.12; } else { aim.dragYaw *= 0.95; aim.dragPitch += (-0.13 - aim.dragPitch) * 0.05; } } else if (!E.piloto) aim.dragYaw = y + m * Math.sin(t * 2.3) + m * 0.4 * Math.sin(t * 7.1); if (!E.sigue && !E.piloto) aim.dragPitch = p + m * Math.sin(t * 1.7 + 1);
    if (env.APUNTA) G.apuntando = t > 0.15;
    G.hp = G.max; const g = E.piloto ? pilotar(E.piloto) : E.F.some(([a, b]) => t >= a && t < b); if (E.piloto) { G.inv[G.cur].reserva = 200; } if (!g) G.latch = false; G.gatillo = g; while (h < E.hechos.length && t >= E.hechos[h][0]) E.hechos[h++][1]();
    for (const r of gente) { r.o3.t = t; if (r.o3.muerto) r.o3.tm = Math.min(1, r.o3.tm + 1 / 44); }
    paso(1 / 60); n++; T = n / 60; if (son) son.hasta(T0 + T);
  }
  if (lug) await lug(); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); fondo(x); x.drawImage(view, 0, 0, view.width, view.height, 0, 0, W, H); if (encima) encima(x, W, H, { G, Z, Me }); writeFileSync(`${SAL}/${String(f).padStart(4, '0')}.jpg`, c.toBuffer('image/jpeg', 93)); if (f % 3 === 2) { if (globalThis.gc) globalThis.gc(); await new Promise((r) => setTimeout(r, 0)); }
}
if (son) writeFileSync(`${SAL}/sonido.wav`, son.wav(T0)); console.log('listo', ESCENA, n, 'pasos; error GL', g3.gl.getError()); process.exit(0);
