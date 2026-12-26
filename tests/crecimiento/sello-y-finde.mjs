// Sello del mes, fin de semana de Guerra, ayuda en Zombis y devoluciones.
// Uso: node tests/crecimiento/sello-y-finde.mjs
import { pathToFileURL } from 'node:url';
import { instalar, el, errores } from '../juego/dom.mjs';

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const imp = (p) => import(pathToFileURL(base + p).href), pausa = (ms) => new Promise((r) => setTimeout(r, ms));
instalar({ W: 411, H: 914, url: 'http://localhost:8080/?app=1', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, nombre: 'Ana' }) } });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
const C = await imp('/js/carrera/calculo.js'), Cuenta = await imp('/js/cuenta.js'), { COBRO } = await imp('/js/cobro-config.js');

console.log('sello del mes');
ok(Cuenta.selloPuesto() === 'cerco' && Cuenta.selloMes() === null, 'sin medallas, el sello de todos');
ok(['mes12.2', 'mes01.1'].every((x) => Cuenta.selloValido(x) === x), 'el que llega de otro celular se entiende');
ok(['mes13.1', 'mes00.1', 'mes12.4', 'mes12.0', 'mes1.1', 'mes12.2 ', ['mes12.2'], null, {}, 'garras', '__proto__'].every((x) => Cuenta.selloValido(x) === 'cerco'), 'uno inventado sale como el de todos');
ok(!COBRO.productos.some((p) => p.da && Cuenta.esSelloMes(p.da.sello)), 'no está entre lo que se vende');
ok(!Cuenta.ponerSelloMes('sirena') && Cuenta.selloPuesto() === 'cerco', 'por aquí no se pone uno de pago');
Cuenta.ponerSelloMes('mes12.2'); ok(Cuenta.selloPuesto() === 'mes12.2', 'se pone');
Cuenta.otorgar('sello_garra', {}); ok(Cuenta.selloPuesto() === 'garra', 'comprar uno lo estrena');
Cuenta.ponerSelloMes('mes12.2'); ok(Cuenta.selloPuesto() === 'mes12.2' && Cuenta.aspectos().comprados.includes('sello_garra'), 'volver al del mes no pierde el comprado');
Cuenta.ponerSello('sello_garra'); ok(Cuenta.selloPuesto() === 'garra', 'y se puede cambiar otra vez');
Cuenta.ponerSello(null); Cuenta.ponerSelloMes(''); ok(Cuenta.selloPuesto() === 'cerco' && Cuenta.selloMes() === '', 'quitárselo se respeta');
const Sello = await imp('/js/modos/sello.js');
let trazos = 0; globalThis.Path2D = class { constructor(d) { if (!/^M/.test(d)) throw new Error('trazo'); trazos++; } };
const pincel = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 50 }) : /^create/.test(String(k)) ? () => ({ addColorStop(p, c) { if (!c) throw new Error('color'); } }) : () => {}), set: (o, k, v) => { if (/Style$/.test(String(k)) && !v) throw new Error('color'); o[k] = typeof v === 'number' || typeof v === 'string' ? v : v; return true; } });
let dibuja = true;
try { for (let m = 1; m <= 12; m++) for (const k of [1, 2, 3]) for (const s of [0, 0.3, 1.5, 2.5]) Sello.dibujar(pincel, 411, 914, s, { id: `mes${String(m).padStart(2, '0')}.${k}`, nombre: 'Ana', mio: k === 1 }); } catch (e) { dibuja = false; console.error(e); }
ok(dibuja && trazos === 144, 'los 12 meses y los tres metales se dibujan');

console.log('fin de semana de Guerra');
let bien = true; const reglas = new Set();
for (let a = 2026; a < 2036; a++) for (let m = 1; m <= 12; m++) {
  const mes = `${a}-${String(m).padStart(2, '0')}`, f = C.finde(mes), dia = (x) => new Date(x + 'T12:00:00Z').getUTCDay();
  if (dia(f.ini) !== 5 || dia(f.fin) !== 0 || f.ini.slice(0, 7) !== mes || f.fin.slice(0, 7) !== mes || +f.ini.slice(8) < 15) bien = false;
  reglas.add(f.regla);
}
ok(bien && reglas.size === 3, 'diez años: siempre de viernes a domingo, dentro del mes, con las tres reglas por turnos');
ok(JSON.stringify(C.findeProximo('2026-12-26')) === JSON.stringify({ ini: '2027-01-15', fin: '2027-01-17', regla: 'una', activo: false, cerca: false }), 'pasado el de diciembre, el próximo es del 15 al 17 de enero');
ok(!C.findeProximo('2027-01-10').cerca && C.findeProximo('2027-01-11').cerca && !C.findeProximo('2027-01-14').activo && C.findeProximo('2027-01-15').activo && C.findeProximo('2027-01-17').activo && !C.findeProximo('2027-01-18').cerca, 'se anuncia desde el lunes y se acaba el domingo de verdad');
ok(C.esDelFinde('2027-01-16', { vidas: 1 }) && !C.esDelFinde('2027-01-16', { vidas: 3 }) && !C.esDelFinde('2027-01-20', { vidas: 1 }) && !C.esDelFinde('2027-01-16', null), 'cuenta solo con sus reglas y en su fecha');
const Versus = await imp('/js/modos/versus.js'), Co = await imp('/js/coop.js');
ok(Object.values(C.REGLAS_FINDE).every((r) => Versus.vidasValidas(r.vidas) === r.vidas && Co.TIEMPOS.includes(r.tiempo)), 'las reglas son opciones que la sala ya tiene');
const g = { modo: 'guerra', completa: true, finde: true, bajas: 0, porArma: {}, duracion: 200, guerra: 40 };
let r = C.aplicar(null, g, '2027-01-16'); r = C.aplicar(r.estado, g, '2027-01-16');
ok(r.avances.some((x) => x.mision.k === 'finde' && x.lista) && C.hechas(r.estado, '2027-01') >= 1 && r.estado.prog.f === 2, 'dos partidas cumplen su misión');
r = C.aplicar(r.estado, g, '2027-01-17'); ok(!r.avances.some((x) => x.mision.k === 'finde'), 'y no da más por repetirla');
ok(C.medallaPor(9) === 3 && C.misionesDe('2027-01').length === 12, 'el oro se alcanza sin el fin de semana');

console.log('en el juego');
await imp('/js/main.js');
const K = await imp('/js/crecimiento/index.js'), Carr = await imp('/js/carrera/index.js'), TU = await imp('/js/tienda-ui.js'), Lobby = await imp('/js/lobby.js'), MUI = await imp('/js/modos-ui.js');
const { G, Z, paso } = globalThis.__juego;
await pausa(80);
localStorage.removeItem('sv.sello.mes.v1');
const mes = new Date().toISOString().slice(0, 7), prog = {}; C.misionesDe(mes).slice(0, 2).forEach((m) => { prog[m.id] = m.n; });
const tercera = C.abiertas(mes + '-31').find((m) => m.k === 'guerras'); delete prog[tercera.id];
for (const m of C.misionesDe(mes)) if (Object.keys(prog).length < 2 && m.id !== tercera.id) prog[m.id] = m.n;
prog[tercera.id] = tercera.n - 1;
localStorage.setItem('sv.carrera.v1', JSON.stringify({ mes, prog, medallas: {}, luce: '' }));
TU.abrir(); await pausa(20);
let h = TU._capas().cuerpo.innerHTML;
ok(/Se gana jugando/.test(h) && /Llevas 2 de 3 misiones/.test(h) && h.indexOf('data-item="selloMes"') < h.indexOf('data-item="sello_sirena"'), 'la tienda lo muestra con los que se venden, sin precio y con lo que falta');
ok(/Cómo pedir una devolución/.test(h) && /48 horas/.test(h) && /play\.google\.com/.test(h) && /ley de tu país/.test(h), 'y dice cómo pedir una devolución');
ok(!/undefined|sello\.mes|devol\.|NaN/.test(h), 'sin textos sueltos');
Carr.sumar({ modo: 'guerra', completa: true, gano: true, bajas: 0, porArma: {}, duracion: 200, guerra: 100 }, mes + '-31');
ok(Cuenta.selloPuesto() === `mes${mes.slice(5)}.1` && /ya firma tus victorias/.test(Carr.htmlFin()), 'al ganar el bronce el sello se pone solo, y el final lo dice');
TU.repintar(); h = TU._capas().cuerpo.innerHTML; ok(/Es tuyo y se guarda en este celular/.test(h) && /data-carr="sello-quitar"/.test(h), 'la tienda pasa a «En uso»');
ok(/Sello de/.test(TU.estilo().texto), `la sala lo dice en «Tu estilo» (${TU.estilo().texto})`);
TU.cerrar();
Carr.abrir(); Carr.cerrar();

// las reglas del fin de semana no se quedan pegadas a tus salas
Object.assign(Lobby.opcionesSala, { vidas: 4, tiempo: 600, mixto: false, reglas: 'equipos', modo: 'equipos' });
localStorage.setItem('sv.sala.antes.v1', JSON.stringify({ vidas: 4, tiempo: 600, mixto: false, reglas: 'equipos' }));
Lobby.elegir({ modo: 'guerra', lugar: 'remoto', reglas: 'todos', vidas: 1, tiempo: 300 });
ok(Lobby.opciones().vidas === 1 && Lobby.opciones().modo === 'todos', 'la sala del fin de semana nace con una vida');
G.estado = 'titulo'; el('pTitulo').hidden = false; for (let i = 0; i < 8; i++) K.tic();
ok(Lobby.opciones().vidas === 4 && Lobby.opciones().tiempo === 600 && Lobby.opciones().modo === 'equipos', 'al volver al menú, tus reglas quedan como estaban');
MUI.evento.linea = () => '<button data-evento>x</button>'; ok(/data-evento/.test(MUI.html()), 'la línea sale en la tarjeta de Guerra');

console.log('ayuda en Zombis');
const A = Carr.Ayuda; localStorage.removeItem('sv.ayuda.v1');
A.anotar({ oleada: 2, duracion: 60 }); ok(!A.toca(), 'una partida corta no la pide');
A.anotar({ oleada: 1, duracion: 3 }); ok(!A.toca(), 'salirse al empezar no cuenta');
A.anotar({ oleada: 3, duracion: 90 }); ok(A.toca(), 'dos seguidas, sí');
const J = await imp('/js/game.js');
J.nuevaPartida(false); J.iniciarOleada(1); G.estado = 'juego'; K._partida.activa = false; K.tic();
ok(G.ayuda && Z.mundo.calma === J.CALMA, 'la partida arranca con zombis más lentos');
J.iniciarOleada(4); const media = Z.mundo.calma; J.iniciarOleada(5);
ok(media > J.CALMA && media < 1 && Z.mundo.calma === 1, 'se va sola: a la mitad en la oleada 4 y nada desde la 5');
J.nuevaPartida(false); ok(!G.ayuda && Z.mundo.calma === 1, 'cada partida empieza limpia');
J.nuevaPartida(true); J.iniciarOleada(1); K._partida.activa = false; K.tic(); ok(!G.ayuda && Z.mundo.calma === 1, 'en cooperativo no: todos ven los mismos zombis');
J.nuevaPartida(false); G.modo = { id: 'todos', alSalir() {} }; J.ponerAyuda(); ok(Z.mundo.calma === 1, 'en Guerra tampoco'); G.modo = null;
A.anotar({ oleada: 6, duracion: 200 }); ok(!A.toca(), 'con una buena partida se quita');
void paso;
ok(errores.length === 0, `sin errores (${errores.length})`);
setTimeout(() => process.exit(process.exitCode || 0), 50);
