// Lugares en 360 grados que se ven sin cámara, fotos de respaldo y zombi: que estén completos, pesen poco y calcen con el juego.
import fs from 'node:fs'; import { createRequire } from 'node:module';
import { instalar } from './dom.mjs';
const R = new URL('../..', import.meta.url).pathname, W = R + 'www/'; let bien = 0, mal = 0;
const ok = (c, t) => { if (c) bien++; else { mal++; console.log('✖', t); } };
instalar({ W: 400, H: 800, url: 'http://localhost:8080/' });
const { loadImage, createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const Esc = await import(W + 'js/escenarios.js'), V = await import(W + 'js/mundo3d/vista.js'), Z = await import(W + 'js/enemies.js'), { cam } = await import(W + 'js/world.js');
const ids = Object.keys(Esc.ESCENARIOS), kb = (f) => fs.statSync(W + f).size / 1024;

for (const id of ids) {
  const d = `mundo/${id}/`; ok(fs.existsSync(W + d + 'ficha.json'), id + ': tiene lugar'); if (!fs.existsSync(W + d + 'ficha.json')) continue;
  const f = JSON.parse(fs.readFileSync(W + d + 'ficha.json', 'utf8')), L = fs.readdirSync(W + d), t = L.reduce((a, x) => a + kb(d + x), 0);
  for (const g of ['a', 'c', ...(f.parpadeo ? ['b'] : [])]) for (const c of 'nesoud') ok(L.includes(g + c + '.avif'), `${id}: falta ${g + c}`);
  ok(L.includes('z.avif') && L.includes('franja.avif'), id + ': distancia y franja'); ok(t < 900, `${id}: pesa ${t.toFixed(0)} KB`); ok(kb(d + 'franja.avif') < 45, id + ': franja liviana');
  ok(f.linterna && f.niebla && f.tinte && f.brazo, id + ': ficha completa');
}
ok(fs.existsSync(W + 'mundo/LICENCIA.md') && /CC0/.test(fs.readFileSync(W + 'modelos/zombi/LICENCIA.md', 'utf8')), 'licencias junto a los archivos');

// un WebGL de mentira: lo que importa aquí es la geometría de las caras, los rumbos y la luz
const nada = new Proxy({}, { get: (_, k) => (/^[A-Z_0-9]+$/.test(String(k)) ? 1 : (...a) => (/^get.*Parameter/.test(String(k)) ? true : /^create|^getUni/.test(String(k)) ? {} : undefined)) });
globalThis.__lienzoReal = true; const ce = document.createElement; document.createElement = (t) => { const c = ce.call(document, t); if (t === 'canvas') c.toBuffer = undefined; return c; };
globalThis.createImageBitmap = async (b) => { const i = await loadImage(Buffer.from(await b.arrayBuffer())), c = createCanvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); c.toBuffer = undefined; return c; };
const leer = async (u) => { const b = fs.readFileSync(W + u); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
for (const id of ids) {
  V.preparar({ contexto: nada, lienzo: { style: {}, width: 1, height: 1 }, leer }); await V.pedir(id); ok(V.lista(id), id + ': carga'); if (!V.lista(id)) continue;
  Object.assign(cam, { W: 400, H: 800, cx: 200, cy: 400, focal: 800, fx: 0, fy: 0, fz: 1, rx: 1, rz: 0, ux: 0, uy: 1, uz: 0 }); ok(V.dibujar(id, 1), id + ': se dibuja');
  const L = V.lugarActual().z.libre, D = V.distancias(), dist = (a, e) => 0.5 * Math.pow(160, D.d[(((0.5 - e / Math.PI) * D.h) | 0) * D.w * 4 + ((a / 6.28319 * D.w) | 0) * 4] / 255);
  // el piso está donde pisan los zombis: mirando hacia abajo, la distancia es la de un plano a 1,6 m
  let m = 0, n = 0; for (let a = 0.02; a < 6.28; a += 0.1) for (const e of [-0.75, -0.5]) { const q = dist(a, e) / (1.6 / Math.sin(-e)); n++; if (q > 0.82 && q < 1.18) m++; } ok(m / n > 0.72, `${id}: piso a la altura de los pies (${(100 * m / n).toFixed(0)} %)`);
  const anchos = [...L].filter((x) => x >= 11).length; ok(anchos >= 36, `${id}: ${anchos} de 180 rumbos con 11 m libres o más`);
  let en = 0, cor = 0; for (let i = 0; i < 300; i++) { const e = { a: Math.random() * 6.283, d: 18 + Math.random() * 10 }, a0 = e.a; V.acomodar(e); if (e.d >= 6) en++; cor = Math.max(cor, Math.abs(e.a - a0)); } ok(en === 300 && cor < 0.6, `${id}: salen a 6 m o más y cerca de su rumbo (${cor.toFixed(2)})`);
  const o = { n: [0, 0, 0], a: 0, l: [0, 0, 0] }; ok(V.figura(3, 10, o) && o.a > 0 && o.a < 0.75 && o.l.every((x) => x > 0.2 && x < 5), `${id}: luz y bruma de una figura ${JSON.stringify(o)}`);
  const M = V.muestra(); ok(M && M.w === 32 && M.h === 18 && M.d.some((x) => x > 12), id + ': luz para el arma'); V.esconder(); ok(!V.figura(3, 10, o) && !V.muestra(), id + ': con cámara no manda luz');
}
{ // la baliza alterna rojo y azul sin morado y sin pasar de 3 cambios por segundo; la explosión alumbra figuras, lugar y arma, y se apaga
  const { settings } = await import(W + 'js/settings.js'); settings.avisoLuz = settings.destellos = true; const lugar = async (id) => { V.preparar({ contexto: nada, lienzo: { style: {}, width: 1, height: 1 }, leer }); await V.pedir(id); V.dibujar(id, 1); };
  const o = { n: [0, 0, 0], a: 0, l: [0, 0, 0] }, fig = (x, z) => { V.figura(x, z, o); return [...o.l]; }; await lugar('cuarentena');
  const vel = V.ficha().parpadeo.vel; ok(vel / Math.PI < 3, `baliza: ${(vel / Math.PI).toFixed(1)} cambios por segundo en cada punto`);
  let rojo = 0, azul = 0, morado = 0; for (let t = 0; t < 3; t += 0.02) { V.dibujar('cuarentena', t); const c = [0, 0, 0]; V.luzHacia(-0.33, -0.45, 0.83, c); const s = V.est, d = [0, 1, 2].map((i) => c[i]); if (d[0] > d[2] * 1.5) rojo++; else if (d[2] > d[0] * 1.5) azul++; else if (d[1] < 0.6 * Math.min(d[0], d[2])) morado++; if (!s.gira) morado += 99; }
  ok(rojo > 10 && azul > 10 && morado === 0, `baliza en el piso: ${rojo} cuadros rojos, ${azul} azules, ${morado} morados`);
  const real = performance.now; let ms = real.call(performance) + 5000; performance.now = () => ms; (await import(W + 'js/armas/destello.js')).ponerReloj(() => ms);
  for (const id of ids) {
    await lugar(id); const antes = fig(0, 6), lejos = fig(-12, -12), c0 = [0, 0, 0], c1 = [0, 0, 0]; V.luzHacia(0, -0.3, 0.95, c0); V.estallido(0.5, 5, 1); ms += 20; V.dibujar(id, 1); const ya = fig(0, 6), ya2 = fig(-12, -12); V.luzHacia(0, -0.3, 0.95, c1);
    ok(ya[0] > antes[0] + 1.5 && ya[0] - antes[0] > 10 * (ya2[0] - lejos[0]) && ya[0] - antes[0] > ya[2] - antes[2] && c1[0] > c0[0] + 0.1, `${id}: la explosión alumbra cerca, poco lejos y es cálida`);
    ms += 700; V.dibujar(id, 1); ok(Math.abs(fig(0, 6)[0] - antes[0]) < 1e-6, `${id}: a los 0,7 s ya no queda luz`); const k = V.corre(); ok(k.length === 2 && Math.hypot(...k) > 0.1 && Math.hypot(...k) < 0.8, `${id}: dirección de la sombra`); ms += 1500;
  }
  settings.destellos = false; V.dibujar(ids[ids.length - 1], 1); const a = fig(0, 6); V.estallido(0.5, 5, 1); ms += 150; V.dibujar(ids[ids.length - 1], 1); const b = fig(0, 6); ok(b[0] > a[0] && b[0] - a[0] < 0.6, `sin destellos la explosión es un resplandor leve (${(b[0] - a[0]).toFixed(2)})`); settings.destellos = true; performance.now = real; V.esconder(); ok(Math.abs(V.corre()[0] - 0.22) < 1e-9, 'con cámara, la sombra de siempre');
}
// quién sale dónde: con un lugar puesto, generar() respeta el arco del frente
Z.mundo.sala = false; Z.mundo.frente = 0; Z.mundo.arco = 0.5; let fuera = 0; Z.mundo.acomodar = (e, cabe) => { if (cabe(2)) fuera++; }; for (let i = 0; i < 20; i++) { Z.generar('walker', 0, 3, 18, 28); } ok(fuera === 0, 'acomodar conoce el arco del frente'); Z.mundo.acomodar = null; Z.mundo.frente = null; Z.mundo.arco = Math.PI; Z.limpiar();

// fotos de respaldo
const J = JSON.parse(fs.readFileSync(W + 'modelos/fotos/fotos.json', 'utf8')), F = await import(W + 'js/armas3d/fotos.js'), { capa3d } = await import(W + 'js/gun.js');
const ARM = ['pistola', 'escopeta', 'rifle', 'magnum'], pesan = ARM.map((a) => kb(`modelos/fotos/arma-${a}.avif`));
ok(kb('modelos/fotos/zombis.avif') + pesan[0] < 260 && Math.max(...pesan) < 65, `fotos livianas: ${pesan.map(Math.round)} KB`); ok(ARM.every((a) => { const l = J.armas[a].fotos; return l.length === 10 && l.filter((f) => f.mira).length === 1 && l.filter((f) => f.rec >= 0 && f.pie).length === 4 && l.filter((f) => f.rec >= 0 && !f.pie).length === 3; }), 'las cuatro armas: de pie, de lado, apuntando y recargando');
ok(await F.cargar({ leer, imagen: (u) => loadImage(W + u) }) && F.puestas() && Z.capaZombi.foto, 'las fotos se ponen donde no hay 3D');
const g = createCanvas(400, 800).getContext('2d'); g.translate(200, 700); g.scale(300, 300); for (const id of ['walker', 'runner', 'brute']) { g.clearRect(-1, -2.2, 2, 2.4); ok(Z.capaZombi.foto(g, { T: Z.TIPOS[id], seed: 0.4, fase: 9, golpe: 0, lunge: 0 }), id + ': foto'); const p = g.getImageData(200, 420, 1, 1).data; ok(p[3] > 200, id + ': hay cuerpo en el centro'); }
const real = capa3d.dibujar; capa3d.dibujar = () => true; F.poner(); ok(!F.puestas(), 'si llega el 3D, las fotos no lo tapan'); capa3d.dibujar = real;
{ // la foto del arma se mueve, gira y crece pareja: nunca se estira (así el guante tapaba media pantalla al recargar)
  await F.completar(); const cs = [0.02, 0.1, 0.18, 0.3, 0.45, 0.6, 0.78, 0.9, 0.98], u = createCanvas(390, 844).getContext('2d'), rot = (yaw, pit) => { const c = Math.cos(yaw), s = Math.sin(yaw), C = Math.cos(pit), S = Math.sin(pit); return [c, 0, s, S * s, C, -S * c, -C * s, S, C * c]; };
  let peor = 0, quien = ''; for (const id of ARM) for (const [W2, H2, F2] of [[390, 844, 487], [844, 390, 721]]) for (const rec of [-1, ...cs]) {
    let m = null; const r = u.transform; u.transform = (...a) => { m = a; }; const h = rec > 0.1 && rec < 0.9, d = { id, W: W2, H: H2, F: F2, rec, GM: rot(-0.22, h ? 0.5 : 0), GP: [0, 0, 0], GO: h ? [0.02, 0.02, 0.2] : [0.03, -0.11, 0.31] };
    ok(capa3d.lista(d) && capa3d.dibujar(u, d), `${id} ${rec}: hay foto`); u.transform = r; const e = Math.abs(m[0] - m[3]) + Math.abs(m[1] + m[2]); if (e > peor) { peor = e; quien = id + rec; }
  }
  ok(peor < 1e-6, `la foto del arma no se deforma: ${peor} ${quien}`);
  ok(F.abiertas() <= 2, `abiertas quedan solo las dos últimas armas en la mano: ${F.abiertas()}`);
  F.tenir([0.6, 0.7, 0.9]); for (const id of ARM) { const d = { id, W: 390, H: 844, F: 487, rec: -1, GM: rot(-0.22, 0), GP: [0, 0, 0], GO: [0.03, -0.11, 0.31] }; for (let k = 0; k < 60 && !capa3d.lista(d); k++) await new Promise((r) => setTimeout(r, 50)); ok(capa3d.lista(d) && capa3d.dibujar(u, d), id + ': se vuelve a abrir al sacarla otra vez, con la luz del lugar'); }
  ok(F.abiertas() <= 2, `después de pasar por las cuatro, siguen dos: ${F.abiertas()}`);
}
{ // con el 3D encendido, el arma que no ha llegado sale en foto y no en el dibujo plano
  const antes = { ...capa3d }, hay = new Set(['pistola']), u = createCanvas(390, 844).getContext('2d'), I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], d = (id) => ({ id, W: 390, H: 844, F: 487, rec: -1, GM: I3, GP: [0, 0, 0], GO: [0.03, -0.11, 0.31] }); let n = 0;
  Object.assign(capa3d, { dibujar: () => { n++; return true; }, medir: () => true, lista: (q) => hay.has(q.id), mano: () => true, luz: () => 1 }); F.juntar(); const j = capa3d.dibujar; F.juntar(); ok(capa3d.dibujar === j && !F.puestas(), 'se juntan una sola vez y el 3D sigue mandando');
  ok(capa3d.lista(d('pistola')) && capa3d.dibujar(u, d('pistola'), 1) && n === 1, 'la que ya llegó, en 3D'); const l1 = capa3d.luz();
  for (let k = 0; k < 60 && !capa3d.lista(d('rifle')); k++) await new Promise((r) => setTimeout(r, 50));
  ok(capa3d.lista(d('rifle')) && capa3d.dibujar(u, d('rifle'), 1) && n === 1 && capa3d.luz() !== l1, 'la que falta, en foto'); const l2 = capa3d.luz();
  hay.add('rifle'); ok(capa3d.lista(d('rifle')) && capa3d.dibujar(u, d('rifle'), 1) && n === 2 && capa3d.luz() !== l2, 'y en cuanto llega, en 3D'); ok(!capa3d.lista(d('golpe')), 'lo que no tiene foto sigue por su lado');
  capa3d.dibujar = null; Object.assign(capa3d, antes);
}
ok(kb('modelos/zombi/zombi.glb') < 860, `zombi ${kb('modelos/zombi/zombi.glb').toFixed(0)} KB`);
console.log(`${bien}/${bien + mal} bien`); process.exit(mal ? 1 : 0);
