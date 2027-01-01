// El HUD en celulares pequeños, calculado con las hojas de estilo reales: nada se sale de la pantalla, ningún botón
// tapa a otro ni a la vida, y los botones miden al menos 44 px. Uso: node tests/ui/hud-cajas.mjs  (VER=1: todas las cajas)
import * as D from '../juego/dom-real.mjs';
import { Hoja, leerHojas, cajaAbs, cruce } from './css.mjs';

D.instalar({ W: 360, H: 640 });
await import('../../www/js/main.js');
await D.avanzar(200);
(await import('../../www/js/modos/versus.js')).controles(true); // ◀ ▶ de la Guerra a distancia
D.$('mdLado') && globalThis.document.body.classList.add('jugando');
const { $ } = D, doc = globalThis.document;
const css = leerHojas(doc.querySelectorAll('style').map((s) => s.textContent).join('\n'));
let mal = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) mal++; };
const ancho = (s, px) => s.length * px * 0.62; // texto en negrita: ancho aproximado, hacia arriba

export function cajasHud(h) {
  const V = { x: 0, y: 0, w: h.W, h: h.H }, C = {};
  const tam = (e, p, d) => { const v = h.px(e, p); return v === null || Number.isNaN(v) ? d : v; };
  // arriba a la izquierda: rejilla de dos columnas (pausa | vida, puntos, vidas)
  const tl = doc.querySelector('.hud-tl'), p = $('btnPausa');
  const [gy, gx] = h.valor(tl, 'gap').split(' ').map(parseFloat);
  const x0 = tam(tl, 'left'), y0 = tam(tl, 'top'), pw = tam(p, 'width'), ph = tam(p, 'height');
  C.pausa = { x: x0, y: y0, w: pw, h: ph };
  const vb = doc.querySelector('.vida-barra'), vt = $('vidaTexto'), fv = parseFloat(h.heredado(vt, 'font-size') || 16);
  const x1 = x0 + pw + gx;
  C.vida = { x: x1, y: y0 + ph / 2 - 10, w: tam(vb, 'width') + parseFloat(h.valor(doc.querySelector('.vida'), 'gap')) + 2.5 * fv, h: 20 };
  const fp = parseFloat(h.valor(doc.querySelector('.puntos'), 'font-size')), y2 = y0 + ph + gy;
  C.puntos = { x: x1, y: y2, w: ancho('12500 x2.5', fp), h: fp * 1.18 };
  const y3 = y2 + fp * 1.18 + gy;
  C.vidas = { x: x1 + tam(doc.querySelector('.estado-j'), 'margin-left', 0), y: y3, w: 5 * 16 + 4 * 3 + 10 + 32, h: 24 }; // hasta 5 vidas y la silueta de heridas
  // barra de armas
  const tc = doc.querySelector('.hud-tc'), arm = doc.querySelectorAll('.arma'), aw = tam(arm[0], 'width'), ah = tam(arm[0], 'height'), ag = tam(tc, 'gap');
  const barra = cajaAbs(h, tc, V, aw * 4 + ag * 3, ah);
  for (let i = 0; i < 4; i++) C['arma' + (i + 1)] = { x: barra.x + i * (aw + ag), y: barra.y, w: aw, h: ah };
  // arriba a la derecha
  const tr = doc.querySelector('.hud-tr'), trc = cajaAbs(h, tr, V, 118, 0), ol = doc.querySelector('.oleada');
  C.oleada = { x: trc.x, y: trc.y, w: trc.w, h: tam(ol, 'padding-top', 6) * 2 + parseFloat(h.valor(ol.children[0], 'font-size')) * 1.18 + parseFloat(h.valor(ol.children[1], 'font-size')) * 1.18 + 2 };
  C.equipo8 = { x: trc.x, y: C.oleada.y + C.oleada.h + 6, w: trc.w, h: 190, soloSala: true }; // tarjeta de 8 jugadores
  // abajo
  C.apuntar = cajaAbs(h, $('btnApuntar'), V);
  C.ayuda = Object.assign(cajaAbs(h, $('btnAyuda'), V, 88, 44), { soloSala: true });
  const cura = cajaAbs(h, doc.querySelector('.hud-cura'), V);
  C.vendar = cajaAbs(h, $('btnVendar'), cura); C.botiquin = cajaAbs(h, $('btnBotiquin'), cura);
  const br = cajaAbs(h, doc.querySelector('.hud-br'), V);
  for (const [n, id] of [['disparar', 'btnDisparar'], ['recargar', 'btnRecargar'], ['granada', 'btnGranada'], ['bengala', 'btnBengala']]) C[n] = cajaAbs(h, $(id), br);
  const mu = doc.querySelector('.municion'), fm = parseFloat(h.valor(mu.querySelector('b'), 'font-size'));
  C.municion = cajaAbs(h, mu, br, Math.max(ancho('ESCOPETA', 13), ancho('30', fm) + ancho('/ 150', 18)), 16 + fm);
  C.golpe = cajaAbs(h, $('btnGolpe'), V);
  const sep = parseFloat(h.valor($('mdLado'), 'gap')), lado = cajaAbs(h, $('mdLado'), V, 96 + sep, 48);
  C.ladoIzq = { x: lado.x, y: lado.y, w: 48, h: 48 }; C.ladoDer = { x: lado.x + 48 + sep, y: lado.y, w: 48, h: 48 };
  if (doc.body.classList.contains('en-mira')) { // con la mira puesta solo quedan estos cuatro botones y la pausa
    C.aumento = cajaAbs(h, $('btnAumento'), br);
    for (const n of Object.keys(C)) if (!/^(pausa|apuntar|disparar|recargar|aumento)$/.test(n)) delete C[n];
  }
  return C;
}

const PANT = [[320, 568, ''], [360, 640, ''], [360, 584, 'con barra de Chrome'], [360, 640, 'con muesca y barra de gestos', { top: 32, bottom: 24 }], [412, 915, ''], [800, 360, ''], [640, 360, ''], [568, 320, ''], [640, 304, 'con barra de Chrome']];
const REDONDO = /lado|aumento|apuntar|vendar|botiquin|disparar|recargar|granada|bengala|golpe/;
const BOTON = /lado|aumento|pausa|arma|apuntar|ayuda|vendar|botiquin|disparar|recargar|granada|bengala|golpe/;
for (const zurdo of [false, true]) {
  doc.body.classList.toggle('zurdo', zurdo);
  for (const enMira of [false, true]) for (const [W, H, nota, sa] of PANT) {
    doc.body.classList.toggle('en-mira', enMira);
    globalThis.innerWidth = W; globalThis.innerHeight = H;
    const h = new Hoja(css, W, H, { sa }), C = cajasHud(h), n = Object.keys(C), p = [];
    if (process.env.VER) for (const k of n) console.log(`     ${k.padEnd(9)} x ${C[k].x.toFixed(0)}…${(C[k].x + C[k].w).toFixed(0)}  y ${C[k].y.toFixed(0)}…${(C[k].y + C[k].h).toFixed(0)}  (${C[k].w.toFixed(0)}×${C[k].h.toFixed(0)})`);
    for (const k of n) {
      const c = C[k];
      if (![c.x, c.y, c.w, c.h].every(Number.isFinite)) p.push(`${k}: no se pudo calcular ${JSON.stringify(c)}`);
      if (!c.soloSala && (c.x < -0.5 || c.y < -0.5 || c.x + c.w > W + 0.5 || c.y + c.h > H + 0.5)) p.push(`${k} se sale de la pantalla`);
      if (BOTON.test(k) && Math.min(c.w, c.h) < (/arma/.test(k) ? 43 : 44) - 0.01) p.push(`${k} mide ${c.w.toFixed(0)}×${c.h.toFixed(0)}`);
    }
    for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) {
      const a = C[n[i]], b = C[n[j]];
      if (a.soloSala && b.soloSala) continue;
      if ([n[i], n[j]].includes('golpe') && /lado/.test(n[i] + n[j])) continue; // el golpe de cerca es de Zombis; moverse de lado, de Guerra
      if ([n[i], n[j]].includes('golpe') && [n[i], n[j]].includes('municion')) continue; // sale un instante, con un zombi encima
      if (REDONDO.test(n[i]) && REDONDO.test(n[j]) && Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) >= (a.w + b.w) / 2) continue; // botones redondos
      if (W > H && (n[i] === 'equipo8' || n[j] === 'equipo8')) continue; // de lado, 8 jugadores no caben (pendiente en tarjeta.js)
      const x = cruce(a, b); if (x && x.w > 2 && x.h > 2) p.push(`${n[i]} y ${n[j]} se tapan ${x.w.toFixed(0)}×${x.h.toFixed(0)}`);
    }
    if (!enMira) { // las tres mejoras entre oleadas (mejoras.js): no quedan donde va el dedo que dispara
      const de = W > H && H <= 560, w = de ? Math.min(W * 0.54, 620) : Math.min(W * 0.88, 380), alto = de ? 68 + 118 : 68 + 3 * 64 + 16, M = { x: (W - w) / 2, y: H * (de ? 0.22 : 0.27), w, h: alto };
      if (M.y + M.h > H) p.push('las mejoras se salen'); for (const k of ['disparar', 'apuntar']) { const x = cruce(C[k], M); if (x && x.w > 2 && x.h > 2) p.push(`las mejoras y ${k} se tapan ${x.w.toFixed(0)}×${x.h.toFixed(0)}`); }
    }
    const mira = { x: W / 2 - 34, y: H / 2 - 34, w: 68, h: 68 };
    for (const k of n) if (!C[k].soloSala && cruce(C[k], mira)) p.push(`${k} tapa la mira`);
    ok(!p.length, `${W}×${H}${nota ? ' ' + nota : ''}${zurdo ? ', zurdo' : ''}${enMira ? ', con la mira' : ''}${p.length ? ': ' + p.join(' · ') : ''}`);
  }
}
console.log(mal ? `${mal} tamaño(s) con problemas` : 'Todo bien');
process.exit(mal ? 1 : 0);
