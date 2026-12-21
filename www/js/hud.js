// HUD en DOM. Solo toca el DOM cuando un valor cambia.
import { WEAPONS, disponibilidad } from './weapons.js';
import { t } from './i18n.js';

const $ = (id) => document.getElementById(id);
let el = null;
const ult = {};

export function iniciarHud() {
  el = {
    hud: $('hud'), vidaRelleno: $('vidaRelleno'), vidaTexto: $('vidaTexto'),
    puntos: $('puntosTexto'), combo: $('comboTexto'), oleada: $('oleadaTexto'), quedan: $('quedanTexto'),
    barra: $('barraArmas'), armaNombre: $('armaNombre'), cargador: $('cargadorTexto'), reserva: $('reservaTexto'),
    aviso: $('aviso'), banner: $('banner'), bannerT: $('bannerTitulo'), bannerS: $('bannerSub'),
    alerta: $('alerta'), caido: $('caido'), dolor: $('dolor'),
    comp: $('companero'), compNombre: $('compNombre'), compVida: $('compVida'), compBajas: $('compBajas'),
    compEstado: $('compEstado'), compPunto: $('compPunto'), equipo: $('equipoPuntos'),
    ayuda: $('btnAyuda'), global: $('avisoGlobal'),
  };
  el.slots = [];
  for (let i = 0; i < WEAPONS.length; i++) {
    const w = WEAPONS[i];
    const b = document.createElement('button');
    b.className = 'arma';
    b.dataset.i = String(i);
    b.setAttribute('aria-label', w.nombre);
    b.innerHTML = `<svg viewBox="0 0 40 20" aria-hidden="true"><path d="${w.icono}"/></svg><small></small><i class="candado" hidden></i>`;
    el.barra.appendChild(b);
    el.slots.push({ b, small: b.querySelector('small'), lock: b.querySelector('.candado'), k: '' });
  }
}

function set(key, node, val) {
  if (ult[key] === val) return;
  ult[key] = val;
  node.textContent = val;
}

export function hudVida(hp, max) {
  const v = Math.max(0, Math.round(hp));
  if (ult.vida === v) return;
  ult.vida = v;
  el.vidaTexto.textContent = String(v);
  el.vidaRelleno.style.transform = `scaleX(${Math.max(0, v / max)})`;
}

export function hudPuntos(p, mult) {
  set('puntos', el.puntos, String(p));
  set('combo', el.combo, mult > 1 ? `x${mult.toFixed(1).replace('.0', '')}` : '');
}

export function hudOleada(n, quedan) {
  set('oleada', el.oleada, t('hud.oleada', { n }));
  set('quedan', el.quedan, quedan === 1 ? t('hud.queda1') : t('hud.quedan', { n: quedan }));
}

export function hudArmas(inv, cur, oleada, app) {
  for (let i = 0; i < inv.length; i++) {
    const w = inv[i], s = el.slots[i];
    const disp = disponibilidad(w.def, oleada, app);
    let txt;
    if (disp === 'app') txt = t('hud.soloApp');
    else if (disp === 'oleada') txt = t('hud.oleada', { n: w.def.oleada });
    else txt = `${w.cargador}/${w.reserva === Infinity ? '∞' : w.reserva}`;
    const k = `${disp}|${i === cur}|${txt}`;
    if (s.k === k) continue;
    s.k = k;
    s.small.textContent = txt;
    s.b.classList.toggle('activa', i === cur);
    s.b.classList.toggle('bloqueada', disp !== 'ok');
    s.b.classList.toggle('app', disp === 'app');
    s.lock.hidden = disp === 'ok';
    const estado = disp === 'ok' ? txt : (disp === 'app' ? t('hud.armaEnApp') : t('hud.armaEnOleada', { n: w.def.oleada }));
    s.b.setAttribute('aria-label', t('hud.armaAria', { arma: w.def.nombre, estado }));
  }
}

export function hudMunicion(w) {
  set('armaNombre', el.armaNombre, w.def.nombre);
  set('cargador', el.cargador, String(w.cargador));
  set('reserva', el.reserva, `/ ${w.reserva === Infinity ? '∞' : w.reserva}`);
  const bajo = w.cargador <= Math.ceil(w.def.cargador * 0.25);
  if (ult.bajo !== bajo) { ult.bajo = bajo; el.cargador.classList.toggle('bajo', bajo); }
}

let tAviso = 0, tBanner = 0, tAlerta = 0, tGlobal = 0;
export function hudAviso(txt, ms) {
  el.aviso.textContent = txt;
  el.aviso.classList.add('ver');
  clearTimeout(tAviso);
  tAviso = setTimeout(() => el.aviso.classList.remove('ver'), ms || 2600);
}
export function avisoGlobal(txt, ms) {
  if (!el) return;
  el.global.textContent = txt;
  el.global.classList.add('ver');
  clearTimeout(tGlobal);
  tGlobal = setTimeout(() => el.global.classList.remove('ver'), ms || 3200);
}
export function hudBanner(titulo, sub, ms) {
  el.bannerT.textContent = titulo;
  el.bannerS.textContent = sub || '';
  el.banner.classList.add('ver');
  clearTimeout(tBanner);
  tBanner = setTimeout(() => el.banner.classList.remove('ver'), ms || 2000);
}
export function hudAlerta(txt) {
  el.alerta.textContent = txt;
  el.alerta.classList.remove('ver');
  void el.alerta.offsetWidth;
  el.alerta.classList.add('ver');
  clearTimeout(tAlerta);
  tAlerta = setTimeout(() => el.alerta.classList.remove('ver'), 2600);
}
export function hudDolor(v) {
  const o = Math.max(0, Math.min(1, v));
  const r = Math.round(o * 100) / 100;
  if (ult.dolor === r) return;
  ult.dolor = r;
  el.dolor.style.opacity = String(r);
}
export function hudCaido(on) { if (ult.caido !== on) { ult.caido = on; el.caido.hidden = !on; } }

export function hudCoop(on) {
  el.comp.hidden = !on; el.equipo.hidden = !on; el.ayuda.hidden = !on;
}
export function hudCompanero(p, equipo) {
  set('compNombre', el.compNombre, p.nombre || t('hud.companero'));
  const v = Math.max(0, Math.min(100, Math.round(p.hp || 0)));
  if (ult.compV !== v) { ult.compV = v; el.compVida.style.transform = `scaleX(${v / 100})`; }
  set('compBajas', el.compBajas, t('hud.compBajas', { n: p.kills || 0, arma: p.arma || '' }));
  const est = !p.conectado ? 'hud.compSinConexion' : (p.caido ? 'hud.compCaido' : (p.lento ? 'hud.compLento' : 'hud.compEnLinea'));
  set('compEstado', el.compEstado, t(est));
  const cls = !p.conectado ? 'comp-punto off' : (p.lento ? 'comp-punto mal' : 'comp-punto');
  if (ult.compCls !== cls) { ult.compCls = cls; el.compPunto.className = cls; }
  const cc = !!p.caido;
  if (ult.compC !== cc) { ult.compC = cc; el.comp.classList.toggle('caido', cc); }
  set('equipo', el.equipo, t('hud.equipo', { n: equipo }));
}

export function mostrarHud(on) { el.hud.hidden = !on; }
export function resetHud() { for (const k in ult) delete ult[k]; for (const s of el.slots) s.k = ''; }
