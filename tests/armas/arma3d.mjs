// Arma 3D sin navegador: peso, contenido del .glb, licencia, respaldo al dibujo 2D, uso de la foto del arma y
// cuándo se prende y se apaga sola (encender.js, con un visor de mentira).
import fs from 'node:fs';
const R = new URL('../../', import.meta.url).pathname;
let mal = 0, n = 0; const ok = (c, t) => { n++; if (!c) { mal++; console.log('FALLA', t); } };
const b = fs.readFileSync(R + 'www/modelos/pistola/pistola.glb');
ok(b.toString('latin1', 0, 4) === 'glTF', 'es un GLB');
ok(b.length < 750000, 'pesa menos de 750 KB: ' + b.length);
const lig = fs.statSync(R + 'www/modelos/pistola/pistola-ligera.glb').size;
ok(lig < 380000, 'la de gama media-baja pesa menos de 380 KB: ' + lig);
const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
const nom = j.nodes.map((x) => x.name);
for (const k of ['base', 'corredera', 'cargador', 'gatillo', 'mano', 'mira', 'cargador_largo', 'silenciador', 'contrapeso']) ok(nom.includes(k), 'pieza ' + k);
ok(j.images.every((i) => i.mimeType === 'image/webp') && j.images.length === 6, 'seis texturas WebP');
const tri = j.meshes.reduce((a, m) => a + j.accessors[m.primitives[0].indices].count / 3, 0);
ok(tri < 16000, 'menos de 16.000 triángulos: ' + tri);
ok(fs.existsSync(R + 'www/modelos/pistola/LICENCIA.md'), 'licencia al lado del modelo');
const { instalar } = await import('../juego/dom.mjs');
const { view } = instalar({ W: 412, H: 780, url: 'http://localhost:8080/', nativo: true, storage: {} });
globalThis.__lienzoReal = true;
await import('../../www/js/main.js');
const G = await import('../../www/js/gun.js'), V = await import('../../www/js/armas3d/visor.js'), E = await import('../../www/js/armas3d/encender.js');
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
ok(pinta({ id: 'magnum' }) > 5000 && !G.capa3d.activa, 'las otras armas siguen en 2D'); pinta({ id: 'pistola' });
G.capa3d.lista = () => false; ok(pinta() > 5000 && !G.capa3d.activa, 'mientras descarga sigue el 2D');
falsa(); luz = 3; G.capa3d.dibujar = () => { throw new Error('x'); }; ok(pinta() > 5000 && G.capa3d.dibujar === null, 'si falla dibujando la foto, ese mismo cuadro sale en 2D y se apaga');
falsa(); G.capa3d.dibujar = () => { throw new Error('x'); }; ok(pinta({ recarga: 0.5 }) > 5000 && G.capa3d.dibujar === null, 'y si falla en movimiento, también'); pinta({ recarga: -1 });

// ---------------------------------------------------------------- encendido automático
let puede = true, llega = true, suelta = 0, perder = null;
const visor = { equipoApto: () => puede, preparar: async (o) => { perder = o.alPerder; return true; }, pedir: async () => (llega ? {} : null), ponerLuz() {}, prender() { falsa(); }, apagar() { G.capa3d.dibujar = null; G.capa3d.activa = false; }, soltarTodo() { suelta++; visor.apagar(); } };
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
empezar(); await seg(E.MUESTRAS, 16.7); G.capa3d.dibujar = null; await seg(1, 16.7); fase('no', 'si gun.js la apagó por un error, no insiste');
puede = false; ok(!empezar() && E.estado.motivo === 'equipo', 'un equipo sin capacidad ni lo intenta'); puede = true;
ok(!empezar({ modo: 'no' }), 'el interruptor general la apaga');
const eq = (n) => V.equipoApto({ navigator: n, WebGL2RenderingContext: 1 });
ok(eq({ deviceMemory: 4 }) && !eq({ deviceMemory: 2 }) && !eq({ connection: { saveData: true } }) && !eq({ connection: { effectiveType: '3g' } }), 'con 2 GB, ahorro de datos o 3G no se descarga');
ok(V.esLigero({ navigator: { deviceMemory: 4 } }) && !V.esLigero({ navigator: { deviceMemory: 8 } }), 'con 4 GB usa la versión liviana');
console.log(`${n - mal}/${n} bien`); process.exit(mal ? 1 : 0);
