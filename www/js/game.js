// Núcleo del juego: estado, bucle, disparo, oleadas y dibujo.
import { aim, actualizarPunteria, arrastrar, wrap } from './aim.js';
import { cam, ponerCamara } from './world.js';
import * as Z from './enemies.js';
import { actualizarFx, dibujarFx, limpiarFx, textoFlotante, dibujarTextos } from './fx.js';
import { dibujarArma } from './gun.js';
import { dibujarFondo } from './bg.js';
import { camara } from './camera.js';
import { WEAPONS, crearInventario, reponerMunicion, disponibilidad, esApp } from './weapons.js';
import * as S from './audio.js';
import { settings, record, guardarRecord, vibrar } from './settings.js';
import * as H from './hud.js';
import { t } from './i18n.js';

const D2R = Math.PI / 180;
const FOV_HIP = 70 * D2R, FOV_ADS = 48 * D2R;

export const G = {
  estado: 'titulo', coop: false, app: esApp(),
  hp: 100, max: 100, oleada: 0, puntos: 0, bajas: 0,
  combo: 0, comboT: 0, mult: 1,
  gen: { walker: 0, runner: 0, brute: 0 }, porGenerar: 0, genT: 0,
  oleadaActiva: false, entreT: -1, clearEnviado: false,
  inv: crearInventario(), cur: 0, cambioK: 1, recargaT: -1, recargaFase: 0, fuegoCd: 0,
  gatillo: false, latch: false, apuntando: false, ads: 0,
  kick: 0, shake: 0, flashT: 0, dolor: 0, retroP: 0, marcaT: 0, marcaMuerte: false,
  caido: false, t: 0,
  red: null, // ganchos de coop: onKill, onDown, onWaveClear, onEnd
  modo: null, // ganchos del modo multijugador (www/js/modos/*): actualizar, dibujar, disparo, morir, hud…
  sinFin: false, // zombis sin cupo: la zona/partida la termina el modo, no la oleada
  ui: null,  // ganchos de interfaz: fin(stats), app(def)
  W: 1, H: 1, dpr: 1, ctx: null, canvas: null,
  ultimaArma: '',
};

// ------------------------------------------------------------ partida
export function nuevaPartida(coop) {
  G.coop = !!coop;
  if (G.modo && G.modo.alSalir) G.modo.alSalir();
  G.modo = null; G.sinFin = false; // el modo multijugador se vuelve a poner después, si aplica
  G.hp = G.max; G.oleada = 0; G.puntos = 0; G.bajas = 0;
  G.combo = 0; G.comboT = 0; G.mult = 1;
  G.inv = crearInventario(); G.cur = 0; G.cambioK = 0; G.recargaT = -1; G.fuegoCd = 0;
  G.gatillo = false; G.latch = false; G.apuntando = false; G.ads = 0;
  G.kick = 0; G.shake = 0; G.flashT = 0; G.dolor = 0; G.retroP = 0;
  G.caido = false; G.oleadaActiva = false; G.entreT = -1; G.porGenerar = 0;
  Z.limpiar(); limpiarFx();
  G.estado = 'juego';
  H.resetHud();
  H.hudCaido(false);
  H.hudCoop(G.coop);
  actualizarHud();
}

export function iniciarOleada(n) {
  if (G.estado !== 'juego' && G.estado !== 'pausa') return;
  if (G.caido) {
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
  prepararZombis(n, !!(G.modo && G.modo.sinFin));
  if (n > 1) {
    reponerMunicion(G.inv);
    G.hp = Math.min(G.max, G.hp + 15);
  }
  S.sfxOleada();
  // armas nuevas
  let sub = t(n === 1 ? 'juego.aguanta' : 'juego.recibiste');
  for (const w of G.inv) {
    if (w.def.oleada === n && n > 1 && prev < n) {
      if (disponibilidad(w.def, n, G.app) === 'ok') sub = t('juego.nuevaArma', { arma: w.def.nombre });
      else if (w.def.soloApp && !G.app) sub = t('juego.armaEnApp', { arma: w.def.nombre });
    }
  }
  const ban = G.modo && G.modo.banner ? G.modo.banner(n, sub) : null;
  if (ban) H.hudBanner(ban[0], ban[1], 2600);
  else H.hudBanner(t('hud.oleada', { n }), sub, 2200);
  actualizarHud();
}

// Composición de zombis del nivel n. sinFin: se generan sin parar (el modo decide cuándo termina).
export function prepararZombis(n, sinFin) {
  let total = 4 + 3 * n;
  if (G.coop && !sinFin) total = Math.ceil(total / 2);
  let brutes = n >= 3 ? Math.min(Math.floor((n - 1) / 2), Math.max(1, Math.floor(total * 0.22))) : 0;
  let runners = n >= 2 ? Math.round(total * Math.min(0.5, 0.18 + 0.07 * (n - 2))) : 0;
  if (brutes + runners > total) runners = total - brutes;
  G.gen.walker = total - brutes - runners; G.gen.runner = runners; G.gen.brute = brutes;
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
  G.genT -= dt;
  const maxVivos = G.modo && G.modo.maxVivos ? G.modo.maxVivos : 6 + Math.min(8, G.oleada);
  if (G.genT > 0 || Z.vivos() >= maxVivos) return;
  const r = Math.random() * (G.gen.walker + G.gen.runner + G.gen.brute);
  let tipo = 'walker';
  if (r < G.gen.brute) tipo = 'brute';
  else if (r < G.gen.brute + G.gen.runner) tipo = 'runner';
  const rango = Math.min(Math.PI, 0.55 + (G.oleada - 1) * 0.42);
  if (Z.generar(tipo, aim.yaw, rango, 18, 28) && !G.sinFin) {
    G.gen[tipo]--; G.porGenerar--;
  }
  G.genT = Math.max(0.45, 2.1 - G.oleada * 0.13) * (0.7 + Math.random() * 0.6);
}

function revisarFinOleada(dt) {
  if (G.sinFin) return; // la zona o la partida la cierra el modo
  if (G.oleadaActiva && G.porGenerar <= 0 && Z.vivos() === 0) {
    G.oleadaActiva = false;
    if (G.coop && G.red) {
      if (!G.clearEnviado) { G.clearEnviado = true; G.red.onWaveClear(G.oleada); }
      H.hudBanner(t('juego.superada'), t(G.red.companeroListo() ? 'juego.siguienteEnCamino' : 'juego.esperandoCompanero'), 2600);
    } else {
      H.hudBanner(t('juego.superada'), t('juego.bonoOleada', { n: 15 }), 2400);
      G.entreT = 3;
    }
  }
  if (G.entreT > 0) {
    G.entreT -= dt;
    if (G.entreT <= 0) { G.entreT = -1; iniciarOleada(G.oleada + 1); }
  }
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
  if (G.caido) { finPartida(); return; }
  if (!G.oleadaActiva && G.entreT < 0 && G.estado === 'juego') G.entreT = 2.5;
}

export function pausar() {
  if (G.estado !== 'juego') return false;
  G.estado = 'pausa';
  G.gatillo = false; G.apuntando = false;
  return true;
}
export function seguir() {
  if (G.estado !== 'pausa') return;
  G.estado = 'juego';
  S.reanudar();
}

export function salir() {
  G.estado = 'titulo';
  G.coop = false;
  if (G.modo && G.modo.alSalir) G.modo.alSalir();
  G.modo = null; G.sinFin = false;
  Z.limpiar(); limpiarFx();
}

function morir() {
  if (G.modo && G.modo.morir && G.modo.morir()) return; // p. ej. versus: reaparece
  if (G.coop && G.red && G.red.companeroVivo()) {
    G.caido = true; G.hp = 0;
    G.gatillo = false; G.apuntando = false;
    H.hudCaido(true);
    G.red.onDown();
    return;
  }
  finPartida();
}

export function finPartida() {
  if (G.estado === 'fin' || G.estado === 'titulo') return;
  G.estado = 'fin';
  G.gatillo = false; G.apuntando = false;
  const best = record();
  const total = G.coop && G.red ? G.puntos + G.red.puntosCompanero() : G.puntos;
  const nuevo = G.puntos > best;
  if (nuevo) guardarRecord(G.puntos);
  if (G.red && G.red.onEnd) G.red.onEnd();
  vibrar([80, 60, 160]);
  const st = { puntos: G.puntos, equipo: total, oleada: G.oleada, record: Math.max(best, G.puntos), nuevo, coop: G.coop };
  if (G.modo && G.modo.fin) Object.assign(st, G.modo.fin());
  if (G.ui) G.ui.fin(st);
}

// ------------------------------------------------------------ armas
export function armaActual() { return G.inv[G.cur]; }

export function cambiarArma(i) {
  if (G.estado !== 'juego' || G.caido) return;
  const w = G.inv[i];
  if (!w) return;
  const disp = disponibilidad(w.def, Math.max(1, G.oleada), G.app);
  if (disp === 'app') { if (G.ui) G.ui.app(w.def); return; }
  if (disp === 'oleada') { H.hudAviso(t('juego.armaBloqueada', { arma: w.def.nombre, n: w.def.oleada })); return; }
  if (i === G.cur) return;
  G.cur = i; G.cambioK = 0; G.recargaT = -1; G.latch = true;
  S.sfxCambio();
  actualizarHud();
}

export function ciclarArma(dir) {
  const n = G.inv.length;
  for (let k = 1; k < n; k++) {
    const i = (G.cur + dir * k + n * 4) % n;
    if (disponibilidad(G.inv[i].def, Math.max(1, G.oleada), G.app) === 'ok') { cambiarArma(i); return; }
  }
  H.hudAviso(t('juego.sinOtraArma'));
}

export function recargar() {
  if (G.estado !== 'juego' || G.caido) return;
  const w = armaActual();
  if (G.recargaT >= 0 || G.cambioK < 1) return;
  if (w.cargador >= w.def.cargador) { H.hudAviso(t('juego.cargadorLleno'), 1200); return; }
  if (w.reserva <= 0) { H.hudAviso(t('juego.sinReserva'), 2000); return; }
  G.recargaT = 0; G.recargaFase = 0;
  S.sfxRecarga(0);
}

function disparar() {
  const w = armaActual(), def = w.def;
  w.cargador--;
  G.fuegoCd = def.cadencia;
  G.kick = 1;
  G.shake = Math.min(18, G.shake + def.sacudida);
  G.flashT = 0.05;
  G.retroP += 0.012 * def.retroceso * (1 - 0.5 * G.ads);
  S.sfxDisparo(def);
  vibrar(def.retroceso > 2 ? 28 : 12);
  const spread = def.dispersion * (1 - 0.6 * G.ads) + w.bloom;
  const f = cam.focal;
  const md = G.modo && G.modo.disparo ? G.modo : null;
  for (let p = 0; p < def.perdigones; p++) {
    const ax = gauss() * spread, ay = gauss() * spread;
    const px = cam.cx + Math.tan(ax) * f, py = cam.cy + Math.tan(ay) * f;
    if (md && md.disparo(px, py, def)) continue; // el perdigón dio en otro jugador
    Z.disparo(px, py, def.perfora, def.dano, def.empuje, cbImpacto);
  }
  if (md && md.finDisparo) md.finDisparo(def);
  if (def.automatica) w.bloom = Math.min(def.dispersionMax || 0.05, w.bloom + (def.crece || 0));
}

function gauss() { return ((Math.random() + Math.random() + Math.random()) - 1.5) / 1.5; }

const cbImpacto = {
  impacto(e, cabeza, murio) {
    G.marcaT = 0.14; G.marcaMuerte = murio;
    S.sfxImpacto(cabeza, Math.sin(wrap(e.a - cam.yaw)));
    if (!murio) return;
    if (G.comboT > 0) G.combo++; else G.combo = 1;
    G.comboT = 2.6;
    G.mult = Math.min(4, 1 + Math.floor((G.combo - 1) / 2) * 0.5);
    const pts = Math.round(e.T.puntos * (cabeza ? 1.5 : 1) * G.mult);
    G.puntos += pts;
    G.bajas++;
    textoFlotante(e.hx, e.hy - e.hr * 1.6, cabeza ? t('juego.cabeza', { n: pts }) : `+${pts}`, cabeza ? '#ffcf4a' : '#ffffff');
    S.sfxBaja();
    if (G.red) G.red.onKill(e.T.id);
  },
};

const cbZombi = {
  atacar(e) {
    if (G.estado !== 'juego' || G.caido) return;
    if (G.modo && G.modo.invulnerable && G.modo.invulnerable()) return;
    G.hp -= e.T.dano;
    G.dolor = 1;
    G.shake = Math.min(20, G.shake + 8);
    S.sfxDano();
    vibrar([40, 30, 70]);
    if (G.hp <= 0) { G.hp = 0; morir(); }
  },
  gemido(e, pan, vol) { S.sfxGemido(e.T.id, pan, vol); },
};

// ------------------------------------------------------------ bucle
let ultimo = 0;
let hudT = 0;

export function iniciarBucle(canvas) {
  G.canvas = canvas;
  G.ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
  redimensionar();
  window.addEventListener('resize', redimensionar);
  ultimo = performance.now();
  requestAnimationFrame(cuadro);
}

export function redimensionar() {
  const c = G.canvas;
  G.dpr = Math.min(2, window.devicePixelRatio || 1);
  G.W = Math.max(1, window.innerWidth); G.H = Math.max(1, window.innerHeight);
  c.width = Math.round(G.W * G.dpr); c.height = Math.round(G.H * G.dpr);
  c.style.width = G.W + 'px'; c.style.height = G.H + 'px';
}

function cuadro(now) {
  requestAnimationFrame(cuadro);
  let dt = (now - ultimo) / 1000;
  ultimo = now;
  if (!(dt > 0)) dt = 0.016;
  if (dt > 0.05) dt = 0.05;
  paso(dt);
}

// Un paso de simulación + dibujo (exportado para pruebas).
export function paso(dt) {
  G.t += dt;
  actualizarPunteria(dt);
  if (G.estado === 'juego') actualizar(dt);
  else if (G.estado === 'titulo') atraer(dt);
  dibujar(dt);
}

function actualizar(dt) {
  const w = armaActual();
  // aim down sights
  const objetivo = G.apuntando && G.recargaT < 0 && !G.caido ? 1 : 0;
  G.ads += (objetivo - G.ads) * Math.min(1, dt * 12);
  if (G.cambioK < 1) G.cambioK = Math.min(1, G.cambioK + dt / 0.32);
  if (G.fuegoCd > 0) G.fuegoCd -= dt;
  if (!G.gatillo || !w.def.automatica) w.bloom = Math.max(0, w.bloom - dt * 0.12);

  // recarga
  if (G.recargaT >= 0) {
    G.recargaT += dt;
    const k = G.recargaT / w.def.recarga;
    if (G.recargaFase === 0 && k > 0.6) { G.recargaFase = 1; S.sfxRecarga(1); }
    if (k >= 1) {
      const n = Math.min(w.def.cargador - w.cargador, w.reserva);
      w.cargador += n;
      if (w.reserva !== Infinity) w.reserva -= n;
      G.recargaT = -1;
    }
  }

  // disparo
  if (G.gatillo && !G.caido && G.recargaT < 0 && G.cambioK >= 1 && G.fuegoCd <= 0) {
    if (w.cargador > 0) {
      if (w.def.automatica || !G.latch) { disparar(); G.latch = true; }
    } else if (!G.latch) {
      S.sfxVacio(); G.latch = true;
      if (w.reserva <= 0) H.hudAviso(t('juego.sinMunicion'), 1600);
    }
  }
  if (!G.gatillo) G.latch = false;
  // recarga automática
  if (w.cargador === 0 && w.reserva > 0 && G.recargaT < 0 && G.fuegoCd <= 0 && G.cambioK >= 1) recargar();

  // combo
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; G.mult = 1; } }

  generarTick(dt);
  Z.actualizar(dt, G.t, cbZombi, G.caido);
  revisarFinOleada(dt);
  if (G.modo && G.modo.actualizar) G.modo.actualizar(dt);
  actualizarFx(dt);
  S.latidoSalud(G.caido ? 0 : G.hp, G.max);

  hudT -= dt;
  if (hudT <= 0) { hudT = 0.1; actualizarHud(); }
}

export function actualizarHud() {
  H.hudVida(G.hp, G.max);
  H.hudPuntos(G.puntos, G.mult);
  if (G.modo && G.modo.hud) G.modo.hud(quedan());
  else H.hudOleada(Math.max(1, G.oleada), quedan());
  H.hudArmas(G.inv, G.cur, Math.max(1, G.oleada), G.app);
  H.hudMunicion(armaActual());
  if (G.red && G.coop) G.red.hud();
}

// Pantalla de título: zombis lejanos que deambulan (no atacan).
function atraer(dt) {
  if (!aim.giro) aim.dragYaw = wrap(aim.dragYaw + dt * 0.04);
  let n = 0;
  for (let i = 0; i < Z.enemigos.length; i++) {
    const e = Z.enemigos[i];
    if (e.muerto) continue;
    n++;
    if (e.d < 6.5) { e.d = 20 + Math.random() * 8; e.a = wrap(aim.yaw + (Math.random() - 0.5) * 0.9); }
  }
  if (n < 5) {
    const tipos = ['walker', 'walker', 'runner', 'brute', 'walker'];
    const e = Z.generar(tipos[n], aim.yaw, 0.5, 8 + n * 3, 14 + n * 3);
    if (e) { e.pacifico = true; e.T = Object.assign({}, e.T, { vel: e.T.vel * 0.35 }); }
  }
  Z.actualizar(dt, G.t, cbZombi, true);
  actualizarFx(dt);
}

// ------------------------------------------------------------ dibujo
function dibujar(dt) {
  const ctx = G.ctx, W = G.W, Hh = G.H;
  if (G.kick > 0) G.kick = Math.max(0, G.kick - dt * 9);
  if (G.flashT > 0) G.flashT -= dt;
  G.shake *= Math.exp(-dt * 12);
  G.retroP *= Math.exp(-dt * 9);
  G.dolor = Math.max(0, G.dolor - dt * 1.6);
  if (G.marcaT > 0) G.marcaT -= dt;
  const lowHp = G.estado === 'juego' && !G.caido && G.hp < 30 ? 0.25 + 0.15 * Math.sin(G.t * 6) : 0;
  H.hudDolor(Math.max(G.dolor * 0.9, lowHp));

  const fov = FOV_HIP + (FOV_ADS - FOV_HIP) * G.ads;
  const sx = (Math.random() - 0.5) * G.shake, sy = (Math.random() - 0.5) * G.shake;
  ponerCamara(aim.yaw, aim.pitch + G.retroP, W, Hh, fov, sx, sy);

  ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  if (camara.activa) ctx.clearRect(0, 0, W, Hh);
  else dibujarFondo(ctx, G.t);

  Z.maquetar();
  // Con cámara, el mundo se gira como la imagen real cuando el celular se inclina
  // (horizonte nivelado con la gravedad, en vertical u horizontal). Gira alrededor de la
  // mira, así lo que se ve bajo la mira sigue siendo lo que se le dispara.
  const giro = camara.activa ? aim.roll : 0;
  if (giro) { ctx.save(); ctx.translate(cam.cx, cam.cy); ctx.rotate(giro); ctx.translate(-cam.cx, -cam.cy); }
  Z.dibujar(ctx);
  const jugando = G.estado === 'juego' || G.estado === 'pausa';
  if (G.modo && G.modo.dibujar && (jugando || G.estado === 'fin')) G.modo.dibujar(ctx, dt);
  dibujarFx(ctx);
  if (giro) ctx.restore();

  if (jugando) {
    Z.indicadores(ctx);
    if (G.modo && G.modo.indicadores) G.modo.indicadores(ctx);
    if (G.flashT > 0) {
      ctx.fillStyle = 'rgba(255,190,110,0.07)';
      ctx.fillRect(0, 0, W, Hh);
    }
    if (!G.caido) {
      const w = armaActual();
      dibujarArma(ctx, {
        id: w.def.modelo, ads: G.ads, kick: G.kick,
        recarga: G.recargaT >= 0 ? G.recargaT / w.def.recarga : -1,
        cambio: G.cambioK, t: G.t,
        swayX: Math.max(-0.02, Math.min(0.02, -aim.deltaYaw * 0.6)) + Math.sin(G.t * 0.9) * 0.002,
        swayY: Math.max(-0.02, Math.min(0.02, aim.deltaPitch * 0.6)),
        flash: G.flashT > 0,
      });
      dibujarMira(ctx, w);
    }
    dibujarTextos(ctx, G.estado === 'juego' ? dt : 0, Math.max(0.8, Math.min(W, Hh) / 600));
  }
}

function dibujarMira(ctx, w) {
  const cx = G.W / 2, cy = G.H / 2;
  const spread = w.def.dispersion * (1 - 0.6 * G.ads) + w.bloom;
  const r = Math.max(10, Math.tan(spread) * cam.focal + 8) * (1 - G.ads * 0.5);
  const a = 1 - G.ads * 0.75;
  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(0,0,0,${0.45 * a})`;
  ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, 6.2832); ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${0.75 * a})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, 6.2832); ctx.fill();
  ctx.fillStyle = G.marcaT > 0 && G.marcaMuerte ? '#ff3b30' : '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, 6.2832); ctx.fill();
  // marca de impacto
  if (G.marcaT > 0) {
    ctx.strokeStyle = G.marcaMuerte ? '#ff3b30' : '#ffffff';
    ctx.lineWidth = 2.5;
    const a1 = 9, a2 = 17;
    ctx.beginPath();
    ctx.moveTo(cx - a1, cy - a1); ctx.lineTo(cx - a2, cy - a2);
    ctx.moveTo(cx + a1, cy - a1); ctx.lineTo(cx + a2, cy - a2);
    ctx.moveTo(cx - a1, cy + a1); ctx.lineTo(cx - a2, cy + a2);
    ctx.moveTo(cx + a1, cy + a1); ctx.lineTo(cx + a2, cy + a2);
    ctx.stroke();
  }
  // anillo de recarga
  if (G.recargaT >= 0) {
    const k = Math.min(1, G.recargaT / w.def.recarga);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = '#ffcf4a';
    ctx.beginPath(); ctx.arc(cx, cy, 34, -Math.PI / 2, -Math.PI / 2 + k * 6.2832); ctx.stroke();
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf4a';
    ctx.fillText(t('hud.recargando'), cx, cy + 58);
  }
}

export { WEAPONS };
