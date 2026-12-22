// Luz de la imagen de la cámara: brillo (ajuste "Brillo"), aviso de poca luz con linterna, contraste extra
// para zombis y arma sobre fondos oscuros, y la clase del cuerpo que quita el tinte y aclara la viñeta.
// La medición la hace camera.js (salud); aquí solo se aplica lo que se ve.
import { camara, salud, alCambiarSalud, UMBRAL_OSCURA } from './camera.js';
import * as Esc from './escenarios.js';
import { settings } from './settings.js';
import { luzAmbiente } from './world.js';
import { linternaManual, linternaDisponible } from './armas/destello.js';
import { t, onLang } from './i18n.js';

export const BRILLO_MIN = 0.7, BRILLO_MAX = 1.6;
const doc = () => (typeof document !== 'undefined' ? document : null);
const $ = (id) => { const d = doc(); return d ? d.getElementById(id) : null; };

let linternaPedida = false, cerrado = false, aviso = null;

/** Brillo del video: el ajuste de la persona, más un empujón automático cuando la imagen llega oscura. */
export function brilloVideo() {
  const base = Math.max(BRILLO_MIN, Math.min(BRILLO_MAX, +settings.brillo || 1));
  if (!camara.activa || salud.virtual || salud.luz < 0) return base; // va de a poco: con 0,14 o más no aclara nada
  const extra = Math.max(1, Math.min(1.8, 0.14 / Math.max(0.02, salud.luz)));
  return Math.round(base * extra * 100) / 100;
}

/** Contraste para dibujar: crece cuanto más oscura llega la imagen. */
export function contrasteDe(luz, verCam) {
  if (!verCam) return 0;
  if (!(luz >= 0)) return 0;
  return Math.max(0, Math.min(1, (0.22 - luz) / 0.16));
}

export function aplicarLuz() {
  if (!camara.activa && linternaPedida) soltarLinterna();
  const verCam = Esc.verCamara();
  luzAmbiente.contraste = contrasteDe(salud.luz, verCam);
  const v = $('cam');
  if (v && v.style) {
    const b = brilloVideo();
    const f = b === 1 ? '' : `brightness(${b})`;
    if (v.style.filter !== f) v.style.filter = f;
  }
  const d = doc();
  const poca = camara.activa && salud.oscura && !salud.virtual;
  if (d && d.body) {
    d.body.classList.toggle('poca-luz', poca);
    d.body.classList.toggle('camara-virtual', camara.activa && salud.virtual);
  }
  if (!poca) cerrado = false; // la próxima vez que oscurezca, el aviso vuelve a salir
  pintarAviso(poca && verCam && Esc.actual().capa !== 'linterna');
}

// ------------------------------------------------------------------ aviso "Hay poca luz"
function crearAviso() {
  const d = doc();
  if (aviso || !d || !d.body || !d.createElement) return aviso;
  aviso = d.createElement('div');
  aviso.id = 'pocaLuz'; aviso.className = 'poca-luz-aviso'; aviso.setAttribute('role', 'status'); aviso.hidden = true;
  aviso.innerHTML = '<span></span><button type="button" class="btn peque"></button><button type="button" class="cerrar" aria-label="x">×</button>';
  const btn = aviso.querySelector('button.btn'), x = aviso.querySelector('button.cerrar');
  btn.addEventListener('click', () => { linternaPedida = !linternaPedida; linternaManual(linternaPedida); pintarAviso(true); });
  x.addEventListener('click', () => { cerrado = true; pintarAviso(false); });
  d.body.appendChild(aviso);
  return aviso;
}
function pintarAviso(ver) {
  const mostrar = (ver && !cerrado) || linternaPedida;
  if (!mostrar && !aviso) return;
  const a = crearAviso();
  if (!a) return;
  a.hidden = !mostrar;
  if (!mostrar) return;
  a.querySelector('span').textContent = t(linternaPedida ? 'luz.linternaPuesta' : 'luz.poca');
  const btn = a.querySelector('button.btn');
  btn.textContent = t(linternaPedida ? 'luz.apagarLinterna' : 'luz.usarLinterna');
  btn.hidden = !linternaPedida && !linternaDisponible();
  a.querySelector('button.cerrar').setAttribute('aria-label', t('luz.cerrar'));
}
/** Apaga la linterna pedida (al salir de la partida). */
export function soltarLinterna() { if (linternaPedida) { linternaPedida = false; linternaManual(false); } pintarAviso(false); }

export function iniciarLuz() {
  alCambiarSalud(aplicarLuz);
  Esc.alCambiar(aplicarLuz);
  onLang(() => pintarAviso(!!(aviso && !aviso.hidden)));
  aplicarLuz();
}
export { UMBRAL_OSCURA };
/** Para pruebas: el elemento del aviso de poca luz (o null si nunca hizo falta). */
export function elementoAviso() { return aviso; }
