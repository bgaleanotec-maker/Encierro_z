// Selector de modos en la pantalla de título: una tarjeta grande por modo registrado (modos/registro.js),
// con su descripción de una línea y sus botones ("Solo", "Con amigos", "Mismo cuarto"…). Un toque = a jugar.
// Aquí se registran Zombis y Guerra; Polígono lo registra su propio módulo (se carga aparte, si existe).
// El último modo usado queda resaltado (botón principal), para repetir con un toque.
// Orden (Brian, 22 dic): Guerra es la línea principal y va primero; Zombis va segundo. Quien entra por
// primera vez ve Guerra "A distancia" (duelo por enlace) como botón principal: propuesta de la estrategia,
// sin aprobar aún por Brian. "Mismo cuarto" sigue a un toque.
import { registrarModo, listarModos, botonesDe, alCambiar } from './modos/registro.js';
import { t, onLang } from './i18n.js';

const CLAVE = 'sv.modo.v1';
let ctxBase = null;     // lo da screens.js: { jugarSolo, crearSala, prepararSensores, conTutorial, antesDeJugar, mostrar, ... }
let caja = null;
const PRIMERA_VEZ = { id: 'guerra', con: 'remoto' }; // botón principal la primera vez (ver arriba)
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
  botones: [{ id: 'cuarto', key: 'sel.cuarto' }, { id: 'remoto', key: 'sel.remoto' }, { id: 'reto', key: 'sel.reto' }],
  iniciar(ctx) {
    if (ctx.con === 'reto') { ctx.ui.retar(); return; } // el duelo que espera (reto.js)
    ctx.ui.crearSala(ctx.con === 'cuarto' ? { modo: 'cuarto' } : { modo: 'guerra', lugar: 'remoto' });
  },
});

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
    h += `<div class="ms-modo${def.id === u.id ? ' ult' : ''}" data-modo="${esc(def.id)}">` +
      `<div class="ms-txt"><b>${esc(t(def.nombreKey))}</b><small>${esc(t(def.descKey))}</small>` +
      (lock && lock.texto ? `<em class="ms-lock">${esc(lock.texto)}</em>` : '') + '</div><div class="ms-bts">';
    for (const b of botonesDe(def)) {
      const prim = def.id === u.id && b.id === u.con;
      const lb = !lock && candado ? candado(def, b.id) : null; // solo este botón pide el Pase (crear sala)
      h += `<button type="button" class="btn ${prim ? 'primario' : 'secundario'}" data-modo="${esc(def.id)}" data-con="${esc(b.id)}">${esc(t(b.key))}${lb && lb.texto ? `<em class="ms-lock ms-lock-b">${esc(lb.texto)}</em>` : ''}</button>`;
    }
    h += '</div></div>';
  }
  return h;
}

function pintar() {
  if (!caja) return;
  caja.innerHTML = html();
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
onLang(() => { if (caja) { caja.setAttribute('aria-label', t('sel.titulo')); pintar(); } });

let estilosPuestos = false;
function estilos() {
  if (estilosPuestos) return;
  estilosPuestos = true;
  const st = document.createElement('style');
  st.id = 'msEstilos';
  st.textContent = `
.ms-lista{display:grid;gap:8px;width:100%;max-width:440px}
.ms-modo{display:grid;grid-template-columns:1fr;gap:8px;padding:12px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:rgba(10,12,14,.55);text-align:left}
.ms-modo.ult{border-color:var(--primario,#c8102e)}
.ms-txt{display:grid;gap:2px}
.ms-txt b{font:800 20px/1.1 system-ui,sans-serif;letter-spacing:.02em}
.ms-txt small{font-size:13px;opacity:.8}
.ms-lock{font-style:normal;font-size:12px;color:#ffcf4a}
.ms-bts .btn{flex-direction:column;gap:2px}
.ms-lock-b{font-weight:600}
.ms-bts{display:flex;flex-wrap:wrap;gap:8px}
.ms-bts .btn{flex:1 1 40%;min-height:46px;margin:0}
@media (orientation:landscape) and (max-height:500px){.ms-lista{grid-template-columns:repeat(auto-fit,minmax(200px,1fr));max-width:none}.ms-modo{padding:8px}.ms-txt b{font-size:17px}}
`;
  (document.head || document.body).appendChild(st);
}
