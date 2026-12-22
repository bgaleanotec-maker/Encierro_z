// Con ?depurar=1 muestra en pantalla los errores y avisos de la consola (útil en celulares sin herramientas).
if (/[?&]depurar=1/.test(location.search) || location.hash === '#depurar') {
  const caja = document.createElement('pre');
  caja.id = 'depurar';
  caja.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:40vh;overflow:auto;margin:0;padding:6px;' +
    'background:rgba(0,0,0,.85);color:#ffd27a;font:11px/1.35 monospace;z-index:99999;white-space:pre-wrap;pointer-events:auto';
  const anotar = (tipo, args) => {
    const txt = [...args].map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : typeof a === 'object' ? (() => { try { return JSON.stringify(a); } catch { return String(a); } })() : String(a))).join(' ');
    caja.textContent += `[${tipo}] ${txt}\n`;
    if (!caja.isConnected && document.body) document.body.appendChild(caja);
  };
  for (const t of ['error', 'warn']) { const orig = console[t].bind(console); console[t] = (...a) => { anotar(t, a); orig(...a); }; }
  addEventListener('error', (e) => anotar('excepción', [`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno})`]));
  addEventListener('unhandledrejection', (e) => anotar('promesa', [e.reason]));
  addEventListener('DOMContentLoaded', () => { if (caja.textContent && !caja.isConnected) document.body.appendChild(caja); });
}
