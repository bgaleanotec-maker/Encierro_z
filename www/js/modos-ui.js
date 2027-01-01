// Selector de modos en la pantalla de título: una tarjeta grande por modo registrado (modos/registro.js),
// con su descripción de una línea y sus botones ("Solo", "Con amigos", "Mismo cuarto"…). Un toque = a jugar.
// Aquí se registran Zombis y Guerra; Polígono lo registra su propio módulo (se carga aparte, si existe).
// El último modo usado queda resaltado (botón principal), para repetir con un toque.
// Orden (Brian, 22 dic): Guerra es la línea principal y va primero; Zombis va segundo. Quien entra por
// primera vez ve Guerra "Contra la máquina" como botón principal: se juega de una, sin esperar a nadie. Invitar a alguien
// ("A distancia", "Mismo cuarto") sigue a un toque, y se ofrece otra vez al terminar cada duelo.
import { registrarModo, listarModos, botonesDe, alCambiar } from './modos/registro.js';
import { t, onLang } from './i18n.js';
import * as Esc from './escenarios.js';

const CLAVE = 'sv.modo.v1';
let ctxBase = null;     // lo da screens.js: { jugarSolo, crearSala, prepararSensores, conTutorial, antesDeJugar, mostrar, ... }
let caja = null;
const PRIMERA_VEZ = { id: 'guerra', con: 'maquina' }; // botón principal la primera vez (ver arriba)
export const evento = { linea: null, tocar: null }; // fin de semana de Guerra (carrera/): linea() -> html, tocar()
let candado = null;     // opcional (prueba gratis / tienda): fn(def, con) -> null | { texto, alTocar() }

registrarModo({
  id: 'zombis', nombreKey: 'modo.zombis.nombre', descKey: 'modo.zombis.desc', orden: 20,
  multijugador: true, gratisSiempre: true,
  iniciar(ctx) {
    if (ctx.con === 'amigos') ctx.ui.crearSala({ modo: 'zonas' });
    else ctx.ui.jugarSolo();
  },
});
registrarModo({
  id: 'guerra', nombreKey: 'modo.guerra.nombre', descKey: 'modo.guerra.desc', orden: 10,
  multijugador: true, gratisSiempre: false, // igual que cuenta.js (modosGratis): tras la prueba, con Pase
  botones: [{ id: 'maquina', key: 'sel.maquina', sub: lineaMaquina }, { id: 'remoto', key: 'sel.remoto' }, { id: 'cuarto', key: 'sel.cuarto' }, { id: 'reto', key: 'sel.reto' }],
  iniciar(ctx) {
    if (ctx.con === 'maquina') { ctx.ui.maquina(); return; }
    if (ctx.con === 'reto') { ctx.ui.retar(); return; } // el duelo que espera (reto.js)
    ctx.ui.crearSala(ctx.con === 'cuarto' ? { modo: 'cuarto' } : { modo: 'guerra', lugar: 'remoto' });
  },
});

// Contra la máquina: con qué rival se va, sin bajar el módulo (modos/maquina.js) solo para decirlo.
function lineaMaquina() {
  try {
    const o = JSON.parse(localStorage.getItem('sv.maquina.v1') || 'null'); if (!o || !(o.n > 0 || o.v > 0)) return '';
    const n = Math.min(5, o.n | 0); return t('maq.linea', { n: n + 1, total: 6, rival: t('maq.' + ['tiza', 'cobre', 'grillo', 'muralla', 'aguja', 'norte'][n]) });
  } catch (e) { return ''; }
}

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function ultimo() {
  try { const o = JSON.parse(localStorage.getItem(CLAVE) || 'null'); if (o && o.id) return o; } catch (e) { /* nada */ }
  return { ...PRIMERA_VEZ };
}
function guardarUltimo(id, con) { try { localStorage.setItem(CLAVE, JSON.stringify({ id, con })); } catch (e) { /* nada */ } }

/** Candado opcional (lo pone la prueba gratis / tienda). fn(def, con) -> null | { texto, alTocar() } */
export function ponerCandado(fn) { candado = typeof fn === 'function' ? fn : null; pintar(); }

/** Arranca un modo como si se tocara su botón (también para pruebas). Devuelve false si no existe. */
export function jugar(id, con) {
  const def = listarModos().find((m) => m.id === id);
  if (!def || !ctxBase) return false;
  const b = botonesDe(def);
  const boton = b.find((x) => x.id === con) || b[0];
  const c = candado ? candado(def, boton.id) : null;
  if (c && c.alTocar) { c.alTocar(); return true; }
  guardarUltimo(def.id, boton.id);
  def.iniciar({ modo: def.id, con: boton.id, ui: ctxBase });
  pintar();
  return true;
}

/** HTML del selector (exportado para pruebas). */
export function html() {
  const u = ultimo();
  // Dato viejo o de un modo que ya no existe: se resalta el de la primera vez (siempre hay un botón principal).
  const du = listarModos().find((m) => m.id === u.id);
  if (!du) { u.id = PRIMERA_VEZ.id; u.con = PRIMERA_VEZ.con; } else if (!botonesDe(du).some((b) => b.id === u.con)) u.con = botonesDe(du)[0].id;
  let h = '';
  for (const def of listarModos()) {
    const lock = candado ? candado(def, null) : null;
    const bts = botonesDe(def), mini = bts.length === 1;
    h += `<div class="ms-modo${def.id === u.id ? ' ult' : ''}${mini ? ' ms-mini' : ''}" data-modo="${esc(def.id)}">` +
      `<div class="ms-txt"><b>${esc(t(def.nombreKey))}</b><small>${esc(t(def.descKey))}</small>` +
      (lock && lock.texto ? `<em class="ms-lock">${esc(lock.texto)}</em>` : '') + '</div><div class="ms-bts">';
    for (const b of botonesDe(def)) {
      const prim = def.id === u.id && b.id === u.con;
      const lb = !lock && candado ? candado(def, b.id) : null; // solo este botón pide el Pase (crear sala)
      h += `<button type="button" class="btn ${prim ? 'primario' : 'secundario'}" data-modo="${esc(def.id)}" data-con="${esc(b.id)}">${esc(t(b.key))}${lb && lb.texto ? `<em class="ms-lock ms-lock-b">${esc(lb.texto)}</em>` : b.sub && b.sub() ? `<small class="ms-sub">${esc(b.sub())}</small>` : ''}</button>`;
    }
    h += '</div>';
    if (def.id === 'zombis') h += htmlEscenario();
    if (def.id === 'guerra' && evento.linea) h += evento.linea();
    h += '</div>';
  }
  return h;
}

// Zombis: el escenario va dentro de su tarjeta, en una línea que se abre (antes eran cinco tarjetas sueltas debajo
// de todo, y en un celular de pie empujaban Zombis y Guerra fuera de la pantalla).
let escAbierto = false;
function htmlEscenario() {
  let id = 'casa', color = '#9ad', nombre = '';
  try { id = Esc.idActual(); color = (Esc.ESCENARIOS[id] || {}).color || color; nombre = t('esc.' + id); } catch (e) { /* pruebas sin escenarios */ }
  return `<button type="button" class="ms-esc" data-escabre aria-expanded="${escAbierto}" aria-controls="escenarios">` +
    `<span>${esc(t('esc.titulo'))}</span><b><i style="background:${esc(color)}"></i>${esc(nombre)}</b><em>${esc(t('sel.cambiar'))}</em></button><div class="ms-escaja"></div>`;
}

/** Crea la sala de Guerra a distancia con unas reglas puestas. */
export function crearGuerra(reglas) { if (!ctxBase) return; guardarUltimo('guerra', 'remoto'); ctxBase.crearSala({ modo: 'guerra', lugar: 'remoto', reglas: 'todos', ...reglas }); pintar(); }
export function repintar() { pintar(); }
function pintar() {
  if (!caja) return;
  const lista = typeof document !== 'undefined' && document.getElementById ? document.getElementById('escenarios') : null;
  if (lista && lista.parentNode && lista.remove && caja.contains && caja.contains(lista)) lista.remove(); // se guarda: escenarios-ui la sigue usando
  caja.innerHTML = html();
  const hueco = caja.querySelector ? caja.querySelector('.ms-escaja') : null;
  if (lista && hueco && hueco.appendChild) { hueco.appendChild(lista); lista.hidden = !escAbierto; }
}

/**
 * Pone el selector en la pantalla de título. ui: funciones de screens.js (ver contrato en registro.js).
 * Oculta los botones viejos "Jugar solo" / "Jugar con alguien" (siguen existiendo para las pruebas y como respaldo).
 */
export function iniciar(ui) {
  ctxBase = ui;
  if (typeof document === 'undefined') return;
  estilos();
  const acciones = document.querySelector('.titulo-acciones');
  if (!caja) {
    caja = document.createElement('div');
    caja.id = 'modosSel';
    caja.className = 'ms-lista';
    caja.setAttribute('role', 'group');
    caja.setAttribute('aria-label', t('sel.titulo'));
    const ref = document.getElementById('escenarios');
    if (ref && ref.before) ref.before(caja);
    else if (acciones) acciones.appendChild(caja);
    caja.addEventListener('click', (e) => {
      const ab = e.target && e.target.closest ? e.target.closest('[data-escabre]') : null;
      if (ab) { escAbierto = !escAbierto; pintar(); return; }
      if (e.target && e.target.closest && e.target.closest('[data-esc]')) { escAbierto = false; setTimeout(pintar, 0); return; } // eligió: se cierra
      if (evento.tocar && e.target && e.target.closest && e.target.closest('[data-evento]')) { evento.tocar(); return; }
      const b = e.target && e.target.closest ? e.target.closest('button[data-modo]') : null;
      if (b) jugar(b.getAttribute('data-modo'), b.getAttribute('data-con'));
    });
  }
  for (const id of ['btnSolo', 'btnCoop']) { const b = document.getElementById(id); if (b) b.hidden = true; }
  pintar();
  // Polígono (otro módulo): si existe, se registra solo al cargarse
  import('./modos/poligono.js').catch(() => {});
}

alCambiar(() => pintar());
try { Esc.alCambiar(() => pintar()); } catch (e) { /* pruebas */ }
onLang(() => { if (caja) { caja.setAttribute('aria-label', t('sel.titulo')); pintar(); } });

let estilosPuestos = false;
function estilos() {
  if (estilosPuestos) return;
  estilosPuestos = true;
  const st = document.createElement('style');
  st.id = 'msEstilos';
  st.textContent = `
.ms-lista{display:grid;gap:10px;width:100%;max-width:440px}
.ms-modo{display:grid;grid-template-columns:1fr;gap:10px;padding:14px;border-radius:16px;border:1px solid rgba(255,255,255,.16);background:rgba(10,12,14,.62);text-align:left;min-width:0}
.ms-modo.ult{border-color:var(--primario,#c8102e);box-shadow:0 0 0 1px var(--primario,#c8102e) inset}
.ms-txt{display:grid;gap:3px;min-width:0}
.ms-txt b{font:900 24px/1.05 system-ui,sans-serif;letter-spacing:.03em;text-transform:uppercase}
.ms-txt small{font-size:14px;line-height:1.3;opacity:.82}
.ms-lock{font-style:normal;font-size:12px;color:#ffcf4a}
.ms-bts .btn{flex-direction:column;gap:2px}
.ms-lock-b{font-weight:600}
.ms-sub{font-size:13px;font-weight:600;opacity:.85;line-height:1.1}
.ms-bts{display:flex;flex-wrap:wrap;gap:8px}
.ms-bts .btn{flex:1 1 40%;min-height:52px;margin:0;font-size:16px;white-space:nowrap;padding-left:8px;padding-right:8px}
${'' /* Polígono y lo que tenga un solo botón: una fila baja, para que Guerra y Zombis queden a la vista */}.ms-modo.ms-mini{grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;padding:10px 12px}
.ms-mini .ms-txt b{font-size:17px;text-transform:none;letter-spacing:.01em}
.ms-mini .ms-txt small{font-size:13px}
.ms-mini .ms-bts .btn{min-height:44px;flex:none;padding:0 18px;font-size:15px}
.ms-esc{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;padding:8px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:inherit;font:inherit;text-align:left;cursor:pointer;touch-action:pan-y}
.ms-esc span{font-size:13px;opacity:.75}
.ms-esc b{flex:1;display:flex;align-items:center;gap:7px;font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ms-esc b i{width:9px;height:9px;border-radius:50%;flex:none}
.ms-esc em{font-style:normal;font-size:13px;font-weight:700;color:#ffcf4a}
.ms-esc[aria-expanded="true"] em{opacity:.6}
.ms-escaja:empty{display:none}
.ms-escaja .esc-lista{margin:8px 0 0}
@media (orientation:landscape) and (max-height:500px){.ms-lista{grid-template-columns:repeat(auto-fit,minmax(200px,1fr));max-width:none}.ms-modo{padding:8px}.ms-txt b{font-size:18px}.ms-bts .btn{min-height:44px;font-size:15px}}
`;
  (document.head || document.body).appendChild(st);
}
