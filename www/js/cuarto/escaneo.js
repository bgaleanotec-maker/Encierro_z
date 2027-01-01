// Pantalla para reconocer el cuarto: el jugador mantiene un botón y repasa con la mira la orilla del piso, como con un
// lápiz. El juego va pintando encima de la cámara lo que entendió, cada cosa con su color, su trama y su nombre:
// piso (verde, puntos), pared (azul, líneas de pie), mueble (naranja, caja rayada) y puerta (amarilla, marco).
//
// Por qué así: la imagen sola no basta en un celular económico (se probó: docs/v2/cuarto-real.md) y los planos de AR no
// existen dentro de la app. La mano y el giroscopio sí están en todos, no gastan batería y no miran la imagen.
import { aim, wrap, centrarArrastre } from '../aim.js';
import { OJO, distanciaPiso, cam, proyectar } from '../world.js';
import { t, onLang } from '../i18n.js';
import * as K from './contorno.js';
import * as Lente from './lente.js';
import { contorno, cuarto, marcar, calibrado, usarContorno, limpiarContorno, fmt, RADIO_MAX } from '../calibracion.js';

const D2R = Math.PI / 180;
export const META = 150 * D2R;     // con esto repasado ya está: los zombis salen de un frente de 120°
const MINIMO = 40 * D2R;           // menos que esto no alcanza para saber nada
const PISO_MIN = 0.6, CORTO = 220; // m; ms que separan un toque de mantener
const COLOR = { piso: '#4be38a', pared: '#58b7ff', mueble: '#ff9d3c', puerta: '#ffe14d' };

// fase: 'repasar' | 'revisar'. traza: el botón está apretado. aviso: clave del consejo que se ve.
export const cal = { activa: false, fase: 'repasar', traza: false, marca: 0, aviso: '', alto: null };
let capa = null, alTerminar = null, txt = {}, reloj = 0, abajo = 0, previa = { yaw: 0, t: 0 }, vel = 0, mapaT = 0, libre = null;
const rastro = [];

function estilos() {
  if (typeof document === 'undefined' || document.getElementById('calEstilos')) return;
  const s = document.createElement('style');
  s.id = 'calEstilos';
  s.textContent = `
.cal-capa{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:calc(12px + var(--sa-t,0px)) 12px calc(14px + var(--sa-b,0px));pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;color:#fff;text-align:center}
.cal-capa[hidden],.cal-capa [hidden]{display:none!important}
.cal-arriba,.cal-abajo{background:rgba(8,10,12,.82);border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:12px;width:min(440px,94vw);box-sizing:border-box;display:flex;flex-direction:column;gap:10px}
.cal-guia{display:flex;gap:12px;align-items:center;text-align:left}
.cal-guia canvas{width:92px;height:92px;flex:none;border-radius:50%;background:rgba(0,0,0,.45)}
.cal-guia h2{margin:0 0 3px;font-size:18px;line-height:1.2}
.cal-texto{margin:0;font-size:15.5px;line-height:1.35}
.cal-texto.mal{color:#ffb3a7;font-weight:700}
.cal-avance{height:8px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden}
.cal-avance i{display:block;height:100%;width:0;background:${COLOR.piso};transition:width .15s linear}
.cal-fila{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.cal-fila .btn{flex:1 1 40%;min-height:48px}
#calMarcar{min-height:64px;font-size:18px;touch-action:none}
#calMarcar.baja{background:#ffb3a7;color:#3a0d06}
#calMarcar.va{background:${COLOR.piso};color:#06210f;box-shadow:0 0 0 4px rgba(75,227,138,.35)}
@media (max-height:520px){.cal-capa{flex-direction:row;align-items:flex-end;gap:10px}.cal-arriba{align-self:flex-start}.cal-arriba,.cal-abajo{width:min(360px,46vw);padding:9px;gap:7px}.cal-guia canvas{width:64px;height:64px}.cal-guia h2{font-size:16px}.cal-texto{font-size:14px}#calMarcar{min-height:54px}}`;
  document.head.appendChild(s);
}

function crearCapa() {
  if (capa || typeof document === 'undefined') return;
  estilos();
  capa = document.createElement('div');
  capa.className = 'cal-capa';
  capa.id = 'calCapa';
  capa.hidden = true;
  capa.innerHTML = `<div class="cal-arriba"><div class="cal-guia"><canvas id="calMapa" width="184" height="184" aria-hidden="true"></canvas><div role="status" aria-live="polite"><h2 id="calPaso"></h2><p class="cal-texto" id="calTexto"></p></div></div>
<div class="cal-avance" id="calAvance" aria-hidden="true"><i id="calBarra"></i></div></div>
<div class="cal-abajo"><div class="cal-fila" id="calEste"><button type="button" class="btn secundario" id="calAlto"></button><button type="button" class="btn secundario" id="calNoEs"></button><button type="button" class="btn secundario" id="calPuerta"></button></div>
<button type="button" class="btn primario grande" id="calMarcar"></button>
<div class="cal-fila"><button type="button" class="btn texto" id="calSaltar"></button><button type="button" class="btn primario" id="calListo"></button></div></div>`;
  document.body.appendChild(capa);
  const el = (id) => (capa.querySelector ? capa.querySelector('#' + id) : null) || document.getElementById(id);
  for (const k of ['Paso', 'Texto', 'Mapa', 'Avance', 'Barra', 'Este', 'Alto', 'NoEs', 'Puerta', 'Marcar', 'Saltar', 'Listo']) txt[k] = el('cal' + k);
  const en = (b, ev, f) => { if (b && b.addEventListener) b.addEventListener(ev, f); };
  const clic = (b, f) => en(b, 'click', (e) => { if (e && e.stopPropagation) e.stopPropagation(); f(); });
  clic(txt.Puerta, () => tocarMarcar(true));
  clic(txt.NoEs, () => { K.cambiar(contorno.c, aim.yaw); usarContorno(); vibrar(18); pintar(); });
  clic(txt.Alto, corregirAltura);
  clic(txt.Saltar, () => { if (cal.fase === 'revisar') { limpiarContorno(); ponerFase('repasar'); } else cerrar(false); });
  clic(txt.Listo, () => { if (cal.alto) dejarAltura(); else if (cal.fase === 'repasar' && usarContorno()) ponerFase('revisar'); else cerrar(true); });
  // mantener el botón (o la mitad de la pantalla) y mover el celular: se repasa la orilla
  en(txt.Marcar, 'pointerdown', (e) => { if (e.preventDefault) e.preventDefault(); try { txt.Marcar.setPointerCapture(e.pointerId); } catch (x) { /* nada */ } empezar(); });
  en(capa, 'pointerdown', (e) => { if (e && e.target === capa && cal.fase === 'repasar') empezar(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) { en(txt.Marcar, ev, soltar); en(capa, ev, soltar); }
  en(txt.Marcar, 'contextmenu', (e) => e.preventDefault());
  // con teclado o lector de pantalla no hay cómo mantener apretado: una pulsación empieza y la otra para
  en(txt.Marcar, 'keydown', (e) => { if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); if (cal.traza) soltar(); else empezar(); });
  en(window, 'blur', soltar);
  pintar();
}
function vibrar(n) { try { if (navigator.vibrate) navigator.vibrate(n); } catch (e) { /* nada */ } }
const video = () => (typeof document !== 'undefined' ? document.getElementById('cam') : null);
const hora = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function ponerFase(f) { cal.fase = f; cal.traza = false; cal.aviso = ''; cal.alto = null; pintar(); }
/** Empieza a repasar (también para las pruebas). */
export function empezar() {
  if (!cal.activa || cal.fase !== 'repasar' || cal.traza || !aim.giro) return;
  cal.traza = true; abajo = hora(); K.empezarTrazo(contorno.c); rastro.length = 0; Lente.empezar(); previa = { yaw: aim.yaw, t: abajo }; vel = 0; vibrar(12); pintar();
}
/** Suelta el botón. Un toque corto no alcanza: se explica que hay que mantenerlo. */
export function soltar() {
  if (!cal.traza) return;
  cal.traza = false; K.soltarTrazo(contorno.c); Lente.terminar(video(), cam.W, cam.H);
  const r = K.repasado(contorno.c);
  if (hora() - abajo < CORTO && r < 12 * D2R) { limpiarContorno(); cal.aviso = 'cal.manten'; pintar(); return; }
  if (r >= META && usarContorno()) { vibrar([20, 40, 20]); ponerFase('revisar'); return; }
  cal.aviso = r >= MINIMO ? '' : 'cal.sigue'; K.analizar(contorno.c); contorno.n++; pintar();
}

/** El borde de arriba del mueble que está en la mira la sigue, hasta que se toca Listo. */
export function corregirAltura() { cal.alto = K.muebleEn(contorno.c, aim.yaw); cal.aviso = ''; pintar(); }
export function dejarAltura() { cal.alto = null; usarContorno(); vibrar(18); pintar(); }

/** Marca con la puntería actual la puerta (o una pared suelta). Devuelve la distancia o null. */
export function tocarMarcar(esPuerta) {
  if (!cal.activa) return null;
  const d = marcar(aim.yaw, aim.pitch, OJO, esPuerta);
  cal.aviso = d === null ? 'cal.masAbajo' : esPuerta ? 'cal.puertaLista' : '';
  if (d !== null) { cal.marca = d; vibrar(18); }
  pintar();
  return d;
}

// ------------------------------------------------------------------ textos y botones
function pintar() {
  if (!capa) return;
  const c = contorno.c, revisa = cal.fase === 'revisar', r = K.repasado(c), sin = !aim.giro;
  txt.Paso.textContent = t(cal.alto ? 'cal.alto' : revisa ? 'cal.tituloRevisar' : 'cal.titulo');
  const malo = !revisa && (cal.aviso === 'cal.masAbajo' || cal.aviso === 'cal.despacio');
  let s;
  if (sin) s = t('cal.sinGiro');
  else if (cal.alto) s = t('cal.altoComo');
  else if (revisa) s = cal.aviso ? t(cal.aviso, { d: fmt(cal.marca) }) : t('cal.revisa');
  else if (cal.aviso) s = t(cal.aviso, { d: fmt(cal.marca) });
  else s = t(cal.traza ? 'cal.repasando' : r > 0 ? 'cal.sigue' : 'cal.instruccion');
  poner(txt.Texto, s); txt.Texto.className = 'cal-texto' + (malo ? ' mal' : '');
  poner(txt.Marcar, t(cal.traza && cal.aviso === 'cal.masAbajo' ? 'cal.baja' : cal.traza ? 'cal.moviendo' : r > 0 ? 'cal.seguir' : 'cal.marcar'));
  txt.Marcar.className = 'btn primario grande' + (cal.traza ? (cal.aviso === 'cal.masAbajo' ? ' baja' : ' va') : '');
  txt.Marcar.disabled = sin; txt.Marcar.hidden = revisa;
  poner(txt.Saltar, t(revisa ? 'cal.otraVez' : calibrado() && !r ? 'cal.cancelar' : 'cal.saltar'));
  poner(txt.Listo, t(revisa && !cal.alto ? 'cal.asiEsta' : 'cal.listo')); txt.Saltar.hidden = !!cal.alto;
  txt.Listo.hidden = !revisa && (cal.traza || (r < MINIMO && !(calibrado() && !r)));
  txt.Avance.hidden = revisa || cal.alto; txt.Mapa.hidden = (!revisa && !r) || !!cal.alto; // vacío no dice nada
  if (txt.Barra && txt.Barra.style) txt.Barra.style.width = Math.min(100, Math.round(r / META * 100)) + '%';
  pintarEste(true);
  mapaT = 0; libre = null;
}
const poner = (e, s) => { if (e && e.textContent !== s) e.textContent = s; };

/** Al revisar: qué se puede corregir de lo que está bajo la mira. */
let este = '';
function pintarEste(forzar) {
  if (!capa) return;
  let q = '';
  if (cal.fase === 'revisar' && aim.giro && !cal.alto) { const m = K.muebleEn(contorno.c, aim.yaw); q = m ? 'mueble' : contorno.c.que[K.sectorDe(aim.yaw)] && distanciaPiso(aim.pitch, OJO) < RADIO_MAX ? 'pared' : ''; }
  if (q === este && !forzar) return; este = q;
  txt.Este.hidden = !q;
  txt.Alto.hidden = q !== 'mueble'; txt.Puerta.hidden = q !== 'pared';
  poner(txt.Alto, t('cal.alto')); poner(txt.NoEs, t(q === 'mueble' ? 'cal.noEs' : 'cal.siEs')); poner(txt.Puerta, t('cal.puerta'));
}

/** Abre la pantalla. fin(listo) se llama al cerrar. alAbrir() oculta lo que haya debajo. */
export function abrir(fin, alAbrir) {
  crearCapa();
  centrarArrastre(); // lo arrastrado con el dedo daría una distancia equivocada
  cal.activa = true; alTerminar = fin || null;
  ponerFase(contorno.usa ? 'revisar' : 'repasar');
  if (alAbrir) alAbrir();
  if (capa) { capa.hidden = false; pintar(); }
}
export function cerrar(listo) {
  if (!cal.activa) return;
  if (cal.traza) { cal.traza = false; K.soltarTrazo(contorno.c); }
  if (!contorno.usa && K.repasado(contorno.c)) { if (!listo || !usarContorno()) limpiarContorno(); }
  cal.activa = false;
  if (capa) capa.hidden = true;
  const f = alTerminar; alTerminar = null;
  if (f) f(!!listo && calibrado());
}

/** Llamar en cada paso del juego. */
export function actualizarCal() {
  if (!cal.activa) return;
  const h = hora();
  if (cal.traza) {
    const d = distanciaPiso(aim.pitch, OJO), dt = Math.max(1, h - previa.t) / 1000;
    vel += (Math.abs(wrap(aim.yaw - previa.yaw)) / dt - vel) * 0.1; previa = { yaw: aim.yaw, t: h };
    const ok = d >= PISO_MIN && d <= RADIO_MAX;
    if (ok && !cal.fuera) { K.anotar(contorno.c, aim.yaw, d); rastro.push({ i: K.sectorDe(aim.yaw), h }); while (h - rastro[0].h > 400) rastro.shift(); } else K.soltarTrazo(contorno.c);
    if (!ok && !cal.fuera && d > RADIO_MAX) K.olvidar(contorno.c, rastro.splice(0).map((q) => q.i)); // venía subiendo por la pared: eso no era la orilla
    cal.fuera = !ok;
    Lente.mirar(video(), aim.yaw, aim.pitch, h);
    const av = !ok && d > RADIO_MAX ? 'cal.masAbajo' : vel > 100 * D2R ? 'cal.despacio' : '';
    if (h - reloj > 140) {
      reloj = h; K.analizar(contorno.c); contorno.n++;
      cal.aviso = av; pintar();
      if (K.repasado(contorno.c) >= 340 * D2R) { soltar(); return; } // ya dio la vuelta entera
    }
  } else {
    if (cal.alto) { const m = cal.alto = K.muebleEn(contorno.c, cal.alto.centro); if (m) K.ponerAlto(contorno.c, m, OJO + m.d * Math.tan(aim.pitch)); }
    if (h - reloj > 140) { reloj = h; pintarEste(false); }
  }
  if (h - mapaT > 60) { mapaT = h; dibujarMapa(); }
}
onLang(() => { if (cal.activa) pintar(); });

// ------------------------------------------------------------------ el cuarto visto desde arriba
function dibujarMapa() {
  const m = txt.Mapa, x = m && m.getContext ? m.getContext('2d') : null; if (!x) return;
  const c = contorno.c, W = 184, R = W / 2, revisa = cal.fase === 'revisar'; let far = 2; for (let i = 0; i < K.SECTORES; i++) if (c.que[i] !== K.PASILLO) far = Math.max(far, c.d[i]);
  far = Math.min(far, 7); const k = (R - 14) / far, y0 = aim.yaw; // arriba del mapa = hacia donde se mira
  const P = (a, d) => [R + Math.sin(a - y0) * d * k, R - Math.cos(a - y0) * d * k];
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, W);
  x.fillStyle = 'rgba(255,255,255,0.10)'; x.beginPath(); x.moveTo(R, R); x.arc(R, R, R - 4, -Math.PI / 2 - 0.33, -Math.PI / 2 + 0.33); x.fill(); // lo que ve la cámara
  for (let i = 0; i < K.SECTORES; i++) {
    const q = c.que[i], d = Math.min(far, c.s[i].v.length ? c.d[i] || c.s[i].v[0] : 0); if (!d) continue; // un pasillo largo no achica el cuarto
    const a = (i - 0.55) * K.PASO, b = (i + 0.55) * K.PASO, A = P(a, d), B = P(b, d);
    x.fillStyle = 'rgba(75,227,138,0.28)'; x.beginPath(); x.moveTo(R, R); x.lineTo(...A); x.lineTo(...B); x.fill();
    if (revisa && q === K.MUEBLE) { const f = Math.min(d + 0.7, c.fondo[i] || d + 0.5); x.fillStyle = COLOR.mueble; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.lineTo(...P(b, f)); x.lineTo(...P(a, f)); x.fill(); }
    else { x.strokeStyle = !revisa ? COLOR.piso : q === K.PASILLO ? COLOR.puerta : COLOR.pared; x.lineWidth = 7; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); }
  }
  if (cuarto.puerta !== null && cal.fase === 'revisar') { const p = cuarto.medidas.find((q) => q.puerta); if (p) { x.strokeStyle = COLOR.puerta; x.lineWidth = 9; x.beginPath(); x.moveTo(...P(p.yaw - 0.4 / p.d, p.d)); x.lineTo(...P(p.yaw + 0.4 / p.d, p.d)); x.stroke(); } }
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(R, R - 11); x.lineTo(R + 8, R + 8); x.lineTo(R, R + 4); x.lineTo(R - 8, R + 8); x.fill();
}

// ------------------------------------------------------------------ dibujo en el mundo, sobre la cámara
const p0 = { x: 0, y: 0, d: 0, s: 0 }, p1 = { x: 0, y: 0, d: 0, s: 0 }, p2 = { x: 0, y: 0, d: 0, s: 0 }, p3 = { x: 0, y: 0, d: 0, s: 0 };
const en3 = (a, d, y, o) => proyectar(Math.sin(a) * d, y - OJO, Math.cos(a) * d, o, 0.2);
/** Un pedazo de superficie de pie, del alto y0 al alto y1. Devuelve false si no se ve. */
function panel(ctx, a, b, da, db, y0, y1) {
  if (!en3(a, da, y0, p0) || !en3(b, db, y0, p1) || !en3(b, db, y1, p2) || !en3(a, da, y1, p3)) return false;
  ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath(); return true;
}
function linea(ctx, a, b, da, db, ya, yb) { if (en3(a, da, ya, p0) && en3(b, db, yb, p1)) { ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); } }

/** Lo que el juego reconoció, pintado sobre la casa real. Va dentro del giro del mundo. */
export function dibujarCalibracion(ctx) {
  if (!cal.activa) return;
  const c = contorno.c, P = K.PASO, medio = Math.hypot(cam.W, cam.H) / 2 / cam.focal, abre = Math.min(1.4, Math.atan(medio) + 0.15);
  const ve = []; for (let i = 0; i < K.SECTORES; i++) if (c.s[i].v.length && Math.abs(wrap(i * P - cam.yaw)) < abre) ve.push(i);
  const dist = (i) => c.d[i] || c.s[i].v[c.s[i].v.length - 1];
  const borde = (i, lado) => { const j = (i + lado + K.SECTORES) % K.SECTORES, d = dist(i); return c.s[j].v.length && c.que[j] === c.que[i] && Math.abs(dist(j) - d) < 0.5 ? (d + dist(j)) / 2 : d; };
  ctx.save(); ctx.lineJoin = 'round';
  // piso: relleno suave y puntos cada medio metro, hasta la orilla
  ctx.fillStyle = 'rgba(60,225,130,0.20)'; ctx.beginPath(); for (const i of ve) { const a = (i - 0.5) * P, b = (i + 0.5) * P, c0 = 0.5; if (en3(a, c0, 0, p0) && en3(b, c0, 0, p1) && en3(b, borde(i, 1), 0, p2) && en3(a, borde(i, -1), 0, p3)) { ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath(); } } ctx.fill();
  ctx.fillStyle = COLOR.piso; ctx.globalAlpha = 0.85; ctx.beginPath();
  for (const i of ve) { const d = dist(i), paso = i % 2 ? 0.25 : 0; for (let r = 0.75 + paso; r < d - 0.08; r += 0.5) { if (r > 2.4 && i % 2) break; if (en3(i * P, r, 0, p0)) { const s = Math.max(2, Math.min(7, p0.s * 0.02)); ctx.moveTo(p0.x + s, p0.y); ctx.ellipse(p0.x, p0.y, s, s * 0.6, 0, 0, 6.2832); } } }
  ctx.fill(); ctx.globalAlpha = 1;
  if (cal.fase === 'repasar') { orilla(ctx, ve, borde, P, COLOR.piso); ctx.restore(); return; } // todavía no se sabe qué es cada cosa
  // paredes: panel azul con líneas de pie y la orilla gruesa
  const P_ = ve.filter((i) => c.que[i] !== K.MUEBLE && c.que[i] !== K.PASILLO);
  for (const [y0, y1, al] of [[0, 0.5, 0.42], [0.5, 1.3, 0.3], [1.3, 2.4, 0.2]]) { ctx.fillStyle = `rgba(60,150,255,${al})`; ctx.beginPath(); for (const i of P_) panel(ctx, (i - 0.5) * P, (i + 0.5) * P, borde(i, -1), borde(i, 1), y0, y1); ctx.fill(); }
  ctx.strokeStyle = 'rgba(150,210,255,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (const i of P_) if (i % 2 === 0) linea(ctx, i * P, i * P, dist(i), dist(i), 0, 2.3); ctx.stroke();
  orilla(ctx, P_, borde, P, COLOR.pared);
  // la pared que se ve por encima de un mueble también es pared
  const alto = new Map(); for (const m of c.muebles) for (const i of ve) if (c.que[i] === K.MUEBLE && K.muebleEn(c, i * P, 0.001) === m) { const e = K.paredEn(c, i * P); if (e < 15) alto.set(i, { e0: K.paredEn(c, (i - 0.5) * P), e1: K.paredEn(c, (i + 0.5) * P), y: Math.max(0, OJO + (m.alto - OJO) * e / dist(i)) }); }
  ctx.fillStyle = 'rgba(60,150,255,0.24)'; ctx.beginPath(); for (const [i, q] of alto) if (q.y < 2.3 && Math.max(q.e0, q.e1) < 15) panel(ctx, (i - 0.5) * P, (i + 0.5) * P, q.e0, q.e1, q.y, 2.4); ctx.fill();
  ctx.strokeStyle = 'rgba(150,210,255,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (const [i, q] of alto) if (i % 2 === 0 && q.y < 2.3) { const e = K.paredEn(c, i * P); linea(ctx, i * P, i * P, e, e, q.y, 2.4); } ctx.stroke();
  // muebles: una caja rayada del alto que tiene
  const bajo = K.muebleEn(c, aim.yaw);
  for (const m of c.muebles) {
    const I = ve.filter((i) => K.muebleEn(c, i * P, 0.001) === m && c.que[i] === K.MUEBLE); if (!I.length) continue;
    ctx.fillStyle = m === bajo || !bajo ? 'rgba(255,140,40,0.36)' : 'rgba(255,140,40,0.16)'; ctx.beginPath(); for (const i of I) panel(ctx, (i - 0.5) * P, (i + 0.5) * P, borde(i, -1), borde(i, 1), 0, m.alto); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,120,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); for (const i of I) linea(ctx, (i - 0.5) * P, (i + 0.5) * P, borde(i, -1), borde(i, 1), 0, m.alto); ctx.stroke();
    ctx.strokeStyle = COLOR.mueble; ctx.lineWidth = 4; ctx.beginPath(); for (const i of I) { linea(ctx, (i - 0.5) * P, (i + 0.5) * P, borde(i, -1), borde(i, 1), m.alto, m.alto); linea(ctx, (i - 0.5) * P, (i + 0.5) * P, borde(i, -1), borde(i, 1), 0, 0); }
    const a = (I[0] - 0.5) * P, b = (I[I.length - 1] + 0.5) * P; linea(ctx, a, a, dist(I[0]), dist(I[0]), 0, m.alto); linea(ctx, b, b, dist(I[I.length - 1]), dist(I[I.length - 1]), 0, m.alto); ctx.stroke();
  }
  // puerta: el marco
  const pu = cuarto.puerta !== null ? cuarto.medidas.find((q) => q.puerta) : null;
  const marcos = pu ? [{ a: pu.yaw - 0.42 / pu.d, b: pu.yaw + 0.42 / pu.d, d: pu.d, c: pu.yaw }] : c.pasos.filter((p) => p.ancho > 0.4).map((p) => ({ a: p.a0, b: p.a1, d: p.d, c: p.centro }));
  for (const q of marcos) { ctx.fillStyle = 'rgba(255,225,77,0.14)'; ctx.beginPath(); panel(ctx, q.a, q.b, q.d, q.d, 0, 2.05); ctx.fill(); ctx.strokeStyle = COLOR.puerta; ctx.lineWidth = 5; ctx.beginPath(); linea(ctx, q.a, q.a, q.d, q.d, 0, 2.05); linea(ctx, q.a, q.b, q.d, q.d, 2.05, 2.05); linea(ctx, q.b, q.b, q.d, q.d, 2.05, 0); ctx.stroke(); }
  // nombres: uno por cosa a la vista, donde esté más cerca del centro
  const puestos = [];
  for (const q of marcos) rotulo(ctx, q.c, q.d, 1.5, t('cal.es.puerta'), COLOR.puerta, puestos);
  for (const m of c.muebles) { const a = m.centro; if (Math.abs(wrap(a - cam.yaw)) < abre) rotulo(ctx, a, m.d, m.alto * 0.55, t('cal.es.mueble'), COLOR.mueble, puestos); }
  const lados = new Map();
  for (const i of P_) { if (!c.que[i]) continue; let L = -1, e = 1e9; c.lados.forEach((l, k) => { const w = Math.cos(wrap(i * P - l.normal)), v = w > 0.16 ? l.d / w : 1e9; if (v < e) { e = v; L = k; } }); const f = Math.abs(wrap(i * P - cam.yaw)), o = lados.get(L); if (!o || f < o.f) lados.set(L, { f, i }); }
  for (const { i } of lados.values()) rotulo(ctx, i * P, dist(i), 1.1, t('cal.es.pared'), COLOR.pared, puestos);
  if (ve.length > 3) { // el piso: en el pedazo que los botones no tapan
    const i = ve.reduce((a, b) => (Math.abs(wrap(b * P - cam.yaw)) < Math.abs(wrap(a * P - cam.yaw)) ? b : a));
    for (let q = 0.6; q < 0.95; q += 0.1) if (rotulo(ctx, i * P, Math.max(0.9, dist(i) * q), 0, t('cal.es.piso'), COLOR.piso, puestos)) break;
  }
  ctx.restore();
}
function orilla(ctx, I, borde, P, color) {
  for (const [g, s] of [[9, 'rgba(0,0,0,0.55)'], [5, color]]) { ctx.strokeStyle = s; ctx.lineWidth = g; ctx.beginPath(); for (const i of I) linea(ctx, (i - 0.5) * P, (i + 0.5) * P, borde(i, -1), borde(i, 1), 0, 0); ctx.stroke(); }
}
/** Nombre sobre fondo oscuro, siempre derecho y legible. No se encima con otro ya puesto. */
function rotulo(ctx, a, d, y, s, color, puestos) {
  if (!en3(a, d, y, p0)) return false;
  const u = Math.max(15, Math.min(22, Math.min(cam.W, cam.H) * 0.044)); ctx.font = `800 ${u}px system-ui, sans-serif`;
  const w = ctx.measureText(s).width + u * 1.1, h = u * 1.6, x = Math.max(w / 2 + 6, Math.min(cam.W - w / 2 - 6, p0.x)); let Y = p0.y;
  const [y0, y1] = libre || (libre = zonaLibre()), tapado = (v) => v < y0 + h * 0.6 || v > y1 - h * 0.6;
  if (p0.x < -w || p0.x > cam.W + w || tapado(Y)) return false;
  for (const q of puestos) if (Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - Y) < h) Y = q.y + (Y >= q.y ? h : -h);
  if (tapado(Y)) return false;
  puestos.push({ x, y: Y, w });
  ctx.fillStyle = 'rgba(6,9,12,0.85)'; ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w / 2, Y - h / 2, w, h, h / 2); else ctx.rect(x - w / 2, Y - h / 2, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, Y + 1);
  return true;
}
/** La franja de la pantalla que los dos paneles dejan ver (acostado van a los lados y no tapan el alto). */
function zonaLibre() {
  const q = capa && capa.querySelector ? [capa.querySelector('.cal-arriba'), capa.querySelector('.cal-abajo')] : []; if (!q[0] || !q[1] || !q[0].getBoundingClientRect) return [0, cam.H];
  const a = q[0].getBoundingClientRect(), b = q[1].getBoundingClientRect(); return a.right > b.left && a.bottom < b.top ? [a.bottom, b.top] : [0, cam.H];
}

/** La punta del lápiz, en el centro de la pantalla (fuera del giro). */
export function dibujarMiraCal(ctx) {
  if (!cal.activa) return;
  const cx = cam.W / 2, cy = cam.H / 2, d = distanciaPiso(aim.pitch, OJO), ok = d >= PISO_MIN && d <= RADIO_MAX, revisa = cal.fase === 'revisar';
  const color = revisa ? '#ffffff' : !ok ? '#ff8a7a' : cal.traza ? COLOR.piso : '#ffffff';
  ctx.save(); ctx.lineCap = 'round';
  for (const [g, s] of [[8, 'rgba(0,0,0,0.55)'], [4, color]]) { // raya acostada: se pone encima de la orilla
    ctx.strokeStyle = s; ctx.lineWidth = g; ctx.beginPath();
    if (!revisa) { ctx.moveTo(cx - 46, cy); ctx.lineTo(cx - 13, cy); ctx.moveTo(cx + 13, cy); ctx.lineTo(cx + 46, cy); }
    ctx.moveTo(cx + 7, cy); ctx.arc(cx, cy, 7, 0, 6.2832); ctx.stroke();
  }
  if (!revisa && !ok && aim.giro && d > RADIO_MAX) { // flecha: hacia abajo
    for (const [g, s] of [[9, 'rgba(0,0,0,0.55)'], [5, color]]) { ctx.strokeStyle = s; ctx.lineWidth = g; ctx.beginPath(); ctx.moveTo(cx, cy + 28); ctx.lineTo(cx, cy + 66); ctx.moveTo(cx - 15, cy + 51); ctx.lineTo(cx, cy + 66); ctx.lineTo(cx + 15, cy + 51); ctx.stroke(); }
  }
  ctx.restore();
}
