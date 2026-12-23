// Pantallas y cuadros, calculados con las hojas reales: botones que se tapan, avisos sobre los controles, cuadros que
// no caben, contraste de textos (WCAG AA: 4,5:1, o 3:1 en letra grande), nombres accesibles, animaciones reducidas
// y nada cargado de internet. Uso: node tests/ui/pantallas.mjs
import { readFileSync, readdirSync } from 'node:fs';
import * as D from '../juego/dom-real.mjs';
import { Hoja, leerHojas, cajaAbs, cruce, color, sobre, contraste } from './css.mjs';

D.instalar({ W: 360, H: 640 });
await import('../../www/js/main.js');
await D.avanzar(300);
const { $ } = D, doc = globalThis.document;
const css = leerHojas(doc.querySelectorAll('style').map((s) => s.textContent).join('\n'));
let mal = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) mal++; };
const TAM = [[320, 568], [360, 640], [360, 584], [412, 915], [800, 360], [640, 360]];
const caja = (h, el, w, a) => cajaAbs(h, el, { x: 0, y: 0, w: h.W, h: h.H }, w, a);

// Título: Ajustes e idioma, los dos arriba a la derecha
const idioma = doc.querySelector('#pTitulo .idioma-rapido'), ajustes = $('ajustesTitulo');
for (const [W, H] of TAM) {
  const h = new Hoja(css, W, H), i = caja(h, idioma, 94, 44), aj = caja(h, ajustes, 0, 44);
  const boton = { x: aj.x + aj.w - 104, y: aj.y, w: 104, h: 44 }; // "Settings" con su relleno, alineado a la derecha
  const x = cruce(i, boton);
  ok(!x && i.x > 0, `${W}×${H}: ES | EN no tapa Ajustes${x ? ` (lo tapa ${x.w.toFixed(0)} de 104 px)` : ''}`);
}

// Avisos durante la partida: no encima de los botones
doc.body.classList.add('jugando');
const aviso = new D.El('div'); aviso.className = 'crec-cam-aviso'; doc.body.appendChild(aviso);
for (const [W, H] of TAM) {
  const h = new Hoja(css, W, H), a = caja(h, aviso, Math.min(560, W * 0.94), 56), V = { x: 0, y: 0, w: W, h: H };
  a.x = (W - a.w) / 2;
  const br = cajaAbs(h, doc.querySelector('.hud-br'), V), p = [];
  for (const [n, c] of [['DISPARAR', cajaAbs(h, $('btnDisparar'), br)], ['APUNTAR', cajaAbs(h, $('btnApuntar'), V)]]) if (cruce(a, c)) p.push(n);
  ok(!p.length, `${W}×${H}: "Activar cámara" no queda sobre ${p.length ? p.join(' y ') : 'los controles'} (y ${a.y.toFixed(0)}…${(a.y + a.h).toFixed(0)})`);
}
doc.body.classList.remove('jugando');

// Tutorial: "Siguiente" cabe sin deslizar (textos en español, alto aproximado hacia arriba)
const { t } = await import('../../www/js/i18n.js');
const lineas = (s, px, w) => Math.ceil(s.length * px * 0.52 / w);
for (const [W, H] of TAM) {
  const h = new Hoja(css, W, H), tar = doc.querySelector('#pTutorial .tarjeta'), cv = $('tutDibujo');
  const w = h.px(tar, 'width', W), pad = h.px(tar, 'padding-left', W), gap = h.px(tar, 'gap', 0), max = h.px(tar, 'max-height', H), dentro = w - 2 * pad;
  const fijo = h.valor(cv, 'height'), dibujo = fijo === 'auto' ? dentro * 9 / 16 : parseFloat(fijo), fh = parseFloat(h.valor(tar.querySelector('h2'), 'font-size'));
  let peor = 0;
  for (const n of [1, 2, 3]) {
    const x = W > H && n === 1 ? 'H' : '';
    const m = { mano: 'izquierda', pulgar: 'izquierdo', otro: 'derecho' };
    peor = Math.max(peor, dibujo + 15 + lineas(t(`tut.${n}.t${x}`), fh, dentro) * fh * 1.2 + 4 + lineas(t(`tut.${n}.x${x}`, m), 16, dentro) * 22.4 + 6 + 46 + gap * 4 + 2 * h.px(tar, 'padding-top', H));
  }
  ok(peor <= max, `${W}×${H}: el tutorial cabe entero (${peor.toFixed(0)} de ${max.toFixed(0)} px)`);
}

// Polígono de lado: los botones del resultado no tapan el panel (que se dibuja en el lienzo, a la izquierda: 3 % a 53 %)
{
  const UI = await import('../../www/js/modos/poligono-ui.js');
  UI.resultado({ completado: true }, { siguiente() {}, repetir() {}, niveles() {}, menu() {} });
  for (const [W, H] of [[800, 360], [640, 360]]) { const b = caja(new Hoja(css, W, H), doc.querySelector('.pol-botones'), 0, 158); ok(b.x >= W * 0.53 && b.x + b.w <= W, `${W}×${H}: los botones del Polígono no tapan el resultado (empiezan en ${b.x.toFixed(0)} de ${W})`); }
  UI.ocultar();
}

// Contraste
{
  const h = new Hoja(css, 360, 640), prim = '#c8102e', panel = color('#0c0e11');
  const res = (v) => { let s = String(v); for (let k = 0; k < 4; k++) s = s.replace(/var\((--[\w-]+)(?:,[^)]*)?\)/g, (_, n) => (n === '--primario' ? prim : h.raiz(n) || '')); return color(s.trim()); };
  const texto = (sel) => { const e = doc.querySelector(sel); return res(h.heredado(e, 'color') || '#f2f1ec'); };
  const fondo = (sel) => { const e = doc.querySelector(sel); const c = res(h.valor(e, 'background') || h.valor(e, 'background-color') || 'x'); return c ? sobre(c, panel) : panel; };
  const e = new D.El('button'); e.className = 'btn peligro'; e.id = 'tmpPel'; doc.body.appendChild(e);
  for (const [n, sel, min] of [['Botón principal', '#btnSeguir', 4.5], ['WhatsApp', '#btnWhatsapp', 4.5], ['Botón de salir de la sala', '#tmpPel', 4.5], ['Alerta del equipo', '#alerta', 4.5], ['Texto secundario de los cuadros', '#pApp .btn.texto', 4.5], ['Paso del tutorial', '#tutPaso', 4.5], ['Error al entrar', '#nombreError', 4.5], ['Versión', '#pieVersion', 4.5]]) {
    const f = fondo(sel), c = contraste(sobre(texto(sel), f), f);
    ok(c >= min, `contraste ${n}: ${c.toFixed(1)}:1`);
  }
}

// Nombres accesibles en todo lo que se toca
const mudos = doc.querySelectorAll('button, a, input, select').filter((b) => !(b.textContent.trim() || b.getAttribute('aria-label') || b.getAttribute('data-i18n') || b.closest('label') || doc.querySelector(`label[for="${b.id}"]`))).map((b) => b.id || b.className);
const LLENOS = ['tutSiguiente', 'btnInvitarFin', 'btnNombreOk', 'btnSalaCancelar', 'btnPresSala', 'btnPresEnlace', 'presPrivacidad', 'btnGolpe', 'btnCamPausa', 'btnPlay', 'tmpPel']; // el texto se pone al abrir su pantalla
ok(!mudos.filter((x) => !LLENOS.includes(x)).length, `botones con nombre para el lector de pantalla${mudos.filter((x) => !LLENOS.includes(x)).map((x) => ' ' + x)}`);
{
  const h = new Hoja(css, 360, 640, { reducido: true });
  ok(/\.01ms/.test(h.valor(doc.querySelector('.girando'), 'animation-duration') || ''), '"Quitar animaciones" del celular apaga las animaciones');
}

// Sin internet: ni index.html ni las hojas ni los módulos cargan nada de afuera al arrancar
{
  const W = D.RAIZ + 'www/', ext = [];
  for (const e of doc.querySelectorAll('script, link, img, video, source, iframe')) for (const k of ['src', 'href']) if (/^(https?:)?\/\//.test(e.getAttribute(k) || '')) ext.push(e.getAttribute(k));
  for (const m of css.matchAll(/url\((["']?)(https?:|\/\/)[^)]*/g)) ext.push(m[0]);
  const ver = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { if (f.isDirectory()) ver(d + f.name + '/'); else if (/\.m?js$/.test(f.name)) for (const m of readFileSync(d + f.name, 'utf8').matchAll(/(?:from\s*|import\s*\(\s*|import\s+)["'`]((?:https?:)?\/\/[^"'`]+)/g)) ext.push(f.name + ': ' + m[1]); } };
  ver(W + 'js/');
  ok(!ext.length, `nada se carga de internet para arrancar${ext.map((x) => ' ' + x)}`);
  const faltan = doc.querySelectorAll('script[src], link[href]').map((e) => e.getAttribute('src') || e.getAttribute('href')).filter((u) => { try { readFileSync(W + u); return false; } catch (e) { return true; } });
  ok(!faltan.length, `existen todos los archivos que pide index.html${faltan.map((x) => ' ' + x)}`);
}
console.log(mal ? `${mal} fallo(s)` : 'Todo bien');
process.exit(mal ? 1 : 0);
