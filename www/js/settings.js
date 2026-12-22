// Ajustes y récord guardados en el dispositivo.
const KEY = 'sv.ajustes.v1';
const KEY_BEST = 'sv.record.v1';

// orientacion: 'vertical' (por defecto, celular de pie como un arma) | 'horizontal' | 'auto'
// mano: 'der' (por defecto) | 'izq' — espeja los controles.
// flash: LED del celular al disparar y como linterna · destellos: fogonazos fuertes en pantalla ·
// avisoLuz: ya respondió el aviso de luces (antes de eso no hay LED) · audio3d: sonido con dirección.
// numerosDano: números de daño sobre los impactos (apagado por defecto).
const DEF = { sonido: true, vibracion: true, sacudir: true, numerosDano: false, flash: true, destellos: true, avisoLuz: false, audio3d: true, sens: 1, tutorialVisto: false, nombre: '', orientacion: 'vertical', mano: 'der' };
const VALIDOS = { orientacion: ['vertical', 'horizontal', 'auto'], mano: ['der', 'izq'] };

function leer() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = Object.assign({}, DEF, JSON.parse(raw));
      for (const k in VALIDOS) if (!VALIDOS[k].includes(o[k])) o[k] = DEF[k];
      return o;
    }
  } catch (e) { /* almacenamiento no disponible */ }
  return Object.assign({}, DEF);
}

export const settings = leer();

export function guardar() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* nada */ }
}

export function record() {
  try { return parseInt(localStorage.getItem(KEY_BEST) || '0', 10) || 0; } catch (e) { return 0; }
}

export function guardarRecord(v) {
  try { localStorage.setItem(KEY_BEST, String(v | 0)); } catch (e) { /* nada */ }
}

export function vibrar(p) {
  if (!settings.vibracion) return;
  try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* nada */ }
}
