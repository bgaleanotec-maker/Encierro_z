// Ajustes y récord guardados en el dispositivo.
const KEY = 'sv.ajustes.v1';
const KEY_BEST = 'sv.record.v1';

// orientacion: 'vertical' (por defecto, celular de pie como un arma) | 'horizontal' | 'auto'
// mano: 'der' (por defecto) | 'izq' — espeja los controles.
// flash: LED del celular al disparar y como linterna · destellos: fogonazos fuertes en pantalla ·
// avisoLuz: ya respondió el aviso de luces (antes de eso no hay LED) · audio3d: sonido con dirección.
// numerosDano: números de daño sobre los impactos (apagado por defecto).
// sacudir: sacudir el celular para recargar. temblor: la pantalla tiembla con los pasos de los zombis grandes
// y las explosiones (son dos ajustes distintos: apagar uno no apaga el otro).
// brillo: brillo de la imagen de la cámara (0,7 a 1,6; luz.js). mostrarFps: contador de cuadros en pantalla.
// giro: ancho del arco donde aparecen los zombis: '90' | '120' (por defecto, contra el mareo) | '180' | '360'. Ver comodo.js.
// guiaPendiente: acaba de ver las tarjetas del tutorial y falta la guía jugable con blanco (guia.js) · pistaRecarga / pistaCambio: pistas de una vez.
// cubrirse: bajar el celular para cubrirse y recargar (cubrirse.js) · pistaCubrirse: cuántas veces salió la pista (hasta 3, o hasta usarlo).
// comodo: viñeta al girar rápido y aviso de descanso cada 20 min (contra el mareo).
// desenfoque: el fondo se ve borroso mientras se recarga (destruccion/tiro.js).
// camaraLenta: el tiro que decide la baja, en cámara lenta (guerra/vital.js).
<<<<<<< HEAD
// mejoras: entre oleadas de Zombis solo se escoge una mejora de tres (mejoras.js).
// calidad: 'auto' (el juego se ajusta solo al celular) | 'alta' | 'ahorro' (batería y celulares sencillos). Ver rendimiento.js.
const DEF = { sonido: true, mejoras: true, vibracion: true, sacudir: true, temblor: true, numerosDano: false, flash: true, destellos: true, avisoLuz: false, audio3d: true, brillo: 1, mostrarFps: false, sens: 1, tutorialVisto: false, nombre: '', orientacion: 'vertical', mano: 'der', calidad: 'auto', giro: '120', comodo: true, desenfoque: true, guiaPendiente: false, pistaRecarga: false, recargasJustas: 0, pistaCambio: false, cubrirse: true, pistaCubrirse: 0, camaraLenta: true };
=======
// ensordece: el sonido se tapa un instante cuando algo explota muy cerca (audio.js: estallido).
// calidad: 'auto' (el juego se ajusta solo al celular) | 'alta' | 'ahorro' (batería y celulares sencillos). Ver rendimiento.js.
const DEF = { sonido: true, vibracion: true, sacudir: true, temblor: true, numerosDano: false, flash: true, destellos: true, avisoLuz: false, audio3d: true, brillo: 1, mostrarFps: false, sens: 1, tutorialVisto: false, nombre: '', orientacion: 'vertical', mano: 'der', calidad: 'auto', giro: '120', comodo: true, desenfoque: true, guiaPendiente: false, pistaRecarga: false, recargasJustas: 0, pistaCambio: false, cubrirse: true, pistaCubrirse: 0, camaraLenta: true, ensordece: true };
>>>>>>> x-explosion2
// Con "Quitar animaciones" encendido en el celular, el temblor de pantalla empieza apagado (se puede prender).
try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) DEF.temblor = false; } catch (e) { /* nada */ }
const RANGOS = { sens: [0.4, 2.2], brillo: [0.7, 1.6] };
const VALIDOS = { orientacion: ['vertical', 'horizontal', 'auto'], mano: ['der', 'izq'], calidad: ['auto', 'alta', 'ahorro'], giro: ['90', '120', '180', '360'] };

function leer() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = Object.assign({}, DEF, JSON.parse(raw));
      for (const k in VALIDOS) if (!VALIDOS[k].includes(o[k])) o[k] = DEF[k];
      // Datos dañados o de otra versión: un texto en la sensibilidad daba NaN en la puntería y no se podía jugar.
      for (const k in DEF) if (typeof o[k] !== typeof DEF[k]) o[k] = DEF[k];
      for (const k in RANGOS) if (!(o[k] >= RANGOS[k][0] && o[k] <= RANGOS[k][1])) o[k] = DEF[k];
      o.nombre = o.nombre.slice(0, 14);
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
