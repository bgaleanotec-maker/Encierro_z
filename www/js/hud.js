// HUD en DOM. Solo toca el DOM cuando un valor cambia.
import { WEAPONS, disponibilidad } from './weapons.js';
import { t } from './i18n.js';
import { nivel as nivelArma, progreso as progresoArma } from './armas-niveles.js';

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
    disparar: $('btnDisparar'), aumento: $('btnAumento'),
    ayuda: $('btnAyuda'), global: $('avisoGlobal'),
    vidasIco: $('vidasIco'), heridasIco: $('heridasIco'), feed: $('killFeed'),
    reap: $('reaparicion'), reapT: $('reapTitulo'), reapS: $('reapSub'), reapV: $('reapVidas'), observar: $('btnObservar'),
    vendar: $('btnVendar'), botiquin: $('btnBotiquin'), granada: $('btnGranada'), bengala: $('btnBengala'),
    vendasN: $('vendasN'), botiquinesN: $('botiquinesN'), granadasN: $('granadasN'), bengalasN: $('bengalasN'),
  };
  el.slots = [];
  for (let i = 0; i < WEAPONS.length; i++) {
    const w = WEAPONS[i];
    const b = document.createElement('button');
    b.className = 'arma';
    b.dataset.i = String(i);
    b.setAttribute('aria-label', w.nombre);
    b.innerHTML = `<svg viewBox="0 0 40 20" aria-hidden="true"><path d="${w.icono}"/></svg><small></small><i class="candado" hidden></i><b class="nv"></b><span class="xp"><i></i></span>`;
    el.barra.appendChild(b);
    el.slots.push({ b, small: b.querySelector('small'), lock: b.querySelector('.candado'), nv: b.querySelector('.nv'), xp: b.querySelector('.xp'), k: '' });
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
  el.vidaRelleno.classList.toggle('poca', v < max * 0.3);
}

export function hudPuntos(p, mult) {
  set('puntos', el.puntos, String(p));
  set('combo', el.combo, mult > 1 ? `x${mult.toFixed(1).replace('.0', '')}` : '');
}

export function hudOleada(n, quedan) {
  set('oleada', el.oleada, t('hud.oleada', { n }));
  set('quedan', el.quedan, quedan === 1 ? t('hud.queda1') : t('hud.quedan', { n: quedan }));
}

/** armas: ids que deja usar el modo (las demás no se muestran), o nada si se pueden todas. */
export function hudArmas(inv, cur, oleada, app, libre, armas) {
  for (let i = 0; i < inv.length; i++) {
    const w = inv[i], s = el.slots[i], fuera = !!armas && !armas.includes(w.def.id);
    if (!!s.b.hidden !== fuera) s.b.hidden = fuera;
    if (fuera) continue;
    const disp = disponibilidad(w.def, oleada, app);
    let txt;
    if (disp === 'app') txt = t('hud.soloApp');
    else if (disp === 'pase') txt = t('hud.conPase');
    else if (disp === 'oleada') txt = t('hud.oleada', { n: w.def.oleada });
    else if (libre) txt = '∞';
    else txt = `${w.cargador}/${w.reserva === Infinity ? '∞' : w.reserva}`;
    const nv = nivelArma(w.def.id), xp = Math.round(progresoArma(w.def.id) * 20) / 20; // nivel del arma (armas-niveles.js)
    const k = `${disp}|${i === cur}|${txt}|${nv}|${xp}`;
    if (s.k === k) continue;
    s.k = k;
    s.small.textContent = txt;
    if (s.nv) { s.nv.textContent = nv ? t('niveles.corto', { n: nv }) : ''; s.xp.style.setProperty('--xp', String(xp)); }
    s.b.classList.toggle('activa', i === cur);
    s.b.classList.toggle('bloqueada', disp !== 'ok');
    s.b.classList.toggle('app', disp === 'app');
    s.lock.hidden = disp === 'ok';
    const estado = disp === 'ok' ? txt : (disp === 'app' ? t('hud.armaEnApp') : disp === 'pase' ? t('hud.armaConPase') : t('hud.armaEnOleada', { n: w.def.oleada }));
    s.b.setAttribute('aria-label', t('hud.armaAria', { arma: w.def.nombre, estado }));
  }
}

/** libre: munición ilimitada de la tienda (ni cargador ni reserva). */
export function hudMunicion(w, libre) {
  set('armaNombre', el.armaNombre, w.def.nombre);
  set('cargador', el.cargador, libre ? '∞' : String(w.cargador));
  set('reserva', el.reserva, libre ? '' : `/ ${w.reserva === Infinity ? '∞' : w.reserva}`);
  const bajo = !libre && w.cargador <= Math.ceil(w.def.cargador * 0.25);
  if (ult.bajo !== bajo) { ult.bajo = bajo; el.cargador.classList.toggle('bajo', bajo); el.disparar.classList.toggle('poca', bajo); }
  // las balas van alrededor de DISPARAR: un trazo por bala
  const tot = libre ? 1 : w.def.cargador, k = `${tot}|${libre ? 1 : w.cargador}`;
  if (ult.anillo !== k) { ult.anillo = k; el.disparar.style.setProperty('--tot', String(tot)); el.disparar.style.setProperty('--bal', String(libre ? 1 : w.cargador / tot)); }
}

/** Mirando por el visor (mira.js) la pantalla queda limpia. aum: aumentos puestos (0 = no está mirando). */
export function hudMira(aum) {
  if (!el || ult.mira === aum) return;
  if (!ult.mira !== !aum && document.body) document.body.classList.toggle('en-mira', !!aum);
  ult.mira = aum; if (aum) el.aumento.textContent = aum + '×';
}

function clase(c, on) { if (typeof document !== 'undefined' && document.body && document.body.classList) document.body.classList.toggle(c, on); }
/** Infección: soy zombi. Se quitan armas, granadas y vendas, y DISPARAR pasa a ATACAR. */
export function hudZombi(on) {
  if (!el || !!ult.zombi === !!on) return;
  ult.zombi = !!on; clase('soy-zombi', !!on);
  const s = el.disparar.querySelector('small'); if (s) s.textContent = t(on ? 'inf.atacar' : 'hud.disparar');
}
/** Modos sin granadas ni bengalas (el duelo que espera). */
export function hudSinGranadas(on) { clase('sin-granadas', !!on); }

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
export function resetHud() { const z = ult.zombi; for (const k in ult) delete ult[k]; ult.zombi = z; for (const s of el.slots) s.k = ''; }

// ------------------------------------------------------------ vidas, heridas y equipo
function corazones(n, max) {
  let h = '';
  for (let i = 0; i < max; i++) h += `<i class="${i < n ? '' : 'vacia'}"></i>`;
  return h;
}
// Silueta con las partes heridas en rojo (brazos, piernas) y una gota si sangra.
function silueta(c) {
  return `<svg viewBox="0 0 18 24" aria-hidden="true"><circle class="p" cx="9" cy="3" r="2.6"/>` +
    `<rect class="p" x="6" y="6.2" width="6" height="8" rx="1.5"/>` +
    `<path class="p${c.brazo ? ' on' : ''}" d="M5.2 6.6 2 13.5l1.6.7 2.9-5.6zM12.8 6.6 16 13.5l-1.6.7-2.9-5.6z"/>` +
    `<path class="p${c.pierna ? ' on' : ''}" d="M6.2 14.6h2.5L8.2 23H6zM9.3 14.6h2.5L12 23H9.8z"/></svg>`;
}

/** c: estado de combate.js (vidas, vidasMax, ilimitadas, brazo, pierna, sangrado). */
export function hudVidas(c) {
  if (!el) return;
  const kv = c.ilimitadas ? 'x' : `${c.vidas}/${c.vidasMax}`;
  if (ult.vidas !== kv) {
    ult.vidas = kv;
    el.vidasIco.classList.toggle('ilimitadas', !!c.ilimitadas);
    el.vidasIco.innerHTML = c.ilimitadas ? '' : corazones(c.vidas, c.vidasMax);
    el.vidasIco.setAttribute('aria-label', c.ilimitadas ? t('hud.vidas') : t('hud.vidasAria', { n: c.vidas, max: c.vidasMax }));
  }
  const kh = `${c.brazo | 0}${c.pierna | 0}${c.sangrado | 0}`;
  if (ult.heridas !== kh) {
    ult.heridas = kh;
    const hay = c.brazo || c.pierna || c.sangrado;
    el.heridasIco.innerHTML = hay ? silueta(c) + (c.sangrado ? '<i class="gota"></i>' : '') : '';
    const lista = [];
    if (c.sangrado) lista.push(t('herida.nombre.sangrado'));
    if (c.brazo) lista.push(t('herida.nombre.brazo'));
    if (c.pierna) lista.push(t('herida.nombre.pierna'));
    el.heridasIco.setAttribute('aria-label', lista.join(', '));
  }
}

function cuenta(btn, num, key, n, activo) {
  const k = `${n}|${activo ? 1 : 0}`;
  if (ult[key] === k) return;
  ult[key] = k;
  num.textContent = String(n);
  btn.classList.toggle('vacio', n <= 0);
  btn.classList.toggle('activo', !!activo);
}
/** Contadores de vendas, botiquines, granadas y bengalas. */
export function hudEquipo(c, inv, granadaEnMano) {
  if (!el) return;
  cuenta(el.vendar, el.vendasN, 'vendas', c.vendas, c.curando === 'venda');
  cuenta(el.botiquin, el.botiquinesN, 'botiq', c.botiquines, c.curando === 'botiquin');
  cuenta(el.granada, el.granadasN, 'gran', inv.granadas, granadaEnMano);
  cuenta(el.bengala, el.bengalasN, 'beng', inv.bengalas, false);
}

/** Aviso grande al caer: título, texto y vidas que quedan. Con titulo null se oculta. */
export function hudReaparicion(titulo, sub, vidas, vidasMax, observar) {
  if (!el) return;
  if (titulo === null) {
    if (ult.reap !== '') { ult.reap = ''; el.reap.hidden = true; el.observar.hidden = true; }
    return;
  }
  const k = `${titulo}|${sub}|${vidas}|${vidasMax}|${observar ? 1 : 0}`;
  if (ult.reap === k) return;
  ult.reap = k;
  el.reapT.textContent = titulo;
  el.reapS.textContent = sub || '';
  el.reapV.innerHTML = vidasMax > 0 ? corazones(vidas, vidasMax) : '';
  el.observar.hidden = !observar;
  el.reap.hidden = false;
}

// Registro de bajas: las últimas 4, cada una se va a los 6 s.
const feed = [];
/** a: quien eliminó ('' = zombis/caída), b: eliminado, arma: texto corto, yo: me incluye. */
export function hudFeed(a, b, arma, yo, colorA, colorB) {
  if (!el || !el.feed) return;
  const li = document.createElement('li');
  if (yo && li.classList) li.classList.add('yo');
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  li.innerHTML = (a ? `<b style="color:${colorA || '#fff'}">${esc(a)}</b>` : '') +
    `<small>${esc(arma)}</small><b style="color:${colorB || '#fff'}">${esc(b)}</b>`;
  if (el.feed.firstChild !== undefined && el.feed.insertBefore) el.feed.insertBefore(li, el.feed.firstChild);
  else el.feed.appendChild(li);
  feed.unshift({ li, txt: `${a} ${arma} ${b}` });
  while (feed.length > 4) { const v = feed.pop(); if (v.li.remove) v.li.remove(); }
  setTimeout(() => { if (li.classList) li.classList.add('sale'); }, 5500);
  setTimeout(() => { const i = feed.findIndex((f) => f.li === li); if (i >= 0) feed.splice(i, 1); if (li.remove) li.remove(); }, 6100);
}
/** Para pruebas: textos del registro de bajas. */
export function feedTextos() { return feed.map((f) => f.txt); }
export function limpiarFeed() { while (feed.length) { const v = feed.pop(); if (v.li.remove) v.li.remove(); } }
