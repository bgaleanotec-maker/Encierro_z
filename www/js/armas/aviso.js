// Aviso de luces (fotosensibilidad). Sale una sola vez, antes de la primera partida. Hasta que la
// persona elige, el juego usa destellos suaves y no prende el flash del celular.
import { avisoPendiente, responderAviso } from './destello.js';
import { t, onLang } from '../i18n.js';

/** Muestra el aviso si hace falta y llama a listo() al terminar (o de una vez si ya se respondió). */
export function avisoLuces(listo) {
  if (!avisoPendiente() || typeof document === 'undefined') { listo(); return false; }
  const f = document.createElement('div');
  f.className = 'aviso-luces';
  f.setAttribute('role', 'alertdialog');
  f.setAttribute('aria-modal', 'true');
  f.setAttribute('aria-label', t('luces.titulo'));
  const caja = document.createElement('div');
  const p = (etiqueta, clave, clase) => { const e = document.createElement(etiqueta); e.textContent = t(clave); if (clase) e.className = clase; caja.appendChild(e); return e; };
  p('h2', 'luces.titulo'); p('p', 'luces.texto');
  const si = p('button', 'luces.con', 'btn primario'), no = p('button', 'luces.sin', 'btn');
  const elegir = (v) => { responderAviso(v); f.remove(); listo(); };
  si.addEventListener('click', () => elegir(true));
  no.addEventListener('click', () => elegir(false));
  p('small', 'luces.cambiar');
  f.appendChild(caja);
  document.body.appendChild(f);
  no.focus({ preventScroll: true }); // lo más seguro queda seleccionado
  return true;
}

// Primer aviso: «¿Tienes 18 años o más?» (Brian, 24 dic: el juego es para mayores de 18). Sale una sola vez en este aparato, antes
// del nombre y de la cámara, también para quien entra por el enlace de una sala o de un reto. Quien dice que no, no juega.
// No se pide ni se guarda la fecha de nacimiento: solo que ya respondió que sí.

const CLAVE = 'sv.edad.v1';
let capa = null, ui = null;

export function respondida() { try { return localStorage.getItem(CLAVE) === 'si'; } catch (e) { return false; } }
/** Para pruebas: la capa abierta (o null) y lo que muestra: { capa, textos, si, no }. */
export function _capa() { return capa && ui; }

/** Pregunta si hace falta y llama a listo() cuando dice que sí (o de una vez si ya había respondido). */
export function pedirEdad(listo) {
  if (respondida() || typeof document === 'undefined') { listo(); return false; }
  capa = document.createElement('div');
  capa.className = 'aviso-luces edad-capa'; // mismo aspecto, y Atrás y los gestos ya la tratan como un aviso que pide decidir
  capa.setAttribute('role', 'alertdialog');
  capa.setAttribute('aria-modal', 'true');
  const caja = document.createElement('div');
  capa.appendChild(caja);
  const pintar = (no) => {
    caja.textContent = ''; while (caja.firstChild) caja.removeChild(caja.firstChild);
    ui = { capa, textos: [], si: null, no: null };
    const p = (etiqueta, clave, clase) => { const e = document.createElement(etiqueta); e.textContent = t(clave); if (clase) e.className = clase; caja.appendChild(e); ui.textos.push(e.textContent); return e; };
    capa.setAttribute('aria-label', t(no ? 'edad.noTitulo' : 'edad.pregunta'));
    if (no) { p('h2', 'edad.noTitulo'); p('p', 'edad.noTexto'); return; }
    p('h2', 'edad.pregunta'); p('p', 'edad.texto');
    const si = p('button', 'edad.si', 'btn primario'), nob = p('button', 'edad.no', 'btn');
    ui.si = si; ui.no = nob;
    si.addEventListener('click', () => {
      try { localStorage.setItem(CLAVE, 'si'); } catch (e) { /* nada */ }
      capa.remove(); capa = ui = null; listo();
    });
    nob.addEventListener('click', () => { capa.dataset.no = '1'; pintar(true); });
  };
  pintar(false);
  onLang(() => { if (capa) pintar(!!capa.dataset.no); });
  document.body.appendChild(capa);
  return true;
}
