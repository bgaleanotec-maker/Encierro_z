// Cuándo se ven en 3D los zombis y los combatientes. Van después de las armas: solo si el celular ya pudo con ellas.
//
//   espera    jugando y con figuras a la vista: se mide cuánto dura un cuadro con el dibujo de siempre
//   cargando  baja solo lo que pide el modo: zombis o combatientes
//   prueba    se ven en 3D y se comparan contra la base. Si va lento, primero la mitad de figuras; si sigue, 2D
//   lista     pasó. Se recuerda, y la próxima vez arranca sin prueba
//   pausa     bajó la calidad: dibujo de siempre hasta que el celular se recupere
//   no        no pudo, o está apagado
import { rend } from '../rendimiento.js';
import { CONFIG } from '../config.js';
import { capaZombi } from '../enemies.js';
import { capaAvatar } from '../avatares.js';
import * as Figuras from './figuras.js';
import * as Visor from './visor.js';

// INTERRUPTOR: 'no' = apagadas para todos · 'auto' = si el celular puede. En la web, ?figuras3d=no | si (si: sin prueba).
export const FIGURAS_3D = 'auto';
const CLAVE = 'sv.figuras3d.v1', RECUPERA = 15, PAUSAS = 2, RESPIRO = 12; // RESPIRO: segundos para que la calidad se recupere con la mitad de figuras
const MUY = 24, VECES = 1.35, SEGUIDOS = 3; // tan lento durante 3 segundos (menos de 42 cuadros): no se espera al final de la prueba
export const estado = { fase: 'no', motivo: 'apagadas', base: 0, con: 0, tope: 0, pausas: 0 };
let F = Figuras, V = Visor, modo = FIGURAS_3D, medir = null, suma = 0, n = 0, salta = 0, bien = 0, turno = 0, mio = null, trae = '', fallidas = new Set(), mal = 0;

function leer() { try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) { return null; } }
function guardar(o) { try { localStorage.setItem(CLAVE, JSON.stringify({ v: CONFIG.versionCode, ...o })); } catch (e) { /* nada */ } }
function ir(fase, motivo) { estado.fase = fase; estado.motivo = motivo || ''; suma = n = mal = 0; }
function no(motivo, recordar) { turno++; trae = ''; F.soltar(); ir('no', motivo); if (recordar) guardar({ no: motivo }); }
function promedio() { suma += rend.media; n++; return n >= medir.MUESTRAS ? suma / n : null; }
/** Qué hace falta en este momento: 'soldado', 'zombi' o ''. */
function falta() { const q = capaAvatar.n > 0 && !F.lista('soldado') ? 'soldado' : capaZombi.n > 0 && !F.lista('zombi') ? 'zombi' : ''; return fallidas.has(q) ? '' : q; }
function hay() { return capaAvatar.n > 0 || capaZombi.n > 0; }

/** otra: ya hay un tipo en 3D y se suma el que faltaba (guerra con zombis). */
async function cargar(tipo, sigue, otra) {
  const t = ++turno; mio = V.interno(); trae = tipo;
  if (!otra) ir('cargando');
  const ok = await F.pedir(tipo);
  if (t !== turno) return;
  trae = '';
  if (!ok) { if (otra) fallidas.add(tipo); else no('no-carga'); return; }
  if (otra) return;
  estado.tope = estado.tope || F.maximo(); F.limitar(estado.tope); F.prender(); salta = medir.ASIENTO; ir(sigue);
}

/** Una vez por segundo, desde encender.js. o: { armas: ¿ya están las armas en 3D?, jugando, calidad: ¿la calidad está alta? } */
export function revisar(o) {
  const f = estado.fase; if (f === 'no') return;
  if (!o.armas || (mio && V.interno() !== mio)) { if (f !== 'espera') { turno++; trae = ''; F.soltar(); mio = null; ir('espera'); } return; } // se soltó la memoria gráfica
  if (!o.jugando) return;
  const activa = f === 'prueba' || f === 'lista', forzada = modo === 'si';
  if (activa && !capaZombi.cuadro) { no('error'); return; } // falló al dibujar y se apagó sola
  if (activa && !o.calidad && !forzada) {
    if (f === 'lista') { F.apagar(); bien = 0; ir('pausa'); if (++estado.pausas > PAUSAS) no('calidad'); return; }
    if (estado.tope === F.maximo()) { bajar(); return; } // con la mitad se espera al final de la prueba
  }
  if (f === 'pausa') { bien = o.calidad ? bien + 1 : 0; if (bien >= RECUPERA) { estado.tope = Math.max(3, Math.round(estado.tope * 0.6)); F.limitar(estado.tope); F.prender(); ir('lista'); } return; }
  if (f === 'espera') {
    const q = falta(); if (!q) return;
    const g = leer(); if (forzada || (g && g.v === CONFIG.versionCode && g.si)) { estado.tope = (g && g.si) || 0; cargar(q, 'lista'); return; }
    if (!o.calidad) { suma = n = 0; return; }
    const p = promedio(); if (p !== null) { estado.base = p; cargar(q, 'prueba'); }
  } else if (f === 'prueba') {
    if (!hay() || !F.medidas.figuras) return; // sin figuras a la vista no hay nada que medir
    // va muy lento: que el jugador no lo sufra 20 segundos. Un tirón suelto no cuenta; tienen que ser casi seguidos
    mal = !forzada && rend.media > MUY && rend.media > estado.base * VECES ? mal + 1 : Math.max(0, mal - 0.5);
    if (mal >= SEGUIDOS) { estado.con = rend.media; const mitad = (estado.con + estado.base) / 2; if (mitad > MUY) no('lento', true); else bajar(); return; }
    if (salta > 0) { salta--; return; }
    const p = promedio(); if (p === null) return;
    estado.con = p; if ((p > medir.LENTO && p > estado.base * medir.PEOR) || (!o.calidad && !forzada)) bajar(); else { ir('lista'); guardar({ si: estado.tope }); }
  } else if (f === 'lista') { const q = falta(); if (q && q !== trae) cargar(q, 'lista', true); }
}
// Va lento en la prueba: con la mitad de figuras, una sola vez; si tampoco, el dibujo de siempre y se recuerda.
function bajar() {
  if (estado.tope > 3 && estado.tope === F.maximo()) { estado.tope = Math.ceil(estado.tope / 2); F.limitar(estado.tope); salta = RESPIRO; ir('prueba'); } else no('lento', true);
}

/** Al arrancar. medidas: las constantes de encender.js. o: para las pruebas (figurasModo, figuras, visor). */
export function iniciar(medidas, o = {}) {
  medir = medidas; F = o.figuras || Figuras; V = o.visor || Visor; modo = o.figurasModo || FIGURAS_3D; turno++; mio = null; trae = ''; fallidas = new Set();
  try { const q = /[?&]figuras3d=(no|si)\b/.exec(location.search || ''); if (q && !o.figurasModo) modo = q[1]; } catch (e) { /* Node */ }
  Object.assign(estado, { base: 0, con: 0, tope: 0, pausas: 0 });
  const g = leer();
  if (modo === 'no') { ir('no', 'apagadas'); return false; }
  if (modo === 'auto' && g && g.v === CONFIG.versionCode && g.no) { ir('no', g.no); return false; }
  ir('espera'); return true;
}
/** ¿Están a la vista o llegando? */
export function pesan() { return estado.fase === 'cargando' || estado.fase === 'prueba' || estado.fase === 'lista'; }
/** Las armas se apagaron del todo: las figuras también. */
export function cerrar() { if (estado.fase !== 'no') { turno++; trae = ''; F.soltar(); mio = null; ir('espera'); } }
