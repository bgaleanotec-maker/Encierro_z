// Planos del modo AR: piso, paredes y muebles a partir de XRFrame.detectedPlanes simulado.   Uso: node tests/xr/planos.mjs
import { pathToFileURL } from 'node:url';
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname, imp = (f) => import(pathToFileURL(`${base}/js/xr/${f}`).href);
globalThis.localStorage = { getItem: (k) => (k === 'sv.idioma.v1' ? 'es' : null), setItem() {} };
const P = await imp('planos.js'), { LogicaAR } = await imp('logica.js'), { abrirSesionAR } = await imp('controlador.js');
let mal = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) { mal++; process.exitCode = 1; } };
/** Un plano rectangular de ancho × largo, con el eje Y como normal (así los entrega WebXR). */
function plano(centro, normal, ancho, largo, orientation) {
  const y = normal, x = Math.abs(y[1]) > 0.7 ? [1, 0, 0] : [-y[2], 0, y[0]], z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const m = [...x, 0, ...y, 0, ...z, 0, ...centro, 1], a = ancho / 2, l = largo / 2;
  return { polygon: [[-a, -l], [a, -l], [a, l], [-a, l]].map(([p, q]) => ({ x: p, y: 0, z: q })), orientation, planeSpace: { m }, m };
}
const cuarto = [
  plano([0, 0.02, -1], [0, 1, 0], 4, 4, 'horizontal'), plano([0, 1.2, -3], [0, 0, 1], 4, 2.4, 'vertical'), plano([-2, 1.2, -1], [1, 0, 0], 4, 2.4, 'vertical'),
  plano([1.4, 1.3, -3.05], [0, 0, 1], 1, 1, 'vertical'), plano([0.3, 0.45, -1.6], [0, 1, 0], 1.2, 0.6, 'horizontal'), plano([0, 2.5, -1], [0, -1, 0], 4, 4, 'horizontal'), plano([1, 0.3, -1], [0, 1, 0], 0.15, 0.15, 'horizontal')];
const leer = () => cuarto.map((p, i) => P.leerPlano(i + 1, p, p.m));
console.log('Clasificar');
{
  const r = P.clasificar(leer(), 1.4), t = r.lista.map((p) => p.tipo); ok(t.join() === 'piso,pared,pared,pared,mueble,techo', `tipos: ${t}`);
  const c = P.contar(r.lista); ok(c.piso === 1 && c.pared === 2 && c.mueble === 1, 'cuenta 2 paredes aunque una venga en dos pedazos, y 1 mueble'); ok(Math.abs(r.pisoY - 0.02) < 1e-6, 'altura del piso');
  const sin = P.clasificar(leer().map((p) => ({ ...p, orientacion: null })), 1.4).lista.map((p) => p.tipo); ok(sin.join() === t.join(), 'igual si el celular no dice la orientación');
}
console.log('Balas y pasos');
{
  const { lista } = P.clasificar(leer(), 1.4); let c = P.choque(lista, [0, 1.4, 0], [0, 0, -1]); ok(c && c.plano.tipo === 'pared' && Math.abs(c.distancia - 3) < 1e-6, 'al frente, la pared a 3 m');
  const d = [0.3, 0.45 - 1.4, -1.6], l = Math.hypot(...d); c = P.choque(lista, [0, 1.4, 0], d.map((v) => v / l)); ok(c && c.plano.tipo === 'mueble', 'apuntando a la mesa, la mesa'); ok(P.choque(lista, [0, 1.4, 0], [0, 0, 1]) === null, 'hacia donde no hay planos, nada');
  const L = new LogicaAR({ rng: () => 0.5 }); L.ponerPlanos(leer(), 1.4); L.jugador.pos = [0.3, 1.4, 0]; L.actualizar(0, { pos: [0.3, 1.4, 0], dir: [0, 0, -1] }); L.puerta = { id: 99, pos: [0.3, 0.02, -2.7] }; L.fase = 'colocar'; L.empezar();
  let entra = 0, llega = false; const mesa = L.planos.find((p) => p.tipo === 'mueble'); for (let i = 0; i < 1500 && !llega; i++) { L.actualizar(1 / 60, { pos: [0.3, 1.4, 0], dir: [0, 0, -1] }); for (const z of L.zombis) { if (P.dentro({ normal: [0, 1, 0], puntos: mesa.puntos }, z.pos)) entra++; if (z.estado === 'atacar') llega = true; } }
  ok(llega && !entra, 'el zombi sale detrás de la mesa, la rodea y llega sin atravesarla');
  L.fase = 'colocar'; L.puerta = null; let aviso = ''; L.emitir = (t) => { aviso = t; }; L.reticula = { pos: [0.3, 0.02, -1.6], normal: [0, 1, 0], valida: true }; ok(L.tocar() === null && aviso === 'ocupado', 'no deja poner la Puerta donde hay un mueble');
  L.reticula.pos = [-1, 0.02, -2]; ok(L.tocar() !== null, 'y en el piso libre sí');
}
console.log('Sesión');
{
  const det = new Set(cuarto), vivos = {}; let cb = null; const oy = {};
  const s = { enabledFeatures: ['plane-detection', 'dom-overlay'], addEventListener(t, f) { oy[t] = f; }, requestReferenceSpace: async (t) => ({ t }), requestHitTestSource: async () => ({ cancel() {} }), requestAnimationFrame(f) { cb = f; }, async end() { oy.end && oy.end(); } };
  const ev = []; const ar = await abrirSesionAR({ xr: { requestSession: async () => s }, hooks: { onPlano: (d) => ev.push(d) } });
  let t = 0; const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.4, 0, 1], marco = (planos) => ({ detectedPlanes: planos, getViewerPose: () => ({ transform: { matrix: I }, views: [] }), getHitTestResults: () => [], getPose: (sp) => (sp && sp.m ? { transform: { matrix: sp.m } } : null) });
  const correr = (n, p) => { for (let i = 0; i < n; i++) { const f = cb; f(t += 16.7, marco(p)); } };
  correr(5, det); ok(ar.funciones.planos && ar.logica.cuenta.pared === 2 && ev.length === 3, `lee los planos de la sesión y avisa lo nuevo (${ev.map((e) => e.tipo)})`);
  det.delete(cuarto[4]); correr(30, det); ok(ar.logica.cuenta.mueble === 0, 'si el celular deja de ver un plano, se quita'); correr(30, undefined); ok(ar.logica.fase === 'escanear', 'en un Chrome sin planos no se rompe'); await ar.terminar(); void vivos;
}
console.log(mal ? `\n${mal} fallas` : '\nTodo bien');
