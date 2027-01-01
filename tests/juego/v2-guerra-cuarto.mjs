// Prueba de "Guerra en el mismo cuarto" (www/js/modos/guerra-cuarto*.js) y del selector de modos (www/js/modos-ui.js).
//   1. Cálculos: cono de tolerancia, zonas cabeza/cuerpo/pierna, confirmación con historial, lugares, marco WebXR.
//   2. Selector: Zombis y Guerra registrados, botones de un toque.
//   3. Tres páginas sobre ?net=local: sala desde el selector (Guerra -> Mismo cuarto) con QR del enlace, unirse
//      por el enlace, aviso, sincronizar (ventana de 5 s), lugares, pose a 10 Hz y, entre dos con WebXR (posición real),
//      impacto a 3 m con 0,4 m de error, fallo a 15°, cabeza contra cuerpo y eliminación por vidas. El tercero, con cámara,
//      le da a quien ve; a él, quien usa AR no lo puede ubicar y no se le inventa un puesto. La cámara: cuarto-vista.mjs.
// Uso: node tests/juego/v2-guerra-cuarto.mjs [calc|paginas]
import { Worker } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const parte = process.argv[2] || '';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const D = Math.PI / 180;
const raiz = new URL('../../www/js/', import.meta.url).href;
const g = (r) => (r / D).toFixed(1) + '°';

// ================================================================ 1. cálculos
async function calc() {
  const C = await import(raiz + 'modos/guerra-cuarto-calculo.js');
  const desde = { x: 0, z: 0, h: 1.35, a: 0, p: Math.atan2(1.25 - 1.35, 3) };
  const tol3 = C.tolerancia(3, 0.5, 0);
  ok(Math.abs(tol3 - Math.atan(0.5 / 3)) < 1e-9, `tolerancia a 3 m con 0,5 m de error: ${g(tol3)} (atan(0,5/3))`);
  ok(Math.abs(C.tolerancia(1, 0.5, 0) - 15 * D) < 1e-9 && Math.abs(C.tolerancia(20, 0.5, 0) - 3 * D) < 1e-9, 'tolerancia entre 3° (lejos) y 15° (cerca)');
  // la persona real está 0,4 m al lado de donde el juego cree: apunto a la real
  const real = { x: 0.4, z: 3 };
  const aR = { ...desde, a: Math.atan2(real.x, real.z) };
  const r1 = C.evaluarDisparo(aR, { x: 0, z: 3 }, { error: 0.5 });
  ok(r1.golpe && r1.zona === 'cuerpo', `a 3 m, 0,4 m de error (${g(r1.ang)} < ${g(r1.tol)}): da en el cuerpo`);
  const r2 = C.evaluarDisparo({ ...desde, a: 15 * D }, { x: 0, z: 3 }, { error: 0.5 });
  ok(!r2.golpe, `a 15° de la persona: no da (${g(r2.ang)} > ${g(r2.tol)})`);
  const cab = C.evaluarDisparo({ ...desde, p: Math.atan2(1.65 - 1.35, 3) }, { x: 0, z: 3 }, { error: 0.5 });
  const pie = C.evaluarDisparo({ ...desde, p: Math.atan2(0.5 - 1.35, 3) }, { x: 0, z: 3 }, { error: 0.5 });
  const arriba = C.evaluarDisparo({ ...desde, p: Math.atan2(2.4 - 1.35, 3) }, { x: 0, z: 3 }, { error: 0.5 });
  ok(cab.zona === 'cabeza' && pie.zona === 'pierna' && !arriba.golpe, `por altura: cabeza (${cab.alto.toFixed(2)} m), pierna (${pie.alto.toFixed(2)} m), por encima no da (${arriba.alto.toFixed(2)} m)`);
  ok(!C.evaluarDisparo(desde, { x: 0, z: 0.3 }, { error: 0.5 }).golpe, 'a menos de 0,4 m no cuenta (seguridad)');
  ok(C.derivaRumbo('giro', 120) > 2.9 * D && C.derivaRumbo('ar', 120) === 0, `deriva del giroscopio a los 2 min: ${g(C.derivaRumbo('giro', 120))} (AR: 0)`);
  // confirmación en el herido: su historial real
  const ahora = 10000;
  const hist = [{ t: 9500, x: 0.05, z: 3 }, { t: 9800, x: 0.1, z: 3.05 }];
  const rayo = { ...aR, a: Math.atan2(0.1, 3), tol: tol3 };
  ok(C.confirmarImpacto(hist, rayo, ahora, 700, 0.15) === 'cuerpo', 'el herido confirma un rayo que pasa por donde estaba');
  ok(C.confirmarImpacto(hist, { ...rayo, a: 20 * D }, ahora, 700, 0.15) === '', 'y rechaza uno que no pasa');
  ok(C.confirmarImpacto([{ t: 8000, x: 0.1, z: 3 }], rayo, ahora, 700, 0.15) === '', 'y uno de poses viejas (más de 0,7 s)');
  // lugares
  const L = C.lugares(['host', 'j1', 'j2'], 2);
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  ok(Math.abs(dist(L.host, L.j1) - 2 * Math.sqrt(3)) < 0.02 && Math.abs(Math.hypot(...L.j2) - 2) < 0.02, `lugares en círculo de 2 m (${JSON.stringify(L)})`);
  const Le = C.lugares(['host', 'j1', 'j2'], 1.5, { host: 0, j1: 1, j2: 0 });
  ok(Le.j1[1] === 1.5 && Le.host[1] === -1.5 && Le.j2[1] === -1.5, `equipos: cada uno de un lado (${JSON.stringify(Le)})`);
  // marco WebXR: sincronizo en (1, 2) mirando a 90°; un paso "adelante" queda en +z del marco
  const M = C.marcoXR(1, 2, Math.PI / 2);
  const q = M(2, 2, Math.PI / 2);
  ok(Math.abs(q.x) < 1e-9 && Math.abs(q.z - 1) < 1e-9 && Math.abs(q.a) < 1e-9, `marco WebXR: 1 m adelante desde la marca = (0, 1) (${q.x.toFixed(2)}, ${q.z.toFixed(2)})`);
  const th = 0.6; // girar a la izquierda en WebXR (+Y) = rumbo negativo en el juego
  const rq = C.rumboDeCuaternion({ x: 0, y: Math.sin(th / 2), z: 0, w: Math.cos(th / 2) });
  ok(Math.abs(rq.a + th) < 1e-9 && Math.abs(rq.p) < 1e-9, `cuaternión WebXR -> rumbo del juego (${rq.a.toFixed(2)})`);
  const corr = []; for (let i = 0; i < 12; i++) corr.push({ t: 9000 + i * 100, a: i % 3 === 0 ? 9 : 2 });
  const cam = []; for (let i = 0; i < 12; i++) cam.push({ t: 9000 + i * 100, a: 2 + (i % 2) });
  ok(C.corriendo(corr, 10100) && !C.corriendo(cam, 10100), 'detecta correr (picos de aceleración) y no caminar');
  // detección simulada: caja en pantalla con video recortado (object-fit: cover)
  const Det = await import(raiz + 'deteccion/personas.js');
  Det.ponerFabrica(() => ({ detectar: () => [{ x: 140, y: 40, w: 40, h: 140, score: 0.9 }] }));
  await Det.activar({ sinBucle: true });
  await Det.analizar(null, 320, 180, 1280, 720); // video apaisado 1280x720 analizado a 320x180, pantalla vertical 720x1280
  const cajas = Det.cajasPantalla(720, 1280);
  ok(cajas.length === 1 && Math.abs((cajas[0].x0 + cajas[0].x1) / 2 - 360) < 1 && cajas[0].x0 > 200 && cajas[0].x1 < 520, `detección simulada: caja ${cajas.map((c) => [c.x0, c.y0, c.x1, c.y1].map(Math.round).join(',')).join('')} en la pantalla`);
  Det.desactivar(); Det.ponerFabrica(null);
  ok(!(await Det.disponible('http://127.0.0.1:9/no/')), 'sin archivos del modelo: se sabe y se dice');
}

// ================================================================ 2 y 3. páginas
function lanzar(url) {
  const w = new Worker(new URL('./cuarto-worker.mjs', import.meta.url), { workerData: { url, W: 720, H: 1280 }, resourceLimits: { maxOldGenerationSizeMb: 512 } });
  let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { const f = pend.get(m.id); pend.delete(m.id); if (f) f(m.r); } }));
  w.on('error', (e) => { console.error('WORKER', e); process.exitCode = 1; });
  const cmd = (c, extra) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage(Object.assign({ cmd: c, id }, extra)); });
  return { listo, cmd, w };
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperarQue(P, cond, ms) {
  const t0 = Date.now(); let st = null;
  while (Date.now() - t0 < ms) { st = await Promise.all(P.map((p) => p.cmd('estado'))); if (cond(st)) return st; await espera(120); }
  return st;
}
async function decodificarQR(m) {
  // opcional: si jsQR está instalado (cd tests/net && npm i --no-save jsqr), se decodifica la imagen de verdad
  for (const p of [new URL('../net/node_modules/jsqr/dist/jsQR.js', import.meta.url).pathname]) {
    if (!existsSync(p)) continue;
    const jsQR = (await import(pathToFileURL(p).href)).default;
    const n = m.length, b = 4, k = 6, T = (n + 2 * b) * k;
    const data = new Uint8ClampedArray(T * T * 4).fill(255);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) for (let yy = 0; yy < k; yy++) for (let xx = 0; xx < k; xx++) { const i = (((y + b) * k + yy) * T + (x + b) * k + xx) * 4; data[i] = data[i + 1] = data[i + 2] = 0; }
    const r = jsQR(data, T, T);
    return r ? r.data : '';
  }
  return null;
}

async function paginas() {
  const A = lanzar('http://localhost:8080/?net=local'); await A.listo;
  let a = await A.cmd('estado');
  const R = await import(raiz + 'modos/registro.js');
  void R;
  // ---------------------------------------------------------- selector y sala con QR
  a = await A.cmd('crear', { nombre: 'Brian', max: 3, vidas: 2, reglas: 'todos', radio: 2 });
  ok(a.pantallaSala && a.sala.modo === 'cuarto' && a.sala.vidas === 2 && a.sala.tiempo === 600, `selector "Guerra · Mismo cuarto" -> sala ${a.salaCodigo} (${a.resumen})`);
  ok(a.qr && a.qr.texto === a.enlace && a.qr.texto.includes('sala=' + a.salaCodigo), `QR de la sala con el enlace (${a.qr && a.qr.texto}, ${a.qr && a.qr.matriz ? a.qr.matriz.length + '×' + a.qr.matriz.length : 'sin matriz'})`);
  const mt = a.qr && a.qr.matriz;
  const finder = (y, x) => mt[y][x] && mt[y][x + 6] && mt[y + 6][x] && mt[y + 6][x + 6] && !mt[y + 1][x + 1] && mt[y + 3][x + 3];
  ok(!!mt && finder(0, 0) && finder(0, mt.length - 7) && finder(mt.length - 7, 0), 'el QR tiene sus 3 marcas de esquina');
  const dec = mt ? await decodificarQR(mt) : '';
  if (dec !== null) ok(dec === a.enlace, `el QR se lee: "${dec}"`);
  else console.log('  · (jsQR no instalado: lectura del QR no verificada aquí)');
  const B = lanzar(`http://localhost:8080/?sala=${a.salaCodigo}&net=local`); await B.listo; await B.cmd('unirse', { nombre: 'Ana' });
  const C = lanzar(`http://localhost:8080/?sala=${a.salaCodigo}&net=local`); await C.listo; await C.cmd('unirse', { nombre: 'Caro' });
  const P = [A, B, C];
  let st = await esperarQue(P, (s) => s.every((x) => x.sala && x.sala.jugadores.length === 3) && s[2].sala.modo === 'cuarto', 6000);
  ok(st[1].sala.modo === 'cuarto' && st[2].sala.vidas === 2 && /Mismo cuarto/.test(st[2].resumen), `los invitados del enlace ven el modo: "${st[2].resumen}"`);

  // A y B con WebXR (posición real), C con cámara + giroscopio
  await A.cmd('ar', { pose: { x: 0, z: 0, a: 0, h: 1.35 } });
  await B.cmd('ar', { pose: { x: 0, z: 0, a: 0, h: 1.35 } });
  let r0 = null;
  await A.cmd('empezar');
  st = await esperarQue(P, (s) => s.every((x) => x.estado === 'juego' && x.cuarto && x.cu.fase === 'aviso'), 6000);
  ok(st.every((x) => x.cuarto && x.cu.fase === 'aviso'), `los 3 empiezan con el aviso de seguridad (${st.map((x) => x.cu.fase).join(', ')})`);
  ok(st[0].cu.fuente === 'ar' && st[2].cu.fuente === 'giro', `fuente de pose: A ${st[0].cu.fuente}, C ${st[2].cu.fuente}`);
  for (const p of P) await p.cmd('entendido');
  await C.cmd('camara', { yo: { x: 0, z: 0 }, gente: { [st[0].myId]: { x: 0.8, z: 1.5 } } });
  await esperarQue([C], (s) => s[0].cu.ve === 'si', 4000);
  await C.cmd('mirar', { a: st[0].myId });
  r0 = await C.cmd('loVeo');
  ok(r0.ok && r0.cu.fase === 'sinc', 'Caro, con cámara, primero comprueba que ve a los demás');

  // ---------------------------------------------------------- antes de sincronizar no se puede herir
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  const idA = st[1].otros.find((o) => o.nombre === 'Brian').id, idB = st[0].otros.find((o) => o.nombre === 'Ana').id, idC = st[0].otros.find((o) => o.nombre === 'Caro').id;
  let r = await A.cmd('apuntarYDisparar', { objetivo: idB, alto: 1.25 });
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  ok(st[1].hp === 100, `sin sincronizar: el disparo no cuenta (vida de Ana ${st[1].hp})`);
  await A.cmd('ar', { pose: { x: 0, z: 0, a: 0, h: 1.35 } }); // de vuelta en la marca, mirando la pared

  // ---------------------------------------------------------- sincronizar (ventana de 5 s)
  r = await A.cmd('sincronizar');
  ok(r.ok && r.cu.sinc && r.cu.fase === 'lugar', 'Brian toca Sincronizar: abre la ventana y pasa a "ve a tu lugar"');
  st = await esperarQue(P, (s) => s[1].cu.ventana && s[2].cu.ventana, 2000);
  ok(st[1].cu.ventana && st[2].cu.ventana, 'los demás ven la ventana abierta (5 s)');
  await B.cmd('sincronizar');
  await C.cmd('sincronizar', { yaw: 0.3 });
  st = await esperarQue(P, (s) => s[0].cu.sincIds.length === 3, 2000);
  ok(st.every((x) => x.cu.sinc) && st[0].cu.sincIds.length === 3, `los 3 sincronizados (${st[0].cu.sincIds.join(', ')})`);
  ok(Math.hypot(...st[2].cu.lugar) > 1.9 && Math.hypot(...st[2].cu.lugar) < 2.1, `Caro (giroscopio) tiene su lugar a 2 m de la marca: ${JSON.stringify(st[2].cu.lugar)}`);
  // A y B caminan a sus lugares (WebXR sabe dónde están): 3 m entre los dos
  await A.cmd('ar', { pose: { x: 0, z: -1.5, a: 0, h: 1.35 } });
  await B.cmd('ar', { pose: { x: 0, z: 1.5, a: Math.PI, h: 1.35 } });
  // y Caro al suyo: desde ahí los ve por la cámara
  await C.cmd('camara', { yo: { x: 1.73, z: 1 }, gente: { [idA]: { x: 0, z: -1.5 }, [idB]: { x: 0, z: 1.5 } } });
  for (const p of P) await p.cmd('lugar');
  st = await esperarQue(P, (s) => s.every((x) => x.cu.empezo && x.cu.fase === 'juego'), 4000);
  ok(st.every((x) => x.cu.empezo && x.cu.combate), `todos en su lugar: empieza la pelea ("${st[0].banner}")`);

  // ---------------------------------------------------------- pose a 10 Hz
  await espera(1600);
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  const deA = (st[2].ps[idA] || []).filter((t) => t > Date.now() - 1000).length;
  ok(deA >= 7 && deA <= 13, `pose a ~10 Hz: Caro recibe ${deA} poses de Brian en 1 s`);
  const bEnA = st[0].otros.find((o) => o.id === idB);
  ok(Math.abs(bEnA.x) < 0.05 && Math.abs(bEnA.z - 1.5) < 0.05 && bEnA.sinc && bEnA.fuente === 'ar', `Brian ve a Ana donde está (${bEnA.x}, ${bEnA.z}), sincronizada, con AR`);
  const cEnA = st[0].otros.find((o) => o.id === idC);
  ok(Math.abs(cEnA.x - st[2].cu.lugar[0]) < 0.05 && Math.abs(cEnA.z - st[2].cu.lugar[1]) < 0.05, `y de Caro solo sabe el puesto que le tocó (${cEnA.x}, ${cEnA.z})`);

  // ---------------------------------------------------------- impactos
  await espera(1700); // pasa el escudo de inicio
  const tolAB = (await A.cmd('calc', { d: 3, e: Math.hypot(0.3, 0.3) })).tol;
  r = await A.cmd('apuntarYDisparar', { objetivo: idB, alto: 1.2, lateral: 0.4 });
  st = await esperarQue(P, (s) => s[1].hp < 100, 1500);
  const hp1 = st[1].hp;
  ok(hp1 < 100 && hp1 > 50, `a ${r.apunte.d.toFixed(1)} m, 0,4 m de error (${r.apunte.ang.toFixed(1)}° < ${tolAB.toFixed(1)}°): Ana herida en el cuerpo (vida ${hp1})`);
  await B.cmd('curar'); // quita heridas (el sangrado baja la vida sola)
  r = await A.cmd('apuntarYDisparar', { objetivo: idB, alto: 1.2, extra: 15 });
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  ok(st[1].hp === 100, `a 15°: no da (vida de Ana sigue en ${st[1].hp})`);
  await B.cmd('curar');
  r = await A.cmd('apuntarYDisparar', { objetivo: idB, alto: 1.2 });
  st = await esperarQue(P, (s) => s[1].hp < 100, 1500);
  const danoCuerpo = 100 - st[1].hp;
  await B.cmd('curar');
  r = await A.cmd('apuntarYDisparar', { objetivo: idB, alto: 1.68 });
  st = await esperarQue(P, (s) => s[1].hp < 100, 1500);
  const danoCabeza = 100 - st[1].hp;
  ok(danoCabeza > danoCuerpo * 1.5, `cabeza contra cuerpo: ${danoCabeza.toFixed(1)} contra ${danoCuerpo.toFixed(1)} de daño`);
  await B.cmd('curar');

  // ---------------------------------------------------------- el herido confirma: un rayo que no lo apunta se rechaza
  await espera(300);
  st = await A.cmd('hitFalso', { objetivo: idC, cf: { x: 0, z: -1.5, h: 1.35, a: 1.2, p: 0, tol: 0.1 } });
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  ok(st[2].hp === 100, `Caro rechaza un disparo cuyo rayo no pasa por ella (vida ${st[2].hp})`);

  // ---------------------------------------------------------- AR y cámara en la misma sala
  await A.cmd('apuntarYDisparar', { objetivo: idC, alto: 1.2 });
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  ok(st[2].hp === 100, `quien usa AR no sabe dónde está Caro: disparar a su puesto no le quita vida (${st[2].hp})`);
  ok(st[0].arcos === 1, `y a Caro no le dibuja un círculo inventado (círculos: ${st[0].arcos}, el de Ana)`);
  await C.cmd('mirar', { a: idB, alto: 1.15 }); await C.cmd('tiro');
  st = await esperarQue(P, (s) => s[1].hp < 100, 1500);
  ok(st[1].hp < 100 && st[0].hp === 100, `Caro ve a Ana por la cámara y le da (vida de Ana ${st[1].hp})`);
  await B.cmd('curar');

  // ---------------------------------------------------------- vidas: Ana queda eliminada
  await A.cmd('blanco', { objetivo: idB });
  st = await esperarQue(P, (s) => s[1].yo.eliminado, 20000);
  await A.cmd('blanco', { objetivo: null });
  ok(st[1].yo.eliminado && st[1].vidas === 0 && st[1].yo.muertes === 2, `Ana pierde sus 2 vidas: eliminada (muertes ${st[1].yo.muertes})`);
  st = await esperarQue(P, (s) => s[0].otros.find((o) => o.id === idB).eliminado && s[2].otros.find((o) => o.id === idB).eliminado, 3000);
  ok(st[0].otros.find((o) => o.id === idB).eliminado && st[2].otros.find((o) => o.id === idB).eliminado, 'Brian y Caro la ven eliminada');
  ok(st[2].feed.some((f) => /Brian/.test(f) && /Ana/.test(f)), `registro de bajas: ${JSON.stringify(st[2].feed.slice(0, 2))}`);
  ok(st[0].estado === 'juego' && !st[0].vs.terminado, 'quedan 2 en pie: sigue la partida');

  const errs = st.flatMap((x) => x.errores || []);
  ok(errs.length === 0, `sin errores en las páginas ${errs.slice(0, 2).join(' | ')}`);
  for (const p of P) await p.w.terminate();
}

async function selector() {
  const { instalar } = await import('./dom.mjs');
  instalar({ W: 720, H: 1280, url: 'http://localhost:8080/' });
  await import(raiz + 'main.js');
  const R = await import(raiz + 'modos/registro.js');
  const M = await import(raiz + 'modos-ui.js');
  const ids = R.listarModos().map((m) => m.id);
  ok(ids[0] === 'guerra' && ids[1] === 'zombis', `selector: Guerra primero, Zombis segundo (${ids.join(', ')})`);
  const h = M.html();
  ok(/data-con="solo"/.test(h) && /data-con="amigos"/.test(h) && /data-con="cuarto"/.test(h) && /data-con="remoto"/.test(h), 'tarjetas con un toque: Zombis (Solo, Con amigos), Guerra (Mismo cuarto, A distancia)');
  ok(/primario[^>]*data-modo="guerra" data-con="maquina"/.test(h), 'la primera vez, el botón principal es Guerra · Contra la máquina (se juega de una, sin esperar a nadie)');
  ok(h.indexOf('data-modo="guerra"') < h.indexOf('data-modo="zombis"'), 'Guerra aparece antes que Zombis en la pantalla');
  M.jugar('zombis', 'solo');
  ok(/primario[^>]*data-modo="zombis" data-con="solo"/.test(M.html()), 'el último modo usado queda como botón principal');
}

if (!parte || parte === 'calc') await calc();
if (!parte || parte === 'selector') await selector();
if (!parte || parte === 'paginas') await paginas();
console.log(process.exitCode ? '\nFALLÓ' : '\nTODO BIEN');
process.exit(process.exitCode || 0);
