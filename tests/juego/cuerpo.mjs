// El cuerpo por partes y «¿esa persona es la del otro celular?» (modos/cuerpo-calculo.js), sin cámara ni red: geometría.
// Uso: node tests/juego/cuerpo.mjs
import { enPx } from './figura-cuerpo.mjs';
const raiz = new URL('../../www/js/', import.meta.url).href;
const K = await import(raiz + 'modos/cuerpo-calculo.js'), C = await import(raiz + 'modos/guerra-cuarto-calculo.js');
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const D = Math.PI / 180, U = 200, X = 360, PISO = 900, pto = (x, y) => [X + x * U, PISO - y * U];

console.log('partes');
{
  const q = K.partesDe(enPx(X, PISO, U)), en = (x, y, ayuda = 0) => (K.parteEn(q, ...pto(x, y), ayuda) || {}).parte || '';
  ok(Math.abs(q.u - U) < U * 0.12, `sabe a qué tamaño se ve (${q.u.toFixed(0)} px por metro, de verdad ${U})`);
  const casos = [['cabeza', 0, 1.65], ['torso', 0, 1.2], ['torso', 0.1, 1.0], ['brazoI', 0.33, 1.16], ['brazoD', -0.38, 0.92], ['piernaI', 0.13, 0.5], ['piernaD', -0.13, 0.12]];
  ok(casos.every(([p, x, y]) => en(x, y) === p), `cada punto en su parte (${casos.map(([, x, y]) => en(x, y)).join(', ')})`);
  ok(['', '', '', ''].join() === [en(0, 1.95), en(0.62, 1.2), en(0, 0.3), en(0.25, 0.62)].join(), 'encima de la cabeza, al lado, entre las piernas y entre la mano y el muslo no hay nadie');
  ok(['cabeza', 'cuerpo', 'cuerpo', 'brazo', 'brazo', 'pierna', 'pierna'].join() === casos.map(([p]) => K.zonaDe(p)).join(), 'cada parte con su daño: cabeza, cuerpo, brazo o pierna');
  const brazosDelante = enPx(X, PISO, U); for (const [i, x, y] of [[13, 0.24, 1.18], [15, 0.04, 1.25], [19, 0.0, 1.27], [14, -0.24, 1.18], [16, -0.04, 1.25], [20, 0.0, 1.27]]) { const [a, b] = pto(x, y); brazosDelante[i].x = a; brazosDelante[i].y = b; }
  ok((K.parteEn(K.partesDe(brazosDelante), ...pto(0, 1.25), 0) || {}).parte === 'torso', 'con el celular en las manos frente al pecho, el tiro al pecho sigue siendo al torso');
  const sin = enPx(X, PISO, U); sin[11].v = 0.1; ok(K.partesDe(sin) === null, 'sin ver los hombros no se inventa el cuerpo: se usa el marco');
  const cerca = enPx(X, PISO, U); for (const i of [23, 24, 25, 26, 27, 28]) cerca[i].v = 0; const qc = K.partesDe(cerca);
  ok(qc && (K.parteEn(qc, ...pto(0, 1.0), 0) || {}).parte === 'torso' && !qc.tramos.some((s) => s.parte.startsWith('pierna')), 'muy cerca, sin caderas a la vista, el torso sigue hacia abajo');
}
{ // lo que se vio con un soldado de casco y máscara: el modelo ponía el cuerpo entero en una pierna
  const { creible } = await import(raiz + 'deteccion/personas.js'), b = [{ x: X - 90, y: PISO - 1.78 * U, w: 180, h: 1.8 * U }];
  ok(creible(enPx(X, PISO, U), b, 1280), 'un cuerpo que cuadra con el marco de la persona se usa');
  ok(!creible(enPx(X + 20, PISO, U * 0.4), b, 1280), 'uno chiquito metido en una pierna, no');
  ok(!creible(enPx(X + 300, PISO, U), b, 1280), 'ni uno al lado de la persona');
  ok(creible(enPx(X, PISO, U), [], 1280), 'si en esa imagen no salió el marco, no hay con qué comparar y vale');
}
console.log('impactos pegados al cuerpo');
{
  const a = K.partesDe(enPx(X, PISO, U)), b = K.partesDe(enPx(X + 140, PISO + 30, U * 1.5)); let peor = 0;
  for (const [x, y] of [[0.05, 1.68], [0.06, 1.2], [-0.35, 1.06], [0.13, 0.3]]) { const k = K.parteEn(a, ...pto(x, y), 0.02), s = K.sitioDe(b, k.ancla); peor = Math.max(peor, Math.hypot(s.x - (X + 140 + x * U * 1.5), s.y - (PISO + 30 - y * U * 1.5)) / (U * 1.5)); }
  ok(peor < 0.05, `si se acerca y se mueve, la marca va con él (peor: ${(peor * 100).toFixed(1)} cm)`);
}
console.log('ángulos');
{
  const o = { W: 720, H: 1280, focal: 914, yaw: 0.2, pitch: -0.05, roll: 0 }, p = enPx(X, PISO, U), q = K.cuerpoAAngulos(p, o);
  const v = K.cuerpoAPantalla(q, { cx: 360, cy: 640, focal: 914, yaw: 0.2, pitch: -0.05 }, 0); ok(p.every((x, i) => Math.hypot(x.x - v[i].x, x.y - v[i].y) < 0.5), 'los puntos vuelven a la pantalla donde estaban');
  const g = K.cuerpoAPantalla(q, { cx: 360, cy: 640, focal: 914, yaw: 0.2 + 5 * D, pitch: -0.05 }, 0); ok(g[0].x < v[0].x - 60, 'si el celular gira, el cuerpo se corre con la imagen');
  const fuera = K.cuerpoAAngulos([{ x: 300, y: 1300, v: 0.9 }], o); ok(fuera[0].v === 0, 'lo que queda fuera de la imagen no cuenta');
  let s = q; for (let i = 0; i < 30; i++) s = K.suavizar(s, q.map((x) => ({ ...x, a: x.a + (i % 2 ? 1 : -1) * 0.006 })), 0); ok(Math.abs(s[0].a - q[0].a) < 0.0055, 'quita el temblor');
}

// ------------------------------------------------ ¿es él? Un cuarto en metros; cada celular ve rumbos y nada más
console.log('¿esa persona es la del otro celular?');
let semilla = 7; const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
const rumbo = (de, a) => Math.atan2(a.x - de.x, a.z - de.z), w = C.wrap;
/** Simula una pelea: cada 125 ms cada quien camina, ve y cuenta. ceros: el marco de cada celular; deriva rad/s. */
let CON = true; // con lo que cuentan los celulares
function pelea({ n = 2, colados = 1, seg = 60, deriva = 0, ruido = 0.03, ve = 65 * D }) {
  const J = [], X2 = []; for (let i = 0; i < n; i++) J.push({ x: Math.sin(i / n * 6.283) * 2, z: Math.cos(i / n * 6.283) * 2, tx: 0, tz: 0, cero: 0, W: new Map(), M: new Map() });
  for (let i = 0; i < colados; i++) X2.push({ x: 2.5 - i, z: 0.3 + i, tx: 0, tz: 0 });
  if (n === 2) { J[0].cero = rumbo(J[0], J[1]); J[1].cero = rumbo(J[1], J[0]); } // «¡Lo veo!»: cada uno puso su cero mirando al otro
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) J[i].W.set(j, K.nuevoTestigo(n === 2 ? 0 : Math.PI));
  const r = { dioAJugador: 0, dioAColado: 0, coladoVisto: 0, jugadorVisto: 0, cambiado: 0 };
  const camina = (p) => { const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz); if (d < 0.15) { p.tx = (azar() - 0.5) * 5; p.tz = (azar() - 0.5) * 5; } else { p.x += dx / d * 0.1; p.z += dz / d * 0.1; } };
  for (let t = 0; t < seg * 1000; t += 125) {
    J.concat(X2).forEach(camina);
    J.forEach((yo, i) => {
      yo.cero += deriva * (i % 2 ? 1 : -1) * 0.125;
      const mira = rumbo(yo, J[(i + 1 + Math.floor(t / 4000) % (n - 1)) % n]); // mira a un rival, y a los que estén por ahí
      yo.L = J.map((p, k) => ({ p, k })).filter((q) => q.k !== i).concat(X2.map((p) => ({ p, k: -1 }))).filter((q) => Math.abs(w(rumbo(yo, q.p) - mira)) < ve / 2)
        .map((q) => ({ k: q.k, a: w(rumbo(yo, q.p) - yo.cero + (azar() - 0.5) * 2 * ruido), e: 0, an: 0.15, al: 0.5, d: Math.hypot(q.p.x - yo.x, q.p.z - yo.z) * (1 + (azar() - 0.5) * 0.3) }));
    });
    J.forEach((yo, i) => {
      J.forEach((el, j) => { if (j !== i) K.oirTestigo(yo.W.get(j), el.L.map((p) => ({ a: p.a, d: p.d })), t); });
      if (yo.L.length === 1 && n === 2) K.ajustarTestigo(yo.W.get(1 - i), yo.L[0].a, t);
      const gente = []; J.forEach((el, j) => { if (j !== i) gente.push({ id: j, a: w(rumbo(yo, el) - yo.cero) }); });
      for (const { id, p } of C.asignarPersonas(yo.L.map((p) => ({ ...p })), gente, yo.M, t, CON ? (id, L, varios) => (varios ? L.map((p) => K.desvio(yo.W.get(id), p, t)) : K.quienEs(yo.W.get(id), L, t)) : null)) {
        if (p.k < 0) { r.coladoVisto++; if (id !== '') r.dioAColado++; } else { r.jugadorVisto++; if (id === p.k) r.dioAJugador++; else if (id !== '') r.cambiado++; }
      }
    });
  }
  return r;
}
const pc = (a, b) => (100 * a / Math.max(1, b));
{
  const solo = pelea({ colados: 0 }); ok(solo.dioAJugador === solo.jugadorVisto && solo.jugadorVisto > 500, `entre dos y solos, siempre es él (${solo.jugadorVisto} imágenes)`);
  const uno = pelea({ colados: 1, seg: 240 }); const bien = pc(uno.dioAJugador, uno.jugadorVisto), mal = pc(uno.dioAColado, uno.coladoVisto);
  ok(bien > 97, `con alguien que se atraviesa, el rival sigue siendo el rival el ${bien.toFixed(1)} % de las veces`);
  ok(mal < 45, `y al que pasa se le confunde el ${mal.toFixed(0)} % (antes, el 100 %)`);
  const drift = pelea({ colados: 1, seg: 240, deriva: 0.0015 }); ok(pc(drift.dioAJugador, drift.jugadorVisto) > 93, `con los giroscopios corriéndose unos 20° en 4 minutos, ${pc(drift.dioAJugador, drift.jugadorVisto).toFixed(1)} %`);
  // entre más, el peor caso: todos caminan sin parar en 5 x 5 m, se cruzan y cada celular cambia de rival cada 4 s
  for (const [n, colados, piso] of [[3, 0, 92], [5, 1, 66]]) {
    const p = pelea({ n, colados, seg: 240 }); CON = false; const antes = pelea({ n, colados, seg: 240 }); CON = true;
    const si = pc(p.dioAJugador, p.jugadorVisto), no = pc(antes.dioAJugador, antes.jugadorVisto);
    ok(si > piso && si > no + 20, `entre ${n} cruzándose todo el tiempo, cada uno es quien es el ${si.toFixed(0)} % (sin lo que cuentan los otros celulares, ${no.toFixed(0)} %)`);
  }
}
{
  const T = K.nuevoTestigo(0); ok(K.quienEs(T, [{ a: 1 }, { a: 2 }], 0).every((x) => x === 0), 'si el otro celular no dice nada (versión anterior o no me ve), nadie se descarta');
  K.oirTestigo(T, [{ a: 2.4, d: 3 }], 0); ok(K.quienEs(T, [{ a: 1 }, { a: 0 }], 10).every((x) => x === 0), 'si nada cuadra, tampoco');
  K.oirTestigo(T, [{ a: 0.02, d: 3 }], 0); ok(K.quienEs(T, [{ a: 1 }, { a: 0 }], 10).join() === '-1,1', 'si uno cuadra, ese es y el otro no');
  ok(K.quienEs(T, [{ a: 1 }, { a: 0 }], 900).every((x) => x === 0), 'y lo que dijo hace casi un segundo ya no vale');
  K.oirTestigo(T, [{ a: 0.05, d: 3 }], 1000); ok(K.quienEs(T, [{ a: 1 }], 1010).join() === '-1', 'si hace nada estaba claro cuál soy yo para él, a otra persona sola tampoco se le da');
  K.oirTestigo(T, [{ a: 0.05, d: 3 }], 6000); ok(K.quienEs(T, [{ a: 1 }], 6010).join() === '0', 'pero esa certeza se vence a los 4 s: nunca queda el rival sin poder darle');
}
console.log(process.exitCode ? '\nFALLÓ' : '\nTODO BIEN');
