// Partidas completas de Guerra con bots en 2, 3, 4 y 8 celulares, cada uno con su reloj: al terminar, todos tienen el
// mismo marcador, el mismo ganador y el mismo motivo; por vidas, por bajas, por tiempo y por equipos; con alguien
// que se corta y vuelve a mitad, y varias partidas seguidas en la misma sala cambiando de modo.
// Uso: node tests/guerra/partidas.mjs          con 3 y con 8 (menos de 2 minutos)
//      node tests/guerra/partidas.mjs 2|3|4|8  solo con esa cantidad
import { ok, espera, hasta, todos, sala, empezar, aLaSala, cortar, sinErrores, fin } from './sala-worker.mjs';

const solo = process.argv[2] || '';
const RESUMEN = `return { e: G.estado, r: v.razon, tabla: JSON.stringify(v.tabla), st: G.modo && G.modo.fin ? G.modo.fin() : null, m: marcador(), id: coop.myId };`;
async function terminar(P, ms, que) {
  await Promise.all(P.map((p) => hasta(p, `G.estado === 'fin'`, ms)));
  await espera(250);
  const st = await todos(P, RESUMEN);
  const claro = ok(st.every((x) => x.e === 'fin') && st.every((x) => x.r === st[0].r && x.tabla === st[0].tabla), `${que}: termina en todos con el mismo motivo (${st[0].r}) y el mismo marcador`);
  if (!claro) console.log(st.map((x) => [x.e, x.r, x.tabla].join(' ')).join('\n'));
  const T = JSON.parse(st[0].tabla);
  console.log('      ' + T.map((f) => `${f.nombre}${st[0].st.equipos ? '(' + f.equipo + ')' : ''} ${f.frags}/${f.muertes}${f.vidas >= 0 ? ' v' + f.vidas : ''}`).join(' · '));
  // cada celular dice lo mismo: uno gana y los demás ven su nombre, o empate en todos
  const tit = st.map((x) => x.st.titulo);
  if (st[0].st.equipos) {
    ok(tit.every((t, i) => t === 'vs.empate' || (t === 'vs.ganoTuEquipo') === (tit[0] === 'vs.ganoTuEquipo') === (T.find((f) => f.id === st[i].id).equipo === T.find((f) => f.id === st[0].id).equipo)), `  equipo ganador igual en todos (${st[0].st.equipos.join(' a ')})`);
  } else {
    const gan = st.filter((x) => x.st.titulo === 'vs.ganaste');
    ok(tit.every((t) => t === 'vs.empate') || (gan.length === 1 && st.every((x) => x === gan[0] || (x.st.titulo === 'vs.gano' && x.st.ganador === T.find((f) => f.id === gan[0].id).nombre))), `  ganador igual en todos (${tit.join(', ')})`);
  }
  // cuentas de cada celular: las mismas en todos, y nadie tiene más bajas que caídas hubo
  const cuentas = st.map((x) => JSON.stringify(x.m));
  ok(cuentas.every((x) => x === cuentas[0]), '  cada celular llegó por su cuenta a las mismas bajas, caídas y vidas');
  if (cuentas.some((x) => x !== cuentas[0])) console.log(cuentas.join('\n'));
  return st;
}

for (const n of [2, 3, 4, 8]) {
  if (solo ? +solo !== n : n !== 3 && n !== 8) continue;
  console.log(`\n${n} jugadores`);
  const P = await sala(n);
  const jugar = (op, bot = '') => empezar(P, op).then(() => todos(P, `bot.on = true; bot.arma = -1; bot.granadas = 0.25; ${bot} return 1;`));
  await jugar({ modo: 'todos', vidas: 2, mixto: false, tiempo: 180 });
  if (n > 2) { await espera(2500); const id = await cortar(P, 1); console.log(`      (${id} se corta a mitad y vuelve solo)`); }
  await terminar(P, 60000, 'todos contra todos, 2 vidas');
  await aLaSala(P);
  await jugar({ modo: 'equipos', vidas: 1 });
  await terminar(P, 60000, 'equipos, 1 vida');
  await aLaSala(P);
  await jugar({ modo: 'todos', vidas: 0 }, 'v.limite = 3;');
  await terminar(P, 90000, 'sin límite de vidas, a 3 bajas');
  await aLaSala(P);
  await jugar({ modo: 'equipos', vidas: 0 }, 'v.t0 -= (v.tiempo - 6) * 1000;');
  await terminar(P, 30000, 'equipos, por tiempo');
  await sinErrores(P);
  for (const p of P) await p.w.terminate();
}
await fin();
