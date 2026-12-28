// Guerra en el mismo cuarto con cámara y giroscopio (lo que tienen todos los Android): el tiro cuenta cuando la mira está
// sobre la persona que se ve, el marco la sigue y disparar donde no hay nadie no quita vidas.
// El fallo que cubre (27 dic 2026, dos celulares): a cada jugador se le daba un puesto fijo; el círculo se quedaba ahí,
// el tiro a la persona no contaba y el tiro al círculo vacío sí.
// Cada celular simulado tiene su cámara: ve a las personas donde de verdad están (cuarto-worker.mjs).
// Uso: node tests/juego/cuarto-vista.mjs [calc|duelo|cuerpo|tres|noVe]
import { Worker } from 'node:worker_threads';

const parte = process.argv[2] || '';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const raiz = new URL('../../www/js/', import.meta.url).href;
function lanzar(url) {
  const w = new Worker(new URL('./cuarto-worker.mjs', import.meta.url), { workerData: { url, W: 720, H: 1280 }, resourceLimits: { maxOldGenerationSizeMb: 512 } });
  let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { const f = pend.get(m.id); pend.delete(m.id); if (f) f(m.r); } }));
  w.on('error', (e) => { console.error('WORKER', e); process.exitCode = 1; });
  return { listo, w, cmd: (c, x) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage(Object.assign({ cmd: c, id }, x)); }) };
}
const estados = (P) => Promise.all(P.map((p) => p.cmd('estado')));
async function hasta(P, cond, ms) {
  const t0 = Date.now(); let st = await estados(P);
  while (!cond(st) && Date.now() - t0 < ms) { await espera(100); st = await estados(P); }
  return st;
}
let canal = 0;
async function sala(nombres, op) {
  const A = lanzar(`http://localhost:8080/?net=local&c=${++canal}`); await A.listo;
  const a = await A.cmd('crear', Object.assign({ nombre: nombres[0], max: nombres.length, vidas: 3, reglas: 'todos', radio: 2 }, op));
  const P = [A];
  for (const n of nombres.slice(1)) { const p = lanzar(`http://localhost:8080/?sala=${a.salaCodigo}&net=local`); await p.listo; await p.cmd('unirse', { nombre: n }); P.push(p); }
  const st = await hasta(P, (s) => s.every((x) => x.sala && x.sala.jugadores.length === nombres.length), 6000);
  return { P, ids: st.map((x) => x.myId) };
}
const sinErrores = (st) => { const e = st.flatMap((x) => x.errores || []); ok(!e.length, `sin errores ${e.slice(0, 2).join(' | ')}`); };
const cerrar = (P) => Promise.all(P.map((p) => p.w.terminate()));
/** Pone a cada persona donde está de verdad, en la cámara de todos. */
async function pararse(P, ids, sitios, op) {
  await Promise.all(P.map((p, i) => p.cmd('camara', { yo: sitios[i], op, gente: Object.fromEntries(ids.map((id, j) => [id, sitios[j]]).filter((x) => x[0] !== ids[i])) })));
}

// ================================================================ cálculos
async function calc() {
  const C = await import(raiz + 'modos/guerra-cuarto-calculo.js');
  const D = Math.PI / 180, W = 400, H = 800, focal = 400 / Math.tan(35 * D), o = { W, H, focal, yaw: 0, pitch: 0, roll: 0 };
  const caja = { x0: 170, y0: 250, x1: 230, y1: 530, score: 0.9 }, p = C.personaDeCaja(caja, o);
  const ver = (yaw, pitch, f = focal) => C.cajaDePersona(p, { cx: W / 2, cy: H / 2, focal: f, yaw, pitch, edad: 0 });
  const b = ver(0, 0);
  ok(Math.abs(b.x0 - 170) < 0.5 && Math.abs(b.y1 - 530) < 0.5, 'la caja vuelve a la pantalla donde estaba');
  const g = ver(5 * D, 0);
  ok(Math.abs((g.x0 + g.x1) / 2 - (200 - focal * Math.tan(5 * D))) < 1, `si el celular gira 5° a la derecha, el marco se corre a la izquierda con la imagen (${Math.round((g.x0 + g.x1) / 2)} px)`);
  const z = ver(0, 0, focal * 1.6);
  ok(Math.abs((z.x1 - z.x0) / 60 - 1.6) < 0.01, 'y crece con el zoom de apuntar');
  ok(Math.abs(p.d - 1.68 * focal / 280) < 0.01, `distancia por la estatura: ${p.d.toFixed(1)} m`);
  ok(C.zonaEnCaja(b, 200, 265) === 'cabeza' && C.zonaEnCaja(b, 200, 340) === 'cuerpo' && C.zonaEnCaja(b, 200, 500) === 'pierna', 'cabeza, cuerpo y pierna según la altura dentro del marco');
  ok(C.zonaEnCaja(b, 250, 340) === '' && C.zonaEnCaja(b, 200, 230) === '' && C.zonaEnCaja(b, 174, 256) === '', 'al lado, encima y en la esquina junto a la cabeza no hay nadie');
  const inclinado = C.personaDeCaja({ x0: 270, y0: 260, x1: 330, y1: 540 }, { ...o, roll: 0 }), rl = C.personaDeCaja({ x0: 270, y0: 260, x1: 330, y1: 540 }, { ...o, roll: 10 * D });
  ok(Math.abs(inclinado.e) < 1e-9 && rl.e > 0.01, 'con el celular inclinado se endereza');
  const cerca = C.personaDeCaja({ x0: 40, y0: 0, x1: 360, y1: 800 }, o);
  ok(cerca.d < 1.4 && C.zonaEnCaja(C.cajaDePersona(cerca, { cx: 200, cy: 400, focal, yaw: 0, pitch: 0, edad: 0 }), 200, 60) === 'cuerpo', 'muy cerca, sin cabeza ni pies a la vista, es cuerpo');
  // identidad entre varios
  const M = new Map(), en = (a, d = 3) => ({ a: a * D, e: 0, an: 0.17, al: 0.56, d });
  const gente = [{ id: 'x', a: -30 * D }, { id: 'y', a: 30 * D }];
  C.asignarPersonas([en(28), en(-33)], gente, M, 0);
  ok(Math.abs(M.get('x').a + 33 * D) < 1e-9 && Math.abs(M.get('y').a - 28 * D) < 1e-9, 'entre varios, cada uno empieza por su lugar');
  for (let i = 1; i <= 40; i++) C.asignarPersonas([en(28), en(-33 + i * 1.2)], gente, M, i * 125);
  ok(Math.abs(M.get('x').a - 15 * D) < 0.01 && Math.abs(M.get('y').a - 28 * D) < 0.01, 'y se le sigue aunque se vaya lejos de su lugar');
  const uno = C.asignarPersonas([en(80), en(-100)], [{ id: 'r', a: 0 }], new Map(), 0);
  ok(uno.length === 2 && uno.every((q) => q.id === 'r'), 'entre dos no importa el lugar: la persona que se ve es el rival');
  ok(C.asignarPersonas([en(0), en(20), en(40)], gente, new Map(), 0).filter((q) => !q.id).length === 1, 'si hay más gente que jugadores, a la que sobra no se le puede dar');
}

// ================================================================ dos celulares
async function duelo() {
  const { P, ids } = await sala(['Brian', 'Leo']); const [A, B] = P;
  await pararse(P, ids, [{ x: 0, z: 0 }, { x: 0.4, z: 3 }]);
  await A.cmd('js', { js: "(await imp('escenarios.js')).elegir('niebla'); return 1;" }); // un lugar dibujado taparía a la persona
  await A.cmd('empezar');
  await hasta(P, (s) => s.every((x) => x.cuarto), 5000);
  for (const p of P) await p.cmd('entendido');
  let st = await hasta(P, (s) => s.every((x) => x.cu.fase === 'ver' && x.cu.ve === 'si'), 4000);
  ok(st.every((x) => x.cu.fase === 'ver' && x.cu.ve === 'si'), `antes de pelear, cada celular busca al otro (${st.map((x) => x.cu.fase + ' ' + x.cu.ve).join(', ')})`);
  const lugar = await A.cmd('js', { js: "const E = await imp('escenarios.js'); return { id: E.idActual(), cam: E.verCamara() };" });
  ok(lugar.id === 'casa' && lugar.cam, `aunque tuviera elegido Niebla, se ve la cámara (${lugar.id})`);
  await A.cmd('rumbo', { a: 2.5, ms: 4300 });
  let r = await A.cmd('loVeo');
  ok(!r.ok && r.cu.fase === 'ver', 'sin nadie en la imagen no se puede dar por visto');
  await A.cmd('mirar', { a: ids[1] }); await B.cmd('mirar', { a: ids[0] });
  st = await estados(P);
  ok(/data-cu="veo"/.test(st[0].cu.panel) && /data-cu="veo"/.test(st[1].cu.panel), 'al ver al otro sale el botón «¡Lo veo!»');
  await A.cmd('loVeo'); await B.cmd('loVeo');
  st = await hasta(P, (s) => s.every((x) => x.cu.fase === 'juego'), 3000);
  ok(st.every((x) => x.cu.fase === 'juego' && x.cu.empezo), 'los dos se vieron: empieza, sin marca, pared ni puestos');
  await espera(3200); // escudo de salida

  // ---- la persona que se ve
  r = await A.cmd('mirar', { a: ids[1] }); await A.cmd('tiro');
  st = await hasta(P, (s) => s[1].hp < 100, 1500);
  ok(st[1].hp < 100, `el tiro a la persona cuenta (vida de Leo ${st[1].hp})`);
  await B.cmd('curar');
  // ---- se mueve de donde empezó: antes el círculo se quedaba y el tiro no contaba
  const sitios = [{ x: 0, z: 0 }, { x: 2.2, z: 2.4 }];
  await pararse(P, ids, sitios);
  await A.cmd('mirar', { a: ids[1] }); await A.cmd('tiro');
  st = await hasta(P, (s) => s[1].hp < 100, 1500);
  ok(st[1].hp < 100, `Leo caminó 2 m: el tiro a la persona sigue contando (vida ${st[1].hp})`);
  await B.cmd('curar');
  // ---- el puesto donde empezó y el que le había repartido la sala, vacíos
  for (const [x, z, donde] of [[0.4, 3, 'donde estaba antes'], [st[1].cu.lugar[0], st[1].cu.lugar[1], 'el puesto que le daba la sala']]) {
    await A.cmd('js', { js: `const q = Math.atan2(${x} - cuarto.yo.x, ${z} - cuarto.yo.z || 0.001); aim.dragYaw += q - aim.yaw; aim.dragPitch = 0; await espera(900); return 1;` });
    r = await A.cmd('tiro'); await espera(300);
    st = await estados(P);
    ok(st[1].hp === 100, `disparo a ${donde}, sin nadie ahí: no quita vida (Leo ${st[1].hp})`);
  }
  for (const [op, txt] of [[{ extra: 12 }, 'a un lado de la persona'], [{ arriba: 16 }, 'por encima de la cabeza']]) {
    await A.cmd('mirar', Object.assign({ a: ids[1] }, op)); await A.cmd('tiro');
    st = await estados(P);
    ok(st[1].hp === 100, `${txt}: no da (Leo ${st[1].hp})`);
  }
  // ---- cabeza y pierna
  const dano = {};
  for (const [z, alto] of [['cabeza', 1.62], ['cuerpo', 1.15], ['pierna', 0.4]]) {
    await B.cmd('curar'); await A.cmd('mirar', { a: ids[1], alto }); await A.cmd('tiro');
    st = await hasta(P, (s) => s[1].hp < 100, 1200); dano[z] = 100 - st[1].hp;
  }
  ok(dano.cabeza > dano.cuerpo * 1.5 && dano.cuerpo > dano.pierna && dano.pierna > 0, `cabeza ${dano.cabeza.toFixed(0)}, cuerpo ${dano.cuerpo.toFixed(0)}, pierna ${dano.pierna.toFixed(0)}`);
  await B.cmd('curar');
  // ---- el marco sigue a quien camina, también entre una imagen y otra y con el celular girando
  const sigue = await A.cmd('js', { js: `const p = cuarto.gente['${ids[1]}']; cuarto.ruido = 0.06; let peor = 0, n = 0, sin = 0; const L = []; const F = 640 / Math.tan(35 * Math.PI / 180);
    const W = await imp('world.js');
    for (let i = 0; i < 90; i++) { p.x -= 0.02; aim.dragYaw += Math.sin(i / 9) * 0.012 - 0.0065; await espera(25);
      const c = Cu.enPantalla()[0]; if (!c) { sin++; continue; }
      const real = W.cam.cx + W.cam.focal * Math.tan(Math.atan2(p.x - cuarto.yo.x, p.z - cuarto.yo.z) - aim.yaw), an = c.b.x1 - c.b.x0;
      if (i > 12) { L.push(+(((c.b.x0 + c.b.x1) / 2 - real) / an).toFixed(2)); peor = Math.max(peor, Math.abs(L[L.length - 1])); n++; } }
    cuarto.ruido = 0; return { peor, n, sin, L, ms: Det.det.ciclo };` });
  if (process.env.VER) console.log(JSON.stringify(sigue));
  ok(sigue.n > 60 && sigue.sin < 8 && sigue.peor < 0.5, `caminando y con el celular girando, el marco no se le despega (peor: ${(sigue.peor * 100).toFixed(0)} % de su ancho)`);
  // ---- no se le ve: nada en pantalla
  await A.cmd('js', { js: 'cuarto.ciego = true; await espera(1500); return 1;' });
  r = await A.cmd('mirar', { a: ids[1] });
  ok(r.marcos.length === 0, 'si la cámara deja de verlo, el marco se va: no queda un blanco fijo');
  await A.cmd('tiro'); st = await estados(P);
  ok(st[1].hp === 100, 'y dispararle a ciegas no cuenta');
  // ---- una versión anterior dispara al puesto fijo: el herido no lo acepta
  await A.cmd('hitFalso', { objetivo: ids[1], cf: { x: 0, z: -2, h: 1.35, a: 0, p: 0, tol: 0.2 } });
  st = await estados(P);
  ok(st[1].hp === 100, 'el tiro al puesto fijo de una versión anterior tampoco quita vida');
  // ---- granada: hiere donde se le vio, no en el puesto fijo
  await A.cmd('js', { js: 'cuarto.ciego = false; return 1;' });
  await pararse(P, ids, [{ x: 0, z: 0 }, { x: 2.4, z: 1.2 }]); await A.cmd('mirar', { a: ids[1], ms: 700 }); await B.cmd('curar');
  const g = await A.cmd('js', { js: `const f = Co.coop.jugadores.get('${ids[1]}'), a = Vs.v.yo; return { x: f.x - a.x, z: f.z - a.z, a: Math.atan2(f.x - a.x, f.z - a.z) - (aim.yaw + a.off), d: Math.hypot(f.x - a.x, f.z - a.z), u: Cu.ubicado(f) };` });
  ok(g.u && Math.abs(g.a) < 0.08 && Math.abs(g.d - 2.68) < 0.5, `la granada y la flecha del borde usan dónde se le vio (a ${g.d.toFixed(1)} m, de verdad 2,7)`);
  sinErrores(st);
  await cerrar(P);
}

// ================================================================ el cuerpo por partes y alguien que se atraviesa
async function cuerpo() {
  const { P, ids } = await sala(['Brian', 'Leo']); const [A, B] = P, op = { conCuerpo: true };
  await pararse(P, ids, [{ x: 0, z: 0 }, { x: 0, z: 2.6 }], op);
  await A.cmd('empezar'); await hasta(P, (s) => s.every((x) => x.cuarto), 5000);
  for (const p of P) await p.cmd('entendido');
  await hasta(P, (s) => s.every((x) => x.cu.ve === 'si'), 4000);
  await A.cmd('mirar', { a: ids[1] }); await B.cmd('mirar', { a: ids[0] });
  await A.cmd('loVeo'); await B.cmd('loVeo');
  let st = await hasta(P, (s) => s.every((x) => x.cu.fase === 'juego'), 3000);
  await espera(3200);
  st = await hasta(P, (s) => s[0].cuerpo.estado === 'listo' && s[0].marcos[0] && s[0].marcos[0].partes, 3000);
  ok(st[0].cuerpo.estado === 'listo' && st[0].marcos[0].partes, `el celular ubica las partes del cuerpo del rival (${st[0].cuerpo.analizados} imágenes)`);
  const dano = {}, zona = {};
  for (const [z, alto, lateral] of [['cabeza', 1.64, 0], ['torso', 1.2, 0], ['brazo', 1.12, 0.345], ['pierna', 0.5, 0.13], ['hueco', 1.64, 0.24], ['al lado', 1.2, 0.7]]) {
    await B.cmd('curar'); await B.cmd('js', { js: "Vs.v.ultimaZona = ''; return 1;" }); await A.cmd('mirar', { a: ids[1], alto, lateral, ms: 600 }); await A.cmd('tiro');
    st = await hasta(P, (s) => s[1].hp < 100, 700); dano[z] = Math.round(100 - st[1].hp); zona[z] = st[1].zona;
  }
  ok(zona.cabeza === 'cabeza' && zona.torso === 'cuerpo' && zona.brazo === 'brazo' && zona.pierna === 'pierna', `cada tiro en su parte (${JSON.stringify(zona)})`);
  ok(dano.cabeza > dano.torso && dano.torso > dano.brazo && dano.brazo > 0 && dano.pierna > 0, `cabeza ${dano.cabeza}, torso ${dano.torso}, brazo ${dano.brazo}, pierna ${dano.pierna}`);
  ok(dano.hueco === 0 && dano['al lado'] === 0, 'al lado de la cabeza y al lado del cuerpo no da');
  const arm = await A.cmd('js', { js: `const M = await imp('guerra/armadura.js'); return !!M.estado('${ids[1]}');` });
  ok(arm, 'la armadura del rival guarda dónde le pegaron');
  // una versión anterior no conoce los brazos: le llegan como cuerpo; y una zona inventada no quita nada
  await B.cmd('curar'); await A.cmd('mirar', { a: ids[1], alto: 1.12, lateral: 0.345, ms: 600 }); let r = await A.cmd('tiro');
  ok(r.ultimoRayo.zn === 'cuerpo' && /^brazo/.test(r.ultimoRayo.pa), 'a una versión anterior el brazo le llega como cuerpo');
  await B.cmd('curar'); await A.cmd('hitFalso', { objetivo: ids[1], cf: { vi: 1, zn: 'alma', pa: 'corazon' } }); st = await estados(P);
  ok(st[1].hp === 100, 'una parte inventada no quita vida');

  // ---- pasa alguien que no juega, más cerca que Leo y al lado
  await B.cmd('mirar', { a: ids[0] });
  await A.cmd('js', { js: "cuarto.gente.vecina = { x: 1.15, z: 1.9 }; return 1;" }); await A.cmd('mirar', { a: ids[1], extra: 10, ms: 900 });
  st = await estados(P); const m = st[0].marcos;
  ok(m.length === 2 && m.filter((x) => x.id === ids[1]).length === 1 && m.some((x) => !x.id), `con otra persona en la imagen, solo una es Leo (${m.map((x) => x.id || 'nadie').join(', ')})`);
  await B.cmd('curar'); await A.cmd('mirar', { a: 'vecina', ms: 500 }); await A.cmd('tiro'); st = await estados(P);
  ok(st[1].hp === 100, `dispararle a quien pasa no le quita vida a Leo (${st[1].hp})`);
  await A.cmd('mirar', { a: ids[1], ms: 500 }); await A.cmd('tiro'); st = await hasta(P, (s) => s[1].hp < 100, 1200);
  ok(st[1].hp < 100, `y a Leo se le sigue dando (${st[1].hp})`);
  await A.cmd('js', { js: 'delete cuarto.gente.vecina; return 1;' });

  // ---- el modelo se confunde de cuerpo: manda el marco, y cuando vuelve a cuadrar se usa otra vez
  await A.cmd('js', { js: 'cuarto.chueco = true; return 1;' }); await A.cmd('mirar', { a: ids[1], ms: 1600 }); await B.cmd('curar'); await A.cmd('tiro'); st = await hasta(P, (s) => s[1].hp < 100, 1200);
  ok(!st[0].marcos[0].partes && st[1].hp < 100, `si las partes no cuadran con la persona no se usan, y el tiro cuenta con el marco (${st[1].hp})`);
  await A.cmd('js', { js: 'cuarto.chueco = false; return 1;' }); st = await hasta(P, (s) => s[0].marcos[0] && s[0].marcos[0].partes, 3000);
  ok(st[0].marcos[0].partes, 'y apenas vuelven a cuadrar, se usan');

  // ---- un celular lento: se apaga solo lo del cuerpo y se sigue con el marco
  await A.cmd('js', { js: 'cuarto.msC = 420; return 1;' }); await A.cmd('mirar', { a: ids[1] });
  st = await hasta(P, (s) => s[0].cuerpo.estado === 'lento', 9000);
  ok(st[0].cuerpo.estado === 'lento' && st[0].cu.ve === 'si', `si el celular no puede con el cuerpo, lo apaga y sigue jugando (${st[0].cuerpo.estado}, ve: ${st[0].cu.ve})`);
  await espera(900); await B.cmd('curar'); await A.cmd('mirar', { a: ids[1] }); await A.cmd('tiro'); st = await hasta(P, (s) => s[1].hp < 100, 1200);
  ok(st[1].hp < 100 && !st[0].marcos[0].partes, `y el tiro cuenta con el marco de siempre (${st[1].hp})`);
  sinErrores(st);
  await cerrar(P);
}

// ================================================================ tres
async function tres() {
  const { P, ids } = await sala(['Brian', 'Ana', 'Caro']); const [A, B, C] = P;
  // en la marca se ven unos a otros de cerca; luego cada uno va a su lugar
  await pararse(P, ids, [{ x: 0, z: 0 }, { x: 1, z: 1.5 }, { x: -1, z: 1.5 }]);
  await A.cmd('empezar');
  await hasta(P, (s) => s.every((x) => x.cuarto), 5000);
  for (const p of P) await p.cmd('entendido');
  await hasta(P, (s) => s.every((x) => x.cu.ve === 'si'), 4000);
  await A.cmd('mirar', { a: ids[1] }); await B.cmd('mirar', { a: ids[0] }); await C.cmd('mirar', { a: ids[0] });
  for (const p of P) { await p.cmd('loVeo'); await p.cmd('rumbo', { a: 0, ms: 0 }); }
  let st = await estados(P);
  ok(st.every((x) => x.cu.fase === 'sinc'), `entre tres sí hay que decir quién es quién: Sincronizar (${st.map((x) => x.cu.fase).join(', ')})`);
  for (const p of P) await p.cmd('sincronizar', { yaw: 0 });
  st = await estados(P);
  const S = st.map((x) => ({ x: x.cu.lugar[0], z: x.cu.lugar[1] }));
  await pararse(P, ids, S);
  for (const p of P) await p.cmd('lugar');
  await hasta(P, (s) => s.every((x) => x.cu.fase === 'juego'), 3000);
  await espera(3200);
  await A.cmd('mirar', { a: ids[1] }); await A.cmd('mirar', { a: ids[2] });
  await A.cmd('tiro'); st = await hasta(P, (s) => s[2].hp < 100, 1500);
  ok(st[2].hp < 100 && st[1].hp === 100, `le apunta a Caro y le da a Caro (Ana ${st[1].hp}, Caro ${st[2].hp})`);
  await C.cmd('curar');
  // Ana y Caro se cruzan y cambian de lado, a la vista de Brian
  await A.cmd('js', { js: `const a = cuarto.gente['${ids[1]}'], c = cuarto.gente['${ids[2]}'], A = { ...a }, C = { ...c }; c.z -= 0.8;
    aim.dragYaw += Math.atan2((a.x + c.x) / 2 - cuarto.yo.x, (a.z + c.z) / 2 - cuarto.yo.z) - aim.yaw; aim.dragPitch = 0; await espera(400);
    for (let i = 1; i <= 60; i++) { const k = i / 60; a.x = A.x + (C.x - A.x) * k; c.x = C.x + (A.x - C.x) * k; await espera(30); } return 1;` });
  await A.cmd('mirar', { a: ids[1] }); await A.cmd('tiro');
  st = await hasta(P, (s) => s[1].hp < 100 || s[2].hp < 100, 1500);
  ok(st[1].hp < 100 && st[2].hp === 100, `se cruzaron caminando y no los confunde: le apunta a Ana y le da a Ana (Ana ${st[1].hp}, Caro ${st[2].hp})`);
  sinErrores(st);
  await cerrar(P);
}

// ================================================================ un celular que no puede
async function noVe() {
  const { P, ids } = await sala(['Brian', 'Leo']); const [A, B] = P;
  await A.cmd('camara', { yo: { x: 0, z: 0 }, gente: { [ids[1]]: { x: 0, z: 3 } } }); // Leo no dio permiso de cámara
  await A.cmd('empezar');
  await hasta(P, (s) => s.every((x) => x.cuarto), 5000);
  for (const p of P) await p.cmd('entendido');
  let st = await hasta(P, (s) => s[1].cu.ve === 'no' && /Leo/.test(s[0].cu.panel) && /data-cu="lejos"/.test(s[0].cu.panel), 4000);
  ok(st[1].cu.ve === 'no' && st[1].cu.razon === 'camara' && /cámara está apagada/.test(st[1].cu.panel), 'sin cámara lo dice claro, con el botón para activarla');
  ok(/data-cu="lejos"/.test(st[1].cu.panel) && /data-cu="otra"/.test(st[1].cu.panel), 'y ofrece jugar A distancia');
  ok(/Leo/.test(st[0].cu.panel), 'quien creó la sala ve de quién es el celular que no puede');
  ok(st[1].marcos.length === 0, 'sin blanco fijo');
  await B.cmd('lejos');
  st = await hasta(P, (s) => s[0].cu.pideLejos === 'Leo', 1500);
  ok(st[0].cu.pideLejos === 'Leo' && !st[1].ok, 'Leo lo pide y le llega a Brian');
  const r = await A.cmd('lejos');
  st = await hasta(P, (s) => s.every((x) => x.estado === 'juego' && !x.cuarto), 5000);
  ok(r.ok && st.every((x) => x.estado === 'juego' && !x.cuarto && x.modo && x.vidas === 3), `los dos pasan a la arena, con las mismas vidas (${st.map((x) => x.modo + ' ' + x.vidas).join(', ')})`);
  await espera(6500);
  await A.cmd('js', { js: `const f = Co.coop.jugadores.get('${ids[1]}'); aim.dragYaw += Math.atan2(f.x - Vs.v.yo.x, f.z - Vs.v.yo.z) - Vs.v.yo.off - aim.yaw; aim.dragPitch = Math.atan2(1.1 - 1.6, Math.hypot(f.x - Vs.v.yo.x, f.z - Vs.v.yo.z)); return 1;` });
  await A.cmd('tiro');
  st = await hasta(P, (s) => s[1].hp < 100, 1500);
  ok(st[1].hp < 100, `y ahí el tiro al soldado cuenta (vida de Leo ${st[1].hp})`);
  // en plena pelea se cae la cámara
  sinErrores(st);
  await cerrar(P);

  const Q = await sala(['Brian', 'Leo']);
  await pararse(Q.P, Q.ids, [{ x: 0, z: 0 }, { x: 0, z: 3 }]);
  await Q.P[0].cmd('empezar'); await hasta(Q.P, (s) => s.every((x) => x.cuarto), 5000);
  for (const p of Q.P) await p.cmd('entendido');
  await hasta(Q.P, (s) => s.every((x) => x.cu.ve === 'si'), 4000);
  await Q.P[0].cmd('mirar', { a: Q.ids[1] }); await Q.P[1].cmd('mirar', { a: Q.ids[0] });
  for (const p of Q.P) await p.cmd('loVeo');
  await hasta(Q.P, (s) => s.every((x) => x.cu.fase === 'juego'), 3000);
  await Q.P[0].cmd('js', { js: "Det.ponerFabrica(() => ({ detectar: async () => { throw new Error('roto'); } })); Det.desactivar(); return 1;" });
  st = await hasta(Q.P, (s) => s[0].cu.ve === 'no' && /data-cu="lejos"/.test(s[0].cu.panel), 9000);
  if (process.env.VER) console.log(st[0].cu.ve, st[0].cu.razon, st[0].cu.fase, st[0].cu.panel);
  ok(st[0].cu.razon === 'motor' && /data-cu="otra"/.test(st[0].cu.panel) && /data-cu="lejos"/.test(st[0].cu.panel) && !st[0].marcos.length, 'si falla en plena pelea, se dice (no parece que «no hay nadie») y quedan las dos salidas');
  sinErrores(st);
  await cerrar(Q.P);
}

const T = { calc, duelo, cuerpo, tres, noVe };
for (const k in T) if (!parte || parte === k) { console.log(k); await T[k](); }
console.log(process.exitCode ? '\nFALLÓ' : '\nTODO BIEN');
process.exit(process.exitCode || 0);
