// Zombis y combatientes, de siempre y en 3D, sobre el mismo fondo, dentro del juego y sin navegador.
// ARMA=rifle GL=/carpeta/con/node_modules/x.js FONDO=cuarto.png xvfb-run -a node capturas-figuras.mjs salida.png tipos,cerca,duelo,equipos
// SOLO3D=1: solo lo nuevo. CAB=1: mide si la cabeza coincide con la zona de impacto. MEDIR=8: JavaScript por cuadro con 8
// figuras, sin el trabajo de la tarjeta gráfica. VIDEO=zombis|guerra: un .jpg por cuadro en la carpeta de salida.
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas', { createCanvas, loadImage } = createRequire(import.meta.url)(NAPI);
const R = process.env.R || new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), W = 412, H = 780, env = process.env;
const { instalar, el } = await import(R + '/tests/juego/dom.mjs');
const { view } = instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }), 'sv.ambiente.v1': JSON.stringify({ escenario: 'casa' }) } });
globalThis.devicePixelRatio = 2;
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g3 = await lienzoGL(env.GL || process.cwd() + '/x.js', NAPI);
await import(R + '/www/js/main.js');
const V = await import(R + '/www/js/armas3d/visor.js'), Fi = await import(R + '/www/js/armas3d/figuras.js'), En = await import(R + '/www/js/enemies.js'), Av = await import(R + '/www/js/avatares.js'), Mu = await import(R + '/www/js/world.js');
const { G, aim, Z, paso } = globalThis.__juego, p = (n = 1) => { for (let i = 0; i < n; i++) paso(1 / 60); };
el('btnSolo').click(); for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 30));
G.porGenerar = 0; G.oleadaActiva = false; Z.limpiar(); G.oleada = 6; globalThis.__lienzoReal = true;
const ARMA = env.ARMA || 'rifle', IDX = { pistola: 0, escopeta: 1, rifle: 2, magnum: 3 }[ARMA], vacio = createCanvas(1024, 1024);
await V.preparar({ ...g3, ...(env.MEDIR ? { imagen: () => { if (env.PIXELES) g3.gl.readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); return vacio; } } : {}), leer: g3.leer(R + '/www'), pixeles: env.LIGERA ? 0 : 1.0e6, ligera: !!env.LIGERA });
await V.pedir(ARMA); for (const x of ['zombi', 'soldado']) console.log(x, await Fi.pedir(x));
const fondo = await loadImage(env.FONDO);
{ const C = await import(R + '/www/js/camera.js'); C.camara.activa = true; const m = createCanvas(32, 18), x = m.getContext('2d'); x.drawImage(fondo, 0, 0, 32, 18); V.ponerLuz({ d: x.getImageData(0, 0, 32, 18).data, w: 32, h: 18, n: 1 }); }
let seed = 1; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const E3 = (v) => { if (v) { V.prender(); Fi.prender(); } else { Fi.apagar(); V.apagar(); } };
const mirar = () => { aim.dragYaw = 0; aim.dragPitch = -0.12; };
const poner = (l) => { Z.limpiar(); l.forEach(([a, d, o]) => { const e = Z.generar((o && o.tipo) || 'walker', 0, 0, 5, 5); Object.assign(e, { a, d, atk: 99, bata: false, entra: 0, tilt: 0.05, seed: 0.42, ropa: 0, fase: 1 }, o); }); mirar(); };
const matar = (i) => { const e = En.enemigos[i]; e.muerto = true; e.tm = 0; e.kx = Math.sin(e.a) * 2; e.kz = Math.cos(e.a) * 2; e.hp = 0; };
// combatientes de prueba: se dibujan como lo hace modos/versus.js, a través de G.modo
let gente = []; const colores = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b'];
const modo = { dibujar(ctx) { const l = []; for (const f of gente) { if (Av.maquetar(f, f.a, f.dist)) l.push(f); } l.sort((x, y) => y.prof - x.prof); Av.preparar(ctx, l); for (const f of l) Av.dibujar(ctx, f, f.o3); } };
const soldado = (a, dist, o) => ({ a, dist, o3: { color: colores[0], nombre: 'Rival', hp: 100, frente: true, rel: 0, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, inv: false, t: 1, paso: 0, ...o } });
const guerra = (l) => { Z.limpiar(); gente = l; G.modo = modo; mirar(); };
const avanza = (n, f) => { for (let k = 0; k < n; k++) { for (const s of gente) { s.o3.t += 1 / 60; if (f) f(s, k); } p(1); } };
const ES = {
  tipos: () => { poner([[-0.02, 4.6, { tipo: 'brute', seed: 0.3 }], [0.22, 3.6, { tipo: 'runner', seed: 0.2, fase: 2 }], [-0.22, 3.6, { seed: 0.11, fase: 2.5 }]]); p(8); },
  ropas: () => { poner([[-0.24, 4, { seed: 0.02 }], [-0.08, 4, { seed: 0.13, fase: 2 }], [0.08, 4, { seed: 0.32, fase: 3 }], [0.24, 4, { bata: true, fase: 4 }]]); p(6); },
  tres: () => { poner([[0.05, 3], [-0.2, 5, { fase: 2.4, seed: 0.7 }], [0.25, 7, { fase: 4, seed: 0.25 }]]); p(8); },
  corredor: () => { poner([[0, 2.6, { tipo: 'runner', fase: 1.6 }]]); p(3); }, bruto: () => { poner([[0, 3.2, { tipo: 'brute', fase: 1 }]]); p(3); },
  brutoAtaca: () => { poner([[0, 1.6, { tipo: 'brute' }]]); p(3); En.enemigos[0].lunge = 0.2; p(1); },
  cerca: () => { poner([[0, 1.5, { seed: 0.13 }]]); p(4); }, cae: () => { poner([[0.02, 3]]); p(6); matar(0); p(22); },
  duelo: () => { guerra([soldado(0.02, 3)]); avanza(6); }, perfil: () => { guerra([soldado(0.02, 3, { rel: 1.3, color: colores[1] })]); avanza(6); }, espalda: () => { guerra([soldado(0.02, 3, { rel: 3.0, color: colores[1], frente: false })]); avanza(6); },
  camina: () => { guerra([soldado(0.02, 3.4, { vx: 1.6, vz: 0.6 })]); avanza(30, (s) => { s.o3.paso = (s.o3.paso + 1.6 / 60) % 1; }); },
  dispara: () => { guerra([soldado(0.02, 3, { color: colores[1] })]); avanza(6); gente[0].o3.flash = true; avanza(2); },
  herido: () => { guerra([soldado(0.02, 3)]); avanza(6); gente[0].o3.hp = 60; avanza(5); }, baja: () => { guerra([soldado(0.02, 3)]); avanza(6); gente[0].o3.muerto = true; avanza(20, (s) => { s.o3.tm += 1 / 60; }); },
  vuelve: () => { guerra([soldado(0.02, 3, { muerto: true, tm: 1.5 })]); avanza(3); gente[0].o3.muerto = false; gente[0].o3.inv = true; avanza(14); },
  equipos: () => { guerra([soldado(-0.20, 5, { color: colores[0], nombre: 'Ana', rel: 0.5 }), soldado(0.04, 4, { color: colores[1], nombre: 'Leo' }), soldado(0.22, 7, { color: colores[1], nombre: 'Sam', rel: -0.6, paso: 0.3 }), soldado(-0.03, 12, { color: colores[0], nombre: 'Luz', rel: 2.5, frente: false })]); avanza(6); },
};
const limpio = (v) => { E3(v); seed = 7; G.cur = IDX; G.cambioK = 1; G.t = 3; G.modo = null; gente = []; };
const Q = +env.NITIDEZ || 1; // 2: capturas al tamaño real de la pantalla
const foto = (x, x0) => { x.drawImage(fondo, x0, 0, W, H); x.drawImage(view, 0, 0, view.width, view.height, x0, 0, W, H); };
const que = (process.argv[3] || 'tipos,cerca,duelo,equipos').split(','), vs = env.SOLO3D ? [1] : [0, 1];
if (env.CAB) {
  limpio(1); for (const tipo of ['walker', 'runner', 'brute', 'soldado']) {
    const dd = [];
    for (let k = 0; k < 10; k++) {
      let e; if (tipo === 'soldado') { guerra([soldado(0.1, 3, { rel: (k - 5) * 0.3, paso: k / 10, vx: k % 2 ? 1.5 : 0 })]); avanza(12); e = gente[0]; } else { poner([[0.1, 3.4, { tipo, fase: k * 0.63, seed: k / 10, tilt: (k % 3 - 1) * 0.15 }]]); p(3); e = En.enemigos[0]; }
      const c = Fi.punto(tipo === 'soldado' ? 'soldado' : 'zombi', e, 'cabeza', 0, 0.075, -0.03); dd.push(((c.x - e.hx) / e.hr).toFixed(2) + '/' + ((c.y - e.hy) / e.hr).toFixed(2));
    }
    console.log('cabeza', tipo, '(en radios de impacto)', dd.join('  '));
  }
}
if (env.MEDIR) {
  const n = +env.MEDIR; const VEZ = env.PIXELES ? 30 : 600; if (!env.PIXELES) g3.gl.drawElements = () => {}; Fi.limitar(n); // PIXELES=1: suma el dibujo hecho por software; sirve para comparar dos versiones, no para saber cuánto tarda un celular
  for (const que of ['zombis', 'combatientes']) for (const v of [0, 1, 0, 1]) {
    limpio(v); const l = () => (que === 'zombis' ? poner(Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * 0.09, 4 + (k * 2.3) % 6, { fase: k, seed: k / n, tipo: ['walker', 'walker', 'runner', 'brute'][k % 4] }])) : guerra(Array.from({ length: n }, (_, k) => soldado((k - (n - 1) / 2) * 0.09, 4 + (k * 2.3) % 9, { color: colores[k % 2], vx: 1 })))), t = [];
    l(); p(env.PIXELES ? 6 : 60); for (let k = 0; k < VEZ; k++) { if (k % 120 === 0) l(); for (const s of gente) { s.o3.t += 1 / 60; s.o3.paso = (s.o3.paso + 0.02) % 1; } const e = performance.now(); if (que === 'zombis') { En.maquetar(); En.dibujar(G.ctx); } else modo.dibujar(G.ctx); t.push(performance.now() - e); }
    t.sort((a, b) => a - b); console.log(v ? '3D' : '2D', n, que + ': mediana', t[VEZ >> 1].toFixed(2), 'ms, p95', t[Math.floor(VEZ * 0.95)].toFixed(2), 'ms', v ? JSON.stringify(Fi.medidas) : '');
  }
  process.exit(0);
}
if (env.VIDEO) {
  const N = 240, c2 = createCanvas(W, H), y = c2.getContext('2d'); // a*.jpg = de siempre, b*.jpg = 3D; se juntan con ffmpeg (hstack)
  for (const v of env.LADO ? [+env.LADO] : [0, 1]) { // LADO=0|1: uno por proceso, si falta memoria
    limpio(v);
    if (env.VIDEO === 'zombis') poner([[0.05, 5.6, { fase: 0, seed: 0.13 }], [-0.24, 9.5, { tipo: 'runner', fase: 2.6, seed: 0.2 }], [0.26, 6.5, { tipo: 'brute', fase: 1, seed: 0.3 }]]);
    else guerra([soldado(-0.16, 5, { color: colores[1], nombre: 'Leo', rel: 0.1 }), soldado(0.16, 8, { color: colores[0], nombre: 'Ana', rel: 0.5 })]);
    for (let k = 0; k < N; k++) {
      mirar(); aim.yaw = 0; const s = gente[0] && gente[0].o3;
      if (k === N - 90) { G.fuegoCd = 0; G.latch = false; G.gatillo = true; if (env.VIDEO === 'zombis') matar(En.enemigos.length - 1); }
      if (s) { // cruza, dispara dos veces, recibe un tiro, cae y vuelve
        s.vx = k < 70 ? 1.8 : 0; if (k < 70) { gente[0].a += 0.0045; s.paso = (s.paso + 1.6 / 30) % 1; } s.flash = (k > 84 && k < 88) || (k > 104 && k < 108); if (k === N - 108) s.hp = 45; if (k === N - 90) { s.hp = 0; s.muerto = true; } if (s.muerto) s.tm += 1 / 30; if (k === N - 45) { s.muerto = false; s.tm = 0; s.hp = 100; s.inv = true; }
        gente[1].o3.vx = -1.2; gente[1].o3.paso = (gente[1].o3.paso + 0.04) % 1; gente[1].a -= 0.0012;
      }
      if (gente.length) avanza(1); else p(1); G.gatillo = false; if (gente.length) avanza(1); else p(1);
      foto(y, 0); writeFileSync(`${process.argv[2]}/${'ab'[v]}${String(k).padStart(4, '0')}.jpg`, c2.toBuffer('image/jpeg', 93)); if (globalThis.gc) globalThis.gc(); await new Promise((r) => setTimeout(r, 0)); // sin la pausa los lienzos no se liberan (node --expose-gc)
    }
  }
  console.log(Fi.medidas); process.exit(0);
}
const c = createCanvas(W * vs.length * que.length * Q, H * Q), x = c.getContext('2d'); x.scale(Q, Q); let i = 0;
for (const q of que) for (const v of vs) { limpio(v); ES[q](); foto(x, i++ * W); if (v) console.log(q, JSON.stringify(Fi.medidas)); }
writeFileSync(process.argv[2], c.toBuffer('image/png')); console.log('error GL', g3.gl.getError()); process.exit(0);
