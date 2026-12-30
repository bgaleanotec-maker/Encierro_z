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
  const { b, j } = leerGlb(`${a}/${a}.glb`);
  ok(b.toString('latin1', 0, 4) === 'glTF', a + ': es un GLB');
  ok(b.length < 490000, `${a}: pesa menos de 490 KB: ${b.length}`);
  const nom = j.nodes.map((x) => x.name);
  for (const k of piezas) ok(nom.includes(k), `${a}: pieza ${k}`);
  ok(j.nodes.every((x) => x.extras && x.extras.mueve), a + ': cada pieza dice con qué se mueve');
  ok(j.nodes.some((x) => x.extras.mueve === 'manoi'), a + ': trae la mano que recarga');
  ok(j.images.every((i) => i.mimeType === 'image/avif') && j.images.length === 3, a + ': tres texturas AVIF; las de las manos viajan aparte');
  ok(j.materials.some((m) => m.name === 'mano' && !m.normalTexture), a + ': las manos usan la textura compartida');
  ok(triangulos(j) < 27000, `${a}: menos de 27.000 triángulos con todas sus piezas: ${triangulos(j)}`);
  ok(fs.existsSync(`${R}www/modelos/${a}/LICENCIA.md`), a + ': licencia al lado del modelo');
}
for (const [a, tope, mallas] of [['zombi', 860000, ['cabeza', 'cabezaB', 'cabezaC', 'cabezaD', 'cuerpo']], ['soldado', 540000, ['cuerpo', 'equipo']]]) {
  const { b, j } = leerGlb(`${a}/${a}.glb`), m = j.nodes.filter((x) => x.extras && x.extras.malla);
  ok(b.length < tope, `${a}: pesa ${b.length}`);
  ok(m.map((x) => x.extras.malla).sort().join() === mallas.join(), a + ': mallas ' + m.map((x) => x.extras.malla));
  for (const x of m) { const l = x.extras.lod, n = j.accessors[j.meshes[x.mesh].primitives[0].indices].count; ok(l.length === 3 && l[1][1] < l[0][1] * 0.5 && l[2][1] < l[0][1] * 0.2 && l[2][0] + l[2][1] === n, `${a} ${x.extras.malla}: tres niveles de detalle ${l.map((q) => q[1] / 3)}`); }
  ok(j.skins[0].joints.length === (a === 'zombi' ? 18 : 19), a + ': huesos');
  ok(fs.existsSync(`${R}www/modelos/${a}/LICENCIA.md`), a + ': licencia al lado del modelo');
}
ok(leerGlb('zombi/zombi.glb').j.materials.filter((m) => /^(pintura|cabeza[B-D])-/.test(m.name)).length === 7, 'zombi: seis ropas y un tono para otra cabeza, en el mismo archivo');
{ // las manos del zombi (Infección): una malla para las dos, con la postura de dedos cerrados y su foto de respaldo
  const { b, j } = leerGlb('garras/garras.glb'), por = (n) => j.nodes.find((x) => x.name === n);
  ok(b.length < 330000, `garras: pesa ${b.length}`); ok(triangulos(j) < 6500, `garras: ${triangulos(j)} triángulos`);
  ok(por('derecha').mesh === por('izquierda').mesh && por('izquierda').scale[0] < 0 && por('izquierda').extras.mueve !== por('derecha').extras.mueve, 'garras: la izquierda es la derecha en espejo y se mueve aparte');
  ok(j.meshes[por('derecha').mesh].primitives[0].targets.length === 1 && j.images.length === 3 && j.images.every((i) => i.mimeType === 'image/avif'), 'garras: dedos que se cierran y tres texturas AVIF');
  ok(fs.statSync(R + 'www/modelos/garras/garra.webp').size < 30000 && fs.existsSync(R + 'www/modelos/garras/LICENCIA.md'), 'garras: foto de respaldo y licencia');
}
{ // guante, piel y manga: una sola imagen para las cuatro armas y el puño
  const { b, j } = leerGlb('mano/mano.glb'), m = j.materials[0];
  ok(b.length < 150000 && j.images.length === 3 && j.images.every((i) => i.mimeType === 'image/avif'), 'manos: pesa ' + b.length);
  ok(m.normalTexture && m.occlusionTexture && m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && fs.existsSync(R + 'www/modelos/mano/LICENCIA.md'), 'manos: color, relieve, sombra y licencia');
}
{ // el puño y la patada contra zombis
  const { b, j } = leerGlb('golpe/golpe.glb');
  ok(b.length < 170000 && triangulos(j) < 8600, `golpe: pesa ${b.length}, ${triangulos(j)} triángulos`); ok(j.nodes.map((x) => x.name).join() === 'manoi,mano' && j.nodes[0].extras.mueve !== j.nodes[1].extras.mueve && j.images.length === 3, 'golpe: puño y pierna, cada uno por su lado');
  ok(['puno', 'patada'].every((f) => fs.statSync(`${R}www/modelos/golpe/${f}.webp`).size < 32000) && fs.existsSync(R + 'www/modelos/golpe/LICENCIA.md'), 'golpe: fotos de respaldo y licencia');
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
ok(!hay.has('garras'), 'las manos del zombi no se descargan fuera de Infección'); J.modo = { modelo3d: () => 'garras' }; await seg(3, 17); ok(hay.has('garras'), 'en Infección llegan después del arma'); J.modo = null;
{ // el puño y la patada llegan con el primer zombi, no antes
  ok(!hay.has('golpe'), 'golpe: sin zombis no se descarga'); (await import('../../www/js/armas/golpe-vista.js')).preparar(); await seg(6, 17); ok(hay.has('golpe'), 'golpe: con zombis llega después del arma');
  const c3 = { ...G.capa3d }; let d = null; Object.assign(G.capa3d, { lista: (q) => q.id === 'golpe', dibujar: (c, q) => { d = q; return true; } });
  G.capaGolpe.dibujar(x, 'puno', 0, 1, 450, 412, 780); const pu = d.grupos[0], pa = d.grupos[3]; ok(d.id === 'golpe' && pu.vis && !pa.vis && Math.abs(pu.t[0]) < 0.1 && pu.t[2] > 0.5, 'golpe: el puño llega al centro');
  G.capaGolpe.dibujar(x, 'patada', 0, 1, 450, 412, 780); ok(!pu.vis && pa.vis && pa.t[1] > -0.2, 'golpe: la bota sube al centro'); G.capaGolpe.dibujar(x, 'patada', 0, 0, 450, 412, 780); ok(pa.t[1] < -0.8, 'golpe: guardada queda fuera de la pantalla'); Object.assign(G.capa3d, c3);
}
{ // se dibujan con el 3D y, si falla o no hay, con la foto
  const M = await import('../../www/js/modos/garras.js'), c3 = { ...G.capa3d }, e = { W: 412, H: 780, t: 1, dt: 1 / 60, fase: 0, k: -1, lado: 1, cerca: false }; let d = null;
  Object.assign(G.capa3d, { lista: (q) => q.id === 'garras', dibujar: (c, q) => { d = q; return true; } }); for (let i = 0; i < 60; i++) { e.t += 1 / 60; M.dibujar(x, e); }
  const [der, , , izq] = d.grupos, det = (m) => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
  ok(d.id === 'garras' && der.t[0] > 0.05 && izq.t[0] < -0.05 && Math.abs(det(der.m) - 1) < 1e-6 && Math.abs(det(izq.m) - 1) < 1e-6, 'las dos manos llegan a cada lado, sin deformarse');
  const z = izq.t[0]; e.lado = -1; e.k = 0.55; M.dibujar(x, e); ok(izq.cierra > 0.9 && izq.t[0] > z + 0.08 && der.cierra < 0.6, 'el zarpazo cruza y cierra los dedos de esa mano');
  G.capa3d.dibujar = () => { throw new Error('x'); }; M.dibujar(x, e); ok(G.capa3d.dibujar === null, 'si el 3D falla, se apaga y el cuadro sigue'); Object.assign(G.capa3d, c3);
}
await seg(1, 17); rend.escalon = 2; await seg(1, 32); fase('pausa', 'si la calidad baja dos escalones, vuelve al 2D'); ok(!G.capa3d.dibujar, 'sin 3D en pausa');
rend.escalon = 1; await seg(15, 17); fase('lista', 'al recuperarse, vuelve');
J.estado = 'titulo'; await seg(30, 17); fase('espera', 'tras 30 s en el menú suelta la memoria'); ok(suelta > 0, 'soltó');
empezar(); await seg(E.MUESTRAS, 16.7); await seg(E.MUESTRAS + E.ASIENTO, 34); fase('no', 'si va más lento que el 2D, se apaga'); ok(!G.capa3d.dibujar && suelta > 0, 'y suelta la memoria');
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
// 26 dic: el celular de Brian quedaba plano. Con la calidad baja (escalón 2 o más) las armas esperaban sin fin, y las
// figuras, que esperan a las armas, también. Y un tirón al encender (Three compila) apagaba el 3D por un día.
localStorage.removeItem('sv.armas3d.v1'); empezar(); rend.escalon = 3; await seg(E.MUESTRAS, 19); fase('prueba', 'con la calidad baja igual se prueba');
await seg(2, 45); fase('prueba', 'un tirón al encender no la apaga'); await seg(E.MUESTRAS + E.ASIENTO, 21); fase('lista', 'a 48 cuadros pasa aunque la calidad esté baja'); rend.escalon = 0;
localStorage.removeItem('sv.armas3d.v1'); empezar(); await seg(E.MUESTRAS, 16.7); await seg(E.ASIENTO, 17); await seg(E.SEGUIDOS + 1, 50); fase('no', 'si va de verdad lento varios segundos seguidos, corta la prueba antes'); localStorage.removeItem('sv.armas3d.v1');
puede = false; ok(!empezar() && E.estado.motivo === 'equipo', 'un equipo sin capacidad ni lo intenta'); puede = true;
ok(!empezar({ modo: 'no' }), 'el interruptor general la apaga');
const eq = (n) => V.equipoApto({ navigator: n, WebGL2RenderingContext: 1 });
ok(eq({ deviceMemory: 4 }) && eq({ deviceMemory: 2 }) && !eq({ deviceMemory: 1 }) && !eq({ connection: { saveData: true } }) && !eq({ connection: { effectiveType: '3g' } }), 'con 1 GB, ahorro de datos o 3G no se descarga; con 2 GB se prueba');
ok(V.equipoApto({ navigator: { connection: { saveData: true } }, WebGL2RenderingContext: 1, Capacitor: { isNativePlatform: () => true } }), 'en la app el ahorro de datos no cuenta: los modelos vienen adentro');
ok(V.esLigero({ navigator: { deviceMemory: 4 } }) && !V.esLigero({ navigator: { deviceMemory: 8 } }), 'con 4 GB usa la versión liviana');
// ---------------------------------------------------------------- figuras: respaldo, interruptor y encendido
{
  const Zb = await import('../../www/js/enemies.js'), Av = await import('../../www/js/avatares.js'), Fe = await import('../../www/js/armas3d/encender-figuras.js'), Fi = await import('../../www/js/armas3d/figuras.js'), { ponerCamara } = await import('../../www/js/world.js');
  visor.apagar(); ok(!Zb.capaZombi.cuadro && !Av.capaAvatar.cuadro, 'las figuras 3D vienen apagadas');
  ponerCamara(0, -0.1, 412, 780, 1.1); Zb.limpiar(); const e = Zb.generar('walker', 0, 0, 3, 3); Object.assign(e, { a: 0, entra: 0, bata: false });
  const lee = (f) => { x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, 412, 780); f(); const d = x.getImageData(0, 0, view.width, view.height).data; let c = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) c++; return c; };
  const zom = () => lee(() => { Zb.maquetar(); Zb.dibujar(x); });
  const o3 = { color: '#ef4444', nombre: 'Leo', hp: 80, frente: true, rel: 0, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, inv: false, t: 1, paso: 0 }, av = { o3 };
  const riv = () => lee(() => { Av.maquetar(av, 0, 3); Av.preparar(x, [av]); Av.dibujar(x, av, av.o3); });
  for (const [nom, capa, dib] of [['zombi', Zb.capaZombi, zom], ['rival', Av.capaAvatar, riv]]) {
    const de2d = dib(); ok(de2d > 3000, nom + ': se dibuja el de siempre'); ok(capa.n === 1, nom + ': dice cuántos hay'); let v = 0;
    capa.cuadro = () => {}; capa.pintar = () => { v++; return true; }; ok(dib() < de2d / 3 && v === 1, nom + ': con el 3D puesto no se dibujan los dos');
    capa.pintar = () => false; ok(Math.abs(dib() - de2d) < de2d * 0.1, nom + ': el que no cabe sale con el dibujo de siempre');
    capa.cuadro = () => { throw new Error('x'); }; ok(Math.abs(dib() - de2d) < de2d * 0.1 && capa.pintar === null, nom + ': si falla, se apaga y sale el de siempre');
  }
  // encendido, con un motor de mentira
  let llegan = true, mem = {}; const hayF = new Set(), log = [], fig = { maximo: () => 8, medidas: { figuras: 1 }, lista: (t) => hayF.has(t), pedir: async (t) => { if (llegan) hayF.add(t); return llegan; }, limitar: (k) => log.push(k), prender: () => { Zb.capaZombi.cuadro = () => {}; }, apagar: () => { Zb.capaZombi.cuadro = null; }, soltar: () => { hayF.clear(); fig.apagar(); } };
  const vis = { interno: () => mem }, M = { MUESTRAS: E.MUESTRAS, ASIENTO: E.ASIENTO, PEOR: E.PEOR, LENTO: E.LENTO };
  const abre = (m) => { hayF.clear(); fig.apagar(); log.length = 0; Zb.capaZombi.n = 3; Av.capaAvatar.n = 0; return Fe.iniciar(M, { figurasModo: m, figuras: fig, visor: vis }); };
  const tic = async (k, ms, q = {}) => { for (let i = 0; i < k; i++) { if (ms) rend.media = ms; Fe.revisar({ armas: true, jugando: true, calidad: true, ...q }); await null; await null; await null; } };
  const es = (f, t) => ok(Fe.estado.fase === f, `figuras: ${t} (${Fe.estado.fase} ${Fe.estado.motivo})`);
  localStorage.removeItem('sv.figuras3d.v1');
  ok(Fe.FIGURAS_3D === (process.env.FIGURAS || Fe.FIGURAS_3D) && !abre('no'), 'figuras: el interruptor las apaga'); await tic(30, 16.7); es('no', 'apagadas no cargan nada'); ok(!hayF.size, 'figuras: ni bajan');
  abre('auto'); await tic(20, 16.7, { armas: false }); es('espera', 'esperan a que las armas pasen');
  await tic(E.MUESTRAS, 16.7); es('prueba', 'miden y cargan'); ok([...hayF].join() === 'zombi', 'figuras: solo lo que pide el modo'); await tic(E.MUESTRAS + E.ASIENTO, 17); es('lista', 'si va fluido, se quedan');
  Av.capaAvatar.n = 2; await tic(2, 17); ok(hayF.has('soldado') && Fe.estado.fase === 'lista', 'figuras: si aparece un rival, se suma'); 
  { hayF.delete('soldado'); let pide = 0, suelta; const de = fig.pedir; fig.pedir = (t) => { pide++; return new Promise((res) => { suelta = () => { hayF.add(t); res(true); }; }); }; await tic(4, 17); ok(pide === 1, 'figuras: mientras llega una, no la vuelve a pedir ' + pide); suelta(); await tic(2, 17); fig.pedir = de; ok(pide === 1 && hayF.has('soldado'), 'figuras: y llega'); }
  rend.escalon = 2; await tic(1, 32, { calidad: false }); es('pausa', 'si baja la calidad, vuelve el dibujo de siempre'); rend.escalon = 0; await tic(15, 17); es('lista', 'y al recuperarse vuelven'); ok(log[log.length - 1] < 8, 'figuras: con menos a la vez');
  mem = {}; await tic(1, 17); es('espera', 'si se suelta la memoria gráfica, se vuelven a cargar');
  abre('auto'); await tic(2, 16.7); es('lista', 'la próxima vez arranca sin prueba, porque ya pasó'); localStorage.removeItem('sv.figuras3d.v1');
  abre('auto'); await tic(E.MUESTRAS, 16.7); await tic(E.MUESTRAS + E.ASIENTO, 24); es('prueba', 'si va lento, prueba con la mitad'); ok(log[log.length - 1] === 4, 'figuras: la mitad son 4'); await tic(E.MUESTRAS + 12, 24); es('no', 'si sigue lento, queda el dibujo de siempre'); abre('auto'); es('no', 'y lo recuerda');
  // 24 dic: pasan si el juego sigue fluido (45 cuadros o más), aunque la calidad haya bajado un escalón (cámara en muchos celulares)
  localStorage.removeItem('sv.figuras3d.v1'); abre('auto'); await tic(E.MUESTRAS, 16.7); await tic(E.MUESTRAS + E.ASIENTO + 2, 20, { calidad: false }); es('lista', 'a 50 cuadros pasan aunque la calidad baje'); ok(log[log.length - 1] === 8, 'figuras: y con todas');
  localStorage.removeItem('sv.figuras3d.v1'); abre('auto'); await tic(E.MUESTRAS, 16.7); await tic(1, 23, { calidad: false }); ok(log[log.length - 1] === 4, 'figuras: si baja la calidad y va lento en la prueba, la mitad'); await tic(8, 23, { calidad: false }); es('prueba', 'y se espera a que se recupere'); await tic(20, 17); es('lista', 'con la mitad pasa');
  localStorage.removeItem('sv.figuras3d.v1'); abre('auto'); await tic(E.MUESTRAS, 16.7); await tic(24, 24, { calidad: false }); es('no', 'si sigue lento ni con la mitad, dibujo de siempre');
  { const g = JSON.parse(localStorage.getItem('sv.figuras3d.v1')); ok(g && g.no && g.hasta > Date.now() + 864e5 - 60000, 'figuras: el «no pudo» se recuerda con fecha'); g.hasta = Date.now() - 1; localStorage.setItem('sv.figuras3d.v1', JSON.stringify(g)); abre('auto'); es('espera', 'y pasados 2 días se vuelve a probar'); delete g.hasta; localStorage.setItem('sv.figuras3d.v1', JSON.stringify(g)); abre('auto'); es('espera', 'un «no» viejo, sin fecha, también se vuelve a probar'); }
  localStorage.removeItem('sv.figuras3d.v1'); abre('auto'); await tic(E.MUESTRAS, 16.7, { calidad: false }); es('espera', 'con la calidad baja, al principio esperan'); await tic(30, 18, { calidad: false }); ok(Fe.estado.fase !== 'espera' && log[log.length - 1] === 4, `figuras: tras 30 s con la calidad baja se prueban igual, con 4 (${Fe.estado.fase})`); await tic(E.MUESTRAS + E.ASIENTO + 2, 18, { calidad: false }); es('lista', 'y si va fluido se quedan');
  localStorage.removeItem('sv.figuras3d.v1'); abre('auto'); llegan = false; await tic(E.MUESTRAS, 16.7); es('no', 'si no se pueden descargar, queda el dibujo de siempre'); llegan = true;
  abre('auto'); await tic(E.MUESTRAS, 16.7); fig.apagar(); await tic(1, 16.7); es('no', 'si fallan al dibujar, no insisten'); Fe.iniciar(M); fig.apagar();
  // las dos cosas juntas: si va lento, se van las figuras y las armas se quedan
  localStorage.removeItem('sv.figuras3d.v1'); visor.interno = () => mem; hayF.clear(); fig.apagar(); empezar({ figuras: fig, figurasModo: 'auto' });
  const junto = async (k, ms) => { for (let i = 0; i < k; i++) { Zb.capaZombi.n = 3; await seg(1, ms); } };
  await junto(40, 16.7); ok(E.estado.fase === 'lista' && Fe.estado.fase === 'lista', `armas y figuras en 3D (${E.estado.fase} ${Fe.estado.fase})`);
  rend.escalon = 2; await junto(3, 32); ok(E.estado.fase === 'lista' && Fe.estado.fase === 'pausa' && !!G.capa3d.dibujar, `si va lento, se apagan las figuras y siguen las armas (${E.estado.fase} ${Fe.estado.fase})`);
  await junto(30, 32); ok(E.estado.fase === 'pausa', 'si sigue lento sin figuras, también las armas'); Fe.iniciar(M); fig.apagar(); visor.apagar();
  // en la sala de espera de Guerra se adelanta la carga: la presentación ya sale en 3D
  const sala = async (abierta) => { localStorage.removeItem('sv.figuras3d.v1'); localStorage.removeItem('sv.armas3d.v1'); hay.clear(); hayF.clear(); fig.apagar(); empezar({ figuras: fig, figurasModo: 'auto' }); J.estado = 'titulo'; E.adelantar(abierta); await seg(3, 17); };
  let abierta = true; await sala(() => abierta);
  ok(E.estado.fase === 'prueba' && hayF.has('soldado') && !hayF.has('zombi') && !!Zb.capaZombi.cuadro, `sala de Guerra: armas y soldados listos antes de empezar (${E.estado.fase} ${Fe.estado.fase})`);
  await seg(50, 17); ok(hayF.has('soldado') && !!G.capa3d.dibujar, 'y siguen ahí mientras llega el rival');
  J.estado = 'juego'; Av.capaAvatar.n = 1; for (let i = 0; i < 30; i++) { Av.capaAvatar.n = 1; Zb.capaZombi.n = 0; await seg(1, 17); }
  ok(E.estado.fase === 'lista' && Fe.estado.fase === 'lista', `en el combate pasan la misma prueba (${E.estado.fase} ${Fe.estado.fase})`);
  await sala(() => abierta); J.estado = 'juego'; for (let i = 0; i < 12; i++) { Av.capaAvatar.n = 1; Zb.capaZombi.n = 0; await seg(1, 34); }
  ok(!hayF.has('soldado') && E.estado.fase === 'prueba', `si va lento, primero se van los soldados (${E.estado.fase} ${Fe.estado.fase})`);
  await sala(() => abierta); abierta = false; await seg(E.MUESTRAS + 40, 17); ok(E.estado.fase === 'espera' && !hayF.has('soldado'), 'si la sala se cierra, se suelta la memoria');
  ponerModo('ahorro'); settings.calidad = 'ahorro'; J.estado = 'titulo'; ok(!E.adelantar(() => true), 'con ahorro de batería no se adelanta nada'); settings.calidad = 'auto'; ponerModo('auto'); Av.capaAvatar.n = 0; Fe.iniciar(M); fig.apagar(); visor.apagar();
  ok(Fi.TOPE === 8 && Fi.TOPE_LIGERA === 5, 'figuras: tope de 8, y 5 con 4 GB o menos');
}
console.log(`${n - mal}/${n} bien`); process.exit(mal ? 1 : 0);
