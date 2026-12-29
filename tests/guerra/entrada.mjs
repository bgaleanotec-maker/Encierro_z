// La entrada y el final de Guerra entre dos celulares simulados: presentación y cuenta iguales en los dos, nadie dispara ni
// recibe antes de «¡Guerra!», la revancha entra corta, los sellos de las bajas, el rango y la tarjeta de la tienda.
import { ok, espera, sala, empezar, hasta, todos, sinErrores, fin } from './sala-worker.mjs';

const P = await sala(2, { app: true, extra: { entrada: true } }), [A, B] = P;
await todos(P, 'await V.traerEscena(); return 1;');
const fase = "V.escena().estado.fase", HIT = (d) => `Co.enviarA(Array.from(coop.jugadores.keys())[0], { t: 'hit', d: ${d}, h: 1, z: 'cabeza', w: 'magnum', pt: v.partida }); return 1;`;
await empezar(P, { modo: 'todos', vidas: 2, tiempo: 180 });
await espera(500);
await todos(P, "(await imp('fx.js')).Des.m = null; return 1;"); // sin barriles ni muros en medio: salen al azar y paran las balas
ok((await todos(P, `return ${fase};`)).join() === 'presenta,presenta', 'los dos ven la presentación');
const el0 = await B.js("return V.escena().elenco(1).map((f) => [f.j.nombre, f.j.yo]).sort().join(' ');");
ok(/J0/.test(el0) && /J1/.test(el0) && /true/.test(el0), `con los dos soldados: ${el0}`);
ok(await B.js("return document.body.classList.contains('guerra-escena');"), 'sin barras ni botones encima');
const bala = await A.js('const n0 = G.inv[G.cur].cargador, x = v.yo.x; G.gatillo = true; V.mover(1); await espera(700); G.gatillo = false; V.mover(0); return [n0 - G.inv[G.cur].cargador, v.yo.x - x, v.tiros];');
ok(bala.join() === '0,0,0', `en la presentación no se dispara ni se camina (${bala})`);
await A.js(HIT(90)); await espera(250);
ok(await B.js('return G.hp;') === 100, 'un golpe tramposo antes de empezar no hace nada');
ok(await A.js('return !v.entrada.tipo || v.restante === 180;'), 'el reloj de la partida todavía no corre');
await hasta(A, `${fase} === 'cuenta'`, 4000);
const falta = await todos(P, 'return Math.round(v.entrada.hasta - performance.now());');
ok(Math.abs(falta[0] - falta[1]) < 150, `la cuenta va igual en los dos (${falta} ms)`);
ok(!(await A.js("return document.body.classList.contains('guerra-escena');")), 'en la cuenta ya se ve el juego y se puede apuntar');
await hasta(A, `!v.entrada.tipo`, 4000); await espera(120);
ok(await B.js('return v.yo.invulT;') <= 0, 'al salir nadie queda protegido de más');
const m0 = await A.js(`const f = Array.from(coop.jugadores.values())[0]; for (let i = 0; i < 8 && f.hp === 100; i++) { apuntar(f, 1.2); await espera(80); G.gatillo = true; await espera(50); G.gatillo = false; await espera(250); } return G.inv[G.cur].def.cargador - G.inv[G.cur].cargador;`);
ok(m0 >= 1 && await B.js('return G.hp;') < 100, 'después de «¡Guerra!» sí');
const baja = async (quien, otro) => { // elimina de verdad, con su arma
  await hasta(otro, 'v.yo.vivo && v.yo.invulT <= 0', 6000);
  await otro.js('G.hp = 5; return 1;');
  await quien.js(`const f = Array.from(coop.jugadores.values())[0]; for (let i = 0; i < 12 && f.vivo; i++) { apuntar(f, 1.63); await espera(60); G.gatillo = true; await espera(50); G.gatillo = false; await espera(260); } return 1;`);
};
const lenta = (si) => A.js(`(await imp('settings.js')).settings.camaraLenta = ${si}; return 1;`);
await lenta(false); // sin la cámara lenta (vital.mjs) sale el sello de siempre
await baja(A, B);
const s = await A.js('const b = V.escena().estado.baja; return b && [b.nombre, b.cabeza, b.d > 5];');
ok(s && s.join() === 'J1,true,true', `el sello de la baja: ${s}`);
await hasta(B, 'v.yo.vivo', 5000); await espera(150);
ok(await B.js('return V.escena().estado.ultima > 0;') && !(await A.js('return V.escena().estado.ultima > 0;')), 'última vida: solo lo ve a quien le queda una');
await baja(A, B);
ok(await hasta(A, '!!V.escena().estado.cierre', 800) && await A.js('return G.estado;') === 'juego', 'la baja final se alcanza a ver');
await todos(P, "for (let i = 0; i < 60 && G.estado !== 'fin'; i++) await espera(50); return 1;");
ok((await todos(P, `return ${fase} + (V.escena().estado.ganador.mio ? '+' : '-');`)).join() === 'ganador+,ganador-', 'al final sale el ganador en los dos');
const r = await todos(P, "return JSON.parse(localStorage.getItem('sv.rango.v1'));");
ok(r[0].x >= 125 && r[0].g === 1 && r[1].x >= 40 && r[1].g === 0, `el rango sube para los dos: ${r[0].x} y ${r[1].x}`);
await espera(300);
const html = await todos(P, "return el('pFin').classList.contains('fin-guerra') ? 'fin-guerra' : '';");
ok(html.every((c) => /fin-guerra/.test(c)), 'el resultado de Guerra tiene su propia pantalla');
await todos(P, "el('btnOtraVez').click(); return 1;");
ok(await hasta(B, `v.entrada.tipo === 'c'`, 3000) && await A.js('return v.entrada.tipo;') === 'c', 'la revancha entra corta: solo la cuenta');
ok(await A.js('return V.escena().estado.info.serie;') === 'J0 1 · 0 J1', 'y dice cómo van');
await todos(P, "V.entrada.activa = false; return V.preparar('todos', { host: 0, j1: 0 }).en;").then((x) => ok(x.join() === ',', 'se puede apagar'));
await sinErrores(P);
await fin();
