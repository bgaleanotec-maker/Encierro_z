// Guerra a distancia, lo que ve y oye cada uno: disparos del rival (sonido, trazadora, silbido y de dónde vienen), golpe
// confirmado con la vida real, rival protegido, resumen al caer, baja final con empate, revancha de un toque con el
// marcador de la serie, volver a la partida después de recargar la página y poses de la partida anterior.
// Uso: node tests/guerra/distancia.mjs [palabra]
import { ok, espera, hasta, todos, sala, empezar, lanzar, sinErrores, fin } from './sala-worker.mjs';

const filtro = process.argv[2] || '';
const quieto = 'bot.on = false; V.mover(0); v.yo.invulT = 0; Cb.curarTodo(); G.hp = 100; ';
async function listos(P, sitios) { for (let i = 0; i < P.length; i++) await P[i].js(`${quieto} v.yo.x = ${sitios[i][0]}; v.yo.z = ${sitios[i][1]}; return 1;`); await espera(450); }
const HIT = (id, d, z = 'cuerpo', w = 'pistola') => `V.recibir({ t: 'hit', d: ${d}, h: 0, z: '${z}', w: '${w}' }, '${id}', coop.jugadores.get('${id}'));`;
// oye lo que suena de lejos y lo que se escribe en pantalla
const OREJA = `const S = await imp('audio.js'), D = await imp('modos/duelo.js'), F = await imp('fx.js'), H = await imp('hud.js');`;

async function duelo() {
  const P = await sala(2), [A, B] = P, ids = await todos(P, 'return coop.myId;');
  await empezar(P, { modo: 'todos', vidas: 3, tiempo: 300 });
  await listos(P, [[0, -6], [0, 6]]);

  // ---- tiros del rival
  const r = await Promise.all([
    B.js(`${OREJA} let max = 0, marcas = []; const t = Date.now(); while (Date.now() - t < 1500) { max = Math.max(max, D.trazadoras()); if (!marcas.length) marcas = F._marcas(); await espera(4); } return { max, marcas };`),
    espera(200).then(() => A.js(`apuntar(coop.jugadores.get('${ids[1]}'), 1.1); aim.dragYaw += 0.09; await espera(300); G.gatillo = true; await espera(60); G.gatillo = false; return 1;`)),
  ]);
  ok(r[0].max === 1, `el tiro del rival se ve venir (${r[0].max} trazadora)`);
  ok(r[0].marcas.length === 1 && r[0].marcas[0].f === 0, 'si pasa cerca sin dar, la mira marca de dónde vino, sin enrojecer');
  ok(await B.js('return G.hp === 100 && G.dolor < 0.05;'), 'y no hace daño');

  // ---- golpe confirmado
  await listos(P, [[0, -6], [0, 6]]);
  await B.js('G.hp = 71; return 1;'); await espera(300);
  await A.js(`v.acc.set('${ids[1]}', { dano: 27, cabeza: false, pierna: false, arma: 'pistola' }); G.modo.finDisparo(); return 1;`);
  const vio = await A.js(`const f = coop.jugadores.get('${ids[1]}'); const l = []; for (let i = 0; i < 80; i++) { l.push(f.hp); await espera(5); } return { l, golpe: f.golpeT > 0 };`);
  const real = await B.js('return Math.round(G.hp);');
  ok(vio.golpe && vio.l[vio.l.length - 1] === real && real <= 44 && real > 30, `quien dispara recibe la vida que de verdad quedó (${vio.l[vio.l.length - 1]} y ${real})`);
  ok(vio.l.every((x, i) => !i || x <= vio.l[i - 1] + 0.01), 'la barra del rival baja una vez: no sube y vuelve a bajar');

  // ---- protegido
  await B.js('v.yo.invulT = 1.6; v.yo.invulHasta = performance.now() + 1600; return 1;'); await espera(250);
  const pr = await A.js(`const f = coop.jugadores.get('${ids[1]}'); apuntar(f, 1.1); g.avanzar(0.02); const d = G.modo.disparo(f.sx, f.sy - 1.1 * f.u, G.inv[0].def); return { d, acc: v.acc.size, inv: f.inv };`);
  ok(pr.inv && pr.d === true && pr.acc === 0, 'al recién reaparecido no se le promete un daño que no recibe');

  // ---- resumen al caer
  await listos(P, [[0, -6], [0, 6]]);
  await A.js('G.hp = 36; return 1;'); await espera(300);
  const caida = await B.js(`const D = await imp('modos/duelo.js'); D.leDi('${ids[0]}', 64); D.leDi('${ids[0]}', 0); ${HIT(ids[0], 60, 'cabeza', 'magnum')} ${HIT(ids[0], 60, 'cabeza', 'magnum')} await espera(60); return { q: v.yo.quien, sub: el('reapSub').textContent, vivo: v.yo.vivo };`);
  ok(!caida.vivo && /cabeza/.test(caida.sub) && /le quedaban 36/.test(caida.sub) && /64/.test(caida.sub), `al caer se dice con qué, cuánto le quedaba y cuánto le quitaste: «${caida.sub}»`);

  // ---- baja final: los dos caen casi a la vez
  await hasta(B, 'v.yo.vivo', 5000);
  await todos(P, 'v.yo.frags = 2; v.yo.muertes = 2; for (const f of coop.jugadores.values()) { f.frags = 2; f.muertes = 2; f.vidas = f.vidasFrag = 1; } Cb.C.vidas = 1; v.yo.invulT = 0; G.hp = 10; return 1;');
  await espera(200);
  await Promise.all([A.js(`${HIT(ids[1], 25)} return 1;`), espera(60).then(() => B.js(`${HIT(ids[0], 25)} return 1;`))]);
  await espera(300);
  const aun = await A.js("return { e: G.estado, a: el('alerta').textContent || (V.escena() && (V.escena().estado.cierre || V.escena().enVital()) ? 'escena final' : '') };");
  ok(aun.e === 'juego' && /final/i.test(aun.a), `la baja que decide se alcanza a ver: «${aun.a}»`);
  await Promise.all(P.map((p) => hasta(p, "G.estado === 'fin'", 6000))); // con la cámara lenta del tiro que decide (vital.mjs)
  const st = await todos(P, 'const s = G.modo.fin(); return { t: s.titulo, tabla: s.tabla.map((x) => [x.id, x.frags, x.muertes, x.vidas]) };');
  ok(st.every((x) => x.t === 'vs.empate') && JSON.stringify(st[0].tabla) === JSON.stringify(st[1].tabla), `se dieron a la vez: empate en los dos (${JSON.stringify(st[0].tabla)})`);

  // ---- revancha
  await todos(P, "el('btnOtraVez').click(); return 1;"); // sin cámara en las pruebas: responde enseguida
  const otra = await Promise.all(P.map((p) => hasta(p, "G.estado === 'juego' && !v.terminado && v.yo.frags === 0", 5000)));
  ok(otra.every(Boolean), 'los dos tocan Revancha y empieza sola, sin pasar por la sala');
  // y la gana B: aparece la serie
  await listos(P, [[0, -6], [0, 6]]);
  await A.js(`Cb.C.vidas = 1; ${HIT(ids[1], 60, 'cuerpo', 'magnum')} ${HIT(ids[1], 60, 'cuerpo', 'magnum')} return 1;`);
  await B.js("coop.jugadores.get('host').vidas = 1; return 1;");
  await Promise.all(P.map((p) => hasta(p, "G.estado === 'fin'", 4000)));
  const se = await todos(P, "await espera(50); return { s: G.modo.fin().serie, h: el('mdTabla') && 1 };");
  ok(se.every((x) => x.s && x.s.find((y) => y.nombre === 'J1').n === 1 && x.s.find((y) => y.nombre === 'J0').n === 0), `marcador de la serie igual en los dos (${JSON.stringify(se[0].s)})`);
  await B.js("el('btnOtraVez').click(); return 1;"); await espera(300);
  const uno = await A.js('return { r: Co.revancha(), e: G.estado };');
  ok(uno.e === 'fin' && uno.r.quieren[0] === 'J1' && !uno.r.pedida, 'si solo uno la pide, al otro se le avisa y no empieza');

  // ---- la pose que quedó en camino no entra en la partida nueva
  await A.js("el('btnOtraVez').click(); return 1;");
  await Promise.all(P.map((p) => hasta(p, "G.estado === 'juego' && !v.terminado", 4000)));
  await espera(300);
  const vieja = await A.js(`const f = coop.jugadores.get('${ids[1]}'); V.recibir({ t: 'ps', x: 0, z: 0, a: 0, p: 0, hp: 0, v: 0, i: 0, s: 0, f: 2, m: 3, l: 0, pt: v.partida + 1 }, f.id, f); return { v: f.vidas, e: f.eliminado };`);
  ok(vieja.v === 3 && !vieja.e, 'una pose atrasada de la partida anterior no deja eliminado al rival en la revancha');
  await sinErrores(P); await todos(P, 'Co.cerrar(); return 1;');
}

async function recarga() {
  const P = await sala(3), [A, B, C] = P, ids = await todos(P, 'return coop.myId;');
  await empezar(P, { modo: 'todos', vidas: 3, tiempo: 300 });
  await listos(P, [[0, -6], [0, 6], [9, 0]]);
  // B cae una vez y elimina una vez; queda con 55 de vida
  await B.js(`${HIT(ids[0], 60, 'cuerpo', 'magnum')} ${HIT(ids[0], 60, 'cuerpo', 'magnum')} return 1;`); await hasta(B, 'v.yo.vivo', 5000);
  await C.js(`v.yo.invulT = 0; ${HIT(ids[1], 60, 'cuerpo', 'magnum')} ${HIT(ids[1], 60, 'cuerpo', 'magnum')} return 1;`);
  await B.js('v.yo.invulT = 0; G.hp = 55; return 1;'); await espera(2400);
  const url = await B.js('return String(location.href);');
  const sesion = await B.js("for (const f of globalThis._wl.pagehide || []) f({}); await espera(5); return Object.fromEntries(globalThis._sesion);");
  await B.w.terminate();
  await espera(700);
  ok(await A.js(`return coop.jugadores.has('${ids[1]}') && !v.terminado;`), 'recarga la página: el anfitrión le guarda el puesto y la partida sigue');
  const N = lanzar(url, { sesion, reloj: B.reloj }); await N.listo;
  const volvio = await hasta(N, "G.estado === 'juego' || G.estado === 'pausa'", 6000);
  await espera(500);
  const x = await N.js('return { id: coop.myId, m: marcador(), hp: Math.round(G.hp), e: G.estado, p: (await imp("screens.js")).pantallaActual(), s: Math.round(v.restante) };');
  const y = await A.js('return { m: marcador(), s: Math.round(v.restante), n: Co.total() };');
  ok(volvio && x.id === ids[1], `la página nueva vuelve sola a su puesto (${x.id})`);
  ok(JSON.stringify(x.m) === JSON.stringify(y.m) && Math.abs(x.s - y.s) <= 1, `con sus bajas, caídas y vidas, y el reloj de todos (${JSON.stringify(x.m)})`);
  ok(x.hp <= 55, `sin curarse por recargar (vida ${x.hp})`);
  ok(x.e === 'pausa' && x.p === 'pPausa', 'espera un toque en Seguir para el sonido y la cámara');
  await N.js("el('btnSeguir').click(); v.yo.invulT = 0; return 1;"); await espera(400);
  // sigue siendo un jugador completo: cae y todos lo cuentan (antes repetía el número de su primera caída)
  await N.js(`${HIT(ids[0], 60, 'cuerpo', 'magnum')} return 1;`); await espera(400);
  const z = await todos([A, C, N], 'return JSON.stringify(marcador());');
  ok(z.every((k) => k === z[0]) && JSON.parse(z[0]).find((k) => k[0] === ids[1])[2] === 2, `si cae después de volver, todos lo cuentan (${z[0]})`);
  // quien sale con el botón no deja a nadie esperando
  await C.js('Co.cerrar(); return 1;'); await espera(500);
  ok(!(await A.js(`return coop.jugadores.has('${ids[2]}');`)), 'quien sale con el botón sale de una vez');
  ok(await N.js('return (await imp("coop.js")).vueltaPendiente() !== null;') && !(await C.js('return Co.vueltaPendiente();')), 'y no le queda nota para volver');
  await sinErrores([A, C, N]);
}

// Lo que encontró la segunda revisión del código (23 dic): recargar con mala señal, recargar para curarse, la revancha
// cuando el otro ya volvió a la sala y el doble toque del anfitrión.
async function rincones() {
  const cerrarPagina = async (p) => { const s = await p.js("for (const f of globalThis._wl.pagehide || []) f({}); await espera(5); return Object.fromEntries(globalThis._sesion);"); await p.w.terminate(); return s; };
  const P = await sala(3), [A, B, C] = P, ids = await todos(P, 'return coop.myId;');
  const url = await B.js('return String(location.href);');
  await empezar(P, { modo: 'todos', vidas: 3, tiempo: 300 });
  await listos(P, [[0, -6], [0, 6], [9, 0]]);
  await B.js('G.hp = 12; Gr.inv.granadas = 0; G.inv[0].cargador = 3; return 1;'); await espera(300);
  const s1 = await cerrarPagina(B);
  // le disparan mientras no está; la página nueva no tiene señal los primeros segundos y recarga otra vez sin haber vuelto
  await espera(2700); await A.js(`v.acc.set('${ids[1]}', { dano: 27, arma: 'pistola' }); G.modo.finDisparo(); return 1;`);
  const N1 = lanzar(url, { sesion: s1, reloj: B.reloj, red: { ms: 0, corte: 6000 } }); await N1.listo; await espera(400);
  const s2 = await cerrarPagina(N1);
  const N = lanzar(url, { sesion: s2, reloj: B.reloj, red: { ms: 0, corte: 3500 } }); await N.listo;
  ok(await N.js("return !el('reconectando').hidden && el('reconectando').classList.contains('llena');"), 'mientras vuelve, la pantalla lo dice y tapa lo de atrás');
  ok(await hasta(N, "G.estado === 'pausa' && coop.myId", 16000), 'recarga dos veces y sin señal al principio: insiste hasta volver');
  const x = await N.js("return { hp: Math.round(G.hp), g: Gr.inv.granadas, c: G.inv[0].cargador, inv: v.yo.invulT, vivo: v.yo.vivo, vidas: Cb.C.vidas };");
  ok(x.vivo && x.hp === 12 && x.g === 0 && x.c === 3 && x.inv <= 0 && x.vidas === 3, `recargar no cura, no repone ni protege (${JSON.stringify(x)})`);
  await N.js("el('btnSeguir').click(); return 1;");
  // final y revancha de tres
  const Q = [A, N, C];
  await A.js('v.limite = 1; v.yo.frags = 1; return 1;'); await C.js(`v.yo.invulT = 0; ${HIT(ids[0], 60, 'cuerpo', 'magnum')} ${HIT(ids[0], 60, 'cuerpo', 'magnum')} return 1;`);
  ok((await Promise.all(Q.map((p) => hasta(p, "G.estado === 'fin'", 5000)))).every(Boolean), 'termina para los tres');
  await espera(1000);
  await N.js("el('btnOtraVez').click(); return 1;"); await espera(150);
  await A.js("el('btnOtraVez').click(); await espera(100); el('btnOtraVez').click(); return 1;"); await espera(300);
  ok((await todos(Q, 'return G.estado;')).every((e) => e === 'fin'), 'el doble toque del anfitrión no empieza sin quien falta');
  await espera(900); await A.js("el('btnOtraVez').click(); return 1;"); // ahora sí: sin esperar
  await espera(20); await C.js('Co.enviar({ t: "listo", v: true, pt: v.partida + 5 }); return 1;'); // un listo que se cruzó con el inicio
  ok((await Promise.all(Q.map((p) => hasta(p, "G.estado === 'juego'", 3000)))).every(Boolean), 'con otro toque empieza sin esperar');
  ok(await A.js('return Co.revancha().quieren.length === 0;'), 'y un "listo" que llegó tarde no queda para la siguiente');
  // el anfitrión se devuelve a la sala: el invitado que pide la revancha lo alcanza allá, no queda encerrado
  await espera(300);
  await A.js('v.limite = 1; v.yo.frags = 1; return 1;'); await C.js(`v.yo.invulT = 0; ${HIT(ids[0], 60, 'cuerpo', 'magnum')} ${HIT(ids[0], 60, 'cuerpo', 'magnum')} return 1;`);
  await Promise.all(Q.map((p) => hasta(p, "G.estado === 'fin'", 5000))); await espera(1000);
  await A.js("el('btnInvitarFin').click(); return 1;"); await espera(200);
  await N.js("el('btnOtraVez').click(); return 1;"); await espera(300);
  const l = await Promise.all([N, A].map((p) => p.js("return { p: (await imp('screens.js')).pantallaActual(), l: Co.lista().map((x) => [x.nombre, x.listo]) };")));
  ok(l[0].p === 'pSala' && l[1].l.find((q) => q[0] === 'J1')[1], `el anfitrión ya está en la sala: pedir la revancha lleva allá con el "listo" puesto (${JSON.stringify(l[1].l)})`);
  const b = await C.js("return { o: el('btnOtraVez').disabled, i: el('btnInvitarFin').hidden };");
  ok(!b.o && !b.i, 'quien sigue viendo el resultado puede volver a la sala');
  await sinErrores(Q);
}

const partes = [['duelo', duelo], ['recarga', recarga], ['rincones', rincones]];
await Promise.all(partes.filter(([n]) => n.includes(filtro)).map(async ([n, f]) => { try { await f(); } catch (e) { ok(false, `${n}: ${e.stack}`); } }));
await fin();
