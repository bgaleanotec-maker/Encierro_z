// Cuándo se ven las armas en 3D. Nadie tiene que elegir nada: el juego la prueba y, si el celular no puede, vuelve
// solo al dibujo de siempre.
//
//   espera    jugando: se mide cuánto dura un cuadro con el dibujo de siempre (la base)
//   cargando  se descargan Three y el arma que está en la mano, ya empezada la partida; no frena el arranque
//   prueba    se ve en 3D y se compara contra la base
//   lista     pasó la prueba
//   pausa     el gobernador de calidad bajó dos escalones: 2D hasta que el celular se recupere
//   no        no pudo: queda en 2D. Si fue por lento, se recuerda 2 días (antes, hasta la próxima versión: en la web,
//             que no cambia de versión, era para siempre y un celular que tuvo un mal día quedaba plano)
//
// Las demás armas llegan después, de a una: en la app, las que el jugador lleva; en la web, solo la que saque, para
// no gastarle datos. Mientras una llega se ve su dibujo de siempre.
import { G } from '../game.js';
import { rend } from '../rendimiento.js';
import { settings } from '../settings.js';
import { CONFIG } from '../config.js';
import { muestraColor } from '../camera.js';
import { verCamara } from '../escenarios.js';
import { muestra as muestraLugar, tinte as tinteLugar, avisos as avisosLugar } from '../mundo3d/vista.js';
import { capa3d, capaGolpe } from '../gun.js';
import { esNativa } from '../acceso.js';
import * as Visor from './visor.js';
import * as Fig from './encender-figuras.js';
import * as Fotos from './fotos.js';
import { capaZombi } from '../enemies.js';
import { capaAvatar } from '../avatares.js';
import { t } from '../i18n.js';

// 'auto' = si el celular puede · 'no' = nunca (interruptor general). En la web, ?armas3d=no | si (si: sin prueba de fluidez).
// Ajustes > Calidad: Alta = siempre en 3D, sin prueba; Ahorro de batería = como siempre (la prueba decide).
export const ARMAS_3D = 'auto';
const CLAVE = 'sv.armas3d.v1';
export const MUESTRAS = 6;        // segundos de juego que se promedian, antes y después
export const ASIENTO = 4;         // segundos que se dejan pasar al encender, antes de medir (Three compila al empezar)
export const PEOR = 1.3;          // un cuadro 30 % más largo que con el 2D...
export const LENTO = 22;          // ...y por debajo de 45 cuadros por segundo: no pasa (el juego de apuntar tiene que ir fluido)
                                  // (antes 45, y antes 54: celulares que juegan bien quedaban planos)
export const SEGUIDOS = 4;        // segundos casi seguidos así de lento para cortar la prueba antes de tiempo (un tirón suelto no cuenta)
const OLVIDA = 864e5;             // un «no pudo» se recuerda un día
const BASE_SALA = 20;             // ms: base que se supone cuando se carga en la sala, sin haber medido una partida en 2D
const MENU_SUELTA = 30;           // segundos en el menú para soltar la memoria gráfica
const ENTRE = 4;                  // segundos entre un arma y la siguiente
const RECUPERA = 15, PAUSAS = 2, PERDIDAS = 2, GRACIA = 20; // GRACIA: segundos para recuperarse sin las figuras antes de tocar las armas
let gracia = 0;

export const estado = { fase: 'espera', motivo: '', base: 0, con: 0, pausas: 0, perdidas: 0 };
let V = Visor, modo = ARMAS_3D, suma = 0, n = 0, salta = 0, mal = 0, menu = 0, bien = 0, opciones = {}, reloj = null, turno = 0, deQuery = false, escLista = 0;

function leer() { try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) { return null; } }
function guardar(o) { try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch (e) { /* nada */ } }
function ir(fase, motivo) { estado.fase = fase; estado.motivo = motivo || ''; suma = 0; n = 0; mal = 0; if (fase === 'lista') escLista = rend.escalon; }
function no(motivo, recordar) { if (motivo !== 'apagada') try { console.warn('[armas 3D] dibujo plano:', motivo); } catch (e) { /* nada */ } turno++; ir('no', motivo); V.soltarTodo(); Fotos.poner(); if (recordar) guardar({ v: CONFIG.versionCode, no: motivo, base: +estado.base.toFixed(1), con: +estado.con.toFixed(1), hasta: Date.now() + OLVIDA }); }
const forzada = () => modo === 'si' || (!deQuery && settings.calidad === 'alta');
const modeloDe = (i) => { const m = i && i.def && (i.def.modelo || i.def.id); return m && V.MODELOS[m] ? m : ''; };
/** Modelo 3D del arma que está en la mano, o '' si no tiene. */
function enMano() { return modeloDe(G.inv && G.inv[G.cur]); }
let llegando = false, descanso = 0;
const fallidas = new Set();
/** Trae la que falte: primero la de la mano y, en la app, las otras que lleva, con unos segundos entre una y otra. */
function traerOtra() {
  if (llegando) return;
  const falta = (m) => m && !V.lista(m) && !fallidas.has(m);
  let id = falta(enMano()) ? enMano() : '';
  if (!id && G.modo && G.modo.modelo3d) { const m = G.modo.modelo3d(); if (falta(m)) id = m; } // las manos del zombi, en Infección
  if (!id && !(G.modo && G.modo.modelo3d) && falta(capaGolpe.modelo)) id = capaGolpe.modelo; // puño y patada, con el primer zombi
  if (!id && esNativa() && estado.fase === 'lista' && --descanso <= 0) id = (G.inv || []).map(modeloDe).find(falta) || '';
  if (!id) return;
  llegando = true; descanso = ENTRE;
  const mio = turno;
  V.pedir(id).then((m) => { llegando = false; if (!m && mio === turno) fallidas.add(id); });
}
// Mientras dura una explosión, el arma mide la luz del lugar cada 60 ms en vez de una vez por segundo.
let pulso = 0;
avisosLugar.estallido = (ms) => {
  clearInterval(pulso); const fin = performance.now() + ms + 120;
  pulso = setInterval(() => { if (performance.now() > fin || (estado.fase !== 'prueba' && estado.fase !== 'lista')) { clearInterval(pulso); return; } if (!verCamara()) V.ponerLuz(muestraLugar); }, 60);
};
function calidadDa() { return settings.calidad !== 'ahorro' && rend.escalon <= 1; }
/** Promedio del cuadro mientras se juega. null = todavía faltan segundos. */
function promedio() { suma += rend.media; n++; return n >= MUESTRAS ? suma / n : null; }

async function cargar() {
  const mio = ++turno, id = enMano() || 'pistola';
  ir('cargando'); fallidas.clear(); descanso = ENTRE;
  const ok = await V.preparar(Object.assign({ alPerder: perdida }, opciones)) && await V.pedir(id);
  if (mio !== turno) { if (estado.fase !== 'cargando') V.soltarTodo(); return; } // se canceló mientras llegaba
  if (!ok) { no('no-carga'); return; }
  V.ponerLuz(verCamara() ? muestraColor : muestraLugar);
  V.prender(); Fotos.juntar(); salta = ASIENTO; ir(forzada() ? 'lista' : 'prueba');
}
// Android se llevó la memoria gráfica (segundo plano): se vuelve a cargar, un par de veces como mucho.
function perdida() { turno++; estado.perdidas++; if (estado.perdidas > PERDIDAS) no('memoria'); else ir('espera'); }

// En la sala de espera de Guerra se adelanta la carga (armas y soldados) para que la presentación ya salga en 3D. No se salta
// la prueba: si en el combate va lento, primero se quitan los soldados y luego las armas, como siempre.
let sigue = null, adelantado = false;
const enSala = () => !!sigue && G.estado === 'titulo' && sigue();
/** sala: fn() -> ¿sigue abierta la sala de Guerra? */
export function adelantar(sala) {
  sigue = sala;
  if (!iniciado || estado.fase !== 'espera' || settings.calidad === 'ahorro' || G.estado !== 'titulo') return false;
  adelantado = true; estado.base = Math.max(BASE_SALA, rend.media); cargar(); return true;
}

/** Una vez por segundo. Exportado para las pruebas. */
export function revisar() {
  if (rend.escena) return; // un remate en pantalla: no es la medida del juego
  if (typeof document !== 'undefined' && document.hidden) return;
  Fotos.poner(); Fotos.tenir(verCamara() ? null : tinteLugar()); // mientras no haya 3D, fotos de los mismos modelos
  // si va lento, primero se apagan las figuras: son lo que más pesa. Las armas solo se juzgan si sigue lento sin ellas
  if (Fig.pesan()) gracia = GRACIA; else if (gracia > 0) gracia--;
  revisarArmas();
  if (adelantado && enSala() && (estado.fase === 'prueba' || estado.fase === 'lista')) Fig.adelantar(BASE_SALA);
  if (estado.fase === 'lista' || estado.fase === 'no') adelantado = false;
  Fig.revisar({ armas: estado.fase === 'lista' || (adelantado && estado.fase === 'prueba'), jugando: G.estado === 'juego', calidad: calidadDa() });
  capaZombi.n = capaAvatar.n = 0; // cada cuadro los vuelve a contar: al cambiar de modo no queda la cuenta vieja
}
function revisarArmas() {
  // Calidad Alta a mitad de la sesión: lo que quedó plano por lento se vuelve a encender
  if (estado.fase === 'no' && forzada() && /^(lento|calidad)$/.test(estado.motivo)) ir('espera');
  const f = estado.fase;
  if (f === 'no') return;
  if (enSala()) { menu = 0; return; } // esperando al rival: lo que se cargó se queda
  if (G.estado === 'titulo') { if (++menu === MENU_SUELTA && f !== 'espera') { turno++; V.soltarTodo(); ir('espera'); } return; }
  menu = 0;
  const encendida = f === 'prueba' || f === 'lista';
  if (encendida && (!capa3d.dibujar || Fotos.puestas())) { no('error'); return; } // gun.js la apagó porque falló al dibujar
  if (encendida) { V.ponerLuz(verCamara() ? muestraColor : muestraLugar); Fotos.juntar(); }
  if (G.estado !== 'juego') return;
  if (f === 'lista' && !calidadDa() && gracia > 0 && settings.calidad !== 'ahorro') return;
  // Con la cámara la calidad baja sola en muchos celulares: eso solo no apaga nada. En la prueba cuenta si va lento de
  // verdad varios segundos seguidos, y no en los primeros (Three compila y sube texturas al encender: es un tirón, no
  // la velocidad del celular). Ya en 3D, se pausa si empeoró con el arma a la vista y además va lento de verdad.
  if (encendida && !forzada()) {
    if (f === 'prueba' && salta <= 0 && V.lista(enMano())) {
      mal = rend.media > LENTO && rend.media > estado.base * PEOR ? mal + 1 : Math.max(0, mal - 0.5);
      if (mal >= SEGUIDOS && adelantado) { adelantado = false; salta = 2; mal = 0; ir('prueba'); return; } // eso se midió con los soldados: ahora las armas solas
      if (mal >= SEGUIDOS) { estado.con = rend.media; no('lento', settings.calidad !== 'ahorro'); return; }
    } else if (f === 'lista' && !calidadDa() && rend.escalon > escLista && rend.media > LENTO) {
      // puede ser otra cosa (calor, batería): 2D un rato y se vuelve a intentar
      V.apagar(); Fotos.poner(); bien = 0; ir('pausa');
      if (++estado.pausas > PAUSAS) no('calidad');
      return;
    }
  }
  if (f === 'pausa') { bien = calidadDa() || rend.media <= LENTO ? bien + 1 : 0; if (bien >= RECUPERA) { V.prender(); Fotos.juntar(); ir('lista'); } return; }
  if (f === 'cargando') return;
  if (encendida) traerOtra();
  const id = enMano();
  if (!id) return;
  if (f === 'espera') {
    if (forzada()) { estado.base = rend.media; cargar(); return; }
    if (settings.calidad === 'ahorro') { suma = n = 0; return; } // Ahorro de batería: el dibujo de siempre
    // Antes, con la calidad baja (escalón 2 o más) se esperaba sin fin: un bajón al empezar la partida dejaba el
    // juego plano para siempre, y las figuras, que esperan a las armas, también. Ahora se mide igual.
    const p = promedio(); // la base, y de paso deja que la partida arranque tranquila
    if (p !== null) { estado.base = p; cargar(); }
  } else if (f === 'prueba') {
    if (!V.lista(id)) return; // se está viendo el dibujo de siempre: ese segundo no cuenta
    if (salta > 0) { salta--; return; }
    const p = promedio();
    if (p === null) return;
    estado.con = p;
    if (p > LENTO && p > estado.base * PEOR) no('lento', true); else ir('lista');
  }
}

let iniciado = false; // resumen(): antes de arrancar, nada que contar todavía
/** Se llama una vez al arrancar. o: para las pruebas (modo, visor y opciones de preparar()). */
export function iniciarArmas3d(o = {}) {
  iniciado = true; if (!o.contexto) Fotos.cargar(o);
  opciones = o; V = o.visor || Visor; modo = ARMAS_3D;
  deQuery = false;
  try { const q = /[?&]armas3d=(no|si)\b/.exec(location.search || ''); if (q) { modo = q[1]; deQuery = true; } } catch (e) { /* Node */ }
  if (o.modo) { modo = o.modo; deQuery = true; }
  Fig.iniciar({ MUESTRAS, ASIENTO, PEOR, LENTO }, o);
  const g = leer();
  if (modo === 'no') { ir('no', 'apagada'); return false; }
  if (!o.contexto && !V.equipoApto()) { ir('no', 'equipo'); return false; }
  // un «no pudo» viejo (sin fecha) o de hace más de 2 días se vuelve a probar; con Calidad Alta, siempre
  if (modo === 'auto' && !forzada() && g && g.v === CONFIG.versionCode && g.no && g.hasta && Date.now() < g.hasta) { ir('no', g.no); return false; }
  ir('espera'); estado.pausas = estado.perdidas = 0; menu = 0;
  if (reloj) clearInterval(reloj);
  reloj = setInterval(revisar, 1000);
  if (reloj && reloj.unref) reloj.unref();
  if (globalThis.addEventListener) globalThis.addEventListener('pagehide', () => { if (estado.fase !== 'no') { turno++; Fig.cerrar(); V.soltarTodo(); ir('espera'); } }); // ar.html abre su propio WebGL
  return true;
}

/**
 * Lo que Ajustes muestra del 3D, en palabras: «Armas en 3D: encendido · Zombis en 3D: apagado, el celular iba lento…».
 * Sirve para que el jugador (o quien le ayuda) vea de una vez si el 3D está y, si no, por qué.
 */
export function resumen() {
  const de = (f, m) => {
    if (f !== 'no') return t('info3d.' + f);
    const k = 'info3d.no.' + (m || 'error'), x = t(k);
    return x === k ? t('info3d.no.error') : x;
  };
  if (!iniciado) return t('info3d.armas', { e: t('info3d.espera') }) + ' · ' + t('info3d.figuras', { e: t('info3d.espera') }); // aún no arranca
  return t('info3d.armas', { e: de(estado.fase, estado.motivo) }) + ' · ' + t('info3d.figuras', { e: de(Fig.estado.fase, Fig.estado.motivo) });
}
