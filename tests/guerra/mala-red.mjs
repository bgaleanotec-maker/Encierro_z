// Guerra a distancia con la red de la calle: demora, demora que cambia, trabas (un paquete perdido frena a los que
// siguen) y un hueco sin señal en plena partida. Dos partidas seguidas en la misma sala: al terminar, los celulares
// tienen el mismo marcador y el mismo ganador, y la revancha no hereda nada de la anterior.
// Uso: node tests/guerra/mala-red.mjs [regular|mala|hueco]    (los tres a la vez, unos 60 s)
import { ok, espera, hasta, todos, sala, empezar, aLaSala, sinErrores, fin } from './sala-worker.mjs';

const REDES = {
  regular: { n: 3, red: { ms: 90, varia: 80, cada: 60, traba: 500 } },
  mala: { n: 2, red: { ms: 160, varia: 200, cada: 30, traba: 1200 } },
  hueco: { n: 2, red: { ms: 60, varia: 40 }, hueco: 5500 },
};
async function probar(nombre, { n, red, hueco }) {
  const P = await sala(n, { extra: { red } });
  for (let j = 1; j <= 2; j++) {
    const que = `red ${nombre}, ${n} jugadores, partida ${j}`;
    ok(await empezar(P, { modo: 'todos', vidas: 2, tiempo: 180 }), `${que}: empieza en todos`);
    // recién empezada nadie está eliminado ni con menos vidas (poses de la partida anterior que venían en camino)
    await espera(1500);
    const limpio = await todos(P, 'return marcador().every((x) => x[3] >= 1) || marcador();');
    ok(limpio.every((x) => x === true), `${que}: nadie arranca eliminado ${limpio.every((x) => x === true) ? '' : JSON.stringify(limpio)}`);
    await todos(P, 'bot.on = true; bot.arma = -1; bot.granadas = 0.2; return 1;');
    if (hueco) { await espera(1200); await todos([P[1]], `red.corte = ahoraRed() + ${hueco}; return 1;`); } // el invitado entra a un ascensor
    const acaba = await Promise.all(P.map((p) => hasta(p, "G.estado === 'fin'", 45000)));
    const st = await todos(P, 'const s = G.modo && G.modo.fin ? G.modo.fin() : {}; return { r: v.razon, tabla: JSON.stringify(v.tabla), t: s.titulo, m: JSON.stringify(marcador()) };');
    ok(acaba.every(Boolean) && st.every((x) => x.tabla === st[0].tabla && x.r === st[0].r), `${que}: termina igual en todos (${st[0].r}, ${st[0].m})`);
    if (!acaba.every(Boolean)) console.log(st);
    ok(st.filter((x) => x.t === 'vs.ganaste').length === 1 || st.every((x) => x.t === 'vs.empate'), `${que}: un solo ganador (${st.map((x) => x.t).join(', ')})`);
    await aLaSala(P);
  }
  await sinErrores(P);
}
const cual = process.argv[2];
await Promise.all(Object.entries(REDES).filter(([k]) => !cual || k === cual).map(([k, r]) => probar(k, r)));
await fin();
