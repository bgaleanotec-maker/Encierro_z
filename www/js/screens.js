// Pantallas: título, tutorial, pausa, fin, sala con compañero y aviso de la app.
import { CONFIG } from './config.js';
import { resumen as resumen3d } from './armas3d/encender.js';
import { versionSitio } from './version.js';
import * as net from './net.js';
import { G, nuevaPartida, iniciarOleada, pausar, seguir, salir, actualizarHud } from './game.js';
import { aim, pedirPermisoSensores, iniciarPunteria } from './aim.js';
import { iniciarCamara, camara, detenerCamara, alPerderCamara } from './camera.js';
import { settings, guardar, record } from './settings.js';
import { initAudio, setSonido, suspender, reanudar } from './audio.js';
import * as H from './hud.js';
import * as Co from './coop.js';
import * as Lobby from './lobby.js';
import { t, texto, setLang, getLang, availableLangs, applyDom, onLang } from './i18n.js';
import { esVertical, cambiarOrientacion, cambiarMano, alRotar } from './orientacion.js';
import * as EscUI from './escenarios-ui.js';
import * as Esc from './escenarios.js';
import * as TiendaUI from './tienda-ui.js';
import * as ModosUI from './modos-ui.js';
import * as Permisos from './crecimiento/permisos.js';
import { ponerModo as ponerCalidad, medida } from './rendimiento.js';
import { aplicarLuz, BRILLO_MIN, BRILLO_MAX } from './luz.js';
import { esInvitadoWeb } from './acceso.js';
import * as Inv from './invitado.js';
import { abrirFuera } from './puente.js';
import * as Comodo from './comodo.js';
import * as Guia from './guia.js';
import { mundo as mundoZombis } from './enemies.js';

const $ = (id) => document.getElementById(id);
const PANTALLAS = ['pTitulo', 'pTutorial', 'pPausa', 'pFin', 'pNombre', 'pSala', 'pApp', 'pPresenta', 'pReto'];
let actual = 'pTitulo';
let modoNombre = 'crear'; // 'crear' | 'unirse'
let codigoInvitacion = null;
let appPausada = false;
let pedirEnlaceModo = false; // la sala del enlace venció: el botón pide otro enlace por WhatsApp
// Sin la app (web pública): solo la sala del enlace. Ver acceso.js y docs/v2/invitado.md.
const INVITADO = esInvitadoWeb();
let invitadoEntro = false; // el invitado ya entró a una sala (al salir ve la descarga, no la presentación)

/** Para pruebas y otros módulos: ¿esta sesión es un invitado de la web sin la app? */
export function esInvitado() { return INVITADO; }
export function pantallaActual() { return actual; }

let retoPendiente = ''; // un reto (modos/reto.js) que llegó con una partida o una sala abiertas
let salaPendiente = ''; // invitación que llegó con una partida en curso (app abierta desde un enlace)

export function mostrar(id) {
  if (id === 'pTitulo' && salaPendiente && !Co.activo()) { const s = salaPendiente; salaPendiente = ''; detenerCamara($('cam')); pedirNombre('unirse', s); return; }
  if (id === 'pTitulo' && retoPendiente && !Co.activo()) { const r = retoPendiente; retoPendiente = ''; detenerCamara($('cam')); abrirReto(r); return; }
  // El invitado nunca ve el menú completo: en su lugar, la presentación o la descarga.
  if (id === 'pTitulo' && INVITADO) {
    Inv.pintar(invitadoEntro ? 'descarga' : 'landing', { salaViva: Co.salaViva() });
    id = 'pPresenta';
  }
  if (id === 'pTitulo' || id === 'pPresenta') detenerCamara($('cam')); // en el menú la cámara se apaga (batería)
  if (id === 'pPausa') pintarPausa();
  for (const p of PANTALLAS) $(p).hidden = p !== id;
  actual = id;
  const enJuego = id === null;
  H.mostrarHud(enJuego || id === 'pPausa' || id === 'pApp' || id === 'pFin');
  document.body.classList.toggle('jugando', enJuego);
  document.body.classList.toggle('en-titulo', id === 'pTitulo');
  if (id === 'pTitulo') $('recordTexto').textContent = String(record());
  if (id) {
    const f = $(id).querySelector('.btn.primario:not([disabled]), input');
    if (f && f.tagName !== 'INPUT' && window.matchMedia && window.matchMedia('(pointer: fine)').matches) f.focus({ preventScroll: true });
    else enfocarTitulo($(id)); // lector de pantalla (TalkBack): empieza a leer por el título del cuadro que se abrió
  }
}

function enfocarTitulo(p) {
  const h = p.querySelector('h2');
  if (!h || !h.focus || p.id === 'pTitulo') return;
  h.setAttribute('tabindex', '-1');
  try { h.focus({ preventScroll: true }); } catch (e) { /* nada */ }
}

// ------------------------------------------------------------ ajustes
const OPCIONES = [
  { k: 'sonido', t: 'ajustes.sonido' },
  { k: 'vibracion', t: 'ajustes.vibracion' },
  { k: 'flash', t: 'ajustes.flash' },
  { k: 'destellos', t: 'ajustes.destellos' },
  { k: 'audio3d', t: 'ajustes.audio3d' },
  { k: 'ensordece', t: 'ajustes.ensordece' },
  { k: 'sacudir', t: 'ajustes.sacudir' },
  { k: 'cubrirse', t: 'ajustes.cubrirse' },
  { k: 'temblor', t: 'ajustes.temblor' },
  { k: 'camaraLenta', t: 'ajustes.camaraLenta' },
  { k: 'mejoras', t: 'ajustes.mejoras' },
  { k: 'desenfoque', t: 'ajustes.desenfoque' },
  { k: 'comodo', t: 'ajustes.comodo' },
  { k: 'numerosDano', t: 'ajustes.numerosDano' },
  { k: 'mostrarFps', t: 'ajustes.mostrarFps' },
];

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function pintarAjustes() {
  document.querySelectorAll('[data-ajustes]').forEach((cont) => {
    cont.innerHTML = '';
    for (const o of OPCIONES) {
      const lab = document.createElement('label');
      lab.className = 'opcion';
      lab.innerHTML = `<span>${esc(t(o.t))}</span><input type="checkbox" ${settings[o.k] ? 'checked' : ''}>`;
      lab.querySelector('input').addEventListener('change', (e) => {
        settings[o.k] = e.target.checked;
        guardar();
        if (o.k === 'sonido') { initAudio(); setSonido(settings.sonido); }
        pintarAjustes();
      });
      cont.appendChild(lab);
    }
    const lab = document.createElement('label');
    lab.className = 'opcion';
    const sensT = esc(t('ajustes.sens'));
    lab.innerHTML = `<span>${sensT}</span><input type="range" min="0.4" max="2.2" step="0.1" value="${settings.sens}" aria-label="${sensT}">`;
    lab.querySelector('input').addEventListener('change', (e) => {
      settings.sens = parseFloat(e.target.value) || 1;
      guardar();
      pintarAjustes();
    });
    cont.appendChild(lab);
    // Brillo de la imagen de la cámara (se ve al instante)
    const lb = document.createElement('label');
    lb.className = 'opcion';
    const brT = esc(t('ajustes.brillo'));
    lb.innerHTML = `<span>${brT}</span><input type="range" min="${BRILLO_MIN}" max="${BRILLO_MAX}" step="0.05" value="${settings.brillo || 1}" aria-label="${brT}">`;
    lb.querySelector('input').addEventListener('input', (e) => { settings.brillo = parseFloat(e.target.value) || 1; aplicarLuz(); });
    lb.querySelector('input').addEventListener('change', () => guardar());
    cont.appendChild(lb);
    // Orientación y mano dominante (se aplican al instante)
    const selector = (clave, valor, opciones, alCambiar) => {
      const l = document.createElement('label');
      l.className = 'opcion con-lista';
      const tt = esc(t(clave));
      const ops = opciones.map(([v, k]) => `<option value="${v}"${v === valor ? ' selected' : ''}>${esc(t(k))}</option>`).join('');
      l.innerHTML = `<span>${tt}</span><select aria-label="${tt}">${ops}</select>`;
      l.querySelector('select').addEventListener('change', (e) => { alCambiar(e.target.value); guardar(); pintarAjustes(); });
      cont.appendChild(l);
    };
    selector('ajustes.orientacion', settings.orientacion, [['vertical', 'ajustes.vertical'], ['horizontal', 'ajustes.horizontal'], ['auto', 'ajustes.automatica']], cambiarOrientacion);
    selector('ajustes.mano', settings.mano, [['der', 'ajustes.manoDer'], ['izq', 'ajustes.manoIzq']], cambiarMano);
    selector('ajustes.calidad', settings.calidad, [['auto', 'ajustes.calidadAuto'], ['alta', 'ajustes.calidadAlta'], ['ahorro', 'ajustes.calidadAhorro']], (v) => { settings.calidad = v; ponerCalidad(v); });
    // Zombis al frente o alrededor (contra el mareo; se aplica en la próxima partida). Ver comodo.js.
    selector('ajustes.giro', settings.giro, [['90', 'ajustes.giro90'], ['120', 'ajustes.giro120'], ['180', 'ajustes.giro180'], ['360', 'ajustes.giro360']], (v) => { settings.giro = v; });
    // Idioma
    const li = document.createElement('label');
    li.className = 'opcion con-lista';
    const idT = esc(t('ajustes.idioma'));
    const ops = availableLangs.map((l) => `<option value="${esc(l.code)}"${l.code === getLang() ? ' selected' : ''}>${esc(l.nombre)}</option>`).join('');
    li.innerHTML = `<span>${idT}</span><select aria-label="${idT}">${ops}</select>`;
    li.querySelector('select').addEventListener('change', (e) => { setLang(e.target.value); });
    cont.appendChild(li);
    EscUI.ajustes(cont, calibrarDesdeAjustes); // altura del celular y calibrar piso
    // Cómo jugar (vuelve a ver el tutorial) y la política de privacidad
    const fila = document.createElement('div');
    fila.className = 'opcion ajustes-extra';
    const como = document.createElement('button');
    como.type = 'button'; como.className = 'btn secundario peque';
    como.textContent = t('ajustes.comoJugar');
    como.addEventListener('click', comoJugar);
    const priv = document.createElement('a');
    priv.className = 'btn texto peque'; priv.href = 'privacidad.html'; priv.target = '_blank'; priv.rel = 'noopener';
    priv.textContent = t('priv.enlace');
    const fallos = document.createElement('button');
    fallos.type = 'button'; fallos.className = 'btn texto peque';
    fallos.textContent = t('errores.copiar');
    fallos.addEventListener('click', () => {
      const E = window.__errores;
      (E ? E.copiar() : Promise.resolve(false)).then((ok) => H.avisoGlobal(t(ok ? 'errores.copiado' : 'errores.noCopio'), 4000));
    });
    const datos = document.createElement('button'); // se carga al tocarlo: no pesa al abrir el juego
    datos.type = 'button'; datos.className = 'btn texto peque';
    datos.textContent = t('datos.borrar');
    datos.addEventListener('click', () => import('./datos.js').then((m) => m.tocar(datos), () => H.avisoGlobal(t('datos.noPudo'), 4000)));
    fila.appendChild(como); fila.appendChild(fallos); fila.appendChild(datos); if (CONFIG.politicaPublicada) fila.appendChild(priv);
    cont.appendChild(fila);
    // Versión y estado del 3D, para leer o fotografiar si algo se ve raro
    const info = document.createElement('p');
    info.className = 'ajustes-info'; info.setAttribute('data-info3d', '');
    cont.appendChild(info);
    pintarInfo3d();
  });
}

let infoReloj = null;
/** « · Última partida: 58 cuadros por segundo…» (rendimiento.js), para saber cómo va en un celular de verdad. */
function fluidez() { const m = medida(); return m ? ' · ' + t('info3d.fluidez', { f: m.fps, p: m.peor1, l: m.lentos }) : ''; }
/** Pinta «Versión 1.0.1 (2) · Armas en 3D: … · Zombis en 3D: …» y lo repite cada 2 s mientras haya un Ajustes abierto. */
function pintarInfo3d() {
  const nueva = versionSitio > (CONFIG.versionCode || 0) ? ' · ' + t('info3d.nueva', { c: versionSitio }) : '';
  const txt = t('info3d.version', { v: CONFIG.version || '', c: CONFIG.versionCode || '' }) + nueva + ' · ' + resumen3d() + fluidez();
  for (const p of document.querySelectorAll('[data-info3d]')) p.textContent = txt;
  if (!infoReloj) {
    // al abrir Ajustes se pinta enseguida: el texto de cuando se armó el panel puede ser de antes de arrancar el 3D
    for (const d of document.querySelectorAll('details.ajustes')) d.addEventListener('toggle', () => { if (d.open) pintarInfo3d(); });
    infoReloj = setInterval(() => { const abierto = [...document.querySelectorAll('details.ajustes')].some((d) => d.open) || ($('pPausa') && !$('pPausa').hidden); if (abierto) pintarInfo3d(); }, 2000);
    if (infoReloj.unref) infoReloj.unref();
  }
}

/** ES | EN en la esquina de la pantalla de título (y de la presentación del invitado): cambia al instante. */
function selectorIdiomaRapido(pant) {
  if (!pant || pant.querySelector('.idioma-rapido')) return;
  const g = document.createElement('div');
  g.className = 'idioma-rapido';
  g.setAttribute('role', 'group');
  const pintar = () => {
    g.setAttribute('aria-label', t('ajustes.idiomaCorto'));
    for (const b of g.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()));
  };
  availableLangs.forEach((l, i) => {
    if (i) { const sep = document.createElement('span'); sep.textContent = '|'; sep.setAttribute('aria-hidden', 'true'); g.appendChild(sep); }
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.lang = l.code; b.textContent = l.code.toUpperCase(); b.title = l.nombre;
    b.addEventListener('click', () => { setLang(l.code); pintar(); });
    g.appendChild(b);
  });
  onLang(pintar);
  pintar();
  pant.appendChild(g);
}

/** "Cómo jugar" (Ajustes y Pausa): repite el tutorial y vuelve a donde estaba. */
export function comoJugar() {
  const volver = actual === 'pPausa' || actual === 'pSala' ? actual : 'pTitulo';
  const det = $('ajustesTitulo');
  if (det) det.open = false;
  // En la sala, el amigo puede salirse o empezar la partida mientras se lee: solo se vuelve si la sala sigue ahí.
  tutorial(() => { if (volver === 'pSala' && Co.coop.enPartida) return; mostrar(volver === 'pSala' && !Co.coop.s ? 'pTitulo' : volver); if (volver !== 'pSala' || !Co.coop.s) return; if (Co.coop.anfitrionSalio) Co.coop.alAnfitrionSalio(false); else { estadoInvitado(); Lobby.pintarSala(); } });
}

// ------------------------------------------------------------ calibrar piso
function ocultarPantallas() { for (const p of PANTALLAS) $(p).hidden = true; }
function calibrarDesdeAjustes() {
  const antes = actual;
  EscUI.calibrar(() => { mostrar(antes); pintarAjustes(); }, ocultarPantallas);
}

// ------------------------------------------------------------ inicio de partida
function prepararSensores() {
  // Debe correr dentro del toque del usuario (iOS / permisos de cámara).
  // Antes del permiso del sistema, una tarjeta corta explica para qué es la cámara; si dice que no
  // o está bloqueada, sigue sin cámara con instrucciones y Reintentar (crecimiento/permisos.js).
  initAudio();
  Permisos.preparar($('cam'));
}

function avisarPunteria() {
  setTimeout(() => {
    if (G.estado !== 'juego' || aim.giro) return;
    const fino = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    H.hudAviso(t(fino ? 'juego.ayudaRaton' : 'juego.ayudaTactil'), 4500);
  }, 1700);
}

// Corre fn cuando la cámara ya respondió (B3), una sola vez: con el permiso dado la cámara tarda uno o dos
// segundos y un segundo toque en "Solo" arrancaba dos partidas (gastaba dos kits) o la dejaba corriendo debajo
// de la calibración. Mientras tanto avisa que está abriendo; si la persona se fue a otra pantalla, no arranca nada.
let esperandoCamara = false;
function conCamaraLista(fn) {
  if (esperandoCamara) return;
  esperandoCamara = true;
  const desde = actual;
  const ya = Permisos.cuandoListo(() => { esperandoCamara = false; if (actual === desde && !TiendaUI.estaAbierta()) fn(); });
  if (!ya && !Permisos.abierta()) H.avisoGlobal(t('ui.abriendoCamara'), 3000);
}

function empezarSolo() {
  Co.cerrar();
  G.red = null;
  nuevaPartida(false);
  mostrar(null);
  // La primera vez, guía jugable con un blanco (apuntar, disparar, recargar) y después la oleada 1.
  if (Guia.toca()) Guia.iniciar(() => { if (G.estado === 'juego' || G.estado === 'pausa') iniciarOleada(1); });
  else { iniciarOleada(1); avisarPunteria(); }
}

function conTutorial(fn) {
  if (settings.tutorialVisto) { fn(); return; }
  tutorial(fn);
}

// ------------------------------------------------------------ tutorial
// Claves tut.<n>.t (título) y tut.<n>.x (texto) en www/i18n/*.js. En horizontal la
// primera tarjeta usa tut.1.tH / tut.1.xH. Los dibujos se hacen en canvas (sin imágenes
// externas), en espejo para zurdos, y cambian si el celular está vertical u horizontal.
const PASOS = [
  { t: 'tut.1.t', x: 'tut.1.x', tH: 'tut.1.tH', xH: 'tut.1.xH' },
  { t: 'tut.2.t', x: 'tut.2.x' },
  { t: 'tut.3.t', x: 'tut.3.x' },
];
let repintarTut = null;
const PIEL = '#c99a72', PIEL_OSC = '#a87b56';

function textoMano(k) {
  const zurdo = settings.mano === 'izq';
  return {
    mano: t(zurdo ? 'tut.manoIzq' : 'tut.manoDer'),
    pulgar: t(zurdo ? 'tut.pulgarIzq' : 'tut.pulgarDer'),
    otro: t(zurdo ? 'tut.pulgarDer' : 'tut.pulgarIzq'),
    k,
  };
}

// Celular de frente. (cx, cy) centro; w × h tamaño; con mira, zombi y botones en pantalla.
function telefono(g, cx, cy, w, h, prim) {
  const x = cx - w / 2, y = cy - h / 2;
  g.fillStyle = '#20262a'; g.strokeStyle = '#8a9499'; g.lineWidth = 2.5;
  roundRect(g, x, y, w, h, Math.min(w, h) * 0.16); g.fill(); g.stroke();
  g.fillStyle = '#2d3a3f'; roundRect(g, x + 4, y + 5, w - 8, h - 10, 6); g.fill();
  // zombi en la pantalla
  const zs = Math.min(w, h) * 0.2, zx = cx, zy = y + h * (w < h ? 0.38 : 0.46);
  g.fillStyle = '#4d6b4a';
  g.beginPath(); g.arc(zx, zy - zs * 0.9, zs * 0.34, 0, 6.28); g.fill();
  roundRect(g, zx - zs * 0.4, zy - zs * 0.55, zs * 0.8, zs * 1.2, zs * 0.2); g.fill();
  // mira
  g.strokeStyle = '#fff'; g.lineWidth = 1.3; g.beginPath(); g.arc(zx, zy - zs * 0.5, 5, 0, 6.28); g.stroke();
  // botones: disparar (lado de la mano) y apuntar (otro lado)
  const r = Math.min(w, h) * 0.13;
  g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(x + r + 8, y + h - r - 9, r * 0.8, 0, 6.28); g.fill();
  g.fillStyle = prim; g.beginPath(); g.arc(x + w - r - 8, y + h - r - 9, r, 0, 6.28); g.fill();
  return { x, y, w, h, fx: x + w - r - 8, fy: y + h - r - 9, r };
}

// Mano que agarra el celular vertical desde abajo a la derecha, pulgar sobre DISPARAR.
function manoVertical(g, p) {
  g.fillStyle = PIEL_OSC;
  for (let k = 0; k < 3; k++) roundRect(g, p.x - 7, p.y + p.h * 0.52 + k * 13, 12, 11, 5), g.fill(); // dedos por el borde
  g.fillStyle = PIEL;
  g.beginPath(); g.ellipse(p.x + p.w * 0.8, p.y + p.h + 12, p.w * 0.42, 22, -0.35, 0, 6.28); g.fill(); // palma
  roundRect(g, p.x + p.w * 0.55, p.y + p.h + 18, p.w * 0.62, 40, 12); g.fill(); // muñeca
  g.beginPath(); g.ellipse(p.fx + 6, p.fy + 8, 8, 15, -0.55, 0, 6.28); g.fill(); // pulgar
}

function flecha(g, x0, y0, x1, y1, color, ancho) {
  const a = Math.atan2(y1 - y0, x1 - x0), L = 8;
  g.strokeStyle = color; g.lineWidth = ancho || 3.5; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
  g.moveTo(x1 - Math.cos(a - 0.5) * L, y1 - Math.sin(a - 0.5) * L); g.lineTo(x1, y1);
  g.lineTo(x1 - Math.cos(a + 0.5) * L, y1 - Math.sin(a + 0.5) * L); g.stroke();
}

// Arco con punta de flecha al final (de a0 a a1).
function arcoFlecha(g, cx, cy, r, a0, a1, color) {
  g.strokeStyle = color; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, r, a0, a1, a1 < a0); g.stroke();
  const s = a1 < a0 ? -1 : 1;
  const x = cx + Math.cos(a1) * r, y = cy + Math.sin(a1) * r;
  const tx = -Math.sin(a1) * s, ty = Math.cos(a1) * s;
  flecha(g, x - tx * 6, y - ty * 6, x + tx * 2, y + ty * 2, color, 4);
}

// Vista de costado: ojo -> pantalla del celular -> cámara de atrás -> zombi al frente.
function vistaLado(g, x, y, prim) {
  g.fillStyle = '#e8e6df'; g.beginPath(); g.ellipse(x, y, 8, 5, 0, 0, 6.28); g.fill();
  g.fillStyle = '#20262a'; g.beginPath(); g.arc(x + 1, y, 2.6, 0, 6.28); g.fill();
  g.setLineDash([3, 4]); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x + 12, y); g.lineTo(x + 34, y); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#8a9499'; roundRect(g, x + 36, y - 30, 7, 60, 3); g.fill(); // celular de canto
  g.fillStyle = '#ffcf4a'; g.beginPath(); g.arc(x + 45, y - 20, 2.6, 0, 6.28); g.fill(); // cámara
  flecha(g, x + 50, y - 20, x + 84, y - 20, prim, 3);
  g.fillStyle = '#4d6b4a';
  g.beginPath(); g.arc(x + 98, y - 30, 7, 0, 6.28); g.fill();
  roundRect(g, x + 90, y - 22, 16, 34, 5); g.fill();
}

function dibujarTut(i) {
  const c = $('tutDibujo'), g = c.getContext('2d');
  if (!g) return;
  const W = 320, Hh = 180;
  g.setTransform(c.width / W, 0, 0, c.height / Hh, 0, 0);
  g.clearRect(0, 0, W, Hh);
  g.fillStyle = '#0d1012'; g.fillRect(0, 0, W, Hh);
  const prim = CONFIG.colorPrimario || '#e23b2e';
  const vert = settings.orientacion === 'vertical' || (settings.orientacion === 'auto' && esVertical());
  g.save();
  if (settings.mano === 'izq') { g.translate(W, 0); g.scale(-1, 1); } // zurdo: en espejo
  if (vert) {
    if (i === 0) {
      const p = telefono(g, 104, 74, 58, 112, prim);
      manoVertical(g, p);
      vistaLado(g, 190, 96, prim);
    } else if (i === 1) {
      const p = telefono(g, 160, 72, 58, 112, prim);
      manoVertical(g, p);
      arcoFlecha(g, 160, 76, 72, Math.PI * 0.86, Math.PI * 1.14, prim);
      arcoFlecha(g, 160, 76, 72, -Math.PI * 0.14, Math.PI * 0.14, prim);
      flecha(g, 262, 68, 262, 40, prim, 3); flecha(g, 262, 88, 262, 116, prim, 3);
    } else {
      const p = telefono(g, 140, 72, 58, 112, prim);
      manoVertical(g, p);
      flecha(g, p.x + p.w + 22, p.y + p.h * 0.45, p.x + p.w + 22, p.y + p.h + 4, '#ffcf4a', 4); // deslizar abajo
      g.strokeStyle = '#ffcf4a'; g.lineWidth = 2.5; g.lineCap = 'round'; // sacudir
      for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(p.x + p.w / 2, p.y - 2, 12 + k * 7, Math.PI * 1.15, Math.PI * 1.35); g.stroke(); g.beginPath(); g.arc(p.x + p.w / 2, p.y - 2, 12 + k * 7, Math.PI * 1.65, Math.PI * 1.85); g.stroke(); }
    }
  } else {
    // horizontal: celular de lado con las dos manos
    const cx = i === 0 ? 92 : 160;
    const p = telefono(g, cx, 88, i === 0 ? 128 : 150, 72, prim);
    g.fillStyle = PIEL;
    roundRect(g, p.x - 22, p.y + 8, 32, 62, 14); g.fill();
    roundRect(g, p.x + p.w - 10, p.y + 8, 32, 62, 14); g.fill();
    g.beginPath(); g.ellipse(p.fx + 5, p.fy + 5, 9, 15, -0.6, 0, 6.28); g.fill();
    if (i === 0) vistaLado(g, 200, 96, prim);
    if (i === 1) {
      g.strokeStyle = prim; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.arc(160, 88, 112, Math.PI * 1.15, Math.PI * 1.35); g.stroke();
      g.beginPath(); g.arc(160, 88, 112, -Math.PI * 0.35, -Math.PI * 0.15); g.stroke();
    }
    if (i === 2) flecha(g, p.x + p.w + 34, p.y + 6, p.x + p.w + 34, p.y + p.h - 4, '#ffcf4a', 4);
  }
  g.restore();
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function tutorial(fin) {
  let i = 0;
  const pintar = () => {
    const vert = settings.orientacion === 'vertical' || (settings.orientacion === 'auto' && esVertical());
    const P = PASOS[i];
    texto($('tutPaso'), 'tut.paso', { i: i + 1, n: PASOS.length });
    texto($('tutTitulo'), () => t(!vert && P.tH ? P.tH : P.t, textoMano()));
    texto($('tutTexto'), () => t(!vert && P.xH ? P.xH : P.x, textoMano()));
    texto($('tutSiguiente'), i === PASOS.length - 1 ? 'tut.aJugar' : 'tut.siguiente');
    dibujarTut(i);
  };
  const terminar = () => {
    settings.tutorialVisto = true; settings.guiaPendiente = true; guardar(); // la guía con blanco sale en la próxima partida solo
    repintarTut = null;
    $('tutSiguiente').onclick = $('tutSaltar').onclick = () => { if (!esperandoCamara) fin(); };
    fin();
  };
  $('tutSiguiente').onclick = () => { if (i < PASOS.length - 1) { i++; pintar(); } else terminar(); };
  $('tutSaltar').onclick = terminar;
  repintarTut = pintar;
  pintar();
  mostrar('pTutorial');
}

// ------------------------------------------------------------ pausa / fin / app
export function alternarPausa() {
  if (G.estado === 'juego') {
    if (pausar()) { mostrar('pPausa'); suspender(); }
  } else if (G.estado === 'pausa' && actual === 'pPausa') {
    seguirJugando();
  } else if (G.estado === 'pausa' && actual === null) mostrar('pPausa'); // en pausa sin menú (p. ej. reconectando): se puede salir
}

// Pausa: botón "Activar cámara" (si está apagada y el escenario la usa) y confirmación de salida del anfitrión.
function seguirJugando() {
  if (sinSensores) { sinSensores = false; prepararSensores(); }
  seguir(); reanudar(); mostrar(null);
}
let sinSensores = false; // se retomó la partida sin un toque: la cámara y el sonido se piden al tocar Seguir
let btnCamPausa = null, confirmaSalir = null, pausaPorRed = false, confirmarInicio = false, btnMareo = null;
/** "Me mareo" en la pausa: un toque deja todo en lo más cómodo (comodo.js), también en la partida en curso. */
export function meMareo() {
  mundoZombis.arco = Comodo.meMareo(settings);
  guardar();
  pintarAjustes();
  if (btnMareo) { texto(btnMareo, 'pausa.mareoListo'); btnMareo.disabled = true; }
}
function crearPausa() {
  const seguirB = $('btnSeguir');
  if (!btnMareo && seguirB && seguirB.after) {
    btnMareo = document.createElement('button');
    btnMareo.id = 'btnMareo'; btnMareo.type = 'button'; btnMareo.className = 'btn secundario';
    texto(btnMareo, 'pausa.meMareo');
    btnMareo.addEventListener('click', meMareo);
    seguirB.after(btnMareo);
  }
  if (!btnCamPausa && seguirB && seguirB.after) {
    btnCamPausa = document.createElement('button');
    btnCamPausa.id = 'btnCamPausa'; btnCamPausa.type = 'button'; btnCamPausa.className = 'btn secundario';
    btnCamPausa.hidden = true;
    btnCamPausa.addEventListener('click', () => { Permisos.activar($('cam')).then(() => pintarPausa()); });
    seguirB.after(btnCamPausa);
  }
  const salirB = $('btnSalir');
  if (!confirmaSalir && salirB && salirB.after) {
    confirmaSalir = document.createElement('div');
    confirmaSalir.id = 'confirmaSalir'; confirmaSalir.className = 'confirma'; confirmaSalir.hidden = true;
    confirmaSalir.setAttribute('role', 'alertdialog');
    const p = document.createElement('p');
    const si = document.createElement('button'); si.type = 'button'; si.className = 'btn peligro';
    const no = document.createElement('button'); no.type = 'button'; no.className = 'btn secundario';
    texto(p, 'pausa.confirmarSalir'); texto(si, 'pausa.siSalir'); texto(no, 'pausa.noSalir');
    si.addEventListener('click', () => { pedirConfirmarSalida(false); salirAlMenu(); });
    no.addEventListener('click', () => pedirConfirmarSalida(false));
    confirmaSalir.appendChild(p); confirmaSalir.appendChild(si); confirmaSalir.appendChild(no);
    confirmaSalir._si = si; confirmaSalir._no = no;
    salirB.after(confirmaSalir);
  }
}
function pedirConfirmarSalida(on) {
  if (confirmaSalir) confirmaSalir.hidden = !on;
  $('btnSalir').hidden = !!on;
  if (on && confirmaSalir && confirmaSalir._no.focus) try { confirmaSalir._no.focus({ preventScroll: true }); } catch (e) { /* nada */ }
}
function pintarPausa() {
  texto($('btnSalir'), practicando ? 'fin.volverSala' : 'pausa.salir');
  $('pausaSiguen').hidden = !(Co.coop.enPartida && Co.conectado()) || Co.esLocal();
  pintarInfo3d();
  pedirConfirmarSalida(false);
  if (btnMareo) { const ya = settings.giro === '90' && settings.temblor === false && settings.comodo !== false; texto(btnMareo, ya ? 'pausa.mareoListo' : 'pausa.meMareo'); btnMareo.disabled = ya; }
  if (!btnCamPausa) return;
  const usa = Permisos.escenarioQuiereCamara();
  btnCamPausa.hidden = camara.activa || !usa || camara.error === 'sin-api' || camara.error === 'NotFoundError';
  texto(btnCamPausa, 'cam.activar');
}
/** Para pruebas: la confirmación de salida y el botón de cámara de la pausa. */
export function _pausa() { return { confirma: confirmaSalir, camara: btnCamPausa }; }

// B1: aviso "Reconectando con el anfitrión…" (invitado)
function mostrarReconectando(on) {
  const r = $('reconectando');
  if (!r) return;
  r.hidden = !on;
  if (on) texto($('reconectandoTexto'), 'red.reconectando');
}

/** El sello de victoria (modos/sello.js) se descarga la primera vez que hace falta; sin internet, no sale y ya. */
function verSello(s) { import('./modos/sello.js').then((m) => m.mostrar(s)).catch(() => {}); }

// Guerra contra la máquina (modos/maquina.js): se descarga al tocarla. maq: lo que pasó en el duelo que acaba de terminar.
let Maq = null, maq = null;
function jugarMaquina(otra) {
  if (esperandoCamara) return;
  prepararSensores(); // dentro del toque
  const lista = import('./modos/maquina.js').then((m) => { Maq = m; }, () => { H.avisoGlobal(t('maq.sinBajar'), 5000); });
  conTutorial(() => conCamaraLista(() => lista.then(() => {
    if (!Maq || G.estado === 'juego' || G.estado === 'pausa') return;
    Co.cerrar(); G.red = null; maq = null; Maq.jugar(settings.nombre || t('nombre.defecto'), otra === true);
  })));
}
let retoUI = null; // la pantalla del duelo que espera (modos/reto-ui.js), cuando ya se descargó
/** El duelo que espera: sin código se crea un reto; con él, se abre el que mandaron. Se descarga al usarlo. */
function abrirReto(codigo) {
  if (!codigo && (INVITADO || TiendaUI.salaBloqueada('guerra'))) { if (INVITADO) mostrar('pTitulo'); return; } // crear retos: igual que crear salas
  if (codigo) invitadoEntro = true;
  H.avisoGlobal(t('ui.abriendoReto'), 1500);
  import('./modos/reto-ui.js').then((m) => {
    retoUI = m;
    if (G.estado !== 'titulo' || Co.activo()) { if (codigo) retoPendiente = codigo; return; }
    m.abrir({ // la dirección conserva el reto hasta volver al menú: si el celular cierra la pestaña, al volver sigue ahí
      invitado: INVITADO, mostrar, activa: () => actual === 'pReto',
      puedeCrear: () => { if (G.estado !== 'titulo') salir(); return !TiendaUI.salaBloqueada('guerra'); },
      jugar: (fn) => { if (esperandoCamara) return; prepararSensores(); conTutorial(() => conCamaraLista(() => { Co.cerrar(); G.red = null; fn(); mostrar(null); avisarPunteria(); })); },
      menu: () => { salirAlMenu(); },
    }, codigo);
  }).catch(() => { H.avisoGlobal(t('ui.sinReto'), 5000); if (G.estado === 'titulo') mostrar('pTitulo'); });
}
/** La app se abrió con el enlace de un reto. Si hay partida o sala, espera al menú. */
export function entrarConReto(codigo) {
  if (!codigo) return false;
  if (G.estado !== 'titulo' || Co.activo()) { retoPendiente = codigo; H.avisoGlobal(t('ui.retoEspera'), 6000); return true; }
  abrirReto(codigo);
  return true;
}

function alFin(st) {
  if (st.reto) { // el duelo que espera tiene su propia pantalla
    revancha = false;
    if (retoUI) retoUI.alTerminar(st);
    setTimeout(() => { if (G.estado === 'fin') mostrar('pReto'); }, 900);
    if (st.sello) verSello(st.sello);
    return;
  }
  maq = Co.esLocal() && Maq ? Maq.alTerminar(st) : null;
  if (maq) { st.maquina = maq; Co.cerrar(); } // la sala era de este celular: no queda nadie esperando
  $('btnOtraVez').disabled = false; $('btnOtraVez').hidden = false; texto($('btnOtraVez'), 'fin.otraVez'); // como los dejó la revancha anterior
  const titulo = Lobby.tituloFin(st); // modos multijugador: victoria, marcador, anfitrión salió…
  if (titulo) texto($('finTitulo'), () => Lobby.tituloFin(st));
  else texto($('finTitulo'), st.coop ? 'fin.cayeronDos' : 'fin.alcanzaron');
  Lobby.fin(st);
  $('finPuntos').textContent = String(st.coop ? st.equipo : st.puntos);
  texto($('finPuntos').previousElementSibling, st.coop ? 'fin.equipo' : 'fin.puntos');
  $('finOleada').textContent = String(st.oleada);
  $('finRecord').textContent = String(st.record);
  $('finNuevo').hidden = !st.nuevo;
  texto($('btnInvitarFin'), Co.conectado() ? 'fin.volverSala' : 'fin.invitar');
  if (INVITADO) {
    // Invitado sin la app: solo "Volver a la sala" (si sigue abierta) y "Descargar la app".
    const sala = Co.conectado();
    $('btnInvitarFin').hidden = true;
    $('btnOtraVez').hidden = !sala;
    texto($('btnOtraVez'), 'fin.volverSala');
    texto($('btnMenuFin'), 'app.descargar');
    $('btnMenuFin').className = sala ? 'btn secundario' : 'btn primario grande';
  }
  // Guerra: el resultado con su marcador, medallas, rango y, a veces, una tarjeta de la tienda (guerra/resultado.js)
  if (st.versus) {
    const oferta = INVITADO ? null : TiendaUI.ofertaGuerra(st);
    import('./guerra/resultado.js').then((m) => { if (G.estado === 'fin') m.pintar(st, { oferta, ver: TiendaUI.verOferta, noGracias: TiendaUI.cerrarOferta }); }).catch(() => {});
  } else if (document.getElementById('fgResultado')) import('./guerra/resultado.js').then((m) => m.limpiar()).catch(() => {});
  revancha = !!st.versus && Co.alcanzan() && !Co.coop.anfitrionSalio;
  if (maq) {
    const m = maq; texto($('btnOtraVez'), () => (m.sigue ? t('maq.siguiente', { rival: Maq.nombre(m.sigue) }) : t('vs.revancha')));
    texto($('btnInvitarFin'), 'maq.retar'); $('btnInvitarFin').hidden = false;
    $('btnOtraVez').className = 'btn primario grande'; $('btnInvitarFin').className = 'btn secundario';
  }
  pintarRevancha();
  setTimeout(() => { if (G.estado === 'fin') mostrar('pFin'); }, 900);
  if (st.sello) verSello(st.sello);
}

// Revancha: un toque aquí y, cuando todos la pidieron, empieza sola con las mismas reglas. "Volver a la sala" sigue
// ahí para cambiar el modo o esperar a alguien más.
let revancha = false, lineaRevancha = null, fueYa = '', toqueDesde = 0;
function pintarRevancha() {
  if (!lineaRevancha) {
    lineaRevancha = document.createElement('p');
    lineaRevancha.id = 'mdRevancha'; lineaRevancha.className = 'estado'; lineaRevancha.setAttribute('role', 'status');
    $('btnOtraVez').before(lineaRevancha);
  }
  if (revancha && Co.conectado() && !Co.alcanzan()) { // Infección: quedaron menos de tres. A la sala, a invitar a otro o cambiar las reglas
    revancha = false;
    $('btnOtraVez').hidden = true; $('btnInvitarFin').hidden = false; texto($('btnInvitarFin'), 'fin.volverSala');
  }
  if (revancha && !Co.conectado()) { // se fueron todos: ya no hay con quién
    revancha = false;
    $('btnOtraVez').disabled = false; $('btnOtraVez').hidden = INVITADO; texto($('btnOtraVez'), 'fin.otraVez');
    texto($('btnInvitarFin'), 'fin.invitar');
    if (INVITADO) $('btnMenuFin').className = 'btn primario grande';
  }
  lineaRevancha.hidden = !revancha;
  if (!revancha) return;
  if (INVITADO) { $('btnInvitarFin').hidden = false; $('btnMenuFin').className = 'btn secundario'; } // también puede esperar en la sala
  const r = Co.revancha();
  const b = $('btnOtraVez');
  if (r.pedida && Co.coop.anfitrionEnSala) { volverSala(); return; } // con su "listo" puesto
  b.hidden = false;
  b.disabled = r.pedida && !(Co.coop.host && r.quieren.length);
  const ya = b.disabled ? '' : r.pedida ? 'ya' : '';
  if (ya && ya !== fueYa) toqueDesde = performance.now() + 900; // el botón cambió bajo el dedo: un doble toque no empieza sin los demás
  fueYa = ya;
  texto(b, r.pedida ? (Co.coop.host && r.quieren.length ? 'vs.empezarYa' : 'vs.revancha') : 'vs.revancha');
  lineaRevancha.classList.toggle('ok', !r.pedida && r.quieren.length > 0 && !Co.coop.anfitrionEnSala);
  texto(lineaRevancha, () => {
    const x = Co.revancha();
    return x.pedida ? (x.faltan.length ? t('vs.esperandoA', { jugador: unir(x.faltan) }) : '') : x.quieren.length ? t(x.quieren.length > 1 ? 'vs.quierenRevancha' : 'vs.quiereRevancha', { jugador: unir(x.quieren) }) : Co.coop.anfitrionEnSala ? t('vs.anfitrionEnSala', { jugador: Co.nombreDe('host') }) : '';
  });
}
function pedirRevancha() {
  if (Co.revancha().pedida) { if (Co.coop.host && performance.now() > toqueDesde) Co.empezar(); return; } // segundo toque del anfitrión: sin esperar a los demás
  prepararSensores();
  conCamaraLista(() => { if (G.estado === 'fin' && Co.conectado()) { Co.pedirRevancha(); if (G.estado === 'fin') pintarRevancha(); } });
}

// El invitado recargó la página (o el celular la cerró) en plena partida: vuelve a su puesto sin escribir nada.
// Insiste mientras el anfitrión le guarde el puesto. Tapa la pantalla: tocar lo de atrás empezaba otra cosa a medias.
let retomando = false, cancelarVuelta = null;
const SIN_VUELTA = ['partida-empezada', 'sala-llena', 'version-vieja', 'version-sala', 'version-anfitrion', 'navegador', 'cancelado'];
function taparVolviendo(on) {
  const r = $('reconectando');
  r.classList.toggle('llena', on); r.hidden = !on;
  if (!cancelarVuelta) {
    cancelarVuelta = document.createElement('button');
    cancelarVuelta.type = 'button'; cancelarVuelta.id = 'btnNoVolver'; cancelarVuelta.className = 'btn secundario';
    cancelarVuelta.addEventListener('click', () => { retomando = false; Co.cerrar(); });
    r.appendChild(cancelarVuelta);
  }
  cancelarVuelta.hidden = !on;
  if (on) { texto($('reconectandoTexto'), 'vs.volviendo'); texto(cancelarVuelta, 'vs.cancelarVuelta'); }
}
async function volverAPartida(x) {
  const hasta = performance.now() + Co.PUESTO_MS;
  let dentro = false, noEsta = 0;
  retomando = true;
  taparVolviendo(true);
  while (retomando && !Co.activo()) {
    try { dentro = await Co.unirse(x.codigo, x.nombre || t('nombre.defecto'), x); } catch (e) {
      const c = e && e.code;
      if (SIN_VUELTA.includes(c) || (c === 'sala-no-existe' && ++noEsta >= 3) || performance.now() > hasta) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  taparVolviendo(false);
  if (!Co.activo()) { retomando = false; Co.olvidarVuelta(); return false; }
  invitadoEntro = true;
  // la partida ya había terminado, o su puesto ya no estaba y la sala sigue abierta
  if (!dentro) { retomando = false; salaInvitado(); }
  else setTimeout(() => { if (retomando && G.estado === 'titulo') { retomando = false; if (Co.activo()) salaInvitado(); } }, 2500);
  return true;
}

function mostrarApp(def) {
  texto($('appTitulo'), 'app.titulo');
  texto($('appTexto'), () => {
    const nombres = G.inv.filter((w) => w.def.soloApp).map((w) => w.def.nombre.toLowerCase());
    return t('app.texto', { arma: def ? def.nombre : t('arma.esta'), lista: unir(nombres) });
  });
  appPausada = !G.coop && pausar();
  mostrar('pApp');
}
function unir(a) { return a.length <= 1 ? (a[0] || '') : t('lista.y', { a: a.slice(0, -1).join(', '), b: a[a.length - 1] }); }
function cerrarApp() {
  if (actual !== 'pApp') return; // ya se cerró (Descargar cierra con retraso: no debe tapar ni quitar lo que haya ahora)
  if (G.estado === 'pausa' && appPausada && !document.hidden) seguir(); // en Google Play sigue en pausa: al volver, "Seguir jugando"
  appPausada = false;
  if (G.estado === 'juego') mostrar(null);
  else if (G.estado === 'pausa') mostrar('pPausa');
  else if (G.estado === 'fin') mostrar('pFin');
  else mostrar('pTitulo');
}

// ------------------------------------------------------------ coop
let salaDeGuerra = false; // la sala que se va a crear es de Guerra (cobro-config: guerraGratisHasta)
function pedirNombre(modo, codigo) {
  if (modo === 'crear' && INVITADO) { mostrar('pTitulo'); return; } // sin la app no se crean salas
  if (modo === 'crear' && TiendaUI.salaBloqueada(salaDeGuerra ? 'guerra' : 'zombis')) { mostrar('pTitulo'); return; } // tras la prueba, crear salas viene con el Pase
  modoNombre = modo;
  codigoInvitacion = codigo || null;
  pedirEnlaceModo = false;
  // Al crear, el título dice qué se va a jugar (quien entra por primera vez llega aquí desde Guerra).
  const m = Lobby.opciones().modo;
  const clase = modo === 'unirse' ? 'unirse' : m === 'cuarto' ? 'cuarto' : (m === 'todos' || m === 'equipos' || m === 'infeccion') ? 'guerra' : 'crear';
  texto($('nombreTitulo'), 'nombre.' + clase + 'Titulo');
  texto($('nombreTexto'), 'nombre.' + clase + 'Texto', { codigo });
  texto($('btnNombreOk'), modo === 'unirse' ? 'nombre.entrar' : 'nombre.crear');
  $('btnNombreOk').disabled = false;
  texto($('nombreError'), () => '');
  $('btnNombreRed').hidden = true; estadoBuscar('');
  $('inNombre').value = settings.nombre || '';
  Lobby.formulario(modo); // al crear: modo de juego, mixto y máximo de jugadores
  mostrar('pNombre');
}

// En el idioma por defecto se muestra el mensaje de net.js tal cual; en otros, se traduce por código.
function mensajeError(e) {
  if (e && e.code && getLang() !== 'es' && t('red.error.' + e.code) !== 'red.error.' + e.code) return t('red.error.' + e.code);
  if (getLang() !== 'es' && e && e.message) return t('red.error');
  return (e && e.message && !/^[A-Za-z]+Error/.test(e.message)) ? e.message : t('red.error');
}

/** La app se abrió con un enlace de invitación. En plena partida o en otra sala no se interrumpe: espera al menú. */
export function entrarConSala(codigo) {
  const s = String(codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length < 4 || s.length > 8 || (Co.activo() && s === Co.coop.codigo)) return false;
  if (G.estado !== 'titulo' || Co.activo()) { salaPendiente = s; H.avisoGlobal(t('enlace.espera'), 6000); return true; }
  pedirNombre('unirse', s);
  return true;
}

// D3: la sala del enlace venció. "Pedir otro enlace" abre WhatsApp con un mensaje para quien invitó.
function pedirOtroEnlace() {
  const msg = t('nombre.pedirEnlaceTexto');
  abrirFuera(`https://wa.me/?text=${encodeURIComponent(msg)}`);
}

// En qué va quien busca la sala (net.js: joinRoom, alEstado). «ausente»: quien invitó sigue en WhatsApp; entra solo al volver.
const ESTADO_BUSCAR = { ausente: 'nombre.ausente', uniendo: 'nombre.uniendo', 'sin-servidor': 'nombre.sinServidor', 'sin-ruta': 'nombre.sinRuta' };
function estadoBuscar(x) {
  const p = $('nombreEstado');
  p.hidden = !ESTADO_BUSCAR[x];
  if (ESTADO_BUSCAR[x]) texto(p, ESTADO_BUSCAR[x]);
}
/** «¿Por qué no conecta?»: se carga al tocarlo. */
function probarRed() { import('./red-prueba.js').then((m) => m.abrir(), () => H.avisoGlobal(t('datos.noPudo'), 4000)); }

let intento = 0; // cada "Entrar" / "Crear sala": si se toca Volver, lo que llegue tarde de ese intento se descarta
async function enviarNombre(ev) {
  ev.preventDefault();
  if (pedirEnlaceModo) { pedirOtroEnlace(); return; }
  if ($('btnNombreOk').disabled) return; // ya está conectando (Enter del teclado no pasa por el botón)
  const mio = ++intento;
  const defecto = t('nombre.defecto');
  const nombre = ($('inNombre').value || '').trim().slice(0, 14) || defecto;
  settings.nombre = nombre === defecto ? '' : nombre; guardar();
  const boton = $('btnNombreOk');
  boton.disabled = true;
  texto($('nombreError'), () => '');
  $('btnNombreRed').hidden = true; estadoBuscar('');
  // Invitado y anfitrión resuelven la cámara aquí, mientras se conecta la sala: al empezar ya no hay
  // tarjeta de permiso tapando una partida que corre para todos.
  prepararSensores();
  texto(boton, modoNombre === 'unirse' ? 'nombre.entrando' : 'nombre.creando');
  // Con mala señal puede tardar hasta 10 s: a los 4 s se dice que sigue intentando.
  const lento = setTimeout(() => { if (mio === intento && actual === 'pNombre') texto(boton, 'ui.sigueConectando'); }, 4000);
  try {
    if (modoNombre === 'unirse') {
      const nota = Co.vueltaPendiente(); // estaba en esa partida hace un momento: a su puesto
      retomando = await Co.unirse(codigoInvitacion, nombre, nota && nota.codigo === codigoInvitacion ? nota : null, (x) => { if (mio === intento) estadoBuscar(x); });
      if (mio !== intento) { Co.cerrar(); return; }
      salaInvitado();
    } else {
      const code = await Co.crear(nombre, Object.assign({ codigo: codigoMio }, Lobby.opciones()));
      if (mio !== intento) { Co.cerrar(); return; } // tocó Volver mientras se creaba
      salaAnfitrion(code);
    }
  } catch (e) {
    if (e && e.code === 'cancelado') return; // tocó Volver antes de entrar: ya está en otra pantalla
    if (mio !== intento) return;
    const vencida = modoNombre === 'unirse' && e && e.code === 'sala-no-existe';
    if (INVITADO && modoNombre === 'unirse' && e && (e.code === 'sala-no-existe' || e.code === 'sala-llena')) {
      // Sin la app y sin una sala a la cual entrar: presentación con el motivo (y pedir otro enlace).
      Co.cerrar();
      limpiarUrl();
      Inv.pintar('landing', { error: mensajeError(e), pedirEnlace: vencida });
      mostrar('pPresenta');
      boton.disabled = false;
      return;
    }
    texto($('nombreError'), () => mensajeError(e));
    boton.disabled = false;
    $('btnNombreRed').hidden = !!(e && /^(version|sala-llena|partida)/.test(e.code || ''));
    pedirEnlaceModo = vencida;
    texto(boton, vencida ? 'nombre.pedirEnlace' : 'nombre.reintentar');
  } finally { clearTimeout(lento); if (mio === intento) { estadoBuscar(''); codigoMio = ''; } }
}
// Práctica en la sala: el primer nivel del Polígono mientras llega el amigo o empieza la partida. La sala sigue abierta debajo.
let practicando = false;
function practicarEnSala() {
  if (practicando || !Co.coop.s || Co.coop.enPartida) return;
  prepararSensores(); // dentro del toque
  import('./modos/poligono.js').then((m) => {
    if (practicando || !Co.coop.s || Co.coop.enPartida || actual !== 'pSala') return;
    practicando = true;
    m.practicar({ mostrar, volverAlMenu: volverDePractica });
  }).catch(() => {});
}
function volverDePractica() {
  if (!practicando) return;
  practicando = false;
  salir();
  if (!Co.coop.s) { mostrar('pTitulo'); return; }
  if (Co.coop.host) salaAnfitrion(Co.coop.codigo); else salaInvitado();
}
let toqueCerrar = -1e9;
let codigoMio = ''; // la sala que se vuelve a abrir (Co.salaPendiente)

// txt: clave de i18n o función que arma el texto (se repinta si cambia el idioma).
let ultimoEstado = null;
function estadoSala(txt, clase, params) {
  ultimoEstado = [txt, clase, params];
  if (typeof txt !== 'function') { const k = txt; txt = t(k, params); } else txt = txt();
  const p = $('salaEstado');
  p.className = 'estado sala-falta' + (clase ? ' ' + clase : '');
  p.innerHTML = '<span class="girando"></span>';
  p.appendChild(document.createTextNode(txt));
}

function salaAnfitrion(code) {
  confirmarInicio = false;
  texto($('btnEmpezar'), 'sala.empezar');
  $('salaCodigo').textContent = code;
  $('btnSalaRed').hidden = false;
  $('btnWhatsapp').hidden = false; $('btnCopiar').hidden = false; $('btnEmpezar').hidden = false;
  texto($('btnSalaCancelar'), 'sala.cancelar');
  if (Co.conectado()) {
    estadoSala('sala.estaEnSala', 'ok', { jugador: Co.coop.comp.nombre });
    $('btnEmpezar').disabled = false;
  } else {
    estadoSala('sala.esperando');
    $('btnEmpezar').disabled = true;
  }
  Lobby.pintarSala();
  mostrar('pSala');
}

function salaInvitado() {
  invitadoEntro = true;
  $('salaCodigo').textContent = Co.coop.codigo;
  $('btnSalaRed').hidden = true; $('btnWhatsapp').hidden = true; $('btnCopiar').hidden = true; $('btnEmpezar').hidden = true;
  texto($('btnSalaCancelar'), 'sala.salir');
  estadoInvitado();
  Lobby.pintarSala();
  mostrar('pSala');
}

// Lo que le toca hacer al invitado: marcar «Estoy listo» o esperar.
function estadoInvitado() {
  const c = Co.coop;
  if (c.host || c.anfitrionSalio) return;
  estadoSala(() => t(Co.coop.listo ? 'sala.conectado' : Co.coop.reglasNuevas ? 'sala.reglasNuevas' : 'sala.tocaListo', { jugador: Co.coop.comp.nombre || t('sala.tuCompanero') }), Co.coop.listo ? 'ok' : '');
}

async function copiarEnlace() {
  const url = Co.enlace();
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {
    const t = document.createElement('textarea');
    t.value = url; document.body.appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    t.remove();
  }
  H.avisoGlobal(ok ? t('sala.copiado') : t('sala.copiaEste', { url }), ok ? 2600 : 6000);
}

function abrirWhatsapp() {
  abrirFuera(Co.urlWhatsapp());
}

function salirAlMenu() {
  maq = null;
  mostrarReconectando(false);
  pausaPorRed = false;
  Co.cerrar();
  G.red = null;
  salir();
  limpiarUrl();
  mostrar('pTitulo');
}

function limpiarUrl() {
  if (/[?&]sala=/.test(location.search)) {
    const u = new URL(location.href);
    u.searchParams.delete('sala');
    history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
  }
  if (net.retoDeLaUrl()) { // el reto ya está leído: recargar o volver atrás no lo repite
    const u = new URL(location.href);
    u.searchParams.delete('reto'); u.hash = '';
    history.replaceState(null, '', u.pathname + (u.search || ''));
  }
}

// ------------------------------------------------------------ init
export function iniciarPantallas() {
  const nombre = CONFIG.nombre || '';
  $('tituloNombre').textContent = nombre;
  texto($('tituloLema'), () => (CONFIG.lema ? t('marca.lema', { lema: CONFIG.lema }) : ''));
  $('pieVersion').textContent = CONFIG.version ? `v${CONFIG.version}` : '';
  // Descarga: ficha de Google Play (marca.json > playStoreUrl) o "Muy pronto en Google Play" si está vacía.
  Inv.ponerBotonPlay($('btnDescargar'), 'app.descargar');
  if (!G.app && !INVITADO) {
    const p = document.createElement('a');
    p.className = 'btn texto';
    Inv.ponerBotonPlay(p, 'titulo.masArmas');
    $('btnCoop').after(p);
  }
  document.body.classList.toggle('invitado', INVITADO);
  Inv.iniciar({ volverSala: () => { if (Co.salaViva()) volverSala(); else mostrar('pTitulo'); }, pedirEnlace: pedirOtroEnlace });
  crearPausa();
  pintarAjustes();
  for (const id of ['pTitulo', 'pPresenta']) selectorIdiomaRapido($(id));
  EscUI.iniciarTitulo();
  applyDom(document);
  onLang(alCambiarIdioma);
  alRotar(() => { if (repintarTut) repintarTut(); });

  G.ui = { fin: alFin, app: mostrarApp };
  // Los zombis de adorno del menú no salen detrás de una sala de Guerra ni al entrar a la de un amigo: parecía que la partida
  // ya había empezado y con otro modo.
  G.sinAdorno = () => (actual === 'pNombre' && (modoNombre === 'unirse' || Lobby.opciones().modo !== 'zonas')) || (actual === 'pSala' && Co.coop.modo !== 'zonas');
  // Tienda, prueba de 3 días y bloqueos del Pase: solo con la app. El invitado de la web no ve la tienda
  // ni empieza la prueba (juega la sala con lo básico; las armas de la app le ofrecen descargarla).
  if (!INVITADO) TiendaUI.iniciar().catch((e) => console.error(e));
  Lobby.permisos.maximo = (tipo) => TiendaUI.maximoSala(tipo);
  Lobby.permisos.comoJugar = comoJugar; Lobby.permisos.practicar = practicarEnSala;
  Lobby.permisos.estilo = INVITADO ? null : TiendaUI.estilo;
  TiendaUI.alCerrar(() => { if (actual === 'pSala') Lobby.pintarSala(); });
  Lobby.permisos.pedirPase = (tipo, n) => TiendaUI.salaBloqueada(tipo, n);

  // La partida no empieza mientras la tarjeta de la cámara o el permiso del sistema esperan respuesta (B3).
  $('btnSolo').addEventListener('click', () => {
    if (INVITADO) { mostrar('pTitulo'); return; } // sin la app no se juega solo
    if (esperandoCamara) return;
    prepararSensores();
    conTutorial(() => conCamaraLista(() => EscUI.antesDeJugar(empezarSolo, ocultarPantallas)));
  });
  $('btnCoop').addEventListener('click', () => { if (INVITADO) { mostrar('pTitulo'); return; } pedirNombre('crear'); });
  // Selector de modos (Zombis / Guerra / Polígono…): www/js/modos-ui.js; contrato de ctx.ui en modos/registro.js
  ModosUI.iniciar({
    jugarSolo: () => $('btnSolo').click(),
    crearSala: (o) => {
      if (INVITADO) { mostrar('pTitulo'); return; }
      if (o) Lobby.elegir(o); salaDeGuerra = !!(o && (o.modo === 'cuarto' || o.modo === 'guerra')); pedirNombre('crear'); salaDeGuerra = false;
      // Invitar en menos toques: si ya eligió el modo y tiene nombre guardado, la sala se crea de una vez
      // (las opciones se cambian en la sala misma) y queda a un toque de WhatsApp.
      if (o && settings.nombre && actual === 'pNombre') enviarNombre({ preventDefault() {} });
    },
    retar: () => abrirReto(''), maquina: () => { if (INVITADO) { mostrar('pTitulo'); return; } jugarMaquina(); },
    prepararSensores, conTutorial, antesDeJugar: (fn) => EscUI.antesDeJugar(fn, ocultarPantallas),
    mostrar, ocultarPantallas, volverAlMenu: () => salirAlMenu(),
  });
  $('formNombre').addEventListener('submit', enviarNombre);
  $('btnNombreVolver').addEventListener('click', () => { intento++; Co.cerrar(); limpiarUrl(); mostrar('pTitulo'); });
  $('btnNombreRed').addEventListener('click', probarRed); $('btnSalaRed').addEventListener('click', probarRed);
  $('btnWhatsapp').addEventListener('click', abrirWhatsapp);
  $('btnCopiar').addEventListener('click', copiarEnlace);
  $('btnEmpezar').addEventListener('click', () => {
    if (!Co.conectado()) { estadoSala('sala.aunNoEntra'); return; }
    if (!Co.alcanzan()) { estadoSala('inf.minimo', '', { n: Co.minimo() }); return; }
    // Con jugadores sin "Estoy listo": se avisa "2 de 4 listos" y hay que tocar otra vez para empezar.
    const st = Lobby.estadoSala();
    if (st.listos < st.jugadores.length && !confirmarInicio) {
      confirmarInicio = true;
      estadoSala('sala.noTodosListos', 'error', { n: st.listos, total: st.jugadores.length });
      texto($('btnEmpezar'), 'sala.empezarIgual');
      return;
    }
    confirmarInicio = false;
    texto($('btnEmpezar'), 'sala.empezar');
    prepararSensores();
    const go = () => conCamaraLista(() => { if (Co.alcanzan()) Co.empezar(); });
    conTutorial(go);
  });
  $('btnSalaCancelar').addEventListener('click', () => {
    // Con amigos adentro, cerrar la sala los saca a todos: dos toques, como el botón Atrás.
    if (Co.coop.host && Co.conectado() && performance.now() - toqueCerrar > 3000) { toqueCerrar = performance.now(); H.avisoGlobal(t('sala.confirmaCerrar'), 3000); return; }
    salirAlMenu();
  });
  $('btnSeguir').addEventListener('click', seguirJugando);
  $('btnComoPausa').addEventListener('click', comoJugar); // a un toque, sin abrir Ajustes
  $('btnSalir').addEventListener('click', () => {
    if (practicando) { volverDePractica(); return; }
    // El anfitrión que sale termina la partida de todos: se pide confirmación (B2).
    if (Co.coop.host && Co.coop.enPartida && Co.conectado() && !Co.esLocal()) { pedirConfirmarSalida(true); return; }
    salirAlMenu();
  });
  $('btnOtraVez').addEventListener('click', () => {
    if (maq) { jugarMaquina(!maq.gano); return; }
    if (revancha && Co.conectado()) { pedirRevancha(); return; }
    if (Co.conectado()) { volverSala(); return; }
    if (INVITADO) { mostrar('pTitulo'); return; } // sin sala: descarga (el invitado no juega solo)
    if (esperandoCamara) return;
    Co.cerrar();
    prepararSensores();
    conCamaraLista(empezarSolo);
  });
  $('btnInvitarFin').addEventListener('click', () => {
    if (maq) { maq = null; salirAlMenu(); ModosUI.jugar('guerra', 'remoto'); return; }
    if (Co.conectado()) { volverSala(); return; }
    if (INVITADO) { mostrar('pTitulo'); return; } // el invitado no crea salas
    salir();
    pedirNombre('crear');
  });
  $('btnMenuFin').addEventListener('click', () => {
    if (INVITADO) { salir(); mostrar('pTitulo'); return; } // "Descargar la app": pantalla de descarga (la sala sigue)
    salirAlMenu();
  });
  $('btnAppCerrar').addEventListener('click', cerrarApp);
  $('btnDescargar').addEventListener('click', () => setTimeout(cerrarApp, 300));

  Co.coop.alUnirse = (n) => {
    if (practicando && Co.coop.host) { H.avisoGlobal(t('sala.entroPractica', { jugador: n }), 2600); setTimeout(volverDePractica, 1600); return; }
    if (actual === 'pSala' && Co.coop.host) {
      estadoSala('sala.entro', 'ok', { jugador: n });
      $('btnEmpezar').disabled = false;
      H.avisoGlobal(t('sala.seUnio', { jugador: n }), 2000);
    } else if (actual === 'pSala') salaInvitado();
  };
  // El anfitrión sin nadie todavía: si su sala se perdió de vista (volvió de WhatsApp, cambió de red) se le dice mientras vuelve.
  Co.coop.alRed = (ok) => {
    if (actual !== 'pSala' || !Co.coop.host || Co.conectado()) return;
    estadoSala(ok ? 'sala.esperando' : 'sala.volviendo');
  };
  // Un amigo más no cupo: se le dice a quien invitó, una vez por amigo cada 20 s (su celular sigue intentando).
  const noCupo = new Map();
  Co.coop.alLlena = (p) => {
    const ya = performance.now(); if (ya - (noCupo.get(p.name) || -1e9) < 20000) return;
    noCupo.set(p.name, ya);
    H.avisoGlobal(t(p.max < 8 && TiendaUI.maximoSala('guerra') < 8 ? 'sala.noCupoPase' : 'sala.noCupo', { jugador: p.name, n: p.max }), 6000);
  };
  Co.coop.alSalir = (n) => {
    if (actual === 'pSala') {
      estadoSala(() => t('sala.salio', { jugador: n || t('sala.tuCompaneroMay') }));
      if (Co.coop.host) $('btnEmpezar').disabled = !Co.conectado();
    }
    if (G.estado === 'fin') pintarRevancha();
  };
  Co.coop.alSala = () => {
    if (G.estado === 'fin') { pintarRevancha(); return; }
    if (actual !== 'pSala') return;
    if (confirmarInicio) { confirmarInicio = false; texto($('btnEmpezar'), 'sala.empezar'); estadoSala('sala.entro', 'ok', { jugador: Co.coop.comp.nombre }); }
    if (!Co.coop.host) estadoInvitado();
    Lobby.pintarSala();
    if (Co.coop.host) $('btnEmpezar').disabled = !Co.conectado();
  };
  Co.coop.alAnfitrionSalio = (enJuego) => {
    mostrarReconectando(false);
    if (practicando) { practicando = false; salir(); mostrar('pSala'); }
    if (enJuego) H.avisoGlobal(t('fin.anfitrionSalio'), 4000);
    else if (actual === 'pSala' && INVITADO) { Co.cerrar(); Inv.pintar('descarga', { aviso: t('sala.cerrada') }); mostrar('pPresenta'); }
    else if (actual === 'pSala') { estadoSala('sala.cerrada', 'error'); texto($('btnSalaCancelar'), 'sala.volverMenu'); }
    else if (INVITADO && actual === 'pPresenta') Inv.pintar('descarga', { salaViva: false });
    if (G.estado === 'fin') pintarRevancha();
  };
  // B1: el anfitrión se congeló unos segundos → "Reconectando con el anfitrión…" y la partida del invitado
  // queda en pausa; si vuelve antes de 20 s, sigue sola.
  Co.coop.alAnfitrionCallado = (callado) => {
    mostrarReconectando(callado);
    if (callado) {
      if (G.estado === 'juego' && Co.coop.enPartida && pausar()) pausaPorRed = true;
    } else if (pausaPorRed) {
      pausaPorRed = false;
      if (G.estado === 'pausa' && actual === null) { seguir(); reanudar(); }
    }
  };
  Co.coop.alError = (e) => { H.avisoGlobal(mensajeError(e), e && e.code === 'amigo-sin-ruta' ? 9000 : 3600); };
  Co.coop.alEmpezar = () => {
    practicando = false;
    Permisos.soltarParaJugar($('cam'));
    mostrar(null); avisarPunteria();
    if (retomando) { retomando = false; setTimeout(() => { if (G.estado === 'juego' && pausar()) { sinSensores = true; mostrar('pPausa'); } }, 0); }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (G.estado === 'juego') { pausar(); mostrar('pPausa'); }
      suspender();
    } else {
      if (G.estado !== 'pausa') reanudar();
      // A3: al volver (después de una llamada o de dar el permiso en los ajustes) se pide otra vez la cámara.
      if (G.estado === 'juego' || G.estado === 'pausa') Permisos.recuperar($('cam')).then(() => { if (actual === 'pPausa') pintarPausa(); });
    }
  });
  // A3: Android le quitó la cámara al juego en plena partida (otra app, videollamada): se reintenta una vez.
  alPerderCamara(() => {
    if (G.estado !== 'juego' && G.estado !== 'pausa') return;
    if (document.hidden) return; // se reintenta al volver (visibilitychange)
    // si en ese segundo volvió al menú, no se prende: ahí la cámara siempre está apagada
    setTimeout(() => { if (!camara.activa && !document.hidden && actual !== 'pTitulo' && actual !== 'pPresenta') Permisos.recuperar($('cam')); }, 1000);
  });

  // El navegador puede devolver la página tal como estaba al salir, con la sala ya cerrada: se carga de nuevo y vuelve.
  window.addEventListener('pageshow', (e) => { if (e.persisted && Co.coop.s && Co.coop.s.closed && Co.vueltaPendiente()) location.reload(); });

  // ¿Llegó con invitación?
  const sala = net.roomFromUrl(), deVuelta = Co.vueltaPendiente(), reto = net.retoDeLaUrl();
  // otro enlace de reto con el juego ya abierto: solo cambia lo que va después de #, y la página no se recarga
  window.addEventListener('hashchange', () => entrarConReto(net.retoDeLaUrl()));
  if (reto && !sala && !deVuelta) { if (INVITADO) $('btnNombreVolver').hidden = true; ocultarPantallas(); abrirReto(reto); return; }
  const entrar = () => { if (sala) pedirNombre('unirse', sala); else mostrar('pTitulo'); };
  if (deVuelta && (!sala || sala === deVuelta.codigo)) {
    if (INVITADO) $('btnNombreVolver').hidden = true;
    entrar();
    volverAPartida(deVuelta).then((ya) => { if (!ya && G.estado === 'titulo') entrar(); });
  } else if (INVITADO) {
    $('btnNombreVolver').hidden = true; // con el enlace solo se entra a esa sala
    if (sala) pedirNombre('unirse', sala);
    else mostrar('pTitulo'); // presentación con el botón de descarga
  } else if (sala) pedirNombre('unirse', sala);
  else {
    mostrar('pTitulo');
    // Android cerró el juego mientras el anfitrión mandaba el enlace: se abre la misma sala, con el mismo código.
    const mia = Co.salaPendiente();
    if (mia) {
      pedirNombre('crear');
      if (actual === 'pNombre') { codigoMio = mia.codigo; $('inNombre').value = mia.nombre || $('inNombre').value; enviarNombre({ preventDefault() {} }); }
    }
  }
  if (/[?&]red=1\b/.test(location.search)) probarRed();
}

// Al cambiar de idioma: ajustes, HUD y textos que no se repintan solos.
function alCambiarIdioma() {
  pintarAjustes();
  H.resetHud();
  if (G.estado === 'juego' || G.estado === 'pausa' || G.estado === 'fin') actualizarHud();
  if (ultimoEstado) estadoSala(...ultimoEstado);
  if (repintarTut) repintarTut();
}

function volverSala() {
  Co.volverASala();
  salir();
  if (Co.coop.host) salaAnfitrion(Co.coop.codigo);
  else salaInvitado();
}

export { actualizarHud };
