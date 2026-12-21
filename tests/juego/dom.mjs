// Entorno DOM mínimo para correr el juego en Node (sin navegador disponible).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createCanvas, Image } = require('/opt/node-tools/node_modules/@napi-rs/canvas');
const cacheImg = new WeakMap();

export const errores = [];
const els = new Map();

function classList() {
  const s = new Set();
  return {
    add: (...c) => c.forEach((x) => s.add(x)), remove: (...c) => c.forEach((x) => s.delete(x)),
    toggle: (c, on) => { const v = on === undefined ? !s.has(c) : !!on; if (v) s.add(c); else s.delete(c); return v; },
    contains: (c) => s.has(c), toString: () => [...s].join(' '),
  };
}

export function stub(id, extra) {
  const listeners = {};
  const kids = new Map();
  const el = {
    id, hidden: false, textContent: '', innerHTML: '', value: '', disabled: false, href: '', className: '',
    style: { setProperty() {}, }, dataset: {}, classList: classList(), tagName: 'DIV', offsetWidth: 10,
    _l: listeners,
    addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
    removeEventListener() {},
    dispatch(t, ev) { const e = Object.assign({ preventDefault() {}, stopPropagation() {}, target: el, pointerId: 1, clientX: 0, clientY: 0, pointerType: 'touch' }, ev || {}); (listeners[t] || []).forEach((f) => f(e)); if (el['on' + t]) el['on' + t](e); },
    click() { el.dispatch('click'); },
    querySelector(sel) { if (sel.includes(':not') || sel === 'input' && !kids.has(sel)) { if (!kids.has(sel)) kids.set(sel, stub(id + ' ' + sel)); return kids.get(sel); } if (!kids.has(sel)) kids.set(sel, stub(id + ' ' + sel)); return kids.get(sel); },
    querySelectorAll() { return []; },
    appendChild(c) { if (c && c.t !== undefined) el._txt = c.t; return c; }, after() {}, remove() {}, setAttribute() {}, getAttribute() { return null; },
    focus() {}, select() {}, setPointerCapture() {}, closest() { return el; },
    previousElementSibling: null,
    getContext() { return null; },
  };
  el.previousElementSibling = { textContent: '' };
  return Object.assign(el, extra || {});
}

export function canvasEl(id, w, h) {
  const c = createCanvas(w, h);
  // @napi-rs/canvas pierde memoria con drawImage(canvas): convertir una vez a Image (solo en pruebas)
  const gc = c.getContext.bind(c);
  c.getContext = (t, o) => {
    const ctx = gc(t, o);
    if (!ctx.__p) {
      const di = ctx.drawImage.bind(ctx);
      ctx.drawImage = (src, ...r) => {
        if (src && typeof src.toBuffer === 'function') {
          let im = cacheImg.get(src);
          if (!im) { im = new Image(); im.src = src.toBuffer('image/png'); cacheImg.set(src, im); }
          return di(im, ...r);
        }
        return di(src, ...r);
      };
      ctx.__p = true;
    }
    return ctx;
  };
  c.style = {};
  c.addEventListener = () => {};
  c.id = id;
  return c;
}

export function instalar(opts) {
  const W = opts.W || 1920, H = opts.H || 1080;
  const view = canvasEl('view', W, H);
  const tut = canvasEl('tutDibujo', 320, 180);
  els.set('view', view); els.set('tutDibujo', tut);
  const ajustes = [stub('aj1'), stub('aj2')];
  const store = new Map(Object.entries(opts.storage || {}));
  const g = globalThis;
  g.window = g;
  g.innerWidth = W; g.innerHeight = H; g.devicePixelRatio = 1;
  g.location = new URL(opts.url || 'http://localhost:8080/');
  g.history = { replaceState(a, b, u) { g.location = new URL(u, g.location.href); } };
  g.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  Object.defineProperty(g, 'navigator', { value: { vibrate: () => true, clipboard: { writeText: async () => {} }, mediaDevices: undefined, userAgent: 'node' }, configurable: true });
  g.matchMedia = () => ({ matches: false });
  g.open = () => ({});
  g.addEventListener = (t, f) => { (g._wl = g._wl || {})[t] = ((g._wl || {})[t] || []).concat(f); };
  g.removeEventListener = () => {};
  g.raf = [];
  g.requestAnimationFrame = (f) => { g.raf.push(f); return 1; };
  g.Capacitor = opts.nativo ? { isNativePlatform: () => true } : undefined;
  g.DeviceOrientationEvent = function () {};
  g.document = {
    documentElement: stub('html'), body: stub('body'), head: stub('head'), hidden: false,
    title: '',
    getElementById(id) { if (!els.has(id)) els.set(id, stub(id)); return els.get(id); },
    querySelector() { return null; },
    querySelectorAll(sel) { return sel === '[data-ajustes]' ? ajustes : []; },
    createElement(t) { if (t === 'canvas') return canvasEl('c', 1, 1); const s = stub('new-' + t); s.tagName = t.toUpperCase(); return s; },
    createTextNode(t) { return { t }; },
    addEventListener() {},
    execCommand() { return true; },
  };
  g.addEventListener('error', (e) => errores.push(e));
  return { view, els };
}

export function el(id) { return globalThis.document.getElementById(id); }
