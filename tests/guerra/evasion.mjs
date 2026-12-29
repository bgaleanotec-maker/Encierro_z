// Nadie puede evitar que lo eliminen en Guerra: "Resincronizar" sin terminar (tope y espera), no ponerse listo antes de
// la pelea, y pausar o irse a otra app estando caído.
// Uso: node tests/guerra/evasion.mjs
import { ok, espera, hasta, todos, sala, empezar, aLaSala, sinErrores, fin } from './sala-worker.mjs';

const P = await sala(3);
const [A, B, C] = P;
const [, idB, idC] = await todos(P, 'return coop.myId;');
// una granada no necesita confirmar el rayo: basta para saber si el otro puede recibir daño
const golpe = (id) => A.js(`Co.enviarA('${id}', { t: 'hit', d: 40, h: 0, z: 'granada', w: 'granada' }); await espera(80); return 1;`);
const vida = async (p) => Math.round((await p.js('return G.hp;')));
const sano = (p) => p.js('G.hp = 100; v.yo.invulT = 0; Cb.C.invulT = 0; Cb.curarTodo(); return 1;');
const vencer = (p) => p.js(`cu.protegidoHasta = performance.now() - 1; await espera(250); return 1;`);
const listo = 'Cu.entendido(); await verAlguien(); Cu.loVeo(); Cu.sincronizar(); return Cu.enMiLugar();';

console.log('resincronizar sin terminar');
await empezar(P, { modo: 'cuarto', reglas: 'todos', vidas: 3 });
await todos(P, listo);
ok(await hasta(A, 'cu.empezo', 2000), 'empieza la pelea en el mismo cuarto');
await todos(P, 'v.yo.invulT = 0; return 1;'); await espera(200);
const antes = await B.js(`const r = cu.offGiro; Cu.resincronizar(); return { r, fase: cu.fase, s: (cu.protegidoHasta - performance.now()) / 1000 };`);
await sano(B); await golpe(idB);
ok(antes.fase === 'sinc' && antes.s > 19 && antes.s <= 20 && await vida(B) === 100, `mientras resincroniza no recibe daño, con un tope de ${antes.s.toFixed(0)} s`);
await B.js('g.pausar(); return 1;'); // en pausa el tope también corre
await vencer(B);
const tras = await B.js('return { fase: cu.fase, r: cu.offGiro, sinc: cu.sinc, resinc: cu.resinc };');
await sano(B); await golpe(idB);
ok(tras.fase === 'juego' && tras.sinc && !tras.resinc && await vida(B) < 100, `pasa el tope sin terminar (y en pausa): vuelve a recibir daño (vida ${await vida(B)})`);
ok(tras.r === antes.r, 'y conserva la sincronización que tenía');
ok(await A.js(`return coop.jugadores.get('${idB}').sinc;`), 'los demás ya le pueden apuntar');
await B.js('g.seguir(); return 1;');
ok(await B.js('return Cu.resincronizar();') === false, 'no la puede pedir otra vez enseguida');
ok(await B.js('cu.otraDesde = performance.now() - 1; return Cu.resincronizar();') === true, 'pasada la espera, sí');
const bien = await B.js('Cu.sincronizar(); const f = cu.fase; Cu.enMiLugar(); return { f, fase: cu.fase, t: cu.protegidoHasta, e: (cu.otraDesde - performance.now()) / 1000 };');
ok(bien.f === 'lugar' && bien.fase === 'juego' && bien.t === 0 && bien.e > 29, 'si termina a tiempo, sigue normal y se quita el tope');
await aLaSala(P);

console.log('el anfitrión empieza sin esperar');
await empezar(P, { modo: 'cuarto', reglas: 'todos', vidas: 3 });
await A.js(listo); await B.js(listo); await espera(150);
await A.js('Cu.empezarYa(); return 1;'); await hasta(C, 'cu.empezo', 1500);
await sano(C); await golpe(idC);
const c0 = await vida(C);
await vencer(C); await sano(C); await golpe(idC);
const c1 = await C.js('return { hp: G.hp, fase: cu.fase };');
ok(c0 === 100 && c1.hp < 100 && c1.fase === 'aviso', `quien nunca se sincroniza también tiene tope (vida ${c0} y luego ${Math.round(c1.hp)}); el aviso de seguridad sigue a la vista`);
ok(await C.js('Cu.entendido(); return cu.fase;') === 'juego', 'y al leerlo entra a la pelea');
await aLaSala(P);

for (const [n, salir, volver] of [['en pausa', 'g.pausar();', 'g.seguir();'],
  ['con otra app encima', "Object.defineProperty(document, 'hidden', { value: true, configurable: true, writable: true }); c.detener(true);", 'document.hidden = false; c.detener(false);']]) {
  console.log('caído y ' + n);
  await empezar(P, { modo: 'todos', vidas: 2 });
  await todos(P, 'bot.on = false; V.mover(0); return 1;');
  const tumbar = async () => { await B.js('v.yo.invulT = 0; v.yo.invulHasta = 0; G.hp = 1; return 1;'); await golpe(idB); };
  await tumbar();
  ok(await hasta(B, '!v.yo.vivo', 800), 'cae con una vida de sobra');
  await B.js(salir + ' return 1;');
  const t0 = Date.now();
  const r = await hasta(B, 'v.yo.vivo', 5000);
  ok(r, `reaparece aunque no vuelva (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  ok(await hasta(A, `coop.jugadores.get('${idB}').vivo`, 800), 'los demás lo ven en pie');
  await espera(1700); await tumbar();
  ok(await hasta(B, 'v.yo.eliminado', 1000), 'y lo pueden eliminar');
  await B.js(volver + ' return 1;');
  await aLaSala(P);
}
await sinErrores(P);
await fin();
