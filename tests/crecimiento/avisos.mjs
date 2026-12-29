// Avisos de misiones nuevas: apagados hasta que el jugador los active, con el permiso pedido en ese momento.
// La pieza de Android es de mentira: anota lo que el juego le pide. Uso: node tests/crecimiento/avisos.mjs
import { readFileSync } from 'node:fs';
import { montar, mod, ok, espera } from '../android/comun.mjs';

const raiz = new URL('../../', import.meta.url).pathname;
const cel = { permiso: 'prompt', respuesta: 'granted', puestos: new Map() }; // lo que recordaría Android
const pieza = {
  checkPermissions: () => ({ display: cel.permiso }),
  requestPermissions: () => ({ display: (cel.permiso = cel.permiso === 'granted' ? 'granted' : cel.respuesta) }),
  cancel: (x) => { x.notifications.forEach((n) => cel.puestos.delete(n.id)); return {}; },
  createChannel: () => ({}),
  schedule: (x) => { if (cel.permiso !== 'granted') throw new Error('Notifications not enabled'); x.notifications.forEach((n) => cel.puestos.set(n.id, n)); return {}; },
};
const m = montar({ nativo: true, responder: (p, met, x) => (p === 'LocalNotifications' ? pieza[met](x) : {}), storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, nombre: 'Ana', idioma: 'es' }) } });
let alTocarAviso = null;
const real = Date; let hoy = new real(2026, 11, 26, 10);
globalThis.Date = class extends real { constructor(...a) { super(...(a.length ? a : [hoy.getTime()])); } static now() { return hoy.getTime(); } };
const de = (metodo) => m.llamadas.filter((l) => l.p === 'LocalNotifications' && l.m === metodo);
const limpiar = () => { m.llamadas.length = 0; };

const A = await mod('js/carrera/avisos.js'), Carr = await mod('js/carrera/index.js'), C = await mod('js/carrera/calculo.js'), I = await mod('js/i18n.js');

console.log('sin la pieza (sitio web o app anterior)');
Carr.preparar({}); await espera(5);
Carr.abrir();
const caja = () => m.creados[m.creados.findIndex((e) => e.id === 'carrera') + 1];
ok(!/data-carr="avisos"/.test(caja().innerHTML) && !m.llamadas.some((l) => l.p === 'LocalNotifications'), 'no ofrece algo que no puede cumplir');
Carr.cerrar();

console.log('fechas');
ok(A.fechas('2026-12-26').join() === '2027-01-01,2027-01-08,2027-01-15', 'las tres próximas, pasando de año');
ok(A.fechas('2027-01-08')[0] === '2027-01-15', 'si abre el juego el día que llegan, ese día ya no avisa');
let bien = true; for (let a = 2026; a < 2030; a++) for (let k = 1; k <= 12; k++) for (const d of C.BLOQUES) { const f = `${a}-${String(k).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (A.misiones(f).length !== 3 || A.momento(f).getHours() !== 18 || A.momento(f).getDate() !== d) bien = false; }
ok(bien, 'cuatro años: siempre tres misiones, a las 6 de la tarde del celular');

console.log('apagado de entrada');
globalThis.Capacitor.Plugins = { LocalNotifications: { addListener: (n, f) => { alTocarAviso = f; } } };
let enMenu = true;
Carr.preparar({ enMenu: () => enMenu }); await espera(5); Carr.abrir();
ok(/role="switch" aria-checked="false" data-carr="avisos"/.test(caja().innerHTML), 'el interruptor sale apagado');
ok(!m.llamadas.some((l) => l.p === 'LocalNotifications'), 'al abrir el juego no pide permiso ni programa nada');
m.ocultar(true); m.ocultar(false); await espera(5);
ok(!m.llamadas.some((l) => l.p === 'LocalNotifications'), 'al volver al juego tampoco');

console.log('activarlo');
await A.cambiar();
ok(de('requestPermissions').length === 1 && A.activos(), 'pide el permiso en ese momento');
const p = [...cel.puestos.values()];
ok(p.length === 3 && p.map((n) => n.schedule.at).join() === A.fechas('2026-12-26').map((d) => A.momento(d).toISOString()).join() && p.every((n) => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(n.schedule.at)), 'deja tres programados y ninguno más');
ok(p.every((n) => n.channelId === 'misiones' && Number.isInteger(n.id) && !n.schedule.allowWhileIdle) && de('createChannel')[0].x.importance === 2, 'sin sonido y sin despertar el celular');
ok(p[0].title === 'Llegaron tres misiones' && p[0].body === 'Sin afán: quedan abiertas hasta el 31 de enero.' && p[0].largeBody.split('\n').length === 4 && !/undefined|\{\w+\}|aviso\./.test(JSON.stringify(p)), `dice cuáles son y hasta cuándo (${p[0].largeBody.split('\n')[0]})`);
ok(/aria-checked="true"/.test(caja().innerHTML) && /1 de enero/.test(caja().innerHTML) && !/m\.\./.test(caja().innerHTML), 'la pantalla dice cuándo llega el próximo');

console.log('después');
hoy = new real(2027, 0, 1, 9); m.ocultar(true); m.ocultar(false); await espera(5);
ok([...cel.puestos.values()][0].schedule.at === A.momento('2027-01-08').toISOString() && cel.puestos.size === 3, 'si juega el día que llegan, no se lo repite');
I.setLang('en'); Carr.idioma(); await espera(5);
ok([...cel.puestos.values()][0].title === 'Three new missions are here' && !/[áéíóú]/.test(JSON.stringify([...cel.puestos.values()])), 'al cambiar de idioma, los avisos cambian');
I.setLang('es'); Carr.idioma(); await espera(5);
Carr.cerrar(); alTocarAviso({}); ok(Carr.abierta(), 'tocar el aviso abre las misiones');
Carr.cerrar(); enMenu = false; alTocarAviso({}); ok(!Carr.abierta(), 'pero no en plena partida'); enMenu = true;

console.log('apagarlo');
limpiar(); await A.cambiar();
ok(!A.activos() && cel.puestos.size === 0 && !de('schedule').length, 'se van todos los programados');
m.ocultar(true); m.ocultar(false); await espera(5); ok(!de('schedule').length, 'y no vuelven solos');

console.log('Android dice que no');
cel.permiso = 'prompt'; cel.respuesta = 'denied'; Carr.abrir(); await A.cambiar();
ok(!A.activos() && cel.puestos.size === 0 && /data-carr="avisos-ajustes"/.test(caja().innerHTML), 'queda apagado y ofrece los ajustes');
cel.permiso = 'granted'; m.ocultar(true); m.ocultar(false); await espera(5);
ok(A.activos() && cel.puestos.size === 3 && /aria-checked="true"/.test(caja().innerHTML), 'si lo permite en los ajustes, se activa al volver');
cel.permiso = 'denied'; m.ocultar(true); m.ocultar(false); await espera(5);
ok(!A.activos() && /aria-checked="false"/.test(caja().innerHTML), 'si le quita el permiso, el interruptor no miente');
cel.permiso = 'granted'; cel.respuesta = 'granted'; await A.cambiar(); await Promise.all([A.cambiar(), A.cambiar()]);
ok(!A.activos() && cel.puestos.size === 0, 'un doble toque cuenta como uno');

console.log('borrar mis datos');
const Datos = await mod('js/datos.js'), { G } = await mod('js/game.js'), guardado = new Map([['sv.record.v1', '900'], ['sv.idioma.v1', 'es']]);
globalThis.localStorage = { get length() { return guardado.size; }, key: (i) => [...guardado.keys()][i] ?? null, getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => { guardado.set(k, String(v)); }, removeItem: (k) => { guardado.delete(k); } };
const boton = { textContent: '', disabled: false }; let recargas = 0, alRecargar = -1;
const borrarTodo = () => { Datos.tocar(boton, () => { recargas++; alRecargar = cel.puestos.size; }); Datos.tocar(boton, () => { recargas++; alRecargar = cel.puestos.size; }); };
G.estado = 'titulo'; await A.cambiar(); limpiar();
Datos.tocar(boton, () => { recargas++; }); await espera(5);
ok(cel.puestos.size === 3 && recargas === 0, 'el primer toque no quita nada');
Datos.tocar(boton, () => { recargas++; alRecargar = cel.puestos.size; }); m.ocultar(true); m.ocultar(false); await espera(20);
ok(recargas === 1 && alRecargar === 0 && cel.puestos.size === 0, 'el segundo quita los programados antes de volver a abrir el juego');
ok(!guardado.has('sv.avisos.v1') && !guardado.has('sv.record.v1') && guardado.has('sv.idioma.v1') && !de('schedule').length && !A.activos(), 'el interruptor queda apagado y nada los vuelve a poner');
await A.cambiar(); const cancelar = pieza.cancel; pieza.cancel = () => new Promise(() => {}); borrarTodo();
ok(boton.disabled && recargas === 1, 'mientras Android contesta, el botón espera');
await espera(1700); ok(recargas === 2 && !guardado.has('sv.avisos.v1'), 'si Android no contesta, los datos se borran igual'); pieza.cancel = cancelar;
delete globalThis.Capacitor.Plugins.LocalNotifications; guardado.set('sv.record.v1', '5'); limpiar(); borrarTodo();
ok(recargas === 3 && !guardado.has('sv.record.v1') && !de('cancel').length, 'sin la pieza, borra de una vez');

console.log('app de Android');
const pk = JSON.parse(readFileSync(raiz + 'package.json')), lock = JSON.parse(readFileSync(raiz + 'package-lock.json')), cap = JSON.parse(readFileSync(raiz + 'capacitor.config.json'));
const v = pk.dependencies['@capacitor/local-notifications'];
ok(/^\d+\.\d+\.\d+$/.test(v) && lock.packages['node_modules/@capacitor/local-notifications'].version === v, 'la pieza va con versión fija y con su huella');
ok(/<vector/.test(readFileSync(raiz + `android/app/src/main/res/drawable/${cap.plugins.LocalNotifications.smallIcon}.xml`, 'utf8')), 'el ícono existe');
setTimeout(() => process.exit(process.exitCode || 0), 20);
