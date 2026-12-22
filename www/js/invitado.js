// Pantalla de presentación y de descarga para quien juega en la web sin la app (ver acceso.js).
//   'landing'  → sin enlace de sala (o sala vencida/llena): nombre, lema, tres dibujos, botón de
//                Google Play ("Muy pronto" mientras marca.json > playStoreUrl esté vacío) y la política.
//   'descarga' → al terminar la partida, al salir o si se cerró la sala: "Descarga Encierro Z para
//                jugar cuando quieras…", Google Play y, si la sala sigue abierta, "Volver a la sala".
// Los dibujos se hacen en canvas (sin imágenes externas).
import { CONFIG } from './config.js';
import { urlPlayStore } from './acceso.js';
import { t, texto, onLang } from './i18n.js';

const $ = (id) => document.getElementById(id);
const PRIM = () => CONFIG.colorPrimario || '#c8102e';

export const estado = { modo: '', error: '', aviso: '', pedirEnlace: false, salaViva: false };
let ganchos = { volverSala: null, pedirEnlace: null };
let fotos = null;

/**
 * Pone un enlace de descarga: a la ficha de Google Play si existe, o "Muy pronto en Google Play"
 * (sin enlace, para no llevar a una página de error). textoClave: el texto cuando sí hay ficha.
 */
export function ponerBotonPlay(a, textoClave = 'inv.descargar') {
  if (!a) return;
  const url = urlPlayStore();
  if (url) {
    a.href = url;
    if (a.setAttribute) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); a.setAttribute('aria-disabled', 'false'); }
    if (a.classList) a.classList.remove('pronto');
    texto(a, textoClave);
  } else {
    if (a.removeAttribute) { a.removeAttribute('href'); a.removeAttribute('target'); } else a.href = '';
    if (a.setAttribute) { a.setAttribute('aria-disabled', 'true'); a.setAttribute('role', 'note'); }
    if (a.classList) a.classList.add('pronto');
    texto(a, 'inv.pronto');
  }
}

// ---------------------------------------------------------------- dibujos
function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function zombi(g, x, y, s) {
  g.fillStyle = '#4d6b4a';
  g.beginPath(); g.arc(x, y - s * 0.95, s * 0.3, 0, 6.28); g.fill();
  rr(g, x - s * 0.36, y - s * 0.62, s * 0.72, s * 1.1, s * 0.16); g.fill();
  g.fillRect(x - s * 0.75, y - s * 0.5, s * 0.42, s * 0.12); // brazos al frente
  g.fillRect(x + s * 0.33, y - s * 0.46, s * 0.42, s * 0.12);
  g.fillStyle = '#ffcf4a'; g.fillRect(x - s * 0.14, y - s * 1.0, s * 0.08, s * 0.05); g.fillRect(x + s * 0.06, y - s * 1.0, s * 0.08, s * 0.05);
}
function celular(g, x, y, w, h) {
  g.fillStyle = '#20262a'; g.strokeStyle = '#8a9499'; g.lineWidth = 2;
  rr(g, x, y, w, h, Math.min(w, h) * 0.16); g.fill(); g.stroke();
  g.fillStyle = '#2d3a3f'; rr(g, x + 3, y + 4, w - 6, h - 8, 5); g.fill();
}
function mira(g, x, y, r) {
  g.strokeStyle = '#fff'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(x, y, r, 0, 6.28); g.moveTo(x - r - 4, y); g.lineTo(x + r + 4, y); g.moveTo(x, y - r - 4); g.lineTo(x, y + r + 4); g.stroke();
}
// 1. Tu cuarto con un zombi y la mira encima.
function dibujoCasa(g) {
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, 112); g.lineTo(60, 92); g.lineTo(180, 92); g.lineTo(240, 112); // piso
  g.moveTo(60, 92); g.lineTo(60, 10); g.moveTo(180, 92); g.lineTo(180, 10); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(140, 30, 30, 62); // puerta
  zombi(g, 118, 100, 42);
  mira(g, 118, 62, 9);
}
// 2. Celular de frente con flechas de giro.
function dibujoApuntar(g) {
  celular(g, 96, 24, 48, 92);
  zombi(g, 120, 82, 22); mira(g, 120, 62, 5);
  g.strokeStyle = PRIM(); g.lineWidth = 3.5; g.lineCap = 'round';
  g.beginPath(); g.arc(120, 70, 68, Math.PI * 0.85, Math.PI * 1.15); g.stroke();
  g.beginPath(); g.arc(120, 70, 68, -Math.PI * 0.15, Math.PI * 0.15); g.stroke();
}
// 3. Dos celulares unidos por un enlace verde.
function dibujoAmigos(g) {
  celular(g, 32, 30, 46, 84); celular(g, 162, 30, 46, 84);
  zombi(g, 55, 90, 18); zombi(g, 185, 90, 18);
  g.strokeStyle = '#1fa855'; g.lineWidth = 3; g.setLineDash([6, 5]);
  g.beginPath(); g.moveTo(82, 72); g.quadraticCurveTo(120, 40, 158, 72); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#1fa855'; g.beginPath(); g.arc(120, 52, 11, 0, 6.28); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(120, 52, 5, 0.5, 5.6); g.stroke();
}
const DIBUJOS = [['inv.foto1', dibujoCasa], ['inv.foto2', dibujoApuntar], ['inv.foto3', dibujoAmigos]];

function pintarFotos() {
  const caja = $('presFotos');
  if (!caja) return;
  if (!fotos) {
    fotos = [];
    for (const [clave, fn] of DIBUJOS) {
      const fig = document.createElement('figure');
      fig.className = 'pres-foto';
      const c = document.createElement('canvas');
      c.width = 480; c.height = 300;
      if (c.setAttribute) c.setAttribute('aria-hidden', 'true');
      const cap = document.createElement('figcaption');
      fig.appendChild(c); fig.appendChild(cap); caja.appendChild(fig);
      fotos.push({ c, cap, clave, fn });
    }
  }
  for (const f of fotos) {
    texto(f.cap, f.clave);
    const g = f.c.getContext && f.c.getContext('2d');
    if (!g) continue;
    g.setTransform(f.c.width / 240, 0, 0, f.c.height / 150, 0, 0);
    g.clearRect(0, 0, 240, 150);
    g.fillStyle = '#0d1012'; g.fillRect(0, 0, 240, 150);
    try { f.fn(g); } catch (e) { /* un dibujo que falla no tumba la pantalla */ }
  }
}

// ---------------------------------------------------------------- pantalla
/**
 * Prepara el contenido de pPresenta (quien la muestra es screens.js).
 * modo: 'landing' | 'descarga'. o: { error, aviso, pedirEnlace, salaViva }
 */
export function pintar(modo, o = {}) {
  estado.modo = modo === 'descarga' ? 'descarga' : 'landing';
  estado.error = o.error || ''; estado.aviso = o.aviso || '';
  estado.pedirEnlace = !!o.pedirEnlace; estado.salaViva = !!o.salaViva;
  repintar();
}

function repintar() {
  if (!estado.modo) return;
  const landing = estado.modo === 'landing';
  const n = $('presNombre'); if (n) n.textContent = CONFIG.nombre || '';
  texto($('presLema'), () => (CONFIG.lema ? t('marca.lema', { lema: CONFIG.lema }) : ''));
  const av = $('presAviso');
  if (av) { av.hidden = !(estado.error || estado.aviso); texto(av, () => estado.error || estado.aviso); }
  const msg = $('presMensaje');
  if (msg) { msg.hidden = false; texto(msg, landing ? 'inv.landingTexto' : 'inv.descargaTitulo'); }
  const fot = $('presFotos');
  if (fot) fot.hidden = !landing;
  if (landing) pintarFotos();
  ponerBotonPlay($('btnPlay'));
  const sala = $('btnPresSala');
  if (sala) sala.hidden = landing || !estado.salaViva;
  const enl = $('btnPresEnlace');
  if (enl) enl.hidden = !estado.pedirEnlace;
  const priv = $('presPrivacidad');
  if (priv) { priv.hidden = !CONFIG.politicaPublicada; priv.href = 'privacidad.html'; texto(priv, 'priv.enlace'); }
}

/** Botones: volverSala() y pedirEnlace() los pone screens.js. */
export function iniciar(g) {
  ganchos = Object.assign(ganchos, g || {});
  const sala = $('btnPresSala');
  if (sala) { texto(sala, 'fin.volverSala'); sala.addEventListener('click', () => { if (ganchos.volverSala) ganchos.volverSala(); }); }
  const enl = $('btnPresEnlace');
  if (enl) { texto(enl, 'nombre.pedirEnlace'); enl.addEventListener('click', () => { if (ganchos.pedirEnlace) ganchos.pedirEnlace(); }); }
  onLang(repintar);
}

/** Para pruebas: lo que se ve en la pantalla. */
export function _vista() {
  const b = $('btnPlay');
  return {
    modo: estado.modo, play: b ? b.textContent : '', playHref: b ? b.href || '' : '',
    mensaje: $('presMensaje') ? $('presMensaje').textContent : '', aviso: $('presAviso') && !$('presAviso').hidden ? $('presAviso').textContent : '',
    volverSala: !!$('btnPresSala') && !$('btnPresSala').hidden, pedirEnlace: !!$('btnPresEnlace') && !$('btnPresEnlace').hidden,
    fotos: !!$('presFotos') && !$('presFotos').hidden, privacidad: $('presPrivacidad') ? $('presPrivacidad').href : '',
  };
}
