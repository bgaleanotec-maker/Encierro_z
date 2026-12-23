// Zombi de siempre y zombi 3D sobre el mismo fondo, dentro del juego y sin navegador.
// ARMA=rifle GL=/carpeta/con/node_modules/x.js FONDO=cuarto.png xvfb-run -a node capturas-zombi.mjs salida.png uno,tres,cerca,ataca,golpe,cae
// CAB=1: mide si la cabeza coincide con la zona de impacto. MEDIR=8: JavaScript por cuadro con 8 zombis, sin el trabajo de la tarjeta gráfica. VIDEO=210: un .jpg por cuadro en la carpeta de salida.
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const { createCanvas, loadImage } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const R = process.env.R || new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), W = 412, H = 780;
const { instalar, el } = await import(R + '/tests/juego/dom.mjs');
const { view } = instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }), 'sv.ambiente.v1': JSON.stringify({ escenario: 'casa' }) } });
globalThis.devicePixelRatio = 2;
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs');
const g3 = await lienzoGL((process.env.GL || process.cwd() + '/x.js'), '/opt/node-tools/node_modules/@napi-rs/canvas');
await import(R + '/www/js/main.js');
const ZZ = await import(R + '/www/js/armas3d/zombi.js'), En = await import(R + '/www/js/enemies.js');
const { G, aim, Z, paso } = globalThis.__juego; const p = (n = 1) => { for (let i = 0; i < n; i++) paso(1 / 60); };
el('btnSolo').click(); for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
G.porGenerar = 0; G.oleadaActiva = false; Z.limpiar(); G.oleada = 6; globalThis.__lienzoReal = true;
const vacio = createCanvas(1024, 1024);
await ZZ.preparar({ ...g3, ...(process.env.MEDIR ? { imagen: () => vacio } : {}), leer: g3.leer(R + '/www') });
const fondo = await loadImage(process.env.FONDO);
{ const C = await import(R + '/www/js/camera.js'); C.camara.activa = true; const f = createCanvas(W, H); f.getContext('2d').drawImage(fondo, 0, 0, W, H); const m = createCanvas(32, 18), x = m.getContext('2d'); x.drawImage(f, 0, 0, 32, 18); ZZ.ponerLuz({ d: x.getImageData(0, 0, 32, 18).data, w: 32, h: 18, n: 1 }); }
let seed = 1; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const VV = await import(R + '/www/js/armas3d/visor.js'), g4 = await lienzoGL((process.env.GL || process.cwd() + '/x.js'), '/opt/node-tools/node_modules/@napi-rs/canvas');
await VV.preparar({ ...g4, leer: g4.leer(R + '/www'), pixeles: 1.3e6, ligera: false }); const ARMA = process.env.ARMA || 'pistola'; await VV.pedir(ARMA);
const IDX = { pistola: 0, escopeta: 1, rifle: 2, magnum: 3 }[ARMA];
{ const f = createCanvas(32, 18), x = f.getContext('2d'); x.drawImage(fondo, 0, 0, 32, 18); VV.ponerLuz({ d: x.getImageData(0, 0, 32, 18).data, w: 32, h: 18, n: 1 }); }
const E3 = (v) => { if (v) { ZZ.prender(); VV.prender(); } else { ZZ.apagar(); VV.apagar(); } };
const poner = (l) => { Z.limpiar(); l.forEach(([a, d, o]) => { const e = Z.generar('walker', 0, 0, 5, 5); Object.assign(e, { a, d, atk: 99, bata: false, entra: 0, tilt: 0.05, seed: 0.42, ropa: 0, fase: 1 }, o); }); aim.dragYaw = 0; aim.dragPitch = -0.12; };
const matar = (i) => { const e = En.enemigos[i]; e.muerto = true; e.tm = 0; e.kx = Math.sin(e.a) * 2; e.kz = Math.cos(e.a) * 2; e.hp = 0; };
const ES = {
  uno: () => { poner([[0.02, 2.4]]); p(8); }, tres: () => { poner([[0.05, 3], [-0.2, 5, { fase: 2.4, seed: 0.7, ropa: 1 }], [0.25, 7, { fase: 4, ropa: 2 }]]); p(8); },
  cerca: () => { poner([[0, 1.5]]); p(4); }, ataca: () => { poner([[0, 1.2]]); p(3); En.enemigos[0].lunge = 0.2; p(1); },
  golpe: () => { poner([[0.02, 2.4]]); p(6); Object.assign(En.enemigos[0], { golpe: 0.2, golpeCab: true, golpeLado: 1 }); p(4); },
  cae: () => { poner([[0.02, 3]]); p(6); matar(0); p(22); }, piso: () => { poner([[0.02, 3]]); p(6); matar(0); p(50); },
};
const que = (process.argv[3] || 'uno,tres,cerca').split(','), vs = process.env.SOLO3D ? [1] : [0, 1], c = createCanvas(W * vs.length * que.length, H), x = c.getContext('2d'); let i = 0;
if (process.env.MEDIR) {
  const n = +process.env.MEDIR; g3.gl.drawElements = g4.gl.drawElements = () => {};
  const l = () => Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * 0.09, 4 + (k * 2.3) % 6, { fase: k }]);
  for (const v of [0, 1, 0, 1]) { E3(v); poner(l()); p(60); const t = []; for (let k = 0; k < 600; k++) { if (k % 120 === 0) poner(l()); const e = performance.now(); En.maquetar(); En.dibujar(G.ctx); t.push(performance.now() - e); } t.sort((a, b) => a - b); console.log(v ? '3D' : '2D', n, 'zombis: mediana', t[300].toFixed(2), 'ms, p95', t[570].toFixed(2), 'ms', v ? JSON.stringify(ZZ.medidas) : ''); }
  process.exit(0);
}
if (process.env.VIDEO) { // cuadros para video: 2D y 3D lado a lado
  const N = Number(process.env.VIDEO), c2 = createCanvas(W * 2, H), y = c2.getContext('2d'), hist = [];
  for (const v of [0, 1]) { E3(v); seed = 7; G.cur = IDX; G.t = 3; poner([[0.03, 5.4, { fase: 0 }], [-0.24, 7.5, { fase: 2.6 }]]); for (let k = 0; k < N; k++) { aim.dragYaw = 0; aim.dragPitch = -0.12; aim.yaw = 0; if (k === N - 75) { G.fuegoCd = 0; G.latch = false; G.gatillo = true; matar(En.enemigos.length - 1); } p(1); G.gatillo = false; p(1); y.drawImage(fondo, v * W, 0, W, H); y.drawImage(view, 0, 0, view.width, view.height, v * W, 0, W, H); const s = createCanvas(W, H); s.getContext('2d').drawImage(c2, v * W, 0, W, H, 0, 0, W, H); hist.push(s); } }
  for (let k = 0; k < N; k++) { y.drawImage(hist[k], 0, 0); y.drawImage(hist[N + k], W, 0); writeFileSync(`${process.argv[2]}/f${String(k).padStart(4, '0')}.jpg`, c2.toBuffer('image/jpeg', 92)); }
  console.log(ZZ.medidas); process.exit(0);
}
if (process.env.CAB) { E3(1); const { cam, OJO } = await import(R + '/www/js/world.js'), dd = []; for (let k = 0; k < 12; k++) { poner([[0.1, 3, { fase: k * 0.55, tilt: (k % 3 - 1) * 0.15 }]]); p(3); const e = En.enemigos[0], c = ZZ.cabezaDe(e), pr = {}; (await import(R + '/www/js/world.js')).proyectar(c.x, c.y, c.z, pr); dd.push([((pr.x - e.hx) / e.hr).toFixed(2), ((pr.y - e.hy) / e.hr).toFixed(2)].join('/')); } console.log('cabeza (en radios de impacto)', dd.join('  ')); }
for (const q of que) for (const v of vs) { E3(v); seed = 7; G.cur = IDX; G.cambioK = 1; G.t = 3; ES[q](); x.drawImage(fondo, i * W, 0, W, H); x.drawImage(view, 0, 0, view.width, view.height, i++ * W, 0, W, H); }
writeFileSync(process.argv[2], c.toBuffer('image/png')); console.log(ZZ.medidas, g3.gl.getError()); process.exit(0);
