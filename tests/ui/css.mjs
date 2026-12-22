// Calculadora de CSS para las pruebas de interfaz sin navegador: lee las hojas reales (www/css y las que inyecta el
// código), resuelve @media, cascada, var(), env(), calc(), min(), max() y clamp(), y da el valor en píxeles.
// No acomoda texto ni flex/grid: las pruebas calculan las cajas con posición absoluta y tamaños explícitos.
import { readFileSync } from 'node:fs';
import { compilar, RAIZ } from '../juego/dom-real.mjs';

export function leerHojas(extra = '') {
  return ['style', 'combate', 'poligono', 'armas'].map((n) => readFileSync(`${RAIZ}www/css/${n}.css`, 'utf8')).join('\n') + '\n' + extra;
}
/** Reglas [{ media, sel, decl, orden }] */
export function reglas(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = []; let n = 0;
  const leer = (s, media) => {
    let i = 0;
    while (i < s.length) {
      const a = s.indexOf('{', i); if (a < 0) break;
      const cab = s.slice(i, a).trim(); let p = 1, j = a + 1;
      while (j < s.length && p) { if (s[j] === '{') p++; else if (s[j] === '}') p--; j++; }
      const cuerpo = s.slice(a + 1, j - 1);
      if (cab.startsWith('@media')) leer(cuerpo, media.concat(cab.slice(6).trim()));
      else if (!cab.startsWith('@')) {
        const decl = [];
        for (const d of cuerpo.split(/;(?![^(]*\))/)) { const k = d.indexOf(':'); if (k > 0) decl.push([d.slice(0, k).trim(), d.slice(k + 1).trim()]); }
        for (const sel of cab.split(/,(?![^(]*\))/)) out.push({ media, sel: sel.trim(), decl, orden: n++ });
      }
      i = j;
    }
  };
  leer(css, []);
  return out;
}
function cumpleMedia(q, W, H, op) {
  return q.split(/\band\b/).every((c) => {
    c = c.trim().replace(/^\(|\)$/g, '');
    const [k, v] = c.split(':').map((x) => x.trim());
    if (k === 'orientation') return (v === 'portrait') === (H >= W);
    if (k === 'max-width') return W <= parseFloat(v); if (k === 'min-width') return W >= parseFloat(v);
    if (k === 'max-height') return H <= parseFloat(v); if (k === 'min-height') return H >= parseFloat(v);
    if (k === 'prefers-reduced-motion') return !!op.reducido === (v === 'reduce');
    return false;
  });
}
function peso(sel) {
  const s = sel.replace(/:not\(([^)]*)\)/g, ' $1');
  return (s.match(/#[\w-]+/g) || []).length * 10000 + (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length * 100 + (s.match(/(^|[\s>])[a-zA-Z][\w-]*/g) || []).length;
}
export class Hoja {
  constructor(css, W, H, op = {}) { this.W = W; this.H = H; this.op = op; this.r = reglas(css).filter((x) => x.media.every((m) => cumpleMedia(m, W, H, op))); this.c = new Map(); }
  /** Valor ganador (texto) de una propiedad para el elemento, o undefined. */
  valor(el, prop) {
    let m = this.c.get(el);
    if (!m) {
      m = {}; const g = {};
      for (const x of this.r) {
        if (/::|:active|:hover|:focus/.test(x.sel)) continue;
        let si = false; try { si = compilar(x.sel)(el); } catch (e) { si = false; }
        if (!si) continue;
        const w = peso(x.sel);
        for (let [k, v] of x.decl) {
          const imp = /!important/.test(v); v = v.replace(/\s*!important/, '');
          const poner = (k2, v2) => { const q = (imp ? 1e7 : 0) + w; if (!g[k2] || q >= g[k2]) { g[k2] = q; m[k2] = v2; } };
          poner(k, v);
          if (k === 'inset') { const p = dividir(v); poner('top', p[0]); poner('right', p[1] ?? p[0]); poner('bottom', p[2] ?? p[0]); poner('left', p[3] ?? p[1] ?? p[0]); }
          if (k === 'padding') { const p = dividir(v); poner('padding-top', p[0]); poner('padding-right', p[1] ?? p[0]); poner('padding-bottom', p[2] ?? p[0]); poner('padding-left', p[3] ?? p[1] ?? p[0]); }
        }
      }
      this.c.set(el, m);
    }
    return m[prop];
  }
  heredado(el, prop) { for (let e = el; e && e.nodeType === 1; e = e.parentNode) { const v = this.valor(e, prop); if (v !== undefined) return v; } return undefined; }
  /** Píxeles de una propiedad. base: 100 % de la referencia. */
  px(el, prop, base) { const v = this.valor(el, prop); return v === undefined || v === 'auto' ? null : this.medir(v, base, el); }
  medir(v, base = 0, el = null) {
    const sa = this.op.sa || {};
    v = String(v);
    for (let k = 0; k < 6 && /var\(/.test(v); k++) v = v.replace(/var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\([^()]*\))*))?\)/g, (_, n, d) => { let x; for (let e = el; e && e.nodeType === 1 && x === undefined; e = e.parentNode) x = this.valor(e, n); if (x === undefined) x = this.raiz(n); return x !== undefined ? `(${x})` : (d !== undefined ? `(${d})` : '0px'); });
    v = v.replace(/env\(safe-area-inset-(\w+)[^)]*\)/g, (_, l) => `${sa[l] || 0}px`);
    const js = v.replace(/calc/g, '').replace(/\bmin\(/g, 'Math.min(').replace(/\bmax\(/g, 'Math.max(').replace(/\bclamp\(/g, 'CL(')
      .replace(/(\d*\.?\d+)(px|vw|vh|vmin|%|em|rem)?/g, (_, n, u) => { n = +n; return String(u === 'vw' ? n * this.W / 100 : u === 'vh' ? n * this.H / 100 : u === 'vmin' ? n * Math.min(this.W, this.H) / 100 : u === '%' ? n * base / 100 : u === 'em' || u === 'rem' ? n * 16 : n); });
    if (!/^[\d\s.+\-*/(),MathinmaxCL]*$/.test(js)) return NaN;
    return Function('CL', `return (${js})`)((a, b, c) => Math.max(a, Math.min(b, c)));
  }
  raiz(n) { for (const x of this.r) if (x.sel === ':root') for (const [k, v] of x.decl) if (k === n) return v; return undefined; }
}
function dividir(v) { const o = []; let p = 0, a = ''; for (const c of v.trim()) { if (c === '(') p++; if (c === ')') p--; if (/\s/.test(c) && !p) { if (a) o.push(a); a = ''; } else a += c; } if (a) o.push(a); return o; }

/** Caja { x, y, w, h } de un elemento con posición absoluta dentro de cb; w y h opcionales si dependen del texto. */
export function cajaAbs(hoja, el, cb, w, h) {
  const M = (p, b) => hoja.px(el, p, b);
  let W = M('width', cb.w), H = M('height', cb.h);
  if (W === null || Number.isNaN(W)) W = w; if (H === null || Number.isNaN(H)) H = h;
  const mw = M('min-width', cb.w), mh = M('min-height', cb.h), xw = M('max-width', cb.w);
  if (mw) W = Math.max(W, mw); if (mh) H = Math.max(H, mh); if (xw) W = Math.min(W, xw);
  const l = M('left', cb.w), r = M('right', cb.w), t = M('top', cb.h), b = M('bottom', cb.h), ml = M('margin-left', cb.w) || 0;
  let x = l !== null ? cb.x + l + ml : r !== null ? cb.x + cb.w - r - W : cb.x;
  const y = t !== null ? cb.y + t : b !== null ? cb.y + cb.h - b - H : cb.y;
  const tr = hoja.valor(el, 'transform');
  if (tr && /translateX\(-50%\)/.test(tr)) x -= W / 2;
  return { x, y, w: W, h: H };
}
export function cruce(a, b) { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? { w, h } : null; }

// ------------------------------------------------------------ contraste (WCAG)
export function color(s) { let m = /^#([0-9a-f]{3,8})$/i.exec(s); if (m) { let h = m[1]; if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1); } m = /rgba?\(([^)]+)\)/.exec(s); if (m) { const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]]; } return null; }
export function sobre(a, f) { return [0, 1, 2].map((i) => a[i] * a[3] + f[i] * (1 - a[3])).concat(1); }
export function contraste(a, b) { const L = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
