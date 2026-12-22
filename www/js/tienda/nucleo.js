// Corazón de la tienda: prueba de 3 días, compras, activación de paquetes y sincronización.
// Recibe por parámetro el proveedor de pagos, el almacenamiento y el reloj, así que se prueba
// completo en Node y cambiar de proveedor no toca nada de aquí.
//
// Orden de una compra (importa: si Google no recibe la confirmación en 3 días, devuelve el dinero):
//   pagar → comprobar → guardar en el celular → confirmar a Google.
// Un paquete se gasta en Google al ACTIVARLO, no al comprarlo. Mientras no se active, Google lo
// sigue listando, y por eso reaparece al reinstalar o cambiar de celular sin necesidad de cuenta.
//
// Proveedor (ver proveedores/*.js):
//   nombre, simulado, confirma (¿puede confirmar la compra desde el celular?)
//   iniciar() → bool
//   detalles(productos) → [{ id, precio, titulo }]
//   comprar(producto, { jugador }) → { ok, compra:{ token, fecha, confirmada, vence } } | { ok:false, razon }
//   compras(productos) → [{ id, token, fecha, confirmada, pendiente, vence }]   (lanza error si no hay red)
//   confirmar(token), consumir(token)                                          (lanzan error si fallan)
import { TIENDA } from './config.js';
import * as D from './derechos.js';

const CLAVE = 'sv.tienda.v1';
const MARGEN_RELOJ = 10 * 60e3;       // cambios de hora pequeños no cuentan
const SALTO_MAX = 60 * D.DIA;         // un salto mayor suele ser un reloj dañado: no se recuerda

export function crearTienda({ cfg = TIENDA, proveedor = null, verificar = null, almacen = null, reloj = Date.now, jugador = () => '' } = {}) {
  const claveCompras = `sv.tienda.${proveedor ? proveedor.nombre : 'apagado'}.v1`; // lo simulado nunca se mezcla con lo real
  const oyentes = new Set();
  const precios = new Map();
  let mem = cargar();
  let vistoGuardado = mem.visto;
  let listo = false, ocupado = false, sincronizando = null, partida = null;

  // ---------------------------------------------------------------- memoria
  function leer(k) { try { return JSON.parse(almacen.getItem(k) || 'null') || {}; } catch (e) { return {}; } }
  function cargar() {
    const a = leer(CLAVE), b = leer(claveCompras);
    return D.sanear({ ...b, visto: a.visto, prueba: a.prueba, aspectos: a.aspectos });
  }
  function guardar() {
    const { visto, prueba, aspectos, compras, activos, revisado, porConsumir } = mem;
    vistoGuardado = visto;
    try {
      almacen.setItem(CLAVE, JSON.stringify({ visto, prueba, aspectos }));
      almacen.setItem(claveCompras, JSON.stringify({ compras, activos, revisado, porConsumir }));
    } catch (e) { /* lleno o bloqueado: sigue en memoria */ }
  }
  function avisar() { for (const f of Array.from(oyentes)) { try { f(); } catch (e) { /* un oyente roto no tumba a los demás */ } } }

  // Hora que no retrocede: atrasar el reloj del celular no alarga la prueba ni los paquetes.
  function ahora() {
    const real = reloj();
    if (real < mem.visto - MARGEN_RELOJ) return mem.visto;
    if (!mem.visto || (real > mem.visto && real - mem.visto < SALTO_MAX)) mem.visto = real;
    if (mem.visto - vistoGuardado > MARGEN_RELOJ) guardar();
    return real;
  }

  const buscar = (id) => cfg.productos.find((p) => p.id === id) || null;
  const abierta = () => !!proveedor && listo;

  // Sin confirmación desde el celular ni servidor, Google reembolsaría lo que no se gasta.
  // En ese caso solo se venden consumibles, y se gastan en el momento de comprarlos.
  const puedeConfirmar = () => !!proveedor && (proveedor.confirma || !!verificar);
  const vendible = (p) => !!p && p.activo && abierta() && precios.has(p.id) && (p.tipo === 'consumible' || puedeConfirmar());

  // ---------------------------------------------------------------- entrega
  function anotar(p, c, extra) {
    mem.compras[p.id] = {
      token: c.token, fecha: c.fecha || ahora(), vence: c.vence || 0,
      venceAprox: p.tipo === 'pase' && p.meses ? D.sumarMeses(c.fecha || ahora(), p.meses) : 0,
      ausente: 0, usada: false, local: false, ...extra,
    };
    if (p.da.aspecto && !mem.aspectos[p.da.aspecto.arma]) mem.aspectos[p.da.aspecto.arma] = p.id; // también al restaurar
  }

  async function comprobar(p, c) {
    if (!verificar) return { ok: true, compra: c };
    const r = await verificar(p, c, jugador());
    if (!r.ok) return r;
    return { ok: true, compra: { ...c, vence: r.vence || c.vence || 0, confirmada: c.confirmada || r.confirmada === true } };
  }

  async function gastar(p) {
    const c = mem.compras[p.id];
    if (!c) return;
    delete mem.compras[p.id];
    if (!c.local) mem.porConsumir.push({ id: p.id, token: c.token });
    guardar();
    await reintentarConsumos();
  }
  async function reintentarConsumos() {
    for (const x of mem.porConsumir.slice()) {
      try {
        await proveedor.consumir(x.token);
        mem.porConsumir = mem.porConsumir.filter((y) => y.token !== x.token);
      } catch (e) { /* sin red: se reintenta en la próxima sincronización */ }
    }
    guardar();
  }

  // ---------------------------------------------------------------- acciones
  async function iniciar() {
    if (cfg.prueba.empieza === 'primer_inicio' && !mem.prueba) { mem.prueba = ahora(); }
    ahora(); guardar();
    if (!proveedor) return false;
    try { listo = await proveedor.iniciar() !== false; } catch (e) { listo = false; }
    if (listo) { await cargarPrecios(); await sincronizar(); }
    avisar();
    return listo;
  }

  async function cargarPrecios() {
    try {
      const l = await proveedor.detalles(cfg.productos.filter((p) => p.activo));
      for (const d of l) if (d && d.precio) precios.set(d.id, d);
    } catch (e) { /* sin red: la tienda dice que no hay precio y ofrece reintentar */ }
  }

  /** Compra. Nunca durante una partida. Devuelve { ok } o { ok:false, razon }. */
  async function comprar(id) {
    const p = buscar(id);
    if (!p) return { ok: false, razon: 'producto-desconocido' };
    if (partida) return { ok: false, razon: 'en-partida' };
    if (ocupado) return { ok: false, razon: 'ocupado' };
    if (!vendible(p)) return { ok: false, razon: 'no-disponible' };
    if (p.tipo !== 'pase' && D.compraVale(mem.compras[id], cfg, ahora())) return { ok: false, razon: 'ya-lo-tienes' };
    ocupado = true; avisar();
    try {
      const r = await proveedor.comprar(p, { jugador: jugador() });
      if (!r.ok) {
        if (r.razon === 'ya-lo-tienes') { await sincronizar(true); if (mem.compras[id]) return { ok: true, recuperada: true }; }
        return { ok: false, razon: r.razon || 'error' };
      }
      return await entregar(p, r.compra);
    } catch (e) {
      return { ok: false, razon: 'error' };
    } finally { ocupado = false; guardar(); avisar(); }
  }

  async function entregar(p, compra) {
    const v = await comprobar(p, compra);
    if (!v.ok) return { ok: false, razon: v.razon === 'sin-conexion' ? 'por-comprobar' : v.razon || 'no-comprobada' }; // ya pagó: sincronizar() la entrega
    const c = v.compra;
    if (!puedeConfirmar() && !c.confirmada) {
      // Gastarla es la única confirmación posible, y falla si el pago sigue pendiente.
      try { await proveedor.consumir(c.token); } catch (e) { return { ok: false, razon: 'pendiente' }; }
      anotar(p, c, { local: true });
      return { ok: true };
    }
    anotar(p, c);
    mem.revisado = ahora();
    if (p.da.aspecto) mem.aspectos[p.da.aspecto.arma] = p.id; // se estrena de una vez
    guardar();
    if (!c.confirmada && proveedor.confirma) { try { await proveedor.confirmar(c.token); } catch (e) { /* lo repite sincronizar() */ } }
    return { ok: true };
  }

  /** Activa un paquete comprado: munición (empiezan sus horas) o kit (para la próxima partida). */
  async function usar(id) {
    const p = buscar(id), t = ahora();
    if (!p || p.tipo !== 'consumible') return { ok: false, razon: 'producto-desconocido' };
    if (!D.compraVale(mem.compras[id], cfg, t)) return { ok: false, razon: 'no-lo-tienes' };
    if (p.partidas) {
      if (mem.activos[id]) return { ok: false, razon: 'ya-activo' };
      mem.activos[id] = { desde: t, hasta: 0 }; // se gasta al empezar la partida
      guardar(); avisar();
      return { ok: true };
    }
    const a = mem.activos[id];
    mem.activos[id] = { desde: t, hasta: Math.max(t, a ? a.hasta : 0) + p.horas * D.HORA };
    avisar();
    await gastar(p);
    avisar();
    return { ok: true };
  }
  /** Deja el kit para después (solo antes de empezar la partida). */
  function noUsar(id) {
    const p = buscar(id);
    if (!p || !p.partidas || !mem.activos[id]) return false;
    delete mem.activos[id]; guardar(); avisar();
    return true;
  }

  /** Pone o quita un aspecto comprado. id vacío = el original. */
  function ponerAspecto(arma, id) {
    if (!id) { delete mem.aspectos[arma]; guardar(); avisar(); return true; }
    const p = buscar(id);
    if (!p || !p.da.aspecto || p.da.aspecto.arma !== arma || !D.compraVale(mem.compras[id], cfg, ahora())) return false;
    mem.aspectos[arma] = id; guardar(); avisar();
    return true;
  }
  /** Aspecto que lleva un arma ahora: nombre de la paleta, o ''. */
  function aspecto(arma) {
    const p = buscar(mem.aspectos[arma]);
    return p && p.da.aspecto && D.compraVale(mem.compras[p.id], cfg, ahora()) ? p.da.aspecto.nombre : '';
  }

  /** Pregunta a Google qué tiene esta cuenta. Sirve de "restaurar compras" y se llama al abrir la app. */
  function sincronizar() {
    if (!abierta()) return Promise.resolve({ ok: false, razon: 'no-disponible' });
    if (!sincronizando) sincronizando = hacerSync().finally(() => { sincronizando = null; guardar(); avisar(); });
    return sincronizando;
  }
  async function hacerSync() {
    let lista;
    try { lista = await proveedor.compras(cfg.productos); } catch (e) { return { ok: false, razon: 'sin-conexion' }; }
    // La lista puede traer paquetes ya activados cuyo gasto aún no llegó a Google: no cuentan.
    const t = ahora(), gastadas = new Set(mem.porConsumir.map((x) => x.token)), vistas = new Set();
    await reintentarConsumos();
    let recuperadas = 0, pendientes = 0;
    for (const g of lista) {
      const p = buscar(g.id);
      if (!p || gastadas.has(g.token)) continue;
      if (g.pendiente) { pendientes++; continue; }
      const antes = mem.compras[p.id];
      const v = await comprobar(p, g).catch(() => ({ ok: false, razon: 'sin-conexion' }));
      if (!v.ok) { if (v.razon === 'sin-conexion') vistas.add(p.id); continue; }
      const c = v.compra;
      if (!puedeConfirmar() && !c.confirmada) { const r = await entregar(p, c); if (r.ok) { vistas.add(p.id); recuperadas++; } continue; }
      if (!antes || antes.token !== c.token) { anotar(p, c); recuperadas++; } else { antes.ausente = 0; if (c.vence) antes.vence = c.vence; }
      vistas.add(p.id);
      if (!c.confirmada && proveedor.confirma) { try { await proveedor.confirmar(c.token); } catch (e) { /* próxima vez */ } }
    }
    for (const [id, c] of Object.entries(mem.compras)) {
      if (vistas.has(id) || c.local) continue;
      if (!c.ausente) c.ausente = t;                      // vencida, reembolsada o consulta fallida: espera la gracia
      if (!D.compraVale(c, cfg, t)) {
        delete mem.compras[id];
        const p = buscar(id);
        if (p && p.partidas) delete mem.activos[id];
      }
    }
    mem.revisado = t;
    return { ok: true, recuperadas, pendientes };
  }

  // ---------------------------------------------------------------- partidas
  /**
   * Se llama al empezar CADA partida. Congela lo que está abierto: si la prueba, el Pase o la munición
   * vencen en plena partida, nada cambia hasta que termine.
   */
  function abrirPartida(ctx = {}) {
    const t = ahora();
    if (!ctx.web && cfg.prueba.empieza === 'primera_partida' && !mem.prueba && !D.pase(mem, cfg, t).activo) mem.prueba = t;
    const per = D.permisos(mem, cfg, t, ctx);
    if (!per.jugar) { guardar(); return null; }
    const v = D.ventajas(mem, cfg, t, ctx);
    partida = Object.freeze({ ...per, municionIlimitada: v.municionIlimitada, extra: Object.freeze({ granadas: v.granadas, botiquines: v.botiquines, vidas: v.vidas }) });
    for (const id of v.gastar) { delete mem.activos[id]; gastar(buscar(id)); }
    guardar();
    return partida;
  }
  function cerrarPartida() { if (!partida) return; partida = null; ahora(); guardar(); avisar(); }

  // ---------------------------------------------------------------- lectura para la interfaz
  function estado() {
    const t = ahora();
    return {
      nivel: D.nivel(mem, cfg, t), prueba: D.prueba(mem, cfg, t), pase: D.pase(mem, cfg, t),
      simulado: !!proveedor && proveedor.simulado === true, abierta: abierta(), ocupado, enPartida: !!partida,
    };
  }
  /** Productos para pintar: precio de Google (o null) y situación de cada uno. */
  function productos() {
    const t = ahora();
    return cfg.productos.filter((p) => p.activo || D.compraVale(mem.compras[p.id], cfg, t)).sort((a, b) => a.orden - b.orden).map((p) => {
      const a = mem.activos[p.id];
      return {
        ...p,
        precio: precios.has(p.id) ? precios.get(p.id).precio : null,
        vendible: vendible(p),
        loTiene: D.compraVale(mem.compras[p.id], cfg, t),
        enUso: !!a && (p.partidas ? true : a.hasta > t),
        hasta: a ? a.hasta : 0,
        puesto: !!p.da.aspecto && mem.aspectos[p.da.aspecto.arma] === p.id,
      };
    });
  }

  return {
    iniciar, comprar, usar, noUsar, ponerAspecto, aspecto, sincronizar, abrirPartida, cerrarPartida, estado, productos,
    reintentar: async () => { if (!listo) return iniciar(); await cargarPrecios(); await sincronizar(); return true; },
    permisos: (ctx) => D.permisos(mem, cfg, ahora(), ctx),
    partida: () => partida,
    alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); },
    cfg,
  };
}
