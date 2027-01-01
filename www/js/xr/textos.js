// Textos del modo AR (propios, para no tocar los diccionarios del juego mientras otros los editan).
// Usa el mismo idioma guardado que el juego (sv.idioma.v1) o el del navegador.
const ES = {
  noSoportado: 'Tu celular o navegador no tiene AR; usa el modo normal.',
  noSeguro: 'El modo AR necesita abrir el juego con HTTPS.',
  sinChrome: 'Abre el juego en Chrome para Android con ARCore (Servicios de Google Play para AR).',
  rechazado: 'No se pudo abrir la cámara de AR. Revisa el permiso de cámara y vuelve a intentar.',
  escanear: 'Mueve el celular despacio: primero el piso, luego las paredes y los muebles',
  colocarPuerta: 'Toca para poner la Puerta del encierro',
  colocarMision: 'Toca para poner un punto de misión ({n} de {max}) o empieza',
  misionesListas: 'Listo. Toca «Empezar»',
  ocupado: 'Ahí hay un mueble: escoge un lugar libre del piso',
  piso: 'Piso',
  pared: 'Pared',
  mueble: 'Mueble',
  muyCerca: 'Muy cerca de otro punto: aléjate un poco',
  empezar: 'Empezar',
  salir: 'Salir',
  disparar: 'Disparar',
  oleada: 'Oleada {n}',
  quedan: '{n} zombis',
  vida: 'Vida',
  bajas: 'Bajas',
  fuera: 'Vuelve al área de juego',
  fueraSub: 'Te alejaste más de {m} m del punto de inicio. El juego está en pausa.',
  rastreo: 'Se perdió el rastreo: apunta a una zona con luz y textura',
  fin: 'Caíste',
  finSub: 'Oleada {oleada} · {bajas} bajas · {puntos} puntos',
  mision_botiquin: 'Botiquín: +40 de vida',
  mision_municion: 'Caja de munición recogida',
  mision_generador: 'Generador encendido',
  sinProfundidad: 'Tu celular no mide profundidad: los muebles no taparán a los zombis.',
  seguridad: 'Despeja el área: nada de escaleras, ventanas ni objetos en el piso. No corras.',
  entrar: 'Entendido, entrar en AR',
  modoAR: 'Modo AR (beta)',
  volver: 'Volver al juego',
  comprobando: 'Comprobando si tu celular tiene AR…',
  listoAR: 'Tu celular tiene AR. Párate en un espacio despejado.',
};

const EN = {
  noSoportado: "Your phone or browser doesn't support AR; use the normal mode.",
  noSeguro: 'AR mode needs the game to be opened over HTTPS.',
  sinChrome: 'Open the game in Chrome for Android with ARCore (Google Play Services for AR).',
  rechazado: "Couldn't open the AR camera. Check the camera permission and try again.",
  escanear: 'Move the phone slowly: first the floor, then walls and furniture',
  colocarPuerta: 'Tap to place the Lockdown Door',
  colocarMision: 'Tap to place a mission point ({n} of {max}) or start',
  misionesListas: 'Ready. Tap “Start”',
  ocupado: 'There is furniture there: pick a free spot on the floor',
  piso: 'Floor',
  pared: 'Wall',
  mueble: 'Furniture',
  muyCerca: 'Too close to another point: move a little',
  empezar: 'Start',
  salir: 'Exit',
  disparar: 'Fire',
  oleada: 'Wave {n}',
  quedan: '{n} zombies',
  vida: 'Health',
  bajas: 'Kills',
  fuera: 'Go back to the play area',
  fueraSub: 'You moved more than {m} m from the starting point. The game is paused.',
  rastreo: 'Tracking lost: point at a well-lit, textured area',
  fin: 'You fell',
  finSub: 'Wave {oleada} · {bajas} kills · {puntos} points',
  mision_botiquin: 'Med kit: +40 health',
  mision_municion: 'Ammo box picked up',
  mision_generador: 'Generator on',
  sinProfundidad: "Your phone doesn't measure depth: furniture won't hide the zombies.",
  seguridad: 'Clear the area: no stairs, windows or objects on the floor. Don’t run.',
  entrar: 'Got it, enter AR',
  modoAR: 'AR mode (beta)',
  volver: 'Back to the game',
  comprobando: 'Checking whether your phone supports AR…',
  listoAR: 'Your phone supports AR. Stand in a clear space.',
};

function idioma() {
  let c = null;
  try { c = localStorage.getItem('sv.idioma.v1'); } catch (e) { /* sin almacenamiento */ }
  if (!c && typeof navigator !== 'undefined') c = navigator.language || '';
  return String(c || 'es').toLowerCase().startsWith('en') ? 'en' : 'es';
}

export function tx(clave, params) {
  const dic = idioma() === 'en' ? EN : ES;
  const s = dic[clave] || ES[clave] || clave;
  return s.replace(/\{(\w+)\}/g, (m, k) => (params && params[k] !== undefined ? String(params[k]) : m));
}
