// Nivel del arma en el HUD: cinco rayitas junto al nombre; la que sigue se va llenando con el uso.
import { nivel, avance, NIVEL_MAX } from './niveles.js';
import { t } from '../i18n.js';

let cont = null, rayas = [], ult = '';
export function pintarNivel(id) {
  if (typeof document === 'undefined') return;
  const n = nivel(id), a = Math.round(avance(id) * 20) / 20, k = `${id}|${n}|${a}`;
  if (k === ult) return;
  ult = k;
  if (!cont) {
    const base = document.getElementById('armaNombre');
    if (!base) return;
    cont = document.createElement('span');
    cont.className = 'arma-nivel';
    for (let i = 0; i < NIVEL_MAX; i++) { const r = document.createElement('i'), b = document.createElement('b'); r.appendChild(b); cont.appendChild(r); rayas.push(b); }
    base.after(cont);
  }
  for (let i = 0; i < NIVEL_MAX; i++) rayas[i].style.transform = `scaleX(${i < n ? 1 : i === n ? a : 0})`;
  cont.setAttribute('aria-label', t('nivel.aria', { n, max: NIVEL_MAX }));
}
