// ÚNICO archivo que se toca para cambiar el cobro de Encierro Z.
//
// Aquí se decide: el interruptor del proveedor (simulado o Google Play), la URL del servidor que
// verifica compras, cuántos días dura la prueba gratis, qué se vende (ids de Play Console), qué abre
// cada producto, la regla Zombis/Guerra y qué queda gratis al terminar la prueba.
// Lo leen www/js/cuenta.js, www/js/prueba.js y www/js/tienda.js. Nada más hay que tocar.
//
// PRECIOS: la app NUNCA fija un precio. En la app el precio y la moneda los da Google Play según el
// país del jugador (Digital Goods API). Las únicas cifras de precio del código están en el bloque
// marcado «PRECIOS» de abajo:
//   - PRECIOS_REFERENCIA: lo que muestra la demo web, siempre con el rótulo «Precio de referencia»;
//   - PRECIOS_PLAY_CONSOLE: la lista sugerida para escribir en Play Console (la app no la lee).
// Una prueba automática (tests/tienda/tienda.test.mjs) falla si aparece un precio fuera de ese bloque.
//
// IDS ESTABLES (regla de Google): un id de producto, de plan base o de oferta no se puede cambiar ni
// reutilizar después de creado. Por eso:
//   - los ids no llevan precio ni duración (así pueden cambiar sin crear otro producto);
//   - para retirar un producto se pone activo: false. NO se borra la entrada: quien ya lo compró
//     dejaría de tenerlo al restaurar.

function congelar(o) {
  for (const k of Object.keys(o)) if (o[k] && typeof o[k] === 'object') congelar(o[k]);
  return Object.freeze(o);
}

const HORA = 3600 * 1000;

export const COBRO = congelar({
  // ------------------------------------------------------------------ interruptor
  // 'simulado': sin cobros reales. En localhost (o con tiendaSimulada en marca.json) la tienda hace
  //             compras de prueba con el aviso «Compra de prueba — no se cobra nada»; en la app de
  //             Play dice «Disponible pronto»; en la web pública, «Disponible en la app».
  // 'play':     Google Play Billing dentro de la TWA (Digital Goods API + Payment Request).
  //             Solo cobra si además hay verificarUrl (sin servidor, Google reembolsa a los 3 días).
  proveedor: 'simulado',
  // https://… del servidor que verifica cada compra con la Google Play Developer API y hace el
  // acknowledge. Vacío = no existe todavía. Contrato en docs/monetizacion.md.
  verificarUrl: '',
  // Segundos de espera al verificador antes de dar la compra por no verificada (se reintenta al restaurar).
  verificarEsperaS: 12,

  // ------------------------------------------------------------------ prueba gratis
  prueba: {
    dias: 3, // empieza con la primera partida de Zombis (no al instalar; el Polígono no la gasta)
  },

  // ------------------------------------------------------------------ reglas de acceso
  // Modos de cobro: 'zombis' (solo, cooperativo, zonas), 'guerra' (versus) y 'poligono' (práctica).
  reglas: {
    // Las ventajas pagadas (munición ilimitada, kit) solo cuentan aquí. En Guerra, solo cosméticos.
    ventajasEn: ['zombis'],
    cosmeticosEn: ['zombis', 'guerra', 'poligono'],
    // Tras la prueba y sin Pase, en Zombis solo estas armas.
    armasGratis: ['pistola'],
    // Aquí el Pase no bloquea armas: el Polígono es gratis siempre y en Guerra todos los de la sala
    // usan el mismo arsenal (el que paga no le gana al que no paga).
    armasLibresEn: ['poligono', 'guerra'],
    // Escenarios que siguen gratis tras la prueba.
    escenariosGratis: ['casa', 'apagon', 'niebla'],
    // Modos que se pueden CREAR gratis tras la prueba. Unirse a una sala por invitación: siempre.
    modosGratis: ['zombis', 'zonas', 'poligono'],
  },

  // ------------------------------------------------------------------ productos
  // tipo: 'suscripcion' (Play «Suscripciones») | 'consumible' (Play «Productos únicos», se consume y
  //       se puede volver a comprar) | 'permanente' (Play «Productos únicos», se compra una vez).
  // clave: prefijo de los textos de la tienda en www/i18n (tienda.item.<clave>.*).
  // da: qué abre. orden: posición en la tienda.
  productos: [
    {
      id: 'pase_3m', tipo: 'suscripcion', activo: true, orden: 10, clave: 'pase',
      // Plan base de renovación automática cada 3 meses. Dejar UN solo plan base activo: la compra
      // desde la TWA (Payment Request con el sku) usa el plan base de la suscripción.
      plan: { id: 'cada-3-meses', renovable: true, periodo: 'P3M' },
      // Ofertas de Play (prueba gratis de Play, descuentos). Vacío al lanzar: la prueba de 3 días es
      // del juego y no cobra sola; una oferta de prueba de Play sí cobra al terminar.
      ofertas: [],
      da: { nivel: 'completo' }, // todas las armas, modos y escenarios mientras esté vigente
    },
    {
      id: 'municion_24h', tipo: 'consumible', activo: true, orden: 20, clave: 'municion',
      horas: 24, // desde la compra; comprar otra vez suma 24 h más
      da: { ventaja: 'municionInfinita' },
    },
    {
      id: 'kit_supervivencia', tipo: 'consumible', activo: true, orden: 30, clave: 'kit',
      cargas: 3, // una carga por partida de Zombis
      da: { ventaja: 'kit', contenido: { vendas: 2, botiquines: 1, granadas: 2 } },
    },
    { id: 'skin_oxido', tipo: 'permanente', activo: true, orden: 40, clave: 'skinOxido', da: { aspecto: { cuerpo: '#7a4a2a', detalle: '#c46a2e' } } },
    { id: 'skin_camuflaje', tipo: 'permanente', activo: true, orden: 41, clave: 'skinCamuflaje', da: { aspecto: { cuerpo: '#4b5a3a', detalle: '#8a8a5c' } } },
    { id: 'skin_oro', tipo: 'permanente', activo: true, orden: 42, clave: 'skinOro', da: { aspecto: { cuerpo: '#b8902c', detalle: '#f2d16b' } } },
  ],
});

// ------------------------------------------------------------------ textos para Play Console
// Lo que se copia en Play Console (la tienda del juego usa www/i18n). Límites de Google: nombre hasta
// 55 caracteres (se recomiendan 25), descripción de producto único hasta 200, suscripción hasta 4
// beneficios de 40 caracteres que no mencionan precio ni prueba gratis.
export const FICHAS_PLAY = congelar({
  pase_3m: {
    es: { nombre: 'Pase Encierro 3 meses', beneficios: ['Todas las armas', 'Todos los modos, Guerra incluida', 'Todos los escenarios', 'Crea salas para tus amigos'] },
    en: { nombre: 'Encierro Pass 3 months', beneficios: ['Every weapon', 'Every mode, War included', 'Every scenario', 'Create rooms for your friends'] },
  },
  municion_24h: {
    es: { nombre: 'Munición ilimitada 24 h', descripcion: 'Reserva infinita en todas tus armas durante 24 horas desde la compra. Solo en Zombis. Si ya está activa, suma 24 h. No se renueva.' },
    en: { nombre: 'Unlimited ammo 24 h', descripcion: 'Infinite reserve for all your weapons for 24 hours from purchase. Zombies only. If already active, adds 24 h. Does not renew.' },
  },
  kit_supervivencia: {
    es: { nombre: 'Kit de supervivencia', descripcion: 'Para 3 partidas de Zombis: cada una empieza con +2 vendas, +1 botiquín y +2 granadas. No se renueva.' },
    en: { nombre: 'Survival kit', descripcion: 'For 3 Zombies matches: each starts with +2 bandages, +1 medkit and +2 grenades. Does not renew.' },
  },
  skin_oxido: {
    es: { nombre: 'Aspecto Óxido', descripcion: 'Acabado oxidado para todas tus armas, para siempre. Solo se ve: no da ventaja.' },
    en: { nombre: 'Rust skin', descripcion: 'Rusty finish for all your weapons, forever. Looks only: no advantage.' },
  },
  skin_camuflaje: {
    es: { nombre: 'Aspecto Camuflaje', descripcion: 'Camuflaje verde para todas tus armas, para siempre. Solo se ve: no da ventaja.' },
    en: { nombre: 'Camo skin', descripcion: 'Green camo for all your weapons, forever. Looks only: no advantage.' },
  },
  skin_oro: {
    es: { nombre: 'Aspecto Oro', descripcion: 'Acabado dorado para todas tus armas, para siempre. Solo se ve: no da ventaja.' },
    en: { nombre: 'Gold skin', descripcion: 'Gold finish for all your weapons, forever. Looks only: no advantage.' },
  },
});

// ---------------------------------------------------------------------------------------- PRECIOS
// inicio-precios-referencia
// Demo web (proveedor simulado o web pública). Siempre se muestra con «Precio de referencia».
export const PRECIOS_REFERENCIA = congelar({
  COP: { pase_3m: 9900, municion_24h: 5000, kit_supervivencia: 5000, skin_oxido: 3900, skin_camuflaje: 3900, skin_oro: 3900 },
  USD: { pase_3m: 4.99, municion_24h: 1.49, kit_supervivencia: 1.49, skin_oxido: 0.99, skin_camuflaje: 0.99, skin_oro: 0.99 },
});
// Sugeridos para escribir en Play Console por país (la app no lee esta tabla). pase / paquete
// (munición y kit) / aspecto. Colombia y el Pase en dólares: decisión de Brian; el resto, sugerencia.
// porConfirmar: no abrir ese país hasta revisarlo (impuesto o moneda).
export const PRECIOS_PLAY_CONSOLE = congelar([
  { pais: 'CO', nombre: 'Colombia', moneda: 'COP', pase: 9900, paquete: 5000, aspecto: 3900 },
  { pais: 'US', nombre: 'Estados Unidos', moneda: 'USD', pase: 4.99, paquete: 1.49, aspecto: 0.99 },
  { pais: 'EC', nombre: 'Ecuador', moneda: 'USD', pase: 4.99, paquete: 1.49, aspecto: 0.99 },
  { pais: 'PA', nombre: 'Panamá', moneda: 'USD', pase: 4.99, paquete: 1.49, aspecto: 0.99 },
  { pais: 'SV', nombre: 'El Salvador', moneda: 'USD', pase: 4.99, paquete: 1.49, aspecto: 0.99 },
  { pais: 'MX', nombre: 'México', moneda: 'MXN', pase: 59, paquete: 29, aspecto: 19 },
  { pais: 'CL', nombre: 'Chile', moneda: 'CLP', pase: 2900, paquete: 1490, aspecto: 990 },
  { pais: 'PE', nombre: 'Perú', moneda: 'PEN', pase: 9.9, paquete: 4.9, aspecto: 3.9, porConfirmar: true },
  { pais: 'AR', nombre: 'Argentina', moneda: 'ARS', pase: 4900, paquete: 2500, aspecto: 1600, porConfirmar: true },
  { pais: 'ES', nombre: 'España y zona euro', moneda: 'EUR', pase: 4.99, paquete: 1.49, aspecto: 0.99 },
]);
// fin-precios-referencia

// ------------------------------------------------------------------ ayudas
export function producto(id, cfg = COBRO) {
  return cfg.productos.find((p) => p.id === id) || null;
}

/** Ids en el orden de la tienda (solo los activos). */
export function idsTienda(cfg = COBRO) {
  return cfg.productos.filter((p) => p.activo).sort((a, b) => a.orden - b.orden).map((p) => p.id);
}

/** Duración de la prueba en milisegundos. */
export function duracionPruebaMs(cfg = COBRO) {
  return Math.max(0, Number(cfg.prueba.dias) || 0) * 24 * HORA;
}

const ID_PRODUCTO = /^[a-z0-9][a-z0-9_.]{0,39}$/; // Play: minúsculas, números, _ y . (suscripción: máx. 40)
const ID_PLAN = /^[a-z0-9][a-z0-9-]{0,62}$/; // Play: minúsculas, números y guiones

/** Revisa la configuración. Devuelve la lista de errores ([] = bien). La usan las pruebas. */
export function revisar(cfg = COBRO, fichas = FICHAS_PLAY) {
  const e = [];
  if (!['simulado', 'play'].includes(cfg.proveedor)) e.push(`proveedor desconocido: ${cfg.proveedor}`);
  if (cfg.verificarUrl && !/^https:\/\/[^\s/]+/.test(cfg.verificarUrl)) e.push('verificarUrl debe empezar por https://');
  if (!(Number(cfg.prueba.dias) >= 0)) e.push('prueba.dias debe ser 0 o más');
  const r = cfg.reglas;
  if (r.ventajasEn.includes('guerra')) e.push('en Guerra no se venden ventajas');
  if (!r.armasLibresEn.includes('guerra')) e.push('en Guerra todos usan el mismo arsenal');
  if (!r.armasLibresEn.includes('poligono') || !r.modosGratis.includes('poligono')) e.push('el Polígono es gratis siempre');
  if (!r.armasGratis.length) e.push('tras la prueba debe quedar al menos un arma gratis');
  const ids = new Set();
  for (const p of cfg.productos) {
    if (!ID_PRODUCTO.test(p.id) || p.id.startsWith('android.test')) e.push(`id inválido para Play: ${p.id}`);
    if (ids.has(p.id)) e.push(`id repetido: ${p.id}`);
    ids.add(p.id);
    if (!['suscripcion', 'consumible', 'permanente'].includes(p.tipo)) e.push(`${p.id}: tipo desconocido`);
    if (typeof p.clave !== 'string' || !p.clave) e.push(`${p.id}: falta clave`);
    if (!p.da || typeof p.da !== 'object') e.push(`${p.id}: falta da`);
    if (p.tipo === 'suscripcion') {
      if (!p.plan || !ID_PLAN.test(p.plan.id || '')) e.push(`${p.id}: plan base inválido`);
      for (const o of p.ofertas || []) if (!ID_PLAN.test(o.id || '')) e.push(`${p.id}: oferta inválida ${o.id}`);
    }
    if (p.tipo === 'consumible' && !(p.horas > 0) && !(p.cargas > 0)) e.push(`${p.id}: consumible sin horas ni cargas`);
    if (p.tipo === 'permanente' && !(p.da && p.da.aspecto)) e.push(`${p.id}: permanente sin aspecto`);
    const f = fichas[p.id];
    if (!f) { e.push(`${p.id}: falta su ficha de Play Console`); continue; }
    for (const l of ['es', 'en']) {
      const x = f[l];
      if (!x || !x.nombre || x.nombre.length > 55) e.push(`${p.id}.${l}: nombre vacío o de más de 55 caracteres`);
      if (p.tipo === 'suscripcion') {
        if (!Array.isArray(x.beneficios) || x.beneficios.length > 4 || x.beneficios.some((b) => !b || b.length > 40)) e.push(`${p.id}.${l}: hasta 4 beneficios de 40 caracteres`);
      } else if (!x.descripcion || x.descripcion.length > 200) e.push(`${p.id}.${l}: descripción vacía o de más de 200 caracteres`);
    }
  }
  return e;
}
