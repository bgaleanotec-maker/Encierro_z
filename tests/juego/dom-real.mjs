// DOM de mentira pero con árbol de verdad, para las pruebas hostiles y de interfaz (dom.mjs es más simple: cualquier
// id "existe"). Lee www/index.html, entiende innerHTML, selectores, eventos que suben, hidden heredado y formularios.
// Trae reloj virtual (setTimeout, setInterval, performance.now, Date.now y requestAnimationFrame: nada espera de
// verdad), azar con semilla, y un lienzo que no pinta pero lanza los mismos errores que un navegador
// (radio negativo, degradado con NaN, color inválido) y anota coordenadas que no son números.
import { readFileSync } from 'node:fs';

export const RAIZ = new URL('../../', import.meta.url).pathname;
export const errores = [];
const VACIAS = new Set(['br', 'hr', 'img', 'input', 'link', 'meta', 'path', 'rect', 'circle', 'source']);

// ------------------------------------------------------------ azar con semilla
export function azar(semilla) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------ reloj virtual
export const reloj = { t: 1000, base: Date.UTC(2026, 11, 22, 15), tareas: new Map(), sig: 1, raf: [] };
function poner(f, ms, cada) { const id = reloj.sig++; reloj.tareas.set(id, { f, en: reloj.t + Math.max(0, +ms || 0), cada: cada ? Math.max(1, +ms || 1) : 0 }); return asa(id); }
function asa(id) { return { id, unref() { return this; }, ref() { return this; }, [Symbol.toPrimitive]() { return id; } }; }
function quitar(h) { if (h != null) reloj.tareas.delete(+h); }
/** Temporizadores vivos: { sueltos, intervalos }. */
export function temporizadores() { let s = 0, i = 0; for (const x of reloj.tareas.values()) if (x.cada) i++; else s++; return { sueltos: s, intervalos: i }; }
/** Avanza ms: corre temporizadores en orden y un cuadro del juego cada cuadroMs. */
export async function avanzar(ms, cuadroMs = 1000 / 60) {
  const fin = reloj.t + ms;
  while (reloj.t < fin - 1e-6) {
    const prox = Math.min(fin, reloj.t + cuadroMs);
    for (;;) {
      let m = null, mid = 0;
      for (const [id, x] of reloj.tareas) if (x.en <= prox && (!m || x.en < m.en)) { m = x; mid = id; }
      if (!m) break;
      reloj.t = Math.max(reloj.t, m.en);
      if (m.cada) m.en += m.cada; else reloj.tareas.delete(mid);
      intentar(m.f);
    }
    reloj.t = prox;
    const r = reloj.raf; reloj.raf = [];
    for (const f of r) intentar(() => f(reloj.t));
    await null; await null; await null;
  }
}
function intentar(f) { try { return f(); } catch (e) { errores.push(e); } }

// ------------------------------------------------------------ selectores
function partes(sel) { // compuesto: tag#id.clase[attr=v]:not(...)
  const o = { tag: '', cond: [] };
  let s = sel.trim(), m;
  if ((m = /^[a-zA-Z][\w-]*|^\*/.exec(s))) { o.tag = m[0] === '*' ? '' : m[0].toLowerCase(); s = s.slice(m[0].length); }
  while (s) {
    if ((m = /^#([\w-]+)/.exec(s))) { const v = m[1]; o.cond.push((e) => e.id === v); }
    else if ((m = /^\.([\w-]+)/.exec(s))) { const v = m[1]; o.cond.push((e) => e.classList.contains(v)); }
    else if ((m = /^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]/.exec(s))) { const k = m[1], v = m[2]; o.cond.push((e) => (v === undefined ? e.hasAttribute(k) : e.getAttribute(k) === v)); }
    else if ((m = /^:not\(((?:[^()]|\([^()]*\))*)\)/.exec(s))) { const l = m[1].split(',').map(compilar); o.cond.push((e) => !l.some((x) => x(e))); }
    else if ((m = /^:is\(((?:[^()]|\([^()]*\))*)\)/.exec(s))) { const l = m[1].split(',').map(compilar); o.cond.push((e) => l.some((x) => x(e))); }
    else if ((m = /^:has\(((?:[^()]|\([^()]*\))*)\)/.exec(s))) { const q = m[1]; o.cond.push((e) => !!e.querySelector(q)); }
    else if ((m = /^:(disabled|checked|empty|first-child|last-child|focus|active|focus-visible|hover)/.exec(s))) {
      const k = m[1];
      o.cond.push((e) => (k === 'disabled' ? !!e.disabled : k === 'checked' ? !!e.checked : k === 'empty' ? !e.childNodes.length
        : k === 'first-child' ? !!e.parentNode && e.parentNode.children[0] === e : k === 'last-child' ? !!e.parentNode && e.parentNode.children.at(-1) === e
          : k === 'focus' ? globalThis.document.activeElement === e : false));
    } else if ((m = /^::?[\w-]+(\([^)]*\))?/.exec(s))) { o.cond.push(() => false); } // pseudoelementos y lo que no se entiende: no aplica
    else throw new Error('selector no entendido: ' + sel);
    s = s.slice(m[0].length);
  }
  return o;
}
const cacheSel = new Map();
export function compilar(sel) {
  let f = cacheSel.get(sel);
  if (f) return f;
  const alt = sel.split(/,(?![^(]*\))/).map((uno) => {
    const toks = uno.trim().replace(/\s*>\s*/g, ' > ').split(/\s+(?![^[]*\])(?![^(]*\))/);
    const cad = [];
    let hijo = false;
    for (const t of toks) { if (t === '>') { hijo = true; continue; } cad.push({ p: partes(t), hijo }); hijo = false; }
    return cad;
  });
  const cumple = (e, p) => (!p.tag || e.localName === p.tag) && p.cond.every((c) => c(e));
  const sube = (e, cad, i) => {
    if (!cumple(e, cad[i].p)) return false;
    if (i === 0) return true;
    let a = e.parentNode;
    if (cad[i].hijo) return !!a && a.nodeType === 1 && sube(a, cad, i - 1);
    for (; a && a.nodeType === 1; a = a.parentNode) if (sube(a, cad, i - 1)) return true;
    return false;
  };
  f = (e) => alt.some((cad) => sube(e, cad, cad.length - 1));
  cacheSel.set(sel, f);
  return f;
}

// ------------------------------------------------------------ eventos
export const cuentaOyentes = { n: 0 };
class Emisor {
  constructor() { this._oy = {}; }
  addEventListener(t, f, o) {
    if (typeof f !== 'function') return;
    const cap = o === true || !!(o && o.capture), l = this._oy[t] = this._oy[t] || [];
    if (l.some((x) => x.f === f && x.cap === cap)) return;
    l.push({ f, cap, once: !!(o && o.once) }); cuentaOyentes.n++;
  }
  removeEventListener(t, f, o) {
    const cap = o === true || !!(o && o.capture), l = this._oy[t] || [];
    const i = l.findIndex((x) => x.f === f && x.cap === cap);
    if (i >= 0) { l.splice(i, 1); cuentaOyentes.n--; }
  }
  _llamar(ev, cap) {
    for (const x of (this._oy[ev.type] || []).slice()) {
      if (cap !== undefined && x.cap !== cap) continue;
      if (x.once) this.removeEventListener(ev.type, x.f, x.cap);
      intentar(() => x.f.call(this, ev));
      if (ev._alto) return;
    }
    if (cap !== true && typeof this['on' + ev.type] === 'function') intentar(() => this['on' + ev.type](ev));
  }
}
export function evento(type, datos) {
  return Object.assign({
    type, bubbles: true, cancelable: true, defaultPrevented: false, _alto: false, _parar: false,
    pointerId: 1, pointerType: 'touch', clientX: 0, clientY: 0, repeat: false, code: '', key: '', timeStamp: reloj.t,
    preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this._parar = true; }, stopImmediatePropagation() { this._parar = this._alto = true; },
  }, datos || {});
}
/** Despacha como el navegador: captura de arriba abajo y burbuja de abajo arriba, hasta window. */
export function despachar(el, type, datos) {
  const ev = evento(type, datos);
  ev.target = el;
  const ruta = [];
  for (let n = el; n; n = n.parentNode) ruta.push(n);
  if (el !== globalThis) ruta.push(ventana);
  for (let i = ruta.length - 1; i >= 0 && !ev._parar; i--) { ev.currentTarget = ruta[i]; ruta[i]._llamar(ev, true); }
  for (let i = 0; i < ruta.length && !ev._parar; i++) { ev.currentTarget = ruta[i]; ruta[i]._llamar(ev, false); if (!ev.bubbles) break; }
  return ev;
}
const ventana = new Emisor();
export { ventana };

// ------------------------------------------------------------ árbol
class Texto { constructor(s) { this.nodeType = 3; this.data = String(s); this.parentNode = null; } get textContent() { return this.data; } set textContent(v) { this.data = String(v); } remove() { sacar(this); } }
function sacar(n) { const p = n.parentNode; if (p) { const i = p.childNodes.indexOf(n); if (i >= 0) p.childNodes.splice(i, 1); n.parentNode = null; } }
function estilo() { return { setProperty(k, v) { this[k] = String(v); }, getPropertyValue(k) { return this[k] || ''; }, removeProperty(k) { delete this[k]; } }; }

export class El extends Emisor {
  constructor(tag) {
    super();
    this.nodeType = 1; this.localName = String(tag).toLowerCase(); this.tagName = this.localName.toUpperCase();
    this.parentNode = null; this.childNodes = []; this.attrs = new Map(); this.style = estilo(); this._cl = new Set();
    this.offsetWidth = 10; this.offsetHeight = 10; this.scrollTop = 0;
    const yo = this;
    this.classList = {
      add: (...c) => { for (const x of c) yo._cl.add(x); }, remove: (...c) => { for (const x of c) yo._cl.delete(x); },
      toggle: (c, on) => { const v = on === undefined ? !yo._cl.has(c) : !!on; if (v) yo._cl.add(c); else yo._cl.delete(c); return v; },
      contains: (c) => yo._cl.has(c), toString: () => [...yo._cl].join(' '),
    };
    this.dataset = new Proxy({}, {
      get: (_, k) => { const v = yo.attrs.get('data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())); return v === undefined ? undefined : v; },
      set: (_, k, v) => { yo.attrs.set('data-' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase()), String(v)); return true; },
      has: (_, k) => yo.attrs.has('data-' + String(k)),
    });
  }
  get id() { return this.attrs.get('id') || ''; } set id(v) { this.attrs.set('id', String(v)); }
  get className() { return [...this._cl].join(' '); } set className(v) { this._cl.clear(); for (const c of String(v).split(/\s+/)) if (c) this._cl.add(c); }
  get hidden() { return this.attrs.has('hidden'); } set hidden(v) { if (v) this.attrs.set('hidden', ''); else this.attrs.delete('hidden'); }
  get disabled() { return this.attrs.has('disabled'); } set disabled(v) { if (v) this.attrs.set('disabled', ''); else this.attrs.delete('disabled'); }
  get type() { return this.attrs.get('type') || (this.localName === 'button' ? 'submit' : 'text'); } set type(v) { this.attrs.set('type', String(v)); }
  get href() { return this.attrs.get('href') || ''; } set href(v) { this.attrs.set('href', String(v)); }
  get name() { return this.attrs.get('name') || ''; }
  get open() { return this.attrs.has('open'); } set open(v) { if (v) this.attrs.set('open', ''); else this.attrs.delete('open'); }
  get checked() { return this._ck !== undefined ? this._ck : this.attrs.has('checked'); } set checked(v) { this._ck = !!v; }
  get value() {
    if (this._val !== undefined) return this._val;
    if (this.localName === 'select') { const o = this.querySelectorAll('option'); const s = o.find((x) => x.hasAttribute('selected')) || o[0]; return s ? s.value : ''; }
    return this.attrs.get('value') ?? (this.localName === 'option' ? this.textContent : '');
  }
  set value(v) { this._val = String(v); }
  setAttribute(k, v) { if (k === 'class') this.className = v; else if (k === 'style') this._estiloAttr = String(v); else this.attrs.set(k, String(v)); }
  getAttribute(k) { if (k === 'class') return this.className; return this.attrs.has(k) ? this.attrs.get(k) : null; }
  hasAttribute(k) { return k === 'class' ? this._cl.size > 0 : this.attrs.has(k); }
  removeAttribute(k) { if (k === 'class') this._cl.clear(); else this.attrs.delete(k); }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstChild() { return this.childNodes[0] || null; }
  get firstElementChild() { return this.children[0] || null; }
  get previousElementSibling() { const c = this.parentNode ? this.parentNode.children : []; return c[c.indexOf(this) - 1] || null; }
  get nextElementSibling() { const c = this.parentNode ? this.parentNode.children : []; return c[c.indexOf(this) + 1] || null; }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(v) { for (const n of this.childNodes) n.parentNode = null; this.childNodes = []; if (v !== '' && v != null) this.appendChild(new Texto(v)); }
  get innerHTML() { return this._html || ''; }
  set innerHTML(v) { for (const n of this.childNodes) n.parentNode = null; this.childNodes = []; this._html = String(v); analizar(this._html, this); }
  _meter(i, ns) { for (const n0 of ns) { const n = typeof n0 === 'string' ? new Texto(n0) : n0; sacar(n); n.parentNode = this; this.childNodes.splice(i++, 0, n); } }
  appendChild(n) { sacar(n); n.parentNode = this; this.childNodes.push(n); return n; }
  append(...ns) { this._meter(this.childNodes.length, ns); }
  insertBefore(n, ref) { sacar(n); const i = ref ? this.childNodes.indexOf(ref) : -1; this._meter(i < 0 ? this.childNodes.length : i, [n]); return n; }
  removeChild(n) { sacar(n); return n; }
  before(...ns) { const p = this.parentNode; if (p) for (const n of ns) { sacar(n); p._meter(p.childNodes.indexOf(this), [n]); } }
  after(...ns) { const p = this.parentNode; if (p) for (const n of ns.reverse()) { sacar(n); p._meter(p.childNodes.indexOf(this) + 1, [n]); } }
  remove() { sacar(this); }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  *_todos() { for (const c of this.childNodes) if (c.nodeType === 1) { yield c; yield* c._todos(); } }
  querySelectorAll(s) { const f = compilar(s), r = []; for (const e of this._todos()) if (f(e)) r.push(e); return r; }
  querySelector(s) { const f = compilar(s); for (const e of this._todos()) if (f(e)) return e; return null; }
  matches(s) { return compilar(s)(this); }
  closest(s) { const f = compilar(s); for (let e = this; e && e.nodeType === 1; e = e.parentNode) if (f(e)) return e; return null; }
  focus() { globalThis.document.activeElement = this; }
  blur() { if (globalThis.document.activeElement === this) globalThis.document.activeElement = globalThis.document.body; }
  select() {} scrollIntoView() {}
  setPointerCapture(id) { this._captura = id; } releasePointerCapture() { this._captura = null; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10 }; }
  dispatchEvent(ev) { return !despachar(this, ev.type, ev).defaultPrevented; }
  click() { activar(this); }
  getContext(tipo) { if (this.localName !== 'canvas' || tipo !== '2d') return null; return this._ctx || (this._ctx = contexto(this)); }
  toBlob(f) { f(null); } toDataURL() { return 'data:,'; }
  play() { return Promise.resolve(); } pause() {}
  /** ¿Se ve? (ni él ni sus antepasados están ocultos, y está en el documento) */
  get visible() { for (let e = this; e; e = e.parentNode) { if (e === globalThis.document) return true; if (e.hidden || (e._cl && e._cl.has('candado-oculto'))) return false; if (e.localName === 'details' && !e.open && e !== this && !(this.closest('summary'))) return false; } return false; }
}
// Comportamiento propio del navegador al hacer clic (casillas, etiquetas, detalles, formularios).
function activar(el) {
  if (el.closest('button') && el.closest('button').disabled) return null;
  const ev = despachar(el, 'click', {});
  if (ev.defaultPrevented) return ev;
  const inp = el.localName === 'input' ? el : null;
  const lab = el.closest('label');
  if (inp && inp.type === 'checkbox') { inp.checked = !inp.checked; despachar(inp, 'input'); despachar(inp, 'change'); }
  else if (inp && inp.type === 'radio') { if (!inp.checked) { inp.checked = true; despachar(inp, 'change'); } }
  else if (lab && !inp) { const x = lab.querySelector('input'); if (x) activar(x); }
  const sum = el.closest('summary');
  if (sum && sum.parentNode) sum.parentNode.open = !sum.parentNode.open;
  const b = el.closest('button'), form = b && b.type === 'submit' && b.closest('form');
  if (form) despachar(form, 'submit');
  return ev;
}

// ------------------------------------------------------------ HTML
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
const desc = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENT[m]);
export function analizar(html, raiz) {
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|[^<]+/gi;
  let act = raiz, m;
  while ((m = re.exec(html))) {
    if (m[2] === undefined) { if (m[0][0] !== '<') act.appendChild(new Texto(desc(m[0]))); continue; }
    const tag = m[2].toLowerCase();
    if (m[1]) { let n = act; while (n && n !== raiz && n.localName !== tag) n = n.parentNode; if (n && n !== raiz) act = n.parentNode; continue; }
    const e = nuevo(tag);
    const ra = /([^\s=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g; let a;
    while ((a = ra.exec(m[3] || ''))) e.setAttribute(a[1], desc(a[2] ?? a[3] ?? a[4] ?? ''));
    act.appendChild(e);
    if (tag === 'canvas') { e.width = +(e.getAttribute('width') || 300); e.height = +(e.getAttribute('height') || 150); }
    if (tag === 'script' || tag === 'style') { const fin = html.indexOf('</' + tag, re.lastIndex); e.appendChild(new Texto(html.slice(re.lastIndex, fin))); re.lastIndex = html.indexOf('>', fin) + 1; continue; }
    if (!m[4] && !VACIAS.has(tag)) act = e;
  }
}
function nuevo(tag) { const e = new El(tag); if (e.localName === 'canvas') { e.width = 300; e.height = 150; } return e; }

// ------------------------------------------------------------ lienzo que solo revisa
export const lienzo = { nan: new Map(), llamadas: 0 };
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\)|hsla?\([\d.,\s%deg]+\)|[a-z]+)$/i;
function anotar(que) { const s = (new Error().stack || '').split('\n').find((l) => /www\/js/.test(l)) || ''; const k = que + ' ' + s.trim().replace(/.*www\/js\//, ''); lienzo.nan.set(k, (lienzo.nan.get(k) || 0) + 1); }
function contexto(cv) {
  const pila = [];
  const grad = (n) => ({ addColorStop(o, c) { if (!(o >= 0 && o <= 1)) throw new Error('addColorStop fuera de 0..1: ' + o); if (!COLOR.test(c)) throw new Error('addColorStop color inválido: ' + c); }, n });
  const est = { canvas: cv, globalAlpha: 1, lineWidth: 1, font: '', fillStyle: '#000', strokeStyle: '#000' };
  const fijos = {
    save() { pila.push(1); }, restore() { pila.pop(); },
    measureText: (s) => ({ width: String(s).length * 7.5 }),
    createLinearGradient(...a) { if (!a.every(Number.isFinite)) throw new TypeError('createLinearGradient con ' + a); return grad(a); },
    createRadialGradient(...a) { if (!a.every(Number.isFinite)) throw new TypeError('createRadialGradient con ' + a); if (a[2] < 0 || a[5] < 0) throw new Error('createRadialGradient radio negativo: ' + a); return grad(a); },
    createPattern: () => ({}), getLineDash: () => [], setLineDash() {}, isPointInPath: () => false,
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(120), width: w, height: h }), putImageData() {},
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    arc(x, y, r, a, b) { if (![x, y, r, a, b].every(Number.isFinite)) anotar('arc'); else if (r < 0) throw new Error('arc radio negativo: ' + r); },
    ellipse(x, y, r, s, ...o) { if (![x, y, r, s, ...o].every((v) => typeof v === 'boolean' || Number.isFinite(v))) anotar('ellipse'); else if (r < 0 || s < 0) throw new Error('ellipse radio negativo: ' + r + ',' + s); },
    arcTo(x, y, z, w, r) { if (![x, y, z, w, r].every(Number.isFinite)) anotar('arcTo'); else if (r < 0) throw new Error('arcTo radio negativo: ' + r); },
    drawImage(im, ...a) { if (!im) throw new TypeError('drawImage sin imagen'); if (im.localName === 'canvas' && !(im.width > 0 && im.height > 0)) throw new Error('drawImage de lienzo vacío'); if (!a.every(Number.isFinite)) anotar('drawImage'); },
    fillText(s, x, y) { if (!Number.isFinite(x) || !Number.isFinite(y)) anotar('fillText'); if (/NaN|undefined|null|\[object/.test(String(s))) anotar('texto "' + s + '"'); },
  };
  fijos.strokeText = fijos.fillText;
  return new Proxy(est, {
    get(o, k) { if (k in fijos) { return fijos[k]; } if (k in o || typeof k === 'symbol') return o[k]; return (o[k] = (...a) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) { anotar(String(k)); break; } }); },
    set(o, k, v) { if ((k === 'globalAlpha' || k === 'lineWidth') && !Number.isFinite(v)) anotar(k); if ((k === 'fillStyle' || k === 'strokeStyle' || k === 'shadowColor') && typeof v === 'string' && !COLOR.test(v)) anotar(k + '=' + v); o[k] = v; return true; },
  });
}

// ------------------------------------------------------------ instalar
export const idsFaltantes = new Set();
/**
 * opts: W, H, url, nativo, storage: { clave: valor } | 'bloqueado' | 'lleno', semilla, leido (para saber qué se guardó).
 */
export function instalar(opts = {}) {
  const g = globalThis;
  const almacen = new Map(typeof opts.storage === 'object' ? Object.entries(opts.storage) : []);
  const caja = {
    getItem: (k) => (almacen.has(k) ? almacen.get(k) : null),
    setItem: (k, v) => { if (opts.storage === 'lleno') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } almacen.set(k, String(v)); },
    removeItem: (k) => almacen.delete(k), clear: () => almacen.clear(),
  };
  const bloquear = () => { const e = new Error('SecurityError: acceso denegado al almacenamiento'); e.name = 'SecurityError'; throw e; };
  for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(g, k, opts.storage === 'bloqueado' ? { get: bloquear, configurable: true } : { value: caja, configurable: true, writable: true });
  g.window = g; g.innerWidth = opts.W || 360; g.innerHeight = opts.H || 640; g.devicePixelRatio = 2;
  g.location = new URL(opts.url || 'http://localhost:8080/');
  g.history = { replaceState(a, b, u) { g.location = new URL(u, g.location.href); } };
  Object.defineProperty(g, 'navigator', { value: { vibrate: () => true, clipboard: { writeText: async () => {} }, userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile', language: opts.idioma || 'es-CO', languages: [opts.idioma || 'es-CO'], onLine: true, mediaDevices: opts.camara || undefined }, configurable: true });
  g.matchMedia = (q) => ({ matches: /coarse/.test(q), addEventListener() {}, addListener() {} });
  g.open = () => ({}); g.isSecureContext = true;
  // sin red en las pruebas: el puente de salas (CONFIG.servidor) no se llama de verdad; con el reloj virtual, el fetch de Node se rompe
  if (!g.__fetchReal) g.__fetchReal = g.fetch;
  g.fetch = opts.fetch || ((u, o) => (/^(https?|wss?):/i.test(String(u)) ? Promise.reject(new TypeError('sin red en las pruebas')) : g.__fetchReal(u, o)));
  if (!('__wsReal' in g)) g.__wsReal = g.WebSocket;
  g.WebSocket = opts.WebSocket; // ni el WebSocket de Node (usa sus propios relojes): sin él, la sala va directo como sin puente
  g.Capacitor = opts.nativo ? { isNativePlatform: () => true } : undefined;
  g.DeviceOrientationEvent = function () {};
  g.screen = { orientation: { angle: 0, addEventListener() {}, lock: () => Promise.reject(new Error('no')), unlock() {} } };
  g.addEventListener = (t, f, o) => ventana.addEventListener(t, f, o);
  g.removeEventListener = (t, f, o) => ventana.removeEventListener(t, f, o);
  // reloj virtual y azar
  g.setTimeout = (f, ms, ...a) => poner(() => f(...a), ms, false); g.clearTimeout = quitar;
  g.setInterval = (f, ms, ...a) => poner(() => f(...a), ms, true); g.clearInterval = quitar;
  g.requestAnimationFrame = (f) => { reloj.raf.push(f); return reloj.raf.length; }; g.cancelAnimationFrame = () => {};
  Object.defineProperty(g, 'performance', { value: { now: () => reloj.t }, configurable: true });
  Date.now = () => reloj.base + reloj.t;
  const r = azar(opts.semilla || 1);
  Math.random = r;
  // documento
  const doc = new El('#document');
  doc.nodeType = 9;
  g.document = doc;
  analizar(readFileSync(RAIZ + 'www/index.html', 'utf8'), doc);
  doc.documentElement = doc.querySelector('html'); doc.head = doc.querySelector('head'); doc.body = doc.querySelector('body');
  doc.activeElement = doc.body; doc.title = ''; doc.hidden = false;
  Object.defineProperty(doc, 'hidden', { value: false, writable: true });
  doc.getElementById = (id) => { for (const e of doc._todos()) if (e.id === id) return e; idsFaltantes.add(id); return null; };
  doc.createElement = nuevo; doc.createElementNS = (_, t) => nuevo(t); doc.createTextNode = (s) => new Texto(s); doc.execCommand = () => true;
  const cel = console.error;
  console.error = (...a) => { errores.push(a.find((x) => x instanceof Error) || new Error(a.map(String).join(' '))); if (process.env.VER) cel(...a); };
  process.on('unhandledRejection', (e) => errores.push(e));
  return { almacen, doc };
}
export const $ = (id) => { for (const e of globalThis.document._todos()) if (e.id === id) return e; return null; };

/** Toque completo como en Android: pointerdown → pointerup → touchend → click (si nadie lo canceló). */
export function tocar(el, datos = {}) {
  if (!el || !el.visible) return false;
  const d = Object.assign({ pointerId: 1 }, datos);
  despachar(el, 'pointerdown', d);
  despachar(el, 'pointerup', d);
  const fin = despachar(el, 'touchend', d);
  if (fin.defaultPrevented) return false; // el navegador no genera el clic
  if (!el.visible) return false;
  return !!activar(el);
}
export function rotar() { const w = globalThis.innerWidth; globalThis.innerWidth = globalThis.innerHeight; globalThis.innerHeight = w; globalThis.screen.orientation.angle = globalThis.innerWidth > globalThis.innerHeight ? 90 : 0; despachar(globalThis.document.body, 'orientationchange'); ventana._llamar(evento('resize', { target: globalThis })); }
export function esconder(on) { globalThis.document.hidden = on; despachar(globalThis.document, 'visibilitychange'); }
