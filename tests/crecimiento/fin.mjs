// Fin de partida con crecimiento: reto del día, botón de invitar destacado, compartir, pista para invitados,
// textos en ES y EN. Uso: node tests/crecimiento/fin.mjs
import { pathToFileURL } from 'node:url';
import { readFileSync, readdirSync } from 'node:fs';
import { instalar, el, errores } from '../juego/dom.mjs';

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };

console.log('textos de crecimiento en los dos idiomas');
const es = (await import(pathToFileURL(base + '/i18n/es.js').href)).default;
const en = (await import(pathToFileURL(base + '/i18n/en.js').href)).default;
const usadas = new Set();
for (const f of readdirSync(base + '/js/crecimiento')) {
  const src = readFileSync(`${base}/js/crecimiento/${f}`, 'utf8');
  for (const m of src.matchAll(/'((?:crec|juego|esc|arma|sala)\.[\w.]*\w)'/g)) usadas.add(m[1]);
}
for (const k of ['zonas', 'todos', 'equipos']) usadas.add('crec.modo.' + k);
for (const k of ['bajasArmaEsc', 'bajasEsc', 'oleada', 'conAmigo']) usadas.add('crec.reto.' + k);
for (const k of [1, 2, 3]) usadas.add('crec.insignia.' + k);
const falta = [...usadas].filter((k) => !(k in es) || !(k in en));
ok(falta.length === 0, `${usadas.size} claves usadas existen en es y en${falta.length ? ' → faltan: ' + falta.join(', ') : ''}`);
const perm = es['crec.perm.texto'];
ok(perm === 'Usamos la cámara solo en tu celular para ver tu cuarto; nada se graba ni se envía.', 'texto de la explicación de cámara acordado');

console.log('fin de partida sola');
instalar({ W: 411, H: 914, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });
await import(pathToFileURL(base + '/js/main.js').href);
const C = await import(pathToFileURL(base + '/js/crecimiento/index.js').href);
const R = await import(pathToFileURL(base + '/js/crecimiento/reto-diario.js').href);
const Game = await import(pathToFileURL(base + '/js/game.js').href);
const Esc = await import(pathToFileURL(base + '/js/escenarios.js').href);
const { G, paso } = globalThis.__juego;
ok(G.ui && G.ui.fin && G.ui.fin.__crec, 'el fin de partida pasa por crecimiento (sin quitar el de pantallas)');
const reto = R.retoDelDia();
if (reto.esc) Esc.elegir(reto.esc);
el('btnSolo').click();
ok(G.estado === 'juego', 'empieza la partida');
C.tic();
ok(C._partida.activa && !C._partida.sala, 'crecimiento ve la partida sola');
// Simular bajas con el arma del reto
const ia = G.inv.findIndex((w) => w.def.id === (reto.arma || 'pistola'));
if (ia >= 0) G.cur = ia;
G.bajas += 7; C.tic();
G.gatillo = true; C.tic(); G.gatillo = false;
const nombreArma = reto.arma || 'pistola';
ok((C._partida.bajasPorArma[ia >= 0 ? nombreArma : G.inv[G.cur].def.id] | 0) === 7, `bajas atribuidas al arma en la mano (${JSON.stringify(C._partida.bajasPorArma)})`);
const M = await import(pathToFileURL(base + '/js/crecimiento/metricas.js').href);
ok(M.cargar().ttfs.length === 1, 'mide el tiempo hasta el primer disparo (solo en el teléfono)');
Game.finPartida();
const panel = (await import(pathToFileURL(base + '/js/crecimiento/post-partida.js').href));
const st = R.progresoHoy(R.cargar());
ok(st.valor > 0 || ['oleada', 'conAmigo'].includes(reto.tipo), `el progreso del reto se guardó (${st.valor}/${st.reto.n}, ${reto.id})`);
const inv = el('btnInvitarFin'), otra = el('btnOtraVez');
ok(/whatsapp/.test(inv.className) && /grande/.test(inv.className) && !/primario/.test(otra.className), `invitar destacado (${inv.className}) y "Otra vez" secundario (${otra.className})`);
ok(inv.textContent === 'Invitar a alguien', `texto del botón: "${inv.textContent}"`);
const d = panel.datosTarjeta({ st: { puntos: 120, bajas: 7, oleada: 2 }, reto: { estado: R.cargar() }, modoTexto: 'Solo', escTexto: 'Apagón' });
ok(d.valor === 120 && d.etiqueta === 'puntos' && d.enlace.includes('?ref=tarjeta'), 'datos de la tarjeta para compartir');
await new Promise((r) => setTimeout(r, 1000));
ok(el('pFin').hidden === false, 'se muestra la pantalla de fin');
el('btnOtraVez').click();
ok(G.estado === 'juego', '"Otra vez" sigue funcionando');
C.tic();
ok(C._partida.activa, 'la nueva partida se sigue desde cero');
ok(errores.length === 0, `sin errores (${errores.length})`);
