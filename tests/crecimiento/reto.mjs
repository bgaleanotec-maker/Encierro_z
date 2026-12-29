// Reto diario: determinista por fecha, coherente con escenarios/armas reales, progreso y cumplidos.
// Uso: node tests/crecimiento/reto.mjs
import { pathToFileURL } from 'node:url';
import { instalar } from '../juego/dom.mjs';

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 411, H: 914, url: 'http://localhost:8080/' });
const R = await import(pathToFileURL(base + '/js/crecimiento/reto-diario.js').href);
const Esc = await import(pathToFileURL(base + '/js/escenarios.js').href);
const W = await import(pathToFileURL(base + '/js/weapons.js').href);

console.log('reto diario');
// 1. determinismo: misma fecha, mismo reto (dos llamadas y una "instalación" distinta)
const FIJO = 'bajasArmaEsc:20:pistola:apagon';
const a = R.retoDelDia('2026-12-23'), b = R.retoDelDia('2026-12-23');
ok(JSON.stringify(a) === JSON.stringify(b), `misma fecha, mismo reto (${a.id})`);
ok(a.id === FIJO, `valor fijo conocido para 2026-12-23 (si cambia, cambia el reto de todos): ${a.id}`);
ok(R.retoDelDia('2026-12-22').tipo === 'conAmigo', '2026-12-22: "Juega una partida con un amigo"');
const tipos = {}, dias = [];
for (let i = 0; i < 365; i++) { const d = new Date(Date.UTC(2027, 0, 1 + i, 12)).toISOString().slice(0, 10); const r = R.retoDelDia(d); tipos[r.tipo] = (tipos[r.tipo] || 0) + 1; dias.push(r); }
ok(Object.keys(tipos).length === 4 && Object.values(tipos).every((n) => n >= 20), 'en un año salen los 4 tipos: ' + JSON.stringify(tipos));
let repetidos = 0; for (let i = 1; i < dias.length; i++) if (dias[i].id === dias[i - 1].id) repetidos++;
ok(repetidos < 30, `pocos días seguidos con el mismo reto (${repetidos}/364)`);

// 2. coherente con el juego
const { COBRO } = await import(pathToFileURL(base + '/js/cobro-config.js').href);
ok(R.ESCENARIOS.every((e) => Esc.ORDEN.includes(e) && COBRO.reglas.escenariosGratis.includes(e)), 'los lugares del reto existen y son gratis después de la prueba');
ok(R.ARMAS_RETO.every((x) => COBRO.reglas.armasGratis.includes(x)), 'las armas del reto también');
const lista = (W.ARMAS || W.DEFS || Object.values(W).find((v) => Array.isArray(v) && v[0] && v[0].id)) || [];
const libres = lista.filter((d) => d && d.id && !d.soloApp).map((d) => d.id);
ok(libres.length === 0 || R.ARMAS_RETO.every((x) => libres.includes(x)), `armas del reto se usan sin la app (${R.ARMAS_RETO.join(', ')}${libres.length ? ' ⊂ ' + libres.join(', ') : ', lista de armas no exportada'})`);
const t = (k, p) => k + JSON.stringify(p || {});
ok(R.textoReto(a, t).startsWith('crec.reto.bajasArmaEsc'), 'texto del reto usa crec.reto.<tipo>');

// 3. progreso dentro del día
const hoy = '2026-12-23';
let e = R.estadoInicial();
let r = R.aplicarPartida(e, { esc: 'apagon', bajasPorArma: { pistola: 12, escopeta: 30 }, bajas: 42, oleada: 3, jugadores: 1, duracion: 200 }, hoy);
ok(r.estado.valor === 12 && !r.recienCumplido, 'suma solo las bajas con el arma y escenario del reto (12/20)');
r = R.aplicarPartida(r.estado, { esc: 'niebla', bajasPorArma: { pistola: 30 }, bajas: 30, oleada: 4 }, hoy);
ok(r.estado.valor === 12, 'en otro escenario no suma');
r = R.aplicarPartida(r.estado, { esc: 'apagon', bajasPorArma: { pistola: 9 }, bajas: 9, oleada: 2 }, hoy);
ok(r.recienCumplido && r.estado.hecho && r.estado.total === 1, 'se cumple al sumar entre partidas; va 1');
r = R.aplicarPartida(r.estado, { esc: 'apagon', bajasPorArma: { pistola: 9 } }, hoy);
ok(!r.recienCumplido && r.estado.total === 1, 'cumplir dos veces el mismo día cuenta una');

// 4. los cumplidos se acumulan y no se pierden por faltar
const ayer = r.estado;
const d24 = '2026-12-24', r24 = R.retoDelDia(d24);
ok(R.progresoHoy(ayer, d24).valor === 0 && R.progresoHoy(ayer, d24).total === 1, 'día nuevo: progreso en 0, los cumplidos siguen');
const partidaQueCumple = (reto) => ({ esc: reto.esc || 'apagon', bajasPorArma: { [reto.arma || 'pistola']: reto.n }, bajas: reto.n, oleada: reto.n, jugadores: 2, duracion: 120 });
r = R.aplicarPartida(ayer, partidaQueCumple(r24), d24);
ok(r.recienCumplido && r.estado.total === 2, `otro día cumplido (${r24.id}): 2`);
const d9 = '2027-01-09';
ok(R.progresoHoy(r.estado, d9).total === 2, 'dos semanas sin entrar: siguen siendo 2');
r = R.aplicarPartida(r.estado, partidaQueCumple(R.retoDelDia(d9)), d9);
ok(r.estado.total === 3, 'al volver, 3');
localStorage.setItem('sv.crec.reto.v1', JSON.stringify({ racha: 2, mejorRacha: 5, ultimaCumplida: '2026-12-20' }));
ok(R.cargar().total === 5 && !('racha' in R.cargar()), 'lo guardado por la versión con racha se convierte (la mejor racha cuenta como cumplidos)');
localStorage.removeItem('sv.crec.reto.v1');

// 5. tipos especiales
const ol = { fecha: 'x', tipo: 'oleada', n: 5 };
ok(R.aporte(ol, { oleada: 4 }) === 4, 'oleada: aporta la oleada alcanzada');
ok(R.aporte({ tipo: 'conAmigo', n: 1 }, { jugadores: 2, duracion: 30 }) === 0 && R.aporte({ tipo: 'conAmigo', n: 1 }, { jugadores: 2, duracion: 61 }) === 1, 'con amigo: cuenta si fueron 2+ y duró al menos 1 minuto');
const dOl = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2027, 2, 1 + i, 12)).toISOString().slice(0, 10)).find((d) => R.retoDelDia(d).tipo === 'oleada');
let eo = R.aplicarPartida(null, { oleada: 3 }, dOl).estado;
eo = R.aplicarPartida(eo, { oleada: 2 }, dOl).estado;
ok(eo.valor === 3, 'oleada: se toma el máximo del día, no la suma');
