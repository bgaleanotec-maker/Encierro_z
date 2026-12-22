// Qué puede hacer el jugador ahora mismo. Funciones puras: reciben la memoria, la
// configuración y la hora. No tocan pantalla, red ni almacenamiento (se prueban en Node).
export const HORA = 3600e3;
export const DIA = 24 * HORA;

const permite = (lista, id) => lista === '*' || (Array.isArray(lista) && lista.includes(id));

/** Suma meses de calendario (31 ene + 1 mes = último día de febrero). */
export function sumarMeses(ms, n) {
  const d = new Date(ms), dia = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo));
  return d.getTime();
}

/** { estado: 'sin_empezar' | 'activa' | 'terminada', fin, queda (ms), pocoTiempo } */
export function prueba(mem, cfg, ahora) {
  const dur = cfg.prueba.dias * DIA;
  if (!mem.prueba) return { estado: dur > 0 ? 'sin_empezar' : 'terminada', fin: 0, queda: dur, pocoTiempo: false };
  const fin = mem.prueba + dur;
  const queda = Math.max(0, fin - ahora);
  return { estado: queda > 0 ? 'activa' : 'terminada', fin, queda, pocoTiempo: queda > 0 && queda <= cfg.prueba.avisoHoras * HORA };
}

/** ¿Sirve todavía esta compra guardada? */
export function compraVale(c, cfg, ahora) {
  if (!c || c.usada) return false;
  if (c.vence && ahora >= c.vence) return false;            // fecha dada por el servidor
  if (c.ausente) {                                          // Google dejó de listarla
    if (c.venceAprox && ahora >= c.venceAprox) return false;
    if (ahora - c.ausente >= cfg.cobro.horasGracia * HORA) return false;
  }
  return true;
}

/** Pase vigente: { activo, vence, aprox } */
export function pase(mem, cfg, ahora) {
  for (const p of cfg.productos) {
    if (p.tipo !== 'pase') continue;
    const c = mem.compras[p.id];
    if (!compraVale(c, cfg, ahora)) continue;
    if (ahora - mem.revisado > cfg.cobro.diasSinConexion * DIA) continue; // hay que conectarse
    // La fecha aproximada solo se muestra; si ya pasó (hubo una extensión) no se inventa otra.
    const vence = c.vence || (c.venceAprox > ahora ? c.venceAprox : 0);
    return { activo: true, producto: p.id, vence, aprox: !c.vence };
  }
  return { activo: false, producto: '', vence: 0, aprox: false };
}

/** 'pase' | 'prueba' | 'basico'. La prueba sin empezar cuenta como prueba: todo está abierto. */
export function nivel(mem, cfg, ahora) {
  if (pase(mem, cfg, ahora).activo) return 'pase';
  return prueba(mem, cfg, ahora).estado === 'terminada' ? 'basico' : 'prueba';
}

export function reglasDe(cfg, modoJuego) {
  const k = cfg.modoDe[modoJuego] || 'guerra';
  return { modo: k, ...cfg.modos[k] };
}

/**
 * Permisos para una partida o para pintar el menú.
 * ctx: { modo: 'solo'|'zonas'|'todos'|…, invitado: entra a la sala de otra persona, web: sin app }
 */
export function permisos(mem, cfg, ahora, ctx = {}) {
  const r = reglasDe(cfg, ctx.modo || 'solo');
  const niv = ctx.web ? 'invitado' : nivel(mem, cfg, ahora);
  const propio = ctx.web ? cfg.niveles.invitado : niv === 'basico' ? cfg.niveles.basico : cfg.niveles.completo;
  const inv = cfg.niveles.invitado;
  const arma = (id) => r.armasIguales || permite(propio.armas, id) || (!!ctx.invitado && permite(inv.armas, id));
  return {
    nivel: niv,
    modo: r.modo,
    arma,
    escenario: (id) => !!ctx.invitado || permite(propio.escenarios, id),
    jugar: !!ctx.invitado || (!ctx.web && (r.gratis || permite(propio.modos, r.modo))),
    crearSala: !ctx.web && !!propio.crearSala,
    ventajas: r.ventajas && !ctx.web,
    tienda: !ctx.web,
  };
}

/** Efectos de los paquetes activos para una partida. Vacío donde el modo no admite ventajas. */
export function ventajas(mem, cfg, ahora, ctx = {}) {
  const v = { municionIlimitada: false, granadas: 0, botiquines: 0, vidas: 0, gastar: [] };
  if (!permisos(mem, cfg, ahora, ctx).ventajas) return v;
  for (const p of cfg.productos) {
    if (p.tipo !== 'consumible') continue;
    const a = mem.activos[p.id];
    if (!a) continue;
    if (p.horas && ahora >= a.hasta) continue;
    if (p.da.municionIlimitada) v.municionIlimitada = true;
    for (const k of ['granadas', 'botiquines', 'vidas']) v[k] += p.da[k] || 0;
    if (p.partidas) v.gastar.push(p.id);
  }
  return v;
}

/** Deja la memoria en una forma conocida aunque el almacenamiento venga dañado. */
export function sanear(g) {
  const num = (x) => (Number.isFinite(x) && x > 0 ? x : 0);
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const o = obj(g);
  const mem = { v: 1, visto: num(o.visto), prueba: num(o.prueba), revisado: num(o.revisado), compras: {}, activos: {}, porConsumir: [], aspectos: {} };
  for (const [k, c] of Object.entries(obj(o.compras))) {
    if (c && typeof c.token === 'string' && c.token) mem.compras[k] = { token: c.token, fecha: num(c.fecha), vence: num(c.vence), venceAprox: num(c.venceAprox), ausente: num(c.ausente), usada: c.usada === true, local: c.local === true };
  }
  for (const [k, a] of Object.entries(obj(o.activos))) if (a) mem.activos[k] = { desde: num(a.desde), hasta: num(a.hasta) };
  if (Array.isArray(o.porConsumir)) mem.porConsumir = o.porConsumir.filter((x) => x && typeof x.token === 'string' && typeof x.id === 'string').map((x) => ({ id: x.id, token: x.token })).slice(0, 50);
  for (const [k, a] of Object.entries(obj(o.aspectos))) if (typeof a === 'string') mem.aspectos[k] = a;
  return mem;
}
