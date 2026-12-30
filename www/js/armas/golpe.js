// Golpe cuerpo a cuerpo: para quitarse de encima a un zombi, también mientras se recarga.
// El botón aparece solo cuando hay uno al alcance y al frente. Es un botón y no un movimiento brusco
// del celular, para que no se caiga ni golpee a nadie.
//
// Qué golpe sale depende de las manos: con pistola o magnum alterna cachazo y puño; con
// escopeta o rifle da un culatazo; si está recargando tiene las dos manos ocupadas y da una patada.
// La recarga nunca se interrumpe.
import * as Z from '../enemies.js';
import { cam, OJO } from '../world.js';
import { wrap } from '../aim.js';
import { sangre, marcaImpacto } from '../fx.js';
import { sfxGolpe } from '../audio.js';
import { haptico } from '../fx-haptics.js';
import { t } from '../i18n.js';

export const ALCANCE = 1.9;   // m (los zombis atacan desde 1,15)
export const ARCO = 1.0;      // rad a cada lado de la mira
// dano; empuje en metros (el bruto resiste más); aturde y espera en s; max = zombis por golpe
export const GOLPES = {
  cachazo: { dano: 30, empuje: 1.1, aturde: 0.7, espera: 0.8, dur: 0.42, pega: 0.13, max: 1 },
  puno: { dano: 24, empuje: 1.0, aturde: 0.6, espera: 0.7, dur: 0.36, pega: 0.11, max: 1 },
  culatazo: { dano: 42, empuje: 1.5, aturde: 0.9, espera: 0.95, dur: 0.5, pega: 0.16, max: 2 },
  patada: { dano: 32, empuje: 2.1, aturde: 0.9, espera: 1.1, dur: 0.52, pega: 0.16, max: 2 },
};

/** Golpe en curso (lo lee gun.js para animar). t < 0 = ninguno. */
export const anim = { tipo: '', t: -1, dur: 1, dio: false };
let espera = 0, permitido = true, turno = 0;
let pedida = false; // golpe-vista.js, el dibujo del puño y la patada
let ganchos = { impacto: null, puede: null, sacudir: null };
const empujados = []; // { e, v } empuje repartido en el tiempo: el zombi retrocede, no salta

/**
 * g.impacto(e, cabeza, murio, dano, zona): el mismo del juego (puntos, combo, bajas).
 * g.puede(): hay partida y el jugador está de pie. g.sacudir(px): temblor de cámara.
 */
export function iniciarGolpe(g) { ganchos = Object.assign(ganchos, g); crearBoton(); }
/** En Guerra se apaga: los jugadores pueden estar en el mismo cuarto. */
export function permitirGolpe(v) { permitido = v !== false; if (!permitido) mostrar(false); }
export function reiniciarGolpe() { anim.t = -1; espera = 0; empujados.length = 0; mostrar(false); }

const lista = [];
/** Zombis al alcance y al frente, del más cercano al más lejano. */
export function alAlcance() {
  lista.length = 0;
  for (const e of Z.enemigos) {
    if (e.muerto || e.pacifico || e.d > ALCANCE || Math.abs(wrap(e.a - cam.yaw)) > ARCO) continue;
    lista.push(e);
  }
  return lista.sort((a, b) => a.d - b.d);
}

export function tipoDeGolpe(arma, recargando) {
  if (recargando) return 'patada';
  if (arma === 'escopeta' || arma === 'rifle') return 'culatazo';
  return turno % 2 ? 'puno' : 'cachazo';
}

let arma = 'pistola', recargando = false;
/** Da el golpe. Devuelve el tipo, o '' si todavía no se puede. */
export function golpear() {
  if (!permitido || espera > 0 || anim.t >= 0 || (ganchos.puede && !ganchos.puede())) return '';
  const tipo = tipoDeGolpe(arma, recargando), g = GOLPES[tipo];
  turno++;
  anim.tipo = tipo; anim.t = 0; anim.dur = g.dur; anim.dio = false;
  espera = g.espera;
  sfxGolpe(tipo, 0);
  haptico('amague');
  return tipo;
}

function conectar(g) {
  const L = alAlcance();
  const n = Math.min(g.max, L.length);
  for (let i = 0; i < n; i++) {
    const e = L[i], murio = e.hp <= g.dano;
    e.hp -= g.dano;
    e.flash = 0.08;
    e.golpe = 0.25; e.golpeCab = false; e.golpeLado = anim.tipo === 'puno' ? 1 : -1;
    e.lunge = 0;
    e.atk = Math.max(e.atk, g.aturde + 0.3); // le corta el ataque que venía
    e.aturdido = Math.max(e.aturdido, g.aturde * (0.4 + 0.6 * e.T.empujeRes));
    empujados.push({ e, falta: g.empuje * e.T.empujeRes });
    const x = Math.sin(e.a), z = Math.cos(e.a);
    sangre(x * e.d, -OJO + e.T.alto * (anim.tipo === 'patada' ? 0.6 : 0.86), z * e.d, 3, x, z, false);
    if (murio) { e.muerto = true; e.tm = 0; e.muerteCab = false; e.lado = e.golpeLado; e.como = { zona: 'golpe', fuerza: 0.3 }; }
    marcaImpacto(false, murio);
    if (ganchos.impacto) ganchos.impacto(e, false, murio, g.dano, 'golpe');
  }
  anim.dio = n > 0;
  if (n) { sfxGolpe(anim.tipo, 1); haptico('cuerpo'); if (ganchos.sacudir) ganchos.sacudir(anim.tipo === 'patada' ? 7 : 5); }
}

/** Cada cuadro de juego. idArma: 'pistola'…; rec: true mientras recarga. */
export function actualizarGolpe(dt, idArma, rec) {
  arma = idArma; recargando = !!rec;
  if (espera > 0) espera -= dt;
  if (permitido && !pedida && Z.enemigos.length) { pedida = true; import('./golpe-vista.js').then((m) => m.preparar(), () => { pedida = false; }); }
  if (anim.t >= 0) {
    const g = GOLPES[anim.tipo], t0 = anim.t;
    anim.t += dt;
    if (t0 < g.pega && anim.t >= g.pega) conectar(g);
    if (anim.t >= g.dur) anim.t = -1;
  }
  for (let i = empujados.length - 1; i >= 0; i--) {
    const p = empujados[i], m = Math.min(p.falta, Math.max(0.6, p.falta * 9) * dt), M = Z.mundo;
    p.falta -= m;
    p.e.d += m;
    if (M.sala && M.limite) p.e.d = Math.min(p.e.d, Math.max(1.15, M.limite(p.e.a)));
    if (p.falta <= 0.01 || p.e.muerto) empujados.splice(i, 1);
  }
  // el botón espera un instante antes de irse, para no parpadear
  const hay = permitido && (!ganchos.puede || ganchos.puede()) && alAlcance().length > 0;
  quedaBoton = hay ? 0.35 : quedaBoton - dt;
  mostrar(quedaBoton > 0, espera <= 0);
}

// ------------------------------------------------------------------ botón
let boton = null, visto = '', quedaBoton = 0;
const DIBUJO = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 14c0-2 3-2.4 3-.4V9.6c0-2.4 3.4-2.4 3.4 0V8.4c0-2.6 3.6-2.6 3.6 0v1.2c0-2.4 3.4-2.4 3.4 0v2c0-2 3.1-2 3.1.2V19c0 4.6-3 7-7.4 7h-2.2C9.2 26 7 22.6 7 19z" fill="#fff"/><path d="M27 5l-3 3M29.5 11H26M22 2.5V6" stroke="#ffcf4a" stroke-width="2.2" stroke-linecap="round"/></svg>';
function crearBoton() {
  if (boton || typeof document === 'undefined') return;
  boton = document.getElementById('btnGolpe') || document.createElement('button');
  boton.id = 'btnGolpe';
  boton.className = 'btn-golpe';
  boton.type = 'button';
  boton.hidden = true;
  boton.innerHTML = DIBUJO + '<small></small>';
  boton.addEventListener('pointerdown', (e) => { e.preventDefault(); golpear(); });
  const br = document.getElementById('hud');
  if (br) br.appendChild(boton);
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyX' && !e.repeat) golpear(); });
}
function mostrar(v, listo) {
  if (!boton) return;
  const k = v ? (listo ? 'si' : 'espera') : 'no';
  if (k === visto) return;
  if (visto === 'no' || visto === '') { // al aparecer: textos en el idioma actual
    const s = boton.querySelector('small');
    if (s) s.textContent = t('golpe.boton');
    boton.setAttribute('aria-label', t('golpe.aria'));
  }
  visto = k;
  boton.hidden = !v;
  boton.classList.toggle('espera', v && !listo);
}
export function botonVisible() { return !!boton && !boton.hidden; }
