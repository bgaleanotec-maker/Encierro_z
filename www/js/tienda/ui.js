// Pantalla de la tienda y botón del menú. Crea sus propios elementos (no cambia index.html).
// Nunca se abre sola ni durante una partida: la abre el jugador.
import { tt, tiempo, fecha } from './textos.js';
import { hayPintor, PALETAS } from './aspectos.js';
import { onLang } from '../i18n.js';

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

const CSS = `
.td{position:fixed;inset:0;z-index:15;display:flex;justify-content:center;background:rgba(4,5,6,.82);color:var(--texto,#f2f1ec)}
.td[hidden],.td [hidden]{display:none!important}
.td-hoja{width:min(560px,100%);display:flex;flex-direction:column;background:#0f1215;max-height:100%}
.td-cab{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:calc(10px + var(--sa-t,0px)) 10px 10px 20px;border-bottom:1px solid var(--borde,rgba(255,255,255,.12))}
.td-cab h2{margin:0;font-size:22px;font-weight:900}
.td-x{width:48px;height:48px;border:0;border-radius:12px;background:none;color:inherit;font-size:26px;line-height:1;cursor:pointer}
.td-cuerpo{overflow:auto;padding:14px 20px calc(24px + var(--sa-b,0px));display:grid;gap:12px;touch-action:pan-y;align-content:start}
.td-sim{margin:0;padding:9px 12px;border-radius:10px;border:1px dashed #ffcf4a;color:#ffcf4a;font-size:14px;line-height:1.35}
.td-msj{margin:0;padding:11px 14px;border-radius:10px;background:rgba(255,255,255,.1);font-size:15px;line-height:1.35}
.td-msj.ok{background:rgba(70,196,106,.2)}.td-msj.mal{background:rgba(255,59,48,.22)}
.td-msj:empty{display:none}
.td-est h3,.td-item h3{margin:0;font-size:17px;font-weight:800;line-height:1.25}
.td-est p,.td-item p,.td-nota{margin:3px 0 0;font-size:14px;line-height:1.4;color:rgba(242,241,236,.76)}
.td-barra{height:6px;border-radius:3px;background:rgba(255,255,255,.14);margin:9px 0 2px;overflow:hidden}
.td-barra i{display:block;height:100%;background:var(--ok,#46c46a);border-radius:3px}
.td-barra.poco i{background:#ffcf4a}
.td-sec{margin:10px 0 0;font-size:15px;font-weight:800;color:rgba(242,241,236,.76)}
.td-item{display:grid;grid-template-columns:1fr auto;gap:4px 14px;align-items:center;padding:14px;border:1px solid var(--borde,rgba(255,255,255,.12));border-radius:14px;background:rgba(255,255,255,.04)}
.td-item.pase{border-color:var(--primario,#c8102e);background:rgba(200,16,46,.16)}
.td-item.pase h3{font-size:20px}
.td-item .btn{min-height:48px;min-width:104px;padding:10px 14px;font-size:15px;white-space:nowrap}
.td-item.pase .btn{grid-column:1/-1;margin-top:8px;font-size:18px}
.td-item .td-est2{color:var(--ok,#46c46a);font-weight:700}
.td-muestra{display:inline-flex;gap:4px;margin-top:7px}.td-muestra i{width:20px;height:12px;border-radius:3px;border:1px solid rgba(255,255,255,.25)}
.td-pie{display:grid;gap:8px;justify-items:start;margin-top:4px}
.td-pie .btn{min-height:48px;padding:10px 14px;font-size:15px}
.td-dlg{position:absolute;inset:0;display:grid;place-items:end center;background:rgba(0,0,0,.6)}
.td-dlg>div{width:min(560px,100%);background:#fff;color:#1c1c1e;padding:20px 20px calc(20px + var(--sa-b,0px));border-radius:18px 18px 0 0;display:grid;gap:9px}
.td-dlg h3{margin:0;font-size:19px}.td-dlg p{margin:0 0 6px;font-size:15px;line-height:1.4}
.td-dlg button{min-height:48px;border-radius:12px;border:1px solid #c9c9ce;background:#fff;color:#1c1c1e;font:inherit;font-weight:700;font-size:15px;cursor:pointer}
.td-dlg button.si{background:#1c1c1e;color:#fff;border-color:#1c1c1e}
.td button:focus-visible{outline:3px solid #fff;outline-offset:2px}.td-dlg button:focus-visible{outline-color:#0a63d6}
.td-menu{display:flex;flex-direction:column;gap:2px;width:100%}
.td-menu small{font-size:13px;font-weight:600;opacity:.82}
.td-menu.poco small{color:#ffcf4a;opacity:1}`;

let T = null, raiz = null, cuerpo = null, msj = { txt: '', clase: '' }, foco = null, pulso = 0, alCerrar = null;
let boton = null, conHistoria = false;

const n = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };

function estilos() {
  if (document.getElementById('tdEstilos')) return;
  const s = document.createElement('style');
  s.id = 'tdEstilos'; s.textContent = CSS;
  document.head.appendChild(s);
}

export function nombre(p) {
  if (p.tipo === 'pase') return tt('pase', { n: p.meses });
  if (p.da.municionIlimitada) return tt('municion', { h: p.horas });
  if (p.partidas) return tt('kit');
  return tt(p.id);
}
function detalle(p) {
  if (p.tipo === 'pase') return `${tt('paseX')} ${tt('pasePago')}`;
  if (p.da.municionIlimitada) return tt('municionX', { h: p.horas });
  if (p.partidas) return tt('kitX', { g: p.da.granadas, b: p.da.botiquines, v: p.da.vidas });
  return '';
}

// ------------------------------------------------------------------ pintar
function htmlEstado(e) {
  const c = T.cfg.prueba, caja = (t, x, extra = '') => `<div class="td-est"><h3>${esc(t)}</h3>${extra}${x.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
  if (e.pase.activo) return caja(tt('paseActivo'), [e.pase.vence ? tt(e.pase.aprox ? 'paseVenceAprox' : 'paseVence', { fecha: fecha(e.pase.vence) }) : tt('paseSinFecha')]);
  if (e.prueba.estado === 'sin_empezar') return caja(tt('prueba'), [tt('pruebaSin', { dias: c.dias }), tt('pruebaLuego')]);
  if (e.prueba.estado === 'activa') {
    const pct = Math.max(2, Math.round(100 * e.prueba.queda / (c.dias * 864e5)));
    return caja(tt('prueba'), [tt('pruebaQueda', { tiempo: tiempo(e.prueba.queda) }), tt('pruebaLuego')], `<div class="td-barra${e.prueba.pocoTiempo ? ' poco' : ''}"><i style="width:${pct}%"></i></div>`);
  }
  return caja(tt('pruebaFin'), [tt('pruebaFinX')]);
}

function htmlBoton(p, e) {
  const b = (acc, txt, clase, extra = '') => `<button type="button" class="btn ${clase}" data-acc="${acc}" data-id="${esc(p.id)}"${extra}>${esc(txt)}</button>`;
  const compra = (txt) => {
    if (!p.precio) return b('comprar', tt('sinPrecio'), 'secundario', ' disabled');
    return b('comprar', txt, p.tipo === 'pase' ? 'primario' : 'secundario', ` aria-label="${esc(tt('comprarAria', { producto: nombre(p), precio: p.precio }))}"${e.ocupado || !p.vendible ? ' disabled' : ''}`);
  };
  if (p.tipo === 'pase') return compra(e.pase.activo ? `${tt('extender')} · ${p.precio}` : `${tt('comprar')} · ${p.precio}`);
  if (p.tipo === 'permanente' && p.loTiene) return p.puesto ? b('quitar', tt('quitar'), 'secundario') : b('poner', tt('poner'), 'secundario');
  if (p.tipo === 'consumible' && p.loTiene) return p.partidas && p.enUso ? b('noUsar', tt('guardarKit'), 'secundario') : b('usar', tt(p.partidas ? 'usarKit' : 'activar'), 'primario');
  return compra(p.precio);
}
function htmlItem(p, e) {
  let est = '';
  if (p.enUso) est = p.partidas ? tt('kitActivo') : tt('activo', { tiempo: tiempo(p.hasta - Date.now()) });
  else if (p.tipo === 'consumible' && p.loTiene) est = tt('listo');
  else if (p.puesto && p.loTiene) est = tt('puesto');
  const pal = p.da.aspecto && PALETAS[p.da.aspecto.nombre];
  const muestra = pal ? `<span class="td-muestra" aria-hidden="true">${Object.values(pal).slice(0, 4).map((c) => `<i style="background:rgb(${c.join(',')})"></i>`).join('')}</span>` : '';
  const d = detalle(p);
  return `<div class="td-item ${p.tipo}"><div><h3>${esc(nombre(p))}</h3>${d ? `<p>${esc(d)}</p>` : ''}${muestra}${est ? `<p class="td-est2">${esc(est)}</p>` : ''}</div>${htmlBoton(p, e)}</div>`;
}

export function pintar() {
  pintarBoton();
  if (!raiz || raiz.hidden) return;
  const e = T.estado(), l = T.productos();
  const activo = document.activeElement, clave = activo && activo.dataset ? `${activo.dataset.acc}|${activo.dataset.id || ''}` : '';
  const y = cuerpo.scrollTop;
  raiz.querySelector('h2').textContent = tt('tienda');
  raiz.querySelector('.td-x').setAttribute('aria-label', tt('cerrar'));
  let h = e.simulado ? `<p class="td-sim">${esc(tt('simulada'))}</p>` : '';
  h += htmlEstado(e);
  if (!e.abierta || (l.length && l.every((p) => !p.precio))) {
    h += `<p class="td-msj mal">${esc(tt('sinTienda'))}</p><button type="button" class="btn secundario" data-acc="reintentar">${esc(tt('reintentar'))}</button>`;
  }
  const de = (t) => l.filter((p) => p.tipo === t);
  h += de('pase').map((p) => htmlItem(p, e)).join('');
  if (de('consumible').length) h += `<h3 class="td-sec">${esc(tt('paquetes'))}</h3>` + de('consumible').map((p) => htmlItem(p, e)).join('');
  if (hayPintor() && de('permanente').length) h += `<h3 class="td-sec">${esc(tt('aspectos'))}. ${esc(tt('aspectosX'))}</h3>` + de('permanente').map((p) => htmlItem(p, e)).join('');
  h += `<div class="td-pie"><p class="td-nota">${esc(tt('guerra'))}</p>${e.abierta ? `<button type="button" class="btn secundario" data-acc="restaurar">${esc(tt('restaurar'))}</button>` : ''}</div>`;
  cuerpo.innerHTML = h;
  cuerpo.scrollTop = y;
  if (clave) { const q = Array.from(cuerpo.querySelectorAll('[data-acc]')).find((x) => `${x.dataset.acc}|${x.dataset.id || ''}` === clave); if (q) q.focus({ preventScroll: true }); }
  const m = raiz.querySelector('[role=status]');
  m.className = `td-msj ${msj.clase}`; m.textContent = msj.txt;
}
function decir(txt, clase = '') { msj = { txt, clase }; pintar(); }

// ------------------------------------------------------------------ acciones
async function accion(acc, id) {
  const p = T.productos().find((x) => x.id === id);
  if (acc === 'comprar') {
    decir(tt('comprando'));
    const r = await T.comprar(id);
    if (r.ok) decir(tt(`ok_${p.tipo}`), 'ok');
    else decir(tt(`r_${r.razon}`) === `r_${r.razon}` ? tt('r_error') : tt(`r_${r.razon}`), ['cancelado', 'pendiente', 'por-comprobar', 'ya-lo-tienes', 'no-completada'].includes(r.razon) ? '' : 'mal');
  } else if (acc === 'usar') { await T.usar(id); decir(''); }
  else if (acc === 'noUsar') { T.noUsar(id); decir(''); }
  else if (acc === 'poner') { T.ponerAspecto(p.da.aspecto.arma, id); decir(''); }
  else if (acc === 'quitar') { T.ponerAspecto(p.da.aspecto.arma, ''); decir(''); }
  else if (acc === 'reintentar') { decir(tt('comprando')); await T.reintentar(); decir(''); }
  else if (acc === 'restaurar') {
    const r = await T.sincronizar();
    if (!r.ok) decir(tt('r_sin-conexion'), 'mal');
    else if (r.recuperadas) decir(tt('ok_restaurar', { n: r.recuperadas }), 'ok');
    else decir(tt(r.pendientes ? 'pend_restaurar' : 'nada_restaurar'));
  }
}

function crear() {
  estilos();
  raiz = n(`<section class="td" id="pTienda" role="dialog" aria-modal="true" aria-labelledby="tdTit" hidden><div class="td-hoja">
    <header class="td-cab"><h2 id="tdTit"></h2><button type="button" class="td-x" data-acc="cerrar">×</button></header>
    <p class="td-msj" role="status" style="margin:12px 20px 0"></p><div class="td-cuerpo"></div></div></section>`);
  document.body.appendChild(raiz);
  cuerpo = raiz.querySelector('.td-cuerpo');
  raiz.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-acc]');
    if (!b || b.disabled) return;
    if (b.dataset.acc === 'cerrar') cerrar(); else accion(b.dataset.acc, b.dataset.id);
  });
  window.addEventListener('popstate', () => { if (!raiz.hidden && conHistoria) { conHistoria = false; cerrar(); } });
  raiz.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') { ev.stopPropagation(); cerrar(); }
    if (ev.key !== 'Tab') return;
    const zona = raiz.querySelector('.td-dlg') || raiz;
    const f = Array.from(zona.querySelectorAll('button:not([disabled])'));
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (ev.shiftKey && i <= 0) { ev.preventDefault(); f[f.length - 1].focus(); } else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
  });
}

/** Abre la tienda. Durante una partida no abre. fin() se llama al cerrar. */
export function abrir(fin) {
  if (!T || T.estado().enPartida) return false;
  if (!raiz) crear();
  foco = document.activeElement; alCerrar = typeof fin === 'function' ? fin : null;
  msj = { txt: '', clase: '' };
  raiz.hidden = false; cuerpo.scrollTop = 0;
  // El botón Atrás de Android cierra la tienda en vez de sacar al jugador de la app.
  try { history.pushState({ tienda: 1 }, ''); conHistoria = true; } catch (e) { conHistoria = false; }
  pintar();
  raiz.querySelector('.td-x').focus({ preventScroll: true });
  clearInterval(pulso); pulso = setInterval(pintar, 30e3);
  return true;
}
export function cerrar() {
  if (!raiz || raiz.hidden) return;
  const dlg = raiz.querySelector('.td-dlg');
  if (dlg) dlg.querySelector('[data-r=cancelar]').click();
  raiz.hidden = true; clearInterval(pulso);
  if (conHistoria) { conHistoria = false; history.back(); }
  if (foco && foco.focus) foco.focus({ preventScroll: true });
  const f = alCerrar; alCerrar = null;
  if (f) f();
}

// ------------------------------------------------------------------ botón del menú
/** Botón "Tienda" con el tiempo de prueba. Se agrega al final de contenedor o antes de "antesDe". */
export function montarBoton(contenedor, antesDe) {
  if (!contenedor || boton) return;
  estilos();
  boton = n('<button type="button" id="btnTienda" class="btn secundario td-menu"><span></span><small></small></button>');
  contenedor.insertBefore(boton, antesDe || null);
  boton.addEventListener('click', () => abrir());
  setInterval(pintarBoton, 60e3);
  pintarBoton();
}
function pintarBoton() {
  if (!boton) return;
  const e = T.estado(), p = e.prueba;
  boton.querySelector('span').textContent = tt('tienda');
  boton.querySelector('small').textContent = e.pase.activo ? tt('barraPase')
    : p.estado === 'activa' ? tt('barraPrueba', { tiempo: tiempo(p.queda) })
      : p.estado === 'sin_empezar' ? tt('barraSin', { dias: T.cfg.prueba.dias }) : tt('barraFin');
  boton.classList.toggle('poco', !e.pase.activo && p.pocoTiempo);
}

/** Diálogo de la compra simulada. Devuelve 'comprar' | 'pendiente' | 'rechazar' | 'cancelar'. */
export function preguntarSimulado(p, precio) {
  return new Promise((listo) => {
    const d = n(`<div class="td-dlg" role="alertdialog" aria-labelledby="tdS"><div><h3 id="tdS">${esc(tt('simTitulo'))}</h3><p>${esc(tt('simTexto', { producto: nombre(p), precio }))}</p>
      <button type="button" class="si" data-r="comprar">${esc(tt('simComprar'))}</button><button type="button" data-r="pendiente">${esc(tt('simPendiente'))}</button>
      <button type="button" data-r="rechazar">${esc(tt('simRechazar'))}</button><button type="button" data-r="cancelar">${esc(tt('simCancelar'))}</button></div></div>`);
    const fin = (r) => { d.remove(); listo(r); };
    d.addEventListener('click', (ev) => { const b = ev.target.closest('[data-r]'); if (b) fin(b.dataset.r); else if (ev.target === d) fin('cancelar'); });
    d.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); fin('cancelar'); } });
    raiz.appendChild(d);
    d.querySelector('.si').focus();
  });
}

export function conectarUI(tienda) { T = tienda; T.alCambiar(pintar); onLang(pintar); }
