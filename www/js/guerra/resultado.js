// El final de una partida de Guerra, dentro de la pantalla de siempre (#pFin): quién ganó, el marcador, lo mejor que
// hiciste, tu rango y, a veces, una tarjeta de la tienda debajo de «Revancha». Baja aparte, con guerra/teatro.js; si no
// llega, queda la tabla de siempre. Los datos salen de versus.js (resumen).
import { t, onLang } from '../i18n.js';
import { insignia, nombreRango } from '../modos/rango.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let caja = null, venta = null, ultimo = null, estilosListos = false;

function estilos() {
  if (estilosListos) return; estilosListos = true;
  const s = document.createElement('style'); s.id = 'fgEstilos';
  s.textContent = `
#pFin.fin-guerra{align-items:flex-end;padding:0;background:none}
#pFin.fin-guerra .tarjeta{width:100%;max-width:560px;max-height:min(66vh,640px);border:0;border-top:3px solid var(--fg,#ffb52e);border-radius:0;background:linear-gradient(rgba(9,11,12,.80),rgba(9,11,12,.95) 90px);padding:12px 18px calc(16px + var(--sa-b,0px));gap:9px}
#pFin.fin-guerra .tarjeta>*{flex-shrink:0}
.fin-guerra .fg-cab{order:-9;display:grid;gap:2px}
.fin-guerra .fg-cab b{font:900 clamp(38px,12.5vw,60px)/.95 "sans-serif-condensed","Roboto Condensed","Arial Narrow",system-ui,sans-serif;letter-spacing:.01em;text-transform:uppercase;color:var(--fg,#ffb52e)}
.fin-guerra #finTitulo{order:-8;font-size:15px;font-weight:700;margin:0;color:#f1ebdd}
.fin-guerra .fg-marcador{order:-7;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px}
.fin-guerra .fg-marcador span{font-size:15px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fin-guerra .fg-marcador span:first-child{text-align:right}.fin-guerra .fg-marcador span:last-child{text-align:left}
.fin-guerra .fg-marcador i{font:900 34px/1 "sans-serif-condensed","Roboto Condensed",system-ui,sans-serif;font-style:normal;color:#fff;font-variant-numeric:tabular-nums}
.fin-guerra .fg-medallas{order:-6;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0;padding:0;list-style:none}
.fin-guerra .fg-medallas li{padding:8px 4px 7px;background:rgba(255,255,255,.06);border-bottom:2px solid var(--fg,#ffb52e);display:grid;gap:1px}
.fin-guerra .fg-medallas b{font:900 22px/1 "sans-serif-condensed","Roboto Condensed",system-ui,sans-serif;color:#fff}
.fin-guerra .fg-medallas small{font-size:12px;line-height:1.2;color:#cfd3d1}
.fin-guerra .fg-escala{order:-6;display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin:0;padding:0;list-style:none}
.fin-guerra .fg-escala li{display:grid;gap:1px;padding:5px 1px 4px;background:rgba(255,255,255,.05);border-bottom:2px solid rgba(255,255,255,.18);min-width:0;opacity:.62}
.fin-guerra .fg-escala li.ok{opacity:1;border-color:#ffb52e}.fin-guerra .fg-escala li.este{opacity:1;background:rgba(255,255,255,.13)}
.fin-guerra .fg-escala b{font-size:11px;font-weight:800;color:#f1ebdd;overflow:hidden;text-overflow:clip;white-space:nowrap}
.fin-guerra .fg-escala span{font-size:11px;line-height:1.1;color:#ffb52e;letter-spacing:0}.fin-guerra .fg-escala i{font-style:normal;color:rgba(255,255,255,.22)}
.fin-guerra .fg-dice{order:-6;font-size:15px;font-weight:700;color:#f1ebdd;margin:0}
.fin-guerra .fg-rango{order:-5;display:grid;grid-template-columns:44px 1fr;gap:10px;align-items:center;text-align:left}
.fin-guerra .fg-rango canvas{width:44px;height:44px}
.fin-guerra .fg-rango p{display:flex;justify-content:space-between;gap:8px;font-size:14px;color:#f1ebdd}
.fin-guerra .fg-rango p b{color:#ffb52e;white-space:nowrap}
.fin-guerra .fg-barra{height:7px;margin-top:5px;background:rgba(255,255,255,.14);overflow:hidden}
.fin-guerra .fg-barra i{display:block;height:100%;background:#ffb52e;transition:width .9s cubic-bezier(.2,.7,.2,1) .5s}
.fin-guerra .fg-sube{order:-5;color:#ffb52e;font-weight:800}
.fin-guerra #mdTabla{order:-4}
.fin-guerra #mdRevancha{order:-3}.fin-guerra #btnOtraVez{order:-2}.fin-guerra #btnInvitarFin{order:-1}
.fin-guerra .fg-venta{order:0;display:grid;grid-template-columns:92px 1fr 40px;gap:10px;align-items:center;text-align:left;margin-top:6px;padding:8px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.14)}
.fin-guerra .fg-venta canvas,.fin-guerra .fg-venta img{width:92px;height:92px;object-fit:cover;background:#101314}
.fin-guerra .fg-venta p{font-size:14px;line-height:1.3;color:#e9ecea}
.fin-guerra .fg-venta .btn{min-height:44px;margin-top:6px;width:100%}
.fin-guerra .fg-no{align-self:start;width:44px;height:44px;margin:-6px -6px 0 0;border:0;background:none;color:#cfd3d1;font-size:18px}
.fin-guerra #crecFin{order:1}.fin-guerra #btnMenuFin{order:2}
.fin-guerra .crec-titulo-sec,.fin-guerra .crec-tabla{display:none}
@media (orientation:landscape) and (max-height:560px){#pFin.fin-guerra{align-items:stretch;justify-content:flex-end}#pFin.fin-guerra .tarjeta{width:min(54vw,520px);max-height:100vh;border-top:0;border-left:3px solid var(--fg,#ffb52e);padding-right:calc(18px + var(--sa-r,0px))}}
@media (prefers-reduced-motion:reduce){.fin-guerra .fg-barra i{transition:none}}`;
  document.head.appendChild(s);
}

/** Lo mejor de la partida, en tres datos: [{ n, txt }]. h: Duelo.hechos; yo: mi fila de la tabla. */
export function medallas(h, yo) {
  const l = [], punt = h.tiros >= 5 ? Math.round(100 * Math.min(1, h.aciertos / h.tiros)) : 0;
  if (yo && yo.frags > 0 && yo.muertes === 0) l.push({ n: '0', txt: t('fg.sinCaer') });
  if (h.racha >= 2) l.push({ n: String(h.racha), txt: t('fg.racha') });
  if (h.cabezas > 0) l.push({ n: String(h.cabezas), txt: t(h.cabezas > 1 ? 'fg.cabezas' : 'fg.cabeza1') });
  if (punt >= 30) l.push({ n: punt + ' %', txt: t('fg.punteria') });
  if (h.lejos >= 6) l.push({ n: Math.round(h.lejos) + ' m', txt: t('fg.lejos') });
  l.push({ n: String(Math.round(h.dano)), txt: t('fg.dano') });
  return l.slice(0, 3);
}

// Contra la máquina: los seis rivales, las estrellas de cada uno y qué sigue.
function escala(m) {
  if (!m) return '';
  const est = (n) => '★'.repeat(n) + '<i>' + '★'.repeat(3 - n) + '</i>';
  const dice = m.gano ? t(m.vuelta ? 'maq.otraVuelta' : m.todo ? 'maq.todos' : 'maq.sigue', { rival: m.sigue ? t('maq.' + m.sigue.id) : '', n: m.v + 2 }) : t('maq.' + m.rival.id + '.c');
  return `<ol class="fg-escala">${m.estrellas.map((e, i) => `<li class="${i === m.n ? 'este' : ''}${e ? ' ok' : ''}"><b>${esc(t('maq.' + IDS[i]))}</b><span aria-label="${e} / 3">${est(e)}</span></li>`).join('')}</ol><p class="fg-dice">${esc(dice)}</p>`;
}
const IDS = ['tiza', 'cobre', 'grillo', 'muralla', 'aguja', 'norte'];

function pintarRango(r) {
  if (!r) return '';
  const a = r.ahora, sube = a.n > r.antes.n;
  return (sube ? `<p class="fg-sube" role="status">${esc(t('fg.sube', { rango: nombreRango(a.n) }))}</p>` : '') +
    `<div class="fg-rango"><canvas width="132" height="132" aria-hidden="true"></canvas><div><p><span>${esc(nombreRango(a.n))}${a.a ? ` · ${a.x} / ${a.a}` : ''}</span><b>+${r.sumo}</b></p>` +
    `<div class="fg-barra" role="progressbar" aria-label="${esc(t('fg.rango'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(a.k * 100)}"><i style="width:${Math.round((sube ? 0 : r.antes.k) * 100)}%"></i></div></div></div>`;
}

/**
 * Pinta el resultado. st: resumen de versus.js. o: { oferta: null | { titulo, precio, imagen | sello }, ver(), noGracias() }.
 */
export function pintar(st, o = {}) {
  const pan = $('pFin'), tar = pan && pan.querySelector ? pan.querySelector('.tarjeta') : null;
  if (!tar) return;
  estilos(); ultimo = [st, o];
  const normal = ['ultimo', 'limite', 'tiempo'].includes(st.razon);
  pan.classList.toggle('fin-guerra', normal);
  if (!caja) { caja = document.createElement('div'); caja.id = 'fgResultado'; caja.style.display = 'contents'; tar.insertBefore(caja, tar.firstChild); }
  if (venta) { venta.remove(); venta = null; }
  caja.innerHTML = '';
  if (!normal) return;
  const gano = !!(st.sello && st.sello.mio), empate = !st.sello, yo = st.tabla.find((x) => x.id === st.yo), otro = st.tabla.length === 2 ? st.tabla.find((x) => x.id !== st.yo) : null;
  pan.style.setProperty('--fg', gano ? '#ffb52e' : empate ? '#e8e2d2' : '#ff6a5c');
  let h = `<div class="fg-cab"><b>${esc(t(gano ? 'fg.victoria' : empate ? 'vs.empate' : 'fg.derrota'))}</b></div>`;
  if (otro && yo) h += `<div class="fg-marcador" role="img" aria-label="${esc(`${yo.nombre} ${yo.frags}, ${otro.nombre} ${otro.frags}`)}"><span>${esc(yo.nombre)}</span><i>${yo.frags} – ${otro.frags}</i><span>${esc(otro.nombre)}</span></div>`;
  if (st.hechos) h += `<ul class="fg-medallas">${medallas(st.hechos, yo).map((m) => `<li><b>${esc(m.n)}</b><small>${esc(m.txt)}</small></li>`).join('')}</ul>`;
  h += escala(st.maquina);
  h += pintarRango(st.rango);
  caja.innerHTML = h;
  const cv = caja.querySelector('.fg-rango canvas'), c = cv && cv.getContext ? cv.getContext('2d') : null;
  if (c) insignia(c, st.rango.ahora.n, 66, 66, 62);
  const barra = caja.querySelector('.fg-barra i');
  if (barra) setTimeout(() => { barra.style.width = Math.round(st.rango.ahora.k * 100) + '%'; }, 1000);
  // en un duelo el marcador ya dice lo de la tabla: queda la serie y la penitencia
  const tabla = $('mdTabla'), filas = tabla && tabla.querySelector ? tabla.querySelector('table') : null; if (filas) filas.hidden = !!otro;
  if (o.oferta) pintarVenta(tar, o);
}

function pintarVenta(tar, o) {
  const f = o.oferta;
  venta = document.createElement('div'); venta.className = 'fg-venta'; venta.id = 'fgVenta';
  venta.innerHTML = (f.imagen ? `<img src="${esc(f.imagen)}" alt="" width="92" height="92">` : '<canvas width="276" height="276" aria-hidden="true"></canvas>') +
    `<div><p>${esc(f.titulo)}</p><button type="button" class="btn secundario" data-fg="ver">${esc(t('fg.ver', { precio: f.precio }))}</button></div>` +
    `<button type="button" class="fg-no" data-fg="no" aria-label="${esc(t('fg.ahoraNo'))}">✕</button>`;
  tar.appendChild(venta);
  if (f.sello) import('../modos/sello.js').then((m) => { const cv = venta && venta.querySelector('canvas'), c = cv && cv.getContext('2d'); if (c) m.dibujar(c, 276, 276, 1.5, { id: f.sello, nombre: f.nombre, mio: false }); }).catch(() => {});
  venta.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-fg]') : null; if (!b) return;
    if (b.dataset.fg === 'ver') o.ver(f); else { o.noGracias(f); if (venta) { venta.remove(); venta = null; } }
  });
}
/** Otra pantalla final (Zombis, reto…): se quita lo de Guerra. */
export function limpiar() { const p = $('pFin'); if (p) p.classList.remove('fin-guerra'); if (caja) caja.innerHTML = ''; if (venta) { venta.remove(); venta = null; } ultimo = null; }
onLang(() => { if (ultimo) pintar(...ultimo); });
