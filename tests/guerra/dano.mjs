// Cuánto quita cada arma a otro jugador en cuerpo, cabeza y pierna: disparada de verdad en un celular y medida en el
// otro, con el arma en nivel 0 y en nivel 5 (en Guerra los niveles no dan ventaja). Uso: node tests/guerra/dano.mjs
import { ok, espera, hasta, todos, sala, empezar, sinErrores, fin } from './sala-worker.mjs';

const quieto = 'bot.on = false; V.mover(0); v.yo.invulT = 0; G.hp = 100; ';
const poner = (x, z) => `v.yo.x = ${x}; v.yo.z = ${z}; `;
/** Deja a todos sin protección, sanos y quietos en sus sitios [[x, z], …]. */
async function listos(P, sitios) { for (let i = 0; i < P.length; i++) await P[i].js(quieto + poner(...sitios[i]) + 'return 1;'); await espera(400); }
const P = await sala(3), [A, B] = P;
const ids = await todos(P, 'return coop.myId;');
await empezar(P, { modo: 'todos', vidas: 0, tiempo: 300 });
const r = {};
for (const nivel of [0, 5]) for (const [i, arma] of ['pistola', 'escopeta', 'rifle', 'magnum'].entries()) for (const [zona, alto] of [['cuerpo', 1.1], ['cabeza', 1.63], ['pierna', 0.4]]) {
  await hasta(B, 'v.yo.vivo', 5000); for (let k = 0; k < 2; k++) await listos(P, [[0, -1.5], [0, 1.5], [12, 0]]);
  await A.js(`const Niv = await imp('armas-niveles.js'); Niv.ponerXp('${arma}', Niv.UMBRALES[${nivel}]); G.app = true; if (G.cur !== ${i}) g.cambiarArma(${i}); G.inv[${i}].bloom = 0; await espera(420); while (G.fuegoCd > 0) await espera(5);
    apuntar(coop.jugadores.get('${ids[1]}'), ${alto}); await espera(40); const rnd = Math.random; Math.random = () => 0.5; const n = G.inv[${i}].cargador; G.gatillo = true; while (G.inv[${i}].cargador === n) await espera(1); G.gatillo = false; Math.random = rnd; return 1;`);
  await espera(70);
  r[`${nivel} ${arma} ${zona}`] = 100 - await B.js('Cb.curarTodo(); return Math.round(G.hp);');
}
const cifras = Object.values(r), esperado = [27, 49, 20, 90, 100, 67, 18, 32, 13, 88, 100, 66];
ok(esperado.every((x, k) => Math.abs(cifras[k] - x) <= 1 && cifras[k + 12] === cifras[k]), `cada arma quita lo suyo en cuerpo, cabeza y pierna, igual en nivel 0 y 5 (${cifras.join(' ')})`);
await sinErrores(P);
await fin();
