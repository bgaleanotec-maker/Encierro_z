// Modos "Todos contra todos" y "Equipos" (+ opción "mixto": zombis que atacan a todos).
// Arena virtual: cada jugador tiene una posición (x, z en metros) en un plano y un "hacia dónde mira" que sale de
// su propia puntería (giroscopio). Cada quien ve a los demás como soldados a su distancia y rumbo relativos.
// Disparo: lo decide quien dispara (hitscan contra cabeza/cuerpo de los avatares) y manda {t:'hit'} al herido.
// "Guerra en el mismo cuarto" (modo 'cuarto') usa todo esto con personas reales: posiciones del marco
// compartido (guerra-cuarto.js) en vez de la arena, sin avatares; da el tiro que cae sobre la persona que se ve.
// "Infección" (modo 'infeccion', de 3 en adelante): quien cae vuelve como zombi (infeccion.js) y gana el último en pie.
// El herido aplica el daño y, si muere, avisa a todos {t:'frag'}. El anfitrión decide el fin (límite o tiempo).
import { coop, enviar as enviarRed, enviarA as enviarRedA, conectados, nombreDe, permitido, numero } from '../coop.js';
import { G, nuevaPartida, armasPara, contarUso, prepararZombis, finPartida, actualizarHud, avisarHerida, pistaCubrirse } from '../game.js';
import { aim, wrap } from '../aim.js';
import { cam } from '../world.js';
import * as Z from '../enemies.js';
import * as H from '../hud.js';
import * as S from '../audio.js';
import { danoDesde, textoFlotante, marcaImpacto, sangre, polvoChaleco, Des } from '../fx.js';
import { vibrar, settings } from '../settings.js';
import * as Cb from '../combate.js';
import * as Gr from '../granadas.js';
import { WEAPONS } from '../weapons.js';
import { t } from '../i18n.js';
import { reponerMunicion } from '../weapons.js';
import * as Av from '../avatares.js';
import * as Tarjeta from './tarjeta.js';
import * as Cuarto from './guerra-cuarto.js';
import * as Duelo from './duelo.js';
import { SILENCIO_MS } from '../net.js';
import * as Cub from '../cubrirse.js';
import * as Esc from '../escenarios.js';
import * as Inf from './infeccion.js';
import * as Pen from './penitencias.js';
import { selloPuesto, selloValido } from '../cuenta.js';

export const ARENA = 13;             // radio de la arena (m)
export const RADIO_SALIDA = 10;      // los jugadores salen en un círculo de este radio
// Reglas del duelo A distancia (solo de 2 jugadores), decididas el 29 de diciembre. Cada una se enciende o se apaga sola,
// aquí. Las manda el anfitrión al empezar, para que los dos celulares jueguen con las mismas.
export const REGLAS_DUELO = {
  cerca: true,   // salen a 12 m uno del otro, no a 20; los barriles y muros se acercan igual
  armas: false,  // quien entra por enlace también lleva rifle y magnum
  escudo: true,  // la protección al reaparecer se pierde con el primer disparo
};
const RADIO_CERCA = 6;
export const LIMITE = { todos: 15, equipos: 25 };
export const TIEMPO = 300;           // s
export const REAPARECER = 3;         // s
export const INVULNERABLE = 1.6;     // s tras reaparecer
export const CIERRE_MS = 1300;       // tras la baja que decide: se ve, y dos que se dieron a la vez cuentan los dos
export const VIDAS = 3;              // por jugador (el anfitrión elige 1-5, o 0 = sin límite: gana por bajas)
export const DANO_GRANADA = 110;     // en el centro, contra jugadores
const DANO_PVP = 0.8, CABEZA = 1.8, PIERNA = 0.75, BRAZO = 0.75, VEL = 2.6, ESQUIVE = 1.8, ESQUIVE_T = 0.18, ESQUIVE_CD = 1.1;
export const COLOR_EQUIPO = ['#3b82f6', '#ef4444'];
const PALETA = ['#f59e0b', '#22c55e', '#3b82f6', '#ef4444', '#a855f7', '#14b8a6', '#ec4899', '#eab308'];

// La presentación, la cuenta para salir, los sellos de cada baja y la escena final se dibujan en guerra/teatro.js, que baja
// aparte al abrir la sala. activa: false = sale todo de una vez, como antes (pruebas de combate).
export const entrada = { activa: true };
const DURA_ENTRADA = { p: Duelo.PRESENTA + Duelo.CUENTA, c: Duelo.CUENTA };
let T = null, trayendo = null;
/** Baja la escena (una vez). La pide la sala de espera; si no alcanza a llegar, la partida sigue con sus letreros. */
export function traerEscena() { return trayendo || (trayendo = import('../guerra/teatro.js').then((m) => { T = m; m.traerFotos(); return m; }, () => { trayendo = null; return null; })); }
export function escena() { return T; } // para pruebas
const enVital = () => !!T && T.enVital();
const enEntrada = () => v.entrada.tipo !== '' && !v.terminado && performance.now() < v.entrada.hasta;

export const v = {
  rd: { cerca: false, armas: false, escudo: false }, // reglas del duelo de esta partida (REGLAS_DUELO del anfitrión)
  entrada: { tipo: '', hasta: 0, dicho: 0 }, // presentación o cuenta antes de pelear: la decide el anfitrión
  modo: 'todos', mixto: false, equipos: {}, colores: {}, limite: 15, tiempo: TIEMPO, t0: 0, restante: TIEMPO,
  yo: { x: 0, z: 0, off: 0, vivo: true, respawnT: 0, invulT: 0, frags: 0, muertes: 0, equipo: 0, invulHasta: 0, vuelveEn: 0 },
  mover: 0, esquiveT: 0, esquiveDir: 0, esquiveCd: 0, tiros: 0, avisoT: 0,
  terminado: false, razon: '', tabla: null, acc: new Map(), fragsVistos: new Set(),
  vidas: VIDAS, ultimoAtacante: '', ultimoArma: '', ultimoT: 0, observando: '',
  cuarto: false, // guerra en el mismo cuarto (personas reales)
  infeccion: false, turnoZ: 0, // quien cae vuelve como zombi; turnoZ: en qué orden fueron cayendo
  pen: 'ninguna',              // «el que pierde…» que escogió el anfitrión
  todos: new Map(), // fichas de los demás que empezaron, también las de quienes ya salieron (f.salio)
  base: [0, 0],     // equipos: bajas de quienes ya habían salido cuando volví de recargar
  marcador: null,   // equipos: bajas [azul, rojo] que mandó el anfitrión al terminar
  sinDano: 0, // decidida: desde aquí ya nadie cambia el resultado (performance.now)
  cierre: 0, cierreRazon: '', // la partida ya se decidió: termina en este momento (performance.now; lo lleva el anfitrión)
  rango: null,      // lo que subió mi rango al terminar (rango.js)
  partida: 0,       // número de esta partida (lo pone el anfitrión)
  rotas: 0,         // cosas de la arena ya rotas, un bit por cada una
  ultimaZona: '',   // dónde me dieron el último golpe
};

// ------------------------------------------------------------ preparación (anfitrión)
/** Datos de inicio que reparte el anfitrión: equipos, puntos de salida, colores, límite y tiempo. */
export function preparar(modo, reparto) {
  const ids = Object.keys(reparto);
  const n = ids.length;
  const rd = n === 2 && modo !== 'infeccion' ? { c: REGLAS_DUELO.cerca ? 1 : 0, a: REGLAS_DUELO.armas ? 1 : 0, e: REGLAS_DUELO.escudo ? 1 : 0 } : undefined;
  const radio = rd && rd.c ? RADIO_CERCA : RADIO_SALIDA;
  const salidas = {}, colores = {};
  // en equipos, cada equipo sale de un lado del círculo; en todos contra todos, repartidos
  const porEquipo = [[], []];
  ids.forEach((id) => porEquipo[reparto[id] || 0].push(id));
  ids.forEach((id, i) => {
    let ang;
    if (modo === 'equipos') {
      const eq = reparto[id] || 0, lista = porEquipo[eq], j = lista.indexOf(id);
      const abre = Math.min(1.6, 0.45 * (lista.length - 1));
      ang = eq * Math.PI + (lista.length > 1 ? -abre / 2 + abre * j / (lista.length - 1) : 0);
    } else ang = (i / n) * Math.PI * 2;
    salidas[id] = [r1(Math.sin(ang) * radio), r1(Math.cos(ang) * radio)];
    colores[id] = i % PALETA.length;
  });
  return {
    equipos: modo === 'equipos' ? reparto : {}, salidas, colores, rd,
    en: !entrada.activa ? '' : Duelo.hayAnterior(coop.codigo) ? 'c' : 'p', limite: LIMITE[modo] || 15, tiempo: TIEMPO, pt: 1 + Math.floor(Math.random() * 1e6),
  };
}
/** Vidas elegidas en la sala: 0 (sin límite) o 1-5. */
export function vidasValidas(n) {
  const x = n === undefined || n === null || n === '' ? VIDAS : n | 0;
  return x <= 0 ? 0 : Math.min(5, x);
}
// Cada partida lleva su número en todos los mensajes. Con mala señal, las últimas poses de la partida anterior llegaban
// después de empezar la revancha: "le quedan 0 vidas" dejaba eliminado al rival desde el primer segundo y sin fin.
const enviar = (m) => { if (v.partida) m.pt = v.partida; enviarRed(m); };
const enviarA = (id, m) => { if (v.partida) m.pt = v.partida; enviarRedA(id, m); };
const r1 = (x) => Math.round(x * 10) / 10;
const r2 = (x) => Math.round(x * 100) / 100;

// ------------------------------------------------------------ ganchos del juego
const PISO = ['x', 'z'], CUERPO = ['x', 'z', 'a'];
const modo = {
  id: 'versus', sinFin: true, get todasArmas() { return v.rd.armas; }, maxVivos: 4, sinParedes: true, lateral: true,
  /** Bajar el celular pone una barricada (cubrirse.js). Un zombi no se cubre: se detiene. */
  protege() { return !v.yo.zombi; },
  sinArma() { return v.yo.zombi; },
  atacar() { if (v.yo.vivo && !v.terminado && !enEntrada()) Inf.atacar(gInf); },
  espera: () => enEntrada() || enVital(),
  camara(fov, yaw, pitch, W, H) { return T ? T.camara(fov, yaw, pitch, W, H) : null; },
  encima(ctx, dt, W, H) { if (!T) return; try { T.encima(ctx, dt, W, H); taparHud(T.sinHud()); enCuenta(T.contando()); } catch (e) { T = null; taparHud(false); enCuenta(false); console.error(e); } }, // un fallo del adorno nunca corta la partida
  dibujarManos(ctx, W, H) { Inf.dibujarManos(ctx, W, H); },
  modelo3d() { return v.infeccion ? 'garras' : ''; }, // lo pide armas3d/encender.js después del arma
  invulnerable() { return v.yo.invulT > 0 || yaDecidida() || (v.cuarto && !Cuarto.puedeRecibir()); },
  actualizar, dibujar, antesDeZombis, indicadores,
  disparo, finDisparo,
  /** Rivales y compañeros a la vista, para la retícula de la mira (mira.js). */
  blancos(f) { if (!v.cuarto) for (const j of coop.jugadores.values()) if (j.vis && j.vivo && j.conectado && !j.cub) f(j.hx, j.hy, j.hr, Math.min(j.bx0, j.hx - j.hr), j.hy - j.hr * 1.1, Math.max(j.bx1, j.hx + j.hr), j.by1, j.d, mismoEquipo(j.id)); },
  /** ¿La mira está sobre un rival? (se pone roja) */
  sobre(px, py) { if (v.cuarto || !v.yo.vivo) return false; for (const f of coop.jugadores.values()) if (f.vis && f.vivo && f.conectado && !mismoEquipo(f.id)) { const h = Av.impacto(f, px, py); if (h && h !== 'cubierta') return true; } return false; },
  morir() { // también al desangrarse: cuenta para quien te hirió hace poco
    const reciente = v.ultimoAtacante && (performance.now() - v.ultimoT < 12000 || (Cb.C.sangrado && !v.mixto)); // la herida que lo desangra también es suya
    v.ultimaZona = ''; // desangrado: no fue el último tiro
    muerte(reciente ? v.ultimoAtacante : '', reciente ? v.ultimoArma : '');
    return true;
  },
  granadaLanzada, explosion,
  alLlegarDestruccion() { ponerCosas(0); }, // el módulo terminó de bajar con la partida ya empezada
  // En pausa los demás siguen: la cuenta para reaparecer también, y al cumplirse reapareces aunque no toques Seguir.
  // Si no, pausar estando caído servía para que nadie te pudiera eliminar.
  enPausa(dt) {
    const yo = v.yo;
    if (maquina()) { detenido(false); return; }
    if (!yo.vivo && !yo.eliminado && !v.terminado) { yo.respawnT -= dt; if (yo.respawnT <= 0 && !v.sinDano) reaparecer(); }
    Gr.actualizar(dt); // mi granada en el aire explota a tiempo para los demás
  },
  /** Lo que camina, para pintarlo parejo en cualquier pantalla (suave.js). En el mismo cuarto la posición es la real. */
  moviles(anotar) {
    if (v.cuarto) return;
    anotar(v.yo, PISO);
    for (const f of coop.jugadores.values()) if (f.conPos && f.vivo && !f.zombi) anotar(f, CUERPO);
  },
  alMezclar() { if (!v.cuarto) granadasEnSuSitio(); }, // los barriles y las granadas siguen en su sitio de la arena
  hud: pintarHud,
  fin() { return resumen(); },
  alSalir() { Av.capaAvatar.seVen = false; if (T) T.terminar(); taparHud(false); enCuenta(false); if (typeof document !== 'undefined') document.body.classList.remove('en-guerra'); Inf.salir(); Z.intercalar.lista = null; Z.intercalar.hecho = false; controles(false); Tarjeta.ocultar(); Cuarto.limpiar(); },
};

// Ganchos para infeccion.js.
const gInf = {
  v, relativo: (f) => relativo(f), rumbo: () => miRumbo(),
  golpear(f, d) { descontar(f, d); enviarA(f.id, { t: 'hit', d, h: 0, z: 'cuerpo', w: 'garra' }); },
  zarpazo() { v.tiros++; }, // los demás lo ven (pose)
};

// Ganchos para guerra-cuarto.js (sin importar versus desde allá).
const ganchosCuarto = {
  v,
  enviarPose() { enviarPose(); },
  mismoEquipo(id) { return mismoEquipo(id); },
  colorDe(id) { return colorDe(id); },
  relativo(f) { return relativo(f); },
  iniciarCombate() { v.t0 = performance.now(); v.restante = v.tiempo; proteger(); actualizarHud(); },
};

// Protección al salir o reaparecer. Cuenta también en tiempo real: en pausa o con otra app encima no hay cuadros, y
// quien pausaba recién reaparecido quedaba invulnerable todo lo que quisiera.
function proteger(s = INVULNERABLE) { v.yo.invulT = s; v.yo.invulHasta = performance.now() + s * 1000; }
function protegido() {
  if (v.yo.invulT > 0 && performance.now() >= v.yo.invulHasta) v.yo.invulT = 0;
  return v.yo.invulT > 0;
}

export function colorDe(id) {
  if (v.infeccion && (id === coop.myId ? v.yo.zombi : (coop.jugadores.get(id) || {}).zombi)) return Inf.COLOR;
  if (v.modo === 'equipos') return COLOR_EQUIPO[(id === coop.myId ? v.yo.equipo : ((coop.jugadores.get(id) || {}).equipo)) || 0];
  return PALETA[v.colores[id] || 0];
}
function mismoEquipo(id) {
  if (v.infeccion) return v.yo.zombi && !!(coop.jugadores.get(id) || {}).zombi; // los zombis no se atacan entre ellos
  if (v.modo !== 'equipos') return false;
  const f = coop.jugadores.get(id);
  return !!f && f.equipo === v.yo.equipo;
}

// ------------------------------------------------------------ inicio
export function empezar(m) {
  relojM = performance.now(); v.partida = m.pt | 0; // 0: el anfitrión tiene una versión que no la numera
  v.cuarto = m.modo === 'cuarto';
  v.modo = (v.cuarto ? m.reglas : m.modo) === 'equipos' ? 'equipos' : 'todos';
  v.infeccion = m.modo === 'infeccion'; v.turnoZ = 0;
  v.pen = Pen.valida(m.pen);
  const rd = (!v.cuarto && !v.infeccion && m.rd) || {}; v.rd.cerca = !!rd.c; v.rd.armas = !!rd.a; v.rd.escudo = !!rd.e;
  v.mixto = !!m.mixto && !v.cuarto && !v.infeccion;
  v.equipos = m.equipos || {};
  v.colores = m.colores || {};
  v.limite = v.infeccion ? 9999 : (m.limite | 0) || LIMITE[v.modo];
  v.tiempo = (m.tiempo | 0) || TIEMPO;
  const en = !v.cuarto && !m.vuelta && DURA_ENTRADA[m.en] ? m.en : '';
  v.t0 = performance.now() + (DURA_ENTRADA[en] || 0) * 1000; v.restante = v.tiempo;
  v.entrada.tipo = en; v.entrada.hasta = v.t0; v.entrada.dicho = 0;
  v.avisoZ = false;
  v.terminado = false; v.razon = ''; v.tabla = null; v.acc.clear(); v.fragsVistos.clear();
  gastado.clear(); Duelo.reiniciar(); v.cierre = 0; v.cierreRazon = ''; v.sinDano = 0; v.ultimaZona = '';
  v.mover = 0; v.esquiveT = 0; v.esquiveCd = 0; v.tiros = 0; vacios = 0; dichoT = -REPETIR_MS;
  v.vidas = v.infeccion ? 0 : vidasValidas(m.vidas);
  v.ultimoAtacante = ''; v.ultimoArma = ''; v.ultimoT = 0; v.observando = '';
  for (const k in ultimos) delete ultimos[k];
  const yo = v.yo;
  yo.frags = 0; yo.muertes = 0; yo.vivo = true; yo.respawnT = 0; proteger(DURA_ENTRADA[en]); yo.eliminado = false; yo.zombi = false; yo.turnoZ = 0; Inf.salir(); if (v.infeccion) Inf.preparar();
  yo.equipo = v.equipos[coop.myId] | 0;
  v.todos.clear(); v.marcador = null; v.base = [0, 0]; poseAntes = '';
  for (const f of coop.jugadores.values()) {
    v.todos.set(f.id, f); f.salio = false;
    f.equipo = v.equipos[f.id] | 0; f.frags = 0; f.muertes = 0; f.vivo = true; f.conPos = false;
    f.vidas = f.vidasFrag = v.vidas > 0 ? v.vidas : -1; f.eliminado = false; // vidasFrag: contando solo sus caídas
    f.vx = f.vz = 0; f.posT = 0; f.hpFirme = 0; f.golpeT = 0; f.sinSenal = false; f.hpReal = 100; f.invDesde = 0;
    f.cub = false; f.cubV = 0; f.zombi = false; f.turnoZ = 0; f.sello = 'cerco'; f.rango = 0;
  }
  const pos = v.cuarto ? m.lugares : m.salidas;
  const s = (pos && pos[coop.myId]) || [0, v.rd.cerca ? -RADIO_CERCA : -RADIO_SALIDA];
  yo.x = +s[0] || 0; yo.z = +s[1] || 0; yo.off = 0;
  for (const f of coop.jugadores.values()) { // posición inicial conocida: se ven desde el primer cuadro
    f.sinc = false; f.sincronizado = false;
    const p = pos && pos[f.id];
    if (p) { f.x = f.tx = +p[0]; f.z = f.tz = +p[1]; f.a = f.ta = Math.atan2(-f.x, -f.z); f.conPos = true; }
  }
  G.red = null;
  nuevaPartida(false);
  Cb.reiniciar(v.vidas); // 0 = sin límite de vidas
  G.modo = modo; Av.capaAvatar.seVen = true; if (typeof document !== 'undefined') document.body.classList.add('en-guerra');
  armasPara('guerra'); // los niveles solo cambian el aspecto
  Object.assign(marco, { x: yo.x, z: yo.z, off: yo.off });
  G.oleada = 5; // armas disponibles desde el inicio (las de la app siguen pidiendo la app)
  if (!v.cuarto) { mirarAlCentro(); marco.off = yo.off; }
  v.rotas = 0; ponerCosas(0);
  if (v.mixto) prepararZombis(3, true);
  else { G.porGenerar = 0; G.oleadaActiva = false; G.sinFin = true; }
  S.sfxOleada();
  if (v.cuarto) {
    Cuarto.empezar(m, ganchosCuarto);
    controles(false);
    actualizarHud();
    return;
  }
  const rango = T ? T.Rango.mio().n : 0;
  enviar({ t: 'sl', s: selloPuesto(), r: rango });
  traerEscena();
  if (T) T.presentar(datosEntrada(en, rango));
  if (!T || !en) H.hudBanner(t(v.infeccion ? 'modo.infeccion' : v.modo === 'equipos' ? 'vs.equipos' : 'vs.todos'),
    v.infeccion ? t('inf.objetivo') : v.vidas > 0
      ? (v.modo === 'equipos' ? t('vs.objetivoVidasEquipos', { n: v.vidas, equipo: t('vs.equipo' + yo.equipo) }) : t('vs.objetivoVidas', { n: v.vidas }))
      : (v.modo === 'equipos' ? t('vs.objetivoEquipos', { n: v.limite, equipo: t('vs.equipo' + yo.equipo) }) : t('vs.objetivoTodos', { n: v.limite })), 3200);
  controles(true);
  pistaCubrirse();
  actualizarHud();
  if (m.vuelta && typeof m.vuelta === 'object') retomar(m.vuelta);
}

function datosEntrada(tipo, rango) {
  const yo = { id: coop.myId, nombre: coop.nombre, color: colorDe(coop.myId), equipo: v.yo.equipo, yo: true, rango };
  const otros = Array.from(coop.jugadores.values(), (f) => ({ id: f.id, nombre: f.nombre, color: colorDe(f.id), equipo: f.equipo, yo: false, get rango() { return f.rango; } }));
  const g = v.modo === 'equipos' ? null : Duelo.serieDe(coop.codigo) || Duelo.ganadasDe(coop.codigo), M = maquina(), pm = M && M.presentacion ? M.presentacion() : null;
  return {
    tipo, jugadores: [yo, ...otros], equipos: v.modo === 'equipos', yaw: aim.yaw,
    titulo: pm ? pm.titulo : t(v.infeccion ? 'modo.infeccion' : v.modo === 'equipos' ? 'vs.equipos' : otros.length === 1 ? 'gt.duelo' : 'vs.todos'),
    apunta: blanco(),
    sub: pm ? pm.sub : v.infeccion ? t('inf.objetivo') : v.vidas > 0 ? t(v.vidas === 1 ? 'gt.unaVida' : 'gt.vidas', { n: v.vidas }) : t('vs.objetivoTodos', { n: v.limite }),
    serie: g && otros.length === 1 ? t('gt.serie', { a: yo.nombre, x: g.get(yo.id) | 0, y: g.get(otros[0].id) | 0, b: otros[0].nombre }) : '',
  };
}
/** A quién se le dispara aquí: al soldado con el nombre del rival, no a quien se vea por la cámara. */
function blanco(clave = 'vs.blanco') {
  const r = Array.from(coop.jugadores.values()).filter((f) => f.conectado && !mismoEquipo(f.id));
  return r.length === 1 ? t(clave, { jugador: r[0].nombre }) : t(clave + 'Varios');
}
let tapado = false;
let contando = false;
/** En la cuenta solo quedan DISPARAR y APUNTAR: los números y a quién se le dispara salían encima de armas y botones. */
function enCuenta(si) { if (si === contando || typeof document === 'undefined') return; contando = si; document.body.classList.toggle('guerra-cuenta', si); }
function taparHud(si) { if (si === tapado || typeof document === 'undefined') return; tapado = si; document.body.classList.toggle('guerra-escena', si); }
// La cuenta la lleva el reloj de la partida, el mismo para todos; sin la escena, sale en los letreros de siempre.
function pasoEntrada() {
  if (!v.entrada.tipo) return;
  const s = (v.entrada.hasta - performance.now()) / 1000;
  if (T) T.faltan(s);
  else if (s > 0 && s <= Duelo.CUENTA) { const n = Math.ceil(s / (Duelo.CUENTA / 3)); if (n !== v.entrada.dicho) { v.entrada.dicho = n; H.hudBanner(String(n), blanco(), 900); } }
  if (s <= 0) { v.entrada.tipo = ''; v.yo.invulT = 0; if (!T) H.hudBanner(t('gt.ya'), '', 900); }
}

/** Anfitrión: cómo va la partida para quien recargó la página. null si ya terminó. */
export function estadoPara(id) {
  const f = coop.jugadores.get(id);
  if (v.terminado || v.cierre || !f) return null;
  const cuentas = { [coop.myId]: [v.yo.frags, v.yo.muertes, Cb.C.ilimitadas ? -1 : Cb.C.vidas, v.yo.zombi ? v.yo.turnoZ : 0] };
  for (const x of coop.jugadores.values()) cuentas[x.id] = [x.frags, x.muertes, x.vidas === undefined ? -1 : x.vidas, x.zombi ? x.turnoZ : 0];
  return { rz: Des.m ? Des.m.rotas() : 0, s: Math.round(v.restante), hp: f.vivo ? f.hpReal : 0, eq: v.modo === 'equipos' ? totales() : undefined, pos: f.conPos ? [r2(f.tx), r2(f.tz)] : null, cuentas };
}
/** Lo que llevo encima, para la nota de volver. */
export function equipaje() { return { g: Gr.inv.granadas, b: Gr.inv.bengalas, c: G.inv.map((w) => w.cargador) }; }
/** Volví después de recargar: mis vidas, bajas y vida, y las de los demás, como las tenía el anfitrión. */
function retomar(e) {
  const c = e.cuentas || {}, n = (x, max) => Math.max(0, Math.min(max, x | 0));
  v.t0 = performance.now() - (v.tiempo - n(e.s, v.tiempo)) * 1000; v.restante = n(e.s, v.tiempo);
  const mio = c[coop.myId] || [0, 0, v.vidas], yo = v.yo;
  yo.frags = n(mio[0], 999); yo.muertes = n(mio[1], 999);
  if (v.infeccion) {
    if (mio[3] > 0) { yo.zombi = true; yo.turnoZ = n(mio[3], 99); Inf.convertir(); }
    for (const f of coop.jugadores.values()) { const z = (c[f.id] || [])[3]; if (z > 0) { f.zombi = true; f.turnoZ = n(z, 99); } }
    for (const k in c) v.turnoZ = Math.max(v.turnoZ, n(c[k][3], 99));
  }
  for (const f of coop.jugadores.values()) {
    const x = c[f.id];
    if (!x) continue;
    f.frags = n(x[0], 999); f.muertes = n(x[1], 999);
    if (v.vidas > 0) { f.vidas = f.vidasFrag = n(x[2], v.vidas); f.eliminado = f.vidas === 0; f.vivo = !f.eliminado; }
  }
  if (Array.isArray(e.pos)) { yo.x = numero(e.pos[0], -ARENA, ARENA, yo.x); yo.z = numero(e.pos[1], -ARENA, ARENA, yo.z); mirarAlCentro(); Object.assign(marco, { x: yo.x, z: yo.z, off: yo.off }); }
  if (v.vidas > 0) Cb.C.vidas = n(mio[2], v.vidas);
  if (v.modo === 'equipos' && Array.isArray(e.eq)) { const t = totales(); v.base = [n(e.eq[0], 999) - t[0], n(e.eq[1], 999) - t[1]].map((x) => Math.max(0, x)); }
  ponerCosas(e.rz | 0);
  // recargar no cura, no protege ni repone: la vida que vio el anfitrión y lo que llevaba encima
  G.hp = numero(e.hp, 0, G.max, G.max); yo.invulT = 0;
  const q = e.equipaje || {};
  Gr.inv.granadas = n(q.g, 5); Gr.inv.bengalas = n(q.b, 5);
  if (Array.isArray(q.c)) G.inv.forEach((w, i) => { w.cargador = Math.min(w.cargador, n(q.c[i], w.def.cargador)); });
  if (v.vidas > 0 && Cb.C.vidas <= 0) { yo.vivo = false; yo.eliminado = true; G.caido = true; G.hp = 0; mirarAOtro(); }
  else if (G.hp <= 0) { yo.vivo = false; yo.respawnT = REAPARECER; yo.vuelveEn = performance.now() + REAPARECER * 1000; G.caido = true; }
  H.hudAviso(t('vs.retomaste'), 2600);
  actualizarHud();
}

// Barriles, cajas y muros de la arena (destruccion/): salen del número de la partida, así que por la red solo viaja
// { t: 'rz', i } cuando alguien rompe uno. El daño del barril lo decide quien lo reventó, como en una granada.
function ponerCosas(rotas) {
  if (v.cuarto) return;
  v.rotas |= rotas;
  if (Des.m) { Des.m.arena(v.partida, v.rotas, (i) => { v.rotas |= 1 << i; enviar({ t: 'rz', i }); }, v.rd.cerca); Des.m.ponerMarco(v.yo.x, v.yo.z, v.yo.off); }
}

/** Gira el mundo para que, al salir, el jugador mire hacia el centro de la arena. */
function mirarAlCentro() {
  const yo = v.yo;
  const haciaCentro = Math.atan2(-yo.x, -yo.z);
  yo.off = wrap(haciaCentro - aim.yaw);
}
/** Hacia dónde miro en el mundo virtual. */
export function miRumbo() { return wrap(aim.yaw + v.yo.off); }

// ------------------------------------------------------------ cada cuadro
// Contra la máquina (modos/maquina.js) no hay nadie esperando: en pausa, o con otra app encima, la partida se detiene de verdad.
const maquina = () => (coop.s && coop.s.local ? coop.s : null);
let relojM = 0;
function detenido(corre) {
  const ya = performance.now(), paso = ya - relojM; relojM = ya;
  if (corre ? paso < 500 : paso > 60000 * 60) return;
  v.t0 += paso; if (v.entrada.tipo) v.entrada.hasta += paso; if (v.yo.invulT > 0) v.yo.invulHasta += paso;
}
function actualizar(dt) {
  const yo = v.yo, M = maquina();
  if (M) { detenido(true); if (!v.entrada.tipo) M.paso(dt); }
  if (v.cuarto) { Cuarto.actualizar(dt); if (Cuarto.enPreparacion()) v.t0 = performance.now(); }
  pasoEntrada();
  v.restante = Math.max(0, Math.min(v.tiempo, v.tiempo - (performance.now() - v.t0) / 1000));
  if (T) T.ultimaVida(v.vidas > 1 && !v.infeccion && !Cb.C.ilimitadas && Cb.C.vidas === 1 && yo.vivo && !v.cierre && !v.terminado && !v.entrada.tipo);
  vigilarFin();
  if (yo.invulT > 0) yo.invulT -= dt;
  if (!yo.vivo) {
    if (yo.eliminado) {
      H.hudReaparicion(t('vs.eliminado'), observandoTexto(), 0, Cb.C.vidasMax, vivosOtros().length > 0);
    } else {
      yo.respawnT -= dt;
      if (yo.respawnT <= 0) { if (!v.sinDano) reaparecer(); } // decidida: ya nadie vuelve
      else H.hudReaparicion(yo.titulo || t('vidas.caiste'), (yo.quien ? yo.quien + '. ' : '') + t('vidas.reapareces', { n: Math.ceil(yo.respawnT) }), Cb.C.vidas, Cb.C.vidasMax);
    }
  } else if (!v.cuarto) { // en el cuarto la posición es la real (WebXR) o el lugar fijo (giroscopio)
    if (!v.entrada.tipo) pasoLateral(yo, dt, miRumbo());
    if (yo.zombi) Inf.avanzar(dt, gInf);
    // no atravesar a los demás
    for (const f of coop.jugadores.values()) {
      if (!f.conPos || !f.vivo) continue;
      const dx = yo.x - f.x, dz = yo.z - f.z, dd = Math.hypot(dx, dz);
      if (dd < 0.9 && dd > 1e-4) { yo.x += dx / dd * (0.9 - dd); yo.z += dz / dd * (0.9 - dd); }
    }
    const r = Math.hypot(yo.x, yo.z);
    if (r > ARENA) { yo.x *= ARENA / r; yo.z *= ARENA / r; }
  }
  granadasEnSuSitio();
  // los demás se acercan suave a su última posición conocida
  const k = 1 - Math.exp(-dt * 14), ahora = performance.now();
  if (!v.cuarto) Duelo.actualizar(dt, puntoDeVista(), mismoEquipo);
  for (const f of coop.jugadores.values()) {
    if (!f.conPos) continue;
    // entre pose y pose sigue con el paso que llevaba (hasta ADELANTO s): sin eso va siempre atrasado y a saltos
    const ade = f.vivo && f.vx !== undefined ? Math.min(ADELANTO, (ahora - f.posT) / 1000) : 0;
    const ox = f.tx + (f.vx || 0) * ade, oz = f.tz + (f.vz || 0) * ade;
    const x0 = f.x, z0 = f.z; f.x += (ox - f.x) * k; f.z += (oz - f.z) * k;
    if (f.golpeT > 0) f.golpeT -= dt;
    f.cubV = (f.cubV || 0) + ((f.cub && f.vivo ? 1 : 0) - (f.cubV || 0)) * Math.min(1, dt * 12);
    f.a = wrap(f.a + wrap(f.ta - f.a) * k);
    if (f.flash > 0) f.flash -= dt;
    if (!f.vivo) f.tm = Math.min(2.4, (f.tm || 0) + dt); else f.tm = 0;
    f.paso = ((f.paso || 0) + Math.min(2.4 * dt, Math.hypot(f.x - x0, f.z - z0) / (1.24 * Math.max(0.3, Math.min(1, Math.hypot(f.vx || 0, f.vz || 0) / 1.2))))) % 1; // lo que avanzó / lo que mide su ciclo (poses.js: ZANCADA)
  }
  if (v.infeccion) Inf.actualizar(dt, gInf);
}

const ADELANTO = 0.22; // s: lo que se le cree a la última velocidad conocida (una pose y media)
const pv = { yo: v.yo, off: 0, amigo: false, vivo: true };
function puntoDeVista() { pv.off = v.yo.off; pv.vivo = v.yo.vivo; return pv; }

/** Ángulo (marco de la cámara) y distancia de un jugador visto desde mí. */
function relativo(f) {
  const dx = f.x - v.yo.x, dz = f.z - v.yo.z;
  const d = Math.max(0.6, Math.hypot(dx, dz));
  return [wrap(Math.atan2(dx, dz) - v.yo.off), d];
}

const orden = [];
let preparado = false, enEscena = null; // enEscena: soldados de la presentación o del final, en vez de los rivales
// Antes de los zombis: se ubican los rivales y, con zombis (mixto), enemies.js los pinta intercalados por
// profundidad; así un rival lejano ya no tapa a un zombi que está más cerca.
function antesDeZombis(ctx) {
  Z.intercalar.lista = null; Z.intercalar.hecho = false; preparado = false; enEscena = T ? T.elenco(G.t) : null;
  if (enEscena) { orden.length = 0; for (const f of enEscena) if (f.vis) orden.push(f); Av.preparar(ctx, orden); preparado = true; return; }
  if (v.cuarto) return;
  prepararRivales(ctx);
  preparado = true;
  if (v.mixto || v.infeccion || Des.m) { Z.intercalar.lista = orden; Z.intercalar.pintar = pintarRival; }
}
function pintarRival(ctx, f) { Av.dibujar(ctx, f, f.o3); }
function dibujar(ctx) {
  if (enEscena) { if (T) T.telon(ctx, cam.W, cam.H); for (const f of orden) if (!T || !T.pintarFoto(ctx, f)) Av.dibujar(ctx, f, f.o3); return; }
  if (v.cuarto) { Cuarto.dibujar(ctx); return; } // personas reales: solo marcas, sin avatares
  if (!preparado) prepararRivales(ctx);
  if (!Z.intercalar.hecho) for (const f of orden) Av.dibujar(ctx, f, f.o3);
  Z.intercalar.lista = null; Z.intercalar.hecho = false; preparado = false;
  if (v.infeccion) for (const f of coop.jugadores.values()) if (f.zombi && f.vivo && f.vis && f.conPos && f.conectado) Av.etiqueta(ctx, f, { color: Inf.COLOR, nombre: f.nombre, hp: f.hp, golpe: f.golpeT > 0, senal: f.lento ? t('vs.sinSenalCorto') : '' });
  Duelo.dibujar(ctx, aLocal);
}
function prepararRivales(ctx) {
  orden.length = 0;
  for (const f of coop.jugadores.values()) {
    if (!f.conPos || !f.conectado) continue;
    const [a, d] = relativo(f);
    Av.maquetar(f, a, d);
    if (f.vis && (!f.zombi || (f.humano && !f.vivo))) orden.push(f); // los zombis de Infección los pinta enemies.js; al caer por primera vez aún es soldado
  }
  orden.sort((p, q) => q.prof - p.prof);
  for (const f of orden) {
    // ¿me mira? (su rumbo apunta hacia mí)
    const haciaMi = Math.atan2(v.yo.x - f.x, v.yo.z - f.z);
    const rel = wrap(f.a - haciaMi), vx = f.vivo ? f.vx || 0 : 0, vz = f.vivo ? f.vz || 0 : 0, sa = Math.sin(f.a), ca = Math.cos(f.a);
    f.o3 = {
      color: colorDe(f.id), nombre: f.nombre, hp: f.hp, frente: Math.abs(rel) < Math.PI / 2, rel, vx: vx * ca - vz * sa, vz: vx * sa + vz * ca,
      lado: rel >= 0 ? -1 : 1, flash: f.flash > 0, muerto: !f.vivo, tm: f.tm || 0, inv: conEscudo(f) && f.vivo, t: G.t, paso: f.paso,
      zona: f.zonaBaja, fuerza: f.fuerzaBaja, empuja: f.porMi ? rel : 0, re: f.re, semilla: f.muertes | 0, // cómo cae (armas3d/coreografia.js)
      golpe: f.golpeT > 0, senal: f.lento ? t('vs.sinSenalCorto') : '', cub: f.cubV || 0,
    };
  }
  Av.preparar(ctx, orden);
}

function indicadores(ctx) {
  if (enEscena) return;
  for (const f of coop.jugadores.values()) {
    if (!f.conPos || !f.conectado || !f.vivo || !f.vis && f.wx === undefined) continue;
    if (mismoEquipo(f.id) || (v.cuarto && (!f.sinc || !Cuarto.ubicado(f))) || (f.zombi && !v.yo.zombi)) continue; // al zombi lo señala enemies.js
    Av.indicador(ctx, f, colorDe(f.id));
  }
}

// ------------------------------------------------------------ disparo (decide quien dispara)
function disparo(px, py, def) {
  if (!v.yo.vivo || v.terminado) return false;
  if (v.cuarto) return disparoCuarto(px, py, def);
  let mejor = null, zona = '';
  for (const f of coop.jugadores.values()) {
    if (!f.vis || !f.vivo || !f.conectado || mismoEquipo(f.id)) continue;
    const h = Av.impacto(f, px, py);
    if (h && (!mejor || f.d < mejor.d)) { mejor = f; zona = h; }
  }
  if (!mejor) return false;
  if (conEscudo(mejor)) { // con mala señal la pose vieja sigue diciendo "protegido"
    protegidoAviso(px, py); return true; } // recién reaparecido: no le hace nada, y se dice
  if (zona === 'cubierta') { cubiertoAviso(px, py); return true; }
  const cabeza = zona === 'cabeza';
  // piernas: por debajo de la cadera del avatar (~0,85 m)
  const pierna = !cabeza && mejor.u > 0 && py > mejor.sy - 0.85 * mejor.u;
  const caida = def.perdigones > 1 ? Math.max(0.35, 1 - Math.max(0, mejor.d - 6) / 14) : 1; // la escopeta pierde a distancia
  const dano = def.dano * DANO_PVP * (cabeza ? CABEZA : pierna ? PIERNA : 1) * caida;
  const a = v.acc.get(mejor.id) || { dano: 0, cabeza: false, pierna: false, arma: def.id };
  a.dano += dano; a.cabeza = a.cabeza || cabeza; a.pierna = a.pierna || pierna; a.arma = def.id;
  v.acc.set(mejor.id, a);
  marcaImpacto(cabeza, false);
  contarUso(cabeza, false);
  if (settings.numerosDano) textoFlotante(px, py - 20, String(Math.round(dano)), cabeza ? '#ffcf4a' : '#ffffff');
  const hy = cabeza ? -1.6 + 1.63 : -1.6 + 1.1;
  const kk = (mejor.d - 0.25) / mejor.d;
  const pan = Math.sin(wrap(mejor.ca - cam.yaw));
  // contra una persona no hay sangre: salta el polvo del chaleco, y en la cabeza suena el casco
  const quien = !mejor.zombi && Des.m && Des.m.chaleco(mejor.wx * kk, hy, mejor.wz * kk, mejor.wx / mejor.d, mejor.wz / mejor.d, cabeza);
  if (!quien) (mejor.zombi ? sangre(mejor.wx * kk, hy, mejor.wz * kk, cabeza ? 8 : 4, mejor.wx / mejor.d, mejor.wz / mejor.d, cabeza) : polvoChaleco(mejor.wx * kk, hy, mejor.wz * kk, mejor.wx / mejor.d, mejor.wz / mejor.d, cabeza));
  if (quien === 'casco') S.sfxCasco(pan, mejor.d); else { S.sfxImpacto(cabeza, pan); S.sfxDiste(); }
  return true;
}

/** El escudo se ve lo mismo que protege: se dibujaba hasta que llegaba la siguiente pose, casi un segundo de más. */
function conEscudo(f) { return !!f.inv && performance.now() - f.invDesde < INVULNERABLE * 1000; }
function cubiertoAviso(px, py) {
  const a = performance.now();
  if (a - protT < 350 && a >= protT) return;
  protT = a; textoFlotante(px, py - 20, t('cub.rival'), '#ffcf7a'); S.sfxBarricada(0, 0.5);
}
let protT = 0;
function protegidoAviso(px, py) {
  const a = performance.now();
  if (a - protT < 500 && a >= protT) return;
  protT = a;
  textoFlotante(px, py - 20, t('vs.protegido'), '#9fd3ff');
}

// Cuarto: la persona real que se ve en la mira (guerra-cuarto.js).
function disparoCuarto(px, py, def) {
  const h = Cuarto.disparo(px, py);
  if (!h) return false;
  if (h.f.cub) { cubiertoAviso(px, py); return true; }
  const f = h.f, cabeza = h.zona === 'cabeza', pierna = h.zona === 'pierna', brazo = h.zona === 'brazo';
  const caida = def.perdigones > 1 ? Math.max(0.35, 1 - Math.max(0, h.r.d - 4) / 8) : 1; // escopeta: en un cuarto, corta
  const base = def.dano * DANO_PVP * caida;
  const a = v.acc.get(f.id) || { dano: 0, base: 0, cabeza: false, pierna: false, brazo: false, arma: def.id, rayo: null };
  a.brazo = a.brazo || brazo; a.lado = px < f.sx ? 1 : -1;
  a.dano += base * (cabeza ? CABEZA : pierna ? PIERNA : brazo ? BRAZO : 1); a.base += base;
  a.cabeza = a.cabeza || cabeza; a.pierna = a.pierna || pierna; a.arma = def.id; a.rayo = h.rayo;
  v.acc.set(f.id, a);
  marcaImpacto(cabeza, false);
  if (settings.numerosDano) textoFlotante(px, py - 20, String(Math.round(a.dano)), cabeza ? '#ffcf4a' : '#ffffff');
  if (cabeza) S.sfxCasco(0, 0); else { S.sfxImpacto(false, 0); S.sfxDiste(); }
  return true;
}

// Dos personas en el mismo cuarto que juegan A distancia se ven por la cámara y se disparan entre ellas, pero el blanco es
// el soldado. Tras varios tiros seguidos lejos de cualquier soldado, se dice.
const VACIOS = 4, REPETIR_MS = 25000;
let vacios = 0, dichoT = -REPETIR_MS;
function tiroVacio() {
  if (v.cuarto || v.mixto || v.infeccion || !Esc.verCamara()) return;
  if (v.acc.size) { vacios = 0; return; }
  for (const f of coop.jugadores.values()) { // casi le da a uno: ya sabe a qué apuntar
    if (f.on && f.vivo && f.conectado && Math.abs(f.sx - cam.cx) < 1.2 * f.u && Math.abs(f.sy - 0.9 * f.u - cam.cy) < 1.8 * f.u) { vacios = 0; return; }
  }
  if (++vacios < VACIOS || performance.now() - dichoT < REPETIR_MS) return;
  vacios = 0; dichoT = performance.now();
  H.hudAviso(blanco('vs.noPersona'), 5200);
}

function finDisparo() {
  v.tiros++; Duelo.hechos.tiros++; tiroVacio();
  const suelta = v.rd.escudo && protegido(); if (suelta) v.yo.invulT = Cb.C.invulT = 0;
  for (const [id, a] of v.acc) {
    const f = coop.jugadores.get(id);
    if (f) { Duelo.acerte(id, a, f.d || 0); f.re = { zona: a.cabeza ? 'cabeza' : a.pierna ? 'pierna' : a.brazo ? 'brazo' : 'torso', lado: a.lado, f: Math.min(1, a.dano / 45) }; }
    if (T && f && !a.pierna && !a.brazo && f.hp > a.dano) T.toque(a.cabeza);
    if (f && !f.inv && !v.cuarto) descontar(f, a.dano); // se ve de inmediato; él lo confirma ('hr')
    const m = { t: 'hit', d: Math.round(a.dano), h: a.cabeza ? 1 : 0, z: a.cabeza ? 'cabeza' : a.pierna ? 'pierna' : 'cuerpo', w: a.arma };
    if (v.cuarto) { m.b = Math.round(a.base * 10) / 10; m.cf = a.rayo; } // el herido confirma con su pose y aplica la zona
    enviarA(id, m);
  }
  v.acc.clear();
  if (suelta) enviarPose(); // el rival lo sabe ya, no en la siguiente pose
}

// Le quité vida según yo. Las poses que él mandó antes de recibir el golpe aún traen la vida de antes: hasta que lo
// confirme (o pasen FIRME_MS) no se le devuelve, para que la barra no suba y baje.
const FIRME_MS = 900;
function descontar(f, d) {
  if (f.lento) return; // no está oyendo: lo más seguro es que ese tiro no le llegue
  f.hp = Math.max(0, f.hp - d); f.hpFirme = performance.now() + FIRME_MS;
}

// ------------------------------------------------------------ red
/** Anfitrión: termina por tiempo o porque ya se decidió. true si la terminó. */
function vigilarFin() {
  if (!coop.host || v.terminado) return false;
  if (v.cierre) { if (performance.now() < v.cierre) return false; terminarPartida(v.cierreRazon); return true; }
  if (v.restante > 0) return false;
  terminarPartida('tiempo');
  return true;
}
/** Avisa una vez cuando un rival deja de dar señales, y cuando vuelve: si no, parece que se quedó quieto. */
function vigilarSenal() {
  if (v.terminado) return;
  let callados = 0, n = 0;
  for (const f of coop.jugadores.values()) {
    if (!f.conectado) continue;
    n++; if (f.lento) callados++;
    if (f.lento === f.sinSenal) continue;
    f.sinSenal = f.lento;
    if (coop.anfitrionCallado) continue; // ya está el aviso grande de reconexión
    H.hudAviso(t(f.lento ? 'vs.sinSenal' : 'vs.volvioSenal', { jugador: f.nombre }), f.lento ? 3200 : 1500);
  }
  // el anfitrión que no oye a nadie: lo más probable es que el que se quedó sin internet sea él
  const mio = coop.host && n > 1 && callados === n;
  if (mio && !v.sinRed) H.hudAlerta(t('vs.revisaInternet'));
  v.sinRed = mio;
}

export function latido() {
  const yo = v.yo;
  if (maquina() && (G.estado !== 'juego' || performance.now() - relojM > 500)) return; // detenida
  // con otra app encima no hay cuadros: el regreso se cuenta con el reloj
  if (!yo.vivo && !yo.eliminado && !v.terminado && sinCuadros() && performance.now() >= yo.vuelveEn) reaparecer();
  // el anfitrión vigila el tiempo también aquí (sigue corriendo aunque tenga la partida en pausa)
  v.restante = Math.max(0, v.tiempo - (performance.now() - v.t0) / 1000);
  if (vigilarFin()) return;
  vigilarSenal();
  if (v.cuarto) { if (Cuarto.enPreparacion()) v.t0 = performance.now(); return; } // la pose va a 10 Hz desde guerra-cuarto.js
  enviarPose();
}

let poseAntes = '';
function sinCuadros() { try { return !!document.hidden; } catch (e) { return false; } }

function enviarPose() {
  const yo = v.yo;
  const m = {
    t: 'ps', x: r2(yo.x), z: r2(yo.z), a: r2(miRumbo()), p: r2(aim.pitch), hp: Math.max(0, Math.round(G.hp)),
    v: yo.vivo ? 1 : 0, i: protegido() ? 1 : 0, s: v.tiros, f: yo.frags, m: yo.muertes,
    l: Cb.C.ilimitadas ? -1 : Cb.C.vidas,
  };
  if (v.tiros > 0 && G.inv[G.cur]) m.w = G.inv[G.cur].def.id; // con qué: los demás lo oyen
  if (v.cuarto) Object.assign(m, Cuarto.extraPose());
  if (Cub.cub.activo) m.b = 1; // detrás de la barricada
  if (yo.zombi) m.k = 1;
  // Cayó, volvió o cambió de vidas: esta pose no se puede saltar aunque el canal esté atascado (net.js reconoce las
  // saltables porque empiezan por el tipo). Si no, los demás rechazan mis tiros porque para ellos sigo caído.
  const clave = `${m.v}${m.i}${m.l}${m.b || 0}`;
  if (clave !== poseAntes) { poseAntes = clave; enviar(Object.assign({ c: 1 }, m)); } else enviar(m);
  v.tiros = 0;
}

export function recibir(m, from, f) {
  if (v.partida && m.pt !== undefined && m.pt !== v.partida) return; // de la partida anterior
  switch (m.t) {
    case 'ps': {
      const tope = v.cuarto ? 30 : ARENA + 2; // nadie está fuera de la arena
      const x = numero(m.x, -tope, tope), z = numero(m.z, -tope, tope);
      if (x === undefined || z === undefined) break;
      seguirPaso(f, x, z);
      f.tx = x; f.tz = z; f.ta = numero(m.a, -7, 7, 0); f.tp = numero(m.p, -2, 2, 0);
      if (!f.conPos) { f.x = x; f.z = z; f.a = f.ta; f.conPos = true; }
      const hp = numero(m.hp, 0, 200, 0) | 0;
      f.hpReal = hp;
      if (hp <= f.hp || !(performance.now() < f.hpFirme)) f.hp = hp;
      if (m.i && !f.inv) f.invDesde = performance.now();
      f.inv = !!m.i;
      // las vidas solo bajan (se acepta la cuenta del otro, pero no que se las devuelva)
      if (v.vidas > 0 && typeof m.l === 'number' && m.l >= 0 && m.l < f.vidas) f.vidas = m.l | 0;
      const vivo = !!m.v && !(v.vidas > 0 && f.vidas === 0);
      if (vivo && !f.vivo) { f.x = x; f.z = z; f.vx = f.vz = 0; f.hp = hp; f.hpFirme = 0; } // reapareció: sin deslizarse por la arena
      f.vivo = vivo;
      if (v.infeccion && m.k && !f.zombi) { f.zombi = true; f.turnoZ = ++v.turnoZ; } // se me perdió su caída
      if (vivo) f.humano = false;
      f.cub = !!m.b && vivo && !f.zombi;
      marcarEliminado(f);
      if (m.s > 0) {
        f.flash = 0.09;
        if (f.zombi) Inf.zarpazoAjeno(f);
        else if (!v.cuarto && f.vivo) { const o = puntoDeVista(); o.amigo = mismoEquipo(f.id); Duelo.disparoAjeno(f, WEAPONS.find((w) => w.id === m.w) || WEAPONS[0], numero(m.s, 0, 20, 0), o); }
      }
      if (v.cuarto) Cuarto.alPose(f, m);
      break;
    }
    case 'sl': // el sello de victoria que lleva (solo se ve si gana)
      f.sello = selloValido(m.s); f.rango = Math.max(0, Math.min(7, m.r | 0));
      break;
    case 'cs':
      if (v.cuarto) Cuarto.recibir(m, from);
      break;
    case 'gr': { // granada o bengala de otro jugador: se ve y se oye (el daño lo decide quien la lanzó)
      if (!permitido(f, 'gr', 7, 1500)) break;
      granadasEnSuSitio();
      const p = aLocal(numero(m.x, -40, 40), numero(m.z, -40, 40)), q = aLocalVec(numero(m.vx, -40, 40), numero(m.vz, -40, 40));
      const y = numero(m.y, -3, 5), vy = numero(m.vy, -40, 40), mecha = numero(m.f, 0.1, 12);
      if (![p[0], p[1], q[0], q[1], y, vy, mecha].every(isFinite)) break;
      Gr.agregarRemota(m.k === 'bengala' ? 'bengala' : 'granada', p[0], y, p[1], q[0], vy, q[1], mecha);
      break;
    }
    case 'rz': { // rompió un barril, una caja o un muro
      const i = numero(m.i, 0, 15);
      if (i === undefined || v.cuarto || !permitido(f, 'rz', 10, 400)) break;
      v.rotas |= 1 << (i | 0); granadasEnSuSitio(); if (Des.m) Des.m.rompieron(i | 0);
      break;
    }
    case 'hit':
      recibirImpacto(from, f, m);
      break;
    case 'hr': { // confirma mi impacto: la vida que de verdad le queda
      if (v.cuarto || !permitido(f, 'hr', 60, 30)) break;
      const hp = numero(m.hp, 0, 200);
      if (hp === undefined || !f.vivo) break;
      f.hp = f.hpReal = hp; f.hpFirme = 0; f.golpeT = 0.9;
      break;
    }
    case 'frag':
      recibirFrag(m, from, f);
      break;
    case 'vcierre':
      if (from === 'host' && !v.terminado) avisoCierre();
      break;
    case 'vfin':
      if (from === 'host' && Array.isArray(m.tabla)) finalizar(String(m.razon || ''), m.tabla, m.eq, m.serie);
      break;
  }
}

/** Velocidad que lleva, sacada de sus dos últimas poses. */
function seguirPaso(f, x, z) {
  const a = performance.now(), dt = (a - f.posT) / 1000;
  if (f.conPos && f.posT && dt > 0.02 && dt < 0.6) {
    const e = Math.max(dt, 0.1); // dos poses que llegan pegadas (la red las juntó) no son una carrera
    let vx = (x - f.tx) / e, vz = (z - f.tz) / e;
    const m = Math.hypot(vx, vz), tope = VEL * 1.3;
    if (m > tope) { vx *= tope / m; vz *= tope / m; }
    f.vx = vx; f.vz = vz;
  } else if (dt >= 0.6 || !f.posT) f.vx = f.vz = 0;
  if (dt > 0.02) f.posT = a;
}

/**
 * "Me eliminaron": cada quien avisa solo de su propia caída. Un navegador modificado no puede matar a otro, ni
 * regalar bajas sin fin para terminar la partida: se cae como mucho una vez cada REAPARECER segundos.
 */
function recibirFrag(m, from, f) {
  if (m.v !== undefined && m.v !== from) return;
  if ((v.vidas > 0 && f.vidasFrag === 0) || (typeof m.k === 'string' && v.fragsVistos.has(m.k))) return;
  if (!permitido(f, 'frag', 4, REAPARECER * 1000)) return; // 4 seguidas: lo que pudo juntar un corte de red
  const by = m.by === coop.myId || coop.jugadores.has(m.by) ? m.by : '';
  // vidas que le quedan: las que dice, pero siempre una menos que antes
  let l = -1;
  if (v.vidas > 0) { const max = Math.max(0, f.vidasFrag - 1); l = numero(m.l, 0, max, max) | 0; f.vidasFrag = l; }
  registrarFrag(by, from, typeof m.k === 'string' ? m.k.slice(0, 24) : '', typeof m.w === 'string' ? m.w.slice(0, 12) : '', l, m.z);
}

// ------------------------------------------------------------ impactos recibidos: límites
// El daño lo decide quien dispara (así se siente justo con la latencia), pero se rechaza lo imposible:
// disparos de alguien que no está en pie, más impactos de los que permite la cadencia de su arma o
// más daño del que el arma puede hacer en un tiro. Un navegador modificado no puede ametrallar.
// Cada impacto "gasta" lo que su arma tarda entre un tiro y otro, y ese gasto se recupera con el reloj. Así, cambiar
// de arma no estorba (antes se contaban impactos por segundo: tres o cuatro del rifle y el remate con la magnum
// se perdía). El margen es lo más que la red puede retener mensajes y soltarlos de golpe sin dar al otro por ido.
const gastado = new Map(); // id -> { n: ms de fuego aún sin recuperar, t: cuándo se midió }
const MARGEN_MS = SILENCIO_MS + 1000;
const ELIM_GRANADA_MS = 4000; // la última granada de quien quedó fuera puede estar en el aire (mecha de 2,2 s)
const ELIM_BALA_MS = 500; // el tiro que ya había salido cuando cayó por última vez
const CADENCIA_MIN = Math.min(...WEAPONS.map((w) => w.cadencia));
const topeArma = (w) => w.dano * w.perdigones * DANO_PVP * CABEZA * 1.1;
const TOPE_MAX = Math.max(...WEAPONS.map(topeArma)); // arma que esta versión no conoce
/**
 * ¿Es posible este impacto? f: ficha del que dispara { vivo, tm, eliminado }; m: mensaje 'hit'; ahora: ms.
 * Devuelve '' si vale o el motivo del rechazo. Registra el impacto aceptado.
 */
export function impactoValido(from, f, m, ahora) {
  if (!f) return 'desconocido';
  const granada = m.z === 'granada' || m.w === 'granada';
  // muerto o eliminado (tolerancia: un disparo que salió justo antes de caer llega un poco después)
  if (f.eliminado ? !(ahora - f.eliminadoEn < (granada ? ELIM_GRANADA_MS : ELIM_BALA_MS)) : !granada && !f.vivo && (f.tm || 0) > 0.5) return 'no-vivo';
  if (granada) {
    if (!(numero(m.d, 0, Infinity, 0) <= DANO_GRANADA * 1.05)) return 'dano';
    return permitido(f, 'granada', 5, 2000) ? '' : 'cadencia'; // en la mano caben 5; 2 por vida, y una vida dura más de 4,6 s
  }
  // Infección: un zombi solo hiere con las garras, de cerca y a su ritmo; y las garras solo las tiene un zombi.
  if (m.w === 'garra' || (v.infeccion && f.zombi)) {
    if (m.w !== 'garra' || !v.infeccion || !f.zombi) return 'zombi';
    if (!(numero(m.d, 0, Infinity, 0) <= Inf.DANO * 1.05)) return 'dano';
    if (f.conPos && Math.hypot(f.tx - v.yo.x, f.tz - v.yo.z) > Inf.ALCANCE + 1.6) return 'lejos';
    return permitido(f, 'garra', 2, Inf.CADENCIA * 900) ? '' : 'cadencia';
  }
  const def = WEAPONS.find((w) => w.id === m.w);
  const cadencia = def ? def.cadencia : CADENCIA_MIN;
  const tope = def ? topeArma(def) : TOPE_MAX;
  if ((+m.d || 0) > tope || (m.b !== undefined && (+m.b || 0) > tope / CABEZA)) return 'dano';
  let g = gastado.get(from);
  if (!g) { g = { n: 0, t: ahora }; gastado.set(from, g); }
  g.n = Math.max(0, g.n - (ahora - g.t)); g.t = ahora;
  if (g.n > MARGEN_MS) return 'cadencia';
  g.n += cadencia * 1000;
  return '';
}

/** La partida ya se decidió y pasó el rato de los que se dieron a la vez: mientras se ve el final nadie más cae. */
function yaDecidida() { return v.sinDano > 0 && performance.now() > v.sinDano; }
function recibirImpacto(from, f, m) {
  const yo = v.yo;
  if (!yo.vivo || protegido() || yaDecidida() || v.terminado || G.estado !== 'juego' && G.estado !== 'pausa') return;
  if (impactoValido(from, f, m, performance.now())) return;
  if (v.modo === 'equipos' && f.equipo === yo.equipo) return; // fuego amigo apagado
  if (yo.zombi && f.zombi) return;
  if (Cub.cub.activo && m.z !== 'granada' && m.w !== 'granada' && m.w !== 'garra') { // la barricada paró la bala
    enviarA(from, { t: 'hr', hp: Math.max(0, Math.round(G.hp)) });
    S.sfxBarricada(0, 1); vibrar(25); G.shake = Math.min(12, G.shake + 3);
    return;
  }
  let dano = Math.max(0, Math.min(250, +m.d || 0));
  if (v.cuarto) {
    if (!Cuarto.puedeRecibir()) return;
    if (m.z !== 'granada') { // bala: me vio en la mira o, con AR en los dos, cuadra con mi historial de poses
      const z = Cuarto.confirmar(m.cf, f);
      if (!z) return;
      m.z = z; m.h = z === 'cabeza' ? 1 : 0;
      dano = Math.max(0, Math.min(250, (+m.b || 0) * (z === 'cabeza' ? CABEZA : z === 'pierna' ? PIERNA : z === 'brazo' ? BRAZO : 1)));
    }
  }
  if (!dano) return;
  v.ultimoAtacante = from; v.ultimoArma = String(m.w || '').slice(0, 12); v.ultimoT = performance.now();
  G.hp -= dano;
  const zona = ['cabeza', 'cuerpo', 'brazo', 'pierna', 'granada'].includes(m.z) ? m.z : (m.h ? 'cabeza' : 'cuerpo');
  v.ultimaZona = zona;
  if (!v.cuarto) { Duelo.meDio(from, Math.round(dano)); enviarA(from, { t: 'hr', hp: Math.max(0, Math.round(G.hp)) }); }
  const h = Cb.tirarHerida(zona, dano * 0.6);
  if (h && G.hp > 0) avisarHerida(h);
  G.dolor = 1;
  G.shake = Math.min(20, G.shake + 6 + (m.h ? 4 : 0));
  S.sfxDano();
  vibrar(m.h ? [60, 30, 90] : [40, 30, 60]);
  if (!v.cuarto || Cuarto.ubicado(f)) { const [a] = relativo(f); danoDesde(a, dano > 40 ? 1.3 : 1); }
  if (G.hp <= 0) { G.hp = 0; muerte(from, v.ultimoArma); }
}

function marcarEliminado(f) {
  const e = v.vidas > 0 && f.vidas === 0;
  if (e && !f.eliminado) f.eliminadoEn = performance.now();
  f.eliminado = e;
}

let fragN = Math.floor(Math.random() * 1e6); // tras recargar la página no puede repetir los de antes: los demás ya los contaron
/** Morí. by: id de quien me eliminó ('' = zombi o caída). */
function muerte(by, arma) {
  const yo = v.yo;
  if (!yo.vivo) return;
  yo.vivo = false;
  const espera = yo.zombi ? Inf.VUELVE : REAPARECER;
  yo.respawnT = espera; yo.vuelveEn = performance.now() + espera * 1000;
  Gr.cancelar(); Cb.cancelarCura(); Cb.curarTodo();
  // vidas: con 0, quedas eliminado y observas (sin límite: siempre vuelves)
  if (!Cb.C.ilimitadas) {
    Cb.C.vidas = Math.max(0, Cb.C.vidas - 1);
    if (Cb.C.vidas <= 0) { yo.eliminado = true; yo.respawnT = 0; }
  }
  G.caido = true; G.hp = 0; G.gatillo = false; G.apuntando = false;
  const k = coop.myId + ':' + (++fragN);
  const l = Cb.C.ilimitadas ? -1 : Cb.C.vidas;
  enviar({ t: 'frag', by, v: coop.myId, k, w: arma || '', l, z: v.ultimaZona });
  registrarFrag(by, coop.myId, k, arma || '', l, v.ultimaZona);
  const quien = by ? nombreDe(by) : '';
  const sub = yo.eliminado ? t('vs.sinVidas') : t('vs.reapareces', { n: espera });
  yo.quien = by && !v.cuarto ? resumenCaida(by, arma) : '';
  Duelo.cai(by);
  yo.titulo = by && !v.cuarto ? t('vs.teElimino', { jugador: quien }) : '';
  // al que reaparece ya se lo dice la caja del centro: los dos letreros quedaban encimados
  if (v.cuarto || yo.eliminado || !by) H.hudBanner(by ? t('vs.teElimino', { jugador: quien }) : t('vs.caiste'), sub, 2400);
  if (yo.eliminado && !v.cuarto) mirarAOtro();
  if (yo.eliminado && v.cuarto) H.hudAlerta(t('cu.eliminadoSal'));
  vibrar([80, 50, 120]);
  actualizarHud();
}

/** "Rifle, a la cabeza. Le quedaban 36 de vida." (y cuánto le hice yo). */
function resumenCaida(by, arma) {
  const f = coop.jugadores.get(by), a = nombreArma(arma);
  if (!f) return '';
  const c = Duelo.cuenta(by);
  const l = [];
  if (a) l.push(v.ultimaZona === 'cabeza' && arma !== 'granada' ? t('vs.conArmaCabeza', { arma: a }) : a);
  if (f.vivo && f.hp > 0) l.push(t('vs.leQuedaban', { n: Math.round(f.hp) }));
  if (c.nd) l.push(t('vs.leHiciste', { d: Math.round(c.di) }));
  return l.join(' · ');
}

/** Nombre corto del arma para el registro de bajas. */
function nombreArma(id) {
  if (id === 'garra') return t('inf.garras');
  if (id === 'granada') return t('equipo.granada');
  const w = WEAPONS.find((x) => x.id === id);
  return w ? w.nombre : '';
}

function registrarFrag(by, victima, k, arma, vidas, zona) {
  if (k) { if (v.fragsVistos.has(k)) return; v.fragsVistos.add(k); }
  const yo = v.yo;
  if (v.infeccion) { // la primera caída lo vuelve zombi
    const x = victima === coop.myId ? yo : coop.jugadores.get(victima);
    if (x && !x.zombi) { x.zombi = true; x.humano = true; x.turnoZ = ++v.turnoZ; if (x === yo) Inf.convertir(); }
  }
  if (victima === coop.myId) yo.muertes++;
  else {
    const fv = coop.jugadores.get(victima);
    if (fv) {
      fv.muertes++; fv.vivo = false; fv.hp = 0; fv.porMi = by === coop.myId;
      fv.zonaBaja = arma === 'granada' ? 'explosion' : zona === 'cuerpo' ? 'torso' : zona; fv.fuerzaBaja = arma === 'magnum' || arma === 'escopeta' ? 0.7 : 0.05;
      if (vidas !== undefined) fv.vidas = vidas;
      else if (v.vidas > 0 && fv.vidas > 0) fv.vidas--;
      marcarEliminado(fv); Duelo.cayo(victima); fv.hpFirme = 0;
      if (fv.eliminado && v.observando === victima) v.observando = '';
    }
  }
  const nb = nombreDe(victima);
  const eliminado = v.vidas > 0 && vidas === 0;
  if (by && by !== victima) {
    if (by === coop.myId) {
      yo.frags++;
      G.puntos += 100; G.bajas++;
      if (!T) textoFlotante(cam.W / 2, cam.H / 2 - 40, t('vs.mas1'), '#ffcf4a');
      marcaImpacto(false, true);
      S.sfxBaja();
      const que = Duelo.miBaja(victima), como = Duelo.remate(victima, arma);
      if (verVital(by, victima, arma, zona, como.d)) { /* se ve en cámara lenta: ahí mismo dice a quién, con qué y dónde */ }
      else if (T) T.baja({ nombre: nb, color: colorDe(victima), cabeza: como.cabeza, d: como.d, arma: nombreArma(arma), extra: que.clave ? t(que.clave, { n: que.n }) : '', fuera: eliminado });
      else H.hudAviso(t(eliminado ? 'vs.eliminasteDel' : 'vs.eliminaste', { jugador: nb }) + (que.clave ? ' · ' + t(que.clave, { n: que.n }) : ''), 1800);
    } else {
      const fb = coop.jugadores.get(by);
      if (fb) fb.frags++;
      verVital(by, victima, arma, zona, 0);
    }
    H.hudFeed(nombreDe(by), nb, nombreArma(arma) || '›', by === coop.myId || victima === coop.myId, colorDe(by), colorDe(victima));
  } else H.hudFeed('', nb, t('vs.feedZombiCorto'), victima === coop.myId, '', colorDe(victima));
  if (eliminado && victima !== coop.myId && !enVital() && !(T && by === coop.myId)) H.hudAviso(t('vs.quedoFuera', { jugador: nb }), 2000);
  actualizarHud();
  if (coop.host) revisarFin();
}

/**
 * ¿Esta baja se ve en cámara lenta? Cada arma y cada parte del cuerpo tiene su remate (guerra/remates.js); sin 3D, solo la
 * bala en la cabeza o el torso. Y solo cuando verla no le quita nada a nadie:
 *   la que decide la partida, todos;
 *   en un duelo de dos sin zombis, quien la hizo: el otro está caído y vuelve cuando ya terminó.
 */
function verVital(by, victima, arma, zona, d) {
  if (!T || settings.camaraLenta === false || v.infeccion || arma === 'garra' || G.estado !== 'juego') return false;
  const parte = arma === 'granada' || zona === 'granada' ? 'granada' : { cabeza: 'cabeza', cuerpo: 'torso', brazo: 'brazo', pierna: 'pierna' }[zona]; if (!parte || (parte !== 'cabeza' && parte !== 'torso' && !T.todosLosRemates())) return false;
  const final = !!comoTermina();
  if (!final && (by !== coop.myId || v.mixto || conectados().length !== 1)) return false;
  G.gatillo = false; G.apuntando = false;
  T.vital({ victima: { id: victima, color: colorDe(victima) }, parte, final, tipo: arma, arma: nombreArma(arma), d, yaw: aim.yaw, opaco: !v.cuarto });
  return true;
}

function reaparecer() {
  const yo = v.yo;
  if (v.cuarto) { volverAJugar(); return; } // en el cuarto reapareces donde estás
  // el punto del círculo más lejos de los vivos
  let mejor = null, md = -1;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
    const r = v.rd.cerca ? RADIO_CERCA - 0.2 + Math.random() * 0.4 : RADIO_SALIDA - 1 + Math.random() * 2; // de cerca, sin quedar junto a un barril
    const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
    let dmin = 99;
    for (const f of coop.jugadores.values()) if (f.conPos && f.vivo && !mismoEquipo(f.id)) dmin = Math.min(dmin, Math.hypot(f.x - x, f.z - z));
    if (dmin > md) { md = dmin; mejor = [x, z]; }
  }
  yo.x = mejor[0]; yo.z = mejor[1];
  mirarAlCentro();
  volverAJugar();
}

function volverAJugar() {
  const yo = v.yo;
  yo.vivo = true; proteger();
  v.ultimoAtacante = ''; v.ultimoArma = ''; v.ultimoT = 0; // lo de la vida anterior ya se contó
  G.caido = false; G.hp = yo.zombi ? Inf.VIDA : G.max; G.dolor = 0; v.esquiveCd = 0;
  Cb.alReaparecer(); Gr.reponerReaparicion(); Cub.reponer();
  if (v.rd.escudo) Cb.C.invulT = INVULNERABLE; // en el duelo, el brillo en mi pantalla dura lo que protege
  H.hudReaparicion(null);
  for (const w of G.inv) w.cargador = w.def.cargador;
  reponerMunicion(G.inv);
  for (const e of Z.enemigos) if (!e.muerto && e.d < 6) e.d += 10;
  Duelo.volvi();
  if (yo.zombi) { if (!v.avisoZ) { v.avisoZ = true; H.hudBanner(t('inf.eresZombi'), t('inf.eresZombiSub'), 3600); } }
  else if (!(T && !Cb.C.ilimitadas && Cb.C.vidas === 1 && Cb.C.vidasMax > 1)) H.hudAviso(t(!Cb.C.ilimitadas && Cb.C.vidas === 1 && Cb.C.vidasMax > 1 ? 'vs.ultimaVida' : v.rd.escudo ? 'vs.reaparecisteDuelo' : 'vs.reapareciste'), 1800);
  enviarPose(); // ya: si disparo antes del próximo latido, los demás tienen que saber que estoy en pie
  actualizarHud();
}

// ------------------------------------------------------------ granadas (decide quien la lanza)
// Mi marco (cámara) -> arena: girar por yo.off y sumar mi posición.
function aArena(lx, lz) {
  const c = Math.cos(v.yo.off), s = Math.sin(v.yo.off);
  return [v.yo.x + lx * c + lz * s, v.yo.z + lz * c - lx * s];
}
function aArenaVec(lx, lz) {
  const c = Math.cos(v.yo.off), s = Math.sin(v.yo.off);
  return [lx * c + lz * s, lz * c - lx * s];
}
function aLocalVec(ax, az) {
  const c = Math.cos(v.yo.off), s = Math.sin(v.yo.off);
  return [ax * c - az * s, az * c + ax * s];
}
function aLocal(ax, az) { return aLocalVec(ax - v.yo.x, az - v.yo.z); }
export { aArena, aLocal };

// Las granadas viven en el marco de quien las ve: si me muevo o reaparezco en otro lado, se quedan donde estaban en la
// arena. Antes viajaban conmigo y explotaban a varios metros de donde los demás las veían.
const marco = { x: 0, z: 0, off: 0 };
function granadasEnSuSitio() {
  const yo = v.yo;
  if (yo.x === marco.x && yo.z === marco.z && yo.off === marco.off) return;
  if (Gr.activas()) { const t = aLocalVec(marco.x - yo.x, marco.z - yo.z); Gr.reubicar(marco.off - yo.off, t[0], t[1]); }
  marco.x = yo.x; marco.z = yo.z; marco.off = yo.off;
  if (Des.m) Des.m.ponerMarco(yo.x, yo.z, yo.off);
}
const TARDE_MS = 1500; // si la app estuvo dormida, una granada que ya nadie ve no hiere

function granadaLanzada(o) {
  const p = aArena(o.x, o.z), q = aArenaVec(o.vx, o.vz);
  o.vence = performance.now() + o.mecha * 1000 + TARDE_MS;
  enviar({ t: 'gr', k: o.tipo, x: r2(p[0]), y: r2(o.y), z: r2(p[1]), vx: r2(q[0]), vy: r2(o.vy), vz: r2(q[1]), f: r2(o.mecha) });
}

/** Mi granada explotó en (x, z) de mi marco: daño a los jugadores cerca, con caída por distancia. */
function explosion(lx, lz, radio, o) {
  if (v.terminado || (o && o.vence && performance.now() > o.vence)) return;
  const [ax, az] = aArena(lx, lz);
  for (const f of coop.jugadores.values()) {
    if (!f.conPos || !f.vivo || !f.conectado || mismoEquipo(f.id)) continue; // sin fuego amigo
    if (v.cuarto && (!f.sinc || !Cuarto.ubicado(f))) continue; // solo a quien se sabe dónde está
    const d = Math.hypot(f.x - ax, f.z - az);
    if (d >= radio) continue;
    const dano = Math.round(DANO_GRANADA * Math.pow(1 - d / radio, 0.8));
    if (dano <= 0) continue;
    if (!f.inv) descontar(f, dano);
    f.flash = 0.12;
    enviarA(f.id, { t: 'hit', d: dano, h: 0, z: 'granada', w: 'granada' });
    if (settings.numerosDano && f.vis) textoFlotante(f.hx, f.hy - 30, String(dano), '#ffb060');
  }
}

// ------------------------------------------------------------ eliminado: observar
function vivosOtros() {
  const l = [];
  for (const f of coop.jugadores.values()) if (f.conectado && f.conPos && f.vivo && !f.eliminado) l.push(f);
  return l;
}
function observandoTexto() {
  const f = v.observando && coop.jugadores.get(v.observando);
  return f ? t('vs.observando', { jugador: f.nombre }) : t('vs.observandoPartida');
}
/** Gira la vista hacia otro jugador en pie (al quedar eliminado, o con el botón "Ver a otro jugador"). */
export function mirarAOtro() {
  if (v.cuarto) return false; // en el cuarto miras con tus ojos: no se gira la vista
  const l = vivosOtros();
  if (!l.length) { v.observando = ''; return false; }
  const i = l.findIndex((f) => f.id === v.observando);
  const f = l[(i + 1) % l.length];
  v.observando = f.id;
  const dx = f.x - v.yo.x, dz = f.z - v.yo.z;
  aim.dragYaw = wrap(aim.dragYaw + wrap(Math.atan2(dx, dz) - v.yo.off - aim.yaw));
  return true;
}

// ------------------------------------------------------------ fin
// Bajas de cada equipo. Las de quien ya salió siguen siendo del equipo (antes el marcador bajaba de golpe).
function totales() {
  const tot = [v.base[0], v.base[1]];
  tot[v.yo.equipo] += v.yo.frags;
  for (const f of v.todos.values()) tot[f.equipo | 0] += f.frags;
  return tot;
}
function tablaLocal(razon) {
  const filas = [{ id: coop.myId, nombre: coop.nombre, frags: v.yo.frags, muertes: v.yo.muertes, equipo: v.yo.equipo, vidas: Cb.C.ilimitadas ? -1 : Cb.C.vidas, z: v.yo.zombi ? v.yo.turnoZ : 0 }];
  // v.todos y no coop.jugadores: si se va el anfitrión, la sala ya quedó vacía y la tabla final salía solo conmigo
  for (const f of v.todos.values()) if (!f.salio) filas.push({ id: f.id, nombre: f.nombre, frags: f.frags, muertes: f.muertes, equipo: f.equipo | 0, vidas: f.vidas === undefined ? -1 : f.vidas, z: f.zombi ? f.turnoZ : 0 });
  if (v.infeccion) { // los que siguen en pie; después, el que más aguantó
    filas.sort((a, b) => (a.z > 0) - (b.z > 0) || b.z - a.z || b.frags - a.frags);
    return filas;
  }
  // con vidas, gana quien siga en pie; después, más bajas y menos muertes
  const porVidas = v.vidas > 0 && razon !== 'limite';
  filas.sort((a, b) => (porVidas ? (b.vidas > 0) - (a.vidas > 0) || b.vidas - a.vidas : 0) || b.frags - a.frags || a.muertes - b.muertes);
  return filas;
}

/** ¿Ya se decidió la partida? 'limite' | 'ultimo' | ''. Con lo que sabe este celular, sin cambiar nada. */
function comoTermina() {
  // con vidas: queda un jugador (o un equipo) en pie
  const enPie = (id) => id === coop.myId ? !v.yo.eliminado : !((coop.jugadores.get(id) || {}).eliminado);
  if (v.infeccion) {
    let n = v.yo.zombi ? 0 : 1;
    for (const f of conectados()) if (!f.zombi) n++;
    return n <= 1 && conectados().length ? 'ultimo' : '';
  }
  if (v.modo === 'equipos') {
    const tot = totales();
    if (tot[0] >= v.limite || tot[1] >= v.limite) return 'limite';
    if (v.vidas > 0) {
      const pie = [false, false];
      if (enPie(coop.myId)) pie[v.yo.equipo] = true;
      for (const f of conectados()) if (enPie(f.id)) pie[f.equipo | 0] = true;
      if (!pie[0] || !pie[1]) return 'ultimo';
    }
    return '';
  }
  if (v.yo.frags >= v.limite) return 'limite';
  for (const f of coop.jugadores.values()) if (f.frags >= v.limite) return 'limite';
  if (v.vidas > 0 && conectados().length > 0) {
    let n = enPie(coop.myId) ? 1 : 0;
    for (const f of conectados()) if (enPie(f.id)) n++;
    if (n <= 1) return 'ultimo';
  }
  return '';
}
function revisarFin() {
  if (v.terminado || v.cierre || !coop.host) return;
  if (v.modo === 'equipos' && !v.infeccion) {
    const tot = totales(), hay = [v.yo.equipo === 0, v.yo.equipo === 1];
    for (const f of conectados()) hay[f.equipo | 0] = true;
    if (!(tot[0] >= v.limite || tot[1] >= v.limite) && (!hay[0] || !hay[1])) return terminarPartida('solos');
  }
  const r = comoTermina();
  if (r) return cerrar(r);
  if (conectados().length === 0) terminarPartida('solos');
}

/**
 * La baja que decide. No corta en seco: CIERRE_MS para verla y para que llegue la del otro si se dieron a la vez
 * (antes ganaba el que tenía mejor red). Con la baja en cámara lenta dura más, pero ya no cuenta ningún golpe nuevo.
 */
function cerrar(razon) {
  v.cierre = performance.now() + (enVital() ? T.duraVital() + 120 : CIERRE_MS); v.cierreRazon = razon;
  enviar({ t: 'vcierre' });
  avisoCierre();
}
function avisoCierre() { v.sinDano = performance.now() + CIERRE_MS; if (T) T.bajaFinal(v.yo.vivo ? 0 : null); else H.hudAlerta(t('vs.bajaFinal')); }

function terminarPartida(razon) {
  if (v.terminado) return;
  const tabla = tablaLocal(razon);
  const eq = v.modo === 'equipos' ? totales() : undefined;
  finalizar(razon, tabla, eq);
  enviar({ t: 'vfin', razon, tabla, eq, serie: Duelo.exportarSerie(coop.codigo) }); // la serie del anfitrión: quien recargó no la recuerda
}

function finalizar(razon, tabla, eq, serie) {
  if (v.terminado) return;
  v.terminado = true; v.rango = null; v.cierre = 0;
  v.razon = razon;
  v.tabla = tabla.filter((r) => r && typeof r === 'object').slice(0, 8).map((r) => ({
    id: String(r.id), nombre: String(r.nombre || '').slice(0, 24), frags: r.frags | 0, muertes: r.muertes | 0, equipo: r.equipo | 0,
    vidas: r.vidas === undefined ? -1 : r.vidas | 0, z: Math.max(0, r.z | 0),
  }));
  v.marcador = Array.isArray(eq) && eq.length === 2 ? [eq[0] | 0, eq[1] | 0] : null; // sin él (versión anterior): se suma la tabla
  if (serie) Duelo.ponerSerie(coop.codigo, serie); else anotarSerie();
  if (T && ['ultimo', 'limite', 'tiempo'].includes(v.razon) && v.tabla.length > 1) { // el rango sube jugando, gane o pierda
    const r = resumen(); v.rango = T.Rango.sumar({ gano: !!(r.sello && r.sello.mio), empate: !r.sello, bajas: v.yo.frags, cabezas: Duelo.hechos.cabezas, mitad: !!maquina() });
  }
  H.hudReaparicion(null);
  escenaFinal();
  if (v.cuarto) Cuarto.limpiar(); // panel, poses y detección de personas: no siguen debajo del resultado
  if (G.estado === 'juego' || G.estado === 'pausa') finPartida();
}

// La serie de revanchas: solo cuentan las partidas jugadas hasta el final, y cada quien por su lado (sin equipos).
function anotarSerie() {
  if (v.modo === 'equipos' || !['ultimo', 'limite', 'tiempo'].includes(v.razon)) return;
  const r = resumen(), top = v.tabla[0];
  Duelo.anotar(coop.codigo, v.tabla.map((x) => x.id), r.titulo === 'vs.empate' || !top ? '' : top.id);
}

// El ganador, de cuerpo entero, detrás del resultado (y en un duelo, el que cayó, a su lado).
function escenaFinal() {
  if (!T) return;
  if (!['ultimo', 'limite', 'tiempo'].includes(v.razon)) { T.terminar(); taparHud(false); return; }
  const r = resumen(), ficha = (id) => ({ id, nombre: '', color: colorDe(id) }), g = r.sello, otro = v.tabla.length === 2 && g ? v.tabla.find((x) => x.id !== g.quien) : null;
  T.final({ ganador: ficha(g ? g.quien : coop.myId), caido: otro ? ficha(otro.id) : null, mio: !!(g && g.mio), empate: !g, yaw: aim.yaw });
}

function resumen() {
  const tabla = v.tabla || tablaLocal();
  const r = { versus: true, modo: v.infeccion ? 'infeccion' : v.modo, tabla, yo: coop.myId, razon: v.razon, vidas: v.vidas, pen: v.pen, hechos: Object.assign({}, Duelo.hechos), rango: v.rango };
  if (v.modo === 'equipos') {
    let tot = v.marcador;
    if (!tot) { tot = [0, 0]; for (const f of tabla) tot[f.equipo | 0] += f.frags; }
    r.equipos = tot;
    let gana = tot[0] === tot[1] ? -1 : (tot[0] > tot[1] ? 0 : 1);
    if (v.razon === 'ultimo') { // el equipo que sigue en pie
      const pie = [false, false];
      for (const f of tabla) if (f.vidas !== 0) pie[f.equipo | 0] = true;
      if (pie[0] !== pie[1]) gana = pie[0] ? 0 : 1;
    }
    r.titulo = gana < 0 ? 'vs.empate' : (gana === v.yo.equipo ? 'vs.ganoTuEquipo' : 'vs.perdioTuEquipo');
  } else if (v.infeccion) { // si se acabó el tiempo con varios en pie, gana el que más eliminó
    const top = tabla[0], pie = tabla.filter((x) => !x.z);
    r.ganador = top ? top.nombre : '';
    r.titulo = pie.length > 1 && pie[1].frags === pie[0].frags ? 'vs.empate' : top && top.id === coop.myId ? 'vs.ganaste' : 'vs.gano';
  } else if (v.razon === 'ultimo') {
    const top = tabla[0];
    r.ganador = top ? top.nombre : '';
    // cayeron a la vez con las mismas bajas y caídas: nadie ganó
    const igual = tabla.length > 1 && top.vidas === 0 && tabla[1].vidas === 0 && tabla[1].frags === top.frags && tabla[1].muertes === top.muertes;
    r.titulo = igual ? 'vs.empate' : top && top.id === coop.myId ? 'vs.ganaste' : 'vs.gano';
  } else {
    const top = tabla[0];
    const empate = tabla.length > 1 && tabla[1].frags === top.frags && (!v.vidas || tabla[1].vidas === top.vidas); // con las mismas bajas gana quien conserva más vidas, como ordena la tabla
    r.ganador = top ? top.nombre : '';
    r.titulo = empate ? 'vs.empate' : (top && top.id === coop.myId ? 'vs.ganaste' : 'vs.gano');
  }
  if (v.razon === 'anfitrion') r.titulo = 'fin.anfitrionSalio';
  else if (v.razon === 'solos') r.titulo = 'vs.todosSalieron';
  // El sello de victoria: lo ven todos. En equipos, el del que más eliminó en el equipo que ganó.
  if (['ultimo', 'limite', 'tiempo'].includes(v.razon) && r.titulo !== 'vs.empate') {
    const eqG = v.modo !== 'equipos' ? -1 : r.titulo === 'vs.ganoTuEquipo' ? v.yo.equipo : 1 - v.yo.equipo;
    const g1 = eqG < 0 ? tabla[0] : tabla.filter((x) => x.equipo === eqG).sort((a, b) => b.frags - a.frags)[0];
    const f1 = g1 && v.todos.get(g1.id);
    if (g1) r.sello = { quien: g1.id, id: g1.id === coop.myId ? selloPuesto() : (f1 && f1.sello) || 'cerco', nombre: eqG < 0 ? g1.nombre : t('vs.equipo' + eqG), mio: eqG < 0 ? g1.id === coop.myId : eqG === v.yo.equipo };
  }
  const g = v.modo === 'equipos' ? null : Duelo.serieDe(coop.codigo);
  if (g) r.serie = tabla.filter((x) => g.has(x.id)).map((x) => ({ nombre: x.nombre, n: g.get(x.id) }));
  return r;
}

/** Alguien salió de la sala en plena partida. */
export function alSalirJugador(id, nombre) {
  if (G.estado !== 'juego' && G.estado !== 'pausa') return;
  H.hudAviso(t('zona.salio', { jugador: nombre }), 2600);
  gastado.delete(id);
  const f = v.todos.get(id);
  if (f) f.salio = true;
  if (v.cuarto) Cuarto.alSalirJugador(id);
  if (v.observando === id) v.observando = '';
  if (coop.host) revisarFin();
}

/** El anfitrión se fue: termina con el marcador que conozco. */
export function terminar(razon) { finalizar(razon || 'anfitrion', tablaLocal(), v.modo === 'equipos' ? totales() : undefined); }

export function limpiar() { controles(false); Tarjeta.ocultar(); Cuarto.limpiar(); v.acc.clear(); }

// ------------------------------------------------------------ HUD
const ultimos = {};
function poner(id, txt) {
  if (ultimos[id] === txt || typeof document === 'undefined') return;
  const e = document.getElementById(id);
  if (e) { e.textContent = txt; ultimos[id] = txt; }
}
function reloj(s) { const n = Math.ceil(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; }

function pintarHud() {
  if (v.infeccion) {
    let n = v.yo.zombi ? 0 : 1;
    for (const f of coop.jugadores.values()) if (f.conectado && !f.zombi) n++;
    poner('oleadaTexto', t('inf.quedan', { n }));
  } else if (v.modo === 'equipos') {
    const tot = totales();
    poner('oleadaTexto', t('vs.hudEquipos', { a: tot[0], b: tot[1], n: v.limite }));
  } else poner('oleadaTexto', v.vidas > 0 ? t('vs.hudVidas') : t('vs.hudTodos', { f: v.yo.frags, n: v.limite })); // con vidas gana el último en pie, no quien llegue a 15
  poner('quedanTexto', t('vs.tiempo', { t: reloj(v.restante) }));
  const filas = tablaLocal().map((r) => {
    const yo = r.id === coop.myId;
    const f = yo ? null : coop.jugadores.get(r.id);
    const vivo = yo ? v.yo.vivo : (f ? f.vivo : false);
    return {
      nombre: r.nombre, hp: yo ? G.hp : (f ? f.hp : 0), txt: v.infeccion ? t(r.z ? 'inf.zombi' : 'inf.enPie') : t('vs.fila', { f: r.frags, m: r.muertes }),
      estado: f && !f.conectado ? 'off' : !vivo ? 'muerto' : f && f.lento ? 'lento' : 'ok', color: colorDe(r.id), yo,
    };
  });
  Tarjeta.pintar(filas, t(v.cuarto ? 'cu.titulo' : v.infeccion ? 'modo.infeccion' : v.modo === 'equipos' ? 'vs.equipos' : filas.length === 2 ? 'gt.duelo' : 'modo.guerra'), '');
}

// ------------------------------------------------------------ moverse de lado
/** Mantener: dir -1 (izquierda), 0 (quieto), 1 (derecha). Para botones o teclado. */
export function mover(dir) { v.mover = Math.max(-1, Math.min(1, dir | 0)); }
const lateral = () => !!(G.modo && G.modo.lateral);
/** Un paso de tiempo de moverse de lado y esquivar, mirando hacia el rumbo W. Cubierto no se camina. También lo usa reto.js. */
export function pasoLateral(yo, dt, W) {
  if (v.esquiveCd > 0) v.esquiveCd -= dt;
  let d = Cub.cub.abajo ? 0 : v.mover * VEL * dt;
  if (v.esquiveT > 0) { const k = Math.min(dt, v.esquiveT); d += v.esquiveDir * (ESQUIVE / ESQUIVE_T) * k; v.esquiveT -= dt; }
  if (d) { yo.x += Math.cos(W) * d; yo.z += -Math.sin(W) * d; }
}
/** Para otro modo que se mueve de lado (reto.js): empieza quieto y sin esquive pendiente. */
export function lateralEnCero() { v.mover = 0; v.esquiveT = 0; v.esquiveCd = 0; }
/** Paso rápido de lado (deslizar el dedo). */
export function esquivar(dir) {
  if (G.caido || v.esquiveCd > 0 || !lateral()) return false;
  v.esquiveDir = dir < 0 ? -1 : 1; v.esquiveT = ESQUIVE_T; v.esquiveCd = ESQUIVE_CD;
  return true;
}
/** Para las pruebas y el HUD: posición en la arena. */
export function posicion() { return { x: v.yo.x, z: v.yo.z, rumbo: miRumbo(), vivo: v.yo.vivo }; }

let ui = null;
export function controles(on) {
  if (typeof document === 'undefined') return;
  if (!ui && on) {
    Tarjeta.estilos();
    ui = document.createElement('div');
    ui.className = 'md-lado';
    ui.id = 'mdLado';
    const mk = (dir, txt, aria) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = txt; b.setAttribute('aria-label', aria);
      let t0 = 0;
      b.addEventListener('pointerdown', (e) => { if (e.preventDefault) e.preventDefault(); t0 = performance.now(); mover(dir); if (b.classList) b.classList.add('on'); });
      const fin = () => {
        if (v.mover === dir) mover(0);
        if (b.classList) b.classList.remove('on');
        if (t0 && performance.now() - t0 < 180) esquivar(dir); // toque corto = esquive
        t0 = 0;
      };
      b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin); b.addEventListener('pointerleave', fin);
      return b;
    };
    ui.appendChild(mk(-1, '◀', t('vs.izquierda')));
    ui.appendChild(mk(1, '▶', t('vs.derecha')));
    document.body.appendChild(ui);
    const obs = document.getElementById('btnObservar');
    if (obs) obs.addEventListener('click', () => { if (G.modo === modo) mirarAOtro(); });
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('keydown', (e) => {
        if (!lateral() || e.repeat) return;
        if (e.code === 'KeyA') mover(-1); else if (e.code === 'KeyD') mover(1);
        else if (e.code === 'KeyZ') esquivar(-1); else if (e.code === 'KeyX') esquivar(1);
      });
      window.addEventListener('keyup', (e) => {
        if ((e.code === 'KeyA' && v.mover < 0) || (e.code === 'KeyD' && v.mover > 0)) mover(0);
      });
    }
  }
  if (ui) ui.hidden = !on;
  if (!on) v.mover = 0;
}
