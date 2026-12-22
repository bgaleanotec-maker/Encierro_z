// Textos de la tienda (ES y EN). Viven aquí para no tocar www/i18n; las cantidades salen de config.js.
import { getLang } from '../i18n.js';

const ES = {
  tienda: 'Tienda', cerrar: 'Cerrar', volver: 'Volver al juego',
  simulada: 'Tienda simulada: no se cobra nada y los precios son de ejemplo.',
  prueba: 'Prueba gratis', pruebaSin: 'Tienes {dias} días con todo abierto. Empiezan en tu primera partida.',
  pruebaQueda: 'Te quedan {tiempo} con todo abierto.', pruebaLuego: 'Al terminar no se cobra nada: sigues gratis con la pistola y en las salas a las que te inviten.',
  pruebaFin: 'Tu prueba terminó', pruebaFinX: 'Sigues gratis con la pistola y en las salas a las que te inviten.',
  paseActivo: 'Pase activo', paseVence: 'Vence el {fecha}.', paseVenceAprox: 'Vence hacia el {fecha}.', paseSinFecha: 'La fecha de vencimiento está en Google Play.',
  pase: 'Pase de {n} meses', paseX: 'Todas las armas, modos y escenarios, y crear salas con tus amigos.', pasePago: 'Un solo pago. No se renueva solo.',
  municion: 'Munición ilimitada {h} h', municionX: 'Disparas sin recargar y sin quedarte sin balas en Zombis. Las {h} horas empiezan cuando la actives.',
  kit: 'Kit de supervivencia', kitX: 'Para una partida de Zombis: {g} granadas, {b} botiquines y {v} vida extra.',
  paquetes: 'Paquetes para Zombis', aspectos: 'Aspectos de armas', aspectosX: 'Solo cambian el color.',
  aspecto_pistola_oxido: 'Pistola Óxido', aspecto_escopeta_selva: 'Escopeta Selva', aspecto_rifle_cuarentena: 'Rifle Cuarentena',
  comprar: 'Comprar', comprarAria: 'Comprar {producto} por {precio}', extender: 'Extender', activar: 'Activar', usarKit: 'Usar en la próxima', guardarKit: 'Guardar',
  listo: 'Lo tienes, sin activar.', activo: 'Activa: quedan {tiempo}.', kitActivo: 'Listo para tu próxima partida de Zombis.',
  poner: 'Poner', quitar: 'Quitar', puesto: 'Puesto', sinPrecio: 'Sin precio',
  restaurar: 'Restaurar compras', guerra: 'Las ventajas sirven solo en Zombis. En Guerra todos llevan las mismas armas.',
  sinTienda: 'No pudimos conectar con Google Play.', reintentar: 'Reintentar', comprando: 'Abriendo Google Play…',
  ok_pase: 'Pase activado. ¡A jugar!', ok_consumible: 'Comprado. Actívalo cuando quieras.', ok_permanente: 'Comprado y puesto.',
  ok_restaurar: 'Compras restauradas: {n}.', nada_restaurar: 'No hay compras por restaurar en esta cuenta de Google.', pend_restaurar: 'Hay un pago en proceso. Se activa solo cuando se apruebe.',
  'r_cancelado': 'Compra cancelada. No se cobró nada.', 'r_rechazado': 'El pago fue rechazado. Prueba con otro medio de pago.',
  'r_no-completada': 'La compra no se completó.', 'r_pendiente': 'Tu pago está en proceso. Se activa solo cuando se apruebe.',
  'r_por-comprobar': 'Recibimos tu pago y falta comprobarlo. Se activa solo al volver la conexión.', 'r_no-comprobada': 'No pudimos comprobar la compra con Google. Toca Restaurar compras en unos minutos.',
  'r_sin-conexion': 'Sin conexión con Google Play. Revisa tu internet y reintenta.', 'r_ya-lo-tienes': 'Ya lo tienes.', 'r_en-partida': 'La tienda abre al terminar la partida.',
  'r_error': 'Algo falló y la compra no se completó. Intenta de nuevo.',
  barraPrueba: 'Prueba gratis: {tiempo}', barraSin: 'Prueba gratis: {dias} días', barraFin: 'Ver el Pase', barraPase: 'Pase activo',
  bloqArma: '{arma}: se abre con el Pase. Está en la Tienda.', bloqSala: 'Crear salas se abre con el Pase. Entrar a las de tus amigos es gratis.', bloqModo: 'Este modo se abre con el Pase.', bloqEsc: 'Este escenario se abre con el Pase.', verPase: 'Ver el Pase',
  dias: '{n} días', dia: '1 día', horas: '{n} h', min: '{n} min', y: '{a} y {b}',
  simTitulo: 'Compra simulada', simTexto: '{producto} · {precio}. No se cobra nada.', simComprar: 'Simular pago aprobado', simPendiente: 'Simular pago en proceso', simRechazar: 'Simular pago rechazado', simCancelar: 'Cancelar',
};
const EN = {
  tienda: 'Store', cerrar: 'Close', volver: 'Back to the game',
  simulada: 'Simulated store: nothing is charged and prices are examples.',
  prueba: 'Free trial', pruebaSin: 'You get {dias} days with everything open. They start with your first game.',
  pruebaQueda: '{tiempo} left with everything open.', pruebaLuego: 'Nothing is charged when it ends: you keep playing free with the pistol and in rooms you are invited to.',
  pruebaFin: 'Your trial ended', pruebaFinX: 'You keep playing free with the pistol and in rooms you are invited to.',
  paseActivo: 'Pass active', paseVence: 'Ends on {fecha}.', paseVenceAprox: 'Ends around {fecha}.', paseSinFecha: 'You can see the end date in Google Play.',
  pase: '{n}-Month Pass', paseX: 'All weapons, modes and scenarios, plus creating rooms with your friends.', pasePago: 'One payment. It does not renew by itself.',
  municion: 'Unlimited ammo {h} h', municionX: 'Shoot without reloading or running out of ammo in Zombies. The {h} hours start when you activate it.',
  kit: 'Survival kit', kitX: 'For one Zombies game: {g} grenades, {b} medkits and {v} extra life.',
  paquetes: 'Zombies packs', aspectos: 'Weapon skins', aspectosX: 'They only change the color.',
  aspecto_pistola_oxido: 'Rust Pistol', aspecto_escopeta_selva: 'Jungle Shotgun', aspecto_rifle_cuarentena: 'Quarantine Rifle',
  comprar: 'Buy', comprarAria: 'Buy {producto} for {precio}', extender: 'Extend', activar: 'Activate', usarKit: 'Use next game', guardarKit: 'Save it',
  listo: 'Yours, not activated yet.', activo: 'Active: {tiempo} left.', kitActivo: 'Ready for your next Zombies game.',
  poner: 'Equip', quitar: 'Remove', puesto: 'Equipped', sinPrecio: 'No price',
  restaurar: 'Restore purchases', guerra: 'Advantages work only in Zombies. In War everyone carries the same weapons.',
  sinTienda: 'We could not connect to Google Play.', reintentar: 'Retry', comprando: 'Opening Google Play…',
  ok_pase: 'Pass activated. Go play!', ok_consumible: 'Purchased. Activate it whenever you want.', ok_permanente: 'Purchased and equipped.',
  ok_restaurar: 'Purchases restored: {n}.', nada_restaurar: 'There are no purchases to restore in this Google account.', pend_restaurar: 'A payment is being processed. It activates by itself once approved.',
  'r_cancelado': 'Purchase cancelled. Nothing was charged.', 'r_rechazado': 'The payment was declined. Try another payment method.',
  'r_no-completada': 'The purchase was not completed.', 'r_pendiente': 'Your payment is being processed. It activates by itself once approved.',
  'r_por-comprobar': 'We received your payment and still need to check it. It activates by itself once you are back online.', 'r_no-comprobada': 'We could not check the purchase with Google. Tap Restore purchases in a few minutes.',
  'r_sin-conexion': 'No connection to Google Play. Check your internet and retry.', 'r_ya-lo-tienes': 'You already have it.', 'r_en-partida': 'The store opens when the game ends.',
  'r_error': 'Something failed and the purchase was not completed. Try again.',
  barraPrueba: 'Free trial: {tiempo}', barraSin: 'Free trial: {dias} days', barraFin: 'See the Pass', barraPase: 'Pass active',
  bloqArma: '{arma}: unlocked with the Pass. Find it in the Store.', bloqSala: 'Creating rooms needs the Pass. Joining your friends is free.', bloqModo: 'This mode needs the Pass.', bloqEsc: 'This scenario needs the Pass.', verPase: 'See the Pass',
  dias: '{n} days', dia: '1 day', horas: '{n} h', min: '{n} min', y: '{a} and {b}',
  simTitulo: 'Simulated purchase', simTexto: '{producto} · {precio}. Nothing is charged.', simComprar: 'Simulate approved payment', simPendiente: 'Simulate pending payment', simRechazar: 'Simulate declined payment', simCancelar: 'Cancel',
};
export const TEXTOS = { es: ES, en: EN };

export function tt(k, params) {
  const L = TEXTOS[getLang()] || ES;
  const s = L[k] !== undefined ? L[k] : ES[k];
  if (s === undefined) return k;
  return s.replace(/\{(\w+)\}/g, (m, x) => (params && params[x] !== undefined ? String(params[x]) : m));
}

/** "2 días y 5 h", "3 h y 10 min", "8 min". Redondea hacia abajo, con 1 min de mínimo. */
export function tiempo(ms) {
  const min = Math.max(1, Math.floor(ms / 60e3)), d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  const dd = d === 1 ? tt('dia') : tt('dias', { n: d });
  const par = (a, b) => tt('y', { a, b });
  if (d) return h ? par(dd, tt('horas', { n: h })) : dd;
  if (h) return m ? par(tt('horas', { n: h }), tt('min', { n: m })) : tt('horas', { n: h });
  return tt('min', { n: m });
}
export function fecha(ms) {
  try { return new Intl.DateTimeFormat(getLang(), { day: 'numeric', month: 'long', year: 'numeric' }).format(ms); } catch (e) { return new Date(ms).toISOString().slice(0, 10); }
}
