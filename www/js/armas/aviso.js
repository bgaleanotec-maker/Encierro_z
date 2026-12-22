// Aviso de luces (fotosensibilidad). Sale una sola vez, antes de la primera partida. Hasta que la
// persona elige, el juego usa destellos suaves y no prende el flash del celular.
import { avisoPendiente, responderAviso } from './destello.js';
import { t } from '../i18n.js';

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
