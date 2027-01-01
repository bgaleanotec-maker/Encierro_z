// Núcleo del juego: estado, bucle, disparo, oleadas y dibujo.
import { aim, actualizarPunteria, centrarArrastre, wrap } from './aim.js';
import { cam, ponerCamara, proyectar } from './world.js';
import * as Z from './enemies.js';
import { actualizarFx, dibujarFx, limpiarFx, textoFlotante, dibujarTextos, dibujarSuelo, Des, ponerSangrado, ponerEscudo, danoDesde, rehacerDibujos as dibujosFx } from './fx.js';
import { dibujarArma, forzarCalidadArma, luzEscena, capa3d, rehacerDibujos as dibujosArma } from './gun.js';
import { dibujarFondo, esconderLugar, hayLugar, rehacerDibujos as dibujosFondo } from './bg.js';
import { camara, zoomCamara } from './camera.js';
import { WEAPONS, crearInventario, reponerMunicion, disponibilidad, esApp } from './weapons.js';
import * as S from './audio.js';
import { settings, guardar, record, guardarRecord, vibrar } from './settings.js';
import * as H from './hud.js';
import { t } from './i18n.js';
import * as Cb from './combate.js';
import * as Gr from './granadas.js';
import { haptico, reiniciarHapticos } from './fx-haptics.js';
import { linterna, bloquearLed } from './armas/destello.js';
import * as Gp from './armas/golpe.js';
import * as Esc from './escenarios.js';
import { lente } from './calibracion.js';
import { cu } from './modos/guerra-cuarto.js';
import * as Niv from './armas-niveles.js';
import * as FJ from './fisica-juego.js';
import * as Rend from './rendimiento.js';
import * as Comodo from './comodo.js';
import * as Suave from './suave.js';
import * as Guia from './guia.js';
import * as Cub from './cubrirse.js';
import * as Ritmo from './ritmo.js';
import { precalentar as precalentarArma } from './gun.js';
import { precalentar as precalentarFx } from './fx.js';
import { aspectoArma, onEntitlementChange } from './cuenta.js';

const D2R = Math.PI / 180;
const FOV_HIP = 70 * D2R, FOV_ADS = 48 * D2R; // con cámara, el ángulo medido de este celular (cuarto/lente.js); en Mismo cuarto no: guerra-cuarto.js hace sus cuentas con 70°
const deCadera = () => (lente.medido && Esc.verCamara() && !cu.activo ? lente.fov : FOV_HIP);
// La mira con aumento (mira.js) se descarga al empezar a jugar; mientras llega se apunta con la mira del arma.
let Mira = null, miraPedida = false;
function traerMira() { if (miraPedida) return Promise.resolve(Mira); miraPedida = true; return import('./mira.js').then((m) => { Mira = m; }).catch(() => { miraPedida = false; }); }
// La destrucción y la sensación del disparo (destruccion/): igual que la mira, llegan ya empezada la primera partida.
// ?destruccion=no la deja apagada, para comparar.
let desPedida = false;
function traerDestruccion() {
  if (desPedida || /[?&]destruccion=no\b/.test(location.search)) return Promise.resolve();
  desPedida = true;
  return import('./destruccion/index.js').then((m) => { m.enganchar(); if (G.oleada > 0 && G.estado === 'juego') m.capa.oleada(G.oleada); if (G.modo && G.modo.alLlegarDestruccion) G.modo.alLlegarDestruccion(); }).catch(() => { desPedida = false; });
}
// Los remates de los zombis (remate-zombi.js) también llegan con la partida ya empezada.
let Rz = null, rzPedida = false;
function traerRemates() { if (rzPedida) return; rzPedida = true; import('./remate-zombi.js').then((m) => { Rz = m; }).catch(() => { rzPedida = false; }); }
// Las mejoras entre oleadas (mejoras.js), igual: la primera se ofrece al pasar la oleada 1.
let Mej = null, mejPedida = false;
function traerMejoras() { if (mejPedida) return; mejPedida = true; import('./mejoras.js').then((m) => { Mej = m; }).catch(() => { mejPedida = false; }); }
/** ¿Zombis en solitario? Solo ahí hay grupos, mejoras y final apurado. */
const solitario = () => !G.modo && !G.coop && !G.red;
const conMejoras = () => Mej && solitario() && settings.mejoras !== false;
/** Cuánto se acerca lo que se ve ahora mismo (1 = nada): el arrastre con el dedo se frena igual. */
export function acercado() { return Mira ? Mira.mira.aum : 1; }
export function cambiarAumento() { const w = armaActual(); if (!Mira || !w || !Mira.tiene(w.def.id)) return 0; S.sfxMecanica('selector'); haptico('recarga'); return Mira.alternar(w.def.id); }

export const G = {
  estado: 'titulo', coop: false, app: esApp(),
  hp: 100, max: 100, oleada: 0, puntos: 0, bajas: 0,
  combo: 0, comboT: 0, mult: 1,
  gen: { walker: 0, runner: 0, brute: 0 }, porGenerar: 0, genT: 0,
  oleadaActiva: false, entreT: -1, clearEnviado: false,
  inv: crearInventario(), cur: 0, cambioK: 1, recargaT: -1, recargaFase: 0, recargaV: 1, recargaPide: 0, // recargaPide: 0 sin intentar, 1 a tiempo, -1 falló
  sobre: false, // la mira está sobre un zombi (solo contra zombis)
  rojo: false,  // … o sobre un rival: la retícula se pone roja
  fuegoCd: 0,
  gatillo: false, latch: false, pedido: 0, // pedido: s que se recuerda el último toque del gatillo
  apuntando: false, ads: 0,
  kick: 0, shake: 0, retX: 0, retY: 0, sacX: 0, sacY: 0, flashT: 0, dolor: 0, retroP: 0, retroY: 0, marcaT: 0, marcaMuerte: false,
  caido: false, t: 0,
  red: null, // ganchos de coop: onKill, onDown, onWaveClear, onEnd
  modo: null, // ganchos del modo multijugador (www/js/modos/*): actualizar, dibujar, disparo, morir, hud…
  municionLibre: false, // munición ilimitada de la tienda en ESTA partida: no gasta balas ni recarga (solo Zombis)
  sinFin: false, // zombis sin cupo: la zona/partida la termina el modo, no la oleada
  ui: null,  // ganchos de interfaz: fin(stats), app(def)
  W: 1, H: 1, dpr: 1, ctx: null, canvas: null,
  ultimaArma: '',
};

// Niveles de armas: en Guerra solo cambian el aspecto (armas-niveles.js).
export function enGuerra() {
  const m = G.modo;
  if (!m) return G.armasModo === 'guerra';
  return !!m.guerra || m.id === 'versus' || /guerra|cuarto|todos|equipos/.test(String(m.id || ''));
}
Niv.contexto.guerra = enGuerra;
// Aspecto de arma comprado en la tienda (cosmético; vale en todos los modos). Se lee solo cuando cambia.
let skinTienda = null;
function leerSkin() { try { skinTienda = aspectoArma(); } catch (e) { skinTienda = null; } }
leerSkin();
try { onEntitlementChange(leerSkin); } catch (e) { /* nada */ }

/** Infección, siendo zombi: sin armas ni granadas; DISPARAR ataca con las garras. */
export function sinArma() { const m = G.modo; return !!(m && m.sinArma && m.sinArma()); }
export function sinGranadas() { return !!(G.modo && G.modo.sinGranadas) || sinArma() || enEspera(); }
/** ¿La partida aún no arranca (presentación y cuenta de Guerra)? Se puede apuntar, no disparar. */
function enEspera() { return !!(G.modo && G.modo.espera && G.modo.espera()); }
const armaPermitida = (id) => !(G.modo && G.modo.armas && !G.modo.armas.includes(id));

// ------------------------------------------------------------ partida
// Reglas de armas del modo. Zombis y Polígono: las mejoras de nivel ayudan, hay golpe y flash. Guerra: mismas
// cifras para todos, sin golpe y sin flash (los jugadores pueden estar en el mismo cuarto).
// Las cifras de cada arma ya salen en vivo de armas-niveles.js según enGuerra(); aquí solo se encienden o
// apagan el golpe y el flash. reglasArmas() lo revisa en cada cuadro, así cualquier modo de Guerra queda cubierto.
let guerraAplicada = null;
function reglasArmas(guerra) {
  if (guerraAplicada === guerra) return;
  guerraAplicada = guerra;
  Gp.permitirGolpe(!guerra);
  bloquearLed(guerra);
}
export function armasPara(modo) {
  G.armasModo = modo === 'guerra' ? 'guerra' : 'zombis';
  reglasArmas(enGuerra());
  // Los niveles de armas agrandan el cargador en Zombis; en Guerra todos empiezan con el mismo, también en el primer cargador.
  if (enGuerra() && G.inv) for (const w of G.inv) w.cargador = Math.min(w.cargador, w.def.cargador);
}

export function nuevaPartida(coop) {
  G.coop = !!coop;
  if (G.modo && G.modo.alSalir) G.modo.alSalir();
  G.modo = null; G.sinFin = false; // el modo multijugador se vuelve a poner después, si aplica
  G.max = 100; if (Mej) Mej.vaciar(); traerMejoras(); Ritmo.reiniciar(); Z.mundo.cabeza = 1; Z.mundo.frena = null;
  G.hp = G.max; G.oleada = 0; G.puntos = 0; G.bajas = 0;
  G.combo = 0; G.comboT = 0; G.mult = 1;
  armasPara('zombis');
  G.inv = crearInventario(); G.cur = 0; G.cambioK = 0; G.recargaT = -1; G.fuegoCd = 0;
  G.gatillo = false; G.latch = false; G.pedido = 0; G.apuntando = false; G.ads = 0; if (Mira) Mira.cerrar(); G.listaMira = traerMira(); G.listaDestruccion = traerDestruccion(); traerRemates(); if (Rz) Rz.vaciar();
  G.kick = 0; G.shake = 0; G.flashT = 0; G.dolor = 0; G.retroP = 0; G.retroY = 0;
  G.caido = false; G.oleadaActiva = false; G.entreT = -1; G.porGenerar = 0;
  G.municionLibre = false; Rend.reiniciarMedida();
  centrarArrastre();
  // Zombis al frente (contra el mareo): el frente se fija con el primer zombi de la partida.
  G.ayuda = false; Z.mundo.calma = 1;
  Z.mundo.frente = null; Z.mundo.arco = Comodo.arcoAjuste(settings.giro);
  Comodo.reiniciar(); G.descansoPendiente = false;
  Guia.cancelar();
  Z.limpiar(); limpiarFx(); FJ.vaciar(); if (Des.m) Des.m.vaciar(); Gp.reiniciarGolpe(); reiniciarHapticos(); Cub.reiniciar();
  Cb.reiniciar(Cb.VIDAS); Gr.reiniciar();
  G.estado = 'juego';
  H.resetHud();
  H.hudCaido(false);
  H.hudReaparicion(null); H.limpiarFeed();
  H.hudCoop(G.coop);
  actualizarHud();
  if (G.ui && G.ui.alEmpezar) G.ui.alEmpezar(); // prueba de 3 días y paquetes de la tienda (tienda-ui.js)
}

export function iniciarOleada(n) {
  if (G.estado !== 'juego' && G.estado !== 'pausa') return;
  if (G.caido && !Cb.reapareciendo()) {
    G.caido = false; G.hp = 50; H.hudCaido(false);
    H.hudAviso(t('juego.volviste'));
  }
  // quitar zombis que quedaran de la oleada anterior
  for (let i = 0; i < Z.enemigos.length; i++) {
    const e = Z.enemigos[i];
    if (!e.muerto) { e.muerto = true; e.tm = 1.0; }
  }
  const prev = G.oleada;
  G.oleada = n;
  calmar();
  prepararZombis(n, !!(G.modo && G.modo.sinFin)); if (solitario()) Ritmo.oleada(n);
  if (Des.m && !Guia.guia.activa) Des.m.oleada(n);
  if (n > 1) {
    reponerMunicion(G.inv);
    G.hp = Math.min(G.max, G.hp + 15);
    Cb.reponer(n); Gr.reponer(n); // vendas completas, +1 granada (y cada 2 oleadas, botiquín y bengala)
  }
  S.sfxOleada();
  // armas nuevas
  let sub = t(n === 1 ? 'juego.aguanta' : 'juego.recibiste');
  let armaNueva = false;
  for (const w of G.inv) {
    if (w.def.oleada === n && n > 1 && prev < n) {
      if (disponibilidad(w.def, n, G.app) === 'ok') { sub = t('juego.nuevaArma', { arma: w.def.nombre }); armaNueva = true; }
      else if (w.def.soloApp && !G.app) sub = t('juego.armaEnApp', { arma: w.def.nombre });
    }
  }
  const ban = G.modo && G.modo.banner ? G.modo.banner(n, sub) : null;
  if (ban) H.hudBanner(ban[0], ban[1], 2600);
  else H.hudBanner(t('hud.oleada', { n }), sub, 2200);
  if (armaNueva) { const pista = Guia.pistaCambio(); if (pista) setTimeout(() => { if (G.estado === 'juego') H.hudAviso(pista, 4200); }, 2400); }
  actualizarHud();
}

// Ayuda tras dos partidas cortas seguidas (carrera/ayuda-zombis.js la pide): los zombis caminan más despacio y salen
// más espaciados. Se va sola: completa hasta la oleada 3, a la mitad en la 4 y nada desde la 5.
export const CALMA = 0.8;
function calmar() { Z.mundo.calma = !G.ayuda || G.coop || G.modo || G.oleada > 4 ? 1 : G.oleada > 3 ? (1 + CALMA) / 2 : CALMA; }
export function ponerAyuda() { G.ayuda = true; calmar(); }

// Composición de zombis del nivel n. sinFin: se generan sin parar (el modo decide cuándo termina).
export function prepararZombis(n, sinFin) {
  let total = 4 + 3 * n;
  if (G.coop && !sinFin) total = Math.ceil(total / 2);
  let brutes = n >= 3 ? Math.min(Math.floor((n - 1) / 2), Math.max(1, Math.floor(total * 0.22))) : 0;
  let runners = n >= 2 ? Math.round(total * Math.min(0.5, 0.18 + 0.07 * (n - 2))) : 0;
  if (brutes + runners > total) runners = total - brutes;
  G.gen.walker = total - brutes - runners; G.gen.runner = runners; G.gen.brute = brutes;
  Esc.mezclar(G.gen, n); // el escenario cambia la mezcla (mismo total)
  G.porGenerar = total;
  G.sinFin = !!sinFin;
  G.genT = 1.6;
  G.oleadaActiva = true;
  G.clearEnviado = false;
  G.entreT = -1;
}

function quedan() { return G.sinFin ? Z.vivos() : G.porGenerar + Z.vivos(); }

function generarTick(dt) {
  if (!G.oleadaActiva || G.porGenerar <= 0) return;
  const maxVivos = G.modo && G.modo.maxVivos ? G.modo.maxVivos : 6 + Math.min(8, G.oleada), grupos = solitario() && !G.sinFin && Ritmo.D.on;
  if (grupos) { let cerca = 99; for (const e of Z.enemigos) if (!e.muerto && e.d < cerca) cerca = e.d; if (Z.vivos() >= maxVivos || !Ritmo.paso(dt, { vivos: Z.vivos(), cerca, faltan: G.porGenerar, calma: Z.mundo.calma })) return; } else {
    G.genT -= dt;
    if (G.genT > 0 || Z.vivos() >= maxVivos) return;
  }
  const r = Math.random() * (G.gen.walker + G.gen.runner + G.gen.brute);
  let tipo = 'walker';
  if (r < G.gen.brute) tipo = 'brute';
  else if (r < G.gen.brute + G.gen.runner) tipo = 'runner';
  const rango = Math.min(Math.PI, 0.55 + (G.oleada - 1) * 0.42);
  if (Z.mundo.frente === null) Z.mundo.frente = aim.yaw; // donde mira al empezar: ahí queda el frente
  const [cerca0, lejos0] = grupos ? Ritmo.distancia(G.oleada) : [18, 28];
  if (grupos && Ritmo.D.nuevo) G.rumboGrupo = Z.mundo.frente + (Math.random() * 2 - 1) * Math.min(rango, Z.mundo.arco) * 0.8; // vienen juntos, del mismo lado
  if (Z.generar(tipo, grupos ? G.rumboGrupo : aim.yaw, grupos ? Math.min(rango, 0.5) : rango, cerca0, lejos0, grupos) && !G.sinFin) {
    G.gen[tipo]--; G.porGenerar--;
  }
  G.genT = Math.max(0.45, 2.1 - G.oleada * 0.13) * (0.7 + Math.random() * 0.6) / Z.mundo.calma;
}

function revisarFinOleada(dt) {
  if (G.sinFin) return; // la zona o la partida la cierra el modo
  if (G.oleadaActiva && G.porGenerar <= 0 && Z.vivos() === 0) {
    G.oleadaActiva = false;
    if (G.coop && G.red) {
      if (!G.clearEnviado) { G.clearEnviado = true; G.red.onWaveClear(G.oleada); }
      H.hudBanner(t('juego.superada'), t(G.red.companeroListo() ? 'juego.siguienteEnCamino' : 'juego.esperandoCompanero'), 2600);
    } else {
      G.entreT = 3;
      if (conMejoras() && Mej.ofrecer((id) => { mejorar(id); G.entreT = 1.6; }, G.hp < 45 || Cb.C.vidas < 2)) G.entreT = Mej.ESPERA + 2; else H.hudBanner(t('juego.superada'), t('juego.bonoOleada', { n: 15 }), 2400);
    }
  }
  if (G.entreT > 0) {
    G.entreT -= dt;
    if (G.entreT <= 0) { G.entreT = -1; iniciarOleada(G.oleada + 1); }
  }
}

/** Con teclado, 1, 2 y 3 escogen mientras están las tarjetas. */
export function teclaMejora(i) { return !!(Mej && Mej.estado.abierta) && (Mej.escoger(i), true); }
/** Escogió una mejora: lo que no se pide en el momento se pone aquí. */
function mejorar(id) {
  const m = 100 + Mej.vidaMas(); if (m > G.max) G.hp = Math.min(m, G.hp + 40); G.max = m;
  Z.mundo.cabeza = Mej.cabeza(); Z.mundo.frena = Mej.nivel('barro') ? Mej.frena : null;
  H.hudAviso(t('mej.' + id) + ' · ' + t('mej.' + id + '.x'), 1800); actualizarHud();
}

// Llamado por coop cuando la red se cae: seguimos solos.
export function pasarASolo() {
  G.coop = false;
  if (G.modo && G.modo.alSalir) G.modo.alSalir();
  G.modo = null;
  H.resetHud();
  H.hudCoop(false);
  if (G.sinFin) { // la zona sin fin pasa a ser una oleada normal con lo que quede
    G.sinFin = false;
    G.porGenerar = Math.min(G.porGenerar, 4);
    G.gen.walker = G.porGenerar; G.gen.runner = 0; G.gen.brute = 0;
  }
  if (G.caido && !Cb.reapareciendo()) { finPartida(); return; }
  if (!G.oleadaActiva && G.entreT < 0 && G.estado === 'juego') G.entreT = 2.5;
}

export function pausar() {
  if (G.estado !== 'juego') return false;
  G.estado = 'pausa'; if (Mira) Mira.cerrar();
  G.gatillo = false; G.apuntando = false;
  return true;
}
export function seguir() {
  if (G.estado !== 'pausa') return;
  G.estado = 'juego';
  S.reanudar();
}

export function salir() {
  Guia.cancelar(); if (Mej) Mej.vaciar();
  if ((G.estado === 'juego' || G.estado === 'pausa') && !G.modo && !G.coop) { // salir de Zombis por la pausa no borra lo jugado
    if (G.puntos > record()) guardarRecord(G.puntos);
    if (G.ui && G.ui.salirSolo) G.ui.salirSolo();
  }
  G.estado = 'titulo'; if (Mira) { Mira.cerrar(); Mira.soltar(); }
  G.coop = false;
  if (G.modo && G.modo.alSalir) G.modo.alSalir();
  G.modo = null; G.sinFin = false;
  Z.limpiar(); limpiarFx(); FJ.vaciar(); if (Des.m) Des.m.vaciar();
  Niv.guardarYa();
}

function morir() {
  Gr.cancelar(); Cb.cancelarCura();
  if (G.modo && G.modo.morir && G.modo.morir()) return; // p. ej. versus: reaparece
  if (Cb.perderVida()) { // quedan vidas: vuelve en unos segundos
    G.caido = true; G.hp = 0;
    G.gatillo = false; G.apuntando = false; G.recargaT = -1;
    H.hudReaparicion(t('vidas.caiste'), t('vidas.reapareces', { n: Math.ceil(Cb.C.respawnT) }), Cb.C.vidas, Cb.C.vidasMax);
    vibrar([80, 50, 120]);
    actualizarHud();
    return;
  }
  if (G.coop && G.red && G.red.companeroVivo()) {
    G.caido = true; G.hp = 0;
    G.gatillo = false; G.apuntando = false;
    H.hudCaido(true);
    G.red.onDown();
    return;
  }
  finPartida();
}

/** Fin de la cuenta regresiva: vuelve con vida llena, sin heridas y con escudo; los zombis cercanos retroceden. */
function reaparecer() {
  Cb.alReaparecer();
  G.caido = false; G.hp = G.max; G.dolor = 0;
  H.hudReaparicion(null);
  for (const e of Z.enemigos) if (!e.muerto && e.d < 7) e.d = Math.min(30, e.d + 8);
  H.hudAviso(t('vidas.volviste', { n: Cb.C.vidas }), 2200);
  S.sfxAviso();
  actualizarHud();
}

/**
 * Daño al jugador desde cualquier fuente. info: { fuente: 'zombi'|'granada'|…, tipo (de zombi), yaw (de dónde vino) }.
 * Aplica escudo, heridas y muerte. Devuelve true si hizo daño.
 */
export function danarJugador(dano, info) {
  if (G.estado !== 'juego' || G.caido || !(dano > 0)) return false;
  if (Cb.invulnerable() || (G.modo && G.modo.invulnerable && G.modo.invulnerable())) return false;
  const i = info || {};
  G.hp -= dano; if (solitario()) Ritmo.golpe(dano);
  G.dolor = 1;
  G.shake = Math.min(24, G.shake + (i.fuente === 'granada' ? 4 : 8));
  S.sfxDano();
  if (i.fuente === 'granada' && i.yaw !== undefined) danoDesde(i.yaw, 1.4);
  vibrar([40, 30, 70]);
  const h = Cb.tirarHerida(i.fuente === 'zombi' ? i.tipo : i.fuente, dano);
  if (h) avisarHerida(h);
  if (G.hp <= 0) { G.hp = 0; morir(); }
  return true;
}

export function avisarHerida(h) {
  H.hudAviso(t('herida.' + h), 2200);
  S.sfxHerida(); haptico('herida');
  actualizarHud();
}

/** Para los modos: el jugador muere (p. ej. sangrado en versus). */
export function matarJugador() { if (G.estado === 'juego' && !G.caido) { G.hp = 0; morir(); } }

export function finPartida() {
  if (G.estado === 'fin' || G.estado === 'titulo') return;
  G.estado = 'fin'; if (Mira) Mira.cerrar(); if (Mej) Mej.cerrar();
  G.gatillo = false; G.apuntando = false;
  H.hudVida(Math.max(0, G.hp), G.max); // al morir la vida se ve en 0 (el HUD se refresca cada 0,1 s y aquí se detiene)
  const best = record();
  const total = G.coop && G.red ? G.puntos + G.red.puntosCompanero() : G.puntos;
  const nuevo = G.puntos > best;
  if (nuevo) guardarRecord(G.puntos);
  if (G.red && G.red.onEnd) G.red.onEnd();
  vibrar([80, 60, 160]);
  const st = { puntos: G.puntos, equipo: total, oleada: G.oleada, record: Math.max(best, G.puntos), nuevo, coop: G.coop, bajas: G.bajas };
  if (G.modo && G.modo.fin) Object.assign(st, G.modo.fin());
  if (G.ui) G.ui.fin(st);
}

// ------------------------------------------------------------ armas
export function armaActual() { return G.inv[G.cur]; }

export function cambiarArma(i) {
  if (G.estado !== 'juego' || G.caido) return;
  const w = G.inv[i];
  if (!w || !armaPermitida(w.def.id) || sinArma()) return;
  const disp = disponibilidad(w.def, oleadaEf(), appEf());
  if (disp === 'app' || disp === 'pase') { if (G.ui) G.ui.app(w.def, disp); return; } // 'pase': lo ofrece la tienda
  if (disp === 'oleada') { H.hudAviso(t('juego.armaBloqueada', { arma: w.def.nombre, n: w.def.oleada })); return; }
  if (i === G.cur) { // tocar el arma que ya está en la mano pone o quita el silenciador
    if (G.recargaT >= 0) return;
    const s = Niv.alternarSilenciador(w.def.id);
    if (s === null) return;
    G.cambioK = 0; S.sfxCambio();
    H.hudAviso(t(s ? 'nivel.silPuesto' : 'nivel.silQuitado'), 1400);
    return;
  }
  G.cur = i; G.cambioK = 0; G.recargaT = -1; G.latch = true; G.pedido = 0;
  S.sfxCambio();
  actualizarHud();
}

export function ciclarArma(dir) {
  const n = G.inv.length;
  for (let k = 1; k < n; k++) {
    const i = (G.cur + dir * k + n * 4) % n;
    if (armaPermitida(G.inv[i].def.id) && disponibilidad(G.inv[i].def, oleadaEf(), appEf()) === 'ok') { cambiarArma(i); return; }
  }
  H.hudAviso(t('juego.sinOtraArma'));
}

/** sola: la pidió una sacudida o bajar el celular; no cuenta como intento de recarga a tiempo. */
export function recargar(sola) {
  if (G.estado !== 'juego' || G.caido || sinArma()) return;
  const w = armaActual();
  if (G.recargaT >= 0) { if (!sola) aTiempo(w); return; }
  if (G.cambioK < 1) return;
  if (w.cargador >= w.def.cargador) { H.hudAviso(t('juego.cargadorLleno'), 1200); return; }
  if (w.reserva <= 0) { H.hudAviso(t('juego.sinReserva'), 2000); return; }
  G.recargaT = 0; G.recargaFase = 0; G.recargaV = 1; G.recargaPide = 0;
  S.sfxRecarga(0);
  Guia.alRecargar();
}

// Recarga a tiempo, solo contra zombis: tocar recargar otra vez cuando el anillo pasa por lo dorado la termina mucho antes.
// Fallar no castiga; hay un intento por recarga. En Guerra no existe: ahí todos recargan igual.
export const JUSTO = [0.40, 0.58];
function hayJusto() { return !enGuerra() && !Guia.guia.activa; }
function aTiempo(w) {
  if (!hayJusto() || G.recargaPide || G.recargaT < 0.18) return; // el doble toque de los dedos nerviosos no gasta el intento
  const k = G.recargaT / tiempoRecarga(w);
  if (k >= JUSTO[0] && k <= JUSTO[1]) { G.recargaPide = 1; G.recargaV = 3; S.sfxMecanica('cerrojo'); haptico('recarga'); if (settings.recargasJustas < 3) { settings.recargasJustas++; guardar(); } }
  else G.recargaPide = -1;
}

function disparar() {
  const w = armaActual(), def = w.def;
  const asp = Niv.aspecto(def.id);
  if (!(G.municionLibre && !enGuerra())) w.cargador--;
  G.fuegoCd = def.cadencia;
  G.kick = 1;
  Guia.alDisparar();
  // retroceso con patrón propio de cada arma (sube y se va de lado; la empuñadura lo reduce fuera de Guerra)
  const mj = conMejoras() ? Mej : null, kR = Niv.factorRetroceso(def.id) * (1 - 0.5 * G.ads) * (mj ? mj.retroceso() : 1);
  if (G.t - (w.ultimoT || -9) > Math.max(0.35, def.cadencia * 2.5)) w.racha = 0;
  const pat = def.patron || [[0.012 * def.retroceso, 0]];
  const pp = pat[Math.min(w.racha, pat.length - 1)];
  w.racha++; w.ultimoT = G.t;
  G.retroP += pp[0] * kR;
  G.retroY += pp[1] * kR * (0.7 + Math.random() * 0.6);
  G.shake = Math.min(18, G.shake + def.sacudida * (0.55 + 0.45 * Niv.factorRetroceso(def.id)));
  G.flashT = asp.silenciador ? 0.02 : 0.05;
  S.sfxDisparo(def, asp); // la vibración la pide gun.js con el patrón de cada arma
  const spread = def.dispersion * (1 - 0.6 * G.ads) + w.bloom + Cb.dispersionExtra();
  const f = cam.focal;
  const md = G.modo && G.modo.disparo ? G.modo : null;
  for (let p = 0; p < def.perdigones; p++) {
    const ax = gauss() * spread, ay = gauss() * spread;
    // brazo herido: la mira se mece y la bala sale por donde está la mira
    const px = cam.cx + G.retX + Cb.C.swayX + Math.tan(ax) * f, py = cam.cy + G.retY + Cb.C.swayY + Math.tan(ay) * f;
    if (Des.m && !(md && md.sinCapa) && Des.m.tapa(px, py, def)) continue; // lo paró un barril, una caja o un muro
    if (md && md.disparo(px, py, def)) continue; // el perdigón dio en otro jugador
    Z.disparo(px, py, def.perfora + (mj ? mj.atraviesa() : 0), def.dano * (mj ? mj.dano() : 1), def.empuje, cbImpacto);
  }
  if (md && md.finDisparo) md.finDisparo(def);
  if (def.automatica) w.bloom = Math.min(def.dispersionMax || 0.05, w.bloom + (def.crece || 0));
}

/** Impacto con el arma en la mano: suma XP (armas-niveles.js) por impacto, cabeza y baja. */
export function contarUso(cabeza, murio) {
  xpArma('impacto'); if (cabeza) xpArma('cabeza'); if (murio) xpArma('baja');
}

function gauss() { return ((Math.random() + Math.random() + Math.random()) - 1.5) / 1.5; }

/** Impacto a un zombi (bala o explosión): marca, sonido, puntaje. zona: 'cabeza'|'torso'|'brazo'|'pierna'|'explosion'. */
export function impactoZombi(e, cabeza, murio, dano, zona) {
    const expl = zona === 'explosion' || zona === 'golpe';
    if (!expl) {
      G.marcaT = 0.14; G.marcaMuerte = murio; S.sfxImpacto(cabeza, Math.sin(wrap(e.a - cam.yaw)), e.d);
      contarUso(cabeza, murio);
    }
    if (settings.numerosDano && dano > 0 && e.vis && !murio) textoFlotante(e.hx + (Math.random() - 0.5) * 20, e.hy - e.hr * 1.2, String(Math.round(dano)), zona === 'pierna' || zona === 'brazo' ? '#9fd3ff' : '#ffffff');
    if (!murio) return;
    if (G.comboT > 0) G.combo++; else G.combo = 1;
    G.comboT = 2.6;
    G.mult = Math.min(4, 1 + Math.floor((G.combo - 1) / 2) * 0.5);
    const pts = Math.round(e.T.puntos * (cabeza ? 1.5 : 1) * G.mult);
    G.puntos += pts;
    G.bajas++; if (solitario()) Ritmo.baja(e.d);
    if (conMejoras()) { G.hp = Math.min(G.max, G.hp + Mej.curaBaja(e.d)); if (Mej.granadaPorBaja() && Gr.inv.granadas < 5) { Gr.inv.granadas++; H.hudAviso(t('mej.granada'), 1500); } }
    if (e.vis) textoFlotante(e.hx, Math.max(e.hy - e.hr * 1.6, G.H * 0.34), cabeza ? t('juego.cabeza', { n: pts }) : `+${pts}`, cabeza ? '#ffcf4a' : '#ffffff');
    S.sfxBaja();
    // un bruto abatido a veces deja un botiquín
    if (e.T.id === 'brute' && Math.random() < 0.5 && Cb.darBotiquin()) H.hudAviso(t('equipo.botiquinEncontrado'), 1800);
    if (G.red) G.red.onKill(e.T.id);
    if (Rz && e.vis) Rz.baja(e, { arma: armaActual().def.id, zona: cabeza ? 'cabeza' : zona, tipo: e.T.id, d: e.d, ultimo: !G.sinFin && !G.modo && G.oleadaActiva && G.porGenerar <= 0 && Z.vivos() === 0, solo: !G.modo && !G.red && !G.coop });
}
const cbImpacto = { impacto: impactoZombi };

const cbZombi = {
  atacar(e) {
    // un zombi con el brazo herido pega más suave
    danarJugador(e.T.dano * (e.brazo ? 0.6 : 1), { fuente: 'zombi', tipo: e.T.id });
  },
  gemido(e, pan, vol) { S.sfxGemido(e.T.id, pan, vol, e); },
};

/** Suma XP al arma en la mano; si sube de nivel, avisa (texto, sonido y vibración). */
export function xpArma(evento, veces) {
  const w = armaActual();
  if (!w) return null;
  const r = Niv.sumar(w.def.id, evento, veces);
  if (r) {
    H.hudAviso(Niv.textoNivel(w.def, r), 3200);
    S.sfxNivel(); // sonido y vibración propios de subir de nivel
    H.resetHud(); actualizarHud();
  }
  return r;
}

/** ¿Este modo deja probar todas las armas (polígono)? */
function appEf() { return G.app || !!(G.modo && G.modo.todasArmas); }
function oleadaEf() { return G.modo && G.modo.todasArmas ? 99 : Math.max(1, G.oleada); }

// ------------------------------------------------------------ bucle
let ultimo = 0;
let hudT = 0;

export function iniciarBucle(canvas) {
  G.canvas = canvas;
  // Sin "desynchronized": ese modo muestra el lienzo a medio dibujar, y este juego lo borra y redibuja en cada
  // cuadro (parpadeo). Además solo adelanta algo si no hay nada encima, y aquí está el HUD.
  G.ctx = canvas.getContext('2d', { alpha: true });
  redimensionar();
  window.addEventListener('resize', redimensionar);
  // Android puede vaciar la memoria gráfica en segundo plano: los dibujos guardados quedarían en blanco.
  canvas.addEventListener('contextrestored', rehacerDibujos);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rehacerDibujos(); });
  ultimo = performance.now();
  requestAnimationFrame(cuadro);
  precalentar();
}

// Lo que se arma una sola vez (modelos de las armas, dibujos del fogonazo, la sangre y las explosiones) se hace de a
// poco en los ratos libres del menú, no de golpe en el primer cuadro de la partida, el primer tiro o el primer impacto.
function precalentar() {
  const pasos = [() => precalentarArma(), precalentarFx, Gr.precalentar,
    ...WEAPONS.map((d) => () => precalentarArma(d.modelo, Niv.aspecto(d.id, skinTienda)))];
  const libre = typeof requestIdleCallback === 'function' ? (f) => requestIdleCallback(f, { timeout: 2000 }) : (f) => setTimeout(f, 60);
  const uno = () => { const p = pasos.shift(); if (!p) return; try { p(); } catch (e) { /* se hará al usarlo */ } libre(uno); };
  libre(uno);
}

export function rehacerDibujos() { if (Mira) Mira.soltar(); if (Des.m) Des.m.soltarDibujos(); dibujosFx(); dibujosArma(); dibujosFondo(); Z.rehacerDibujos(); Gr.rehacerDibujos(); }

// Calidad: el gobernador baja / sube la resolución, partículas, sombreado del arma y sombras.
Rend.alCambiar((q) => { forzarCalidadArma(q.arma); if (G.canvas) redimensionar(); });
Rend.ponerModo(settings.calidad);

export function redimensionar() {
  const c = G.canvas;
  G.dpr = Rend.dpr(window.devicePixelRatio || 1);
  G.W = Math.max(1, window.innerWidth); G.H = Math.max(1, window.innerHeight);
  // cambiar el tamaño borra el lienzo y vuelve a pedir memoria: solo si de verdad cambió
  const w = Math.round(G.W * G.dpr), h = Math.round(G.H * G.dpr);
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  c.style.width = G.W + 'px'; c.style.height = G.H + 'px';
}

// ------------------------------------------------------------ paso fijo
// La simulación avanza en pasos fijos de 1/60 s con un acumulador: si el celular dibuja a 30 o a 15 cuadros por
// segundo, se hacen 2 o 4 pasos por cuadro y el juego va a su velocidad real (antes, con dt limitado a 0,05 s,
// todo se veía en cámara lenta por debajo de 20 fps). Más de MAX_SUBPASOS por cuadro no se recupera: ese tiempo
// se descarta, para que un celular muy lento no entre en una espiral de pasos atrasados.
export const PASO_FIJO = 1 / 60, MAX_SUBPASOS = 4;
const reloj = { acumulado: 0, subpasos: 0, descartado: 0 };
export { reloj as relojJuego };

/** Avanza el juego dtReal segundos de reloj: N pasos fijos de simulación y un solo dibujo. Devuelve N. */
export function avanzar(dtReal) {
  let dt = dtReal > 0 ? dtReal : PASO_FIJO;
  if (dt > 0.5) dt = PASO_FIJO; // volvió de segundo plano: no simular el tiempo dormido
  reloj.acumulado += dt;
  actualizarPunteria(Math.min(dt, 0.1)); // por cuadro dibujado: a 90 Hz la mira se mueve en todos los cuadros
  medirGiro(Math.min(dt, 0.1));
  let n = 0;
  while (reloj.acumulado >= PASO_FIJO - 1e-9 && n < MAX_SUBPASOS) { Suave.antesDelPaso(Z.enemigos, G.modo); simular(PASO_FIJO); reloj.acumulado -= PASO_FIJO; n++; }
  if (reloj.acumulado >= PASO_FIJO) { reloj.descartado += reloj.acumulado; reloj.acumulado = 0; }
  reloj.subpasos = n;
  // lo que camina se pinta en el punto que le toca entre dos pasos (suave.js); después vuelve a su valor exacto
  Suave.mezclar(Math.max(0, Math.min(1, reloj.acumulado / PASO_FIJO)));
  if (G.modo && G.modo.alMezclar) G.modo.alMezclar();
  try { dibujar(Math.min(dt, 0.1)); } finally { Suave.soltar(); if (G.modo && G.modo.alMezclar) G.modo.alMezclar(); }
  medirFps(dt);
  return n;
}

// En pantallas de 120 Hz o más se dibuja un cuadro de por medio (60 por segundo): el doble de cuadros gasta el
// doble de batería y calienta. A 60 y 90 Hz se dibujan todos.
const MIN_ENTRE_CUADROS = 9.5; // ms
function cuadro(now) {
  requestAnimationFrame(cuadro);
  if (now - ultimo >= 0 && now - ultimo < MIN_ENTRE_CUADROS) return;
  const dt = (now - ultimo) / 1000;
  ultimo = now;
  Rend.medirCuadro(dt * 1000); if (G.estado === 'juego') Rend.anotarCuadro(dt * 1000);
  avanzar(dt);
}

// Un paso de simulación + dibujo con el dt dado (exportado para pruebas: paso(1/60) = un cuadro a 60 fps).
export function paso(dt) {
  actualizarPunteria(dt);
  medirGiro(dt);
  simular(dt);
  dibujar(dt);
}

// Velocidad de giro (viñeta contra el mareo) y tiempo de juego (aviso de descanso): con el mismo dt que la mira.
function medirGiro(dt) {
  if (Comodo.actualizar(dt, aim.deltaYaw, G.estado === 'juego')) G.descansoPendiente = true;
}

function simular(dt) {
  G.t += dt;
  linterna(G.estado === 'juego' && Esc.verCamara() && Esc.actual().capa === 'linterna'); // LED fijo en Apagón
  Esc.sincronizar(G.estado); // escenario, altura del celular y cuarto calibrado
  if (G.descansoPendiente && G.estado === 'juego' && !(G.oleadaActiva && !G.modo)) { // en Zombis, entre oleadas
    G.descansoPendiente = false;
    H.hudAviso(t('comodo.descanso'), 4500);
  }
  if (G.estado === 'juego') actualizar(Rz ? Rz.paso(dt) : dt);
  else if (G.estado === 'titulo') atraer(dt);
  else if (G.estado === 'pausa' && (G.coop || (G.modo && G.modo.enPausa))) enPausaConOtros(dt);
}

// ------------------------------------------------------------ contador de FPS (Ajustes > Mostrar FPS)
const fps = { el: null, t: 0, n: 0, peor: 0, valor: 0 };
function medirFps(dt) {
  if (!settings.mostrarFps) { if (fps.el) fps.el.hidden = true; return; }
  if (typeof document === 'undefined') return;
  if (!fps.el) {
    fps.el = document.getElementById('fps') || document.createElement('div');
    fps.el.id = 'fps'; fps.el.setAttribute('aria-hidden', 'true');
    if (!fps.el.parentNode && document.body) document.body.appendChild(fps.el);
  }
  fps.el.hidden = false;
  fps.t += dt; fps.n++; fps.peor = Math.max(fps.peor, dt);
  if (fps.t >= 0.5) {
    fps.valor = Math.round(fps.n / fps.t);
    fps.el.textContent = `${fps.valor} fps · ${Math.round(fps.peor * 1000)} ms · ${Rend.rend.escalon}/${Rend.MINIMO} · x${G.dpr}${capa3d.activa ? ' · 3D' : ''}`;
    fps.t = 0; fps.n = 0; fps.peor = 0;
  }
}

// En una sala, la pausa es solo tuya: los demás siguen jugando. La cuenta para reaparecer sigue
// corriendo y, al tocar Seguir, reapareces en el acto si ya se cumplió (no se queda esperando).
function enPausaConOtros(dt) {
  if (G.coop && Cb.C.respawnT > 0) Cb.C.respawnT = Math.max(0.001, Cb.C.respawnT - dt);
  if (G.modo && G.modo.enPausa) G.modo.enPausa(dt);
}

function actualizar(dt) {
  const w = armaActual(); aim.fino = G.ads; G.sobre = !enGuerra() && !G.caido && Z.bajo(cam.cx + G.retX, cam.cy + G.retY);
  G.rojo = G.sobre || !!(G.modo && G.modo.sobre && !G.caido && G.modo.sobre(cam.cx + G.retX + Cb.C.swayX, cam.cy + G.retY + Cb.C.swayY));
  Z.mundo.apura = !G.modo && !G.coop && G.oleadaActiva && G.porGenerar <= 0 && Z.vivos() <= 2 ? 1.7 : 1; // sin ratos muertos al final de la oleada
  // aim down sights
  const garras = sinArma();
  cubrirse(dt, w);
  const objetivo = G.apuntando && G.recargaT < 0 && !G.caido && !Cb.C.curando && !garras && !Cub.cub.abajo ? 1 : 0;
  G.ads += (objetivo - G.ads) * Math.min(1, dt * 12);
  if (Mira) { Mira.actualizar(dt, w.def.id, G.ads, objetivo === 1 && G.cambioK >= 1); if (Mira.mira.abierta && G.ads < 0.8) G.ads = 0.8; } // el arma baja cuando la compuerta ya cerró
  if (G.cambioK < 1) G.cambioK = Math.min(1, G.cambioK + dt / 0.32);
  if (G.fuegoCd > 0) G.fuegoCd -= dt;
  if (G.pedido > 0) G.pedido -= dt;
  if (enEspera()) { G.latch = true; G.fuegoCd = 0.05; G.pedido = 0; }
  if (!G.gatillo || !w.def.automatica) w.bloom = Math.max(0, w.bloom - dt * 0.12);

  // recarga
  if (G.recargaT >= 0) {
    G.recargaT += dt * G.recargaV;
    const k = G.recargaT / tiempoRecarga(w);
    if (G.recargaFase === 0 && k > 0.6) { G.recargaFase = 1; S.sfxRecarga(1); }
    if (k >= 1) {
      const n = Math.min(w.def.cargador - w.cargador, w.reserva);
      w.cargador += n;
      if (w.reserva !== Infinity) w.reserva -= n;
      G.recargaT = -1; G.recargaV = 1;
    }
  }

  // disparo
  if (garras) { if (G.gatillo && !G.caido) G.modo.atacar(); G.latch = true; G.pedido = 0; }
  else if (Cub.cub.abajo) { G.latch = true; G.pedido = 0; } // con el celular abajo no se dispara; al subir hay que volver a apretar
  else if ((G.gatillo || G.pedido > 0) && !G.caido && !Cb.C.curando && !Gr.mano.activo && Gp.anim.t < 0 && G.recargaT < 0 && G.cambioK >= 1 && G.fuegoCd <= 0) {
    if (w.cargador > 0) {
      if (w.def.automatica || !G.latch) { disparar(); G.latch = true; G.pedido = 0; }
    } else if (!G.latch) {
      S.sfxVacio(); G.latch = true; G.pedido = 0;
      if (w.reserva <= 0) H.hudAviso(t('juego.sinMunicion'), 1600);
    }
  }
  if (!G.gatillo) G.latch = false;
  // recarga automática (la primera vez, una pista de cómo hacerlo a mano)
  if (!garras && w.cargador === 0 && w.reserva > 0 && G.recargaT < 0 && G.fuegoCd <= 0 && G.cambioK >= 1) {
    const pista = !G.modo && !G.coop ? Guia.pistaRecarga() : null;
    if (pista) H.hudAviso(pista, 4200);
    recargar();
  }
  Guia.actualizar(dt);

  // combo
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; G.mult = 1; } }

  // vidas, heridas, curación
  const ev = Cb.actualizar(dt, G);
  if (ev === 'muere') morir();
  else if (ev === 'reaparece') reaparecer();
  else if (ev) { S.sfxCurado(); haptico('curado'); H.hudAviso(t(ev === 'curado:venda' ? 'equipo.vendado' : 'equipo.curado'), 1600); }
  if (Cb.C.respawnT > 0) H.hudReaparicion(t('vidas.caiste'), t('vidas.reapareces', { n: Math.ceil(Cb.C.respawnT) }), Cb.C.vidas, Cb.C.vidasMax);

  generarTick(dt); if (Mej) Mej.paso(dt);
  Gr.antesZombis();
  Z.actualizar(dt, G.t, cbZombi, G.caido);
  Gr.despuesZombis(dt);
  Gr.actualizar(dt);
  FJ.sincronizar(Z.mundo.sala ? Z.mundo.limite : null);
  FJ.actualizar(dt);
  reglasArmas(enGuerra()); // Guerra (de cualquier tipo): sin golpe y sin flash
  Gp.actualizarGolpe(dt, w.def.id, G.recargaT >= 0);
  S.tick3D(Z.enemigos, dt);
  revisarFinOleada(dt);
  if (G.modo && G.modo.actualizar) G.modo.actualizar(dt);
  actualizarFx(dt); if (Des.m) Des.m.actualizar(dt);
  S.latidoSalud(G.caido ? 0 : G.hp, G.max);

  hudT -= dt;
  if (hudT <= 0) { hudT = 0.1; actualizarHud(); }
}

// Bajar el celular (cubrirse.js): en Guerra pone una barricada; en todos lados recarga.
function protegeAqui() { return !!(G.modo && G.modo.protege && G.modo.protege()); }
function cubrirse(dt, w) {
  const vale = !G.modo || !!G.modo.protege || G.modo.id === 'zonas';
  const ev = Cub.actualizar(dt, { puede: vale && !G.caido && !Cb.C.curando && !Gr.mano.activo, protege: protegeAqui() });
  if (!ev) return;
  if (ev === 'baja') {
    if (Cub.cub.activo) { S.sfxBarricada(0, 0.8); haptico('recarga'); }
    if (settings.pistaCubrirse !== 9) { settings.pistaCubrirse = 9; guardar(); } // ya lo sabe hacer: no se le vuelve a decir
    if (!sinArma() && G.recargaT < 0 && G.cambioK >= 1 && w.cargador < w.def.cargador && w.reserva > 0 && !(G.municionLibre && !enGuerra())) recargar();
  } else if (ev === 'rota') { S.sfxBarricada(0, 1); vibrar([40, 30, 40]); H.hudAviso(t('cub.rota'), 1600); }
}
let sinPista = false;
/** Al empezar una partida de Guerra: cómo cubrirse. Hasta tres veces, o hasta que lo haga. */
export function pistaCubrirse() {
  if (settings.cubrirse === false || settings.pistaCubrirse >= 3) return;
  if (!settings.tutorialVisto && !sinPista) { sinPista = true; return; } // su primera partida: primero apuntar y disparar, un consejo a la vez
  settings.pistaCubrirse++; guardar();
  setTimeout(() => { if (G.estado === 'juego' && !G.caido && protegeAqui()) H.hudAviso(t('cub.pista'), 4500); }, 5200);
}

export function actualizarHud() {
  H.hudVida(G.hp, G.max);
  H.hudPuntos(G.puntos, G.mult);
  if (G.modo && G.modo.hud) G.modo.hud(quedan());
  else H.hudOleada(Math.max(1, G.oleada), quedan());
  H.hudArmas(G.inv, G.cur, oleadaEf(), appEf(), G.municionLibre && !enGuerra(), G.modo && G.modo.armas);
  H.hudMunicion(armaActual(), G.municionLibre && !enGuerra());
  H.hudVidas(Cb.C);
  H.hudEquipo(Cb.C, Gr.inv, Gr.mano.activo);
  if (G.red && G.coop) G.red.hud();
}

/** Tiempo de recarga del arma (la pierna herida lo alarga). */
export function tiempoRecarga(w) { return w.def.recarga * Cb.factorRecarga() * (conMejoras() ? Mej.recarga() : 1); }

// Pantalla de título: zombis lejanos que deambulan (no atacan).
function atraer(dt) {
  Z.mundo.frente = null; // en el título no hay frente fijo
  if (G.sinAdorno && G.sinAdorno()) { // sala de Guerra (screens.js)
    if (Z.enemigos.length) { Z.limpiar(); FJ.vaciar(); }
    actualizarFx(dt);
    return;
  }
  if (!aim.giro) aim.dragYaw = wrap(aim.dragYaw + dt * 0.04);
  let n = 0;
  for (let i = 0; i < Z.enemigos.length; i++) {
    const e = Z.enemigos[i];
    if (e.muerto) continue;
    n++;
    if (e.d < (Z.mundo.sala ? 1.8 : 6.5)) { e.d = 20 + Math.random() * 8; e.a = wrap(aim.yaw + (Math.random() - 0.5) * 0.9); }
  }
  if (n < 5) {
    const tipos = ['walker', 'walker', 'runner', 'brute', 'walker'];
    const e = Z.generar(tipos[n], aim.yaw, 0.5, 8 + n * 3, 14 + n * 3);
    if (e) { e.pacifico = true; e.T = Object.assign({}, e.T, { vel: e.T.vel * 0.35 }); }
  }
  Z.actualizar(dt, G.t, cbZombi, true);
  FJ.actualizar(dt);
  actualizarFx(dt);
}

// ------------------------------------------------------------ dibujo
function dibujar(dt) {
  const ctx = G.ctx, W = G.W, Hh = G.H;
  if (G.kick > 0) G.kick = Math.max(0, G.kick - dt * 9);
  if (G.flashT > 0) G.flashT -= dt;
  G.shake *= Math.exp(-dt * 12);
  G.retroP *= Math.exp(-dt * 9);
  G.retroY *= Math.exp(-dt * 7);
  G.dolor = Math.max(0, G.dolor - dt * 1.6);
  if (G.marcaT > 0) G.marcaT -= dt;
  const lowHp = G.estado === 'juego' && !G.caido && G.hp < 30 ? 0.25 + 0.15 * Math.sin(G.t * 6) : 0;
  H.hudDolor(Math.max(G.dolor * 0.9, lowHp));

  const porMira = Mira && Mira.mira.abierta && (G.estado === 'juego' || G.estado === 'pausa') && !G.caido;
  const cadera = deCadera();
  let fov = porMira ? 2 * Math.atan(Math.tan(cadera / 2) / Mira.mira.aum) : cadera + (FOV_ADS - cadera) * G.ads;
  const escena = G.modo && G.modo.camara ? G.modo.camara(fov, aim.yaw, aim.pitch, W, Hh) : null; // presentación y final de Guerra: la cámara la lleva la escena
  if (escena) fov = escena.fov; else if (Rz && !porMira) fov *= Rz.zoom();
  // Contra el mareo (comodo.js): el retroceso y la sacudida ya no mueven el mundo, que con cámara se
  // despegaba de la imagen real. El retroceso sube la mira (la bala sale por ahí) y la sacudida va al arma, al 30 %.
  ponerCamara(escena ? escena.yaw : aim.yaw, escena ? escena.pitch : aim.pitch, W, Hh, fov, 0, 0);
  Esc.alinearVideo(fov, cadera, 0, 0, zoomCamara.puesto); // el video hace el mismo zoom que el mundo
  H.hudMira(porMira ? Mira.mira.aum : 0);
  retrocesoEnPantalla();
  const sac = settings.temblor !== false ? (G.shake + Z.temblorActual()) * Comodo.SACUDIDA_ARMA : 0;
  G.sacX = (Math.random() - 0.5) * sac; G.sacY = (Math.random() - 0.5) * sac * 0.8;

  ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  if (Esc.verCamara()) { esconderLugar(); ctx.clearRect(0, 0, W, Hh); }
  else if (G.modo && G.modo.fondo) { esconderLugar(); G.modo.fondo(ctx, G.t); } // polígono: campo de tiro
  else dibujarFondo(ctx, G.t);

  Z.maquetar();
  const jugando0 = G.estado === 'juego' || G.estado === 'pausa';
  // Con cámara, el mundo se gira como la imagen real cuando el celular se inclina
  // (horizonte nivelado con la gravedad, en vertical u horizontal). Gira alrededor de la
  // mira, así lo que se ve bajo la mira sigue siendo lo que se le dispara.
  const giro = Esc.verCamara() && !(escena && escena.sola) ? aim.roll : 0;
  if (giro) { ctx.save(); ctx.translate(cam.cx, cam.cy); ctx.rotate(giro); ctx.translate(-cam.cx, -cam.cy); }
  Esc.dibujarMundo(ctx); // malla del piso al calibrar
  if (jugando0 || G.estado === 'fin') { dibujarSuelo(ctx, dt); if (Des.m) Des.m.dibujarSuelo(ctx, dt); Gr.dibujarLuces(ctx); }
  if (jugando0 || G.estado === 'fin') FJ.dibujar(ctx); // casquillos y escombros en el piso
  if (G.modo && G.modo.antesDeZombis && (jugando0 || G.estado === 'fin')) G.modo.antesDeZombis(ctx); // rivales intercalados con los zombis
  if (Des.m) Des.m.intercalar(dt);
  if (jugando0 || G.estado === 'fin') Gr.intercalar(); // las granadas, detrás o delante de cada cosa
  Z.mundo.restos = !G.modo; Z.dibujar(ctx);
  Gr.despues(ctx);
  if (Des.m) Des.m.despues(ctx);
  if (Rz && jugando0) Rz.dibujarMundo(ctx, Z.temblar);
  if (jugando0) Guia.dibujar(ctx); // blanco de práctica de la primera partida
  const jugando = G.estado === 'juego' || G.estado === 'pausa';
  if (G.modo && G.modo.dibujar && (jugando || G.estado === 'fin')) G.modo.dibujar(ctx, dt);
  dibujarFx(ctx);
  if (jugando0 || G.estado === 'fin') Gr.dibujar(ctx); // solo la trayectoria al apuntar
  if (giro) ctx.restore();
  if (!(G.modo && G.modo.sinCapa) && !hayLugar()) Esc.dibujarCapa(ctx, G.t); // color del escenario (linterna, alarma, neblina)
  if (Rz && jugando0) Rz.dibujarEncima(ctx, W, Hh);
  if (jugando0) Comodo.dibujar(ctx, W, Hh); // viñeta al girar rápido (contra el mareo)
  luzEscena.oscuro = Esc.verCamara() && !(G.modo && G.modo.sinCapa) ? 1 : hayLugar() ? 0 : 0.3; // el fogonazo alumbra más en la oscuridad; en un lugar 360 ya lo alumbra el lugar

  if (jugando && !(escena && escena.sola)) {
    Z.indicadores(ctx);
    if (G.modo && G.modo.indicadores) G.modo.indicadores(ctx);
    if (!G.caido && sinArma()) G.modo.dibujarManos(ctx, W, Hh);
    else if (!G.caido) {
      const w = armaActual();
      const baja = Math.max(Cub.cub.v, Cb.bajarArma(dt, Gr.mano.activo)); // curándose o con la granada: el arma baja
      // Apuntando sin visor, el arma baja un poco: la punta de la mira queda justo debajo del blanco y se ve a quién se le dispara.
      // Antes lo tapaba del cuello para abajo, y de lejos, entero. Con lente (punto rojo) se ve a través y no hace falta.
      const asp = Niv.aspecto(w.def.id, skinTienda), bajo = porMira || asp.mira ? 0 : Hh * BAJO_MIRA * G.ads * G.ads * (3 - 2 * G.ads);
      if (bajo) { ctx.save(); ctx.translate(0, bajo); }
      dibujarArma(ctx, {
        id: w.def.modelo, ads: G.ads, kick: G.kick, mejoras: asp,
        recarga: G.recargaT >= 0 ? G.recargaT / tiempoRecarga(w) : -1,
        cambio: Math.min(G.cambioK, 1 - 0.75 * baja), t: G.t,
        swayX: Math.max(-0.028, Math.min(0.028, -aim.deltaYaw * 0.75)) + Math.sin(G.t * 0.9) * 0.002 + (Cb.C.swayX + G.sacX) * 0.0006,
        swayY: Math.max(-0.026, Math.min(0.026, aim.deltaPitch * 0.75)) - (Cb.C.swayY + G.sacY) * 0.0006,
        flash: G.flashT > 0, oculta: porMira,
      });
      if (bajo) ctx.restore();
      if (porMira) {
        if (G.kick > 0.95) Mira.sacudir(0.5 + 0.2 * w.def.retroceso);
        Mira.dibujar(ctx, w, { dt, dpr: G.dpr, x: W / 2 + G.retX + Cb.C.swayX, y: Hh / 2 + G.retY + Cb.C.swayY, hp: G.hp, lagX: -aim.deltaYaw, lagY: aim.deltaPitch, marca: G.marcaT, muerte: G.marcaMuerte, modo: G.modo, libre: G.municionLibre && !enGuerra(), quieto: false });
        if (Cb.C.curando) dibujarMira(ctx, w);
      } else { if (!Cub.cub.abajo) dibujarMira(ctx, w); if (G.cambioK < 0.5 && Mira && Mira.tiene(w.def.id)) Mira.precalentar(G.dpr); }
      Gr.dibujarMano(ctx, W, Hh, W / 2 + Cb.C.swayX, Hh / 2 + Cb.C.swayY);
      if (Cub.cub.v > 0) { const p = protegeAqui(); Cub.dibujar(ctx, W, Hh, { protege: p, letrero: t(!p ? 'cub.recarga' : Cub.cub.roto ? 'cub.rotaCorto' : 'cub.sube') }); }
    }
    ponerSangrado(Cb.C.sangrado && !G.caido ? 1 : 0);
    ponerEscudo(!G.caido && (Cb.invulnerable() || (G.modo && G.modo.invulnerable && G.modo.invulnerable())) ? 1 : 0);
    dibujarTextos(ctx, G.estado === 'juego' ? dt : 0, Math.max(0.8, Math.min(W, Hh) / 600));
  }
  if (G.modo && G.modo.encima) G.modo.encima(ctx, dt, W, Hh);
}

// Dónde queda en pantalla la dirección del retroceso (mira + retroceso), con el mundo quieto.
const pRet = { x: 0, y: 0, d: 0, s: 0 };
function retrocesoEnPantalla() {
  G.retX = 0; G.retY = 0;
  if (!G.retroP && !G.retroY) return;
  const a = aim.yaw + G.retroY, p = aim.pitch + G.retroP, cp = Math.cos(p);
  if (proyectar(Math.sin(a) * cp, Math.sin(p), Math.cos(a) * cp, pRet, 0.01)) {
    G.retX = Math.max(-cam.W, Math.min(cam.W, pRet.x - cam.cx));
    G.retY = Math.max(-cam.H, Math.min(cam.H, pRet.y - cam.cy));
  }
}

const BAJO_MIRA = 0.040; // parte del alto de la pantalla
function dibujarMira(ctx, w) {
  const cx = G.W / 2 + G.retX + Cb.C.swayX, cy = G.H / 2 + G.retY + Cb.C.swayY;
  const spread = w.def.dispersion * (1 - 0.6 * G.ads) + w.bloom + Cb.dispersionExtra();
  const r = Math.max(10, Math.tan(spread) * cam.focal + 8) * (1 - G.ads * 0.5) * (G.rojo ? 1.3 : 1); // sobre alguien se abre, para no taparlo
  const a = 1 - G.ads * 0.75;
  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(0,0,0,${0.45 * a})`;
  // cuatro arcos abiertos, el mismo signo de los botones y del visor
  const ab = 0.4, arcos = () => { ctx.beginPath(); for (let i = 0; i < 4; i++) { const m = Math.PI / 4 + i * Math.PI / 2; ctx.moveTo(cx + Math.cos(m - ab) * r, cy + Math.sin(m - ab) * r); ctx.arc(cx, cy, r, m - ab, m + ab); } ctx.stroke(); };
  const conLente = G.ads > 0.6 && Niv.aspecto(w.def.id, skinTienda).mira; // con punto rojo manda el de la lente: los arcos lo ensuciaban
  if (!conLente) { ctx.lineWidth = 3; arcos(); }
  ctx.strokeStyle = G.rojo ? `rgba(255,86,66,${Math.max(0.7, a)})` : `rgba(255,255,255,${0.88 * a})`;
  ctx.lineWidth = G.rojo ? 1.9 : 1.5; if (!conLente) arcos();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath(); ctx.arc(cx, cy, 2.7, 0, 6.2832); ctx.fill(); // chico: a 20 m la cabeza del rival mide 10 puntos
  ctx.fillStyle = (G.marcaT > 0 && G.marcaMuerte) || G.rojo ? '#ff5642' : '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 1.7, 0, 6.2832); ctx.fill();
  // marca de impacto
  if (G.marcaT > 0) {
    ctx.strokeStyle = G.marcaMuerte ? '#ff3b30' : '#ffffff';
    ctx.lineWidth = 2.5;
    const a1 = Math.max(9, r * 0.72 + 3), a2 = a1 + 8; // por fuera de la retícula: no tapa a quien se le dio
    ctx.beginPath();
    ctx.moveTo(cx - a1, cy - a1); ctx.lineTo(cx - a2, cy - a2);
    ctx.moveTo(cx + a1, cy - a1); ctx.lineTo(cx + a2, cy - a2);
    ctx.moveTo(cx - a1, cy + a1); ctx.lineTo(cx - a2, cy + a2);
    ctx.moveTo(cx + a1, cy + a1); ctx.lineTo(cx + a2, cy + a2);
    ctx.stroke();
  }
  // anillo de recarga
  if (G.recargaT >= 0) {
    const k = Math.min(1, G.recargaT / tiempoRecarga(w));
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 6.2832); ctx.stroke();
    if (hayJusto() && G.recargaPide >= 0) { // el tramo para recargar a tiempo
      const en = k >= JUSTO[0] && k <= JUSTO[1]; ctx.lineWidth = en || G.recargaPide ? 11 : 9; ctx.strokeStyle = G.recargaPide ? '#ffffff' : en ? '#ffb52e' : 'rgba(255,181,46,0.55)';
      ctx.beginPath(); ctx.arc(cx, cy, 34, -Math.PI / 2 + JUSTO[0] * 6.2832, -Math.PI / 2 + JUSTO[1] * 6.2832); ctx.stroke(); ctx.lineWidth = 5;
    }
    ctx.strokeStyle = hayJusto() ? '#f1ebdd' : '#ffcf4a';
    ctx.beginPath(); ctx.arc(cx, cy, 34, -Math.PI / 2, -Math.PI / 2 + k * 6.2832); ctx.stroke();
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf4a';
    ctx.fillText(t(G.recargaPide > 0 ? 'hud.justo' : hayJusto() && settings.recargasJustas < 3 && !G.recargaPide && k <= JUSTO[1] ? 'hud.otraVez' : 'hud.recargando'), cx, cy + 58);
  }
  // anillo de curación (vendar / botiquín)
  if (Cb.C.curando) {
    const k = Cb.progresoCura();
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.arc(cx, cy, 46, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = '#5ee08a';
    ctx.beginPath(); ctx.arc(cx, cy, 46, -Math.PI / 2, -Math.PI / 2 + k * 6.2832); ctx.stroke();
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5ee08a';
    ctx.fillText(t(Cb.C.curando === 'venda' ? 'equipo.vendando' : 'equipo.usandoBotiquin'), cx, cy + 72);
  }
}

// Golpe cuerpo a cuerpo: puntos y bajas por el mismo camino que un disparo.
export function prepararGolpe() {
  Gp.iniciarGolpe({
    impacto: impactoZombi,
    puede: () => G.estado === 'juego' && !G.caido && !Cb.C.curando && !Gr.mano.activo,
    sacudir: (px) => { G.shake = Math.min(18, G.shake + px); },
  });
}

export { WEAPONS };
