// Carrera: misiones, medallas, lo que ven los demás, descanso y su lugar en el juego.
// Uso: node tests/crecimiento/carrera.mjs
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { instalar, el, errores } from '../juego/dom.mjs';

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const imp = (p) => import(pathToFileURL(base + p).href);
instalar({ W: 411, H: 914, url: 'http://localhost:8080/?app=1', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
const C = await imp('/js/carrera/calculo.js');
const { COBRO } = await imp('/js/cobro-config.js');
const Cod = await imp('/js/modos/reto-codigo.js');

console.log('méritos y rango');
const Rango = await imp('/js/modos/rango.js');
const guerra = (o) => ({ modo: 'guerra', guerra: 130, completa: true, gano: false, bajas: 3, porArma: { pistola: 3 }, oleada: 5, esc: 'casa', seguida: false, duracion: 150, ...o });
let r = C.aplicar(null, guerra({ seguida: false, bajas: 0, porArma: {} }), '2026-12-02');
ok(r.total === 0 && r.estado.ultima === '2026-12-02', 'una Guerra la suma rango.js: la carrera no la cuenta dos veces');
const suma = (d) => C.meritos(d).reduce((s, x) => s + x.n, 0);
ok(suma({ ...guerra(), modo: 'zombis', oleada: 50 }) <= 40 && suma({ ...guerra({ gano: true }), modo: 'reto', bajas: 50 }) <= Rango.PUNTOS.ganar, 'Zombis y los retos dan menos que ganar una Guerra');
ok(suma({ ...guerra({ completa: false }), modo: 'zombis' }) === 0, 'entrar y salir no da nada');
const x0 = Rango.mio().x, pr = Rango.premiar(250);
ok(pr.antes.n === 0 && pr.ahora.n === 1 && Rango.mio().x === x0 + 250 && Rango.mio().jugadas === 0, 'los méritos de la carrera suben el mismo rango, sin contar como partida de Guerra');
ok(Rango.premiar(NaN).sumo === 0 && Rango.premiar(-5).sumo === 0 && Rango.premiar(1e9).sumo === 2000, 'un número dañado no lo mueve');

console.log('misiones del mes');
let bien = true, sinPase = true, dosDeGuerra = true, cambian = 0;
const SOLO_ZOMBIS = ['bajasZ', 'oleadas', 'pistolaZ', 'lugar'];
for (let a = 2026; a < 2032; a++) for (let m = 1; m <= 12; m++) {
  const mes = `${a}-${String(m).padStart(2, '0')}`, l = C.misionesDe(mes);
  if (l.length !== 12 || new Set(l.map((x) => x.id)).size !== 12 || JSON.stringify(l) !== JSON.stringify(C.misionesDe(mes))) bien = false;
  if (new Set(l.filter((x) => !['bajasG', 'armaG'].includes(x.k)).map((x) => x.k)).size !== 8) bien = false;
  for (let b = 0; b < 4; b++) if (l.filter((x) => x.bloque === b && !SOLO_ZOMBIS.includes(x.k)).length !== 2) dosDeGuerra = false;
  for (const x of l) if ((x.esc && !COBRO.reglas.escenariosGratis.includes(x.esc)) || (x.arma && !Cod.ARMAS.includes(x.arma)) || x.k === 'infeccion' || x.k === 'equipos') sinPase = false;
  if (JSON.stringify(l) !== JSON.stringify(C.misionesDe(`${a}-${String(m % 12 + 1).padStart(2, '0')}`))) cambian++;
}
ok(bien, 'seis años: 12 por mes, iguales en todos los celulares y sin repetir las sociales ni las de Zombis');
ok(dosDeGuerra, 'en cada grupo, dos de Guerra y una de Zombis');
ok(sinPase && COBRO.reglas.guerraGratisHasta >= 2 && COBRO.reglas.armasGratis.includes('pistola'), 'ninguna pide el Pase: lugares, armas y duelo de 2 son los gratis de cobro-config.js');
ok(JSON.stringify(C.ESC_GRATIS) === JSON.stringify([...COBRO.reglas.escenariosGratis]), 'los lugares gratis son los mismos de cobro-config.js');
ok(cambian > 60, 'cambian de un mes a otro');
ok(C.abiertas('2026-12-07').length === 3 && C.abiertas('2026-12-08').length === 6 && C.abiertas('2026-12-31').length === 12, 'tres por semana, y las viejas siguen abiertas');
ok(C.proximas('2026-12-26') === '2027-01-01' && C.proximas('2026-12-03') === '2026-12-08' && C.ultimoDia('2028-02-10') === '2028-02-29', 'fechas de las próximas y fin de mes (con bisiesto)');

console.log('medallas');
let e = null;
const todo = { bajas: 200, porArma: { pistola: 200, escopeta: 200 }, gano: true, seguida: true };
for (const m of ['guerra', 'graba', 'graba', 'reto', 'guerra', 'guerra']) e = C.aplicar(e, { ...guerra(todo), modo: m }, '2026-12-30').estado;
ok(C.hechas(e, '2026-12') === 8 && e.medallas['2026-12'] === 2, `solo con Guerra se llega a plata (${C.hechas(e, '2026-12')} de 12)`);
for (const x of C.ESC_GRATIS) r = C.aplicar(r = null || e, { ...guerra(todo), modo: 'zombis', esc: x, oleada: 20 }, '2026-12-31'), e = r.estado;
ok(C.hechas(e, '2026-12') === 12 && e.medallas['2026-12'] === 3 && e.luce === '2026-12', 'con Zombis, oro; y se luce sola');
r = C.aplicar(e, guerra(), '2027-01-01');
ok(r.estado.mes === '2027-01' && r.estado.medallas['2026-12'] === 3, 'cambia el mes: misiones nuevas, y lo ganado se queda');
ok(C.MEDALLAS[2] <= 9, 'el oro no pide todas');

console.log('volver y faltar');
r = C.aplicar({ ...C.estadoInicial(), ultima: '2026-12-01' }, guerra(), '2026-12-20');
ok(r.renglones.find((x) => x.k === 'vuelta').n === 130, 'volver después de días da el doble en la primera partida');
r = C.aplicar(r.estado, guerra(), '2026-12-20');
ok(!r.renglones.some((x) => x.k === 'vuelta'), 'solo en la primera');
ok(C.sanear({ cumplidas: 9, medallas: { '2020-01': 2 }, ultima: '2020-01-01' }).medallas['2020-01'] === 2, 'años sin entrar: no se pierde nada');

console.log('datos dañados o de otro celular');
ok(C.sanear('x').mes === '' && C.sanear({ cumplidas: -5, prog: { '9.9': 4, '0.1': 'a' }, medallas: { hola: 3, '2026-13': 1, '2026-12': 9 }, luce: 'hola' }).medallas['2026-12'] === 3, 'lo guardado se limpia');
ok([null, 5, [], [8], [-1], ['<b>'], [1.5], [NaN]].every((x) => C.leerTarjeta(x) === null), 'una insignia inventada se ignora');
const l = C.leerTarjeta([3, '"><img src=x>', 3]);
ok(l && l.mes === '' && l.metal === 0, 'una medalla con texto raro no llega a la pantalla');
ok(JSON.stringify(C.leerTarjeta(C.tarjeta(e, 5))) === JSON.stringify({ n: 5, mes: '2026-12', metal: 3 }), 'la propia va y vuelve igual');

console.log('descanso');
const c = { jugado: 0, fin: 0, avisado: 0 };
const avisos = []; let t = 1e6;
for (let i = 1; i <= 12; i++) { t += 330; if (C.descanso(c, t, 300)) avisos.push(i); }
ok(avisos.join() === '4,8,12', `partidas de 5 minutos seguidas: avisa cada 20 (partidas ${avisos.join(', ')})`);
t += 1200; ok(!C.descanso(c, t, 300) && c.jugado === 300, 'una pausa de 10 minutos empieza la cuenta de nuevo');

console.log('en el juego');
await imp('/js/main.js');
const K = await imp('/js/crecimiento/index.js'), Carr = await imp('/js/carrera/index.js'), Post = await imp('/js/crecimiento/post-partida.js'), Lobby = await imp('/js/lobby.js');
await new Promise((x) => setTimeout(x, 50));
ok(Carr.lleva() && Post.extra.titulo && Lobby.adornos.jugador, 'baja sola y se engancha en el menú, el final y la sala');
const st = { versus: true, yo: 'a', razon: 'ultimo', titulo: 'vs.ganaste', tabla: [{ id: 'a', nombre: 'Ana', frags: 3, muertes: 1 }, { id: 'b', nombre: 'Beto', frags: 1, muertes: 3 }] };
const res = { duracion: 30, bajas: 3, bajasPorArma: { pistola: 3 }, oleada: 5, esc: 'casa' };
let d = K.datosCarrera(st, res, false);
ok(d.modo === 'guerra' && d.completa && d.gano && d.bajas === 3 && !d.seguida, 'una Guerra ganada rápido cuenta completa');
d = K.datosCarrera({ ...st, razon: 'solos', titulo: 'vs.todosSalieron' }, res, false);
ok(!d.completa && !d.gano, 'si el rival se va a los 30 segundos, no cuenta');
d = K.datosCarrera({ reto: true, papel: 'graba', yo: 4, porArma: { pistola: 4 } }, res, false);
ok(d.modo === 'graba' && d.bajas === 4 && d.porArma.pistola === 4, 'dejar un reto cuenta con sus bajas');
d = K.datosCarrera({ puntos: 10 }, res, true);
ok(d.modo === 'zombis' && d.retoDelDia, 'Zombis con el reto de hoy cumplido');
Rango._reiniciar(); localStorage.removeItem('sv.rango.v1'); Rango.premiar(190);
Carr.sumar({ ...guerra({ gano: true, bajas: 8 }), modo: 'graba' }, '2026-12-26');
const fin = Carr.htmlFin();
ok(/Subiste de rango: Soldado/.test(fin) && /méritos/.test(fin) && !/undefined|carr\.|NaN/.test(fin), 'el final muestra rango, méritos y misiones, sin textos sueltos');
Carr.abrir();
const capa = Carr.abierta();
ok(capa, 'la pantalla «Tu carrera» abre');
Carr.cerrar(); ok(!Carr.abierta(), 'y cierra');
ok(/Soldado/.test(Post.extra.titulo().html), 'el botón del menú dice el rango');
ok(Carr.insigniaDe(Carr.leerTarjeta([2, '2026-12', 1])).includes('Cabo') && Carr.insigniaDe(null) === '', 'insignia junto al nombre; sin datos, nada');

console.log('textos y reglas');
const src = ['calculo', 'insignias', 'index'].map((f) => readFileSync(`${base}/js/carrera/${f}.js`, 'utf8')).join('\n');
const es = (await imp('/i18n/es.js')).default, en = (await imp('/i18n/en.js')).default;
const claves = new Set([...src.matchAll(/'((?:carr|finde|sello)\.[\w.]*\w)'/g)].map((m) => m[1]));
for (let i = 0; i < Rango.NIVELES.length; i++) claves.add('rango.' + i);
for (const i of [1, 2, 3]) claves.add('carr.metal.' + i);
for (const k of ['partida', 'bajas', 'victoria', 'oleadas', 'mision', 'misiones', 'reto', 'vuelta']) claves.add('carr.por.' + k);
for (const m of C.misionesDe('2026-12')) claves.add(m.n === 1 ? `carr.mision.${m.k}1` : 'carr.mision.' + m.k);
for (const k of ['bajasG', 'armaG']) claves.add('carr.mision.' + k);
for (const k of Object.keys(C.REGLAS_FINDE)) claves.add('finde.regla.' + k), claves.add('finde.desc.' + k);
const falta = [...claves].filter((k) => !(k in es) || !(k in en));
ok(!falta.length, `${claves.size} textos en los dos idiomas${falta.length ? ' → faltan: ' + falta.join(', ') : ''}`);
ok(!/setInterval|cuenta regresiva/i.test(src) && !/purchase|otorgar|comprar\(/.test(src), 'sin cuentas regresivas y sin comprar desde aquí');
ok(errores.length === 0, `sin errores (${errores.length})`);
void el;
setTimeout(() => process.exit(process.exitCode || 0), 50);
