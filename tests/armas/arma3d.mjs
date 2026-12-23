// Arma 3D sin navegador: peso, contenido del .glb, licencia, respaldo al dibujo 2D, uso de la foto del arma y
// cuándo se prende y se apaga sola (encender.js, con un visor de mentira).
import fs from 'node:fs';
const R = new URL('../../', import.meta.url).pathname;
let mal = 0, n = 0; const ok = (c, t) => { n++; if (!c) { mal++; console.log('FALLA', t); } };
const leerGlb = (f) => { const b = fs.readFileSync(R + 'www/modelos/' + f); return { b, j: JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) }; };
const triangulos = (j) => j.meshes.reduce((a, m) => a + j.accessors[m.primitives[0].indices].count / 3, 0);
const PIEZAS = {
  pistola: ['base', 'corredera', 'cargador', 'gatillo', 'mano', 'mira', 'silenciador', 'empunadura', 'recarga'],
  escopeta: ['base', 'bomba', 'mano', 'apoyo', 'mira', 'cargador', 'silenciador', 'empunadura', 'recarga'],
  rifle: ['base', 'corredera', 'cargador', 'mano', 'apoyo', 'silenciador', 'empunadura', 'recarga'],
  magnum: ['base', 'tambor', 'martillo', 'mano', 'mira', 'silenciador', 'empunadura', 'recarga'],
};
for (const [a, piezas] of Object.entries(PIEZAS)) {
  const { b, j } = leerGlb(`${a}/${a}.glb`), lig = leerGlb(`${a}/${a}-ligera.glb`);
  ok(b.toString('latin1', 0, 4) === 'glTF', a + ': es un GLB');
  ok(b.length < 880000, `${a}: pesa menos de 880 KB: ${b.length}`);
  ok(lig.b.length < 540000, `${a}: la de gama media-baja pesa menos de 540 KB: ${lig.b.length}`);
  const nom = j.nodes.map((x) => x.name);
  for (const k of piezas) ok(nom.includes(k), `${a}: pieza ${k}`);
  ok(j.nodes.every((x) => x.extras && x.extras.mueve), a + ': cada pieza dice con qué se mueve');
  ok(j.nodes.some((x) => x.extras.mueve === 'manoi'), a + ': trae la mano que recarga');
  ok(j.images.every((i) => i.mimeType === 'image/webp') && j.images.length === 6, a + ': seis texturas WebP');
  ok(triangulos(j) < 25000, `${a}: menos de 25.000 triángulos con todas sus piezas: ${triangulos(j)}`);
  ok(fs.existsSync(`${R}www/modelos/${a}/LICENCIA.md`), a + ': licencia al lado del modelo');
}
{ // zombi de muestra
  const { b, j } = leerGlb('zombi/zombi.glb');
  ok(b.length < 850000 && triangulos(j) < 15000, `zombi: ${b.length} bytes, ${triangulos(j)} triángulos`);
  ok(j.skins.length === 1 && j.skins[0].joints.length === 18, 'zombi: 18 huesos');
  ok(fs.existsSync(R + 'www/modelos/zombi/LICENCIA.md'), 'zombi: licencia al lado del modelo');
}
const { instalar } = await import('../juego/dom.mjs');
const { view } = instalar({ W: 412, H: 780, url: 'http://localhost:8080/', nativo: true, storage: {} });
globalThis.__lienzoReal = true;
await import('../../www/js/main.js');
const G = await import('../../www/js/gun.js'), V = await import('../../www/js/armas3d/visor.js'), E = await import('../../www/js/armas3d/encender.js');
const { esNativa } = await import('../../www/js/acceso.js');
const { cam } = await import('../../www/js/world.js'); cam.W = 412; cam.H = 780;
const J = globalThis.__juego.G, { rend, ponerModo } = await import('../../www/js/rendimiento.js'), { settings } = await import('../../www/js/settings.js'), { CONFIG } = await import('../../www/js/config.js');

// ---------------------------------------------------------------- respaldo y foto
ok(!V.equipoApto() && E.estado.fase === 'no', 'sin WebGL2 no se activa y queda el dibujo de siempre');
const e = { id: 'pistola', ads: 0, kick: 0, mejoras: null, recarga: -1, cambio: 1, t: 1, swayX: 0, swayY: 0, flash: false }, x = view.getContext('2d');
const pinta = (o) => { Object.assign(e, o); e.t += 1 / 60; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, view.width, view.height); x.setTransform(view.width / 412, 0, 0, view.height / 780, 0, 0); G.dibujarArma(x, e); const d = x.getImageData(0, 0, view.width, view.height).data; let c = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) c++; return c; };
const base = pinta(); ok(base > 5000, 'sin capa 3D se dibuja en 2D');
let veces = 0, luz = 1, ultima = null;
const falsa = () => Object.assign(G.capa3d, { lista: (d) => d.id === 'pistola', luz: () => luz, medir: (d, c) => { c.x0 = 150; c.y0 = 400; c.x1 = 260; c.y1 = 600; return true; }, dibujar: (c, d) => { veces++; ultima = d; c.fillStyle = '#f0f'; c.fillRect(150, 400, 110, 200); return true; } });
falsa(); const p3 = pinta(); ok(p3 > 15000 && p3 < 30000 && G.capa3d.activa, 'con 3D se ve solo el arma 3D: ' + p3); ok(ultima.grupos.length >= 8 && ultima.F > 0, 'recibe la pose');
veces = 0; for (let i = 0; i < 60; i++) pinta(); ok(veces <= 6, `quieta se pinta una vez y se copia (${veces} en 60 cuadros)`);
veces = 0; luz = 2; pinta(); ok(veces === 1, 'si cambia la luz, se vuelve a pintar');
veces = 0; const mj = { mira: true }; pinta({ mejoras: mj }); ok(veces === 1, 'si cambia una mejora, también'); pinta({ mejoras: null });
veces = 0; for (let i = 0; i < 12; i++) pinta({ recarga: 0.2 + i * 0.03 }); ok(veces === 12, 'al recargar se pinta en cada cuadro'); pinta({ recarga: -1 });
ok(pinta({ id: 'magnum' }) > 5000 && !G.capa3d.activa, 'si a un arma le falta el modelo, esa sale en 2D'); pinta({ id: 'pistola' });
pinta({ id: 'rifle', recarga: 0.5 }); { const visto = []; G.capa3d.lista = () => true; G.capa3d.mano = () => true; pinta({ recarga: 0.5 }); visto.push(ultima.sinApoyo, ultima.sinMano); pinta({ recarga: -1 }); visto.push(ultima.sinApoyo); ok(visto.join() === 'true,false,false', 'al recargar el rifle, la mano de apoyo suelta el arma y se ve la que trae el cargador: ' + visto); }
{ let con = 0, sin = 0; pinta({ id: 'pistola' }); for (const [f, v] of [[() => true, 0], [() => false, 1]]) { G.capa3d.mano = f; for (let k = 0.2; k < 0.7; k += 0.05) { const c = pinta({ recarga: k }); if (v) sin = Math.max(sin, c); else con = Math.max(con, c); } pinta({ recarga: -1 }); } ok(sin > con + 500, `si el modelo trae la mano de recarga, no se dibuja encima la de siempre (${con}, ${sin})`); G.capa3d.mano = null; }
G.capa3d.lista = () => false; ok(pinta() > 5000 && !G.capa3d.activa, 'mientras descarga sigue el 2D');
falsa(); luz = 3; G.capa3d.dibujar = () => { throw new Error('x'); }; ok(pinta() > 5000 && G.capa3d.dibujar === null, 'si falla dibujando la foto, ese mismo cuadro sale en 2D y se apaga');
falsa(); G.capa3d.dibujar = () => { throw new Error('x'); }; ok(pinta({ recarga: 0.5 }) > 5000 && G.capa3d.dibujar === null, 'y si falla en movimiento, también'); pinta({ recarga: -1 });

// ---------------------------------------------------------------- encendido automático
let puede = true, llega = true, suelta = 0, perder = null;
const hay = new Set(), visor = { MODELOS: V.MODELOS, lista: (id) => hay.has(id), equipoApto: () => puede, preparar: async (o) => { perder = o.alPerder; return true; }, pedir: async (id) => { if (llega) hay.add(id); return llega ? {} : null; }, ponerLuz() {}, prender() { falsa(); }, apagar() { G.capa3d.dibujar = null; G.capa3d.activa = false; }, soltarTodo() { suelta++; hay.clear(); visor.apagar(); } };
const seg = async (n, ms) => { for (let i = 0; i < n; i++) { if (ms) rend.media = ms; E.revisar(); await null; await null; await null; await null; } };
const empezar = (o) => { ponerModo('auto'); settings.calidad = 'auto'; rend.escalon = 0; J.estado = 'juego'; J.cur = 0; J.inv = [{ def: { id: 'pistola', modelo: 'pistola' } }]; suelta = 0; visor.apagar(); return E.iniciarArmas3d({ visor, modo: 'auto', ...o }); };
const fase = (f, t) => ok(E.estado.fase === f, `${t} (${E.estado.fase} ${E.estado.motivo})`);
localStorage.removeItem('sv.armas3d.v1');
empezar(); J.estado = 'titulo'; await seg(10, 16.7); fase('espera', 'en el menú no descarga nada');
J.estado = 'juego'; await seg(E.MUESTRAS - 1, 16.7); fase('espera', 'primero mide el dibujo de siempre'); await seg(1, 16.7); fase('prueba', 'luego carga y se prueba'); ok(!!G.capa3d.dibujar, 'a prueba ya se ve');
await seg(E.MUESTRAS + E.ASIENTO, 17); fase('lista', 'va fluido: se queda');
await seg(1, 17); rend.escalon = 2; await seg(1, 22); fase('pausa', 'si la calidad baja dos escalones, vuelve al 2D'); ok(!G.capa3d.dibujar, 'sin 3D en pausa');
rend.escalon = 1; await seg(15, 17); fase('lista', 'al recuperarse, vuelve');
J.estado = 'titulo'; await seg(30, 17); fase('espera', 'tras 30 s en el menú suelta la memoria'); ok(suelta > 0, 'soltó');
empezar(); await seg(E.MUESTRAS, 16.7); await seg(E.MUESTRAS + E.ASIENTO, 24); fase('no', 'si va más lento que el 2D, se apaga'); ok(!G.capa3d.dibujar && suelta > 0, 'y suelta la memoria');
empezar(); fase('no', 'y lo recuerda la próxima vez');
localStorage.setItem('sv.armas3d.v1', JSON.stringify({ v: CONFIG.versionCode + 1, no: 'lento' })); empezar(); fase('espera', 'con otra versión del juego se prueba de nuevo');
empezar(); await seg(E.MUESTRAS, 30); await seg(E.MUESTRAS + E.ASIENTO, 31); fase('lista', 'un celular limitado a 30 cuadros no la pierde: no va peor que antes');
localStorage.removeItem('sv.armas3d.v1'); empezar(); settings.calidad = 'ahorro'; await seg(20, 16.7); fase('espera', 'en Ahorro de batería no se carga');
empezar(); llega = false; await seg(E.MUESTRAS, 16.7); fase('no', 'si no se puede descargar, queda el 2D'); llega = true;
empezar(); await seg(E.MUESTRAS, 16.7); for (let i = 0; i < 2; i++) { visor.soltarTodo(); perder(); fase('espera', 'si Android se lleva la memoria gráfica, se vuelve a cargar'); await seg(E.MUESTRAS, 16.7); } perder(); fase('no', 'a la tercera, queda el 2D');
{ const inv = (...a) => a.map((id) => ({ def: { id, modelo: id } }));
  empezar(); J.inv = inv('escopeta', 'rifle', 'magnum'); await seg(E.MUESTRAS, 16.7); fase('prueba', 'también arranca con otra arma en la mano'); ok([...hay].join() === 'escopeta', 'y trae primero esa');
  J.cur = 1; await seg(1, 16.7); ok(hay.has('rifle'), 'al cambiar de arma, trae la que falta'); await seg(E.MUESTRAS + E.ASIENTO, 16.7); fase('lista', 'y la prueba termina igual');
  await seg(12, 16.7); ok(hay.has('magnum') === esNativa(), 'en la app trae las demás que lleva; en la web, solo la que saque');
  empezar(); J.inv = inv('pistola', 'rifle'); await seg(E.MUESTRAS * 2 + E.ASIENTO, 16.7); llega = false; hay.delete('rifle'); J.cur = 1; await seg(3, 16.7); fase('lista', 'si una no llega, solo esa queda en 2D'); llega = true; }
empezar(); await seg(E.MUESTRAS, 16.7); G.capa3d.dibujar = null; await seg(1, 16.7); fase('no', 'si gun.js la apagó por un error, no insiste');
puede = false; ok(!empezar() && E.estado.motivo === 'equipo', 'un equipo sin capacidad ni lo intenta'); puede = true;
ok(!empezar({ modo: 'no' }), 'el interruptor general la apaga');
const eq = (n) => V.equipoApto({ navigator: n, WebGL2RenderingContext: 1 });
ok(eq({ deviceMemory: 4 }) && !eq({ deviceMemory: 2 }) && !eq({ connection: { saveData: true } }) && !eq({ connection: { effectiveType: '3g' } }), 'con 2 GB, ahorro de datos o 3G no se descarga');
ok(V.esLigero({ navigator: { deviceMemory: 4 } }) && !V.esLigero({ navigator: { deviceMemory: 8 } }), 'con 4 GB usa la versión liviana');
// ---------------------------------------------------------------- muestra del zombi
{
  const Zb = await import('../../www/js/enemies.js'), { ponerCamara } = await import('../../www/js/world.js');
  ok(!Zb.capaZombi.cuadro && !Zb.capaZombi.pintar, 'el zombi 3D viene apagado');
  ponerCamara(0, -0.1, 412, 780, 1.1); Zb.limpiar(); const e = Zb.generar('walker', 0, 0, 3, 3); Object.assign(e, { a: 0, entra: 0, bata: false });
  const dib = () => { Zb.maquetar(); x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, 412, 780); Zb.dibujar(x); const d = x.getImageData(0, 0, view.width, view.height).data; let c = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) c++; return c; };
  const de2d = dib(); ok(de2d > 3000, 'se dibuja el de siempre'); let v = 0;
  Zb.capaZombi.cuadro = () => {}; Zb.capaZombi.pintar = () => { v++; return true; }; ok(dib() < de2d / 4 && v === 1, 'con la muestra puesta no se dibujan los dos');
  Zb.capaZombi.pintar = () => false; ok(Math.abs(dib() - de2d) < de2d * 0.1, 'si no puede, sale el de siempre');
  Zb.capaZombi.cuadro = () => { throw new Error('x'); }; ok(Math.abs(dib() - de2d) < de2d * 0.1 && Zb.capaZombi.pintar === null, 'si falla, se apaga y sale el de siempre');
}
console.log(`${n - mal}/${n} bien`); process.exit(mal ? 1 : 0);
