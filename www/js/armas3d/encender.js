// Cuándo se ve la pistola en 3D. Nadie tiene que elegir nada: el juego la prueba y, si el celular no puede, vuelve
// solo al dibujo de siempre.
//
//   espera    jugando con la pistola: se mide cuánto dura un cuadro con el dibujo de siempre (la base)
//   cargando  se descargan Three y el modelo, ya empezada la partida; no frena el arranque
//   prueba    se ve en 3D y se compara contra la base
//   lista     pasó la prueba
//   pausa     el gobernador de calidad bajó dos escalones: 2D hasta que el celular se recupere
//   no        no pudo: queda en 2D. Si fue por lento, se recuerda hasta la próxima versión
import { G } from '../game.js';
import { rend } from '../rendimiento.js';
import { settings } from '../settings.js';
import { CONFIG } from '../config.js';
import { muestraColor } from '../camera.js';
import { verCamara } from '../escenarios.js';
import { capa3d } from '../gun.js';
import * as Visor from './visor.js';

// 'auto' = si el celular puede · 'no' = nunca (interruptor general). En la web, ?armas3d=no | si (si: sin prueba de fluidez).
export const ARMAS_3D = 'auto';
const CLAVE = 'sv.armas3d.v1';
export const MUESTRAS = 6;        // segundos de juego que se promedian, antes y después
export const ASIENTO = 3;         // segundos que se dejan pasar al encender, antes de medir
export const PEOR = 1.12;         // un cuadro 12 % más largo que con el 2D...
export const LENTO = 18.5;        // ...y por debajo de 54 cuadros por segundo: no pasa
const MENU_SUELTA = 30;           // segundos en el menú para soltar la memoria gráfica
const RECUPERA = 15, PAUSAS = 2, PERDIDAS = 2;

export const estado = { fase: 'espera', motivo: '', base: 0, con: 0, pausas: 0, perdidas: 0 };
let V = Visor, modo = ARMAS_3D, suma = 0, n = 0, salta = 0, menu = 0, bien = 0, opciones = {}, reloj = null, turno = 0;

function leer() { try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) { return null; } }
function guardar(o) { try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch (e) { /* nada */ } }
function ir(fase, motivo) { estado.fase = fase; estado.motivo = motivo || ''; suma = 0; n = 0; }
function no(motivo, recordar) { turno++; ir('no', motivo); V.soltarTodo(); if (recordar) guardar({ v: CONFIG.versionCode, no: motivo, base: +estado.base.toFixed(1), con: +estado.con.toFixed(1) }); }
function conPistola() { const i = G.inv && G.inv[G.cur]; return !!(i && i.def && (i.def.modelo || i.def.id) === 'pistola'); }
function calidadDa() { return settings.calidad !== 'ahorro' && rend.escalon <= 1; }
/** Promedio del cuadro mientras se juega. null = todavía faltan segundos. */
function promedio() { suma += rend.media; n++; return n >= MUESTRAS ? suma / n : null; }

async function cargar() {
  const mio = ++turno;
  ir('cargando');
  const ok = await V.preparar(Object.assign({ alPerder: perdida }, opciones)) && await V.pedir('pistola');
  if (mio !== turno) { if (estado.fase !== 'cargando') V.soltarTodo(); return; } // se canceló mientras llegaba
  if (!ok) { no('no-carga'); return; }
  V.ponerLuz(verCamara() ? muestraColor : null);
  V.prender(); salta = ASIENTO; ir(modo === 'si' ? 'lista' : 'prueba');
}
// Android se llevó la memoria gráfica (segundo plano): se vuelve a cargar, un par de veces como mucho.
function perdida() { turno++; estado.perdidas++; if (estado.perdidas > PERDIDAS) no('memoria'); else ir('espera'); }

/** Una vez por segundo. Exportado para las pruebas. */
export function revisar() {
  const f = estado.fase;
  if (f === 'no' || (typeof document !== 'undefined' && document.hidden)) return;
  if (G.estado === 'titulo') { if (++menu === MENU_SUELTA && f !== 'espera') { turno++; V.soltarTodo(); ir('espera'); } return; }
  menu = 0;
  const encendida = f === 'prueba' || f === 'lista';
  if (encendida && !capa3d.dibujar) { no('error'); return; } // gun.js la apagó porque falló al dibujar
  if (encendida) V.ponerLuz(verCamara() ? muestraColor : null);
  if (G.estado !== 'juego') return;
  if (encendida && !calidadDa() && modo !== 'si') {
    // lo de probarla fue lo que lo puso lento: no insistir. Si ya había pasado, puede ser otra cosa (calor, batería).
    if (f === 'prueba') { estado.con = rend.media; no('lento', settings.calidad !== 'ahorro'); return; }
    V.apagar(); bien = 0; ir('pausa');
    if (++estado.pausas > PAUSAS) no('calidad');
    return;
  }
  if (f === 'pausa') { bien = calidadDa() ? bien + 1 : 0; if (bien >= RECUPERA) { V.prender(); ir('lista'); } return; }
  if (!conPistola()) return;
  if (f === 'espera') {
    if (!calidadDa()) { suma = n = 0; return; }
    const p = promedio(); // la base, y de paso deja que la partida arranque tranquila
    if (p !== null) { estado.base = p; cargar(); }
  } else if (f === 'prueba') {
    if (salta > 0) { salta--; return; }
    const p = promedio();
    if (p === null) return;
    estado.con = p;
    if (p > LENTO && p > estado.base * PEOR) no('lento', true); else ir('lista');
  }
}

/** Se llama una vez al arrancar. o: para las pruebas (modo, visor y opciones de preparar()). */
export function iniciarArmas3d(o = {}) {
  opciones = o; V = o.visor || Visor; modo = ARMAS_3D;
  try { const q = /[?&]armas3d=(no|si)\b/.exec(location.search || ''); if (q) modo = q[1]; } catch (e) { /* Node */ }
  if (o.modo) modo = o.modo;
  const g = leer();
  if (modo === 'no') { ir('no', 'apagada'); return false; }
  if (!o.contexto && !V.equipoApto()) { ir('no', 'equipo'); return false; }
  if (modo === 'auto' && g && g.v === CONFIG.versionCode && g.no) { ir('no', g.no); return false; }
  ir('espera'); estado.pausas = estado.perdidas = 0; menu = 0;
  if (reloj) clearInterval(reloj);
  reloj = setInterval(revisar, 1000);
  if (reloj && reloj.unref) reloj.unref();
  if (globalThis.addEventListener) globalThis.addEventListener('pagehide', () => { if (estado.fase !== 'no') { turno++; V.soltarTodo(); ir('espera'); } }); // ar.html abre su propio WebGL
  return true;
}
