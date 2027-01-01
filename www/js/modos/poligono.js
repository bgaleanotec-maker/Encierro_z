// Polígono de tiro: siempre gratis, sirve de tutorial y deja probar todas las armas.
//   Nivel 1 · Básico   blancos quietos a 3, 5 y 8 m: apuntar, disparar, mirar por la mira y recargar (con guía).
//   Nivel 2 · Reacción blancos que aparecen y se mueven, con tiempo límite.
//   Nivel 3 · Combate  varias siluetas, rehenes que NO hay que tocar (penalización) y un grupo blindado
//                      que solo cae con granada.
// Hasta 3 estrellas por nivel según precisión y tiempo; récords en el teléfono.
// Con cámara, los blancos se ponen dentro del cuarto calibrado; sin cámara, en un campo de tiro dibujado.
// Los blancos reaccionan con física (fisica.js: bisagras): las placas se mecen, las siluetas caen.
import { registrarModo } from './registro.js';
import { G, nuevaPartida, salir, xpArma, armaActual, actualizarHud } from '../game.js';
import { aim, wrap } from '../aim.js';
import { cam, proyectar, OJO, horizonteY, direccionPantalla } from '../world.js';
import * as Z from '../enemies.js';
import * as Gr from '../granadas.js';
import * as S from '../audio.js';
import * as H from '../hud.js';
import { chispas, polvoImpacto } from '../fx.js';
import { haptico } from '../fx-haptics.js';
import { Bisagra } from '../fisica.js';
import { t } from '../i18n.js';
import * as UI from './poligono-ui.js';
import { dibujarBlanco, dibujarCampo } from './poligono-dibujo.js';

const CLAVE = 'sv.poligono.v1';
export const NIVELES = [
  null,
  { id: 1, clave: 'basico', limite: 0, prec: 0.6, tiempo: 45 },
  { id: 2, clave: 'reaccion', limite: 40, prec: 0.6, aciertos: 10, minimo: 6, total: 12 },
  { id: 3, clave: 'combate', limite: 60, prec: 0.55, tiempo: 40, castigo: 5 },
];
export const PUNTOS_REHEN = 500;

// Formas (m, desde el piso). Ver poligono-dibujo.js.
export const FORMA = {
  papel: { piv: 0, ancho: 0.45, v0: 0.8, v1: 1.4, cv: 1.1, hits: 2 },
  carton: { piv: 0, hp: 60, cabeza: 1.55, rc: 0.1, t0: 0.75, t1: 1.42 },
  rehen: { piv: 0, cabeza: 1.55, rc: 0.1, t0: 0.75, t1: 1.42 },
  acero: { piv: 1.55, L: 0.35, r: 0.15 },
  blindado: { piv: 0, alto: 0.28, ancho: 0.06, rc: 0.06 },
};

export const P = {
  fase: 'inactivo', nivel: 0, t: 0, blancos: [], disparos: 0, aciertos: 0, rehenes: 0, puntos: 0,
  paso: 0, derribados: 0, yaw0: 0, res: null, tiro: null, plan: [], plani: 0, aparecidos: 0, ultimo: null, ctx: null, finT: -1,
  recargo: false, avisoBlindado: false,
};

// ------------------------------------------------------------ récords
export function records() {
  try { const o = JSON.parse(localStorage.getItem(CLAVE) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
}
function guardarRecord(n, r) {
  const o = records();
  const a = o[n] || {};
  o[n] = {
    estrellas: Math.max(a.estrellas || 0, r.estrellas),
    tiempo: r.completado ? Math.min(a.tiempo || Infinity, r.tiempo) : (a.tiempo || null),
    precision: Math.max(a.precision || 0, r.precision),
    completado: !!(a.completado || r.completado),
  };
  if (o[n].tiempo === Infinity) o[n].tiempo = null;
  try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch (e) { /* nada */ }
  return o[n];
}
export function disponible(n) { return n === 1 || !!(records()[n - 1] && records()[n - 1].completado); }

// ------------------------------------------------------------ colocar blancos
/** Distancia dentro del cuarto: no más allá de la pared (menos 0,5 m) ni más cerca de 1,5 m. */
export function distanciaEnCuarto(a, d, limite) {
  if (!limite) return d;
  const lim = limite(a);
  if (!(lim > 0)) return d;
  return Math.max(1.5, Math.min(d, lim - 0.5));
}

let sig = 1;
function blanco(tipo, off, d, extra) {
  const a = wrap(P.yaw0 + off);
  const dd = distanciaEnCuarto(a, d, Z.mundo.sala ? Z.mundo.limite : null);
  const b = Object.assign({
    id: sig++, tipo, a, d: dd, dNominal: d, ox: 0, riel: null, estado: 'arriba', t: 0, ventana: 0, sube: 0,
    hp: tipo === 'carton' ? FORMA.carton.hp : tipo === 'papel' ? FORMA.papel.hits : 1, cuenta: tipo !== 'rehen',
    agujeros: [], golpeT: 0, x: 0, z: 0, vis: false, scr: { P: { x: 0, y: 0 }, R: { x: 0, y: 0 }, E: { x: 0, y: 0 }, piv: 0, ok: false }, enPiso: false, rehenT: 0,
  }, extra || {});
  b.bis = tipo === 'acero' ? new Bisagra('colgante', FORMA.acero.L, { amort: 0.9 })
    : tipo === 'papel' ? new Bisagra('pie', 1.1, { pestillo: 1e9, k: 90, amort: 7 })
      : new Bisagra('pie', tipo === 'blindado' ? 0.2 : 1.0, { pestillo: 1e9, k: 120, amort: 8, rest: 0.2 });
  posicionar(b);
  P.blancos.push(b);
  return b;
}
function posicionar(b) {
  let x = Math.sin(b.a) * b.d, z = Math.cos(b.a) * b.d;
  if (b.riel) { b.ox = b.riel.amp * Math.sin(b.riel.w * P.t + b.riel.f); x += Math.cos(b.a) * b.ox; z -= Math.sin(b.a) * b.ox; }
  b.x = x; b.z = z;
}
/** Centro del blanco (para apuntar): yaw, pitch y distancia desde el ojo. */
export function centro(b) {
  const f = FORMA[b.tipo];
  const v = b.tipo === 'papel' ? f.cv : b.tipo === 'acero' ? f.piv - f.L : b.tipo === 'blindado' ? f.alto * 0.6 : 1.1;
  const d = Math.hypot(b.x, b.z);
  return { yaw: Math.atan2(b.x, b.z), pitch: Math.atan2(-OJO + v, d), d, y: -OJO + v };
}
export function cabezaDe(b) {
  const d = Math.hypot(b.x, b.z);
  return { yaw: Math.atan2(b.x, b.z), pitch: Math.atan2(-OJO + FORMA.carton.cabeza, d), d };
}

// semilla fija: el nivel 2 sale igual cada vez (justo para comparar récords)
function lcg(s) { let x = s >>> 0; return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296); }

function armarNivel(n) {
  P.blancos.length = 0; P.plan.length = 0; P.plani = 0; P.aparecidos = 0;
  if (n === 1) {
    blanco('papel', -0.05, 3);
  } else if (n === 2) {
    const r = lcg(7);
    let tt = 1.2;
    for (let i = 0; i < NIVELES[2].total; i++) {
      const tipo = i % 3 === 1 ? 'acero' : 'carton';
      const mov = tipo === 'carton' && i % 4 === 2;
      P.plan.push({ t: tt, tipo, off: (r() - 0.5) * 1.1, d: 4 + r() * 5, ventana: i < 6 ? 2.6 : 2.0,
        riel: mov ? { amp: 0.9 + r() * 0.5, w: 1.1 + r() * 0.5, f: r() * 6 } : null });
      tt += i % 4 === 3 ? 1.4 : 2.6; // a veces salen dos casi juntos
    }
  } else {
    blanco('carton', -0.38, 5);
    blanco('carton', 0.05, 7.4);
    blanco('carton', 0.42, 4.6);
    blanco('carton', -0.12, 9.5);
    blanco('carton', 0.66, 8, { riel: { amp: 0.8, w: 0.9, f: 0 } });
    blanco('carton', -0.62, 6.2);
    blanco('rehen', 0.0, 6.6);   // pegado a la silueta de 7,4 m, un poco adelante
    blanco('rehen', 0.5, 4.0);   // delante de la de 4,6 m
    for (const [du, dd] of [[-0.25, 0], [0.25, 0], [0, -0.3], [0, 0.3]]) {
      const b = blanco('blindado', -0.55, 8.2 + dd); // lejos de los rehenes: la granada no los alcanza
      b.a = wrap(b.a + du / b.d); posicionar(b);
    }
  }
}

// ------------------------------------------------------------ partida
function modoPoligono() {
  return {
    id: 'poligono', sinFin: true, todasArmas: true, sinCapa: true, maxVivos: 0,
    actualizar, dibujar, indicadores, disparo, finDisparo, hud, explosion, fondo,
    morir() { return true; }, invulnerable() { return true; },
    banner() { return null; },
    fin() { return {}; },
    alSalir() { if (P.fase !== 'inactivo') { P.fase = 'inactivo'; UI.ocultar(); } },
  };
}

/** Abre el polígono desde el selector de modos (ctx de modos-ui / screens). */
export function abrir(ctx) {
  P.ctx = ctx || null;
  const ui = ctx && ctx.ui;
  if (ui && ui.prepararSensores) ui.prepararSensores(); // dentro del toque: cámara, giroscopio, audio
  else S.initAudio();
  if (ui && ui.ocultarPantallas) ui.ocultarPantallas();
  P.fase = 'elegir';
  UI.elegirNivel(empezarNivel, volverAlMenu);
}

/** En la sala, mientras llega o empieza el rival: el nivel 1, sin elegir nada. ui: { mostrar, volverAlMenu (vuelve a la sala) }. */
export function practicar(ui) { P.ctx = { ui, practica: true }; return empezarNivel(1, true); }

export function empezarNivel(n, forzar) {
  if (!NIVELES[n]) return false;
  if (!forzar && !disponible(n)) return false;
  UI.ocultar();
  nuevaPartida(false);
  G.red = null;
  G.modo = modoPoligono();
  G.sinFin = true; G.oleadaActiva = false; G.porGenerar = 0; G.oleada = 0;
  G.caido = false;
  Z.limpiar();
  for (const w of G.inv) { w.reserva = Infinity; w.cargador = w.def.cargador; }
  Gr.inv.granadas = n === 3 ? 2 : 1; Gr.inv.bengalas = 0;
  Object.assign(P, { fase: 'jugando', nivel: n, t: 0, disparos: 0, aciertos: 0, rehenes: 0, puntos: 0, paso: 0, derribados: 0,
    res: null, tiro: null, finT: -1, recargo: false, avisoBlindado: false, yaw0: aim.yaw });
  armarNivel(n);
  const ui = P.ctx && P.ctx.ui;
  if (ui && ui.mostrar) ui.mostrar(null); else H.mostrarHud(true);
  H.mostrarHud(true);
  H.hudBanner(t('pol.nivelN', { n }), t('pol.n' + n + '.nombre'), 2200);
  S.sfxOleada();
  H.resetHud(); actualizarHud();
  return true;
}

function volverAlMenu() {
  UI.ocultar();
  P.fase = 'inactivo';
  const ui = P.ctx && P.ctx.ui;
  if (ui && ui.volverAlMenu) { ui.volverAlMenu(); return; }
  salir();
  import('../screens.js').then((m) => m.mostrar('pTitulo')).catch(() => {});
}

// ------------------------------------------------------------ cada cuadro
function actualizar(dt) {
  if (P.fase !== 'jugando') return;
  P.t += dt;
  const N = NIVELES[P.nivel];
  if (P.nivel === 1) pasoTutorial();
  if (P.nivel === 2) planReaccion();
  for (const b of P.blancos) {
    b.t += dt;
    if (b.golpeT > 0) b.golpeT -= dt;
    if (b.rehenT > 0) b.rehenT -= dt;
    if (b.estado === 'sube') { b.sube = Math.min(1, b.sube + dt / 0.25); if (b.sube >= 1) b.estado = 'arriba'; }
    if (b.estado === 'arriba' && b.ventana > 0 && b.t > b.ventana) { b.estado = 'baja'; b.fallado = true; S.sfxAparece(panDe(b)); }
    if (b.estado === 'baja') { b.sube = Math.max(0, b.sube - dt / 0.25); if (b.sube <= 0) b.estado = 'oculto'; }
    if (b.estado === 'abajo' && b.tipo === 'acero' && P.nivel === 2 && b.t - b.abajoT > 1.0) b.estado = 'baja';
    const antes = b.bis.enPiso;
    b.bis.paso(dt);
    if (!antes && b.bis.enPiso) S.sfxBlancoCae(b.tipo === 'blindado' ? 'acero' : 'carton', panDe(b), b.d);
    if (b.riel) posicionar(b);
  }
  // ¿terminó?
  const objetivos = P.blancos.filter((b) => b.cuenta);
  if (P.finT < 0) {
    let listo = false, completado = false;
    if (P.nivel === 1) { listo = P.paso >= 4; completado = listo; }
    else if (P.nivel === 2) {
      const fin = P.plani >= P.plan.length && P.blancos.every((b) => b.estado === 'oculto' || b.estado === 'abajo' && b.tipo !== 'acero');
      listo = fin || P.t >= N.limite;
      completado = listo && P.derribados >= N.minimo;
    } else {
      completado = objetivos.length > 0 && objetivos.every((b) => b.estado === 'abajo');
      listo = completado || P.t >= N.limite;
    }
    if (listo) { P.finT = 1.1; P.res = calcular(completado); }
  } else {
    P.finT -= dt;
    if (P.finT <= 0) mostrarResultado();
  }
}

function pasoTutorial() {
  const bs = P.blancos;
  if (P.paso === 0 && bs[0] && bs[0].estado === 'abajo') { P.paso = 1; blanco('carton', 0.12, 5); aviso('pol.p.mira'); }
  else if (P.paso === 1 && bs[1] && bs[1].estado === 'abajo') {
    P.paso = 2;
    const w = armaActual();
    if (w.cargador >= w.def.cargador) w.cargador = w.def.cargador - 1; // para que haya algo que recargar
    aviso('pol.p.recarga');
  } else if (P.paso === 2) {
    if (G.recargaT >= 0 || P.recargo) { P.paso = 3; blanco('acero', -0.15, 8); aviso('pol.p.acero'); }
  } else if (P.paso === 3 && bs[2] && bs[2].estado === 'abajo') P.paso = 4;
  if (G.recargaT >= 0) P.recargo = true;
}
function aviso(k) { H.hudAviso(t(k), 3500); }
/** Texto guía del paso actual (nivel 1) o del nivel. */
export function guia() {
  if (P.fase !== 'jugando') return '';
  if (P.nivel === 1) return t(['pol.p.apunta', 'pol.p.mira', 'pol.p.recarga', 'pol.p.acero', 'pol.p.bien'][Math.min(4, P.paso)]);
  if (P.nivel === 2) return P.t < 4 ? t('pol.p.reaccion') : '';
  return P.t < 5 ? t('pol.p.combate') : '';
}

function planReaccion() {
  while (P.plani < P.plan.length && P.plan[P.plani].t <= P.t) {
    const p = P.plan[P.plani++];
    const b = blanco(p.tipo, p.off, p.d, { riel: p.riel, ventana: p.ventana, estado: 'sube', sube: 0 });
    b.t = 0; P.aparecidos++;
    S.sfxAparece(panDe(b));
  }
}

function panDe(b) { return Math.sin(wrap(Math.atan2(b.x, b.z) - cam.yaw)); }

// ------------------------------------------------------------ disparos
// Se llama por cada perdigón; true = dio en un blanco (no sigue a los zombis).
function disparo(px, py, def) {
  if (P.fase !== 'jugando') return false;
  if (!P.tiro) P.tiro = { acierto: false, rehen: false, golpeados: new Set() };
  // del más cercano al más lejano
  let mejor = null, md = Infinity, zona = '';
  const loc = { u: 0, v: 0 };
  for (const b of P.blancos) {
    if (!activo(b) || !b.scr.ok) continue;
    const z = golpeA(b, px, py, loc);
    if (z && b.prof < md) { md = b.prof; mejor = b; zona = z; mejor.lu = loc.u; mejor.lv = loc.v; }
  }
  if (!mejor) return false;
  impacto(mejor, zona, def);
  return true;
}
function activo(b) { return b.estado === 'arriba' || b.estado === 'sube' && b.sube > 0.6 || (b.tipo === 'acero' && b.estado === 'abajo') || (b.tipo === 'rehen'); }

/** ¿El punto de pantalla (px, py) cae sobre el blanco? Devuelve la zona ('cabeza', 'cuerpo', 'centro', 'placa') o ''. */
export function golpeA(b, px, py, out) {
  const s = b.scr, R = s.R, E = s.E;
  const det = R.x * E.y - R.y * E.x;
  if (Math.abs(det) < 1e-6) return '';
  const ox = s.P.x - s.piv * E.x, oy = s.P.y - s.piv * E.y;
  const qx = px - ox, qy = py - oy;
  const u = (qx * E.y - qy * E.x) / det, v = (R.x * qy - R.y * qx) / det;
  if (out) { out.u = u; out.v = v; }
  const f = FORMA[b.tipo];
  if (b.tipo === 'papel') return Math.abs(u) <= f.ancho / 2 && v >= f.v0 && v <= f.v1 ? (Math.hypot(u, v - f.cv) < 0.06 ? 'centro' : 'cuerpo') : '';
  if (b.tipo === 'carton' || b.tipo === 'rehen') {
    if (u * u + (v - f.cabeza) ** 2 <= f.rc * f.rc) return 'cabeza';
    if (v >= f.t0 && v <= f.t1 && Math.abs(u) <= 0.18 + (v - f.t0) / (f.t1 - f.t0) * 0.05) return 'cuerpo';
    if (b.tipo === 'rehen' && Math.abs(u) >= 0.17 && Math.abs(u) <= 0.3 && v >= 1.3 && v <= 1.78) return 'cuerpo'; // manos arriba
    return '';
  }
  if (b.tipo === 'acero') return u * u + (v - (f.piv - f.L)) ** 2 <= f.r * f.r ? 'placa' : '';
  if (b.tipo === 'blindado') return (Math.abs(u) <= f.ancho && v >= 0 && v <= f.alto) || u * u + (v - f.alto - 0.05) ** 2 <= f.rc * f.rc ? 'cuerpo' : '';
  return '';
}

function impacto(b, zona, def) {
  const tiro = P.tiro;
  const primera = !tiro.golpeados.has(b.id);
  tiro.golpeados.add(b.id);
  const x = b.x, z = b.z, y = -OJO + (b.lv || 1);
  b.golpeT = 0.12;
  if (b.agujeros.length < 14 && b.tipo !== 'acero' && b.tipo !== 'blindado') b.agujeros.push(b.lu || 0, b.lv || 1);
  const pan = panDe(b);
  if (b.tipo === 'rehen') {
    b.bis.golpe(0.8); b.rehenT = 1.2;
    polvoImpacto(x * 0.98, y, z * 0.98);
    if (!tiro.rehen) {
      tiro.rehen = true; P.rehenes++; P.puntos -= PUNTOS_REHEN;
      S.sfxRehen(); haptico('herida');
      H.hudAviso(t('pol.rehenGolpe', { n: PUNTOS_REHEN }), 2600);
    }
    return;
  }
  if (b.tipo === 'blindado') {
    chispas(x, y, z, 5, true); S.sfxBlanco('acero', pan, b.d);
    if (!P.avisoBlindado) { P.avisoBlindado = true; H.hudAviso(t('pol.blindado'), 2600); }
    return;
  }
  tiro.acierto = true;
  if (primera) { S.sfxBlanco(b.tipo === 'acero' ? 'acero' : b.tipo, pan, b.d); xpArma('blanco'); }
  if (b.tipo === 'acero') {
    chispas(x, y, z, 6, true);
    b.bis.golpe(-Math.min(9, 3 + def.dano / 12));
    if (b.estado !== 'abajo') derribar(b, 150);
    return;
  }
  polvoImpacto(x * 0.98, y, z * 0.98);
  const dano = b.tipo === 'papel' ? 1 : def.dano * (zona === 'cabeza' ? 2.2 : 1);
  b.hp -= dano;
  b.bis.golpe(Math.min(3, 0.5 + def.dano / 40)); // tiembla con cada impacto
  if (b.hp <= 0 && b.estado !== 'abajo') derribar(b, zona === 'cabeza' || zona === 'centro' ? 150 : 100);
}

function derribar(b, pts) {
  b.estado = 'abajo'; b.abajoT = b.t;
  if (b.cuenta) P.derribados++;
  P.puntos += pts;
  if (b.tipo !== 'acero') { b.bis.caida = true; b.bis.w = Math.max(b.bis.w, 3.5); }
  xpArma('blancoAbajo');
  haptico('baja');
}

function finDisparo() {
  if (P.fase !== 'jugando') { P.tiro = null; return; }
  P.disparos++;
  if (P.tiro && P.tiro.acierto) P.aciertos++;
  P.tiro = null;
}

// Granada: derriba lo que esté en el radio (también al rehén: cuenta como golpe).
function explosion(x, z, R) {
  if (P.fase !== 'jugando') return;
  let rehen = false;
  for (const b of P.blancos) {
    if (b.estado === 'oculto') continue;
    const d = Math.hypot(b.x - x, b.z - z);
    if (d > R + 0.3) continue;
    const k = 1 - Math.min(1, d / (R + 0.3));
    if (b.tipo === 'rehen') { if (d <= R) { b.bis.golpe(2 * k + 0.5); b.rehenT = 1.2; rehen = true; } continue; }
    if (b.estado === 'abajo') continue;
    if (b.tipo === 'acero') { b.bis.golpe(-6 * k - 2); derribar(b, 100); continue; }
    if (k > 0.15 || b.tipo === 'blindado') { b.bis.w = 4 + 4 * k; derribar(b, b.tipo === 'blindado' ? 120 : 100); }
  }
  if (rehen) { P.rehenes++; P.puntos -= PUNTOS_REHEN; S.sfxRehen(); H.hudAviso(t('pol.rehenGolpe', { n: PUNTOS_REHEN }), 2600); }
}

// ------------------------------------------------------------ estrellas
export function calcular(completado) {
  const N = NIVELES[P.nivel];
  const precision = P.disparos ? P.aciertos / P.disparos : 0;
  const tiempo = P.t + (N.castigo || 0) * P.rehenes;
  let e = 0;
  if (completado) {
    e = 1;
    if (precision >= N.prec) e++;
    if (P.nivel === 2 ? P.derribados >= N.aciertos : tiempo <= N.tiempo) e++;
    e = Math.max(P.rehenes ? 0 : 1, e - P.rehenes); // cada rehén golpeado cuesta una estrella
    e = Math.max(0, Math.min(3, e));
  }
  const bonoT = completado && P.nivel !== 2 ? Math.max(0, Math.round((90 - tiempo) * 10)) : 0;
  return { nivel: P.nivel, completado, estrellas: e, precision, tiempo, rehenes: P.rehenes, aciertos: P.aciertos, disparos: P.disparos, derribados: P.derribados,
    puntos: Math.max(0, P.puntos + bonoT), total: P.nivel === 2 ? NIVELES[2].total : P.blancos.filter((b) => b.cuenta).length };
}

function mostrarResultado() {
  if (P.fase !== 'jugando') return;
  P.fase = 'resultado';
  const r = P.res;
  r.record = guardarRecord(P.nivel, r);
  G.estado = 'pausa'; G.gatillo = false; G.apuntando = false;
  G.caido = true; // esconde arma y mira detrás del panel
  for (let i = 1; i <= r.estrellas; i++) setTimeout(() => S.sfxEstrella(i), 250 * i);
  H.mostrarHud(false);
  const n = P.nivel;
  UI.resultado(r, {
    repetir: () => empezarNivel(n, true),
    siguiente: !(P.ctx && P.ctx.practica) && n < 3 && disponible(n + 1) ? () => empezarNivel(n + 1) : null,
    practica: !!(P.ctx && P.ctx.practica), // en la sala solo se repite o se vuelve
    niveles: () => { salir(); P.fase = 'elegir'; UI.elegirNivel(empezarNivel, volverAlMenu); },
    menu: volverAlMenu,
  });
}

// ------------------------------------------------------------ dibujo
const q0 = { x: 0, y: 0, d: 0, s: 0 }, q1 = { x: 0, y: 0, d: 0, s: 0 };
const DEL = 0.25;
// Marco de pantalla del blanco: P = pivote, R = 1 m a la derecha, E = 1 m "hacia arriba" del tablero ya inclinado.
function marco(b) {
  const f = FORMA[b.tipo], piv = f.piv;
  const s = b.scr;
  s.ok = false; s.piv = piv;
  const y = -OJO + piv;
  if (!proyectar(b.x, y, b.z, q0, 0.3)) return false;
  s.P.x = q0.x; s.P.y = q0.y; b.prof = q0.d;
  const ca = Math.cos(b.a), sa = Math.sin(b.a);
  if (!proyectar(b.x + ca * DEL, y, b.z - sa * DEL, q1, 0.05)) return false;
  s.R.x = (q1.x - q0.x) / DEL; s.R.y = (q1.y - q0.y) / DEL;
  if (!proyectar(b.x, y + DEL, b.z, q1, 0.05)) return false;
  const ux = (q1.x - q0.x) / DEL, uy = (q1.y - q0.y) / DEL;
  if (!proyectar(b.x + sa * DEL, y, b.z + ca * DEL, q1, 0.05)) return false;
  const ax = (q1.x - q0.x) / DEL, ay = (q1.y - q0.y) / DEL;
  let ang = b.bis.ang;
  if (b.estado === 'sube' || b.estado === 'baja' || b.estado === 'oculto') ang = (1 - b.sube) * Math.PI / 2 * 0.98;
  const c = Math.cos(ang), sn = Math.sin(ang);
  s.E.x = c * ux + sn * ax; s.E.y = c * uy + sn * ay;
  s.U = s.U || { x: 0, y: 0 }; s.U.x = ux; s.U.y = uy;
  s.ok = b.estado !== 'oculto';
  return s.ok;
}

function dibujar(ctx) {
  if (P.fase === 'inactivo' || P.fase === 'elegir') return;
  for (const b of P.blancos) b.vis = marco(b);
  const lista = P.blancos.filter((b) => b.vis).sort((a, c) => c.prof - a.prof);
  for (const b of lista) dibujarBlanco(ctx, b, FORMA[b.tipo]);
}

function fondo(ctx, tt) { dibujarCampo(ctx, tt, P.yaw0); }

// Dónde termina la barra de armas (px). Se mide al cambiar el tamaño, no en cada cuadro.
const medida = { W: 0, H: 0, y: 0 };
function bajoArmas(W, Hh) {
  if (medida.W !== W || medida.H !== Hh) {
    medida.W = W; medida.H = Hh; medida.y = 0;
    const b = typeof document !== 'undefined' && document.getElementById('barraArmas');
    if (b && b.getBoundingClientRect) medida.y = b.getBoundingClientRect().bottom || 0;
    if (!medida.y) medida.W = 0; // el HUD aún está oculto: se vuelve a medir
  }
  return Math.min(medida.y, Hh * 0.4);
}

const dirP = { r: 0, u: 0, d: 0 };
function indicadores(ctx) {
  if (P.fase === 'inactivo' || P.fase === 'elegir') return;
  const W = cam.W, Hh = cam.H, esc = Math.max(0.8, Math.min(W, Hh) / 600);
  if (P.fase === 'jugando') {
    // flechas hacia blancos fuera de la pantalla
    for (const b of P.blancos) {
      if (!b.cuenta || !(b.estado === 'arriba' || b.estado === 'sube') || (b.vis && b.scr.P.x > 0 && b.scr.P.x < W && b.scr.P.y > 0 && b.scr.P.y < Hh)) continue;
      direccionPantalla(b.x, -OJO + 1.1, b.z, dirP);
      const an = Math.atan2(-dirP.u, dirP.r);
      const r = Math.min(W, Hh) * 0.4;
      const x = W / 2 + Math.cos(an) * r, y = Hh / 2 + Math.sin(an) * r;
      ctx.save(); ctx.translate(x, y); ctx.rotate(an);
      ctx.fillStyle = 'rgba(255,207,74,0.9)';
      ctx.beginPath(); ctx.moveTo(14 * esc, 0); ctx.lineTo(-8 * esc, -9 * esc); ctx.lineTo(-8 * esc, 9 * esc); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // reloj y guía
    const N = NIVELES[P.nivel];
    const resto = N.limite ? Math.max(0, N.limite - P.t) : P.t;
    const txt = reloj(resto);
    ctx.font = `700 ${Math.round(18 * esc)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = N.limite && resto < 8 ? '#ff6b5e' : '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4;
    const ty = Math.max(70 * esc, Hh * 0.13, bajoArmas(W, Hh) + 22 * esc); // debajo de la barra de armas: detrás no se leía
    ctx.strokeText(txt, W / 2, ty); ctx.fillText(txt, W / 2, ty);
    if (N.limite) { // relojito a la izquierda (cuenta regresiva)
      const rx = W / 2 - ctx.measureText(txt).width / 2 - 14 * esc, ry = ty - 6 * esc;
      ctx.lineWidth = 2; ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath(); ctx.arc(rx, ry, 7 * esc, 0, 6.2832); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry - 4.5 * esc); ctx.moveTo(rx, ry); ctx.lineTo(rx + 3.5 * esc, ry); ctx.stroke();
    }
    const gtxt = guia();
    if (gtxt) caja(ctx, gtxt, W / 2, ty + 18 * esc, Math.min(W * 0.86, 520 * esc), esc);
  } else if (P.fase === 'resultado' && P.res) panel(ctx, P.res, W, Hh, esc);
}
export function reloj(s) { const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${r < 10 ? '0' : ''}${r}`; }

function partir(ctx, txt, maxW) {
  const pal = txt.split(' '), lineas = [];
  let l = '';
  for (const p of pal) { const k = l ? l + ' ' + p : p; if (ctx.measureText(k).width > maxW && l) { lineas.push(l); l = p; } else l = k; }
  if (l) lineas.push(l);
  return lineas;
}
function caja(ctx, txt, cx, y, w, esc) {
  ctx.font = `600 ${Math.round(15 * esc)}px system-ui, sans-serif`;
  const lineas = partir(ctx, txt, w - 24 * esc);
  const lh = 20 * esc, h = lineas.length * lh + 16 * esc;
  ctx.fillStyle = 'rgba(8,10,12,0.72)';
  redondo(ctx, cx - w / 2, y, w, h, 10 * esc); ctx.fill();
  ctx.strokeStyle = 'rgba(255,207,74,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#f3f3ee'; ctx.textAlign = 'center';
  lineas.forEach((l, i) => ctx.fillText(l, cx, y + 8 * esc + lh * (i + 0.78)));
}
function redondo(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function estrella(ctx, cx, cy, r, llena) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); }
  ctx.closePath();
  ctx.fillStyle = llena ? '#ffcf4a' : 'rgba(255,255,255,0.12)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = llena ? '#b8860b' : 'rgba(255,255,255,0.35)'; ctx.stroke();
}
// Panel de resultados (lienzo; los botones van en el DOM: poligono-ui.js).
function panel(ctx, r, W, Hh, esc) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, Hh);
  const deLado = W > Hh && Hh <= 480; // los botones van a la derecha (poligono.css)
  const w = Math.min(W * (deLado ? 0.5 : 0.9), 460 * esc), h = 300 * esc, x = deLado ? W * 0.03 : (W - w) / 2, cx = x + w / 2;
  const y = deLado ? Math.max(8, (Hh - h) / 2) : Math.max(20 * esc, Hh * 0.42 - h / 2 - 40 * esc);
  ctx.fillStyle = 'rgba(16,19,22,0.95)'; redondo(ctx, x, y, w, h, 16 * esc); ctx.fill();
  ctx.strokeStyle = r.completado ? 'rgba(255,207,74,0.7)' : 'rgba(255,107,94,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(22 * esc)}px system-ui, sans-serif`;
  ctx.fillText(t(r.completado ? 'pol.res.superado' : (P.nivel === 2 ? 'pol.res.pocos' : 'pol.res.tiempo')), cx, y + 36 * esc);
  ctx.font = `600 ${Math.round(14 * esc)}px system-ui, sans-serif`; ctx.fillStyle = '#b9c2c6';
  ctx.fillText(t('pol.nivelN', { n: r.nivel }) + ' · ' + t('pol.n' + r.nivel + '.nombre'), cx, y + 58 * esc);
  for (let i = 0; i < 3; i++) estrella(ctx, cx + (i - 1) * 62 * esc, y + 108 * esc, 25 * esc, i < r.estrellas);
  const filas = [
    [t('pol.res.precision'), Math.round(r.precision * 100) + ' %  (' + r.aciertos + '/' + r.disparos + ')'],
    [t(r.nivel === 2 ? 'pol.res.aciertos' : 'pol.res.tiempoL'), r.nivel === 2 ? r.derribados + ' / ' + r.total : reloj(r.tiempo) + (r.rehenes ? ' (+' + r.rehenes * (NIVELES[r.nivel].castigo || 0) + ' s)' : '')],
    [t('pol.res.rehenes'), String(r.rehenes)],
    [t('pol.res.puntos'), String(r.puntos)],
  ];
  ctx.font = `600 ${Math.round(15 * esc)}px system-ui, sans-serif`;
  filas.forEach((f, i) => {
    const yy = y + 160 * esc + i * 26 * esc;
    ctx.textAlign = 'left'; ctx.fillStyle = '#b9c2c6'; ctx.fillText(f[0], x + 28 * esc, yy);
    ctx.textAlign = 'right'; ctx.fillStyle = i === 2 && r.rehenes ? '#ff6b5e' : '#ffffff'; ctx.fillText(f[1], x + w - 28 * esc, yy);
  });
  if (r.record && r.record.estrellas) {
    ctx.textAlign = 'center'; ctx.fillStyle = '#8f9a9e'; ctx.font = `500 ${Math.round(12 * esc)}px system-ui, sans-serif`;
    ctx.fillText(t('pol.res.mejor', { n: r.record.estrellas }), cx, y + h - 14 * esc);
  }
}

function hud() {
  const n = P.nivel;
  const quedan = P.blancos.filter((b) => b.cuenta && b.estado !== 'abajo' && (n !== 2 || b.estado === 'arriba' || b.estado === 'sube')).length;
  const a = document.getElementById('oleadaTexto'), b = document.getElementById('quedanTexto');
  const ta = t('pol.nivelN', { n }), tb = n === 2 ? t('pol.aciertosN', { n: P.derribados, total: NIVELES[2].total }) : t('pol.quedanN', { n: quedan });
  if (a && a.textContent !== ta) a.textContent = ta;
  if (b && b.textContent !== tb) b.textContent = tb;
}

// ------------------------------------------------------------ registro
registrarModo({
  id: 'poligono', nombreKey: 'modo.poligono.nombre', descKey: 'modo.poligono.desc', orden: 30,
  multijugador: false, gratisSiempre: true,
  botones: [{ id: 'solo', key: 'pol.entrar' }],
  iniciar(ctx) { abrir(ctx); },
});
