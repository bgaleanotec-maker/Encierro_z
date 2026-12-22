// Google Play de mentira, para probar la tienda sin cuenta de Play Console. NO COBRA NADA.
// Imita lo que importa: cuenta de Google separada del juego (sobrevive a "reinstalar"), compras
// pendientes, devolución si no se confirma en 3 días, vencimiento del Pase y extensión.
import { FICHAS, PAISES } from '../precios-sugeridos.js';
import { DIA, sumarMeses } from '../derechos.js';

const CLAVE = 'sv.sim.google.v1';

export function crearSimulado({ almacen, reloj = Date.now, pais = 'CO', idioma = 'es', preguntar = async () => 'comprar' } = {}) {
  const sim = { sinRed: false, pais };
  let n = 0;
  const leer = () => { try { return JSON.parse(almacen.getItem(CLAVE) || '[]'); } catch (e) { return []; } };
  const escribir = (l) => { try { almacen.setItem(CLAVE, JSON.stringify(l)); } catch (e) { /* nada */ } };
  const red = () => { if (sim.sinRed) throw new Error('sin red (simulado)'); };

  // Lo que Google haría por su cuenta con el paso del tiempo.
  function alDia() {
    const t = reloj();
    const l = leer().filter((c) => (c.pendiente || c.confirmada || t - c.fecha < 3 * DIA) && !(c.vence && t >= c.vence));
    escribir(l);
    return l;
  }
  function precioDe(id) {
    const P = PAISES.find((x) => x.pais === sim.pais) || PAISES[0];
    const v = FICHAS[id] && FICHAS[id].precios[P.pais];
    if (v === undefined) return null;
    try {
      return new Intl.NumberFormat(`${idioma}-${P.pais}`, { style: 'currency', currency: P.moneda, minimumFractionDigits: P.decimales, maximumFractionDigits: P.decimales }).format(v);
    } catch (e) { return `${P.moneda} ${v}`; }
  }

  return {
    nombre: 'simulado', simulado: true, confirma: true, sim,
    async iniciar() { return true; },
    async detalles(productos) { red(); return productos.map((p) => ({ id: p.id, precio: precioDe(p.id) })); },
    async comprar(p) {
      if (sim.sinRed) return { ok: false, razon: 'sin-conexion' };
      const l = alDia();
      const ya = l.find((c) => c.id === p.id);
      if (ya && p.tipo !== 'pase') return { ok: false, razon: 'ya-lo-tienes' };
      const r = await preguntar(p, precioDe(p.id)); // 'comprar' | 'cancelar' | 'pendiente' | 'rechazar'
      if (r === 'cancelar') return { ok: false, razon: 'cancelado' };
      if (r === 'rechazar') return { ok: false, razon: 'rechazado' };
      const t = reloj();
      const c = { id: p.id, token: `sim-${t}-${++n}`, fecha: t, confirmada: false, pendiente: r === 'pendiente', vence: 0 };
      if (p.tipo === 'pase') c.vence = sumarMeses(ya && ya.vence > t ? ya.vence : t, p.meses); // extender suma al final
      escribir(l.filter((x) => x.id !== p.id).concat(c));
      return c.pendiente ? { ok: false, razon: 'pendiente' } : { ok: true, compra: { ...c } };
    },
    async compras() { red(); return alDia().map((c) => ({ ...c })); },
    async confirmar(token) { red(); escribir(leer().map((c) => (c.token === token ? { ...c, confirmada: true } : c))); },
    async consumir(token) {
      red();
      const l = leer(), c = l.find((x) => x.token === token);
      if (!c) return; // ya estaba gastada
      if (c.pendiente) throw new Error('pago pendiente');
      escribir(l.filter((x) => x.token !== token));
    },
    // Solo para pruebas y demostraciones.
    aprobarPendientes() { escribir(leer().map((c) => (c.pendiente ? { ...c, pendiente: false, fecha: reloj() } : c))); },
    reembolsar(id) { escribir(leer().filter((c) => c.id !== id)); },
  };
}
