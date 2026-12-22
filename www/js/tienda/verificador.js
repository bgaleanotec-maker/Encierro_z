// Cliente del servidor que comprueba compras con Google. Se activa con cobro.verificador en config.js.
// El servidor NO existe todavía; su contrato está en docs/monetizacion.md.
//   POST {verificador}/v1/compras   { producto, tipo, token, jugador }
//   200 { ok:true, vence:<ms|0>, confirmada:true }  ·  200 { ok:false, razon:'pendiente'|'reembolsada'|'invalida' }
// Las claves de Google viven solo en ese servidor. En este repositorio, que es público, no va ninguna.
export function crearVerificador(url, { pedir = globalThis.fetch, espera = 12000 } = {}) {
  if (!url) return null;
  return async function verificar(p, c, jugador) {
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), espera);
    try {
      const r = await pedir(`${url.replace(/\/$/, '')}/v1/compras`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: corte.signal,
        body: JSON.stringify({ producto: p.id, tipo: p.tipo, token: c.token, jugador }),
      });
      if (!r.ok) return { ok: false, razon: 'sin-conexion' };
      const j = await r.json();
      if (j && j.ok === true) return { ok: true, vence: Number(j.vence) || 0, confirmada: j.confirmada === true };
      return { ok: false, razon: j && j.razon === 'pendiente' ? 'pendiente' : 'no-comprobada' };
    } catch (e) { return { ok: false, razon: 'sin-conexion' }; } finally { clearTimeout(reloj); }
  };
}
