// Premio por invitar (regla local) y su conexión con la sala y el fin de partida; tabla con amigos.
// Uso: node tests/crecimiento/invitaciones.mjs
import { pathToFileURL } from 'node:url';
import { instalar, el, errores } from '../juego/dom.mjs';

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 411, H: 914, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
const I = await import(pathToFileURL(base + '/js/crecimiento/invitaciones.js').href);
const A = await import(pathToFileURL(base + '/js/crecimiento/amigos.js').href);

console.log('regla del premio');
const ID = (n) => `aaaaaaaa-bbbb-4ccc-8ddd-${String(n).padStart(12, '0')}`;
const yo = ID(0), hoy = '2026-12-22';
let r = I.premiarPartida(null, { yo, soyAnfitrion: true, idsInvitados: [ID(1)], duracion: 200, terminada: true }, hoy);
ok(r.dias === 1 && r.premiados[0] === ID(1) && r.estado.diasExtra === 1, 'anfitrión: amigo nuevo que jugó una partida completa = +1 día');
let r2 = I.premiarPartida(r.estado, { yo, soyAnfitrion: true, idsInvitados: [ID(1)], duracion: 300, terminada: true }, hoy);
ok(r2.dias === 0, 'el mismo amigo no premia dos veces');
ok(I.premiarPartida(null, { yo, soyAnfitrion: true, idsInvitados: [ID(2)], duracion: I.MIN_SEGUNDOS - 1, terminada: true }, hoy).dias === 0, `partida de menos de ${I.MIN_SEGUNDOS} s no cuenta`);
ok(I.premiarPartida(null, { yo, soyAnfitrion: true, idsInvitados: [ID(2)], duracion: 500, terminada: false }, hoy).dias === 0, 'partida sin terminar no cuenta');
ok(I.premiarPartida(null, { yo, soyAnfitrion: true, idsInvitados: [yo, 'x', '<script>'], duracion: 500, terminada: true }, hoy).dias === 0, 'ni yo mismo ni ids inválidos');
const inv = I.premiarPartida(null, { yo: ID(5), soyAnfitrion: false, idsAnfitrion: [ID(9), ID(8)], idsInvitados: [ID(7)], duracion: 120, terminada: true }, hoy);
ok(inv.dias === 1 && inv.premiados[0] === ID(9), 'invitado: solo cuenta al anfitrión que lo invitó (no a otros invitados)');
let e = null, total = 0;
r = I.premiarPartida(e, { yo, soyAnfitrion: true, idsInvitados: [1, 2, 3, 4, 5].map(ID), duracion: 300, terminada: true }, hoy);
ok(r.dias === I.MAX_POR_DIA, `máximo ${I.MAX_POR_DIA} premios por día (sala de 5 amigos nuevos → ${r.dias})`);
r = I.premiarPartida(r.estado, { yo, soyAnfitrion: true, idsInvitados: [4, 5].map(ID), duracion: 300, terminada: true }, '2026-12-23');
ok(r.dias === 2, 'al día siguiente cuentan los que faltaban');
e = I.estadoInicial();
for (let d = 0; d < 20; d++) { const x = I.premiarPartida(e, { yo, soyAnfitrion: true, idsInvitados: [0, 1, 2].map((k) => ID(100 + d * 3 + k)), duracion: 300, terminada: true }, `2027-01-${String(d + 1).padStart(2, '0')}`); e = x.estado; total += x.dias; }
ok(total === I.MAX_TOTAL && e.diasExtra === I.MAX_TOTAL, `tope total de ${I.MAX_TOTAL} días`);
ok(I.nivelInsignia(0) === 0 && I.nivelInsignia(1) === 1 && I.nivelInsignia(3) === 2 && I.nivelInsignia(12) === 3, 'insignia de reclutador por niveles (1, 3, 10)');

console.log('tabla con amigos');
let ta = A.sumarPartida(null, { puntos: 800, bajas: 10 }, [{ idCrec: ID(1), nombre: 'Ana', puntos: 1200, bajas: 15 }, { nombre: 'Leo', puntos: 300, bajas: 4 }], hoy);
ta = A.sumarPartida(ta, { puntos: 900, bajas: 12 }, [{ idCrec: ID(1), nombre: 'Ana P', puntos: 700, bajas: 9 }], hoy);
const filas = A.tabla(ta, 'Yo');
ok(filas.length === 3 && filas[0].nombre === 'Ana P' && filas[0].mejor === 1200, 'guarda el mejor de cada amigo (por id, aunque cambie el nombre)');
ok(filas.find((f) => f.yo).mejor === 900, 'incluye tu mejor puntaje jugando con amigos');
ok(Object.values(ta.amigos).find((x) => x.nombre === 'Ana P').partidas === 2, 'cuenta partidas juntos');
let mucho = null; for (let i = 0; i < 30; i++) mucho = A.sumarPartida(mucho, { puntos: 1 }, [{ nombre: 'J' + i, puntos: i }], `2027-02-${String((i % 28) + 1).padStart(2, '0')}`);
ok(Object.keys(mucho.amigos).length === A.MAX, `máximo ${A.MAX} amigos guardados`);
ok(A.tabla(A.estadoInicial(), 'Yo').length === 0, 'sin amigos no se muestra tabla');

console.log('integración: saludo en la sala + fin de partida');
await import(pathToFileURL(base + '/js/main.js').href);
const C = await import(pathToFileURL(base + '/js/crecimiento/index.js').href);
const Co = await import(pathToFileURL(base + '/js/coop.js').href);
const { G } = globalThis.__juego;
const oy = {}, enviados = [];
const sesion = { send: (m) => enviados.push(m), on: (ev, f) => { (oy[ev] = oy[ev] || []).push(f); }, off() {}, close() {} };
Co.coop.s = sesion; Co.coop.host = true; Co.coop.codigo = 'ABCDE';
Co.coop.jugadores.set('g1', { id: 'g1', nombre: 'Ana', conectado: true, score: 1500, kills: 20 });
C.tic();
ok(enviados.some((m) => m.t === 'crec' && typeof m.id === 'string' && m.id.length >= 8), 'al abrir sala saluda con el id anónimo (sin nombre ni datos personales)');
ok((oy.message || []).length === 1 && (oy['peer-join'] || []).length === 1, 'escucha mensajes y entradas de la sala');
oy.message[0]({ t: 'crec', v: 1, id: ID(42) }, 'g1');
ok(C._ids.get('g1') === ID(42), 'guarda el id anónimo del invitado');
G.estado = 'juego'; G.bajas = 0;
C.tic();
ok(C._partida.activa && C._partida.sala, 'detecta el inicio de una partida en sala');
C._partida.inicio = Date.now() - 150000;
G.bajas = 7; C.tic();
const res = C.alFin({ puntos: 900, equipo: 2400, oleada: 5, record: 900, nuevo: false, coop: true, bajas: 7 });
ok(res && res.premio && res.premio.dias === 1 && res.premio.nombres[0] === 'Ana', 'fin de partida: +1 día de prueba por Ana');
const Post = await import(pathToFileURL(base + '/js/crecimiento/post-partida.js').href);
ok(/Ana jugó contigo por tu enlace/.test(Post._panel().innerHTML) && !/día de prueba/.test(Post._panel().innerHTML), 'sin la prueba conectada no promete días: muestra la insignia');
I.conectarPremio(); Post.pintarFin(res);
ok(/\+1 día de prueba completa para ti y para Ana/.test(Post._panel().innerHTML), 'con la prueba conectada: "+1 día de prueba completa para ti y para Ana"');
ok(I.diasExtraPrueba() === 1, 'diasExtraPrueba() lo expone para la prueba de 3 días');
ok(res.amigos && Object.values(res.amigos.amigos).some((a) => a.nombre === 'Ana' && a.mejor === 1500), 'tabla con amigos guarda el puntaje de Ana');
C._partida.activa = false; G.estado = 'juego'; C.tic(); C._partida.inicio = Date.now() - 150000;
ok(C.alFin({ puntos: 100, coop: true, bajas: 1 }).premio === null, 'segunda partida con Ana: sin premio repetido');
Co.coop.s = null; Co.coop.jugadores.clear(); G.estado = 'titulo'; C.tic();
ok(errores.length === 0, `sin errores (${errores.length})`);
