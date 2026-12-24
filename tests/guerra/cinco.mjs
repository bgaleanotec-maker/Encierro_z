// Lo nuevo de Guerra en salas de verdad (varios celulares simulados): cubrirse, «el que pierde», el sello de victoria e
// Infección. Uso: node tests/guerra/cinco.mjs [cubrirse|sello|infeccion|volver|trampas]
import { sala, empezar, todos, hasta, ok, fin, sinErrores, espera, aLaSala } from './sala-worker.mjs';

const solo = process.argv[2];
const caso = async (n, f) => { if (solo && solo !== n) return; console.log('\n' + n); await f(); };
const cubrir = `const Cub = await imp('cubrirse.js'); aim.dragPitch = -1.2;`;

await Promise.all([
  caso('cubrirse', async () => {
    const P = await sala(2, { app: true }); await empezar(P, { modo: 'todos', vidas: 3 });
    const [A, B] = P; await espera(1800); // pasa la protección de salida
    await B.js(`${cubrir} return 1;`);
    ok(await hasta(A, `Array.from(coop.jugadores.values())[0].cub`, 1500), 'cubrirse: el rival ve que se cubrió');
    const tiro = `const f = Array.from(coop.jugadores.values())[0]; apuntar(f, 0.7); await espera(60); G.gatillo = true; await espera(60); G.gatillo = false; return f.hp;`;
    await A.js(tiro); await A.js(tiro); await espera(200);
    ok(await B.js('return G.hp;') === 100, 'cubrirse: la bala da en la barricada y no quita vida');
    // un navegador modificado que no hace caso de la barricada
    await A.js(`Co.enviarA(Array.from(coop.jugadores.keys())[0], { t: 'hit', d: 27, h: 0, z: 'cuerpo', w: 'pistola', pt: v.partida }); return 1;`); await espera(200);
    ok(await B.js('return G.hp;') === 100, 'cubrirse: lo decide el que se cubre, no el que dispara');
    await A.js(`Co.enviarA(Array.from(coop.jugadores.keys())[0], { t: 'hit', d: 50, h: 0, z: 'granada', w: 'granada', pt: v.partida }); return 1;`); await espera(200);
    ok(await B.js('return G.hp;') <= 50, 'cubrirse: la granada sí hiere');
    ok(await hasta(B, `!(await imp('cubrirse.js')).cub.activo`, 3500), 'cubrirse: la barricada se rompe a los 3 s');
    await B.js(`aim.dragPitch = 0; await espera(120); G.inv[G.cur].cargador = 2; ${cubrir} return 1;`);
    ok(await hasta(B, 'G.recargaT >= 0', 1000), 'cubrirse: bajar el celular recarga');
    await B.js(`G.gatillo = true; await espera(200); const n = v.tiros; G.gatillo = false; return n;`);
    ok(await B.js('return G.inv[G.cur].cargador;') >= 2, 'cubrirse: abajo no se dispara');
    await B.js('aim.dragPitch = 0; return 1;');
    await sinErrores(P);
  }),
  caso('sello', async () => {
    const comprado = { 'sv.tienda.v1': JSON.stringify({ aspectos: ['sello_garra', 'aspecto_oro'], sello: 'sello_garra', aspecto: 'aspecto_oro' }) };
    const P = await sala(2, { app: true, extra: { storage: comprado } });
    await P[1].js(`(await imp('cuenta.js')).ponerSello(null); return 1;`); // J1 se lo quita: lleva el de todos
    await empezar(P, { modo: 'todos', vidas: 1, pen: 'halago' }); await espera(300);
    await P[1].js(`V.v.yo.invulT = 0; G.hp = 1; const id = Array.from(coop.jugadores.keys())[0]; v.ultimoAtacante = id; v.ultimoArma = 'pistola'; v.ultimoT = performance.now(); g.matarJugador(); return 1;`);
    await Promise.all(P.map((p) => hasta(p, `G.estado === 'fin'`, 4000)));
    const r = await todos(P, 'const f = G.modo.fin(); return { s: f.sello, pen: f.pen, titulo: f.titulo };');
    ok(r.every((x) => x.s && x.s.id === 'garra' && x.s.nombre === 'J0') && r[0].s.mio && !r[1].s.mio, 'sello: los dos ven el sello del que ganó');
    const paga = await todos(P, `const Pen = await imp('modos/penitencias.js'), f = G.modo.fin(); return Pen.linea(f.pen, Pen.pierde(f));`);
    ok(paga.every((x) => x === 'Paga J1: dice tres cosas buenas del ganador'), `el que pierde: ${paga[0]}`);
    const txt = await P[0].js(`const P2 = await imp('crecimiento/post-partida.js'), C = await imp('crecimiento/compartir.js'), I = await imp('i18n.js'), Rt = await imp('crecimiento/reto-diario.js'); const d = P2.datosTarjeta({ st: G.modo.fin(), reto: { estado: Rt.cargar() }, modoTexto: 'x', escTexto: 'y' }); return C.textoCompartir(d, I.t);`);
    ok(/^Paga J1: /.test(txt), 'el que pierde: sale primero en el mensaje para compartir');
    await aLaSala(P);
    await P[1].js(`Co.enviar({ t: 'sl', s: '<img src=x>' }); return 1;`); await espera(80);
    ok(await P[0].js(`return Array.from(coop.jugadores.values())[0].sello || 'cerco';`) === 'cerco', 'sello: uno inventado cuenta como el de todos');
    await sinErrores(P);
  }),
  caso('infeccion', async () => {
    const dos = await sala(2, { app: true });
    ok(!(await dos[0].js(`Co.configurar({ modo: 'infeccion' }); return Co.empezar();`)), 'infección: con dos no empieza');
    const P = await sala(4, { app: true }); ok(await empezar(P, { modo: 'infeccion', pen: 'zombi' }), 'infección: con cuatro sí');
    const muere = (p, by) => p.js(`v.yo.invulT = 0; v.ultimoAtacante = '${by}'; v.ultimoArma = 'pistola'; v.ultimoT = performance.now(); g.matarJugador(); return coop.myId;`);
    const ids = await todos(P, 'return coop.myId;');
    await muere(P[1], ids[0]); await espera(250);
    ok((await todos(P, `return v.yo.zombi || (coop.jugadores.get('${ids[1]}') || {}).zombi;`)).every(Boolean), 'infección: todos ven que el que cayó es zombi');
    ok(await hasta(P[1], 'v.yo.vivo', 4500) && await P[1].js('return G.hp;') === 60, 'infección: vuelve como zombi a los 3 s, con menos vida');
    ok(await P[1].js(`const antes = G.cur; g.recargar(); g.cambiarArma(1); return (g.sinArma() === true && g.sinGranadas() && G.cur === antes && G.recargaT < 0) ? 'si' : 'no';`) === 'si', 'infección: sin armas ni granadas');
    ok(await hasta(P[0], `(await imp('modos/infeccion.js'))._estado().titeres === 1`, 1500), 'infección: los demás lo ven con la figura de zombi');
    // camina hacia J0 y lo ataca
    await P[0].js('v.yo.invulT = 0; return 1;');
    const d0 = await P[1].js(`const f = coop.jugadores.get('${ids[0]}'); return apuntar(f, 1.1);`);
    let llego = false; for (let i = 0; i < 60 && !llego; i++) { const d = await P[1].js(`const f = coop.jugadores.get('${ids[0]}'); return apuntar(f, 1.1);`); llego = d < 1.7; await espera(100); }
    ok(llego, `infección: el zombi camina solo hacia donde mira (${d0.toFixed(0)} m)`);
    const hp0 = await P[0].js('return G.hp;');
    await P[1].js(`apuntar(coop.jugadores.get('${ids[0]}'), 1.1); G.gatillo = true; await espera(500); G.gatillo = false; return 1;`); await espera(300);
    const quito = hp0 - await P[0].js('return G.hp;'); ok(quito >= 40 && quito < 43, `infección: el zarpazo quita 40, más lo que alcance a sangrar (${quito.toFixed(1)})`);
    await P[0].js(`${cubrir} await espera(400); return Cub.cub.activo;`);
    await espera(700); await P[1].js(`apuntar(coop.jugadores.get('${ids[0]}'), 1.1); G.gatillo = true; await espera(500); G.gatillo = false; return 1;`); await espera(300);
    ok(await P[0].js('return G.hp;') <= hp0 - 80, 'infección: la barricada no para las garras');
    await P[0].js('aim.dragPitch = 0; return 1;');
    // el soldado tumba al zombi y vuelve
    await P[1].js('v.yo.invulT = 0; return 1;'); await muere(P[1], ids[0]); await espera(200);
    ok(await P[0].js(`return (await imp('modos/infeccion.js'))._estado().titeres === 0;`), 'infección: el zombi cae');
    ok(await hasta(P[1], 'v.yo.vivo', 5500), 'infección: y vuelve a los 4 s');
    // caen los demás menos J0
    await muere(P[2], ids[1]); await espera(250); await muere(P[3], ids[1]);
    await Promise.all(P.map((p) => hasta(p, `G.estado === 'fin'`, 4000)));
    const r = await todos(P, 'const f = G.modo.fin(); return { t: f.titulo, g: f.ganador, f: f.tabla.map((x) => x.nombre).join(" "), r: f.razon };');
    ok(r.every((x) => x.g === 'J0' && x.r === 'ultimo' && x.f === 'J0 J3 J2 J1') && r[0].t === 'vs.ganaste', `infección: gana el último en pie y la tabla va según quién aguantó más (${r[0].f})`);
    const paga = await P[2].js(`const Pen = await imp('modos/penitencias.js'), f = G.modo.fin(); return Pen.linea(f.pen, Pen.pierde(f));`);
    ok(paga === 'Paga J1: imita a un zombi en un video de 10 segundos', `infección: ${paga} (el primero en caer)`);
    // revancha: todos vuelven a ser soldados
    await todos(P, 'Co.pedirRevancha(); return 1;');
    await Promise.all(P.map((p) => hasta(p, `G.estado === 'juego'`, 3000)));
    ok((await todos(P, `return !v.yo.zombi && !Array.from(coop.jugadores.values()).some((f) => f.zombi) && !g.sinArma();`)).every(Boolean), 'infección: en la revancha todos vuelven a ser soldados');
    await sinErrores(P); await sinErrores(dos);
  }),
  caso('volver', async () => {
    const P = await sala(3, { app: true }); await empezar(P, { modo: 'infeccion' });
    const ids = await todos(P, 'return coop.myId;');
    await P[1].js(`v.yo.invulT = 0; v.ultimoAtacante = '${ids[0]}'; v.ultimoT = performance.now(); g.matarJugador(); return 1;`); await espera(300);
    const e = await P[0].js(`return Co.coop.jugadores.get('${ids[1]}') && V.estadoPara('${ids[1]}');`);
    ok(e && e.cuentas[ids[1]][3] === 1 && e.cuentas[ids[0]][3] === 0, 'infección: quien recarga la página vuelve como lo que era');
    await P[1].js(`Co.cerrar(); return 1;`); await P[2].js(`v.yo.invulT = 0; g.matarJugador(); return 1;`);
    ok(await hasta(P[0], `G.estado === 'fin'`, 4000), 'infección: si alguien se va, igual termina con el último en pie');
    await sinErrores(P);
  }),
  caso('trampas', async () => {
    const P = await sala(3, { app: true }); await empezar(P, { modo: 'infeccion' });
    const ids = await todos(P, 'return coop.myId;'); await espera(1800);
    const manda = (p, a, m) => p.js(`Co.enviarA('${a}', Object.assign({ t: 'hit', h: 0, z: 'cuerpo', pt: v.partida }, ${JSON.stringify(m)})); return 1;`);
    await manda(P[1], ids[0], { d: 40, w: 'garra' }); await espera(150);
    ok(await P[0].js('return G.hp;') === 100, 'trampa: un soldado no puede dar zarpazos');
    await P[1].js(`v.yo.invulT = 0; g.matarJugador(); return 1;`); await hasta(P[1], 'v.yo.vivo', 4500); await espera(300);
    await manda(P[1], ids[0], { d: 27, w: 'pistola' }); await espera(150);
    ok(await P[0].js('return G.hp;') === 100, 'trampa: un zombi no puede disparar');
    await P[1].js(`v.yo.x = 9; v.yo.z = 0; return 1;`); await P[0].js(`v.yo.x = -9; v.yo.z = 0; return 1;`); await espera(400);
    await manda(P[1], ids[0], { d: 40, w: 'garra' }); await espera(150);
    ok(await P[0].js('return G.hp;') === 100, 'trampa: ni dar un zarpazo desde lejos');
    await P[1].js(`v.yo.x = -8; return 1;`); await espera(400);
    await manda(P[1], ids[0], { d: 200, w: 'garra' }); await espera(150);
    ok(await P[0].js('return G.hp;') === 100, 'trampa: ni uno más fuerte de lo que es');
    for (let i = 0; i < 12; i++) await manda(P[1], ids[2], { d: 40, w: 'garra' });
    await P[2].js(`v.yo.x = -8; v.yo.z = 1; return 1;`); await espera(300);
    for (let i = 0; i < 12; i++) await manda(P[1], ids[0], { d: 1, w: 'garra' });
    await espera(150);
    ok(await P[0].js('return G.hp;') >= 96, 'trampa: ni ametrallar a zarpazos');
    await sinErrores(P);
  }),
]);
await fin();
