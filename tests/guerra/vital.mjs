// El tiro vital en cámara lenta en salas de verdad (celulares simulados): quién lo ve, cuándo no, y que verlo nunca le
// quite nada a nadie ni cambie el resultado. Uso: node tests/guerra/vital.mjs [duelo|final|no|tres|opcion]
import { sala, empezar, todos, hasta, ok, fin, sinErrores, espera, aLaSala } from './sala-worker.mjs';

const solo = process.argv[2];
const caso = async (n, f) => { if (solo && solo !== n) return; await f(n); };
const listos = (P) => Promise.all(P.map((p) => hasta(p, '!!V.escena()', 5000)));
const EN = 'V.escena().enVital()';
/** Un tiro que tumba: a la víctima le queda 1 de vida y no tiene escudo. */
async function tumbar(P, de, a, z, w = 'pistola') {
  const id = await P[a].js('v.yo.invulT = 0; G.hp = 1; return coop.myId;');
  await P[de].js(`Co.enviarA('${id}', { t: 'hit', d: 27, h: ${z === 'cabeza' ? 1 : 0}, z: '${z}', w: '${w}', pt: v.partida }); return 1;`);
  await hasta(P[a], '!v.yo.vivo', 1500);
}
const partida = async (P, op) => { await empezar(P, Object.assign({ modo: 'todos', vidas: 3 }, op)); await listos(P); await espera(1900); };

await Promise.all([
  caso('duelo', async (n) => {
    const P = await sala(2, { app: true }); await partida(P); const [A, B] = P;
    await tumbar(P, 0, 1, 'cabeza');
    ok(await hasta(A, EN, 800), `${n}: a la cabeza, quien disparó lo ve en cámara lenta`);
    ok(!(await B.js(`return ${EN};`)), `${n}: el que cayó no pierde el control por eso`);
    ok(await A.js(`return G.modo.espera() && V.escena().sinHud();`), `${n}: mientras se ve no se dispara y no estorban los botones`);
    ok(await hasta(A, `!${EN}`, 2600) && await B.js('return !v.yo.vivo;'), `${n}: termina solo, antes de que el otro vuelva`);
    ok(await hasta(B, 'v.yo.vivo', 3500), `${n}: el otro reaparece a tiempo`);
    await tumbar(P, 0, 1, 'cuerpo'); ok(await hasta(A, EN, 800), `${n}: al torso también`);
    await espera(400); await A.js('V.escena().saltarVital(); return 1;'); ok(!(await A.js(`return ${EN};`)), `${n}: un toque lo salta`);
    await sinErrores(P);
  }),
  caso('final', async (n) => {
    const P = await sala(2, { app: true }); await partida(P, { vidas: 1 }); const [A, B] = P;
    const t0 = Date.now(); await tumbar(P, 0, 1, 'cabeza');
    ok((await Promise.all(P.map((p) => hasta(p, EN, 800)))).every(Boolean), `${n}: la baja que decide la partida la ven los dos`);
    // mientras se ve, un tiro que venía en camino ya no puede cambiar quién ganó
    await espera(1500); const antes = await A.js('v.yo.invulT = 0; G.hp = 1; return 1;');
    await B.js(`Co.enviarA(Array.from(coop.jugadores.keys())[0], { t: 'hit', d: 27, h: 1, z: 'cabeza', w: 'pistola', pt: v.partida }); return 1;`); await espera(200);
    ok(antes && await A.js('return v.yo.vivo;'), `${n}: desde que está decidida nadie más cae`);
    await Promise.all(P.map((p) => hasta(p, `G.estado === 'fin'`, 5000)));
    const s = (Date.now() - t0) / 1000, r = await todos(P, 'return { e: G.estado, t: G.modo.fin().titulo, vital: V.escena().enVital(), tabla: JSON.stringify(v.tabla) };');
    ok(r.every((x) => x.e === 'fin' && !x.vital) && r[0].t === 'vs.ganaste' && r[1].t === 'vs.gano' && r[0].tabla === r[1].tabla, `${n}: gana quien disparó, igual en los dos (${r.map((x) => x.t).join(', ')})`);
    ok(s > 3 && s < 7, `${n}: el resultado sale cuando termina la escena (${s.toFixed(1)} s)`);
    await sinErrores(P);
  }),
  caso('no', async (n) => {
    const P = await sala(2, { app: true }); await partida(P, { vidas: 5 });
    for (const [z, w, que] of [['pierna', 'pistola', 'a la pierna'], ['brazo', 'pistola', 'al brazo'], ['granada', 'granada', 'con granada']]) {
      await tumbar(P, 0, 1, z, w); await espera(250); ok(!(await P[0].js(`return ${EN};`)) && !(await P[1].js('return v.yo.vivo;')), `${n}: ${que} no hay cámara lenta`);
      await hasta(P[1], 'v.yo.vivo', 5000);
    }
    await P[1].js(`v.yo.invulT = 0; v.ultimoAtacante = Array.from(coop.jugadores.keys())[0]; v.ultimoArma = 'pistola'; v.ultimoT = performance.now(); v.ultimaZona = 'cabeza'; g.matarJugador(); return 1;`);
    await espera(250); ok(!(await P[0].js(`return ${EN};`)), `${n}: desangrarse después de un tiro tampoco`);
    await sinErrores(P);
  }),
  caso('tres', async (n) => {
    const P = await sala(3, { app: true }); await partida(P, { vidas: 1 });
    await tumbar(P, 0, 1, 'cabeza'); await espera(300);
    ok((await todos(P, `return ${EN};`)).every((x) => !x), `${n}: entre tres, si la partida sigue, a nadie se le corta el combate`);
    await tumbar(P, 0, 2, 'cuerpo');
    ok((await Promise.all(P.map((p) => hasta(p, EN, 800)))).every(Boolean), `${n}: la que decide la ven los tres`);
    ok((await Promise.all(P.map((p) => hasta(p, `G.estado === 'fin'`, 6000)))).every(Boolean), `${n}: y todos llegan al resultado`);
    await aLaSala(P); await partida(P, { vidas: 1 }); ok(await P[0].js(`return !v.sinDano && !${EN} && v.yo.vivo;`), `${n}: la revancha empieza limpia`);
    await sinErrores(P);
  }),
  caso('opcion', async (n) => {
    const P = await sala(2, { app: true }); await todos(P.slice(0, 1), `(await imp('settings.js')).settings.camaraLenta = false; return 1;`); await partida(P, { vidas: 1 });
    await tumbar(P, 0, 1, 'cabeza'); await hasta(P[1], EN, 800);
    ok(!(await P[0].js(`return ${EN};`)) && await P[1].js(`return ${EN};`), `${n}: apagada en Ajustes no sale en ese celular; en el otro sí`);
    ok((await Promise.all(P.map((p) => hasta(p, `G.estado === 'fin'`, 6000)))).every(Boolean), `${n}: y la partida termina en los dos`);
    await sinErrores(P);
  }),
]);
await fin();
