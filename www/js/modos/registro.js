// Registro de modos de juego. Cada modo se registra aquí y la pantalla de inicio
// los lista en el selector (Zombis / Guerra / Polígono / ...): www/js/modos-ui.js.
// Contrato:
//   registrarModo({
//     id: 'zombis' | 'guerra' | 'poligono' | ...,
//     nombreKey: 'modo.zombis.nombre',   // clave i18n
//     descKey: 'modo.zombis.desc',        // clave i18n (una línea)
//     orden: 10,                          // posición en el selector
//     multijugador: true|false,           // si ofrece "Con amigos"
//     gratisSiempre: true|false,          // sigue disponible tras la prueba de 3 días
//     botones: [{ id, key }],             // opcional; por defecto "Solo" (id 'solo') y, si es multijugador,
//                                         // "Con amigos" (id 'amigos'). key = clave i18n del botón.
//     iniciar(ctx),                       // arranca el modo; ctx lo arma screens.js (ver abajo)
//   })
// ctx = {
//   modo: <id>, con: <id del botón tocado: 'solo' | 'amigos' | ...>,
//   ui: {
//     jugarSolo(),                 // partida de zombis solo (sensores, tutorial, escenario)
//     crearSala(opcionesSala),     // pide el nombre y crea la sala con esas opciones (ver lobby.elegir)
//     prepararSensores(),          // cámara, giroscopio y audio (llamar dentro del toque)
//     conTutorial(fn),             // muestra el tutorial la primera vez y luego fn()
//     antesDeJugar(fn),            // escenario / calibración de piso y luego fn()
//     mostrar(idPantalla|null),    // null = en juego (HUD)
//     ocultarPantallas(),
//     volverAlMenu(),
//   },
// }
const modos = new Map();
const oyentes = new Set();
export function registrarModo(def) {
  if (!def?.id || typeof def.iniciar !== 'function') throw new Error('modo inválido');
  modos.set(def.id, { orden: 50, multijugador: false, gratisSiempre: false, ...def });
  for (const f of oyentes) { try { f(def.id); } catch (e) { /* nada */ } }
}
export function listarModos() { return [...modos.values()].sort((a, b) => a.orden - b.orden); }
export function modo(id) { return modos.get(id) || null; }
/** Aviso cuando se registra un modo (p. ej. uno que carga tarde). Devuelve la función para dejar de oír. */
export function alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); }
/** Botones de un modo (los declarados o los de por defecto). */
export function botonesDe(def) {
  if (Array.isArray(def.botones) && def.botones.length) return def.botones;
  const b = [{ id: 'solo', key: 'sel.solo' }];
  if (def.multijugador) b.push({ id: 'amigos', key: 'sel.amigos' });
  return b;
}
