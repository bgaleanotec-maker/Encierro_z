// Fluidez en simulación: el mismo juego con el arma de siempre y con la 3D (ARMA=pistola, escopeta, rifle o magnum). No reemplaza medir en un celular.
//  - órdenes de dibujo 2D, dibujos WebGL y copias por cuadro;
//  - tiempo de JavaScript por cuadro, con un lienzo 2D que solo cuenta y WebGL de verdad a muy pocos píxeles (así
//    no se mide el relleno por software, que en el celular hace la tarjeta gráfica).
// Uso: GL=/carpeta/con/node_modules/x.js xvfb-run -a node tools/armas3d/medir.mjs
import { createRequire } from 'node:module';
const NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas';
const R = process.env.R || new URL('../../', import.meta.url).pathname; // R=/otra/copia/ para comparar versiones
const { instalar, el } = await import(R + 'tests/juego/dom.mjs');
const { lienzoGL } = await import('./webgl-node.mjs');
const W = 360, H = 800, ARMA = process.env.ARMA || 'pistola', IDX = { pistola: 0, escopeta: 1, rifle: 2, magnum: 3 }[ARMA];
instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
globalThis.__lienzoReal = true; globalThis.devicePixelRatio = 2;
const g3 = await lienzoGL(process.env.GL || process.cwd() + '/x.js', NAPI);
await import(R + 'www/js/main.js');
const V = await import(R + 'www/js/armas3d/visor.js'), Gun = await import(R + 'www/js/gun.js'), Rend = await import(R + 'www/js/rendimiento.js');
const { G, aim, Z, paso } = globalThis.__juego;
Rend.ponerModo('alta'); Gun.forzarCalidadArma(1);
el('btnSolo').click();
for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 25));
await V.preparar({ ...g3, imagen: () => g3.lienzo, leer: g3.leer(R + 'www'), pixeles: 400 }); await V.pedir(ARMA);
const cuenta = { ordenes: 0, grad: 0, copias: 0 }, grad = { addColorStop() {} };
const contador = (canvas) => new Proxy({}, { get: (o, k) => (k === 'canvas' ? canvas : k === 'fill' || k === 'stroke' ? () => { cuenta.ordenes++; } : /^create.*Gradient$/.test(String(k)) ? () => { cuenta.grad++; return grad; } : k === 'drawImage' ? () => { cuenta.copias++; } : k === 'measureText' ? () => ({ width: 9 }) : k === 'getTransform' ? () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }) : () => {}), set: () => true });
const crear = document.createElement;
document.createElement = (t) => { if (t !== 'canvas') return crear(t); const c = { width: 1, height: 1, style: {} }, x = contador(c); c.getContext = () => x; return c; };
G.ctx = contador({ width: W * 2, height: H * 2 }); Gun.rehacerDibujos();
let gl = 0; const de = g3.gl.drawElements.bind(g3.gl); g3.gl.drawElements = (...a) => { gl++; return process.env.SIN_GPU ? undefined : de(...a); }; // SIN_GPU=1: sin el trabajo de la tarjeta gráfica (aquí lo hace el procesador)
const quieto = () => { Z.limpiar(); G.porGenerar = 5; G.genT = 99; G.hp = 100; G.gatillo = false; };
const ESC = {
  'en reposo': () => {},
  'apuntando (con tiros)': (i) => { aim.dragYaw = Math.sin(i / 60 * 0.9) * 0.2; aim.dragPitch = 0; G.apuntando = true; G.gatillo = i % 30 < 2; G.inv[IDX].cargador = 12; },
  'jugando (girar, apuntar, 2 tiros por segundo)': (i) => { aim.dragYaw = Math.sin(i / 60 * 0.9) * 0.9; aim.dragPitch = Math.sin(i / 60 * 0.5) * 0.15; G.apuntando = i % 360 > 200; G.gatillo = i % 30 < 2; G.inv[IDX].cargador = 12; },
};
const mediana = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const [nom, f] of Object.entries(ESC)) {
  const t = [[], []], res = [null, null];
  for (let v = 0; v < 6; v++) { // se alternan para que el calentamiento no favorezca a ninguno
    const tres = v % 2; if (tres) V.prender(); else V.apagar();
    G.cur = IDX; G.cambioK = 1; for (let i = 0; i < 90; i++) { quieto(); paso(1 / 60); }
    Object.assign(cuenta, { ordenes: 0, grad: 0, copias: 0 }); gl = 0; const p0 = V.medidas.pintadas, N = 1080; let peor = [];
    for (let i = 0; i < N; i++) { quieto(); f(i); const t0 = performance.now(); paso(1 / 60); peor.push(performance.now() - t0); }
    peor.sort((a, b) => a - b);
    if (v > 1) t[tres].push([peor.reduce((a, b) => a + b) / N, peor[(N * 0.95) | 0]]);
    res[tres] = { ordenes2D: Math.round(cuenta.ordenes / N), degradados: Math.round(cuenta.grad / N), copias: +(cuenta.copias / N).toFixed(1), dibujosWebGL: +(gl / N).toFixed(1), pintadas3D: +((V.medidas.pintadas - p0) / N * 60).toFixed(1) + '/s' };
  }
  for (const k of [0, 1]) console.log(`${nom} · ${k ? '3D' : '2D'}: JS ${mediana(t[k].map((x) => x[0])).toFixed(2)} ms por cuadro, p95 ${mediana(t[k].map((x) => x[1])).toFixed(2)} ms ·`, JSON.stringify(res[k]));
}
console.log('activa', Gun.capa3d.activa, 'error GL', g3.gl.getError());
process.exit(0);
