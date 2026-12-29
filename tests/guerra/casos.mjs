// Casos de Guerra que se rompían: granadas (pared de la cámara, moverse o pausar con una en el aire, la del que cae),
// protección al reaparecer en pausa, primer tiro al reaparecer, baja mal atribuida, puntos del equipo cuando alguien
// se va, tabla final si se va el anfitrión y el panel del cuarto en la pantalla final.
// Uso: node tests/guerra/casos.mjs [palabra]
import { ok, espera, hasta, todos, sala, empezar, aLaSala, sinErrores, fin } from './sala-worker.mjs';

const filtro = process.argv[2] || '';
const casos = [];
const caso = (n, fn) => casos.push([n, fn]);
const quieto = 'bot.on = false; V.mover(0); v.yo.invulT = 0; Cb.curarTodo(); G.hp = 100; ';
const poner = (x, z) => `v.yo.x = ${x}; v.yo.z = ${z}; `;
/** Deja a todos sin protección, sanos y quietos en sus sitios [[x, z], …]. */
async function listos(P, sitios) { for (let i = 0; i < P.length; i++) await P[i].js(quieto + poner(...sitios[i]) + 'return 1;'); await espera(400); }
const mirarA = (id) => `apuntar(coop.jugadores.get('${id}') || { x: 0, z: 0 }, 1.6); g.avanzar(0.001); `;
const HIT = (id, arma = 'pistola', d = 27) => `Co.enviarA('${id}', { t: 'hit', d: ${d}, h: 0, z: 'cuerpo', w: '${arma}' }); `;

const P = await sala(3);
const [A, B, C] = P;
const ids = await todos(P, 'return coop.myId;');

caso('granada con cámara', async () => {
  await empezar(P, { modo: 'todos', vidas: 0, tiempo: 300 });
  const caida = async (camara) => {
    await listos(P, [[0, -6], [0, 6], [12, 0]]);
    return A.js(`const { salud } = await imp('camera.js'); salud.virtual = false; camara.activa = ${camara}; g.avanzar(0.02); g.avanzar(0.02);
      ${mirarA(ids[1])} Gr.inv.granadas = 2; Gr.lanzarRapido(); const o = Gr.objetos.find((x) => x.vivo && x.tipo === 'granada'); let p = [0, 0];
      while (o.vivo) { p = V.aArena(o.x, o.z); await espera(5); } const Z = await imp('enemies.js'); return { p, sala: Z.mundo.sala, d: Math.hypot(p[0] - v.yo.x, p[1] - v.yo.z) };`);
  };
  const sin = await caida(false), con = await caida(true);
  await A.js('camara.activa = false; return 1;');
  ok(con.sala && !sin.sala && con.d > 6.5 && Math.abs(con.d - sin.d) < 0.6, `con la cámara encendida la granada llega igual de lejos que sin ella (${con.d.toFixed(1)} m y ${sin.d.toFixed(1)} m): no choca con las paredes de la casa de quien la lanza`);
});

caso('granada y moverse', async () => {
  await empezar(P, { modo: 'todos', vidas: 0 });
  await listos(P, [[0, -6], [0, 5.9], [12, 0]]);
  const seguir = `const o = Gr.objetos.find((x) => x.vivo && x.tipo === 'granada'); let p = null; while (o && o.vivo) { p = V.aArena(o.x, o.z); await espera(5); } return p;`;
  const [pa, pb] = await Promise.all([
    A.js(`${mirarA(ids[1])} Gr.inv.granadas = 2; Gr.lanzarRapido(); V.mover(1); setTimeout(() => V.mover(0), 1900); ${seguir}`),
    B.js(`for (let i = 0; i < 100 && !Gr.activas(); i++) await espera(5); ${seguir}`),
  ]);
  await espera(150);
  const hp = await B.js('return Math.round(G.hp);');
  ok(pa && pb && Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < 0.7, `quien la lanza se mueve de lado: la granada explota en el mismo sitio en los dos celulares (${pa && pa.map((x) => x.toFixed(1))} y ${pb && pb.map((x) => x.toFixed(1))})`);
  ok(hp < 60, `y le da al que estaba ahí (vida ${hp})`);
});

caso('granada en pausa', async () => {
  await empezar(P, { modo: 'todos', vidas: 0 });
  await listos(P, [[0, -6], [0, 5.9], [12, 0]]);
  await A.js(`${mirarA(ids[1])} Gr.inv.granadas = 2; Gr.lanzarRapido(); g.pausar(); return 1;`);
  const t0 = Date.now();
  const da = await hasta(B, 'G.hp < 80', 2800);
  ok(da, `lanza y pausa: la granada explota a tiempo para los demás (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  await A.js('g.seguir(); return 1;');
  await listos(P, [[0, -6], [0, 5.9], [12, 0]]);
  await A.js(`${mirarA(ids[1])} Gr.inv.granadas = 2; Gr.lanzarRapido(); c.detener(true); return 1;`); // se va a otra app: sin cuadros
  await espera(4300);
  await A.js('c.detener(false); return 1;');
  await espera(2600);
  const hp = await B.js('return Math.round(G.hp);');
  ok(hp === 100, `lanza y se va a otra app: al volver, la granada vieja no hiere a nadie (vida ${hp})`);
});

caso('granada del que cae', async () => {
  await empezar(P, { modo: 'todos', vidas: 1 });
  await listos(P, [[12, 0], [0, 5.9], [0, -6]]);
  await C.js(`${mirarA(ids[1])} Gr.inv.granadas = 2; Gr.lanzarRapido(); return 1;`);
  await espera(150);
  for (let i = 0; i < 4; i++) await A.js(HIT(ids[2]) + 'return 1;');
  ok(await hasta(C, 'v.yo.eliminado', 1000), 'el que lanzó la granada pierde su última vida con ella en el aire');
  await hasta(B, 'G.hp < 80', 2600);
  const r = await B.js(`return { hp: Math.round(G.hp), m: v.yo.muertes };`);
  ok(r.hp < 80, `y la granada le da a quien tenía al lado (vida ${r.hp})`);
});

caso('granadas ajenas', async () => {
  await empezar(P, { modo: 'todos', vidas: 0 });
  await listos(P, [[0, -6], [0, 5.9], [12, 0]]);
  await A.js(`${mirarA(ids[1])} Gr.inv.granadas = 2; Gr.lanzarRapido(); return 1;`);
  const lluvia = `for (let i = 0; i < 7; i++) Co.enviar({ t: 'gr', k: 'granada', x: 12, y: 0, z: 12, vx: 0, vy: 0, vz: 0, f: 2 }); return 1;`;
  await B.js(lluvia); await C.js(lluvia);
  ok(await hasta(B, 'G.hp < 80', 2800), 'aunque lluevan granadas de los demás, la mía no desaparece: explota y hiere');
});

caso('protección', async () => {
  for (const [n, js] of [['en pausa', 'g.pausar();'], ['con otra app encima (sin cuadros)', 'c.detener(true);']]) {
    await empezar(P, { modo: 'todos', vidas: 0 });
    await B.js(js + 'return 1;');
    await A.js(HIT(ids[1]) + 'return 1;'); await espera(80);
    const antes = await B.js('return G.hp;');
    await espera(1900);
    await A.js(HIT(ids[1]) + 'return 1;'); await espera(80);
    const r = await B.js('return { hp: G.hp, i: v.yo.invulT };');
    ok(antes === 100 && r.hp < 100, `recién salido y ${n}: la protección dura 1,6 s, no hasta que vuelva (vida ${antes}, luego ${r.hp})`);
    await B.js('c.detener(false); g.seguir(); return 1;');
    await aLaSala(P);
  }
});

caso('primer tiro al reaparecer', async () => {
  await empezar(P, { modo: 'todos', vidas: 0 });
  let n = 0;
  for (let i = 0; i < 4; i++) {
    await A.js(quieto + 'return 1;'); await B.js(quieto + 'return 1;');
    for (let k = 0; k < 4; k++) await A.js(HIT(ids[1]) + 'return 1;');
    await hasta(B, '!v.yo.vivo', 1000);
    await espera(700);
    await B.js(`while (!v.yo.vivo) await espera(1); ${HIT('host')} return 1;`);
    await espera(60);
    if (await A.js('return G.hp < 100;')) n++;
  }
  ok(n === 4, `el tiro que sale justo al reaparecer cuenta (${n} de 4)`);
});

caso('baja mal atribuida', async () => {
  await empezar(P, { modo: 'todos', vidas: 0 });
  await todos(P, quieto + 'return 1;');
  for (let k = 0; k < 4; k++) await A.js(HIT(ids[1]) + 'return 1;');
  await hasta(B, 'v.yo.muertes === 1', 1000); await hasta(B, 'v.yo.vivo', 5000);
  await B.js(`v.yo.invulT = 0; Cb.C.invulT = 0; G.hp = 5; Gr.colocar('granada', 0.3, 0.3, 0.1); return 1;`);
  await hasta(B, 'v.yo.muertes === 2', 1500); await espera(100);
  const r = await todos(P, `return marcador().find((x) => x[0] === 'host')[1];`);
  ok(r.every((x) => x === 1), `vuelve y se elimina con su propia granada: no le suma otra baja a quien lo eliminó en la vida anterior (${r})`);
});

caso('anfitrión se va', async () => {
  const Q = await sala(3), [A2, B2, C2] = Q;
  await empezar(Q, { modo: 'todos', vidas: 0 });
  await todos(Q, quieto + 'return 1;');
  for (let k = 0; k < 4; k++) await B2.js(HIT('j2') + 'return 1;');
  await hasta(A2, `marcador().some((x) => x[1] === 1)`, 1500);
  await A2.js('Co.cerrar(); return 1;');
  await Promise.all([B2, C2].map((p) => hasta(p, `G.estado === 'fin'`, 3000)));
  const r = await todos([B2, C2], `const f = G.modo.fin(); return { t: f.titulo, tabla: f.tabla.map((x) => x.nombre + ' ' + x.frags + '/' + x.muertes).join(', ') };`);
  ok(r.every((x) => x.t === 'fin.anfitrionSalio' && x.tabla === 'J1 1/0, J0 0/0, J2 0/1' || x.tabla === 'J1 1/0, J0 0/0, J2 0/1'), `el anfitrión se va: la tabla final muestra a todos con lo que llevaban (${r.map((x) => x.tabla).join(' | ')})`);
  for (const p of Q) await p.w.terminate();
});

caso('equipo incompleto', async () => {
  const Q = await sala(5); // equipo azul: J0, J2, J4; rojo: J1, J3
  await empezar(Q, { modo: 'equipos', vidas: 0 });
  await todos(Q, quieto + 'return 1;');
  for (let n = 1; n <= 2; n++) {
    for (let k = 0; k < 4; k++) await Q[2].js(HIT('j1') + 'return 1;');
    await hasta(Q[1], `v.yo.muertes === ${n}`, 1500); await hasta(Q[1], 'v.yo.vivo', 5000); await Q[1].js('v.yo.invulT = 0; return 1;');
  }
  for (let k = 0; k < 4; k++) await Q[1].js(HIT('j4') + 'return 1;');
  await hasta(Q[4], 'v.yo.muertes === 1', 1500); await espera(200);
  const texto = `g.actualizarHud(); return el('oleadaTexto').textContent;`;
  const antes = await Q[0].js(texto);
  await Q[2].js('Co.cerrar(); return 1;'); // se va quien hizo las 2 bajas del azul
  const R = [Q[0], Q[1], Q[3], Q[4]];
  await Promise.all(R.map((p) => hasta(p, 'coop.jugadores.size === 3', 3000))); await espera(100);
  const hud = await todos(R, texto);
  ok(hud.every((x) => x === antes) && /2 .*1/.test(antes), `se va quien llevaba las bajas del equipo: el marcador no baja (${antes} y después ${hud[0]})`);
  await Q[0].js('v.t0 -= (v.tiempo + 1) * 1000; return 1;');
  await Promise.all(R.map((p) => hasta(p, `G.estado === 'fin'`, 3000)));
  const r = await todos(R, `const f = G.modo.fin(); return { t: f.titulo, e: f.equipos.join(' a ') };`);
  ok(r[0].t === 'vs.ganoTuEquipo' && r[1].t === 'vs.perdioTuEquipo' && r[2].t === 'vs.perdioTuEquipo' && r[3].t === 'vs.ganoTuEquipo' && r.every((x) => x.e === '2 a 1'), `y gana el azul en todos los celulares (${r.map((x) => x.t + ' ' + x.e).join(', ')})`);
  for (const p of Q) await p.w.terminate();
});

caso('cuarto: pantalla final', async () => {
  await empezar(P, { modo: 'cuarto', reglas: 'todos', vidas: 2 });
  await hasta(A, 'cu.activo', 1000);
  await A.js('v.t0 = 0; Cu.cu.empezo = true; v.t0 = performance.now() - 9e5; return 1;');
  await Promise.all(P.map((p) => hasta(p, `G.estado === 'fin'`, 3000)));
  const r = await todos(P, `const q = el('cuPanel'); return { e: G.estado, activo: cu.activo };`);
  ok(r.every((x) => x.e === 'fin' && !x.activo), 'mismo cuarto: al terminar se quitan el panel de sincronizar y la detección de personas (no quedan debajo del resultado)');
});

for (const [n, fn] of casos) { if (filtro && !n.includes(filtro)) continue; console.log(n); await fn(); if (!/se va|incompleto/.test(n)) await aLaSala(P); }
await sinErrores(P);
await fin();
