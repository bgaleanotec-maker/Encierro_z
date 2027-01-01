// El duelo que espera: retas a alguien por WhatsApp y te enfrenta cuando pueda, sin que estén conectados a la vez.
//   grabar(): juegas 45 s contra un soldado de práctica. Se anota por dónde te moviste, cuándo te cubriste y cada
//             disparo (qué tan lejos del blanco pasó). Nada de cámara, sonido ni ubicación.
//   jugar():  tu amigo pelea 45 s contra esa partida. Tu soldado repite tus movimientos y dispara cuando disparaste,
//             con tu misma puntería, hacia donde estaba él hace un instante: si se mueve de lado o se cubre, no le das.
// Gana quien más veces tumbe al otro. Los dos llevan lo mismo: pistola y escopeta, sin granadas.
// La partida viaja en el enlace (reto-codigo.js); la pantalla es reto-ui.js. Este módulo se descarga solo al usarlo.
// El tiempo es el del juego (se puede pausar): aquí no hay nadie esperando.
import { G, nuevaPartida, armasPara, finPartida, actualizarHud, avisarHerida, pistaCubrirse } from '../game.js';
import { aim, wrap } from '../aim.js';
import { cam } from '../world.js';
import * as Z from '../enemies.js';
import * as H from '../hud.js';
import * as S from '../audio.js';
import * as Cb from '../combate.js';
import * as Av from '../avatares.js';
import * as Duelo from './duelo.js';
import { cargar as cargarFotos } from '../guerra/foto-rival.js';
import { cub, reponer as reponerBarricada } from '../cubrirse.js';
import { danoDesde, textoFlotante, marcaImpacto, polvoChaleco, Des } from '../fx.js';
import { vibrar, settings } from '../settings.js';
import { WEAPONS, reponerMunicion } from '../weapons.js';
import { selloPuesto, selloValido, SELLOS } from '../cuenta.js';
import { t } from '../i18n.js';
import { controles, pasoLateral, lateralEnCero } from './versus.js';
import { PASO, DURACION, MUESTRAS, MAX_TIROS, ARMAS, LADO, ALTO, FUERA } from './reto-codigo.js';

const LEJOS = 6;            // m de cada uno al centro al empezar (12 entre los dos)
const VUELVE = 2, INVUL = 1.2; // s
const DANO = 0.8, CABEZA = 1.8, PIERNA = 0.75; // como en versus.js
const ATRASO = 0.2;         // s: apunta a donde estabas hace este rato (moverse sirve)
const COLOR_MIO = '#3b82f6', COLOR_RIVAL = '#ef4444';
const r2 = (x) => Math.round(x * 100) / 100;

const R = {
  papel: '', t: 0, reto: null, al: null,
  yo: { x: 0, z: 0, off: 0, vivo: true, respawnT: 0, invul: 0, frags: 0 },
  rival: null, frags: 0,        // frags: veces que me tumbó
  pos: [], tiros: [], tg: 0,    // graba: lo anotado y su reloj (se detiene mientras estoy caído)
  tr: 0, vuelta: 0, sig: 0,     // juega: reloj de la grabación, cuántas veces se ha repetido y el próximo tiro
  atras: [],                    // juega: por dónde he pasado (para el atraso)
  acc: null, ai: null, fin: false,
};
export { R as _estado };

const PISO = ['x', 'z'], CUERPO = ['x', 'z', 'a'];
const modo = {
  id: 'guerra-reto', guerra: true, sinFin: true, maxVivos: 0, sinParedes: true, lateral: true, sinGranadas: true, armas: ARMAS,
  protege: () => true,
  invulnerable: () => R.yo.invul > 0,
  actualizar, dibujar, antesDeZombis: preparar, disparo, finDisparo,
  blancos(f) { const j = R.rival; if (j.vis && j.vivo && !j.cub) f(j.hx, j.hy, j.hr, Math.min(j.bx0, j.hx - j.hr), j.hy - j.hr * 1.1, Math.max(j.bx1, j.hx + j.hr), j.by1, j.d, false); },
  sobre(px, py) { const h = R.rival.vis && R.rival.vivo ? Av.impacto(R.rival, px, py) : ''; return !!h && h !== 'cubierta'; },
  indicadores(ctx) { if (R.rival.vivo && R.rival.wx !== undefined) Av.indicador(ctx, R.rival, COLOR_RIVAL); },
  morir() { cai(); return true; },
  hud: pintarHud,
  moviles(anotar) { anotar(R.yo, PISO); if (R.rival.vivo) anotar(R.rival, CUERPO); }, // se pintan parejos en cualquier pantalla (suave.js)
  fin: resultado,
  alSalir() { Av.capaAvatar.seVen = false; controles(false); H.hudSinGranadas(false); H.hudReaparicion(null); Duelo.reiniciar(); },
};

// ------------------------------------------------------------ empezar
/** Graba mi partida. al(rec): al terminar, rec = { pos, tiros, frags, caidas }. */
export function grabar() { empezar('graba', null); }
/** Pelea contra la partida grabada (lo que devuelve descodificar). */
export function jugar(reto) { empezar('juega', reto); }

function empezar(papel, reto) {
  cargarFotos(); // el rival, si el celular no puede con el 3D
  nuevaPartida(false); Av.capaAvatar.seVen = true;
  G.red = null; G.modo = modo;
  armasPara('guerra');
  Cb.reiniciar(0); // se cae y se vuelve
  G.oleada = 5; G.porGenerar = 0; G.oleadaActiva = false; G.sinFin = true;
  Object.assign(R, { papel, reto, t: 0, frags: 0, porArma: {}, pos: [], tiros: [], tg: 0, tr: 0, vuelta: 0, sig: 0, atras: [], acc: null, fin: false });
  // quien graba sale de un lado y quien lo enfrenta, del otro: cada uno en el puesto del soldado que tenía al frente
  const z0 = papel === 'graba' ? -LEJOS : LEJOS;
  Object.assign(R.yo, { x: 0, z: z0, vivo: true, respawnT: 0, invul: INVUL, frags: 0, off: wrap((z0 < 0 ? 0 : Math.PI) - aim.yaw) });
  const p = reto ? reto.pos[0] : [0, LEJOS];
  R.rival = { id: 'rival', nombre: reto ? reto.nombre || t('nombre.defecto') : t('reto.practica'), x: p[0], z: p[1], vx: 0, vz: 0, hp: 100, vivo: true, conectado: true, conPos: true, cub: false, cubV: 0, inv: 1, invT: INVUL, flash: 0, tm: 0, paso: 0, golpeT: 0, respawnT: 0, ta: z0 < 0 ? Math.PI : 0, tp: 0 };
  R.ai = { dir: 1, cambia: 1, tiro: 2.4, cubre: 6 };
  for (const w of G.inv) if (w.def.id === 'escopeta') w.reserva = w.def.reservaMax;
  Duelo.reiniciar(); lateralEnCero(); controles(true); H.hudSinGranadas(true);
  S.sfxOleada();
  H.hudBanner(papel === 'graba' ? t('reto.bannerGraba') : t('reto.bannerJuega', { jugador: R.rival.nombre }), t('reto.objetivo', { s: DURACION }), 3000);
  pistaCubrirse();
  actualizarHud();
}

// ------------------------------------------------------------ cada paso
function actualizar(dt) {
  if (R.fin) return;
  const yo = R.yo, f = R.rival;
  R.t += dt;
  if (yo.invul > 0) yo.invul -= dt;
  if (!yo.vivo) {
    yo.respawnT -= dt;
    if (yo.respawnT <= 0) volver();
    else H.hudReaparicion(t('vidas.caiste'), t('vidas.reapareces', { n: Math.ceil(yo.respawnT) }), 0, 0);
  } else {
    pasoLateral(yo, dt, wrap(aim.yaw + yo.off));
    const r = Math.hypot(yo.x, yo.z), max = FUERA - 1.5;
    if (r > max) { yo.x *= max / r; yo.z *= max / r; }
    if (R.papel === 'graba') { // una muestra cada PASO
      if (R.pos.length < MUESTRAS && R.tg >= R.pos.length * PASO - 1e-6) R.pos.push([r2(yo.x), r2(yo.z), cub.activo ? 1 : 0]);
      R.tg += dt;
    }
  }
  if (R.papel === 'juega') { R.atras.push([R.t, yo.x, yo.z]); while (R.atras.length > 2 && R.atras[1][0] <= R.t - ATRASO) R.atras.shift(); }
  // el rival
  f.golpeT = Math.max(0, f.golpeT - dt); if (f.flash > 0) f.flash -= dt;
  if (f.invT > 0) { f.invT -= dt; f.inv = f.invT > 0 ? 1 : 0; }
  if (!f.vivo) {
    f.tm = Math.min(2.4, f.tm + dt); f.respawnT -= dt;
    if (f.respawnT <= 0) { f.vivo = true; f.hp = 100; f.tm = 0; f.invT = INVUL; f.inv = 1; }
  } else if (R.papel === 'graba') practicar(f, dt); else repetir(f, dt);
  f.cubV += ((f.cub && f.vivo ? 1 : 0) - f.cubV) * Math.min(1, dt * 12);
  f.paso = (f.paso + Math.min(1, Math.hypot(f.vx, f.vz) / 2) * dt * 1.6) % 1;
  f.a = Math.atan2(yo.x - f.x, yo.z - f.z);
  Duelo.actualizar(dt, vista(), () => false);
  if (R.t >= DURACION) { R.fin = true; H.hudReaparicion(null); finPartida(); }
}
const pv = { yo: R.yo, off: 0, amigo: false, vivo: true };
function vista() { pv.off = R.yo.off; pv.vivo = R.yo.vivo; return pv; }

// El soldado de práctica: se mueve de lado, dispara de vez en cuando y a ratos se cubre. Regular a propósito.
function practicar(f, dt) {
  const A = R.ai, yo = R.yo;
  A.cambia -= dt; if (A.cambia <= 0) { A.cambia = 0.7 + Math.random() * 1.3; A.dir = [-1, 1, -1, 1, 0][Math.floor(Math.random() * 5)]; }
  A.cubre -= dt; if (A.cubre <= 0) { f.cub = !f.cub; A.cubre = f.cub ? 0.9 + Math.random() * 0.6 : 5 + Math.random() * 4; }
  const W = Math.atan2(yo.x - f.x, yo.z - f.z), v = f.cub ? 0 : A.dir * 1.7;
  if (Math.abs(f.x) > 5 && Math.sign(f.x) === Math.sign(Math.cos(W) * v)) A.dir = -A.dir;
  f.vx = Math.cos(W) * v; f.vz = -Math.sin(W) * v; f.x += f.vx * dt; f.z += f.vz * dt;
  A.tiro -= dt;
  if (A.tiro <= 0 && !f.cub && yo.vivo) { A.tiro = 0.9 + Math.random() * 0.7; disparaRival(f, 0, (Math.random() - 0.5) * 1.5, 0.7 + Math.random() * 1.0, yo.x, yo.z); }
}

// Mi rival de verdad, repetido. Si su grabación se acaba antes (estuvo caído mientras grababa), se devuelve sobre sus pasos.
function repetir(f, dt) {
  const { pos, tiros } = R.reto, dura = Math.max(PASO, (pos.length - 1) * PASO);
  R.tr += dt;
  if (R.tr >= dura) { R.tr -= dura; R.vuelta++; R.sig = 0; }
  const s = R.vuelta % 2 ? dura - R.tr : R.tr, i = Math.min(pos.length - 2, Math.floor(s / PASO)), k = Math.min(1, s / PASO - i), a = pos[i], b = pos[i + 1];
  const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k;
  f.vx = (x - f.x) / dt; f.vz = (z - f.z) / dt; f.x = x; f.z = z; f.cub = !!a[2];
  while (R.sig < tiros.length && tiros[R.sig][0] <= R.tr) {
    const q = tiros[R.sig++];
    if (!R.yo.vivo || f.cub) continue;
    const p = R.atras[0] || [0, R.yo.x, R.yo.z];
    disparaRival(f, q[1], q[2], q[3], p[1], p[2]);
  }
}
/** arma 0/1, desvío a su derecha (m), altura (m) o perdigones que dieron, y a qué punto apunta. */
function disparaRival(f, arma, lado, y, px, pz) {
  const yo = R.yo, def = WEAPONS.find((w) => w.id === ARMAS[arma]);
  const W = Math.atan2(px - f.x, pz - f.z), dx = Math.cos(W), dz = -Math.sin(W); // su derecha
  const d = Math.max(1, Math.hypot(yo.x - f.x, yo.z - f.z)), movi = (px - yo.x) * dx + (pz - yo.z) * dz; // cuánto me quité de ahí
  const lat = lado + movi, alto = arma ? 1.1 : y;
  f.ta = Math.atan2(px + dx * lado - f.x, pz + dz * lado - f.z); f.tp = Math.atan2(alto - 1.35, d); f.flash = 0.09;
  Duelo.disparoAjeno(f, def, 1, vista());
  if (!yo.vivo || yo.invul > 0) return;
  let dano = 0, cab = false, zona = 'cuerpo';
  if (arma) { // escopeta: los perdigones que dieron, menos los que esquivé
    const n = Math.round(y * Math.max(0, 1 - Math.abs(movi) / 0.7)); if (!n) return;
    dano = def.dano * n * DANO * Math.max(0.35, 1 - Math.max(0, d - 6) / 14);
  } else {
    cab = lat * lat + (y - 1.63) ** 2 <= 0.026;
    if (!cab && (Math.abs(lat) > 0.27 || y < 0 || y > 1.48)) return;
    if (!cab && y < 0.85) zona = 'pierna';
    dano = def.dano * DANO * (cab ? CABEZA : zona === 'pierna' ? PIERNA : 1);
  }
  if (cub.activo) { S.sfxBarricada(0, 1); vibrar(25); G.shake = Math.min(12, G.shake + 3); return; }
  meDio(f, dano, cab ? 'cabeza' : zona);
}
function meDio(f, dano, zona) {
  G.hp -= dano; G.dolor = 1; G.shake = Math.min(20, G.shake + 6);
  S.sfxDano(); vibrar(zona === 'cabeza' ? [60, 30, 90] : [40, 30, 60]);
  danoDesde(relativo(f)[0], dano > 40 ? 1.3 : 1);
  const h = Cb.tirarHerida(zona, dano * 0.6);
  if (h && G.hp > 0) avisarHerida(h);
  if (G.hp <= 0) { G.hp = 0; cai(); }
}
function cai() {
  const yo = R.yo;
  if (!yo.vivo || R.fin) return;
  yo.vivo = false; yo.respawnT = VUELVE; R.frags++;
  Cb.cancelarCura(); Cb.curarTodo();
  G.caido = true; G.hp = 0; G.gatillo = false; G.apuntando = false;
  H.hudFeed(R.rival.nombre, t('crec.tu'), '›', true, COLOR_RIVAL, COLOR_MIO);
  vibrar([80, 50, 120]); actualizarHud();
}
function volver() {
  R.yo.vivo = true; R.yo.invul = INVUL;
  G.caido = false; G.hp = G.max; G.dolor = 0;
  Cb.alReaparecer(); reponerBarricada(); H.hudReaparicion(null);
  for (const w of G.inv) w.cargador = w.def.cargador;
  reponerMunicion(G.inv); actualizarHud();
}

// ------------------------------------------------------------ dibujo
function relativo(f) {
  const dx = f.x - R.yo.x, dz = f.z - R.yo.z;
  return [wrap(Math.atan2(dx, dz) - R.yo.off), Math.max(0.6, Math.hypot(dx, dz))];
}
function aLocal(ax, az) {
  const c = Math.cos(R.yo.off), s = Math.sin(R.yo.off), x = ax - R.yo.x, z = az - R.yo.z;
  return [x * c - z * s, z * c + x * s];
}
const lista = [];
function preparar(ctx) {
  Z.intercalar.lista = null;
  const f = R.rival, [a, d] = relativo(f);
  Av.maquetar(f, a, d); lista.length = 0; if (f.vis) lista.push(f);
  const ca = Math.cos(f.a), sa = Math.sin(f.a);
  f.o3 = { color: COLOR_RIVAL, nombre: f.nombre, hp: f.hp, frente: true, rel: 0, vx: f.vx * ca - f.vz * sa, vz: f.vx * sa + f.vz * ca, lado: 1, flash: f.flash > 0, muerto: !f.vivo, tm: f.tm, inv: f.inv && f.vivo, t: G.t, paso: f.paso, golpe: f.golpeT > 0, cub: f.cubV };
  Av.preparar(ctx, lista);
}
function dibujar(ctx) { for (const f of lista) Av.dibujar(ctx, f, f.o3); Duelo.dibujar(ctx, aLocal); }

// ------------------------------------------------------------ mis disparos
function disparo(px, py, def) {
  const f = R.rival;
  if (!R.acc) R.acc = { n: 0, dano: 0, lado: LADO, y: 1.1, arma: Math.max(0, ARMAS.indexOf(def.id)) };
  const A = R.acc;
  if (f.vis && f.vivo && !A.arma) { A.lado = (px - f.sx) / f.u; A.y = (f.sy - py) / f.u; }
  if (!f.vis || !f.vivo || R.fin) return false;
  const h = Av.impacto(f, px, py);
  if (!h) return false;
  if (h === 'cubierta') { if (!A.aviso) { A.aviso = true; textoFlotante(px, py - 20, t('cub.rival'), '#ffcf7a'); S.sfxBarricada(0, 0.5); } return true; }
  A.n++; if (A.arma) A.lado = 0;
  if (f.inv) { if (!A.aviso) { A.aviso = true; textoFlotante(px, py - 20, t('vs.protegido'), '#9fd3ff'); } return true; }
  const cab = h === 'cabeza', pierna = !cab && py > f.sy - 0.85 * f.u, caida = def.perdigones > 1 ? Math.max(0.35, 1 - Math.max(0, f.d - 6) / 14) : 1;
  const dano = def.dano * DANO * (cab ? CABEZA : pierna ? PIERNA : 1) * caida;
  A.dano += dano; marcaImpacto(cab, false);
  if (settings.numerosDano) textoFlotante(px, py - 20, String(Math.round(dano)), cab ? '#ffcf4a' : '#ffffff');
  const k = (f.d - 0.25) / f.d;
  // contra una persona no hay sangre: polvo del chaleco, igual que en Guerra
  if (!(Des.m && Des.m.chaleco(f.wx * k, cab ? 0.03 : -0.5, f.wz * k, f.wx / f.d, f.wz / f.d, cab))) polvoChaleco(f.wx * k, cab ? 0.03 : -0.5, f.wz * k, f.wx / f.d, f.wz / f.d, cab);
  if (cab) S.sfxCasco(Math.sin(wrap(f.ca - cam.yaw)), 0); else { S.sfxImpacto(false, Math.sin(wrap(f.ca - cam.yaw))); S.sfxDiste(); }
  return true;
}
function finDisparo() {
  const A = R.acc, f = R.rival; R.acc = null;
  if (!A) return;
  if (R.papel === 'graba' && R.tiros.length < MAX_TIROS && !R.fin) R.tiros.push([r2(R.tg), A.arma, Math.max(-LADO, Math.min(LADO, A.lado)), A.arma ? Math.min(8, A.n) : Math.max(0, Math.min(ALTO, A.y))]);
  if (!A.dano || !f.vivo) return;
  f.hp = Math.max(0, f.hp - A.dano); f.golpeT = 0.9;
  if (f.hp > 0) return;
  f.vivo = false; f.tm = 0; f.respawnT = VUELVE; f.cub = false; f.vx = f.vz = 0; R.yo.frags++;
  const w = ARMAS[A.arma]; R.porArma[w] = (R.porArma[w] | 0) + 1; // para las misiones (carrera/)
  textoFlotante(cam.W / 2, cam.H / 2 - 40, t('vs.mas1'), '#ffcf4a'); marcaImpacto(false, true); S.sfxBaja();
  H.hudFeed(t('crec.tu'), f.nombre, '›', true, COLOR_MIO, COLOR_RIVAL);
  actualizarHud();
}

// ------------------------------------------------------------ marcador y resultado
const puesto = {};
function poner(id, txt) { const e = document.getElementById(id); if (e && (puesto[id] !== txt || e.textContent !== txt)) { puesto[id] = txt; e.textContent = txt; } }
function pintarHud() {
  poner('oleadaTexto', R.papel === 'graba' ? t('reto.hudGraba', { n: R.yo.frags }) : t('reto.hud', { a: R.yo.frags, b: R.frags }));
  poner('quedanTexto', t('vs.tiempo', { t: '0:' + String(Math.max(0, Math.ceil(DURACION - R.t))).padStart(2, '0') }));
}
function resultado() {
  const a = R.yo.frags, b = R.frags, st = { reto: true, papel: R.papel, yo: a, rival: b, nombre: R.rival.nombre, porArma: R.porArma };
  if (R.papel === 'graba') { while (R.pos.length < 4) R.pos.push(R.pos[R.pos.length - 1] || [0, -LEJOS, 0]); st.pos = R.pos; st.tiros = R.tiros; return st; }
  st.gane = a > b; st.empate = a === b;
  if (!st.empate) st.sello = { id: st.gane ? selloPuesto() : selloValido(SELLOS[R.reto.sello]), nombre: R.rival.nombre, mio: st.gane };
  return st;
}
